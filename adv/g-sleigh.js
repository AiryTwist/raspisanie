/* Адвент-игра «Олень в санях»: бесконечный бег. Нажатие — прыжок (дольше держишь — выше).
   Внизу сугробы, ёлочки, снеговики; сверху вороны на двух высотах. За санями сыплются подарки.
   Мир считается в своих единицах (wu) и масштабируется в u CSS-пикселей. */
(function(){
  var G = 1800, V0 = 520, HOLD_G = 0.45, HOLD_MAX = 0.22, CUT_V = 280;
  var SP0 = 340, SP_ACC = 6, SP_MAX = 680;
  // хитбоксы игрока относительно X0 (зад саней) и земли; y вверх
  var HB = [{x0:8, x1:34, y0:3, y1:17}, {x0:58, x1:84, y0:8, y1:40}];
  var SPAN = 76;   // от зада саней до морды
  function lerp(a, b, t){ return a + (b - a) * t; }
  function mix(c1, c2, t){   // '#rrggbb'
    var a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
    var r = Math.round(lerp(a >> 16, b >> 16, t)), g = Math.round(lerp(a >> 8 & 255, b >> 8 & 255, t)), bl = Math.round(lerp(a & 255, b & 255, t));
    return "rgb(" + r + "," + g + "," + bl + ")";
  }
  // сколько времени игрок держится выше высоты h при простом (неудержанном) прыжке
  function clearTime(h){ var d = V0 * V0 - 2 * G * h; return d > 0 ? 2 * Math.sqrt(d) / G : 0; }

  ADVG.sleigh = {
    title: {ru: "Олень в санях", zh: "驯鹿雪橇"},
    hint: {ru: "Нажимайте, чтобы прыгать через сугробы, ёлочки и снеговиков. Держите дольше — прыжок выше. Берегитесь ворон!", zh: "点击屏幕跳过雪堆、小松树和雪人。按得越久跳得越高。小心乌鸦！"},
    lives: 0, score: true,
    create: function(ctx){
      var u = 1, VW = 380, VH = 600, gy = 420, X0 = 70;
      var py, vy, onGround, holding, holdT, buffer, speed, dist, obs, gifts, giftT, nextGap, t, dead, deadT, hills, flakes;
      function layout(){
        u = Math.max(0.6, Math.min(2.4, Math.min(ctx.W / 300, ctx.H / 300)));
        VW = ctx.W / u; VH = ctx.H / u; gy = Math.round(VH * 0.7); X0 = Math.max(46, VW * 0.2);
        if(!flakes || !flakes.length){ flakes = []; for(var i = 0; i < 34; i++) flakes.push({x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2, s: 12 + Math.random() * 22, w: Math.random() * 6}); }
      }
      function reset(){
        layout(); py = 0; vy = 0; onGround = true; holding = false; holdT = 0; buffer = 0;
        speed = SP0; dist = 0; obs = []; gifts = []; giftT = 0.4; nextGap = VW * 0.9; t = 0; dead = false; deadT = 0; hills = [0, 0];
      }
      function jump(){
        if(dead) return;
        if(onGround){ vy = V0; onGround = false; holding = true; holdT = 0; }
        else buffer = 0.12;
      }
      function release(){ holding = false; if(!onGround && vy > CUT_V) vy = CUT_V; }

      // ---------- препятствия
      function spawn(){
        var x = VW + 40, sc = ctx.getScore(), r = Math.random();
        var crowOK = sc > 250, crowP = Math.min(0.38, 0.18 + sc / 4000);
        if(crowOK && r < crowP){
          var high = Math.random() < 0.5;
          obs.push({k: "crow", x: x, w: 30, h: 16, y: high ? 66 : 26, ph: Math.random() * 6, extra: 50 + Math.random() * 40});
          return 30;
        }
        var maxW = speed * clearTime(30) * 0.85 - SPAN;     // что ещё перепрыгивается на текущей скорости
        var kind = Math.random(), o;
        if(kind < 0.38){ var w = Math.min(28 + Math.random() * 34, Math.max(26, maxW)); o = {k: "drift", x: x, w: w, h: 16 + Math.random() * 8}; }
        else if(kind < 0.72){ var th = 32 + Math.random() * 14; o = {k: "tree", x: x, w: th * 0.62, h: th}; }
        else o = {k: "man", x: x, w: 26, h: 46};
        obs.push(o);
        var total = o.w;
        // иногда два подряд — только если вместе всё ещё перепрыгиваются
        if(sc > 120 && Math.random() < 0.28){
          var h2 = 18 + Math.random() * 10, w2 = 22 + Math.random() * 10, gap = 6 + Math.random() * 10;
          var hmax = Math.max(o.h, h2), ok = speed * clearTime(hmax + 4) * 0.82 - SPAN;
          if(o.w + gap + w2 <= ok){ obs.push({k: Math.random() < 0.5 ? "drift" : "tree", x: x + o.w + gap, w: w2, h: h2 < 24 ? h2 : h2 * 1.3}); total = o.w + gap + w2; }
        }
        return total;
      }
      function hitbox(o){
        if(o.k === "crow") return {x0: o.x + 5, x1: o.x + o.w - 5, y0: o.y - o.h / 2 + 3, y1: o.y + o.h / 2 - 3};
        if(o.k === "drift") return {x0: o.x + o.w * 0.18, x1: o.x + o.w * 0.82, y0: 0, y1: o.h * 0.75};
        if(o.k === "tree") return {x0: o.x + o.w * 0.25, x1: o.x + o.w * 0.75, y0: 0, y1: o.h * 0.85};
        return {x0: o.x + 5, x1: o.x + o.w - 5, y0: 0, y1: o.h - 6};
      }

      function step(dt){
        t += dt;
        if(dead){ deadT += dt; return; }
        speed = Math.min(SP_MAX, speed + SP_ACC * dt);
        var dx = speed * dt; dist += dx;
        ctx.score(Math.floor(dist / 12));
        hills[0] = (hills[0] + dx * 0.15) % 100000; hills[1] = (hills[1] + dx * 0.35) % 100000;
        // физика прыжка
        if(!onGround){
          var gg = G;
          if(holding && vy > 0 && holdT < HOLD_MAX){ gg = G * HOLD_G; holdT += dt; }
          vy -= gg * dt; py += vy * dt;
          if(py <= 0){ py = 0; vy = 0; onGround = true; if(buffer > 0){ buffer = 0; vy = V0; onGround = false; holdT = 0; } }
        }
        if(buffer > 0) buffer -= dt;
        // препятствия
        for(var i = 0; i < obs.length; i++){ var o = obs[i]; o.x -= dx + (o.k === "crow" ? o.extra * dt : 0); if(o.ph != null) o.ph += dt * 11; }
        while(obs.length && obs[0].x + obs[0].w < -60) obs.shift();
        nextGap -= dx;
        if(nextGap <= 0){
          var w = spawn();
          nextGap = w + speed * (0.62 + Math.random() * 0.9) + 50;
        }
        // подарки с саней
        giftT -= dt;
        if(giftT <= 0){ giftT = 0.5 + Math.random() * 0.6;
          gifts.push({x: X0 + 12, y: py + 24, vx: -25 - Math.random() * 35, vy: 170 + Math.random() * 90, c: Math.floor(Math.random() * 4), b: 0, a: 1, rot: 0, vr: (Math.random() - 0.5) * 6}); }
        for(var j = gifts.length - 1; j >= 0; j--){ var gf = gifts[j];
          gf.vy -= G * 0.45 * dt; gf.x += (gf.vx - (gf.b ? speed * 0.55 : 0)) * dt; gf.y += gf.vy * dt; gf.rot += gf.vr * dt;
          if(gf.y <= 3){ gf.y = 3; if(!gf.b){ gf.b = 1; gf.vy = -gf.vy * 0.38; gf.vr *= 0.5; } else { gf.vy = 0; gf.vr = 0; } }
          if(gf.b) gf.a -= dt * 1.3;
          if(gf.a <= 0 || gf.x < -20) gifts.splice(j, 1); }
        // столкновения
        for(var k = 0; k < obs.length; k++){ var hb = hitbox(obs[k]);
          for(var m = 0; m < HB.length; m++){ var p = HB[m];
            if(X0 + p.x1 > hb.x0 && X0 + p.x0 < hb.x1 && py + p.y1 > hb.y0 && py + p.y0 < hb.y1){ dead = true; deadT = 0; vy = 0; ctx.shake(); ctx.over(); return; } } }
      }

      // ---------- рисование
      var C = {};
      function palette(){
        var d = ctx.col.dark, ev = Math.min(1, ctx.getScore() / 2500);
        C.skyTop = d ? mix("#141a30", "#120d22", ev) : mix("#d6e8fb", "#b7b0e4", ev);
        C.skyBot = d ? mix("#232a46", "#2c2142", ev) : mix("#f3f8fd", "#f8ddd2", ev);
        C.hill1 = d ? "#1c2238" : "#e4edf8"; C.forest = d ? "#1a2a2e" : "#cfdde9"; C.hill2 = d ? "#262e48" : "#eef4fb";
        C.snow = d ? "#36405a" : "#ffffff"; C.snowEdge = d ? "#46516e" : "#dbe6f2"; C.shade = d ? "#2b3349" : "#e3ecf6";
        C.deer = d ? "#b07e58" : "#9a6a46"; C.deerD = d ? "#8c6142" : "#7a5235"; C.belly = d ? "#d2ab88" : "#d9b897"; C.antler = d ? "#d8bb98" : "#b98d63";
        C.tree = d ? "#2f7a4c" : "#3f8f5a"; C.trunk = "#7a5235";
        C.man = d ? "#dfe7f2" : "#ffffff"; C.manEdge = d ? "#8a97ad" : "#c9d6e6";
        C.crow = d ? "#0d0d14" : "#2a2a33"; C.beak = "#f0a33a";
        C.flake = d ? "rgba(255,255,255,.55)" : "rgba(150,180,215,.6)";
        C.gifts = [ctx.col.accent, "#e5484d", "#1f9d55", "#f2b134"];
      }
      function hillPath(g, off, base, amp, per){
        g.beginPath(); g.moveTo(0, VH);
        for(var x = 0; x <= VW + 20; x += 12){ var w = (x + off) / per; g.lineTo(x, base - amp * (0.6 * Math.sin(w) + 0.4 * Math.sin(w * 2.3 + 1))); }
        g.lineTo(VW + 20, VH); g.closePath(); g.fill();
      }
      function Y(y){ return gy - y; }
      function drawDeer(g, x, by, ph){
        var leg = Math.sin(ph) * (onGround && !dead ? 1 : 0.25), air = !onGround;
        // упряжь
        g.strokeStyle = ctx.col.accent; g.lineWidth = 2.2; g.lineCap = "round";
        g.beginPath(); g.moveTo(x + 36, Y(by + 15)); g.quadraticCurveTo(x + 48, Y(by + 18), x + 58, Y(by + 27)); g.stroke();
        // ноги
        g.strokeStyle = C.deerD; g.lineWidth = 3.4;
        var legs = [[57, 1], [62, -1], [74, -1], [79, 1]];
        for(var i = 0; i < 4; i++){ var lx = x + legs[i][0], s = leg * legs[i][1];
          var fx = air ? lx + (i < 2 ? -6 : 6) : lx + s * 6, fy = air ? by + 8 : by + Math.max(0, -s) * 3;
          g.beginPath(); g.moveTo(lx, Y(by + 24)); g.quadraticCurveTo(lx + s * 3, Y(by + 13), fx, Y(fy)); g.stroke(); }
        // хвост
        g.fillStyle = C.belly; g.beginPath(); g.ellipse(x + 51, Y(by + 33), 3.5, 2.5, -0.5, 0, 7); g.fill();
        // туловище
        g.fillStyle = C.deer; g.beginPath(); g.ellipse(x + 68, Y(by + 30), 17, 9.5, 0, 0, 7); g.fill();
        g.fillStyle = C.belly; g.beginPath(); g.ellipse(x + 68, Y(by + 25), 12, 3.6, 0, 0, 7); g.fill();
        // шея и голова
        g.fillStyle = C.deer; g.beginPath(); g.moveTo(x + 76, Y(by + 36)); g.lineTo(x + 84, Y(by + 47)); g.lineTo(x + 90, Y(by + 43)); g.lineTo(x + 84, Y(by + 31)); g.closePath(); g.fill();
        g.beginPath(); g.ellipse(x + 89, Y(by + 46), 7, 5, -0.25, 0, 7); g.fill();
        g.beginPath(); g.ellipse(x + 95, Y(by + 44), 3.8, 3, -0.2, 0, 7); g.fill();
        g.fillStyle = C.deerD; g.beginPath(); g.arc(x + 98, Y(by + 44.5), 1.6, 0, 7); g.fill();          // нос
        g.fillStyle = "#1c1c1e"; g.beginPath(); g.arc(x + 89.5, Y(by + 48), 1.2, 0, 7); g.fill();      // глаз
        g.fillStyle = C.deerD; g.beginPath(); g.ellipse(x + 84, Y(by + 51), 3.2, 1.6, 0.6, 0, 7); g.fill(); // ухо
        // рога
        g.strokeStyle = C.antler; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x + 87, Y(by + 50)); g.lineTo(x + 84, Y(by + 62)); g.moveTo(x + 85.5, Y(by + 56)); g.lineTo(x + 80, Y(by + 60));
        g.moveTo(x + 84.6, Y(by + 60)); g.lineTo(x + 88, Y(by + 65)); g.moveTo(x + 90, Y(by + 50)); g.lineTo(x + 92, Y(by + 60)); g.moveTo(x + 91, Y(by + 55)); g.lineTo(x + 96, Y(by + 58)); g.stroke();
        // шарф
        g.strokeStyle = ctx.col.accent; g.lineWidth = 3.2;
        g.beginPath(); g.moveTo(x + 79, Y(by + 37)); g.lineTo(x + 86, Y(by + 34)); g.stroke();
        g.lineWidth = 2.4; var fl = Math.sin(t * 9) * 2;
        g.beginPath(); g.moveTo(x + 80, Y(by + 37)); g.quadraticCurveTo(x + 74, Y(by + 37 + fl), x + 70, Y(by + 39 + fl)); g.stroke();
      }
      function drawSleigh(g, x, by){
        // полозья
        g.strokeStyle = ctx.col.dark ? "#c8cfdc" : "#6e6e73"; g.lineWidth = 2; g.lineCap = "round";
        g.beginPath(); g.moveTo(x + 2, Y(by + 2)); g.lineTo(x + 36, Y(by + 2)); g.quadraticCurveTo(x + 44, Y(by + 2), x + 43, Y(by + 8)); g.quadraticCurveTo(x + 42, Y(by + 12), x + 38, Y(by + 10)); g.stroke();
        g.beginPath(); g.moveTo(x + 10, Y(by + 2)); g.lineTo(x + 10, Y(by + 7)); g.moveTo(x + 30, Y(by + 2)); g.lineTo(x + 30, Y(by + 7)); g.stroke();
        // мешок с подарками
        g.fillStyle = "#e5484d"; g.fillRect(x + 7, Y(by + 27), 9, 9);
        g.fillStyle = "#f2b134"; g.fillRect(x + 14, Y(by + 30), 10, 12);
        g.fillStyle = "#fff"; g.fillRect(x + 18, Y(by + 30), 2, 12); g.fillRect(x + 7, Y(by + 23), 9, 1.6);
        // корпус
        g.fillStyle = ctx.col.accent; g.beginPath();
        g.moveTo(x + 2, Y(by + 22)); g.quadraticCurveTo(x + 1, Y(by + 7), x + 8, Y(by + 7)); g.lineTo(x + 32, Y(by + 7));
        g.quadraticCurveTo(x + 40, Y(by + 8), x + 39, Y(by + 17)); g.lineTo(x + 26, Y(by + 17)); g.quadraticCurveTo(x + 20, Y(by + 17), x + 18, Y(by + 22)); g.closePath(); g.fill();
        g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + 6, Y(by + 11)); g.lineTo(x + 33, Y(by + 11)); g.stroke();
      }
      function drawGift(g, gf){
        g.save(); g.globalAlpha = Math.max(0, gf.a); g.translate(gf.x, Y(gf.y + 3.5)); g.rotate(gf.rot);
        g.fillStyle = C.gifts[gf.c]; g.fillRect(-4, -4, 8, 8); g.fillStyle = "#fff"; g.fillRect(-0.9, -4, 1.8, 8); g.fillRect(-4, -0.9, 8, 1.8);
        g.restore();
      }
      function drawDrift(g, o){
        g.fillStyle = C.shade; g.beginPath(); g.ellipse(o.x + o.w / 2, Y(1), o.w / 2 + 3, 3, 0, 0, 7); g.fill();
        g.fillStyle = C.man; g.strokeStyle = C.snowEdge; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(o.x, Y(0));
        g.bezierCurveTo(o.x + o.w * 0.08, Y(o.h * 0.9), o.x + o.w * 0.35, Y(o.h * 1.15), o.x + o.w * 0.55, Y(o.h * 0.95));
        g.bezierCurveTo(o.x + o.w * 0.7, Y(o.h * 1.05), o.x + o.w * 0.95, Y(o.h * 0.7), o.x + o.w, Y(0)); g.closePath(); g.fill(); g.stroke();
      }
      function drawTree(g, o){
        var cx = o.x + o.w / 2;
        g.fillStyle = C.trunk; g.fillRect(cx - 2.5, Y(7), 5, 7);
        for(var i = 0; i < 3; i++){ var b = 5 + i * o.h * 0.25, top = b + o.h * 0.42, hw = o.w / 2 * (1 - i * 0.22);
          g.fillStyle = C.tree; g.beginPath(); g.moveTo(cx - hw, Y(b)); g.lineTo(cx, Y(top)); g.lineTo(cx + hw, Y(b)); g.closePath(); g.fill();
          g.fillStyle = C.man; g.beginPath(); g.moveTo(cx - hw * 0.45, Y(top - (top - b) * 0.45)); g.lineTo(cx, Y(top)); g.lineTo(cx + hw * 0.45, Y(top - (top - b) * 0.45)); g.closePath(); g.fill(); }
      }
      function drawMan(g, o){
        var cx = o.x + o.w / 2;
        g.fillStyle = C.man; g.strokeStyle = C.manEdge; g.lineWidth = 1.4;
        [[11, 11], [28.5, 8], [41.5, 6]].forEach(function(c){ g.beginPath(); g.arc(cx, Y(c[0]), c[1], 0, 7); g.fill(); g.stroke(); });
        g.fillStyle = "#1c1c1e"; g.beginPath(); g.arc(cx - 3.5, Y(43), 1.1, 0, 7); g.arc(cx + 1.5, Y(43), 1.1, 0, 7); g.fill();
        g.fillStyle = "#f08a24"; g.beginPath(); g.moveTo(cx - 2, Y(42)); g.lineTo(cx - 10, Y(41)); g.lineTo(cx - 2, Y(40)); g.closePath(); g.fill();
        g.fillStyle = ctx.col.accent; g.fillRect(cx - 7, Y(37.5), 14, 3.2); g.fillRect(cx + 2, Y(37.5), 3.2, 9);
        g.strokeStyle = C.trunk; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx - 7, Y(30)); g.lineTo(cx - 15, Y(36)); g.moveTo(cx + 7, Y(30)); g.lineTo(cx + 15, Y(35)); g.stroke();
      }
      function drawCrow(g, o){
        var cx = o.x + o.w / 2, cy = Y(o.y), f = Math.sin(o.ph);
        g.fillStyle = C.crow;
        g.beginPath(); g.ellipse(cx, cy, 11, 5.5, 0, 0, 7); g.fill();
        g.beginPath(); g.arc(cx - 10, cy - 2.5, 4.4, 0, 7); g.fill();
        g.beginPath(); g.moveTo(cx + 9, cy - 1); g.lineTo(cx + 17, cy - 4); g.lineTo(cx + 17, cy + 3); g.closePath(); g.fill();
        g.fillStyle = C.beak; g.beginPath(); g.moveTo(cx - 14, cy - 3.5); g.lineTo(cx - 19, cy - 1.5); g.lineTo(cx - 14, cy - 0.5); g.closePath(); g.fill();
        g.fillStyle = "#fff"; g.beginPath(); g.arc(cx - 11, cy - 3.5, 1, 0, 7); g.fill();
        g.fillStyle = C.crow; g.beginPath(); g.moveTo(cx - 4, cy - 1); g.quadraticCurveTo(cx + 2, cy - 4 - f * 11, cx + 8, cy - 1 - f * 13); g.lineTo(cx + 5, cy); g.closePath(); g.fill();
      }

      function draw(g){
        palette();
        g.save(); g.scale(u, u);
        var sky = g.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, C.skyTop); sky.addColorStop(1, C.skyBot);
        g.fillStyle = sky; g.fillRect(0, 0, VW + 1, gy + 1);
        // звёзды вечером / в тёмной теме
        var ev = Math.min(1, ctx.getScore() / 2500), star = ctx.col.dark ? 0.8 : Math.max(0, ev - 0.55) * 1.6;
        if(star > 0){ g.fillStyle = "rgba(255,255,255," + (star * 0.8).toFixed(2) + ")";
          for(var s = 0; s < 26; s++){ var sx = (s * 97.3 % 1) * VW, sx2 = ((s * 0.618 + 0.13) % 1) * VW, syy = ((s * 0.371 + 0.07) % 1) * gy * 0.6; g.fillRect(sx2, syy, 1.4, 1.4); } }
        var mx = VW * 0.78, my = gy * 0.28;
        g.fillStyle = ctx.col.dark || ev > 0.6 ? "rgba(241,236,210,.9)" : "rgba(255,236,170,.75)"; g.beginPath(); g.arc(mx, my, 16, 0, 7); g.fill();
        if(ctx.col.dark || ev > 0.6){ g.fillStyle = C.skyTop; g.beginPath(); g.arc(mx + 7, my - 4, 13, 0, 7); g.fill(); }
        g.fillStyle = C.forest; var fo = hills[0] % 34;
        for(var fx0 = -fo; fx0 < VW + 34; fx0 += 34){ var wx = (fx0 + hills[0]) / 90, fh = 14 + ((Math.round((fx0 + hills[0]) / 34) * 7919) % 9 + 9) % 9;
          var fbase = gy - 36 - 18 * (0.6 * Math.sin(wx) + 0.4 * Math.sin(wx * 2.3 + 1)) + 3;
          g.beginPath(); g.moveTo(fx0 - 6, fbase); g.lineTo(fx0, fbase - fh); g.lineTo(fx0 + 6, fbase); g.closePath(); g.fill(); }
        g.fillStyle = C.hill1; hillPath(g, hills[0], gy - 36, 18, 90);
        g.fillStyle = C.hill2; hillPath(g, hills[1] + 400, gy - 12, 10, 55);
        // земля
        g.fillStyle = C.snow; g.fillRect(0, gy, VW + 1, VH - gy + 1);
        g.strokeStyle = C.snowEdge; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, gy + 0.5); g.lineTo(VW + 1, gy + 0.5); g.stroke();
        g.fillStyle = C.shade; var off = dist % 46;
        for(var x = -off; x < VW + 46; x += 46){ g.fillRect(x, gy + 9, 14, 2); g.fillRect(x + 23, gy + 20, 8, 2); }
        // след от полозьев
        // препятствия
        for(var i = 0; i < obs.length; i++){ var o = obs[i]; if(o.k === "drift") drawDrift(g, o); else if(o.k === "tree") drawTree(g, o); else if(o.k === "man") drawMan(g, o); }
        for(var j = 0; j < gifts.length; j++) drawGift(g, gifts[j]);
        // тень игрока
        g.fillStyle = C.shade; g.beginPath(); g.ellipse(X0 + 48, gy + 2, 44 * Math.max(0.4, 1 - py / 160), 3, 0, 0, 7); g.fill();
        var bump = dead ? Math.sin(Math.min(deadT, 0.3) / 0.3 * Math.PI) * 4 : 0;
        drawSleigh(g, X0, py + bump);
        drawDeer(g, X0, py + bump, t * 16);
        for(var k = 0; k < obs.length; k++) if(obs[k].k === "crow") drawCrow(g, obs[k]);
        // снежинки
        g.fillStyle = C.flake;
        for(var f = 0; f < flakes.length; f++){ var fl = flakes[f];
          var fy = (fl.y * VH + t * fl.s) % VH, fx = ((fl.x * VW - t * (fl.s * 0.8 + (dead ? 0 : speed * 0.05)) + Math.sin(t + fl.w) * 6) % VW + VW) % VW;
          g.beginPath(); g.arc(fx, fy, fl.r, 0, 7); g.fill(); }
        g.restore();
      }

      function key(e){ if(e.code === "Space" || e.key === " " || e.key === "ArrowUp"){ e.preventDefault(); if(!e.repeat) jump(); } }
      function keyUp(e){ if(e.code === "Space" || e.key === " " || e.key === "ArrowUp") release(); }
      document.addEventListener("keyup", keyUp);
      layout();
      return {
        reset: reset, step: step, draw: draw, key: key,
        down: function(){ jump(); }, up: function(){ release(); },
        resize: function(){ layout(); },
        destroy: function(){ document.removeEventListener("keyup", keyUp); }
      };
    }
  };
})();
