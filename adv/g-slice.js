/* Адвент-игра «Оливье»: снизу подлетают продукты для оливье — режем взмахом пальца, салат копится в миске.
   Упавшие продукты не наказываются; петарда снимает одну жизнь (их три). */
(function(){
  var KINDS = ["potato", "carrot", "egg", "pickle", "sausage", "apple"];
  var JUICE = { potato:["#f1dc95","#c9a46a"], carrot:["#f28a2e","#ffb560"], egg:["#ffffff","#ffcf3f"], pickle:["#6f9a3a","#c9dd8a"], sausage:["#f2a7a0","#fbe3dc"], apple:["#9ccc3c","#f4f1c9"], petard:["#ffd34d","#ff8a3d"] };
  var SALAD = ["#f1dc95", "#f28a2e", "#ffffff", "#ffcf3f", "#7aa640", "#f2a7a0", "#eef0c0", "#6dbb4a"];   // кубики в миске: картошка, морковь, белок, желток, огурец, колбаса, яблоко, горошек

  function sparks(g, r, t){   // искры на конце фитиля
    var sx = r * .2, sy = -r * 1.3, fl = (t * 13) % 1;
    for(var s = 0; s < 8; s++){ var a = s / 8 * 6.283 + t * 9, L = r * (.18 + .16 * ((s * 7 + Math.floor(t * 20)) % 3) / 2);
      g.strokeStyle = s % 2 ? "#ffd34d" : "#ff8a3d"; g.lineWidth = r * .06; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * L, sy + Math.sin(a) * L); g.stroke(); }
    g.fillStyle = "#fff6c2"; g.beginPath(); g.arc(sx, sy, r * (.08 + .04 * fl), 0, 7); g.fill();
  }
  // тёплая кухня: стена с окном в снегу, гирлянда, деревянный стол
  function kitchen(g, W, H, dark){ var i, ty = H * .8, q = g.createLinearGradient(0, 0, 0, ty); q.addColorStop(0, dark ? "#2c2338" : "#fbe3c4"); q.addColorStop(1, dark ? "#4a3547" : "#fff3df"); g.fillStyle = q; g.fillRect(0, 0, W, H);
    g.strokeStyle = dark ? "rgba(255,255,255,.05)" : "rgba(190,130,70,.13)"; g.lineWidth = 1.5; var ts = Math.max(34, W / 10); for(i = 0; i * ts < W; i++){ g.beginPath(); g.moveTo(i * ts, 0); g.lineTo(i * ts, ty); g.stroke(); } for(i = 0; i * ts < ty; i++){ g.beginPath(); g.moveTo(0, i * ts); g.lineTo(W, i * ts); g.stroke(); }
    var ww = Math.min(W * .56, H * .46), wh = ww * 1.05, x0 = W / 2 - ww / 2, y0 = H * .13, s = g.createLinearGradient(0, y0, 0, y0 + wh); s.addColorStop(0, dark ? "#121a3c" : "#6f9fdc"); s.addColorStop(1, dark ? "#4a5590" : "#d9ecfb");
    g.save(); g.shadowColor = "rgba(70,40,10,.35)"; g.shadowBlur = 18; g.shadowOffsetY = 6; g.fillStyle = dark ? "#c9b8a6" : "#ffffff"; rr(g, x0 - 12, y0 - 12, ww + 24, wh + 24, 10); g.fill(); g.restore(); g.fillStyle = s; g.fillRect(x0, y0, ww, wh);
    g.save(); g.beginPath(); g.rect(x0, y0, ww, wh); g.clip(); g.fillStyle = dark ? "#9dabd2" : "#ffffff"; g.beginPath(); g.ellipse(W / 2 - ww * .2, y0 + wh * 1.05, ww * .6, wh * .3, 0, 0, 7); g.ellipse(W / 2 + ww * .4, y0 + wh * 1.08, ww * .5, wh * .28, 0, 0, 7); g.fill(); for(i = 0; i < 40; i++){ g.beginPath(); g.arc(x0 + (i * .618 % 1) * ww, y0 + (i * .273 % 1) * wh, 1 + i % 3 * .7, 0, 7); g.fill(); } g.restore();
    g.fillStyle = dark ? "#c9b8a6" : "#ffffff"; g.fillRect(W / 2 - 4, y0, 8, wh); g.fillRect(x0, y0 + wh * .38, ww, 7); g.fillStyle = dark ? "#b3a18e" : "#f3e7d8"; rr(g, x0 - 24, y0 + wh + 8, ww + 48, 14, 5); g.fill();
    g.strokeStyle = "#3f7a52"; g.lineWidth = 3; g.beginPath(); for(i = 0; i <= 40; i++) g.lineTo(i / 40 * W, 14 + Math.abs(Math.sin(i / 40 * Math.PI * 3)) * 26); g.stroke(); for(i = 1; i < 24; i++){ var bx = i / 24 * W, by = 20 + Math.abs(Math.sin(i / 24 * Math.PI * 3)) * 26, bc = ["255,107,107", "255,209,102", "110,193,255", "126,224,138"][i % 4], bq = g.createRadialGradient(bx, by, 1, bx, by, 13); bq.addColorStop(0, "rgba(" + bc + ",1)"); bq.addColorStop(.3, "rgba(" + bc + ",.9)"); bq.addColorStop(.36, "rgba(" + bc + ",.3)"); bq.addColorStop(1, "rgba(" + bc + ",0)"); g.fillStyle = bq; g.fillRect(bx - 13, by - 13, 26, 26); }
    q = g.createLinearGradient(0, ty, 0, H); q.addColorStop(0, dark ? "#7a5238" : "#d99f62"); q.addColorStop(1, dark ? "#4a2f22" : "#a8703c"); g.fillStyle = q; g.fillRect(0, ty, W, H - ty); g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(0, ty, W, 3); g.strokeStyle = "rgba(80,40,10,.25)"; g.lineWidth = 1.5; for(i = 1; i < 5; i++){ g.beginPath(); g.moveTo(0, ty + (H - ty) * i / 5); g.lineTo(W, ty + (H - ty) * i / 5); g.stroke(); }
  }
  function rr(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function S3(g, n, x, y, u, sx, sy){ return !!window.advArt && window.advArt(g, n, x, y, u, sx, sy); }   // рисунок из (adv/art.js); нет картинки — рисуем по-старому
  // рисунок предмета в точке (0,0), размер r
  function drawItem(g, k, r, c, t, cut){   // cut — рисунок среза (для половинок)
    var dark = c.dark;
    g.lineJoin = "round"; g.lineCap = "round";
    if(S3(g, (cut ? "c_" : "f_") + k, 0, 0, r * 1.06)){ if(k === "petard") sparks(g, r, t); return; }
    if(k === "potato"){
      if(cut){ g.fillStyle = "#b98a55"; g.beginPath(); g.ellipse(0, 0, r, r * .78, .3, 0, 7); g.fill();
        g.fillStyle = "#f1dc95"; g.beginPath(); g.ellipse(0, 0, r * .9, r * .68, .3, 0, 7); g.fill(); return; }
      g.fillStyle = "#c99a62"; g.beginPath(); g.moveTo(-r, 0);
      g.bezierCurveTo(-r, -r * .8, r * .2, -r * .95, r * .85, -r * .35); g.bezierCurveTo(r * 1.1, 0, r * .9, r * .75, 0, r * .78); g.bezierCurveTo(-r * .7, r * .8, -r, r * .4, -r, 0); g.fill();
      g.fillStyle = "rgba(90,55,20,.45)"; [[-.45, -.2], [.25, -.4], [.4, .3], [-.15, .4]].forEach(function(p){ g.beginPath(); g.ellipse(r * p[0], r * p[1], r * .07, r * .045, .5, 0, 7); g.fill(); });
      g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.ellipse(-r * .35, -r * .45, r * .3, r * .12, -.4, 0, 7); g.fill();
    } else if(k === "carrot"){
      var body = function(){ g.beginPath(); g.moveTo(-r * .32, -r * .62); g.quadraticCurveTo(0, -r * .78, r * .32, -r * .62); g.quadraticCurveTo(r * .2, r * .3, 0, r * 1.02); g.quadraticCurveTo(-r * .2, r * .3, -r * .32, -r * .62); };
      if(!cut){ g.strokeStyle = "#3f9a52"; g.lineWidth = r * .12;
        [-.5, 0, .5].forEach(function(o){ g.beginPath(); g.moveTo(0, -r * .66); g.quadraticCurveTo(o * r * .5, -r * .95, o * r * .7, -r * 1.12); g.stroke(); }); }
      g.fillStyle = "#ee7f22"; body(); g.fill();
      if(cut){ g.fillStyle = "#ffa64d"; g.beginPath(); g.moveTo(0, -r * .5); g.quadraticCurveTo(r * .1, r * .2, 0, r * .8); g.quadraticCurveTo(-r * .1, r * .2, 0, -r * .5); g.fill(); return; }
      g.strokeStyle = "rgba(150,60,0,.35)"; g.lineWidth = r * .05;
      [-.3, 0, .3].forEach(function(y, i){ g.beginPath(); g.moveTo(i % 2 ? -r * .2 : r * .2, r * y); g.lineTo(i % 2 ? -r * .05 : r * .05, r * (y + .06)); g.stroke(); });
      g.fillStyle = "rgba(255,255,255,.25)"; g.beginPath(); g.ellipse(-r * .12, -r * .25, r * .06, r * .3, .1, 0, 7); g.fill();
    } else if(k === "egg"){
      g.fillStyle = dark ? "#eef0f4" : "#ffffff"; g.beginPath(); g.ellipse(0, r * .05, r * .72, r * .92, 0, 0, 7); g.fill();
      g.strokeStyle = dark ? "rgba(255,255,255,.2)" : "rgba(120,130,150,.35)"; g.lineWidth = Math.max(1, r * .05); g.stroke();
      if(cut){ g.fillStyle = "#ffc93c"; g.beginPath(); g.arc(0, r * .12, r * .4, 0, 7); g.fill();
        g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.arc(-r * .12, 0, r * .1, 0, 7); g.fill(); return; }
      g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.ellipse(-r * .28, -r * .35, r * .14, r * .24, -.3, 0, 7); g.fill();
      g.fillStyle = "rgba(120,130,150,.12)"; g.beginPath(); g.ellipse(r * .2, r * .35, r * .4, r * .45, 0, 0, 7); g.fill();
    } else if(k === "pickle"){
      g.save(); g.rotate(-.5);
      g.fillStyle = "#4f7f2a"; rr(g, -r * .38, -r * .98, r * .76, r * 1.96, r * .38); g.fill();
      if(cut){ g.fillStyle = "#b8d27a"; rr(g, -r * .3, -r * .9, r * .6, r * 1.8, r * .3); g.fill();
        g.fillStyle = "#e9f2c8"; for(var q = -3; q <= 3; q++){ g.beginPath(); g.ellipse(0, q * r * .22, r * .06, r * .09, 0, 0, 7); g.fill(); } g.restore(); return; }
      g.fillStyle = "#6f9a3a"; rr(g, -r * .3, -r * .9, r * .45, r * 1.8, r * .3); g.fill();
      g.fillStyle = "rgba(30,60,10,.45)"; for(var q2 = 0; q2 < 9; q2++){ g.beginPath(); g.arc(((q2 * 37) % 5 - 2) * r * .12, (q2 / 8 - .5) * r * 1.6, r * .045, 0, 7); g.fill(); }
      g.restore();
    } else if(k === "sausage"){
      g.save(); g.rotate(.35);
      g.fillStyle = "#d98274"; rr(g, -r * .5, -r * .95, r, r * 1.9, r * .45); g.fill();
      if(cut){ g.fillStyle = "#f6b3aa"; rr(g, -r * .42, -r * .87, r * .84, r * 1.74, r * .38); g.fill();
        g.fillStyle = "#fde8e2"; [[-.15, -.5], [.18, -.2], [-.1, .15], [.15, .5], [-.2, .55], [.05, -.75]].forEach(function(p){ g.beginPath(); g.arc(r * p[0], r * p[1], r * .05, 0, 7); g.fill(); }); g.restore(); return; }
      g.fillStyle = "#e8a094"; rr(g, -r * .5, -r * .95, r * .55, r * 1.9, r * .45); g.fill();
      g.strokeStyle = dark ? "#d8d2c4" : "#7a5a3a"; g.lineWidth = r * .07;
      g.beginPath(); g.moveTo(-r * .18, -r * .95); g.lineTo(r * .18, -r * .95); g.moveTo(0, -r * .95); g.lineTo(0, -r * 1.2); g.stroke();
      g.beginPath(); g.moveTo(-r * .18, r * .95); g.lineTo(r * .18, r * .95); g.stroke();
      g.fillStyle = "rgba(255,255,255,.3)"; rr(g, -r * .32, -r * .6, r * .14, r * 1.1, r * .07); g.fill();
      g.restore();
    } else if(k === "apple"){
      g.fillStyle = "#8cc63f"; g.beginPath(); g.moveTo(0, -r * .62);
      g.bezierCurveTo(r * .55, -r * 1.02, r * 1.08, -r * .5, r * .9, r * .2); g.bezierCurveTo(r * .75, r * .8, r * .3, r * .95, 0, r * .8);
      g.bezierCurveTo(-r * .3, r * .95, -r * .75, r * .8, -r * .9, r * .2); g.bezierCurveTo(-r * 1.08, -r * .5, -r * .55, -r * 1.02, 0, -r * .62); g.fill();
      if(cut){ g.fillStyle = "#f4f1c9"; g.beginPath(); g.ellipse(0, r * .08, r * .78, r * .72, 0, 0, 7); g.fill();
        g.fillStyle = "#6b4a2b"; [[-.12, .02], [.12, .02], [0, .2]].forEach(function(p){ g.beginPath(); g.ellipse(r * p[0], r * p[1], r * .05, r * .09, p[0] * 4, 0, 7); g.fill(); }); return; }
      g.fillStyle = "rgba(60,110,20,.25)"; g.beginPath(); g.ellipse(r * .35, r * .3, r * .4, r * .45, 0, 0, 7); g.fill();
      g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.ellipse(-r * .4, -r * .25, r * .16, r * .26, .4, 0, 7); g.fill();
      g.strokeStyle = "#6b4a2b"; g.lineWidth = r * .09; g.beginPath(); g.moveTo(0, -r * .58); g.quadraticCurveTo(r * .05, -r * .9, r * .15, -r * 1.05); g.stroke();
      g.fillStyle = "#3f9a52"; g.beginPath(); g.ellipse(r * .35, -r * .9, r * .25, r * .11, -.4, 0, 7); g.fill();
    } else if(k === "petard"){
      // фитиль с искрами
      g.strokeStyle = dark ? "#d8d2c4" : "#5a4a3a"; g.lineWidth = r * .09;
      g.beginPath(); g.moveTo(0, -r * .78); g.quadraticCurveTo(r * .35, -r * 1.05, r * .2, -r * 1.3); g.stroke();
      sparks(g, r, t);
      // корпус
      g.fillStyle = "#c62f35"; rr(g, -r * .42, -r * .8, r * .84, r * 1.65, r * .14); g.fill();
      g.fillStyle = "#ffcf3f"; g.fillRect(-r * .42, -r * .35, r * .84, r * .2); g.fillRect(-r * .42, r * .35, r * .84, r * .2);
      g.fillStyle = dark ? "#8a8296" : "#2b2230"; rr(g, -r * .46, -r * .86, r * .92, r * .14, r * .06); g.fill(); rr(g, -r * .46, r * .76, r * .92, r * .14, r * .06); g.fill();
      g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(-r * .3, -r * .72, r * .1, r * 1.45);
    }
  }

  ADVG.slice = {
    _draw: drawItem,   // для проверки рисунков
    title: { ru: "Оливье", zh: "切沙拉" },
    keys: { ru: "Режьте мышкой: зажмите кнопку и ведите.", zh: "用鼠标切：按住左键拖动。" },
    hint: { ru: "Нарежьте продукты для оливье взмахом пальца и наполните как можно больше мисок. Петарду не трогайте: минус жизнь.", zh: "用手指一划，把做俄式沙拉的食材切开，装满尽可能多的碗。别碰鞭炮：碰到扣一条命。" },
    lives: 3, score: true, home: true,
    create: function(ctx){
      var items, pieces, parts, texts, trail, down, combo, waveT, queue, time, boom, snow, cut, lastP;
      function R(){ return Math.max(24, Math.min(44, Math.min(ctx.W, ctx.H) * .075)); }
      function grav(){ return ctx.H * 1.05 * speed(); }
      function level(){ return 1 + Math.floor(ctx.getScore() / 12) + Math.floor(time / 40); }
      function speed(){ return 1 + Math.min(.55, (level() - 1) * .05); }
      function mkSnow(){ snow = []; for(var i = 0; i < 26; i++) snow.push({ x: Math.random(), y: Math.random(), s: .5 + Math.random(), v: .02 + Math.random() * .03 }); }
      function throwOne(k, x, spreadT){
        var r = R(), H = ctx.H, W = ctx.W, gr = grav();
        var peak = H * (.18 + Math.random() * .25), vy = -Math.sqrt(2 * gr * (H + r - peak));
        var tx = W * (.25 + Math.random() * .5), tUp = -vy / gr, vx = (tx - x) / tUp * (.6 + Math.random() * .5);
        items.push({ k: k, x: x, y: H + r * 1.2, vx: vx, vy: vy, rot: Math.random() * 6, vr: (Math.random() - .5) * 3, r: k === "petard" ? r * .95 : r });
      }
      function wave(){
        var L = level(), W = ctx.W, pc = Math.min(.3, .05 + L * .025);
        var n = Math.min(6, 1 + Math.floor(Math.random() * (1.5 + L * .45)));
        if(L >= 3 && Math.random() < .25){   // кучка — внутри может спрятаться петарда
          var cx = W * (.25 + Math.random() * .5), m = Math.min(5, 2 + Math.floor(L / 3)), pi = Math.random() < .7 ? Math.floor(Math.random() * m) : -1;
          var vxb = (Math.random() - .5) * W * .25, peak = ctx.H * (.2 + Math.random() * .15), gr = grav(), vyb = -Math.sqrt(2 * gr * (ctx.H - peak));
          for(var i = 0; i < m; i++) items.push({ k: i === pi ? "petard" : KINDS[Math.floor(Math.random() * KINDS.length)], x: cx + (i - (m - 1) / 2) * R() * 1.5, y: ctx.H + R() * 1.2,
            vx: vxb + (i - (m - 1) / 2) * 12, vy: vyb * (.96 + Math.random() * .08), rot: Math.random() * 6, vr: (Math.random() - .5) * 3, r: R() });
          return;
        }
        for(var j = 0; j < n; j++) queue.push({ at: time + j * (.12 + Math.random() * .25), k: Math.random() < pc ? "petard" : KINDS[Math.floor(Math.random() * KINDS.length)], x: W * (.12 + Math.random() * .76) });
      }
      function addParts(x, y, k, n){
        var cs = JUICE[k] || [ctx.col.accent, "#ffffff"];
        for(var i = 0; i < n && parts.length < 160; i++){ var a = Math.random() * 6.283, v = 60 + Math.random() * 220;
          parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: .5 + Math.random() * .4, t: 0, c: cs[i % cs.length], s: 2 + Math.random() * 3.5 }); }
      }
      function slice(it, ang){
        it.dead = true;
        if(it.k === "petard"){ boom = { x: it.x, y: it.y, t0: performance.now() }; addParts(it.x, it.y, "petard", 60); combo = 0; if(navigator.vibrate) try{ navigator.vibrate([60, 40, 90]); }catch(e){} ctx.hurt(); return; }
        var nx = -Math.sin(ang), ny = Math.cos(ang), sp = 90;
        [-1, 1].forEach(function(s){ pieces.push({ k: it.k, r: it.r, x: it.x, y: it.y, vx: it.vx * .5 + nx * sp * s, vy: Math.min(it.vy, 0) * .3 + ny * sp * s - 60, rot: it.rot, vr: s * 3 + it.vr, cut: ang - it.rot, side: s, t: 0 }); });
        addParts(it.x, it.y, it.k, 12);
        combo++; ctx.add(1);
        if(swapT <= 0 && ++cutN >= FULL){ cutN = 0; bowls++; swapT = 1; ctx.add(5); texts.push({ x: ctx.W / 2, y: ctx.H * .55, s: ctx.t("Миска готова! +5", "一碗做好了！+5"), t: 0 }); }
        if(combo >= 3){ ctx.add(1); texts.push({ x: it.x, y: it.y - it.r, s: ctx.t("Комбо ×" + combo + "!", "连击 ×" + combo + "！"), t: 0 }); }
      }
      // миска внизу: чем больше нарезано, тем выше горка салата (кубики раскладываются один раз)
      var cubes = [];
      for(var ci = 0; ci < 70; ci++) cubes.push({ u: Math.random() * 2 - 1, v: Math.random(), c: SALAD[ci % SALAD.length], a: Math.random() * 1.5, pea: ci % SALAD.length === 7 });
      // миска внизу: нарезанное копится горкой; на FULL кусочков миска полная — уезжает в угол, подъезжает новая пустая
      var FULL = 25, cutN = 0, bowls = 0, swapT = 0;
      function bowlShape(g, c, cx, top, bw, bh, fill){
        var n = Math.round(cubes.length * fill), mh = bh * (.15 + .75 * fill), cs = Math.max(2, bw * .035), b3 = !!window.advArtOk && advArtOk("bowl"), small = bw < 90;
        if(b3){ g.fillStyle = "rgba(60,30,10,.28)"; g.beginPath(); g.ellipse(cx, top + bh * .98, bw * .36, bh * .13, 0, 0, 7); g.fill(); }
        if(n){ g.save(); g.beginPath(); g.rect(cx - bw * .6, top - bh * 2, bw * 1.2, bh * 2 + 2); g.clip();
          g.fillStyle = "#f6eac6"; g.beginPath(); g.ellipse(cx, top, bw * .47, mh, 0, Math.PI, 0); g.fill();
          for(var i = 0; i < n; i++){ var q = cubes[i], x = cx + q.u * bw * .42 * Math.sqrt(1 - q.v * .7), y = top - q.v * mh * Math.sqrt(1 - q.u * q.u) * .9;
            if(b3 && !small){ for(var d3 = 0; d3 < 4; d3++){ var q2 = cubes[(i * 7 + d3 * 19) % cubes.length], u2 = ((q.u + 1 + d3 * .5) % 2) - 1, v2 = (q2.v + d3 * .25) % 1; S3(g, "cube" + (i + d3 * 3) % 8, cx + u2 * bw * .43 * Math.sqrt(1 - v2 * .8), top - v2 * mh * Math.sqrt(1 - u2 * u2) * .85, cs * 1.5); } continue; }
            g.fillStyle = q.c; if(q.pea){ g.beginPath(); g.arc(x, y, cs * .45, 0, 7); g.fill(); }
            else { g.save(); g.translate(x, y); g.rotate(q.a); g.fillRect(-cs / 2, -cs / 2, cs, cs); g.restore(); } }
          g.restore(); }
        if(b3){ S3(g, "bowl", cx, top, bw / 3.3); return; }
        g.fillStyle = c.accent; g.beginPath(); g.moveTo(cx - bw / 2, top); g.lineTo(cx + bw / 2, top); g.quadraticCurveTo(cx + bw * .45, top + bh, cx, top + bh); g.quadraticCurveTo(cx - bw * .45, top + bh, cx - bw / 2, top); g.fill();
        g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.ellipse(cx, top, bw / 2, bh * .08, 0, 0, 7); g.fill();
        g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = Math.max(1, bw / 150); g.beginPath(); g.moveTo(cx - bw * .4, top + bh * .3); g.quadraticCurveTo(cx - bw * .3, top + bh * .7, cx - bw * .12, top + bh * .8); g.stroke();
      }
      function bowl(g, W, H, c){
        var bw = Math.min(W * .62, 300), bh = bw * .3, cx = W / 2, top = H - bh - 10;
        var mw = Math.min(56, W * .14), mx = W - mw / 2 - 12, mtop = H - mw * .3 - 10;   // готовые миски — маленькие, в правом углу
        if(bowls && (swapT <= 0 || bowls > 1)){ bowlShape(g, c, mx, mtop, mw, mw * .3, 1);
          if(bowls > 1){ g.fillStyle = c.accent; g.font = ctx.font(15, 800); g.textAlign = "right"; g.fillText("×" + (swapT > 0 ? bowls - 1 : bowls), W - 12, mtop - mw * .34); g.textAlign = "left"; } }
        if(swapT > 0){
          var e = 1 - swapT, k = e < .5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2, sc = 1 + (mw / bw - 1) * k;
          bowlShape(g, c, cx + (mx - cx) * k, top + (mtop - top) * k, bw * sc, bh * sc, 1);
          bowlShape(g, c, -bw + (cx + bw) * k, top, bw, bh, 0);
        } else bowlShape(g, c, cx, top, bw, bh, Math.min(1, cutN / FULL));
      }
      function segHit(ax, ay, bx, by, cx, cy, r){
        var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, u = l2 ? ((cx - ax) * dx + (cy - ay) * dy) / l2 : 0;
        u = Math.max(0, Math.min(1, u)); var px = ax + dx * u - cx, py = ay + dy * u - cy; return px * px + py * py < r * r;
      }
      return {
        reset: function(){ items = []; pieces = []; parts = []; texts = []; trail = []; queue = []; down = false; combo = 0; waveT = .6; time = 0; boom = null; lastP = null; cutN = 0; bowls = 0; swapT = 0; if(!snow) mkSnow(); },
        resize: function(){},
        step: function(dt){
          time += dt; waveT -= dt; if(swapT > 0) swapT = Math.max(0, swapT - dt / .9);
          if(waveT <= 0 && !items.length && !queue.length || waveT < -2.5){ wave(); waveT = Math.max(.9, 2.1 - level() * .1); }
          for(var q = queue.length - 1; q >= 0; q--) if(queue[q].at <= time){ throwOne(queue[q].k, queue[q].x); queue.splice(q, 1); }
          var gr = grav();
          for(var i = items.length - 1; i >= 0; i--){ var it = items[i];
            it.vy += gr * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
            if(it.dead){ items.splice(i, 1); continue; }
            if(it.vy > 0 && it.y > ctx.H + it.r * 1.6) items.splice(i, 1);
          }
          for(var j = pieces.length - 1; j >= 0; j--){ var p = pieces[j]; p.t += dt; p.vy += gr * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if(p.y > ctx.H + p.r * 2 || p.t > 3) pieces.splice(j, 1); }
          for(var k = parts.length - 1; k >= 0; k--){ var a = parts[k]; a.t += dt; a.vy += gr * .6 * dt; a.x += a.vx * dt; a.y += a.vy * dt; if(a.t > a.life) parts.splice(k, 1); }
          for(var m = texts.length - 1; m >= 0; m--){ texts[m].t += dt; texts[m].y -= 30 * dt; if(texts[m].t > 1) texts.splice(m, 1); }
        },
        // картинка на главной игры
        cover: function(g, w, h, tm){
          var c = ctx.col, bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, c.dark ? "#3a2b3f" : "#ffe3c2"); bg.addColorStop(1, c.dark ? "#5a3f4a" : "#fff4e2"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
          var bw = Math.min(w * 0.46, h * 1.3), bh = bw * 0.3; bowlShape(g, c, w / 2, h * 0.94 - bh, bw, bh, 0.8);
          [["carrot", 0.12, 0.36, 0.5], ["egg", 0.29, 0.26, -0.3], ["pickle", 0.72, 0.27, 0.6], ["sausage", 0.88, 0.38, -0.5], ["potato", 0.13, 0.78, 0.2], ["apple", 0.87, 0.8, -0.1]].forEach(function(q, i){
            g.save(); g.translate(w * q[1], h * q[2] + Math.sin(tm * 1.6 + i * 1.3) * 3); g.rotate(q[3] + Math.sin(tm + i) * 0.12); drawItem(g, q[0], h * 0.15, c, tm); g.restore(); });
        },
        draw: function(g){
          var W = ctx.W, H = ctx.H, c = ctx.col, now = performance.now() / 1000;
          if(window.advBg) advBg(g, "slice" + (c.dark ? 1 : 0), W, H, function(x, W, H){ kitchen(x, W, H, c.dark); });
          // снег за окном
          var ww = Math.min(W * .56, H * .46), wh = ww * 1.05, wx = W / 2 - ww / 2, wy = H * .13; g.save(); g.beginPath(); g.rect(wx, wy, ww / 2 - 4, wh); g.rect(wx + ww / 2 + 4, wy, ww / 2 - 4, wh); g.clip(); g.fillStyle = "rgba(255,255,255,.8)";
          snow.forEach(function(s){ var y = wy + ((s.y + now * s.v) % 1) * wh, x = wx + s.x * ww + Math.sin(now * .6 + s.y * 9) * 5; g.beginPath(); g.arc(x, y, 1.6 * s.s, 0, 7); g.fill(); }); g.restore();
          bowl(g, W, H, c);
          items.forEach(function(it){ g.save(); g.translate(it.x, it.y); g.rotate(it.k === "petard" ? Math.sin(it.rot) * .35 : it.rot); drawItem(g, it.k, it.r, c, now); g.restore(); });
          pieces.forEach(function(p){ g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.max(0, 1 - p.t / 2.5);
            g.save(); g.rotate(p.cut); g.beginPath(); g.rect(p.side < 0 ? -p.r * 2 : 0, -p.r * 2, p.r * 2, p.r * 4); g.restore(); g.clip();
            drawItem(g, p.k, p.r, c, now, true); g.restore(); });
          parts.forEach(function(a){ g.globalAlpha = Math.max(0, 1 - a.t / a.life); g.fillStyle = a.c; g.beginPath(); g.arc(a.x, a.y, a.s, 0, 7); g.fill(); });
          g.globalAlpha = 1;
          // след пальца
          var tn = performance.now(); while(trail.length && tn - trail[0].t > 180) trail.shift();
          if(trail.length > 1){ g.strokeStyle = c.accent; g.lineCap = "butt"; g.lineJoin = "round";
            for(var i = 1; i < trail.length; i++){ var f = 1 - (tn - trail[i].t) / 180; g.globalAlpha = Math.max(0, f); g.lineWidth = 2 + 7 * f;
              g.beginPath(); g.moveTo(trail[i - 1].x, trail[i - 1].y); g.lineTo(trail[i].x, trail[i].y); g.stroke(); }
            g.globalAlpha = 1; }
          texts.forEach(function(x){ g.globalAlpha = Math.max(0, 1 - x.t); g.fillStyle = c.accent; g.font = ctx.font(22, 800); g.textAlign = "center"; g.fillText(x.s, x.x, x.y); });
          g.globalAlpha = 1; g.textAlign = "left";
          if(boom){ var e = (performance.now() - boom.t0) / 1000;
            if(e < .6){ g.fillStyle = "rgba(255,240,200," + (.75 * (1 - e / .6)) + ")"; g.fillRect(0, 0, W, H);
              g.strokeStyle = "#ff8a3d"; g.lineWidth = 6 * (1 - e / .6); g.beginPath(); g.arc(boom.x, boom.y, 20 + e * 260, 0, 7); g.stroke(); } }
          if(!items.length && !pieces.length && time < 1.2 && ctx.getScore() === 0){ /* пустой старт — ничего */ }
        },
        down: function(p){ down = true; combo = 0; lastP = p; trail = [{ x: p.x, y: p.y, t: performance.now() }]; },
        move: function(p){
          if(!down) return;
          trail.push({ x: p.x, y: p.y, t: performance.now() }); if(trail.length > 40) trail.shift();
          var a = lastP; lastP = p; if(!a) return;
          var ang = Math.atan2(p.y - a.y, p.x - a.x);
          for(var i = 0; i < items.length; i++){ var it = items[i]; if(it.dead) continue;
            if(segHit(a.x, a.y, p.x, p.y, it.x, it.y, it.r * (it.k === "petard" ? .75 : .9))){ slice(it, ang); if(it.k === "petard"){ down = false; lastP = null; return; } } }
        },
        up: function(){ down = false; lastP = null; combo = 0; }
      };
    }
  };
})();
