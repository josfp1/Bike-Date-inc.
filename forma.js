/* Bike Date inc. · pestaña Forma (CTL / ATL / TSB) */
(()=>{
const W=document.getElementById('frmwrap');if(!W)return;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let css_extra='';let CFG={ftp:270,fmax:167,frest:39};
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
  if(m.w>0){const np=m.np>=m.w*.95&&m.np<=m.w*1.6?m.np:m.w*(virt?1.04:1.18),IF=Math.min(1.3,np/CFG.ftp);return{tss:h*IF*IF*100,src:'p',lv:IF<.73?0:IF<.89?1:2}}
  if(m.h>0){const ref=trimp(60,CFG.frest+0.87*(CFG.fmax-CFG.frest));const hrr=(m.h-CFG.frest)/Math.max(1,CFG.fmax-CFG.frest);return{tss:trimp(h*60,m.h)/ref*100,src:'h',lv:hrr<.6?0:hrr<.75?1:2}}
  return{tss:h*36,src:'e',lv:0};
}
function compute(){
  const d=D();if(!d||!d.ready())return null;
  const L=d.metas().filter(m=>m.start_local);if(!L.length)return null;
  const day=new Map(),wk=new Map(),yr=new Map(),cov={p:0,h:0,e:0};
  const rc=[],acts=[];
  for(const m of L){const t=new Date(m.start_local).getTime();if(!isFinite(t)||t<new Date('1995-01-01').getTime()||t>Date.now()+864e5)continue;
    const ld=loadOf(m);if(!ld)continue;const k=dkey(t),s=m.summary||{};
    const o=day.get(k)||{tss:0,h:0};o.tss+=ld.tss;o.h+=(+s.moving_time||0)/3600;day.set(k,o);
    rc.push({t,src:ld.src,np:ld.src==='p'&&m.np>=m.w*.95&&m.np<=m.w*1.6});acts.push({t,k,tss:ld.tss,lv:ld.lv,h:(+s.moving_time||0)/3600,km:(+s.distance||0)/1000,el:+s.elevation_gain||0,w:+m.w||0,hr:+m.h||0});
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
  const cut=Date.now()-90*864e5;let n=0,pwn=0,npn=0,pw90=0,np90=0;for(const r of rc){if(r.src==='p'){pwn++;if(r.np)npn++}if(r.t>=cut){n++;cov[r.src]++;if(r.src==='p'){pw90++;if(r.np)np90++}}}cov.pwn=pwn;cov.npn=npn;cov.pw90=pw90;cov.np90=np90;
  return{S,wk,yr,day,acts,cov,n,days:S.length,adays:keys.length,nact:rc.length,first:keys[0]};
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
css_extra=`
.fmh{background:var(--card);border:1px solid var(--line);border-left:5px solid var(--c);border-radius:14px;padding:14px;margin-bottom:12px}.fmh p{margin:6px 0 12px;color:var(--ink);font-size:.92rem;line-height:1.4}.fmht small{display:block;color:var(--mut);font-size:.78rem}.fmht b{font-size:1.45rem}.fmht span{color:var(--mut)}
.fmgb{display:flex;height:12px;border-radius:7px;overflow:visible;position:relative;margin-top:4px}.fmgb span{display:block;height:100%}.fmgb span:first-child{border-radius:7px 0 0 7px}.fmgb span:last-of-type{border-radius:0 7px 7px 0}.fmgb i{position:absolute;top:-4px;width:6px;height:20px;margin-left:-3px;border-radius:3px;background:var(--ink);box-shadow:0 0 0 2px var(--card)}
.fmgl{display:flex;font-size:.68rem;color:var(--mut);margin-top:6px}.fmgl span{text-align:center;overflow:hidden;white-space:nowrap}.fmgn{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:10px;font-size:.84rem;color:var(--mut)}
em.up{font-style:normal;color:#2ea043;font-weight:600}em.dn{font-style:normal;color:#d1242f;font-weight:600}.fmsb{display:flex;height:16px;border-radius:8px;overflow:hidden;background:var(--card2,#8882)}.fmsb span{display:block;height:100%}
.fmc i em{font-size:.78rem}.fmp canvas{width:100%}`;const st=document.createElement('style');st.textContent=css+css_extra;document.head.appendChild(st);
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

/* ===== bloques extra de Forma ===== */
const MON=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const BAND=[[-45,-30,'#d1242f'],[-30,-10,'#2f6fde'],[-10,5,'#d9a400'],[5,25,'#2ea043'],[25,35,'#7c8aa0']];
const gauge=(v,lo,hi,bands,fmt)=>{const c=Math.max(lo,Math.min(hi,v)),p=(c-lo)/(hi-lo)*100;return '<div class="fmgb">'+bands.map(b=>'<span style="width:'+((b[1]-b[0])/(hi-lo)*100)+'%;background:'+b[2]+'"></span>').join('')+'<i style="left:'+p+'%"></i></div><div class="fmgl">'+bands.map(b=>'<span style="width:'+((b[1]-b[0])/(hi-lo)*100)+'%">'+(b[3]||'')+'</span>').join('')+'</div>'};
const ADV=t=>t>25?'Si el descanso se alarga demasiado empiezas a perder forma. Buen momento para un bloque exigente o una prueba.':t>5?'Llegas con piernas frescas: buen momento para una salida exigente o una competición.':t>-10?'Carga de mantenimiento: ni muy fatigado ni especialmente fresco.':t>-30?'Estás cargando. Es donde se gana forma, pero necesita descanso para asimilarla.':'La fatiga es alta. Prioriza descanso o salidas muy suaves unos días.';
const mkey=k=>k.slice(0,7);
function mondayKeys(n){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));const out=[];for(let i=n-1;i>=0;i--){const x=new Date(d);x.setDate(x.getDate()-7*i);out.push(dkey(x.getTime()))}return out}
function sumRange(S,a,b){let t=0;for(let i=Math.max(0,S.length-b);i<S.length-a;i++)t+=S[i].tss;return t}
function aggAct(acts,d0,d1){const t0=Date.now()-d1*864e5,t1=Date.now()-d0*864e5;const r={n:0,h:0,km:0,el:0,tss:0,lv:[0,0,0]};for(const a of acts)if(a.t>=t0&&a.t<t1){r.n++;r.h+=a.h;r.km+=a.km;r.el+=a.el;r.tss+=a.tss;r.lv[a.lv||0]+=a.tss}return r}
const dl=(a,b,u,d)=>{if(!(b>0))return '';const p=(a-b)/b*100;return '<em class="'+(p>=0?'up':'dn')+'">'+(p>=0?'▲ ':'▼ ')+nf(Math.abs(p),0)+'%</em>'};
function monthly(acts){const M={};for(const a of acts){const k=mkey(a.k),o=M[k]||(M[k]={h:0,km:0,el:0,tss:0,n:0,e:0,en:0});o.h+=a.h;o.km+=a.km;o.el+=a.el;o.tss+=a.tss;o.n++;if(a.w>0&&a.hr>0){o.e+=a.w/a.hr;o.en++}}return M}
let MET='h';
const METS=[['h','Horas',1,' h'],['km','Distancia',0,' km'],['el','Desnivel',0,' m'],['tss','Carga',0,'']];
function setup(id){const cv=document.getElementById(id);if(!cv)return null;const dpr=window.devicePixelRatio||1,w=cv.clientWidth,h=cv.clientHeight;if(!w)return null;cv.width=w*dpr;cv.height=h*dpr;const g=cv.getContext('2d');g.scale(dpr,dpr);g.clearRect(0,0,w,h);
  const rc=v=>{const e=document.createElement('i');e.style.color='var('+v+')';cv.parentNode.appendChild(e);const c=getComputedStyle(e).color;e.remove();return c||'#888'};g.font='11px system-ui,sans-serif';return{g,w,h,ink:rc('--mut'),ln:rc('--line'),fg:rc('--ink')}}
function yaxis(c,mx,pl,pt,ph,fmt){const{g}=c;g.strokeStyle=c.ln;g.fillStyle=c.ink;g.lineWidth=1;g.textAlign='right';for(let k=0;k<=3;k++){const v=mx*k/3,y=pt+ph*(1-k/3);g.beginPath();g.moveTo(pl,y);g.lineTo(c.w-6,y);g.stroke();g.fillText(fmt?fmt(v):Math.round(v),pl-4,y+4)}}
function paintWeekly(C){const c=setup('fmwk');if(!c)return;const{g,w,h}=c,keys=mondayKeys(26),vals=keys.map(k=>(C.wk.get(k)||{tss:0}).tss);
  const pl=34,pr=6,pt=8,pb=18,ph=h-pt-pb,mx=Math.max(50,...vals)*1.1;yaxis(c,mx,pl,pt,ph);
  const bw=(w-pl-pr)/26;vals.forEach((v,i)=>{const x=pl+i*bw,bh=ph*v/mx;g.fillStyle=i===25?'#7aa5ee':'#2f6fde';g.fillRect(x+1.5,pt+ph-bh,bw-3,bh)});
  g.beginPath();let st=false;vals.forEach((v,i)=>{if(i<3)return;const a=(vals[i]+vals[i-1]+vals[i-2]+vals[i-3])/4,x=pl+(i+.5)*bw,y=pt+ph*(1-a/mx);st?g.lineTo(x,y):g.moveTo(x,y);st=true});g.strokeStyle='#fc4c02';g.lineWidth=2.2;g.stroke();
  g.fillStyle=c.ink;g.textAlign='center';keys.forEach((k,i)=>{if(i%4===3){g.fillText(k.slice(8)+'/'+k.slice(5,7),pl+(i+.5)*bw,h-4)}})}
function paintMonth(C){const c=setup('fmmo');if(!c)return;const{g,w,h}=c,M=monthly(C.acts),now=new Date(),keys=[];for(let i=11;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);keys.push(d.getFullYear()+'-'+pad(d.getMonth()+1))}
  const vals=keys.map(k=>(M[k]||{})[MET]||0),pl=38,pr=6,pt=8,pb=18,ph=h-pt-pb,mx=Math.max(1,...vals)*1.15,mt=METS.find(m=>m[0]===MET);
  yaxis(c,mx,pl,pt,ph,v=>nf(v,v<10?1:0));const bw=(w-pl-pr)/12;
  vals.forEach((v,i)=>{const x=pl+i*bw,bh=ph*v/mx;g.fillStyle=i===11?'#7aa5ee':'#2f6fde';g.fillRect(x+3,pt+ph-bh,bw-6,bh);if(v>0&&bw>26){g.fillStyle=c.fg;g.textAlign='center';g.fillText(nf(v,v<10?1:0),x+bw/2,pt+ph-bh-3)}});
  g.fillStyle=c.ink;g.textAlign='center';keys.forEach((k,i)=>g.fillText(MON[+k.slice(5)-1],pl+(i+.5)*bw,h-4))}
function paintEff(C){const c=setup('fmef');if(!c)return;const{g,w,h}=c,M=monthly(C.acts),now=new Date(),keys=[];for(let i=11;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);keys.push(d.getFullYear()+'-'+pad(d.getMonth()+1))}
  const vals=keys.map(k=>M[k]&&M[k].en>=2?M[k].e/M[k].en:null),ok=vals.filter(v=>v!=null);if(ok.length<2){g.fillStyle=c.ink;g.textAlign='center';g.fillText('Aún no hay suficientes salidas con potencia y pulso',w/2,h/2);return}
  const lo=Math.min(...ok)*.95,hi=Math.max(...ok)*1.05,pl=38,pr=10,pt=10,pb=18,ph=h-pt-pb,bw=(w-pl-pr)/12;
  g.strokeStyle=c.ln;g.fillStyle=c.ink;g.textAlign='right';for(let k=0;k<=3;k++){const v=lo+(hi-lo)*k/3,y=pt+ph*(1-k/3);g.beginPath();g.moveTo(pl,y);g.lineTo(w-pr,y);g.stroke();g.fillText(nf(v,2),pl-4,y+4)}
  g.beginPath();let st=false;vals.forEach((v,i)=>{if(v==null)return;const x=pl+(i+.5)*bw,y=pt+ph*(1-(v-lo)/(hi-lo));st?g.lineTo(x,y):g.moveTo(x,y);st=true});g.strokeStyle='#2cc4b0';g.lineWidth=2.2;g.stroke();
  vals.forEach((v,i)=>{if(v==null)return;const x=pl+(i+.5)*bw,y=pt+ph*(1-(v-lo)/(hi-lo));g.beginPath();g.arc(x,y,3.2,0,7);g.fillStyle='#2cc4b0';g.fill()});
  g.fillStyle=c.ink;g.textAlign='center';keys.forEach((k,i)=>g.fillText(MON[+k.slice(5)-1],pl+(i+.5)*bw,h-4))}
function paintHeat(C){const cv0=document.getElementById('fmhm');if(!cv0||!cv0.clientWidth)return;{const cs0=Math.min(22,(cv0.clientWidth-22-4)/26-2);cv0.style.height=(16+7*(cs0+2)+2)+'px'}const c=setup('fmhm');if(!c)return;const{g,w,h}=c,NW=26,pl=22,pt=16,gap=2,cs=Math.min(22,(w-pl-4)/NW-gap),keys=mondayKeys(NW),isDk=(()=>{const m=c.ln.match(/\d+/g)||[];return +m[0]<90})();
  const pal=isDk?['#1c2025','#16365f','#1f55a3','#2f6fde','#7aa5ee']:['#eceef0','#cfdcf3','#9db9ea','#5b8fe0','#2f6fde'];
  g.fillStyle=c.ink;g.textAlign='right';['L','','X','','V','','D'].forEach((t,r)=>{if(t)g.fillText(t,pl-5,pt+r*(cs+gap)+cs-3)});
  let lm=-1;keys.forEach((k,i)=>{const d=new Date(k+'T12:00:00');if(d.getMonth()!==lm&&d.getDate()<=7){lm=d.getMonth();g.textAlign='left';g.fillText(MON[lm],pl+i*(cs+gap),pt-5)}});
  const today=dkey(Date.now());keys.forEach((k,i)=>{for(let r=0;r<7;r++){const d=new Date(k+'T12:00:00');d.setDate(d.getDate()+r);const dk=dkey(d.getTime());if(dk>today)continue;const o=C.day.get(dk),v=o?o.tss:0,lv=v<=0?0:v<40?1:v<80?2:v<130?3:4;g.fillStyle=pal[lv];const x=pl+i*(cs+gap),y=pt+r*(cs+gap);g.beginPath();(g.roundRect?g.roundRect(x,y,cs,cs,3):g.rect(x,y,cs,cs));g.fill()}})}
const RHN=300,RHD=90;
function rhDays(){const R=(window.EN&&window.EN.rhr&&window.EN.rhr.all())||{},o=[];for(const k in R){const v=R[k];if(Array.isArray(v)&&v[1]>=RHN&&/^\d{4}-\d\d-\d\d$/.test(k))o.push({k,t:Date.parse(k+'T12:00:00'),v:v[0],n:v[1]})}return o.sort((a,b)=>a.t-b.t)}
function rhAvg(L,days,end){const t1=end,t0=end-days*864e5,x=L.filter(p=>p.t>t0&&p.t<=t1);return x.length?x.reduce((a,p)=>a+p.v,0)/x.length:null}
function rhHtml(){const L=rhDays();if(L.length<2)return'<div class="fmp"><h3>Pulso en reposo</h3><p class="fmn">Aún no hay datos. Si tu reloj Garmin deja en la carpeta «nuevas» los archivos diarios (los de las 01:00), pulsa «Buscar FIT nuevos en Drive» en el Feed y aparecerá aquí tu pulso en reposo de cada día.</p></div>';
  const last=L[L.length-1],a7=rhAvg(L,7,last.t),a30=rhAvg(L,30,last.t),pr=rhAvg(L,30,last.t-30*864e5),d=a7!=null&&a30!=null?a7-a30:null;
  const col=d==null?'#7c8aa0':d>=3?'#d1242f':d>=1.5?'#d9a400':'#2ea043',msg=d==null?'':d>=3?'Tu pulso en reposo está claramente por encima de lo habitual: posible fatiga acumulada, mal sueño o inicio de enfermedad.':d>=1.5?'Algo por encima de tu media de 30 días: vigila la recuperación.':d<=-2?'Por debajo de tu media: buena recuperación (o llevas un tiempo con menos carga).':'En tu rango habitual.';
  const dd=new Date(last.t);return'<div class="fmp"><h3>Pulso en reposo</h3><div class="fmg" style="margin:0 0 8px"><div class="fmc"><small>Último día ('+String(dd.getDate()).padStart(2,'0')+'/'+String(dd.getMonth()+1).padStart(2,'0')+')</small><b>'+last.v+' lpm</b></div><div class="fmc"><small>Media 7 días</small><b>'+nf(a7,1)+'</b></div><div class="fmc"><small>Media 30 días</small><b>'+nf(a30,1)+'</b>'+(pr!=null?'<i>antes: '+nf(pr,1)+'</i>':'')+'</div></div>'+(msg?'<p class="fmn" style="margin:0 0 6px"><b style="color:'+col+'">'+esc(d>=0?'+'+nf(d,1):nf(d,1))+' lpm</b> frente a tu media de 30 días. '+esc(msg)+'</p>':'')+'<canvas id="fmrh" style="height:170px"></canvas><div class="fmlg"><span><i style="background:#2f6fde"></i>Cada día</span><span><i style="background:#fc4c02"></i>Media móvil 7 días</span></div><p class="fmn" style="margin-top:6px">Es el 5 % más bajo de las lecturas de pulso del reloj durante el día (normalmente de la noche). Solo cuentan los días con suficientes lecturas ('+L.length+' días). Un aumento de varios días seguidos suele indicar fatiga.</p></div>'}
function paintRhr(){const c=setup('fmrh');if(!c)return;const{g,w,h}=c,L=rhDays();if(L.length<2)return;const t1=Date.now(),t0=t1-RHD*864e5,P=L.filter(p=>p.t>=t0);if(P.length<2)return;
  const lo=Math.floor(Math.min(...P.map(p=>p.v))-2),hi=Math.ceil(Math.max(...P.map(p=>p.v))+2),pl=34,pr=8,pt=8,pb=18,pw=w-pl-pr,ph=h-pt-pb,X=t=>pl+pw*(t-t0)/(t1-t0),Y=v=>pt+ph*(1-(v-lo)/(hi-lo));
  g.strokeStyle=c.ln;g.fillStyle=c.ink;g.lineWidth=1;g.textAlign='right';for(let k=0;k<=3;k++){const v=lo+(hi-lo)*k/3,y=Y(v);g.beginPath();g.moveTo(pl,y);g.lineTo(w-pr,y);g.stroke();g.fillText(Math.round(v),pl-4,y+4)}
  g.textAlign='center';for(let k=0;k<=3;k++){const t=t0+(t1-t0)*k/3,d=new Date(t);g.fillText(String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0'),Math.min(w-14,Math.max(pl+10,X(t))),h-4)}
  g.fillStyle='#2f6fde';for(const p of P){g.beginPath();g.arc(X(p.t),Y(p.v),3,0,7);g.fill()}
  g.beginPath();let st=false;for(const p of P){const a=rhAvg(L,7,p.t);if(a==null)continue;const x=X(p.t),y=Y(a);st?g.lineTo(x,y):g.moveTo(x,y);st=true}g.strokeStyle='#fc4c02';g.lineWidth=2.4;g.lineJoin='round';g.stroke()}
function paintAll(){const C=CACHE;if(!C)return;try{paintWeekly(C);paintMonth(C);paintEff(C);paintHeat(C);paintRhr()}catch(e){}}
document.addEventListener('rhr-upd',()=>{if(CACHE&&TAB_ON())render()});
let RHPULL=false;
function extraHtml(C,last){
  const S=C.S,acute=sumRange(S,0,7),chr=sumRange(S,0,28)/4,ratio=chr>0?acute/chr:0,rz=ratio<.8?['Carga baja','#7c8aa0','Estás por debajo de tu ritmo habitual: recuperas, pero si se alarga pierdes forma.']:ratio<=1.3?['Carga óptima','#2ea043','La última semana está dentro de tu rango habitual: progresión sostenible.']:ratio<=1.5?['Carga alta','#d9a400','Has subido bastante respecto a tu media de 4 semanas: vigila la recuperación.']:['Carga muy alta','#d1242f','Subida brusca frente a tu media: es cuando más aumenta el riesgo de fatiga o lesión.'];
  const lo=chr*.8,hi=chr*1.3,c28=aggAct(C.acts,0,28),p28=aggAct(C.acts,28,56),tot=c28.lv[0]+c28.lv[1]+c28.lv[2],pc=i=>tot>0?Math.round(100*c28.lv[i]/tot):0;
  const names=['Aeróbica baja','Aeróbica alta','Intensa'],cols=['#2cc4b0','#d9a400','#d1242f'];
  const ctl28=S[Math.max(0,S.length-29)].ctl,dc=last.ctl-ctl28;
  const c5=new Date();c5.setFullYear(c5.getFullYear()-5);const K5=dkey(c5.getTime());
  let pk=S.find(p=>p.k>=K5)||S[0];for(const p of S)if(p.k>=K5&&p.ctl>pk.ctl)pk=p;
  let bw='',bv=0;for(const [k,v] of C.wk)if(k>=K5&&v.tss>bv){bv=v.tss;bw=k}
  let streak=0;{const ks=mondayKeys(200).reverse();for(const k of ks){if((C.wk.get(k)||{tss:0}).tss>0)streak++;else if(k===ks[0])continue;else break}}
  const dom=pc(0)>=70?'Base aeróbica':pc(1)>=40?'Umbral / tempo':pc(2)>=25?'Alta intensidad':'Mixto';
  const miss=[];if(tot>0){if(pc(1)<10)miss.push('falta trabajo de umbral / tempo');if(pc(2)<3)miss.push('falta algo de intensidad alta');if(pc(0)<50)miss.push('poca base aeróbica suave')}
  const hero='<div class="fmh" style="--c:'+state(last.tsb)[1]+'"><div class="fmht"><small>Tu estado hoy</small><b>'+esc(state(last.tsb)[0])+'</b></div><p>'+esc(ADV(last.tsb))+'</p>'+gauge(last.tsb,-45,35,BAND.map((b,i)=>[b[0],b[1],b[2],['Sobrecarga','Productiva','Neutral','Fresco','Descans.'][i]]))+'<div class="fmgn"><span>TSB '+(last.tsb>0?'+':'')+nf(last.tsb,0)+'</span><span>Fitness '+nf(last.ctl,0)+' '+(dc>=0?'<em class="up">▲ '+nf(dc,1)+'</em>':'<em class="dn">▼ '+nf(-dc,1)+'</em>')+' en 4 semanas</span></div></div>';
  const ratioH='<div class="fmp"><h3>Ratio de carga</h3><div class="fmht" style="--c:'+rz[1]+'"><b style="color:'+rz[1]+'">'+nf(ratio,2)+'</b><span> · '+rz[0]+'</span></div>'+gauge(ratio,0,2,[[0,.8,'#7c8aa0','Baja'],[.8,1.3,'#2ea043','Óptima'],[1.3,1.5,'#d9a400','Alta'],[1.5,2,'#d1242f','Muy alta']])+'<p class="fmn" style="margin-top:8px">'+esc(rz[2])+'</p><p class="fmn">Carga de 7 días: <b>'+nf(acute)+'</b> · rango recomendado según tus últimas 4 semanas: <b>'+nf(lo)+' – '+nf(hi)+'</b>.</p></div>';
  const sum='<div class="fmp"><h3>Últimos 28 días</h3><div class="fmg" style="margin:0">'+[['Salidas',c28.n,p28.n,0,''],['Horas',c28.h,p28.h,1,' h'],['Distancia',c28.km,p28.km,0,' km'],['Desnivel',c28.el,p28.el,0,' m']].map(r=>'<div class="fmc"><small>'+r[0]+'</small><b>'+nf(r[1],r[3])+'<i>'+r[4]+'</i></b><i>'+dl(r[1],r[2])+' vs 28 d antes</i></div>').join('')+'</div></div>';
  const inten='<div class="fmp"><h3>Distribución de la intensidad</h3><div class="fmsb">'+[0,1,2].map(i=>'<span style="width:'+pc(i)+'%;background:'+cols[i]+'" title="'+names[i]+'"></span>').join('')+'</div><div class="fmlg">'+[0,1,2].map(i=>'<span><i style="background:'+cols[i]+'"></i>'+names[i]+' '+pc(i)+'%</span>').join('')+'</div>'+(tot>0?'<p class="fmn" style="margin-top:8px">Foco de los últimos 28 días: <b>'+dom+'</b>'+(miss.length?' · '+esc(miss.join(', '))+'.':'.')+'</p>':'<p class="fmn">Sin salidas en los últimos 28 días.</p>')+'<p class="fmn" style="margin-top:6px">Se clasifica cada salida por su intensidad media (potencia o pulso), ponderada por la carga. Es una aproximación: una salida con series cuenta por su media.</p></div>';
  const wk='<div class="fmp"><h3>Carga semanal · 26 semanas</h3><canvas id="fmwk" style="height:170px"></canvas><div class="fmlg"><span><i style="background:#2f6fde"></i>Carga de la semana</span><span><i style="background:#fc4c02"></i>Media móvil 4 semanas</span></div></div>';
  const heat='<div class="fmp"><h3>Constancia · 26 semanas</h3><canvas id="fmhm" style="height:150px"></canvas><div class="fmlg"><span>Cada cuadro es un día; más azul = más carga</span></div></div>';
  const mo='<div class="fmp"><h3>Tendencia mensual</h3><div class="fmb" id="fmmb">'+METS.map(m=>'<button type="button" data-m="'+m[0]+'" aria-pressed="'+(m[0]===MET)+'">'+m[1]+'</button>').join('')+'</div><canvas id="fmmo" style="height:190px"></canvas></div>';
  const ef='<div class="fmp"><h3>Eficiencia aeróbica (potencia / pulso)</h3><canvas id="fmef" style="height:170px"></canvas><p class="fmn" style="margin-top:6px">Vatios medios por cada pulsación media, por mes (salidas con potencia y pulso). Si sube, produces más potencia con el mismo esfuerzo cardiaco.</p></div>';
  const rec='<div class="fmp"><h3>Hitos · últimos 5 años</h3><div class="fmg" style="margin:0"><div class="fmc"><small>Mejor fitness</small><b>'+nf(pk.ctl,0)+'</b><i>'+esc(pk.k.slice(8)+'/'+pk.k.slice(5,7)+'/'+pk.k.slice(0,4))+'</i></div><div class="fmc"><small>Semana de más carga</small><b>'+nf(bv)+'</b><i>'+(bw?esc(bw.slice(8)+'/'+bw.slice(5,7)+'/'+bw.slice(0,4)):'')+'</i></div><div class="fmc"><small>Semanas seguidas</small><b>'+streak+'</b><i>con alguna salida</i></div><div class="fmc"><small>Fitness ahora vs mejor</small><b>'+(pk.ctl>0?nf(100*last.ctl/pk.ctl,0):'—')+'%</b><i>de tu mejor de 5 años</i></div></div></div>';
  return{hero,ratioH,sum,inten,wk,heat,mo,ef,rec}
}
const PLAN27={q:["3x8 min a 240-250 W, 4 min suaves entre series", "Sin series: todo suave", "4x8 min a 240-250 W, 4 min suaves entre series", "5x4 min a 285-295 W, 4 min suaves entre series", "Por definir en la revision anterior", "Test de FTP: calienta 20 min con 3 aceleraciones de 1 min, 5 min fuertes, 10 min suaves y 20 min a tope desde unos 285 W. FTP = media de los 20 min x 0,95. Si notas dolor, para"],w:[[1,"2027-01-04","2027-01-10","c",10.0,225,5],[2,"2027-01-11","2027-01-17","c",10.0,225,0],[3,"2027-01-18","2027-01-24","c",10.0,225,0],[4,"2027-01-25","2027-01-31","d",6.5,145,1],[5,"2027-02-01","2027-02-07","c",10.0,225,2],[6,"2027-02-08","2027-02-14","c",10.0,225,2],[7,"2027-02-15","2027-02-21","c",10.0,225,2],[8,"2027-02-22","2027-02-28","d",6.5,145,1],[9,"2027-03-01","2027-03-07","c",10.0,225,3],[10,"2027-03-08","2027-03-14","c",10.0,225,3],[11,"2027-03-15","2027-03-21","c",10.0,225,3],[12,"2027-03-22","2027-03-28","d",6.5,145,1],[13,"2027-03-29","2027-04-04","c",13.5,300,3],[14,"2027-04-05","2027-04-11","c",13.5,300,4],[15,"2027-04-12","2027-04-18","c",13.5,300,4],[16,"2027-04-19","2027-04-25","d",7.5,170,1],[17,"2027-04-26","2027-05-02","c",13.5,300,4],[18,"2027-05-03","2027-05-09","c",13.5,300,4],[19,"2027-05-10","2027-05-16","c",13.5,300,4],[20,"2027-05-17","2027-05-23","d",7.5,170,1],[21,"2027-05-24","2027-05-30","c",13.5,300,4],[22,"2027-05-31","2027-06-06","c",13.5,300,4],[23,"2027-06-07","2027-06-13","c",13.5,300,4],[24,"2027-06-14","2027-06-20","d",7.5,170,1],[25,"2027-06-21","2027-06-27","c",13.5,300,4],[26,"2027-06-28","2027-07-04","c",13.5,300,4],[27,"2027-07-05","2027-07-11","c",13.5,300,4],[28,"2027-07-12","2027-07-18","d",7.0,155,1],[29,"2027-07-19","2027-07-25","c",13.5,300,4],[30,"2027-07-26","2027-08-01","c",13.5,300,4],[31,"2027-08-02","2027-08-08","c",13.5,300,4],[32,"2027-08-09","2027-08-15","d",7.0,155,1],[33,"2027-08-16","2027-08-22","c",13.5,300,4],[34,"2027-08-23","2027-08-29","c",13.5,300,4],[35,"2027-08-30","2027-09-05","c",13.5,300,4],[36,"2027-09-06","2027-09-12","d",7.0,155,1],[37,"2027-09-13","2027-09-19","c",13.5,300,4],[38,"2027-09-20","2027-09-26","c",13.5,300,4],[39,"2027-09-27","2027-10-03","c",13.5,300,4],[40,"2027-10-04","2027-10-10","d",7.0,155,1],[41,"2027-10-11","2027-10-17","c",13.5,300,4],[42,"2027-10-18","2027-10-24","c",13.5,300,4],[43,"2027-10-25","2027-10-31","c",13.5,300,4],[44,"2027-11-01","2027-11-07","d",7.0,155,1],[45,"2027-11-08","2027-11-14","c",10.0,225,4],[46,"2027-11-15","2027-11-21","c",10.0,225,4],[47,"2027-11-22","2027-11-28","c",10.0,225,4],[48,"2027-11-29","2027-12-05","d",7.0,155,1],[49,"2027-12-06","2027-12-12","c",10.0,225,4],[50,"2027-12-13","2027-12-19","c",10.0,225,4],[51,"2027-12-20","2027-12-26","c",10.0,225,4],[52,"2027-12-27","2028-01-02","d",7.0,155,1]],qt:[123,157.5,156,128.5],base:565};
const PLK='bd-plan27';let PST={q:{}};try{const s=JSON.parse(localStorage.getItem(PLK)||'null');if(s&&s.q)PST=s}catch(e){}
let PEDIT=0,PSYNC=false;
const planSave=()=>{PST.t=Date.now();try{localStorage.setItem(PLK,JSON.stringify(PST))}catch(e){}try{const f=window.EN&&window.EN.jsonFile;f&&f('bikedate-plan2027.json').write(PST)}catch(e){}};
async function planPull(){if(PSYNC)return;PSYNC=true;try{const f=window.EN&&window.EN.jsonFile;if(!f)return;const r=await f('bikedate-plan2027.json').read();if(r&&r.q&&(+r.t||0)>(+PST.t||0)){PST=r;try{localStorage.setItem(PLK,JSON.stringify(PST))}catch(e){}if(TAB_ON())render()}else if(r===null&&PST.t){planSave()}}catch(e){}}
const planQ=w=>PST.q[w[0]]!=null?PST.q[w[0]]:PLAN27.q[w[6]];
function planHtml(){
  const d=D();if(!d||!d.ready())return'';
  const isR=window.EN&&window.EN.isRide?window.EN.isRide:()=>true,wk=new Map(),dayM=new Map(),mk=t=>{const x=new Date(t);x.setHours(12,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return dkey(x.getTime())};
  for(const m of d.metas()){if(!m.start_local||!isR(m.sport_type))continue;const t=new Date(m.start_local).getTime();if(!isFinite(t))continue;const s=m.summary||{},h=(+s.moving_time||0)/3600;if(!(h>0))continue;
    const k=mk(t),o=wk.get(k)||{h:0,km:0,n:0,mx:0,q:false};o.h+=h;o.km+=(+s.distance||0)/1000;o.n++;if(h>o.mx)o.mx=h;{const dy=dkey(t),z=dayM.get(dy)||{h:0,km:0};z.h+=h;z.km+=(+s.distance||0)/1000;dayM.set(dy,z)}const ld=loadOf(m);if(ld&&ld.lv>=1&&h>=.5||new Date(t).getDay()===2&&dayM.get(dkey(t)).h>=1)o.q=true;wk.set(k,o)}
  const P=PLAN27.w,today=dkey(Date.now()),f1=x=>nf(x,1),H=x=>nf(x,1)+' h',day=k=>{const[y,m,dd]=k.split('-');return+dd+'/'+(+m)};
  const dd=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
  let ci=P.findIndex(w=>today>=w[1]&&today<=w[2]);const pre=ci<0&&today<P[0][1],post=ci<0&&today>P[51][2];if(ci<0)ci=pre?0:51;
  const cw=P[ci],got=wk.get(cw[1])||{h:0,km:0,n:0,mx:0,q:false},carga=cw[3]==='c',tg=cw[4],pct=got.h/tg,left=Math.max(0,tg-got.h),dleft=Math.max(1,dd(today,cw[2])+1);
  let msg,cls='ok';
  if(pre){msg=(today>='2027-01-01'?'Hoy es un día libre (1 a 3 de enero): no tiene objetivo, pero suma al año.':'El plan empieza el '+day(cw[1])+'/2027 (en '+dd(today,cw[1])+' días). Los días 1 a 3 de enero son libres: sin objetivo, pero suman al año.');cls='mu'}
  else if(post){msg='El plan ha terminado.';cls='mu'}
  else{const over=today>cw[2];
    if(pct>1.1)msg=carga?'Te has pasado. Mantén el objetivo de la semana siguiente, sin subirlo.':'Semana suave no respetada.',cls=carga?'wn':'bad';
    else if(pct>=.9)msg='En objetivo.';
    else if(over||today===cw[2]&&false)msg='Por debajo. No recuperes estas horas la semana que viene.',cls='wn';
    else msg='Llevas '+H(got.h)+' de '+H(tg)+'. Te faltan '+H(left)+' ('+f1(left/dleft)+' h al día hasta el domingo).',cls='mu'}
  /* año */
  let ph=0,pk=0,dh=0,dk=0;for(const w of P){const g=wk.get(w[1])||{h:0,km:0};dh+=g.h;dk+=g.km;if(w[2]<today){ph+=w[4];pk+=w[5]}else if(w[1]<=today){const fr=Math.min(1,(dd(w[1],today)+1)/7);ph+=w[4]*fr;pk+=w[5]*fr}}
  let fh=0,fk=0;for(const k of ['2027-01-01','2027-01-02','2027-01-03']){const z=dayM.get(k);if(z){fh+=z.h;fk+=z.km}}dh+=fh;dk+=fk;
  const qd=[0,0,0,0];for(const w of P){const q=Math.floor((+w[1].slice(5,7)-1)/3);qd[q]+=(wk.get(w[1])||{h:0}).h}
  const yr='<div class="pl-g"><div class="fmc"><small>Horas del año</small><b>'+nf(dh,0)+'<i> / 600 h</i></b><i>previstas hasta hoy: '+nf(ph,0)+' h ('+(dh-ph>=0?'+':'−')+nf(Math.abs(dh-ph),0)+')</i></div><div class="fmc"><small>Km del año</small><b>'+nf(dk,0)+'<i> / 13.400</i></b><i>previstos hasta hoy: '+nf(pk,0)+' ('+(dk-pk>=0?'+':'−')+nf(Math.abs(dk-pk),0)+')</i></div></div>'
   +'<p class="fmn" style="margin:6px 0 0">Trimestres: '+PLAN27.qt.map((t,i)=>'T'+(i+1)+' '+nf(qd[i],0)+'/'+nf(t,t%1?1:0)+' h').join(' · ')+(fh>0?' · Incluye '+nf(fh,1)+' h del 1 al 3 de enero (días libres)':'')+'</p><p class="fmn" style="margin:4px 0 0">El plan base suma '+PLAN27.base+' h. El resto, hasta 600, queda para tus viajes.</p>';
  /* próximas */
  const nx=P.slice(ci+(pre?0:1),ci+(pre?5:5)).slice(0,4);
  const tb='<table class="fmt pl-t"><tr><th>Sem.</th><th>Fechas</th><th>Tipo</th><th>Horas</th><th>km</th></tr>'+nx.map(w=>'<tr><td>'+w[0]+'</td><td>'+day(w[1])+' – '+day(w[2])+'</td><td>'+(w[3]==='c'?'Carga':'<b>Descarga</b>')+'</td><td>'+f1(w[4])+'</td><td>'+w[5]+'</td></tr>').join('')+'</table>';
  const qrow=carga||pre&&carga?'<div class="pl-q">'+(PEDIT===cw[0]?'<input id="plqi" value="'+esc(planQ(cw))+'" aria-label="Calidad de la semana"><button type="button" data-pq="ok">Guardar</button><button type="button" data-pq="no">Cancelar</button>':'<span>Calidad: <b>'+esc(planQ(cw))+'</b></span> <button type="button" data-pq="ed" title="Editar la sesión de calidad de esta semana">Editar</button>'+(PST.q[cw[0]]!=null?' <button type="button" data-pq="rs">Restaurar</button>':''))+'</div>':'';
  const css='<style>.pl-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:8px 0}.pl-st{font-weight:600;margin:6px 0}.pl-st.ok{color:#2ea043}.pl-st.wn{color:#d9a000}.pl-st.bad{color:#d1242f;font-size:1.05rem}.pl-st.mu{color:var(--mut);font-weight:500}.pl-t th,.pl-t td{text-align:left!important}.pl-q{margin:6px 0;display:flex;gap:8px;flex-wrap:wrap;align-items:center}.pl-q input{flex:1 1 260px;min-height:36px}.pl-q button{min-height:32px;font-size:.8rem;padding:0 10px}.pl-bar{height:10px;border-radius:6px;background:var(--line);overflow:hidden;margin:6px 0}.pl-bar i{display:block;height:100%;background:var(--ac)}.pl-ul{margin:4px 0 0;padding-left:18px;font-size:.92rem;line-height:1.5}</style>';
  const bar=Math.min(100,pct*100),lg=carga?3:2,act=!pre&&!post,free=today>='2027-01-01'&&today<'2027-01-04';
  /* reparto: martes, jueves, sábado y domingo */
  const rd5=x=>Math.round(x*2)/2,WD=['lunes','martes','miércoles','jueves','viernes','sábado','domingo'],wi=(new Date().getDay()+6)%7,tz=dayM.get(today)||{h:0,km:0};
  /* rodillo de 1:30 entre semana hasta el 28 de marzo y desde el 1 de noviembre; el resto del año, 2:30 en exterior */
  const rod=cw[0]<=12||cw[0]>=44,hA=rod?(carga?1.5:1):(carga?2.5:1.5),hB=hA,lgH=carga?(rod?4:4.5):Math.min(2.5,tg-2*hA-2),hC=tg-hA-hB-lgH,RT=w=>rod&&(w===1||w===3)?' · Rodillo':'';
  const PD=[{k:'r',h:0},{k:carga?'q':'e',h:hA},{k:'r',h:0},{k:'e',h:hB},{k:'r',h:0},{k:'l',h:lgH},{k:'e',h:hC}];
  const KN={r:'Descanso',q:'Series',e:'Suave',l:'Larga'};
  const DSC=(k,h,w)=>k==='r'?'Día libre: recuperas para la siguiente sesión.':k==='q'?esc(planQ(cw))+' · en total unas '+f1(h)+' h'+(rod?' de rodillo':'')+' con calentamiento y vuelta a la calma.':k==='l'?f1(h)+' h en Z1-Z2, sin forzar. Come y bebe desde el principio.':(rod&&(w===1||w===3)?'Rodillo suave de unas ':'Rodaje de unas ')+f1(h)+' h en Z1-Z2, conversando.';
  let rec=null;
  if(act){let t=PD[wi].k,th=PD[wi].h;const lgPend=got.mx<(carga?3:2),qPend=carga&&!got.q;
    if(t==='q'&&!qPend)t='e';if(t==='l'&&!lgPend)t='e';
    if(carga&&qPend&&wi===3&&t==='e'){t='q';th=PD[1].h}
    if(lgPend&&wi===6&&t!=='l'){t='l';th=lgH}
    if(got.h>=tg*.9&&!lgPend&&!qPend&&PD[wi].k!=='r')t='r';
    if(tz.h>0)rec={k:'dn',t:'Hoy ya has salido',d:H(tz.h)+' · '+nf(tz.km,0)+' km. '+(tg-got.h>0?'Te faltan '+H(Math.max(0,tg-got.h))+' esta semana.':'Semana completada.')};
    else rec={k:t,t:KN[t]==='Suave'?'Rodaje suave':KN[t]==='Larga'?'Salida larga':KN[t],d:t==='r'&&got.h>=tg*.9?'Ya has cumplido las horas de la semana. Descansa.':DSC(t,th,wi)}}
  else if(pre)rec={k:'r',t:'Antes del plan',d:free?'Día libre (1 a 3 de enero): sin objetivo, lo que te apetezca.':'Aún no empieza el plan (4 de enero). Sin objetivo: rueda suave o descansa.'};
  const tdy=rec?'<div class="pl-td '+rec.k+'"><small>HOY · '+WD[wi].toUpperCase()+' '+new Date().getDate()+'</small><b>'+rec.t+'</b><span>'+rec.d+'</span><em>Reparto fijo: martes, jueves, sábado y domingo. Si te saltas una sesión, no se recupera.</em></div>':'';
  const DL=['L','M','X','J','V','S','D'],dmx=Math.max(1,...DL.map((_,q)=>{const x=new Date(cw[1]+'T12:00:00');x.setDate(x.getDate()+q);return Math.max((dayM.get(dkey(x.getTime()))||{h:0}).h,PD[q].h)}));
  const dstrip='<div class="pl-wk">'+DL.map((l,q)=>{const x=new Date(cw[1]+'T12:00:00');x.setDate(x.getDate()+q);const kk=dkey(x.getTime()),z=dayM.get(kk)||{h:0},fut=kk>today,p=PD[q];return'<div class="'+(kk===today?'now ':'')+(fut?'fut':'')+'" title="'+day(kk)+': previsto '+(p.h?H(p.h):'descanso')+' · hecho '+H(z.h)+'"><em>'+l+'</em><u class="t'+p.k+'">'+KN[p.k]+'</u><small>'+(p.h?nf(p.h,1)+' h':'—')+'</small><span class="bx"><s style="height:'+(p.h/dmx*54).toFixed(0)+'px"></s><i style="height:'+(z.h>0?Math.max(4,z.h/dmx*54):0).toFixed(0)+'px"></i></span><small>'+(z.h>0?nf(z.h,1):'')+'</small></div>'}).join('')+'</div><p class="fmn" style="margin:0 0 4px">Barra gris = previsto · barra de color = hecho. Reparto semanal: martes '+(carga?'series':'suave')+', jueves suave, sábado larga y domingo suave.</p>';
  const chk=(ok,t)=>'<li class="'+(ok?'y':'')+'"><span>'+(ok?'✔':'○')+'</span><div>'+t+'</div></li>';
  const items=[1,3,5,6].map(q=>{const x=new Date(cw[1]+'T12:00:00');x.setDate(x.getDate()+q);const kk=dkey(x.getTime()),z=dayM.get(kk)||{h:0},p=PD[q],nm=WD[q][0].toUpperCase()+WD[q].slice(1),ok=act&&kk<=today&&z.h>=p.h*.7;
    return chk(ok,'<b>'+nm+' · '+(p.k==='q'?'Series':p.k==='l'?'Salida larga':'Rodaje suave')+RT(q)+' · '+f1(p.h)+' h</b><br>'+(p.k==='q'?esc(planQ(cw)):p.k==='l'?'Zonas Z1-Z2, sin forzar':'Zonas Z1-Z2'))});
  items.push('<li class="n"><span>–</span><div>Lunes, miércoles y viernes: descanso</div></li>');
  const ban='<div class="pl-ban '+(pre?'pl-pre':carga?'pl-ca':'pl-de')+'"><div class="pl-bh"><div><small>'+(free?'DÍAS LIBRES · 1 A 3 DE ENERO':pre?'EMPIEZA EN '+dd(today,cw[1])+' DÍAS':'SEMANA '+cw[0]+' DE 52')+'</small><b>'+(carga?'CARGA':'DESCARGA')+'</b><span>'+day(cw[1])+' – '+day(cw[2])+(pre?' · primera semana del plan':'')+'</span></div><div class="pl-bn"><b>'+f1(tg)+' h</b><span>'+cw[5]+' km</span></div></div>'
   +'<div class="pl-bt">Qué hacer esta semana</div><ul class="pl-ck">'+items.join('')+'</ul></div>';
  const cell=w=>{const g=wk.get(w[1])||{h:0},p=g.h/w[4],done=w[2]<today;let c=w[3]==='c'?'c':'d';if(done)c+=p>1.1?' ov':p>=.9?' ok':' lo';else if(w[1]<=today)c+=' cur';return'<i class="'+c+(w===cw&&act?' me':'')+'" title="Sem. '+w[0]+' ('+day(w[1])+'): '+(w[3]==='c'?'carga':'descarga')+' · '+f1(w[4])+' h'+(done||w[1]<=today?' · hecho '+f1(g.h)+' h':'')+'"></i>'};
  const strip='<div class="pl-yr"><i class="fr'+(free||today<'2027-01-01'&&false?' me':'')+'" title="1 a 3 de enero: días libres, suman al año"></i>'+P.map(cell).join('')+'</div><div class="fmlg"><span><i class="lg c"></i>Carga</span><span><i class="lg d"></i>Descarga</span><span><i class="lg ok"></i>Cumplida (90-110 %)</span><span><i class="lg lo"></i>Por debajo</span><span><i class="lg ov"></i>Pasada</span></div>';
  const css2='<style>.pl-ban{border-radius:16px;padding:16px 18px;color:#fff;margin:6px 0 12px}.pl-ban.pl-ca{background:linear-gradient(135deg,#fc4c02,#c2410c)}.pl-ban.pl-de{background:linear-gradient(135deg,#2ea043,#17794a)}.pl-ban.pl-pre{background:linear-gradient(135deg,#2f6fde,#1d4ea8)}.pl-bh{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap}.pl-bh small{display:block;font-size:.72rem;letter-spacing:.08em;opacity:.9}.pl-bh b{display:block;font-size:2rem;line-height:1.1}.pl-bh span{opacity:.92;font-size:.9rem}.pl-bn{text-align:right}.pl-bn b{font-size:1.9rem}.pl-bt{margin:12px 0 6px;font-weight:700;font-size:.85rem;letter-spacing:.04em;text-transform:uppercase;opacity:.95}.pl-ck{list-style:none;margin:0;padding:0;display:grid;gap:8px}.pl-ck li{display:flex;gap:10px;background:rgba(255,255,255,.16);border-radius:10px;padding:9px 12px;line-height:1.35}.pl-ck li>span{font-weight:700;width:1.2em}.pl-ck li.n{background:none;padding:2px 12px;opacity:.85}.pl-ck li.y{background:rgba(255,255,255,.3)}.pl-wk{display:flex;gap:6px;margin:8px 0}.pl-wk>div{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;text-align:center;min-width:0}.pl-wk em{font-style:normal;font-size:.8rem;font-weight:700;color:var(--mut)}.pl-wk .now em{color:var(--ac)}.pl-wk u{text-decoration:none;font-size:.66rem;font-weight:700;border-radius:8px;padding:2px 6px;color:#fff}.pl-wk u.tr{background:#7c8aa0}.pl-wk u.tq{background:#c026d3}.pl-wk u.te{background:#2f6fde}.pl-wk u.tl{background:#2ea043}.pl-wk small{font-size:.72rem;color:var(--mut);min-height:14px}.pl-wk .bx{display:flex;align-items:flex-end;gap:2px;height:56px;width:100%;justify-content:center}.pl-wk .bx s{display:block;width:38%;background:var(--line);border-radius:3px 3px 0 0}.pl-wk .bx i{display:block;width:38%;background:var(--ac);border-radius:3px 3px 0 0}.pl-wk .now{background:rgba(252,76,2,.07);border-radius:10px}.pl-days{display:flex;gap:6px;align-items:flex-end;height:96px;margin:8px 0}.pl-days>div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:2px;height:100%}.pl-days i{display:block;width:100%;background:var(--ac);border-radius:4px 4px 0 0}.pl-days .fut i{background:var(--line)}.pl-days em{font-style:normal;font-size:.75rem;color:var(--mut)}.pl-days .now em{color:var(--ac);font-weight:700}.pl-days small{font-size:.7rem;color:var(--mut);min-height:14px}.pl-yr{display:flex;flex-wrap:wrap;gap:3px;margin:6px 0}.pl-yr i{width:calc((100% - 52*3px)/53);min-width:9px;height:18px;border-radius:3px;background:var(--line)}.pl-yr i.c{background:#fdd3bf}.pl-yr i.d{background:#c3e8cf}.pl-yr i.ok{background:#2ea043}.pl-yr i.lo{background:#e3a008}.pl-yr i.ov{background:#d1242f}.pl-yr i.cur{outline:0}.pl-yr i.me{outline:2px solid var(--ink);outline-offset:1px}.pl-yr i.fr{background:repeating-linear-gradient(45deg,#b9c3d1,#b9c3d1 3px,#dfe5ec 3px,#dfe5ec 6px)}.fmlg i.lg{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:4px;vertical-align:middle}.fmlg i.lg.c{background:#fdd3bf}.fmlg i.lg.d{background:#c3e8cf}.fmlg i.lg.ok{background:#2ea043}.fmlg i.lg.lo{background:#e3a008}.fmlg i.lg.ov{background:#d1242f}</style>';
  const css3='<style>.pl-td{border-radius:14px;padding:12px 16px;margin:6px 0;border:2px solid var(--line);display:grid;gap:2px}.pl-td small{letter-spacing:.08em;font-size:.72rem;color:var(--mut)}.pl-td b{font-size:1.6rem;line-height:1.15}.pl-td span{font-size:.95rem}.pl-td em{font-style:normal;font-size:.75rem;color:var(--mut);margin-top:2px}.pl-td.r{border-color:#7c8aa0;background:rgba(124,138,160,.12)}.pl-td.r b{color:#7c8aa0}.pl-td.e{border-color:#2f6fde;background:rgba(47,111,222,.1)}.pl-td.e b{color:#2f6fde}.pl-td.q{border-color:#c026d3;background:rgba(192,38,211,.1)}.pl-td.q b{color:#c026d3}.pl-td.l{border-color:#2ea043;background:rgba(46,160,67,.1)}.pl-td.l b{color:#2ea043}.pl-td.dn{border-color:#2ea043}.pl-td.dn b{color:#2ea043}</style>';
  return css+css2+css3+'<div class="fmp" id="plan27"><h3>Plan 2027</h3>'+tdy+ban
   +'<div class="pl-g"><div class="fmc"><small>Horas de la semana</small><b>'+f1(got.h)+'<i> / '+f1(tg)+' h</i></b><i>faltan '+f1(left)+' h</i></div><div class="fmc"><small>Km de la semana</small><b>'+nf(got.km,0)+'<i> / '+cw[5]+'</i></b><i>referencia</i></div></div>'
   +'<div class="pl-bar"><i style="width:'+bar.toFixed(0)+'%"></i></div><p class="pl-st '+cls+'">'+esc(msg)+'</p>'+dstrip+qrow
   +'<h4 style="margin:14px 0 4px;font-size:.95rem">Las 52 semanas</h4>'+strip
   +'<h4 style="margin:14px 0 4px;font-size:.95rem">Año</h4>'+yr
   +'<h4 style="margin:14px 0 4px;font-size:.95rem">Próximas semanas</h4>'+tb
   +'<p class="fmn" style="margin-top:8px">Horas = tiempo en movimiento de todas tus salidas en bici (rodillo incluido; sin natación). Las horas que no hagas no se suman a las semanas siguientes. La «calidad hecha» es orientativa: se marca si alguna salida de la semana tuvo intensidad media alta.</p></div>'}
W.addEventListener('click',e=>{const b=e.target.closest('#plan27 [data-pq]');if(!b)return;const d=b.dataset.pq,P=PLAN27.w,today=dkey(Date.now());let ci=P.findIndex(w=>today>=w[1]&&today<=w[2]);if(ci<0)ci=today<P[0][1]?0:51;const wn=P[ci][0];
  if(d==='ed')PEDIT=wn;else if(d==='no')PEDIT=0;else if(d==='rs'){delete PST.q[wn];planSave()}else if(d==='ok'){const v=(document.getElementById('plqi')||{}).value;if(v&&v.trim()){PST.q[wn]=v.trim();planSave()}PEDIT=0}
  render()});
function render(){
  syncCfg();const d=D();
  if(!d||!d.ready()){W.innerHTML='<div class="fm"><h2>Forma</h2><p class="sub">Conecta Google Drive y lee tus actividades para ver tu estado de forma.</p></div>';return}
  if(!RHPULL&&window.EN&&window.EN.rhr){RHPULL=true;try{window.EN.rhr.pull()}catch(e){}}
  planPull();
  CACHE=compute();const C=CACHE;
  if(!C){W.innerHTML='<div class="fm"><h2>Forma</h2><p class="sub">Aún no hay actividades con datos.</p></div>';return}
  const last=C.S[C.S.length-1],prev7=C.S[Math.max(0,C.S.length-8)],ramp=last.ctl-prev7.ctl,stt=state(last.tsb);
  const pcs=C.n?Math.round(100*C.cov.p/C.n):0,phs=C.n?Math.round(100*C.cov.h/C.n):0,pes=Math.max(0,100-pcs-phs);
  const rel=C.days>=180?'fiable':C.days>=42?'orientativa':'aún poco fiable (menos de 6 semanas)';
  const X=extraHtml(C,last);const wks=[...C.wk.entries()].sort().slice(-12).reverse(),wmx=Math.max(1,...wks.map(e=>e[1].tss));
  W.innerHTML='<div class="fm"><h2>Estado de forma</h2><p class="sub">Calculado con tus '+nf(C.nact)+' actividades en '+nf(C.adays)+' días con salida (la primera, el '+esc(C.first.slice(8)+'/'+C.first.slice(5,7)+'/'+C.first.slice(0,4))+') · carga '+rel+'.</p>'+
   X.hero+'<div class="fmg"><div class="fmc"><small>Fitness (CTL)</small><b style="color:#2f6fde">'+nf(last.ctl,0)+'</b><i>carga media 42 días</i></div>'+
   '<div class="fmc"><small>Fatiga (ATL)</small><b style="color:#d1242f">'+nf(last.atl,0)+'</b><i>carga media 7 días</i></div>'+
   '<div class="fmc"><small>Forma (TSB)</small><b style="color:'+stt[1]+'">'+(last.tsb>0?'+':'')+nf(last.tsb,0)+'</b><i>'+esc(stt[0])+'</i></div>'+
   '<div class="fmc"><small>Rampa 7 días</small><b>'+(ramp>0?'+':'')+nf(ramp,1)+'</b><i>'+(ramp>8?'subida muy rápida':ramp>5?'subida fuerte':ramp<-5?'bajada de carga':'ritmo estable')+'</i></div></div>'+
   X.ratioH+X.inten+planHtml()+'<div class="fmp"><h3>Evolución</h3><div class="fmb" id="fmr">'+[['3 meses',90],['6 meses',180],['1 año',365],['2 años',730],['3 años',1095],['Todo',99999]].map(r=>'<button type="button" data-r="'+r[1]+'" aria-pressed="'+(r[1]===RANGE)+'">'+r[0]+'</button>').join('')+'</div><canvas id="fmcv"></canvas>'+
   '<div class="fmlg"><span><i style="background:#2f6fde"></i>Fitness (CTL)</span><span><i style="background:#d1242f"></i>Fatiga (ATL)</span><span>Barras: forma (TSB)</span></div></div>'+
   X.sum+X.wk+X.mo+X.ef+rhHtml()+X.rec+'<div class="fmp"><h3>Últimas 12 semanas</h3><table class="fmt"><tr><th>Semana del</th><th>Carga</th><th></th><th>Horas</th><th>km</th><th>Desnivel</th></tr>'+wks.map(([k,v])=>'<tr><td>'+esc(k.slice(8)+'/'+k.slice(5,7))+'</td><td>'+nf(v.tss)+'</td><td style="text-align:left"><span class="fmbar" style="width:'+Math.round(80*v.tss/wmx)+'px"></span></td><td>'+nf(v.h,1)+'</td><td>'+nf(v.km)+'</td><td>'+nf(v.el)+' m</td></tr>').join('')+'</table></div>'+
   '<div class="fmp"><h3>Tus parámetros</h3><div class="fmg" style="margin:0"><div class="fmc"><small>FTP</small><b>'+CFG.ftp+'<i> W</i></b></div><div class="fmc"><small>FC mín / máx</small><b>'+CFG.frest+' / '+CFG.fmax+'<i> ppm</i></b></div><div class="fmc"><small>Peso</small><b>'+nf(CFG.kg,1)+'<i> kg</i></b></div>'+(CFG.vo2?'<div class="fmc"><small>VO2máx</small><b>'+nf(CFG.vo2,1)+'</b></div>':'')+'</div><p class="fmn" style="margin-top:10px">Se cambian en Mis datos y ajustes (icono de perfil de arriba).</p>'+
   '<p class="fmn" style="margin-top:10px">Origen de la carga en los últimos 90 días: '+pcs+'% potencia · '+phs+'% pulso · '+pes+'% estimada por duración. <b>Potencia normalizada real en '+C.cov.np90+' de '+C.cov.pw90+' salidas con potencia (últimos 90 días) y en '+C.cov.npn+' de '+C.cov.pwn+' en total</b>: si en el móvil y en el PC no coincide, la distribución y el ratio saldrán distintos. Con potencia, la intensidad usa la potencia normalizada respecto a tu FTP (si falta, la media ×1,18 en la calle o ×1,04 en virtual); con pulso se usa TRIMP respecto a tu FC máx. y de reposo. Es una estimación de entrenamiento, no un diagnóstico médico.</p></div></div>';
  paintAll();const cv=document.getElementById('fmcv');const draw=()=>chart(cv,RANGE>=99999?C.S:C.S.slice(-RANGE),RANGE>=99999?C.S.length:RANGE);draw();
  if(!W._ro&&window.ResizeObserver){W._ro=new ResizeObserver(()=>{if(CACHE&&TAB_ON()){const c=document.getElementById('fmcv');if(c)chart(c,RANGE>=99999?CACHE.S:CACHE.S.slice(-RANGE),RANGE>=99999?CACHE.S.length:RANGE);paintAll()}});W._ro.observe(W)}
}
const TAB_ON=()=>{const b=document.getElementById('tab-frm');return b&&b.getAttribute('aria-selected')==='true'};
W.addEventListener('click',e=>{const mb=e.target.closest('#fmmb [data-m]');if(mb){MET=mb.dataset.m;for(const x of W.querySelectorAll('#fmmb [data-m]'))x.setAttribute('aria-pressed',x===mb);paintMonth(CACHE);return}const b=e.target.closest('#fmr [data-r]');if(!b)return;RANGE=+b.dataset.r;render()});
document.addEventListener('change',e=>{const t=e.target;if(t&&t.matches&&t.matches('#ftp,#hrmax,#hrmin,#kg,#vo2,#height')&&TAB_ON())setTimeout(render,50)});
const tb=document.getElementById('tab-frm');if(tb)new MutationObserver(()=>{if(TAB_ON())render()}).observe(tb,{attributes:true,attributeFilter:['aria-selected']});
document.addEventListener('bd-connected',()=>setTimeout(()=>{if(TAB_ON())render()},2500));
window.BDFORMA={render,compute,cfg:()=>CFG};
})();
