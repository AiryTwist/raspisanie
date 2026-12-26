/* Сгенерировано gimnastika/build_app.py — не править вручную */
/* Фигурка-манекен в стиле силуэтов учебника.
   Позу задаём направлениями частей тела (как в определениях учебника), рисуем на canvas.
   Оси: x — вправо от гимнаста, y — вверх, z — вперёд (куда смотрит гимнаст).
   Руки задаются относительно туловища, ноги — относительно таза (так и в учебнике:
   «положения рук определяются относительно туловища»).
   Слова направлений: up down fwd back out in (out/in — от тела/к телу, для левой руки зеркально),
   right left (абсолютно). Можно складывать: "down+0.3back". Префикс W: — в мировых осях. */
(function(){
const LEN = {head:10.5, neck:5, torso:50, sh:14, hip:7.5, ua:29, fa:25, hand:9, th:43, shin:41, foot:14, ankle:3};
const WID = {torso:17, torsoEdge:9, neck:8, ua:8, fa:6.2, hand:5, th:12.5, shin:8.6, foot:5.6};
const rad = d => d*Math.PI/180;
const V = {
  add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k], dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  len:a=>Math.hypot(a[0],a[1],a[2]), norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l];},
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
};
// матрицы 3×3 (массив строк)
const M = {
  I:()=>[[1,0,0],[0,1,0],[0,0,1]],
  mul:(A,B)=>A.map(r=>[0,1,2].map(j=>r[0]*B[0][j]+r[1]*B[1][j]+r[2]*B[2][j])),
  ap:(A,v)=>A.map(r=>r[0]*v[0]+r[1]*v[1]+r[2]*v[2]),
  rx:a=>{const c=Math.cos(rad(a)),s=Math.sin(rad(a)); return [[1,0,0],[0,c,-s],[0,s,c]];},   // + : верх наклоняется вперёд
  ry:a=>{const c=Math.cos(rad(a)),s=Math.sin(rad(a)); return [[c,0,s],[0,1,0],[-s,0,c]];},   // + : поворот направо
  rz:a=>{const c=Math.cos(rad(a)),s=Math.sin(rad(a)); return [[c,s,0],[-s,c,0],[0,0,1]];},   // + : наклон вправо
};
const rot = o => { o=o||{}; return M.mul(M.mul(M.ry(o.yaw||0), M.rz(o.roll||0)), M.rx(o.pitch||0)); };
const BASE = {up:[0,1,0],down:[0,-1,0],fwd:[0,0,1],back:[0,0,-1],right:[1,0,0],left:[-1,0,0]};
function dir(spec, side){   // side: +1 правая, -1 левая
  let v=[0,0,0];
  String(spec).split("+").forEach(t=>{ t=t.trim(); if(!t) return; const m=t.match(/^(-?[\d.]+)?\*?([a-z]+)$/); if(!m) throw new Error("dir "+spec);
    const k=m[1]===undefined?1:parseFloat(m[1]); let b;
    if(m[2]==="out") b=[side,0,0]; else if(m[2]==="in") b=[-side,0,0]; else b=BASE[m[2]];
    if(!b) throw new Error("dir "+spec); v=V.add(v,V.mul(b,k)); });
  return V.norm(v);
}
const mirror = (p,side) => [p[0]*side,p[1],p[2]];
// направление в нужной системе: "W:..." — мировые оси, иначе — оси части тела R
function wdir(spec, side, R){ if(Array.isArray(spec)) return M.ap(R, V.norm(spec)); if(String(spec).startsWith("W:")) return dir(spec.slice(2), side); return M.ap(R, dir(spec, side)); }

function ik(S, T, a, b, pole){   // два звена: плечо S, цель T, длины a,b, куда смотрит локоть
  let d=V.sub(T,S), L=V.len(d); const maxL=(a+b)*0.999; if(L>maxL){ d=V.mul(V.norm(d),maxL); L=maxL; }
  const u=V.norm(d), x=(a*a-b*b+L*L)/(2*L), h=Math.sqrt(Math.max(0,a*a-x*x));
  let p=V.sub(pole, V.mul(u, V.dot(pole,u))); if(V.len(p)<1e-6) p=[0,0,1]; p=V.norm(p);
  return V.add(S, V.add(V.mul(u,x), V.mul(p,h)));
}

// построить скелет: точки и отрезки по группам
function build(P){
  const Rp = rot(P.body);                      // таз
  const Rt = M.mul(Rp, rot(P.torso));          // поясница
  const arch = (P.torso||{}).arch || 0;        // грудной отдел: + наклон вперёд, − прогиб назад (относительно поясницы)
  const Rc = M.mul(Rt, M.rx(arch));            // грудь (от неё — руки и голова)
  const Rh = M.mul(Rc, rot(P.head));           // голова
  const hip=[0,0,0], up=M.ap(Rt,[0,1,0]), lat=M.ap(Rt,[1,0,0]), upC=M.ap(Rc,[0,1,0]), latC=M.ap(Rc,[1,0,0]);
  const WL = LEN.torso*0.45;
  const waist=V.add(hip,V.mul(up,WL));
  const shC=V.add(waist, V.mul(upC, LEN.torso-WL));
  const G = {torso:[], arms:{R:[],L:[]}, legs:{R:[],L:[]}, roots:{}};
  const seg=(arr,a,b,w,cap)=>arr.push({a,b,w,cap});
  // туловище: два четырёхугольника (грудь и поясница) + «позвоночник» из двух звеньев
  const shR=V.add(shC,V.mul(latC,LEN.sh)), shL=V.add(shC,V.mul(latC,-LEN.sh));
  const latP=M.ap(Rp,[1,0,0]);
  const hR=V.add(hip,V.mul(latP,LEN.hip+2.5)), hL=V.add(hip,V.mul(latP,-LEN.hip-2.5));
  const wR=V.add(waist,V.mul(lat,8.5)), wL=V.add(waist,V.mul(lat,-8.5));
  G.torso.push({poly:[V.add(shR,V.mul(upC,-3)),V.add(shL,V.mul(upC,-3)),wL,wR], w:WID.torsoEdge});
  G.torso.push({poly:[wR,wL,hL,hR], w:WID.torsoEdge});
  seg(G.torso, V.add(hip,V.mul(up,4)), waist, WID.torso);
  seg(G.torso, waist, V.add(shC,V.mul(upC,-4)), WID.torso);
  // шея и голова
  const hup=M.ap(Rh,[0,1,0]), hfw=M.ap(Rh,[0,0,1]);
  const neckTop=V.add(shC, V.mul(hup, LEN.neck));
  seg(G.torso, shC, neckTop, WID.neck);
  const hc=V.add(neckTop, V.mul(hup, LEN.head*0.95));
  G.torso.push({circle:hc, r:LEN.head});
  G.torso.push({circle:V.add(V.add(hc,V.mul(hfw,LEN.head*0.92)),V.mul(hup,-2)), r:2.6});   // нос — видно, куда смотрит голова
  G.roots.torso=[shR,shL,hR,hL];
  // руки
  for(const s of ["R","L"]){
    const side=s==="R"?1:-1, S=s==="R"?shR:shL, A=(P.arms||{})[s]||(P.arms||{}).both||{ua:"down+0.08out",fa:"down+0.1out"};
    let E,W,Hd;
    if(A.hand){   // цель кисти в осях туловища (от середины таза)
      const hv=mirror(A.hand,side); const T=V.add(waist, M.ap(Rc, [hv[0], hv[1]-WL, hv[2]]));
      E=ik(S,T,LEN.ua,LEN.fa+LEN.hand*0.5, wdir(A.pole||"out",side,Rc));
      const fd=V.norm(V.sub(T,E)); W=V.add(E,V.mul(fd,LEN.fa)); Hd=V.add(W,V.mul(fd,LEN.hand*0.8));
    } else {
      E=V.add(S, V.mul(wdir(A.ua,side,Rc), LEN.ua));
      const fd=wdir(A.fa||A.ua,side,Rc); W=V.add(E,V.mul(fd,LEN.fa));
      Hd=V.add(W,V.mul(A.hd?wdir(A.hd,side,Rc):fd, LEN.hand));
    }
    const g=G.arms[s]; seg(g,S,E,WID.ua); seg(g,E,W,WID.fa); seg(g,W,Hd,WID.hand);
    G.roots["arm"+s]=[S]; G["hand"+s]=V.add(W,V.mul(V.sub(Hd,W),0.45));
  }
  // ноги
  for(const s of ["R","L"]){
    const side=s==="R"?1:-1, Hh=V.add(hip, V.mul(latP, LEN.hip*side));
    const Lg=(P.legs||{})[s]||(P.legs||{}).both||{};
    const K=V.add(Hh, V.mul(wdir(Lg.th||"down",side,Rp), LEN.th));
    const shd=wdir(Lg.sh||Lg.th||"down",side,Rp);
    const A=V.add(K, V.mul(shd, LEN.shin));
    let fd = Lg.ft==="point" ? shd : wdir(Lg.ft||"fwd+0.12down",side,Rp);
    const T=V.add(A, V.mul(fd, LEN.foot));
    const g=G.legs[s]; seg(g,Hh,K,WID.th); seg(g,K,A,WID.shin); seg(g,A,T,WID.foot);
    g.push({circle:V.add(A,V.mul(shd,-1)), r:WID.shin*0.55});
    G.roots["leg"+s]=[Hh];
    G["feet"+s]=[A,T];
  }
  G.hip=hip; G.headC=hc;
  return G;
}

// проекция: view — угол обзора (0 — спереди, -90 — сбоку, гимнаст смотрит вправо)
function projector(view, tilt){   // tilt — взгляд сверху (градусы): 0 — сбоку, 30 — немного сверху, 90 — вид сверху
  const R=M.mul(M.rx(tilt||0), M.ry(view||0));
  return p=>{ const q=M.ap(R,p); return {x:-q[0], y:-q[1], z:q[2]}; };
}

function groupsOf(G){
  return [["torso",G.torso,G.roots.torso],["armR",G.arms.R,G.roots.armR],["armL",G.arms.L,G.roots.armL],["legR",G.legs.R,G.roots.legR],["legL",G.legs.L,G.roots.legL]];
}
function bboxOf(G, pr){
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  const pt=(p,r)=>{const q=pr(p); x0=Math.min(x0,q.x-r); x1=Math.max(x1,q.x+r); y0=Math.min(y0,q.y-r); y1=Math.max(y1,q.y+r);};
  groupsOf(G).forEach(([,items])=>items.forEach(it=>{ if(it.circle) pt(it.circle,it.r); else if(it.poly) it.poly.forEach(p=>pt(p,it.w/2)); else {pt(it.a,it.w/2); pt(it.b,it.w/2);} }));
  return {x0,x1,y0,y1};
}
// «пол»: самая низкая точка ног и таза (руки и голова могут быть ниже только если опираются)
function floorOf(G, pr, all){
  let y=-1e9; const t=p=>{ y=Math.max(y, pr(p).y); };
  if(all){ groupsOf(G).forEach(([,items])=>items.forEach(it=>{ if(it.circle) t(V.add(it.circle,[0,-it.r,0])); else if(!it.poly){t(it.a);t(it.b);} })); return y; }
  [...G.legs.R, ...G.legs.L].forEach(it=>{ if(!it.circle){t(it.a);t(it.b);} });
  t(V.add(G.hip,[0,-8,0]));
  return y;
}

function drawGroup(ctx, items, pr, extra, mode){
  ctx.lineCap="round"; ctx.lineJoin="round";
  for(const it of items){
    if(it.circle){ const q=pr(it.circle); ctx.beginPath(); ctx.arc(q.x,q.y,it.r+extra,0,Math.PI*2); ctx.fill(); }
    else if(it.poly){ ctx.beginPath(); it.poly.forEach((p,i)=>{const q=pr(p); i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);}); ctx.closePath(); ctx.lineWidth=it.w+extra*2; ctx.stroke(); ctx.fill(); }
    else { const a=pr(it.a), b=pr(it.b); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineWidth=it.w+extra*2; ctx.stroke(); }
  }
}

// ---------- позы из описания ----------
// строка "ноги|руки|ракурс" или объект {base, arm, view, body, torso, head, legs, arms, lift, at:[dx,dz], props:[…]}
function mergeLimbs(base, over){
  const exp = o => { o=o||{}; return {R:Object.assign({}, o.both||{}, o.R||{}), L:Object.assign({}, o.both||{}, o.L||{})}; };
  const b=exp(base), r={R:b.R, L:b.L}; if(!over) return r;
  const o=over;
  if(o.both){ r.R=Object.assign({}, r.R, o.both); r.L=Object.assign({}, r.L, o.both); }
  if(o.R) r.R=Object.assign({}, r.R, o.R); if(o.L) r.L=Object.assign({}, r.L, o.L);
  return r;
}
function resolve(spec){
  if(typeof spec==="string"){ const [leg, arm, view]=spec.split("|"); return pose(leg, arm||undefined, view!==undefined && view!=="" ? {view:+view} : {}); }
  const P = spec.base ? pose(spec.base, spec.arm||undefined) : {view:0, legs:{both:{th:"down",sh:"down"}}, arms:ARMS[spec.arm||"down"]};
  const R = Object.assign({}, P);
  ["view","tilt","lift","floorAll","props","at"].forEach(k=>{ if(spec[k]!==undefined) R[k]=spec[k]; });
  ["body","torso","head"].forEach(k=>{ if(spec[k]) R[k]=Object.assign({}, P[k]||{}, spec[k]); });
  if(spec.legs) R.legs=mergeLimbs(P.legs, spec.legs);
  if(spec.arms) R.arms=mergeLimbs(P.arms, spec.arms);
  return R;
}
// сдвинуть все точки скелета (каждый массив-точку — один раз)
function moveG(G, d){
  const seen=new Set();
  const walk=o=>{ if(!o || typeof o!=="object") return;
    if(Array.isArray(o) && o.length===3 && o.every(v=>typeof v==="number")){ if(!seen.has(o)){ seen.add(o); o[0]+=d[0]; o[1]+=d[1]; o[2]+=d[2]; } return; }
    (Array.isArray(o)?o:Object.values(o)).forEach(walk); };
  walk(G);
}
// ---------- снаряды и предметы (контуром, как в учебнике) ----------
function anchorOf(G, a){
  if(Array.isArray(a)) return V.add(G.hip, a);
  const mid=(p,q)=>V.mul(V.add(p,q),0.5);
  switch(a){
    case "handR": return G.handR; case "handL": return G.handL; case "hands": return mid(G.handR, G.handL);
    case "footR": return G.feetR[0]; case "footL": return G.feetL[0]; case "feet": return mid(G.feetR[0], G.feetL[0]);
    case "head": return G.headC; default: return G.hip;
  }
}
// детали снаряда в мировых осях: {seg:[p,q], w} или {circle:p, r, axis} или {toFloor:p}
function propParts(G, pr){
  const out=[], L=(a,b,w)=>out.push({seg:[a,b], w:w||2.2}), add=V.add, ax=n=>n==="z"?[0,0,1]:n==="y"?[0,1,0]:[1,0,0];
  let floorY=null;
  (G.props||[]).forEach(p=>{
    const A=add(anchorOf(G, p.at||"hip"), [p.dx||0, p.dy||0, p.dz||0]);
    if(p.floor!==undefined) floorY=A[1]-p.floor;
    const box=(c,sx,sy,sz,w)=>{ const v=[]; for(const i of [-1,1]) for(const j of [-1,1]) for(const k of [-1,1]) v.push(add(c,[i*sx/2,j*sy/2,k*sz/2]));
      [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]].forEach(([a,b])=>L(v[a],v[b],w||1.8)); };
    const legsTo=(pts)=>pts.forEach(q=>out.push({toFloor:q, w:2}));
    const t=p.type;
    if(t==="bar"){ const d=V.mul(ax(p.axis||"x"), (p.len||110)/2); out.push({bar:[V.sub(A,d), add(A,d)], w:3.6}); if(p.posts!==false) legsTo([V.sub(A,d), add(A,d)]); }
    else if(t==="bars"){   // параллельные брусья: две жерди вдоль оси z
      const sep=(p.sep||44)/2, d=V.mul(ax(p.axis||"z"), (p.len||170)/2), s2=V.mul(ax(p.axis==="x"?"z":"x"), sep);
      [add(A,s2), V.sub(A,s2)].forEach(c=>{ out.push({bar:[V.sub(c,d), add(c,d)], w:3.2}); if(p.posts!==false) legsTo([add(V.sub(c,d),V.mul(d,0.25)), V.sub(add(c,d),V.mul(d,0.25))]); }); }
    else if(t==="uneven"){   // брусья разной высоты: нижняя жердь у опоры, верхняя — dyHigh выше и dzHigh в сторону
      const d=V.mul(ax("x"), (p.len||120)/2), hi=add(A,[0,p.dyHigh||60,p.dzHigh||-60]);
      [A,hi].forEach(c=>{ out.push({bar:[V.sub(c,d), add(c,d)], w:3.2}); legsTo([V.sub(c,d), add(c,d)]); }); }
    else if(t==="ring"||t==="rings"){
      const hs = t==="rings" ? [G.handR, G.handL] : [A];
      hs.forEach(h=>{ out.push({circle:add(h,[0,3,0]), r:6.5, w:1.8}); L(add(h,[0,9.5,0]), add(h,[0,p.strap||80,0]), 1.6); }); }
    else if(t==="beam"){ const len=p.len||220, hh=p.h||9; const c=add(A,[0,-hh/2,0]); box(c, p.axis==="x"?len:10, hh, p.axis==="x"?10:len, 2);
      const e=V.mul(ax(p.axis==="x"?"x":"z"), len*0.38); legsTo([add(add(A,[0,-hh,0]),e), add(V.sub(A,e),[0,-hh,0])]); }
    else if(t==="horse"||t==="vault"){ const len=p.len||150, hh=p.h||30, w=p.w||34; const c=add(A,[0,-hh/2,0]); box(c, p.axis==="x"?len:w, hh, p.axis==="x"?w:len, 2);
      if(t==="horse"){ [-1,1].forEach(k=>{ const q=add(A, V.mul(ax(p.axis==="x"?"x":"z"), k*20)); L(q, add(q,[0,9,0]), 2); L(add(q,[0,9,-6]), add(q,[0,9,6]), 2.4); }); }
      const e=V.mul(ax(p.axis==="x"?"x":"z"), len*0.36); legsTo([add(add(A,[0,-hh,0]),e), add(V.sub(A,e),[0,-hh,0])]); }
    else if(t==="box"){ const n=p.n||4, hh=(p.h||100)/n, len=p.len||110, w=p.w||40; for(let i=0;i<n;i++){ const sh=(n-1-i)*4; box(add(A,[0,-hh*(i+0.5),0]), w+sh, hh, len+sh, 1.6); } }
    else if(t==="bench"){ const len=p.len||200, hh=p.h||28; box(add(A,[0,-3,0]), p.axis==="x"?len:24, 6, p.axis==="x"?24:len, 1.8);
      const e=V.mul(ax(p.axis==="x"?"x":"z"), len*0.4); legsTo([add(add(A,[0,-6,0]),e), add(V.sub(A,e),[0,-6,0])]); }
    else if(t==="wall"){   // гимнастическая стенка позади: стойки и перекладины
      const w=p.w||70, h=p.h||300, base=add(A,[0,0,p.dz||-18]); const bot=add(base,[0,-(p.down||110),0]);
      [-1,1].forEach(k=>L(add(bot,[k*w/2,0,0]), add(bot,[k*w/2,h,0]), 2.2));
      for(let y=12;y<h;y+=17) L(add(bot,[-w/2,y,0]), add(bot,[w/2,y,0]), 1.3); }
    else if(t==="mat"){ box(add(A,[0,-3,0]), p.w||90, 6, p.len||160, 1.4); }
    else if(t==="bridge"){ const c=add(A,[0,-6,0]); L(add(c,[0,-6,-40]), add(c,[0,8,40]), 2.4); L(add(c,[0,-6,-40]), add(c,[0,-6,40]), 2); }
    else if(t==="stick"){ const a=add(G.handR,[0,0,0]), b=add(G.handL,[0,0,0]), d=V.norm(V.sub(b,a)), ext=p.ext||18; out.push({bar:[V.sub(a,V.mul(d,ext)), add(b,V.mul(d,ext))], w:3}); }
    else if(t==="ball"){ out.push({circle:A, r:p.r||11, w:2, ball:1}); }
    else if(t==="hoop"){   // обруч: plane "front" (лицом к зрителю, по умолчанию), "side" (сбоку), "flat" (горизонтально)
      const r=p.r||40, pl=p.plane||"front";
      if(pl==="front") out.push({circle:A, r, w:2.4});
      else { const pts=[]; for(let i=0;i<=32;i++){ const a=i/32*Math.PI*2, c=Math.cos(a)*r, s2=Math.sin(a)*r; pts.push(add(A, pl==="side"?[0,s2,c]:[c,0,s2])); } for(let i=0;i<32;i++) L(pts[i],pts[i+1],2.2); } }
    else if(t==="line"){
      if(p.from) L(add(G.hip,p.from), add(G.hip,p.to), p.w||1.8);
      else { const d=V.norm(dir(p.dir||"fwd",1)); L(A, add(A,V.mul(d,p.len||30)), p.w||2.4); } }
    else if(t==="rope"){   // скакалка: дуга от кисти к кисти через точку (по умолчанию — под стопами)
      const via = p.via ? add(G.hip,p.via) : add(V.mul(V.add(G.feetR[0],G.feetL[0]),0.5),[0,-6,0]);
      out.push({curve:[G.handR, via, G.handL], w:1.8}); }
    else if(t==="ribbon"){   // лента: палочка из кисти и волна
      const h=anchorOf(G, p.at||"handR"), dir=V.norm(p.dir||[0,1,0.3]), tip=add(h,V.mul(dir,22));
      L(h,tip,2); const len=p.len||120, sideV=[1,0,0];
      for(let i=0;i<6;i++){ const a=add(tip,V.mul(dir,len*i/6)), b2=add(tip,V.mul(dir,len*(i+1)/6)), m=add(V.mul(V.add(a,b2),0.5),V.mul(sideV,(i%2?1:-1)*14)); out.push({curve:[a,m,b2], w:1.6}); } }
    else if(t==="clubs"){   // булавы в кистях
      [G.handR, G.handL].forEach(h=>{ const d=V.norm(p.dir||[0,1,0]); L(h, add(h,V.mul(d,10)), 2); out.push({circle:add(h,V.mul(d,20)), r:5.5, w:1.8}); }); }
  });
  return {parts:out, floorY};
}

// ---------- схема сверху: строй, перестроения, следы ----------
const BALL_C="#E8762C";   // цвет мяча (слой мячей рисунка)
function drawScheme(spec, SC, BM){   // BM: "top" — мячи ещё раз сплошными поверх всего, "only" — только мячи (слой для цвета)
  const W=spec.w||200, H=spec.h||120, PAD=6;
  const cv=document.createElement("canvas"); cv.width=Math.ceil((W+PAD*2)*SC); cv.height=Math.ceil((H+PAD*2)*SC);
  const c=cv.getContext("2d"); c.strokeStyle="#000"; c.fillStyle="#000"; c.lineCap="round"; c.lineJoin="round";
  const P=([x,y])=>[(x+PAD)*SC,(y+PAD)*SC];
  const head=(a,b,sz)=>{ const ang=Math.atan2(b[1]-a[1], b[0]-a[0]), s=(sz||6)*SC; c.beginPath(); c.moveTo(b[0],b[1]); c.lineTo(b[0]-s*Math.cos(ang-0.45), b[1]-s*Math.sin(ang-0.45)); c.lineTo(b[0]-s*Math.cos(ang+0.45), b[1]-s*Math.sin(ang+0.45)); c.closePath(); c.fill(); };
  const ballDot=it=>{ const [x,y]=P(it.ball), r=(it.r||3)*SC; c.setLineDash([]); c.beginPath(); c.arc(x,y,r+0.6*SC,0,Math.PI*2); c.fill(); };
  if(BM==="only"){ c.fillStyle=BALL_C; (spec.items||[]).forEach(it=>{ if(it.ball) ballDot(it); }); return cv; }
  (spec.items||[]).forEach(it=>{
    c.setLineDash(it.dash?[4*SC,3*SC]:[]);
    if(it.o && it.role==="t"){ const [x,y]=P(it.o), r=(it.r||7.5)*SC, d=(it.d||0)*Math.PI/180;   // учитель: квадрат, тёмная половина — спина, лицо — в сторону d
      c.save(); c.translate(x,y); c.rotate(d); c.lineWidth=1.8*SC; c.strokeRect(-r,-r,2*r,2*r); c.fillRect(-r,-r,r,2*r); c.restore();
      if(it.n){ c.font=`${9*SC}px sans-serif`; c.textAlign="center"; c.textBaseline="middle"; c.fillText(it.n, x, y+r+7*SC); }
    }
    else if(it.o){ const [x,y]=P(it.o), r=(it.r||6.5)*SC, d=(it.d||0)*Math.PI/180;   // человек сверху: кружок, тёмная половина — спина, лицо — в сторону d
      // role:"v" — водящий: залит целиком, прозрачная точка — куда смотрит; team:2 — другая команда: спина бледная (рисунки — маски, цвет только через прозрачность)
      c.lineWidth=1.6*SC; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.stroke();
      if(it.role==="v"){ c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill(); c.save(); c.globalCompositeOperation="destination-out"; c.beginPath(); c.arc(x+Math.cos(d)*r*0.45,y+Math.sin(d)*r*0.45,r*0.38,0,Math.PI*2); c.fill(); c.restore(); }
      else if(it.fill!=="none"){ c.save(); if(it.team===2) c.globalAlpha=0.35; c.beginPath(); c.arc(x,y,r,d+Math.PI/2,d+Math.PI*3/2); c.closePath(); c.fill(); c.restore(); }
      if(it.n){ c.fillStyle="#000"; c.font=`${9*SC}px sans-serif`; c.textAlign="center"; c.textBaseline="middle"; if(it.fill!=="none"){ c.save(); c.fillStyle="#000"; c.restore(); } c.fillText(it.n, x+(it.fill==="none"?0:0), y+r+7*SC); }
    }
    else if(it.arrow){ const pts=it.arrow.map(P); c.lineWidth=(it.w||1.6)*SC; c.beginPath(); pts.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])); c.stroke(); if(it.head!==false) head(pts[pts.length-2], pts[pts.length-1]); if(it.both) head(pts[1], pts[0]); }
    else if(it.arc){ const [cx,cy,r,a0,a1]=it.arc, C=P([cx,cy]); c.lineWidth=(it.w||1.6)*SC; c.beginPath(); c.arc(C[0],C[1],r*SC,a0*Math.PI/180,a1*Math.PI/180, a1<a0); c.stroke();
      if(it.head!==false){ const e=a1*Math.PI/180, b=[C[0]+r*SC*Math.cos(e), C[1]+r*SC*Math.sin(e)], k=a1<a0?1:-1, a=[b[0]+k*Math.sin(e)*4*SC, b[1]-k*Math.cos(e)*4*SC]; head(a,b); } }
    else if(it.line){ const pts=it.line.map(P); c.lineWidth=(it.w||1.4)*SC; c.beginPath(); pts.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])); c.stroke(); }
    else if(it.rect){ const [x,y,w,h]=it.rect, q=P([x,y]); c.lineWidth=(it.w||1.4)*SC; c.strokeRect(q[0],q[1],w*SC,h*SC); }
    else if(it.ball){ const [x,y]=P(it.ball), r=(it.r||3)*SC; c.lineWidth=1.2*SC; c.save(); c.globalAlpha=0.35; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill(); c.restore(); c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.stroke(); }
    else if(it.cone){ const [x,y]=P(it.cone), s=(it.r||6)*SC; c.lineWidth=1.6*SC; c.beginPath(); c.moveTo(x,y-s); c.lineTo(x+s*0.9,y+s*0.7); c.lineTo(x-s*0.9,y+s*0.7); c.closePath(); c.stroke(); }
    else if(it.flag){ const [x,y]=P(it.flag), s=(it.r||6)*SC; c.lineWidth=1.3*SC; c.beginPath(); c.moveTo(x,y+s); c.lineTo(x,y-s); c.stroke(); c.beginPath(); c.moveTo(x,y-s); c.lineTo(x+s*1.1,y-s*0.6); c.lineTo(x,y-s*0.2); c.closePath(); c.fill(); }
    else if(it.circle){ const [x,y,r]=it.circle, q=P([x,y]); c.lineWidth=(it.w||1.3)*SC; c.beginPath(); c.arc(q[0],q[1],r*SC,0,Math.PI*2); c.stroke(); }
    else if(it.text){ const q=P(it.at); c.font=`${it.bold?"bold ":""}${(it.size||10)*SC}px sans-serif`; c.textAlign=it.align||"center"; c.textBaseline="middle"; c.fillText(it.text,q[0],q[1]); }
    else if(it.foot){   // след стопы сверху: d — куда смотрит носок; w: full — с весом (залит), none — без веса, toe/heel — на носке/пятке
      const [x,y]=P(it.foot), L=(it.len||22)*SC, Wd=L*0.38;   // d — куда смотрит носок, как у человека: 0 — вправо, 90 — вниз
      c.save(); c.translate(x,y); c.rotate((it.d||0)*Math.PI/180+Math.PI/2); c.lineWidth=1.4*SC;
      const sole=()=>{ c.beginPath(); c.ellipse(0,-L*0.18,Wd*0.55,L*0.34,0,0,Math.PI*2); }, heel=()=>{ c.beginPath(); c.ellipse(0,L*0.32,Wd*0.42,L*0.17,0,0,Math.PI*2); };
      sole(); (it.w==="full"||it.w==="toe")?c.fill():c.stroke(); heel(); (it.w==="full"||it.w==="heel")?c.fill():c.stroke();
      c.restore(); if(it.n){ c.font=`${9*SC}px sans-serif`; c.textAlign="center"; c.textBaseline="middle"; c.fillText(it.n, x+(it.nx||12)*SC, y+(it.ny||0)*SC); }
      if(it.side){ c.font=`${7*SC}px sans-serif`; c.fillText(it.side, x-(it.nx||12)*SC, y); }
    }
  });
  c.setLineDash([]);
  if(BM==="top") (spec.items||[]).forEach(it=>{ if(it.ball) ballDot(it); });
  return cv;
}

// ---------- кадр: одна или несколько фигур со снарядами ----------
function buildFrame(spec){
  const specs = spec.figures ? spec.figures : [spec];
  const figs = specs.map(sp=>{ const P=resolve(sp), G=build(P); G.props=P.props||[]; if(P.lift) moveG(G,[0,P.lift,0]); if(P.at) moveG(G,[P.at[0]||0,0,P.at[1]||0]); return {P,G}; });
  const view = spec.view!==undefined ? spec.view : figs[0].P.view;
  const pr0 = projector(view, spec.tilt!==undefined ? spec.tilt : figs[0].P.tilt);
  let floor = -1e9, propFloor = null;
  const parts = [];
  figs.forEach(f=>{ floor=Math.max(floor, floorOf(f.G, pr0, f.P.floorAll) + (f.P.lift||0)); const pp=propParts(f.G); parts.push(...pp.parts); if(pp.floorY!==null) propFloor=pp.floorY; });
  if(propFloor!==null) floor = pr0([0,propFloor,0]).y;
  (spec.marks||[]).forEach(m=>{ const o=figs[0].G.hip, P=q=>V.add(o,q);
    if(m.arrow){ const pts=m.arrow.map(P); for(let i=0;i<pts.length-1;i++) parts.push({seg:[pts[i],pts[i+1]], w:m.w||1.5, dash:m.dash}); parts.push({head:[pts[pts.length-2],pts[pts.length-1]]}); }
    if(m.arc){ const c=P(m.arc.c||[0,0,0]), r=m.arc.r||30, a0=(m.arc.from||0)*Math.PI/180, a1=(m.arc.to||270)*Math.PI/180, pl=m.arc.plane||"front", n=24, pts=[];
      for(let i=0;i<=n;i++){ const a=a0+(a1-a0)*i/n, x=Math.cos(a)*r, y=Math.sin(a)*r; pts.push(V.add(c, pl==="side"?[0,y,x]:pl==="flat"?[x,0,y]:[x,y,0])); }
      for(let i=0;i<n;i++) parts.push({seg:[pts[i],pts[i+1]], w:m.w||1.5, dash:m.dash}); if(m.head!==false) parts.push({head:[pts[n-1],pts[n]]}); } });
  return {figs, view, pr0, floor, parts, caption: spec.caption, ground: spec.ground!==undefined ? spec.ground : figs.some(f=>(f.P.props||[]).length)};
}
function render(poses, opt){
  opt=opt||{}; const SC=opt.scale||2, GAP=16, PAD=4;
  if(!Array.isArray(poses)) poses=[poses];
  const frames = poses.map(sp=>{
    if(sp && sp.scheme) return {scheme:sp.scheme};
    const F=buildFrame(sp), fl=F.floor;
    const pr=p=>{const q=F.pr0(p); return {x:q.x, y:q.y-fl, z:q.z};};
    let bb={x0:1e9,x1:-1e9,y0:1e9,y1:-1e9}; const ext=(q,r)=>{ bb.x0=Math.min(bb.x0,q.x-r); bb.x1=Math.max(bb.x1,q.x+r); bb.y0=Math.min(bb.y0,q.y-r); bb.y1=Math.max(bb.y1,q.y+r); };
    F.figs.forEach(f=>{ const b=bboxOf(f.G,pr); ext({x:b.x0,y:b.y0},0); ext({x:b.x1,y:b.y1},0); });
    F.parts.forEach(p=>{ if(p.head) p.head.forEach(q=>ext(pr(q),6)); if(p.curve) p.curve.forEach(q=>ext(pr(q),3)); if(p.seg||p.bar) (p.seg||p.bar).forEach(q=>ext(pr(q),3)); else if(p.circle) ext(pr(p.circle), p.r+2); else if(p.toFloor){ const q=pr(p.toFloor); ext(q,2); ext({x:q.x,y:0},2); } });
    if(F.ground){ ext({x:bb.x0-6,y:0},1); ext({x:bb.x1+6,y:0},1); }
    if(F.caption){ const cw=String(F.caption).length*5.6; const cx=(bb.x0+bb.x1)/2; ext({x:cx-cw/2,y:bb.y1+16},0); ext({x:cx+cw/2,y:bb.y1+16},0); }
    return {F, pr, bb};
  });
  // схемы рисуем отдельными холстами и вставляем как кадры
  frames.forEach(f=>{ if(f.scheme){ f.cv=drawScheme(f.scheme, SC, opt.ball); f.bb={x0:0,x1:f.cv.width/SC,y0:-f.cv.height/SC,y1:0}; } });
  let W=0, top=0;
  frames.forEach(f=>{ f.ox=W-f.bb.x0; W+=f.bb.x1-f.bb.x0+GAP; top=Math.min(top,f.bb.y0); });
  W-=GAP; const bottom=Math.max(...frames.map(f=>f.bb.y1)), H=bottom-top;
  const cv=document.createElement("canvas"); cv.width=Math.ceil((W+PAD*2)*SC); cv.height=Math.ceil((H+PAD*2)*SC);
  const ctx=cv.getContext("2d"); ctx.fillStyle=opt.ball==="only"?BALL_C:"#000"; ctx.strokeStyle="#000"; ctx.lineCap="round"; ctx.lineJoin="round";
  // opt.ball: "top" — мяч поверх фигуры сплошным кругом (не прячется за телом), "only" — только мячи (второй слой рисунка, его красят отдельным цветом)
  const balls=f=>{ if(f.scheme) return; const pr=p=>{const q=f.pr(p); return {x:(q.x+f.ox+PAD)*SC, y:(q.y-top+PAD)*SC};};
    f.F.parts.forEach(p=>{ if(!p.ball) return; const q=pr(p.circle); ctx.beginPath(); ctx.arc(q.x,q.y,(p.r+1)*SC,0,Math.PI*2); ctx.fill(); }); };
  if(opt.ball==="only"){ frames.forEach(f=>{ if(f.scheme) ctx.drawImage(f.cv, (f.ox+f.bb.x0+PAD)*SC, (f.bb.y0-top+PAD)*SC); else balls(f); }); return cv; }
  frames.forEach(f=>{
    if(f.scheme){ ctx.drawImage(f.cv, (f.ox+f.bb.x0+PAD)*SC, (f.bb.y0-top+PAD)*SC); return; }
    const pr=p=>{const q=f.pr(p); return {x:(q.x+f.ox+PAD)*SC, y:(q.y-top+PAD)*SC, z:q.z};};
    // снаряды — тонким контуром, позади фигур
    f.F.parts.forEach(p=>{ ctx.lineWidth=(p.w||2)*SC;
      if(p.head){ const [a,b]=p.head.map(pr), ang=Math.atan2(b.y-a.y,b.x-a.x), hs=6*SC; ctx.beginPath(); ctx.moveTo(b.x,b.y); ctx.lineTo(b.x-hs*Math.cos(ang-0.45),b.y-hs*Math.sin(ang-0.45)); ctx.lineTo(b.x-hs*Math.cos(ang+0.45),b.y-hs*Math.sin(ang+0.45)); ctx.closePath(); ctx.fill(); return; }
      ctx.setLineDash(p.dash?[4*SC,3*SC]:[]);
      if(p.seg||p.bar){ const [a,b]=(p.seg||p.bar).map(pr); if(p.bar && Math.hypot(a.x-b.x,a.y-b.y)<3*SC){ ctx.beginPath(); ctx.arc(a.x,a.y,2.6*SC,0,Math.PI*2); ctx.fill(); } else { ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); } }
      else if(p.circle){ const q=pr(p.circle); ctx.beginPath(); ctx.arc(q.x,q.y,p.r*SC,0,Math.PI*2); ctx.stroke(); }
      else if(p.curve){ const [a,m,b]=p.curve.map(pr); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.quadraticCurveTo(2*m.x-(a.x+b.x)/2, 2*m.y-(a.y+b.y)/2, b.x, b.y); ctx.stroke(); }
      else if(p.toFloor){ const q=pr(p.toFloor); ctx.beginPath(); ctx.moveTo(q.x,q.y); ctx.lineTo(q.x,(0-top+PAD)*SC); ctx.stroke(); } });
    ctx.setLineDash([]);
    if(f.F.caption){ ctx.save(); ctx.font=`${10*SC}px sans-serif`; ctx.textAlign="center"; ctx.textBaseline="bottom"; ctx.fillText(String(f.F.caption), ((f.bb.x0+f.bb.x1)/2+f.ox+PAD)*SC, (f.bb.y1-top+PAD)*SC); ctx.restore(); }
    if(f.F.ground){ ctx.lineWidth=1.6*SC; ctx.beginPath(); ctx.moveTo((f.bb.x0+f.ox+PAD)*SC,(0-top+PAD)*SC); ctx.lineTo((f.bb.x1+f.ox+PAD)*SC,(0-top+PAD)*SC); ctx.stroke(); }
    f.F.figs.forEach(fig=>{
      const sc=it=>it.circle?{circle:it.circle,r:it.r*SC}:it.poly?{poly:it.poly,w:it.w*SC}:{a:it.a,b:it.b,w:it.w*SC};
      const groups=groupsOf(fig.G).map(([name,items,roots])=>{ let z=0,n=0; items.forEach(it=>{ (it.circle?[it.circle]:it.poly?it.poly:[it.a,it.b]).forEach(p=>{z+=f.pr(p).z;n++;}); });
        return {name, items:items.map(sc), roots, z:z/n + (name==="torso"?0.01:0)}; }).sort((a,b)=>a.z-b.z);
      groups.forEach(g=>{
        ctx.save(); ctx.globalCompositeOperation="destination-out";   // тонкий просвет между частью тела и тем, что за ней (и снарядом)
        ctx.beginPath(); ctx.rect(0,0,cv.width,cv.height); g.roots.forEach(r=>{const q=pr(r); ctx.moveTo(q.x+12*SC,q.y); ctx.arc(q.x,q.y,12*SC,0,Math.PI*2,true);});
        ctx.clip("evenodd"); drawGroup(ctx,g.items,pr,1.6*SC); ctx.restore();
        drawGroup(ctx,g.items,pr,0);
      });
    });
  });
  if(opt.ball==="top") frames.forEach(balls);
  return cv;
}
const hasBall = poses => (Array.isArray(poses)?poses:[poses]).some(sp => sp && (sp.scheme ? (sp.scheme.items||[]).some(i => i.ball) : (sp.figures||[sp]).some(f => (f.props||[]).some(p => p.type==="ball"))));

// ---------- словарь поз ----------
const ARMS = {
  down:{both:{ua:"down+0.08out",fa:"down+0.1out"}},
  side:{both:{ua:"out",fa:"out"}},
  fwd:{both:{ua:"fwd+0.05in",fa:"fwd"}},
  up:{both:{ua:"up+0.06out",fa:"up+0.04out"}},
  back:{both:{ua:"down+1.1back+0.1out",fa:"down+1.1back+0.1out"}},
  sideUp:{both:{ua:"out+up",fa:"out+up"}},
  upOut:{both:{ua:"out+up",fa:"out+up"}},
  sideFwd:{both:{ua:"out+fwd",fa:"out+fwd"}},
  fwdOut:{both:{ua:"out+fwd",fa:"out+fwd"}},
  sideDown:{both:{ua:"out+down",fa:"out+down"}},
  right:{R:{ua:"right",fa:"right"}, L:{ua:"right+0.55fwd",fa:"right+0.1fwd"}},
  hips:{both:{hand:[12.5,25,1],pole:"out+0.3fwd"}},
  shoulders:{both:{hand:[17,53,1],pole:"down"}},
  head:{both:{hand:[3,68,-9],pole:"out+0.2up"}},
  behind:{R:{hand:[-6,30,-14],pole:"out+back+down"}, L:{hand:[-6,26,-14],pole:"out+back+down"}},
  chest:{both:{hand:[1,47,15],pole:"out"}},
  front:{R:{hand:[-13,48,21],pole:"out+fwd"}, L:{hand:[-13,43.5,21],pole:"out+fwd"}},
  bentSide:{both:{ua:"out",fa:"in+0.12up"}},
  bentFwd:{both:{ua:"fwd",fa:"back+0.1up"}},
  bentBack:{both:{ua:"down+1.4back",fa:"fwd"}},
  bentFwdUp:{both:{ua:"fwd",fa:"up"}},
  floor:{both:{ua:"W:down+0.5back+0.25out",fa:"W:down+0.5back+0.25out"}},
  oneUp:{R:{ua:"up+0.06out",fa:"up"}},
  oneSide:{R:{ua:"out",fa:"out"}},
  oneDown:{R:{ua:"down+0.25out",fa:"down+0.25out"}},
};
const STAND = {view:0, legs:{both:{th:"down+0.04out",sh:"down+0.04out"}}};
const LEGS = {
  stand: STAND,
  closed: {view:0, legs:{both:{th:"down",sh:"down+0.02in"}}},
  apart: {view:0, legs:{both:{th:"down+0.3out",sh:"down+0.3out"}}},
  apartR: {view:-90, legs:{R:{th:"down+0.33fwd",sh:"down+0.33fwd"}, L:{th:"down+0.33back",sh:"down+0.33back"}}},
  narrow: {view:0, legs:{both:{th:"down+0.15out",sh:"down+0.15out"}}},
  wide: {view:0, legs:{both:{th:"down+0.5out",sh:"down+0.5out"}}},
  cross: {view:-15, legs:{R:{th:"down+0.12in+0.1fwd",sh:"down+0.1in"}, L:{th:"down+0.06out",sh:"down"}}},
  oneFwd: {view:-90, legs:{L:{th:"fwd",sh:"fwd",ft:"point"}, R:{th:"down",sh:"down"}}},
  oneSideToe: {view:0, legs:{R:{th:"down+0.45out",sh:"down+0.45out",ft:"point"}, L:{th:"down",sh:"down"}}},
  toeFwd: {view:-90, legs:{R:{th:"down+0.45fwd",sh:"down+0.45fwd",ft:"point"}, L:{th:"down",sh:"down"}}},
  toeBack: {view:-90, legs:{R:{th:"down+0.45back",sh:"down+0.45back",ft:"point"}, L:{th:"down",sh:"down"}}},
  onToes: {view:-90, legs:{both:{th:"down",sh:"down",ft:"down+0.25fwd"}}},
  legBent: {view:-90, legs:{R:{th:"fwd+1.7down",sh:"back+1.2down",ft:"point"}, L:{th:"down",sh:"down"}}},
  knees: {view:-90, legs:{both:{th:"down",sh:"back",ft:"back+0.15down"}}},
  kneeR: {view:-90, legs:{R:{th:"down",sh:"back",ft:"back+0.15down"}, L:{th:"fwd",sh:"down",ft:"fwd"}}},
  lungeR: {view:-90, legs:{R:{th:"fwd+down",sh:"down+0.06back"}, L:{th:"down+0.62back",sh:"down+0.62back",ft:"fwd+0.6down"}}},
  lungeL: {view:-90, legs:{L:{th:"fwd+down",sh:"down+0.06back"}, R:{th:"down+0.62back",sh:"down+0.62back",ft:"fwd+0.6down"}}},
  lungeRight: {view:0, legs:{R:{th:"out+down",sh:"down+0.05out"}, L:{th:"down+0.62out",sh:"down+0.62out"}}},
  lungeLeft: {view:0, legs:{L:{th:"out+down",sh:"down+0.05out"}, R:{th:"down+0.62out",sh:"down+0.62out"}}},
  lungeLR: {view:-12, legs:{L:{th:"in+down+0.35fwd",sh:"down+0.05in"}, R:{th:"down+0.62in",sh:"down+0.62in"}}},
  lungeBackR: {view:-90, legs:{L:{th:"fwd+down",sh:"down+0.06back"}, R:{th:"down+0.62back",sh:"down+0.62back",ft:"fwd+0.6down"}}},
  deepLunge: {view:-90, legs:{R:{th:"fwd+0.45down",sh:"down+0.2back"}, L:{th:"down+1.1back",sh:"down+1.1back",ft:"fwd+0.6down"}}},
  squat: {view:-90, legs:{both:{th:"fwd+0.18out+0.08down",sh:"down+0.85back",ft:"fwd+0.9down"}}},
  squatFlat: {view:-90, torso:{pitch:35}, legs:{both:{th:"fwd+0.18out+0.1down",sh:"down+0.6back",ft:"fwd"}}},
  halfSquat: {view:-90, legs:{both:{th:"fwd+1.05down",sh:"down+0.35back",ft:"fwd"}}},
  bendFwd: {view:-90, torso:{pitch:88}, legs:{both:{th:"down",sh:"down"}}},
  bendDown: {view:-90, torso:{pitch:130}, legs:{both:{th:"down",sh:"down"}}},
  halfBend: {view:-90, torso:{pitch:45}, legs:{both:{th:"down",sh:"down"}}},
  bendTouch: {view:-90, torso:{pitch:128}, legs:{both:{th:"down",sh:"down"}}},
  bendGrab: {view:-90, torso:{pitch:165}, head:{pitch:10}, legs:{both:{th:"down+0.06back",sh:"down+0.06back"}}},
  sideBendR: {view:0, torso:{roll:38}, head:{roll:8}, legs:{both:{th:"down+0.3out",sh:"down+0.3out"}}},
  sideBendL: {view:0, torso:{roll:-38}, head:{roll:-8}, legs:{both:{th:"down+0.3out",sh:"down+0.3out"}}},
  archBack: {view:-90, torso:{pitch:-35}, head:{pitch:-15}, legs:{both:{th:"down+0.3out",sh:"down+0.3out"}}},
  turnTorsoR: {view:0, torso:{yaw:75}, legs:{both:{th:"down+0.3out",sh:"down+0.3out"}}},
  sit: {view:-90, legs:{both:{th:"fwd",sh:"fwd",ft:"up+0.5fwd"}}},
  sitHeels: {view:-90, legs:{both:{th:"fwd+0.12down",sh:"back",ft:"back"}}},
  sitHeelsBend: {view:-90, torso:{pitch:96}, head:{pitch:20}, legs:{both:{th:"fwd+0.12down",sh:"back",ft:"back"}}},
  sitAngle: {view:-90, body:{pitch:-45}, legs:{both:{th:"fwd",sh:"fwd",ft:"point"}}},
  lieBack: {view:-90, body:{pitch:-90}, legs:{both:{th:"down",sh:"down",ft:"point"}}},
  lieFront: {view:-90, body:{pitch:90}, legs:{both:{th:"down",sh:"down",ft:"point"}}},
  lieSideR: {view:0, body:{roll:-90}, legs:{both:{th:"down",sh:"down",ft:"point"}}},
  lieArch: {view:-90, body:{pitch:90}, torso:{pitch:-24}, head:{pitch:-15}, floorAll:true, legs:{both:{th:"down+0.3back",sh:"down+0.3back",ft:"point"}}},
  kick: {view:-90, legs:{R:{th:"fwd+0.7up",sh:"fwd+0.7up",ft:"point"}, L:{th:"down",sh:"down"}}},
  jump: {view:0, lift:16, legs:{both:{th:"down",sh:"down+0.02in",ft:"point"}}},
  apartL: {view:-90, legs:{L:{th:"down+0.33fwd",sh:"down+0.33fwd"}, R:{th:"down+0.33back",sh:"down+0.33back"}}},
  headFwd: {view:-90, head:{pitch:40}, legs:{both:{th:"down+0.04out",sh:"down+0.04out"}}},
  headTurnR: {view:0, head:{yaw:80}, legs:{both:{th:"down+0.04out",sh:"down+0.04out"}}},
  plankFore: {view:-90, body:{pitch:78}, legs:{both:{th:"down",sh:"down",ft:"fwd"}}},
  lieBentArms: {view:-90, body:{pitch:90}, legs:{both:{th:"down",sh:"down",ft:"point"}}},
};
const LEG_ARMS = {   // руки «по умолчанию» для положений, где они опираются
  sit:"floor", sitAngle:"floor", lieSideR:"up", lieBack:"down", lieFront:"lieFront", lieArch:"upOut", plankFore:"forearms", lieBentArms:"lieBent", bendTouch:"touch", bendGrab:"grab", sitHeelsBend:"downBody"
};
Object.assign(ARMS, {
  lieFront:{both:{hand:[17,42,9],pole:"back+out"}},
  lieBent:{both:{hand:[15,41,10],pole:"back+out"}},
  forearms:{both:{ua:"fwd+0.05in",fa:"up+0.1in"}},
  touch:{both:{ua:"W:down+0.04fwd",fa:"W:down+0.04fwd"}},
  grab:{both:{hand:[9,-14,10],pole:"back+out"}},
  downBody:{both:{ua:"W:back+0.15down",fa:"W:back+0.05down"}},
});
function pose(leg, arm, extra){
  const L=LEGS[leg]; if(!L) throw new Error("leg "+leg);
  const a=arm||LEG_ARMS[leg]||"down"; const A=ARMS[a]; if(!A) throw new Error("arm "+a);
  return Object.assign({}, L, {arms:A}, extra||{});
}
window.Figure = {render, pose, resolve, hasBall, LEGS, ARMS, kit:{V, M, rot, build, groupsOf, projector, propParts}};
})();

/*ANIM>*/
/* Анимация упражнений: статья с полем an = {f:[кадры], …} — ключевые позы poses.js, между ними каждая кость идёт по дуге (длины не меняются).
   Кадр — поза (resolve) + t: мс до следующего, h: сколько стоять, c/cz: подпись, g: направляющие для показа по шагам.
   an: m — вторая половина зеркально (другая нога), s — без остановок (бег), pin — что стоит на полу ("R","L","feet"), v — бег дорожки под ногами, view/tilt — ракурс. */
(function(){
const {V, M, rot, build, groupsOf, projector, propParts} = Figure.kit;
const inv = (R,v) => [0,1,2].map(j => R[0][j]*v[0]+R[1][j]*v[1]+R[2][j]*v[2]);
const ANG = ["body","torso","head"], AX = ["pitch","roll","yaw"];
function num(spec){   // поза → числа: углы туловища и направления костей в осях туловища / таза
  const P = Figure.resolve(spec), G = build(P), Rp = rot(P.body), Rc = M.mul(M.mul(Rp, rot(P.torso)), M.rx((P.torso||{}).arch||0));
  const o = {a:[], d:{}, lift:spec.lift||0, props:spec.props||[], arch:(P.torso||{}).arch||0};
  ANG.forEach(k => AX.forEach(x => o.a.push((P[k]||{})[x]||0)));
  for(const s of ["R","L"]){
    o.d["a"+s] = G.arms[s].slice(0,3).map(q => inv(Rc, V.norm(V.sub(q.b,q.a))));
    o.d["l"+s] = G.legs[s].slice(0,3).map(q => inv(Rp, V.norm(V.sub(q.b,q.a)))); }
  return o;
}
const flip = v => [-v[0],v[1],v[2]];
function mirrorN(n){ const a = n.a.map((x,i) => i%3 ? -x : x), d = {aR:n.d.aL.map(flip), aL:n.d.aR.map(flip), lR:n.d.lL.map(flip), lL:n.d.lR.map(flip)}; return Object.assign({}, n, {a, d}); }
const swapT = (s,z) => !s ? s : z ? s.replace(/[左右]/g, c => c==="左"?"右":"左") : s.replace(/прав|лев|Прав|Лев/g, c => ({прав:"лев",лев:"прав",Прав:"Лев",Лев:"Прав"})[c]);
function slerp(a,b,u){ let c = Math.max(-1,Math.min(1,V.dot(a,b))); if(c > .9995) return V.norm(V.add(V.mul(a,1-u),V.mul(b,u)));
  if(c < -.999){ b = V.norm(V.add(b,[.05,0,.05])); c = V.dot(a,b); } const w = Math.acos(c), s = Math.sin(w); return V.add(V.mul(a,Math.sin((1-u)*w)/s), V.mul(b,Math.sin(u*w)/s)); }
const cr = (p,a,b,n,u) => .5*((2*a)+(b-p)*u+(2*p-5*a+4*b-n)*u*u+(3*a-p-3*b+n)*u*u*u);
const viaFront = (v,w,u) => { const m = V.norm([(v[0]+w[0])/2,(v[1]+w[1])/2,1.2]); return u < .5 ? slerp(v,m,u*2) : slerp(m,w,u*2-1); };
// угол снаряда a (копьё) между кадрами меняется плавно
const mixP = (p,q,u) => p.map((x,i) => { const y = q[i]; return x.a!==undefined && y && y.type===x.type && y.a!==undefined ? Object.assign({}, x, {a:x.a+(y.a-x.a)*u, y:(x.y||0)+((y.y||0)-(x.y||0))*u, s:x.s===undefined ? x.s : x.s+((y.s===undefined ? x.s : y.s)-x.s)*u}) : x; });
function mix(p,a,b,n,u,sm,front){
  const S = (k) => sm ? cr(p[k],a[k],b[k],n[k],u) : a[k]+(b[k]-a[k])*u, o = {a:a.a.map((x,i) => sm ? cr(p.a[i],x,b.a[i],n.a[i],u) : x+(b.a[i]-x)*u), d:{}, lift:Math.max(0,S("lift")), arch:S("arch"), props:mixP(a.props,b.props,u)};
  for(const k in a.d) o.d[k] = a.d[k].map((v,i) => sm ? V.norm(v.map((x,j) => cr(p.d[k][i][j],x,b.d[k][i][j],n.d[k][i][j],u))) : front && k[0]==="a" && Math.abs(v[2]-b.d[k][i][2])+Math.abs(v[1]-b.d[k][i][1]) > 1.2 ? viaFront(v,b.d[k][i],u) : slerp(v,b.d[k][i],u));
  return o;
}
/* анатомия плеча: прямо назад рука идёт примерно до 55°, на уровне плеча — до 40° за линию плеч, вверху — почти никак.
   Если поза просит больше, рука уходит в сторону, как у живого человека; дальше назад — только поворотом туловища */
const BACK = e => e <= 55 ? 55 : e <= 90 ? 55-(e-55)*15/35 : e <= 135 ? 40-(e-90)/3 : 25-(e-135)*13/45;
function reach(a, side){ const v = a[0], b = Math.asin(Math.max(-1,Math.min(1,-v[2])))*57.3; if(b <= 12) return a; const m = BACK(Math.acos(Math.max(-1,Math.min(1,-v[1])))*57.3); if(b <= m) return a;
  const z = -Math.sin(m/57.3), y = Math.max(-1,Math.min(1,v[1])), h = Math.sqrt(1-z*z), Y = Math.max(-h,Math.min(h,y)), w = [side*Math.sqrt(Math.max(0,1-z*z-Y*Y)),Y,z];
  const ax = V.cross(v,w), s = V.len(ax), c = V.dot(v,w); if(s < 1e-4) return a; const k = V.mul(ax,1/s), turn = p => V.add(V.add(V.mul(p,c),V.mul(V.cross(k,p),s)),V.mul(k,V.dot(k,p)*(1-c))); return [w,turn(a[1]),turn(a[2])]; }
function skel(n){
  const g = i => ({pitch:n.a[i],roll:n.a[i+1],yaw:n.a[i+2]}), P = {body:g(0), torso:Object.assign(g(3),{arch:n.arch}), head:g(6), arms:{}, legs:{}};
  const lim = (p,q) => { const w = Math.acos(Math.max(-1,Math.min(1,V.dot(p,q)))), m = 2.65; if(w <= m) return q; const u = V.norm(V.sub(q,V.mul(p,V.dot(p,q)))); return V.add(V.mul(p,Math.cos(m)),V.mul(u,Math.sin(m))); };   // локоть и колено не складываются больше чем на 152°
  for(const s of ["R","L"]){ let a = n.d["a"+s].slice(); const l = n.d["l"+s].slice(); a = reach(a, s==="R" ? 1 : -1); a[1] = lim(a[0],a[1]); l[1] = lim(l[0],l[1]); { const c = V.dot(l[1],l[2]); if(c < -.47){ let q = V.sub(l[2],V.mul(l[1],c)); q = V.len(q) < .02 ? [0,0,1] : V.norm(q); l[2] = V.add(V.mul(l[1],-.47),V.mul(q,.883)); } }   // носок на себя — не больше 28°
    P.arms[s] = {ua:a[0],fa:a[1],hd:a[2]}; { const c = V.dot(l[1],l[2]), m = .56; if(c > .83){ let q = V.sub(l[2],V.mul(l[1],c)); q = V.len(q) < .02 ? [0,0,1] : V.norm(q); l[2] = V.add(V.mul(l[1],Math.cos(m)),V.mul(q,Math.sin(m))); } } P.legs[s] = {th:l[0],sh:l[1],ft:l[2]}; }
  const G = shoe(build(P)); G.props = n.props; return G;
}
// кисть не уходит под пол: если рука оказалась ниже, локоть сгибается так, чтобы ладонь легла на пол
function palms(G, y0, hf){ for(const s of ["R","L"]){ const g = G.arms[s], S = g[0].a, l1 = V.len(V.sub(g[0].b,S)), l2 = V.len(V.sub(g[1].b,g[1].a)), H = V.sub(g[2].b,g[2].a), lo = Math.min(g[1].b[1], g[2].b[1], g[0].b[1]-2.8); if(lo >= y0+1.2) continue;
    const W = [g[1].b[0], Math.max(y0+2.6,g[1].b[1]), g[1].b[2]]; let d = V.sub(W,S), len = V.len(d); if(len > l1+l2-.2){ const v = W[1]-S[1], r = Math.sqrt(Math.max(0,(l1+l2-.2)**2-v*v)), q = Math.hypot(d[0],d[2])||1; W[0] = S[0]+d[0]/q*r; W[2] = S[2]+d[2]/q*r; d = V.sub(W,S); len = V.len(d); } if(len < 4) continue;
    const u = V.norm(d), x = (l1*l1-l2*l2+len*len)/(2*len), h = Math.sqrt(Math.max(0,l1*l1-x*x)); let p = V.sub(g[0].b,S); p = V.sub(p,V.mul(u,V.dot(p,u))); if(V.len(p) < .8) p = V.sub([0,1,0],V.mul(u,u[1])); p = V.norm(p); if(S[1]+u[1]*x+p[1]*h < y0+4){ p = [s==="R" ? 1 : -1,0,0]; p = V.norm(V.sub(p,V.mul(u,V.dot(p,u)))); }   // локоть тоже не уходит под пол
    const E = V.add(S,V.add(V.mul(u,x),V.mul(p,h))), hl = V.len(H); let f = [H[0],0,H[2]]; f = hf || V.len(f) < .5 ? [0,0,1] : V.norm(f); const T = V.add(W,V.mul(f,hl)); g[0].b = E; g[1].a = E; g[1].b = W; g[2].a = W; g[2].b = T; G["hand"+s] = V.add(W,V.mul(V.sub(T,W),.45)); } }
const pinPt = (G,p) => p==="R" ? G.feetR[1] : p==="L" ? G.feetL[1] : p==="feet" ? V.mul(V.add(G.feetR[1],G.feetL[1]),.5) : [0,0,0];
// стопа: пятка, подушечка и пальцы. На носках пальцы лежат на полу, поэтому опора — не остриё
function shoe1(G, s, f, toe){ { const g = G.legs[s], A = g[1].b, up = V.norm(V.sub(g[1].a,g[1].b)); let n = V.sub(up,V.mul(f,V.dot(up,f))); n = V.len(n) < .15 ? V.norm(V.sub([0,1,0],V.mul(f,f[1]))) : V.norm(n);
    const at = (u,v) => V.add(A,V.add(V.mul(f,u),V.mul(n,v))), heel = at(-3.6,-3), ball = at(11,-3.4); let hz = [f[0],0,f[2]]; hz = V.len(hz) < .05 ? f : V.norm(hz);
    const b = toe !== 0 && f[1] < -.25 && n[1] > -.2 ? Math.min(1,(-f[1]-.25)/.2)*Math.min(1,(n[1]+.2)/.35)*(toe===undefined ? 1 : toe) : 0, t = V.norm(V.add(V.mul(f,1-b),V.mul(hz,b)));
    g.length = 2; g.push({a:A,b:ball,w:5.6,f,n}, {a:heel,b:ball,w:5}, {a:ball,b:V.add(ball,V.mul(t,6)),w:4.4}, {a:A,b:heel,w:6.4}, {circle:A,r:4.4}); G["feet"+s] = [A,ball]; } }
const shoe = G => { for(const s of ["R","L"]){ const g = G.legs[s]; shoe1(G, s, V.norm(V.sub(g[2].b,g[2].a))); } return G; };
const sole = g => Math.min(...g.slice(2,6).flatMap(q => [q.a[1]-q.w/2,q.b[1]-q.w/2]));
function low(G){ let y = 1e9; ["R","L"].forEach(s => { const g = G.legs[s]; y = Math.min(y,sole(g),g[1].a[1]-g[1].w/2,g[0].a[1]-g[0].w/2); }); return Math.min(y, trunk(G)); }
// самая низкая точка спины и головы
function trunk(G){ let y = 1e9; for(const q of G.torso){ if(q.poly) for(const p of q.poly) y = Math.min(y,p[1]-q.w/2); else if(q.a) y = Math.min(y,q.a[1]-q.w/2,q.b[1]-q.w/2); } return y; }
const skull = G => { const c = G.torso.find(q => q.circle && q.r > 5); return c.circle[1]-c.r; };
/* an.back — упражнение на спине: лопатки и голова лежат на полу всё движение, сколько бы таз ни поднимался */
function onBack(n){ n = Object.assign({}, n, {a:n.a.slice()}); const foot = G => { let y = 1e9; for(const s of ["R","L"]){ const g = G.legs[s]; y = Math.min(y,sole(g),g[0].a[1]-g[0].w/2); } return y; };
  const root = (i, f, a, b) => { for(let k = 0; k < 13; k++){ const m = (a+b)/2; n.a[i] = m; if(f(skel(n)) > 0) a = m; else b = m; } n.a[i] = (a+b)/2; };
  const h = G => G.torso[3].b[1]-8.5, y0 = n.a[3];
  root(3, G => h(G)-Math.min(foot(G),-8.5), -88, -165); n.a[6] = 0; root(6, G => skull(G)-Math.min(foot(G),-8.5), 75, -40); return n; }
/* обе ноги на полу: если стопа чуть висит, нога дотягивается, а таз опускается. wt — вес опоры у шагающей ноги (0–1) */
function settle(q, wt){ const G = q.G; const air = q.n.lift > .8, gr = Math.max(0,1-q.n.lift/.8);   // gr — насколько ещё стоим: отрыв от пола без рывка
 
  for(const s of ["R","L"]){ const g = G.legs[s], f = g[2].f, h = sole(g)+q.d[1], near = Math.max(0,Math.min(1,(9-h)/5)); if(f[1] < 0){ const p = Math.asin(-f[1])*57.3, u = Math.max(0,Math.min(1,(30-p)/10))*(air || g[2].n[1] < .6 ? 0 : near); if(u) shoe1(G, s, V.norm([f[0],f[1]*(1-u),f[2]]), near); else if(near < 1) shoe1(G, s, f, near); } }
  if(air) return; { const y = low(G); if(q.n.lift-y < q.d[1]+20) q.d = [q.d[0],q.n.lift-y,q.d[2]]; }
  const fy = -q.d[1], I = {}; let D = 0;
  for(const s of ["R","L"]){ const g = G.legs[s], H = g[0].a, A = g[1].b, lo = sole(g), h = lo-fy, a = 4+15*wt[s], b = a+10, k0 = h <= a ? 0 : h < b ? (h-a)*b/(b-a) : h, k = h+(k0-h)*gr, L = V.len(V.sub(g[0].b,H))+V.len(V.sub(A,g[1].a))-.15; I[s] = {k, off:A[1]-lo, L};
    if(k < h-.01){ const r2 = (A[0]-H[0])**2+(A[2]-H[2])**2, v = H[1]-(fy+k+A[1]-lo); const need = c => r2*c*c < L*L ? v-Math.sqrt(L*L-r2*c*c) : 0; D = Math.max(D, need(1)*.35, need(.8)); } }
  D = Math.min(D, 9)*gr;   // часть добирает таз, остальное — шаг чуть короче
  if(D > 0) q.d = [q.d[0],q.d[1]-D,q.d[2]];
  for(const s of ["R","L"]){ const g = G.legs[s], o = I[s], ty = fy+D+Math.max(0,o.k-D*Math.min(1,o.k/16))+o.off, A = g[1].b, dy = ty-A[1]; if(Math.abs(dy) < .02) continue;
    const H = g[0].a, K = g[0].b, l1 = V.len(V.sub(K,H)), l2 = V.len(V.sub(A,K)); let T = [A[0],ty,A[2]]; { const v = H[1]-ty, m = l1+l2-.15, rr = Math.hypot(A[0]-H[0],A[2]-H[2]); if(rr*rr+v*v > m*m && rr > .01){ const c = Math.max(.78,Math.min(1,Math.sqrt(Math.max(0,m*m-v*v))/rr)); T = [H[0]+(A[0]-H[0])*c,ty,H[2]+(A[2]-H[2])*c]; } } let d = V.sub(T,H), len = V.len(d); { const s = Math.min(1.1,Math.abs(dy)*.6)+.02, m = l1+l2-.1-s; if(len > m){ const w = m+s*(1-Math.exp(-(len-m)/s)); d = V.mul(d,w/len); T = V.add(H,d); len = w; } }   // к прямому колену нога подходит плавно, без щелчка
   
    const u = V.norm(d), x = (l1*l1-l2*l2+len*len)/(2*len), hh = Math.sqrt(Math.max(0,l1*l1-x*x)), f = g[2].f, u0 = V.norm(V.sub(A,H)); let p = V.sub(K,H); p = V.sub(p,V.mul(u0,V.dot(p,u0))); const w = Math.min(1,V.len(p)/3); p = V.add(V.mul(p,1/Math.max(3,V.len(p))),V.mul([f[0],0,f[2]],1-w)); p = V.sub(p,V.mul(u,V.dot(p,u))); p = V.norm(p);
    const N = V.add(H,V.add(V.mul(u,x),V.mul(p,hh))), m = V.sub(T,A); g[0].b = N; g[1].a = N; g[1].b = T; for(let i = 2; i < g.length; i++) for(const c of ["a","b","circle"]) if(g[i][c]) g[i][c] = V.add(g[i][c],m); G["feet"+s] = [g[2].a,g[2].b]; } }
// когда нога шагающего человека стоит: от постановки впереди до отрыва сзади
function stance(P, an, pr){ const N = 120, ws = {R:new Float32Array(N), L:new Float32Array(N)}; if(!an.v || an.run) return null; const Q = []; for(let i = 0; i < N; i++) Q.push(P.raw(P.T*i/N)); if(Q.some(q => q.n.lift > .8)) return null;
  const ax = [pr([1,0,0]).x-pr([0,0,0]).x, pr([0,0,1]).x-pr([0,0,0]).x], sg = Math.sign(an.v), at = i => (i%N+N)%N;
  for(const s of ["R","L"]){ const X = Q.map(q => { const A = q.G.legs[s][1].b, H = q.G.hip; return ((A[0]-H[0])*ax[0]+(A[2]-H[2])*ax[1])*sg; }), hh = Q.map(q => sole(q.G.legs[s])+q.d[1]);
    for(let i = 0; i < N; i++){ if(!(X[i] >= X[at(i-1)] && X[i] > X[at(i+1)])) continue; let j = i; while(j-i < N && X[at(j+1)] <= X[at(j)]) j++; if(X[i]-X[at(j)] < 12 || hh[i] > 20) continue;
      const m = Math.round(N*.05); for(let k = i-m; k <= j+m; k++){ const u = k < i ? (k-i+m)/m : k > j ? (j+m-k)/m : 1, e = u*u*(3-2*u); ws[s][at(k)] = Math.max(ws[s][at(k)],e); } } }
  return ws; }
// доли массы частей тела (Winter): центр масс нужен для полёта и равновесия
function com(G){ let s = [0,0,0], m = 0; const add = (p,w) => { s = V.add(s,V.mul(p,w)); m += w; }, mid = q => V.add(q.a,V.mul(V.sub(q.b,q.a),.45));
  const sh = V.mul(V.add(G.arms.R[0].a,G.arms.L[0].a),.5), up = V.sub(sh,G.hip); add(V.add(G.hip,V.mul(up,.5)),.497); add(V.add(sh,V.mul(V.norm(up),22)),.081);
  for(const x of ["R","L"]){ add(mid(G.arms[x][0]),.028); add(mid(G.arms[x][1]),.022); add(mid(G.legs[x][0]),.1); add(mid(G.legs[x][1]),.0465); add(mid(G.legs[x][2]),.0145); } return V.mul(s,1/m); }
/* физика: опорная стопа стоит на дорожке, дорожка идёт ровно, в полёте центр масс летит по параболе.
   Показ замедлен примерно вдвое, поэтому и подъём считаем с замедленным тяготением. */
const SLOW = 2;
function physics(an, P, pr){
  const N = 240, dt = P.T/N, raw = P.pose, Q = []; for(let i = 0; i < N; i++){ const q = raw(P.T*i/N); q.y = q.d[1]; q.c = com(q.G)[1]; Q.push(q); }
  const air = Q.map(q => q.n.lift > .8), dy = Q.map(() => 0);
  if(!an.nofly && air.some(x => x) && !air.every(x => x)) for(let i = 0; i < N; i++){ if(!air[i] || air[(i+N-1)%N]) continue; let n = 0; while(air[(i+n)%N]) n++;
    const a = Q[(i+N-1)%N], b = Q[(i+n)%N], Ya = a.c+a.y, Yb = b.c+b.y, t = (n+1)*dt/1000; let own = 0; for(let j = 0; j < n; j++){ const q = Q[(i+j)%N], u = (j+1)/(n+1); own = Math.max(own, q.c+q.y-Ya-(Yb-Ya)*u); }
    const h = own > 6 ? own : Math.min(12, 122.6*t*t/SLOW/SLOW);
    for(let j = 0; j < n; j++){ const q = Q[(i+j)%N], u = (j+1)/(n+1); dy[(i+j)%N] = Math.max(Ya+(Yb-Ya)*u+4*h*u*(1-u)-q.c, -low(q.G)+.2)-q.y; } }
  const ax = [pr([1,0,0]).x-pr([0,0,0]).x, pr([0,0,1]).x-pr([0,0,0]).x], a2 = ax[0]*ax[0]+ax[1]*ax[1], X = p => p[0]*ax[0]+p[2]*ax[1], off = Q.map(() => 0); P.v = an.v||0;
  if(an.v){   // точка опоры: самая низкая из носков и пяток
    const pts = G => ["R","L"].flatMap(s => { const f = G.legs[s][2]; return [f.a,f.b]; }), vel = Q.map((q,i) => { if(air[i]) return null; const a = pts(q.G), b = pts(Q[(i+1)%N].G); let k = 0; a.forEach((z,j) => { if(z[1] < a[k][1]-.01) k = j; }); const sg = Math.sign(an.v), w = a.map((z,j) => Math.exp(-(z[1]-a[k][1])/1.5)*((X(b[j])-X(z))*sg < 0 ? 1 : .004)), W = w.reduce((x,y) => x+y); return a.reduce((x,z,j) => x-(X(b[j])-X(z))*w[j]/W, 0); });
    const st = vel.filter(x => x!==null), mean = st.reduce((x,y) => x+y,0)/(st.length||1), v2 = vel.slice();
    for(let i = 0; i < N; i++) if(v2[i]===null){ let a = i, b = i; while(vel[(a+N)%N]===null) a--; while(vel[b%N]===null) b++; v2[i] = (vel[(a+N)%N]+vel[b%N])/2; if(v2[i]*mean < 0 || Math.abs(v2[i]) < Math.abs(mean)*.7) v2[i] = mean; }
    if(an.hop){ const na = air.filter(x => x).length||1, need = an.v*P.T-st.reduce((x,y) => x+y,0); air.forEach((x,i) => { v2[i] = x ? need/na : vel[i]; }); }   // прыжки с места на место: стоя — на месте, вперёд — только в полёте
    const D = v2.reduce((x,y) => x+y,0), Vm = D/N; let s = 0; for(let i = 0; i < N; i++){ off[i] = s-Vm*i; s += v2[i]; } const m = off.reduce((x,y) => x+y,0)/N; off.forEach((x,i) => { off[i] = x-m; }); P.v = D/P.T; if(!(P.v/an.v > .3 && P.v/an.v < 6.5)){ P.v = an.v; off.fill(0); }
    if(an.ob){ let i = Q.findIndex((q,j) => !air[j] && air[(j+N-1)%N]); if(i < 0) i = 0; const t = i*dt; P.ob = Object.assign({}, an.ob, {d:an.ob.d*P.v/an.v, z:(an.ob.z||0)-t*an.v+off[i]+t*P.v}); } }
  if(an.v || dy.some(x => x)) P.pose = time => { const q = raw(time), u = (((time%P.T)+P.T)%P.T)/P.T*N, i = Math.floor(u)%N, j = (i+1)%N, f = u-Math.floor(u), o = (off[i]+(off[j]-off[i])*f)/a2; q.d = [q.d[0]+o*ax[0], q.d[1]+dy[i]+(dy[j]-dy[i])*f, q.d[2]+o*ax[1]]; return q; };
}
// руки и ноги чуть сглаживаются по времени: ни одно колено не щёлкает, когда стопа встаёт на пол или отрывается
function soft(P){ const at = P.pose, st = 16, W = [.07,.24,.38,.24,.07];
  P.pose = time => { const T = P.T, t0 = ((time%T)+T)%T, Q = W.map((w,i) => at(P.once ? Math.max(0,Math.min(T-1,t0+(i-2)*st)) : time+(i-2)*st)), q = Q[2], d = [0,1,2].map(j => Q.reduce((s,x,i) => s+x.d[j]*W[i],0));
    for(const l of ["arms","legs"]) for(const s of ["R","L"]) q.G[l][s].forEach((it,n) => { for(const c of ["a","b","circle"]) if(it[c]) it["_"+c] = [0,1,2].map(j => Q.reduce((v,x,i) => { const o = x.G[l][s][n]; return v+((o&&o[c]||it[c])[j]+(l==="legs" ? x.d[j] : 0))*W[i]; },0)-(l==="legs" ? d[j] : 0)); });
    for(const l of ["arms","legs"]) for(const s of ["R","L"]) q.G[l][s].forEach(it => { for(const c of ["a","b","circle"]) if(it["_"+c]){ it[c] = it["_"+c]; delete it["_"+c]; } });
    q.d = d; return q; }; }
function balance(an, fr){   // в стойке центр масс над опорой: тело чуть отклоняется, как у живого человека; стопы остаются на полу
  fr.forEach(x => { for(let it = 0; it < 3; it++){ const G = skel(x.n), c = com(G), y = low(G), P = []; ["R","L"].forEach(s => { const f = G.legs[s][2]; if(Math.min(f.a[1],f.b[1]) < y+5) P.push(f.a,f.b); }); if(!P.length) return;
    const e = (k,m) => { const a = Math.min(...P.map(p => p[k]))-m, b = Math.max(...P.map(p => p[k]))+m; return c[k] < a ? c[k]-a : c[k] > b ? c[k]-b : 0; }, ez = e(2,-3), ex = e(0,2), H = Math.max(40,c[1]-y); if(Math.abs(ez)+Math.abs(ex) < .5) return;
    const dp = -Math.atan2(ez,H)*57.3, dr = -Math.atan2(ex,H)*57.3, w = ["R","L"].map(s => G.legs[s][2].f); x.n = Object.assign({}, x.n, {a:x.n.a.slice(), d:Object.assign({}, x.n.d)}); x.n.a[0] += dp; x.n.a[1] += dr*(an.rs||1);
    const Rp = rot({pitch:x.n.a[0],roll:x.n.a[1],yaw:x.n.a[2]}); ["R","L"].forEach((s,i) => { const l = x.n.d["l"+s].slice(); l[2] = inv(Rp,w[i]); x.n.d["l"+s] = l; }); } });
}
/* серый цвет — только там, где без него не разобрать, где что: дальняя рука или нога серая, если левая и правая работают по-разному;
   туловище анфас серое, если руки или ноги проходят поверх него. Решение одно на всё упражнение, цвет по ходу не мигает. */
function tones(P){ const T = {arms:false, legs:false, trunk:false}, Q = P.fr.map(x => ({n:x.n, G:skel(x.n)})), dif = (a,b) => Math.max(...[0,1,2].map(j => Math.abs(a[j]-b[j])));
  for(const [l,k] of [["arms","a"],["legs","l"]]){ const F = Q.map(q => q.n.d), both = F.every(d => [0,1].every(i => dif(d[k+"R"][i],flip(d[k+"L"][i])) < .22)), still = F.every(d => ["R","L"].every(s => [0,1].every(i => dif(d[k+s][i],F[0][k+s][i]) < .12))); T[l] = !both && !still; }
  const inside = (p,poly) => { let c = false; poly.forEach((a,i) => { const b = poly[(i+3)%4]; if((a.y > p.y) !== (b.y > p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) c = !c; }); return c; };
  T.trunk = Q.some(({G}) => { const S = P.pr, polys = G.torso.filter(x => x.poly).map(x => x.poly.map(S)), z = polys.flat().reduce((s,p) => s+p.z,0)/8; let n = 0;
    for(const [l,m,u0] of [["arms",3,.6],["legs",2,.7]]) for(const s of ["R","L"]) for(let i = 0; i < m; i++) for(let u = i ? .1 : u0; u < 1; u += .2){ const g = G[l][s][i], p = S(V.add(g.a,V.mul(V.sub(g.b,g.a),u))); if(p.z > z && polys.some(x => inside(p,x))) n++; }
    return n >= 4; });
  return T; }
function prep(an){
  if(an._p) return an._p;
  let fr = an.f.map(x => Object.assign({}, x, {n:num(x)}));
  if(an.bal) balance(an, fr);
  if(an.m) fr = fr.concat(fr.map(x => Object.assign({}, x, {n:mirrorN(x.n), c:swapT(x.c), cz:swapT(x.cz,1), pin:x.pin==="R"?"L":x.pin==="L"?"R":x.pin, mir:1})));
  const N = fr.length, pin = k => fr[k].pin || (an.pin==="R" && fr[k].mir ? "L" : an.pin==="L" && fr[k].mir ? "R" : an.pin);
  let t = 0, off = [0,0], vz = 0; fr.forEach((x,k) => { x.t = x.t||400; x.h = x.h||0; x.at = t; t += x.h+x.t; const G = skel(x.n), y = fr[(k+1)%N], H = skel(y.n), p = pin(k); if(an.cam && x.z!==undefined) off = [0,x.z-(fr[0].z||0)]; x.off = off; if(p){ const a = pinPt(G,p), b = pinPt(H,p); off = [off[0]+a[0]-b[0], off[1]+a[2]-b[2]]; if(an.cam) vz = (off[1]-x.off[1])/x.t; } else if(an.cam){ x.dz = x.dz===undefined ? vz*(x.t+x.h) : x.dz; off = [off[0],off[1]+x.dz]; }
    x.end = an.cam && y.z!==undefined && k<N-1 ? [0,y.z-(fr[0].z||0)] : off; x.err = [x.end[0]-off[0],x.end[1]-off[1]]; });
  const P = {fr, N, T:t, pin, once:an.once};
  P.raw = time => { time = ((time%t)+t)%t; let k = N-1; while(k && fr[k].at > time) k--; const x = fr[k], y = fr[(k+1)%N]; let u = Math.max(0,(time-x.at-x.h)/x.t); if(an.once && k===N-1) u = 0; const e = an.s ? u : u*u*(3-2*u);   // once — прошёл, остановился и показ начинается заново
    const n0 = mix(fr[an.once ? Math.max(0,k-1) : (k+N-1)%N].n, x.n, y.n, fr[an.once ? Math.min(N-1,k+2) : (k+2)%N].n, e, an.s, an.front), n = an.back ? onBack(n0) : n0, G = skel(n), p = pin(k); let dx = 0, dz = 0;
    if(p){ const a = pinPt(skel(x.n),p), b = pinPt(G,p); dx = x.off[0]+a[0]-b[0]; dz = x.off[1]+a[2]-b[2]; } if(an.cam){ if(!p){ dx = x.off[0]; dz = x.off[1]+x.dz*u; } dx += x.err[0]*e; dz += x.err[1]*e; }
    return {G, n, k, near: u < .5 ? k : (k+1)%N, d:[dx, n.lift-low(G), dz]}; };
  const pr = projector(an.view===undefined ? -90 : an.view, an.tilt||0), ws = stance(P, an, pr), W0 = an.both ? {R:1,L:1} : {R:0,L:0};   // both — в этой позе на полу обе стопы
  P.pose = time => { const q = P.raw(time); let w = W0; if(ws){ const u = (((time%t)+t)%t)/t*120, i = Math.floor(u)%120, j = (i+1)%120, f = u-Math.floor(u); w = {R:ws.R[i]+(ws.R[j]-ws.R[i])*f, L:ws.L[i]+(ws.L[j]-ws.L[i])*f}; } if(!an.free) settle(q, w); if(an.nofly) palms(q.G, -q.d[1], an.hf); return q; };
  physics(an, P, pr);
  soft(P);
  if(an.cam){ const M2 = 160, Z = []; for(let i = 0; i <= M2; i++) Z.push(P.raw(Math.min(t-1,t*i/M2)).d[2]); const w = Math.max(1,Math.round(260/(t/M2))), C = Z.map((z,i) => { let s = 0, n = 0; for(let j = -w; j <= w; j++){ const q = 1-Math.abs(j)/(w+1); s += q*Z[Math.max(0,Math.min(M2,i+j))]; n += q; } return s/n; });   // камера едет за человеком: дорожка и колодки уходят назад
    P.cam = time => { const u = Math.max(0,Math.min(.9999,(((time%t)+t)%t)/t))*M2, i = Math.floor(u); return C[i]+(C[i+1]-C[i])*(u-i); }; const p0 = P.pose; P.pose = time => { const q = p0(time); q.cz = P.cam(time); q.d = [q.d[0],q.d[1],q.d[2]-q.cz]; return q; }; }
  const bb = {x0:1e9,x1:-1e9,y0:0,y1:4}, fl = [];
  if(an.tilt) for(let i = 0; i < 24; i++){ const q = P.pose(t*i/24); ["R","L"].forEach(s => q.G.legs[s].slice(1).forEach(z => ["a","b"].forEach(c => { if(z[c]){ const p = V.add(z[c],q.d); if(p[1] < 7) fl.push(pr([p[0],0,p[2]]).y); } }))); if(an.nofly) ["R","L"].forEach(s => { const p = V.add(q.G["hand"+s],q.d); if(p[1] < 6) fl.push(pr([p[0],0,p[2]]).y); }); }
  if(fl.length){ P.band = [Math.min(...fl)-3,Math.max(...fl)+3]; bb.y0 = Math.min(bb.y0,P.band[0]); bb.y1 = Math.max(bb.y1,P.band[1]-6); }
  P.pr = pr; P.tone = tones(P);
  for(let i = 0; i < 48; i++){ const q = P.pose(t*i/48); groupsOf(q.G).forEach(([,it]) => it.forEach(z => (z.circle?[z.circle]:z.poly||[z.a,z.b]).forEach(p => { const s = pr(V.add(p,q.d)), r = z.r||(z.w||0)/2; bb.x0 = Math.min(bb.x0,s.x-r); bb.x1 = Math.max(bb.x1,s.x+r); bb.y0 = Math.min(bb.y0,s.y-r); bb.y1 = Math.max(bb.y1,s.y+r); }))); }
  if(an.f.some(x => (x.props||[]).some(p => p.type==="spear" || p.type==="gran"))) for(let i = 0; i < 48; i++){ const q = P.pose(t*i/48); q.G.props.forEach(p => { let E = []; if(p.type==="spear") E = spear(q.G[p.at||"handR"],p); if(p.type==="gran"){ const [H,d] = gran(q.G,p); E = [V.add(H,V.mul(d,26))]; } E.forEach(e => { const s = pr(V.add(e,q.d)); bb.x0 = Math.min(bb.x0,s.x-2); bb.x1 = Math.max(bb.x1,s.x+2); bb.y0 = Math.min(bb.y0,s.y-2); bb.y1 = Math.max(bb.y1,s.y+2); }); }); }
  if(an.fly && an.fly.room) bb.x1 += an.fly.room; if(an.room) bb.x0 -= an.room;
  if(an.rail) an.rail.forEach(r => r.slice(0,2).forEach(p => { if(an.cam && r[2]!==1){ if(r[2]===2) bb.y0 = Math.min(bb.y0,-p[1]-3); return; } const s = pr(an.cam ? [p[0],p[1],p[2]-(fr[0].z||0)-P.cam(0)] : p); bb.x0 = Math.min(bb.x0,s.x-4); bb.x1 = Math.max(bb.x1,s.x+4); }));
  bb.x0 -= 14; bb.x1 += 14; bb.y0 -= 8; bb.y1 += 8; P.bb = bb;
  if(an.p2){   // второй человек: p2 — своё движение с теми же временами, z — где он относительно первого (число или по кадрам), px — вбок
    const B = P.two = prep(Object.assign(an.p2, {view:an.view, tilt:an.tilt})), zs = Array.isArray(an.p2.z) ? an.p2.z : null; let lo = 1e9, hi = -1e9;
    P.gap = time => { if(!zs) return [an.p2.px||0,0,an.p2.z]; time = ((time%t)+t)%t; let k = N-1; while(k && fr[k].at > time) k--; const at = i => zs[an.once ? Math.max(0,Math.min(N-1,i)) : (i+N)%N], u = Math.max(0,(time-fr[k].at-fr[k].h)/fr[k].t); return [an.p2.px||0,0,cr(at(k-1),at(k),at(k+1),at(k+2),u)]; };
    for(let i = 0; i < 48; i++){ const x = pr(P.gap(t*i/48)).x; lo = Math.min(lo,x); hi = Math.max(hi,x); }
    bb.x0 = Math.min(bb.x0,B.bb.x0+lo); bb.x1 = Math.max(bb.x1,B.bb.x1+hi); bb.y0 = Math.min(bb.y0,B.bb.y0); bb.y1 = Math.max(bb.y1,B.bb.y1); if(P.band && B.band) P.band = [Math.min(P.band[0],B.band[0]),Math.max(P.band[1],B.band[1])]; }
  return an._p = P;
}
const mixC = (a,b,u) => `rgb(${a.map((x,i) => Math.round(x+(b[i]-x)*u)).join(",")})`, rgb = s => (s.match(/[\d.]+/g)||[0,0,0]).slice(0,3).map(Number);
// эстафетная палочка в кулаке: r — угол к предплечью, s — сколько её торчит впереди кулака
function baton(G, p){ const h = p.at==="handL" ? "L" : "R", e = G.arms[h][1], v = V.norm(V.sub(e.b,e.a)), r = (p.r===undefined ? 62 : p.r)/57.3, c = Math.cos(r), n = Math.sin(r), d = V.norm([v[0]*.4, c*v[1]+n*v[2], c*v[2]-n*v[1]]), H = G["hand"+h], f = p.s===undefined ? 20 : p.s; return [V.add(H,V.mul(d,f-28)), V.add(H,V.mul(d,f))]; }
// копьё: a — угол к горизонту (мировой), y — поворот вбок, s — сколько торчит впереди кисти, l — длина
const holdPt = (G, at) => at==="hands" ? V.mul(V.add(G.handR,G.handL),.5) : G[at||"handR"];
const spear = (H, p) => { const a = p.a/57.3, y = (p.y||0)/57.3, d = [Math.sin(y)*Math.cos(a),Math.sin(a),Math.cos(y)*Math.cos(a)], l = p.l||210, f = p.s===undefined ? 95 : p.s; return [V.add(H,V.mul(d,f-l)),V.add(H,V.mul(d,f))]; };
// граната: ручка продолжает предплечье, r — угол
const gran = (G, p) => { const [a,b] = baton(G, {at:p.at, r:p.r===undefined ? 8 : p.r, s:28}), d = V.norm(V.sub(b,a)); return [V.add(G["hand"+(p.at==="handL"?"L":"R")],V.mul(d,-3)), d]; };
/* выпуск: an.fly = {k — кадр выпуска, v:[вперёд, вверх] в см/с показа, type, r, w — вращение °/с, a — угол копья}. Предмет летит по дуге от кисти */
function flying(an, P, time){ const o = an.fly; if(!o) return null; if(!P.fly0){ const t = P.fr[o.k].at, q = P.pose(t); P.fly0 = {t, p:V.add(V.add(o.h==="2" ? holdPt(q.G,"hands") : q.G["hand"+(o.h||"R")],o.d||[0,0,0]),[q.d[0],q.d[1],q.d[2]+(q.cz||0)])}; }
  const t = (((time%P.T)+P.T)%P.T-P.fly0.t)/1000; if(t < 0) return null; if(o.t && t > o.t/1000) return {off:1}; const g = o.g===undefined ? 240 : o.g, r = o.r||5; let y = P.fly0.p[1]+o.v[1]*t-g*t*t/2, z = o.v[0]*t; if(o.bounce && y < r){ const t0 = (o.v[1]+Math.sqrt(o.v[1]*o.v[1]+2*g*(P.fly0.p[1]-r)))/g, u = t-t0; y = r+Math.max(0,-(o.v[1]-g*t0)*.8*u-g*u*u/2); } if(o.wall && z > o.wall) z = o.wall-(z-o.wall)*.6;   // отскок от пола и от стены
  return {t, y, p:[P.fly0.p[0]+(o.x||0)*t, Math.max(y,r), P.fly0.p[2]+z], sl:Math.atan2(o.v[1]-g*t,o.v[0])*57.3}; }
function thing(ctx, k, S, p, col){   // нарисовать снаряд: ball, spear, gran
  ctx.strokeStyle = ctx.fillStyle = col; const line = (a,b,w) => { a = S(a); b = S(b); ctx.lineWidth = w*k; ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); };
  if(p.type==="ball"){ const c = S(p.H); ctx.beginPath(); ctx.arc(c.x,c.y,(p.r||5)*k,0,7); ctx.fill(); }
  if(p.type==="spear"){ const [a,b] = spear(p.H,p); line(a,b,2.4); line(V.add(p.H,V.mul(V.norm(V.sub(b,a)),-9)),V.add(p.H,V.mul(V.norm(V.sub(b,a)),9)),4.2); }
  if(p.type==="gran"){ line(p.H,V.add(p.H,V.mul(p.d,16)),3.4); line(V.add(p.H,V.mul(p.d,16)),V.add(p.H,V.mul(p.d,22)),7.5); } }
function draw(cv, an, time, opt){   // opt: fg, bg, ac — цвета [r,g,b]; guides — показать направляющие; zh
  const P = prep(an), bb = P.bb, W = cv.width, H = cv.height, k = Math.min(W/(bb.x1-bb.x0), H/(bb.y1-bb.y0)), ctx = cv.getContext("2d"), q = P.pose(time);
  const ox = (W-(bb.x1-bb.x0)*k)/2-bb.x0*k, oy = H-bb.y1*k, S = p => { const s = P.pr(V.add(p,q.d)); return {x:s.x*k+ox, y:s.y*k+oy, z:s.z}; }, S0 = p => { const s = P.pr(p); return {x:s.x*k+ox, y:s.y*k+oy, z:s.z}; };
  ctx.clearRect(0,0,W,H); ctx.lineCap = "round"; ctx.lineJoin = "round";
  const fg = mixC(opt.fg,opt.bg,0), far = mixC(opt.fg,opt.bg,.5), trunkC = mixC(opt.fg,opt.bg,.34), soft = mixC(opt.fg,opt.bg,.7), ac = mixC(opt.ac,opt.bg,0);
  ctx.strokeStyle = soft;
  if(an.ob){ const o = P.ob||an.ob, u = ((o.z||0)-time*P.v)%o.d; ctx.lineWidth = (o.h ? 3 : 4)*k; for(let n = -9; n < 10; n++){ const a = S0([0,0,u+n*o.d]), b = o.h ? S0([0,o.h,u+n*o.d]) : S0([0,0,u+n*o.d+(o.w||8)]); if(a.x < -9*k || a.x > W+9*k) continue; ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); } }   // предметы или линии на дорожке: h — высота, d — расстояние
  (an.rail||[]).forEach(r => { const c = P.cam ? q.cz+(an.f[0].z||0) : 0, sh = p => [p[0],p[1],p[2]-c], a = S0(sh(r[0])), b = S0(sh(r[1])); ctx.lineWidth = (r[3]||3)*k; ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); });
  const side = P.pr([1,0,0]).z, isFar = nm => Math.abs(side) > .6 && (side > 0 ? /L$/ : /R$/).test(nm);
  const man = (P, q, S) => {
  const gs = groupsOf(q.G).map(([nm,items,roots]) => { let z = 0, n = 0; items.forEach(i => (i.circle?[i.circle]:i.poly||[i.a,i.b]).forEach(p => { z += S(p).z; n++; })); return {nm, items, roots, z:isFar(nm) ? -1e6+z/n : z/n+(nm==="torso"?.01:0)}; }).sort((a,b) => a.z-b.z);
  const body = (items,ex) => items.forEach(i => { if(i.circle){ const c = S(i.circle); ctx.beginPath(); ctx.arc(c.x,c.y,(i.r+ex)*k,0,7); ctx.fill(); } else if(i.poly){ ctx.beginPath(); i.poly.forEach((p,j) => { const c = S(p); j ? ctx.lineTo(c.x,c.y) : ctx.moveTo(c.x,c.y); }); ctx.closePath(); ctx.lineWidth = (i.w+ex*2)*k; ctx.stroke(); ctx.fill(); }
    else { const a = S(i.a), b = S(i.b); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineWidth = (i.w+ex*2)*k; ctx.stroke(); } });
  gs.forEach(g => { ctx.save(); ctx.globalCompositeOperation = "destination-out"; ctx.beginPath(); ctx.rect(0,0,W,H); g.roots.forEach(r => { const c = S(r); ctx.moveTo(c.x+12*k,c.y); ctx.arc(c.x,c.y,12*k,0,Math.PI*2,true); }); ctx.clip("evenodd"); body(g.items,1.6); ctx.restore();
    ctx.fillStyle = ctx.strokeStyle = isFar(g.nm) && P.tone[/arm/i.test(g.nm) ? "arms" : "legs"] ? far : Math.abs(side) <= .6 && g.nm==="torso" && P.tone.trunk ? trunkC : fg; body(g.items,0); });
  const gone = an.fly && !!flying(an, P, time);   // выпустил — в руке снаряда уже нет
  if(!gone) q.G.props.forEach(p => { if(p.type==="spear") thing(ctx, k, S, Object.assign({}, p, {H:q.G[p.at||"handR"]}), ac); if(p.type==="gran"){ const [H,d] = gran(q.G,p); thing(ctx, k, S, Object.assign({}, p, {H, d}), ac); }   // предмет в руках: мяч, палка, эстафетная палочка
    if(p.type==="baton"){ const [A,B] = baton(q.G,p).map(S); ctx.strokeStyle = ac; ctx.lineWidth = 3.6*k; ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(B.x,B.y); ctx.stroke(); }
    if(p.type==="ball"){ const c = S(holdPt(q.G,p.at)); ctx.fillStyle = ac; ctx.beginPath(); ctx.arc(c.x,c.y,(p.r||5)*k,0,7); ctx.fill(); }
    if(p.type==="stick"){ const a = q.G.handL, b = q.G.handR, e = V.mul(V.norm(V.sub(b,a)),p.ext||10), A = S(V.sub(a,e)), B = S(V.add(b,e)); ctx.strokeStyle = ac; ctx.lineWidth = 3*k; ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(B.x,B.y); ctx.stroke(); } });
  };
  if(P.two){ const q2 = P.two.pose(time), g = P.gap(time), S2 = p => S0([p[0]+q2.d[0]+g[0], p[1]+q2.d[1], p[2]+q2.d[2]+g[2]]); man(P.two, q2, S2); }
  man(P, q, S);
  if(an.cord){ const a = S(q.G["hand"+(an.cord.h||"R")]), t = an.cord.to, b = S0([t[0],t[1],t[2]-(an.f[0].z||0)-(P.cam ? q.cz : 0)]); ctx.strokeStyle = ac; ctx.lineWidth = 1.8*k; ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); }   // жгут от руки к стенке
  { const f = flying(an, P, time); if(f && !f.off){ const o = an.fly, a = o.type==="spear" ? f.sl : 0, w = ((o.a||60)-(o.w||0)*f.t)/57.3; thing(ctx, k, p => S0([p[0],p[1],p[2]-(P.cam ? q.cz : 0)]), {...o, H:f.p, a, d:[0,Math.sin(w),Math.cos(w)]}, ac); } }
  // пол рисуем последним, но под телом: линия не прерывается возле стоп
  ctx.globalCompositeOperation = "destination-over"; ctx.strokeStyle = soft;
  if(P.band){ const y0 = P.band[0]*k+oy, y1 = P.band[1]*k+oy; ctx.fillStyle = mixC(opt.fg,opt.bg,.88); ctx.fillRect(0,y0,W,y1-y0); } else { ctx.lineWidth = 1.6*k; ctx.beginPath(); ctx.moveTo(0,oy+.6*k); ctx.lineTo(W,oy+.6*k); ctx.stroke(); }
  if(an.v||P.cam){ const st = 40*k, o = (((P.cam ? S0([0,0,-q.cz]).x-S0([0,0,0]).x : -time*P.v*k))%st+st)%st; ctx.lineWidth = 1.4*k; for(let x = o-st; x < W+st; x += st){ ctx.beginPath(); ctx.moveTo(x,oy+k); ctx.lineTo(x-6*k,oy+6*k); ctx.stroke(); } }
  ctx.globalCompositeOperation = "source-over";
  const fr = P.fr[q.near];
  if(opt.guides && fr.g) guides(ctx, fr, q, S, k, W, ac, opt.zh, mixC(opt.bg,opt.bg,0));
  return fr;
}
const J = (G,j,s) => j==="hip" ? G.hip : j==="knee" ? G.legs[s][0].b : j==="sh" ? G.arms[s][0].a : j==="hand" ? G["hand"+s] : G["feet"+s][0];
function guides(ctx, fr, q, S, k, W, col, zh, bg){   // {h:"hip"} — уровень; {lean:1} — наклон туловища от вертикали; {line:"L"} — плечо–таз–стопа одной линией
  ctx.save(); ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = 1.5*k; ctx.setLineDash([4*k,4*k]); ctx.font = `600 ${9*k}px Inter,sans-serif`;
  const sd = s => fr.mir ? (s==="R"?"L":"R") : s, txt = (t,x,y) => { const w = ctx.measureText(t).width; x = Math.max(2,Math.min(W-w-2,x)); ctx.save(); ctx.setLineDash([]); ctx.lineWidth = 4*k; ctx.lineJoin = "round"; ctx.strokeStyle = bg; ctx.strokeText(t,x,y); ctx.restore(); ctx.fillText(t,x,y); };
  fr.g.forEach(g => { const t = zh ? g.z : g.t;
    if(g.h){ const c = S(J(q.G,g.h,sd(g.s||"R"))); ctx.beginPath(); ctx.moveTo(c.x-55*k,c.y); ctx.lineTo(c.x+62*k,c.y); ctx.stroke(); txt(t, c.x+(g.dx===undefined?26:g.dx)*k, c.y-6*k); }
    if(g.lean){ const a = S(q.G.hip), b = S(V.add(q.G.hip,[0,72,0])), c = S(V.mul(V.add(q.G.arms.R[0].a,q.G.arms.L[0].a),.5)); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.moveTo(a.x,a.y); ctx.lineTo(a.x+(c.x-a.x)*1.45,a.y+(c.y-a.y)*1.45); ctx.stroke();
      const an = Math.round(Math.abs(Math.atan2(c.x-a.x,a.y-c.y))*57.3); txt(an < 3 ? (zh?"上体直立":"туловище прямо") : (zh?"前倾 ":"наклон ")+an+"°", b.x+(c.x>=a.x?-64:8)*k, b.y-2*k); }
    if(g.line){ const s = sd(g.line), a = S(q.G["feet"+s][0]), c = S(q.G.arms[s][0].a); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(c.x,c.y); ctx.stroke(); txt(t, a.x-60*k, a.y-24*k); } });
  ctx.restore();
}
const load = A => { for(const id in A) if(typeof A[id].f==="string") A[id].f = A[A[id].f].f; return A; };   // f строкой — «то же движение, что у статьи …»
Figure.anim = {baton, spear, gran, flying, prep, draw, rgb, com, skel, load};
})();
/*<ANIM*/
/* Раздел «Словарь» приложения «Расписание»: термины гимнастики (по учебнику Рябчикова и Фирилевой),
   свои слова студента, конструктор упражнения, правила, тренировка.
   Собирается в docs/gym.js вместе с poses.js (рисунки-позы) скриптом gimnastika/build_app.py.
   Пользуется общим из app.js: state.lang, LS, sfetch, openSheet, closeSheet, toast, copyText, render, esc, icon.
   Свои кнопки помечены атрибутами data-g…, чтобы не пересекаться с data-act приложения. */
(function(){
const ACC = "́";
const st = s => (s||"").replace(/`/g, ACC);
// ударение рисуем сами (не знаком U+0301): в шрифте приложения знак съезжает на соседнюю букву
const sth = s => esc(s||"").replace(/[А-Яа-яЁё`]+/g, w => w.includes("`") || !/[ёЁ]/.test(w) ? w : w.replace(/([ёЁ])/, "$1`")).replace(/([аеёиоуыэюяАЕЁИОУЫЭЮЯ])`/g, '<span class="gv">$1</span>').replace(/`/g, "");   // «ё» без знака — ударная, подсвечиваем так же
const plain = s => (s||"").replace(/[`́]/g, "");
const norm = s => plain(s).toLowerCase().replace(/ё/g,"е");
const cap = s => s.charAt(0).toUpperCase()+s.slice(1);
const Zh = () => state.lang==="zh";
if(typeof DORD==="undefined") window.DORD = {sort:(k, ids) => ids.slice(), hid:() => false, pinned:() => false, pin(){}, up:(k, ids) => ids, toggle(){}, open(){}, on(){}, tt:() => ({h:"", hidden:""})};   // старый app.js из кэша — без порядка и скрытых
const tx = (ru, zh) => Zh() && zh ? zh : ru;
const CJK_RE = /[㐀-鿿]/;
const SPK = `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>`;
/* «Китайский для меня» — только у владельца приложения (вход старосты с PIN), в русском интерфейсе: у терминов иероглифы, пиньинь
   и китайская озвучка, плюс раздел бытовых фраз. Данные — gym/zhme.json (gimnastika/tools/zhme.py → build_app.py), записи — zh-audio/ */
/* «ТиМФК · экзамен» (Словарь → «Зачёты и экзамены», для всех): тренажёр из timfk/trainer/app/build.py в рамке внутри окна. Каждый экран тренажёра — шаг «назад»:
   он зовёт tfPush(уровень), а приложение при возврате — tfBack(уровень). Новая сборка — новый номер в именах файлов (кэш SW) */
const TF_V = 10, TF_H = 17;   // TF_V — звук билетов, TF_H — сам тренажёр, названия и Word
/* Тренажёры по билетам: v — номер звука, h — номер страницы и названий, ed — где лежат свои правки (app.js: SYNC_KEYS), me — видит только владелец приложения, zh — есть китайский.
   la1 — «Лёгкая атлетика» за 1 курс из la1_ekz/trainer/app/build.py */
const TFS = {timfk:{v:TF_V, h:TF_H, ed:"tfEd", ru:"ТиМФК · экзамен", cn:"ТиМФК · 考试", s:"ТиМФК", zh:1}, la1:{v:1, h:1, ed:"la1Ed", ru:"Лёгкая атлетика · зачёт", cn:"田径 · 考查", s:"Лёгкая атлетика", me:1}};
let tfK = "timfk"; const tfC = () => TFS[tfK];
function tfShow(l){
  const f = document.getElementById("tff"); if(f && document.getElementById("modal").classList.contains("open")){ if(f.contentWindow && f.contentWindow.tfBack) f.contentWindow.tfBack(l); return; }
  if(tfC().me && !zmOwner()) return;
  openSheet(`<h2>${tx(tfC().ru, tfC().cn)}</h2><iframe id="tff" title="${tfC().s}: тренажёр" allow="autoplay" style="display:block;width:100%;flex:1;min-height:0;border:0"></iframe>`);
  document.getElementById("sheet").classList.add("full");   // тренажёр — во весь экран, а не нижним окном
  const fail = () => { const x = document.getElementById("tff"); if(x) x.outerHTML = `<p>${tx("Тренажёр не загрузился: проверьте интернет и откройте ещё раз.","没有加载成功：请检查网络后重新打开。")}</p>`; };
  sfetch("gym/" + tfK + tfC().h + ".json").then(r => r.ok ? r.json() : null).then(j => { const x = document.getElementById("tff"); if(!j) return fail(); if(x) x.srcdoc = j.html; }).catch(fail);
}
window.tfPush = l => pushSheet(() => tfShow(l));
window.tfStep = () => sheetBack();
window.tfZh = () => !!tfC().zh && Zh();   // китайский интерфейс — тренажёр сразу открывается по-китайски
window.tfExit = root => closeSheet(root ? () => setTimeout(() => { if(state.screen==="dict" && G.topic) backTo(G.dp||0, null); }, 60) : undefined);   // строка пути в тренажёре: к «Зачётам и экзаменам» или в начало Словаря
window.tfAud = (n, f) => sfetch("gym/" + tfK + "-" + (f === 2 ? "s" : f ? "f" : "a") + tfC().v + "-" + (+n) + ".json").then(r => r.ok ? r.json() : null);
window.tfTit = () => sfetch("gym/" + tfK + "-t" + tfC().h + ".json").then(r => r.ok ? r.json() : null);
window.tfPut = v => { try{ LS.set(tfC().ed, JSON.parse(v)); return true; }catch(e){ return false; } };   // правки билетов (app/edit.js): через LS.set — попадают в аккаунт и на другие устройства
// Word собирает сам тренажёр (docx() в app/edit.js): на телефоне — через «Поделиться», иначе обычной загрузкой
window.tfSave = async (b, name) => {
  const f = new File([b], name, {type: b.type});
  if(navigator.canShare && /Android|iPhone|iPad/i.test(navigator.userAgent) && navigator.canShare({files:[f]})){ try{ await navigator.share({files:[f], title:tfC().s + ": билеты"}); return true; }catch(e){ if(e && e.name==="AbortError") return true; } }
  const u = URL.createObjectURL(b), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return true;
};
const zmOwner = () => typeof isAdmin==="function" && isAdmin() && typeof pinOk==="function" && pinOk();
const zmOn = () => !Zh() && zmOwner() && !!LS.get("zhMe", false);
// второй переключатель (LS zhSec) — разделы, где китайский и есть содержание: «Бытовые фразы» и «Русский для учёбы». Пока его не трогали — как было раньше (вместе с zhMe или в режиме старосты)
const zsOn = () => !Zh() && zmOwner() && !!LS.get("zhSec", LS.get("zhMe", false) || LS.get("dev", false));
const zcOn = it => !!it.zh && (zmFull(it) ? zsOn() || zmOn() : zmOn());   // показывать ли китайский у этого термина
let ZMD = null, zmBusy = false, ZPLAY = null;
const zmKey = z => (z||"").replace(/\s+/g, "");
const zmPy = it => it.py || (ZMD && ZMD.py[zmKey(it.zh)]) || "";
function zmLoad(){
  if(ZMD || zmBusy || !zmOwner()) return; zmBusy = true;
  sfetch("gym/zhme.json").then(r => r.ok ? r.json() : null).then(z => { zmBusy = false; if(!z) return; ZMD = z; zmApply(); if(state.screen==="dict") render(); }).catch(() => { zmBusy = false; });
}
function zmApply(){   // бытовые фразы — отдельный раздел (zm:1), виден только в этом режиме
  if(!D || !ZMD || !ZMD.topic || ALLT.some(t => t.zm)) return;
  const tp = Object.assign({}, ZMD.topic, {zm:1}); ALLT.push(tp);
  (ZMD.chapters||[]).forEach(c => { D.chapters.push(c); CHAP[c.id] = c; TOPOF[c.id] = tp; FIGL[c.id] = true; });
  (ZMD.cats||[]).forEach(c => { D.cats.push(c); CAT[c.id] = c; BYCAT[c.id] = []; });
  (ZMD.items||[]).forEach(it => { const x = Object.assign({say:[], fig:[], src:""}, it, {_zm:1}); D.items.push(x); indexItem(x); });
  STEMS = null;
}
function zmSay(z){
  try{ if(ZPLAY) ZPLAY.pause(); speechSynthesis.cancel(); }catch(e){}
  const f = ZMD && ZMD.audio && ZMD.audio[zmKey(z)];
  if(f){ ZPLAY = new Audio("zh-audio/" + f); ZPLAY.playbackRate = LS.get("gymSlow", false) ? .75 : 1; ZPLAY.play().catch(() => {}); return; }
  try{ const u = new SpeechSynthesisUtterance(z.replace(/[A-Za-zА-Яа-яЁё«»"]+/g, "")); u.lang = "zh-CN"; u.rate = LS.get("gymSlow", false) ? .6 : .85;   // записи нет — голос телефона
    const vs = speechSynthesis.getVoices(), v = vs.find(v => /^zh[-_]CN/i.test(v.lang)) || vs.find(v => /^zh/i.test(v.lang)); if(v) u.voice = v; speechSynthesis.speak(u); }catch(e){}
}
const zspk = z => z ? `<button class="gspk gzspk" data-gzsay="${esc(z)}" aria-label="🔊 中文">${SPK}</button>` : "";
// в русском интерфейсе термины остаются русскими: китайский в карточке — свёрнутая строка «По-китайски»; сразу иероглифами — только разделы, где китайский и есть содержание
const zmFull = it => !!(it._zm || it._zo);
const zmHead = it => { const h = zmBody(it); return !h || zmFull(it) ? h : `<details class="glg"><summary>По-китайски</summary>${h}</details>`; };
const zmBody = it => zcOn(it) ? `<div class="gzm"><div class="gzmz"><b lang="zh">${esc(it.zh)}</b>${zspk(it.zh)}</div><div class="gzmpy">${esc(zmPy(it))}</div></div>` : "";
const AUD_BASE = window.SLOVAR_LA && SLOVAR_LA.audio || "gym-audio/";   // SLOVAR_LA — отдельный «Словарь ЛА» (slovar/host.js)
let D = null, FIG = {}, AUD = null, loading = false, failed = false;
const G = {tab:"dict", topic:null, ch:null, cat:null, q:"", more:0, legs:0, arms:4, ex:null, draft:null, pk:null, ipk:null, play:null};
let CAT = {}, CHAP = {}, TOPOF = {}, BYCAT = {}, ITEM = {}, FIGL = {};

const T = {
  ru:{tabs:["Термины","Составить","Моё","Учить"], search:"Поиск: выпад, дугами, низкий старт…", found:n=>`Найдено: ${n}`, none:"Ничего не нашлось. Можно добавить своё слово.",
      how:"Как говорить.", sayHd:"Как сказать", nofig:"рисунка нет", book:"Учебник, с.", fig:"рис.", gen:"рисунок по описанию учебника", pack:"Гимнастика", root:"Словарь", nTerms:n=>`${n} ${n%10===1&&n%100!==11?"термин":n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?"термина":"терминов"}`, nCh:n=>`${n} ${n===1?"глава":n<5?"главы":"глав"}`,
      soon:"скоро", soonT:[["🏃","Лёгкая атлетика"],["🏊","Плавание"]], recent:"сначала недавние", passed:(a,b)=>`Пройдено ${a} из ${b}`, rulesChip:"📏 Правила", ordB:"⇅ Порядок, закрепить, скрыть", ordHid:n=>` · скрыто ${n}`, hidH:n=>`Скрытые термины · ${n}`, hideI:"🙈 Скрыть", showI:"👁 Вернуть", hidTip:"Скрытые термины не видны в списке и в Карточках. Вернуть — открыть термин и нажать «Вернуть».", hidOk:"Термин скрыт — он внизу списка, в «Скрытых»", topicsT:"Разделы словаря", recentH:"🕘 Недавние", toCards:"＋ В карточки", toCardsT:"В какой набор карточек?", newSet:"＋ Новый набор", addedTo:x=>`Добавлено в «${x}»`, already:x=>`Уже есть в «${x}»`,
      report:"⚑ Нашли ошибку?", repT:"Ошибка в термине", repIntro:"Что не так: рисунок, ударение, перевод, объяснение? Сообщение сразу придёт автору словаря.", repPh:"Например: на рисунке другая нога", repSend:"Отправить", repOk:"Спасибо! Сообщение отправлено.", repErr:"Не отправилось — проверьте интернет.", repEmpty:"Напишите пару слов",
      phases:"▶ По фазам", slow:"🐢 Медленно", rep3:"🔁 Повтор ×3", offSave:"⬇ Сохранить главу — будет работать без интернета", offDone:"✓ Глава сохранена на телефоне — работает без интернета", offProg:(a,b)=>`Сохраняем… ${a} из ${b}`, offErr:"Сохранилось не всё — попробуйте ещё раз при хорошем интернете", offOk:"Глава сохранена",
      favLearn:n=>`Учить избранное карточками (${n}) →`, seeAlso:"См. также", everywhere:"Везде", inW:"в", noneHere:"Здесь не нашлось.", searchAllBtn:n=>`Искать везде (${n})`, searchIn:x=>`Поиск в «${x}»`, secN:(a,b)=>`${a} из ${b}`, allSec:"Все", favH:"★ Избранное", mineH:"✎ Мои слова", favNone:"Пока пусто. Нажмите ☆ у любого термина — он появится здесь.",
      more:"Показать ещё", searchAll:"Ищем во всех темах", myEx:"Моё упражнение", play:"▶ Показать", stop:"■ Стоп", exStart:"Начать с примера:", countN:n=>`Счёт ${n}`,
      first2:"Нажмите «＋ Счёт 1» и выберите движение картинкой.", pickT:n=>`Счёт ${n} — что делаем?`, pickHint:"В одном счёте можно выбрать по одному движению для ног, туловища и рук (если нужно — ещё головы и кистей). Фраза соберётся сама.",
      bodyH:"Ноги и туловище", armsH:"Руки", chH:{legs:"Ноги", torso:"Туловище", arms:"Руки", head:"Голова", hands:"Кисти"}, moreCh:"Голова и кисти — если нужно", addN:(n,x)=>`Добавить: ${n} — ${x}`, pickNone:"Выберите картинку", ipT:"Исходное положение", ipHint:"Нажмите на позу и положение рук. Упражнение начнётся заново.",
      ipOk:"Готово", repS:"другую сторону", undoS:"отменить", clrS:"заново", copyS:"скопировать", tapIp:"нажмите, чтобы поменять", extraSum:n=>`Ещё ${n} — редкие термины и для специалистов`, extraH:"Для специалистов", extraCat:"Эти термины нужны тем, кто занимается бальными танцами профессионально. На уроке они обычно не встречаются.",
      bmSoon:"Конструктор для этого раздела скоро появится.", bmPick:"Какой у вас урок? Выберите один раз — потом здесь будет только его конструктор (он меняется, когда открываете другой раздел в «Терминах»).", bmOru:"🤸 ОРУ", bmDance:"💃 Экзерсис", bmAthl:"🏃 Разминка", bmGames:"⚽ Разминка в играх", gwOrder:"Упражнения в движении стоят не от простого к сложному (ускорение — последним)", gwMany:n=>`Для этого возраста хватит ${n} упражнений в движении`, gwOk:"Порядок правильный: ходьба → бег по кругу → упражнения в движении → ОРУ в кругу → растяжка → упражнения с мячом", awNo:"Данные разминки ещё не загружены.", awAge0:"Для кого", awTpl:"Что на уроке", awMy:"Моя разминка", awRunT:n=>`Медленный бег — ${n} мин`, awRunHint:(a,b)=>a ? `для этого возраста ${a}–${b} мин` : "", awSbuHint:"от простого к сложному: сложные — в конце", awEmpty:"Пусто — нажмите ＋", awHard:(x,a)=>`«${x}» — технически сложно для группы «${a}»`, awAge:(x,a)=>`«${x}» обычно не дают группе «${a}»`, awOrder:"СБУ стоят не от простого к сложному — сложные перенесите в конец", awMany:n=>`Для этого возраста хватит ${n} СБУ`, awRun:"Начните с медленного бега", awOk:"Порядок правильный: бег → ОРУ → в колоннах → к теме урока", awDef:"Заново по образцу", awRules:"Правила разминки", awOlder:"Для другого урока, для старших или сложнее", awPlay:"Игровая форма со стишками", awCard:"Проверь себя (экспресс-карта)", awPlain:"Обычная",  dMy:"Мой экзерсис", dUp:"Затакт", dFirst:"Нажмите «＋ Движение»: например, батман тандю крестом. Счёт разложится сам — по 2 счёта на каждое направление.", dAdd:"Движение", dOther:"с другой ноги", dTempo:"Темп", tempos:["медленно","средне","быстро"], dBar:"Опора (станок)", bars:["без опоры","левым боком","правым боком"], dAddBtn:"Добавить", dWhat:"Что делаем", dWay:"Куда", dSide:"Какой ногой", dLegs:"Позиция ног", dArms:"Руки", dOk:"Готово", dTerm:"Термин", dRead:"Счёт идёт восьмёрками: после 8 снова 1. «Закрыть» — вернуть ногу в позицию из И. п. Термины — по учебнику Рябчикова и Фирилевой (глава «Хореография в спорте»).", infoT:"Почему так говорим",
      fav:"★ Избранное", favTip:"Термины, отмеченные звёздочкой ☆. Нажмите её на любой карточке, чтобы добавить или убрать.", favEmpty:"Пока пусто. Нажмите ☆ на карточке термина — он появится здесь.", favAdd:"В избранном", favDel:"Убрано из избранного", mine:"✎ Мои слова", mineTip:"Свои термины: с занятий, из других предметов. Хранятся на телефоне и в аккаунте.", add:"＋ Добавить слово", mineEmpty:"Пока пусто. Добавьте первое слово — например, то, что преподаватель назвал на занятии.",
      wNew:"Новое слово", wEdit:"Слово", wTerm:"Слово или фраза по-русски", wStress:"Нажмите на ударную гласную в каждом слове", wStressOk:"Ударения расставлены", wZh:"Перевод на китайский", wD:"Объяснение или заметка",
      wSave:"Сохранить", wDel:"Удалить", wNeed:"Напишите слово", wSaved:"Сохранено", wDeleted:"Удалено", wMy:"моё слово",
      rulesTip:'<b>Что не говорим.</b> Очевидное в гимнастике опускают. <b class="gok">✓</b> — так говорим, <b class="gno">✕</b> — так не надо.',
      quizTip:"<b>Тренировка.</b> Посмотрите на рисунок и выберите правильный термин.", right:"Верно", of:"из", next:"Дальше",
      bTip:"<b>Составьте упражнение.</b> Исходное положение, потом движения на каждый счёт. Приложение подберёт правильные слова и подскажет, что опускается.",
      ip1:"1. Исходное положение — ноги и туловище", armsL:"Руки", count:"Счёт", now:"Сейчас", bodyG:"Ноги и туловище", onlyArms:"Из этого положения — только движения рук или «и. п.».",
      armG:{pos:"Руки — в положение", bend:"Руки — согнуть, разогнуть", arc:"Руки — дугами и кругами"}, addC:"Добавить", pick:"Выберите движение тела, рук или и то и другое",
      rep:"то же в другую сторону / с другой ноги", undo:"↶ Отменить", clr:"Заново", result:"Как записать и сказать", cmd:"Команда", first:"Добавьте первый счёт выше.",
      copy:"Скопировать упражнение", read:"Читаем: «И. п.» — «исходное положение», «1» — «раз», «3–4» — «три-четыре».",
      loadErr:"Словарь не загрузился. Проверьте интернет и откройте раздел ещё раз.", src:"Источник: Рябчиков А. И., Фирилева Ж. Е. Словарь терминов гимнастики и основ хореографии. СПб., 2009.", srcAthl:"Источники: материалы курса Е. В. Сабуровой (Moodle РГПУ им. Герцена), пособия Беловой и др. (2008), Макиенко, Колодницкого и др. (2011); правила World Athletics / ВФЛА. У каждого термина указан свой источник.", srcGames:"Источники: лекции курса «Спортивные и подвижные игры» в Moodle, учебные пособия из списка литературы, официальные правила (ФИБА, ФИВБ, ФИФА, ITTF, BWF). У каждого термина указан свой источник."},
  zh:{tabs:["术语","造句","我的","练习"], search:"搜索：выпад、叉腰、弓步…", found:n=>`找到 ${n} 个`, none:"没有找到。可以添加自己的词。",
      how:"怎么说。", sayHd:"怎么说", nofig:"没有插图", book:"教材第", fig:"图", gen:"按教材描述绘制", pack:"体操", root:"词典", nTerms:n=>`${n} 个术语`, nCh:n=>`${n} 章`,
      soon:"即将推出", soonT:[["🏃","田径"],["🏊","游泳"]], recent:"最近看的排在前面", passed:(a,b)=>`已学完 ${a} / ${b}`, rulesChip:"📏 规则", ordB:"⇅ 排序、置顶、隐藏", ordHid:n=>` · 已隐藏 ${n}`, hidH:n=>`已隐藏的术语 · ${n}`, hideI:"🙈 隐藏", showI:"👁 恢复", hidTip:"隐藏的术语不会出现在列表和卡片里。要恢复，打开术语点“恢复”。", hidOk:"术语已隐藏——在列表底部“已隐藏”里", topicsT:"词典分类", recentH:"🕘 最近看过", toCards:"＋ 加入卡片", toCardsT:"加入哪个卡片组？", newSet:"＋ 新卡片组", addedTo:x=>`已加入“${x}”`, already:x=>`“${x}”里已经有了`,
      report:"⚑ 发现错误？", repT:"术语有错误", repIntro:"哪里不对：图、重音、翻译、解释？消息会直接发给词典作者。", repPh:"例如：图上是另一条腿", repSend:"发送", repOk:"谢谢！已发送。", repErr:"没有发送成功，请检查网络。", repEmpty:"请写几个字",
      phases:"▶ 分步看", slow:"🐢 慢速", rep3:"🔁 重复 ×3", offSave:"⬇ 保存本章——没有网络也能用", offDone:"✓ 本章已保存在手机上——没有网络也能用", offProg:(a,b)=>`正在保存… ${a} / ${b}`, offErr:"没有全部保存，请在网络好的时候再试一次", offOk:"本章已保存",
      favLearn:n=>`用卡片学习收藏（${n}）→`, seeAlso:"相关术语", everywhere:"全部", inW:"在", noneHere:"这里没有找到。", searchAllBtn:n=>`在全部中搜索（${n}）`, searchIn:x=>`在“${x}”中搜索`, secN:(a,b)=>`${a} / ${b}`, allSec:"全部", favH:"★ 收藏", mineH:"✎ 我的词", favNone:"还没有收藏。点任何术语旁边的 ☆，它就会出现在这里。",
      more:"显示更多", searchAll:"在所有主题中搜索", myEx:"我的练习", play:"▶ 演示并朗读", stop:"■ 停止", exStart:"从例子开始：", countN:n=>`第${n}拍`,
      first2:"点“＋ 第1拍”，用图片选择动作。", pickT:n=>`第${n}拍——做什么？`, pickHint:"一拍里可以给腿、躯干和手臂各选一个动作（需要时还有头和手腕）。句子会自动组成。",
      bodyH:"腿和身体", armsH:"手臂", chH:{legs:"腿", torso:"躯干", arms:"手臂", head:"头", hands:"手腕"}, moreCh:"头和手腕（需要时）", addN:(n,x)=>`添加：${n} — ${x}`, pickNone:"请选择图片", ipT:"预备姿势", ipHint:"选择姿势和手臂位置。练习会重新开始。",
      ipOk:"完成", repS:"另一侧", undoS:"撤销", clrS:"重来", copyS:"复制", tapIp:"点一下可以更换", extraSum:n=>`另外 ${n} 个——少用的和专业术语`, extraH:"专业术语", extraCat:"这些术语是给专业练交谊舞的人用的，课上一般用不到。",
      bmSoon:"本部分的编排工具即将推出。", bmPick:"你上什么课？选一次——以后这里只显示这门课的编排工具（在“术语”里打开别的部分时会自动切换）。", bmOru:"🤸 徒手操", bmDance:"💃 舞蹈基训", bmAthl:"🏃 田径热身", bmGames:"⚽ 球类热身", gwOrder:"行进间练习没有由易到难（加速跑放最后）", gwMany:n=>`这个年龄 ${n} 个行进间练习就够了`, gwOk:"顺序正确：走 → 沿圆圈跑 → 行进间练习 → 圆圈中徒手操 → 拉伸 → 持球练习", awNo:"准备活动数据尚未加载。", awAge0:"对象", awTpl:"课上的项目", awMy:"我的准备活动", awRunT:n=>`慢跑 ${n} 分钟`, awRunHint:(a,b)=>a ? `该年龄 ${a}–${b} 分钟` : "", awSbuHint:"由易到难：难的放最后", awEmpty:"空——点 ＋", awHard:(x,a)=>`“${x}”对“${a}”技术上太难`, awAge:(x,a)=>`“${x}”一般不给“${a}”做`, awOrder:"专门跑练习没有由易到难——把难的移到最后", awMany:n=>`这个年龄 ${n} 个专门跑练习就够了`, awRun:"先从慢跑开始", awOk:"顺序正确：慢跑 → 原地徒手操 → 成纵队 → 针对课题", awDef:"按样例重做", awRules:"准备活动规则", awOlder:"适合其他课、高年级或较难", awPlay:"游戏形式＋儿歌", awCard:"自我检查（快速评估表）", awPlain:"普通形式",  dMy:"我的基训组合", dUp:"弱起", dFirst:"点“＋ 动作”，比如十字形擦地。拍子会自动排好——每个方向2拍。", dAdd:"动作", dOther:"换另一条腿", dTempo:"速度", tempos:["慢","中","快"], dBar:"把杆", bars:["不扶把杆","左侧对把杆","右侧对把杆"], dAddBtn:"添加", dWhat:"做什么", dWay:"方向", dSide:"哪只脚", dLegs:"脚位", dArms:"手", dOk:"完成", dTerm:"术语", dRead:"按八拍数：8之后又从1开始。“закрыть”——把脚收回到预备姿势的位置。术语依据Рябчиков和Фирилева的教材（“运动中的舞蹈编排”一章）。", infoT:"为什么这样说",
      fav:"★ 收藏", favTip:"点了星标 ☆ 的术语。在任何卡片上点星标就能添加或取消。", favEmpty:"还没有收藏。点术语卡片上的 ☆，它就会出现在这里。", favAdd:"已收藏", favDel:"已取消收藏", mine:"✎ 我的词", mineTip:"自己的术语：课上听到的、其他科目的。保存在手机和账号里。", add:"＋ 添加词语", mineEmpty:"还没有词。添加第一个——比如老师在课上说的术语。",
      wNew:"新词", wEdit:"词语", wTerm:"俄语词语或短语", wStress:"点击每个词的重读元音", wStressOk:"重音已标好", wZh:"中文翻译", wD:"解释或备注",
      wSave:"保存", wDel:"删除", wNeed:"请写一个词", wSaved:"已保存", wDeleted:"已删除", wMy:"我的词",
      rulesTip:'<b>哪些词不说。</b> 体操术语省略显而易见的部分。<b class="gok">✓</b> 这样说，<b class="gno">✕</b> 不要这样说。点 🔊 听俄语发音。',
      quizTip:"<b>练习。</b> 看图，选出正确的俄语术语，然后点 🔊 听发音并大声跟读。", right:"答对", of:"/", next:"下一题",
      bTip:"<b>编一个练习。</b> 先选预备姿势，再选每一拍的动作。应用会给出正确的俄语说法，并说明省略了什么。",
      ip1:"1. 预备姿势——腿和身体", armsL:"手臂", count:"第几拍：", now:"现在", bodyG:"腿和身体", onlyArms:"在这个姿势下只能做手臂动作或“и. п.”（还原）。",
      armG:{pos:"手臂——到某个位置", bend:"手臂——屈、伸", arc:"手臂——弧形和绕环"}, addC:"添加", pick:"选择身体或手臂的动作（或两者）",
      rep:"同样做另一侧 / 换腿", undo:"↶ 撤销", clr:"重来", result:"怎么写、怎么说", cmd:"口令", first:"请在上面添加第一拍。",
      copy:"复制练习", read:"读法：“И. п.” = “исходное положение”（预备姿势），“1” = “раз”，“3–4” = “три-четыре”。",
      loadErr:"词典没有加载。请检查网络，再打开一次。", src:"来源：Рябчиков А. И., Фирилева Ж. Е.《体操与舞蹈基础术语词典》，圣彼得堡，2009。", srcAthl:"来源：Е. В. Сабурова 的课程材料（赫尔岑师范大学 Moodle）、Белова 等（2008）、Макиенко、Колодницкий 等（2011）的教材；世界田联 / 全俄田协规则。每个术语都注明了来源。", srcGames:"来源：Moodle 上“球类与活动性游戏”课程的讲义、参考书目中的教材、正式规则（国际篮联、国际排联、国际足联、国际乒联、世界羽联）。每个术语都注明了来源。"}
};
const TL = () => T[Zh()?"zh":"ru"];

/* ---------- загрузка ---------- */
function load(){
  if(D || loading) return; loading = true; failed = false;
  sfetch("gym/data.json").then(r => r.ok ? r.json() : null).then(d => {
    loading = false; if(!d){ failed = true; render(); return; }
    D = d; FIG = d.fig || {}; AUD = d.audio || null;
    if(!D.topics){   // старый формат: одна глава ОРУ
      D.chapters = [{id:"oru", name:"Общеразвивающие упражнения", nz:"基本体操", cats:D.cats.map(c => c.id)}];
      D.topics = [{id:"gym", name:"Гимнастика", nz:"体操", chapters:["oru"]}]; D.cats.forEach(c => c.ch = "oru");
    }
    D.cats.forEach(c => { CAT[c.id] = c; BYCAT[c.id] = []; });
    D.chapters.forEach(c => CHAP[c.id] = c);
    D.topics.forEach(t => t.chapters.forEach(c => TOPOF[c] = t));
    // разделы с zh:1 («Русский для учёбы») — только для китайского языка; язык меняется на ходу, поэтому фильтруем при каждом обращении
    ALLT = D.topics; Object.defineProperty(D, "topics", {get:() => ((typeof NO_DICT!=="undefined" && NO_DICT.includes(String(state.group))) ? ALLT.filter(t => t.zh && (Zh() || (typeof devMode==="function" && devMode()))) : (Zh() || zsOn()) ? ALLT : ALLT.filter(t => !t.zh)).filter(t => !t.zm || zsOn()), configurable:true});   // «Китайский для меня» — и «Русский для учёбы» (там тоже есть китайский), и бытовые фразы   // староста в режиме старосты видит и «Русский для учёбы» на русском   // у юристов спорта нет — только «Русский для учёбы» (китайский язык)
    if(window.SLED) SLED.patch(D);   // правки по коду (sled.js)
    D.items.forEach(indexItem);
    FIGL.oru = true; zmApply();
    wuFolders();
    if(window.MYCH){ applyMy(); MYCH.on(myChanged); MYCH.checkIncoming(); }
    render();
    if(window.SLED) SLED.attach({items:() => D.items, item:id => ITEM[id], T:() => D.athlTm, figs:it => it._fg ? it._fg.figs : it.figs, need:it => loadFigs(chOf(it)), figBox, reindex:it => { picFix(it); idxText(it); STEMS = null; if(BYCAT[it.c] && BYCAT[it.c].includes(it)===!!it.off) BYCAT[it.c] = D.items.filter(x => x.c===it.c && !x.off); },
      add:it => { if(!CAT[it.c]) return false; D.items.push(it); indexItem(it); STEMS = null; return true; }, del:id => { const it = ITEM[id]; if(!it) return; delete ITEM[id]; D.items = D.items.filter(x => x!==it); if(BYCAT[it.c]) BYCAT[it.c] = BYCAT[it.c].filter(x => x!==it); STEMS = null; }, redraw:() => { if(state.screen!=="dict") return; const r = $("gres"); if(G.q.trim() && r) r.innerHTML = results(); else render(); if(document.querySelector("#sheet .gitem") && SH.length) refreshSheet(); }});
  }).catch(() => { loading = false; failed = true; render(); });
}
function indexItem(it){
  ITEM[it.id] = it; if(!it.off) (BYCAT[it.c] || (BYCAT[it.c] = [])).push(it);
  if((TOPOF[(CAT[it.c]||{}).ch]||{}).zh) it._zo = 1;
  it.fig = [...new Set(it.fig)];   // в главах встречается один рисунок дважды («рис. 161, 161»)
  try{ it.figs = it.fig.length ? it.fig : it.gen ? [genFig("g:"+it.id, it.gen)] : []; }catch(e){ it.figs = []; console.warn("рисунок", it.id, e); }   // одна неудачная поза не должна ломать весь словарь
  picFix(it); idxText(it);
}
/* картинку скрыл или заменил преподаватель (sled.js): it.pic = {x:1} или {f: номер файла, w, h, th: маленькая}. Исходное лежит в it._fg */
const PIC_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/;
function picFix(it){
  const p = it.pic; if(!p && !it._fg) return; if(!it._fg) it._fg = {figs:it.figs, nf:it.nf, an:it.an, lz:it.lz, lg:it.lg};
  Object.assign(it, it._fg); if(!p) return; Object.assign(it, {figs:[], nf:0, an:0, lz:null, lg:null});
  if(/^[0-9a-f]{16}$/.test(p.f||"") && PIC_OK.test(p.th||"") && +p.w>0 && +p.h>0){ const k = "p-" + p.f; if(!FIG[k]) FIG[k] = [p.th, +p.w, +p.h, 1, 0, 0, 0, 1]; it.figs = [k]; }
}
const PICQ = {};   // полная картинка преподавателя — когда статью открыли
function picNeed(k){ const f = FIG[k]; if(!f || !f[7] || PICQ[k] || !window.SLED || !SLED.picGet) return; PICQ[k] = 1; SLED.picGet(k.slice(2)).then(u => { if(!PIC_OK.test(u||"")) throw 0; FIG[k] = [u, f[1], f[2], 1]; if(document.querySelector("#sheet .gsheet") && SH.length) refreshSheet(); }).catch(() => { setTimeout(() => { delete PICQ[k]; }, 5000); }); }
function idxText(it){   // поисковые поля статьи — заново и после правки
  const hy = x => x.replace(/[`́]/g,"").replace(/([А-Яа-яЁё]+)-([А-Яа-яЁё]+)/g, "$1$2 $1-$2");   // «Нале-во» ищется и как «налево»
  it._tw = words(hy(it.t)); it._w = words(hy([it.t, ...(it.say||[])].join(" "))); it._dw = words(it.d||""); it._tt = norm(it.t).replace(/\s*\([^)]*\)/g,"").replace(/[^a-zа-я0-9 ]+/g," ").replace(/\s+/g," ").trim();
  it._n = wnorm([it.t, it.d||"", ...(it.say||[])].join(" ")); it._t = wnorm(it.t); it._r = (it.zh||"")+" "+(it.dz||"");
}
/* «Мои главы» (mych.js): тема «mych» со своими главами студента; при каждом изменении — убрать старое и добавить заново */
let ALLT = [];
function applyMy(){
  if(!D || !window.MYCH) return; const p = MYCH.parts();
  D.items = D.items.filter(it => { if(it.my){ delete ITEM[it.id]; return false; } return true; });
  D.cats = D.cats.filter(c => { if(c.my){ delete CAT[c.id]; delete BYCAT[c.id]; return false; } return true; });
  D.chapters = D.chapters.filter(c => { if(c.my){ delete CHAP[c.id]; delete TOPOF[c.id]; return false; } return true; });
  ALLT = ALLT.filter(t => !t.my).concat([p.topic]);
  p.chapters.forEach(c => { D.chapters.push(c); CHAP[c.id] = c; TOPOF[c.id] = p.topic; FIGL[c.id] = true; });
  p.cats.forEach(c => { D.cats.push(c); CAT[c.id] = c; BYCAT[c.id] = []; });
  Object.keys(FIG).forEach(k => { if(k.startsWith("u-")) delete FIG[k]; }); Object.assign(FIG, MYCH.figs());
  p.items.forEach(it => { D.items.push(it); indexItem(it); });
  STEMS = null;
}
function myChanged(){
  applyMy(); if(state.screen!=="dict") return;
  if(G.topic==="mych" && G.ch && !CHAP[G.ch]) G.ch = null;   // главу удалили
  const r = $("gres"); if(G.q.trim() && r) r.innerHTML = results(); else render();
  const it = document.querySelector("#sheet .gitem"); if(it && SH.length){ const id = it.dataset.gid; if(id && !ITEM[id]) closeSheet(); else refreshSheet(); }
}
const chOf = it => (CAT[it.c]||{}).ch;
function words(s){ return norm(s).replace(/[^a-zа-я0-9]+/g," ").trim().split(" ").filter(Boolean); }
function wnorm(x){ return " "+norm(x).replace(/[^a-zа-я0-9]+/g," ")+" "; }
// рисунки главы — отдельным файлом, при первом открытии
const FIGU = {}, figUrl = ch => ch && D.figFiles && D.figFiles[ch] ? Zh() && D.figZ && D.figZ[ch] || D.figFiles[ch] : "";   // у китайского режима свои рисунки — с китайскими надписями
const figStale = ch => { const u = figUrl(ch); return !!u && FIGU[ch]!==u; };   // язык переключили — рисунки главы ещё от другого языка
const figGet = async (ch, u) => { try{ const r = await sfetch(u); if(r.ok) return await r.json(); }catch(e){} const ru = D.figFiles[ch]; if(u===ru) return null; const r = await sfetch(ru); return r.ok ? r.json() : null; };   // китайских нет под рукой (без сети) — покажем русские
/* маленькие картинки для списков (gym/th-*.json, scripts/thumbs.py): в 3–6 раз легче полных, поэтому список показываем по ним сразу,
   а полные рисунки и движения догружаем следом — они нужны только в самой статье */
const TH = {}, THP = {}, THD = {}, thUrl = u => u.replace("/fig-", "/th-");
const thGet = u => THP[u] || (THP[u] = sfetch(u).then(r => r.ok ? r.json() : null).catch(() => null).then(j => { if(!j) delete THP[u]; return j; }));
function preTh(tp){   // открыт раздел: заранее берём картинки всех глав, по одной
  if((navigator.connection||{}).saveData || preTh.id===tp.id+Zh()) return; const id = preTh.id = tp.id+Zh();
  (async () => { for(const c of ordChaps(tp)){ if(preTh.id!==id) return; const u = figUrl(c); if(u) await thGet(thUrl(u)); } if(preTh.id===id) offDraw(tp.id); })(); }
function figDraw(full){ clearTimeout(loadFigs.t); figDraw.full = figDraw.full || full; loadFigs.t = setTimeout(() => {   // несколько глав подряд — одна перерисовка; при поиске — только результаты (клавиатура не закрывается)
  const f = figDraw.full; figDraw.full = false; if(state.screen!=="dict") return;
  // пришли полные рисунки, а на экране только список с маленькими — не трогаем, чтобы картинки не мигали
  const m = $("main"), still = f && m && m.querySelector(".gth") && !m.querySelector(".gfig:not(.gth .gfig)") && !m.querySelector(".gth:empty");
  const r = $("gres"); if(still){} else if(G.q.trim() && r) r.innerHTML = results(); else render();
  const sh = document.querySelector("#sheet .gsheet"); if(sh && SH.length) refreshSheet(); }, full ? 60 : 0); }
function loadFigs(ch){
  const u = figUrl(ch), an = () => { if(!ANL && D.items.some(i => i.an && chOf(i)===ch)) loadAnim(); };   // движения нужны любой главе, где они есть
  if(!u) return an(); if(FIGL[ch] && FIGU[ch]===u) return; FIGL[ch] = "…"; FIGU[ch] = u;
  thGet(thUrl(u)).then(t => { if(!t || FIGU[ch]!==u) return;
    for(const k in t) if(k!=="@"){ TH[k] = t[k]; if(!FIG[k] && !t[k][6]) FIG[k] = [...t[k].slice(0, 6), 0, 1]; }   // пока нет полного рисунка, статья тоже показывает маленький (последняя единица)
    if(THD[ch]!==u){ THD[ch] = u; figDraw(false); } }).then(() => figGet(ch, u)).then(f => { if(FIGU[ch]!==u) return; if(!f) throw 0;
    Object.keys(f).forEach(k => { delete FRC[k]; }); for(const k in CARL) if(CARL[k].some(([x]) => f[x])) delete CARL[k]; Object.assign(FIG, f); FIGL[ch] = true; figDraw(true); an(); }).catch(() => { if(FIGU[ch]===u) FIGL[ch] = false; });
}
// где человек в словаре — хранится в истории браузера: «назад» ведёт на шаг вверх, а после обновления страницы открывается то же место
// dp — сколько шагов истории от начала словаря, tdp — на каком шаге открыт список глав раздела: крошки отматывают ровно столько, сколько нужно
const navState = () => ({topic:G.topic, ch:G.ch, cat:G.cat, tab:G.tab, open:!!G.open, sub:!!G.sub, dp:G.dp||0, tdp:G.tdp});
function navTo(topic, ch){
  const sameTopic = topic && topic===G.topic; G.dp = (G.dp||0) + 1; G.tdp = topic && !ch ? G.dp : sameTopic ? G.tdp : undefined;
  G.topic = topic; G.ch = ch; G.cat = null; G.more = 0; G.open = false; G.sub = false; G.scope = null;
  history.pushState({screen:"dict", gym:navState()}, ""); window.scrollTo(0,0); render();
}
function saveNav(){ try{ history.replaceState(Object.assign({}, history.state||{}, {screen:"dict", gym:navState()}), ""); }catch(e){} }
function restore(g){ const keep = g && g.open && g.ch && g.ch===G.ch ? G.cat : null; G.topic = g && g.topic || null; G.ch = g && g.ch || null; G.cat = keep || g && g.cat || null; G.tab = g && g.tab || "dict"; G.more = 0; G.open = !!(g && g.open); G.sub = !!(g && g.sub); G.dp = g && g.dp || 0; G.tdp = g ? g.tdp : undefined; G.scope = null; }
let RESTORED = false;
// крошки: вернуться на n шагов назад; если истории не хватило (ничего не произошло) — просто открыть нужное место
function backTo(n, topic){
  if(n <= 0) return navTo(topic, null);
  let moved = false; const h = () => { moved = true; }; addEventListener("popstate", h, {once:true}); history.go(-n);
  setTimeout(() => { removeEventListener("popstate", h); if(!moved && state.screen==="dict") navTo(topic, null); }, 400);
}

/* ---------- озвучка (только в китайском режиме) ---------- */
const audioKey = t => plain(t).replace(/\s+/g," ").trim().toLowerCase();
function clipParts(t){
  if(!AUD) return null;
  const k = audioKey(t); if(AUD[k]) return [k];
  let m = t.match(/^(\d+)(?:–(\d+))?\s*—\s*(.*)$/), pre = [], rest = t;
  if(m){ pre = m[2] ? [m[1], m[2]] : [m[1]]; rest = m[3]; }
  else if((m = t.match(/^И\. п\.\s*—\s*(.*)$/))){ pre = ["и. п."]; rest = m[1]; }
  const rk = audioKey(rest);
  const parts = AUD[rk] ? [rk] : rest.split(/,\s*|\s(?=с\s)/).map(audioKey);
  const all = pre.map(audioKey).concat(parts);
  return all.every(x => AUD[x]) ? all : null;
}
let PLAY = null;
function speak(t){
  if(!Zh()) return;
  if(PLAY){ PLAY.stop = true; if(PLAY.a) try{ PLAY.a.pause(); }catch(e){} }
  try{ speechSynthesis.cancel(); }catch(e){}
  const parts = clipParts(t);
  if(parts){
    const job = PLAY = {stop:false}; let i = 0, left = LS.get("gymRep3", false) ? 2 : 0; const rate = LS.get("gymSlow", false) ? .75 : 1;
    const next = () => { if(job.stop) return; if(i >= parts.length){ if(left-- > 0){ i = 0; setTimeout(next, 900); } return; }
      const a = new Audio(AUD_BASE + AUD[parts[i++]]); a.playbackRate = rate; job.a = a; a.onended = () => setTimeout(next, 120); a.onerror = next; a.play().catch(()=>{}); };
    next(); return;
  }
  try{
    const u = new SpeechSynthesisUtterance(plain(t).replace(/\s*\([^)]*\)/g,"").replace(/И\. п\./g,"Исходное положение").replace(/и\. п\./g,"исходное положение").replace(/(\d)–(\d)/g,"$1, $2").replace(/—/g,","));
    u.lang = "ru-RU"; u.rate = LS.get("gymSlow", false) ? .6 : .8;
    const v = speechSynthesis.getVoices().find(v => /^ru/i.test(v.lang)); if(v) u.voice = v;
    speechSynthesis.speak(u);
  }catch(e){}
}
const spk = t => Zh() ? `<button class="gspk" data-gsay="${esc(t)}" aria-label="🔊">${SPK}</button>` : "";

/* ---------- рисунки ---------- */
function poseOf(code){ if(typeof code!=="string") return Figure.resolve(code);   // поза объектом ({base, view, arms…}) — как в «Руки влево»
  const [leg, arm, view] = code.split("|"); return Figure.pose(leg, arm||undefined, view!==undefined && view!=="" ? {view:+view} : {}); }
function genFig(key, codes){
  if(!FIG[key]){ const cv = Figure.render(codes.map(poseOf)); FIG[key] = [cv.toDataURL("image/png"), cv.width, cv.height]; }
  return key;
}
// f = [картинка, w, h, цветная?, слой «мяч»]: обычный рисунок — маска цвета текста; мяч — оранжевым слоем поверх; цветные (жесты ФИБА) — как есть
const fig = id => { if(/^p-/.test(id)) picNeed(id); return figOf(FIG[id]); };
const figOf = f => { if(!f) return ""; const ar = (f[1]/f[2]).toFixed(3);
  if(f[3]) return `<img class="gfig gimg" src="${f[0]}" alt="" style="--ar:${ar};aspect-ratio:${ar}">`;
  return `<i class="gfig" style="--m:url(${f[0]});--ar:${ar};aspect-ratio:${ar}${f[4] ? `;background:url(${f[4]}) center/contain no-repeat,var(--ink)` : ""}${f[5] ? `;--gu:${f[5]}px` : ""}"></i>`; };
const wide = ids => ids.some(i => FIG[i] && FIG[i][1]/FIG[i][2] > 1.25);
const figBtn = (ids, title) => ids.length
  ? `<div class="gfigs ${ids.length>1?"two":""}">${ids.map(i => `<button class="gfigbtn" data-gzoom="${ids.join(",")}" data-gtitle="${esc(title)}" aria-label="+">${fig(i)}</button>`).join("")}</div>`
  : `<div class="gnofig">${TL().nofig}</div>`;
const sayLine = t => `<div class="gsayl"><span>${sth(t)}</span>${spk(t)}</div>`;
const figNames = f => f.map(x => x.replace("a"," а").replace("b"," б")).join(", ");
function srcLine(it){
  if(it._zo || it._zm) return "";   // разговорник: источника-учебника нет
  if(it.src) return (Zh()?"来源：":"Источник: ") + esc(it.src);   // главы игр и др.: источник — лекция/правила, не страница учебника
  const t = TL(), book = it.fig.filter(x => !/^g-/.test(x)), f = book.length ? (Zh()?"，":", ")+t.fig+" "+figNames(book) : (it.gen || it.fig.length) ? " · "+t.gen : "";   // «g-…» — нарисованы по описанию, это не номера рисунков учебника
  return Zh() ? `${t.book} ${it.p} 页${f}` : `${t.book} ${it.p}${f}`;
}

/* ---------- избранное ---------- */
const favs = () => { const v = LS.get("gymFav", []); return Array.isArray(v) ? v : []; };
const isFav = id => favs().includes(id);
const favBtn = id => `<button class="gfav ${isFav(id)?"on":""}" data-gfav="${esc(id)}" aria-label="${TL().fav}" aria-pressed="${isFav(id)}">${isFav(id)?"★":"☆"}</button>`;

/* ---------- мои слова ---------- */
const myWords = () => LS.get("myWords", []);
function wordCard(w){
  return `<div class="gcard mine"><div class="gbody">
      <div class="gterm"><b>${sth(w.t)}</b>${spk(w.t)}${favBtn(w.id)}<button class="gedit" data-gedit="${w.id}" aria-label="✎">${icon("edit","sm")}</button></div>
      ${w.zh?`<div class="gzhl">${esc(w.zh)}</div>`:""}${w.d?`<div class="gd">${esc(w.d)}</div>`:""}
      <div class="gsrc">✎ ${TL().wMy}</div></div></div>`;
}
const VOW = "аеёиоуыэюяАЕЁИОУЫЭЮЯ";
// черновик: текст без знаков + номер ударной буквы в каждом слове
function draftFrom(t){
  const words = []; let clean = "";
  (t||"").split(/(\s+)/).forEach(part => {
    if(!part) return;
    if(/^\s+$/.test(part)){ clean += part; return; }
    const i = part.indexOf("`"), p = part.replace(/`/g,"");
    words.push(i > 0 ? i-1 : -1); clean += p;
  });
  return {text:clean, marks:words};
}
function draftText(dr){   // слово с ` после ударной гласной
  let wi = 0;
  return dr.text.split(/(\s+)/).map(part => {
    if(!part || /^\s+$/.test(part)) return part;
    const m = dr.marks[wi++]; return m >= 0 && m < part.length && VOW.includes(part[m]) ? part.slice(0,m+1)+"`"+part.slice(m+1) : part;
  }).join("");
}
function stressPicker(dr){
  let wi = 0, need = 0, done = 0;
  const html = dr.text.split(/(\s+)/).map(part => {
    if(!part || /^\s+$/.test(part)) return part ? " " : "";
    const idx = wi++, vow = [...part].map((ch,i) => VOW.includes(ch) ? i : -1).filter(i => i >= 0);
    const auto = /ё/i.test(part) || vow.length < 2 || !/[а-яё]/i.test(part);
    if(!auto){ need++; if(dr.marks[idx] >= 0) done++; }
    return `<span class="gsw">${[...part].map((ch,i) => !auto && VOW.includes(ch) ? `<button class="${dr.marks[idx]===i?"on":""}" data-gstress="${idx}:${i}">${esc(ch)}</button>` : `<i>${esc(ch)}</i>`).join("")}</span>`;
  }).join("");
  return `<div class="gpick">${html||"&nbsp;"}</div><small class="${need&&done<need?"":"gokt"}">${need&&done<need?TL().wStress:need?"✓ "+TL().wStressOk:""}</small>`;
}
function openWord(id){
  const w = id ? myWords().find(x => x.id===id) : null, t = TL();
  G.draft = Object.assign(draftFrom(w ? w.t : ""), {id: w ? w.id : null});
  pushSheet(() => openSheet(`<h2>${w?t.wEdit:t.wNew}</h2><div class="form">
    <label>${t.wTerm}<input id="gw_t" value="${esc(G.draft.text)}" autocomplete="off" lang="ru"></label>
    <div id="gw_st" class="gstress">${stressPicker(G.draft)}</div>
    <label>${t.wZh}<input id="gw_zh" value="${esc(w?w.zh||"":"")}" autocomplete="off" lang="zh"></label>
    <label>${t.wD}<textarea id="gw_d" rows="3">${esc(w?w.d||"":"")}</textarea></label></div>
    <div class="btnrow"><button class="btn" data-gsave>${t.wSave}</button>${w?`<button class="btn danger" data-gdel="${w.id}">${t.wDel}</button>`:""}</div>`));   // окно — шаг истории: «назад» закрывает его
}
function saveWord(){
  const dr = G.draft; if(!dr) return;
  const t = draftText(dr).trim(); if(!t){ toast(TL().wNeed); return; }
  const list = myWords(), rec = {id: dr.id || ("w"+Date.now().toString(36)), t, zh: ($("gw_zh").value||"").trim(), d: ($("gw_d").value||"").trim(), at: Date.now()};
  const i = list.findIndex(x => x.id===rec.id); if(i >= 0) list[i] = rec; else list.unshift(rec);
  LS.set("myWords", list); G.draft = null; closeSheet(); G.tab = "mine"; toast(TL().wSaved); render();
}

/* ---------- термины ---------- */
const emOf = it => { const c = CHAP[chOf(it)]; return c && c.em; };
const bare = x => norm(x).replace(/[^a-zа-я0-9]+/g,"");
// ссылки на другие термины прямо в объяснении: «…из упора…» → статья «Упор» (сначала из той же главы, потом общие термины)
let STEMS = null;
const ENDS = new Set(["","а","у","е","ом","ы","ой","ам","ами","ах","и","ь","ю","я","ей","ем","ов","ям","ях","ою","ею"]);
const PREF = ["ob","sn","oru","st"];
function stems(){
  if(STEMS) return STEMS; STEMS = {};
  D.items.forEach(it => { if(it._zo || it._zm) return; const w = plain(it.t).toLowerCase().replace(/ё/g,"е").replace(/[!.]/g,"").trim(); if(!/^[а-я-]{3,}$/.test(w)) return;
    const st = /(но|мо|ри|ди|ти)$/.test(w) && !/ено$/.test(w) ? w : w.length > 4 ? w.replace(/[аяоеыиьйу]$/, "") : w;   // наречия («продольно», «внутри», «сзади») — только точно этим словом (не «продольной», «внутрь»)
    (STEMS[st] || (STEMS[st] = [])).push(it); });
  return STEMS;
}
const NOLINK = new Set(["кругом","кольцом","прямой","прямо"]);   // «поворот кругом» — не «круг», «прыжок кольцом» — не «кольца»
function linkTarget(word, it){
  const w = word.toLowerCase().replace(/ё/g,"е"), S = stems(); if(NOLINK.has(w)) return null;
  for(let k = w.length; k >= Math.max(3, w.length-3); k--){ const c = S[w.slice(0,k)]; if(!c || !ENDS.has(w.slice(k))) continue;
    const ch = chOf(it), tp = TOPOF[ch], ok = c.filter(x => x.id!==it.id && TOPOF[chOf(x)]===tp); if(!ok.length) return null;
    return ok.find(x => chOf(x)===ch) || PREF.map(p => ok.find(x => chOf(x)===p)).find(Boolean) || ok[0]; }
  return null;
}
const cutLn = (d, ln) => { const out = []; let last = 0; for(const [x, id] of ln){ const p = d.indexOf(x, last); if(p < 0 || !ITEM[id]) continue; out.push([d.slice(last, p), null], [x, ITEM[id]]); last = p + x.length; } out.push([d.slice(last), null]); return out; };
// китайское описание: ссылки прямо в тексте; под текстом остаются только те, которых в нём нет дословно
const linkedZ = it => it.lnz ? cutLn(it.dz||"", it.lnz).map(([x, tg]) => tg ? `<a class="glink" data-gopen="${esc(tg.id)}">${sth(x)}</a>` : sth(x)).join("") : sth(it.dz);
function links(it){   // [[кусок текста, статья|null], …]
  const out = [], seen = new Set(); let last = 0, n = 0; const d = it.d || "";
  if(it.ln) return cutLn(d, it.ln);   // лёгкая атлетика: ссылки, в том числе на составные термины, подобраны заранее (atletika/tools/ssylki.py)
  d.replace(/[А-Яа-яЁё`]+/g, (m, pos) => { if(n >= 8) return m; const tg = linkTarget(m.replace(/`/g,""), it);
    if(tg && !seen.has(tg.id)){ seen.add(tg.id); n++; out.push([d.slice(last, pos), null], [m, tg]); last = pos + m.length; } return m; });
  out.push([d.slice(last), null]); return out;
}
const linkedD = it => links(it).map(([x, tg]) => tg ? `<a class="glink" data-gopen="${esc(tg.id)}">${sth(x)}</a>` : sth(x)).join("");
const alsoZh = it => { const inz = new Set((it.lnz||[]).map(x => x[1])), ls = links(it).filter(x => x[1] && !inz.has(x[1].id)).map(x => x[1]); return ls.length ? `<div class="galso"><small>${TL().seeAlso}</small>${ls.map(x => `<button data-gopen="${esc(x.id)}"><span>${sth(x.t)}</span><i>${esc(x.zh||"")}</i></button>`).join("")}</div>` : ""; };
function sayBlock(it){   // фразы «как сказать»; строку, повторяющую сам термин, не показываем — он уже в заголовке
  const ls = it.say.filter(x => bare(x) !== bare(it.t));
  return ls.length ? `<div class="gsay"><small class="gsayh">${TL().sayHd}</small>${ls.map(sayLine).join("")}</div>` : "";
}
// обозначения под схемой игры: только значки, которые есть на рисунке (it.lg из build_app.py); свёрнуто
const LGI = {
  t:['<rect x="4" y="4" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"/><rect x="4" y="11" width="14" height="7" fill="currentColor"/>',"учитель","老师"],
  v:['<path fill-rule="evenodd" fill="currentColor" d="M3.5 11a7.5 7.5 0 1 0 15 0a7.5 7.5 0 1 0-15 0Z M8.2 7.6a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0-5.6 0Z"/>',"водящий (точка — куда смотрит)","捉人者等特殊角色（白点：面朝的方向）"],
  p:['<circle cx="11" cy="11" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 11 A7.5 7.5 0 0 0 18.5 11Z" fill="currentColor"/>',"игрок (тёмная половина — спина)","队员（深色一半是后背）"],
  p2:['<circle cx="11" cy="11" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 11 A7.5 7.5 0 0 0 18.5 11Z" fill="currentColor" opacity=".35"/>',"игрок другой команды","另一队队员"],
  ball:['<circle cx="11" cy="11" r="5" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.5"/>',"мяч","球"],
  cone:['<path d="M11 3 L19 18 L3 18Z" fill="none" stroke="currentColor" stroke-width="2"/>',"конус, ориентир","锥筒、标志物"],
  flag:['<path d="M6 19 V3" stroke="currentColor" stroke-width="2"/><path d="M6 3 L17 6.5 L6 10Z" fill="currentColor"/>',"флажок","小旗"],
  ring:['<circle cx="11" cy="11" r="8" fill="none" stroke="currentColor" stroke-width="1.5"/>',"круг на полу","地上的圆圈"],
  line:['<path d="M2 11 H20" stroke="currentColor" stroke-width="2"/>',"линия, граница","线、边界"],
  run:['<path d="M2 11 H15" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 3"/><path d="M15 7 L21 11 L15 15Z" fill="currentColor"/>',"бег","跑动路线"],
  pass:['<path d="M2 11 H15" stroke="currentColor" stroke-width="1.6" stroke-dasharray="1 3" stroke-linecap="round"/><path d="M15 7 L21 11 L15 15Z" fill="currentColor"/>',"передача мяча","传球"],
  move:['<path d="M2 11 H15" stroke="currentColor" stroke-width="1.8"/><path d="M15 7 L21 11 L15 15Z" fill="currentColor"/>',"направление движения","移动方向"]
};
const legend = it => it.lg && it.lg.length ? `<details class="glg"><summary>${Zh()?"图例":"Обозначения"}</summary>${it.lg.filter(k => LGI[k]).map(k => `<span><svg viewBox="0 0 22 22" width="22" height="22">${LGI[k][0]}</svg>${Zh()?LGI[k][2]:LGI[k][1]}</span>`).join("")}</details>` : "";
function card(it, extra){
  const t = TL(), ph = carOk(it), an = ganOk(it);
  return `<div class="gcard ${wide(it.figs)||an?"wide":""}${ph||an?" gcarc":""}">${ganOk(it) ? ganHTML(it) : !it.figs.length ? "" : ph ? `<div class="gfigw">${carHTML(it)}</div>` : `<div class="gfigw">${figBtn(it.figs, it.t)}</div>`}
    <div class="gbody">${legend(it)}${zmFull(it) ? zmHead(it) : ""}
      <div class="gterm"><b>${sth(it.t)}</b>${spk(it.t)}${favBtn(it.id)}</div>
      ${Zh()?`<div class="gzhl">${esc(it.zh)}</div>`:""}
      <div class="gd">${Zh()?linkedZ(it):linkedD(it)}</div>
      ${it.add || it.url ? `<div class="tw:my-3 tw:rounded-xl tw:bg-[var(--accent-soft)] tw:p-3"><div class="tw:text-sm tw:font-semibold">${tx("От преподавателя","老师补充")}</div>${it.add ? `<div class="tw:whitespace-pre-line tw:text-base tw:leading-6">${sth(Zh() ? it.addz || it.add : it.add)}</div>` : ""}${/^https?:\/\//.test(it.url||"") ? `<a class="tw:inline-flex tw:min-h-11 tw:items-center tw:font-semibold tw:text-[var(--accent)]" href="${esc(it.url)}" target="_blank" rel="noopener">${tx("Открыть ссылку","打开链接")}</a>` : ""}</div>` : ""}
      ${Zh()?alsoZh(it):""}
      ${sayBlock(it)}
      ${zmFull(it) ? "" : zmHead(it)}
      ${zcOn(it)?`<div class="gaud"><button class="${LS.get("gymSlow",false)?"on":""}" data-gslow>${t.slow}</button></div>`:""}
      ${Zh()?`<div class="gaud"><button class="${LS.get("gymSlow",false)?"on":""}" data-gslow>${t.slow}</button><button class="${LS.get("gymRep3",false)?"on":""}" data-grep3>${t.rep3}</button></div>`:""}
      ${wuRec(it.id) && !/И\. ?п\./.test(it.d) ? `<div class="tw:my-3"><div class="tw:text-sm tw:font-semibold">${tx("Запись в конспект","教案写法")}</div>${recHTML(it.id)}</div>` : ""}${tmCard(it)}${wuTagRow(it)}${wuPlace(it)}
      ${window.SLG && SLG.srcBtn ? SLG.srcBtn(it, srcLine(it)) : `<div class="gsrc">${srcLine(it)}</div>`}
      ${extra||""}
      <div class="gtools">${window.SLG && SLG.btns ? SLG.btns(it) : ""}${window.SLED ? SLED.btn(it) : ""}${window.SLOVAR_LA ? "" : `<button data-gtocards="${esc(it.id)}">${t.toCards}</button>`}${it.my ? `<button data-myedit="${esc(it.mch+":"+it.mid)}">${MYCH.T().editBtn}</button>` : `<button data-greport="${esc(it.id)}">${t.report}</button><button data-gpin="i:${esc(it.id)}">${DORD.pinned("i:"+it.id) ? tx("Открепить","取消置顶") : tx("Закрепить","置顶")}</button><button data-ghide="${esc(it.id)}">${DORD.hid("i:"+it.id) ? t.showI : t.hideI}</button>`}</div>
    </div></div>`;
}
/* ---------- разминка: анимация упражнений и порядок этапов (вёрстка — Tailwind, классы tw:…, собирается tools/tw) ---------- */
let ANIM = null, ANL = false;   // gym/anim-lr.json: {id статьи: описание движения для Figure.anim}
function loadAnim(){ if(ANL || !D.animFile) return; ANL = true;
  sfetch(D.animFile).then(r => r.ok ? r.json() : null).then(a => { if(!a){ ANL = false; return; } ANIM = Figure.anim.load(a); if(document.querySelector("#sheet .gsheet") && SH.length) refreshSheet(); }).catch(() => { ANL = false; }); }
const AN = {id:null, t:0, all:false, play:true, slow:false, on:false, last:0};
const GAB = "tw:inline-flex tw:items-center tw:justify-center tw:h-11 tw:min-w-11 tw:px-3 tw:rounded-xl tw:border-0 tw:bg-[var(--card2)] tw:text-[var(--ink)] tw:text-sm tw:font-semibold tw:aria-pressed:bg-[var(--accent-soft)]";
const GAI = {play:'<path d="M7 5v14l12-7z" fill="currentColor"/>', stop:'<path d="M8 5v14M16 5v14"/>', prev:'<path d="M15 5l-7 7 7 7"/>', next:'<path d="M9 5l7 7-7 7"/>'};
const gaic = k => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GAI[k]}</svg>`;
const ganOk = it => !!(it.an && ANIM && ANIM[it.id]);
function ganHTML(it){
  const still = LS.get("gymStill", false);   // настройка «Словаря ЛА»: сначала рисунок, движение — по кнопке
  if(AN.id!==it.id || AN.still!==still){ AN.id = it.id; AN.still = still; AN.t = 0; AN.slow = false; AN.all = false; AN.play = !still && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    if(still){ const an = ANIM[it.id], S = an.show || an.f.map((_, i) => i); AN.t = Figure.anim.prep(an).fr[S[S.length>>1]].at; } }
  setTimeout(ganKick, 0);
  if(ANIM[it.id+"x"]) return ganPair(it);
  return `<div class="gfigw"><div class="tw:w-full tw:flex tw:flex-col tw:items-center tw:gap-2" data-ganbox>
    <canvas data-gan="${esc(it.id)}" class="tw:block tw:w-full tw:h-[min(34vh,270px)]" role="img" aria-label="${esc(plain(it.t))}"></canvas>
    <div data-gancap class="tw:min-h-10 tw:px-1 tw:text-center tw:text-sm tw:leading-5 tw:text-[var(--ink)]"></div>
    <div class="tw:flex tw:flex-wrap tw:justify-center tw:gap-2">
      <button class="${GAB} tw:min-w-28 tw:gap-1.5" data-ganb="play"></button>
      <button class="${GAB}" data-ganb="slow">${tx("Медленно","慢放")}</button>
      <button class="${GAB}" data-ganb="all">${tx("Все фазы","全部姿势")}</button></div>
    <div data-ganall class="tw:hidden"></div></div></div>`;
}
/* ошибка: слева как неправильно, справа как правильно — одновременно и в одном масштабе */
function ganPair(it){
  const a = Figure.anim.prep(ANIM[it.id+"x"]), b = Figure.anim.prep(ANIM[it.id]), u = {x0:Math.min(a.bb.x0,b.bb.x0), x1:Math.max(a.bb.x1,b.bb.x1), y0:Math.min(a.bb.y0,b.bb.y0), y1:Math.max(a.bb.y1,b.bb.y1)}; a.bb = b.bb = u; b.tone = a.tone;
  const two = !!ANIM[it.id].p2;   // двое бегунов широкие: картинки одна под другой
  const side = (k, ok) => `<div class="tw:min-w-0 tw:flex tw:flex-col tw:gap-1"><div class="tw:flex tw:items-center tw:justify-center tw:gap-1 tw:text-sm tw:font-semibold tw:text-[var(--ink)]"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ok ? '<path d="M5 13l4.5 4.5L19 7"/>' : '<path d="M6 6l12 12M18 6L6 18"/>'}</svg>${ok ? tx("Правильно","正确") : tx("Неправильно","错误")}</div>
    <canvas ${ok ? "data-gan" : "data-ganx"}="${esc(it.id)}" class="tw:block tw:w-full ${two ? "tw:h-[min(20vh,150px)]" : "tw:h-[min(26vh,200px)]"}" role="img" aria-label="${esc((ok ? tx("Правильно","正确") : tx("Неправильно","错误"))+": "+plain(it.t))}"></canvas><div ${ok ? "data-gancap" : "data-gancapx"} class="${two ? "tw:min-h-10" : "tw:min-h-15"} tw:text-center tw:text-sm tw:leading-5 tw:text-[var(--ink)]"></div></div>`;
  return `<div class="gfigw"><div class="tw:w-full tw:flex tw:flex-col tw:items-center tw:gap-2" data-ganbox><div class="tw:grid tw:w-full ${two ? "tw:grid-cols-1" : "tw:grid-cols-2"} tw:gap-2">${side(0, false)}${side(1, true)}</div>
    <div class="tw:flex tw:flex-wrap tw:justify-center tw:gap-2"><button class="${GAB} tw:min-w-28 tw:gap-1.5" data-ganb="play"></button><button class="${GAB}" data-ganb="slow">${tx("Медленно","慢放")}</button></div></div></div>`;
}
const ganBox = cv => cv.closest("[data-ganbox]");
let GANC = null;   // цвета темы → [r,g,b]
function ganCols(el){ const pr = document.createElement("i"), c = document.createElement("canvas").getContext("2d", {willReadFrequently:true}); el.parentNode.append(pr);
  const g = v => { pr.style.color = `var(${v})`; c.clearRect(0,0,1,1); c.fillStyle = getComputedStyle(pr).color; c.fillRect(0,0,1,1); return [...c.getImageData(0,0,1,1).data].slice(0,3); };
  GANC = {fg:g("--ink"), bg:g("--card"), ac:g("--accent")}; pr.remove(); }
function ganDraw(cv){
  const dpr = Math.min(2, window.devicePixelRatio||1), w = Math.round(cv.clientWidth*dpr), h = Math.round(cv.clientHeight*dpr), an = ANIM[AN.id]; if(!w || !h) return;
  if(cv.width!==w || cv.height!==h){ cv.width = w; cv.height = h; }
  const fr = Figure.anim.draw(cv, an, AN.t, {...GANC, guides:!AN.play, zh:Zh()}), P = Figure.anim.prep(an), S = an.show, i0 = P.fr.indexOf(fr), n = S ? S.indexOf(i0)+1 : i0+1, box = ganBox(cv), cx = box.querySelector("canvas[data-ganx]");
  if(cx){ if(cx.width!==w || cx.height!==h){ cx.width = w; cx.height = h; } const f = Figure.anim.draw(cx, ANIM[AN.id+"x"], AN.t, {...GANC, zh:Zh()}), e = box.querySelector("[data-gancapx]"), q = (Zh() ? f.cz : f.c)||""; if(e.textContent!==q) e.textContent = q; }
  const cap = box.querySelector("[data-gancap]"), c = (AN.play || cx || !n ? "" : `${n} / ${S ? S.length : P.N} · `) + ((Zh() ? fr.cz : fr.c) || ""); if(cap.textContent!==c) cap.textContent = c;
}
function ganBtns(box){ const b = box.querySelector('[data-ganb="play"]'), A = (k, on) => { const x = box.querySelector(`[data-ganb="${k}"]`); if(x) x.setAttribute("aria-pressed", on); };
  b.innerHTML = gaic(AN.play?"stop":"play") + (AN.play ? tx("Пауза","暂停") : tx("Смотреть","播放")); A("slow", AN.slow); A("all", AN.all); ganAll(box); }
function ganAll(box){   // «Все фазы»: все ключевые положения сразу; нажали на положение — оно крупно наверху
  const el = box.querySelector("[data-ganall]"); if(!el) return; el.className = AN.all ? "tw:w-full" : "tw:hidden"; if(!AN.all){ el.innerHTML = ""; return; }
  const an = ANIM[AN.id], P = Figure.anim.prep(an), SH1 = an.show || an.f.map((_, i) => i), t = ((AN.t%P.T)+P.T)%P.T, cur = AN.play ? -1 : P.fr.findIndex(f => Math.abs(f.at-t) < 2);
  if(el.dataset.id!==AN.id || !el.firstChild){ el.dataset.id = AN.id; el.innerHTML = `<div class="tw:grid tw:grid-cols-2 tw:gap-2 tw:sm:grid-cols-3">${SH1.map(i => P.fr[i]).map((f, i) => `<button data-ganf="${SH1[i]}" class="tw:rounded-xl tw:border-2 tw:border-solid tw:border-transparent tw:bg-[var(--card)] tw:p-1.5 tw:text-center tw:text-sm tw:leading-5 tw:text-[var(--ink)]"><canvas class="tw:block tw:h-28 tw:w-full"></canvas><b>${i+1}.</b> ${esc((Zh() ? f.cz : f.c) || "")}</button>`).join("")}</div>${an.m ? `<p class="tw:my-2 tw:text-center tw:text-sm tw:text-[var(--muted)]">${tx("Потом то же в другую сторону.","然后换另一侧同样做。")}</p>` : ""}`;
    const dpr = Math.min(2, window.devicePixelRatio||1); el.querySelectorAll("[data-ganf]").forEach(b => { const c = b.firstChild; c.width = Math.round(c.clientWidth*dpr); c.height = Math.round(c.clientHeight*dpr); if(c.width && c.height) Figure.anim.draw(c, an, P.fr[+b.dataset.ganf].at, {...GANC, guides:false, zh:Zh()}); }); }
  el.querySelectorAll("[data-ganf]").forEach(b => { b.style.borderColor = +b.dataset.ganf===cur ? "var(--accent)" : ""; });
}
function ganKick(){ const cv = document.querySelector("canvas[data-gan]"); if(!cv || !ANIM) return; ganCols(cv); ganBtns(ganBox(cv)); ganDraw(cv); if(!AN.on){ AN.on = true; AN.last = 0; requestAnimationFrame(ganTick); } }
function ganTick(ts){ const cv = document.querySelector("canvas[data-gan]"); if(!cv || !ANIM || cv.dataset.gan!==AN.id || !AN.play){ AN.on = false; return; }
  if(AN.last) AN.t += Math.min(60, ts-AN.last)*(AN.slow ? .35 : 1); AN.last = ts; ganDraw(cv); requestAnimationFrame(ganTick); }
function ganClick(a){
  if(a==="slow"){ AN.slow = !AN.slow; if(!AN.play) AN.play = true; return ganKick(); }
  if(a==="all"){ AN.all = !AN.all; return ganKick(); }
  if(a!=="play"){ AN.play = false; AN.t = Figure.anim.prep(ANIM[AN.id]).fr[a].at; return ganKick(); }   // номер положения
  if(!AN.play){ AN.play = true; return ganKick(); }
  const P = Figure.anim.prep(ANIM[AN.id]), t = ((AN.t%P.T)+P.T)%P.T;   // пауза — всегда на ключевом положении, с направляющими
  AN.play = false; if(ANIM[AN.id+"x"]) return ganKick(); let nr = P.pose(t).near; const S = ANIM[AN.id].show; if(S) nr = S.reduce((a, i) => Math.abs(i-nr) < Math.abs(a-nr) ? i : a, S[0]);
  AN.t = P.fr[nr].at; ganKick();
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-ganb],[data-ganf],[data-gwmore]"); if(!b) return;
  if(b.dataset.gwmore){ const k = b.dataset.gwmore, y = scrollY; WUM.has(k) ? WUM.delete(k) : WUM.add(k); render(); return window.scrollTo(0, y); }
  ganClick(b.dataset.ganf!==undefined ? +b.dataset.ganf : b.dataset.ganb); });
const wuGo = f => document.querySelector("#sheet .gsheet") && SH.length ? closeSheet(f) : f();   // сначала закрыть карточку (шаг «назад»), потом перейти
const WST = [["run","Бег","慢跑"],["oru","ОРУ на месте","原地练习"],["sbu","Беговые и специальные упражнения","跑的练习与专门练习"],["spec","К теме урока","针对课题"],["acc","Ускорение","加速跑"]];
const wuSteps = () => (D.athlWu && D.athlWu.steps) || [];
const wuIdx = id => wuSteps().findIndex(s => s.ids.includes(id));
const wuBox = h => `<div class="tw:mb-3 tw:rounded-2xl tw:bg-[var(--card)] tw:p-3">${h}</div>`;
/* все ОРУ и вся разминка — только в главе lr «Разминка»; папка «По видам» собирает наборы (athlWu.sets), а из главы вида туда ведёт строка wuLink. WUCH: глава → её набор */
const WUCH = {ls:"sprint", lb:"dist", lw:"walk", le:"relay", lh:"hurdle", lj:"high", ll:"long", lm:"throw", lk:"throw", ly:"shot"};
const WUHID = new Set(["la_wu_set"]);
const wuCat = k => k==="la_wu_in_lr";
function wuFolders(){ if(!D.athlWu || !D.athlWu.sets) return; const c = CHAP.lr, id = "la_wu_in_lr"; if(!c || CAT[id]) return; CAT[id] = {id, ch:"lr", name:"По видам", nz:"按项目", wu:D.athlWu.sets.map(x => x.k)}; BYCAT[id] = []; c.cats = c.cats.concat(); c.cats.splice(4, 0, id); }
const gwRow = (attr, n) => `<button ${attr} class="tw:mb-3 tw:flex tw:min-h-12 tw:w-full tw:items-center tw:gap-2 tw:rounded-2xl tw:border-0 tw:bg-[var(--card)] tw:px-3 tw:text-left tw:text-base tw:text-[var(--ink)]"><span class="tw:flex-1">${n}</span><span class="tw:text-[var(--muted)]">${icon("chev","sm")}</span></button>`;
// общие основы (глава lf) — строка в начале каждого вида, рядом с разминкой
const OSN = {run:["la_beg_tehnika","Основы техники бега","跑的技术基础"], walk:["la_beg_osnovy","Чем ходьба отличается от бега","走与跑的区别"], jump:["la_pr_osn","Основы техники прыжков","跳跃技术基础"], thr:["la_mt_osn","Основы техники метаний","投掷技术基础"]};
const OSNCH = {lw:"walk", lb:"run", ls:"run", le:"run", lh:"run", lj:"jump", ll:"jump", lm:"thr", ly:"thr", lk:"thr"};
const wuLink = ch => (D.athlWu && D.athlWu.sets && WUCH[ch] ? gwRow(`data-gwlink="${WUCH[ch]}"`, tx("Разминка к этой теме","本课题的准备活动")) : "") + (OSNCH[ch] && CAT[OSN[OSNCH[ch]][0]] ? gwRow(`data-gosn="${OSN[OSNCH[ch]][0]}"`, tx(OSN[OSNCH[ch]][1], OSN[OSNCH[ch]][2])) : "");
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-gosn]"); if(!b) return; navTo("athl", "lf"); G.cat = b.dataset.gosn; saveNav(); render(); });
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-gwlink]"); if(!b) return; G.wset = b.dataset.gwlink; navTo("athl", "lr"); G.cat = "la_wu_in_lr"; saveNav(); render(); });
const wuTags = id => (D.athlWu && D.athlWu.tags || {})[id] || [];
const wuTN = k => { const n = D.athlWu.tagN[k] || [k, k]; return tx(n[0], n[1]); };
const TGC = on => `tw:min-h-9 tw:rounded-full tw:border-0 tw:px-3 tw:py-1 tw:text-sm ${on ? "tw:bg-[var(--accent)] tw:text-[var(--accent-ink,#fff)]" : "tw:bg-[var(--card2)] tw:text-[var(--ink)]"}`;
function wuTagRow(it){ const T = wuTags(it.id); if(!T.length) return ""; const from = Object.values(D.athlTm||{}).some(t => t.ex && t.ex[it.id]) ? 0 : aFrom(it.id);   // своя дозировка по классам показана ниже
  return `<p class="tw:my-2 tw:text-sm tw:leading-5 tw:text-[var(--muted)]">${tx("Для урока","适合的课")}: ${T[0]==="all" ? tx("любого","任何课") : T.map(k => esc(wuTN(k))).join(", ")}${from ? tx(` · с ${from} класса`, ` · ${from}年级起`) : ""}</p>`; }
/* запись упражнения по форме конспекта: и. п. и действие на каждый счёт (athlWu.rec), дозировка и время (ex.dose, ex.sec) */
const wuRec = id => { const r = tmBy("rec", id) || D.athlWu && D.athlWu.rec && D.athlWu.rec[id]; return r ? (Zh() ? r[1] : r[0]).split("|") : null; };
const recHTML = id => { const r = wuRec(id); return r ? `<span class="tw:mt-1 tw:block tw:text-sm tw:leading-5"><span class="tw:block"><b>${tx("И. п.","预备")}</b> — ${esc(r[0])}</span>${r.slice(1).map(x => `<span class="tw:block">${esc(x)}</span>`).join("")}</span>` : ""; };
const DZ = [["каждой стопой в обе стороны","每脚两个方向"],["в каждую сторону","每个方向"],["каждой ногой","每条腿"],["на каждую ногу","每条腿"],["на каждой ноге","每条腿"],["каждым боком","每侧"],["с переходом в бег","后转入跑"],["медленно, без вращений головой","慢做，头不绕环"],["покачиваний","次弹振"],["прыжков","次跳"],["передач","次传棒"],["махов","次摆腿"],["серии","组"],["разметки через","标志间隔"],["до","到"],["бег","跑"],["кл.","年级"],["коридор","窄道宽"],["длина","长"],["по очереди, через","依次，间隔"],["шагов друг от друга","步"],["со скамейки на мат","从长凳跳到垫子上"],["раза","次"],["раз","次"],["по",""],["см","厘米"],["м","米"],["с","秒"]];
const doseT = d => !Zh() ? d : DZ.reduce((a, [r, z]) => a.replace(new RegExp("(^|[^а-яё])"+r.replace(".", "\\.")+"(?![а-яё])", "g"), "$1"+z), String(d)).replace(/ {2,}/g, " ");
const recTxt = id => { const r = wuRec(id), dot = x => /\.$/.test(x) ? x : x+"."; return r ? `${tx("И. п.","预备")} — ${dot(r[0])} ${dot(r.slice(1).join("; ").replace(/^./, c => c.toUpperCase()))}` : ""; };
const secT = s => s < 60 ? tx(`${s} с`, `${s}秒`) : s % 60 ? tx(`${Math.floor(s/60)} мин ${s%60} с`, `${Math.floor(s/60)}分${s%60}秒`) : tx(`${s/60} мин`, `${s/60}分钟`);
const minT = s => tx(`${Math.max(1, Math.round(s/60))} мин`, `${Math.max(1, Math.round(s/60))}分钟`);
const wuSec = (id, age) => { const e = (D.athlWu.ex||{})[id]; return e && e.sec && e.sec[age] || 45; };
const moveHTML = (p, age) => { const m = D.athlWu.move && D.athlWu.move[p]; if(!m) return ""; const kid = age==="1-4", V = m.v.filter(x => !x[2] || kid), row = x => `<div class="tw:flex tw:items-center tw:gap-2 tw:py-1.5"><span class="tw:flex-1 tw:text-base tw:leading-6">${sth(x[0])}${Zh() ? `<span class="tw:block tw:text-sm tw:text-[var(--muted)]">${esc(x[1])}</span>` : ""}</span>${spk(x[0])}</div>`;
  return `<details class="gpast"><summary>${icon("chev","sm")}<span>${esc(tx(m.n, m.z))} · ${tx("команды","口令")}</span></summary><p class="tw:my-1 tw:text-sm tw:leading-5 tw:text-[var(--muted)]">${kid ? tx("Младшие строевых команд ещё не знают: говорите обычными словами и заложите больше времени.","低年级还不熟悉队列口令：用平常的话说，并多留时间。") : tx("Выберите одну: зависит от того, как класс стоит сейчас.","任选一个：取决于班级现在的队形。")}</p>${V.map(row).join("")}</details>`; };
const aFrom = id => { const a = ((D.athlWu.ex||{})[id]||{}).ages; return !a || !a.length || a.includes("1-4") ? 0 : a.includes("5-8") ? 5 : 9; };
const WUM = new Set();   // раскрытые категории: вид|класс|этап|категория
const WAGE = {K:"1-4", M:"5-8", S:"9-11"};
/* сколько минут занимает разминка: одночасовое занятие 7–10, двухчасовое 10–25 (лекция 7.1); студентам — ещё и полная */
const aLens = age => ({"1-4":[10, 15], "5-8":[10, 15, 20], sport:[10, 15, 20, 25, 0]})[age] || [10, 15, 20, 25], aLenDef = age => age==="sport" ? 25 : 10;
const lenN = n => n ? tx(`${n} мин`, `${n}分钟`) : tx("Полная","完整");
const lenChips = (age, len) => `<div class="tw:mt-3 tw:flex tw:flex-wrap tw:gap-1.5">${aLens(age).map(n => `<button data-galen="${n}" aria-pressed="${n===len}" class="${TGC(n===len)}">${lenN(n)}</button>`).join("")}</div>`;
const wuFit = (id, tpl) => { const T = wuTags(id); return !T.length || T[0]==="all" || T.includes(tpl); };   // упражнение нужно в этом виде
const wuAgeOk = (id, age) => { const a = ((D.athlWu.ex||{})[id]||{}).ages; return !a || !a.length || a.includes(age); };
function wuSets(ks){   // папка «По видам»: весь выбор по категориям, а готовый план собирает «Составить»
  const W = D.athlWu, z = W.sets.find(x => x.k===G.wset && ks.includes(x.k)) || W.sets.find(x => x.k===ks[0]); let who = LS.get("gymWuWho", "M"); if(!WAGE[who]) who = "M"; const s = z[who], age = WAGE[who]; let len = LS.get("gymWuLen", 10); if(!aLens(age).includes(len)) len = 10;
  let h = `${ks.length > 1 ? `<div class="tw:mb-3 tw:flex tw:flex-wrap tw:gap-1.5">${ks.map(k => W.sets.find(x => x.k===k)).map(x => `<button data-gwset="${x.k}" aria-pressed="${x===z}" class="${TGC(x===z)}">${esc(tx(x.name, x.nz))}</button>`).join("")}</div>` : ""}<div class="tw:flex tw:flex-wrap tw:gap-1.5">${[["K","1–4 класс","1–4年级"],["M","5–8 класс","5–8年级"],["S","9–11 класс","9–11年级"]].map(([k, r, c]) => `<button data-gwwho="${k}" aria-pressed="${k===who}" class="${TGC(k===who)}">${tx(r, c)}</button>`).join("")}</div>`;
  const goal = `<h3 class="tw:mb-1">${esc(tx(z.name, z.nz))}</h3><p class="tw:mt-0 tw:mb-3 tw:text-sm tw:leading-5">${esc(tx(z.goal, z.gz))}${z.note && z.note[who] ? `<span class="tw:mt-1 tw:block tw:text-[var(--muted)]">${esc(tx(...z.note[who]))}</span>` : ""}</p>`;
  if(!s) return wuBox(h) + goal + wuBox(`<p class="tw:m-0 tw:text-sm">${tx("В 1–4 классе этот вид обычно не проводят.","1–4年级一般不教这个项目。")}</p>`);
  h = wuBox(h + lenChips(age, len) + `<button class="btn wide tw:mt-3" data-gwbuild="${z.k}|${who}|${len}">${tx("Составить разминку","编排准备活动")} · ${lenN(len)}</button>`) + goal + `<p class="tw:mt-0 tw:mb-2 tw:text-sm tw:leading-5 tw:text-[var(--muted)]">${tx("Ниже все упражнения, которые подходят к этому виду и классу.","下面是适合这个项目和年级的全部练习。")}</p>`;
  let n = 0; const H = (k, note) => { const w = WST.find(x => x[0]===k); return `<div class="ggh">${++n}. ${esc(tx(w[1], w[2]))}${note ? ` <span class="tw:font-normal tw:normal-case">· ${note}</span>` : ""}</div>`; };
  const row = (id, d0) => { const it = ITEM[id]; if(!it) return ""; loadFigs(chOf(it)); const e = (W.ex||{})[id]||{}, d = e.dose && (e.dose[age] || e.dose.all) || it.wu && it.wu.dose || "", y = z.why[id];
    return `<div class="grw" data-gopen="${esc(id)}">${thumb(it)}<span class="gct"><b>${sth(it.t)}</b><small>${esc(d0 || doseT(d))}</small>${y ? `<span class="tw:mt-0.5 tw:block tw:text-sm tw:leading-5">${esc(tx(y[0], y[1]))}</span>` : ""}</span>${spk(it.t)}</div>`; };
  const fold = (p, name, ids, open) => { if(!ids.length) return ""; const key = [z.k, who, p, name].join("|"), on = WUM.has(key)!==!!open; return `<button data-gwmore="${esc(key)}" aria-expanded="${on}" class="tw:mt-1.5 tw:flex tw:min-h-12 tw:w-full tw:items-center tw:gap-2 tw:rounded-xl tw:border-0 tw:bg-[var(--card2)] tw:px-3 tw:text-left tw:text-base tw:font-semibold tw:text-[var(--ink)]"><span class="tw:flex-1">${esc(name)}</span><span class="tw:text-sm tw:font-normal tw:text-[var(--muted)]">${ids.length}</span><span class="tw:text-[var(--muted)] ${on ? "tw:rotate-90" : ""}">${icon("chev","sm")}</span></button>${on ? ids.map(id => row(id)).join("") : ""}`; };
  const cut = g => g.replace(/^\d+\.\s*/, ""), of = p => wuSteps().filter(q => q.p===p).map(q => fold(p, cut(tx(q.g, q.z)), q.ids.filter(id => ITEM[id] && wuFit(id, z.k) && wuAgeOk(id, age)))).join(""), M = z.more && z.more[who] || {};
  return h + `<div class="grows">${H("run")}${row("lar3", tx("2–3 мин","2–3分钟"))}${row("lar141")}${H("oru", tx("сверху вниз","自上而下"))}${of("oru")}${H("sbu")}${of("sbu")}${fold("spec", tx("К теме","针对课题")+": "+tx(z.name, z.nz).toLowerCase(), [...new Set(s.lead.concat(M.lead||[]))].filter(x => ITEM[x]), true)}${fold("acc", tx("Ускорения, последними","加速跑，放在最后"), s.acc.concat(M.acc||[]).filter(x => ITEM[x]))}</div>`;
}
function wuTap(d){
  if(d.gwwho){ LS.set("gymWuWho", d.gwwho); return render(); }
  if(d.gwset){ G.wset = d.gwset; return render(); }
  if(d.galen!==undefined) return LS.set("gymWuLen", +d.galen), render();
  const [k, who, len] = d.gwbuild.split("|"), o = LS.get("athlWu", null) || {}, a = WAGE[who];
  G.tab = "build"; G.topic = "athl"; G.az = {age:a, tpl:k, b:null, hist:[], play:o.play, len:+len}; G.azk = "athlWu"; aDefault(); aSave(); saveNav(); render(); window.scrollTo(0, 0);
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-gwwho],[data-gwset],[data-gwbuild],[data-galen]"); if(b && !(b.dataset.galen!==undefined && G.tab==="build")) wuTap(b.dataset); });
function wuPlace(it){   // карточка упражнения: ступень и соседи по порядку
  const gi = wuIdx(it.id); if(gi < 0) return ""; const S = wuSteps(), st = S[gi], all = S.flatMap(s => s.ids), k = all.indexOf(it.id), nb = st.p!=="spec" && st.p!=="acc", pv = nb && ITEM[all[k-1]], nx = nb && wuSteps()[wuIdx(all[k+1])].p!=="spec" && ITEM[all[k+1]];
  const row = (n, l) => n ? `<button data-gopen="${esc(n.id)}" class="tw:flex tw:min-h-11 tw:w-full tw:items-center tw:gap-2 tw:border-0 tw:bg-transparent tw:p-0 tw:text-left tw:text-sm tw:text-[var(--ink)]"><span class="tw:w-14 tw:shrink-0 tw:text-[var(--muted)]">${l}</span><span>${sth(n.t)}</span></button>` : "";
  return `<div class="tw:my-3 tw:rounded-2xl tw:bg-[var(--card2)] tw:p-3"><div class="tw:text-sm tw:font-semibold">${tx("Место в разминке","在准备活动中的位置")}</div><div class="tw:mt-0.5 tw:text-sm tw:text-[var(--muted)]">${esc(tx(WST.find(w => w[0]===st.p)[1], WST.find(w => w[0]===st.p)[2]))} · ${esc(tx(st.g, st.z))}</div>${row(pv, tx("До него","之前"))}${row(nx, tx("После","之后"))}</div>`;
}
/* тема урока (данные: athlTm[глава] из atletika/tema_<глава>.json): подводящие по задачам и классам, цель и дозировка упражнения, чем исправить ошибку */
const TMA = [["1-4","1–4 класс","1–4年级"],["5-8","5–8 класс","5–8年级"],["9-11","9–11 класс","9–11年级"],["sport","Студенты","大学生"]];
const tmBy = (k, id) => { const T = D.athlTm||{}; for(const ch in T) if(T[ch][k] && T[ch][k][id]) return T[ch][k][id]; return null; };
const TMZ = [[/разбег (\S+) шаг(ов|а)/g,"助跑$1步"],[/ каждой ногой/g,"（每条腿）"],[/ наклон(а|ов)? к каждой ноге/g,"次体前屈（每条腿）"],[/ барьер(а|ов)?/g,"个栏"],[/ препятстви(я|й|е)/g,"个障碍"],[/, (\d)/g,"，$1"],[/(\d) см/g,"$1厘米"],[/(\d) кг/g,"$1公斤"],[/ в зоне/g,"（接力区内）"],[/, потом /g,"，然后"],[/до и после бега/g,"跑前和跑后"],[/после каждого бега/g,"每次跑后"],[/сразу и через (\d+) мин/g,"立即和$1分钟后"],[/меняться каждый круг/g,"每圈换人"],[/меняться каждые полкруга/g,"每半圈换人"],[/круг(а|ов)? по залу/g,"圈（馆内）"],[/без учёта времени/g,"不计时"],[/(\d) раза? по /g,"$1次，每次"],[/раза последние/g,"次，最后"],[/раз последние/g,"次，最后"],[/ мин ходьба/g,"分钟走"],[/ мин бег/g,"分钟跑"],[/ быстро/g,"快"],[/ медленно/g,"慢"],[/ девушки/g,"（女）"],[/ юноши/g,"（男）"],[/во? (\S+) классе/g,"$1年级"],[/во (\d\S*)$/g,"$1年级"],[/ в (\d\S*)$/g,"，$1年级"],[/ км/g,"公里"],[/ мин(?![а-яё])/g,"分钟"],[/с (\d) класса/g,"$1年级起"],[/в (\S+) классе/g,"$1年级"],[/(\d) класс/g,"$1年级"],[/ с переходом в бег/g,"后转入跑"],[/без старта/g,"不带起跑"],[/парами/g,"结对"],[/радиус/g,"半径"],[/кругов|круга/g,"圈"],[/движений/g,"次"],[/ или /g,"或"]];
const doseTm = d => doseT(Zh() ? TMZ.reduce((a, [r, z]) => a.replace(r, z), d) : d).replace(/(\d) (?=[米秒次])/g, Zh() ? "$1" : "$1 ");
function tmSets(ch){
  const T = D.athlTm[ch]; let age = LS.get("gymTmAge", "5-8"); if(!TMA.some(a => a[0]===age)) age = "5-8";
  let h = wuBox(`<div class="tw:flex tw:flex-wrap tw:gap-1.5">${TMA.map(([k, r, c]) => `<button data-gtmage="${k}" aria-pressed="${k===age}" class="${TGC(k===age)}">${tx(r, c)}</button>`).join("")}</div><div class="tw:mt-3 tw:text-base tw:leading-6">${T.who[age].map(x => `<p class="tw:my-1">${esc(tx(x[0], x[1]))}</p>`).join("")}</div>`), n = 0;
  h += `<div class="grows">`; T.steps.forEach(s => { const ids = s.ids.filter(id => ITEM[id] && T.ex[id].ages.includes(age) && !DORD.hid("i:"+id)); if(!ids.length) return;
    h += `<div class="ggh">${++n}. ${esc(tx(s.g, s.z).replace(/^\d+\.\s*/, ""))}</div>` + ids.map(id => { const it = ITEM[id], e = T.ex[id]; loadFigs(chOf(it)); return `<div class="grw" data-gopen="${esc(id)}">${thumb(it)}<span class="gct"><b>${sth(it.t)}</b><span class="tw:mt-0.5 tw:block tw:text-sm tw:leading-5">${esc(tx(e.goal[0], e.goal[1]))}</span><small class="tw:whitespace-normal!">${esc(doseTm(e.dose[age]))}</small></span>${spk(it.t)}</div>`; }).join(""); });
  return h + `</div>`;
}
function tmCard(it){   // карточка: цель и дозировка по классам или «Как исправить»
  const e = tmBy("ex", it.id), f = tmBy("fix", it.id); let h = "";
  if(f) h += `<div class="tw:my-3 tw:rounded-2xl tw:bg-[var(--card2)] tw:p-3"><div class="tw:text-sm tw:font-semibold">${tx("Как исправить","怎样纠正")}</div>${f.how.map(x => `<p class="tw:my-1.5 tw:text-base tw:leading-6">${esc(tx(x[0], x[1]))}</p>`).join("")}<div class="tw:mt-3 tw:text-sm tw:font-semibold">${tx("Какие упражнения дать","用哪些练习")}</div>${f.ids.filter(id => ITEM[id]).map(id => `<button data-gopen="${esc(id)}" class="tw:flex tw:min-h-11 tw:w-full tw:items-center tw:gap-2 tw:border-0 tw:bg-transparent tw:p-0 tw:text-left tw:text-base tw:text-[var(--ink)]"><span class="tw:flex-1">${sth(ITEM[id].t)}${Zh() ? ` <span class="tw:text-sm tw:text-[var(--muted)]">${esc(ITEM[id].zh||"")}</span>` : ""}</span>${icon("chev","sm muted")}</button>`).join("")}</div>`;
  if(e) h += `<div class="tw:my-3 tw:rounded-2xl tw:bg-[var(--card2)] tw:p-3"><div class="tw:text-sm tw:font-semibold">${tx("Зачем","目的")}</div><p class="tw:mt-0.5 tw:mb-2 tw:text-base tw:leading-6">${esc(tx(e.goal[0], e.goal[1]))}</p><div class="tw:text-sm tw:font-semibold">${tx("Сколько","数量")}</div>${TMA.filter(a => e.dose[a[0]]).map(a => `<div class="tw:flex tw:gap-2 tw:py-0.5 tw:text-sm tw:leading-5"><span class="tw:w-24 tw:shrink-0 tw:text-[var(--muted)]">${tx(a[1], a[2])}</span><span>${esc(doseTm(e.dose[a[0]]))}</span></div>`).join("")}</div>`;
  return h;
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-gtmage]"); if(b){ const y = scrollY; LS.set("gymTmAge", b.dataset.gtmage); render(); window.scrollTo(0, y); } });
const VOWS = "аеиоуыэюя";
function lev(a, b, max){
  if(Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({length:b.length+1}, (_, i) => i);
  for(let i = 1; i <= a.length; i++){ const cur = [i]; let best = i;
    for(let j = 1; j <= b.length; j++){ const x = a[i-1], y = b[j-1], sub = x===y ? 0 : VOWS.includes(x) && VOWS.includes(y) ? .5 : 1;
      cur[j] = Math.min(prev[j]+1, cur[j-1]+1, prev[j-1] + sub); best = Math.min(best, cur[j]); }
    if(best > max) return max + 1; prev = cur; }
  return prev[b.length];
}
function wcost(q, w){   // 0 — слово начинается так; иначе число опечаток (до 1 в коротких словах, до 2 — в длинных)
  if(w.startsWith(q)) return 0;
  const max = q.length >= 7 ? 2 : q.length >= 4 ? 1 : 0; if(!max) return 9;
  const c = Math.min(lev(q, w.slice(0, q.length), max), lev(q, w, max)); return c <= max ? c : 9;
}
function fuzzy(it, qn){   // {cost, tier}: 4 — точно название, 3 — название начинается так, 2 — все слова в названии, 1 — в названии и фразах «как сказать», 0 — что-то только в объяснении
  if(it._tt===qn) return {cost:0, tier:4};
  let cost = 0, inD = false, inT = true;
  for(const x of qn.split(" ")){ let c = 9; for(const w of it._w){ c = Math.min(c, wcost(x, w)); if(!c) break; }
    if(c < 9){ cost += c; if(!it._tw.some(w => wcost(x, w) < 9)) inT = false; continue; }
    if(it._dw.some(w => w.startsWith(x))){ inD = true; continue; }
    return null; }
  if(inD) cost += 1.5;   // найдено только в объяснении — ниже, чем название с опечаткой
  return {cost, tier: inD ? 0 : it._tt.startsWith(qn) ? 3 : inT ? 2 : 1};
}
const visItems = () => D.items.filter(it => !it.off && (zsOn() || !it._zm && (Zh() || !it._zo)));
function matches(q){
  const words = q.trim().split(/\s+/).filter(Boolean);
  const hit = (n, raw) => words.every(w => CJK_RE.test(w) ? raw.includes(w) : n.includes(" "+norm(w)));
  let items;
  if(CJK_RE.test(q)){ const inT = it => words.every(w => (it.zh||"").includes(w)); items = visItems().filter(it => hit(it._n, it._r)); items.sort((a,b) => (inT(b)?1:0) - (inT(a)?1:0)); }
  else {   // опечатки, «е/ё» и ударения не мешают; если есть точные совпадения — опечаточные не показываем
    const qn = norm(q).replace(/[^a-zа-я0-9 ]+/g," ").replace(/\s+/g," ").trim();
    const qj = qn.includes(" ") ? qn.replace(/ /g, "") : null;   // «нале во», «нале-во» — ищем и слитно: «налево»
    const both = it => { const a = fuzzy(it, qn), b = qj && fuzzy(it, qj); return !a ? b : !b ? a : (b.cost - b.tier*1.2 < a.cost - a.tier*1.2 ? b : a); };
    const m = qn ? visItems().map((it, i) => [it, both(it), i]).filter(x => x[1]) : [];
    const best = m.length ? Math.min(...m.map(x => x[1].cost)) : 0;
    const sc = r => r.cost - r.tier * 1.2;   // название с опечаткой («упор присед») выше, чем точное слово где-то во фразах
    items = m.filter(x => x[1].cost <= best + .5 || x[1].tier >= 2).sort((a, b) => sc(a[1]) - sc(b[1]) || a[2] - b[2]).map(x => x[0]);
  }
  const mine = myWords().filter(w => hit(wnorm([w.t,w.d||""].join(" ")), (w.zh||"")+" "+(w.d||"")));
  return {items, mine};
}
const short = it => Zh() ? (it.zh||"") : plain(it.d||"").split(/[.;]\s/)[0];
// термин без рисунка — значок его группы (правила, судейство, площадка, техника…), а не пустое окошко
const CIC = {
  whistle:'<circle cx="8" cy="14" r="5"/><path d="M8 9h13v4h-8M5 10 3 6"/>',
  rules:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M9 10h6M9 14h6M9 18h4"/>',
  history:'<path d="M3 21h18M4 9h16l-8-5zM6 9v9M10 9v9M14 9v9M18 9v9M4 18h16"/>',
  court:'<rect x="2.5" y="5" width="19" height="14" rx="1"/><path d="M12 5v14"/><circle cx="12" cy="12" r="3"/>',
  ball:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3 3 3 9.8 0 12.8M18.4 5.6c-3 3-3 9.8 0 12.8"/>',
  shuttle:'<path d="M12 21a2.5 2.5 0 0 1-2.5-2.5L7 4h10l-2.5 14.5A2.5 2.5 0 0 1 12 21z"/><path d="M10 4l1.2 12M14 4l-1.2 12M8 10h8"/>',
  paddle:'<circle cx="10" cy="10" r="6.5"/><path d="m14.6 14.6 5 5"/><circle cx="19.5" cy="5" r="1.5"/>',
  tactics:'<circle cx="6" cy="17" r="2.5"/><path d="M15 4l4 4M19 4l-4 4M8.5 15c2.5-5 5-7.5 8.5-7.5"/><path d="M13.5 6.5 17 7.5l-1 3.5"/>',
  tech:'<circle cx="14.5" cy="4.5" r="2"/><path d="M7 21l3.5-6 3 2.5V22M5 10.5 8.5 8h5l2 4 3.5 1M10.5 15l2.5-7"/>',
  method:'<rect x="3" y="3.5" width="18" height="12.5" rx="1"/><path d="M8 21l4-5 4 5M7 8h7M7 11.5h4"/>',
  error:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  safety:'<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  trophy:'<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8M9 18h6"/>',
  people:'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c3 .3 5 2.6 5 5.8"/>',
  music:'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  book:'<path d="M2 5h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 5h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>',
  write:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  kids:'<circle cx="8" cy="4.5" r="2"/><path d="M8 7.5v7M5 10.5h6M6 21l2-6.5 2 6.5"/><circle cx="17" cy="10.5" r="1.6"/><path d="M17 13v4M15 15h4M15.5 21l1.5-4 1.5 4"/>',
  dumbbell:'<path d="M6 6v12M18 6v12M3 9.5v5M21 9.5v5M6 12h12"/>',
  clock:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M10 2h4M12 2v3"/>',
  tree:'<rect x="9" y="3" width="6" height="4" rx="1"/><rect x="3" y="17" width="6" height="4" rx="1"/><rect x="15" y="17" width="6" height="4" rx="1"/><path d="M12 7v5M6 17v-5h12v5"/>',
  flag:'<path d="M5 21V4h11l-2 4 2 4H5"/>'
};
const CIC_RULES = [[/ошибк/,"error"],[/безопасн/,"safety"],[/судейств|судей|нарушен|фол|санкц|жест/,"whistle"],[/истори/,"history"],[/запис/,"write"],
  [/инвентар|оборудован|мяч,|ракетк/,"equip"],[/площадк|поле\b|поле,|разметк|^стол/,"court"],[/тактик/,"tactics"],[/правил|счёт|протокол|документ|положение о|календар/,"rules"],
  [/соревнован|зачёт|рекорд|многобор|гто/,"trophy"],[/методик|обучени|упражнени|разминк|занятие|урок|руководств|подготовк|объяснени/,"method"],
  [/музык|ритм|танц/,"music"],[/возраст/,"kids"],[/местност/,"flag"],[/участник|амплуа|рол[ье]|команд|строй/,"people"],[/качеств|нагрузк/,"dumbbell"],[/перерыв|время/,"clock"],
  [/классификац|группы и виды|виды и уровни/,"tree"],
  [/техник|приём|удар|подач|передач|стойк|перемещ|передвиж|блок|бег|ходьб|прыж|метан|ядр|копь|спринт|старт|эстафет|барьер|кросс|стипль|движен|положени|разбег/,"tech"]];
const CIC_EQ = {bd:"shuttle", nt:"paddle"};
const CIC_MEMO = {};
function icOf(n, ch){ n = (n||"").toLowerCase(); for(const [re, v] of CIC_RULES) if(re.test(n)) return v==="equip" ? CIC_EQ[ch] || "ball" : v; return null; }
function catIcon(it){   // сначала подзаголовок внутри раздела, потом название раздела
  const c = CAT[it.c]; if(!c) return "book"; if(c.ic) return c.ic;
  const key = it.c + "|" + (it.g||""); if(CIC_MEMO[key]) return CIC_MEMO[key];
  return CIC_MEMO[key] = (it.g && icOf(it.g, c.ch)) || icOf(c.name, c.ch) || "book";
}
const icThumb = it => `<span class="gth gthi"><svg viewBox="0 0 24 24" aria-hidden="true">${CIC[catIcon(it)]||CIC.book}</svg></span>`;
const thumb = it => { const f = it.figs && it.figs[0]; if(!f) return icThumb(it);   // выжимки-схемы (nt) тоже показываем картинкой — Даша хочет видеть её всегда
  const F = TH[f] || FIG[f]; if(F && F[3] && it.nf > 1) return `<span class="gth"><img class="gimg1" src="${F[0]}" alt=""></span>`;   // лента цветных кадров — в списке только первый
  return `<span class="gth${F && F[1]/F[2] > 1.5 ? " gw" : ""}">${figOf(F)}</span>`; };
const rowHTML = it => zmFull(it) && zcOn(it) ? `<div class="grw gzmr" data-gopen="${esc(it.id)}">${thumb(it)}<span class="gct"><b lang="zh">${esc(it.zh)}</b><small class="gzmpy">${esc(zmPy(it))}</small><small>${sth(it.t)}</small></span>${zspk(it.zh)}${favBtn(it.id)}</div>` : `<div class="grw" data-gopen="${esc(it.id)}">${thumb(it)}<span class="gct"><b>${sth(it.t)}</b><small>${esc(short(it))}</small></span>${spk(it.t)}${window.SLG && SLG.plus && SLG.plus(it.id) || favBtn(it.id)}</div>`;
const wordRow = w => `<div class="grw mine" data-gwopen="${esc(w.id)}"><span class="gth gmy">✎</span><span class="gct"><b>${sth(w.t)}</b><small>${esc(Zh()?w.zh||w.d||"":w.d||w.zh||"")}</small></span>${spk(w.t)}${favBtn(w.id)}</div>`;
const nameOf = x => esc(tx(x.name, x.nz));
function results(){
  const q = G.q.trim(); if(!q) return "";
  const all = matches(q), lim = 60 + G.more*60, t = TL();
  // где искать: в главе, в разделе (гимнастика, игры…) или во всём словаре
  const tp = G.tab==="dict" && D.topics.find(x => x.id===G.topic), ch = tp && CHAP[G.ch];
  const opts = (ch ? [["ch", nameOf(ch), it => chOf(it)===ch.id]] : []).concat(tp && tp.chapters.length > 1 ? [["tp", nameOf(tp), it => TOPOF[chOf(it)]===tp]] : []).concat([["all", t.everywhere, () => true]]);
  const sc = opts.find(o => o[0]===G.scope) || opts[0];
  const items = all.items.filter(sc[2]), mine = sc[0]==="all" ? all.mine : [], n = items.length + mine.length;
  let h = opts.length > 1 ? `<div class="gscope">${opts.map(o => `<button class="${o===sc?"on":""}" data-gscope="${o[0]}">${o[0]==="all"?"":t.inW+" "}${o[1]} <small>${all.items.filter(o[2]).length + (o[0]==="all"?all.mine.length:0)}</small></button>`).join("")}</div>` : `<h3>${t.found(n)} · ${t.searchAll}</h3>`;
  h += mine.map(wordRow).join("");
  let shown = 0, last = null; const need = new Set();
  for(const it of items){ if(shown >= lim) break; const ch = chOf(it);
    if(ch !== last){ last = ch; const tp = TOPOF[ch]; h += `<div class="ggh">${tp?nameOf(tp)+" › ":""}${CHAP[ch]?nameOf(CHAP[ch]):""}</div>`; }
    if(!FIGL[ch] || figStale(ch)) need.add(ch); h += rowHTML(it); shown++; }
  need.forEach(loadFigs);
  if(items.length > shown) h += `<button class="btn wide ghost gmore" data-gmore>${TL().more} (${items.length-shown})</button>`;
  if(!n && sc[0]!=="all" && all.items.length + all.mine.length) return h + `<div class="empty">${t.noneHere}</div><button class="btn wide ghost" data-gscope="all">${t.searchAllBtn(all.items.length + all.mine.length)}</button>`;
  return h + (n ? "" : `<div class="empty">${t.none}</div><button class="btn wide" data-gnew>${t.add}</button>`);
}
const nMain = k => wuCat(k) ? 0 : (BYCAT[k]||[]).filter(it => !it.x).length;   // x — редкий термин: в списке спрятан под «Ещё», в поиске есть
const countT = t => t.chapters.reduce((a,c) => a + (CHAP[c] ? CHAP[c].cats.reduce((b,k) => b + nMain(k), 0) : 0), 0);
const countC = c => c.cats.reduce((b,k) => b + (WUHID.has(k) ? 0 : nMain(k)), 0);
function crumb(){
  const t = TL(), tp = D.topics.find(x => x.id===G.topic), ch = CHAP[G.ch];
  return `<div class="gcrumb"><button data-gnav="root">${t.root}</button>${tp?` › ${ch?`<button data-gnav="topic">${nameOf(tp)}</button>`:`<b>${nameOf(tp)}</b>`}`:G.topic==="exam"?` › <b>${tx("Зачёты и экзамены","考查与考试")}</b>`:""}${ch?` › <b>${nameOf(ch)}</b>`:""}</div>`;
}
/* порядок, закреплённое и скрытое (DORD из app.js — общий с Карточками) */
const PINI = `<span class="tw:mr-1 tw:inline-flex tw:align-[-2px] tw:text-[var(--accent)]">${icon("tack","sm")}</span>`;
const pinBtn = k => { const on = DORD.pinned(k), l = on ? tx("Открепить","取消置顶") : tx("Закрепить сверху","置顶"); return `<button class="gview" data-gpin="${esc(k)}" aria-pressed="${on}" aria-label="${l}" title="${l}"${on ? ' style="background:var(--accent);color:#fff"' : ""}>${icon("tack","sm")}</button>`; };
// группы глав для «По группам»; глава вне списка попадает в последнюю группу
const CHGR = {athl:[["Разминка","准备活动",["lr"]],["Бег и ходьба","跑与走",["lw","lb","ls","le","lh"]],["Прыжки","跳跃",["lj","ll"]],["Метания","投掷",["lm","ly","lk"]],["Теория и судейство","理论与裁判",["lf","lo","lc"]]],
  gym:[["Основы","基础",["ob","st","oru"]],["Без снарядов","徒手",["ak","pm","hg","ae"]],["Снаряды","器械",["sn","sk","br","bs","bv","kl","kn","pk","pr","ss"]]],
  games:[["С мячом, командные","集体球类",["vb","fb","bb"]],["С ракеткой","持拍项目",["nt","bd"]],["Подвижные игры","活动性游戏",["pi"]]]};
const chGrp = c => { for(const k in CHGR){ const i = CHGR[k].findIndex(g => g[2].includes(c)); if(i >= 0) return i; } return 99; };
if(DORD.by){ DORD.by.name = (key, id) => { const o = key==="root" ? D.topics.find(x => x.id===id) : key.slice(0,2)==="t:" ? CHAP[id] : CAT[id]; return o ? tx(o.name, o.nz).replace(/`/g,"") : id; }; DORD.by.group = chGrp; }
const SORTS = tp => [["std",tx("По порядку","按学习顺序")],["az",tx("По алфавиту","按拼音")]].concat(CHGR[tp.id] ? [["grp",tx("По группам","按类别")]] : [], DORD.own("t:"+tp.id) ? [["own",tx("Мой порядок","我的顺序")]] : []);
const sortBar = tp => { if(!DORD.setMode || tp.chapters.length < 3) return ""; const m = DORD.mode("t:"+tp.id);
  return `<div class="tw:mt-4 tw:mb-2"><p class="muted small tw:mb-2">${tx("Порядок тем","主题顺序")}</p><div class="tw:flex tw:flex-wrap tw:gap-2">${SORTS(tp).map(([v,n]) => `<button class="btn small ${v===m ? "" : "ghost"}" data-gsort="${v}" aria-pressed="${v===m}">${n}</button>`).join("")}</div>${DORD.rev ? `<button class="btn small ${DORD.rev("t:"+tp.id) ? "" : "ghost"} tw:mt-2" data-gsortr aria-pressed="${DORD.rev("t:"+tp.id)}">${tx("В обратном порядке","倒序")}</button>` : ""}</div>`; };
const ordTopics = () => DORD.sort("root", D.topics.map(x => x.id)).map(id => D.topics.find(x => x.id===id)).filter(Boolean);
const ordChaps = tp => DORD.sort("t:"+tp.id, tp.chapters.filter(c => CHAP[c]));
const ordCats = ch => DORD.sort("c:"+ch.id, ch.cats.filter(k => CAT[k] && !WUHID.has(k)));
const ordBtn = (lvl, nh) => `<button class="gordb" data-gord="${lvl}">${TL().ordB}${nh ? TL().ordHid(nh) : ""}</button>`;
function openOrd(lvl){
  const t = TL(), tp = D.topics.find(x => x.id===G.topic), ch = CHAP[G.ch];
  if(window.SLG && SLG.layout && SLG.layout.on()) return lvl==="root" ? SLG.layout.open("root") : lvl==="topic" ? SLG.layout.open("t:"+tp.id, tp.name) : SLG.layout.open("c:"+ch.id, ch.name);   // преподаватель «Словаря ЛА» настраивает вид студентам
  if(lvl==="root") return DORD.open("root", t.topicsT, "t", D.topics.filter(x => !DORD.th("t:"+x.id)).map(x => ({id:x.id, name:`${TOPIC_EM[x.id]||"📘"} ${nameOf(x)}`})));
  if(lvl==="topic" && tp) return DORD.open("t:"+tp.id, tx(tp.name, tp.nz), "c", tp.chapters.filter(c => CHAP[c] && !DORD.th("c:"+c)).map(c => ({id:c, name:nameOf(CHAP[c])})));
  if(lvl==="ch" && ch) return DORD.open("c:"+ch.id, tx(ch.name, ch.nz), "k", ch.cats.filter(k => CAT[k] && !WUHID.has(k) && !DORD.th("k:"+k)).map(k => ({id:k, name:esc(tx(CAT[k].name, CAT[k].nz))})));
}
const TOPIC_EM = {gym:"🤸", dance:"💃", athl:"🏃", games:"⚽", swim:"🏊", rus:"🗣", mych:"📝", zhb:"🀄"};
// «Зачёты и экзамены» — плитка в «Терминах» для всех, перед «Мои главы»: тренажёры по билетам (открывает tfShow). Не раздел D.topics: терминов и глав в нём нет
const EXAM_ART = `<svg viewBox="0 0 48 48" width="100%" height="100%" fill="none" stroke="var(--accent)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M34 22V9a3 3 0 0 0-3-3H12a3 3 0 0 0-3 3v28a3 3 0 0 0 3 3h9"/><path d="M16 15h11M16 22h8M16 29h4"/><circle cx="33" cy="34" r="9.5" fill="var(--accent)" stroke="none"/><path d="m28.6 34.2 3.1 3.1 5.8-6" stroke="#fff" stroke-width="3"/></svg>`;
const examTile = () => `<button class="gtile" data-gtopic="exam"><span class="gill">${EXAM_ART}</span><b>${tx("Зачёты и экзамены","考查与考试")}</b><small>${tx("ТиМФК · 57 билетов","ТиМФК · 57 道考签")}</small></button>`;
const examView = () => `<button class="gzmtog" data-gtimfk><b>Т</b><span>${tx("ТиМФК · экзамен","ТиМФК · 考试")}<small>${tx("Теория и методика физической культуры: 57 билетов простым языком, примеры, озвучка, тесты. Есть перевод на китайский","体育理论与方法：57 道考题，有例子和测试，中文和俄语可切换（俄语有朗读）")}</small></span>${icon("chev","sm muted")}</button>${zmOwner() && !Zh() ? `<button class="gzmtog" data-gla1><b>Л</b><span>Лёгкая атлетика · зачёт<small>Только у вас: 61 билет за 1 курс, примеры, рисунки, озвучка, тесты</small></span>${icon("chev","sm muted")}</button>` : ""}<p class="muted small">${tx("Билеты составлены по лекциям Г. Н. Пономарёва и учебникам. Если у вас другой преподаватель, сверьте список вопросов.","考签根据 Г. Н. Пономарёв 的讲义和教材编写。如果你的老师不同，请核对考题清单。")}</p>`;
function termsView(){
  const t = TL();
  if(!G.topic){
    const live = ordTopics().filter(tp => !DORD.hid("t:"+tp.id)).map(tp => (tp.id==="mych" ? examTile() : "") + `<button class="gtile" data-gtopic="${tp.id}">${FIG["g-tile-"+tp.id] ? `<span class="gill">${fig("g-tile-"+tp.id)}</span>` : `<span class="gem">${TOPIC_EM[tp.id]||"📘"}</span>`}<b>${DORD.pinned("t:"+tp.id) ? PINI : ""}${nameOf(tp)}</b><small>${t.nTerms(countT(tp))} · ${t.nCh(tp.chapters.length)}</small></button>`).join("");
    const soon = t.soonT.filter(([e,n]) => !D.topics.some(tp => tx(tp.name,tp.nz)===n)).map(([e,n]) => `<div class="gtile soon">${(() => { const id = /Плав|游泳/.test(n) ? "swim" : /атлет|田径/.test(n) ? "athl" : ""; return id && FIG["g-tile-"+id] ? `<span class="gill">${fig("g-tile-"+id)}</span>` : `<span class="gem">${e}</span>`; })()}<b>${esc(n)}</b><small>${t.soon}</small></div>`).join("");
    const zt = zmOwner() && !Zh() ? [["me", zmOn(), "中", "Китайский в терминах", "Перевод, пиньинь и озвучка в карточках обычных терминов"], ["sec", zsOn(), "文", "Разделы с китайским", "«Бытовые фразы» и «Русский для учёбы» в списке Словаря"]].map(([k, on, z, n, s]) => `<button class="gzmtog${on?" on":""}" data-gzm="${k}" aria-pressed="${on}"><b lang="zh">${z}</b><span>${n}<small>${s}</small></span><i>${on?"вкл":"выкл"}</i></button>`).join("") : "";
    if(window.SLOVAR_LA) return SLG.top() + `<div class="gtiles">${live}</div>` + ordBtn("root", D.topics.filter(tp => DORD.hid("t:"+tp.id) && !DORD.th("t:"+tp.id)).length) + SLG.bottom();   // SLG — группы, вход и отчёт (slovar/groups.js)
    return (window.SLED ? SLED.top() : "") + `<div class="gtiles">${live}${live.includes('data-gtopic="exam"') ? "" : examTile()}${soon}</div>` + ordBtn("root", D.topics.filter(tp => DORD.hid("t:"+tp.id) && !DORD.th("t:"+tp.id)).length) + zt + (window.SLED ? SLED.bottom() : "");   // китайский для себя: два переключателя в самом низу, чтобы не мешали
  }
  if(G.topic==="exam") return crumb() + examView();
  const tp = D.topics.find(x => x.id===G.topic); if(!tp){ G.topic = null; return termsView(); }
  if(!G.ch){
    if(tp.my) return crumb() + MYCH.topicHTML();   // «Мои главы»: список глав и кнопки (mych.js)
    if(tp.chapters.length===1){ G.ch = tp.chapters[0]; return termsView(); }
    const chs = ordChaps(tp).filter(c => !DORD.hid("c:"+c)), ob = ordBtn("topic", tp.chapters.filter(c => CHAP[c] && DORD.hid("c:"+c) && !DORD.th("c:"+c)).length);
    const byG = DORD.mode && DORD.mode("t:"+tp.id)==="grp" && CHGR[tp.id]; let g0 = null;
    const head = c => { if(!byG) return ""; const k = DORD.pinned("c:"+c) ? -1 : chGrp(c); if(k===g0) return ""; g0 = k; return `<div class="ggh">${k<0 ? tx("Закреплено","已置顶") : byG[k] ? tx(byG[k][0],byG[k][1]) : tx("Другое","其他")}</div>`; };
    return crumb() + chs.map(c => head(c) + `<button class="gchr" data-gch="${c}"><b>${DORD.pinned("c:"+c) ? PINI : ""}${nameOf(CHAP[c])}</b><small>${t.nTerms(countC(CHAP[c]))}</small>${icon("chev","sm muted")}</button>`).join("") + sortBar(tp) + ob + (preTh(tp), offBox(tp.id));
  }
  const ch = CHAP[G.ch]; if(!ch){ G.ch = null; return termsView(); }
  loadFigs(ch.id);
  const cats = (ch.id==="oru" && D.rules && D.rules.length ? [{id:"rules", name:t.rulesChip, nz:t.rulesChip}] : []).concat(ordCats(ch).filter(k => !DORD.hid("k:"+k)).map(k => CAT[k]).filter(Boolean));
  if(!G.cat || !cats.some(c => c.id===G.cat)) G.cat = (cats.find(c => !c.x && !c.wu) || cats[0] || {}).id;
  const xcats = cats.filter(c => c.x), mcats = cats.filter(c => !c.x || c.id===G.cat);   // подразделы «для специалистов» — только в панели «Все»
  const ci = cats.findIndex(c => c.id===G.cat), cur = cats[ci];
  const grid = LS.get("gymGrid", false);
  let h = `<div class="gcrow">${crumb()}${ch.my ? "" : pinBtn("c:"+ch.id)}<button class="gview" data-gview aria-label="${grid?"☰":"▦"}">${grid?"☰":"▦"}</button></div>` + (ch.full ? `<div class="gfull">${esc(tx(ch.full, ch.fz))}</div>` : "") + (ch.my ? MYCH.chHead(ch.id) : "");
  const bar = `<div class="gchips gbar"><div class="gstrip">${mcats.map(c => `<button class="${c.id===G.cat?"on":""}" data-gcat="${c.id}">${esc(tx(c.name,c.nz))}</button>`).join("")}</div><button class="gallb${G.open?" on":""}" data-gtoggle>${t.allSec} ${G.open?"▴":"▾"}</button></div>`;
  if(cats.length < 2) {}
  else if(G.open){ h += bar; const b = c => `<button class="${c.id===G.cat?"on":""}" data-gcat="${c.id}">${esc(tx(c.name,c.nz))}<small>${c.wu ? "" : c.id==="rules" ? D.rules.length : c.x ? (BYCAT[c.id]||[]).length : nMain(c.id)}</small></button>`;
    h += `<div class="gall">${cats.filter(c => !c.x).map(b).join("")}</div>` + (xcats.length ? `<div class="ggh">${t.extraH}</div><div class="gall">${xcats.map(b).join("")}</div>` : "") + (ch.my ? "" : ordBtn("ch", ch.cats.filter(k => DORD.hid("k:"+k) && !DORD.th("k:"+k)).length)); }
  else h += bar;
  if(G.cat==="rules") return h + rulesView();
  const c = CAT[G.cat]; if(!c) return h;
  if(!G.open && c.id===cats[0].id) h += wuLink(ch.id);   // одна строка в первом разделе вида
  if(c.wu) return h + wuSets(c.wu);
  if(c.tm && D.athlTm && D.athlTm[ch.id]) return h + tmSets(ch.id);
  if(c.id==="la_wu_por" && D.athlWu) h += `<button class="btn wide" data-garule>${tx("Правила разминки","准备活动规则")}</button>`;
  if(c.tip) h += `<div class="gtip"><b>${t.how}</b> ${sth(Zh() ? c.tz||c.tip : c.tip)}</div>`;
  let g = null;
  if(c.x) h += `<div class="gtip">${t.extraCat}</div>`;
  const all0 = BYCAT[c.id]||[], all = all0.filter(it => !DORD.hid("i:"+it.id)), hidI = all0.filter(it => DORD.hid("i:"+it.id) && !DORD.th("i:"+it.id)), ext = c.x ? [] : all.filter(it => it.x && !DORD.pinned("i:"+it.id));
  const gc = `grows${grid?" ggrid":""}`; h += `<div class="${gc}">`;
  const pin1 = all.filter(it => DORD.pinned("i:"+it.id)); if(pin1.length) h += `<div class="ggh">${tx("Закреплено","已置顶")}</div>` + pin1.map(rowHTML).join("") + (all.some(it => !it.g) ? `<div class="ggh">${tx("Остальное","其余")}</div>` : "");
  all.filter(it => (c.x || !it.x) && !DORD.pinned("i:"+it.id)).forEach(it => { if(it.g && it.g!==g){ g = it.g; h += `<div class="ggh">${esc(tx(it.g, it.gz||it.g))}</div>`; } h += rowHTML(it); });
  h += `</div>`;
  if(ext.length) h += `<details class="gext"><summary>${icon("chev","sm")}<span>${t.extraSum(ext.length)}</span></summary><div class="${gc}">${ext.map(rowHTML).join("")}</div></details>`;
  if(hidI.length) h += `<details class="gext ghid"><summary>${icon("chev","sm")}<span>${t.hidH(hidI.length)}</span></summary><p class="muted small">${t.hidTip}</p><div class="${gc}">${hidI.map(rowHTML).join("")}</div></details>`;
  if(!ch.my && window.SLED && SLED.foot) h += SLED.foot(c.id) + (window.SLG && SLG.layout ? SLG.layout.foot(c.id) : "");
  return h + (ch.my ? "" : isOff(ch.id) ? `<p class="goffok">${t.offDone}</p>` : `<button class="btn wide ghost goff" data-goff="${esc(ch.id)}">${t.offSave}</button>`);
}
function mineView(){
  const t = TL(), f = favs(), its = f.map(id => ITEM[id]).filter(Boolean), wf = myWords().filter(w => f.includes(w.id)), ws = myWords();
  const rc = recent().map(id => ITEM[id]).filter(Boolean).slice(0, G.recAll ? 50 : 8);
  its.concat(rc).forEach(it => loadFigs(chOf(it)));
  return (rc.length ? `<h3>${t.recentH}</h3>` + rc.map(rowHTML).join("") + (!G.recAll && recent().length > 8 ? `<button class="btn wide ghost gmore" data-grecall>${t.more}</button>` : "") : "")
    + `<h3>${t.favH}</h3>` + (its.length||wf.length ? wf.map(wordRow).join("") + its.map(rowHTML).join("") + (its.length && !window.SLOVAR_LA ? `<button class="btn wide gfavlearn" data-gfavlearn>${t.favLearn(its.length)}</button>` : "") : `<div class="empty">${t.favNone}</div>`)
    + `<h3>${t.mineH}</h3><div class="gtip">${t.mineTip}</div>` + ws.map(wordRow).join("") + `<button class="btn wide" data-gnew>${t.add}</button>`;
}
const recent = () => { const v = LS.get("gymRecent", []); return Array.isArray(v) ? v : []; };
function openItem(id){
  const it = ITEM[id]; if(!it) return; loadFigs(chOf(it)); if(it.an) loadAnim();
  LS.set("gymRecent", [id, ...recent().filter(x => x!==id)].slice(0, 50));
  pushSheet(itemSheet(id)); centerTerms();
}
// внизу карточки — лента всех терминов подраздела: текущий по центру, соседей видно, листается в стороны
// карточка открыта из другой карточки (по ссылке в описании): слева стрелка «к предыдущей», справа крестик закрывает всё
const backRow = () => { const f = SH.length > 1 && SH[SH.length-2], p = f && ITEM[f.gid]; return p ? `<div class="gbackrow tw:sticky tw:top-0 tw:z-10 tw:mb-2 tw:pr-12"><button data-act="close" class="tw:inline-flex tw:min-h-10 tw:max-w-full tw:items-center tw:gap-1 tw:rounded-full tw:border-0 tw:bg-[var(--card2)] tw:py-1 tw:pr-4 tw:pl-2 tw:text-left tw:text-base tw:text-[var(--ink)]" aria-label="${tx("Назад","返回")}: ${esc(plain(p.t))}">${icon("back")}<span class="tw:truncate">${Zh() ? esc(p.zh||"") : esc(plain(p.t))}</span></button></div>` : ""; };
const itemSheet = id => { const f = () => { if(!ITEM[id]) return closeSheet(); const b = backRow(); openSheet(`<div class="gym gsheet gitem" data-gid="${esc(id)}">${b}${card(ITEM[id], termStrip(id))}</div>`);
  const x = b && document.querySelector("#sheet > .close"); if(x){ x.innerHTML = icon("x"); x.removeAttribute("data-act"); x.setAttribute("aria-label", tx("Закрыть","关闭")); x.onclick = e => { e.stopPropagation(); closeSheet(); }; }
  initCar(); }; f.gid = id; return f; };

/* ---------- рисунок из нескольких кадров: в карточке по одному кадру на всю ширину, листается стрелками и пальцем ---------- */
const FRC = {};   // id рисунка → {fr:[[a,b],…], W, H} — границы кадров (по прозрачным промежуткам)
// кадры карточки: кадры ленты-рисунка (nf) + остальные рисунки статьи (схема и официальный жест) — одной лентой, по одному кадру
// китайский режим: кадр с надписями идёт парой — сначала по-китайски, следующим листом по-русски (it.lz = [[кадр, по-русски, 中文], …] — в каких кадрах есть надписи)
const carZ = it => Zh() && !!it.lz && it.figs.length > 0 && !!(D.figZ && D.figZ[chOf(it)]);
const RUF = {};   // глава → русские рисунки загружены (в FIG лежат под именем «ru:…»)
function loadRu(ch){
  if(RUF[ch]) return; RUF[ch] = "…";
  sfetch(D.figFiles[ch]).then(r => r.ok ? r.json() : null).then(f => { if(!f) throw 0; for(const k in f) if(/^g-/.test(k)) FIG["ru:"+k] = f[k]; RUF[ch] = true; initCar(true); }).catch(() => { RUF[ch] = false; });
}
const carOk = it => it.figs.length > 0 && it.figs.every(f => /^[gc]-/.test(f)) && (it.nf > 1 || it.figs.length > 1 || carZ(it));
const carN = it => (it.nf > 1 ? it.nf : 1) + it.figs.length - 1;
const CARL = {};   // id статьи → [[рисунок, кадр], …]
const carHTML = it => `<div class="gcar" data-gcar="${esc(it.id)}"><div class="gcvw"><button class="gcv" data-gzoom="${esc(it.figs[0])}" data-gtitle="${esc(it.t)}" data-gfr="0" aria-label="+"></button></div>`
  + `<div class="gcn"><button data-gcs="-1" aria-label="‹">‹</button><span class="gcnn">${carN(it) > 1 ? `1 / ${carN(it)}` : ""}</span><button data-gcs="1" aria-label="›">›</button></div></div>`;
function frameCss(fid, i){   // стиль, показывающий i-й кадр ленты: маска/фон нужного размера, сдвинутые к кадру
  const f = FIG[fid], c = FRC[fid]; if(!f || !c) return ""; const [a, b] = c.fr[i], w = b - a, sz = `${(c.W / w * 100).toFixed(3)}% auto`, px = c.W > w ? (a / (c.W - w) * 100).toFixed(3) : 0, pos = `${px}% 0/${sz} no-repeat`;
  // все кадры одной ленты — в одном масштабе (узкий кадр не раздувается, широкий не сжимается сильнее остальных): подписи одного размера
  const geo = `aspect-ratio:${w}/${c.H};width:min(calc(100% * ${(w / c.mw).toFixed(4)}),calc(var(--gch) * ${(w / c.H).toFixed(4)})${f[5] ? `,calc(${f[5]}px * var(--gk) * ${(w / c.H).toFixed(4)})` : ""});`.replace("var(--gch)", f[5] ? "var(--gchf)" : "var(--gch)");   // фигурки: высота по масштабу, не растягиваются
  if(f[3]) return geo + `background:url(${f[0]}) ${pos}`;
  return geo + `-webkit-mask:url(${f[0]}) ${pos};mask:url(${f[0]}) ${pos};background:${f[4] ? `url(${f[4]}) ${pos},` : ""}var(--ink)`;
}
function withFrames(fid, n, cb){
  if(FRC[fid]) return cb(); const f = FIG[fid]; if(!f || f[7]) return cb();
  const img = new Image(); img.onload = () => { const fr = frames(img, n); FRC[fid] = {fr, W: img.naturalWidth, H: img.naturalHeight, mw: Math.max(...fr.map(x => x[1] - x[0]))}; cb(); }; img.src = f[0];
}
function initCar(keep){   // keep — догрузились русские рисунки: остаёмся на том же листе
  const el = document.querySelector("#sheet .gcar"); if(!el) return; const it = ITEM[el.dataset.gcar]; if(!it) return;
  const F0 = FIG[it.figs[0]]; if(F0 && F0[7]){ el.querySelector(".gcv").setAttribute("style", `aspect-ratio:${F0[1]}/${F0[2]};width:min(100%,calc(var(--gch) * ${(F0[1]/F0[2]).toFixed(3)}));` + (F0[3] ? `background:url(${F0[0]}) center/contain no-repeat` : `-webkit-mask:url(${F0[0]}) center/contain no-repeat;mask:url(${F0[0]}) center/contain no-repeat;background:var(--ink)`)); return; }   // полный рисунок ещё едет
  const z = carZ(it), ch = chOf(it), was = keep && CARL[it.id] && CARL[it.id][+(el.dataset.i||0)]; if(z) loadRu(ch);
  // официальные картинки (c-…) из нескольких жестов: кадры — по широким прозрачным промежуткам (0 — определить самим)
  const need = it.figs.map((f, k) => [f, k === 0 && it.nf > 1 ? it.nf : /^c-/.test(f) ? 0 : 1]);
  const f0 = it.figs[0], ru = "ru:"+f0, two = z && FIG[ru] && FIG[f0] && FIG[ru][0] !== FIG[f0][0], all = two ? need.concat([[ru, need[0][1]]]) : need; let left = all.length;
  const pair = (f, i) => two && f===f0 && FRC[ru] && FRC[ru].fr[i] && it.lz.some(x => x[0]===i) ? [[f, i, "中文"], [ru, i, "俄文"]] : [[f, i]];
  const done = () => { if(--left) return; let n = 0; const L = CARL[it.id] = need.flatMap(([f]) => FRC[f] ? FRC[f].fr.flatMap((_, i) => { n++; return pair(f, i).map(x => [x[0], x[1], x[2] || "", n]); }) : []); L.n = n;
    if(document.body.contains(el)) carDraw(el, was ? Math.max(0, L.findIndex(x => x[0]===was[0] && x[1]===was[1])) : 0); };
  all.forEach(([f, n]) => withFrames(f, n, done));
}
function carDraw(el, i){
  const L = CARL[el.dataset.gcar]; if(!L || !L.length) return; const n = L.length; i = (i + n) % n; const [fid, fi, lg, k] = L[i];
  el.dataset.i = i; const v = el.querySelector(".gcv"); v.setAttribute("style", frameCss(fid, fi)); v.dataset.gzoom = fid; v.dataset.gfr = fi;
  el.querySelector(".gcnn").textContent = [L.n > 1 ? `${k} / ${L.n}` : "", lg].filter(Boolean).join(" · "); el.querySelector(".gcn").style.display = n > 1 ? "" : "none";
}
let CSW = null;   // листание кадров пальцем (и чтобы при этом не переключался термин)
document.addEventListener("touchstart", e => { const g = e.target.closest && e.target.closest("#sheet .gcar"); CSW = g && e.touches.length===1 ? {g, x:e.touches[0].clientX, y:e.touches[0].clientY} : null; }, {passive:true});
document.addEventListener("touchend", e => { if(!CSW) return; const t = e.changedTouches[0], dx = t.clientX - CSW.x, dy = t.clientY - CSW.y, g = CSW.g; CSW = null;
  if(Math.abs(dx) < 40 || Math.abs(dy) > Math.abs(dx) * .7) return; carDraw(g, +(g.dataset.i||0) + (dx < 0 ? 1 : -1)); }, {passive:true});

/* ---------- увеличение рисунка: на весь экран, двумя пальцами, кнопками − ＋, двойным касанием ---------- */
function openZoom(ids, title, fr){
  pushSheet(() => {
    const inner = fr !== null && FRC[ids[0]] ? `<i class="gzf" style="${frameCss(ids[0], fr)}"></i>` : ids.map(f => fig(f)).join("");
    openSheet(`<div class="gym gzv"><h2>${sth(title)}</h2><div class="gzbar"><button data-gzz="-1" aria-label="−">−</button><span id="gzpct">100%</span><button data-gzz="1" aria-label="＋">＋</button></div>`
      + `<div class="gzsc" id="gzsc"><div class="gzin" id="gzin">${inner}</div></div><div class="gzhint">${Zh() ? "双指缩放 · 双击放大" : "Увеличить — двумя пальцами или двойным касанием"}</div></div>`);
    zoomInit();
  });
}
let ZM = {z:1};
function zoomSet(z, cx, cy){
  const sc = $("gzsc"), inn = $("gzin"); if(!sc || !inn) return; z = Math.max(1, Math.min(5, z)); const k = z / ZM.z;
  cx = cx != null ? cx : sc.clientWidth / 2; cy = cy != null ? cy : sc.clientHeight / 2; const x = sc.scrollLeft + cx, y = sc.scrollTop + cy;
  ZM.z = z; inn.style.width = (z * 100) + "%"; sc.scrollLeft = x * k - cx; sc.scrollTop = y * k - cy;
  const p = $("gzpct"); if(p) p.textContent = Math.round(z * 100) + "%";
}
function zoomInit(){
  const sc = $("gzsc"); if(!sc) return; ZM = {z:1}; let pin = null, lastTap = 0;
  const pt = (e, r = sc.getBoundingClientRect()) => [(e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top];
  const dist = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  sc.addEventListener("touchstart", e => {
    if(e.touches.length === 2){ pin = {d: dist(e), z: ZM.z}; return; }
    const now = Date.now(); if(now - lastTap < 300){ const r = sc.getBoundingClientRect(); zoomSet(ZM.z > 1.2 ? 1 : 2.5, e.touches[0].clientX - r.left, e.touches[0].clientY - r.top); lastTap = 0; } else lastTap = now;
  }, {passive:true});
  sc.addEventListener("touchmove", e => { if(e.touches.length !== 2 || !pin) return; e.preventDefault(); const [cx, cy] = pt(e); zoomSet(pin.z * dist(e) / pin.d, cx, cy); }, {passive:false});
  sc.addEventListener("touchend", e => { if(e.touches.length < 2) pin = null; }, {passive:true});
}
function termStrip(id){
  const it = ITEM[id], c = CAT[it.c], list = (BYCAT[it.c]||[]).filter(x => (c && c.x) || !x.x || it.x); if(list.length < 2) return "";
  return `<div class="gtstrip"><div class="gts">${list.map(x => `<button class="${x.id===id?"on":""}" data-gnext="${esc(x.id)}">${thumb(x)}<b>${sth(x.t)}</b></button>`).join("")}</div></div>`;
}
function centerTerms(){ setTimeout(() => { const s = document.querySelector("#sheet .gts"), on = s && s.querySelector(".on"); if(on) s.scrollLeft = on.offsetLeft - (s.clientWidth - on.offsetWidth)/2; }, 0); }
let SW = null;
document.addEventListener("touchstart", e => { const g = e.target.closest && e.target.closest("#sheet .gitem"); SW = g && !e.target.closest(".gts,.gcar") && e.touches.length===1 ? {x:e.touches[0].clientX, y:e.touches[0].clientY} : null; }, {passive:true});
document.addEventListener("touchend", e => { if(!SW) return; const t = e.changedTouches[0], dx = t.clientX - SW.x, dy = t.clientY - SW.y; SW = null;
  if(Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * .6) return;
  const s = document.querySelector("#sheet .gts"); if(!s) return; const bs = [...s.querySelectorAll("button")], i = bs.findIndex(b => b.classList.contains("on")), nb = bs[i + (dx < 0 ? 1 : -1)];
  if(nb){ switchItem(nb.dataset.gnext, dx < 0 ? 1 : -1); } }, {passive:true});
function switchItem(id, dir){
  if(!ITEM[id] || !SH.length) return; LS.set("gymRecent", [id, ...recent().filter(x => x!==id)].slice(0, 50));
  SH[SH.length-1] = itemSheet(id); SH[SH.length-1](); $("sheet").scrollTop = 0; centerTerms();
  const c = document.querySelector("#sheet .gcard"); if(c && dir) c.animate([{transform:`translateX(${dir*40}px)`, opacity:.3}, {transform:"none", opacity:1}], {duration:180, easing:"ease-out"});
}
function openMine(id){ const w = myWords().find(x => x.id===id); if(!w) return; pushSheet(() => openSheet(`<div class="gym gsheet gitem">${wordCard(w)}</div>`)); }

/* ---------- правила ---------- */
function rulesView(){
  let h = `<div class="gtip">${TL().rulesTip}</div>`;
  D.rules.forEach((r,i) => {
    h += `<div class="gcard col"><b class="gh4">${i+1}. ${esc(tx(r.h,r.hz))}</b><div class="gd">${esc(tx(r.d,r.dz))}</div>
      ${r.ok.map(t => `<div class="gok"><i>✓</i><span>${sth(t)}</span>${spk(t)}</div>`).join("")}
      ${r.no.map(t => `<div class="gno"><i>✕</i><span>${esc(t)}</span></div>`).join("")}
      <div class="gsrc">${Zh()?TL().book+" "+r.p+" 页":TL().book+" "+r.p}</div></div>`;
  });
  return h;
}

/* ---------- конструктор ---------- */
const ARMW = {"вниз":"вниз","в стороны":"в сто`роны","вперёд":"вперёд","вверх":"вверх","назад":"наза`д","в стороны — кверху":"в сто`роны — кве`рху","вверх наружу":"вверх нару`жу",
  "на пояс":"на по`яс","к плечам":"к плеча`м","за голову":"за го`лову","за спину":"за спи`ну","перед грудью":"пе`ред гру`дью","перед собой":"пе`ред собо`й"};
const ARMZH = {"вниз":"两臂下垂","в стороны":"侧平举","вперёд":"前平举","вверх":"上举","назад":"后举","в стороны — кверху":"侧上举","вверх наружу":"上举外展",
  "на пояс":"叉腰","к плечам":"两手触肩","за голову":"抱头","за спину":"背手","перед грудью":"胸前屈臂","перед собой":"胸前交叠","согн:в стороны":"侧屈臂","согн:вперёд":"前屈臂"};
const ARMPOSE = {"вниз":"down","в стороны":"side","вперёд":"fwd","вверх":"up","назад":"back","в стороны — кверху":"sideUp","вверх наружу":"upOut",
  "на пояс":"hips","к плечам":"shoulders","за голову":"head","за спину":"behind","перед грудью":"chest","перед собой":"front","согн:в стороны":"bentSide","согн:вперёд":"bentFwd"};
const ARMNAME = k => Zh() ? ARMZH[k]||k : (k.startsWith("согн:") ? "руки согнуты "+k.slice(5) : "руки "+k);
const STD = ["на пояс","к плечам","за голову","за спину","перед грудью","перед собой"];
const SIMPLE = {"вниз":["в стороны","вперёд","назад","вверх"],"в стороны":["вниз","вперёд","вверх","назад","в стороны — кверху","вверх наружу"],
  "вперёд":["вниз","в стороны","вверх","вверх наружу"],"вверх":["вниз","в стороны","вперёд","вверх наружу","в стороны — кверху"],"назад":["вниз","в стороны"],
  "в стороны — кверху":["в стороны","вверх"],"вверх наружу":["вверх","в стороны","вперёд"]};
const ru = k => "ру`ки "+ARMW[k];
const putCmd = k => cap(ru(k))+" — ставь!";
const BODYNAME = {stand:["основная стойка","基本站立"],apart:["стойка ноги врозь","开立"],knees:["на коленях","跪立"],lunge:["выпад","弓步"],squat:["присед","蹲"],bend:["наклон","屈体"],
  sit:["сед","坐"],lie:["лёжа","卧"],toe:["нога на носке","脚尖点地"],toes:["на носках","提踵"],legbent:["нога согнута","屈腿"],turn:["поворот туловища","转体"]};
const N = (ru, zh) => ({ru, zh});
const NOTE = {
  std: k => N(`Из «руки ${k}» слово «разогнуть» не говорим — просто новое положение.`, `从“руки ${k}”（${ARMZH[k]}）伸直时不说“разогнуть”，只说新位置。`),
  unbendSame: N("Локти не меняют положения — направление не называем. И не «выпрямить руки».","肘的位置不变——不说方向。也不说“выпрямить руки”。"),
  unbendDir: N("Локти меняют положение — направление называем.","肘的位置改变——要说方向。"),
  arcFwd: N("«Дугами вперёд» не говорим — это обычный путь рук.","不说“дугами вперёд”——这是手臂的常规路线。"),
  simple: N("Простое движение (до 90°) — называем только новое положение, без «поднять» или «развести».","简单动作（不超过90°）——只说新位置，不说“поднять”或“развести”。"),
  bendSame: N("Локти остаются на месте — направление не называем.","肘不动——不说方向。"),
  bendDown: N("Локти поднимаются вперёд — направление называем.","肘向前抬起——要说方向。"),
  circle: N("Круг заканчивается там же, где начался; называем, куда руки начинают движение.","绕环回到起点；说手臂开始运动的方向。"),
  arc: N("Порядок: «дугами» → куда начинаем → «руки» → где заканчиваем.","词序：“дугами” → 开始方向 → “руки” → 结束位置。"),
  ipLast: N("На последний счёт можно сказать просто «и. п.» — исходное положение.","最后一拍可以只说“и. п.”——预备姿势。"),
  ipExtra: N("Уже в исходном положении — этот счёт лишний.","已经在预备姿势了——这一拍是多余的。"),
};
function armOpts(k){
  const r = [];
  if(STD.includes(k)){
    ["вниз","в стороны","вперёд","вверх"].forEach(P => r.push({g:"pos",t:ru(P),to:P,cmd:putCmd(P),note:P==="вниз"?null:NOTE.std(k)}));
    STD.filter(Q => Q!==k).forEach(Q => r.push({g:"pos",t:ru(Q),to:Q,cmd:putCmd(Q)}));
  } else if(k.startsWith("согн:")){
    const d = k.slice(5);
    r.push({g:"bend",t:"разогну`ть ру`ки",to:d,cmd:"Разогну`ть ру`ки!",note:NOTE.unbendSame});
    ["вверх","вперёд","в стороны"].filter(P => P!==d).forEach(P => r.push({g:"bend",t:"разогну`ть ру`ки "+ARMW[P],to:P,cmd:"Разогну`ть ру`ки "+ARMW[P]+"!",note:NOTE.unbendDir}));
  } else {
    (SIMPLE[k]||[]).forEach(P => r.push({g:"pos",t:ru(P),to:P,cmd:putCmd(P), note:(k==="вниз"&&P==="вверх")||(k==="вверх"&&P==="вниз") ? NOTE.arcFwd : NOTE.simple}));
    if(k==="в стороны"||k==="вперёд") r.push({g:"bend",t:"согну`ть ру`ки",to:"согн:"+k,cmd:"Согну`ть ру`ки!",note:NOTE.bendSame});
    if(k==="вниз") r.push({g:"bend",t:"согну`ть ру`ки вперёд",to:"согн:вперёд",cmd:"Согну`ть ру`ки вперёд!",note:NOTE.bendDown});
    STD.forEach(Q => r.push({g:"pos",t:ru(Q),to:Q,cmd:putCmd(Q)}));
    D.moves.arcs.filter(a => a.from.includes(k)).forEach(a => r.push({g:"arc",t:a.t,to:a.to,note:a.t.startsWith("круг")?NOTE.circle:NOTE.arc}));
  }
  return r;
}
const armKey = t => plain(t).replace(/^руки /,"");
function bFig(leg, armK){
  const a = ARMPOSE[armK] || "down", lv = Figure.LEGS[leg].view||0, lying = /^(lie|sit|plank)/.test(leg);
  const code = lying ? `${leg}|${armK==="вниз"?"":a}` : `${leg}|${a}|${lv===0?-30:-62}`;
  return genFig("b:"+code, [code]);
}
/* ---------- конструктор: 5 частей тела в одном счёте ----------
   Порядок в счёте (учебник, с. 12): ноги / всё тело → туловище → руки → голова → кисти, через запятую.
   Ноги и туловище одновременно — «с» + творительный: «выпад вправо с наклоном вперёд».
   Возвраты (с. 69): встать, выпрямиться, опуститься, приставить, обратный поворот; «и. п.» — на любом счёте. */
const NS = (ru, zh) => ru ? {ru, zh} : null;
const bodyNote = t => { const m = D.moves.body.find(x => norm(x.t)===norm(t)); return m && m.note ? NS(m.note, m.nz) : null; };
const bodyCmd = t => { const m = D.moves.body.find(x => norm(x.t)===norm(t)); return m ? m.cmd||"" : ""; };
const LEGM = [   // st — чем становятся ноги; pose — рисунок; side — какая нога (для «приставить»)
  {k:"squat", t:"присе`д", st:"squat", pose:"squat", from:["stand"]},
  {k:"halfSquat", t:"полуприсе`д", st:"squat", pose:"halfSquat", from:["stand","apart"]},
  {k:"lungeR", t:"вы`пад пра`вой", st:"lunge", pose:"lungeR", side:"R", mir:"leg", from:["stand"]},
  {k:"lungeL", t:"вы`пад ле`вой", st:"lunge", pose:"lungeL", side:"L", mir:"leg", from:["stand"], cmd:"Вы`пад ле`вой — приня`ть!", like:"вы`пад пра`вой"},
  {k:"lungeRight", t:"вы`пад впра`во", st:"lunge", pose:"lungeRight", side:"R", mir:"side", from:["stand"]},
  {k:"lungeLeft", t:"вы`пад вле`во", st:"lunge", pose:"lungeLeft", side:"L", mir:"side", from:["stand"], cmd:"Вы`пад вле`во — приня`ть!", like:"вы`пад впра`во"},
  {k:"toeFwd", t:"пра`вую вперёд на носо`к", st:"toe", pose:"toeFwd", side:"R", mir:"leg", from:["stand"]},
  {k:"toeSide", t:"пра`вую в сто`рону на носо`к", st:"toe", pose:"oneSideToe", side:"R", mir:"leg", from:["stand"]},
  {k:"toeBack", t:"пра`вую наза`д на носо`к", st:"toe", pose:"toeBack", side:"R", mir:"leg", from:["stand"]},
  {k:"kick", t:"мах пра`вой вперёд", st:null, pose:"kick", mir:"leg", from:["stand"]},
  {k:"legBent", t:"согну`ть пра`вую", st:"legbent", pose:"legBent", side:"R", mir:"leg", from:["stand"]},
  {k:"toes", t:"подня`ться на носки`", st:"toes", pose:"onToes", from:["stand","apart"]}];
const LEGBACK = {squat:"встать", toes:"опусти`ться", toe:"приста`вить #", legbent:"приста`вить #", lunge:"толчко`м приста`вить #"};
const TORM = {
  bendFwd:{t:"накло`н вперёд", ins:"с накло`ном вперёд", P:{pitch:88}, cmd:"Наклони`ться!", rt:"vy"},
  bendR:{t:"накло`н впра`во", ins:"с накло`ном впра`во", P:{roll:38}, cmd:"Наклони`ться впра`во!", mir:"side", rt:"vy"},
  bendL:{t:"накло`н вле`во", ins:"с накло`ном вле`во", P:{roll:-38}, cmd:"Наклони`ться вле`во!", mir:"side", rt:"vy"},
  halfBend:{t:"полунакло`н вперёд", ins:"с полунакло`ном вперёд", P:{pitch:45}, rt:"vy"},
  bendBack:{t:"накло`н наза`д", ins:"с накло`ном наза`д", P:{pitch:-30}, cmd:"Наклони`ться наза`д!", rt:"vy"},
  turnR:{t:"поворо`т ту`ловища напра`во", ins:"с поворо`том ту`ловища напра`во", P:{yaw:70}, mir:"side", rt:"turn"},
  turnL:{t:"поворо`т ту`ловища нале`во", ins:"с поворо`том ту`ловища нале`во", P:{yaw:-70}, mir:"side", rt:"turn", like:"поворо`т ту`ловища напра`во"}};
const TORBACK = {vy:{t:"вы`прямиться", cmd:"Вы`прямиться!"}, turn:{t:"обра`тный поворо`т ту`ловища"}};
const HEADM = {
  fwd:{t:"накло`н головы` вперёд", P:{pitch:40}}, back:{t:"накло`н головы` наза`д", P:{pitch:-35}},
  right:{t:"накло`н головы` впра`во", P:{roll:30}, mir:"side"}, left:{t:"накло`н головы` вле`во", P:{roll:-30}, mir:"side"},
  turnR:{t:"поворо`т головы` напра`во", P:{yaw:75}, mir:"side", turn:1}, turnL:{t:"поворо`т головы` нале`во", P:{yaw:-75}, mir:"side", turn:1}};
const HANDM = {fist:{t:"ки`сти в кула`к"}, open:{t:"разогну`ть па`льцы"}};
const CH = ["legs","torso","arms","head","hands"];
const NOTE2 = {
  withS: N("Ноги и туловище двигаются одновременно — соединяем через «с»: «выпад вправо с наклоном вперёд».","腿和躯干同时动作——用“с”连接：«выпад вправо с наклоном вперёд»。"),
  order: N("Порядок: сначала ноги и туловище, потом руки, голова, кисти — через запятую.","顺序：先说腿和躯干，再说手臂、头、手腕，用逗号隔开。"),
  head: N("Голову называем всегда: «наклон головы», иначе это наклон туловища.","头一定要说出来：«наклон головы»，否则就是躯干前屈。"),
  turnT: N("Поворот — направо/налево, наклон — вправо/влево.","转体说“направо/налево”，侧屈说“вправо/влево”。")};
const legPoseOf = e => e.lg ? e.lg.pose : e.basePose;
// рисунок состояния: ноги из позы, туловище и голова — поверх
function stFig(e, kickPose){
  const leg = kickPose || legPoseOf(e), L = Figure.LEGS[leg] || Figure.LEGS.stand, lying = /^(lie|sit|plank)/.test(leg);
  const tor = e.torso ? TORM[e.torso].P : (L.torso || null), head = e.head ? HEADM[e.head].P : (L.head || null);
  const arm = lying && e.arms==="вниз" ? undefined : (ARMPOSE[e.arms] || "down");
  let view = L.view||0; const pitch = (tor&&tor.pitch) || (head&&head.pitch), side = (tor&&(tor.roll||tor.yaw)) || (head&&(head.roll||head.yaw));
  if(!lying){ if(pitch && view===0) view = -62; else if(side && view===-90) view = -35; else if(!pitch && !side) view = view===0 ? -30 : -62; }
  const extra = {view}; if(tor) extra.torso = tor; if(head) extra.head = head;
  const key = "s:"+[leg, arm||"", JSON.stringify(tor||{}), JSON.stringify(head||{}), view].join("|");
  if(!FIG[key]){ const cv = Figure.render([Figure.pose(leg, arm, extra)]); FIG[key] = [cv.toDataURL("image/png"), cv.width, cv.height]; }
  return key;
}
function startEx(){
  const Lg = D.builder.legs[G.legs], A = D.builder.arms[G.arms], st = Lg.st;
  const e = {lines:[], cnt:0, hist:[], blockStart:0, blockMir:null, base:"stand", basePose:"stand", lg:null, torso:null, arms:armKey(A.t), head:null, hands:null, fixed:false};
  if(st==="stand"||st==="apart"){ e.base = st; e.basePose = Lg.pose; }
  else if(st==="squat"||st==="lunge") e.lg = {st, pose:Lg.pose, side:/L|Left/.test(Lg.pose)?"L":"R"};
  else if(st==="bend") e.torso = "bendFwd";
  else { e.fixed = st; e.basePose = Lg.pose; e.base = st; }   // сед, лёжа, на коленях — ноги не двигаем
  e.start = {lg:e.lg, torso:e.torso, arms:e.arms, head:null, hands:null};
  G.ex = e;
}
const atStart = e => JSON.stringify([e.lg,e.torso,e.arms,e.head,e.hands])===JSON.stringify([e.start.lg,e.start.torso,e.start.arms,e.start.head,e.start.hands]);
function exOpts(e){
  const o = {legs:[], torso:[], arms:[], head:[], hands:[]};
  if(!e.fixed){
    if(!e.lg){ if(!e.torso) LEGM.filter(m => m.from.includes(e.base)).forEach(m => o.legs.push(Object.assign({}, m, {cmd:m.cmd||bodyCmd(m.t), note:bodyNote(m.like||m.t)}))); }
    else { const bt = LEGBACK[e.lg.st]; if(bt){ const t = bt.replace("#", e.lg.side==="L"?"ле`вую":"пра`вую"); o.legs.push({k:"back", t, back:1, cmd:bodyCmd(bt.replace("#","пра`вую"))}); } }
  }
  const torsoOk = !e.fixed ? (!e.lg || e.lg.st==="lunge" || (e.lg.pose==="halfSquat")) : (e.fixed==="sit"||e.fixed==="knees");
  if(e.torso) o.torso.push(Object.assign({k:"back", back:1}, TORBACK[TORM[e.torso].rt]));
  else if(torsoOk) Object.keys(TORM).filter(k => !e.fixed || /^turn/.test(k)).forEach(k => o.torso.push(Object.assign({k}, TORM[k], {note: TORM[k].like||k==="turnR" ? bodyNote("поворо`т ту`ловища напра`во") : /^bend[RL]/.test(k) ? NOTE2.turnT : null})));
  o.arms = armOpts(e.arms);
  Object.keys(HEADM).filter(k => k!==e.head).forEach(k => o.head.push(Object.assign({k}, HEADM[k], {note:NOTE2.head})));
  if(e.head && HEADM[e.head].turn) o.head.unshift({k:"back", t:"обра`тный поворо`т головы`", back:1});
  o.hands.push(e.hands==="fist" ? {k:"open", t:HANDM.open.t} : {k:"fist", t:HANDM.fist.t});
  return o;
}
// что получится, если выбрать pick = {legs:i, torso:i, arms:i, head:i, hands:i}
function exPreview(e, pick){
  const o = exOpts(e), g = c => pick[c]!==null && pick[c]!==undefined ? o[c][pick[c]] : null;
  const Lm = g("legs"), Tm = g("torso"), Am = g("arms"), Hm = g("head"), Km = g("hands");
  const parts = [], notes = []; let withS = false;
  if(Lm && Tm && !Lm.back && !Tm.back){ parts.push(Lm.t+" "+Tm.ins); withS = true; }
  else { if(Lm) parts.push(Lm.t); if(Tm) parts.push(Tm.t); }
  [Am,Hm,Km].forEach(m => { if(m) parts.push(m.t); });
  const txt = parts.join(", ");
  const n = [Lm,Tm,Am,Hm,Km].filter(Boolean).length, main = Lm || Tm;
  let cmd = "";
  if(n===1) cmd = (Lm||Tm||Am||{}).cmd || "";
  else if(main && !withS){ const c = main.cmd; const rest = parts.slice(1).join(", ");
    cmd = c && !c.includes("—") ? c.replace(/!$/,"")+", "+rest+"!" : cap(txt)+" — приня`ть!"; }
  else if(main) cmd = cap(txt)+" — приня`ть!";
  [Lm,Tm,Am,Hm].forEach(m => { if(m && m.note) notes.push(m.note); });
  if(withS) notes.unshift(NOTE2.withS); if(n>=3) notes.push(NOTE2.order);
  return {txt, cmd, notes, Lm, Tm, Am, Hm, Km, n};
}
function exApply(e, pick){
  const p = exPreview(e, pick); if(!p.n) return null;
  const s = JSON.parse(JSON.stringify(Object.assign({}, e, {hist:[]}))); let kick = null;
  if(p.Lm){ if(p.Lm.back) s.lg = null; else if(p.Lm.st) s.lg = {st:p.Lm.st, pose:p.Lm.pose, side:p.Lm.side||null, k:p.Lm.k}; else kick = p.Lm.pose; }
  if(p.Tm) s.torso = p.Tm.back ? null : p.Tm.k;
  if(p.Am) s.arms = p.Am.to;
  if(p.Hm) s.head = p.Hm.back ? null : p.Hm.k;
  if(p.Km) s.hands = p.Km.k==="fist" ? "fist" : null;
  const mir = [p.Lm,p.Tm,p.Hm].map(m => m && m.mir).find(Boolean); if(mir && s.blockMir!=="leg") s.blockMir = mir;
  return {s, p, kick};
}
function addPick(pick){
  const e = G.ex, r = exApply(e, pick); if(!r) return; exSnap();
  const s = r.s; s.hist = e.hist; s.cnt = e.cnt+1;
  s.lines = e.lines.concat([{n:String(s.cnt), txt:r.p.txt, cmd:r.p.cmd, notes:r.p.notes, fig:stFig(s, r.kick)}]);
  G.ex = s;
}
function exSnap(){ const e = G.ex; e.hist.push(JSON.stringify(Object.assign({}, e, {hist:[]}))); }
function addIp(){
  const e = G.ex; if(!e.cnt) return; exSnap(); const was = atStart(e);
  Object.assign(e, JSON.parse(JSON.stringify(e.start))); e.cnt++;
  e.lines.push({n:String(e.cnt), txt:"и. п.", cmd:"", notes:[was?NOTE.ipExtra:NOTE.ipLast], fig:stFig(e)});
}
const canRepeat = () => { const e = G.ex; return e.cnt>e.blockStart && atStart(e); };
function addRepeat(){
  const e = G.ex; if(!canRepeat()) return; exSnap();
  const n = e.cnt-e.blockStart, a = e.cnt+1, z = e.cnt+n;
  const txt = e.blockMir==="leg" ? "то же с друго`й ноги`" : e.blockMir==="side" ? "то же в другу`ю сто`рону" : "то же";
  e.lines.push({n:a+"–"+z, txt, cmd:"", notes:[], fig:null});
  e.cnt = z; e.blockStart = z; e.blockMir = null;
}
function undo(){ const e = G.ex; if(!e.hist.length) return; const h = e.hist.slice(0,-1), prev = JSON.parse(e.hist[e.hist.length-1]); G.ex = Object.assign(prev, {hist:h}); }
function ipPhrase(){
  const Lg = D.builder.legs[G.legs], A = D.builder.arms[G.arms];
  if(A.none) return {txt:Lg.t, rule:N("Руки вниз — обычное положение, его не называем.","两臂下垂是默认姿势，不用说。")};
  if(Lg.withArms) return {txt:Lg.withArms+", "+A.t, rule:N("Ноги как в основной стойке, но руки другие — говорим просто «стойка» и называем руки.","腿同基本站立、手臂不同时，只说“стойка”，再说手臂。")};
  return {txt:Lg.t+", "+A.t, rule:N("Сначала ноги и туловище, потом через запятую — руки.","先说腿和身体，再用逗号接手臂。")};
}
const ipText = () => { const p = ipPhrase().txt; return p.charAt(0).toLowerCase()+p.slice(1); };
function exerciseText(){
  return ["И. п. — "+plain(ipText())].concat(G.ex.lines.map(l => l.n+" — "+plain(l.txt))).join(";\n") + ".";
}
const note = n => `<div class="gnote">${Zh()?esc(n.zh):sth(n.ru)}</div>`;
const EXAMPLES = [
  {ru:"Руки", zh:"手臂", legs:"Основна`я сто`йка", arms:"ру`ки вниз", steps:[{arms:"руки в стороны"},{arms:"руки вверх"},{arms:"руки в стороны"},"ip"]},
  {ru:"Наклоны", zh:"体侧屈", legs:"Сто`йка но`ги врозь", arms:"ру`ки на по`яс", steps:[{torso:"наклон вправо"},{torso:"выпрямиться"},"rep"]},
  {ru:"Выпады", zh:"弓步", legs:"Основна`я сто`йка", arms:"ру`ки на по`яс", steps:[{legs:"выпад правой"},{legs:"толчком приставить правую"},"rep"]},
  {ru:"Приседы", zh:"蹲", legs:"Основна`я сто`йка", arms:"ру`ки вниз", steps:[{legs:"присед", arms:"руки вперёд"},{legs:"встать", arms:"руки вниз"}]},
  {ru:"Голова", zh:"头部", legs:"Основна`я сто`йка", arms:"ру`ки на по`яс", steps:[{head:"поворот головы направо"},{head:"обратный поворот головы"},"rep"]},
  {ru:"Всё вместе", zh:"组合", legs:"Основна`я сто`йка", arms:"ру`ки вниз", steps:[{legs:"выпад вправо", torso:"наклон вперёд", arms:"руки в стороны"},"ip",{legs:"выпад влево", torso:"наклон вперёд", arms:"руки вверх", head:"наклон головы назад"},"ip"]}];
function runExample(i){
  const x = EXAMPLES[i], B = D.builder; if(!x) return;
  G.legs = Math.max(0, B.legs.findIndex(l => l.t===x.legs)); G.arms = Math.max(0, B.arms.findIndex(a => a.t===x.arms)); startEx();
  x.steps.forEach(st => {
    if(st==="ip") return addIp(); if(st==="rep") return addRepeat();
    const o = exOpts(G.ex), pick = {};
    CH.forEach(c => { if(st[c]){ const i = o[c].findIndex(m => norm(m.t)===norm(st[c])); if(i>=0) pick[c] = i; } });
    addPick(pick); });
  G.ex.hist = [];
}
const lineFig = l => l.fig || null;
function builderView(){
  if(!G.ex || !G.ex.start || G.ex.start.lg===undefined) startEx();
  const e = G.ex, t = TL(), ip = ipText(), ipF = stFig(Object.assign({}, e, e.start));
  const lastF = (() => { for(let i=e.lines.length-1;i>=0;i--){ if(e.lines[i].fig) return e.lines[i].fig; } return ipF; })();
  let h = `<div class="gexm"><small>${t.exStart}</small>${EXAMPLES.map((x,i) => `<button data-gex="${i}">${esc(tx(x.ru,x.zh))}</button>`).join("")}</div>`;
  h += `<div class="gcard col gexc"><div class="gexh"><b>${t.myEx}</b><button class="gplay" data-gplay ${e.lines.length?"":"disabled"}>${G.play?t.stop:t.play}</button></div>
    <div class="gstage" id="gstage">${fig(lastF)}</div>
    <div class="gl2 gip2" id="gl-ip" data-gipopen><span class="gn">И. п.</span><span class="gtx">${sth(ip)}<small>${t.tapIp}</small></span><span class="gmini">${fig(ipF)}</span>${spk("И. п. — "+ip)}<span class="gi">✎</span></div>`;
  e.lines.forEach((l,i) => { const f = lineFig(l);
    h += `<div class="gl2" id="gl-${i}"><span class="gn">${l.n}</span><span class="gtx">${sth(l.txt)}</span><span class="gmini">${f?fig(f):""}</span>${spk(l.n+" — "+l.txt)}${l.notes.length||l.cmd?`<button class="gi" data-ginfo="${i}" aria-label="ⓘ">ⓘ</button>`:`<span class="gi"></span>`}</div>`; });
  if(!e.lines.length) h += `<div class="gsrc">${t.first2}</div>`;
  else h += `<div class="gtools2"><button data-gipnow>↩ ${e.cnt+1} — и. п.</button><button data-grep ${canRepeat()?"":"disabled"}>⇄ ${t.repS}</button><button data-gundo ${e.hist.length?"":"disabled"}>↶ ${t.undoS}</button><button data-gclr>✕ ${t.clrS}</button><button data-gcopy>${icon("share","sm")} ${t.copyS}</button></div>`;
  h += `</div><button class="btn wide gplus" data-gpick>＋ ${t.countN(e.cnt+1)}</button><p class="gsrc">${t.read}</p>`;
  return h;
}
const tile = (attr, i, f, label, on, emj) => `<button class="gpt ${on?"on":""}" ${attr}="${i}"><span>${emj?`<b class="gemj">${emj}</b>`:f?fig(f):""}</span><small>${sth(label)}</small></button>`;
function openPick(){
  const e = G.ex, t = TL(), o = exOpts(e), n = e.cnt+1; G.pk = {};
  const prev = (c, i) => { const r = exApply(e, {[c]:i}); return r ? stFig(r.s, r.kick) : null; };
  const sec = c => o[c].length ? `<div class="ggh">${t.chH[c]}</div><div class="gpg">${o[c].map((m,i) => tile("data-gp", c+":"+i, c==="hands"?null:prev(c,i), m.t, false, c==="hands" ? (m.k==="fist"?"✊":"🖐") : null)).join("")}</div>` : "";
  pushSheet(() => openSheet(`<div class="gym gsheet"><h2>${t.pickT(n)}</h2><p class="muted small">${t.pickHint}</p>
    ${e.cnt||canRepeat() ? `<div class="gquick">${e.cnt?`<button data-gpip>↩ ${n} — и. п.</button>`:""}${canRepeat()?`<button data-gprep>⇄ ${t.rep}</button>`:""}</div>` : ""}
    ${["legs","torso","arms"].map(sec).join("")}
    <details class="gmore2" ${e.head||e.hands?"open":""}><summary>${t.moreCh}</summary>${["head","hands"].map(sec).join("")}</details>
    <div class="gpfoot"><div class="gpprev" id="gpprev"></div><button class="btn wide" id="gpadd" data-gpadd disabled>${t.pickNone}</button></div></div>`));
}
function pickLabel(){
  const e = G.ex, t = TL(), p = exPreview(e, G.pk);
  const btn = $("gpadd"); if(btn){ btn.disabled = !p.n; btn.innerHTML = `<span>${p.n ? sth(t.addN(e.cnt+1, p.txt)) : t.pickNone}</span>`; }
  const pv = $("gpprev"); if(pv){ const r = p.n ? exApply(e, G.pk) : null; pv.innerHTML = r ? fig(stFig(r.s, r.kick)) : ""; }
}
function openIp(){
  const t = TL(), B = D.builder; G.ipk = {l:G.legs, a:G.arms};
  pushSheet(() => openSheet(`<div class="gym gsheet"><h2>${t.ipT}</h2><p class="muted small">${t.ipHint}</p>
    <div class="ggh">${t.bodyH}</div><div class="gpg">${B.legs.map((L,i) => tile("data-gil", i, bFig(L.pose, armKey(B.arms[G.ipk.a].t)), L.t, i===G.ipk.l)).join("")}</div>
    <div class="ggh">${t.armsH}</div><div class="gpg">${B.arms.map((A,i) => tile("data-gia", i, bFig(B.legs[G.ipk.l].pose, armKey(A.t)), A.t, i===G.ipk.a)).join("")}</div>
    <div class="gpfoot"><button class="btn wide" data-gipok>${t.ipOk}</button></div></div>`));
}
function openInfo(i){
  const l = G.ex.lines[i], t = TL(); if(!l) return; const f = lineFig(l);
  pushSheet(() => openSheet(`<div class="gym gsheet"><h2>${esc(l.n)} — ${sth(l.txt)}</h2>${f?`<div class="gstage">${fig(f)}</div>`:""}
    ${l.cmd?`<div class="gsayl"><span>${t.cmd}: «${sth(l.cmd)}»</span>${spk(l.cmd)}</div>`:""}<div class="ggh">${t.infoT}</div>${l.notes.map(note).join("")}</div>`));
}
// показ упражнения по счётам: подсветка строки, большой человечек, в китайском режиме — голос
function playEx(){
  if(G.play){ clearTimeout(G.play); G.play = null; document.querySelectorAll(".gl2.on").forEach(x => x.classList.remove("on")); return render(); }
  const e = G.ex, ip = ipText(), steps = [{id:"gl-ip", f:stFig(Object.assign({}, e, e.start)), say:"И. п. — "+ip}]
    .concat(e.lines.map((l,i) => ({id:"gl-"+i, f:lineFig(l), say:l.n+" — "+l.txt})));
  let k = 0, lastF = steps[0].f;
  const btn = document.querySelector("[data-gplay]"); if(btn) btn.textContent = TL().stop;
  const step = () => {
    document.querySelectorAll(".gl2.on").forEach(x => x.classList.remove("on"));
    if(k >= steps.length){ G.play = null; const b2 = document.querySelector("[data-gplay]"); if(b2) b2.textContent = TL().play; return; }
    const s = steps[k++], el = $(s.id), st = $("gstage"); if(!el || !st){ G.play = null; return; }
    el.classList.add("on"); if(s.f) lastF = s.f; st.innerHTML = fig(lastF); st.classList.remove("pop"); void st.offsetWidth; st.classList.add("pop");
    el.scrollIntoView({block:"nearest", behavior:"smooth"}); speak(s.say);
    G.play = setTimeout(step, Zh() ? 2300 : 1300);
  };
  step();
}

/* ---------- в карточки, ошибка, фазы, без интернета ---------- */
const cardSets = () => { const v = LS.get("cardSets", []); return Array.isArray(v) ? v : []; };
function openToCards(id){
  const t = TL(), ss = cardSets();
  pushSheet(() => openSheet(`<div class="gym gsheet"><h2>${t.toCardsT}</h2>${ss.map(x => `<button class="grw gset" data-gtoset="${esc(x.id)}" data-gid="${esc(id)}"><span class="gth gthem">${emH(x.em, "🗂")}</span><span class="gct"><b>${esc(x.name)}</b><small>${x.refs.length}</small></span></button>`).join("")}
    <button class="btn wide" data-gtoset="" data-gid="${esc(id)}">${t.newSet}</button></div>`));
}
function addToSet(setId, id){
  const t = TL(), all = cardSets(), it = ITEM[id]; let s = all.find(x => x.id===setId);
  if(!s){ const ch = CHAP[chOf(it)]; s = {id:"s" + Date.now().toString(36) + Math.random().toString(36).slice(2,5), name: ch ? ch.name : t.pack, em:"i:bookmark", refs:[], at:Date.now()}; all.push(s); }
  const r = "g:" + id, had = s.refs.includes(r); if(!had) s.refs.push(r); LS.set("cardSets", all);
  toast(had ? t.already(s.name) : t.addedTo(s.name)); history.back();
}
/* рисунок, на котором показывают место ошибки: at = [x, y] в долях от 0 до 1. Длинная лента кадров листается вбок */
function figBox(id, i, at){ const f = FIG[id]; if(!f) return ""; const r = f[1]/f[2];
  return `<div class="tw:my-2 tw:overflow-x-auto"><div data-gpt="${i}" data-f="${esc(id)}" class="tw:relative tw:cursor-crosshair tw:overflow-hidden tw:rounded-xl tw:bg-[var(--card2)]" style="aspect-ratio:${r.toFixed(3)};${r>2 ? "height:170px" : `width:min(100%,${Math.round(300*r)}px)`}">${f[3] ? `<img src="${f[0]}" alt="" draggable="false" class="tw:size-full">` : `<i class="tw:block tw:size-full" style="background:var(--ink);-webkit-mask:url(${f[0]}) center/100% 100% no-repeat;mask:url(${f[0]}) center/100% 100% no-repeat"></i>`}${at ? `<span class="tw:pointer-events-none tw:absolute tw:size-8 tw:-translate-1/2 tw:rounded-full tw:border-4 tw:border-[#e5484d] tw:shadow-md" style="left:${(at[0]*100).toFixed(1)}%;top:${(at[1]*100).toFixed(1)}%"></span>` : ""}</div></div>`; }
const RPW = [["pic","Картинка","图"],["txt","Текст","文字"],["zh","Перевод","翻译"],["snd","Озвучка","发音"]]; let RP = null;
function openReportT(id){
  const t = TL(), it = ITEM[id]; RP = {id, w:[], p:null}; loadFigs(chOf(it));
  pushSheet(() => openSheet(`<div class="gym gsheet"><h2>${t.repT}</h2><p><b>${sth(it.t)}</b></p><p class="tw:mb-1">${tx("Что неверно?","哪里不对？")}</p>
    <div class="pick">${RPW.filter(([k]) => k!=="pic" || it.figs.length || it.an).map(([k, r, z]) => `<button class="${RP.w.includes(k) ? "on" : ""}" aria-pressed="${RP.w.includes(k)}" data-grw="${k}">${tx(r, z)}</button>`).join("")}</div>
    ${RP.w.includes("pic") && it.figs.length ? `<p class="muted tw:mt-3 tw:mb-0">${tx("Нажмите на место, где ошибка (необязательно).","请点一下图上错误的位置（可不选）。")}</p>${it.figs.map((f, i) => figBox(f, i, RP.p && RP.p.f===f ? [RP.p.x, RP.p.y] : null)).join("")}` : ""}
    <div class="form tw:mt-3"><textarea id="grep_t" maxlength="1500" placeholder="${esc(t.repPh)}" aria-label="${tx("Что исправить","说明")}"></textarea></div><div class="btnrow"><button class="btn" data-grepsend="${esc(id)}">${t.repSend}</button></div><p id="grep_m" role="status"></p></div>`));
}
document.addEventListener("click", e => { if(!RP || !$("grep_t") || !e.target.closest) return; const b = e.target.closest("[data-grw]"), p = e.target.closest("[data-gpt]");
  if(b){ const k = b.dataset.grw; RP.w = RP.w.includes(k) ? RP.w.filter(x => x!==k) : [...RP.w, k]; if(!RP.w.includes("pic")) RP.p = null; refreshSheet(); }
  else if(p){ const r = p.getBoundingClientRect(), c = v => Math.round(Math.min(1, Math.max(0, v))*1000)/1000, sc = p.parentElement.scrollLeft, i = p.dataset.gpt; RP.p = {f:p.dataset.f, x:c((e.clientX-r.left)/r.width), y:c((e.clientY-r.top)/r.height)}; refreshSheet(); const q = document.querySelector(`#sheet [data-gpt="${i}"]`); if(q) q.parentElement.scrollLeft = sc; } });
async function sendReportT(id, b){
  const t = TL(), it = ITEM[id], ta = $("grep_t"), m = $("grep_m"); if(!m || !ta || !RP) return;
  const txt = ta.value.trim(); if(!txt && !RP.p){ m.textContent = RP.w.includes("pic") && it.figs.length ? tx("Отметьте место на картинке или напишите пару слов","请在图上标出位置或写几个字") : t.repEmpty; return; }
  m.innerHTML = typeof SPIN!=="undefined" ? SPIN : "…"; if(b) b.disabled = true;
  const w = RP.w.map(k => RPW.find(x => x[0]===k)[1]).join(", "), ch = CHAP[chOf(it)];
  // в общий список ошибок (его видит и преподаватель) и уведомлением автору; хватает одного из двух
  const [a, c] = await Promise.all([window.SLED && SLED.report ? SLED.report(id, {text:txt, w:RP.w, ...(RP.p || {}), zh:Zh() ? 1 : 0}) : false,
    fetch("https://ntfy.sh/", {method:"POST", body:JSON.stringify({topic:`${DATA.notify}-report`, title:`🐞 Словарь · ${ch?ch.name:""} · ${plain(it.t)} · ${state.lang}`,
      message:`${w ? w + "\n" : ""}${txt || "Место отмечено на картинке"}\n\nСтатья ${it.id}: ${plain(it.t)}`, tags:["bug"]})}).then(r => r.ok, () => false)]);
  if(!$("grep_m")) return; if(b) b.disabled = false; if(a || c){ $("grep_m").textContent = t.repOk; $("grep_t").value = ""; RP.p = null; } else $("grep_m").textContent = t.repErr;
}
// по фазам: кадры рисунка-описания по одному, крупно, по кругу. Границы кадров — по пустым промежуткам между ними
const PH = {i:0, fr:null, img:null, timer:null, play:true};
function openPhases(id){
  const it = ITEM[id], f = FIG[it.figs[0]]; if(!f || f[7]) return;
  clearInterval(PH.timer); Object.assign(PH, {i:0, fr:null, play:true});
  pushSheet(() => openSheet(`<div class="gym gsheet gphase"><h2>${sth(it.t)}</h2><canvas id="gphc"></canvas><div class="gphnav"><button data-gphs="-1">‹</button><span id="gphn"></span><button data-gphs="1">›</button><button data-gphp id="gphp">⏸</button></div></div>`));
  PH.ball = null; PH.color = !!f[3]; if(f[4]){ const bi = new Image(); bi.onload = () => { PH.ball = bi; drawPhase(); }; bi.src = f[4]; }
  const img = new Image(); img.onload = () => { PH.img = img; PH.fr = frames(img, it.nf); drawPhase(); clearInterval(PH.timer); PH.timer = setInterval(() => { if(!$("gphc")){ clearInterval(PH.timer); return; } if(PH.play){ PH.i = (PH.i+1) % PH.fr.length; drawPhase(); } }, 1400); };
  img.src = f[0];
}
function frames(img, n){
  const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext("2d"); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height, col = new Array(W).fill(false);
  for(let i = 0; i < W; i++) for(let j = 0; j < H; j++) if(d[(j*W+i)*4+3] > 24){ col[i] = true; break; }
  const gaps = []; let s = -1;
  for(let i = 0; i <= W; i++){ const e = i===W || col[i]; if(!e && s < 0) s = i; if(e && s >= 0){ if(s > 0 && i < W) gaps.push([s, i]); s = -1; } }
  if(!n) n = gaps.filter(g => g[1] - g[0] >= 20).length + 1;
  const cut = gaps.sort((a,b) => (b[1]-b[0]) - (a[1]-a[0])).slice(0, n-1).sort((a,b) => a[0]-b[0]);
  const out = []; let from = 0; cut.forEach(g => { out.push([from, g[0]]); from = g[1]; }); out.push([from, W]);
  return out;
}
function drawPhase(){
  const c = $("gphc"); if(!c || !PH.fr) return; const img = PH.img, H = img.naturalHeight, mw = Math.max(...PH.fr.map(f => f[1]-f[0]));
  const cw = c.clientWidth || 320, dpr = window.devicePixelRatio || 1, k = Math.min(cw / mw, 300 / H), ch = Math.round(H*k);
  c.width = cw*dpr; c.height = ch*dpr; c.style.height = ch + "px";
  const x = c.getContext("2d"); x.scale(dpr, dpr); const [a, b] = PH.fr[PH.i];
  x.drawImage(img, a, 0, b-a, H, (cw - (b-a)*k)/2, 0, (b-a)*k, ch);
  if(!PH.color){ x.globalCompositeOperation = "source-in"; x.fillStyle = getComputedStyle(c).color; x.fillRect(0, 0, cw, ch); }
  if(PH.ball){ x.globalCompositeOperation = "source-over"; x.drawImage(PH.ball, a, 0, b-a, H, (cw - (b-a)*k)/2, 0, (b-a)*k, ch); }
  const n = $("gphn"); if(n) n.textContent = `${PH.i+1} / ${PH.fr.length}`;
}
// глава без интернета: рисунки главы и (у китайских студентов) озвучка всех её терминов попадают в память телефона
const figStaleRu = ch => !!figUrl(ch) && figUrl(ch)!==D.figFiles[ch];   // в китайском режиме нужны оба набора: китайский и русский
async function saveOffline(chId, btn){
  const t = TL(), ch = CHAP[chId]; if(!ch) return;
  const its = D.items.filter(it => chOf(it)===chId), files = new Set();
  if(Zh() && AUD) its.forEach(it => [it.t, ...(it.say||[])].forEach(x => (clipParts(x)||[]).forEach(k => files.add(AUD_BASE + AUD[k]))));
  const list = [...files]; let done = 0, bad = 0; const total = list.length + 1;
  const show = () => { if(btn) btn.textContent = t.offProg(done, total); };
  show();
  try{ const r = figUrl(chId) ? await sfetch(figUrl(chId)) : null; if(r && !r.ok) bad++; if(figStaleRu(chId)){ const q = await sfetch(D.figFiles[chId]); if(!q.ok) bad++; } }catch(e){ bad++; } done++; show();
  let i = 0; const worker = async () => { while(i < list.length){ const u = list[i++]; try{ const r = await fetch(u); if(!r.ok) bad++; }catch(e){ bad++; } done++; show(); } };
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
  if(bad){ toast(t.offErr); if(btn){ btn.textContent = t.offSave; btn.disabled = false; } return; }
  const o = LS.get("gymOff", {}) || {}; o[chId + (Zh()?":zh2":"")] = Date.now(); LS.set("gymOff", o); toast(t.offOk); render();
}
/* раздел целиком без интернета: файлы кладём прямо в память приложения (та же, из которой читает sw.js) */
const OFFC = window.SLOVAR_LA ? "slovar-la-data" : "raspisanie-data", offK = id => "T:" + id + (Zh() ? ":zh" : ""), offGet = () => LS.get("gymOff", {}) || {};
let OFFP = null;   // {id, done, total} — идёт загрузка
function offFiles(tp){
  const chs = tp.chapters.filter(c => CHAP[c]), set = new Set(chs), its = D.items.filter(it => set.has(chOf(it))), fig = new Set(["gym/data.json"]), aud = new Set();
  chs.forEach(c => { const u = figUrl(c); if(!u) return; [u, D.figFiles[c]].forEach(x => { fig.add(x); }); fig.add(thUrl(u)); });
  if(D.animFile && its.some(i => i.an)) fig.add(D.animFile);
  if(Zh() && AUD) its.forEach(it => [it.t, ...(it.say||[])].forEach(x => (clipParts(x)||[]).forEach(k => aud.add(AUD_BASE + AUD[k]))));
  return {fig:[...fig], aud:[...aud]};
}
async function offInfo(tp){   // вес и отпечаток рисунков: поменялись — предложим обновить
  let kb = 4000, h = ""; for(const c of tp.chapters){ const u = figUrl(c); if(!CHAP[c] || !u) continue; const t = await thGet(thUrl(u)), m = t && t["@"]; if(!m) return null; kb += m.kb * (u===D.figFiles[c] ? 1 : 2); h += m.h.slice(0, 4); }
  const f = offFiles(tp); if(D.animFile && f.fig.includes(D.animFile)) kb += 2700; return {mb:Math.round((kb + f.aud.length*17)/1024), sig:h + "." + f.aud.length}; }
const offBox = id => window.caches && !ALLT.find(t => t.id===id && t.my) ? `<div class="tw:mt-6" id="goffb" data-id="${esc(id)}">${offIn(id)}</div>` : "";
function offIn(id){
  const o = offGet()[offK(id)], i = OFFI[offK(id)], btn = (a, s, on) => `<button class="gzmtog" data-gofft="${esc(id)}" ${on ? "" : "disabled"}><b>${icon("download")}</b><span>${a}<small>${s}</small></span></button>`, mb = i ? tx(`около ${i.mb} МБ`, `约 ${i.mb} MB`) : "";
  if(OFFP && OFFP.id===id) return btn(tx("Скачиваем…","正在下载…") + ` ${Math.floor(OFFP.done/OFFP.total*100)}%`, tx("Не закрывайте приложение","请不要关闭应用"));
  if(!o) return btn(tx("Скачать весь раздел","下载整个部分"), [tx("Будет работать без интернета","没有网络也能用"), mb].filter(Boolean).join(" · "), 1);
  return (i && i.sig!==o ? btn(tx("Обновить скачанный раздел","更新已下载的部分"), [tx("В нём появилось новое","内容有更新"), mb].filter(Boolean).join(" · "), 1) : `<p class="goffok">${tx("Раздел скачан и работает без интернета","本部分已下载，没有网络也能用")}</p>`)
    + `<p class="tw:m-0 tw:text-center"><button class="tw:min-h-11 tw:border-0 tw:bg-transparent tw:px-3 tw:text-sm tw:text-[var(--muted)]" data-gofft="${esc(id)}" data-del>${tx("Удалить с телефона","从手机中删除")}</button></p>`; }
const OFFI = {};
async function offDraw(id){ const tp = D.topics.find(t => t.id===id), k = offK(id); if(tp && !OFFI[k]) OFFI[k] = await offInfo(tp); const e = $("goffb"); if(e && e.dataset.id===id) e.innerHTML = offIn(id); }
const offAbs = u => { const x = new URL(u, location.href); return x.origin + x.pathname; };
async function saveTopic(id){
  const tp = D.topics.find(t => t.id===id); if(!tp || OFFP) return; const k = offK(id), upd = !!offGet()[k], f = offFiles(tp), list = [...f.fig, ...f.aud]; OFFP = {id, done:0, total:list.length}; offDraw(id);
  let bad = 0, full = false, i = 0; try{ if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }catch(e){}
  try{ const c = await caches.open(OFFC);
    const one = async () => { while(i < list.length && !full){ const n = i++, u = offAbs(list[n]); try{ if(!(await c.match(u)) || (upd && n < f.fig.length)){ const r = await fetch(u, {cache:"no-cache"}); if(r.status===200) await c.put(u, r); else bad++; } }catch(e){ bad++; if(e && e.name==="QuotaExceededError") full = true; } OFFP.done++; if(!(OFFP.done % 5) || n < f.fig.length) offDraw(id); } };
    await Promise.all([one(), one(), one(), one()]); }catch(e){ bad++; }
  OFFP = null; delete OFFI[k]; const inf = !bad && await offInfo(tp); if(inf){ const o = offGet(); o[k] = inf.sig; LS.set("gymOff", o); }
  toast(inf ? tx("Готово: раздел работает без интернета","完成：没有网络也能用") : full ? tx("На телефоне не хватает места","手机空间不足") : tx("Скачалось не всё. Нажмите ещё раз: продолжим с этого места","没有全部下载，再点一次可以继续")); offDraw(id);
}
async function dropTopic(id){
  const tp = D.topics.find(t => t.id===id); if(!tp || OFFP) return; const o = offGet(), f = offFiles(tp); delete o[offK(id)]; LS.set("gymOff", o);
  const keep = new Set(["gym/data.json", D.animFile]); D.topics.forEach(t => { if(o[offK(t.id)]){ const g = offFiles(t); [...g.fig, ...g.aud].forEach(x => keep.add(x)); } });
  try{ const c = await caches.open(OFFC); await Promise.all([...f.fig, ...f.aud].filter(x => !keep.has(x)).map(x => c.delete(offAbs(x)))); }catch(e){} toast(tx("Удалено с телефона","已从手机中删除")); offDraw(id); }
const isOff = chId => TOPOF[chId] && offGet()[offK(TOPOF[chId].id)] || !!((LS.get("gymOff", {}) || {})[chId + (Zh()?":zh2":"")]);
function phOf(){ const t = TL(), tp = G.tab==="dict" && D.topics.find(x => x.id===G.topic), ch = tp && CHAP[G.ch];
  return ch ? t.searchIn(tx(ch.name, ch.nz)) : tp ? t.searchIn(tx(tp.name, tp.nz)) : t.search; }
/* ---------- конструктор для танцев: экзерсис по счёту ----------
   Каждое движение само раскладывается на счёт по 2 (как на уроке: «1–2 — правую вперёд на носок, закрыть в первую позицию»).
   Термины и определения — учебник, глава «Хореография в спорте» (Батман тандю, Крестом, Плие, Рон де жам, Пор де бра, Препарасьон). */
// схема стоп сверху: танцор смотрит вверх (вперёд — вверх); опорная стопа сплошная, рабочая — там, куда выведена, след — пунктиром
const FOOT = "M0,0 C-5,0 -6.2,-8 -5.6,-15 C-5,-23 -4.2,-30 0,-30 C4.2,-30 6,-23 5.8,-15 C5.4,-8 5,0 0,0Z";
const FPOS = [{r:[3,0,80], l:[-3,0,-80]}, {r:[24,0,80], l:[-24,0,-80]}, {r:[-12,-7,85], l:[12,7,-85], front:"r"}, {l:[12,-7,-85], r:[-12,7,85], front:"l"}, {r:[8,0,0], l:[-8,0,0]}];
function footSvg(o){   // o: {l:позиция из DLEGS, side:"r"|"l", d:"f"|"s"|"b", path:"fsbs"…, rond:"fsb"|"bsf", mask:1 — одноцветная (для картинки в словаре)}
  const P = FPOS[o.l||0], cx = 60, cy = 66, sg = o.side==="l" ? -1 : 1, acc = o.mask ? "currentColor" : "var(--accent)";
  const tgt = d => d==="f" ? [0,-44] : d==="b" ? [0,44] : [sg*(o.l===1 ? 58 : 46), 0];
  const foot = (k, st) => { const [x,y,a] = P[k]; return `<path d="${FOOT}" transform="translate(${cx+x} ${cy+y}) rotate(${a})" ${st}/>`; };
  const work = o.d || o.rond || o.all ? (o.side==="l" ? "l" : "r") : null, sup = work==="r" ? "l" : "r";
  let h = "";
  if(o.bar) h += `<rect x="${o.bar===1 ? cx-56 : cx+50}" y="20" width="6" height="92" rx="3" fill="currentColor" opacity=".35"/>`;   // опора (станок)
  const pts = [...new Set((o.path||o.rond||"").split(""))];
  if(!o.mini) pts.forEach(d => { const [x,y] = tgt(d); h += `<circle cx="${cx+x}" cy="${cy+y}" r="3" fill="currentColor" opacity=".25"/>`;
    if(o.path && o.path.length>1){ const ns = o.path.split("").map((c,i) => c===d ? 2*i+1 : 0).filter(Boolean).join(",");
      h += `<text x="${cx+x+(d==="s"?0:9)}" y="${cy+y+(d==="s"?-8:4)}" font-size="9" font-weight="700" text-anchor="${d==="s"?"middle":"start"}" fill="currentColor" opacity=".55">${ns}</text>`; } });
  if(o.rond){ const a = tgt(o.rond[0]), b = tgt(o.rond[2]), r = 44;
    h += `<path d="M${cx+a[0]},${cy+a[1]} A${r},${r} 0 0 ${(o.rond[0]==="f") === (sg>0) ? 1 : 0} ${cx+b[0]},${cy+b[1]}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 3" opacity=".45"/>`;
    const ax = cx+b[0], ay = cy+b[1], dx = -sg;   // стрелка в конце дуги: куда ведём носок
    h += `<path d="M${ax+dx*7},${ay} L${ax-dx*2},${ay-5} L${ax-dx*2},${ay+5}Z" fill="currentColor" opacity=".7"/>`; }
  const w2 = work || "r", s2 = w2==="r" ? "l" : "r", order = P.front===s2 ? [w2, s2] : [s2, w2];   // передняя (в 5-й позиции) рисуется поверх
  order.forEach(k => { h += k===work && (o.d || o.all) ? foot(k, `fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2.5 2" opacity=".45"`) : foot(k, `fill="currentColor" opacity="${o.mask?1:.8}"`); });
  if(o.all) (o.path||"").split("").forEach(d => { const [x,y] = tgt(d), ang = d==="f" ? 0 : d==="b" ? 180 : sg*90, L = Math.hypot(x,y), ux = x/L, uy = y/L;   // картинка «крестом»: все направления сразу
    h += `<path d="${FOOT}" transform="translate(${cx+x-ux*30} ${cy+y-uy*30}) rotate(${ang})" fill="currentColor" opacity=".55"/>`; });
  if(o.d){ const [x,y] = tgt(o.d), ang = o.d==="f" ? 0 : o.d==="b" ? 180 : sg*90, L = Math.hypot(x,y), ux = x/L, uy = y/L;
    h += `<line x1="${cx+ux*10}" y1="${cy+uy*10}" x2="${cx+x-ux*6}" y2="${cy+y-uy*6}" stroke="${acc}" stroke-width="1.6" stroke-dasharray="3 2.5"/>`;
    h += `<path d="${FOOT}" transform="translate(${cx+x-ux*30+ux*0} ${cy+y-uy*30}) rotate(${ang})" fill="${acc}"/><circle cx="${cx+x}" cy="${cy+y}" r="3.6" fill="${acc}"/>`; }
  return `<svg class="gfs" viewBox="${o.mini ? "6 14 108 104" : "-6 6 132 120"}" aria-hidden="true">${h}</svg>`;
}
const DLEGS = [
  {t:"пе`рвая пози`ция ног", z:"一位脚", cl:"в пе`рвую пози`цию"},
  {t:"втора`я пози`ция ног", z:"二位脚", cl:"во втору`ю пози`цию"},
  {t:"пя`тая пози`ция ног, пра`вая впереди`", z:"五位脚，右脚在前", cl:"в пя`тую пози`цию", five:1},
  {t:"пя`тая пози`ция ног, ле`вая впереди`", z:"五位脚，左脚在前", cl:"в пя`тую пози`цию", five:1},
  {t:"шеста`я пози`ция ног", z:"六位脚（平行）", cl:"в шесту`ю пози`цию"}];
const DARMS = [
  {t:"ру`ки на по`яс", z:"双手叉腰", one:"на по`яс", oz:"叉腰"},
  {t:"ру`ки в подготови`тельной пози`ции", z:"手在预备位", one:"в подготови`тельной пози`ции", oz:"在预备位"},
  {t:"ру`ки во второ`й пози`ции", z:"手在二位", one:"во второ`й пози`ции", oz:"在二位"}];
// у опоры (станка): 1 — левым боком, 2 — правым; рабочая — дальняя от опоры нога
const DBAR = [null, {t:"Сто`я ле`вым бо`ком к опо`ре", z:"左侧对把杆", hand:"ле`вая рука` на опо`ре, пра`вая ", hz:"左手扶把杆，右手", outer:"r"},
  {t:"Сто`я пра`вым бо`ком к опо`ре", z:"右侧对把杆", hand:"пра`вая рука` на опо`ре, ле`вая ", hz:"右手扶把杆，左手", outer:"l"}];
const DTEMPO = [1000, 750, 520];
const DDIR = {f:["вперёд","向前"], s:["в сто`рону","向旁"], b:["наза`д","向后"]};
const DWAY = [   // направления для батманов
  {k:"xf", t:"кресто`м вперёд (ан део`р)", z:"十字形向前（向外）", seq:"fsbs"},
  {k:"xb", t:"кресто`м наза`д (ан деда`н)", z:"十字形向后（向内）", seq:"bsfs"},
  {k:"f", t:"вперёд", z:"向前", seq:"f"}, {k:"s", t:"в сто`рону", z:"向旁", seq:"s"}, {k:"b", t:"наза`д", z:"向后", seq:"b"}];
const DROND = [{k:"out", t:"ан део`р", z:"向外", seq:"fsb"}, {k:"in", t:"ан деда`н", z:"向内", seq:"bsf"}];
const DSIDE = [{k:"r", t:"пра`вой", acc:"пра`вую", z:"右脚"}, {k:"l", t:"ле`вой", acc:"ле`вую", z:"左脚"}];
const DM = [
  {k:"prep", t:"Препарасьо`н", z:"准备动作", n:["Подготовительное движение перед упражнением. Делается на затакт — до счёта «раз».","练习前的准备动作，在弱起拍（“一”之前）完成。"]},
  {k:"demi", t:"Деми` плие`", z:"半蹲", n:["Полуприсед, пятки от пола не отрываем. Колени смотрят в стороны, над носками.","半蹲，脚跟不离地。膝盖朝两侧，对准脚尖。"]},
  {k:"grand", t:"Гран плие`", z:"全蹲", n:["Присед с полным сгибанием ног. Сначала деми плие, потом пятки отрываются (во второй позиции — не отрываются).","完全屈膝的蹲。先半蹲，再抬起脚跟（二位脚时脚跟不离地）。"]},
  {k:"tandu", t:"Батма`н тандю`", z:"擦地", way:DWAY, side:1, how:"на носо`к", n:["Вытянутая нога скользит по полу и выводится на носок, затем возвращается обратно. «Крестом вперёд» (ан деор): вперёд, в сторону, назад, в сторону. «Крестом назад» (ан дедан): назад, в сторону, вперёд, в сторону.","伸直的腿沿地面滑出到脚尖点地，再收回。“十字形向前”（向外）：前、旁、后、旁；“十字形向后”（向内）：后、旁、前、旁。"]},
  {k:"jete", t:"Батма`н тандю` жетэ`", z:"小踢腿", way:DWAY, side:1, how:"бросо`ком", n:["Как батман тандю, но нога бросается невысоко — носок на уровне щиколотки (25°).","和擦地一样，但腿向外踢出，不高——脚尖在脚踝高度（25°）。"]},
  {k:"rond", t:"Рон де жам пар тэр", z:"地面划圈", way:DROND, side:1, n:["Круг ногой, носок касается пола. Ан деор — вперёд, в сторону, назад; ан дедан — наоборот. Нога возвращается через первую позицию.","用脚尖在地面划圈。向外：前、旁、后；向内：相反。腿经过一位收回。"]},
  {k:"grbat", t:"Гран батма`н жетэ`", z:"大踢腿", way:DWAY, side:1, how:"ма`хом", n:["Нога выбрасывается махом на 90° и выше, опускается сдержанно.","腿向上踢到90°以上，放下时要控制。"]},
  {k:"releve", t:"Релевэ`", z:"立起", n:["Подъём на полупальцы.","立到半脚尖。"]},
  {k:"turn", hide:1, t:"Поворо`т", z:"转身", n:["Поворачиваемся к опоре другим боком — упражнение повторяется с другой ноги.","转身换另一侧扶把杆——用另一条腿重复练习。"]},
  {k:"pdb", t:"Пе`рвое пор де бра`", z:"第一组手臂练习", n:["Руки проходят через позиции: первая — третья — вторая — подготовительная.","手臂依次经过：一位—三位—二位—预备位。"]}];
const DMOF = k => DM.find(m => m.k===k);
const cap1 = s => s.charAt(0).toUpperCase()+s.slice(1);
// строки одного движения: [{c:сколько счётов (0 — затакт), t:текст}]
function dLines(b, ip){
  const m = DMOF(b.m), L = DLEGS[ip.l] || DLEGS[0], side = DSIDE.find(s => s.k===b.side) || DSIDE[0];
  const close = (d, i, seq) => {   // в пятой позиции говорим, какой ногой закрываем: спереди или сзади
    if(!L.five) return "закры`ть " + L.cl;
    const back = d==="b" || d==="s" && (seq==="s" || (seq.charAt(0)==="f") === (i===1));
    return "закры`ть " + L.cl + (back ? " сза`ди" : " спе`реди");
  };
  if(b.m==="prep") return [{c:0, t:"ру`ки че`рез пе`рвую пози`цию во втору`ю"}];
  if(b.m==="turn") return [{c:0, t:"поворо`т к опо`ре други`м бо`ком", fs:1}];
  if(b.m==="demi") return [{c:2, t:"деми` плие`", fs:1}, {c:2, t:"вы`прямить но`ги", fs:1}];
  if(b.m==="grand") return [{c:4, t:"гран плие`", fs:1}, {c:4, t:"вы`прямить но`ги", fs:1}];
  if(b.m==="releve") return [{c:2, t:"релевэ` на полупа`льцы", fs:1}, {c:2, t:"опусти`ться", fs:1}];
  if(b.m==="pdb") return ["пе`рвую","тре`тью","втору`ю","подготови`тельную"].map(p => ({c:2, t:"ру`ки в "+p+" пози`цию"}));
  if(b.m==="rond"){ const w = DROND.find(x => x.k===b.way) || DROND[0], s = w.seq;
    return [{c:2, t:side.acc+" "+DDIR[s[0]][0]+" на носо`к", d:s[0], rond:s}, {c:2, t:"носко`м по по`лу "+DDIR[s[1]][0], d:s[1], rond:s}, {c:2, t:"носко`м по по`лу "+DDIR[s[2]][0], d:s[2], rond:s}, {c:2, t:(ip.l===0 ? "" : "че`рез пе`рвую пози`цию ")+close(s[0]==="f"?"b":"f", 0, s[0]), fs:1}]; }
  const w = DWAY.find(x => x.k===b.way) || DWAY[0];
  return w.seq.split("").map((d,i) => ({c:2, t:side.acc+" "+DDIR[d][0]+" "+m.how+", "+close(d, i, w.seq), d, path:w.seq}));
}
function dTitle(b){
  const m = DMOF(b.m), w = (m.way||[]).find(x => x.k===b.way), side = DSIDE.find(s => s.k===b.side);
  return {ru: m.t + (w ? " "+w.t : "") + (m.side && side ? ", "+side.t : ""), zh: m.z + (w ? " · "+w.z : "") + (m.side && side ? " · "+side.z : "")};
}
function dStart(){ const o = G.dz || {}; G.dz = {l:o.l||0, a:o.a||0, bar:o.bar||0, tempo:o.tempo===undefined ? 1 : o.tempo, meter:o.meter||4, blocks:[], hist:[]}; }
// весь экзерсис: строки со счётом, счёт идёт восьмёрками (после 8 снова 1)
function dAll(){
  const z = G.dz; let c = 0; const out = [];
  z.blocks.forEach((b, bi) => {
    const pr = z.blocks[bi-1]; if(pr && pr.m!==b.m && c%8) c += 8 - c%8;   // новое упражнение — с «раз» новой восьмёрки; повтор того же — продолжает счёт
    out.push({head:dTitle(b), bi});
    dLines(b, z).forEach(l => {
      let n; if(!l.c) n = "и"; else { const s = c%8 + 1; n = l.c===1 ? ""+s : s+"–"+(s+l.c-1); c += l.c; }
      out.push(Object.assign({}, l, {n, bi, side:b.side, bar:curBar(bi+1)})); });
  });
  return out;
}
const dIp = () => { const z = G.dz, B = DBAR[z.bar]; return B ? B.t+", "+DLEGS[z.l].t+", "+B.hand+DARMS[z.a].one : cap1(DLEGS[z.l].t)+", "+DARMS[z.a].t; };
const dIpZh = () => { const z = G.dz, B = DBAR[z.bar]; return B ? B.z+"，"+DLEGS[z.l].z+"，"+B.hz+DARMS[z.a].oz : DLEGS[z.l].z+"，"+DARMS[z.a].z; };
function dText(){
  let h = "И. п. — " + plain(dIp()) + ".";
  dAll().forEach(r => { h += r.head ? "\n" + plain(r.head.ru) + ":" : "\n" + (r.n==="и" ? "Затакт" : r.n) + " — " + plain(r.t) + ";"; });
  return h.replace(/;$/, ".");
}
const DEX = [
  {ru:"У опоры: обе ноги", zh:"扶把杆：两条腿", l:0, a:2, bar:1, b:[{m:"tandu", way:"xf", side:"r"},{m:"turn"},{m:"tandu", way:"xf", side:"l"}]},
  {ru:"Плие", zh:"蹲", l:0, a:0, b:[{m:"demi"},{m:"demi"},{m:"grand"}]},
  {ru:"Тандю крестом", zh:"十字形擦地", l:0, a:0, b:[{m:"tandu", way:"xf", side:"r"},{m:"tandu", way:"xb", side:"r"}]},
  {ru:"Урок по порядку", zh:"一节课的顺序", l:0, a:1, b:[{m:"prep"},{m:"demi"},{m:"demi"},{m:"tandu", way:"xf", side:"r"},{m:"jete", way:"xf", side:"r"},{m:"rond", way:"out", side:"r"},{m:"releve"},{m:"grbat", way:"xf", side:"r"},{m:"pdb"}]}];
const dSvg = (r, mini) => { const bar = r.bar===undefined ? curBar() : r.bar; return r.d || r.rond ? footSvg({l:G.dz.l, bar, side:r.side, d:r.d, path:r.path, rond:r.rond, mini}) : r.fs || r.m==="turn" ? footSvg({l:G.dz.l, bar, mini}) : ""; };
function danceView(){
  if(!G.dz) dStart();
  const z = G.dz, t = TL(), rows = dAll();
  let h = `<div class="gexm"><small>${t.exStart}</small>${DEX.map((x,i) => `<button data-gdex="${i}">${esc(tx(x.ru,x.zh))}</button>`).join("")}</div>`;
  h += `<div class="gcard col gexc"><div class="gexh"><b>${t.dMy}</b><button class="gplay" data-gdplay ${z.blocks.length?"":"disabled"}>${G.dplay?t.stop:t.play}</button></div>
    <div class="gdstage" id="gdstage">${footSvg({l:z.l, bar:z.bar})}</div>
    <div class="gdbeat" id="gdbeat">${[1,2,3,4,5,6,7,8].map(i => `<i>${i}</i>`).join("")}</div>
    <div class="gdtm"><span>${t.dTempo}</span>${t.tempos.map((x,i) => chip("data-gdtempo", i, z.tempo===i, x)).join("")}<span class="gsep"></span>${[4,3].map(m => chip("data-gdmeter", m, z.meter===m, m+"/4")).join("")}</div>
    <div class="gl2 gip2" id="gd-ip" data-gdipopen><span class="gn">И. п.</span><span class="gtx">${sth(dIp())}<small>${Zh() ? esc(dIpZh())+" · " : ""}${t.tapIp}</small></span><span class="gmini">${footSvg({l:z.l, bar:z.bar, mini:1})}</span><span class="gi">✎</span></div>`;
  rows.forEach((r, i) => {
    if(r.head) h += `<div class="gdh"><span class="gtx"><b>${sth(r.head.ru)}</b>${Zh()?`<small>${esc(r.head.zh)}</small>`:""}</span><button class="gi" data-gdinfo="${r.bi}" aria-label="ⓘ">ⓘ</button></div>`;
    else h += `<div class="gl2" id="gd-${i}"><span class="gn">${r.n==="и" ? t.dUp : r.n}</span><span class="gtx">${sth(r.t)}</span><span class="gmini">${dSvg(r, 1)}</span>${spk((r.n==="и"?"":r.n+" — ")+r.t)}</div>`;
  });
  if(!z.blocks.length) h += `<div class="gsrc">${t.dFirst}</div>`;
  else h += `<div class="gtools2"><button data-gdother ${dLastSide()?"":"disabled"}>⇄ ${t.dOther}</button><button data-gdundo ${z.hist.length?"":"disabled"}>↶ ${t.undoS}</button><button data-gdclr>✕ ${t.clrS}</button><button data-gdcopy>${icon("share","sm")} ${t.copyS}</button></div>`;
  return h + `</div><button class="btn wide gplus" data-gdpick>＋ ${t.dAdd}</button><p class="gsrc">${t.dRead}</p>`;
}
const curBar = upto => { const z = G.dz; let b = z.bar; z.blocks.slice(0, upto===undefined ? z.blocks.length : upto).forEach(x => { if(x.m==="turn" && b) b = 3 - b; }); return b; };   // после поворота опора с другой стороны
const dLastSide = () => { const b = G.dz.blocks[G.dz.blocks.length-1]; return b && b.side ? b : null; };
const chip = (attr, v, on, label) => `<button class="${on?"on":""}" ${attr}="${v}">${label}</button>`;
function openDPick(){
  if(!G.dpk) G.dpk = {m:"tandu", way:"xf", side:"r"};
  if(DBAR[curBar()]) G.dpk.side = DBAR[curBar()].outer;
  pushSheet(() => { const t = TL(), p = G.dpk, m = DMOF(p.m);
    if(m.way && !m.way.some(w => w.k===p.way)) p.way = m.way[0].k;
    const prev = dLines(p, G.dz).map(l => `<div class="gl2"><span class="gn">${l.c ? "" : t.dUp}</span><span class="gtx">${sth(l.t)}</span><span class="gmini">${dSvg(Object.assign({side:p.side}, l), 1)}</span></div>`).join("");
    return openSheet(`<div class="gym gsheet"><h2>${t.dAdd}</h2>
      <div class="ggh">${t.dWhat}</div><div class="gdch">${DM.filter(x => !x.hide).map(x => chip("data-gdm", x.k, x.k===p.m, `${sth(x.t)}${Zh()?`<small>${esc(x.z)}</small>`:""}`)).join("")}</div>
      ${m.way ? `<div class="ggh">${t.dWay}</div><div class="gdch">${m.way.map(w => chip("data-gdw", w.k, w.k===p.way, `${sth(w.t)}${Zh()?`<small>${esc(w.z)}</small>`:""}`)).join("")}</div>` : ""}
      ${m.side ? `<div class="ggh">${t.dSide}</div><div class="gdch">${DSIDE.map(s => chip("data-gds", s.k, s.k===p.side, `${sth(cap1(s.t))}${Zh()?`<small>${esc(s.z)}</small>`:""}`)).join("")}</div>` : ""}
      <div class="gnote">${Zh() ? esc(m.n[1]) : esc(m.n[0])}</div>
      <div class="gdprev"><div class="ggh">${sth(dTitle(p).ru)}</div>${prev}</div>
      <div class="gpfoot"><button class="btn wide" data-gdadd>${t.dAddBtn}</button></div></div>`); });
}
function openDIp(){
  pushSheet(() => { const t = TL(), z = G.dz;
    return openSheet(`<div class="gym gsheet"><h2>${t.ipT}</h2>
      <div class="ggh">${t.dBar}</div><div class="gdch">${t.bars.map((x,i) => chip("data-gdbar", i, i===z.bar, x)).join("")}</div>
      <div class="ggh">${t.dLegs}</div><div class="gdch">${DLEGS.map((l,i) => chip("data-gdil", i, i===z.l, `${sth(cap1(l.t))}${Zh()?`<small>${esc(l.z)}</small>`:""}`)).join("")}</div>
      <div class="ggh">${t.dArms}</div><div class="gdch">${DARMS.map((a,i) => chip("data-gdia", i, i===z.a, `${sth(cap1(a.t))}${Zh()?`<small>${esc(a.z)}</small>`:""}`)).join("")}</div>
      <div class="gpfoot"><button class="btn wide" data-gdipok>${t.dOk}</button></div></div>`); });
}
function openDInfo(bi){
  const b = G.dz.blocks[bi]; if(!b) return; const m = DMOF(b.m), it = D.items.find(x => plain(x.t)===plain(m.t)) || (m.k==="pdb" ? D.items.find(x => plain(x.t)==="Первое пор де бра") : null);
  pushSheet(() => openSheet(`<div class="gym gsheet"><h2>${sth(dTitle(b).ru)}</h2>${Zh()?`<p class="muted">${esc(dTitle(b).zh)}</p>`:""}<div class="gnote">${Zh()?esc(m.n[1]):esc(m.n[0])}</div>
    ${it ? `<button class="btn wide ghost" data-gopen="${esc(it.id)}">${TL().dTerm}: ${sth(it.t)}</button>` : ""}</div>`));
}
let DAC = null;
function tick(strong, soft){   // щелчок метронома
  try{ DAC = DAC || new (window.AudioContext||window.webkitAudioContext)(); const o = DAC.createOscillator(), g = DAC.createGain(), t0 = DAC.currentTime;
    o.frequency.value = strong ? 1320 : soft ? 660 : 880; g.gain.setValueAtTime(strong ? .35 : soft ? .08 : .2, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .06);
    o.connect(g); g.connect(DAC.destination); o.start(t0); o.stop(t0 + .07); }catch(e){}
}
function dStop(){ clearTimeout(G.dplay); G.dplay = null; document.querySelectorAll(".gl2.on,.gdbeat i.on").forEach(x => x.classList.remove("on")); const b = document.querySelector("[data-gdplay]"); if(b) b.textContent = TL().play; }
// показ под счёт: метроном, номер счёта и подсветка строки; в китайском режиме строка ещё и звучит
function dPlay(){
  if(G.dplay) return dStop();
  const rows = dAll(), beats = []; let k = 0;
  rows.forEach((r, i) => { if(r.head) return; if(!r.c) beats.push({i, n:0, say:r.t, r}); else for(let j=0;j<r.c;j++) beats.push({i, n:parseInt(r.n)+j, say:j ? null : r.n+" — "+r.t, r}); });
  const z = G.dz, ms = DTEMPO[z.tempo] * (Zh() ? 1.3 : 1); let p = 0;
  const btn = document.querySelector("[data-gdplay]"); if(btn) btn.textContent = TL().stop;
  const step = () => {
    if(p >= beats.length) return dStop();
    const s = beats[p++], el = $("gd-"+s.i);
    document.querySelectorAll(".gl2.on,.gdbeat i.on").forEach(x => x.classList.remove("on"));
    if(el){ el.classList.add("on"); el.scrollIntoView({block:"nearest", behavior:"smooth"}); }
    const bt = document.querySelectorAll("#gdbeat i"); if(s.n && bt[s.n-1]) bt[s.n-1].classList.add("on");
    const sg = $("gdstage"); if(sg && s.say){ const v = dSvg(s.r); if(v) sg.innerHTML = v; }
    tick(s.n===1); if(s.say && Zh()) speak(s.say);
    if(s.n && z.meter===3) [1,2].forEach(j => setTimeout(() => { if(G.dplay) tick(false, true); }, ms*j/3));   // 3/4: каждый счёт — такт из трёх долей
    G.dplay = setTimeout(step, s.n ? ms : ms*1.2);
  };
  step();
}
function dClick(d){   // клики танцевального конструктора; true — обработано
  const z = G.dz, snap = () => z.hist.push(JSON.stringify(z.blocks));
  if(d.gbm!==undefined){ dStop(); LS.set("gymBmTopic", d.gbm); render(); return true; }
  if(d.gdplay!==undefined){ dPlay(); return true; }
  if(d.gdpick!==undefined){ dStop(); openDPick(); return true; }
  if(d.gdipopen!==undefined){ dStop(); openDIp(); return true; }
  if(d.gdinfo!==undefined){ openDInfo(+d.gdinfo); return true; }
  if(d.gdm!==undefined){ G.dpk.m = d.gdm; refreshSheet(); return true; }
  if(d.gdw!==undefined){ G.dpk.way = d.gdw; refreshSheet(); return true; }
  if(d.gds!==undefined){ G.dpk.side = d.gds; refreshSheet(); return true; }
  if(d.gdil!==undefined){ z.l = +d.gdil; refreshSheet(); render(); return true; }
  if(d.gdia!==undefined){ z.a = +d.gdia; refreshSheet(); render(); return true; }
  if(d.gdbar!==undefined){ z.bar = +d.gdbar; refreshSheet(); render(); return true; }
  if(d.gdtempo!==undefined){ z.tempo = +d.gdtempo; render(); return true; }
  if(d.gdmeter!==undefined){ z.meter = +d.gdmeter; render(); return true; }
  if(d.gdother!==undefined){ dStop(); const b = dLastSide(); if(b){ snap(); if(z.bar) z.blocks.push({m:"turn"}); z.blocks.push(Object.assign({}, b, {side:b.side==="r"?"l":"r"})); } render(); return true; }
  if(d.gdipok!==undefined){ closeSheet(); render(); return true; }
  if(d.gdadd!==undefined){ const p = G.dpk, m = DMOF(p.m); snap(); z.blocks.push(Object.assign({m:p.m}, m.way ? {way:p.way} : {}, m.side ? {side:p.side} : {})); closeSheet(); render(); return true; }
  if(d.gdundo!==undefined){ dStop(); if(z.hist.length) z.blocks = JSON.parse(z.hist.pop()); render(); return true; }
  if(d.gdclr!==undefined){ dStop(); snap(); z.blocks = []; render(); return true; }
  if(d.gdcopy!==undefined){ copyText(dText(), document.querySelector("[data-gdcopy]")); return true; }
  if(d.gdex!==undefined){ dStop(); const x = DEX[+d.gdex]; if(x){ snap(); z.l = x.l; z.a = x.a; z.bar = x.bar||0; z.blocks = x.b.map(b => Object.assign({}, b)); } render(); return true; }
  return false;
}
/* ---------- конструктор разминки лёгкой атлетики (данные: atletika/warmup.json → D.athlWu) ----------
   порядок всегда: разминочный бег → ОРУ на месте → СБУ в колоннах (от простого к сложному) → галопы и ускорения → специальная часть (перед прыжками/метаниями) */
const AW = () => bmode()==="games" ? D.gamesWu : D.athlWu;   // один конструктор на два набора данных: лёгкая атлетика (atletika/warmup.json) и игры (igry/warmup.json)
const AK = () => bmode()==="games" ? "gamesWu" : "athlWu";
const AO = () => AW().order || ["run","oru","sbu","acc","spec"];   // порядок частей; "run" — минуты бега
const AP = () => AO().filter(k => k!=="run");
const SP = () => AW().sortPart || "sbu";   // часть, которая идёт от простого к сложному
const aAge = () => (AW().ages.find(a => a.k===G.az.age) || AW().ages[0]);
const aTpl = () => (AW().templates.find(x => x.k===G.az.tpl) || AW().templates[0]);
const aLvl = id => { const it = ITEM[id]; return it && it.wu && it.wu.lvl || 1; };
const aInfo = id => (AW().ex||{})[id] || {};
const aPart = id => aInfo(id).part || (ITEM[id] && ITEM[id].wu && ITEM[id].wu.part) || "oru";
const aOkAge = (id, age) => { const a = aInfo(id).ages; return !a || !a.length || a.includes(age); };
const aOkTpl = id => { const x = aInfo(id).tpl; return !x || !x.length || x.includes(G.az.tpl); };   // упражнения с мячом — только для своей игры (в выборе — внизу, «для другой игры»)
function aSave(){ LS.set(AK(), G.az); }
function aStart(){
  const o = LS.get(AK(), null), W = AW(); G.azk = AK();
  G.az = o && o.b && W.templates.some(x => x.k===o.tpl) && W.ages.some(x => x.k===o.age) ? o : {age: (W.ages[1]||W.ages[0]).k, tpl: W.templates[0].k, b:null, hist:[]};
  if(!G.az.b) aDefault(); G.az.hist = [];
}
function aDefault(){   // готовая разминка из warmup.json для выбранного возраста и вида
  const z = G.az, W = AW(); if(!aTplOk(z.tpl)) z.tpl = W.templates.find(x => aTplOk(x.k)).k;
  const df = ((W.defaults||{})[z.age]||{})[z.tpl] || {}, age = aAge();
  z.b = {run: Math.round(((age.run||{}).max || 3))};
  AP().forEach(p => { z.b[p] = (df[p] || (p==="spec" ? aTpl().spec || [] : [])).filter(id => ITEM[id]); });
  if(la()){ if(!aLens(z.age).includes(z.len)) z.len = aLenDef(z.age); z.b = aFit(z.b, z.age, z.tpl, z.len); return; }
  AP().forEach(p => { if(p===SP() || aOrdP(p)) z.b[p] = aSort(z.b[p] || []); });
}
const aTplOk = k => bmode()==="games" || !!((AW().defaults||{})[G.az.age]||{})[k];   // ядро и спортивную ходьбу младшим не дают
const aOrdP = p => bmode()!=="games" && (p==="oru" || p==="sbu" || p==="acc");   // части, где порядок держим сами
const aPlay = () => G.az.age==="1-4" && G.az.play!==false;
const aLast = id => ITEM[id] && ITEM[id].wu && ITEM[id].wu.last ? 1 : 0;
const aPos = id => { const w = ITEM[id] && ITEM[id].wu; return w && w.pos || 0; };   // место в разминке (лёгкая атлетика)
const aSort = ids => ids.slice().sort((a, b) => aLast(a) - aLast(b) || (aPos(a) && aPos(b) ? aPos(a) - aPos(b) : aLvl(a) - aLvl(b)));   // СБУ / упражнения в движении — от простого к сложному, ускорение последним
/* категории внутри части (лёгкая атлетика): «1. Руки и плечи», «2. Голова»…, в колоннах «1. Ходьба»… */
const aGr = id => aPos(id) && (ITEM[id]||{}).g || "", aGn = g => +g[0] || 99;
const aHasGr = p => la() && (p==="oru" || p==="sbu");
const aGroups = p => wuSteps().filter(q => q.p===p && q.ids.some(id => ITEM[id] && aOkAge(id, G.az.age)));   // {g, z, ids} по порядку
const grpBad = p => { const l = (G.az.b[p]||[]).map(id => aGn(aGr(id))); return l.some((n, i) => i && n < l[i-1]); };
function aPut(p, id){   // новое упражнение встаёт в конец своей категории, порядок остальных не трогаем
  const l = G.az.b[p] = G.az.b[p] || [], n = aGn(aGr(id)); if(!aHasGr(p)){ l.push(id); if(p===SP() || aOrdP(p)) G.az.b[p] = aSort(l); return; }
  let k = -1; l.forEach((x, i) => { if(aGn(aGr(x)) <= n) k = i; }); l.splice(k+1, 0, id); }
/* «Другой вариант»: те же категории и то же число упражнений, но другие упражнения; берём только то, что подходит классу и виду и не нарушает правил */
const aWalk = (age, len) => { const w = D.athlWu.walk; return w ? len===10 ? 60 : w.sec[age] || 60 : 0; };
const HKN = ["laob135","laob142","laob138"], HKP = ["lar47","lab189","lar51"], hkOk = L => { const i = L.findIndex(x => HKN.includes(x)); return i < 0 || L.slice(0, i).filter(x => HKP.includes(x)).length > 1; };
/* набор под нужное число минут: бег и ходьба → ОРУ (по одному на главные части тела, потом остальное) → на оставшееся время беговые; к теме урока убираем последним */
function aFit(b0, age, tpl, len, rnd){
  const st = age==="sport", b = {run:b0.run, oru:(b0.oru||[]).slice(), sbu:(b0.sbu||[]).slice(), spec:(b0.spec||[]).slice(), acc:(b0.acc||[]).slice()}; if(!len){ b.run = 10; return b; }
  const lv = (D.athlWu.ages.find(a => a.k===age)||{}), ok = id => ITEM[id] && !ITEM[id].x && wuAgeOk(id, age) && aLvl(id) <= (lv.maxLvl||5) && wuFit(id, tpl), mix = a => rnd ? a.map(x => [Math.random(), x]).sort((x, y) => x[0]-y[0]).map(x => x[1]) : a;
  b.run = (st ? {10:3, 15:4, 20:6, 25:8} : {10:2, 15:3, 20:3, 25:5})[len]; const nO = (st ? {10:5, 15:6, 20:7, 25:8} : {10:6, 15:7, 20:9, 25:10})[len], gn = id => aGn(aGr(id)), PR = [1,5,3,8,6,4,5,3,1,2,8,4,6,5,3], out = [], src = b.oru;
  const pool = mix(wuSteps().filter(q => q.p==="oru").flatMap(q => q.ids).filter(id => ok(id) && !src.includes(id)));
  PR.forEach(g => { if(out.length >= nO) return; const x = src.find(id => gn(id)===g && !out.includes(id)) || pool.find(id => gn(id)===g && !out.includes(id)); if(x) out.push(x); }); b.oru = aSort(out);
  const T = L => L.reduce((a, id) => a + wuSec(id, age), 0), left = len*60 - b.run*60 - aWalk(age, len) - T(b.oru), col = c => c.sbu.concat(c.spec, c.acc), hiN = (lv.sbuN||[0, 9])[1];
  const drop = (p, i) => { const c = Object.assign({}, b, {[p]:b[p].filter((x, j) => j!==i)}); return hkOk(col(c)) ? c : null; };
  for(let k = 0; k < 30 && T(col(b)) > left + 20; k++){ let c = null; const tryP = (p, min) => { for(let i = b[p].length-1; i >= 0 && !c && b[p].length > min; i--) c = drop(p, i); };
    tryP("sbu", 2); if(!c) tryP("spec", 2); if(!c) tryP("acc", 0); if(!c) tryP("sbu", 1); if(!c) tryP("spec", 1); if(!c) break; Object.assign(b, c); }
  const set = (D.athlWu.sets||[]).find(x => x.k===tpl) || {}, who = Object.keys(WAGE).find(k => WAGE[k]===age) || "S", M = set.more && set.more[who] || {}, lead = set[who] && set[who].lead || [], ordS = lead.concat(M.lead||[]);
  const addS = mix(wuSteps().filter(q => q.p==="sbu").flatMap(q => q.ids).filter(ok)), addL = mix(ordS.filter(id => ITEM[id] && wuAgeOk(id, age)));
  for(let k = 0; k < 20; k++){ const room = left - T(col(b)); if(room < 25) break; const fit = id => !col(b).includes(id) && wuSec(id, age) <= room+20, a = b.sbu.length < Math.min(hiN, b.spec.length+1) ? [["sbu",addS],["spec",addL]] : [["spec",addL],["sbu",addS]]; let done = false;
    for(const [p, L] of a){ if(p==="sbu" && b.sbu.length >= hiN) continue; const x = L.find(id => { if(!fit(id)) return false; const c = Object.assign({}, b, {[p]:p==="sbu" ? aSort(b.sbu.concat(id)) : b.spec.concat(id)}); return hkOk(col(c)); }); if(x){ b[p] = p==="sbu" ? aSort(b.sbu.concat(x)) : b.spec.concat(x).sort((u, v) => ordS.indexOf(u)-ordS.indexOf(v)); done = true; break; } }
    if(!done) break; }
  return b;
}
function aRandom(){
  const z = G.az, was = JSON.stringify(z.b), pick = a => a[Math.floor(Math.random()*a.length)], W = AW(), age = aAge(), df = ((W.defaults||{})[z.age]||{})[z.tpl] || {}, set = (W.sets||[]).find(x => x.k===z.tpl) || {}, who = Object.keys(WAGE).find(k => WAGE[k]===z.age) || "S";
  const fits = id => { const T = wuTags(id); return ITEM[id] && !ITEM[id].x && aOkAge(id, z.age) && aLvl(id) <= (age.maxLvl||5) && (!T.length || T[0]==="all" || T.includes(z.tpl)); };
  const pool = {}; ["oru","sbu"].forEach(p => aGroups(p).forEach(q => { pool[p+q.g] = q.ids.filter(fits); }));
  pool.spec = [...new Set((df.spec||[]).concat(set.more && set.more[who] && set.more[who].lead || []))].filter(id => ITEM[id] && aOkAge(id, z.age));
  let best = null; const run = z.b.run;
  for(let i = 0; i < 80; i++){ const b = {run}, used = new Set();
    AP().forEach(p => { const src = (df[p]||[]).filter(id => ITEM[id]); b[p] = p==="acc" ? src : src.map((id, j) => { if(p==="oru" && !j) { used.add(id); return id; }   // первое — всегда простое «руки вверх»
        const c = (pool[p==="spec" ? "spec" : p+aGr(id)] || []).filter(x => !used.has(x) && (x!==id || Math.random() < .3)), x = c.length ? pick(c) : used.has(id) ? ((aGroups(p).find(q => q.g===aGr(id))||{ids:src}).ids.find(y => ITEM[y] && !ITEM[y].x && !used.has(y) && aOkAge(y, z.age)) || null) : id; if(x) used.add(x); return x; }).filter(Boolean);
      if(p!=="acc") b[p] = p==="spec" ? b[p].sort((x, y) => pool.spec.indexOf(x) - pool.spec.indexOf(y)) : aSort(b[p]); });
    z.b = aFit(b, z.age, z.tpl, z.len, 1); const bad = aWarn().length, far = (z.len ? Math.max(0, Math.abs(aAll()/60 - z.len) - 1) : 0) + (JSON.stringify(b)===was ? 9 : 0); if(!best || bad*10+far < best.s) best = {s:bad*10+far, b:z.b}; if(!best.s) break; }
  z.b = best.b;
}
function aWarn(){   // подсказки: что не так в порядке и возрасте
  const z = G.az, age = aAge(), t = TL(), out = [];
  AP().forEach(p => (z.b[p]||[]).forEach(id => { if(aLvl(id) > (age.maxLvl||5)) out.push(t.awHard(sth(ITEM[id].t), tx(age.name, age.nz))); else if(!aOkAge(id, age.k)) out.push(t.awAge(sth(ITEM[id].t), tx(age.name, age.nz))); }));
  const g = bmode()==="games", s = z.b[SP()] || [], srt = aSort(s); if(g ? s.some((id, i) => id!==srt[i]) : grpBad("sbu")) out.push(g ? t.gwOrder : tx("Беговые упражнения идут не от простого к сложному","跑的练习没有由易到难"));
  if(!g){
    if(grpBad("oru")) out.push(tx("ОРУ идут не сверху вниз","一般发展练习没有自上而下")); const cl = (z.b.sbu||[]).concat(z.b.spec||[]), hk = cl.findIndex(id => id==="laob135" || id==="laob142" || id==="laob138");
    if(hk >= 0 && cl.slice(0, hk).filter(id => ["lar47","lab189","lar51"].includes(id)).length < 2) out.push(tx("Высокое поднимание бедра — сложное: добавьте перед ним два подготовительных (низкое бедро, ходьба с высоким бедром или бег одной ногой)","高抬腿较复杂：之前请加两个准备练习（低抬腿跑、高抬腿走或单腿高抬腿跑）"));
    { const l = z.b.oru||[], hd = l.findIndex(id => /^2\./.test(ITEM[id].g||"")); if(hd >= 0 && !l.slice(0, hd).some(id => /^1\./.test(ITEM[id].g||""))) out.push(tx("Голова идёт только после рук и плеч","头部练习要放在手臂和肩之后")); }
    if((z.b.acc||[]).length && !((z.b.oru||[]).length && (z.b.sbu||[]).length)) out.push(tx("Ускорение не делают первым: сначала ОРУ и простые беговые","加速跑不能一开始就做：先做一般发展练习和简单的跑"));
    if(!(z.b.spec||[]).length) out.push(tx("Нет упражнений к теме урока, а они главные","缺少针对课题的练习，而这是重点"));
    if((z.b.oru||[]).length > 3 && !(z.b.oru||[]).some(id => /^[56]\./.test(ITEM[id].g||""))) out.push(tx("В ОРУ нет упражнений для ног, а для легкоатлета они главные","缺少腿部练习，而这对田径最重要")); }
  const [lo, hi] = age[SP()+"N"] || age.sbuN || [0, 99]; if(s.length && s.length > hi) out.push(g ? t.gwMany(hi) : t.awMany(hi));
  if(!z.b.run) out.push(t.awRun);
  return out;
}
const aDose = id => { const x = aInfo(id).dose; return x && (x[G.az.age] || x.all) || (ITEM[id] && ITEM[id].wu && ITEM[id].wu.dose) || ""; };
const aDoseT = id => la() ? doseT(aDose(id)) : aDose(id);
const la = () => bmode()!=="games";   // время и запись есть только у лёгкой атлетики
const aSum = p => p==="run" ? (G.az.b.run||0)*60 : (G.az.b[p]||[]).reduce((a, id) => a + wuSec(id, G.az.age), 0);
const aMv = p => !!(D.athlWu.move && D.athlWu.move[p] && (p==="oru" ? (G.az.b.oru||[]).length : ["sbu","spec","acc"].some(k => (G.az.b[k]||[]).length)));   // перестроение без минут: у каждого класса своё
const aWk = () => G.az.b.run ? aWalk(G.az.age, G.az.len) : 0;   // ходьба по тому же кругу, сразу после бега
const aAll = () => AO().reduce((a, p) => a + aSum(p), 0) + aWk();
function aNorm(z){   // сколько ОРУ на каждую часть тела: ориентир и сколько сейчас в «Составить»; источники — под таблицей
  const N = D.athlWu.norm; if(!N) return ""; const age = z ? z.age : "5-8", my = z && G.tab==="build", g = N.n[age] || [], g2 = N.n.sport, cnt = k => (z.b.oru||[]).filter(id => ((ITEM[id]||{}).g || "")[0]===k).length, rg = q => !q ? "" : q[0]===q[1] ? q[0] : `${q[0]}–${q[1]}`;
  return `<h3>${tx("Сколько упражнений на части тела","各部位练习数量")}</h3><table class="tw:w-full tw:text-base tw:leading-8"><tr class="tw:text-left tw:text-sm tw:text-[var(--muted)]"><th class="tw:font-normal"></th>${my ? `<th class="tw:w-14 tw:font-normal">${tx("у вас","你的")}</th>` : ""}<th class="tw:w-20 tw:font-normal">${my && age==="sport" ? tx("студенты","大学生") : tx("школа","中小学")}</th>${my ? "" : `<th class="tw:w-20 tw:font-normal">${tx("студенты","大学生")}</th>`}</tr>${N.groups.map((q, i) => { const n = my ? cnt(q[0]) : 0, ok = g[i] && n >= g[i][0] && n <= g[i][1]; return `<tr><td>${esc(tx(q[1], q[2]))}</td>${my ? `<td class="${ok ? "" : "tw:font-bold tw:text-[var(--accent)]"}">${n}</td>` : ""}<td>${rg(g[i])}</td>${my ? "" : `<td>${rg(g2[i])}</td>`}</tr>`; }).join("")}</table><ul class="tw:my-3 tw:list-disc tw:space-y-2 tw:pl-5 tw:text-sm tw:leading-5">${(Zh() ? N.z : N.ru).map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
}
/* «Провести»: разминка по шагам с таймером */
let RUNW = null;
function runSteps(){ const z = G.az, S = [], mv = p => { if(aMv(p)) S.push({m:p, s:0}); }; let col = false;
  AO().forEach(p => { if(p==="run"){ if(z.b.run) { S.push({id:"lar3", p, s:z.b.run*60}); if(aWk()) S.push({id:"lar141", p:"walk", s:aWk()}); } return; } if(!(z.b[p]||[]).length) return; if(p==="oru") mv("oru"); else if(!col){ col = true; mv("sbu"); } z.b[p].forEach(id => ITEM[id] && S.push({id, p, s:wuSec(id, z.age)})); }); return S; }
const mmss = s => `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;
function runStop(){ if(!RUNW) return; clearInterval(RUNW.t); if(RUNW.lock) RUNW.lock.release().catch(() => {}); RUNW = null; }
function runGo(i){ const R = RUNW; if(!R) return; R.i = Math.max(0, Math.min(R.S.length, i)); R.left = R.S[R.i] ? R.S[R.i].s : 0; if(!R.S[R.i]) R.on = false; else if(R.S[R.i].m){ R.go = R.on || R.go; R.on = false; } else if(R.go){ R.on = true; R.go = false; } refreshSheet(); $("sheet").scrollTop = 0; }
function runTick(){ const R = RUNW; if(!R) return; if(!SH.length || !document.querySelector("#modal.open")) return runStop(); if(!document.querySelector("[data-wurun]")) return SH.length > R.depth ? null : runStop();   // поверх открыта карточка — время стоит; окно закрыли — выключаемся
  if(!R.on) return; R.left--; if(R.left <= 0){ tick(true); return runGo(R.i+1); } if(R.left <= 3) tick(false, true); const e = document.querySelector("[data-wuleft]"); if(e) e.textContent = mmss(R.left); }
function openRun(){ runStop(); const S = runSteps(); if(!S.length) return; RUNW = {S, i:0, left:S[0].s, on:false, t:setInterval(runTick, 1000), depth:SH.length+1};
  if(navigator.wakeLock) navigator.wakeLock.request("screen").then(l => { if(RUNW) RUNW.lock = l; else l.release(); }).catch(() => {});
  pushSheet(runView); }
function runView(){ const R = RUNW; if(!R) return openSheet(`<div class="gym gsheet"></div>`); const q = R.S[R.i], n = R.S.length, left = R.S.slice(R.i+1).reduce((a, x) => a + x.s, 0) + R.left, B = (a, l, on, big) => `<button data-wuctl="${a}" class="${big ? GAB.replace("tw:bg-[var(--card2)] tw:text-[var(--ink)]", "tw:bg-[var(--accent)] tw:text-[var(--accent-ink,#fff)]")+" tw:min-w-32" : GAB}"${on ? "" : " disabled"}>${l}</button>`;
  if(!q) return openSheet(`<div class="gym gsheet" data-wurun><h2>${tx("Разминка закончена","准备活动结束")}</h2><p>${tx("Можно переходить к теме урока.","可以开始上主要内容了。")}</p>${B("again", tx("С начала","重新开始"), 1)}</div>`);
  const it = q.id && ITEM[q.id], m = q.m && D.athlWu.move[q.m], w = it && WST.find(x => x[0]===q.p), nx = R.S[R.i+1], nm = x => x.m ? esc(tx(D.athlWu.move[x.m].n, D.athlWu.move[x.m].z)) : sth(ITEM[x.id].t); if(it) loadFigs(chOf(it));
  openSheet(`<div class="gym gsheet" data-wurun><div class="tw:pr-12 tw:text-sm tw:text-[var(--muted)]">${R.i+1} / ${n} · ${tx("осталось","还剩")} ≈ ${minT(left)}${w ? ` · ${esc(tx(w[1], w[2]))}` : ""}</div>
    <h2 class="tw:mt-1 tw:mb-0">${it ? sth(it.t) : esc(tx(m.n, m.z))}${it ? spk(it.t) : ""}</h2>
    ${m ? `<p class="tw:my-2 tw:text-base">${tx("Время не идёт. Перестроились — нажмите «Дальше».","不计时。队形变换好后，点“继续”。")}</p>` : `<div class="tw:my-2 tw:flex tw:items-center tw:gap-3"><b data-wuleft class="tw:text-4xl tw:tabular-nums" role="timer">${mmss(R.left)}</b>${it ? `<span class="tw:text-base tw:font-semibold">${esc(q.p==="run" ? tx("спокойный темп","轻松配速") : q.p==="walk" ? tx("тот же круг","同一圈") : aDoseT(q.id))}</span>` : ""}</div>`}
    <div class="tw:mb-3 tw:flex tw:flex-wrap tw:gap-2">${B("prev", gaic("prev"), R.i > 0)}${m ? B("next", tx("Дальше","继续"), 1, 1) : B("play", R.on ? tx("Пауза","暂停") : tx("Старт","开始"), 1, 1)+B("next", gaic("next"), 1)}</div>
    ${it ? (ganOk(it) ? `<div class="tw:[&_[data-ganb]]:hidden">${ganHTML(it)}</div>` : it.figs && it.figs.length ? `<div class="tw:mx-auto tw:max-w-60">${thumb(it)}</div>` : "") + recHTML(q.id) + (q.p==="sbu" || q.p==="spec" && /м(?![а-я])/.test(aDose(q.id)) || q.p==="acc" ? `<p class="tw:my-2 tw:text-sm tw:text-[var(--muted)]">${tx("По прямой, обратно пешком.","沿直线做，走回来。")}</p>` : "") : moveHTML(q.m, G.az.age).replace("<details", "<details open")}
    ${nx ? `<p class="tw:mt-3 tw:text-sm tw:text-[var(--muted)]">${tx("Дальше","下一个")}: ${nm(nx)}</p>` : ""}</div>`); }
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-wuctl]"); if(!b || !RUNW) return; const a = b.dataset.wuctl, R = RUNW;
  if(a==="play"){ R.on = !R.on; tick(true); return refreshSheet(); } if(a==="again") return runGo(0); runGo(R.i + (a==="next" ? 1 : -1)); });
const ACT = "tw:inline-flex tw:h-10 tw:min-w-10 tw:items-center tw:justify-center tw:rounded-xl tw:border-0 tw:bg-[var(--card2)] tw:px-3 tw:text-sm tw:font-semibold tw:text-[var(--ink)] tw:disabled:opacity-30";
const aGrHead = (p, g) => { const q = wuSteps().find(x => x.p===p && x.g===g); return `<div class="tw:mt-3 tw:flex tw:items-center tw:gap-2"><b class="tw:flex-1 tw:text-base">${esc((q ? tx(q.g, q.z) : g).replace(/^\d+\.\s*/, ""))}</b><button class="${ICB}" data-gapick="${p}:${esc(g)}" aria-label="${tx("Добавить упражнение","添加练习")}">${icon("plus","sm")}</button></div>`; };
const ICB = "tw:inline-flex tw:h-11 tw:w-11 tw:items-center tw:justify-center tw:rounded-full tw:border-0 tw:bg-transparent tw:text-[var(--accent)]";
/* строка упражнения: удержать — переставить (общий механизм app.js, .navrow), нажать — «Заменить» и «Убрать», картинка — карточка */
function aRow(id, p, i){
  const it = ITEM[id]; if(!it) return ""; loadFigs(chOf(it)); const L = G.az.b[p]||[], gh = aHasGr(p) ? (aGr(id)!==aGr(L[i-1]) ? aGrHead(p, aGr(id)) : "") : aOrdP(p) && p!=="acc" && it.g && aPos(id) && it.g!==(ITEM[L[i-1]]||{}).g ? `<div class="ggh">${esc(tx(it.g, it.gz||it.g))}</div>` : "";
  const hard = aLvl(id) > (aAge().maxLvl||5) || !aOkAge(id, G.az.age), x = aInfo(id), play = aPlay() && x.game, on = G.asel===p+":"+id;   // младшим — игровой образ и стишок под счёт
  return gh + `<div class="navrow gaw tw:rounded-xl${hard?" warn":""}${on ? " tw:bg-[var(--card2)]" : ""}" data-k="${esc(id)}"><div class="gl2"><span data-gopen="${esc(id)}" class="tw:cursor-pointer">${thumb(it)}</span><span class="gtx" data-gasel="${p}:${esc(id)}" role="button" aria-expanded="${on}"><b>${sth(it.t)}</b><small>${esc(aDoseT(id))}</small>${play ? `<span class="gagame">${esc(tx(x.game, x.gz))}</span>${x.rhyme ? `<span class="garhy">${esc(x.rhyme)}</span>` : ""}` : ""}${la() && wuRec(id) ? recHTML(id) : ""}</span></div>
    ${on ? `<div data-nodrag class="tw:flex tw:items-center tw:gap-2 tw:px-2 tw:pb-3"><button class="${ACT.replace("--card2","--card")} tw:flex-1" data-garep="${p}:${i}">${tx("Заменить","更换")}</button><button class="${ACT.replace("--card2","--card")} tw:flex-1" data-gadel="${p}:${i}">${tx("Убрать","去掉")}</button>${spk(it.t)}</div>` : ""}</div>`;
}
document.addEventListener("navdrop", e => { const p = e.target.dataset.gadrag, z = G.az; if(!p || !z) return; const o = e.detail; if(JSON.stringify(o)===JSON.stringify(z.b[p])) return; aSnap(); z.b[p] = o; aSave(); render(); });
/* каких категорий сейчас нет: одна кнопка, список открывается под ней */
const aMiss = p => { const have = new Set((G.az.b[p]||[]).map(aGr)), l = aGroups(p).filter(q => !have.has(q.g)); if(!l.length) return ""; const on = G.amiss===p; return `<button class="${ACT} tw:mt-3 tw:gap-1.5" data-gamiss="${p}" aria-expanded="${on}">${icon("plus","sm")}${tx("Категория","类别")}</button>${on ? `<div class="tw:mt-2 tw:flex tw:flex-wrap tw:gap-2">${l.map(q => `<button class="${TGC(false)}" data-gapick="${p}:${esc(q.g)}">${esc(tx(q.g, q.z).replace(/^\d+\.\s*/, ""))}</button>`).join("")}</div>` : ""}`; };
/* правила, сколько упражнений на части тела и чек-лист — одним окном: из «Составить» и из словаря */
function openRules(){ pushSheet(() => { const W = D.athlWu, z = G.az && G.azk==="athlWu" ? G.az : null, ck = z && z.chk || {}, c = W.card;
  openSheet(`<div class="gym gsheet"><h2>${tx("Правила разминки","准备活动规则")}</h2><ol class="tw:my-3 tw:list-decimal tw:space-y-3 tw:pl-6 tw:text-base tw:leading-6">${W.rules.map(r => `<li>${esc(tx(r.ru, r.z))}</li>`).join("")}</ol>${aNorm(z)}
    ${c && z && G.tab==="build" ? `<h3>${tx("Проверь себя","自我检查")}</h3><p class="tw:my-1 tw:text-sm tw:text-[var(--muted)]">${esc(c.src)}</p>${c.groups.map((g, gi) => `<div class="ggh">${esc(tx(g.name, g.nz))}</div>` + g.items.map((x, i) => `<label class="gack"><input type="checkbox" data-gachk="${gi}.${i}"${ck[gi+"."+i]?" checked":""}><span>${esc(x)}</span></label>`).join("")).join("")}` : ""}</div>`); }); }
function athlView(){
  const W = AW(), t = TL(); if(!W) return `<div class="gsrc">${t.awNo}</div>`;
  if(!G.az || G.azk!==AK()) aStart();
  if(la()) return athlLA();
  const z = G.az, age = aAge(), parts = W.parts || [];
  const pn = k => { const x = parts.find(p => p.k===k) || {}; return tx(x.name || k, x.nz); };
  let h = `<div class="ggh">${t.awAge0}</div><div class="gdch">${W.ages.map(a => chip("data-gaage", a.k, a.k===z.age, esc(tx(a.name, a.nz)))).join("")}</div>`;
  h += `<div class="ggh">${t.awTpl}</div><div class="gdch">${W.templates.filter(x => aTplOk(x.k)).map(x => chip("data-gatpl", x.k, x.k===z.tpl, esc(tx(x.name, x.nz)))).join("")}</div>`;
  const notes = Zh() ? (age.nz_notes || age.notes || []) : (age.notes || []);
  if(z.age==="1-4" && W.play) h += `<div class="gdch">${chip("data-gaplay", 1, aPlay(), "🎲 "+t.awPlay)}${chip("data-gaplay", 0, !aPlay(), t.awPlain)}</div>` + (aPlay() ? `<div class="gnote gawn">${esc(tx(W.play.ru, W.play.z))}</div>` : "");
  if(notes.length) h += `<div class="gnote gawn">${notes.map(esc).join("<br>")}</div>`;
  h += `<div class="gcard col gexc"><div class="gexh"><b>${t.awMy}</b><small class="muted">${esc(la() ? tx("вся разминка", "全部") + " ≈ " + minT(aAll()) : age.total||"")}</small></div>`;
  if(la()) h += `<button class="btn wide" data-garunw>${tx("Провести с таймером","用计时器带操")}</button><div class="tw:my-2 tw:flex tw:flex-wrap tw:gap-2"><button class="${ACT} tw:flex-1" data-garnd>${tx("Другой вариант","换一套")}</button><button class="${ACT} tw:flex-1" data-garule>${tx("Правила","规则")}</button></div>`;
  if(la()){ const col = Math.round(["sbu","spec","acc"].reduce((a, p) => a + aSum(p), 0)/60); if(z.age!=="1-4" && col < 6) h += `<p class="tw:my-2 tw:text-sm tw:leading-5 tw:text-[var(--muted)]">${tx(`Беговые упражнения занимают около ${col} мин, а нужно 6–8. Можно добавить ещё.`,`跑的练习约${col}分钟，应为6–8分钟，可以再加。`)}</p>`; }
  const rmin = age.run || {};
  let n = 0;
  AO().forEach(p => {
    if(p==="run"){ h += `<div class="gdh"><span class="gtx"><b>${++n}. ${esc(pn("run"))}</b></span></div><div class="gl2"><span class="gn">⏱</span><span class="gtx">${t.awRunT(z.b.run)}<small>${t.awRunHint(rmin.min, rmin.max)}</small></span><button class="gi" data-garun="-1">−</button><button class="gi" data-garun="1">＋</button></div>`; return; }
    if(bmode()==="games" && p==="spec" && !(z.b.spec||[]).length && !(aTpl().spec||[]).length) return;
    z.b[p] = z.b[p] || [];
    if(la() && (p==="oru" || p==="sbu") && aMv(p)) h += moveHTML(p);
    h += `<div class="gdh"><span class="gtx"><b>${++n}. ${esc(pn(p))}${la() && z.b[p].length ? ` · ≈ ${minT(aSum(p))}` : ""}</b>${p===SP() ? `<small>${t.awSbuHint}</small>` : ""}</span>${aHasGr(p) ? "" : `<button class="gi" data-gapick="${p}" aria-label="＋">＋</button>`}</div>`;
    h += z.b[p].length ? `<div data-gadrag="${p}">${z.b[p].map((id, i) => aRow(id, p, i)).join("")}</div>` : `<div class="gsrc">${p==="acc" && bmode()!=="games" ? tx("Для этого урока не нужно","这节课不需要") : t.awEmpty}</div>`;
    if(aHasGr(p)) h += aMiss(p);
  });
  const w = aWarn();
  if(la()) h += w.length ? `<div class="gnote gawn"><b>${tx("Проверьте","请检查")}</b><br>${w.join("<br>")}${grpBad("oru") || grpBad("sbu") ? `<div class="tw:mt-2"><button class="${ACT}" data-gasort>${tx("Расставить по порядку","按顺序排好")}</button></div>` : ""}</div>` : `<div class="gnote gawn">${t.awOk}</div>`;
  else h += w.length ? `<div class="gnote gawn">⚠️ ${w.join("<br>⚠️ ")}</div>` : `<div class="gnote gawn">✓ ${bmode()==="games" ? t.gwOk : t.awOk}</div>`;
  h += `<div class="gtools2">${z.hist.length ? `<button data-gaundo>${tx("Отменить последнее","撤销上一步")}</button>` : ""}${la() ? "" : `<button data-gadef>${tx("Вернуть готовую разминку","恢复现成的准备活动")}</button>`}<button data-gaclr>${tx("Убрать все упражнения","清空所有练习")}</button><button data-gacopy>${icon("share","sm")} ${t.copyS}</button></div></div>`;
  if(W.card && !la()){ const c = W.card, ck = z.chk || {}; let n = 0, k = 0;   // чек-лист «проверь себя» по экспресс-карте курса
    const gs = c.groups.map((g, gi) => `<div class="ggh">${esc(tx(g.name, g.nz))}</div>` + g.items.map((x, i) => { const key = gi+"."+i, on = !!ck[key]; n++; if(on) k++; return `<label class="gack"><input type="checkbox" data-gachk="${key}"${on?" checked":""}><span>${esc(x)}</span></label>`; }).join("")).join("");
    h += `<details class="gpast"><summary>${icon("chev","sm")}<span>✅ ${t.awCard} · ${k}/${n}</span></summary><div class="gnote gawn">${esc(c.src)}</div>${gs}</details>`; }
  if(!la() && W.rules && W.rules.length) h += `<details class="gpast"><summary>${icon("chev","sm")}<span>${t.awRules}</span></summary>${W.rules.map(r => `<div class="gnote gawn">${esc(tx(r.ru, r.z))}</div>`).join("")}</details>`;
  return h + `<p class="gsrc">${esc(W.src||"")}</p>`;
}
/* «Составить» для лёгкой атлетики. Сверху — что за разминка и «Провести»; настройки, правила, копирование открываются отдельно */
function athlLA(){
  const W = AW(), z = G.az, age = aAge(), t = TL(), tpl = aTpl(), set = !!G.aset, more = !!G.amore, w = aWarn(), lab = s => `<div class="tw:mt-3 tw:mb-1.5 tw:text-sm tw:text-[var(--muted)]">${s}</div>`, chips = (a, L) => `<div class="tw:flex tw:flex-wrap tw:gap-1.5">${L.map(([v, on, n]) => `<button ${a}="${v}" aria-pressed="${on}" class="${TGC(on)}">${n}</button>`).join("")}</div>`;
  const okLen = z.len===0 || z.len && Math.abs(aAll()/60 - z.len) < 2;
  let h = wuBox(`<button data-gaset aria-expanded="${set}" class="tw:flex tw:min-h-11 tw:w-full tw:items-center tw:gap-2 tw:border-0 tw:bg-transparent tw:p-0 tw:text-left tw:text-[var(--ink)]"><span class="tw:flex-1"><b class="tw:block tw:text-lg tw:leading-6">${esc(tx(tpl.name, tpl.nz))}</b><span class="tw:text-sm tw:text-[var(--muted)]">${esc(tx(age.name, age.nz))} · ≈ ${minT(aAll())}</span></span><span class="tw:text-sm tw:font-semibold tw:text-[var(--accent)]">${set ? tx("Готово","完成") : tx("Изменить","修改")}</span></button>
    ${set ? lab(tx("Класс","年级")) + chips("data-gaage", W.ages.map(a => [a.k, a.k===z.age, esc(tx(a.name, a.nz))])) + lab(tx("Сколько минут","多少分钟")) + chips("data-galen", aLens(z.age).map(n => [n, n===z.len && okLen, lenN(n)])) + `<p class="tw:mt-1.5 tw:mb-0 tw:text-sm tw:leading-5 tw:text-[var(--muted)]">${tx("На одночасовое занятие 7–10 мин, на двухчасовое 10–25. Перестроения сюда не входят.","一学时的课7–10分钟，两学时10–25分钟。不含变换队形的时间。")}</p>` + lab(tx("Тема урока","课题")) + chips("data-gatpl", W.templates.filter(x => aTplOk(x.k)).map(x => [x.k, x.k===z.tpl, esc(tx(x.name, x.nz))])) + (z.age==="1-4" && W.play ? lab(tx("Названия упражнений","练习名称")) + chips("data-gaplay", [[1, aPlay(), tx("Игровые","游戏化")], [0, !aPlay(), tx("Обычные","普通")]]) : "") : `<button class="btn wide tw:mt-3" data-garunw>${tx("Провести с таймером","用计时器带操")}</button>
    <div class="tw:mt-2 tw:flex tw:gap-2"><button class="${ACT} tw:flex-auto tw:whitespace-nowrap" data-garnd>${tx("Другой вариант","换一套")}</button>${z.hist.length ? `<button class="${ACT} tw:flex-auto" data-gaundo>${tx("Отменить","撤销")}</button>` : ""}<button class="${ACT}" data-gamore aria-expanded="${more}">${tx("Ещё","更多")}</button></div>
    ${more ? `<div class="tw:mt-2 tw:flex tw:flex-wrap tw:gap-2"><button class="${ACT}" data-gacopy>${tx("Скопировать в конспект","复制到教案")}</button><button class="${ACT}" data-garule>${tx("Правила","规则")}</button><button class="${ACT}" data-gaclr>${tx("Начать с пустого","从空白开始")}</button></div>` : ""}`}`);
  if(w.length) h += wuBox(`<b>${tx("Проверьте","请检查")}</b><ul class="tw:my-1.5 tw:list-disc tw:space-y-1 tw:pl-5 tw:text-sm tw:leading-5">${w.map(x => `<li>${x}</li>`).join("")}</ul>${grpBad("oru") || grpBad("sbu") ? `<button class="${ACT}" data-gasort>${tx("Расставить по порядку","按顺序排好")}</button>` : ""}`);
  const H = (n, name, s) => `<div class="tw:mt-5 tw:flex tw:items-baseline tw:gap-2"><b class="tw:flex-1 tw:text-lg tw:leading-6 tw:text-[var(--accent)]">${n}. ${name}</b>${s ? `<span class="tw:text-sm tw:text-[var(--muted)]">≈ ${minT(s)}</span>` : ""}</div>`, WN = k => { const x = WST.find(y => y[0]===k); return esc(tx(x[1], x[2])); };
  const fix = (id, sub, on, tail) => `<div class="gl2"><span data-gopen="${id}" class="tw:cursor-pointer">${(loadFigs(chOf(ITEM[id])), thumb(ITEM[id]))}</span><span class="gtx"><b>${sth(ITEM[id].t)}</b><small>${sub}</small></span>${tail||""}</div>`;
  const list = p => { const L = z.b[p] = z.b[p] || []; return `<div data-gadrag="${p}">${L.map((id, i) => aRow(id, p, i)).join("")}</div>`; }, sub = p => `<div class="tw:mt-3 tw:flex tw:items-center tw:gap-2"><b class="tw:flex-1 tw:text-base">${WN(p)}</b><button class="${ICB}" data-gapick="${p}" aria-label="${tx("Добавить упражнение","添加练习")}">${icon("plus","sm")}</button></div>`;
  h += `<p class="tw:my-2 tw:text-sm tw:leading-5 tw:text-[var(--muted)]">${tx("Нажмите на упражнение, чтобы заменить или убрать. Удержите, чтобы переставить.","点练习可更换或去掉，按住可调整顺序。")}</p>`;
  h += H(1, tx("Бег и ходьба","跑和走"), aSum("run")+aWk()) + fix("lar3", z.b.run ? tx(`${z.b.run} мин, спокойный темп`,`${z.b.run}分钟，轻松配速`) : tx("без бега","不跑"), 0, `<button class="${ICB}" data-garun="-1" aria-label="${tx("Меньше на минуту","减少一分钟")}">−</button><button class="${ICB}" data-garun="1" aria-label="${tx("Больше на минуту","增加一分钟")}">+</button>`) + (aWk() ? fix("lar141", tx(`тот же круг, ≈ ${secT(aWk())}`,`同一圈，≈ ${secT(aWk())}`)) : "");
  h += H(2, WN("oru"), aSum("oru")) + (aMv("oru") ? moveHTML("oru", z.age) : "") + list("oru") + aMiss("oru");
  h += H(3, WN("sbu"), aSum("sbu")+aSum("spec")+aSum("acc")) + (aMv("sbu") ? moveHTML("sbu", z.age) : "") + list("sbu") + aMiss("sbu") + sub("spec") + list("spec") + sub("acc") + (z.b.acc.length ? list("acc") : `<p class="tw:my-0 tw:text-sm tw:text-[var(--muted)]">${tx("Для этого урока не нужно","这节课不需要")}</p>`);
  return h;
}
function aText(){   // план разминки текстом — скопировать в конспект
  const z = G.az, W = AW(), age = aAge(), parts = W.parts || [], out = [];
  const pn = k => { const x = parts.find(p => p.k===k) || {}; return x.name || k; };
  out.push(`Разминка (${age.name}, ${aTpl().name.toLowerCase()})`);
  let n = 0;
  AO().forEach(p => { if(p==="run"){ out.push(`${++n}. ${pn("run")} — ${z.b.run} мин`); if(la() && aWk()) out.push(`   Ходьба по тому же кругу, восстановление дыхания — ≈ ${secT(aWk())}`); return; } if(!(z.b[p]||[]).length) return; if(la() && (p==="oru" || p==="sbu") && aMv(p)) out.push(D.athlWu.move[p].n+"."); out.push(la() && (p==="spec" || p==="acc") ? `   ${pn(p)}:` : `${++n}. ${pn(p)}${la() ? ` — ≈ ${minT(p==="sbu" ? aSum("sbu")+aSum("spec")+aSum("acc") : aSum(p))}` : ""}`); z.b[p].forEach((id, i) => { const x = aInfo(id); out.push(`   ${i+1}) ${plain(ITEM[id].t)}.${la() && recTxt(id) ? " "+recTxt(id) : ""}${aDose(id) ? " Дозировка: "+aDose(id) : ""}${la() ? ` (≈ ${secT(wuSec(id, z.age))})` : ""}`); if(aPlay() && x.game) out.push(`      игра: ${x.game}${x.rhyme ? "; счёт: «"+x.rhyme+"»" : ""}`); }); });
  return out.join("\n");
}
function openAPick(q, rep){   // q — «часть» или «часть:категория»; rep — номер упражнения, которое меняем
  const k = q.indexOf(":"), p = k < 0 ? q : q.slice(0, k), g = k < 0 ? "" : q.slice(k+1); let allG = false;
  pushSheet(() => { const t = TL(), z = G.az, age = aAge(), old = rep===undefined ? null : z.b[p][rep]; z.b[p] = z.b[p] || [];
    const foreign = id => bmode()!=="games" && D.gamesWu && (D.gamesWu.ex||{})[id];   // упражнения разминки игр — не в конструктор лёгкой атлетики
    const all = Object.keys(AW().ex||{}).filter(id => ITEM[id] && aPart(id)===p).concat(bmode()==="games" ? [] : D.items.filter(it => it.wu && it.wu.part===p && !(AW().ex||{})[it.id] && !foreign(it.id)).map(it => it.id));
    const fits = id => aOkAge(id, age.k) && aOkTpl(id) && aLvl(id) <= (age.maxLvl||5) && (!la() || p==="acc" || wuFit(id, z.tpl)), far = id => la() && aOkAge(id, age.k) && aLvl(id) <= (age.maxLvl||5), uniq = [...new Set(all)].sort((a, b) => aPos(a) && aPos(b) ? aPos(a)-aPos(b) : 0), mine = uniq.filter(id => !g || aGr(id)===g), ok = mine.filter(fits), alien = mine.filter(id => !fits(id) && far(id)), other = mine.filter(id => !fits(id) && !far(id)), rest = g ? uniq.filter(id => aGr(id)!==g && fits(id)) : [];
    const row = id => { const it = ITEM[id], on = z.b[p].includes(id); loadFigs(chOf(it)); return `<div class="grw${on?" on":""}" data-gaadd="${rep===undefined ? "" : rep}|${p}:${esc(id)}"><span data-gopen="${esc(id)}" class="tw:cursor-pointer">${thumb(it)}</span><span class="gct"><b>${sth(it.t)}</b><small>${esc(aDoseT(id))}</small></span>${spk(it.t)}<span class="gi">${on ? icon("check","sm") : icon("plus","sm")}</span></div>`; };
    let lg = ""; const withG = id => { const x = aGr(id), q2 = wuSteps().find(y => y.p===p && y.g===x), hd = x && x!==lg && !g || x!==lg && rest.includes(id) ? `<div class="ggh">${esc(q2 ? tx(q2.g, q2.z) : x)}</div>` : ""; lg = x; return hd + row(id); };
    const st = wuSteps().find(y => y.p===p && y.g===g), pt = (AW().parts||[]).find(x => x.k===p) || {};
    return openSheet(`<div class="gym gsheet"><h2>${esc(st ? tx(st.g, st.z).replace(/^\d+\.\s*/, "") : tx(pt.name||p, pt.nz))}</h2><p class="tw:my-1 tw:text-sm tw:leading-5 tw:text-[var(--muted)]">${old ? tx(`Выберите, на что заменить «${plain(ITEM[old].t)}».`, `选择用来替换“${esc(ITEM[old].zh||"")}”的练习。`) : tx("Нажмите на строку, чтобы добавить или убрать.","点一行即可添加或去掉。")} ${tx("Картинка открывает упражнение.","点图片查看练习。")}</p>${ok.filter(id => id!==old).map(withG).join("")}${alien.length ? `<details class="gpast"><summary>${icon("chev","sm")}<span>${tx("Нужны в других видах","用于其他项目")} · ${alien.length}</span></summary>${alien.map(row).join("")}</details>` : ""}${other.length ? la() ? `<details class="gpast"><summary>${icon("chev","sm")}<span>${t.awOlder} · ${other.length}</span></summary>${other.map(row).join("")}</details>` : `<div class="ggh">${t.awOlder}</div>${other.map(row).join("")}` : ""}${g && rep===undefined && z.b[p].some(id => aGr(id)===g) ? `<button class="${ACT} tw:my-3 tw:w-full" data-gagrm="${p}:${esc(g)}">${tx("Убрать всю категорию","去掉整个类别")}</button>` : ""}${rest.length ? `<details class="gpast"><summary>${icon("chev","sm")}<span>${tx("Из других категорий","其他类别")}</span></summary>${rest.map(withG).join("")}</details>` : ""}</div>`); });
}
const aSnap = () => { const z = G.az; z.hist.push(JSON.stringify({b:z.b, age:z.age, tpl:z.tpl, len:z.len})); if(z.hist.length > 30) z.hist.shift(); };
function aClick(d){   // клики конструктора разминки; true — обработано
  if(!G.az) return false;
  const z = G.az, snap = aSnap, done = () => { aSave(); render(); return true; };
  if(d.gasel!==undefined){ G.asel = G.asel===d.gasel ? "" : d.gasel; render(); return true; }
  if(d.gaset!==undefined){ G.aset = !G.aset; render(); return true; }
  if(d.gamore!==undefined){ G.amore = !G.amore; render(); return true; }
  if(d.gamiss!==undefined){ G.amiss = G.amiss===d.gamiss ? "" : d.gamiss; render(); return true; }
  if(d.galen!==undefined && G.tab==="build"){ snap(); z.len = +d.galen; aDefault(); return done(); }
  if(d.gaage!==undefined){ snap(); if(la() && (z.age==="sport")!==(d.gaage==="sport")) z.len = aLenDef(d.gaage); z.age = d.gaage; aDefault(); return done(); }
  if(d.gatpl!==undefined){ snap(); z.tpl = d.gatpl; aDefault(); return done(); }
  if(d.gadef!==undefined){ snap(); aDefault(); return done(); }
  if(d.gachk!==undefined){ z.chk = z.chk || {}; z.chk[d.gachk] = !z.chk[d.gachk]; aSave(); if(!la()) render(); return true; }
  if(d.gaplay!==undefined){ z.play = d.gaplay==='1'; return done(); }
  if(d.gaclr!==undefined){ snap(); AP().forEach(p => z.b[p] = []); return done(); }
  if(d.gaundo!==undefined){ if(z.hist.length){ const o = JSON.parse(z.hist.pop()); if(o.b && o.age) Object.assign(z, o); else z.b = o; } return done(); }
  if(d.garnd!==undefined){ snap(); aRandom(); done(); toast(tx("Готов другой вариант","已换成另一套")); return true; }
  if(d.gasort!==undefined){ snap(); AP().forEach(p => { if(aOrdP(p)) z.b[p] = aSort(z.b[p]||[]); }); return done(); }
  if(d.gagrm!==undefined){ const k = d.gagrm.indexOf(":"), p = d.gagrm.slice(0, k), g = d.gagrm.slice(k+1); snap(); z.b[p] = z.b[p].filter(id => aGr(id)!==g); if(SH.length) closeSheet(); done(); toast(tx("Категория убрана","已去掉该类别")); return true; }
  if(d.garep!==undefined){ const [p, i] = d.garep.split(":"), g = aHasGr(p) ? aGr(z.b[p][+i]) : ""; openAPick(g ? p+":"+g : p, +i); return true; }
  if(d.garun!==undefined){ snap(); z.b.run = Math.max(0, Math.min(15, z.b.run + (+d.garun))); return done(); }
  if(d.gadel!==undefined){ const [p, i] = d.gadel.split(":"); snap(); z.b[p].splice(+i, 1); G.asel = ""; done(); toast(tx("Упражнение убрано","已去掉")); return true; }
  if(d.garunw!==undefined){ openRun(); return true; }
  if(d.gapick!==undefined){ openAPick(d.gapick); return true; }
  if(d.gaadd!==undefined){ const [rp, q] = d.gaadd.split("|"), k = q.indexOf(":"), p = q.slice(0, k), id = q.slice(k+1), l = z.b[p] = z.b[p]||[]; snap();
    if(rp!==""){ const j = l.indexOf(id); if(j >= 0) l[j] = l[+rp]; l[+rp] = id; G.asel = ""; aSave(); closeSheet(); render(); return true; }   // уже есть в списке — меняем местами
    if(l.includes(id)) z.b[p] = l.filter(x => x!==id); else aPut(p, id); aSave(); refreshSheet(); render(); return true; }
  if(d.gacopy!==undefined){ copyText(aText(), document.querySelector("[data-gacopy]")); return true; }
  return false;
}
// в разделе — только его конструктор (в плавании — только плавание, в танцах — только танцы); выбор между конструкторами — только на общем экране словаря
/* ---------- «На снаряде»: мини-комбинация из элементов одного снаряда (вскок → элементы → соскок) ---------- */
const CB_APP = ["br","bs","bv","pk","kl","kn","ak"];
const CB_ON = {br:"br_on", bs:"bs_up", bv:"bv_on", pk:"pk_podem", kl:"kl_podem", kn:"kn_vhod"};   // откуда начинать
const cbAll = () => LS.get("gymCombo", {}) || {};
const cbApp = () => { if(CB_APP.includes(G.cbA)) return G.cbA; if(CB_APP.includes(G.ch)) return G.cbA = G.ch; return G.cbA = "br"; };
const cbList = () => (cbAll()[cbApp()] || []).filter(id => ITEM[id]);
const cbSave = l => { const a = cbAll(); a[cbApp()] = l; LS.set("gymCombo", a); };
const cbName = it => (it.say && it.say[0]) || it.t;
const cbOff = it => /соско`?к/i.test(it.t) || /соско`?к/i.test(cbName(it)) || it.c.startsWith("ss_");
function cbText(){ const ch = CHAP[cbApp()]; return (Zh() ? (ch.nz||ch.name) : ch.name) + ":\n" + cbList().map((id, i) => `${i+1}. ${Zh() && ITEM[id].zh ? ITEM[id].zh : cbName(ITEM[id]).replace(/`/g, "")}`).join("\n"); }
function comboView(){
  const a = cbApp(), l = cbList(), ch = CHAP[a];
  let h = `<div class="gbm gcbapp">${CB_APP.filter(k => CHAP[k]).map(k => `<button class="${k===a?"on":""}" data-gcba="${k}">${esc(tx(CHAP[k].name.replace(/^Акробатика и вольные$/, "Вольные"), CHAP[k].nz))}</button>`).join("")}</div>`;
  h += `<div class="gcard col gexc"><div class="gexh"><b>${tx("Моя комбинация","我的成套动作")} · ${esc(tx(ch.name, ch.nz))}</b></div>`;
  if(!l.length) h += `<div class="gsrc">${a==="ak" ? tx("Соберите связку из 4–6 элементов: стойки, кувырки, равновесия, прыжки.","选 4–6 个动作组成一套：倒立、滚翻、平衡、跳跃。") : tx("Начните со вскока или подъёма, потом 3–5 элементов, в конце — соскок.","先上器械（跳上或屈伸上），再做 3–5 个动作，最后下法。")}</div>`;
  l.forEach((id, i) => { const it = ITEM[id];
    h += `<div class="gl2 gcbl"><span class="gn">${i+1}</span><span class="gtx">${sth(cbName(it))}${Zh() && it.zh ? `<small>${esc(it.zh)}</small>` : ""}</span><span class="gmini">${thumb(it)}</span><span class="gcbb"><button data-gcbu="${i}" ${i?"":"disabled"} aria-label="↑">↑</button><button data-gcbx="${i}" aria-label="✕">✕</button></span></div>`; });
  if(l.length && a!=="ak"){ const w = [];
    if(CB_ON[a] && ITEM[l[0]].c!==CB_ON[a] && !/вско`?к|подъём|вход/i.test(ITEM[l[0]].t)) w.push(tx("Обычно комбинация начинается со вскока, подъёма или входа.","成套动作通常以跳上、屈伸上或其他上法开始。"));
    if(!cbOff(ITEM[l[l.length-1]])) w.push(tx("Закончите соскоком — он в списке последним разделом.","请以下法结束——在列表最后一组里。"));
    if(l.length > 8) w.push(tx("Для мини-комбинации хватит 5–8 элементов.","小成套 5–8 个动作就够了。"));
    h += w.map(x => `<div class="gsrc gwarn">${x}</div>`).join(""); }
  if(l.length) h += `<div class="gtools2"><button data-gcbclr>✕ ${TL().clrS}</button><button data-gcbcopy>${icon("share","sm")} ${TL().copyS}</button></div>`;
  h += `</div><button class="btn wide gplus" data-gcbadd>＋ ${tx("Добавить элемент","添加动作")}</button>`;
  if(G.cbPick){ const cats = (ch.cats||[]).concat(a==="ak" ? [] : (CHAP.ss ? CHAP.ss.cats : []));
    h += `<div class="gcbpick">` + cats.map(cid => { const c = CAT[cid], its = (BYCAT[cid]||[]).filter(it => !it.x && !it.ov && !DORD.hid("i:"+it.id)); if(!c || !its.length) return "";
      return `<details ${cid===CB_ON[a] && !l.length ? "open" : ""}><summary><b>${esc(tx(c.name, c.nz))}</b><small>${its.length}</small></summary>${its.map(it => `<button class="gl2 gcbi" data-gcbi="${esc(it.id)}"><span class="gtx">${sth(cbName(it))}${Zh() && it.zh ? `<small>${esc(it.zh)}</small>` : ""}</span><span class="gmini">${thumb(it)}</span></button>`).join("")}</details>`; }).join("") + `</div>`; }
  return h;
}
function cbClick(d, b){
  if(d.gcbsub!==undefined){ G.bsub = d.gcbsub; render(); return true; }
  if(d.gcba!==undefined){ G.cbA = d.gcba; G.cbPick = false; render(); return true; }
  if(d.gcbadd!==undefined){ G.cbPick = !G.cbPick; render(); return true; }
  if(d.gcbi!==undefined){ cbSave([...cbList(), d.gcbi]); G.cbPick = false; toast(tx("Добавлено","已添加")); render(); return true; }
  if(d.gcbu!==undefined){ const l = cbList(), i = +d.gcbu; if(i>0){ [l[i-1], l[i]] = [l[i], l[i-1]]; cbSave(l); } render(); return true; }
  if(d.gcbx!==undefined){ const l = cbList(); l.splice(+d.gcbx, 1); cbSave(l); render(); return true; }
  if(d.gcbclr!==undefined){ cbSave([]); render(); return true; }
  if(d.gcbcopy!==undefined){ copyText(cbText(), b); return true; }
  return false;
}
const cbSwitch = () => `<div class="seg gcbsub"><button class="${G.bsub!=="app"?"on":""}" data-gcbsub="oru">${tx("ОРУ","徒手操")}</button><button class="${G.bsub==="app"?"on":""}" data-gcbsub="app">${tx("На снаряде","器械成套")}</button></div>`;
const BM_OF = {gym:"oru", dance:"dance", athl:"athl", games:"games"};
const bmOk = k => k==="oru" || k==="dance" || k==="athl" && D && D.athlWu || k==="games" && D && D.gamesWu;
// урок запоминаем по последнему открытому спортивному разделу: на общем экране словаря тоже только его конструктор
const bmTopic = () => { if(G.topic && G.topic!=="rus" && G.topic!=="mych" && G.topic!=="exam"){ if(LS.get("gymBmTopic", null)!==G.topic) LS.set("gymBmTopic", G.topic); return G.topic; } return LS.get("gymBmTopic", null); };
const bmode = () => { const tp = bmTopic(); return tp ? (bmOk(BM_OF[tp]) ? BM_OF[tp] : "none") : "pick"; };
const bmSwitch = () => { const t = TL(); if(bmode()!=="pick") return ""; return `<div class="gsrc">${t.bmPick}</div><div class="gbm">${[["gym",t.bmOru],["dance",t.bmDance]].concat(D && D.athlWu ? [["athl",t.bmAthl]] : []).concat(D && D.gamesWu ? [["games",t.bmGames]] : []).map(([k,l]) => `<button data-gbm="${k}">${l}</button>`).join("")}</div>`; };

function screen(){
  const t = TL();
  { const hs = history.state;   // словарь открыли заново (шаг истории без места в словаре) — начинаем со списка разделов, иначе «назад» уводит из словаря мимо него
    if(hs && hs.gym){ if(!RESTORED) restore(hs.gym); } else if(G.topic || G.ch) restore(null);
    RESTORED = true; }
  if(D && (zmOn() || zsOn())) zmLoad();
  if(!D){ load(); return failed ? `<div class="empty">${t.loadErr}</div>` : `<div class="loading">${typeof SPIN!=="undefined"?SPIN:"…"}</div>`; }
  const keys = ["dict","build","mine"]; if(state.gymTab){ if(keys.includes(state.gymTab)) G.tab = state.gymTab; state.gymTab = null; } if(!keys.includes(G.tab)) G.tab = "dict";
  bmTopic();   // запоминаем раздел (урок), даже если «Составить» в нём не открывали
  let h = `<div class="gym"><div class="search gsearch">${icon("search","sm")}<input id="gsearch" placeholder="${esc(phOf())}" value="${esc(G.q)}" autocomplete="off" enterkeyhint="search"><button class="${G.q?"":"hide"}" data-gclearq aria-label="×">${icon("x","sm")}</button></div>`;
  h += `<div id="gres">${results()}</div><div id="gmain" class="${G.q.trim()?"ghide":""}">`;
  h += `<div class="seg">${["dict","build","mine","learn"].filter(k => !window.SLOVAR_LA || k!=="learn").map((k,i) => `<button class="${G.tab===k?"on":""}" data-gtab="${k}">${t.tabs[i]}</button>`).join("")}</div>`;   // «Учить» — Карточки (раздел внутри Словаря)
  if(G.dplay && !(G.tab==="build" && bmode()==="dance")) dStop();
  h += G.tab==="dict" ? termsView() : G.tab==="build" ? bmSwitch() + (bmode()==="pick" ? "" : bmode()==="none" ? `<div class="gsrc">${t.bmSoon}</div>` : bmode()==="dance" ? danceView() : bmode()==="athl" || bmode()==="games" ? athlView() : cbSwitch() + (G.bsub==="app" ? comboView() : builderView())) : mineView();
  const srcT = G.tab==="build" ? (bmode()==="athl" || bmode()==="games" || bmode()==="none" || bmode()==="pick" ? "" : t.src) : G.tab!=="dict" || !G.topic ? "" : G.topic==="games" ? t.srcGames : G.topic==="athl" ? t.srcAthl : G.topic==="rus" || G.topic==="mych" || G.topic==="exam" ? "" : t.src;   // у игр свои источники; общая подпись — только в разделах гимнастики и танцев
  h += `${srcT?`<p class="muted small gsrcfoot">${srcT}</p>${window.SLG && SLG.books ? SLG.books.more() : ""}`:""}</div></div>`;
  setTimeout(stickChips, 0);
  return h;
}
function updateSearch(v){
  G.q = v; const r = $("gres"), m = $("gmain"); if(!r || !m) return;
  r.innerHTML = results(); m.classList.toggle("ghide", !!v.trim());
  const x = document.querySelector("[data-gclearq]"); if(x) x.classList.toggle("hide", !v);
}
let qTimer = null;
document.addEventListener("input", e => { if(e.target.id==="gsearch" && !imeWait(e)){ clearTimeout(qTimer); const v = e.target.value; qTimer = setTimeout(() => updateSearch(v), 150); }
  if(e.target.id==="gw_t" && G.draft){ const old = draftText(G.draft); G.draft.text = e.target.value; const keep = draftFrom(old).marks; G.draft.marks = G.draft.text.split(/\s+/).filter(Boolean).map((w,i) => keep[i]!==undefined && w.length>keep[i] ? keep[i] : -1); $("gw_st").innerHTML = stressPicker(G.draft); } });
document.addEventListener("compositionend", e => { if(e.target.id==="gsearch") updateSearch(e.target.value); });
document.addEventListener("click", e => {
  const b = e.target.closest("[data-gcbsub],[data-gsort],[data-gsortr],[data-gofft],[data-gcba],[data-gcbadd],[data-gcbi],[data-gcbu],[data-gcbx],[data-gcbclr],[data-gcbcopy],[data-gachk],[data-gasel],[data-gaset],[data-gamore],[data-gamiss],[data-galen],[data-gaage],[data-gaplay],[data-gatpl],[data-gadef],[data-gaclr],[data-gaundo],[data-garun],[data-garunw],[data-gadel],[data-gapick],[data-gaadd],[data-gacopy],[data-gsay],[data-gzsay],[data-gzm],[data-gtimfk],[data-gla1],[data-gbm],[data-gdbar],[data-gdtempo],[data-gdmeter],[data-gdother],[data-gdplay],[data-gdpick],[data-gdipopen],[data-gdinfo],[data-gdm],[data-gdw],[data-gds],[data-gdil],[data-gdia],[data-gdipok],[data-gdadd],[data-gdundo],[data-gdclr],[data-gdcopy],[data-gdex],[data-gzoom],[data-gcs],[data-gzz],[data-gtab],[data-gcat],[data-gfav],[data-gopen],[data-gwopen],[data-gnav],[data-gtopic],[data-gch],[data-gmore],[data-grep],[data-gundo],[data-gclr],[data-gnew],[data-gedit],[data-gsave],[data-gdel],[data-gstress],[data-gcopy],[data-gclearq],[data-gnext],[data-gview],[data-gtocards],[data-gtoset],[data-greport],[data-grepsend],[data-gphase],[data-gphs],[data-gphp],[data-goff],[data-gfavlearn],[data-gslow],[data-grep3],[data-grecall],[data-gscope],[data-gtoggle],[data-gex],[data-gplay],[data-gpick],[data-gp],[data-gipnow],[data-gpadd],[data-gpip],[data-gprep],[data-gipopen],[data-gil],[data-gia],[data-gipok],[data-ginfo],[data-gord],[data-ghide],[data-gpin],[data-garep],[data-gagrm],[data-garnd],[data-garule],[data-gasort]");
  if(!b || !D) return;
  const d = b.dataset;
  if(cbClick(d, b)) return;
  if(dClick(d)) return;
  if(d.garule!==undefined) return openRules();
  if(aClick(d)) return;
  if(d.gsay!==undefined) return speak(d.gsay);
  if(d.gzsay!==undefined) return zmSay(d.gzsay);
  if(d.gtimfk!==undefined){ tfK = "timfk"; pushSheet(() => tfShow(0)); return; }
  if(d.gla1!==undefined){ if(!zmOwner()) return; tfK = "la1"; pushSheet(() => tfShow(0)); return; }
  if(d.gzm!==undefined){ const me = zmOn(), sec = zsOn(); LS.set("zhMe", d.gzm==="sec" ? me : !me); LS.set("zhSec", d.gzm==="sec" ? !sec : sec); if(zmOn() || zsOn()) zmLoad(); if(window.CARDS && CARDS.fresh) CARDS.fresh(); if(G.topic && !D.topics.some(t => t.id===G.topic)){ G.topic = null; G.ch = null; } return render(); }
  if(d.gfav!==undefined){ const f = favs(), on = !f.includes(d.gfav); LS.set("gymFav", on ? [...f, d.gfav] : f.filter(x => x!==d.gfav)); if(navigator.vibrate) navigator.vibrate(10);
    document.querySelectorAll(`[data-gfav="${CSS.escape(d.gfav)}"]`).forEach(x => { x.classList.toggle("on", on); x.textContent = on ? "★" : "☆"; x.setAttribute("aria-pressed", on); });
    if(G.tab==="mine" && !G.q.trim() && !$("modal").classList.contains("open")) render(); return; }
  if(d.gopen!==undefined) return openItem(d.gopen);
  if(d.gwopen!==undefined) return openMine(d.gwopen);
  if(d.gzoom!==undefined) return openZoom(d.gzoom.split(","), d.gtitle||"", d.gfr!==undefined ? +d.gfr : null);
  if(d.gcs!==undefined){ const g = b.closest(".gcar"); if(g) carDraw(g, +(g.dataset.i||0) + +d.gcs); return; }
  if(d.gzz!==undefined) return zoomSet(+d.gzz > 0 ? ZM.z * 1.5 : ZM.z / 1.5);
  if(d.gnew!==undefined) return openWord(null);
  if(d.gedit!==undefined) return openWord(d.gedit);
  if(d.gsave!==undefined) return saveWord();
  if(d.gdel!==undefined){ LS.set("myWords", myWords().filter(w => w.id!==d.gdel)); LS.set("gymFav", favs().filter(x => x!==d.gdel)); closeSheet(); toast(TL().wDeleted); return render(); }
  if(d.gstress!==undefined){ const [wi, ci] = d.gstress.split(":").map(Number); G.draft.marks[wi] = G.draft.marks[wi]===ci ? -1 : ci; $("gw_st").innerHTML = stressPicker(G.draft); return; }
  if(d.gcopy!==undefined) return copyText(exerciseText(), b);
  if(d.gclearq!==undefined){ const i = $("gsearch"); if(i){ i.value = ""; i.focus(); } return updateSearch(""); }
  if(d.gtoggle!==undefined){ if(G.open){ G.open = false; saveNav(); return render(); }   // свернуть — остаёмся в том же разделе
    if(G.sub) return history.back();   // открыть все разделы: «назад» к развёрнутой панели или просто развернуть
    G.open = true; saveNav(); render(); const a = document.querySelector(".gym .gall"); if(a && a.getBoundingClientRect().top < 0) window.scrollTo(0, window.scrollY + a.getBoundingClientRect().top - 70); return; }
  if(d.gcat!==undefined && G.tab==="dict" && b.closest(".gstrip")){ G.cat = d.gcat; saveNav(); render();
    const cr = document.querySelector(".gym .gcrumb"), hd = document.querySelector("header"); if(cr && cr.getBoundingClientRect().top < 0) window.scrollTo(0, Math.max(0, window.scrollY + cr.getBoundingClientRect().top - (hd ? hd.offsetHeight : 0) - 6)); return; }
  if(d.gcat!==undefined && G.tab==="dict"){   // выбрали раздел: панель сворачивается, «назад» снова её разворачивает
    G.cat = d.gcat; G.open = true; G.sub = false; saveNav();
    G.open = false; G.sub = true; G.dp = (G.dp||0) + 1; history.pushState({screen:"dict", gym:navState()}, ""); render();
    const cr = document.querySelector(".gym .gcrumb"), hd = document.querySelector("header"); if(cr && cr.getBoundingClientRect().top < 0) window.scrollTo(0, Math.max(0, window.scrollY + cr.getBoundingClientRect().top - (hd ? hd.offsetHeight : 0) - 6)); return; }
  if(d.gnext!==undefined) return switchItem(d.gnext);
  if(d.gview!==undefined){ LS.set("gymGrid", !LS.get("gymGrid", false)); return render(); }
  if(d.gtocards!==undefined) return openToCards(d.gtocards);
  if(d.gtoset!==undefined) return addToSet(d.gtoset, d.gid);
  if(d.greport!==undefined) return openReportT(d.greport);
  if(d.grepsend!==undefined) return sendReportT(d.grepsend, b);
  if(d.gphase!==undefined) return openPhases(d.gphase);
  if(d.gphs!==undefined){ if(!PH.fr) return; PH.play = false; const p = $("gphp"); if(p) p.textContent = "▶"; PH.i = (PH.i + +d.gphs + PH.fr.length) % PH.fr.length; return drawPhase(); }
  if(d.gphp!==undefined){ PH.play = !PH.play; b.textContent = PH.play ? "⏸" : "▶"; return; }
  if(d.goff!==undefined){ if(b.disabled) return; b.disabled = true; return saveOffline(d.goff, b); }
  if(d.gslow!==undefined || d.grep3!==undefined){ const k = d.gslow!==undefined ? "gymSlow" : "gymRep3", on = !LS.get(k, false); LS.set(k, on); document.querySelectorAll(d.gslow!==undefined ? "[data-gslow]" : "[data-grep3]").forEach(x => x.classList.toggle("on", on)); return; }
  if(d.grecall!==undefined){ G.recAll = true; return render(); }
  if(d.gfavlearn!==undefined){ const st = {v:"set", id:"r:fav"}; history.pushState({screen:"cards", cards:st}, ""); state.screen = "cards"; if(window.CARDS) CARDS.restore(st); window.scrollTo(0,0); return render(); }
  if(d.gscope!==undefined){ G.scope = d.gscope; G.more = 0; const r = $("gres"); if(r) r.innerHTML = results(); return; }
  if(d.gnav!==undefined) return d.gnav==="root" ? backTo(G.dp||0, null) : backTo(G.tdp!==undefined && G.tdp < (G.dp||0) ? G.dp - G.tdp : 0, G.topic);
  if(d.gord!==undefined) return openOrd(d.gord);
  if(d.gsort!==undefined){ DORD.setMode("t:"+G.topic, d.gsort); return; }
  if(d.gsortr!==undefined){ const k = "t:"+G.topic; DORD.setMode(k, DORD.mode(k), !DORD.rev(k)); return; }
  if(d.gofft!==undefined){ if(d.del!==undefined) dropTopic(d.gofft); else saveTopic(d.gofft); return; }
  if(d.gpin!==undefined){ const on = DORD.pin(d.gpin); toast(on===null ? tx("Закрепил преподаватель","由老师置顶") : on ? tx("Закреплено сверху","已置顶") : tx("Откреплено","已取消置顶")); return; }
  if(d.ghide!==undefined){ const was = DORD.hid("i:"+d.ghide); DORD.toggle("i:"+d.ghide); if(!was) toast(TL().hidOk); return; }
  if(d.gtopic!==undefined) return navTo(d.gtopic, null);
  if(d.gch!==undefined) return navTo(G.topic, d.gch);
  if(d.gmore!==undefined){ G.more++; const r = $("gres"); if(r) r.innerHTML = results(); return; }
  if(d.gplay!==undefined) return playEx();
  if(d.gpick!==undefined) return openPick();
  if(d.gipopen!==undefined) return openIp();
  if(d.ginfo!==undefined) return openInfo(+d.ginfo);
  if(d.gp!==undefined){ const [c, i] = d.gp.split(":"); G.pk[c] = G.pk[c]===+i ? null : +i;
    document.querySelectorAll(`#sheet [data-gp^="${c}:"]`).forEach(x => x.classList.toggle("on", x.dataset.gp===c+":"+G.pk[c])); return pickLabel(); }
  if(d.gil!==undefined || d.gia!==undefined){ if(d.gil!==undefined) G.ipk.l = +d.gil; else G.ipk.a = +d.gia; refreshSheet(); return; }
  if(d.gtab==="learn"){ if(G.play){ clearTimeout(G.play); G.play = null; } if(window.CARDS) CARDS.restore(null);
    const hs = history.state || {}; if(hs.gtabStep) history.replaceState({screen:"cards", gtabStep:1}, ""); else history.pushState({screen:"cards", gtabStep:1}, "");   // вкладки не копят шагов
    return go("cards", false); }
  if(G.play && d.gtab===undefined){ clearTimeout(G.play); G.play = null; }
  if(d.gpadd!==undefined){ addPick(G.pk); closeSheet(); return render(); }
  if(d.gipnow!==undefined){ addIp(); return render(); }
  if(d.gpip!==undefined){ addIp(); closeSheet(); return render(); }
  if(d.gprep!==undefined){ addRepeat(); closeSheet(); return render(); }
  if(d.gipok!==undefined){ G.legs = G.ipk.l; G.arms = G.ipk.a; startEx(); closeSheet(); return render(); }
  if(d.gtab){ if(G.play){ clearTimeout(G.play); G.play = null; }
    // вкладки: с «Терминов» на другую — шаг истории; между остальными — без шагов; обратно на «Термины» — тот же шаг назад
    const hs = history.state || {}, fromTab = hs.gym && hs.gtabStep;
    if(d.gtab===G.tab) return;
    if(d.gtab==="dict" && fromTab) return history.back();
    G.tab = d.gtab;
    if(G.tab!=="dict" && !fromTab){ history.pushState({screen:"dict", gym:navState(), gtabStep:1}, ""); window.scrollTo(0,0); return render(); }
  }
  else if(d.gcat){ G.cat = d.gcat; }
  else if(d.gex!==undefined){ runExample(+d.gex); }
  else if(d.grep!==undefined){ addRepeat(); }
  else if(d.gundo!==undefined){ undo(); }
  else if(d.gclr!==undefined){ startEx(); }
  if(d.gtab || d.gcat) setTimeout(saveNav, 0);
  const chips = document.querySelector(".gym .gchips"), sl = chips ? chips.scrollLeft : 0, catTap = !!d.gcat;
  const top0 = catTap && chips ? chips.getBoundingClientRect().top : null;
  render();
  const c2 = document.querySelector(".gym .gchips"); if(c2){ c2.scrollLeft = sl; stickChips();
    if(catTap){ const on = c2.querySelector(".on"); if(on){ const l = on.offsetLeft, r = l + on.offsetWidth; if(l < c2.scrollLeft+8 || r > c2.scrollLeft+c2.clientWidth-8) c2.scrollTo({left: l-(c2.clientWidth-on.offsetWidth)/2, behavior:"smooth"}); }
      // новый раздел — с его начала, но полоса остаётся там же на экране (без рывка наверх)
      const st = parseFloat(c2.style.top)||0, cur = c2.getBoundingClientRect().top;
      if(top0!==null && cur <= st+1){ const list = c2.nextElementSibling; if(list) window.scrollTo(0, window.scrollY + list.getBoundingClientRect().top - st - c2.offsetHeight - 6); } } }
});
// полоса разделов прилипает под шапкой приложения
// полоса разделов: прилипает под шапкой и после любой перерисовки (закрыли карточку, картинку и т. п.) остаётся там же, где была
// прокрутили вниз — поиск и вкладки уехали; чуть вверх — поиск возвращается и прилипает над лентой разделов
let lastY = 0;
function placeTop(){ const g = document.querySelector(".gym"), hd = document.querySelector("header"); if(!g) return; const h = hd ? hd.offsetHeight : 0, sr = g.querySelector(".gsearch"), c = g.querySelector(".gchips");
  if(sr) sr.style.top = h + "px"; if(c) c.style.top = (h + (g.classList.contains("gpin") && sr ? sr.offsetHeight + 8 : 0)) + "px"; }
window.addEventListener("scroll", () => { if(state.screen!=="dict") return; const g = document.querySelector(".gym"); if(!g) return;
  const y = window.scrollY, dy = y - lastY; let pin = g.classList.contains("gpin");
  if(y < 160) pin = false; else if(dy < -8) pin = true; else if(dy > 8) pin = false; else return;
  lastY = y; if(pin !== g.classList.contains("gpin")){ g.classList.toggle("gpin", pin); placeTop(); } }, {passive:true});
function stickChips(){ const c = document.querySelector(".gym .gchips"), hd = document.querySelector("header"); if(!c) return; if(hd) c.style.top = hd.offsetHeight + "px"; placeTop();
  const sp = c.querySelector(".gstrip"); if(sp){ const on = sp.querySelector(".on"); if(on) sp.scrollLeft = on.offsetLeft - (sp.clientWidth - on.offsetWidth)/2; return; }   // текущий раздел — по центру, соседи по бокам
  const key = G.ch||""; if(G.chipSL && G.chipSL.k===key) c.scrollLeft = G.chipSL.x;
  else { const on = c.querySelector(".on"); if(on && on.offsetLeft+on.offsetWidth > c.clientWidth) c.scrollLeft = on.offsetLeft-(c.clientWidth-on.offsetWidth)/2; }
  if(!c._gl){ c._gl = 1; c.addEventListener("scroll", () => { G.chipSL = {k:G.ch||"", x:c.scrollLeft}; }, {passive:true}); } }
const css = `
.gym .gsearch{margin-bottom:10px}
.gym .ghide{display:none}
.gym .gchips{flex-wrap:nowrap;overflow-x:auto;padding:8px 14px 10px;margin:0 -14px;scrollbar-width:none;position:sticky;top:0;z-index:6;background:var(--bg)}
.gym .gchips button{white-space:nowrap;background:var(--card)}
.gym .gchips button.on{background:var(--accent)}
.gym .pick.gsm button{font-size:13.5px;padding:6px 11px;min-height:34px}
.gym .gtip{background:var(--accent-soft);border-radius:14px;padding:10px 12px;font-size:14px;margin:2px 0 10px}
.gym .gtip b{color:var(--accent)} .gym .gtip b.gok{color:var(--ok)} .gym .gtip b.gno{color:var(--exam)}
.gym .gcard{background:var(--card);border-radius:var(--r);padding:12px;margin-bottom:10px;box-shadow:var(--shadow);display:flex;gap:12px;align-items:flex-start}
.gym .gcard.col,.gym .gcard.wide{flex-direction:column;align-items:stretch}
.gym .gcard.wide .gfigs{width:100%} .gym .gcard.wide .gfigbtn{width:100%;height:112px}
.gym .gcard.mine{border-left:3px solid var(--accent)}
.gym .gfigs{display:flex;gap:4px;flex-shrink:0} .gym .gfigs.two .gfigbtn{width:60px}
.gfig{display:block;background:var(--ink);-webkit-mask:var(--m) center/contain no-repeat;mask:var(--m) center/contain no-repeat} .gfig.gimg{background:none;-webkit-mask:none;mask:none;object-fit:contain;border-radius:6px}
.gym .gfigbtn{width:86px;height:86px;border-radius:12px;background:var(--card2);display:flex;align-items:center;justify-content:center;padding:6px}
.gym .gfigbtn .gfig{width:100%;height:100%}
.gym .gnofig{width:86px;height:86px;border-radius:12px;border:1.5px dashed var(--line);display:flex;align-items:center;justify-content:center;text-align:center;font-size:11px;color:var(--muted);padding:6px;flex-shrink:0}
.gym .gbody{flex:1;min-width:0}
.gym .gterm{display:flex;align-items:flex-start;gap:6px} .gym .gfav{flex:none;width:34px;height:34px;margin:-4px -4px 0 0;border-radius:50%;font-size:21px;line-height:1;color:var(--muted);display:flex;align-items:center;justify-content:center} .gym .gfav.on{color:#f2b01e} .gym .gfav:active{transform:scale(.85)} .gym .gterm b{font-size:17.5px;font-weight:750;flex:1}
.gym .gzhl{color:var(--muted);font-size:13.5px;margin-top:1px}
.gym .gzm{margin:0 0 8px} .gsheet .gzm{padding-right:44px} .gym .gzmz{display:flex;align-items:center;gap:6px} .gym .gzmz b{font-size:30px;font-weight:600;line-height:1.25;flex:1} .gym .gzmpy{color:var(--accent);font-size:15px;font-weight:600;letter-spacing:.2px}
.gym .gzmr .gct b{font-size:18px;font-weight:600} .gym .gzmr .gct small.gzmpy{font-size:12.5px;color:var(--accent)}
.gym .gzmtog{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:var(--card);border-radius:14px;padding:10px 14px;margin:0 0 12px;border:1px solid var(--line)} .gym .gzmtog>b{width:38px;height:38px;flex:none;border-radius:50%;background:var(--accent-soft);color:var(--accent);display:flex;align-items:center;justify-content:center;font-size:20px} .gym .gzmtog span{flex:1;font-weight:650} .gym .gzmtog small{display:block;color:var(--muted);font-weight:400;font-size:12.5px} .gym .gzmtog i{font-style:normal;color:var(--muted);font-size:13px} .gym .gzmtog.on{border-color:var(--accent)} .gym .gzmtog.on i{color:var(--accent);font-weight:700}
.gym .gd{font-size:14.5px;margin-top:6px;white-space:pre-line} .gym .glg{margin:0 0 8px;font-size:13px;color:var(--muted)} .gym .glg summary{cursor:pointer;font-weight:600} .gym .glg span{display:flex;align-items:center;gap:8px;margin-top:5px;color:var(--text)} .gym .glg svg{flex-shrink:0}
.gym .gsay{margin-top:10px;background:var(--card2);border-radius:12px;padding:6px 4px 4px 12px;display:flex;flex-direction:column}
.gym .gsayh{font-size:12px;font-weight:650;color:var(--muted);padding:2px 0 2px}
.gym .gsay .gsayl{background:none;border-radius:0;padding:4px 4px 4px 0;min-height:34px} .gym .gsay .gsayl+.gsayl{border-top:1px solid var(--line)}
.gym .gsayl{display:flex;align-items:center;gap:6px;background:var(--card2);border-radius:10px;padding:6px 6px 6px 10px;font-size:14.5px;font-weight:600;min-height:38px}
.gym .gsayl span{flex:1}
.gym .gordb{display:block;margin:14px auto 4px;padding:8px 14px;border-radius:16px;color:var(--muted);font-size:13px;background:none;border:1px dashed var(--line,rgba(128,128,128,.35))}
.gym .gall + .gordb,.gym .gall ~ .gordb{margin:8px 0 4px}
.gym .gspk,.gym .gedit{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--accent);flex-shrink:0}
.gym .gspk svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.gym .gsrc{font-size:12px;color:var(--muted);margin-top:6px}
.gym .gsrcfoot{margin:14px 4px 0}
.gym .gh4{font-size:16px;display:block}
.gym div.gok,.gym div.gno{display:flex;align-items:center;gap:8px;font-size:15px;padding:3px 0}
.gym .gok i,.gym .gno i{font-style:normal;font-weight:800;width:18px;text-align:center}
.gym .gok i{color:var(--ok)} .gym .gno i{color:var(--exam)} .gym .gok span{flex:1;font-weight:650}
.gym .gno span{flex:1;color:var(--muted);text-decoration:line-through;text-decoration-color:var(--exam)}
.gym .glbl{font-size:13px;font-weight:700;color:var(--muted);margin:12px 4px 6px}
.gym .ggrp{font-size:12px;font-weight:700;color:var(--muted);margin:10px 2px 5px}
.gym .gphrase{display:flex;align-items:center;gap:8px;font-size:19px;font-weight:750;line-height:1.3} .gym .gphrase>span{flex:1} .gym .gip{color:var(--accent)}
.gym .gipfig{display:flex;justify-content:center;margin-top:10px} .gym .gipfig .gfigbtn{width:150px;height:150px}
.gym .gstate{font-size:13.5px;color:var(--muted)} .gym .gstate b{color:var(--ink)}
.gym .gadd{margin-top:12px} .gym .gadd:disabled{opacity:.45}
.gym .gtools{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.gym .gtools button{border-radius:10px;background:var(--accent-soft);color:var(--accent);font-weight:650;font-size:13.5px;padding:8px 11px}
.gym .gtools button:disabled{opacity:.35}
.gym .gln{border-bottom:.5px solid var(--line);padding:4px 0} .gym .gln:last-of-type{border-bottom:0}
.gym .grow{display:flex;gap:10px;align-items:center;font-size:15.5px}
.gym .gn{min-width:44px;font-weight:800;color:var(--accent)} .gym .grow>span:nth-child(2){flex:1}
.gym .gmini{width:46px;height:52px;flex-shrink:0;display:flex;align-items:center;justify-content:center}
.gym .gmini .gfig{max-width:46px;max-height:52px;width:100%;height:100%}
.gym .gcmd{font-size:13px;color:var(--muted);margin:0 0 4px 54px}
.gym .gnote{font-size:13px;margin:0 0 6px 54px;background:var(--accent-soft);border-radius:8px;padding:5px 8px}
.gym .gcopy{margin-top:10px;align-self:flex-start}
.gym .gquiz{text-align:center} .gym .gscore{font-size:13px;color:var(--muted)}
.gym .gqfig{height:170px;display:flex;justify-content:center;gap:10px;margin:6px 0 12px} .gym .gqfig .gfig{height:auto;width:min(100%,calc(170px*var(--ar)))}
.gym .gopts{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.gym .gopts button{border-radius:12px;background:var(--card2);padding:12px 8px;font-weight:650;font-size:15px;min-height:52px}
.gym .gopts button.ok{background:var(--ok-soft);color:var(--ok);outline:2px solid var(--ok)}
.gym .gopts button.bad{background:var(--exam-soft);color:var(--exam)}
.gym .gqinfo{margin-top:10px;text-align:left}
.gv{position:relative}
.gv::after{content:"";position:absolute;left:50%;top:-.1em;width:.1em;height:.3em;border-radius:.05em;background:currentColor;transform:translateX(-50%) rotate(30deg);pointer-events:none}
.gzoom{display:flex;gap:16px;justify-content:center;align-items:center;min-height:260px;padding:10px 0}
.gcar{width:100%;--gch:min(36vh,300px);--gchf:min(52vh,480px);--gk:1.15} .gcar .gcvw{display:flex;justify-content:center;align-items:center;min-height:120px} .gcar .gcv{display:block;border:0;padding:0;cursor:zoom-in;border-radius:0}
.gcar .gcn{display:flex;justify-content:center;align-items:center;gap:18px;margin-top:6px} .gcar .gcn button,.gzv .gzbar button{width:48px;height:38px;border-radius:12px;border:0;background:var(--card);color:var(--accent);font-size:24px;line-height:1;padding:0;display:flex;align-items:center;justify-content:center}
.gcar .gcnn{font-size:14px;color:var(--muted);min-width:52px;text-align:center}
.gcard.gcarc .gfigw{flex-direction:column;gap:8px} .gcard.gcarc .gfigw .gfigs{width:100%}
#sheet:has(.gzv){max-height:calc(var(--vvh,100vh) - 12px);height:calc(var(--vvh,100vh) - 12px);max-width:none;display:flex;flex-direction:column}
.gzv{display:flex;flex-direction:column;flex:1;min-height:0} .gzv h2{margin:0 44px 6px 0;font-size:17px}
.gzv .gzbar{display:flex;justify-content:center;align-items:center;gap:14px;margin-bottom:6px} .gzv .gzbar button{width:44px;height:36px;border-radius:12px;border:0;background:var(--card);color:var(--accent);font-size:22px}
.gzv .gzbar span{font-size:13px;color:var(--muted);min-width:44px;text-align:center}
.gzv .gzsc{flex:1;min-height:0;overflow:auto;touch-action:pan-x pan-y;-webkit-overflow-scrolling:touch;background:var(--card);border-radius:14px}
.gzv .gzin{width:100%;min-height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:14px;padding:8px;box-sizing:border-box}
.gzv .gzin .gfig,.gzv .gzin .gzf{display:block;width:100%!important;height:auto!important;max-width:none!important;max-height:none!important}
.gzv .gzhint{font-size:12px;color:var(--muted);text-align:center;margin-top:6px}
.gzoom .gfig{height:auto;width:min(86vw,calc(260px*var(--ar)),640px)}
.gstress .gpick{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:22px;font-weight:700;margin:4px 0}
.gstress .gsw{display:inline-flex}
.gstress .gsw i{font-style:normal;padding:4px 1px}
.gstress .gsw button{padding:2px 4px;border-radius:8px;background:var(--accent-soft);color:var(--accent);margin:0 1px;font-weight:800}
.gstress .gsw button.on{background:var(--accent);color:var(--accent-ink,#fff)}
.gstress small{display:block;color:var(--muted);font-size:13px;margin-bottom:8px} .gstress small.gokt{color:var(--ok)}
`;
const css2 = `
.gym .gcrumb{font-size:14px;color:var(--muted);margin:2px 2px 8px;display:flex;flex-wrap:wrap;gap:4px;align-items:center} .gym .gcrumb button{color:var(--accent);font-weight:600;padding:2px 0} .gym .gcrumb b{color:var(--ink)}
.gym .gtiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.gym .gtile{background:var(--card);border-radius:var(--r);box-shadow:var(--shadow);padding:16px 14px;text-align:left;display:flex;flex-direction:column;gap:3px;min-height:118px}
.gym .gtile:first-child{grid-column:1/-1;background:linear-gradient(135deg,var(--accent-soft),var(--card))}
.gym .gtile .gem{font-size:34px;line-height:1.1} .gym .gtile .gill{width:58px;height:58px;border-radius:50%;background:var(--accent-soft);display:flex;align-items:center;justify-content:center;padding:7px;box-sizing:border-box} .gym .gtile .gill .gfig{width:100%;height:100%;background:var(--accent)} .gym .gtile b{font-size:17px;margin-top:6px} .gym .gtile small{color:var(--muted);font-size:13px} .gym .gtile.soon{opacity:.45;box-shadow:none}
.gym .gchr{display:flex;align-items:center;gap:8px;width:100%;background:var(--card);border-radius:14px;padding:13px 14px;margin-bottom:6px;text-align:left;box-shadow:var(--shadow)}
.gym .gprog{display:flex;align-items:center;gap:10px;font-size:12.5px;color:var(--muted);margin:2px 2px 12px}
.gym .gprog i{flex:1;height:6px;border-radius:3px;background:var(--line);overflow:hidden} .gym .gprog i b{display:block;height:100%;background:var(--accent)}
.gym .gnow{display:flex;flex-direction:column;align-items:flex-start;gap:3px;width:100%;text-align:left;padding:14px;margin-bottom:14px;border-radius:var(--r);background:var(--accent-soft);border:1.5px solid var(--accent);box-shadow:var(--shadow)}
.gym .gnow .gbadge{font-size:11.5px;padding:2px 9px;border-radius:10px;background:var(--accent);color:var(--accent-ink,#fff)} .gym .gnow b{font-size:17px;margin-top:4px} .gym .gnow small{color:var(--muted);font-size:13px}
.gym .gpast>summary{list-style:none;display:flex;align-items:center;gap:6px;cursor:pointer;font-size:13px;color:var(--muted);padding:4px 2px 8px;user-select:none}
.gym .gpast>summary::-webkit-details-marker{display:none} .gym .gpast>summary small{margin-left:auto;font-size:12px}
.gym .gpast>summary svg{transition:transform .2s} .gym .gpast[open]>summary svg{transform:rotate(90deg)}
.gym .gchr.done b{font-weight:500;color:var(--muted)} .gym .gck{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:13px;background:var(--accent-soft);color:var(--accent);flex-shrink:0}
.gym .gthem{display:grid;place-items:center;font-size:22px;background:var(--accent-soft);color:var(--accent)}
.gym .gchr b{flex:1;font-size:15.5px} .gym .gchr small{color:var(--muted);font-size:13px;white-space:nowrap}
.gym .gth .gimg1{width:100%;height:100%;object-fit:cover;object-position:0 0;border-radius:6px} .gym .gth.gthi{background:var(--accent-soft);color:var(--accent)} .gym .gthi svg{width:58%;height:58%;max-width:44px;max-height:44px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round} .gym .gth.gthl{background:transparent} .gym .gthl i{width:34px;height:34px;border-radius:50%;background:var(--accent-soft);color:var(--accent);display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:700;font-size:16px}
.gym .ggh{font-size:12.5px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.3px;margin:14px 4px 6px}
.gym .grw{display:flex;align-items:center;gap:10px;background:var(--card);border-radius:14px;padding:7px 8px 7px 7px;margin-bottom:6px;cursor:pointer;box-shadow:var(--shadow)}
.gym .grw:active{background:var(--card2)}
.gym .gth{width:52px;height:52px;flex:none;border-radius:11px;background:var(--card2);display:flex;align-items:center;justify-content:center;padding:4px}
.gym .gth .gfig{width:100%;height:100%} .gym .gth.gmy{color:var(--accent);font-size:20px;padding:0}
.gym .gct{flex:1;min-width:0} .gym .gct b{display:block;font-size:15.5px;font-weight:700;line-height:1.3} .gym .gct small{display:block;color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
.gym .grw .gfav{margin:0} .gym .grw .gspk{margin:0 -6px 0 0}
.gym .gall{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}
.gym .gall button{background:var(--card);border-radius:16px;padding:6px 11px;font-size:13.5px;box-shadow:var(--shadow);display:flex;gap:5px;align-items:baseline}
.gym .gall button small{color:var(--muted);font-size:11px}
.gym .gall button.on{background:var(--accent);color:var(--accent-ink,#fff)} .gym .gall button.on small{color:inherit;opacity:.8}
.gym .gbar{display:flex;align-items:center;gap:6px;overflow:visible;padding:8px 0 10px 14px}
.gym .gstrip{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;flex:1;min-width:0;position:relative;scroll-behavior:auto}
.gym .gstrip::-webkit-scrollbar{display:none}
.gym .gstrip button{flex:none;white-space:nowrap;max-width:44%;overflow:hidden;text-overflow:ellipsis;background:var(--card);border-radius:16px;padding:6px 11px;font-size:13.5px;box-shadow:var(--shadow)}
.gym .gstrip button.on{background:var(--accent);color:var(--accent-ink,#fff);font-weight:600;max-width:60%}
.gym .gallb{flex:none;background:none!important;box-shadow:none;color:var(--accent);font-weight:600;font-size:13.5px;padding:6px 14px 6px 4px;white-space:nowrap}
.gym .gscope{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
.gym .gscope button{background:var(--card);border-radius:16px;padding:6px 11px;font-size:13.5px;box-shadow:var(--shadow)}
.gym .gscope button small{color:var(--muted);font-size:11.5px} .gym .gscope button.on{background:var(--accent);color:var(--accent-ink,#fff)} .gym .gscope button.on small{color:inherit;opacity:.85}
.gym .gfigw{position:relative}
.gym .gphb{position:absolute;right:8px;bottom:8px;background:var(--card);color:var(--accent);border-radius:14px;padding:5px 10px;font-size:13px;font-weight:600;box-shadow:var(--shadow)}
.gym .glink{color:inherit;text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:1.5px;text-underline-offset:2px;cursor:pointer}
.gym .galso{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 4px;align-items:center} .gym .galso small{color:var(--muted);font-size:12px;width:100%}
.gym .galso button{background:var(--accent-soft);border-radius:12px;padding:4px 9px;font-size:13.5px;display:flex;gap:5px;align-items:baseline} .gym .galso button i{font-style:normal;color:var(--muted);font-size:12px}
.gym .gaud{display:flex;gap:6px;margin:8px 0 2px} .gym .gaud button{border-radius:14px;padding:5px 10px;font-size:13px;background:var(--card2);color:var(--muted)} .gym .gaud button.on{background:var(--accent-soft);color:var(--accent);font-weight:600}
.gym .gtools{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid var(--line)}
.gym .gtools button{border-radius:14px;padding:6px 11px;font-size:13.5px;background:var(--card2)} .gym .gtools button:first-child{color:var(--accent);font-weight:600}
.gym .gtools button:last-child{color:var(--muted);margin-left:auto}
.gym .gset{width:100%;text-align:left}
#sheet:has(.gshow){max-width:none;width:100%;height:var(--vvh,100vh);max-height:none;margin:0;border-radius:0;display:flex;flex-direction:column} #sheet:has(.gshow) .grab{display:none} .gshow{flex:1;min-height:0;display:flex;flex-direction:column} .gshow .gshp{flex:1;min-height:0;display:flex;align-items:center;justify-content:center} .gshow .gshp>.gfigw{width:100%} .gshow .gcar{--gch:54vh;--gchf:54vh;--gk:4} .gshow canvas[data-gan],.gshow canvas[data-ganx]{height:50vh!important} .gshow .gfigbtn .gfig{height:54vh;width:auto;max-width:100%;margin:0 auto} .gshow [data-gancap]{font-size:clamp(17px,2.4vw,28px)!important;line-height:1.3!important} .gshow .gsht{display:block;font-size:clamp(24px,4.6vw,56px);line-height:1.15} .gshow .gshz{font-size:clamp(20px,3.4vw,40px);line-height:1.3;color:var(--muted)}
.gym .goff{margin-top:14px} .gym .goffok{color:var(--muted);font-size:13px;text-align:center;margin:14px 0 4px}
.gym .gfavlearn{margin:6px 0 4px}
.gphase canvas{width:100%;display:block;color:var(--text);margin:8px 0}
.gphase .gphnav{display:flex;justify-content:center;align-items:center;gap:14px}
.gphase .gphnav button{width:42px;height:42px;border-radius:50%;background:var(--card2);font-size:20px;color:var(--accent)} .gphase .gphnav span{min-width:50px;text-align:center;color:var(--muted)}
.gym textarea#grep_t{width:100%;min-height:90px}
.gym .gfull{font-size:13px;color:var(--muted);margin:-4px 0 4px}
.gym .gth.gw{width:84px}
.gsheet .gcard{box-shadow:none;padding:0;background:transparent;flex-direction:column;align-items:stretch}
.gsheet .gcard .gfigs{width:100%;justify-content:center} .gsheet .gcard .gfigbtn{width:100%;max-width:220px;height:200px;margin:0 auto} .gsheet .gcard .gfigs.two .gfigbtn{width:48%;height:180px}
.gsheet .gcard .gnofig{display:none}
#sheet:has(.gitem){min-height:86vh}
.gsheet.gitem .gcard .gfigbtn{width:100%;max-width:none;height:min(32vh,260px)} .gsheet.gitem .gfigbtn{display:flex;align-items:center;justify-content:center} .gsheet.gitem .gfigbtn:has(.gfig[style*="--gu"]){height:auto} .gsheet.gitem .gfigbtn .gfig[style*="--gu"]{height:min(calc(var(--gu) * 1.15),52vh,480px);width:auto;max-width:100%} .gsheet.gitem .gcard .gfigs.two .gfigbtn{width:49%;height:min(28vh,220px)}
.gsheet .gterm b{font-size:22px}
.gym .gmore{margin-top:6px}
.gym .gexm{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:10px} .gym .gexm small{width:100%;color:var(--muted);font-size:13px}
.gym .gexm button{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:6px 12px;font-weight:600;font-size:14px}
.gym .gexc{padding:12px 12px 8px}
.gym .gexh{display:flex;align-items:center;justify-content:space-between;gap:8px} .gym .gexh b{font-size:17px}
.gym .gplay{background:var(--accent);color:var(--accent-ink,#fff);border-radius:16px;padding:7px 13px;font-weight:700;font-size:14px} .gym .gplay:disabled{opacity:.4}
.gym .gstage{height:170px;display:flex;align-items:center;justify-content:center;background:var(--card2);border-radius:14px;margin:10px 0 6px}
.gym .gstage .gfig{height:150px;width:min(100%,calc(150px*var(--ar)))} .gym .gstage.pop .gfig{animation:gpop .35s ease-out}
@keyframes gpop{from{transform:scale(.85);opacity:.3}to{transform:none;opacity:1}}
.gym .gl2{display:flex;align-items:center;gap:8px;padding:7px 4px;border-top:.5px solid var(--line);border-radius:10px;transition:background .25s;font-size:15.5px}
.gym .gl2.on{background:var(--accent-soft)} .gym .gl2 .gn{min-width:40px;font-weight:800;color:var(--accent)} .gym .gl2 .gtx{flex:1;min-width:0} .gym .gl2 .gtx small{display:block;color:var(--muted);font-size:12px}
.gym .gip2{cursor:pointer;border-top:0} .gym .gl2 .gi{width:30px;height:30px;flex:none;border-radius:50%;color:var(--muted);font-size:17px;display:flex;align-items:center;justify-content:center}
.gym .gtools2{display:flex;flex-wrap:wrap;gap:4px 14px;padding:8px 4px 2px;border-top:.5px solid var(--line)}
.gym .gtools2 button{display:inline-flex;align-items:center;gap:4px;color:var(--muted);font-size:13.5px;font-weight:600;padding:4px 0} .gym .gtools2 button:disabled{opacity:.35}
.gym .gplus{margin-top:2px;font-size:17px;padding:14px}
.gym .gquick{display:flex;gap:8px;flex-wrap:wrap;margin:4px 0} .gym .gquick button{background:var(--accent-soft);color:var(--accent);border-radius:12px;padding:8px 12px;font-weight:650;font-size:14px}
.gym .gpg{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
.gym .gpt{background:var(--card);border-radius:12px;padding:6px 4px 7px;display:flex;flex-direction:column;align-items:center;gap:3px;border:2px solid transparent}
.gym .gpt>span{height:66px;width:100%;display:flex;align-items:center;justify-content:center} .gym .gpt .gfig{height:62px;width:min(100%,calc(62px*var(--ar)))}
.gym .gmore2{margin-top:14px;background:var(--card);border-radius:14px;padding:2px 10px 8px} .gym .gmore2 summary{cursor:pointer;padding:10px 2px;font-weight:650;color:var(--accent);list-style:none} .gym .gmore2 summary::after{content:" ▾"} .gym .gmore2[open] summary::after{content:" ▴"} .gym .gmore2 .ggh:first-of-type{margin-top:2px}
.gym .gemj{font-size:38px;line-height:1} .gym .gpt small{font-size:12px;line-height:1.2;text-align:center} .gym .gpt.on{border-color:var(--accent);background:var(--accent-soft)}
.gym .gpfoot{position:sticky;bottom:0;padding:10px 0 4px;background:linear-gradient(transparent,var(--bg) 30%);display:flex;gap:8px;align-items:center} .gym .gpfoot .btn{flex:1} .gym .gpprev{width:48px;height:58px;flex:none;display:flex;align-items:center;justify-content:center} .gym .gpprev:empty{display:none} .gym .gpprev .gfig{width:100%;height:100%}
`;
const css3 = `
.gym .gdtm{display:flex;align-items:center;justify-content:center;gap:4px;flex-wrap:wrap;margin:2px 0 8px;font-size:12.5px;color:var(--muted)}
.gym .gdtm button{background:var(--card2);border-radius:12px;padding:4px 7px;font-size:12px;font-weight:600} .gym .gdtm button.on{background:var(--accent-soft);color:var(--accent)} .gym .gdtm .gsep{width:6px}
.gym .gfs{width:100%;height:100%;color:var(--text,#222)} .gym .gmini .gfs{width:52px;height:52px}
.gym .gdstage{height:150px;display:flex;justify-content:center;background:var(--card2);border-radius:14px;margin:10px 0 0} .gym .gdstage .gfs{width:auto;height:150px}
.gym .gbm{display:flex;gap:6px;margin:0 0 10px} .gym .gbm button{flex:1;background:var(--card);border-radius:12px;padding:8px 6px;font-weight:650;font-size:14px;box-shadow:var(--shadow)}
.gym .gbm button.on{background:var(--accent);color:var(--accent-ink,#fff)}
.gym .gcbapp{flex-wrap:wrap} .gym .gcbapp button{flex:1 1 30%;font-size:13px}
.gym .gcbsub{display:flex;gap:4px;margin:0 0 10px;background:var(--card);border-radius:12px;padding:3px;box-shadow:var(--shadow)} .gym .gcbsub button{flex:1;border-radius:10px;padding:7px;font-weight:650}
.gym .gcbsub button.on{background:var(--accent);color:var(--accent-ink,#fff)}
.gym .gcbb{display:flex;gap:4px;flex:none} .gym .gcbb button{min-width:30px;height:30px;border-radius:8px;background:var(--bg)} .gym .gcbb button:disabled{opacity:.3}
.gym .gcbpick{margin-top:8px} .gym .gcbpick details{background:var(--card);border-radius:12px;margin:6px 0;box-shadow:var(--shadow)}
.gym .gcbpick summary{display:flex;justify-content:space-between;padding:10px 12px;cursor:pointer} .gym .gcbi{width:100%;text-align:left}
.gym .gwarn{color:var(--accent)}
.gym .gaw .gtx{cursor:pointer} .gym .gaw.warn{background:var(--accent-soft)} .gym .gaw .gth{flex-shrink:0} .gym .grw.on{background:var(--accent-soft)} .gym .gnote.gawn{margin-left:0} .gym .gack{display:flex;gap:8px;align-items:flex-start;padding:6px 2px;font-size:14px} .gym .gack input{margin-top:3px;accent-color:var(--accent)} .gym .gagame,.gym .garhy{display:block;font-size:13px;margin-top:2px} .gym .garhy{font-style:italic;color:var(--accent)} .gym .gaw+.gdh,.gym .gsrc+.gdh{margin-top:6px}
.gym .gdbeat{display:flex;gap:4px;justify-content:center;margin:10px 0 6px} .gym .gdbeat i{font-style:normal;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--card2);color:var(--muted);font-weight:800;font-size:15px;transition:all .12s}
.gym .gdbeat i.on{background:var(--accent);color:var(--accent-ink,#fff);transform:scale(1.15)}
.gym .gdh{display:flex;align-items:center;gap:8px;padding:10px 4px 2px;border-top:.5px solid var(--line)} .gym .gdh .gtx{flex:1;min-width:0} .gym .gdh b{font-size:15px;color:var(--accent)} .gym .gdh small{display:block;color:var(--muted);font-size:12px}
.gym .gdh .gi{width:30px;height:30px;flex:none;border-radius:50%;color:var(--muted);font-size:17px;display:flex;align-items:center;justify-content:center}
.gym .gdh+.gl2{border-top:0}
.gym .gdch{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 8px} .gym .gdch button{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:7px 11px;font-size:14px;font-weight:600;text-align:left}
.gym .gdch button small{display:block;font-weight:400;color:var(--muted);font-size:11.5px} .gym .gdch button.on{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}
.gym .gdprev{background:var(--card2);border-radius:12px;padding:4px 10px 6px;margin:8px 0} .gym .gdprev .gl2:first-of-type{border-top:0}
.gym .gext{margin-top:8px} .gym .gext summary{list-style:none;display:flex;align-items:center;gap:6px;color:var(--muted);font-size:14px;font-weight:600;padding:10px 4px;cursor:pointer}
.gym .gext summary::-webkit-details-marker{display:none} .gym .gext summary svg{transition:transform .2s} .gym .gext[open] summary svg{transform:rotate(90deg)}
`;
const css4 = `
.gym .grw .gfav,.gym .grw .gspk{width:44px;height:44px;margin:-6px -6px -6px 0}
.gym .gterm .gfav,.gym .gterm .gspk{width:44px;height:44px;margin:-8px -6px -6px 0}
.gym .gstrip button{padding:9px 13px} .gym .gallb{padding:11px 14px 11px 6px}
.gym .gall button,.gym .gscope button{padding:9px 13px}
.gym .gtools button,.gym .gaud button{padding:10px 14px}
.gym .gcrumb button{padding:9px 0}
.gym .gth{width:64px;height:64px} .gym .gth.gw{width:104px}
.gym .gsrc,.gym .gsayh,.gym .galso small,.gym .ggrp{font-size:13px} .gym .ggh{font-size:13px} .gym .gfull{font-size:13.5px}
.gym .gall button small,.gym .gscope button small{font-size:12.5px} .gym .gct small{font-size:13.5px}
.gym .gsrc,.gym .gfull,.gym .ggh,.gym .gct small,.gym .gsayh,.gym .ggrp,.gym .gall button small,.gym .gscope button small,.gym .gcrumb{color:color-mix(in srgb,var(--muted) 60%,var(--text))}
.gym .gall button.on small,.gym .gscope button.on small{color:inherit}
.gym .gcrow{display:flex;align-items:center;gap:6px} .gym .gcrow .gcrumb{flex:1;min-width:0}
.gym .gview{flex:none;width:44px;height:44px;margin:-6px -6px 2px 0;border-radius:12px;font-size:20px;color:var(--accent);display:flex;align-items:center;justify-content:center}
.gym .ggrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.gym .ggrid .ggh{grid-column:1/-1;margin:8px 4px 0}
.gym .ggrid .grw{flex-direction:column;align-items:stretch;position:relative;margin:0;padding:8px;gap:6px}
.gym .ggrid .gth,.gym .ggrid .gth.gw{width:100%;height:118px;padding:6px}
.gym .ggrid .gct b{font-size:14.5px} .gym .ggrid .gct small{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.gym .ggrid .gfav{position:absolute;top:4px;right:4px;margin:0;background:color-mix(in srgb,var(--card) 80%,transparent);border-radius:50%}
.gym .ggrid .gspk{position:absolute;top:4px;left:4px;margin:0;background:color-mix(in srgb,var(--card) 80%,transparent);border-radius:50%}
.gtstrip{margin:14px -16px 0;padding:4px 0 6px}
.gym .gallb.on{color:var(--accent)}
.gts{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:4px 16px;position:relative}
.gts::-webkit-scrollbar{display:none}
.gts button{flex:none;width:112px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px;border-radius:12px;background:var(--card);box-shadow:var(--shadow);text-align:center;min-height:44px}
.gts button b{font-size:12.5px;font-weight:600;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.gts button .gth,.gts button .gth.gw{width:100%;height:44px;padding:2px}
.gts button.on{background:var(--accent);color:var(--accent-ink,#fff)} .gts button.on .gth{background:var(--card)}
.gym.gpin .gsearch{position:sticky;z-index:7;box-shadow:0 0 0 8px var(--bg),var(--shadow);animation:gslide .18s ease-out}
@keyframes gslide{from{transform:translateY(-70%);opacity:0}}
`;
const s = document.createElement("style"); s.textContent = css + css2 + css3 + css4; document.head.appendChild(s);
if(window.speechSynthesis) try{ speechSynthesis.getVoices(); }catch(e){}
/* ---------- для «Карточек»: случайное упражнение ОРУ из конструктора ----------
   kind "pose" — только исходное положение; иначе 2–3 счёта движений, потом «и. п.» (и иногда «то же в другую сторону»).
   Возвращает {ip:{txt, fig, rule}, lines:[{n, txt, fig, notes}]}; fig — [dataURL, ширина, высота]. Состояние конструктора не трогает. */
function randomEx(kind){
  if(!D || !window.Figure) return null;
  const keep = {legs:G.legs, arms:G.arms, ex:G.ex}, rnd = a => a[Math.floor(Math.random()*a.length)], B = D.builder;
  try{
    G.legs = rnd(B.legs.map((l, i) => [l, i]).filter(([l]) => l.st==="stand" || l.st==="apart").map(x => x[1]));
    G.arms = rnd(B.arms.map((a, i) => i)); startEx();
    const ip = ipPhrase(), ipF = stFig(Object.assign({}, G.ex, G.ex.start)), out = {ip:{txt:ip.txt, fig:FIG[ipF], rule:ip.rule}, lines:[]};
    if(kind==="pose") return out;
    // как в настоящих ОРУ: 1 — основное движение (ноги или туловище, часто с руками); дальше либо сразу «и. п.» и «то же в другую сторону»,
    // либо ещё движение рук (головы) и возврат основного; в конце — «и. п.»
    const opt = (o, c, back) => { const a = o[c].map((m, i) => [m, i]).filter(([m]) => back ? m.back : !m.back && (c!=="arms" || m.g!=="arc" || Math.random() < .3)); return a.length ? rnd(a)[1] : null; };
    let o = exOpts(G.ex), mains = ["legs","torso"].filter(c => opt(o, c)!==null), main = mains.length && Math.random() < .8 ? rnd(mains) : "arms";
    const p1 = {[main]:opt(o, main)}; if(main!=="arms" && Math.random() < .5){ const a = opt(o, "arms"); if(a!==null) p1.arms = a; }
    if(p1[main]===null || !exApply(G.ex, p1)) return out;
    addPick(p1);
    if(Math.random() < .45 || main==="arms"){ if(main==="arms" && Math.random() < .6){ o = exOpts(G.ex); const a = opt(o, "arms"); if(a!==null) addPick({arms:a}); } }
    else {
      o = exOpts(G.ex); const c2 = o.head.length && Math.random() < .2 ? "head" : "arms", a = opt(o, c2); if(a!==null) addPick({[c2]:a});
      o = exOpts(G.ex); const b = opt(o, main, true); if(b!==null) addPick({[main]:b});
    }
    if(!G.ex.cnt) return out;
    addIp(); if(canRepeat() && G.ex.blockMir && Math.random() < .5) addRepeat();
    out.lines = G.ex.lines.map(l => ({n:l.n, txt:l.txt, fig:l.fig ? FIG[l.fig] : null, notes:l.notes || []}));
    return out;
  } catch(e){ return null; }
  finally { G.legs = keep.legs; G.arms = keep.arms; G.ex = keep.ex; }
}
/* ---------- показ на паре: одна статья на весь экран, листается стрелками (кнопка у преподавателя в «Словаре ЛА») ---------- */
let SHW = null;
const showIds = id => { const it = ITEM[id], L = (BYCAT[it.c]||[]).filter(x => !DORD.hid("i:"+x.id) && (!x.x || x===it)).map(x => x.id); return L.includes(id) ? L : [id]; };
function openShow(id, ids){ if(!ITEM[id]) return; ids = (ids || showIds(id)).filter(x => ITEM[x]); SHW = {ids, i:Math.max(0, ids.indexOf(id)), nm:true}; try{ const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if(p) p.catch(() => {}); }catch(e){} pushSheet(showSheet); }
function showSheet(){ const it = ITEM[SHW.ids[SHW.i]]; if(!it) return closeSheet(); loadFigs(chOf(it)); if(it.an) loadAnim(); const n = SHW.ids.length, B = "tw:inline-flex tw:min-h-12 tw:min-w-12 tw:items-center tw:justify-center tw:rounded-xl tw:border-0 tw:bg-[var(--card2)] tw:px-4 tw:text-base tw:font-semibold tw:text-[var(--ink)]";
  openSheet(`<div class="gym gsheet gshow" data-gid="${esc(it.id)}"><div class="gshp">${ganOk(it) ? ganHTML(it) : !it.figs.length ? "" : carOk(it) ? `<div class="gfigw">${carHTML(it)}</div>` : `<div class="gfigw">${figBtn(it.figs, it.t)}</div>`}</div>
    <div class="tw:text-center tw:pt-2">${SHW.nm ? `<b class="gsht">${sth(it.t)}</b><div class="gshz" lang="zh">${esc(it.zh||"")}</div>${it.figs.length ? "" : `<div class="tw:mx-auto tw:max-w-3xl tw:text-2xl tw:leading-9">${sth(Zh() ? it.dz || it.d : it.d)}</div>`}` : ""}
    <div class="tw:mt-3 tw:flex tw:flex-wrap tw:items-center tw:justify-center tw:gap-2">${n>1 ? `<button class="${B}" data-gshn="-1" aria-label="${tx("Предыдущий термин","上一个")}">${gaic("prev")}</button>` : ""}<button class="${B}" data-gshn="0" aria-pressed="${!SHW.nm}">${SHW.nm ? tx("Скрыть название","隐藏名称") : tx("Показать название","显示名称")}</button>${n>1 ? `<button class="${B}" data-gshn="1" aria-label="${tx("Следующий термин","下一个")}">${gaic("next")}</button><span class="muted tw:min-w-16 tw:text-sm">${SHW.i+1} / ${n}</span>` : ""}</div></div></div>`); initCar(); }
showSheet.gid = null;
function showGo(k){ if(!SHW) return; if(k) SHW.i = (SHW.i + k + SHW.ids.length) % SHW.ids.length; else SHW.nm = !SHW.nm; showSheet(); }
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-gshow],[data-gshn]"); if(!b) return; if(b.dataset.gshow) openShow(b.dataset.gshow, b.dataset.list && b.dataset.list.split(",")); else showGo(+b.dataset.gshn); });
document.addEventListener("keydown", e => { if(!document.querySelector("#modal.open .gshow")) return; const k = {ArrowRight:1, PageDown:1, ArrowLeft:-1, PageUp:-1}[e.key]; if(k){ e.preventDefault(); showGo(k); } });
addEventListener("popstate", () => setTimeout(() => { if(document.fullscreenElement && SHW && !document.querySelector("#modal.open .gshow")) document.exitFullscreen().catch(() => {}); }, 60));
window.GYM = {row:id => ITEM[id] ? (loadFigs(chOf(ITEM[id])), rowHTML(ITEM[id])) : "", pic:id => { const it = ITEM[id]; if(!it || !it.figs.length) return ""; loadFigs(chOf(it)); return FIG[it.figs[0]] ? fig(it.figs[0]) : ""; }, chOf, item:id => ITEM[id], items:() => D ? D.items : [], tree:() => D, screen, load, restore, nav:navState, foot:footSvg, randomEx,
  count:q => { if(!D || !String(q||"").trim()) return null; try{ const a = matches(String(q).trim()); return a.items.length + a.mine.length; }catch(e){ return null; } },   // словарь ещё индексируется — число не показываем   // для общего поиска «Везде» (если словарь ещё не загружен — null)
  tab:k => { G.tab = k; G.q = ""; },
  search:q => { G.tab = "dict"; G.topic = null; G.ch = null; G.q = String(q||""); G.scope = "all"; G.more = 0; if(state.screen==="dict") render(); else go("dict"); },
  open:(topic, ch) => { if(state.screen!=="dict"){ state.screen = "dict"; history.pushState({screen:"dict"}, ""); } G.tab = "dict"; G.q = ""; navTo(topic, ch); }};   // foot — схема стоп для «Карточек» (набор «Экзерсис на слух»)
})();
