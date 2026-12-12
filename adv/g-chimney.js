/* Адвент-игра «Дед Мороз на крышах» (ADVG.chimney): механика в жанре wall-kick.
   Игра идёт внутри извилистого вертикального коридора; в нём — отдельные короткие стенки. Дед Мороз висит на стенке
   (с любой стороны, спиной к ней) и почти всегда заметно сползает. Нажать — прыжок от стены, зажать — высокий прыжок;
   нажать в воздухе — сальто назад (один раз за прыжок), зажать в воздухе — высокое сальто.
   Не скользят: золотые вешки высоты (каждые 10 м), стенки с золотыми кольцами перед трудными местами, движущиеся стенки.
   Опасности: сосульки на стороне стенки, ледяные ежи на цепи (туда-обратно) и вокруг стенки, конвейеры, стенки,
   которые разворачиваются по таймеру, снизу — ракеты салюта. Карта меняется каждые 30 м: крыши, зимний лес,
   ледяная пещера, праздничное небо. Мандарины — +1 к очкам; очки = метры + мандарины.
   Генератор ставит каждую стенку по рассчитанной траектории прыжка и проверяет достижимость из полосы высот.
   Мир — в своих единицах (wu), y вверх; 1 wu = k CSS-пикселей; 1 м = 60 wu. */
(function(){
  window.ADVG = window.ADVG || {};
  var PW = 360, VX = 190, VY0 = 470, GRAV = 1500, HOLD_G = 0.3, HOLD_MAX = 0.3, VDJ = 500, DT = 1 / 120;
  var HW = 9, HH = 15, WW = 16, METRE = 60, MARK = 600, MAPH = 1800, SLIP = 45, CONV_UP = 70, CONV_DN = 130;
  var TUTKEY = "advChimTut";
  function hash(i, j){ var s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }
  function rr(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function rnd(a, b){ return a + Math.random() * (b - a); }
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function integ(s, dt){ var g = s.ht > 0 ? GRAV * HOLD_G : GRAV; if(s.ht > 0) s.ht -= dt; s.vy -= g * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
  // коридор: центр и полуширина на высоте y (у старта — ровный)
  function corr(y){ var a = clamp((y - 250) / 650, 0, 1); return { c: PW / 2 + a * (40 * Math.sin(y / 270 + 1) + 16 * Math.sin(y / 95)), h: 100 + 10 * Math.sin(y / 190) }; }
  function mapOf(y){ return Math.max(0, Math.min(3, Math.floor(y / MAPH))); }
  // касание героя со стенкой w при её положении wx: 0 — нет, иначе сторона −1/1
  function touch(x, y, px, w, wx){
    if(w.gone) return 0;
    if(Math.abs(x - wx) > w.w / 2 + HW || y - HH * 0.6 > w.y1 || y + HH * 0.3 < w.y0 + 4) return 0;
    return px < wx ? -1 : 1;
  }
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

  ADVG.chimney = {
    title: { ru: "Дед Мороз на крышах", zh: "严寒老人跳屋顶" },
    keys: { ru: "Пробел — прыжок, держите — выше.", zh: "空格跳跃，按住跳得更高。" },
    hint: { ru: "Нажать — прыжок от стены, зажать — высокий прыжок. В воздухе: нажать — сальто назад, зажать — высокое сальто. Не задевайте сосульки и ледяных ежей, собирайте мандарины.",
            zh: "点击——蹬墙跳，按住——跳得更高。在空中：点击——向后空翻，按住——高空翻。别碰冰柱和冰刺球，收集橘子。" },
    lives: 0, score: true,
    create: function(ctx){
      var C = ctx.col, SNOW = "#f4f7fc"; DK = C.dark ? 0.78 : 1;
      var k = 1, ox = 0, W = 0, H = 0, VH = 640;
      var cause = "", hero, walls, plats, hz, items, birds, parts, pops, flakes, fw, camY, t, maxY, metres, mand, dead, deadT, n, redo, maxBuilt, marks, tutOn, fogY, fogOn, rocketT, passed;
      try{ tutOn = !localStorage.getItem(TUTKEY); }catch(e){ tutOn = true; }

      function lay(){ W = ctx.W; H = ctx.H; k = Math.max(0.6, Math.min(W / PW, H / 600, 1.7)); ox = (W - PW * k) / 2; VH = H / k; }
      function SX(x){ return ox + x * k; }
      function SY(y){ return H - (y - camY) * k; }
      function wx(w, tt){ var T = tt == null ? t : tt; return w.amp ? w.bx + w.amp * Math.sin(w.ph + w.om * T) : w.bx; }
      function spikeAt(w, tt){ if(!w.flip) return w.spike; var T = tt == null ? t : tt; return (Math.floor((T + w.fph) / w.flip) % 2 ? -1 : 1) * w.spike; }
      function flipWarn(w){ if(!w.flip) return false; var r = (t + w.fph) % w.flip; return r > w.flip - 0.7; }
      function ballPos(b, tt){
        var T = tt == null ? t : tt;
        if(b.type === "rail"){ var s = 0.5 - 0.5 * Math.cos(6.283 * T / b.per + b.ph); return [b.ax + (b.bx - b.ax) * s, b.ay + (b.by - b.ay) * s]; }
        var th = 6.283 * T / b.per + b.ph, c = Math.cos(th), sn = Math.sin(th), w = b.w;
        return [wx(w, T) + b.rx * (c < 0 ? -1 : 1) * Math.sqrt(Math.abs(c)), (w.y0 + w.y1) / 2 + b.ry * (sn < 0 ? -1 : 1) * Math.sqrt(Math.abs(sn))];
      }
      function slideOf(w){ return w.conv > 0 ? -CONV_UP : w.conv < 0 ? CONV_DN : w.slip ? SLIP : 0; }
      function launchY(L){ return L.conv > 0 ? L.y1 - HH * 0.4 : L.ay - Math.max(0, slideOf(L)) * 0.25; }

      // ---------- полёт (тот же расчёт, что в игре): h1 — удержание прыжка, djT — когда сальто, h2 — удержание сальто
      function sim(x0, y0, dir, h1, djT, h2, cand, others, ign, chk){
        var s = { x: x0, y: y0, vx: dir * VX, vy: VY0, ht: h1 * HOLD_MAX }, tt = 0, pts = [], dj = 0;
        for(var i = 0; i < 360; i++){
          var px = s.x; integ(s, DT); tt += DT;
          if(djT && !dj && tt >= djT){ dj = 1; s.vx = -s.vx; s.vy = VDJ; s.ht = h2 * HOLD_MAX; }
          if(i % 4 === 0) pts.push({ x: s.x, y: s.y, t: tt, vx: s.vx });
          if(chk && chk(s.x, s.y, tt)) return { pts: pts, w: null, dead: true };
          if(cand){
            var sd = touch(s.x, s.y, px, cand, cand.bx); if(sd) return { w: cand, side: sd, t: tt, y: s.y, pts: pts };
            for(var j = 0; j < others.length; j++){ var o = others[j]; if(o === ign && tt < 0.15) continue; sd = touch(s.x, s.y, px, o, o.bx); if(sd) return { w: o, side: sd, t: tt, y: s.y, pts: pts }; }
          }
          if(s.y < y0 - 300 || s.x < -60 || s.x > PW + 60) break;
        }
        return { pts: pts, w: null };
      }
      function inCorr(x, y, pad){ var q = corr(y); return x > q.c - q.h + pad && x < q.c + q.h - pad; }
      function wallInCorr(N){ for(var i = 0; i <= 2; i++){ if(!inCorr(N.bx, N.y0 + (N.y1 - N.y0) * i / 2, N.w / 2 + 6 + (N.amp || 0))) return false; } return true; }
      // герой мог зацепиться выше/ниже расчётной точки: из всей полосы высот должен быть прыжок
      function reachBand(L, lx, a, dj, N, others, spikeSide){
        var ly = launchY(L), lo = Math.max(L.y0 + HH * 0.3 + 6, ly - 70), hi = L.conv > 0 ? ly : Math.min(L.y1, ly + 45), out = [];
        if(hi < lo) hi = lo;
        for(var yy = lo; yy <= hi + 0.1; yy += Math.max(1, (hi - lo) / 3)){
          var any = false;
          var hmax = dj ? (dj.djT - 0.08) / HOLD_MAX : 1;
          for(var h1 = 0; h1 <= hmax + 0.001 && !any; h1 += 0.125){
            for(var h2 = 0; h2 <= (dj ? 1 : 0) + 0.001 && !any; h2 += 0.5){
              var r = sim(lx, yy, a, h1, dj ? dj.djT : 0, h2, N, others, L);
              if(r.w === N && r.side !== spikeSide){ any = true; out = out.concat(r.pts); }
            }
          }
          if(!any) return null;
        }
        return out;
      }
      function mkWall(x, y0, y1){ return { bx: x, y0: y0, y1: y1, w: WW, map: mapOf((y0 + y1) / 2), slip: true, spike: 0, amp: 0, ph: 0, om: 0, conv: 0, flip: 0, fph: 0, mark: 0, gone: false }; }
      function addWall(){
        var L = walls[walls.length - 1], a = L.aside, idx = n++;
        var others = walls.slice(-5), lx = L.bx + a * (L.w / 2 + HW), ly = launchY(L);
        for(var tr = 0; tr < 400; tr++){
          var easy = tr > 150, desp = tr > 350;
          var dj = null, h1 = rnd(0.1, 0.85), tmin = 0.3;
          if(tutOn && idx < 4){
            if(idx === 0) h1 = 0.05;
            else if(idx === 1){ h1 = 0.95; tmin = 0.35; }
            else if(idx === 2){ dj = { djT: rnd(0.24, 0.34), h2: 0 }; h1 = 0; }
            else { dj = { djT: rnd(0.28, 0.38), h2: 0.95 }; h1 = Math.min(rnd(0, 0.4), (dj.djT - 0.1) / HOLD_MAX); }
          } else if(idx >= 2 && Math.random() < 0.25){ dj = { djT: rnd(0.22, 0.4), h2: rnd(0, 1) }; h1 = Math.min(h1, (dj.djT - 0.1) / HOLD_MAX); }
          if(dj) tmin = dj.djT + (dj.h2 > 0.5 ? 0.3 : 0.2);
          var path = sim(lx, ly, a, h1, dj ? dj.djT : 0, dj ? dj.h2 : 0).pts;
          var ok = []; for(var i = 0; i < path.length; i++){ var P = path[i]; if(P.t >= tmin && P.y > ly - 80 && inCorr(P.x, P.y, 14)) ok.push(P); }
          if(!ok.length) continue;
          var Q = ok[Math.min(ok.length - 1, Math.floor(ok.length * (tutOn && idx === 0 ? rnd(0.55, 1) : Math.random())))];
          if(Q.y < L.ay + (easy ? -30 : 25)) continue;
          if(tutOn && idx === 1 && Q.y < ly + 125) continue;   // без удержания сюда не допрыгнуть
          var d = Q.vx > 0 ? 1 : -1, x = Q.x + d * (HW + WW / 2 - 3);
          var tall = idx < 4 ? 1.3 : 1;
          var ny0 = Math.max(0, Q.y - rnd(70, 130));
          for(var j0 = 0; j0 < others.length; j0++){ var o0 = others[j0]; if(Math.abs(o0.bx - x) < 44 && o0.y1 < Q.y - 20) ny0 = Math.max(ny0, o0.y1 + 32); }   // не наезжать на стенку под собой
          if(Q.y - ny0 < 28) continue;
          var N = mkWall(x, ny0, Q.y + (tutOn && (idx === 1 || idx === 2) ? rnd(25, 40) : rnd(40, 120) * tall));   // перед сальто — короткий верх, чтобы перелететь
          if(!wallInCorr(N)) continue;
          var qc = corr(Q.y), room = d > 0 ? x - (qc.c - qc.h) : (qc.c + qc.h) - x;   // с новой стенки прыгать в обратную сторону
          if(!easy && room < (tutOn && idx === 0 ? 165 : 110)) continue;
          var clash = false, pclash = false;
          for(var j = 0; j < others.length; j++){ var o = others[j];
            if(Math.abs(o.bx - x) < 44 && N.y0 < o.y1 + 30 && N.y1 > o.y0 - 30) clash = true;
            if(o.path) for(var q = 0; q < o.path.length && !pclash; q++){ var pp = o.path[q]; if(Math.abs(pp.x - x) < WW / 2 + HW + 9 && pp.y < N.y1 + HH + 9 && pp.y > N.y0 - HH - 9) pclash = true; } }
          for(j = 0; j < plats.length && !clash; j++){ var pl = plats[j]; if(N.y0 < pl.y + 20 && x > pl.x0 - 20 && x < pl.x1 + 20) clash = true; }
          if(pclash || (clash && !desp)) continue;
          var res = sim(lx, ly, a, h1, dj ? dj.djT : 0, dj ? dj.h2 : 0, N, others, L);
          if(res.w !== N) continue;
          var band = desp ? [] : reachBand(L, lx, a, dj, N, others, -res.side);
          if(!band) continue;
          N.aside = res.side; N.ay = res.y; N.idx = idx; N.plan = { h1: h1, dj: dj }; N.path = res.pts.concat(band);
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
        var bx2 = a > 0 ? Math.min(PW - 60, L.bx + 150) : Math.max(60, L.bx - 150), F = mkWall(bx2, L.ay - 40, L.ay + 200);
        var r2 = sim(lx, ly, a, 0.5, 0, 0, F, [], L); F.aside = r2.w === F ? r2.side : -a; F.ay = r2.w === F ? r2.y : L.ay + 60; F.idx = idx; F.plan = { h1: 0.5, dj: null }; F.slip = false; walls.push(F);
      }
      // что поставить на новой стенке: вешка, сосульки, движение, конвейер, разворот, ежи, мандарины, снегирь
      function place(N, L, res, idx){
        var my = res.y / METRE, tut = tutOn && idx < 4, r = Math.random();
        for(var M = Math.ceil((N.y0 + 30) / MARK) * MARK; M < N.y1 - 20; M += MARK){ if(!marks[M]){ marks[M] = 1; N.mark = M; N.slip = false; break; } }
        if(!tut && !N.mark){
          if(my >= 30 && r < 0.14){ N.flip = rnd(2.4, 3.2); N.fph = Math.random() * N.flip; N.spike = -res.side; L.slip = false; }
          else if(my >= 20 && r < 0.34){ N.amp = rnd(14, 24); N.om = 6.283 / rnd(2.6, 3.6); N.slip = false; if(!wallInCorr(N)) N.amp = 0; }
          else if(my >= 60 && r < 0.52){ N.conv = Math.random() < 0.5 ? 1 : -1; N.slip = false; }
          if(my >= 10 && !N.flip && Math.random() < (my >= 40 ? 0.45 : 0.3)) N.spike = -res.side;
          // ледяной ёж на цепи поперёк пути
          if(my >= 20 && Math.random() < (my >= 50 ? 0.32 : 0.2)){
            var pts = res.pts, P = pts[Math.floor(pts.length * rnd(0.35, 0.65))];
            if(P){ var lo = Math.min(wx(L), N.bx) + 34, hi = Math.max(wx(L), N.bx) - 34, dy = my >= 30 && Math.random() < 0.5 ? rnd(-45, 45) : 0;
              if(hi - lo > 50) { hz.push({ type: "rail", ax: lo, ay: P.y - dy, bx: hi, by: P.y + dy, per: rnd(2.2, 3.0), ph: Math.random() * 6.28, wi: idx }); L.slip = false; } }
          }
          // ёж вокруг стенки
          if(my >= 60 && !N.amp && !N.flip && !N.conv && Math.random() < 0.18){ hz.push({ type: "orbit", w: N, rx: WW / 2 + 36, ry: (N.y1 - N.y0) / 2 + 22, per: rnd(3.0, 3.8), ph: Math.random() * 6.28, wi: idx }); L.slip = false; }
        }
        // мандарины по пути
        if(Math.random() < (tut ? 1 : 0.6)){
          var sel = []; for(var i = 0; i < res.pts.length; i++){ if(res.pts[i].t > 0.12 && res.pts[i].t < res.t - 0.12) sel.push(res.pts[i]); }
          var cnt = Math.min(sel.length, 2 + Math.floor(Math.random() * 3)), st = Math.max(1, Math.floor(sel.length / (cnt + 1)));
          for(i = 1; i <= cnt; i++){ var S = sel[i * st]; if(S) items.push({ x: S.x, y: S.y, ph: Math.random() * 6, wi: idx }); }
        }
        if(!N.amp && !N.mark && Math.random() < 0.22) birds.push({ w: N, dx: rnd(-3, 3), fly: 0, x: 0, y: 0, vx: 0, vy: 0 });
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
        walls = []; plats = []; hz = []; items = []; birds = []; parts = []; pops = []; fw = []; marks = {}; n = 0; t = 0; dead = false; deadT = 0; redo = 0; maxBuilt = -1;
        fogY = -1e9; fogOn = false; rocketT = 3; passed = 0; mand = 0;
        var P0 = mkWall(98, 0, 105); P0.aside = 1; P0.ay = HH; P0.idx = -1; P0.slip = false; P0.ground = true; walls.push(P0);
        plats.push({ x0: 128, x1: 168, y: 40 }, { x0: 168, x1: 208, y: 80 });   // ступеньки у старта (фон)
        hero = { x: P0.bx + P0.w / 2 + HW, y: HH, vx: 0, vy: 0, ht: 0, f: 1, on: P0, stand: null, side: 1, dj: 0, jt: 0, from: null, rot: 0, flipA: 0 };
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
        if(hero.on || hero.stand){
          var dir = hero.on ? hero.side : hero.f;
          hero.from = hero.on; hero.on = null; hero.stand = null; hero.jt = 0; hero.dj = 0;
          hero.vx = dir * VX; hero.vy = VY0; hero.ht = hold; hero.f = dir;
          puff(hero.x - dir * HW, hero.y, 5, SNOW, 60);
          for(var i = 0; i < birds.length; i++){ var b = birds[i]; if(!b.fly && Math.abs(wx(b.w) - hero.x) < 120 && Math.abs(b.w.y1 - hero.y) < 160){ b.fly = 0.001; b.x = wx(b.w) + b.dx; b.y = b.w.y1 + 6; b.vx = rnd(-60, 60) || 30; b.vy = 90; } }
        } else if(!hero.dj && hero.jt > 0.06){
          hero.dj = 1; hero.vx = -hero.vx; hero.vy = VDJ; hero.ht = hold; hero.f = -hero.f; hero.from = null; hero.flipA = 1;
          puff(hero.x, hero.y - HH, 8, SNOW, 80);
        }
      }
      function release(){ if(hero) hero.ht = 0; }
      function die(c){
        if(dead) return; cause = c || "?"; dead = true; deadT = 0; hero.on = null; hero.stand = null; hero.vy = 380; hero.vx = -hero.f * 70; ctx.shake();
        if(navigator.vibrate) try{ navigator.vibrate(60); }catch(e){}
        puff(hero.x, hero.y, 14, "#bfe3ff", 140);
      }
      function land(w, side){
        if(spikeAt(w) === side){ die("spike-land"); return; }
        hero.on = w; hero.side = side; hero.f = side; hero.vx = 0; hero.vy = 0; hero.ht = 0; hero.flipA = 0;
        hero.y = Math.min(hero.y, w.y1 + HH * 0.2);
        puff(wx(w) + side * w.w / 2, hero.y, 6, SNOW, 60);
      }
      function hitBall(x, y, r){ return Math.abs(x - hero.x) < r + HW * 0.75 && Math.abs(y - hero.y) < r + HH * 0.75 && (function(){ var dx = Math.max(Math.abs(x - hero.x) - HW * 0.75, 0), dy = Math.max(Math.abs(y - hero.y) - HH * 0.75, 0); return dx * dx + dy * dy < r * r; })(); }

      function sub(dt){
        t += dt;
        if(dead){ hero.vy -= GRAV * dt; hero.x += hero.vx * dt; hero.y += hero.vy * dt; hero.rot += dt * 9 * hero.f; return; }
        if(hero.on){
          var w = hero.on, sl = slideOf(w);
          hero.y -= sl * dt;
          if(w.conv > 0) hero.y = Math.min(hero.y, w.y1 - HH * 0.2);
          if(hero.y < HH) hero.y = HH;   // на земле
          hero.x = wx(w) + hero.side * (w.w / 2 + HW);
          if(spikeAt(w) === hero.side){ die("flip"); return; }
          if(hero.y + HH * 0.3 < w.y0){ hero.on = null; hero.from = w; hero.vx = 0; hero.vy = 0; hero.dj = 1; hero.jt = 1; }
        } else if(!hero.stand){
          hero.jt += dt;
          var px = hero.x, py = hero.y; integ(hero, dt);
          if(hero.flipA > 0) hero.flipA = Math.max(0, hero.flipA - dt * 2.4);
          for(var i = 0; i < walls.length; i++){ var o = walls[i]; if(o === hero.from && hero.jt < 0.15) continue;
            var sd = touch(hero.x, hero.y, px, o, wx(o)); if(sd){ hero.x = wx(o) + sd * (o.w / 2 + HW); land(o, sd); break; } }
          if(!hero.on && hero.vy < 0){
            if(hero.y - HH <= 0 && py - HH > -1){ hero.y = HH; hero.stand = { y: 0 }; hero.vx = 0; hero.vy = 0; hero.flipA = 0; }
          }
        }
        // ежи и ракеты
        for(var j = 0; j < hz.length; j++){ var b = hz[j];
          if(b.type === "rocket"){ if(b.warn > 0) continue; if(hitBall(b.x, b.y, 9)){ die("rocket"); return; } }
          else { var p = ballPos(b); if(hitBall(p[0], p[1], 11)){ die(b.type); return; } } }
        for(var m = items.length - 1; m >= 0; m--){ var it = items[m], dx = it.x - hero.x, dy = it.y - hero.y;
          if(dx * dx + dy * dy < 20 * 20){ items.splice(m, 1); mand++; ctx.add(1); pops.push({ x: it.x, y: it.y, t: 0, s: "+1" }); puff(it.x, it.y, 6, "#f59a23", 100); } }
      }
      function step(dt){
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
        for(var i = 0; i < walls.length; i++){ var w = walls[i]; if(w.ay && !w.flip && (!best || Math.abs(w.ay - y) < Math.abs(best.ay - y))) best = w; }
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
        g.closePath(); g.fillStyle = gc; g.fill();
        g.lineWidth = 2.5 * k; g.strokeStyle = PAL[mapOf(camY + VH / 2)].edge; g.globalAlpha = 0.55; g.stroke(); g.globalAlpha = 1;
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
                g.globalAlpha = 0.85; g.fillStyle = "#dfe6f3"; g.fillRect(SX(x + 6), SY(y + 5), 18 * k, 2.5 * k); } }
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
        g.fillStyle = "#0f2b24"; for(var i = 0; i < 3; i++){ var w = (26 - i * 6) * s, yy = y - i * 14 * s; g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x, yy - 24 * s); g.lineTo(x + w, yy); g.closePath(); g.fill(); }
        g.fillStyle = "rgba(240,246,255,.85)"; for(i = 0; i < 3; i++){ var w2 = (26 - i * 6) * s, y2 = y - i * 14 * s; g.beginPath(); g.moveTo(x - w2 * 0.55, y2 - 10 * s); g.lineTo(x, y2 - 24 * s); g.lineTo(x + w2 * 0.55, y2 - 10 * s); g.quadraticCurveTo(x, y2 - 14 * s, x - w2 * 0.55, y2 - 10 * s); g.fill(); }
      }
      function cloud(g, x, y, s){ g.fillStyle = "rgba(255,240,225,.55)"; g.beginPath(); g.arc(x, y, 22 * s, 0, 7); g.arc(x + 24 * s, y + 5 * s, 17 * s, 0, 7); g.arc(x - 24 * s, y + 6 * s, 15 * s, 0, 7); g.fill(); }
      function decorIn(g, y0, y1){
        var m = mapOf(camY + VH / 2), now = performance.now() / 1000;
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
        var X = SX(wx(w)), y0 = SY(w.y1), y1 = SY(w.y0), ww = w.w * k, x0 = X - ww / 2, hh = y1 - y0, m = w.map;
        if(y1 < -30 || y0 > H + 30) return;
        if(w.mark){   // золотая вешка с флажком
          var gr = g.createLinearGradient(x0, 0, x0 + ww, 0); gr.addColorStop(0, "#ffe27a"); gr.addColorStop(1, "#d79b14");
          g.fillStyle = gr; rr(g, x0, y0, ww, hh, 4 * k); g.fill(); g.strokeStyle = "#a8740c"; g.lineWidth = 1.2 * k; g.stroke();
          g.fillStyle = "#a8740c"; for(var b = y0 + 12 * k; b < y1 - 6 * k; b += 22 * k) g.fillRect(x0, b, ww, 2 * k);
          g.strokeStyle = "#5a4a3a"; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(X, y0); g.lineTo(X, y0 - 24 * k); g.stroke();
          var wv = Math.sin(t * 6) * 3 * k; g.fillStyle = C.accent; g.beginPath(); g.moveTo(X, y0 - 24 * k); g.quadraticCurveTo(X + 10 * k, y0 - 22 * k + wv, X + 18 * k, y0 - 18 * k); g.lineTo(X, y0 - 13 * k); g.closePath(); g.fill();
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
          g.fillStyle = gi; rr(g, x0, y0, ww, hh, 5 * k); g.fill(); g.fillStyle = "rgba(255,255,255,.8)"; g.fillRect(x0 + 3 * k, y0 + 6 * k, 2.2 * k, hh - 12 * k);
        } else {   // полосатый праздничный столб
          g.save(); rr(g, x0, y0, ww, hh, 5 * k); g.clip(); g.fillStyle = "#fbfbfb"; g.fillRect(x0, y0, ww, hh);
          g.fillStyle = "#e5484d"; for(var st = y1 + ww; st > y0 - ww; st -= 14 * k){ g.beginPath(); g.moveTo(x0, st); g.lineTo(x0 + ww, st - ww * 0.8); g.lineTo(x0 + ww, st - ww * 0.8 - 6 * k); g.lineTo(x0, st - 6 * k); g.fill(); }
          g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(x0 + ww * 0.62, y0, ww * 0.38, hh); g.restore();
          g.fillStyle = "#ffd54f"; g.beginPath(); g.arc(X, y0 - 3 * k, 4.5 * k, 0, 7); g.fill();
        }
        if(!w.mark && !w.slip && !w.conv) rings(g, X, y0, ww);   // не скользит — золотые кольца
        if(w.conv){   // конвейер: лента со стрелками
          g.fillStyle = "#2b3448"; rr(g, x0 + 2 * k, y0 + 3 * k, ww - 4 * k, hh - 6 * k, 4 * k); g.fill();
          g.save(); g.beginPath(); g.rect(x0, y0 + 4 * k, ww, hh - 8 * k); g.clip(); g.strokeStyle = w.conv > 0 ? "#7ee08a" : "#ff8a6b"; g.lineWidth = 2.2 * k;
          var off = ((t * (w.conv > 0 ? CONV_UP : CONV_DN) * k) % (14 * k)), dir = w.conv > 0 ? -1 : 1;
          for(var ay = (dir < 0 ? y1 + 14 * k - off : y0 - 14 * k + off); dir < 0 ? ay > y0 - 14 * k : ay < y1 + 14 * k; ay += dir * 14 * k){ g.beginPath(); g.moveTo(X - 4 * k, ay - dir * 4 * k); g.lineTo(X, ay); g.lineTo(X + 4 * k, ay - dir * 4 * k); g.stroke(); }
          g.restore();
        }
        if(w.amp){ g.strokeStyle = C.accent; g.globalAlpha = 0.55; g.lineWidth = 2 * k; g.lineCap = "round"; g.beginPath(); g.moveTo(SX(w.bx - w.amp), y1 + 8 * k); g.lineTo(SX(w.bx + w.amp), y1 + 8 * k); g.stroke(); g.globalAlpha = 1; }
        var sp = spikeAt(w);
        if(sp){ var warn = flipWarn(w), blink = warn && Math.floor(t * 10) % 2;
          icicles(g, sp, X, ww, y0, y1, blink ? 0.35 : 1);
          if(warn) icicles(g, -sp, X, ww, y0, y1, blink ? 0.6 : 0.2); }
        if(w.flip){ var fy = y1 + 10 * k; g.strokeStyle = "#ffcf3f"; g.lineWidth = 2 * k; g.lineCap = "round"; g.beginPath(); g.moveTo(X - 9 * k, fy); g.lineTo(X + 9 * k, fy); g.moveTo(X - 9 * k, fy); g.lineTo(X - 5 * k, fy - 4 * k); g.moveTo(X + 9 * k, fy); g.lineTo(X + 5 * k, fy - 4 * k); g.moveTo(X - 9 * k, fy); g.lineTo(X - 5 * k, fy + 4 * k); g.moveTo(X + 9 * k, fy); g.lineTo(X + 5 * k, fy + 4 * k); g.stroke(); }
      }
      function icicles(g, s, X, ww, y0, y1, alpha){
        var ex = X + s * ww / 2; g.globalAlpha = alpha;
        g.fillStyle = "rgba(205,238,255,.96)"; g.strokeStyle = "#6fb7e8"; g.lineWidth = 1.1 * k; g.beginPath();
        for(var y = y0 + 5 * k; y < y1 - 4 * k; y += 10 * k){ var L = 11 * k; g.moveTo(ex, y - 4.5 * k); g.lineTo(ex + s * L, y + 3 * k); g.lineTo(ex, y + 4.5 * k); g.closePath(); }
        g.fill(); g.stroke(); g.globalAlpha = 1;
      }
      function hedgehog(g, x, y, r){   // ледяной ёж
        g.save(); g.translate(x, y); g.rotate(t * 3);
        g.fillStyle = "#e8f8ff"; g.strokeStyle = "#5aa7dc"; g.lineWidth = 1.2 * k; g.beginPath();
        for(var i = 0; i < 10; i++){ var a = i / 10 * 6.283; g.moveTo(Math.cos(a - 0.22) * r * 0.75, Math.sin(a - 0.22) * r * 0.75); g.lineTo(Math.cos(a) * r * 1.45, Math.sin(a) * r * 1.45); g.lineTo(Math.cos(a + 0.22) * r * 0.75, Math.sin(a + 0.22) * r * 0.75); }
        g.fill(); g.stroke();
        g.fillStyle = "#9fd6f5"; g.beginPath(); g.arc(0, 0, r * 0.82, 0, 7); g.fill(); g.stroke();
        g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.arc(-r * 0.3, -r * 0.3, r * 0.22, 0, 7); g.fill();
        g.restore();
      }
      function hazDraw(g){
        for(var i = 0; i < hz.length; i++){ var b = hz[i];
          if(b.type === "rail"){
            g.strokeStyle = "rgba(220,225,235,.7)"; g.lineWidth = 2 * k; g.setLineDash([4 * k, 3 * k]); g.beginPath(); g.moveTo(SX(b.ax), SY(b.ay)); g.lineTo(SX(b.bx), SY(b.by)); g.stroke(); g.setLineDash([]);
            g.fillStyle = "#c9ced8"; g.strokeStyle = "#5c6273"; [[b.ax, b.ay], [b.bx, b.by]].forEach(function(p){ g.beginPath(); g.arc(SX(p[0]), SY(p[1]), 4 * k, 0, 7); g.fill(); g.stroke(); });
            var p = ballPos(b); hedgehog(g, SX(p[0]), SY(p[1]), 11 * k);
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
            g.fillStyle = "#e5484d"; rr(g, rx - 5 * k, ry - 6 * k, 10 * k, 20 * k, 3 * k); g.fill();
            g.fillStyle = "#ffd54f"; g.fillRect(rx - 5 * k, ry, 10 * k, 3 * k);
            g.fillStyle = "#f2f2f2"; g.beginPath(); g.moveTo(rx - 5 * k, ry - 6 * k); g.lineTo(rx, ry - 16 * k); g.lineTo(rx + 5 * k, ry - 6 * k); g.closePath(); g.fill();
            g.fillStyle = "#b02a32"; g.beginPath(); g.moveTo(rx - 5 * k, ry + 14 * k); g.lineTo(rx - 10 * k, ry + 18 * k); g.lineTo(rx - 5 * k, ry + 8 * k); g.fill(); g.beginPath(); g.moveTo(rx + 5 * k, ry + 14 * k); g.lineTo(rx + 10 * k, ry + 18 * k); g.lineTo(rx + 5 * k, ry + 8 * k); g.fill();
          }
        }
      }
      function mandarin(g, x, y, r){
        g.fillStyle = "#f59a23"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.fillStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.35, r * 0.28, r * 0.16, -0.6, 0, 7); g.fill();
        g.fillStyle = "#5f9a5c"; g.beginPath(); g.ellipse(x + r * 0.35, y - r * 0.95, r * 0.4, r * 0.18, -0.5, 0, 7); g.fill();
      }
      function bird(g, b){
        var x, y, fl = 0;
        if(b.fly){ x = SX(b.x); y = SY(b.y); fl = Math.sin(t * 30); } else { x = SX(wx(b.w) + b.dx); y = SY(b.w.y1) - 9 * k; }
        g.save(); g.translate(x, y); g.scale(k * (b.vx < 0 ? -1 : 1), k);
        g.fillStyle = "#5d6470"; g.beginPath(); g.ellipse(0, 0, 7, 5.5, 0, 0, 7); g.fill();
        g.fillStyle = "#e5484d"; g.beginPath(); g.ellipse(2, 1.5, 4.5, 3.8, 0, 0, 7); g.fill();
        g.fillStyle = "#1e1e24"; g.beginPath(); g.arc(4, -3.5, 3.2, 0, 7); g.fill(); g.fillRect(-9, -1, 4, 2);
        g.fillStyle = "#3b4048"; g.beginPath(); g.moveTo(-3, -2); g.lineTo(3, -2); g.lineTo(-1, -2 - (b.fly ? 6 * fl : 1)); g.closePath(); g.fill();
        g.restore();
      }
      function santa(g){
        var x = SX(hero.x), y = SY(hero.y), f = hero.f, cling = !!hero.on && !dead;
        g.save(); g.translate(x, y); g.rotate(dead ? hero.rot : hero.flipA > 0 ? -f * (1 - hero.flipA) * 6.283 : (hero.on || hero.stand) ? 0 : f * 0.15); g.scale(f * k, k);
        g.fillStyle = "#b98a4e"; g.beginPath(); g.ellipse(-10, -3, 8, 11, -0.2, 0, 7); g.fill();
        g.fillStyle = "#8f6634"; g.beginPath(); g.ellipse(-7, -13, 3.5, 2.2, 0.3, 0, 7); g.fill();
        g.fillStyle = "#3a2c28"; if(cling || hero.stand){ rr(g, -8, 11, 7, 5, 2); g.fill(); rr(g, 1, 11, 7, 5, 2); g.fill(); } else { rr(g, -7, 10, 7, 5, 2); g.fill(); rr(g, 3, 7, 7, 5, 2); g.fill(); }
        g.fillStyle = "#c8323a"; g.beginPath(); g.moveTo(-6, -8); g.lineTo(6, -8); g.lineTo(9, 12); g.lineTo(-9, 12); g.closePath(); g.fill();
        g.fillStyle = SNOW; g.fillRect(-9, 9, 18, 3.5); g.fillRect(-1.3, -7, 3, 17);
        g.strokeStyle = "#b02a32"; g.lineWidth = 4.5; g.lineCap = "round";
        g.beginPath(); g.moveTo(-4, -5); if(cling) g.lineTo(-11, -11); else g.lineTo(-5, -15); g.stroke();
        g.beginPath(); g.moveTo(4, -5); if(cling) g.lineTo(10, 0); else g.lineTo(11, -10); g.stroke();
        g.fillStyle = "#e5484d"; g.beginPath(); if(cling){ g.arc(-12, -12, 2.8, 0, 7); g.arc(11, 1, 2.8, 0, 7); } else { g.arc(-5, -17, 2.8, 0, 7); g.arc(12, -11, 2.8, 0, 7); } g.fill();
        g.fillStyle = "#f3c9a8"; g.beginPath(); g.arc(1, -14, 5.6, 0, 7); g.fill();
        g.fillStyle = SNOW; g.beginPath(); g.moveTo(-5, -13); g.quadraticCurveTo(-4, -2, 2, 2); g.quadraticCurveTo(7, -3, 7, -13); g.quadraticCurveTo(1, -9, -5, -13); g.fill();
        g.beginPath(); g.ellipse(-0.3, -11, 3, 1.6, 0.2, 0, 7); g.ellipse(4.3, -11, 3, 1.6, -0.2, 0, 7); g.fill();
        g.fillStyle = "#e07a6a"; g.beginPath(); g.arc(3, -12.6, 1.6, 0, 7); g.fill();
        g.fillStyle = "#2a2230"; g.beginPath(); g.arc(3.8, -15.6, 0.9, 0, 7); g.arc(0.5, -15.6, 0.9, 0, 7); g.fill();
        g.fillStyle = "#c8323a"; g.beginPath(); g.arc(1, -18.3, 6, Math.PI, 0); g.fill();
        g.fillStyle = SNOW; rr(g, -6, -20, 14, 4, 2); g.fill();
        g.restore();
      }
      var TUT = { 1: ["Нажать —", "прыжок от стены", "点击——", "蹬墙跳"], 2: ["Зажать —", "высокий прыжок", "按住——", "跳得更高"],
                  3: ["Нажать в воздухе —", "сальто", "空中点击——", "空翻"], 4: ["Зажать в воздухе —", "высокое сальто", "空中按住——", "高空翻"] };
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
        destroy: function(){ endTut(); },
        _st: function(){ return { cause: cause, fogY: fogY, hero: hero, walls: walls, hz: hz, t: t, dead: dead, sim: sim, wx: wx, spikeAt: spikeAt, ballPos: ballPos, camY: camY, launchY: launchY, tele: tele }; }   // для проверки ботом
      };
      if(window.__advDbg) window.__advDbg.chimney = api;
      return api;
    }
  };
})();
