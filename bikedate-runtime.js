/* © 2026 José Fuentes Puig. Todos los derechos reservados. Prohibida su copia, modificación o redistribución sin permiso escrito. Ver LICENSE. */
/* Bike Date inc. · versión online (solo Google Drive).
   Sustituye el entorno de Claude (window.claude) por:
   - almacenamiento local del navegador (IndexedDB) en lugar de la base de datos del artefacto,
   - acceso a Google Drive con tu propio inicio de sesión de Google (OAuth),
   - descargas y subida de imágenes locales. */
(() => {
  'use strict';
  const CFG = Object.assign({ clientId: '', scope: 'https://www.googleapis.com/auth/drive' }, window.BIKEDATE_CONFIG || {});
  const LS = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  /* ---------- almacenamiento: IndexedDB con respaldo en memoria ---------- */
  const MEM = { docs: new Map(), blobs: new Map() };
  let dbp = null;
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise(res => {
      try {
        const r = indexedDB.open('bikedate', 1);
        r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('blobs'); };
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
        r.onblocked = () => res(null);
      } catch (e) { res(null); }
    });
    return dbp;
  }
  const rq = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function kvGet(store, key) {
    const d = await idb();
    if (!d) return MEM[store].get(key);
    return rq(d.transaction(store).objectStore(store).get(key));
  }
  async function kvSet(store, key, val) {
    const d = await idb();
    if (!d) { MEM[store].set(key, val); return; }
    await rq(d.transaction(store, 'readwrite').objectStore(store).put(val, key));
  }
  async function kvDel(store, key) {
    const d = await idb();
    if (!d) { MEM[store].delete(key); return; }
    await rq(d.transaction(store, 'readwrite').objectStore(store).delete(key));
  }
  async function kvScan(store, prefix) {
    const d = await idb(), out = [];
    if (!d) {
      for (const [k, v] of MEM[store]) if (k.startsWith(prefix)) out.push([k, v]);
      return out;
    }
    return new Promise((res, rej) => {
      const range = IDBKeyRange.bound(prefix, prefix + '￿');
      const c = d.transaction(store).objectStore(store).openCursor(range);
      c.onsuccess = () => { const cur = c.result; if (cur) { out.push([cur.key, cur.value]); cur.continue(); } else res(out); };
      c.onerror = () => rej(c.error);
    });
  }

  /* ---------- «db»: documentos y colecciones locales ---------- */
  const LIS = new Map(); // ruta de colección -> funciones a avisar
  const snap = (id, raw) => {
    const has = raw != null, obj = has ? JSON.parse(raw) : undefined;
    return { id, exists: has, metadata: { fromCache: false }, data: () => (has ? JSON.parse(JSON.stringify(obj)) : undefined) };
  };
  async function colSnap(path) {
    const pre = path + '/', rows = await kvScan('docs', pre);
    const docs = rows.filter(([k]) => k.indexOf('/', pre.length) < 0).map(([k, v]) => snap(k.slice(pre.length), v));
    return { docs, empty: !docs.length, size: docs.length, metadata: { fromCache: false } };
  }
  async function notify(path) {
    const l = LIS.get(path);
    if (!l || !l.size) return;
    let s; try { s = await colSnap(path); } catch (e) { return; }
    for (const f of [...l]) { try { f(s); } catch (e) {} }
  }
  function docRef(colPath, id) {
    const key = colPath + '/' + id;
    return {
      id, path: key,
      async get() { return snap(id, await kvGet('docs', key)); },
      async set(data) { await kvSet('docs', key, JSON.stringify(data)); notify(colPath); },
      async update(patch) {
        const old = await kvGet('docs', key);
        await kvSet('docs', key, JSON.stringify(Object.assign(old ? JSON.parse(old) : {}, patch)));
        notify(colPath);
      },
      async delete() { await kvDel('docs', key); notify(colPath); }
    };
  }
  function colRef(path) {
    return {
      path,
      doc: id => docRef(path, id),
      get: () => colSnap(path),
      onSnapshot(cb, err) {
        if (!LIS.has(path)) LIS.set(path, new Set());
        LIS.get(path).add(cb);
        colSnap(path).then(cb, e => { try { err && err(e); } catch (x) {} });
        return () => LIS.get(path).delete(cb);
      }
    };
  }
  const DB = {
    collection: colRef,
    doc(path) { const i = path.lastIndexOf('/'); return docRef(path.slice(0, i), path.slice(i + 1)); }
  };
  /* Cada cuenta de Google tiene sus datos locales separados: «local» es la primera cuenta que se conectó
     (conserva lo que ya había) y las demás usan «u_<id de la cuenta>». */
  const UID = LS.get('bd-uid') || 'local';
  const USER = {
    id: async () => UID, me: async () => ({ id: UID }),
    isOwner: async () => true, canEdit: async () => true, can: async () => true, profiles: async () => ({})
  };

  /* ---------- descargas ---------- */
  const DOWNLOADS = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = filename || 'archivo';
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      return { saved: true };
    }
  };

  /* ---------- imágenes subidas (mapas) ---------- */
  const BLOBURLS = new Map();
  window.BLOBURL = id => BLOBURLS.get(id) || null;
  window.BLOBREADY = (async () => {
    try {
      for (const [k, v] of await kvScan('blobs', '')) if (v instanceof Blob) BLOBURLS.set(k, URL.createObjectURL(v));
    } catch (e) {}
  })();
  const ASSETS = {
    async upload(blob) {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
      await kvSet('blobs', id, blob);
      const url = URL.createObjectURL(blob); BLOBURLS.set(id, url);
      return { id, url, sizeBytes: blob.size, contentType: blob.type };
    },
    async delete(id) { await kvDel('blobs', id); BLOBURLS.delete(id); },
    async list() { return { assets: [], usage: {} }; }
  };

  /* ---------- Google: inicio de sesión (OAuth, solo en el navegador) ---------- */
  let token = null, exp = 0, gis = null;
  const clientId = () => CFG.clientId || LS.get('bd-client-id') || '';
  function loadGis() {
    if (gis) return gis;
    gis = new Promise((res, rej) => {
      if (window.google && google.accounts && google.accounts.oauth2) return res();
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => res();
      s.onerror = () => { gis = null; rej({ code: 'upstream_error', message: 'No se pudo cargar el inicio de sesión de Google (¿sin conexión?).' }); };
      document.head.appendChild(s);
    });
    return gis;
  }
  let INFLIGHT = null, ACCT = null;
  try { ACCT = JSON.parse(LS.get('bd-acct-info') || 'null'); } catch (e) {}
  function getToken(opt) {
    if (token && Date.now() < exp - 60000 && !(opt && opt.select)) return Promise.resolve(token);
    if (INFLIGHT && !(opt && opt.select)) return INFLIGHT;
    const p = (async () => {
      const cid = clientId();
      if (!cid) throw { code: 'consent_required', message: 'Falta el ID de cliente de Google. Pégalo en la barra de arriba («Conectar Google Drive»).' };
      await loadGis();
      return new Promise((res, rej) => {
        const tc = google.accounts.oauth2.initTokenClient({
          client_id: cid, scope: CFG.scope,
          callback: r => {
            if (r && r.access_token) {
              token = r.access_token; exp = Date.now() + (+r.expires_in || 3600) * 1000; LS.set('bd-signed', '1');
              identify().then(() => { bar(); res(token); try { document.dispatchEvent(new Event('bd-connected')); } catch (e) {} });
            } else rej({ code: 'consent_required', message: 'Google no ha dado acceso (' + ((r && r.error) || 'sin respuesta') + ').' });
          },
          error_callback: e => rej({ code: 'consent_required', message: 'No se completó el inicio de sesión de Google (' + ((e && e.type) || 'cancelado') + ').' })
        });
        const o = { prompt: (opt && opt.select) ? 'select_account' : LS.get('bd-signed') ? '' : 'consent' };
        if (ACCT && ACCT.email && !(opt && opt.select)) o.hint = ACCT.email;
        tc.requestAccessToken(o);
      });
    })();
    INFLIGHT = p; const clr = () => { if (INFLIGHT === p) INFLIGHT = null; }; p.then(clr, clr);
    return p;
  }
  /* quién es la cuenta conectada (Drive «about», sin pedir más permisos) y separación de datos por cuenta */
  async function identify() {
    try {
      const r = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink,permissionId)', { headers: { Authorization: 'Bearer ' + token } });
      if (!r.ok) return;
      const u = (await r.json()).user || {};
      ACCT = { name: u.displayName || '', email: u.emailAddress || '', photo: u.photoLink || '', pid: u.permissionId || u.emailAddress || '' };
      LS.set('bd-acct-info', JSON.stringify(ACCT));
      let map = {}; try { map = JSON.parse(LS.get('bd-accts') || '{}') || {}; } catch (e) {}
      if (!map[ACCT.pid]) { map[ACCT.pid] = Object.keys(map).length ? 'u_' + String(ACCT.pid).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) : (LS.get('bd-uid') || 'local'); LS.set('bd-accts', JSON.stringify(map)); }
      if (map[ACCT.pid] !== UID) {
        LS.set('bd-uid', map[ACCT.pid]);
        const b = document.getElementById('bdbar'); if (b) b.querySelector('[data-s]').textContent = 'Cambiando a la cuenta ' + (ACCT.email || '') + '…';
        setTimeout(() => location.reload(), 400);
      }
    } catch (e) {}
  }
  /* foto de perfil: la que subes tú (por cuenta, solo en este dispositivo) o, si no, la de Google */
  const PK = () => 'bd-photo-' + UID;
  window.BD_PHOTO = {
    get() { return LS.get(PK()) || (ACCT && ACCT.photo) || ''; },
    custom() { return !!LS.get(PK()); },
    clear() { LS.del(PK()); changed(); },
    set(file) {
      return new Promise((res, rej) => {
        if (!file || !/^image\//.test(file.type)) return rej(new Error('Elige una imagen (JPG, PNG…).'));
        const u = URL.createObjectURL(file), im = new Image();
        im.onload = () => {
          const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
          const x = c.getContext('2d'), m = Math.min(im.naturalWidth, im.naturalHeight), sx = (im.naturalWidth - m) / 2, sy = (im.naturalHeight - m) / 2;
          x.drawImage(im, sx, sy, m, m, 0, 0, n, n); URL.revokeObjectURL(u);
          try { LS.set(PK(), c.toDataURL('image/jpeg', 0.85)); changed(); res(); } catch (e) { rej(new Error('No se pudo guardar la foto.')); }
        };
        im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('No pude leer esa imagen.')); };
        im.src = u;
      });
    }
  };
  function changed() { try { bar(); document.dispatchEvent(new Event('bd-photo')); } catch (e) {} }
  /* conexión automática: en silencio al abrir y antes de que caduque; si el navegador exige un gesto, en el primer toque */
  let SILENT_FAILED = false, GEST = false;
  function silent() {
    if (!LS.get('bd-signed') || !clientId() || (token && Date.now() < exp - 5 * 60000)) return;
    getToken().then(() => { SILENT_FAILED = false; }, () => { SILENT_FAILED = true; });
  }
  function startAuto() {
    if (!LS.get('bd-signed') || !clientId()) return;
    setTimeout(silent, 700);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') silent(); });
    setInterval(silent, 5 * 60000);
    const g = e => {
      if (GEST || !SILENT_FAILED || (token && Date.now() < exp - 60000)) return;
      if (e.target && e.target.closest && e.target.closest('input,select,textarea,#bdbar')) return;
      GEST = true; getToken().catch(() => {}).finally(() => { GEST = false; });
    };
    document.addEventListener('pointerdown', g, true);
  }

  /* ---------- Google Drive (API REST) con la misma interfaz que usaba la app ---------- */
  const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
  async function gfetch(url, opt) {
    const t = await getToken();
    const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({}, opt && opt.headers, { Authorization: 'Bearer ' + t }) }));
    if (r.status === 401) { token = null; exp = 0; throw { code: 'consent_required', message: 'La sesión de Google ha caducado. Vuelve a dar acceso.' }; }
    if (!r.ok) {
      let m = ''; try { m = (await r.json()).error.message; } catch (e) {}
      throw { code: 'tool_error', message: 'Google Drive (' + r.status + '): ' + m };
    }
    return r;
  }
  const PARENTS = new Map();
  async function parentsOf(id) {
    if (PARENTS.has(id)) return PARENTS.get(id);
    const r = await gfetch(API + '/' + encodeURIComponent(id) + '?fields=parents&supportsAllDrives=true');
    const p = ((await r.json()).parents) || [];
    PARENTS.set(id, p); return p;
  }
  async function under(fileParents, anc) {
    let level = fileParents || [];
    for (let d = 0; d < 8 && level.length; d++) {
      if (level.includes(anc)) return true;
      const next = [];
      for (const p of level) next.push(...await parentsOf(p));
      level = next;
    }
    return false;
  }
  function toQ(q) {
    let anc = null;
    q = String(q).replace(/\s+and\s+'((?:[^'\\]|\\.)*)'\s+in\s+ancestors/i, (m, id) => { anc = id.replace(/\\(.)/g, '$1'); return ''; });
    q = q.replace(/\btitle\s*=/g, 'name =').replace(/\bparentId\s*=\s*('(?:[^'\\]|\\.)*')/g, '$1 in parents');
    return { q, anc };
  }
  const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const DRIVE = {
    async search_files(inp) {
      const { q, anc } = toQ(inp.query || '');
      const want = +inp.pageSize || 10; let files = [], tok = '', n = 0;
      do {
        const u = API + '?q=' + encodeURIComponent(q) + '&fields=' + encodeURIComponent('nextPageToken,files(id,name,size,mimeType,parents)') +
          '&pageSize=' + Math.min(want, 100) + '&supportsAllDrives=true&includeItemsFromAllDrives=true' + (tok ? '&pageToken=' + encodeURIComponent(tok) : '');
        const j = await (await gfetch(u)).json(); files = files.concat(j.files || []); tok = j.nextPageToken || ''; n++;
      } while (tok && files.length < want && n < 30);
      if (anc) { const keep = []; for (const f of files) if (await under(f.parents, anc)) keep.push(f); files = keep; }
      return { files: files.map(f => ({ id: f.id, title: f.name, fileSize: f.size ? +f.size : undefined, mimeType: f.mimeType })) };
    },
    async download_file_content(inp) {
      const r = await gfetch(API + '/' + encodeURIComponent(inp.fileId) + '?alt=media&supportsAllDrives=true');
      return { base64Content: b64(new Uint8Array(await r.arrayBuffer())) };
    },
    async create_file(inp) {
      const meta = { name: inp.title, parents: inp.parentId ? [inp.parentId] : undefined, mimeType: inp.contentMimeType };
      if (inp.contentMimeType === 'application/vnd.google-apps.folder' || !inp.base64Content) {
        const r = await gfetch(API + '?supportsAllDrives=true&fields=id,name', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(meta) });
        const j = await r.json(); return { id: j.id, title: j.name };
      }
      const bd = 'bd' + Math.random().toString(36).slice(2);
      const body = new Blob(['--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + bd + '\r\nContent-Type: ' + (inp.contentMimeType || 'application/octet-stream') + '\r\n\r\n', unb64(inp.base64Content), '\r\n--' + bd + '--']);
      const r = await gfetch(UP + '?uploadType=multipart&supportsAllDrives=true&fields=id,name', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + bd }, body });
      const j = await r.json(); return { id: j.id, title: j.name };
    },
    async update_file(inp) {
      const r = await gfetch(UP + '/' + encodeURIComponent(inp.fileId) + '?uploadType=media&supportsAllDrives=true&fields=id,name', { method: 'PATCH', headers: { 'Content-Type': inp.contentMimeType || 'application/json' }, body: new Blob([unb64(inp.base64Content)]) });
      const j = await r.json(); return { id: j.id, title: j.name };
    }
  };
  const MCP = {
    async callTool(server, tool, input) {
      if (server === 'Google Drive' && DRIVE[tool]) return { payload: await DRIVE[tool](input || {}) };
      throw { code: 'server_not_connected', message: 'Esta versión solo usa Google Drive (sin Strava).' };
    },
    async listTools() { return []; },
    async describeTool() { throw { code: 'unavailable' }; }
  };

  window.claude = {
    async use(name) {
      switch (name) {
        case 'db': return DB;
        case 'user': return USER;
        case 'downloads': return DOWNLOADS;
        case 'assets': return ASSETS;
        case 'mcp': return MCP;
        default: return null; // sample, desktop, etc.: no existen fuera de Claude
      }
    }
  };
  window.BD_ONLINE = true;
  window.BIKEDATE_ONLINE = { isConnected: () => !!(token && Date.now() < exp - 60000), getToken, clientId, kvScan, kvGet, kvSet, DB, DRIVE, toQ };

  /* ---------- barra de conexión con Google ---------- */
  function bar() {
    const b = document.getElementById('bdbar'); if (!b) return;
    const ok = token && Date.now() < exp - 60000, has = !!clientId();
    const s = b.querySelector('[data-s]'), who = ACCT && (ACCT.name || ACCT.email);
    s.textContent = ok ? ('Drive conectado' + (who ? ' · ' + who : '')) : has ? ('Drive sin conectar' + (who ? ' · ' + who : '')) : 'Falta el ID de cliente de Google';
    s.title = s.textContent;
    b.querySelector('[data-dot]').style.background = ok ? '#2fa37a' : has ? '#d9a400' : '#d1242f';
    b.querySelector('[data-go]').textContent = ok ? 'Reconectar' : 'Conectar Google Drive';
    const sw = b.querySelector('[data-sw]'); if (sw) sw.hidden = !has;
  }
  function mountBar() {
    if (document.getElementById('bdbar')) return;
    const b = document.createElement('div');
    b.id = 'bdbar';
    b.style.cssText = 'position:relative;display:flex;gap:8px;align-items:center;padding:4px 12px;min-height:40px;background:#21252a;color:#dfe2e5;font:13px system-ui,sans-serif';
    const bt = 'min-height:32px;padding:0 12px;border-radius:8px;font:inherit;cursor:pointer;';
    b.innerHTML = '<span data-dot style="width:8px;height:8px;border-radius:50%;flex:none;background:#d9a400"></span>' +
      '<b data-s style="font-weight:600;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></b>' +
      '<button data-go type="button" style="' + bt + 'border:1px solid var(--ac,#fc4c02);background:var(--ac,#fc4c02);color:#fff;font-weight:600;white-space:nowrap"></button>' +
      '<details data-more><summary aria-label="Opciones de conexión" title="Opciones de conexión" style="cursor:pointer;list-style:none;width:32px;height:32px;display:flex;align-items:center;justify-content:center;border-radius:8px;border:1px solid #555;font-size:16px">⚙</summary>' +
      '<div style="position:absolute;left:8px;right:8px;top:100%;z-index:60;background:#2b3036;border:1px solid #444;border-radius:10px;padding:10px;box-shadow:0 6px 18px rgba(0,0,0,.4);display:flex;flex-direction:column;gap:8px">' +
      '<button data-sw type="button" title="Entrar con otra cuenta de Google" style="' + bt + 'border:1px solid #555;background:none;color:inherit;text-align:left">Cambiar de cuenta de Google</button>' +
      '<label style="font-size:12px;color:#b4bac1">ID de cliente de Google</label>' +
      '<div style="display:flex;gap:6px"><input data-cid type="text" placeholder="xxxxxxxx.apps.googleusercontent.com" style="flex:1;min-width:0;min-height:36px;padding:0 8px;border-radius:8px;border:1px solid #555;font:inherit">' +
      '<button data-save type="button" style="' + bt + '">Guardar</button></div></div></details>';
    document.body.insertBefore(b, document.body.firstChild);
    b.querySelector('[data-cid]').value = clientId();
    b.querySelector('[data-save]').onclick = () => { LS.set('bd-client-id', b.querySelector('[data-cid]').value.trim()); bar(); };
    b.querySelector('[data-go]').onclick = () => getToken().then(() => { document.dispatchEvent(new Event('bd-connected')); }).catch(e => alert((e && e.message) || 'No se pudo conectar con Google.'));
    b.querySelector('[data-sw]').onclick = () => getToken({ select: true }).catch(e => alert((e && e.message) || 'No se pudo cambiar de cuenta.'));
    if (!clientId()) b.querySelector('details').open = true;
    bar(); startAuto();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountBar); else mountBar();
})();
