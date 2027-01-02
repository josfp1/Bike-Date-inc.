/* © 2026 José Fuentes Puig. Todos los derechos reservados. Prohibida su copia, modificación o redistribución sin permiso escrito. Ver LICENSE. */
/* Mapa base en línea para toda España (y el mundo): sin archivos propios.
   - Fondo: teselas estándar de OpenStreetMap (© OpenStreetMap contributors, sin clave).
   - Altura del terreno: teselas Terrarium (AWS Open Data / Mapzen, basadas en SRTM y otras fuentes).
   - Carreteras para el creador de rutas: Overpass API (OpenStreetMap). */
(() => {
  'use strict';
  const RAD = Math.PI / 180, L = new Set(), TC = new Map();
  let ON = true, pend = 0;
  try { ON = localStorage.getItem('entrenos-map') !== '0'; } catch (e) {}
  const notify = () => { if (pend) return; pend = requestAnimationFrame(() => { pend = 0; for (const f of L) { try { f(); } catch (e) {} } }); };
  const dark = () => { const t = document.documentElement.getAttribute('data-theme'); return t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches); };

  /* ----- geometría de teselas (Mercator) ----- */
  const tileX = (lng, z) => (lng + 180) / 360 * (1 << z);
  const tileY = (lat, z) => { const s = Math.sin(Math.max(-85.05, Math.min(85.05, lat)) * RAD); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * (1 << z); };
  const lngOf = (x, z) => x / (1 << z) * 360 - 180;
  const latOf = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / (1 << z)))) / RAD;

  /* ----- capas de mapa ----- */
  /* Mapbox: el token público (pk.…) lo escribe la persona en la propia app y solo se guarda en este dispositivo */
  const MBT = () => { try { return localStorage.getItem('bd-mbtoken') || ''; } catch (e) { return ''; } };
  const MBU = (st, z, x, y) => 'https://api.mapbox.com/styles/v1/mapbox/' + st + '/tiles/256/' + z + '/' + x + '/' + y + '?access_token=' + encodeURIComponent(MBT());
  function askMB(force) {
    const cur = MBT(); if (cur && !force) return true;
    let v; try { v = window.prompt('Token público de Mapbox (empieza por pk.). Se guarda solo en este dispositivo y únicamente se envía a Mapbox. Déjalo vacío para borrarlo.', cur); } catch (e) { return false; }
    if (v === null) return !!cur; v = String(v).trim();
    try { if (!v) { localStorage.removeItem('bd-mbtoken'); return false; } if (!/^pk\.[A-Za-z0-9._-]{20,}$/.test(v)) { window.alert('Ese token no parece un token público de Mapbox (debe empezar por pk.).'); return !!cur; } localStorage.setItem('bd-mbtoken', v); TC.clear(); TERR = 0; } catch (e) { return false; }
    return true;
  }
  const LAYERS = {
    osm:   { n: 'Calle',       u: (z, x, y) => 'https://tile.openstreetmap.org/' + z + '/' + x + '/' + y + '.png', z: 18, at: '© OpenStreetMap contributors' },
    min:   { n: 'Mínimo',      u: (z, x, y, dk) => 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/' + (dk ? 'World_Dark_Gray_Base' : 'World_Light_Gray_Base') + '/MapServer/tile/' + z + '/' + y + '/' + x, z: 16, at: 'Esri, HERE, Garmin, © OpenStreetMap contributors' },
    rutas: { bike: 1, n: 'Rutas ciclistas', u: (z, x, y, dk) => 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/' + (dk ? 'World_Dark_Gray_Base' : 'World_Light_Gray_Base') + '/MapServer/tile/' + z + '/' + y + '/' + x, o: (z, x, y) => 'https://tile.waymarkedtrails.org/cycling/' + z + '/' + x + '/' + y + '.png', z: 16, at: 'Esri · © OpenStreetMap contributors · Waymarked Trails (CC-BY-SA)' },
    sat:   { n: 'Satélite',    u: (z, x, y) => 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + y + '/' + x, z: 18, at: 'Imágenes © Esri, Maxar, Earthstar Geographics' },
    topo:  { n: 'Topográfico', u: (z, x, y) => 'https://' + 'abc'[(x + y) % 3] + '.tile.opentopomap.org/' + z + '/' + x + '/' + y + '.png', z: 17, at: '© OpenStreetMap, SRTM · © OpenTopoMap (CC-BY-SA)' },
    mbs:   { mb: 1, n: 'Mapbox Calles',    u: (z, x, y) => MBU('streets-v12', z, x, y),           z: 19, at: '© Mapbox · © OpenStreetMap contributors' },
    mbo:   { mb: 1, n: 'Mapbox Exterior',  u: (z, x, y) => MBU('outdoors-v12', z, x, y),          z: 19, at: '© Mapbox · © OpenStreetMap contributors' },
    mbh:   { mb: 1, n: 'Mapbox Satélite',  u: (z, x, y) => MBU('satellite-streets-v12', z, x, y), z: 19, at: '© Mapbox · © Maxar · © OpenStreetMap contributors' },
    cyclo: { n: 'Ciclista',    u: (z, x, y) => 'https://' + 'abc'[(x + y) % 3] + '.tile-cyclosm.openstreetmap.fr/cyclosm/' + z + '/' + x + '/' + y + '.png', z: 18, at: '© OpenStreetMap contributors · CyclOSM' }
  };
  let LAY = 'osm';
  try { const v = localStorage.getItem('bd-maplayer'); if (LAYERS[v] && (!LAYERS[v].mb || MBT())) LAY = v; } catch (e) {}
  const BTNS = new Set(), updBtns = () => { for (const b of BTNS) { if (!b.isConnected) { BTNS.delete(b); continue; } if (b._cp) b.innerHTML = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><rect x="1.7" y="1.7" width="8" height="8" rx="1.5"/><rect x="6.3" y="6.3" width="8" height="8" rx="1.5" fill="rgba(255,255,255,.6)"/></svg>'; else b.textContent = '🗺 ' + LAYERS[LAY].n; if (b._cp) b.title = 'Capa del mapa: ' + LAYERS[LAY].n; } };
  function setLayer(k) { if (!LAYERS[k]) return; if (LAYERS[k].mb && !askMB(false)) return; LAY = k; updBtns(); try { localStorage.setItem('bd-maplayer', k); } catch (e) {} notify(); document.dispatchEvent(new Event('map-upd')); }
  /* botón «Capas» dentro de cada mapa grande (no en las tarjetas pequeñas del feed) */
  function layerBtn(cv) {
    const cp = !!(cv && cv.closest && cv.closest('.fdmap'));
    if (!cv || cv._bmb || !cv.parentNode || (!cp && (cv.clientWidth || 0) < 280)) return;
    cv._bmb = 1; const p = cv.parentNode;
    if (getComputedStyle(p).position === 'static') p.style.position = 'relative';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'bmlay'; b._cp = cp; if (cp) b.innerHTML = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><rect x="1.7" y="1.7" width="8" height="8" rx="1.5"/><rect x="6.3" y="6.3" width="8" height="8" rx="1.5" fill="rgba(255,255,255,.6)"/></svg>'; else b.textContent = '🗺 ' + LAYERS[LAY].n; BTNS.add(b); b.title = cp ? 'Capa del mapa: ' + LAYERS[LAY].n : 'Cambiar la capa del mapa';
    b.style.cssText = cp ? 'position:absolute;top:8px;right:8px;z-index:5;width:28px;height:28px;min-height:0;min-width:0;padding:0;display:flex;align-items:center;justify-content:center;font-size:14px;line-height:1;border-radius:7px;border:1px solid rgba(0,0,0,.2);background:rgba(255,255,255,.8);color:#222;cursor:pointer;opacity:.85' : 'position:absolute;top:8px;right:8px;z-index:5;min-height:30px;padding:0 10px;font-size:12px;font-weight:600;border-radius:8px;border:1px solid rgba(0,0,0,.25);background:rgba(255,255,255,.92);color:#222;cursor:pointer';
    const m = document.createElement('div'); m.className = 'bmmenu'; m.hidden = true;
    m.style.cssText = 'position:absolute;top:' + (cp ? 40 : 42) + 'px;right:8px;z-index:6;' + (cp ? 'max-height:calc(100% - 48px);overflow-y:auto;' : '') + 'background:#fff;color:#222;border:1px solid rgba(0,0,0,.25);border-radius:10px;padding:4px;box-shadow:0 4px 14px rgba(0,0,0,.3);min-width:150px';
    const fill = () => { m.innerHTML = Object.keys(LAYERS).map(k => '<button type="button" data-k="' + k + '" style="display:block;width:100%;text-align:left;min-height:34px;padding:0 10px;border:0;border-radius:6px;background:' + (k === LAY ? 'rgba(252,76,2,.15)' : 'none') + ';color:inherit;font:inherit;font-size:13px;font-weight:' + (k === LAY ? 700 : 500) + ';cursor:pointer">' + (k === LAY ? '✓ ' : '') + LAYERS[k].n + '</button>').join('') + '<button type="button" data-k="_mbt" style="display:block;width:100%;text-align:left;min-height:34px;padding:0 10px;border:0;border-top:1px solid rgba(0,0,0,.12);border-radius:0;background:none;color:inherit;font:inherit;font-size:12px;cursor:pointer;opacity:.75">🔑 Token de Mapbox…</button>'; };
    b.addEventListener('click', e => { e.stopPropagation(); fill(); m.hidden = !m.hidden; if (cp && !m.hidden) { const r = b.getBoundingClientRect(); m.style.position = 'fixed'; m.style.top = Math.max(8, r.bottom + 6) + 'px'; m.style.right = Math.max(8, innerWidth - r.right) + 'px'; m.style.maxHeight = Math.max(160, innerHeight - r.bottom - 24) + 'px'; m.style.overflowY = 'auto'; m.style.zIndex = '60'; } });
    m.addEventListener('click', e => { e.stopPropagation(); const t = e.target.closest('[data-k]'); if (t) { if (t.dataset.k === '_mbt') { askMB(true); if (LAYERS[LAY].mb && !MBT()) setLayer('osm'); else { notify(); document.dispatchEvent(new Event('map-upd')); } } else setLayer(t.dataset.k); m.hidden = true; } });
    document.addEventListener('click', () => { m.hidden = true; });
    p.appendChild(b); p.appendChild(m);
  }

  let TOK = 0, TERR = 0;
  function tile(z, x, y, dk, ov) {
    const n = 1 << z; x = ((x % n) + n) % n;
    if (y < 0 || y >= n) return null;
    if (LAYERS[LAY].mb && !MBT()) return null;
    const url = ov ? LAYERS[LAY].o(z, x, y, dk) : LAYERS[LAY].u(z, x, y, dk);
    let e = TC.get(url);
    if (!e) {
      e = { ok: false, im: new Image() };
      e.im.onload = () => { e.ok = true; TOK++; notify(); };
      e.im.onerror = () => { e.err = true; TERR++; if (LAYERS[LAY].mb && !TOK && TERR >= 3) { for (const el of document.querySelectorAll('.mapst')) { el.textContent = 'Mapbox no devuelve teselas: revisa que el token sea correcto (menú Capas › Token de Mapbox) y tu conexión.'; el.hidden = false; } } else if (!TOK && TERR >= 4) { for (const el of document.querySelectorAll('.mapst')) { el.textContent = 'No se están descargando las teselas del mapa (OpenStreetMap). Revisa la conexión, un bloqueador de anuncios o un cortafuegos que bloquee tile.openstreetmap.org.'; el.hidden = false; } } };
      e.im.src = url; TC.set(url, e);
      if (TC.size > 500) TC.delete(TC.keys().next().value);
    }
    return e;
  }

  function draw(x, X, Y, W, H) {
    if (!ON) return false;
    const bx = X([0, 0]), ax = X([0, 1]) - bx, by = Y([0, 0]), ay = Y([1, 0]) - by;
    if (!(ax > 0) || !(ay < 0)) return false;
    const lo0 = -bx / ax, lo1 = (W - bx) / ax, la1 = -by / ay, la0 = (H - by) / ay, dk = dark();
    let z = Math.max(2, Math.min(LAYERS[LAY].z, Math.ceil(Math.log2(ax * 360 / 256) - 0.3)));
    let x0, x1, y0, y1;
    for (;;) {
      x0 = Math.floor(tileX(lo0, z)); x1 = Math.floor(tileX(lo1, z)); y0 = Math.floor(tileY(la1, z)); y1 = Math.floor(tileY(la0, z));
      if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 90 || z <= 2) break;
      z--;
    }
    x.save();
    x.fillStyle = LAY === 'sat' ? '#1c1f23' : dk ? '#1c1f23' : '#eae6df'; x.fillRect(0, 0, W, H);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const e = tile(z, tx, ty, dk); if (!e || !e.ok) continue;
      const nw = [latOf(ty, z), lngOf(tx, z)], se = [latOf(ty + 1, z), lngOf(tx + 1, z)];
      const px = X(nw), py = Y(nw), qx = X(se), qy = Y(se);
      x.drawImage(e.im, px, py, qx - px + 0.7, qy - py + 0.7);
    }
    if (LAYERS[LAY].o) for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const e = tile(z, tx, ty, dk, true); if (!e || !e.ok) continue;
      const nw = [latOf(ty, z), lngOf(tx, z)], se = [latOf(ty + 1, z), lngOf(tx + 1, z)];
      const px = X(nw), py = Y(nw), qx = X(se), qy = Y(se);
      x.drawImage(e.im, px, py, qx - px + 0.7, qy - py + 0.7);
    }
    if (LAYERS[LAY].bike) try { bikeDraw(x, X, Y, lo0, lo1, la0, la1); } catch (e) {}
    x.font = '10px system-ui, sans-serif'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
    const at = LAYERS[LAY].at; try { layerBtn(x.canvas); } catch (e) {}
    x.strokeStyle = dk ? 'rgba(20,22,25,.9)' : 'rgba(255,255,255,.9)'; x.lineWidth = 3; x.strokeText(at, W - 6, H - 5);
    x.fillStyle = dk ? '#d7d3cb' : '#33302b'; x.fillText(at, W - 6, H - 5); x.textAlign = 'left';
    x.restore();
    return true;
  }

  /* ----- carreteras (Overpass) para el creador de rutas ----- */
  const HW = { p: ['primary', 'primary_link'], s: ['secondary', 'secondary_link'], t: ['tertiary', 'tertiary_link'], u: ['unclassified', 'road'],
    r: ['residential', 'living_street', 'service'], c: ['cycleway'], k: ['track'], a: ['path', 'bridleway'] };
  const OVP = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  const LC = new Map();
  async function lines(box, cls) {
    const use = cls.filter(c => HW[c]); if (!use.length) return [];
    const s = box[0], n = box[1], w = box[2], e = box[3];
    const key = [s, n, w, e].map(v => v.toFixed(3)).join(',') + '|' + use.join('');
    if (LC.has(key)) return LC.get(key);
    const rev = {}; for (const c of use) for (const h of HW[c]) rev[h] = c;
    const q = '[out:json][timeout:60];way["highway"~"^(' + Object.keys(rev).join('|') + ')$"](' + s.toFixed(5) + ',' + w.toFixed(5) + ',' + n.toFixed(5) + ',' + e.toFixed(5) + ');out geom;';
    let last = null;
    for (const u of OVP) {
      try {
        const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) });
        if (!r.ok) { last = 'http ' + r.status; continue; }
        const j = await r.json(), out = [];
        for (const wy of j.elements || []) {
          const g = wy.geometry, c = rev[wy.tags && wy.tags.highway]; if (!g || g.length < 2 || !c) continue;
          const f = new Float64Array(g.length * 2); for (let i = 0; i < g.length; i++) { f[2 * i] = g[i].lat; f[2 * i + 1] = g[i].lon; }
          out.push({ f, c });
        }
        LC.set(key, out); if (LC.size > 6) LC.delete(LC.keys().next().value);
        return out;
      } catch (err) { last = String(err && err.message || err); }
    }
    console.warn('Overpass no disponible:', last);
    return [];
  }

  /* ----- altura del terreno (Terrarium z12) ----- */
  window.ELEV = (() => {
    const Z = 12, T = new Map(), PR = new Map(), terr = (r, g, b) => r * 256 + g + b / 256 - 32768;
    function load(k) {
      if (PR.has(k)) return PR.get(k);
      const [x, y] = k.split('_').map(Number);
      const p = new Promise(res => {
        const im = new Image(); im.crossOrigin = 'anonymous';
        im.onload = () => {
          try {
            const c = document.createElement('canvas'); c.width = c.height = 256;
            const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
            const d = g.getImageData(0, 0, 256, 256).data, h = new Float32Array(65536);
            for (let i = 0; i < 65536; i++) h[i] = terr(d[4 * i], d[4 * i + 1], d[4 * i + 2]);
            T.set(k, h);
          } catch (e) { T.set(k, null); }
          res();
        };
        im.onerror = () => { T.set(k, null); res(); };
        im.src = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + Z + '/' + x + '/' + y + '.png';
      });
      PR.set(k, p); return p;
    }
    function at(la, lo) {
      const fx = tileX(lo, Z), fy = tileY(la, Z), X = Math.floor(fx), Y = Math.floor(fy), h = T.get(X + '_' + Y);
      if (!h) return NaN;
      const px = (fx - X) * 255, py = (fy - Y) * 255, i = Math.min(254, Math.floor(py)), j = Math.min(254, Math.floor(px)), ay = py - i, ax = px - j, g = (r, c) => h[r * 256 + c];
      return g(i, j) * (1 - ax) * (1 - ay) + g(i, j + 1) * ax * (1 - ay) + g(i + 1, j) * (1 - ax) * ay + g(i + 1, j + 1) * ax * ay;
    }
    async function ensure(P) {
      const ks = new Set(); for (const p of P) ks.add(Math.floor(tileX(p[1], Z)) + '_' + Math.floor(tileY(p[0], Z)));
      await Promise.all([...ks].map(load));
    }
    return { at, ensure, covers: () => true, _terr: terr };
  })();

  /* flechas de dirección sobre un trazado (pts = [[px,py],...] en píxeles del lienzo) */
  function arrows(x, pts, o) {
    try {
      if (!pts || pts.length < 2) return;
      o = o || {};
      const W = o.W || 1e9, H = o.H || 1e9, gap = o.gap || 80, sz = o.size || 4.5;
      let acc = o.off != null ? o.off : gap / 2;
      x.save(); x.lineJoin = 'round'; x.lineCap = 'round';
      x.fillStyle = o.fill || 'rgba(255,255,255,.95)'; x.strokeStyle = o.stroke || 'rgba(20,22,25,.7)'; x.lineWidth = 1.2; x.globalAlpha = 1;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
        if (!(d > 0)) continue;
        if (acc > d) { acc -= d; continue; }
        const ang = Math.atan2(dy, dx), ca = Math.cos(ang), sa = Math.sin(ang);
        let t = acc;
        while (t <= d) {
          const px = a[0] + dx * t / d, py = a[1] + dy * t / d;
          if (px > -10 && px < W + 10 && py > -10 && py < H + 10) {
            x.beginPath();
            x.moveTo(px + ca * sz, py + sa * sz);
            x.lineTo(px - ca * sz * .8 - sa * sz * .8, py - sa * sz * .8 + ca * sz * .8);
            x.lineTo(px - ca * sz * .3, py - sa * sz * .3);
            x.lineTo(px - ca * sz * .8 + sa * sz * .8, py - sa * sz * .8 - ca * sz * .8);
            x.closePath(); x.stroke(); x.fill();
          }
          t += gap;
        }
        acc = t - d;
      }
      x.restore();
    } catch (e) {}
  }

  /* ----- carriles bici (Overpass), en verde, por celdas de z=11 ----- */
  const BC = new Map(), BZ = 11;
  async function bikeCell(cx, cy, key) {
    const w = lngOf(cx, BZ), e = lngOf(cx + 1, BZ), n = latOf(cy, BZ), s = latOf(cy + 1, BZ), bb = '(' + s.toFixed(5) + ',' + w.toFixed(5) + ',' + n.toFixed(5) + ',' + e.toFixed(5) + ')';
    const q = '[out:json][timeout:60];(way["highway"="cycleway"]' + bb + ';way["highway"]["cycleway"~"^(lane|track|opposite_lane|opposite_track)$"]' + bb + ';way["highway"]["cycleway:left"~"^(lane|track|opposite_lane|opposite_track)$"]' + bb + ';way["highway"]["cycleway:right"~"^(lane|track|opposite_lane|opposite_track)$"]' + bb + ';way["highway"]["cycleway:both"~"^(lane|track)$"]' + bb + ';);out geom;';
    for (const u of OVP) {
      try {
        const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) });
        if (!r.ok) continue;
        const j = await r.json(), out = [];
        for (const wy of j.elements || []) {
          const g = wy.geometry; if (!g || g.length < 2) continue;
          const f = new Float64Array(g.length * 2); for (let i = 0; i < g.length; i++) { f[2 * i] = g[i].lat; f[2 * i + 1] = g[i].lon; }
          out.push({ f, c: wy.tags && wy.tags.highway === 'cycleway' ? 1 : 0 });
        }
        BC.set(key, { ok: true, w: out }); notify(); return;
      } catch (err) {}
    }
    BC.set(key, { ok: false, t: Date.now() });
  }
  function bikeDraw(x, X, Y, lo0, lo1, la0, la1) {
    const x0 = Math.floor(tileX(lo0, BZ)), x1 = Math.floor(tileX(lo1, BZ)), y0 = Math.floor(tileY(la1, BZ)), y1 = Math.floor(tileY(la0, BZ));
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 12) return;
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; const q = [0, 0];
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const key = cx + '/' + cy; let c = BC.get(key);
      if (!c || (c.pending) || (!c.ok && c.t && Date.now() - c.t > 30000)) { if (!c || !c.pending) { BC.set(key, { pending: 1 }); bikeCell(cx, cy, key); } continue; }
      if (!c.ok) continue;
      for (const pass of [0, 1]) for (const wy of c.w) {
        const f = wy.f; x.beginPath();
        for (let i = 0; i < f.length; i += 2) { q[0] = f[i]; q[1] = f[i + 1]; const px = X(q), py = Y(q); i ? x.lineTo(px, py) : x.moveTo(px, py); }
        if (pass === 0) { x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = wy.c ? 4.5 : 3.8; } else { x.strokeStyle = wy.c ? '#0f8a3c' : '#5ccf7f'; x.lineWidth = wy.c ? 2.6 : 1.8; }
        x.stroke();
      }
    }
    x.restore();
  }

  window.BASEMAP = {
    arrows, draw, lines, layers: () => Object.keys(LAYERS).map(k => ({ k, n: LAYERS[k].n })), layer: () => LAY, setLayer, status: () => 'ok', listen: f => L.add(f), on: () => ON, has: () => true,
    set: v => { ON = !!v; try { localStorage.setItem('entrenos-map', ON ? '1' : '0'); } catch (e) {} notify(); document.dispatchEvent(new Event('map-upd')); },
    _t: { tileX, tileY, lngOf, latOf }
  };
  addEventListener('load', () => { for (const el of document.querySelectorAll('.mapst')) { el.textContent = ''; el.hidden = true; } });
})();
