/* Адвент-игра «Дед Мороз на крышах» (ADVG.chimney): механика в жанре wall-kick.
   Игра идёт внутри извилистого вертикального коридора; в нём — отдельные короткие стенки. Дед Мороз висит на стенке
   (с любой стороны, спиной к ней) и почти всегда заметно сползает. Нажать — прыжок от стены, зажать — высокий прыжок;
   нажать в воздухе — сальто назад (один раз за прыжок), зажать в воздухе — высокое сальто.
   Не скользят: золотые вешки высоты (каждые 10 м), стенки с золотыми кольцами перед трудными местами, движущиеся стенки.
   Опасности: сосульки на стороне стенки, ледяные ежи на цепи (туда-обратно) и вокруг стенки, конвейеры, стенки,
   которые разворачиваются по таймеру, снизу — ракеты салюта. Карта меняется каждые 30 м: крыши, зимний лес,
   ледяная пещера, праздничное небо. Очки — только метры; мандарины копятся в своём кошельке (advChimSkin.m), за них — наряды.
   Генератор ставит каждую стенку по рассчитанной траектории прыжка и проверяет достижимость из полосы высот.
   Мир — в своих единицах (wu), y вверх; 1 wu = k CSS-пикселей; 1 м = 60 wu. */
(function(){
  window.ADVG = window.ADVG || {};
  var PW = 360, VX = 255, VY0 = 245, GRAV = 1800, GRAV_DN = 1800, HOLD_G = 0.15, HOLD_MAX = 0.56, HANG_V = 68, TERM = 408, VDJ = 330, TRAMP_V = 615, RUN = 128, DT = 1 / 120, TS = 0.8;   // TS — вся игра идёт на 20% медленнее
  var HW = 9, HH = 15, WW = 12, METRE = 60, MARK = 600, MAPH = 1800, SLIP = 19, SLIP_ICE = 64, CONV_UP = 51, CONV_DN = 77, CRUMBLE_T = 1.1;
  var TUTKEY = "advChimTut2";   // 18.12: новое обучение — подсказки на фоне увидят все ещё раз
  function hash(i, j){ var s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }
  function rr(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function rnd(a, b){ return a + Math.random() * (b - a); }
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  // прыжок: резкий взлёт, короткое зависание наверху, падение тяжелее взлёта, предельная скорость падения;
  // пока палец держит (не дольше HOLD_MAX) — тяга вверх слабеет медленнее
  function integ(s, dt){
    var g = s.ht > 0 ? GRAV * HOLD_G : Math.abs(s.vy) < HANG_V ? GRAV * 0.6 : s.vy > 0 ? GRAV : GRAV_DN;
    if(s.ht > 0) s.ht -= dt; s.vy -= g * dt; if(s.vy < -TERM) s.vy = -TERM; s.x += s.vx * dt; s.y += s.vy * dt;
  }
  // коридор: центр и полуширина на высоте y (у старта — ровный)
  function corr(y){ return { c: PW / 2, h: PW / 2 - 8 }; }   // без боковых границ: весь экран, стенки не ближе 8 к краю
  function mapOf(y){ return Math.max(0, Math.min(3, Math.floor(y / MAPH))); }
  // касание героя со стенкой w при её положении wx: 0 — нет, иначе сторона −1/1
  function touch(x, y, px, w, wx, py, vx){
    if(w.gone || w.plat) return 0;
    if(Math.abs(x - wx) > w.w / 2 + HW || y - HH * 0.6 > w.y1 || y + HH * 0.3 < w.y0 + 4) return 0;
    if(vx && py != null && py - HH * 0.6 > w.y1 - 3) return vx > 0 ? -1 : 1;   // сел на стенку сверху — на ту сторону, откуда прилетел
    return px < wx ? -1 : 1;
  }
  // площадка: приземлиться можно только сверху, снизу и сбоку пролетаем
  function ptouch(x, y, py, vy, w){ return w.plat && vy <= 0 && py - HH >= w.y - 0.5 && y - HH <= w.y && Math.abs(x - w.bx) <= w.hw + HW * 0.5; }
  function hit(x, y, px, py, vy, w, wx, vx){ if(w.plat) return ptouch(x, y, py, vy, w) ? (px < x ? 1 : px > x ? -1 : 1) : 0; return touch(x, y, px, w, wx, py, vx); }
  // палитры карт: снаружи коридора, коридор, кромка
  var PAL = [
    { out: [104, 128, 190], cor: [250, 212, 196], edge: "#ffffff" },   // крыши Петербурга: голубые сумерки, розовый закат
    { out: [212, 228, 242], cor: [128, 184, 236], edge: "#ffffff" },   // зимний лес: светлый снежный день
    { out: [170, 232, 234], cor: [64, 166, 186], edge: "#e9ffff" },    // ледяная пещера: светлая бирюза
    { out: [250, 172, 110], cor: [112, 84, 172], edge: "#ffe9c8" }     // праздничное небо: тёплый вечер
  ];
  var DK = 1;   // в тёмной теме чуть приглушаем
  function palAt(y, key){
    var m = mapOf(y), c = PAL[m][key], b = (m + 1) * MAPH, d = y - (b - 160);
    if(m < 3 && d > 0){ var n = PAL[m + 1][key], f = clamp(d / 320, 0, 1); f = f * f * (3 - 2 * f); return [c[0] + (n[0] - c[0]) * f, c[1] + (n[1] - c[1]) * f, c[2] + (n[2] - c[2]) * f]; }
    var d2 = y - m * MAPH;
    if(m > 0 && d2 < 160){ var p = PAL[m - 1][key], f2 = clamp((160 - d2) / 320, 0, 1); f2 = f2 * f2 * (3 - 2 * f2); return [c[0] + (p[0] - c[0]) * f2, c[1] + (p[1] - c[1]) * f2, c[2] + (p[2] - c[2]) * f2]; }
    return c;
  }
  function rgb(a){ return "rgb(" + (a[0] * DK | 0) + "," + (a[1] * DK | 0) + "," + (a[2] * DK | 0) + ")"; }
  function edgeOff(y, m){   // насколько кромка коридора выступает наружу (вид кромки зависит от карты)
    if(m === 0) return (hash(Math.floor(y / 48), 3) - 0.5) * 16;
    if(m === 1) return 9 * Math.abs(Math.sin(y / 22)) + 3 * Math.sin(y / 9) - 4;
    if(m === 2){ var q = (y / 18) % 2; return 10 * Math.abs(q - 1) - 5; }
    return 10 * Math.abs(Math.sin(y / 30)) - 4;
  }

  // ---------- наряды (покупаются за мандарины, хранятся в advChimBag: { m, own:[id], cur })
  // свой кошелёк: мандарины собираются только в этой игре; там же купленные наряды — advChimSkin { m, own:[id], cur }
  var SKINKEY = "advChimSkin", PRICE = 50;
  var SKINS = [
    { id: "ded", ru: "Дед Мороз", zh: "严寒老人" }, { id: "sneg", ru: "Снегурочка", zh: "雪姑娘" }, { id: "snowman", ru: "Снеговик", zh: "雪人" },
    { id: "peng", ru: "Пингвин", zh: "企鹅" }, { id: "deer", ru: "Олень", zh: "驯鹿" }, { id: "bear", ru: "Белый медвежонок", zh: "小白熊" }, { id: "cat", ru: "Кот в шапке", zh: "戴帽小猫" }
  ];
  function loadBag(){ var s = null; try{ s = JSON.parse(localStorage.getItem(SKINKEY) || "null"); }catch(e){} s = s && typeof s === "object" ? s : {};
    return { m: Math.max(0, +s.m || 0), own: Array.isArray(s.own) ? s.own : [], cur: s.cur || "ded" }; }
  function saveBag(b){ try{ localStorage.setItem(SKINKEY, JSON.stringify({ m: b.m, own: b.own, cur: b.cur })); }catch(e){} }
  function addMand(n){ var b = loadBag(); b.m = Math.max(0, b.m + n); saveBag(b); return b.m; }
  function owns(b, id){ return id === "ded" || b.own.indexOf(id) >= 0; }
  // P: { cling, run, stand, t } — поза; рисуем в своих координатах (смотрит вправо, стенка слева, ноги внизу ≈ +15)
  function legs(g, col, P){ g.fillStyle = col;
    if(P.run){ var ph = Math.sin(P.t * 22); rr(g, -4 - 5 * ph, 10 - 2 * Math.max(0, ph), 7, 5, 2); g.fill(); rr(g, -2 + 5 * ph, 10 - 2 * Math.max(0, -ph), 7, 5, 2); g.fill(); }
    else if(P.cling || P.stand){ rr(g, -8, 11, 7, 5, 2); g.fill(); rr(g, 1, 11, 7, 5, 2); g.fill(); }
    else { rr(g, -7, 10, 7, 5, 2); g.fill(); rr(g, 3, 7, 7, 5, 2); g.fill(); } }
  function arms(g, col, hand, P, lw){ g.strokeStyle = col; g.lineWidth = lw || 4.5; g.lineCap = "round";
    g.beginPath(); g.moveTo(-4, -5); if(P.cling) g.lineTo(-11, -11); else g.lineTo(-5, -15); g.stroke();
    g.beginPath(); g.moveTo(4, -5); if(P.cling) g.lineTo(10, 0); else g.lineTo(11, -10); g.stroke();
    if(hand){ g.fillStyle = hand; g.beginPath(); if(P.cling){ g.arc(-12, -12, 2.8, 0, 7); g.arc(11, 1, 2.8, 0, 7); } else { g.arc(-5, -17, 2.8, 0, 7); g.arc(12, -11, 2.8, 0, 7); } g.fill(); } }
  function coat(g, col, trim){ g.fillStyle = col; g.beginPath(); g.moveTo(-6, -8); g.lineTo(6, -8); g.lineTo(9, 12); g.lineTo(-9, 12); g.closePath(); g.fill();
    if(trim){ g.fillStyle = trim; g.fillRect(-9, 9, 18, 3.5); g.fillRect(-1.3, -7, 3, 17); } }
  function eyes(g, x1, x2, y, c){ [x1, x2].forEach(function(x){ g.fillStyle = c || "#2a2230"; g.beginPath(); g.ellipse(x, y, 1.15, 1.5, 0, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x + 0.4, y - 0.55, 0.45, 0, 7); g.fill(); });
    g.fillStyle = "rgba(255,120,130,.45)"; g.beginPath(); g.arc(x1 + 1.5, y + 2.6, 1.15, 0, 7); g.arc(x2 - 1.6, y + 2.6, 1.15, 0, 7); g.fill(); }
  function flk(g, x, y, r, c){ g.strokeStyle = c; g.lineWidth = r * 0.3; g.beginPath(); for(var i = 0; i < 3; i++){ var a = i * Math.PI / 3 + 0.52; g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); }
  // рисованные фигурки (adv/art.js); картинки нет — false, рисуем по-старому
  function S3(g, n, x, y, u, sx, sy){ return !!window.advArt && window.advArt(g, n, x, y, u, sx, sy); }
  function tile3(g, n, x, y, w, h, r){ return !!window.advArtTile && window.advArtTile(g, n, x, y, w, h, r); }
  function pose3(g, id, P){ var f = P.t * 22 / 6.2832 % 1; return S3(g, "s_" + (DRAW[id] ? id : "ded") + (P.cling ? "_c" : P.run ? Math.floor((f < 0 ? f + 1 : f) * 6) % 6 : P.stand ? "_s" : "_j"), 0, 16, 32); }
  function sticker(g, id, P){ if(pose3(g, id, P)) return; advSticker(g, 21, 32, 19, 19, function(q){ (DRAW[id] || DRAW.ded)(q, P); }); }
  function scarf(g, col){ g.fillStyle = col; rr(g, -6, -9.5, 13, 3.6, 1.8); g.fill(); rr(g, -7, -8, 3.4, 8, 1.6); g.fill();
    g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(-7, -4.6, 3.4, 1); g.fillRect(-7, -2.4, 3.4, 1); g.fillRect(-2, -9.4, 1, 3.3); g.fillRect(2.4, -9.4, 1, 3.3); }
  var SNOWC = "#f4f7fc";
  var DRAW = {
    ded: function(g, P){
      g.fillStyle = "#b98a4e"; g.beginPath(); g.ellipse(-10, -3, 8, 11, -0.2, 0, 7); g.fill();
      g.fillStyle = "#ffe9b8"; g.beginPath(); for(var si = 0; si < 10; si++){ var sa = -Math.PI / 2 + si * Math.PI / 5, sr = si % 2 ? 1.4 : 3; g.lineTo(-13 + Math.cos(sa) * sr, -2 + Math.sin(sa) * sr); } g.closePath(); g.fill();
      g.fillStyle = "#e5484d"; g.fillRect(-10.5, -18, 4, 5); g.fillStyle = "#ffd34d"; g.fillRect(-9, -18, 1, 5);
      g.fillStyle = "#8f6634"; g.beginPath(); g.ellipse(-7, -13, 3.5, 2.2, 0.3, 0, 7); g.fill();
      legs(g, "#3a2c28", P); coat(g, "#d3343d", SNOWC); g.fillStyle = "#3a2c28"; g.fillRect(-7.6, 1, 15.2, 2.6); g.fillStyle = "#ffd34d"; rr(g, -2, 0.4, 4, 3.8, 0.8); g.fill(); flk(g, -5, 6.4, 1.6, "#ffd873"); flk(g, 5, 6.4, 1.6, "#ffd873"); arms(g, "#b02a32", "#3f9a63", P);
      g.fillStyle = "#f3c9a8"; g.beginPath(); g.arc(1, -14, 5.6, 0, 7); g.fill();
      g.fillStyle = SNOWC; g.beginPath(); g.moveTo(-5, -13); g.quadraticCurveTo(-4, -2, 2, 2); g.quadraticCurveTo(7, -3, 7, -13); g.quadraticCurveTo(1, -9, -5, -13); g.fill();
      g.beginPath(); g.ellipse(-0.3, -11, 3, 1.6, 0.2, 0, 7); g.ellipse(4.3, -11, 3, 1.6, -0.2, 0, 7); g.fill();
      g.fillStyle = "#e07a6a"; g.beginPath(); g.arc(3, -12.6, 1.6, 0, 7); g.fill();
      eyes(g, 3.8, 0.5, -15.6);
      g.fillStyle = "#c8323a"; g.beginPath(); g.arc(1, -18.3, 6, Math.PI, 0); g.fill();
      g.beginPath(); g.moveTo(-4, -20); g.quadraticCurveTo(-3, -28, -9, -23); g.lineTo(-5, -18); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-5, -19); g.quadraticCurveTo(0, -29, 6, -19); g.closePath(); g.fill();
      g.fillStyle = SNOWC; rr(g, -6, -20, 14, 4, 2); g.fill(); g.beginPath(); g.arc(-9.4, -22, 2.2, 0, 7); g.fill();
    },
    sneg: function(g, P){   // голубая шубка, коса за спиной, кокошник
      g.strokeStyle = "#e3b94e"; g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.moveTo(-3, -13); g.quadraticCurveTo(-10, -4, -8, 8); g.stroke();
      g.fillStyle = "#c99a2e"; for(var i = 0; i < 4; i++){ g.beginPath(); g.arc(-6.5 - i * 0.6, -8 + i * 4, 1.1, 0, 7); g.fill(); }
      g.fillStyle = "#e9eef7"; g.beginPath(); g.arc(-8, 9.5, 2, 0, 7); g.fill();
      legs(g, "#2f4f9a", P); coat(g, "#6fb4ee", SNOWC); flk(g, -4.6, 5, 2, "#ffffff"); flk(g, 4.8, 5, 2, "#ffffff"); flk(g, 4, -1.5, 1.4, "#ffffff"); flk(g, -3.6, -1.5, 1.4, "#ffffff"); arms(g, "#5aa0e0", SNOWC, P); g.fillStyle = SNOWC; rr(g, -6, -9.6, 13, 3.4, 1.7); g.fill();
      g.fillStyle = "#f3d0b4"; g.beginPath(); g.arc(1, -14, 5.6, 0, 7); g.fill();
      g.fillStyle = "#e3b94e"; g.beginPath(); g.arc(1, -15.5, 5.7, Math.PI * 1.05, Math.PI * 1.95); g.fill();
      g.fillStyle = "#f2a3a3"; g.beginPath(); g.arc(4.8, -12.5, 1.3, 0, 7); g.fill();
      eyes(g, 4, 0.8, -14.6);
      g.fillStyle = "#3f7fd0"; g.beginPath(); g.moveTo(-5, -18); g.quadraticCurveTo(1, -28, 7, -18); g.closePath(); g.fill();
      g.strokeStyle = SNOWC; g.lineWidth = 1.4; g.stroke();
      flk(g, 1, -21.3, 1.9, "#ffffff"); g.fillStyle = "#ffffff"; for(i = -2; i <= 2; i++){ g.beginPath(); g.arc(1 + i * 2.4, -18.2, 0.75, 0, 7); g.fill(); }
    },
    snowman: function(g, P){   // три кома, ведро, морковка, руки-веточки
      var b = P.run ? Math.abs(Math.sin(P.t * 22)) * 1.5 : 0;
      g.strokeStyle = "#6b4a2b"; g.lineWidth = 1.8; g.lineCap = "round"; g.beginPath();
      if(P.cling){ g.moveTo(-5, -4); g.lineTo(-12, -11); g.moveTo(-10, -9); g.lineTo(-13, -8); g.moveTo(5, -4); g.lineTo(11, 0); }
      else { g.moveTo(-5, -4); g.lineTo(-7, -14); g.moveTo(-6.4, -11); g.lineTo(-9, -12); g.moveTo(5, -4); g.lineTo(12, -10); g.moveTo(10, -8.5); g.lineTo(12.5, -7); }
      g.stroke();
      g.fillStyle = "#ffffff"; g.strokeStyle = "#9fb3cc"; g.lineWidth = 1;
      [[0, 7 - b, 8.5], [0, -3 - b, 6.5], [1, -13 - b, 5.2]].forEach(function(c){ g.beginPath(); g.arc(c[0], c[1], c[2], 0, 7); g.fill(); g.stroke(); });
      g.fillStyle = "#2a2230"; g.beginPath(); g.arc(1.5, -4 - b, 0.9, 0, 7); g.arc(1.5, 0 - b, 0.9, 0, 7); g.fill();
      eyes(g, 3.5, 0.4, -14 - b);
      g.fillStyle = "#f08a24"; g.beginPath(); g.moveTo(3.5, -12.8 - b); g.lineTo(9.5, -11.6 - b); g.lineTo(3.5, -11 - b); g.closePath(); g.fill();
      g.fillStyle = "#d84a4a"; rr(g, -5, -9 - b, 12, 3, 1.5); g.fill();
      g.fillStyle = "#4f6aa8"; g.beginPath(); g.moveTo(-4, -17.5 - b); g.lineTo(6, -17.5 - b); g.lineTo(5, -24.5 - b); g.lineTo(-3, -24.5 - b); g.closePath(); g.fill(); rr(g, -6, -18.6 - b, 14, 2, 1); g.fill();
      g.fillStyle = "#e5484d"; g.fillRect(-3.8, -20.6 - b, 9.6, 2); g.fillStyle = "#4fae6c"; g.beginPath(); g.ellipse(4, -21 - b, 1.9, 1, -0.6, 0, 7); g.fill(); g.fillStyle = "#ffd34d"; g.beginPath(); g.arc(2.6, -19.8 - b, 0.9, 0, 7); g.fill();
    },
    peng: function(g, P){
      g.fillStyle = "#f29a2e"; if(P.run){ var ph = Math.sin(P.t * 22); g.beginPath(); g.ellipse(-3 - 3 * ph, 14, 4, 2, 0, 0, 7); g.ellipse(3 + 3 * ph, 14, 4, 2, 0, 0, 7); g.fill(); }
      else { g.beginPath(); g.ellipse(-4, 14, 4, 2, 0, 0, 7); g.ellipse(4, 14, 4, 2, 0, 0, 7); g.fill(); }
      g.fillStyle = "#2c3a5e"; g.beginPath(); g.ellipse(0, -1, 9, 14, 0, 0, 7); g.fill();
      arms(g, "#2c3a5e", null, P, 4);
      g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(2.5, 2, 5.5, 9.5, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(3.5, -10, 4, 3.5, 0, 0, 7); g.fill();
      eyes(g, 5, 2, -11);
      g.fillStyle = "#f29a2e"; g.beginPath(); g.moveTo(6.5, -9.5); g.lineTo(11.5, -8.3); g.lineTo(6.5, -7.2); g.closePath(); g.fill();
      scarf(g, "#3fa66b"); g.strokeStyle = "#e5484d"; g.lineWidth = 1.8; g.beginPath(); g.arc(0.5, -10, 6.6, Math.PI * 1.05, Math.PI * 1.8); g.stroke(); g.fillStyle = "#ff7f86"; g.beginPath(); g.arc(-3.6, -10.5, 2.7, 0, 7); g.fill(); g.fillStyle = "#ffb3b7"; g.beginPath(); g.arc(-3.8, -10.8, 1.5, 0, 7); g.fill();
    },
    deer: function(g, P){
      legs(g, "#3b2a1e", P);
      g.fillStyle = "#a8743f"; g.beginPath(); g.ellipse(0, 2, 8.5, 10.5, 0, 0, 7); g.fill();
      g.fillStyle = "#f1dfc4"; g.beginPath(); g.ellipse(2.5, 4, 4.5, 6.5, 0, 0, 7); g.fill();
      arms(g, "#946234", "#3b2a1e", P, 4);
      g.strokeStyle = "#d9b98a"; g.lineWidth = 1.8; g.lineCap = "round"; g.beginPath();
      g.moveTo(-1, -18); g.lineTo(-4, -25); g.moveTo(-3, -22); g.lineTo(-7, -23); g.moveTo(3, -18); g.lineTo(5, -26); g.moveTo(4.3, -22.5); g.lineTo(8, -24); g.stroke();
      g.fillStyle = "#a8743f"; g.beginPath(); g.arc(1, -14, 5.4, 0, 7); g.fill();
      g.beginPath(); g.ellipse(-4.5, -17, 2.6, 1.3, -0.5, 0, 7); g.fill();
      g.fillStyle = "#e6cfac"; g.beginPath(); g.ellipse(5, -12, 3.4, 2.6, 0, 0, 7); g.fill();
      g.fillStyle = "#2a2230"; g.beginPath(); g.arc(7.6, -12.6, 1.3, 0, 7); g.fill();
      eyes(g, 3.4, 0.2, -15.6);
      g.fillStyle = "#ffe9c9"; [[-5, -1], [-6, 3], [-4.6, 6.6]].forEach(function(q){ g.beginPath(); g.arc(q[0], q[1], 0.9, 0, 7); g.fill(); });
      [[-4, -25, "#ff6b6b"], [-7, -23, "#ffd166"], [5, -26, "#6ec1ff"], [8, -24, "#7ee08a"]].forEach(function(q){ g.fillStyle = q[2]; g.beginPath(); g.arc(q[0], q[1], 1.4, 0, 7); g.fill(); });
      scarf(g, "#cf2f3a"); g.fillStyle = "#ffd34d"; g.beginPath(); g.arc(1.5, -5.4, 1.7, 0, 7); g.fill();
    },
    bear: function(g, P){
      legs(g, "#d9dee8", P);
      g.fillStyle = "#fbfcff"; g.strokeStyle = "#a9b4c6"; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 2, 9, 10.5, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#3f7fd0"; g.beginPath(); g.moveTo(-6, -8); g.lineTo(6.5, -8); g.quadraticCurveTo(10, 0, 9, 6); g.quadraticCurveTo(0, 8.5, -9, 6); g.quadraticCurveTo(-10, 0, -6, -8); g.fill(); g.fillStyle = "#ffffff"; g.fillRect(-8.6, 4, 17.2, 1.1); [-5, 0, 5].forEach(function(x){ flk(g, x, 1, 1.8, "#ffffff"); });
      arms(g, "#3672c0", "#fbfcff", P, 5); g.strokeStyle = "#a9b4c6"; g.lineWidth = 0.8;
      g.fillStyle = "#fbfcff"; g.beginPath(); g.arc(-3.5, -19, 2.4, 0, 7); g.arc(5, -19, 2.4, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.arc(1, -14, 6, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#eef1f7"; g.beginPath(); g.ellipse(4.2, -12, 3.2, 2.4, 0, 0, 7); g.fill();
      g.fillStyle = "#2a2230"; g.beginPath(); g.arc(6.4, -12.6, 1.1, 0, 7); g.fill();
      eyes(g, 3.4, 0, -15.8);
      scarf(g, "#ffb03a");
    },
    cat: function(g, P){
      g.strokeStyle = "#ee9b45"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(-6, 8); g.quadraticCurveTo(-15, 6, -12, -4); g.stroke();
      legs(g, "#d9822f", P);
      g.fillStyle = "#f5aa55"; g.beginPath(); g.ellipse(0, 2, 8, 10.5, 0, 0, 7); g.fill();
      g.fillStyle = "#fff4e4"; g.beginPath(); g.ellipse(2.5, 4, 4, 6, 0, 0, 7); g.fill();
      g.strokeStyle = "#c56a1e"; g.lineWidth = 1.3; g.beginPath(); [-2, 1.5, 5].forEach(function(y){ g.moveTo(-7.4, y); g.lineTo(-4, y + 0.8); }); g.stroke(); arms(g, "#ee9b45", "#fff4e4", P, 4); scarf(g, "#3fa66b");
      g.fillStyle = "#f5aa55"; g.beginPath(); g.arc(1, -13.5, 5.6, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-4, -16); g.lineTo(-3.5, -22); g.lineTo(0, -18); g.closePath(); g.moveTo(3, -18.5); g.lineTo(6.5, -22); g.lineTo(6.5, -15.5); g.closePath(); g.fill();
      g.fillStyle = "#6fc07a"; g.beginPath(); g.arc(4, -13.6, 1.7, 0, 7); g.arc(0.2, -13.6, 1.7, 0, 7); g.fill();
      g.fillStyle = "#2a2230"; g.beginPath(); g.ellipse(4.1, -13.6, 0.75, 1.3, 0, 0, 7); g.ellipse(0.3, -13.6, 0.75, 1.3, 0, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(4.5, -14.2, 0.45, 0, 7); g.arc(0.7, -14.2, 0.45, 0, 7); g.fill();
      g.fillStyle = "#e88a9a"; g.beginPath(); g.arc(6, -11.2, 0.95, 0, 7); g.fill();
      g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 0.6; g.beginPath(); g.moveTo(6, -12); g.lineTo(10, -13); g.moveTo(6, -11.4); g.lineTo(10, -11); g.stroke();
      g.fillStyle = "#c8323a"; g.beginPath(); g.moveTo(-4.5, -17.6); g.quadraticCurveTo(0, -27, 6.5, -18); g.closePath(); g.fill();
      g.fillStyle = SNOWC; rr(g, -5, -19, 12, 2.8, 1.4); g.fill(); g.beginPath(); g.arc(0.5, -23.8, 2, 0, 7); g.fill();
    }
  };
  // магазин нарядов (поверх игры)
  function shop(ctx, onChange){
    var T = ctx.t, bag = loadBag(), d = document.createElement("div");
    d.style.cssText = "position:fixed;inset:0;z-index:400;background:rgba(10,14,30,.45);display:flex;align-items:center;justify-content:center;padding:16px";
    var MI = '<svg viewBox="0 0 20 20" width="16" height="16" style="vertical-align:-3px"><circle cx="10" cy="11" r="7.5" fill="#f59a23"/><ellipse cx="13" cy="3.6" rx="3.2" ry="1.4" fill="#5f9a5c" transform="rotate(-25 13 3.6)"/></svg>';
    function render(){
      var h = '<div style="background:var(--card);color:var(--ink);border-radius:22px;padding:18px 16px;max-width:380px;width:100%;max-height:88vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.2)">'
        + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><b style="font-size:19px">' + T("Наряды", "装扮") + '</b><span style="font-weight:800">' + MI + ' ' + bag.m + '</span></div>'
        + '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:10px">';
      SKINS.forEach(function(s, i){
        var own = owns(bag, s.id), on = bag.cur === s.id, can = bag.m >= PRICE;
        var btn = on ? '<span style="color:var(--muted);font-weight:700;font-size:13px">' + T("Надет", "已穿上") + '</span>'
          : own ? '<button data-i="' + i + '" style="border:0;border-radius:12px;padding:7px 12px;background:var(--accent);color:#fff;font:inherit;font-weight:700;font-size:13px;cursor:pointer">' + T("Надеть", "穿上") + '</button>'
          : '<button data-i="' + i + '"' + (can ? '' : ' disabled') + ' style="border:0;border-radius:12px;padding:7px 12px;background:var(--accent-soft);color:var(--accent);font:inherit;font-weight:800;font-size:13px;cursor:pointer;opacity:' + (can ? 1 : 0.5) + '">' + MI + ' ' + PRICE + '</button>';
        h += '<div style="border:2px solid ' + (on ? 'var(--accent)' : 'var(--line)') + ';border-radius:16px;padding:8px 6px;text-align:center">'
          + '<canvas data-s="' + s.id + '" width="160" height="160" style="width:80px;height:80px"></canvas>'
          + '<div style="font-weight:700;font-size:13px;margin:2px 0 6px;min-height:32px">' + T(s.ru, s.zh) + '</div>' + btn + '</div>';
      });
      h += '</div><p style="color:var(--muted);font-size:13px;margin:12px 0 4px">' + T("Мандарины собираются в этой игре и копятся за все партии. Наряд стоит " + PRICE + ".", "橘子在这个游戏里收集，每局累积。每套装扮需要" + PRICE + "个。") + '</p>'
        + '<button data-x="1" style="margin-top:8px;width:100%;text-align:center;border:0;border-radius:14px;padding:12px;background:var(--accent);color:#fff;font:inherit;font-weight:700;font-size:15px;cursor:pointer">' + T("Готово", "完成") + '</button></div>';
      d.innerHTML = h;
      d.querySelectorAll("canvas[data-s]").forEach(function(c){ var g = c.getContext("2d"); g.scale(3.5, 3.5); g.translate(23, 28); sticker(g, c.getAttribute("data-s"), { stand: true, t: 0 }); });
    }
    d.addEventListener("click", function(e){ e.stopPropagation();
      if(e.target === d || e.target.closest("[data-x]")){ d.remove(); return; }
      var b = e.target.closest("button[data-i]"); if(!b || b.disabled) return; var s = SKINS[+b.getAttribute("data-i")];
      bag = loadBag();
      if(!owns(bag, s.id)){ if(bag.m < PRICE) return; bag.m -= PRICE; bag.own.push(s.id); }
      bag.cur = s.id; saveBag(bag); onChange && onChange(); render(); });
    ["pointerdown", "touchstart", "keydown"].forEach(function(ev){ d.addEventListener(ev, function(e){ e.stopPropagation(); }); });
    render(); document.body.appendChild(d);
  }

  ADVG.chimney = {
    title: { ru: "Дед Мороз на крышах", zh: "严寒老人跳屋顶" },
    keys: { ru: "Пробел — прыжок, держите — выше.", zh: "空格跳跃，按住跳得更高。" },
    hint: { ru: "Нажать — прыжок от стены, зажать — высокий прыжок. В воздухе: нажать — сальто назад, зажать — высокое сальто. Подарок отбрасывает сам. На деревянной площадке Дед Мороз бежит — нажмите, чтобы прыгнуть. Гирлянда: когда погаснут все лампочки, столб бьёт током. Синяя стенка с часиками поворачивается сосульками. Глянцевый лёд скользкий, стенка с трещинами рассыпается. Не задевайте сосульки и ледяных ежей. Мандарины копятся за все партии — за 50 можно купить новый наряд.",
            zh: "点击——蹬墙跳，按住——跳得更高。在空中：点击——向后空翻，按住——高空翻。礼物盒会自动把你弹开。在木台上严寒老人会奔跑——点击即可起跳。彩灯：灯全灭时柱子会放电。带小钟的蓝墙会把冰柱转过来。亮晶晶的冰墙很滑，有裂纹的墙会碎掉。别碰冰柱和冰刺球。橘子会在每局中累积——50个可以买一套新装扮。" },
    lives: 0, score: true, home: true, noHint: true,   // перед игрой — только «Начать» и «Наряды»; как играть — подписи на первых стенках
    create: function(ctx){
      var C = ctx.col, SNOW = "#f4f7fc"; DK = C.dark ? 0.78 : 1;
      var k = 1, ox = 0, W = 0, H = 0, VH = 640;
      var bag = loadBag(), skin = owns(bag, bag.cur) ? bag.cur : "ded";
      var segK = {};
      var cause = "", hero, walls, plats, hz, items, birds, parts, pops, flakes, fw, camY, t, maxY, metres, mand, dead, deadT, n, redo, maxBuilt, marks, tutOn, fogY, fogOn, rocketT, passed;
      try{ tutOn = !localStorage.getItem(TUTKEY); }catch(e){ tutOn = true; }

      function lay(){ W = ctx.W; H = ctx.H; k = Math.max(0.6, Math.min(W / PW, H / 600, 1.7)); ox = (W - PW * k) / 2; VH = H / k; }   
      function SX(x){ return ox + x * k; }
      function SY(y){ return H - (y - camY) * k; }
      function wx(w, tt){ var T = tt == null ? t : tt; return w.amp ? w.bx + w.amp * Math.sin(w.ph + w.om * T) : w.bx; }
      function spikeAt(w, tt){ if(!w.flip) return w.spike; var T = tt == null ? t : tt; return (Math.floor((T + w.fph) / w.flip) % 2 ? -1 : 1) * w.spike; }
      var ZON = 1.3;   // ток включается на ZON секунд, выключен — w.zoff
      function zapOn(w, tt){ if(!w.zap) return false; var T = tt == null ? t : tt; return (T + w.zph) % (w.zoff + ZON) > w.zoff; }
      function zapLeft(w){ var c = (t + w.zph) % (w.zoff + ZON); return c > w.zoff ? 0 : w.zoff - c; }
      function flipLeft(w){ return w.flip - (t + w.fph) % w.flip; }
      function flipWarn(w){ if(!w.flip) return false; var r = (t + w.fph) % w.flip; return r > w.flip - 0.7; }
      function ballPos(b, tt){
        var T = tt == null ? t : tt;
        if(b.type === "still") return [b.x, b.y];
        if(b.type === "rail"){ var s = 0.5 - 0.5 * Math.cos(6.283 * T / b.per + b.ph); return [b.ax + (b.bx - b.ax) * s, b.ay + (b.by - b.ay) * s]; }
        var th = 6.283 * T / b.per + b.ph, c = Math.cos(th), sn = Math.sin(th), w = b.w;
        return [wx(w, T) + b.rx * (c < 0 ? -1 : 1) * Math.sqrt(Math.abs(c)), (w.y0 + w.y1) / 2 + b.ry * (sn < 0 ? -1 : 1) * Math.sqrt(Math.abs(sn))];
      }
      function slideOf(w){ return w.conv > 0 ? -CONV_UP : w.conv < 0 ? CONV_DN : w.ice ? SLIP_ICE : w.slip ? SLIP : 0; }
      function launchY(L){ return L.conv > 0 ? L.y1 - HH * 0.4 : L.ay - Math.max(0, slideOf(L)) * 0.25; }

      // ---------- полёт (тот же расчёт, что в игре): h1 — удержание прыжка, djT — когда сальто, h2 — удержание сальто
      function sim(x0, y0, dir, h1, djT, h2, cand, others, ign, chk, vy0){
        var s = { x: x0, y: y0, vx: dir * VX, vy: vy0 || VY0, ht: h1 * HOLD_MAX }, tt = 0, pts = [], dj = 0;
        for(var i = 0; i < 360; i++){
          var px = s.x, py = s.y; integ(s, DT); tt += DT; if(outC(s)) return { pts: pts, w: null, dead: true };
          if(djT && !dj && tt >= djT){ dj = 1; s.vx = s.vx ? -s.vx : -dir * VX; s.vy = VDJ; s.ht = h2 * HOLD_MAX; }
          if(i % 4 === 0) pts.push({ x: s.x, y: s.y, t: tt, vx: s.vx, vy: s.vy });
          if(chk && chk(s.x, s.y, tt)) return { pts: pts, w: null, dead: true };
          if(cand){
            var sd = hit(s.x, s.y, px, py, s.vy, cand, cand.bx, s.vx); if(sd) return { w: cand, side: sd, t: tt, y: s.y, x: s.x, pts: pts };
            for(var j = 0; j < others.length; j++){ var o = others[j]; if(o === ign && tt < 0.15) continue; sd = hit(s.x, s.y, px, py, s.vy, o, o.bx, s.vx); if(sd) return { w: o, side: sd, t: tt, y: s.y, x: s.x, pts: pts }; }
          }
          if(s.y < y0 - 300 || s.x < -60 || s.x > PW + 60) break;
        }
        return { pts: pts, w: null };
      }
      function outC(s){ return s.x < -HW || s.x > PW + HW; }   // вылетел за край экрана
      function edge(s){ var q = corr(s.y), lo = q.c - q.h + HW, hi = q.c + q.h - HW; if(s.x < lo){ s.x = lo; if(s.vx < 0) s.vx = 0; } else if(s.x > hi){ s.x = hi; if(s.vx > 0) s.vx = 0; } }
      function inCorr(x, y, pad){ var q = corr(y); return x > q.c - q.h + pad && x < q.c + q.h - pad; }
      function wallInCorr(N){ for(var i = 0; i <= 2; i++){ if(!inCorr(N.bx, N.y0 + (N.y1 - N.y0) * i / 2, N.w / 2 + 6 + (N.amp || 0))) return false; } return true; }
      // герой мог зацепиться выше/ниже расчётной точки: из всей полосы высот должен быть прыжок
      function launchPts(L, lx){
        var out = [];
        if(L.plat){ for(var d = -24; d <= 24.1; d += 12){ var x = lx + d; if(Math.abs(x - L.bx) <= L.hw) out.push([x, L.y + HH]); } return out; }
        var ly = launchY(L), lo = Math.max(L.y0 + HH * 0.3 + 6, ly - 60), hi = L.conv > 0 ? ly : Math.min(L.y1, ly + 38);
        if(hi < lo) hi = lo;
        for(var yy = lo; yy <= hi + 0.1; yy += Math.max(1, (hi - lo) / 3)) out.push([lx, yy]);
        return out;
      }
      function reachBand(L, lx, a, dj, N, others, spikeSide){
        var lp = launchPts(L, lx), out = [];
        for(var li = 0; li < lp.length; li++){
          var any = false;
          var hmax = L.tramp ? 0 : dj ? (dj.djT - 0.08) / HOLD_MAX : 1;
          for(var h1 = 0; h1 <= hmax + 0.001 && !any; h1 += 0.125){
            for(var h2 = 0; h2 <= (dj ? 1 : 0) + 0.001 && !any; h2 += 0.5){
              var r = sim(lp[li][0], lp[li][1], a, h1, dj ? dj.djT : 0, h2, N, others, L, null, L.tramp ? TRAMP_V : 0);
              if(r.w === N && r.side !== spikeSide){ any = true; out = out.concat(r.pts); }
            }
          }
          if(!any) return null;
        }
        return out;
      }
      function mkPlat(x, y, hw, d){ return { plat: true, bx: x, hw: hw, y: y, y0: y - 6, y1: y, w: hw * 2, map: mapOf(y), slip: false, spike: 0, amp: 0, ph: 0, om: 0, conv: 0, flip: 0, fph: 0, mark: 0, gone: false, aside: d }; }
      function near(o, x, pad){ return Math.abs(o.bx - x) < (o.plat ? o.hw + pad - 18 : pad); }   // по горизонтали «рядом» со стенкой/площадкой
      function mkWall(x, y0, y1){ return { bx: x, y0: y0, y1: y1, w: WW, map: mapOf((y0 + y1) / 2), slip: true, spike: 0, amp: 0, ph: 0, om: 0, conv: 0, flip: 0, fph: 0, mark: 0, gone: false }; }
      function addWall(){
        var L = walls[walls.length - 1], a = L.aside, idx = n++;
        var others = walls.slice(-5).filter(function(o){ return !o.gone; }), lx = L.plat ? L.lx : L.bx + a * (L.w / 2 + HW), ly = L.plat ? L.y + HH : launchY(L), V0 = L.tramp ? TRAMP_V : 0;
        var lmy = ly / METRE, wantPlat = !L.plat && !L.tramp && idx >= 6 && lmy >= 12 && Math.random() < (lmy >= 40 ? 0.2 : 0.14);
        for(var tr = 0; tr < 400; tr++){
          var easy = tr > 150, desp = tr > 350, mkP = wantPlat && tr < 120;
          var dj = null, h1 = L.tramp ? 0 : rnd(0.1, 0.85), tmin = idx === 1 ? 0.2 : 0.3;
          if(idx < 4){
            if(idx === 0) h1 = rnd(0.2, 0.35); else if(idx === 1) h1 = rnd(0.3, 0.8);
            else if(idx === 2){ dj = { djT: rnd(0.16, 0.24), h2: rnd(0.5, 1) }; h1 = 0; }
            else { h1 = 0.95; tmin = 0.35; }
          } else if(idx >= 2 && !mkP && Math.random() < 0.14){ dj = { djT: rnd(0.22, 0.34), h2: rnd(0, 0.6) }; h1 = Math.min(h1, (dj.djT - 0.1) / HOLD_MAX); }
          if(dj) tmin = dj.djT + (dj.h2 > 0.5 ? 0.3 : 0.2);
          var path = sim(lx, ly, a, h1, dj ? dj.djT : 0, dj ? dj.h2 : 0, null, null, null, null, V0).pts;
          var ok = []; for(var i = 0; i < path.length; i++){ var P = path[i]; if(P.t >= tmin && P.y > ly - 80 && inCorr(P.x, P.y, 14) && (!mkP || P.vy < -20)) ok.push(P); }
          if(!ok.length) continue;
          var Q = ok[Math.min(ok.length - 1, Math.floor(ok.length * (idx === 0 ? rnd(0.55, 1) : Math.random())))];
          if(idx === 0){ for(var qi = 0; qi < ok.length; qi++) if(ok[qi].y > Q.y - 2 && Math.random() < 0.7) Q = ok[qi]; }   // первая стенка — у верха прыжка, чтобы вторая встала выше пути
          var dyr = Q.y - L.ay;
          if(easy ? dyr < -30 : mkP ? dyr < -10 : dyr < 10) continue;
          if(idx === 3 && Q.y < ly + 68) continue;   // без удержания сюда не допрыгнуть
          var d = Q.vx > 0 ? 1 : -1, N, x, qc = corr(Q.y), room;
          if(mkP){
            // площадка: приземлились у заднего края — бежим вперёд, прыгаем с переднего края
            var longP = lmy >= 18 && Math.random() < 0.45, hw = longP ? rnd(62, 90) : rnd(30, 46), py = Q.y - HH; x = Q.x + d * (hw - rnd(8, 18));
            N = mkPlat(x, py, hw, d); N.long = longP;
            if(!inCorr(x - hw, py, 4) || !inCorr(x + hw, py, 4) || !inCorr(x - hw, py + 40, 4) || !inCorr(x + hw, py + 40, 4)) continue;
            room = d > 0 ? (qc.c + qc.h) - (x + hw) : (x - hw) - (qc.c - qc.h);
            if(room < 120) continue;   // добежал до края — есть куда прыгнуть, а не в край экрана
            N.lx = x + d * hw * 0.5;
          } else {
            x = Q.x + d * (HW + WW / 2 - 3);
            if(!easy && !dj && Math.abs(x - lx) < (idx <= 1 ? 45 : 130)) continue;
            if(dj && (x - lx) * a > -40) continue;
            if(idx === 1 && (x < 72 || x > PW - 72)) continue;   // перед уроком сальто — позади стенки есть место   // сальто — только к стенке позади, это видно сразу   // не вплотную к стенке, с которой прыгаешь
            var tall = 1;
            var lr = idx < 4 ? 0.2 : Math.random(), lk = lr < 0.45 ? 0 : lr < 0.87 ? 1 : 2;   // длина: короткая / средняя / длинная (≈ каждая пятая)
            var ny0 = Math.max(0, Q.y - (lk === 0 ? rnd(28, 36) : lk === 1 ? rnd(36, 46) : rnd(40, 56)) * tall);
            for(var j0 = 0; j0 < others.length; j0++){ var o0 = others[j0]; if(near(o0, x, 44) && o0.y1 < Q.y - 20) ny0 = Math.max(ny0, o0.y1 + 32); }   // не наезжать на стенку под собой
            if(idx === 0) ny0 = Math.max(ny0, 34);   // первая стенка висит над землёй — до неё надо допрыгнуть
            if(Q.y - ny0 < 13) continue;
            if(easy && idx >= 1 && (ny0 < L.y1 + 4 || ny0 > L.y1 + 62)) continue;
            if(!easy && idx >= 1){   // просвет между верхом прошлой и низом новой (у длинной прошлой — от места, куда приземлился)
              var gp = idx <= 3 ? [3, 22] : riseOf(Math.floor(Q.y / MARK)), ref = L.tall ? L.ay + 12 : L.y1, gap = ny0 - ref;
              if(gap < gp[0] || gap > gp[1]) continue; }
            N = mkWall(x, ny0, Q.y + (idx === 1 || idx === 2 ? rnd(16, 22) : (lk === 0 ? rnd(24, 30) : lk === 1 ? rnd(30, 40) : rnd(70, 110)) * tall)); if(lk === 2 && idx >= 4) N.tall = true;   // перед сальто — короткий верх, чтобы перелететь
            if(!wallInCorr(N)) continue;
            room = d > 0 ? x - (qc.c - qc.h) : (qc.c + qc.h) - x;   // с новой стенки прыгать в обратную сторону
            if(room < (easy ? 75 : idx === 0 ? 160 : 120)) continue;   // место для следующего прыжка — всегда
          }
          var clash = false, pclash = false, nx0 = N.plat ? x - N.hw - 4 : x - WW / 2 - HW - 9, nx1 = N.plat ? x + N.hw + 4 : x + WW / 2 + HW + 9;
          for(var j = 0; j < others.length; j++){ var o = others[j];
            if((N.plat ? (o.plat ? Math.abs(o.bx - x) < o.hw + N.hw + 20 : (o.bx > x - N.hw - 30 && o.bx < x + N.hw + 30)) : near(o, x, 44)) && N.y0 < o.y1 + 30 + (N.plat ? HH * 2 : 0) && N.y1 > o.y0 - 30) clash = true;
            if(o.path) for(var q = 0; q < o.path.length && !pclash; q++){ var pp = o.path[q]; if(pp.x > nx0 && pp.x < nx1 && pp.y < N.y1 + HH + 9 && pp.y > N.y0 - HH - 9) pclash = true; } }
          for(j = 0; j < plats.length && !clash; j++){ var pl = plats[j]; if(N.y0 < pl.y + 20 && nx1 > pl.x0 - 20 && nx0 < pl.x1 + 20) clash = true; }
          var hard = false;   // налезть на другую стенку нельзя никогда (иначе герой застревает между ними)
          for(j = 0; j < others.length && !hard; j++){ var oh = others[j]; if(!oh.plat && !N.plat && Math.abs(oh.bx - x) < WW + HW * 2 + 6 && N.y0 < oh.y1 + HH && N.y1 > oh.y0 - HH) hard = true;
            if(!dj && !oh.plat && !N.plat && Math.abs(oh.bx - x) < 70 && N.y0 < oh.y1 + 70 && N.y1 > oh.y0 - 70) hard = true; }   // стенки столбиком друг над другом — путают
          if(hard || pclash || (clash && !desp)) continue;
          var res = sim(lx, ly, a, h1, dj ? dj.djT : 0, dj ? dj.h2 : 0, N, others, L, null, V0);
          if(res.w !== N) continue;
          if(!N.plat){ var roomOK = true;   // с обеих сторон стенки герою есть место — не впритык к краю коридора
            for(var hy = N.y0; hy <= N.y1 + 0.1; hy += (N.y1 - N.y0) / 3) for(var hs = -1; hs <= 1; hs += 2) if(!inCorr(N.bx + hs * (N.w / 2 + HW), hy, HW + 3)) roomOK = false;
            if(!roomOK) continue; }
          var band = desp ? [] : reachBand(L, lx, a, dj, N, others, -res.side);
          if(!band) continue;
          if(N.plat){ N.ay = N.y + HH; N.aside = d; if((res.x - N.lx) * d > -6) N.lx = clamp(res.x + d * 24, N.bx - N.hw + 4, N.bx + N.hw - 4); }
          else { N.aside = res.side; N.ay = res.y; }
          N.idx = idx; N.plan = { h1: h1, dj: dj }; N.path = res.pts.concat(band);
          place(N, L, res, idx);
          walls.push(N); if(idx > maxBuilt){ maxBuilt = idx; redo = 0; }
          return;
        }
        // не вышло — убираем прошлую стенку (её ещё не видно) и строим обе заново
        if(redo < 8 && walls.length > 2 && L.idx > 3 && L.y0 > camY + VH && L !== hero.on){
          redo++; walls.pop(); n -= 2; if(L.mark) delete marks[L.mark];
          for(var m = items.length - 1; m >= 0; m--) if(items[m].wi === L.idx) items.splice(m, 1);
          for(m = hz.length - 1; m >= 0; m--) if(hz[m].wi === L.idx) hz.splice(m, 1);
          for(m = birds.length - 1; m >= 0; m--) if(birds[m].w === L) birds.splice(m, 1);
          return;
        }
        // запасная стенка: перебираем места по ходу прыжка — только туда, куда долетаешь, и не вплотную к другим
        var qf = corr(L.ay + 60), F = null, r2 = null, Fdj = null, DX = [140, 120, 160, 100, 180, 90, -60, -90, -120];   // минус — обратно, сальто
        for(var fx = 0; fx < DX.length; fx++){ var bx2 = clamp(lx + a * DX[fx], qf.c - qf.h + 32, qf.c + qf.h - 32), C2 = mkWall(bx2, L.y1 + 14, L.y1 + 74), busy = false;
          for(var fo = 0; fo < others.length; fo++){ var ob = others[fo]; if(!ob.plat && Math.abs(ob.bx - bx2) < WW + HW * 2 + 6 && C2.y0 < ob.y1 + HH && C2.y1 > ob.y0 - HH) busy = true; }
          if(busy) continue;
          var djx = DX[fx] < 0 ? 0.3 : 0, rr2 = sim(lx, ly, a, 0.9, djx, 0.5, C2, [], L, null, V0); if(rr2.w !== C2) rr2 = sim(lx, ly, a, 0.5, djx, 0.5, C2, [], L, null, V0);
          if(!F || rr2.w === C2){ F = C2; r2 = rr2; Fdj = djx ? { djT: djx, h2: 0.5 } : null; } if(rr2.w === C2) break; }
        if(!F){ F = mkWall(clamp(lx - a * 90, qf.c - qf.h + 32, qf.c + qf.h - 32), L.y1 + 14, L.y1 + 74); Fdj = { djT: 0.3, h2: 0.5 }; r2 = sim(lx, ly, a, 0.9, 0.3, 0.5, F, [], L, null, V0); }
        F.aside = r2.w === F ? r2.side : -a; F.ay = r2.w === F ? r2.y : L.ay + 60; F.idx = idx; F.plan = { h1: 0.9, dj: Fdj }; F.slip = false; if(idx < 4) L.tut = idx + 1; walls.push(F);
      }
      // что поставить на новой стенке: вешка, сосульки, движение, конвейер, разворот, ежи, мандарины, снегирь
      // шаг подъёма на участке (10 м): одинаковый внутри участка, чтобы глаз привык; выше — больше, но не до предела прыжка
// просвет по вертикали: низ новой стенки ВЫШЕ верха прошлой (как лесенка зигзагом, стенки не заходят друг на друга);
      // на участке (10 м) просвет одинаковый, выше — чуть больше
      var riseK = {};
      function riseOf(sg){ if(riseK[sg]) return riseK[sg]; var my = sg * MARK / METRE, B = my < 10 ? [[4, 16]] : my < 30 ? [[6, 18], [8, 20]] : [[8, 20], [10, 24]];
        return (riseK[sg] = B[Math.floor(Math.random() * B.length)]); }
      var riseOf0 = riseOf; riseOf = function(sg){ var b = riseOf0(sg); return Math.random() < 0.15 ? [b[1], b[1] + 12] : [Math.max(3, b[0] - 3), b[1] + 4]; };   // у каждой стенки свой просвет; иногда — большой шаг
      function segOf(sg){
        if(segK[sg] != null) return segK[sg];
        var my = sg * MARK / METRE, m = mapOf(sg * MARK + MARK / 2), kind = "";
        if(sg >= 1 && segK[sg - 1] !== "" ? Math.random() < 0.8 : sg >= 1){   // после участка с особыми стенками — иногда спокойный
          var opts = [["tramp", my >= 8, [1.3, 0.5, 0.4, 1]], ["ice", my >= 8, [0.4, 0.3, 1.7, 0.4]], ["crumble", my >= 10, [0.5, 1.3, 1.2, 0.5]],
                      ["swing", my >= 20, [0.5, 1.7, 0.5, 1]], ["flip", my >= 30, [0.4, 1, 1, 1]], ["zap", my >= 20, [0.3, 0.4, 0.6, 1.7]], ["conv", my >= 40, [0.3, 0.4, 0.8, 1.2]]];
          var sum = 0, ok = []; for(var oi = 0; oi < opts.length; oi++) if(opts[oi][1] && opts[oi][0] !== segK[sg - 1]){ ok.push(opts[oi]); sum += opts[oi][2][m]; }
          var pick = Math.random() * sum; for(oi = 0; oi < ok.length; oi++){ pick -= ok[oi][2][m]; if(pick <= 0){ kind = ok[oi][0]; break; } }
        }
        return (segK[sg] = kind);
      }
      function timedPair(N, L, idx){ if(N.zap || N.flip || N.amp || N.crumble || L.zap || L.flip || L.crumble || L.ice || L.amp || L.conv) return true;
        for(var i = 0; i < hz.length; i++){ var b = hz[i]; if(b.type !== "rocket" && b.wi >= idx - 2 && b.wi <= idx + 1) return true; } return false; }
      function fairOK(N, L, idx){
        var balls = hz.filter(function(b){ return b.type !== "rocket" && b.wi >= idx - 2 && b.wi <= idx + 1; });
        var sl = Math.max(0, slideOf(L)), ly = launchY(L), side = L.aside, SAFE = 0.35, RT = 0.18, ST = 0.08, H = 8, NS = Math.round(H / ST);
        var stay = L.crumble ? CRUMBLE_T - 0.05 : sl > 0 ? Math.max(0.2, (L.ay - L.y0) / sl) : 6;
        if(L.conv > 0) stay = 6;
        stay = Math.min(stay, 4); H = stay + 4.2; NS = Math.round(H / ST);
        if(L.plat || L.tramp) return balls.length === 0 && !N.zap && !N.flip;   // с разбега и с батута подождать нельзя
        function ballHit(x, y, T, mg){ for(var i = 0; i < balls.length; i++){ var p = ballPos(balls[i], T), dx = Math.max(Math.abs(p[0] - x) - HW * 0.75, 0), dy = Math.max(Math.abs(p[1] - y) - HH * 0.75, 0); if(dx * dx + dy * dy < (11 + mg) * (11 + mg)) return true; } return false; }
        function heroOK(T){ var hx = wx(L, T) + side * (L.w / 2 + HW); return !zapOn(L, T) && spikeAt(L, T) !== side && !ballHit(hx, ly, T, 1); }
        var plans = [], P0 = N.plan; for(var a = 0; a <= 1.001; a += 0.2) plans.push([a, 0, 0]); if(P0 && P0.dj) plans.push([P0.h1, P0.dj.djT, P0.dj.h2]);
        function jumpOK(T, pl, dy){
          var px = wx(L, T) + side * (L.w / 2 + HW), py = ly + (dy || 0), okL = false, bad = false;
          sim(px, py, side, pl[0], pl[1], pl[2], null, [], null, function(sx, sy, tt){ var TT = T + tt;
            if(ballHit(sx, sy, TT, 5)){ bad = true; return true; }
            var sd = touch(sx, sy, px, N, wx(N, TT), py, sx - px); px = sx; py = sy;
            if(sd){ if(sy - N.y0 < 14 || zapOn(N, TT) || zapOn(N, TT + SAFE) || spikeAt(N, TT) === sd || spikeAt(N, TT + SAFE) === sd || ballHit(wx(N, TT) + sd * (N.w / 2 + HW), sy, TT + SAFE * 0.5, 1)) bad = true; else okL = true; return true; }
            return false; }, 0);
          return okL && !bad;
        }
        var ok = new Array(NS + 4), alive = new Array(NS + 4);
        for(var k = 0; k < NS + 4; k++){ var T = k * ST; alive[k] = heroOK(T); ok[k] = -1; }
        function okAt(k){ if(ok[k] !== -1) return ok[k]; var r = 0; if(alive[k]){ for(var q = 0; q < plans.length && !r; q++) if(jumpOK(k * ST, plans[q])) r = q + 1; } return (ok[k] = r); }
        var land = 0, good = 0, bad = 0, rk = Math.max(2, Math.round(RT / ST)), sk = Math.round(stay / ST), s0 = Math.round(0.15 / ST), sf = Math.round(SAFE / ST), KA = [];
        for(var ka = 0; ka < NS - sk - rk && ka < NS; ka += 2) if(alive[ka] && alive[ka + sf]) KA.push(ka);
        land = KA.length; if(!land) return false;
        for(var ki = 0; ki < KA.length; ki++){ ka = KA[ki]; if(bad > land * 0.1) return false;   // уже не наберём — дальше не считаем
          var found = false;
          for(var kj = ka; kj <= Math.min(ka + sk - rk, NS - rk - 1); kj++){
            if(!alive[kj]) break;
            if(kj >= ka + s0){
              if(sl > 30){ var dyk = -sl * (kj - ka) * ST, qq = 0;   // быстрый съезд: прыгаем с той высоты, куда уже унесло
                for(var q2 = 0; q2 < plans.length && !qq; q2++) if(jumpOK(kj * ST, plans[q2], dyk) && alive[kj + rk] && jumpOK((kj + rk) * ST, plans[q2], dyk - 4 - sl * RT)) qq = 1;
                if(qq){ good++; found = true; break; } continue; }
              var q1 = okAt(kj); if(q1 && alive[kj + rk] && jumpOK((kj + rk) * ST, plans[q1 - 1], -4 - sl * RT)){ good++; found = true; break; } }
          }
          if(!found) bad++;
        }
        return good >= land * 0.9;
      }
      function fairFix(N, L, res, idx){
        fairFix1(N, L, res, idx);
        var LL = walls[walls.length - 2];   // новые ежи не должны перекрыть прошлый прыжок (на L)
        if(LL && walls[walls.length - 1] === L && !L.plat && L.idx === idx - 1 && hz.some(function(b){ return b.wi === idx && b.type !== "rocket"; }) && !fairOK(L, LL, idx - 1))
          for(var i = hz.length - 1; i >= 0; i--) if(hz[i].wi === idx && hz[i].type !== "rocket") hz.splice(i, 1);
      }
      function fairFix1(N, L, res, idx){
        if(!timedPair(N, L, idx)) return;
        for(var tr = 0; tr < 3; tr++){
          if(fairOK(N, L, idx)) return;
          if(N.zap) N.zph = Math.random() * 4; if(N.flip) N.fph = Math.random() * N.flip; if(N.amp) N.ph = Math.random() * 6.283;
          for(var i = 0; i < hz.length; i++) if(hz[i].wi === idx && hz[i].ph != null) hz[i].ph = Math.random() * 6.28;
        }
        for(i = hz.length - 1; i >= 0; i--) if(hz[i].wi === idx && hz[i].type !== "rocket") hz.splice(i, 1);   // не вышло — убираем ловушки этого прыжка
        if(fairOK(N, L, idx)) return;
        if(N.zap){ N.zap = false; } if(N.flip){ N.flip = 0; N.spike = 0; } if(N.amp){ N.amp = 0; N.rope = false; }
        if(N.crumble) N.crumble = false;
      }
      function place(N, L, res, idx){
        var my = res.y / METRE, tut = idx < 4, m = mapOf(res.y);
        if(!N.plat) for(var M = Math.ceil((N.y0 + 30) / MARK) * MARK; M < N.y1 - 20; M += MARK){ if(!marks[M]){ marks[M] = 1; N.mark = M; N.slip = false; break; } }
        // у каждой карты свой набор: крыши — батуты и балкончики; лес — брёвна на верёвках и ломкие ветки;
        // пещера — скользкий лёд и тающие льдинки; праздничное небо — гирлянды с током, конвейеры, батуты
        // участками: на каждые 10 м (от вешки до вешки) — один вид особых стенок или ни одного, чтобы было понятно, куда прыгать
        var sg = Math.floor(res.y / MARK), sk = segOf(sg), kind = "";
        if(!tut && !N.plat && !N.mark && sk && !(sk === "tramp" && L.tramp) && Math.random() < 0.45) kind = sk;
        if(kind === "tramp"){ N.tramp = true; N.slip = false; }   // отскакиваешь сам, выше обычного
        else if(kind === "ice"){ N.ice = true; N.slip = true; }   // скользкий: съезжаешь быстро
        else if(kind === "crumble"){ N.crumble = true; }   // ломкая: рассыпается через секунду после касания
        else if(kind === "swing"){ N.amp = rnd(18, 30); N.om = 6.283 / rnd(2.6, 3.6); N.slip = false; N.rope = true; if(!wallInCorr(N)){ N.amp = 0; N.rope = false; } }
        else if(kind === "flip"){ N.flip = rnd(2.4, 3.2); N.fph = Math.random() * N.flip; N.spike = -res.side; L.slip = false; }
        else if(kind === "zap"){ N.zap = true; N.zoff = rnd(2.6, 3.2); N.zph = Math.random() * 4; N.slip = false; L.slip = false; }
        else if(kind === "conv"){ N.conv = Math.random() < 0.5 ? 1 : -1; N.slip = false; }
        if(!tut && !N.mark){
          if(!N.plat && my >= 10 && !N.flip && !N.zap && !N.tramp && Math.random() < (my >= 40 ? 0.32 : 0.2)) N.spike = -res.side;
          // ледяной ёж на цепи поперёк пути
          if(my >= 25 && !N.tall && !L.tall && Math.random() < (my >= 50 ? 0.14 : 0.08)){
            var pts = res.pts, P = pts[Math.floor(pts.length * rnd(0.35, 0.65))];
            if(P){ var lo = Math.min(wx(L), N.bx) + 34, hi = Math.max(wx(L), N.bx) - 34, dy = my >= 30 && !N.plat && Math.random() < 0.5 ? rnd(-45, 45) : 0;
              if(hi - lo > 50){ hz.push({ type: "rail", ax: lo, ay: P.y - dy, bx: hi, by: P.y + dy, per: rnd(3.0, 3.8), ph: Math.random() * 6.28, wi: idx }); if(!L.plat) L.slip = false; } }
          }
          // ёж вокруг стенки
          if(!N.plat && !kind && my >= 60 && !N.amp && Math.random() < 0.18){ hz.push({ type: "orbit", w: N, rx: WW / 2 + 36, ry: (N.y1 - N.y0) / 2 + 22, per: rnd(3.0, 3.8), ph: Math.random() * 6.28, wi: idx }); L.slip = false; }
          // неподвижная ледяная звезда под дугой прыжка: недопрыгнешь — заденешь
          if(my >= 35 && Math.random() < (m >= 2 ? 0.14 : 0.08)){
            var S0 = res.pts[Math.floor(res.pts.length * rnd(0.3, 0.6))];
            if(S0){ var sx = S0.x, sy = S0.y - rnd(52, 70), safe = inCorr(sx, sy, 16);
              for(var pi = 0; safe && pi < N.path.length; pi++){ var dx = N.path[pi].x - sx, dy2 = N.path[pi].y - sy; if(dx * dx + dy2 * dy2 < 40 * 40) safe = false; }
              for(var wi2 = 0; safe && wi2 < walls.length; wi2++){ var ow = walls[wi2]; if(!ow.plat && Math.abs(ow.bx - sx) < 34 + (ow.amp || 0) && sy > ow.y0 - 30 && sy < ow.y1 + 30) safe = false; }
              if(safe && (!N.plat || Math.abs(sx - N.bx) > N.hw + 20 || sy > N.y + 40 || sy < N.y - 30)) hz.push({ type: "still", x: sx, y: sy, ay: sy, wi: idx }); }
          }
        }
        // честность таймингов: с любого момента, когда можно сесть на прошлую стенку, должен найтись прыжок
        // (с запасом на реакцию) раньше, чем она рассыплется / ударит током / повернётся / герой съедет; иначе сдвигаем такт, потом убираем ловушку
        if(!tut && !N.plat) fairFix(N, L, res, idx);
        if(N.plat) for(var hi2 = hz.length - 1; hi2 >= 0; hi2--) if(hz[hi2].wi === idx && hz[hi2].type !== "rocket") hz.splice(hi2, 1);   // к балкону — без ежей на пути
        // длинная площадка: ёж на дороге — перепрыгнуть с разбега (над ним мандарин)
        if(N.plat && N.long){ var hx = N.lx + N.aside * 46; if(Math.abs(hx - N.bx) <= N.hw - 8){ hz.push({ type: "still", x: hx, y: N.y + 12, ay: N.y + 12, wi: idx, ground: true }); items.push({ x: hx, y: N.y + 62, ph: Math.random() * 6, wi: idx }); } }
        // мандарин: редко (≈ каждый восьмой прыжок), в разных местах — на любом из возможных путей к стенке, не ближе 150 к прошлому
        if(tut ? idx === 1 : Math.random() < 0.13){
          var cand = []; for(var i = 0; i < N.path.length; i++){ var Pp = N.path[i]; if(Pp.t > 0.12 && inCorr(Pp.x, Pp.y, 16)) cand.push(Pp); }
          var Sm = cand[Math.floor(Math.random() * cand.length)], far = true;
          for(i = 0; Sm && i < items.length; i++) if(Math.abs(items[i].y - Sm.y) < 150) far = false;
          if(Sm && far) items.push({ x: Sm.x, y: Sm.y, ph: Math.random() * 6, wi: idx });
        }
        if(!kind && !N.amp && !N.mark && !N.plat && Math.random() < 0.22) birds.push({ w: N, dx: rnd(-3, 3), fly: 0, x: 0, y: 0, vx: 0, vy: 0 });
        if(tut) L.tut = idx + 1;   // подпись-подсказка у стенки, с которой надо сделать этот приём
      }
      function gen(){
        while(walls[walls.length - 1].y1 < camY + VH * 1.8) addWall();
        var lim = camY - 300;
        for(var i = walls.length - 2; i >= 0; i--) if(walls[i].y1 < lim && walls[i] !== hero.on) walls.splice(i, 1);
        for(i = items.length - 1; i >= 0; i--) if(items[i].y < lim) items.splice(i, 1);
        for(i = hz.length - 1; i >= 0; i--){ var b = hz[i]; if(b.type === "rocket" ? b.y > camY + VH + 200 : Math.max(b.ay || 0, b.by || 0, b.w ? b.w.y1 : 0) < lim) hz.splice(i, 1); }
      }

      function reset(){
        lay();
        segK = {}; riseK = {}; walls = []; plats = []; hz = []; items = []; birds = []; parts = []; pops = []; fw = []; marks = {}; n = 0; t = 0; dead = false; deadT = 0; redo = 0; maxBuilt = -1;
        fogY = -1e9; fogOn = false; rocketT = 3; passed = 0; mand = 0;
        var P0 = mkWall(98, 0, 56); P0.aside = 1; P0.ay = HH; P0.idx = -1; P0.slip = false; P0.ground = true; P0.gone = true; walls.push(P0);   // невидимая точка старта: герой стоит на земле
        hero = { x: P0.bx + P0.w / 2 + HW, y: HH, vx: 0, vy: 0, ht: 0, f: 1, on: null, stand: { y: 0 }, side: 1, dj: 0, jt: 0, from: null, rot: 0, flipA: 0, sq: 0, sqK: 0, trail: [], run: null };
        camY = -VH * 0.12; maxY = 0; metres = 0;
        if(!flakes){ flakes = []; for(var i = 0; i < 36; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 1.7, v: 0.03 + Math.random() * 0.05, ph: Math.random() * 6 }); }
        gen();
      }

      function puff(x, y, cnt, col, sp){
        for(var i = 0; i < cnt && parts.length < 90; i++){ var a = Math.random() * 6.283, v = rnd(20, sp || 90);
          parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: rnd(0.35, 0.6), r: rnd(1.5, 3.5), c: col }); }
      }
      var JUMPK = { " ": 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, w: 1, a: 1, s: 1, d: 1, Enter: 1 };
      function press(kb){
        if(dead) return;
        var hold = kb ? HOLD_MAX * 0.5 : HOLD_MAX;
        if(hero.on || hero.stand || hero.run){
          var dir = hero.on ? hero.side : hero.stand ? (hero.x < corr(hero.y).c ? 1 : -1) : hero.f;   // с земли — к середине
          hero.from = hero.on || hero.run; hero.on = null; hero.stand = null; hero.run = null; hero.jt = 0; hero.dj = 0;
          hero.vx = dir * VX; hero.vy = VY0; hero.ht = hold; hero.f = dir; hero.sq = 1; hero.sqK = 1; hero.trail.length = 0;
          puff(hero.x - dir * HW, hero.y, 5, SNOW, 60);
          for(var i = 0; i < birds.length; i++){ var b = birds[i]; if(!b.fly && Math.abs(wx(b.w) - hero.x) < 120 && Math.abs(b.w.y1 - hero.y) < 160){ b.fly = 0.001; b.x = wx(b.w) + b.dx; b.y = b.w.y1 + 6; b.vx = rnd(-60, 60) || 30; b.vy = 90; } }
        } else if(!hero.dj && hero.jt > 0.06){
          hero.dj = 1; hero.vx = hero.vx ? -hero.vx : -hero.f * VX; hero.vy = VDJ;   // прижат к краю — сальто отталкивает от него
           hero.ht = hold; hero.f = -hero.f; hero.from = null; hero.flipA = 1; hero.sq = 0.7; hero.sqK = 1;
          puff(hero.x, hero.y - HH, 8, SNOW, 80);
        }
      }
      function release(){ if(hero) hero.ht = 0; }
      function die(c){
        if(dead) return; cause = c || "?"; dead = true; deadT = 0; hero.on = null; hero.stand = null; hero.run = null; hero.vy = 480; hero.vx = -hero.f * 80; ctx.shake();
        if(navigator.vibrate) try{ navigator.vibrate(60); }catch(e){}
        puff(hero.x, hero.y, 14, "#bfe3ff", 140);
      }
      function land(w, side){
        if(spikeAt(w) === side){ die("spike-land"); return; }
        if(zapOn(w)){ die("zap"); return; }
        if(w.crumble && !w.crT) w.crT = 0.001;
        if(w.tramp){   // отскок: сам, в другую сторону и выше обычного
          hero.on = null; hero.from = w; hero.jt = 0; hero.dj = 0; hero.f = side; hero.vx = side * VX; hero.vy = TRAMP_V; hero.ht = 0; hero.flipA = 0;
          hero.sq = 1; hero.sqK = -1; hero.trail.length = 0; w.boing = 1;
          puff(wx(w) + side * w.w / 2, hero.y, 8, "#ff9ac4", 90); return;
        }
        hero.on = w; hero.side = side; hero.f = side; hero.vx = 0; hero.vy = 0; hero.ht = 0; hero.flipA = 0; hero.sq = 1; hero.sqK = -1;
        hero.y = Math.min(hero.y, w.y1 + HH * 0.2);
        puff(wx(w) + side * w.w / 2, hero.y, 6, SNOW, 60);
      }
      function landRun(P){   // на площадке бежим туда же, куда летели
        hero.run = P; hero.y = P.y + HH; if(hero.vx) hero.f = hero.vx > 0 ? 1 : -1; hero.vx = 0; hero.vy = 0; hero.ht = 0; hero.flipA = 0; hero.dj = 0;
        hero.sq = 1; hero.sqK = 2; puff(hero.x, P.y, 6, SNOW, 60);
      }
      function hitBall(x, y, r){ return Math.abs(x - hero.x) < r + HW * 0.75 && Math.abs(y - hero.y) < r + HH * 0.75 && (function(){ var dx = Math.max(Math.abs(x - hero.x) - HW * 0.75, 0), dy = Math.max(Math.abs(y - hero.y) - HH * 0.75, 0); return dx * dx + dy * dy < r * r; })(); }

      function sub(dt){
        t += dt; for(var bi = 0; bi < walls.length; bi++){ var bw = walls[bi]; if(bw.boing) bw.boing = Math.max(0, bw.boing - dt * 2.5);
          if(bw.crT > 0 && !bw.gone){ bw.crT += dt; if(bw.crT > CRUMBLE_T){ bw.gone = true; var cm = PAL[bw.map]; puff(wx(bw), (bw.y0 + bw.y1) / 2, 18, bw.map === 2 ? "#dff4ff" : "#a5795a", 120);
            if(hero.on === bw && !dead){ hero.on = null; hero.from = bw; hero.vx = 0; hero.vy = 0; hero.dj = 1; hero.jt = 1; } } } }
        if(hero.sq > 0) hero.sq = Math.max(0, hero.sq - dt * 7);
        if(dead){ hero.vy -= GRAV * dt; hero.x += hero.vx * dt; hero.y += hero.vy * dt; hero.rot += dt * 9 * hero.f; return; }
        if(hero.on){
          var w = hero.on, sl = slideOf(w);
          hero.y -= sl * dt;
          if(w.conv > 0) hero.y = Math.min(hero.y, w.y1 - HH * 0.2);
          if(hero.y < HH) hero.y = HH;   // на земле
          hero.x = wx(w) + hero.side * (w.w / 2 + HW);
          if(spikeAt(w) === hero.side){ die("flip"); return; }
          if(zapOn(w)){ die("zap"); return; }
          if(hero.y + HH * 0.3 < w.y0){ hero.on = null; hero.from = w; hero.vx = 0; hero.vy = 0; hero.dj = 1; hero.jt = 1; }
        } else if(hero.run){
          var P = hero.run, rpx = hero.x; hero.x += hero.f * RUN * dt; hero.y = P.y + HH;
          for(var ri = 0; ri < walls.length; ri++){ var ro = walls[ri]; var rsd = touch(hero.x, hero.y, rpx, ro, wx(ro)); if(rsd){ hero.run = null; hero.x = wx(ro) + rsd * (ro.w / 2 + HW); land(ro, rsd); break; } }
          if(hero.run && Math.abs(hero.x - P.bx) > P.hw + HW * 0.4){ hero.run = null; hero.from = P; hero.vx = hero.f * RUN; hero.vy = 0; hero.jt = 0.2; hero.dj = 0; }   // сбежал с края — падает, сальто ещё можно
        } else if(!hero.stand){
          hero.jt += dt; hero.trail.push(hero.x, hero.y); if(hero.trail.length > 16) hero.trail.splice(0, 2);
          var px = hero.x, py = hero.y; integ(hero, dt); if(hero.x < -ox / k - HW || hero.x > PW + ox / k + HW){ die("out"); return; }
          if(hero.y < camY - HH * 2 && !hero.stand){ die("fall"); return; }   // упал ниже экрана
          if(hero.flipA > 0) hero.flipA = Math.max(0, hero.flipA - dt * 2.4);
          for(var i = 0; i < walls.length; i++){ var o = walls[i]; if(o === hero.from && hero.jt < 0.15) continue;
            if(o.plat){ if(ptouch(hero.x, hero.y, py, hero.vy, o)){ landRun(o); break; } continue; }
            var sd = touch(hero.x, hero.y, px, o, wx(o), py, hero.vx); if(sd){ hero.x = wx(o) + sd * (o.w / 2 + HW); land(o, sd); break; } }
          if(!hero.on && !hero.run && hero.vy < 0){
            if(hero.y - HH <= 0 && py - HH > -1){ hero.y = HH; hero.stand = { y: 0 }; hero.vx = 0; hero.vy = 0; hero.flipA = 0; hero.sq = 1; hero.sqK = 2; }
          }
        }
        // ежи и ракеты
        for(var j = 0; j < hz.length; j++){ var b = hz[j];
          if(b.type === "rocket"){ if(b.warn > 0) continue; if(hitBall(b.x, b.y, 9)){ die("rocket"); return; } }
          else { var p = ballPos(b); if(hitBall(p[0], p[1], 11)){ die(b.type); return; } } }
        for(var m = items.length - 1; m >= 0; m--){ var it = items[m], dx = it.x - hero.x, dy = it.y - hero.y;
          if(dx * dx + dy * dy < 20 * 20){ items.splice(m, 1); mand++; bag.m = addMand(1); pops.push({ x: it.x, y: it.y, t: 0, s: "+1" }); puff(it.x, it.y, 6, "#f59a23", 100); } }
      }
      function step(dt){
        dt *= TS;
        lay();
        var acc = Math.min(dt, 0.05);
        while(acc > 1e-6){ var d = Math.min(DT, acc); sub(d); acc -= d; if(dead && deadT === 0 && acc > 0) { } }
        if(dead){ deadT += dt; if(deadT > 0.9){ endTut(); ctx.over(); } }
        else {
          var target = hero.y - VH * 0.38;
          if(target > camY) camY += (target - camY) * Math.min(1, dt * 4);
          if(hero.y > maxY){ maxY = hero.y; var mm = Math.floor(maxY / METRE); if(mm > metres){ ctx.add(mm - metres); metres = mm; } }
          var pm = Math.floor(maxY / MARK); if(pm > passed){ passed = pm; var mw = null; for(var q = 0; q < walls.length; q++) if(walls[q].mark === pm * MARK) mw = walls[q];
            puff(mw ? wx(mw) : corr(pm * MARK).c, pm * MARK, 16, "#ffd54f", 140); if(pm >= 1 && tutOn) endTut(); }
          // метель снизу — с ледяной пещеры
          if(maxY > 3 * MAPH * 0.67 + 0 && !fogOn && maxY > 2 * MAPH){ fogOn = true; fogY = camY - 60; }
          if(fogOn){ fogY += (12 + Math.min(14, (t % 1e9) * 0) + Math.min(12, (maxY - 2 * MAPH) / 400)) * dt; fogY = Math.max(fogY, camY - VH * 0.2); if(hero.y < fogY){ ctx.shake(); endTut(); ctx.over(); } }
          // ракеты салюта снизу — на последней карте
          if(maxY > 3 * MAPH){ rocketT -= dt; if(rocketT <= 0){ rocketT = rnd(3.0, 4.6); var cq = corr(camY + VH * 0.3); var rxx = cq.c + rnd(-cq.h * 0.45, cq.h * 0.45); if(!(hero.on && Math.abs(rxx - hero.x) < 30)) hz.push({ type: "rocket", x: rxx, y: camY - 40, warn: 1.1, vy: rnd(260, 320) }); } }   // в висящего на стенке не целимся
          for(var r = 0; r < hz.length; r++){ var b = hz[r]; if(b.type !== "rocket") continue; if(b.warn > 0){ b.warn -= dt; b.y = camY - 40; } else { b.y += b.vy * dt; if(Math.random() < 0.6) parts.length < 90 && parts.push({ x: b.x + rnd(-2, 2), y: b.y - 16, vx: rnd(-20, 20), vy: -rnd(30, 80), t: 0, life: 0.4, r: rnd(1.5, 3), c: Math.random() < 0.5 ? "#ffb347" : "#ff6a3d" }); } }
          if(SY(hero.y + HH) > H + 4){ ctx.shake(); endTut(); ctx.over(); }
          gen();
        }
        for(var i = birds.length - 1; i >= 0; i--){ var bd = birds[i]; if(bd.fly){ bd.fly += dt; bd.x += bd.vx * dt; bd.y += bd.vy * dt; bd.vy += 40 * dt; if(bd.fly > 3) birds.splice(i, 1); } else if(bd.w.y1 < camY - 300) birds.splice(i, 1); }
        for(var j = parts.length - 1; j >= 0; j--){ var a = parts[j]; a.t += dt; a.x += a.vx * dt; a.y += a.vy * dt; a.vy -= 60 * dt; if(a.t > a.life) parts.splice(j, 1); }
        for(j = pops.length - 1; j >= 0; j--){ pops[j].t += dt; if(pops[j].t > 0.8) pops.splice(j, 1); }
        // салют на фоне последней карты
        if(mapOf(camY + VH * 0.5) === 3 && fw.length < 4 && Math.random() < dt * 1.2){ var cc = corr(camY + VH * 0.6); fw.push({ x: cc.c + rnd(-cc.h, cc.h), y: camY + VH * rnd(0.5, 0.95), t: 0, c: ["#ffd54f", "#ff6b9a", "#7ee0ff", "#b388ff", "#9cff9c"][Math.floor(Math.random() * 5)] }); }
        for(j = fw.length - 1; j >= 0; j--){ fw[j].t += dt; if(fw[j].t > 1.6) fw.splice(j, 1); }
      }
      function tele(y){   // только для проверки: перенести героя на высоту y
        camY = y - VH * 0.38; gen(); var best = null;
        for(var i = 0; i < walls.length; i++){ var w = walls[i]; if(w.ay && !w.flip && !w.zap && !w.plat && !w.tramp && !w.crumble && (!best || Math.abs(w.ay - y) < Math.abs(best.ay - y))) best = w; }
        hero.on = best; hero.side = best.aside; hero.f = best.aside; hero.y = best.ay; hero.x = wx(best) + best.aside * (best.w / 2 + HW); camY = hero.y - VH * 0.38; maxY = hero.y; metres = Math.floor(maxY / METRE); passed = Math.floor(maxY / MARK); gen();
      }
      function endTut(){ if(tutOn){ try{ localStorage.setItem(TUTKEY, "1"); }catch(e){} } }

      // ---------- рисование
      function bg(g){
        // снаружи и коридор — вертикальные градиенты с плавным переходом карт
        var go = g.createLinearGradient(0, 0, 0, H), gc = g.createLinearGradient(0, 0, 0, H);
        for(var i = 0; i <= 12; i++){ var y = camY + VH * (1 - i / 12); go.addColorStop(i / 12, rgb(palAt(y, "out"))); gc.addColorStop(i / 12, rgb(palAt(y, "cor"))); }
        g.fillStyle = go; g.fillRect(0, 0, W, H);
        var y0 = camY - 20, y1 = camY + VH + 20, stp = 6 / k, L0 = -ox / k - 20, R0 = PW + ox / k + 20;
        decorOut(g, y0, y1, L0, R0);
        // коридор
        g.beginPath();
        for(var yy = y0; yy <= y1; yy += stp){ var q = corr(yy); g.lineTo(SX(q.c - q.h - edgeOff(yy, mapOf(yy))), SY(yy)); }
        for(yy = y1; yy >= y0; yy -= stp){ var q2 = corr(yy); g.lineTo(SX(q2.c + q2.h + edgeOff(yy + 37, mapOf(yy))), SY(yy)); }
        g.closePath(); g.fillStyle = gc; g.fillRect(0, 0, W, H);
        decorIn(g, y0, y1);
      }
      function decorOut(g, y0, y1, L0, R0){
        var m0 = mapOf(y0), m1 = mapOf(y1), row, x, y, q, e;
        for(var m = m0; m <= m1; m++){
          var a = Math.max(y0, m * MAPH - 160), b = Math.min(y1, m === 3 ? y1 : (m + 1) * MAPH + 160);
          if(b <= a) continue;
          if(m === 0){   // фасады с окнами
            for(row = Math.floor(a / 46); row * 46 < b; row++){ y = row * 46; q = corr(y);
              for(x = Math.floor(L0 / 38) * 38; x < R0; x += 38){ if(x > q.c - q.h - 30 && x < q.c + q.h + 18) continue;
                var h = hash(row, x); if(h < 0.3) continue;
                g.fillStyle = h > 0.68 ? "#ffd98a" : "#4d5f9a"; g.globalAlpha = h > 0.68 ? 0.95 : 0.8; rr(g, SX(x + 8), SY(y + 26), 14 * k, 20 * k, 4 * k); g.fill();
                if(h > 0.68){ g.fillStyle = "rgba(255,196,96,.22)"; rr(g, SX(x + 4), SY(y + 30), 22 * k, 28 * k, 7 * k); g.fill(); } g.fillStyle = h > 0.68 ? "rgba(150,88,40,.75)" : "rgba(220,228,248,.4)"; g.fillRect(SX(x + 15) - 0.7 * k, SY(y + 26), 1.4 * k, 20 * k); g.fillRect(SX(x + 8), SY(y + 18), 14 * k, 1.4 * k);
                g.globalAlpha = 0.85; g.fillStyle = "#dfe6f3"; rr(g, SX(x + 5), SY(y + 7), 20 * k, 4 * k, 2 * k); g.fill(); } }
            g.globalAlpha = 1;
          } else if(m === 1){   // ёлки
            for(row = Math.floor(a / 70); row * 70 < b; row++){ for(var sd = -1; sd <= 1; sd += 2){ y = row * 70; q = corr(y);
              for(var c = 0; c < 4; c++){ x = sd < 0 ? q.c - q.h - 34 - c * 50 - hash(row, c) * 18 : q.c + q.h + 34 + c * 50 + hash(c, row) * 18; if(x < L0 - 40 || x > R0 + 40) continue;
                var s = 0.8 + hash(row + c, sd) * 0.6; tree(g, SX(x), SY(y), s * k); } } }
          } else if(m === 2){   // ледяные кристаллы
            for(row = Math.floor(a / 60); row * 60 < b; row++){ for(var sd2 = -1; sd2 <= 1; sd2 += 2){ y = row * 60; q = corr(y);
              for(var c2 = 0; c2 < 4; c2++){ x = sd2 < 0 ? q.c - q.h - 26 - c2 * 44 : q.c + q.h + 26 + c2 * 44; if(x < L0 - 30 || x > R0 + 30) continue;
                var hh = (18 + hash(row, c2 + sd2) * 30) * k, X = SX(x), Y = SY(y);
                g.fillStyle = "rgba(255,255,255," + (0.35 + 0.3 * hash(c2, row)) + ")"; g.beginPath(); g.moveTo(X - 7 * k, Y); g.lineTo(X, Y - hh); g.lineTo(X + 7 * k, Y); g.closePath(); g.fill(); } } }
          } else {   // облака
            for(row = Math.floor(a / 90); row * 90 < b; row++){ for(var sd3 = -1; sd3 <= 1; sd3 += 2){ y = row * 90 + hash(row, sd3) * 40; q = corr(y);
              x = sd3 < 0 ? q.c - q.h - 50 - hash(sd3, row) * 60 : q.c + q.h + 50 + hash(row, sd3 + 5) * 60;
              cloud(g, SX(x), SY(y), (0.8 + hash(row, 9) * 0.6) * k); } }
          }
        }
      }
      function tree(g, x, y, s){
        if(S3(g, "firs", x, y + 2 * s, 27 * s)) return;
        g.fillStyle = "#0f2b24"; for(var i = 0; i < 3; i++){ var w = (26 - i * 6) * s, yy = y - i * 14 * s; g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x, yy - 24 * s); g.lineTo(x + w, yy); g.closePath(); g.fill(); }
        g.fillStyle = "rgba(240,246,255,.85)"; for(i = 0; i < 3; i++){ var w2 = (26 - i * 6) * s, y2 = y - i * 14 * s; g.beginPath(); g.moveTo(x - w2 * 0.55, y2 - 10 * s); g.lineTo(x, y2 - 24 * s); g.lineTo(x + w2 * 0.55, y2 - 10 * s); g.quadraticCurveTo(x, y2 - 14 * s, x - w2 * 0.55, y2 - 10 * s); g.fill(); }
      }
      var CL = null;   // мягкое облако рисуем один раз, дальше — готовая картинка
      function cloudPic(){ var c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 240; c.height = 150; g.scale(2, 2); g.translate(60, 40);
        [[0, 0, 26], [24, 6, 20], [-25, 7, 19], [10, -8, 17]].forEach(function(q){ var r = q[2] * 1.25, cg = g.createRadialGradient(q[0] - r * 0.2, q[1] - r * 0.3, r * 0.1, q[0], q[1], r); cg.addColorStop(0, "rgba(255,252,248,.8)"); cg.addColorStop(0.45, "rgba(250,234,232,.5)"); cg.addColorStop(1, "rgba(235,205,215,0)"); g.fillStyle = cg; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); }); return c; }
      function cloud(g, x, y, s){ if(window.advArt){ CL = CL || cloudPic(); g.drawImage(CL, x - 60 * s, y - 40 * s, 120 * s, 75 * s); return; }
        g.fillStyle = "rgba(255,240,225,.55)"; g.beginPath(); g.arc(x, y, 22 * s, 0, 7); g.arc(x + 24 * s, y + 5 * s, 17 * s, 0, 7); g.arc(x - 24 * s, y + 6 * s, 15 * s, 0, 7); g.fill(); }
      function decorIn(g, y0, y1){
        var m = mapOf(camY + VH / 2), now = performance.now() / 1000;
        if(window.advArt){   // дальний план: облака и огни уплывают медленнее стенок
          var par = camY * 0.45, ci; for(ci = Math.floor(par / 170) - 1; ci * 170 < par + VH + 120; ci++){ g.globalAlpha = m === 2 ? 0.4 : 0.62; cloud(g, ((hash(ci, 21) * 1.1 - 0.05 + Math.sin(now * 0.05 + ci) * 0.03) * W), H - (ci * 170 + hash(ci, 22) * 90 - par) * k, (1.1 + hash(ci, 23) * 0.9) * k); }
          var hy0 = H - (40 - par) * k; if(hy0 < H + 260 * k){   // силуэты города за снегом
            for(ci = 0; ci * 54 * k < W + 60; ci++){ var bh = (90 + hash(ci, 31) * 130) * k, bx1 = ci * 54 * k - 10 * k, bg1 = g.createLinearGradient(0, hy0 - bh, 0, hy0 + 60 * k); bg1.addColorStop(0, "rgba(118,98,150,.5)"); bg1.addColorStop(1, "rgba(150,110,150,.28)"); g.globalAlpha = 1; g.fillStyle = bg1; g.fillRect(bx1, hy0 - bh, 52 * k, bh + 200 * k); g.fillStyle = "rgba(255,255,255,.8)"; rr(g, bx1 - 2 * k, hy0 - bh - 4 * k, 56 * k, 7 * k, 3.5 * k); g.fill();
              for(var wr = 0; wr * 24 * k < bh - 20 * k; wr++) for(var wc = 0; wc < 3; wc++) if(hash(ci * 7 + wc, wr) > 0.45){ g.fillStyle = "rgba(255,221,140,.85)"; rr(g, bx1 + (8 + wc * 14) * k, hy0 - bh + (14 + wr * 24) * k, 8 * k, 12 * k, 2 * k); g.fill(); } } }
          g.globalAlpha = 1; }
        if(m === 3){ g.fillStyle = "#ffffff"; for(var i = Math.floor(y0 / 40); i * 40 < y1; i++){ var y = i * 40 + hash(i, 1) * 30, q = corr(y), x = q.c + (hash(i, 2) - 0.5) * q.h * 1.8; g.globalAlpha = 0.3 + 0.3 * Math.sin(now * 1.5 + i); g.beginPath(); g.arc(SX(x), SY(y), (0.6 + hash(i, 3)) * k, 0, 7); g.fill(); } g.globalAlpha = 1; }
        if(m === 2){   // северное сияние
          for(var r = 0; r < 3; r++){ g.strokeStyle = ["rgba(170,255,210,.28)", "rgba(200,240,255,.24)", "rgba(220,190,255,.2)"][r]; g.lineWidth = (18 - r * 4) * k; g.beginPath();
            for(var yy = y0; yy <= y1; yy += 12){ var qq = corr(yy); g.lineTo(SX(qq.c + Math.sin(yy / 90 + r * 2 + now * 0.4) * qq.h * 0.55), SY(yy)); } g.stroke(); } }
        for(var f = 0; f < fw.length; f++){ var F = fw[f], e = F.t / 1.6, R = (10 + 60 * Math.sqrt(e)) * k; g.fillStyle = F.c; g.globalAlpha = (1 - e) * 0.8;
          for(var a = 0; a < 12; a++){ var an = a / 12 * 6.283; g.beginPath(); g.arc(SX(F.x) + Math.cos(an) * R, SY(F.y) + Math.sin(an) * R + e * e * 20 * k, 2 * k, 0, 7); g.fill(); } }
        g.globalAlpha = 1;
      }
      function marksDraw(g){
        for(var M = Math.max(MARK, Math.ceil((camY - 20) / MARK) * MARK); M < camY + VH + 20; M += MARK){
          var y = SY(M); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.6 * k; g.setLineDash([7 * k, 5 * k]); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.setLineDash([]);
          var mw = null; for(var i = 0; i < walls.length; i++) if(walls[i].mark === M) mw = walls[i];
          var tx = mw ? SX(wx(mw)) - 16 * k : SX(corr(M).c - corr(M).h + 30);
          g.font = ctx.font(Math.round(18 * k), 900); g.textAlign = "right"; g.textBaseline = "middle"; g.lineWidth = 4 * k; g.strokeStyle = "rgba(20,20,40,.85)"; g.strokeText(String(M / METRE), tx, y - 12 * k);
          g.fillStyle = "#ffd54f"; g.fillText(String(M / METRE), tx, y - 12 * k);
        }
        g.textAlign = "left"; g.textBaseline = "alphabetic";
      }
      function rings(g, X, y0, ww){ g.fillStyle = "#ffcf3f"; for(var i = 0; i < 3; i++){ var yy = y0 + (8 + i * 9) * k; rr(g, X - ww / 2 - 2 * k, yy, ww + 4 * k, 4 * k, 2 * k); g.fill(); } }
      function wall(g, w){
        if(w.gone) return;
        var X = SX(wx(w)) + (w.crT > CRUMBLE_T * 0.5 ? Math.sin(t * 70) * 1.6 * k : 0), y0 = SY(w.y1), y1 = SY(w.y0), ww = w.w * k, x0 = X - ww / 2, hh = y1 - y0, m = w.map;
        if(y1 < -30 || y0 > H + 120) return;
        if(w.rope){   // качается на верёвке с праздничными флажками
          var ax = SX(w.bx), ay = y0 - 78 * k, mx = (ax + X) / 2, my2 = (ay + y0) / 2 + 6 * k; g.strokeStyle = "#f2e6d0"; g.lineWidth = 1.8 * k; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(mx, my2, X, y0); g.stroke();
          var FC = ["#e5484d", "#ffd54f", "#2f9a5a", "#3f7fd0"];
          for(var fi = 1; fi <= 3; fi++){ var tt2 = fi / 4, qx = (1 - tt2) * (1 - tt2) * ax + 2 * (1 - tt2) * tt2 * mx + tt2 * tt2 * X, qy = (1 - tt2) * (1 - tt2) * ay + 2 * (1 - tt2) * tt2 * my2 + tt2 * tt2 * y0;
            g.fillStyle = FC[(fi + (w.idx || 0)) % 4]; g.beginPath(); g.moveTo(qx - 3.5 * k, qy); g.lineTo(qx + 3.5 * k, qy); g.lineTo(qx, qy + 7 * k); g.closePath(); g.fill(); }
          g.fillStyle = "#f2e6d0"; g.beginPath(); g.arc(ax, ay, 3 * k, 0, 7); g.fill(); g.strokeStyle = "#7a5a2a"; g.lineWidth = 1.2 * k; g.stroke();
        }
        if(w.plat){   // площадка: деревянный балкон со снегом, по нему бежишь
          var px0 = SX(w.bx - w.hw), pw = w.hw * 2 * k, pt = SY(w.y);
          if(S3(g, "plank", px0 + pw / 2, pt + 4 * k, 26 * k, pw / (104 * k), 1)){ var nb = Math.max(2, Math.round(pw / (13 * k))), bw1 = (pw + 4 * k) / nb, bx = px0 - 2 * k; g.beginPath(); g.moveTo(bx, pt + 1.5 * k);   // снег одним сугробом с подтёками
            for(var cp = 0; cp < nb; cp++) g.quadraticCurveTo(bx + (cp + 0.5) * bw1, pt - (cp % 2 ? 8 : 6) * k, bx + (cp + 1) * bw1, pt - (cp === nb - 1 ? -1.5 : 2.5) * k); for(cp = nb; cp > 0; cp--) g.quadraticCurveTo(bx + (cp - 0.5) * bw1, pt + (cp % 2 ? 6 : 4) * k, bx + (cp - 1) * bw1, pt + 1.5 * k);
            g.closePath(); g.lineJoin = "round"; g.strokeStyle = "#4a659c"; g.lineWidth = 2.4 * k; g.stroke(); g.fillStyle = "#fff"; g.fill(); return; }
          g.fillStyle = "#6b4426"; rr(g, px0, pt, pw, 8 * k, 3 * k); g.fill();
          g.strokeStyle = "#3a2414"; g.lineWidth = 1.4 * k; g.stroke();
          g.fillStyle = "#8a5a32"; for(var pb = px0 + 6 * k; pb < px0 + pw - 4 * k; pb += 12 * k) g.fillRect(pb, pt + 2 * k, 6 * k, 4 * k);
          g.fillStyle = SNOW; rr(g, px0 - 2 * k, pt - 4 * k, pw + 4 * k, 5 * k, 2.5 * k); g.fill();
          g.strokeStyle = "rgba(40,50,80,.35)"; g.lineWidth = 1 * k; g.stroke();
          return;
        }
        if(w.tramp){   // батут: подарочная коробка, пружинит — при отскоке сжимается
          var bo = w.boing || 0, sq = Math.sin(bo * 18) * bo * 3 * k, bx0 = x0 - sq / 2, bw = ww + sq;
          var tu = bw / 1.5, t3 = window.advArtOk && advArtOk("tramp");
          if(!t3){ g.fillStyle = "#d93a4a"; rr(g, bx0, y0, bw, hh, 3 * k); g.fill(); g.strokeStyle = "#7a1622"; g.lineWidth = 1.5 * k; g.stroke();
          g.fillStyle = "rgba(255,255,255,.35)"; for(var dy3 = y0 + 6 * k; dy3 < y1 - 4 * k; dy3 += 12 * k){ g.beginPath(); g.arc(bx0 + bw * 0.28, dy3, 1.3 * k, 0, 7); g.arc(bx0 + bw * 0.75, dy3 + 6 * k, 1.3 * k, 0, 7); g.fill(); }
          g.fillStyle = "#2f9a5a"; g.fillRect(X - 2.5 * k, y0, 5 * k, hh); for(var ry2 = y0 + hh * 0.33; ry2 < y1 - 2 * k; ry2 += hh * 0.33) g.fillRect(bx0, ry2 - 2 * k, bw, 4 * k);
          g.fillStyle = "#2f9a5a"; g.beginPath(); g.ellipse(X - 5 * k, y0 - 3 * k, 5 * k, 3 * k, 0.5, 0, 7); g.ellipse(X + 5 * k, y0 - 3 * k, 5 * k, 3 * k, -0.5, 0, 7); g.fill();
          g.strokeStyle = "#1c6a3c"; g.lineWidth = 1.2 * k; g.stroke(); g.fillStyle = "#1c6a3c"; g.beginPath(); g.arc(X, y0 - 2 * k, 2.2 * k, 0, 7); g.fill(); }
          g.strokeStyle = "#8a93a6"; g.lineWidth = 1.6 * k; g.beginPath(); for(var sp2 = 0; sp2 <= 16; sp2++){ var syy = y1 + 1 * k + sp2 * 0.45 * k * (1 + bo); g.lineTo(X + (sp2 % 2 ? 4 : -4) * k, syy); } g.stroke();
          if(t3) S3(g, "tramp", X, y1, tu, 1, hh / (2.2 * tu));
          return;
        }
        if(w.zap){   // столб, обвитый гирляндой: лампочки гаснут по одной — отсчёт; все вспыхнули — бьёт током
          var on = zapOn(w), zl = zapLeft(w), warnZ = !on && zl < 0.6, nb = Math.max(3, Math.floor(hh / (11 * k))), lit = on ? nb : Math.ceil(nb * zl / w.zoff);
          if(!tile3(g, "w_post", x0 + 2 * k, y0, ww - 4 * k, hh, 4 * k)){ g.fillStyle = "#e9edf3"; rr(g, x0 + 2 * k, y0, ww - 4 * k, hh, 4 * k); g.fill(); } g.strokeStyle = "#3a4458"; g.lineWidth = 1.4 * k; g.stroke();
          g.strokeStyle = "#1f5a3a"; g.lineWidth = 1.8 * k; g.beginPath(); for(var gy = y0; gy <= y1; gy += 2 * k){ g.lineTo(X + Math.sin((gy - y0) / (5.5 * k)) * ww * 0.55, gy); } g.stroke();
          if(on){ g.fillStyle = "rgba(140,220,255,.28)"; rr(g, x0 - 8 * k, y0 - 5 * k, ww + 16 * k, hh + 10 * k, 9 * k); g.fill();
            g.strokeStyle = "#ffffff"; g.lineWidth = 1.8 * k; g.lineJoin = "round"; for(var zs2 = -1; zs2 <= 1; zs2 += 2){ g.beginPath(); for(var zy2 = y0; zy2 <= y1; zy2 += 6 * k) g.lineTo(X + zs2 * (ww / 2 + (2 + Math.random() * 6) * k), zy2); g.stroke(); } }
          for(var bi2 = 0; bi2 < nb; bi2++){ var byy = y0 + (bi2 + 0.5) * hh / nb, bxx = X + Math.sin((byy - y0) / (5.5 * k)) * ww * 0.55, isOn = bi2 >= nb - lit;
            var bc = on ? "#e8fbff" : warnZ ? (Math.floor(t * 10) % 2 ? "#ff5a4a" : "#5a2a2a") : isOn ? ["#ffd54f", "#ff8a4a", "#7ee0ff", "#9cff9c"][bi2 % 4] : "#4a5060";
            if((on || isOn) && !warnZ){ g.fillStyle = "rgba(255,240,170,.35)"; g.beginPath(); g.arc(bxx, byy, 4.6 * k, 0, 7); g.fill(); }
            g.fillStyle = bc; g.beginPath(); g.ellipse(bxx, byy, 2.4 * k, 3.1 * k, 0, 0, 7); g.fill(); g.strokeStyle = "rgba(32,36,46,.55)"; g.lineWidth = 0.7 * k; g.stroke(); g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.arc(bxx - 0.8 * k, byy - 1.1 * k, 0.7 * k, 0, 7); g.fill(); }
        } else if(w.flip){   // вертушка: тёмно-синий столб, посередине круг-часики со снежинкой — сколько осталось до поворота
          if(!tile3(g, "w_bluecol", x0, y0, ww, hh, 5 * k)){ g.fillStyle = "#2c4f8a"; rr(g, x0, y0, ww, hh, 5 * k); g.fill(); g.strokeStyle = "#13284d"; g.lineWidth = 1.5 * k; g.stroke();
          g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(x0 + 3 * k, y0 + 5 * k, 2 * k, hh - 10 * k); }
          var fr = flipLeft(w) / w.flip, cy2 = (y0 + y1) / 2, R2 = 8.5 * k;
          g.fillStyle = "#ffffff"; g.beginPath(); g.arc(X, cy2, R2, 0, 7); g.fill();
          g.fillStyle = fr < 0.25 && Math.floor(t * 10) % 2 ? "#ff5a4a" : "#ffb02e"; g.beginPath(); g.moveTo(X, cy2); g.arc(X, cy2, R2 - 1.5 * k, -Math.PI / 2, -Math.PI / 2 + fr * 6.283); g.closePath(); g.fill();
          g.strokeStyle = "#13284d"; g.lineWidth = 1.4 * k; g.beginPath(); g.arc(X, cy2, R2, 0, 7); g.stroke();
          g.strokeStyle = "#13284d"; g.lineWidth = 1.1 * k; g.beginPath(); for(var sa = 0; sa < 3; sa++){ var an = sa * Math.PI / 3; g.moveTo(X - Math.cos(an) * 4 * k, cy2 - Math.sin(an) * 4 * k); g.lineTo(X + Math.cos(an) * 4 * k, cy2 + Math.sin(an) * 4 * k); } g.stroke();
        } else if(w.mark){   // золотая вешка с флажком
          var gr = g.createLinearGradient(x0, 0, x0 + ww, 0); gr.addColorStop(0, "#ffe27a"); gr.addColorStop(1, "#d79b14");
          if(!tile3(g, "w_goldcol", x0, y0, ww, hh, 4 * k)){ g.fillStyle = gr; rr(g, x0, y0, ww, hh, 4 * k); g.fill(); g.strokeStyle = "#a8740c"; g.lineWidth = 1.2 * k; g.stroke();
          g.fillStyle = "#a8740c"; for(var b = y0 + 12 * k; b < y1 - 6 * k; b += 22 * k) g.fillRect(x0, b, ww, 2 * k); }
          g.strokeStyle = "#5a4a3a"; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(X, y0); g.lineTo(X, y0 - 24 * k); g.stroke();
          var wv = Math.sin(t * 6) * 3 * k; g.fillStyle = C.accent; g.beginPath(); g.moveTo(X, y0 - 24 * k); g.quadraticCurveTo(X + 10 * k, y0 - 22 * k + wv, X + 18 * k, y0 - 18 * k); g.lineTo(X, y0 - 13 * k); g.closePath(); g.fill();
        } else if(w.ice){   // скользкий лёд: глянцевый, блик бежит вниз — по нему быстро съезжаешь
          var gI = g.createLinearGradient(x0, 0, x0 + ww, 0); gI.addColorStop(0, "#bfefff"); gI.addColorStop(0.5, "#5cc6f2"); gI.addColorStop(1, "#2b8fd0");
          if(!tile3(g, "w_slip", x0, y0, ww, hh, 6 * k)){ g.fillStyle = gI; rr(g, x0, y0, ww, hh, 6 * k); g.fill(); g.strokeStyle = "#0f4f86"; g.lineWidth = 1.5 * k; g.stroke(); }
          g.save(); rr(g, x0, y0, ww, hh, 6 * k); g.clip(); var shY = y0 + ((t * 60 * k) % (hh + 30 * k)) - 15 * k, gS = g.createLinearGradient(0, shY - 14 * k, 0, shY + 14 * k);
          gS.addColorStop(0, "rgba(255,255,255,0)"); gS.addColorStop(0.5, "rgba(255,255,255,.85)"); gS.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gS; g.fillRect(x0, shY - 14 * k, ww, 28 * k); g.restore();
          g.fillStyle = "#ffffff"; for(var fs = 0; fs < hh / (14 * k); fs++){ var fyy = y0 + (7 + fs * 14) * k; g.beginPath(); g.arc(x0 + ww * (0.3 + 0.4 * hash(fs, w.bx)), fyy, 1 * k, 0, 7); g.fill(); }
          g.fillStyle = "#e8fbff"; for(var dr = 0; dr < 3; dr++){ var dxx = x0 + ww * (0.2 + dr * 0.3); g.beginPath(); g.moveTo(dxx - 2 * k, y1); g.lineTo(dxx, y1 + (4 + dr * 2) * k); g.lineTo(dxx + 2 * k, y1); g.fill(); }
        } else if(tile3(g, ["w_brick", "w_birch", "w_ice", "w_candy"][m], x0, y0, ww, hh, [2, 5, 5, 6][m] * k)){
          S3(g, m === 0 ? "slabS" : "capS", X, y0 + (m === 0 ? 0 : 1.5 * k), ww * (m === 0 ? 1 : 0.88));
        } else if(m === 0){   // кирпичная труба
          g.fillStyle = "#94493a"; g.fillRect(x0, y0, ww, hh);
          g.strokeStyle = "#6b3328"; g.lineWidth = Math.max(1, k); g.beginPath();
          for(var yy = y1, r = 0; yy > y0; yy -= 7 * k, r++){ g.moveTo(x0, yy); g.lineTo(x0 + ww, yy); var bx = x0 + ((r & 1) ? ww / 2 : ww / 4); g.moveTo(bx, yy); g.lineTo(bx, yy - 7 * k); }
          g.stroke(); g.fillStyle = "rgba(0,0,0,.2)"; g.fillRect(x0 + ww * 0.62, y0, ww * 0.38, hh);
          g.fillStyle = "#6d7080"; g.fillRect(x0 - 3 * k, y0 - 2 * k, ww + 6 * k, 5 * k); g.fillStyle = SNOW; rr(g, x0 - 4 * k, y0 - 6 * k, ww + 8 * k, 5 * k, 2.5 * k); g.fill();
        } else if(m === 1){   // берёзовое бревно
          g.fillStyle = "#eef0ea"; rr(g, x0, y0, ww, hh, 5 * k); g.fill();
          g.fillStyle = "#2a2a2a"; for(var s = 0; s < hh / (16 * k); s++){ var sy = y0 + (8 + s * 16 + hash(s, w.bx) * 6) * k; if(sy > y1 - 5 * k) break; g.fillRect(x0 + (hash(w.bx, s) < 0.5 ? 0 : ww * 0.45), sy, ww * 0.55, 2.2 * k); }
          g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(x0 + ww * 0.62, y0 + 3 * k, ww * 0.38, hh - 6 * k);
          g.fillStyle = SNOW; rr(g, x0 - 2 * k, y0 - 4 * k, ww + 4 * k, 6 * k, 3 * k); g.fill();
        } else if(m === 2){   // ледяной столб
          var gi = g.createLinearGradient(x0, 0, x0 + ww, 0); gi.addColorStop(0, "rgba(225,248,255,.95)"); gi.addColorStop(1, "rgba(120,190,240,.92)");
          g.fillStyle = gi; rr(g, x0, y0, ww, hh, 5 * k); g.fill(); g.strokeStyle = "#1d4f7a"; g.lineWidth = 1.4 * k; g.stroke(); g.fillStyle = "rgba(255,255,255,.8)"; g.fillRect(x0 + 3 * k, y0 + 6 * k, 2.2 * k, hh - 12 * k);
        } else {   // полосатый праздничный столб
          g.save(); rr(g, x0, y0, ww, hh, 5 * k); g.clip(); g.fillStyle = "#fbfbfb"; g.fillRect(x0, y0, ww, hh);
          g.fillStyle = "#e5484d"; for(var st = y1 + ww; st > y0 - ww; st -= 14 * k){ g.beginPath(); g.moveTo(x0, st); g.lineTo(x0 + ww, st - ww * 0.8); g.lineTo(x0 + ww, st - ww * 0.8 - 6 * k); g.lineTo(x0, st - 6 * k); g.fill(); }
          g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(x0 + ww * 0.62, y0, ww * 0.38, hh); g.restore();
          g.fillStyle = "#ffd54f"; g.beginPath(); g.arc(X, y0 - 3 * k, 4.5 * k, 0, 7); g.fill();
        }
        if(!w.mark && !w.slip && !w.conv && !w.flip && !w.zap) rings(g, X, y0, ww);
        if(w.crumble){   // ломкая: трещины, после касания их больше
          var cr = w.crT ? Math.min(1, w.crT / CRUMBLE_T) : 0; g.strokeStyle = "rgba(25,20,30," + (0.65 + cr * 0.3) + ")"; g.lineWidth = (1.3 + cr) * k; g.lineCap = "round"; g.beginPath();
          var nc = 3 + Math.floor(cr * 5);
          for(var ci = 0; ci < nc; ci++){ var cyy = y0 + hh * (ci + 0.5) / nc, sgn = ci % 2 ? 1 : -1; g.moveTo(X + sgn * ww / 2, cyy); g.lineTo(X + sgn * ww * 0.05, cyy + 4 * k); g.lineTo(X - sgn * ww * 0.2, cyy - 2 * k); }
          g.stroke();
        }   // не скользит — золотые кольца
        if(w.conv){   // конвейер: лента со стрелками
          g.fillStyle = "#2b3448"; rr(g, x0 + 2 * k, y0 + 3 * k, ww - 4 * k, hh - 6 * k, 4 * k); g.fill();
          g.save(); g.beginPath(); g.rect(x0, y0 + 4 * k, ww, hh - 8 * k); g.clip(); g.strokeStyle = w.conv > 0 ? "#7ee08a" : "#ff8a6b"; g.lineWidth = 2.2 * k;
          var off = ((t * (w.conv > 0 ? CONV_UP : CONV_DN) * k) % (14 * k)), dir = w.conv > 0 ? -1 : 1;
          for(var ay = (dir < 0 ? y1 + 14 * k - off : y0 - 14 * k + off); dir < 0 ? ay > y0 - 14 * k : ay < y1 + 14 * k; ay += dir * 14 * k){ g.beginPath(); g.moveTo(X - 4 * k, ay - dir * 4 * k); g.lineTo(X, ay); g.lineTo(X + 4 * k, ay - dir * 4 * k); g.stroke(); }
          g.restore();
        }
        if(w.amp && !w.rope){ g.strokeStyle = C.accent; g.globalAlpha = 0.55; g.lineWidth = 2 * k; g.lineCap = "round"; g.beginPath(); g.moveTo(SX(w.bx - w.amp), y1 + 8 * k); g.lineTo(SX(w.bx + w.amp), y1 + 8 * k); g.stroke(); g.globalAlpha = 1; }
        var sp = spikeAt(w);
        if(sp){ var warn = flipWarn(w), blink = warn && Math.floor(t * 10) % 2;
          icicles(g, sp, X, ww, y0, y1, blink ? 0.35 : 1);
          if(warn) icicles(g, -sp, X, ww, y0, y1, blink ? 0.6 : 0.2); }
        if(false){ var fy = y1 + 10 * k; g.strokeStyle = "#ffcf3f"; g.lineWidth = 2 * k; g.lineCap = "round"; g.beginPath(); g.moveTo(X - 9 * k, fy); g.lineTo(X + 9 * k, fy); g.moveTo(X - 9 * k, fy); g.lineTo(X - 5 * k, fy - 4 * k); g.moveTo(X + 9 * k, fy); g.lineTo(X + 5 * k, fy - 4 * k); g.moveTo(X - 9 * k, fy); g.lineTo(X - 5 * k, fy + 4 * k); g.moveTo(X + 9 * k, fy); g.lineTo(X + 5 * k, fy + 4 * k); g.stroke(); }
      }
      function icicles(g, s, X, ww, y0, y1, alpha){
        var ex = X + s * ww / 2; g.globalAlpha = alpha;
        if(window.advArtOk && advArtOk("spike")){ g.strokeStyle = g.fillStyle = "#1b4a80"; g.lineWidth = 1.8 * k; g.lineJoin = "round"; g.beginPath(); for(var yo = y0 + 5 * k; yo < y1 - 4 * k; yo += 10 * k){ g.moveTo(ex, yo - 4.4 * k); g.lineTo(ex + s * 10.4 * k, yo); g.lineTo(ex, yo + 4.4 * k); g.closePath(); } g.fill(); g.stroke();   // тёмная кромка: видно на любом небе
          for(var yq = y0 + 5 * k; yq < y1 - 4 * k; yq += 10 * k){ g.save(); g.translate(ex - s * 1.5 * k, yq); g.scale(s, 1); S3(g, "spike", 0, 0, 11 * k); g.restore(); } g.globalAlpha = 1; return; }
        g.fillStyle = "#f2fbff"; g.strokeStyle = "#123a66"; g.lineWidth = 1.7 * k; g.lineJoin = "round"; g.beginPath();
        for(var y = y0 + 5 * k; y < y1 - 4 * k; y += 10 * k){ var L = 11 * k; g.moveTo(ex, y - 4.5 * k); g.lineTo(ex + s * L, y + 3 * k); g.lineTo(ex, y + 4.5 * k); g.closePath(); }
        g.stroke(); g.fill(); g.strokeStyle = "#123a66"; g.lineWidth = 2.2 * k; g.beginPath(); g.moveTo(ex, y0 + 2 * k); g.lineTo(ex, y1 - 2 * k); g.stroke(); g.globalAlpha = 1;
      }
      function hedgehog(g, x, y, r){   // ледяной ёж
        g.save(); g.translate(x, y); g.rotate(t * 3);
        if(S3(g, "hog", 0, 0, r * 1.03)){ g.restore(); return; }
        g.fillStyle = "#f4fbff"; g.strokeStyle = "#0f2f55"; g.lineWidth = 1.6 * k; g.beginPath();
        for(var i = 0; i < 10; i++){ var a = i / 10 * 6.283; g.moveTo(Math.cos(a - 0.22) * r * 0.75, Math.sin(a - 0.22) * r * 0.75); g.lineTo(Math.cos(a) * r * 1.45, Math.sin(a) * r * 1.45); g.lineTo(Math.cos(a + 0.22) * r * 0.75, Math.sin(a + 0.22) * r * 0.75); }
        g.fill(); g.stroke();
        g.fillStyle = "#2c5e96"; g.beginPath(); g.arc(0, 0, r * 0.82, 0, 7); g.fill(); g.stroke();
        g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.arc(-r * 0.3, -r * 0.3, r * 0.22, 0, 7); g.fill();
        g.restore();
      }
      function hazDraw(g){
        for(var i = 0; i < hz.length; i++){ var b = hz[i];
          if(b.type === "rail"){
            g.strokeStyle = "rgba(220,225,235,.7)"; g.lineWidth = 2 * k; g.setLineDash([4 * k, 3 * k]); g.beginPath(); g.moveTo(SX(b.ax), SY(b.ay)); g.lineTo(SX(b.bx), SY(b.by)); g.stroke(); g.setLineDash([]);
            g.fillStyle = "#c9ced8"; g.strokeStyle = "#5c6273"; [[b.ax, b.ay], [b.bx, b.by]].forEach(function(p){ g.beginPath(); g.arc(SX(p[0]), SY(p[1]), 4 * k, 0, 7); g.fill(); g.stroke(); });
            var p = ballPos(b); hedgehog(g, SX(p[0]), SY(p[1]), 11 * k);
          } else if(b.type === "still"){
            if(!b.ground){ g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1.4 * k; g.setLineDash([3 * k, 3 * k]); g.beginPath(); g.arc(SX(b.x), SY(b.y), 19 * k, 0, 7); g.stroke(); g.setLineDash([]); }
            hedgehog(g, SX(b.x), SY(b.y), 11 * k);
          } else if(b.type === "orbit"){
            var w = b.w, cx = SX(wx(w)), cy = SY((w.y0 + w.y1) / 2); g.strokeStyle = "rgba(220,225,235,.55)"; g.lineWidth = 1.6 * k; g.setLineDash([5 * k, 4 * k]); g.beginPath();
            for(var a = 0; a <= 64; a++){ var th = a / 64 * 6.283, c = Math.cos(th), s = Math.sin(th); g.lineTo(cx + b.rx * k * (c < 0 ? -1 : 1) * Math.sqrt(Math.abs(c)), cy - b.ry * k * (s < 0 ? -1 : 1) * Math.sqrt(Math.abs(s))); }
            g.stroke(); g.setLineDash([]);
            var q = ballPos(b); hedgehog(g, SX(q[0]), SY(q[1]), 11 * k);
          } else if(b.type === "rocket"){
            if(b.warn > 0) continue;
            if(false){ if(Math.floor(b.warn * 8) % 2){ var wx0 = SX(b.x), wy = H - 18 * k; g.fillStyle = "#ff6a3d"; g.beginPath(); g.moveTo(wx0, wy - 12 * k); g.lineTo(wx0 + 9 * k, wy + 5 * k); g.lineTo(wx0 - 9 * k, wy + 5 * k); g.closePath(); g.fill();
              g.fillStyle = "#fff"; g.fillRect(wx0 - 1.2 * k, wy - 6 * k, 2.4 * k, 7 * k); g.fillRect(wx0 - 1.2 * k, wy + 2 * k, 2.4 * k, 2 * k); } continue; }
            var rx = SX(b.x), ry = SY(b.y);
            if(window.advArtOk && advArtOk("rocket")){ for(var fj = 0; fj < 3; fj++){ var fr2 = (5 - fj * 1.4) * k * (0.9 + 0.2 * Math.sin(t * 40 + fj)); g.fillStyle = ["rgba(255,140,50,.55)", "rgba(255,196,70,.8)", "#fff3c0"][fj]; g.beginPath(); g.ellipse(rx, ry + 19 * k, fr2, fr2 * 2, 0, 0, 7); g.fill(); } S3(g, "rocket", rx, ry + k, 12 * k); continue; }
            g.fillStyle = "#e5484d"; rr(g, rx - 5 * k, ry - 6 * k, 10 * k, 20 * k, 3 * k); g.fill();
            g.fillStyle = "#ffd54f"; g.fillRect(rx - 5 * k, ry, 10 * k, 3 * k);
            g.fillStyle = "#f2f2f2"; g.beginPath(); g.moveTo(rx - 5 * k, ry - 6 * k); g.lineTo(rx, ry - 16 * k); g.lineTo(rx + 5 * k, ry - 6 * k); g.closePath(); g.fill();
            g.fillStyle = "#b02a32"; g.beginPath(); g.moveTo(rx - 5 * k, ry + 14 * k); g.lineTo(rx - 10 * k, ry + 18 * k); g.lineTo(rx - 5 * k, ry + 8 * k); g.fill(); g.beginPath(); g.moveTo(rx + 5 * k, ry + 14 * k); g.lineTo(rx + 10 * k, ry + 18 * k); g.lineTo(rx + 5 * k, ry + 8 * k); g.fill();
          }
        }
      }
      function mandarin(g, x, y, r){
        if(S3(g, "mand_c", x, y, r * 1.12)) return;
        g.fillStyle = "#f59a23"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.fillStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.35, r * 0.28, r * 0.16, -0.6, 0, 7); g.fill();
        g.fillStyle = "#5f9a5c"; g.beginPath(); g.ellipse(x + r * 0.35, y - r * 0.95, r * 0.4, r * 0.18, -0.5, 0, 7); g.fill();
      }
      function bird(g, b){
        var x, y, fl = 0;
        if(b.fly){ x = SX(b.x); y = SY(b.y); fl = Math.sin(t * 30); } else { x = SX(wx(b.w) + b.dx); y = SY(b.w.y1) - 9 * k; }
        g.save(); g.translate(x, y); g.scale(k * (b.vx < 0 ? -1 : 1), k);
        if(S3(g, b.fly && fl > 0 ? "bird1" : "bird0", 0, 1, 11)){ g.restore(); return; }
        g.fillStyle = "#5d6470"; g.beginPath(); g.ellipse(0, 0, 7, 5.5, 0, 0, 7); g.fill();
        g.fillStyle = "#e5484d"; g.beginPath(); g.ellipse(2, 1.5, 4.5, 3.8, 0, 0, 7); g.fill();
        g.fillStyle = "#1e1e24"; g.beginPath(); g.arc(4, -3.5, 3.2, 0, 7); g.fill(); g.fillRect(-9, -1, 4, 2);
        g.fillStyle = "#3b4048"; g.beginPath(); g.moveTo(-3, -2); g.lineTo(3, -2); g.lineTo(-1, -2 - (b.fly ? 6 * fl : 1)); g.closePath(); g.fill();
        g.restore();
      }
      function santa(g){
        var x = SX(hero.x), y = SY(hero.y), f = hero.f, cling = !!hero.on && !dead, running = !!hero.run && !dead;
        var air = !dead && !hero.on && !hero.stand && !hero.run;
        if(air && hero.trail.length > 4){   // лёгкий снежный след за прыжком
          g.lineCap = "round"; g.lineJoin = "round";
          for(var ti = 2; ti < hero.trail.length; ti += 2){ var al = ti / hero.trail.length;
            g.strokeStyle = "rgba(255,255,255," + (al * 0.45).toFixed(3) + ")"; g.lineWidth = (2 + al * 7) * k;
            g.beginPath(); g.moveTo(SX(hero.trail[ti - 2]), SY(hero.trail[ti - 1])); g.lineTo(SX(hero.trail[ti]), SY(hero.trail[ti + 1])); g.stroke(); }
        }
        // наклон по полёту: взлёт — прямо, падение — вперёд
        var lean = air ? f * clamp(0.2 - hero.vy / 1400, -0.15, 0.6) : 0;
        // толчок — вытянут вдоль полёта, касание стенки — сплющен о стенку
        var e = hero.sq * hero.sq * 0.28, sx = 1 - e, sy = 1 + e;
        if(hero.sqK < 0){ sx = 1 - e; sy = 1 + e * 0.6; } else if(hero.sqK === 2){ sx = 1 + e * 0.7; sy = 1 - e; }
        if(running) lean = f * 0.12;
        g.save(); g.translate(x, y); g.rotate(dead ? hero.rot : hero.flipA > 0 ? -f * (1 - hero.flipA) * 6.283 : lean); g.scale(f * k * sx * 0.9, k * sy * 0.9);
        sticker(g, skin, { cling: cling, run: running, stand: !!hero.stand, t: t });
        g.restore();
      }
      var TUT = { 1: ["Нажми —", "прыжок", "点击——", "跳跃"], 2: ["Нажми ещё —", "прыжок обратно", "再点——", "跳回来"],
                  3: ["В полёте нажми —", "сальто назад", "空中点击——", "向后空翻"], 4: ["Держи дольше —", "прыжок выше", "按久一点——", "跳得更高"] };
      function tutDraw(g){
        if(!tutOn) return;
        var list = walls.filter(function(w){ return w.tut; }).sort(function(a, b){ return a.tut - b.tut; }), prevY = -1e9;
        for(var i = 0; i < list.length; i++){ var w = list[i];
          var tx = TUT[w.tut], side = w.aside, q = corr(w.ay), x = side > 0 ? wx(w) + 22 : wx(w) - 22, y = Math.max(launchY(w) + 40, prevY + 56); prevY = y;
          x = clamp(x, q.c - q.h + 10, q.c + q.h - 10);
          g.font = ctx.font(Math.round(15 * k), 800); g.textAlign = side > 0 ? "left" : "right"; g.textBaseline = "middle"; g.lineJoin = "round";
          var l1 = ctx.t(tx[0], tx[2]), l2 = ctx.t(tx[1], tx[3]);
          [[l1, 0], [l2, 18]].forEach(function(L){ g.lineWidth = 4 * k; g.strokeStyle = "rgba(10,14,30,.85)"; g.strokeText(L[0], SX(x), SY(y) + L[1] * k); g.fillStyle = "#ffffff"; g.fillText(L[0], SX(x), SY(y) + L[1] * k); });
        }
        g.textAlign = "left"; g.textBaseline = "alphabetic";
      }
      function ground(g){
        var gy = SY(0); if(gy > H + 10) return;
        g.fillStyle = "#59607a"; g.fillRect(0, gy, W, H - gy + 2);
        g.strokeStyle = "rgba(0,0,0,.2)"; g.lineWidth = k; g.beginPath(); for(var x = -ox / k - 20; x < PW + ox / k + 20; x += 18){ g.moveTo(SX(x), gy + 6 * k); g.lineTo(SX(x), H); } g.stroke();
        g.fillStyle = SNOW; rr(g, -10, gy - 6 * k, W + 20, 10 * k, 5 * k); g.fill();
        for(var i = 0; i < plats.length; i++){ var p = plats[i], X0 = SX(p.x0), Y = SY(p.y);
          g.fillStyle = "#94493a"; g.fillRect(X0 + 2 * k, Y, 8 * k, SY(p.y - 44) - Y + 1);   // опора-трубка под ступенькой
          g.fillStyle = "#6d7080"; rr(g, X0, Y, (p.x1 - p.x0) * k, 7 * k, 2 * k); g.fill();
          g.fillStyle = SNOW; rr(g, X0 - k, Y - 4 * k, (p.x1 - p.x0 + 2) * k, 5 * k, 2.5 * k); g.fill(); }
      }
      function hud(g){
        var s = Math.min(1.25, Math.max(0.85, k));
        mandarin(g, 22 * s, 22 * s, 9 * s); g.font = ctx.font(Math.round(18 * s), 800); g.textBaseline = "middle"; g.lineWidth = 4 * s; g.strokeStyle = "rgba(10,14,30,.7)"; g.lineJoin = "round";
        g.strokeText(String(mand), 38 * s, 23 * s); g.fillStyle = "#ffffff"; g.fillText(String(mand), 38 * s, 23 * s);
        g.font = ctx.font(Math.round(40 * s), 900); g.textAlign = "center"; g.lineWidth = 6 * s; g.strokeText(String(metres), W / 2, 34 * s); g.fillText(String(metres), W / 2, 34 * s);
        g.textAlign = "left"; g.textBaseline = "alphabetic";
      }
      function draw(g){
        lay(); if(!hero) return;
        bg(g); ground(g); marksDraw(g);
        for(var i = 0; i < walls.length; i++) wall(g, walls[i]);
        for(i = 0; i < items.length; i++){ var it = items[i], iy = SY(it.y); if(iy < -20 || iy > H + 20) continue; mandarin(g, SX(it.x), iy + Math.sin(t * 3 + it.ph) * 2 * k, 7.5 * k); }
        for(i = 0; i < birds.length; i++) bird(g, birds[i]);
        tutDraw(g);
        santa(g);
        hazDraw(g);
        for(i = 0; i < parts.length; i++){ var a = parts[i]; g.globalAlpha = Math.max(0, 1 - a.t / a.life); g.fillStyle = a.c; g.beginPath(); g.arc(SX(a.x), SY(a.y), a.r * k, 0, 7); g.fill(); }
        g.globalAlpha = 1; g.textAlign = "center"; g.textBaseline = "middle";
        for(i = 0; i < pops.length; i++){ var P = pops[i], pt = P.t / 0.8; g.globalAlpha = 1 - pt; g.fillStyle = "#ffd54f"; g.font = ctx.font(Math.round(14 * k), 800); g.fillText(P.s, SX(P.x), SY(P.y) - pt * 26 * k); }
        g.globalAlpha = 1; g.textAlign = "left"; g.textBaseline = "alphabetic";
        var now = performance.now() / 1000; g.fillStyle = "rgba(255,255,255,.7)";
        for(i = 0; i < flakes.length; i++){ var fl = flakes[i], fy = ((fl.y + now * fl.v + camY * k / H * 0.4) % 1 + 1) % 1; g.beginPath(); g.arc((fl.x + Math.sin(now * 0.7 + fl.ph) * 0.01) * W, fy * H, fl.r, 0, 7); g.fill(); }
        if(fogOn){ var fy2 = SY(fogY); if(fy2 < H + 60){ var fg = g.createLinearGradient(0, fy2 - 70 * k, 0, fy2 + 10 * k); fg.addColorStop(0, "rgba(230,240,255,0)"); fg.addColorStop(1, "rgba(230,240,255,.92)"); g.fillStyle = fg; g.fillRect(0, fy2 - 70 * k, W, H - fy2 + 70 * k + 2);
          g.fillStyle = "rgba(255,255,255,.8)"; for(i = 0; i < 14; i++){ var fx = ((i * 73 + now * 60 * (i % 2 ? 1 : -1)) % (W + 40) + W + 40) % (W + 40) - 20; g.beginPath(); g.arc(fx, fy2 - (hash(i, 4) * 50) * k, 2 * k, 0, 7); g.fill(); } } }
        for(i = 0; i < hz.length; i++){ var rb = hz[i]; if(rb.type !== "rocket" || rb.warn <= 0 || !(Math.floor(rb.warn * 8) % 2)) continue;   // предупреждение о ракете — поверх метели
          var wx0 = SX(rb.x), wy = H - 20 * k; g.fillStyle = "#ff5a2d"; g.beginPath(); g.moveTo(wx0, wy - 14 * k); g.lineTo(wx0 + 11 * k, wy + 6 * k); g.lineTo(wx0 - 11 * k, wy + 6 * k); g.closePath(); g.fill();
          g.fillStyle = "#fff"; g.fillRect(wx0 - 1.3 * k, wy - 7 * k, 2.6 * k, 8 * k); g.fillRect(wx0 - 1.3 * k, wy + 2.5 * k, 2.6 * k, 2.2 * k); }
        hud(g);
      }

      var api = {
        reset: reset, step: step, draw: draw,
        down: function(){ press(false); },
        up: function(){ release(); },
        // главная — пробел; стрелки, WASD и Enter делают то же самое (на случай, если нажали не ту) — как палец: нажать — прыжок, держать — выше
        key: function(e){ if(JUMPK[e.key]){ e.preventDefault && e.preventDefault(); if(!e.repeat) press(false); } },
        keyUp: function(e){ if(JUMPK[e.key]) release(); },
        resize: function(){ lay(); },
        // картинка на главной игры: герой в купленном наряде между стенками
        cover: function(g, w, h, tm){
          var sky = g.createLinearGradient(0, 0, 0, h), i, j; sky.addColorStop(0, "#26305c"); sky.addColorStop(1, "#e08a7a"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
          g.fillStyle = "#fff3cf"; g.beginPath(); g.arc(w * 0.84, h * 0.24, h * 0.11, 0, 7); g.fill();
          [[0.2, 0.3], [0.7, 0.16]].forEach(function(q){ var x = w * q[0], y = h * q[1], bw = h * 0.24, bh = h * 0.1;
            if(tile3(g, "w_brick", x, y, bw, h - y, 0)){ S3(g, "slabS", x + bw / 2, y, bw); return; }
            g.save(); g.beginPath(); g.rect(x, y, bw, h); g.clip(); g.fillStyle = "#94493a"; g.fillRect(x, y, bw, h);
            g.strokeStyle = "rgba(255,225,205,.35)"; g.lineWidth = 1.5; g.beginPath(); for(i = 0; y + i * bh < h; i++){ g.moveTo(x, y + i * bh); g.lineTo(x + bw, y + i * bh); for(j = 0; j < 2; j++){ var vx = x + bw * (j * 0.5 + (i % 2 ? 0.25 : 0.5)); g.moveTo(vx, y + i * bh); g.lineTo(vx, y + i * bh + bh); } } g.stroke(); g.restore();
            g.fillStyle = SNOW; rr(g, x - 4, y - h * 0.06, bw + 8, h * 0.1, h * 0.05); g.fill(); });
          mandarin(g, w * 0.4, h * 0.3 + Math.sin(tm * 3) * 2, h * 0.055); mandarin(g, w * 0.5, h * 0.2 + Math.sin(tm * 3 + 1) * 2, h * 0.055); mandarin(g, w * 0.6, h * 0.3 + Math.sin(tm * 3 + 2) * 2, h * 0.055);
          g.save(); g.translate(w * 0.5, h * 0.68 + Math.sin(tm * 2) * 4); g.rotate(0.12); g.scale(h / 62, h / 62); sticker(g, skin, { t: tm }); g.restore();
          g.fillStyle = "rgba(255,255,255,.75)"; for(i = 0; i < 22; i++){ g.beginPath(); g.arc((i * 0.618 % 1) * w, ((i * 0.37 + tm * 0.05) % 1) * h, 1 + i % 3 * 0.5, 0, 7); g.fill(); }
        },
        panelBtns: [{ ru: "Наряды", zh: "装扮", act: function(){ shop(ctx, function(){ bag = loadBag(); skin = owns(bag, bag.cur) ? bag.cur : "ded"; }); } }],
        destroy: function(){ endTut(); },
        _st: function(){ return { cause: cause, fogY: fogY, hero: hero, walls: walls, hz: hz, t: t, dead: dead, sim: sim, wx: wx, spikeAt: spikeAt, ballPos: ballPos, camY: camY, launchY: launchY, tele: tele, zapOn: zapOn, touch: touch, flipLeft: flipLeft }; }   // для проверки ботом
      };
      if(window.__advDbg) window.__advDbg.chimney = api;
      return api;
    }
  };
})();
