/* Bike Date inc. · pestaña Forma (CTL / ATL / TSB) */
(()=>{
const W=document.getElementById('frmwrap');if(!W)return;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let CFG={ftp:270,fmax:167,frest:39};
const syncCfg=()=>{const c=(window.EN&&window.EN.cfg)||{};CFG={ftp:+c.ftp||270,fmax:+c.hrmax||167,frest:+c.hrmin||39,kg:+c.kg||67,vo2:+c.vo2||0}};
let RANGE=365,CACHE=null;
const D=()=>window.EN&&window.EN.DRV;
const nf=(n,d=0)=>isFinite(n)?n.toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const pad=n=>String(n).padStart(2,'0');
const dkey=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const trimp=(min,hr)=>{const x=Math.max(0,Math.min(1.1,(hr-CFG.frest)/(CFG.fmax-CFG.frest)));return min*x*0.64*Math.exp(1.92*x)};
function loadOf(m){
  const s=m.summary||{},h=(+s.moving_time||0)/3600;if(!(h>0))return null;
  const virt=m.sport_type==='VirtualRide';
  if(m.w>0){const IF=Math.min(1.3,(m.w*(virt?1:1.05))/CFG.ftp);return{tss:h*IF*IF*100,src:'p'}}
  if(m.h>0){const ref=trimp(60,CFG.frest+0.87*(CFG.fmax-CFG.frest));return{tss:trimp(h*60,m.h)/ref*100,src:'h'}}
  return{tss:h*36,src:'e'};
}
function compute(){
  const d=D();if(!d||!d.ready())return null;
  const L=d.metas().filter(m=>m.start_local);if(!L.length)return null;
  const day=new Map(),wk=new Map(),yr=new Map(),cov={p:0,h:0,e:0};
  const rc=[];
  for(const m of L){const t=new Date(m.start_local).getTime();if(!isFinite(t)||t<new Date('1995-01-01').getTime()||t>Date.now()+864e5)continue;
    const ld=loadOf(m);if(!ld)continue;const k=dkey(t),s=m.summary||{};
    const o=day.get(k)||{tss:0,h:0};o.tss+=ld.tss;o.h+=(+s.moving_time||0)/3600;day.set(k,o);
    rc.push({t,src:ld.src});
    const y=k.slice(0,4),Y=yr.get(y)||{h:0,km:0,el:0,tss:0,n:0,ctl:0};Y.h+=(+s.moving_time||0)/3600;Y.km+=(+s.distance||0)/1000;Y.el+=+s.elevation_gain||0;Y.tss+=ld.tss;Y.n++;yr.set(y,Y);
    const dt=new Date(t),mo=new Date(dt.getFullYear(),dt.getMonth(),dt.getDate());mo.setDate(mo.getDate()-((mo.getDay()+6)%7));const wk0=dkey(mo.getTime());
    const Wk=wk.get(wk0)||{h:0,km:0,el:0,tss:0};Wk.h+=(+s.moving_time||0)/3600;Wk.km+=(+s.distance||0)/1000;Wk.el+=+s.elevation_gain||0;Wk.tss+=ld.tss;wk.set(wk0,Wk)}
  const keys=[...day.keys()].sort();if(!keys.length)return null;
  const start=new Date(keys[0]+'T12:00:00'),end=new Date();end.setHours(12,0,0,0);
  const kc=1-Math.exp(-1/42),ka=1-Math.exp(-1/7);let ctl=0,atl=0;const S=[];
  for(let t=new Date(start);t<=end;t.setDate(t.getDate()+1)){
    const k=dkey(t),o=day.get(k),tss=o?o.tss:0,pc=ctl,pa=atl;
    ctl+=(tss-ctl)*kc;atl+=(tss-atl)*ka;S.push({k,ctl,atl,tsb:pc-pa,tss});
    const Y=yr.get(k.slice(0,4));if(Y&&ctl>Y.ctl)Y.ctl=ctl}
  const cut=Date.now()-90*864e5;let n=0;for(const r of rc)if(r.t>=cut){n++;cov[r.src]++}
  return{S,wk,yr,cov,n,days:S.length,adays:keys.length,nact:rc.length,first:keys[0]};
}
const state=t=>t>25?['Transición / muy descansado','#7c8aa0']:t>5?['Fresco: listo para rendir','#2ea043']:t>-10?['Neutral','#b97d00']:t>-30?['Zona productiva (cargando)','#2f6fde']:['Sobrecarga: riesgo de fatiga','#d1242f'];
const css=`#frmwrap{padding:12px 0 40px}.fm h2{margin:0 0 4px;font-size:1.25rem}.fm .sub{color:var(--mut);font-size:.9rem;margin-bottom:12px}
.fmg{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}
.fmc{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px}.fmc small{color:var(--mut);display:block;font-size:.78rem}.fmc b{font-size:1.7rem;display:block;line-height:1.2}.fmc i{font-style:normal;font-size:.78rem;color:var(--mut)}
.fmp{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin-bottom:12px}.fmp h3{margin:0 0 8px;font-size:1rem}
.fmp canvas{width:100%;height:230px;display:block}.fmb{display:flex;gap:6px;margin:0 0 8px;flex-wrap:wrap}.fmb button{min-height:32px;padding:2px 12px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--ink);cursor:pointer}.fmb button[aria-pressed=true]{background:var(--ink);color:var(--bg)}
.fmt{width:100%;border-collapse:collapse;font-size:.88rem}.fmt th,.fmt td{padding:5px 6px;text-align:right;border-bottom:1px solid var(--line)}.fmt th:first-child,.fmt td:first-child{text-align:left}.fmt th{color:var(--mut);font-weight:600}
.fmbar{display:inline-block;height:8px;border-radius:4px;background:#2f6fde;vertical-align:middle}.fmcfg{display:flex;gap:10px;flex-wrap:wrap;align-items:end}.fmcfg label{font-size:.8rem;color:var(--mut);display:flex;flex-direction:column;gap:2px}.fmcfg input{width:90px;min-height:34px;padding:2px 8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:inherit}
.fmn{color:var(--mut);font-size:.82rem;line-height:1.45}.fmlg{display:flex;gap:14px;font-size:.8rem;color:var(--mut);margin-top:4px;flex-wrap:wrap}.fmlg i{display:inline-block;width:12px;height:3px;margin-right:4px;vertical-align:middle;border-radius:2px}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
function chart(cv,S,span){
  const dpr=window.devicePixelRatio||1,w=cv.clientWidth,h=cv.clientHeight;if(!w)return;cv.width=w*dpr;cv.height=h*dpr;const g=cv.getContext('2d');g.scale(dpr,dpr);g.clearRect(0,0,w,h);
  const rc=v=>{const e=document.createElement('i');e.style.color='var('+v+')';cv.parentNode.appendChild(e);const c=getComputedStyle(e).color;e.remove();return c||'#888'},ink=rc('--mut'),ln=rc('--line');
  const n=S.length;if(n<2)return;const pl=34,pr=8,pt=8,mid=Math.round(h*0.62),pb=18;
  const mx=Math.max(10,...S.map(p=>Math.max(p.ctl,p.atl)))*1.1,tmx=Math.max(20,...S.map(p=>Math.abs(p.tsb)))*1.1;
  const X=i=>pl+(w-pl-pr)*i/(n-1),Y=v=>pt+(mid-pt-4)*(1-v/mx),Y2=v=>mid+4+(h-pb-mid-4)*(0.5-v/(2*tmx));
  g.font='11px system-ui,sans-serif';g.fillStyle=ink;g.strokeStyle=ln;g.lineWidth=1;
  for(let k=0;k<=4;k++){const v=mx*k/4,y=Y(v);g.beginPath();g.moveTo(pl,y);g.lineTo(w-pr,y);g.stroke();g.textAlign='right';g.fillText(Math.round(v),pl-4,y+4)}
  g.beginPath();g.moveTo(pl,Y2(0));g.lineTo(w-pr,Y2(0));g.stroke();g.textAlign='right';g.fillText('0',pl-4,Y2(0)+4);g.fillText('TSB',pl-4,Y2(tmx*.7));
  const bw=Math.max(1,(w-pl-pr)/n);
  for(let i=0;i<n;i++){const t=S[i].tsb;g.fillStyle=t>25?'#7c8aa0':t>5?'#2ea043':t>-10?'#d9a400':t>-30?'#2f6fde':'#d1242f';const y0=Y2(0),y1=Y2(t);g.globalAlpha=.75;g.fillRect(X(i)-bw/2,Math.min(y0,y1),bw,Math.max(1,Math.abs(y1-y0)));g.globalAlpha=1}
  const line=(key,col,wd)=>{g.beginPath();for(let i=0;i<n;i++){const x=X(i),y=Y(S[i][key]);i?g.lineTo(x,y):g.moveTo(x,y)}g.strokeStyle=col;g.lineWidth=wd;g.stroke()};
  line('atl','#d1242f',1.3);line('ctl','#2f6fde',2.4);
  /* divisiones del eje X: semanas (3 meses), meses (6 meses y 1 año), trimestres o años (más) */
  const MN=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'],mode=span<=100?'w':span<=400?'m':span<=1200?'q':'y',tk=[];
  for(let i=0;i<n;i++){const d=new Date(S[i].k+'T12:00:00'),dd=d.getDate(),mo=d.getMonth();
    if(mode==='w'&&d.getDay()===1)tk.push([i,pad(dd)+'/'+pad(mo+1)]);
    else if(mode==='m'&&dd===1)tk.push([i,MN[mo]+(mo===0?' '+String(d.getFullYear()).slice(2):'')]);
    else if(mode==='q'&&dd===1&&mo%3===0)tk.push([i,MN[mo]+' '+String(d.getFullYear()).slice(2)]);
    else if(mode==='y'&&dd===1&&mo===0)tk.push([i,String(d.getFullYear())])}
  g.save();g.strokeStyle=ln;g.globalAlpha=.55;g.setLineDash([2,3]);for(const [i] of tk){const x=X(i);g.beginPath();g.moveTo(x,pt);g.lineTo(x,h-pb);g.stroke()}g.restore();
  g.fillStyle=ink;g.textAlign='center';let lastX=-99;const gapMin=mode==='w'?36:30;
  for(const [i,t] of tk){const x=X(i);if(x<pl+8||x>w-pr-8)continue;if(x-lastX<gapMin)continue;g.fillText(t,x,h-4);lastX=x}
}
function render(){
  syncCfg();const d=D();
  if(!d||!d.ready()){W.innerHTML='<div class="fm"><h2>Forma</h2><p class="sub">Conecta Google Drive y lee tus actividades para ver tu estado de forma.</p></div>';return}
  CACHE=compute();const C=CACHE;
  if(!C){W.innerHTML='<div class="fm"><h2>Forma</h2><p class="sub">Aún no hay actividades con datos.</p></div>';return}
  const last=C.S[C.S.length-1],prev7=C.S[Math.max(0,C.S.length-8)],ramp=last.ctl-prev7.ctl,stt=state(last.tsb);
  const pcs=C.n?Math.round(100*C.cov.p/C.n):0,phs=C.n?Math.round(100*C.cov.h/C.n):0,pes=Math.max(0,100-pcs-phs);
  const rel=C.days>=180?'fiable':C.days>=42?'orientativa':'aún poco fiable (menos de 6 semanas)';
  const wks=[...C.wk.entries()].sort().slice(-12).reverse(),wmx=Math.max(1,...wks.map(e=>e[1].tss));
  W.innerHTML='<div class="fm"><h2>Estado de forma</h2><p class="sub">Calculado con tus '+nf(C.nact)+' actividades en '+nf(C.adays)+' días con salida (la primera, el '+esc(C.first.slice(8)+'/'+C.first.slice(5,7)+'/'+C.first.slice(0,4))+') · carga '+rel+'.</p>'+
   '<div class="fmg"><div class="fmc"><small>Fitness (CTL)</small><b style="color:#2f6fde">'+nf(last.ctl,0)+'</b><i>carga media 42 días</i></div>'+
   '<div class="fmc"><small>Fatiga (ATL)</small><b style="color:#d1242f">'+nf(last.atl,0)+'</b><i>carga media 7 días</i></div>'+
   '<div class="fmc"><small>Forma (TSB)</small><b style="color:'+stt[1]+'">'+(last.tsb>0?'+':'')+nf(last.tsb,0)+'</b><i>'+esc(stt[0])+'</i></div>'+
   '<div class="fmc"><small>Rampa 7 días</small><b>'+(ramp>0?'+':'')+nf(ramp,1)+'</b><i>'+(ramp>8?'subida muy rápida':ramp>5?'subida fuerte':ramp<-5?'bajada de carga':'ritmo estable')+'</i></div></div>'+
   '<div class="fmp"><h3>Evolución</h3><div class="fmb" id="fmr">'+[['3 meses',90],['6 meses',180],['1 año',365],['2 años',730],['3 años',1095],['Todo',99999]].map(r=>'<button type="button" data-r="'+r[1]+'" aria-pressed="'+(r[1]===RANGE)+'">'+r[0]+'</button>').join('')+'</div><canvas id="fmcv"></canvas>'+
   '<div class="fmlg"><span><i style="background:#2f6fde"></i>Fitness (CTL)</span><span><i style="background:#d1242f"></i>Fatiga (ATL)</span><span>Barras: forma (TSB)</span></div></div>'+
   '<div class="fmp"><h3>Últimas 12 semanas</h3><table class="fmt"><tr><th>Semana del</th><th>Carga</th><th></th><th>Horas</th><th>km</th><th>Desnivel</th></tr>'+wks.map(([k,v])=>'<tr><td>'+esc(k.slice(8)+'/'+k.slice(5,7))+'</td><td>'+nf(v.tss)+'</td><td style="text-align:left"><span class="fmbar" style="width:'+Math.round(80*v.tss/wmx)+'px"></span></td><td>'+nf(v.h,1)+'</td><td>'+nf(v.km)+'</td><td>'+nf(v.el)+' m</td></tr>').join('')+'</table></div>'+
   '<div class="fmp"><h3>Tus parámetros</h3><div class="fmg" style="margin:0"><div class="fmc"><small>FTP</small><b>'+CFG.ftp+'<i> W</i></b></div><div class="fmc"><small>FC mín / máx</small><b>'+CFG.frest+' / '+CFG.fmax+'<i> ppm</i></b></div><div class="fmc"><small>Peso</small><b>'+nf(CFG.kg,1)+'<i> kg</i></b></div>'+(CFG.vo2?'<div class="fmc"><small>VO2máx</small><b>'+nf(CFG.vo2,1)+'</b></div>':'')+'</div><p class="fmn" style="margin-top:10px">Se cambian en Mis datos y ajustes (icono de perfil de arriba).</p>'+
   '<p class="fmn" style="margin-top:10px">Origen de la carga en los últimos 90 días: '+pcs+'% potencia · '+phs+'% pulso · '+pes+'% estimada por duración. Con potencia, la intensidad usa la potencia media ×1,05 (aproxima la normalizada) respecto a tu FTP; con pulso se usa TRIMP respecto a tu FC máx. y de reposo. Es una estimación de entrenamiento, no un diagnóstico médico.</p></div></div>';
  const cv=document.getElementById('fmcv');const draw=()=>chart(cv,RANGE>=99999?C.S:C.S.slice(-RANGE),RANGE>=99999?C.S.length:RANGE);draw();
  if(!W._ro&&window.ResizeObserver){W._ro=new ResizeObserver(()=>{if(CACHE&&TAB_ON()){const c=document.getElementById('fmcv');if(c)chart(c,RANGE>=99999?CACHE.S:CACHE.S.slice(-RANGE),RANGE>=99999?CACHE.S.length:RANGE)}});W._ro.observe(W)}
}
const TAB_ON=()=>{const b=document.getElementById('tab-frm');return b&&b.getAttribute('aria-selected')==='true'};
W.addEventListener('click',e=>{const b=e.target.closest('#fmr [data-r]');if(!b)return;RANGE=+b.dataset.r;render()});
document.addEventListener('change',e=>{const t=e.target;if(t&&t.matches&&t.matches('#ftp,#hrmax,#hrmin,#kg,#vo2,#height')&&TAB_ON())setTimeout(render,50)});
const tb=document.getElementById('tab-frm');if(tb)new MutationObserver(()=>{if(TAB_ON())render()}).observe(tb,{attributes:true,attributeFilter:['aria-selected']});
document.addEventListener('bd-connected',()=>setTimeout(()=>{if(TAB_ON())render()},2500));
window.BDFORMA={render,compute,cfg:()=>CFG};
})();
