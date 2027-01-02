/* Адвент-игра «Поймай снежинки»: нажимайте на снежинки. Каждые 10 пойманных — новый уровень (быстрее, больше сразу).
   Жизни снимают только сосульки; пропущенная снежинка лишь обрывает серию (серия 10+ — очки ×2, 25+ — ×3).
   Разнообразие: снежинки залетают и сбоку, большая снежинка раскалывается на три, ледяной кристалл замедляет всё,
   с 3-го уровня — порывы ветра, на каждом 4-м уровне — метель (много снежинок, без сосулек). Золотая — +5.
   Сугроб: пропущенная снежинка ложится внизу там, где упала, — горки растут неровно (склон не круче COLMAX за столбик).
   Снежинка, коснувшаяся сугроба, тоже пропущена. Горка дошла до верха — «Засыпало!», конец игры (второй способ — сердечки).
   Новый уровень чуть подтапливает сугроб. Солнышко падает редко (сугроб выше трети, раз в 35 с) вмёрзшим в лёд:
   лёд разбить тремя нажатиями, пока не упало, — тогда все горки вдвое ниже. Лопата не падает с неба: её дают за серию 15/30/45…
   (не больше двух). Нажать на лопату в углу, потом на горку — срезается кусок именно там. */
(function(){
  window.ADVG = window.ADVG || {};
  var MAXP = 90;   // частиц не больше
  function S3(g, n, x, y, u, sx, sy){ return !!window.advArt && window.advArt(g, n, x, y, u, sx, sy); }   // рисунок из (adv/art.js); нет картинки — рисуем по-старому
  // узор берём из радиуса — у каждой снежинки свой и не меняется
  function flk3(g, n, x, y, r, rot){ g.save(); g.translate(x, y); g.rotate(rot); var ok = S3(g, "fl_" + n + Math.floor(r * 13.7) % 3, 0, 0, r * 1.05); g.restore(); return ok; }
  ADVG.snow = {
    title: { ru: "Поймай снежинки", zh: "接住雪花" },
    keys: { ru: "Мышкой — ловить снежинки, пробел — взять лопату.", zh: "用鼠标接雪花，空格键拿铁锹。" },
    hint: { ru: "Нажимайте на снежинки. Сосульки не трогайте — они отнимают жизнь. Сиреневая снежинка в круге — заморозка, всё замедляется. Пропущенные снежинки копятся в сугроб: дорастёт до верха — игра окончена. Солнышко во льду: разбейте лёд тремя нажатиями — сугроб осядет вдвое. За серию из 15 дают лопату: нажмите на неё, потом на горку.",
            zh: "点住雪花。别碰冰柱——碰到会扣一条命。圆圈里的紫色雪花能让一切变慢。漏掉的雪花会堆成雪堆：堆到顶部游戏就结束。冰里的小太阳：点三下敲碎冰，雪堆会融掉一半。连续接住15片会得到铁锹：先点铁锹，再点雪堆。" },
    lives: 3, score: true, home: true,
    create: function(c){
      var items = [], parts = [], caught = 0, level = 1, spawnT = 0, t = 0, wind = 0, windTarget = 0, windT = 0, label = 0, labelText = "";
      var streak = 0, slowT = 0, stormT = 0, melts = [];
      // сугроб: высота по столбикам шириной COL px (sn — насыпано, base — постоянный низ)
      var COL = 8, COLMAX = 22, sn = [], sunT = 0, sunCd = 0, shovel = null, shovels = 0, aim = false, buried = 0, warned = false, glint = [];
      for(i = 0; i < 14; i++) glint.push({ u: Math.random(), d: 2 + Math.random() * 8, ph: Math.random() * 6.28 });
      function ncol(){ return Math.ceil(c.W / COL) + 2; }
      function fitSn(){ var n = ncol(); if(sn.length === n) return; var old = sn, m = old.length; sn = [];
        for(var j = 0; j < n; j++) sn.push(m ? old[Math.min(m - 1, Math.round(j * (m - 1) / Math.max(1, n - 1)))] : 0); }
      function base(j){ var x = j * COL / Math.max(1, c.W); return 22 + Math.sin(x * 5.2 + 0.6) * 7 + Math.sin(x * 11 + 2) * 3; }
      function tot(j){ return base(j) + sn[j]; }
      function hAt(x){ fitSn(); var f = Math.max(0, Math.min(sn.length - 1.001, x / COL)), j = Math.floor(f), k = f - j; return tot(j) * (1 - k) + tot(j + 1) * k; }
      function topH(){ var m = 0; for(var j = 1; j < sn.length - 1; j++) m = Math.max(m, tot(j)); return m; }
      function peak(){ var b = 1; for(var j = 1; j < sn.length - 1; j++) if(tot(j) > tot(b)) b = j; return b; }
      // осыпание: склон между соседними столбиками не круче COLMAX
      function slump(){ for(var it = 0; it < 40; it++){ var moved = false;
        for(var j = 0; j < sn.length - 1; j++){ var d = tot(j) - tot(j + 1);
          if(d > COLMAX){ var e = (d - COLMAX) / 2; if(e > sn[j]) e = sn[j]; if(e > 0.01){ sn[j] -= e; sn[j + 1] += e; moved = true; } }
          else if(-d > COLMAX){ var e2 = (-d - COLMAX) / 2; if(e2 > sn[j + 1]) e2 = sn[j + 1]; if(e2 > 0.01){ sn[j + 1] -= e2; sn[j] += e2; moved = true; } } }
        if(!moved) break; } }
      function addSnow(x, amt, w){ fitSn(); for(var j = 0; j < sn.length; j++){ var d = (j * COL - x) / w; if(d > -3 && d < 3) sn[j] += amt * Math.exp(-d * d); } slump(); }
      function meltAll(k){ for(var j = 0; j < sn.length; j++) sn[j] *= k; }
      function dig(x){   // лопата: срезать кусок сугроба там, куда нажали (не больше 22 % высоты экрана)
        var D = c.H * 0.22, j0 = Math.round(x / COL), best = j0;
        for(var j = Math.max(1, j0 - 4); j <= Math.min(sn.length - 2, j0 + 4); j++) if(tot(j) > tot(best)) best = j;   // ближайшая вершина
        for(j = 0; j < sn.length; j++){ var d = (j - best) * COL / 34; if(d > -2 && d < 2){ var cut = Math.min(sn[j], D * Math.exp(-d * d * 1.5)); if(cut > 4 && j % 2 === 0) burst(j * COL, c.H - tot(j) + 4, c.col.dark ? "#e8f2ff" : "#cfe3f7", 2); sn[j] -= cut; } }
        slump(); shovel = { x: best * COL, y: c.H - tot(best), t: 0 }; }
      function shovelBtn(){ return { x: c.W - 34, y: 30, r: 24 }; }
      var bg = [];
      for(var i = 0; i < 26; i++) bg.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2, v: 0.02 + Math.random() * 0.03 });
      function lv(){ return level; }
      // первые два уровня — спокойная скорость, разгон с 3-го
      function speed(){ return 95 + Math.max(0, lv() - 2) * 15 + Math.random() * 25; }
      function size(){ return Math.max(20, 30 - (lv() - 1) * 1) + Math.random() * 6; }
      // чем выше сугроб, тем меньше места — снежинки идут чаще, чтобы на экране не пустело
      function free(){ fitSn(); var s = 0; for(var j = 0; j < sn.length; j++) s += tot(j); return Math.max(0, 1 - s / sn.length / c.H); }
      // снежинки крупные и медленные — держим не больше 3–7 сразу (метель +4, большой сугроб +1)
      function maxOn(){ return Math.min(7, 3 + Math.floor((lv() - 1) * 0.5)) + (stormT > 0 ? 4 : 0) + (free() < 0.6 ? 1 : 0); }
      function interval(){ return Math.max(0.4, 0.95 - (lv() - 1) * 0.06) * (stormT > 0 ? 0.45 : 1) * Math.max(0.7, Math.min(1, free() + 0.2)); }
      function mult(){ return streak >= 25 ? 3 : streak >= 10 ? 2 : 1; }
      function iceChance(){ return stormT > 0 ? 0 : Math.min(0.3, 0.08 + (lv() - 1) * 0.03); }
      // сосулька падает туда, где поблизости по высоте нет снежинок, — чтобы не накладывались
      function freeX(W){
        var bestX = W / 2, bestD = -1;
        for(var k = 0; k < 8; k++){ var x = 40 + Math.random() * Math.max(10, W - 80), d = 1e9;
          for(var j = 0; j < items.length; j++){ var o = items[j]; if(o.y < 260) d = Math.min(d, Math.abs(o.bx - x)); }
          if(d > bestD){ bestD = d; bestX = x; } if(d > 90) break; }
        return bestX;
      }
      function mk(kind, x, y, vx, r, vy){
        var o = { kind: kind, r: r, x: x, y: y, vy: vy, vx: vx || 0, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 1.6, sway: Math.random() * 6.28, sw: 8 + Math.random() * 12, bx: x, inside: !vx };
        items.push(o); return o;
      }
      function spawn(){
        var W = c.W, H = c.H, r = size(), kind = "flake", roll = Math.random(), th = topH() - 30;
        if(sunCd <= 0 && th > H * 0.33 && roll < 0.06 && !items.some(function(o){ return o.kind === "sun"; })){
          var su = mk("sun", 50 + Math.random() * (W - 100), -30, 0, 22, speed() * 0.7); su.hp = 3; su.sw = 40; sunCd = 35; return; }
        if(roll < iceChance()){ mk("ice", freeX(W), -34, 0, 16, speed() * 1.25); return; }
        roll = Math.random();
        if(lv() >= 3 && roll < 0.04) kind = "frost";
        else if(lv() >= 2 && roll < 0.12) kind = "big";
        else if(roll < 0.17) kind = "gold";
        var rr = kind === "big" ? r * 1.7 : kind === "frost" ? 24 : r, vy = kind === "gold" ? speed() * 1.15 : kind === "big" ? speed() * 0.8 : speed();
        // примерно треть снежинок залетает сбоку, наискосок
        if(kind !== "big" && Math.random() < 0.32){
          var left = Math.random() < 0.5, x = left ? -rr - 6 : W + rr + 6;
          mk(kind, x, H * (0.04 + Math.random() * 0.35), (left ? 1 : -1) * (70 + Math.random() * 60), rr, vy * 0.85);
        } else {
          // сосульки не накрывают: снежинку тоже ставим подальше от падающих сосулек
          var x2 = 30 + Math.random() * Math.max(10, W - 60);
          for(var k = 0; k < 5; k++){ var ok = true; for(var j = 0; j < items.length; j++){ var o = items[j]; if(o.kind === "ice" && o.y < 200 && Math.abs(o.bx - x2) < 70) ok = false; } if(ok) break; x2 = 30 + Math.random() * Math.max(10, W - 60); }
          mk(kind, x2, -30, 0, rr, vy);
        }
      }
      function burst(x, y, color, n){
        for(var i = 0; i < n && parts.length < MAXP; i++){
          var a = Math.random() * 6.28, s = 60 + Math.random() * 140;
          parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.3, max: 0.8, c: color, r: 1.5 + Math.random() * 2 });
        }
      }
      function flake(g, x, y, r, rot, col, lw){
        g.save(); g.translate(x, y); g.rotate(rot); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = "round";
        g.beginPath();
        for(var k = 0; k < 6; k++){
          var a = k * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a);
          g.moveTo(0, 0); g.lineTo(ca * r, sa * r);
          var bx = ca * r * 0.55, by = sa * r * 0.55, b = r * 0.28;
          var a1 = a + 0.75, a2 = a - 0.75;
          g.moveTo(bx, by); g.lineTo(bx + Math.cos(a1) * b, by + Math.sin(a1) * b);
          g.moveTo(bx, by); g.lineTo(bx + Math.cos(a2) * b, by + Math.sin(a2) * b);
        }
        g.stroke(); g.restore();
      }
      function icicle(g, x, y, col){
        if(S3(g, "icicle", x, y, 27)) return;
        g.save(); g.translate(x, y); g.scale(1.45, 1.45);
        g.fillStyle = c.col.dark ? "rgba(170,215,255,.25)" : "rgba(120,180,235,.22)";
        g.strokeStyle = c.col.dark ? "#9fd3ff" : "#4f9ad8"; g.lineWidth = 2; g.lineJoin = "round";
        g.beginPath(); g.moveTo(-9, -18); g.lineTo(9, -18); g.lineTo(5, -4); g.lineTo(2, 2); g.lineTo(0, 20); g.lineTo(-2, 2); g.lineTo(-5, -6); g.closePath();
        g.fill(); g.stroke();
        g.beginPath(); g.moveTo(-3, -14); g.lineTo(-1, -2); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1.5; g.stroke();
        g.restore();
      }
      function crystal(g, x, y, r, rot){   // заморозка: сиреневая снежинка в сияющем круге с искорками — не путать с синими сосульками
        var L = c.col.dark ? "#c9b3ff" : "#8a63e8";
        g.save(); g.translate(x, y);
        g.fillStyle = c.col.dark ? "rgba(180,150,255,.22)" : "rgba(160,120,240,.16)"; g.beginPath(); g.arc(0, 0, r + 10 + Math.sin(t * 5) * 3, 0, 6.29); g.fill();
        g.fillStyle = c.col.dark ? "rgba(255,255,255,.1)" : "#fff"; g.beginPath(); g.arc(0, 0, r + 3, 0, 6.29); g.fill();
        g.strokeStyle = L; g.lineWidth = 2; g.setLineDash([4, 5]); g.lineDashOffset = -t * 20; g.stroke(); g.setLineDash([]);
        for(var k = 0; k < 3; k++){ var a = t * 2.4 + k * 2.09, sx = Math.cos(a) * (r + 10), sy = Math.sin(a) * (r + 10), s2 = 4 + Math.sin(t * 7 + k) * 1.5;
          g.fillStyle = L; g.beginPath(); g.moveTo(sx, sy - s2); g.lineTo(sx + s2 * 0.3, sy - s2 * 0.3); g.lineTo(sx + s2, sy); g.lineTo(sx + s2 * 0.3, sy + s2 * 0.3);
          g.lineTo(sx, sy + s2); g.lineTo(sx - s2 * 0.3, sy + s2 * 0.3); g.lineTo(sx - s2, sy); g.lineTo(sx - s2 * 0.3, sy - s2 * 0.3); g.closePath(); g.fill(); }
        g.restore();
        if(!flk3(g, "f", x, y, r * 0.95, rot)) flake(g, x, y, r * 0.8, rot, L, 2.6);
      }
      function drawSun(g, x, y, r, rot){
        g.save(); g.translate(x, y);
        g.fillStyle = "rgba(255,190,40,.2)"; g.beginPath(); g.arc(0, 0, r + 9 + Math.sin(t * 5) * 2, 0, 6.29); g.fill();
        if(S3(g, "sun", 0, 0, r)){ g.restore(); return; }
        g.rotate(rot * 0.5); g.strokeStyle = "#f0a800"; g.lineWidth = 2.6; g.lineCap = "round"; g.beginPath();
        for(var k = 0; k < 8; k++){ var a = k * Math.PI / 4; g.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.stroke(); g.fillStyle = "#ffd54f"; g.beginPath(); g.arc(0, 0, r * 0.5, 0, 6.29); g.fill(); g.strokeStyle = "#f0a800"; g.lineWidth = 2; g.stroke();
        g.restore();
      }
      function drawShovel(g, x, y, ang, a, small){
        g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(ang); if(small) g.scale(0.75, 0.75);
        if(S3(g, "shovel", 0, 0, 21)){ g.restore(); g.globalAlpha = 1; return; }
        g.strokeStyle = "#8a5a35"; g.lineWidth = 3.5; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -20); g.lineTo(0, 4); g.stroke();
        g.beginPath(); g.moveTo(-6, -20); g.lineTo(6, -20); g.stroke();
        g.fillStyle = c.col.dark ? "#9fb6cf" : "#7b93ad"; g.strokeStyle = c.col.dark ? "#cfe0f2" : "#4f6680"; g.lineWidth = 1.8; g.lineJoin = "round";
        g.beginPath(); g.moveTo(-9, 3); g.lineTo(9, 3); g.lineTo(8, 16); g.quadraticCurveTo(0, 24, -8, 16); g.closePath(); g.fill(); g.stroke();
        g.restore(); g.globalAlpha = 1;
      }
      function iceBox(g, x, y, r, hp){   // лёд вокруг солнышка, трещин больше с каждым ударом
        g.save(); g.translate(x, y); var ice3 = S3(g, "ice", 0, 0, r * 1.05);
        if(!ice3){ g.fillStyle = c.col.dark ? "rgba(170,215,255,.35)" : "rgba(150,200,240,.45)"; g.strokeStyle = c.col.dark ? "#9fd3ff" : "#4f9ad8"; g.lineWidth = 2.2; g.lineJoin = "round";
        g.beginPath(); for(var k = 0; k < 6; k++){ var a = k * Math.PI / 3 + 0.5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-r * 0.5, -r * 0.55); g.lineTo(-r * 0.2, -r * 0.7); g.stroke(); }
        var cr = 3 - hp; g.strokeStyle = c.col.dark ? "#e8f4ff" : "#2f6fa8"; g.lineWidth = 1.5; g.beginPath();
        if(cr >= 1){ g.moveTo(-r * 0.9, -r * 0.1); g.lineTo(-r * 0.3, r * 0.05); g.lineTo(-r * 0.1, r * 0.5); g.moveTo(-r * 0.3, r * 0.05); g.lineTo(0, -r * 0.3); }
        if(cr >= 2){ g.moveTo(r * 0.85, r * 0.2); g.lineTo(r * 0.3, 0); g.lineTo(r * 0.1, -r * 0.8); g.moveTo(r * 0.3, 0); g.lineTo(r * 0.45, r * 0.7); }
        g.stroke(); g.restore();
      }
      function showLabel(txt){ labelText = txt; label = 1.4; }
      function miss(o){
        if(o.kind === "sun"){ burst(o.x, o.y, c.col.dark ? "#9fd3ff" : "#4f9ad8", 8); showLabel(c.t("Солнышко замёрзло", "小太阳冻住了")); return; }   // не успели — без наказания, но и без оттепели
        if(streak >= 5) showLabel(c.t("Серия прервалась", "连击中断")); streak = 0;
        var x = Math.max(0, Math.min(c.W, o.x)), k = o.kind === "big" ? 1.7 : o.kind === "gold" ? 0.7 : 1;
        addSnow(x, c.H * 0.04 * k, 16 + o.r * 0.4); melts.push({ x: x, t: 0 }); }
      var game = {
        reset: function(){ sn = []; fitSn(); sunT = 0; sunCd = 0; shovel = null; shovels = 0; aim = false; buried = 0; warned = false; items.length = 0; parts.length = 0; melts.length = 0; caught = 0; level = 1; spawnT = 0.2; t = 0; wind = 0; windTarget = 0; windT = 3; label = 0; streak = 0; slowT = 0; stormT = 0; },
        step: function(dt){
          var W = c.W, H = c.H; t += dt;
          if(slowT > 0) slowT -= dt; if(stormT > 0) stormT -= dt; if(sunCd > 0) sunCd -= dt;
          fitSn();
          if(sunT > 0){ var sd = Math.min(dt, sunT); sunT -= dt; meltAll(Math.pow(0.5, sd / 1.6)); }   // оттепель: все горки за 1,6 с становятся вдвое ниже
          if(shovel){ shovel.t += dt; if(shovel.t > 0.9) shovel = null; }
          if(buried > 0){ buried -= dt; if(buried <= 0) c.over(); return; }   // засыпало: дать увидеть надпись, потом конец
          var th = topH();
          if(th >= H - 4){ buried = 1.1; items.length = 0; showLabel(c.t("Засыпало!", "被雪埋住了！")); c.shake(); return; }
          if(th > H * 0.75 && !warned){ warned = true; showLabel(c.t("Сугроб почти до верха!", "雪堆快到顶了！")); }
          if(th < H * 0.6) warned = false;
          var sl = slowT > 0 ? 0.45 : 1;
          if(lv() >= 3){ windT -= dt; if(windT <= 0){ windT = 2 + Math.random() * 3; windTarget = (Math.random() < 0.35 ? 0 : (Math.random() < 0.5 ? -1 : 1)) * (30 + Math.min(70, (lv() - 3) * 10) + Math.random() * 30); } }
          else windTarget = 0;
          wind += (windTarget - wind) * Math.min(1, dt * 1.5);
          spawnT -= dt;
          var flakes = 0; for(var i = 0; i < items.length; i++) if(items[i].kind !== "ice" && items[i].kind !== "sun") flakes++;
          if(spawnT <= 0 && flakes < maxOn()){ spawn(); spawnT = interval() * (0.7 + Math.random() * 0.6); }
          for(i = items.length - 1; i >= 0; i--){
            var o = items[i];
            o.y += o.vy * dt * sl; o.rot += o.vr * dt; o.sway += dt * 1.6;
            if(o.kind !== "ice"){
              o.bx += (wind + o.vx) * dt * sl; o.vx *= Math.pow(0.6, dt);
              o.x = o.bx + (o.inside ? Math.sin(o.sway) * o.sw : 0);
              if(!o.inside && o.bx > 16 && o.bx < W - 16) o.inside = true;
              if(o.inside){ if(o.bx < 16) o.bx = 16; if(o.bx > W - 16) o.bx = W - 16; }
            }
            // долетела до сугроба (сосулька втыкается и пропадает)
            if(o.y + (o.kind === "ice" ? 26 : o.r * 0.35) >= H - hAt(o.x) || o.y - o.r > H){ items.splice(i, 1);
              if(o.kind === "ice") burst(o.x, o.y + 20, c.col.dark ? "#9fd3ff" : "#4f9ad8", 5); else miss(o); }
          }
          for(i = parts.length - 1; i >= 0; i--){ var p = parts[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; if(p.life <= 0) parts.splice(i, 1); }
          for(i = melts.length - 1; i >= 0; i--){ melts[i].t += dt; if(melts[i].t > 0.8) melts.splice(i, 1); }
          for(i = 0; i < bg.length; i++){ var b = bg[i]; b.y += b.v * dt; b.x += wind * dt / W * 0.3; if(b.y > 1) { b.y = 0; b.x = Math.random(); } if(b.x > 1) b.x -= 1; if(b.x < 0) b.x += 1; }
          if(label > 0) label -= dt;
        },
        // картинка на главной игры
        cover: function(g, w, h, tm){
          var dk = c.col.dark, sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, dk ? "#1d2748" : "#a9d3f7"); sky.addColorStop(1, dk ? "#34436e" : "#e6f3fd"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
          g.fillStyle = "rgba(255,255,255,.7)"; for(var i = 0; i < 26; i++){ var yy = ((i * 0.37 + tm * (0.03 + i % 4 * 0.012)) % 1) * h; g.beginPath(); g.arc((i * 0.618 % 1) * w, yy, 1 + i % 3 * 0.6, 0, 7); g.fill(); }
          var S = dk ? "#cfe0ff" : "#ffffff", sw = Math.sin(tm * 1.3) * 3;
          if(window.advArtOk && advArtOk("fl_n0")){ [[0.08, 0.95, 0.24], [0.2, 0.92, 0.17], [0.78, 0.95, 0.2], [0.94, 0.93, 0.27]].forEach(function(q){ S3(g, "firs", w * q[0], h * q[1], h * q[2]); });
            flk3(g, "n", w * 0.16, h * 0.4 + sw, h * 0.22, tm * 0.3); flk3(g, "g", w * 0.5, h * 0.38 - sw, h * 0.31, -tm * 0.25); flk3(g, "b", w * 0.33, h * 0.66 - sw, h * 0.15, tm * 0.5); flk3(g, "f", w * 0.67, h * 0.62 + sw, h * 0.16, tm * 0.4); S3(g, "icicle", w * 0.85, h * 0.38 + sw, h * 0.24); }
          else { flake(g, w * 0.16, h * 0.42 + sw, h * 0.2, tm * 0.3, S, 3.4); flake(g, w * 0.5, h * 0.36 - sw, h * 0.27, -tm * 0.25, "#ffc93d", 4.4); flake(g, w * 0.33, h * 0.7 - sw, h * 0.12, tm * 0.5, S, 2.4); flake(g, w * 0.68, h * 0.66 + sw, h * 0.13, tm * 0.4, S, 2.6);
          icicle(g, w * 0.85, h * 0.4 + sw, c.col.accent); }
          g.fillStyle = dk ? "#dfe7f6" : "#ffffff"; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.86); g.quadraticCurveTo(w * 0.22, h * 0.72, w * 0.48, h * 0.88); g.quadraticCurveTo(w * 0.76, h * 0.98, w, h * 0.8); g.lineTo(w, h); g.fill();
        },
        draw: function(g){
          var W = c.W, H = c.H, A = c.col.accent;
          if(window.advBg) advBg(g, "snow" + (c.col.dark ? 1 : 0), W, H, function(x, W, H){ return advWinter(x, W, H, c.col.dark, H * 0.97); });
          if(slowT > 0){ g.fillStyle = c.col.dark ? "rgba(170,140,255,.08)" : "rgba(160,120,240,.08)"; g.fillRect(0, 0, W, H); }
          g.fillStyle = c.col.dark ? "rgba(255,255,255,.3)" : "rgba(255,255,255,.75)";
          for(var i = 0; i < bg.length; i++){ var b = bg[i]; g.beginPath(); g.arc(b.x * W, b.y * H, b.r, 0, 6.29); g.fill(); }
          if(sunT > 0){ g.fillStyle = "rgba(255,190,60," + (0.12 * Math.min(1, sunT)) + ")"; g.fillRect(0, 0, W, H); }
          // сугроб: гладкий контур по столбикам
          fitSn();
          var th = topH(), danger = th > H * 0.75;
          g.beginPath(); g.moveTo(0, H); g.lineTo(0, H - tot(0));
          for(i = 1; i < sn.length - 1; i++){ var x1 = i * COL, xm = x1 + COL / 2; g.quadraticCurveTo(x1, H - tot(i), xm, H - (tot(i) + tot(i + 1)) / 2); }
          g.lineTo(W, H - hAt(W)); g.lineTo(W, H); g.closePath();
          var sg = g.createLinearGradient(0, H - th - 6, 0, H); sg.addColorStop(0, c.col.dark ? "#d5def2" : "#ffffff"); sg.addColorStop(0.35, c.col.dark ? "#a9b7da" : "#eaf2fc"); sg.addColorStop(1, c.col.dark ? "#6f7eac" : "#b9cfec");
          g.save(); g.shadowColor = c.col.dark ? "rgba(5,10,35,.5)" : "rgba(60,95,150,.4)"; g.shadowBlur = 16; g.shadowOffsetY = -3; g.fillStyle = sg; g.fill(); g.restore();
          g.lineWidth = danger ? 3 : 2.5; g.strokeStyle = danger ? "rgba(229,72,77," + (0.5 + 0.3 * Math.sin(t * 8)) + ")" : "rgba(255,255,255,.95)"; g.stroke();
          for(i = 0; i < glint.length; i++){ var gl = glint[i], gx = gl.u * W; g.globalAlpha = 0.35 + 0.35 * Math.sin(t * 2 + gl.ph);
            g.fillStyle = c.col.dark ? "#fff" : A; g.beginPath(); g.arc(gx, H - hAt(gx) + gl.d, 1.4, 0, 6.29); g.fill(); }
          g.globalAlpha = 1;
          if(danger){ g.globalAlpha = 0.25 + 0.2 * Math.sin(t * 8); g.fillStyle = "#e5484d"; g.fillRect(0, 0, W, 4); g.globalAlpha = 1; }
          // пропущенная снежинка плюхается в сугроб
          for(i = 0; i < melts.length; i++){ var m = melts[i]; g.globalAlpha = Math.max(0, 0.5 - m.t * 0.6); g.fillStyle = A; g.beginPath(); g.ellipse(m.x, H - hAt(m.x) + 2, 10 + m.t * 26, 3 + m.t * 4, 0, 0, 6.29); g.fill(); }
          g.globalAlpha = 1;
          if(shovel) drawShovel(g, shovel.x, shovel.y - 18 + Math.sin(shovel.t * 14) * 6, -0.6 + Math.sin(shovel.t * 14) * 0.5, Math.max(0, 1 - shovel.t / 0.9));
          if(Math.abs(wind) > 20){
            g.strokeStyle = c.col.soft; g.lineWidth = 2; g.lineCap = "round"; g.beginPath();
            for(i = 0; i < 4; i++){ var yy = H * (0.2 + i * 0.18), ph = ((t * wind * 0.6 + i * 137) % (W + 120) + W + 120) % (W + 120) - 60, len = Math.min(60, Math.abs(wind) * 0.6);
              g.moveTo(ph, yy); g.lineTo(ph - Math.sign(wind) * len, yy); }
            g.stroke();
          }
          for(i = 0; i < items.length; i++){
            var o = items[i];
            if(o.kind === "ice") icicle(g, o.x, o.y, A);
            else if(o.kind === "sun"){ drawSun(g, o.x, o.y, o.r, o.rot); iceBox(g, o.x, o.y, o.r + 8, o.hp); }
            else if(o.kind === "frost") crystal(g, o.x, o.y, o.r, o.rot);
            else if(o.kind === "gold"){
              g.fillStyle = "rgba(255,200,40,.18)"; g.beginPath(); g.arc(o.x, o.y, o.r + 8 + Math.sin(t * 6) * 2, 0, 6.29); g.fill();
              if(!flk3(g, "g", o.x, o.y, o.r * 1.12, o.rot)) flake(g, o.x, o.y, o.r, o.rot, c.col.dark ? "#ffd54f" : "#f0a800", 2.6);
              var sp = (t * 3) % 1; g.fillStyle = "#ffd54f";
              g.beginPath(); g.arc(o.x + Math.cos(t * 4) * (o.r + 6), o.y + Math.sin(t * 4) * (o.r + 6), 2 + sp * 1.5, 0, 6.29); g.fill();
            } else if(!flk3(g, o.kind === "big" ? "b" : "n", o.x, o.y, o.r * 1.12, o.rot)){
              g.fillStyle = c.col.dark ? "rgba(255,255,255,.06)" : "rgba(255,255,255,.6)";
              g.beginPath(); g.arc(o.x, o.y, o.r + 3, 0, 6.29); g.fill();
              flake(g, o.x, o.y, o.r, o.rot, A, Math.max(1.8, o.r / (o.kind === "big" ? 7 : 10)));
              if(o.kind === "big") flake(g, o.x, o.y, o.r * 0.45, -o.rot * 1.5, A, 1.6);
            }
          }
          for(i = 0; i < parts.length; i++){ var p = parts[i]; g.globalAlpha = Math.max(0, p.life / p.max); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.29); g.fill(); }
          g.globalAlpha = 1;
          // серия и множитель — в левом верхнем углу
          if(streak >= 3){ g.font = c.font(15, 800); g.textAlign = "left"; g.textBaseline = "top"; g.fillStyle = c.col.muted;
            g.fillText(c.t("серия ", "连击 ") + streak, 14, 12);
            if(mult() > 1){ g.fillStyle = A; g.font = c.font(22, 800); g.fillText("×" + mult(), 14, 32); } }
          if(slowT > 0){ g.fillStyle = c.col.dark ? "#c9b3ff" : "#8a63e8"; g.fillRect(W / 2 - 50, 14, 100 * Math.max(0, slowT / 4), 4); }
          // лопаты в запасе — кнопка в правом верхнем углу
          if(shovels > 0){ var sb = shovelBtn();
            g.fillStyle = aim ? A : (c.col.dark ? "rgba(255,255,255,.1)" : c.col.card); g.beginPath(); g.arc(sb.x, sb.y, sb.r, 0, 6.29); g.fill();
            g.lineWidth = 2; g.strokeStyle = aim ? A : c.col.line; g.stroke();
            drawShovel(g, sb.x, sb.y + 1, 0.5, 1, true);
            if(shovels > 1){ g.font = c.font(13, 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = A; g.fillText("×2", sb.x - sb.r - 10, sb.y); }
            if(aim){ g.font = c.font(15, 800); g.textAlign = "center"; g.textBaseline = "top"; g.fillStyle = A; g.fillText(c.t("Нажмите на горку", "点一下雪堆"), W / 2, 40); } }
          if(label > 0){
            var a = Math.min(1, label * 2); g.globalAlpha = a;
            g.font = c.font(30, 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = A;
            g.fillText(labelText, W / 2, H * 0.38 - (1.4 - label) * 14);
            g.globalAlpha = 1;
          }
          g.textAlign = "start"; g.textBaseline = "alphabetic";
        },
        key: function(e){ if(e.key === " " && !e.repeat && shovels > 0){ aim = !aim; e.preventDefault && e.preventDefault(); } },   // пробел — взять/убрать лопату
        _level: function(n){ level = n; caught = (n - 1) * 10; },   // для проверки
        _bonus: function(){ shovels = 2; var su = mk("sun", c.W / 2, 160, 0, 22, 20); su.hp = 3; su.sw = 40; mk("frost", c.W * 0.25, 300, 0, 24, 20); mk("ice", c.W * 0.75, 300, 0, 16, 20); },   // для проверки
        _snow: function(x, k){ addSnow(x, c.H * 0.06 * (k || 1), 20); },
        down: function(p){
          if(shovels > 0){ var sb = shovelBtn(), bx = p.x - sb.x, by = p.y - sb.y;
            if(bx * bx + by * by < (sb.r + 8) * (sb.r + 8)){ aim = !aim; return; } }
          if(aim && p.y > c.H - hAt(p.x) - 50){ aim = false; shovels--; dig(p.x); showLabel(c.t("Расчистили!", "铲平了！")); return; }
          // сначала снежинки (с запасом по радиусу), сосулька — только при точном попадании и если рядом нет снежинки
          var best = -1, bd = 1e9, ice = -1, id = 1e9;
          for(var i = 0; i < items.length; i++){
            var o = items[i], dx = p.x - o.x, dy = p.y - o.y, d = dx * dx + dy * dy;
            if(o.kind === "ice"){ var ix = dx / 1.45, iy = dy / 1.45; if(Math.abs(ix) < 10 && iy > -19 && iy < 18 && d < id){ id = d; ice = i; } continue; }
            var rr = Math.max(38, o.r + 18); if(d < rr * rr && d < bd){ bd = d; best = i; }   // попасть пальцем: зона нажатия заметно больше рисунка
          }
          if(best < 0 && ice < 0) return;
          if(best < 0){ var oi = items[ice]; items.splice(ice, 1); burst(oi.x, oi.y, c.col.dark ? "#9fd3ff" : "#4f9ad8", 10); streak = 0; c.hurt(); return; }
          var o2 = items[best];
          if(o2.kind === "sun"){   // лёд вокруг солнышка: три удара
            o2.hp--; burst(o2.x, o2.y, c.col.dark ? "#9fd3ff" : "#4f9ad8", 8); o2.y -= 14; if(navigator.vibrate) try{ navigator.vibrate(15); }catch(e){}
            if(o2.hp > 0) return;
            items.splice(best, 1); c.add(3); sunT = 1.6; burst(o2.x, o2.y, "#ffc107", 24); showLabel(c.t("Оттепель!", "融雪了！")); return; }
          items.splice(best, 1);
          streak++;
          if(o2.kind === "gold"){ c.add(5 * mult()); burst(o2.x, o2.y, "#ffc107", 18); }
          else if(o2.kind === "frost"){ c.add(mult()); slowT = 4; burst(o2.x, o2.y, c.col.dark ? "#c9b3ff" : "#8a63e8", 18); showLabel(c.t("Заморозка!", "冻住了！")); }
          else if(o2.kind === "big"){ c.add(mult()); burst(o2.x, o2.y, c.col.accent, 14);
            for(var k = -1; k <= 1; k++){ var f = mk("flake", o2.x + k * 8, o2.y, k * 110, Math.max(13, o2.r * 0.5), 70 + Math.random() * 30); f.inside = true; } }
          else { c.add(mult()); burst(o2.x, o2.y, c.col.accent, 10); }
          if(streak % 15 === 0){ if(shovels < 2){ shovels++; showLabel(c.t("Лопата!", "铁锹！")); } }   // лопату надо заработать серией
          else if(streak === 10 || streak === 25) showLabel("×" + mult());
          caught++;
          var nl = 1 + Math.floor(caught / 10);
          if(nl > level){ level = nl; meltAll(0.93);
            if(level % 4 === 0){ stormT = 6; showLabel(c.t("Метель!", "暴风雪！")); }
            else showLabel(c.t("Уровень " + level, "第" + level + "关")); }
        }
      };
      return game;
    }
  };
})();
