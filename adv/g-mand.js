/* Адвент-игра «Мандарины»: мандарины плавно катятся по четырём заснеженным веткам (со временем быстрее), снеговик ловит их корзинкой.
   Управление: нажатие на четверть экрана (лево/право × верх/низ), клавиши Q/A/W/S (или E/D) — сразу на ветку, и стрелки. */
(function(){
  var STEPS = 5;   // длина ветки в «шагах» раскладки; с края мандарин падает — в корзинку или в снег
  ADVG.mand = {
    title: { ru: "Мандарины", zh: "接橘子" },
    keys: { ru: "Q/A — левые ветки (верх/низ), W/S — правые. Или стрелки.", zh: "Q/A 是左边的树枝（上/下），W/S 是右边的。也可以用方向键。" },
    hint: { ru: "Мандарины катятся по четырём веткам. Нажимайте на ту четверть экрана, куда катится мандарин, — снеговик подставит корзинку. Золотой — сразу 5 очков.",
            zh: "橘子沿着四根树枝滚下来。橘子往哪边滚，就点屏幕的哪一块，雪人会把篮子移过去。金橘子一次得5分。" },
    lives: 3, score: true, home: true,
    create: function(ctx){
      var L = {}, lane = 1, bx = 0, by = 0, bReady = false, squash = 0, lastTs = 0;
      var ms = [], fall = [], pops = [], spawnT = 0, lastArr = 0, pauseT = 0, nextCalm = 50, calmT = 0, time = 0, lastLane = -1;
      var flakes = [];
      for(var i = 0; i < 26; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.2, v: 0.015 + Math.random() * 0.03, ph: Math.random() * 6 });
      var C = ctx.col, dark = C.dark;
      var SNOW = dark ? "#454e6e" : "#ffffff", SNOW_LINE = dark ? "#3a4058" : "#dde3ec";
      var BODY = dark ? "#e4e9f1" : "#ffffff", BODY_LINE = dark ? "#c3cad6" : "#d6dce6", SHADE = dark ? "rgba(70,85,120,.22)" : "rgba(120,140,175,.13)";
      var BRANCH = dark ? "#7d6450" : "#8b6b4c", NEEDLE = dark ? "#4d7c5c" : "#5e8f6b";

      // раскладка от снеговика: нижняя корзинка — на уровне плеча, верхняя — в поднятой руке; вся сцена по центру экрана
      function lay(){
        var W = ctx.W, H = ctx.H, aw = Math.min(W * 0.98, H * 1.25), cx = W / 2, f = 1;
        for(var it = 0; it < 3; it++){
          var R = Math.max(7, Math.min(aw * 0.045, H * 0.05) * f), r1 = Math.max(14, Math.min(aw * 0.12, H * 0.1) * f), r2 = r1 * 0.74;
          var dx = aw * 0.25, slope = 0.55;
          var o1 = r1 * 0.95, o2 = o1 + r1 + r2 * 0.78, oSh = o2 + r2 * 0.25;   // высоты над землёй
          var oBl = oSh - r1 * 0.15, oBt = oSh + r1 * 2.9, oEl = oBl + R * 2.3, oEt = oBt + R * 2.3, oTop = oEt + slope * dx + R * 3;
          if(oTop <= H * 0.9 || it === 2) break;
          f *= H * 0.9 / oTop;
        }
        var gy = Math.min(H * 0.94, Math.max(oTop + 4, (H + oTop) / 2 + H * 0.04));
        L.W = W; L.H = H; L.cx = cx; L.aw = aw; L.gy = gy; L.R = R; L.r1 = r1;
        var xo = cx - aw * 0.24 - dx, xi = cx - aw * 0.24, et = gy - oEt, el = gy - oEl;
        L.sl = [[xo, et - slope * dx, xi, et], [xo, el - slope * dx, xi, el], [W - xo, et - slope * dx, W - xi, et], [W - xo, el - slope * dx, W - xi, el]];
        L.split = (et + el - slope * dx) / 2;
      }
      // точка мандарина на ветке: s — номер позиции (может быть дробным)
      function pos(l, s){
        var q = L.sl[l], t = 0.14 + 0.86 * s / (STEPS - 1), x = q[0] + (q[2] - q[0]) * t, y = q[1] + (q[3] - q[1]) * t;
        var dx = q[2] - q[0], dy = q[3] - q[1], len = Math.sqrt(dx * dx + dy * dy) || 1, nx = dy / len, ny = -dx / len;
        if(ny > 0){ nx = -nx; ny = -ny; }
        var lift = L.R * 1.42; return [x + nx * lift, y + ny * lift];
      }
      function inward(l){ return l < 2 ? 1 : -1; }
      function basketPos(l){ var q = L.sl[l]; return [q[2] + inward(l) * L.R * 0.9, q[3] + L.R * 2.3]; }

      function reset(){
        lay(); ms = []; fall = []; pops = []; spawnT = 0; lastArr = 0; time = 0; pauseT = 1.0; nextCalm = 50; calmT = 0; lane = 1; lastLane = -1; squash = 0;
        var b = basketPos(lane); bx = b[0]; by = b[1]; bReady = true;
      }
      // мандарины катятся плавно; скорость и частота растут со временем партии
      function travel(){ return Math.max(1.25, 3.4 / (1 + time / 60)); }          // секунд от начала ветки до края
      function gap(){ return Math.max(0.45, 1.8 / (1 + time / 45)); }             // секунд между мандаринами
      function speed(){ return (STEPS - 1) / travel(); }

      function land(m){
        var p = pos(m.l, STEPS - 1);
        if(m.l === lane){
          ctx.add(m.g ? 5 : 1); squash = 1;
          var b = basketPos(lane); pops.push({ x: b[0], y: b[1] - L.R * 1.6, t: 0, txt: m.g ? "+5" : "+1", g: m.g });
          if(ctx.getScore() >= nextCalm){ nextCalm += 50; pauseT = 3.2; calmT = 2.4; }
        } else {
          fall.push({ x: p[0], y: p[1], vx: inward(m.l) * L.R * 1.2, vy: -L.R * 2, g: m.g, t: 0, landed: false, rot: m.rot + (STEPS - 1) * 1.6 * (m.l < 2 ? 1 : -1) });
          ctx.hurt();
        }
      }

      function step(dt){
        time += dt; lay();
        if(pauseT > 0) pauseT -= dt;
        if(calmT > 0) calmT -= dt;
        var v = speed();
        for(var i = ms.length - 1; i >= 0; i--){ var m = ms[i]; m.s += v * dt; if(m.s >= STEPS - 1){ ms.splice(i, 1); land(m); } }
        // новый мандарин: до края он докатится не раньше, чем через gap() после предыдущего, — успеть можно всегда
        spawnT -= dt;
        if(pauseT <= 0 && spawnT <= 0){
          var arr = time + travel();
          if(arr - lastArr >= gap() * 0.9){
            var l = Math.floor(Math.random() * 4);
            if(l === lastLane && Math.random() < 0.5) l = (l + 1 + Math.floor(Math.random() * 3)) % 4;
            lastLane = l; lastArr = arr;
            ms.push({ l: l, s: 0, g: ctx.getScore() >= 10 && Math.random() < 0.06, rot: Math.random() * 6 });
            spawnT = gap() * (1 + Math.random() * 0.6);
          }
        }
        for(i = fall.length - 1; i >= 0; i--){
          var f = fall[i]; f.t += dt;
          if(!f.landed){ f.vy += L.H * 2.6 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += dt * 8 * (f.vx > 0 ? 1 : -1);
            if(f.y >= L.gy - L.R * 0.25){ f.y = L.gy - L.R * 0.25; f.landed = true; f.t = 0; } }
          else if(f.t > 1.3) fall.splice(i, 1);
        }
        for(var j = pops.length - 1; j >= 0; j--){ pops[j].t += dt; if(pops[j].t > 0.8) pops.splice(j, 1); }
      }

      function setLane(l){ lane = l; }
      function down(p){ lay(); setLane((p.x < L.W / 2 ? 0 : 2) + (p.y < L.split ? 0 : 1)); }
      function key(e){
        var k = (e.key || "").toLowerCase(), side = lane < 2 ? 0 : 2, lvl = lane % 2;
        // буквы — сразу на нужную ветку одним нажатием: Q/A — левые (верх/низ), W/S или E/D — правые (верх/низ)
        var map = { q: 0, a: 1, w: 2, s: 3, e: 2, d: 3 };
        if(k in map) setLane(map[k]);
        else if(k === "arrowleft") setLane(lvl);
        else if(k === "arrowright") setLane(2 + lvl);
        else if(k === "arrowup") setLane(side);
        else if(k === "arrowdown") setLane(side + 1);
        else return;
        e.preventDefault && e.preventDefault();
      }

      // ---------- рисование
      function rr(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
      function mandarin(g, x, y, r, rot, gold, alpha){
        if(window.advArtOk && advArtOk("mand_m")){ g.save(); g.globalAlpha = alpha == null ? 1 : alpha; g.translate(x, y); if(gold){ g.fillStyle = "rgba(255,205,70,.35)"; g.beginPath(); g.arc(0, 0, r * (1.45 + 0.12 * Math.sin(time * 6)), 0, 7); g.fill(); } g.rotate(rot); advArt(g, gold ? "mandg_m" : "mand_m", 0, 0, r * 1.12); g.restore(); return; }
        g.save(); g.globalAlpha = alpha == null ? 1 : alpha; g.translate(x, y);
        g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2);
        g.fillStyle = gold ? "#f5c33b" : "#f59a23"; g.fill();
        g.lineWidth = Math.max(1, r * 0.12); g.strokeStyle = gold ? "#d99a12" : "#dc7a17"; g.stroke();
        g.beginPath(); g.ellipse(-r * 0.35, -r * 0.38, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2); g.fillStyle = "rgba(255,255,255,.4)"; g.fill();
        g.rotate(rot);
        g.beginPath(); g.arc(0, -r * 0.82, r * 0.12, 0, Math.PI * 2); g.fillStyle = "#7a5a2e"; g.fill();
        g.beginPath(); g.ellipse(r * 0.32, -r * 0.98, r * 0.34, r * 0.15, -0.5, 0, Math.PI * 2); g.fillStyle = "#5f9a5c"; g.fill();
        if(gold){ g.rotate(-rot + time * 2); g.strokeStyle = "rgba(245,195,59,.85)"; g.lineWidth = Math.max(1, r * 0.1); g.lineCap = "round";
          for(var i = 0; i < 4; i++){ g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -r * 1.3); g.lineTo(0, -r * 1.6); g.stroke(); } }
        g.restore();
      }
      function branch(g, l){
        var q = L.sl[l], dx = q[2] - q[0], dy = q[3] - q[1];
        var len = Math.sqrt(dx * dx + dy * dy), ux = dx / len, uy = dy / len, nx = uy, ny = -ux; if(ny > 0){ nx = -nx; ny = -ny; }
        var ext = Math.max(L.R * 1.5, Math.min(L.aw * 0.12, l < 2 ? q[0] + 10 : L.W - q[0] + 10)), sx = q[0] - ux * ext, sy = q[1] - uy * ext;   // ветка начинается чуть раньше первой позиции
        var R = L.R, tot = Math.sqrt((q[2] - sx) * (q[2] - sx) + (q[3] - sy) * (q[3] - sy));
        if(window.advArtOk && advArtOk("branch")){ g.save(); g.translate((sx + q[2]) / 2, (sy + q[3]) / 2); if(l > 1) g.scale(-1, 1); g.rotate(Math.atan2(uy, Math.abs(ux))); advArt(g, "branch", 0, 0, R * 1.15, tot / (8 * R * 1.15), 1); g.restore(); return; }
        g.lineCap = "round";
        // хвоя
        g.strokeStyle = NEEDLE; g.lineWidth = Math.max(1.5, R * 0.16);
        for(var d = R * 0.6; d < tot - R * 0.2; d += R * 0.55){
          var px = q[2] - ux * d, py = q[3] - uy * d, s = R * (0.9 + 0.25 * Math.sin(d));
          g.beginPath(); g.moveTo(px, py); g.lineTo(px - nx * s * 0.75 - ux * s * 0.55, py - ny * s * 0.75 - uy * s * 0.55); g.stroke();
          g.beginPath(); g.moveTo(px, py); g.lineTo(px + nx * s * 0.2 - ux * s * 0.7, py + ny * s * 0.2 - uy * s * 0.7); g.stroke();
        }
        // ветка
        g.strokeStyle = BRANCH; g.lineWidth = Math.max(3, R * 0.38);
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(q[2], q[3]); g.stroke();
        // снег сверху — по нему и катятся мандарины
        g.strokeStyle = SNOW; g.lineWidth = Math.max(4, R * 0.62);
        g.beginPath(); g.moveTo(sx + nx * R * 0.38, sy + ny * R * 0.38); g.lineTo(q[2] + nx * R * 0.38, q[3] + ny * R * 0.38); g.stroke();
        g.fillStyle = SNOW;
        for(var e = R * 0.2; e < tot; e += R * 0.9){ var bx2 = q[2] - ux * e + nx * R * 0.55, by2 = q[3] - uy * e + ny * R * 0.55; g.beginPath(); g.arc(bx2, by2, R * (0.3 + 0.12 * Math.sin(e * 1.7)), 0, Math.PI * 2); g.fill(); }
        if(!dark){ g.strokeStyle = SNOW_LINE; g.lineWidth = 1; g.beginPath(); g.moveTo(sx + nx * R * 0.7, sy + ny * R * 0.7); g.lineTo(q[2] + nx * R * 0.7, q[3] + ny * R * 0.7); g.stroke(); }
      }
      function ball(g, x, y, r){
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = BODY; g.fill();
        g.save(); g.clip(); g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 1.15, 0, Math.PI * 2); g.rect(x - r * 3, y - r * 3, r * 6, r * 6); g.fillStyle = SHADE; g.fill("evenodd"); g.restore();
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.lineWidth = 1.5; g.strokeStyle = BODY_LINE; g.stroke();
      }
      function twig(g, r1){ g.strokeStyle = "#4d2f1a"; g.lineWidth = Math.max(4, r1 * 0.15); g.stroke(); g.strokeStyle = "#a87446"; g.lineWidth = Math.max(2, r1 * 0.08); g.stroke(); }   // рука-веточка с контуром
      function snowman(g){
        var cx = L.cx, r1 = L.r1, r2 = r1 * 0.74, r3 = r1 * 0.54, gy = L.gy;
        var y1 = gy - r1 * 0.95, y2 = y1 - r1 - r2 * 0.78, y3 = y2 - r2 - r3 * 0.8;
        var side = lane < 2 ? -1 : 1, up = lane % 2 === 0;
        var lean = side * r1 * 0.06;
        // рука без корзинки — веточка вниз
        var shY = y2 - r2 * 0.25;
        g.lineCap = "round"; g.lineJoin = "round";
        var ox = cx - side * r2 * 0.9, ex = ox - side * r1 * 0.75, ey = shY + r1 * 0.45;
        g.beginPath(); g.moveTo(ox, shY); g.lineTo(ex, ey); g.moveTo(ex + side * r1 * 0.22, ey - r1 * 0.1); g.lineTo(ex - side * r1 * 0.05, ey + r1 * 0.22); twig(g, r1);
        var m3 = window.advArtOk && advArtOk("man_l");
        if(m3){ g.fillStyle = dark ? "rgba(10,15,45,.35)" : "rgba(60,90,140,.22)"; g.beginPath(); g.ellipse(cx, gy, r1 * 1.15, r1 * 0.16, 0, 0, 7); g.fill(); advArt(g, side < 0 ? "man_l" : "man_r", cx, gy, r1); }
        else {
        ball(g, cx, y1, r1); ball(g, cx + lean * 0.5, y2, r2); ball(g, cx + lean, y3, r3);
        // пуговицы-угольки
        g.fillStyle = dark ? "#2a2d38" : "#3a3d48";
        for(var i = 0; i < 3; i++){ g.beginPath(); g.arc(cx + lean * 0.5, y2 - r2 * 0.35 + i * r2 * 0.36, Math.max(1.5, r2 * 0.08), 0, Math.PI * 2); g.fill(); }
        // глаза и нос-морковка — смотрят в сторону корзинки
        var hx = cx + lean + side * r3 * 0.12;
        g.beginPath(); g.arc(hx - r3 * 0.32, y3 - r3 * 0.18, Math.max(1.5, r3 * 0.1), 0, Math.PI * 2); g.arc(hx + r3 * 0.32, y3 - r3 * 0.18, Math.max(1.5, r3 * 0.1), 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(hx, y3 - r3 * 0.02); g.lineTo(hx + side * r3 * 0.85, y3 + r3 * 0.1); g.lineTo(hx, y3 + r3 * 0.2); g.closePath(); g.fillStyle = "#f08a2a"; g.fill();
        g.beginPath(); g.arc(hx, y3 + r3 * 0.3, r3 * 0.32, 0.25 * Math.PI, 0.75 * Math.PI); g.strokeStyle = dark ? "#2a2d38" : "#3a3d48"; g.lineWidth = Math.max(1.2, r3 * 0.07); g.stroke();
        // шарф
        g.fillStyle = C.accent;
        rr(g, cx + lean * 0.75 - r3 * 1.05, y3 + r3 * 0.68, r3 * 2.1, r3 * 0.42, r3 * 0.2); g.fill();
        g.save(); g.translate(cx + lean * 0.75 - side * r3 * 0.55, y3 + r3 * 0.95); g.rotate(-side * 0.18);
        rr(g, -r3 * 0.2, 0, r3 * 0.4, r3 * 1.15, r3 * 0.15); g.fill(); g.restore();
        // вязаная шапка с помпоном
        var hy = y3 - r3 * 0.55;
        g.beginPath(); g.moveTo(cx + lean - r3 * 0.95, hy); g.quadraticCurveTo(cx + lean - r3 * 0.85, hy - r3 * 1.15, cx + lean, hy - r3 * 1.2); g.quadraticCurveTo(cx + lean + r3 * 0.85, hy - r3 * 1.15, cx + lean + r3 * 0.95, hy); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,255,255,.28)"; rr(g, cx + lean - r3 * 1.0, hy - r3 * 0.28, r3 * 2.0, r3 * 0.34, r3 * 0.15); g.fill();
        g.beginPath(); g.arc(cx + lean, hy - r3 * 1.25, r3 * 0.28, 0, Math.PI * 2); g.fillStyle = BODY; g.fill(); g.strokeStyle = BODY_LINE; g.lineWidth = 1; g.stroke();
        }
        // рука к корзинке
        var hx2 = bx, hy2 = by - L.R * 1.25, sx = cx + lean * 0.5 + side * r2 * 0.9;
        
        var mx = (sx + hx2) / 2 + side * r1 * 0.12, my = (shY + hy2) / 2 + (up ? 0 : r1 * 0.12);
        g.beginPath(); g.moveTo(sx, shY); g.quadraticCurveTo(mx, my, hx2, hy2); twig(g, r1);
        g.beginPath(); g.moveTo(hx2, hy2); g.lineTo(hx2 + side * r1 * 0.18, hy2 - r1 * 0.14); g.moveTo(hx2, hy2); g.lineTo(hx2 + side * r1 * 0.2, hy2 + r1 * 0.06); twig(g, r1);
      }
      function basket(g){
        var R = L.R, s = 1 + squash * 0.18, w = R * 3.0, h = R * 1.6;
        g.save(); g.translate(bx, by); g.scale(s, 1 / s);
        if(window.advArt && advArt(g, "basket", 0, 0, R * 1.1)){ g.restore(); return; }
        // ручка
        g.beginPath(); g.ellipse(0, -h * 0.35, w * 0.4, h * 0.9, 0, Math.PI, 0); g.lineWidth = Math.max(2, R * 0.2); g.strokeStyle = C.accent; g.stroke();
        // корзинка
        g.beginPath(); g.moveTo(-w / 2, -h * 0.35); g.lineTo(w / 2, -h * 0.35); g.lineTo(w * 0.38, h * 0.55); g.quadraticCurveTo(0, h * 0.7, -w * 0.38, h * 0.55); g.closePath();
        g.fillStyle = C.accent; g.fill();
        g.save(); g.clip(); g.strokeStyle = "rgba(255,255,255,.3)"; g.lineWidth = Math.max(1, R * 0.12);
        for(var y = -h * 0.05; y < h * 0.7; y += h * 0.3){ g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(w / 2, y); g.stroke(); }
        for(var x = -w / 2; x < w / 2; x += w / 6){ g.beginPath(); g.moveTo(x, -h * 0.35); g.lineTo(x * 0.8, h * 0.7); g.stroke(); }
        g.restore();
        g.fillStyle = C.accent; rr(g, -w / 2 - R * 0.15, -h * 0.5, w + R * 0.3, h * 0.3, h * 0.15); g.fill();
        g.fillStyle = "rgba(255,255,255,.22)"; rr(g, -w / 2 - R * 0.15, -h * 0.5, w + R * 0.3, h * 0.13, h * 0.07); g.fill();
        g.restore();
      }
      function zones(g){
        var W = L.W, H = L.H, pad = 6, hw = W / 2, rows = [[0, L.split], [L.split, H - L.split]];
        for(var i = 0; i < 4; i++){
          var x = i < 2 ? 0 : hw, r = rows[i % 2], on = i === lane;
          g.globalAlpha = on ? (dark ? 0.2 : 0.42) : (dark ? 0.07 : 0.16); g.fillStyle = "#ffffff";
          rr(g, x + pad, r[0] + pad, hw - pad * 2, r[1] - pad * 2, 16); g.fill();
          // маленькая стрелка в наружном углу — «сюда нажать»
          var ax = i < 2 ? x + pad + 18 : x + hw - pad - 18, ay = i % 2 ? r[0] + r[1] - pad - 18 : r[0] + pad + 18, dx = i < 2 ? -1 : 1, dy = i % 2 ? 1 : -1;
          g.globalAlpha = on ? 0.75 : 0.35; g.strokeStyle = C.accent; g.lineWidth = 2; g.lineCap = "round"; g.lineJoin = "round";
          g.beginPath(); g.moveTo(ax - dx * 5, ay + dy * 1); g.lineTo(ax + dx * 1, ay + dy * 1); g.lineTo(ax + dx * 1, ay - dy * 5);
          g.moveTo(ax + dx * 1, ay + dy * 1); g.lineTo(ax - dx * 6, ay - dy * 6); g.stroke();
          g.globalAlpha = 1;
        }
      }

      function draw(g){
        lay();
        var now = performance.now(), fdt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 0; lastTs = now;
        if(!bReady){ var b0 = basketPos(lane); bx = b0[0]; by = b0[1]; bReady = true; }
        var bt = basketPos(lane), kk = Math.min(1, fdt * 22); bx += (bt[0] - bx) * kk; by += (bt[1] - by) * kk;
        squash = Math.max(0, squash - fdt * 5);
        if(window.advBg) advBg(g, "mand" + (dark ? 1 : 0) + Math.round(L.gy), L.W, L.H, function(x, W, H){ return advWinter(x, W, H, dark, Math.max(H * 0.55, L.gy)); });
        zones(g);
        // фоновые снежинки
        g.fillStyle = dark ? "rgba(255,255,255,.45)" : "rgba(255,255,255,.8)";
        for(var i = 0; i < flakes.length; i++){ var f = flakes[i]; f.y += f.v * fdt; if(f.y > 1.02){ f.y = -0.02; f.x = Math.random(); }
          g.beginPath(); g.arc((f.x + Math.sin(now / 1500 + f.ph) * 0.01) * L.W, f.y * L.H, f.r, 0, Math.PI * 2); g.fill(); }
        // сугроб
        var gs = g.createLinearGradient(0, L.gy - 8, 0, L.H); gs.addColorStop(0, dark ? "#d5def2" : "#ffffff"); gs.addColorStop(1, dark ? "#7c8bb8" : "#c9daf0");
        g.fillStyle = gs; g.beginPath(); g.moveTo(0, L.H); g.lineTo(0, L.gy + 4);
        for(var x = 0; x <= L.W + 30; x += 30) g.quadraticCurveTo(x + 15, L.gy - 6 - 4 * Math.sin(x * 0.05), x + 30, L.gy + 2);
        g.lineTo(L.W, L.H); g.closePath(); g.fill();
        if(!dark){ g.strokeStyle = SNOW_LINE; g.lineWidth = 1; g.stroke(); }
        for(var l = 0; l < 4; l++) branch(g, l);
        // упавшие
        for(var j = 0; j < fall.length; j++){ var fl = fall[j];
          if(!fl.landed) mandarin(g, fl.x, fl.y, L.R, fl.rot, fl.g);
          else { var a = Math.max(0, 1 - fl.t / 1.3); g.globalAlpha = a; g.fillStyle = fl.g ? "#f5c33b" : "#f59a23";
            g.beginPath(); g.ellipse(fl.x, fl.y + L.R * 0.15, L.R * 1.25, L.R * 0.42, 0, 0, Math.PI * 2); g.fill();
            for(var d = 0; d < 5; d++){ var an = Math.PI + d * Math.PI / 4, rr2 = L.R * (1.3 + fl.t * 1.2); g.beginPath(); g.arc(fl.x + Math.cos(an) * rr2, fl.y + Math.sin(an) * rr2 * 0.6, L.R * 0.16, 0, Math.PI * 2); g.fill(); }
            g.globalAlpha = 1; }
        }
        snowman(g); basket(g);
        // мандарины на ветках катятся плавно; первые мгновения — появляются из хвои
        for(var m = 0; m < ms.length; m++){ var M = ms[m], s = M.s, p = pos(M.l, s);
          var born = Math.min(1, 0.15 + s / 0.35);
          mandarin(g, p[0], p[1], L.R * born, M.rot + s * 1.6 * (M.l < 2 ? 1 : -1), M.g, born); }
        // +1
        for(var k = 0; k < pops.length; k++){ var P = pops[k], t = P.t / 0.8;
          g.globalAlpha = 1 - t; g.fillStyle = P.g ? "#e0a81a" : C.accent; g.font = ctx.font(Math.round(L.R * 1.3), 800); g.textAlign = "center"; g.textBaseline = "middle";
          g.fillText(P.txt, P.x, P.y - t * L.R * 2.2); g.globalAlpha = 1; }
        if(calmT > 0){ var ca = Math.min(1, calmT / 0.4, (2.4 - calmT) / 0.3 + 0.01);
          g.globalAlpha = Math.max(0, Math.min(1, ca)); g.fillStyle = C.accent; g.font = ctx.font(Math.round(Math.min(L.W, L.H) * 0.06), 800); g.textAlign = "center"; g.textBaseline = "middle";
          g.fillText(ctx.t("Передышка!", "休息一下！"), L.cx, L.H * 0.09); g.globalAlpha = 1; }
      }

      // картинка на главной игры: тот же снеговик, раскладка на время рисования своя
      function cover(g, w, h, tm){
        var L0 = Object.assign({}, L), was = [lane, bx, by, squash], r1 = h * 0.185, R = h * 0.075, cx = w / 2;
        var sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, dark ? "#1d2748" : "#a9d3f7"); sky.addColorStop(1, dark ? "#34436e" : "#e6f3fd"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
        g.fillStyle = "rgba(255,255,255,.7)"; for(var i = 0; i < 22; i++){ g.beginPath(); g.arc((i * 0.618 % 1) * w, ((i * 0.37 + tm * 0.04) % 1) * h, 1 + i % 3 * 0.6, 0, 7); g.fill(); }
        L.W = w; L.H = h; L.cx = cx; L.aw = w; L.gy = h * 0.93; L.R = R; L.r1 = r1;
        L.sl = [[0, h * 0.12, cx - w * 0.21, h * 0.36], [0, h * 0.5, cx - w * 0.25, h * 0.7], [w, h * 0.04, cx + w * 0.2, h * 0.26], [w, h * 0.5, cx + w * 0.25, h * 0.7]];
        lane = 2; squash = 0; var b = basketPos(2); bx = b[0]; by = b[1];
        g.fillStyle = SNOW; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.9); g.quadraticCurveTo(w * 0.5, h * 0.82, w, h * 0.9); g.lineTo(w, h); g.fill();
        for(i = 0; i < 4; i++) branch(g, i);
        snowman(g); basket(g);
        [[0, 0.1, 0], [1, 0.55, 0], [2, 0.35, 0], [2, 0.85, 1], [3, 0.7, 0]].forEach(function(q){ var s = (q[1] + tm * 0.14) % 1 * (STEPS - 1), p = pos(q[0], s); mandarin(g, p[0], p[1], R, s * 1.6 * (q[0] < 2 ? 1 : -1), q[2], Math.min(1, s * 2)); });
        Object.keys(L).forEach(function(k){ delete L[k]; }); Object.assign(L, L0); lane = was[0]; bx = was[1]; by = was[2]; squash = was[3];
      }

      return { cover: cover, reset: reset, step: step, draw: draw, down: down, key: key, resize: function(){ lay(); var b = basketPos(lane); bx = b[0]; by = b[1]; } };
    }
  };
})();
