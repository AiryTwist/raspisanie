/* Адвент: «Наряди ёлку» — без счёта. Игрушки перетаскиваются из полки внизу на ёлку,
   снимаются перетаскиванием за пределы ёлки. Украшения хранятся в localStorage "advTree"
   в относительных координатах ёлки: {o:[[тип,u,v],…], g:1|0} (u — от центра в ширинах основания, v — от верхушки в высотах). */
(function(){
  window.ADVG = window.ADVG || {};
  var KEY = "advTree";
  var BALLS = { red: "#e5484d", gold: "#f2b632", blue: "#4a90e2", silver: "#b8c2cf" };
  var LIGHTS = ["#ff6b6b", "#ffd166", "#6ec1ff", "#7ee08a", "#ff9ff3"];
  // полка: тип и подпись не нужны — только картинка
  var TYPES = ["b:accent", "b:red", "b:gold", "b:blue", "b:silver", "star", "icicle", "candy", "cone", "snowman"];

  function load(){ try{ var d = JSON.parse(localStorage.getItem(KEY) || "null"); if(d && d.o) return d; }catch(e){} return { o: [], g: 1 }; }
  function save(d){ try{ localStorage.setItem(KEY, JSON.stringify(d)); }catch(e){} }

  // ---------- рисование ----------
  function star(g, x, y, R, r){
    g.beginPath();
    for(var i = 0; i < 10; i++){ var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath();
  }
  function drawOrn(g, t, x, y, s, col, hang){
    g.save();
    if(t.indexOf("b:") === 0){
      var c = t === "b:accent" ? col.accent : t === "b:red" && col.redAcc ? "#3fae6a" : BALLS[t.slice(2)];
      if(hang){ g.strokeStyle = "rgba(120,120,120,.55)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - s * 1.9); g.lineTo(x, y - s); g.stroke(); }
      g.fillStyle = c; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
      g.fillStyle = "#c9ccd3"; g.fillRect(x - s * 0.28, y - s * 1.12, s * 0.56, s * 0.3);
      g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.arc(x - s * 0.35, y - s * 0.35, s * 0.28, 0, 7); g.fill();
    } else if(t === "star"){
      g.fillStyle = "#f5c542"; g.strokeStyle = "#d39a12"; g.lineWidth = Math.max(1.2, s * 0.1); g.lineJoin = "round";
      star(g, x, y, s * 1.25, s * 0.52); g.fill(); g.stroke();
      g.fillStyle = "rgba(255,255,255,.45)"; star(g, x - s * 0.12, y - s * 0.12, s * 0.5, s * 0.22); g.fill();
    } else if(t === "icicle"){
      if(hang){ g.strokeStyle = "rgba(120,120,120,.55)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - s * 1.7); g.lineTo(x, y - s * 0.9); g.stroke(); }
      g.fillStyle = "#bfe3f5"; g.strokeStyle = "#7cbfe0"; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x - s * 0.45, y - s * 0.9); g.lineTo(x + s * 0.45, y - s * 0.9); g.lineTo(x + s * 0.12, y + s * 0.6); g.lineTo(x, y + s * 1.5); g.lineTo(x - s * 0.12, y + s * 0.6); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.moveTo(x - s * 0.22, y - s * 0.8); g.lineTo(x - s * 0.05, y - s * 0.8); g.lineTo(x - s * 0.05, y + s * 0.7); g.closePath(); g.fill();
    } else if(t === "candy"){
      g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = s * 0.5;
      var path = function(){ g.beginPath(); g.moveTo(x + s * 0.2, y + s * 1.2); g.lineTo(x + s * 0.2, y - s * 0.4); g.arc(x - s * 0.25, y - s * 0.4, s * 0.45, 0, Math.PI, true); };
      g.strokeStyle = "rgba(0,0,0,.18)"; g.lineWidth = s * 0.62; path(); g.stroke(); g.lineWidth = s * 0.5;
      g.strokeStyle = "#ffffff"; path(); g.stroke();
      g.strokeStyle = "#e5484d"; g.setLineDash([s * 0.32, s * 0.32]); path(); g.stroke(); g.setLineDash([]);
      g.lineWidth = 1; g.strokeStyle = "rgba(0,0,0,.12)"; g.lineCap = "butt";
    } else if(t === "cone"){
      if(hang){ g.strokeStyle = "rgba(120,120,120,.55)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - s * 1.9); g.lineTo(x, y - s * 1.1); g.stroke(); }
      g.fillStyle = "#9a6438"; g.beginPath(); g.ellipse(x, y, s * 0.72, s * 1.1, 0, 0, 7); g.fill();
      g.strokeStyle = "#6e4322"; g.lineWidth = Math.max(1, s * 0.12);
      for(var k = -2; k <= 2; k++){ g.beginPath(); g.arc(x, y + k * s * 0.4 - s * 0.25, s * 0.55, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
    } else if(t === "snowman"){
      g.fillStyle = "#ffffff"; g.strokeStyle = "#9fb0c2"; g.lineWidth = Math.max(1, s * 0.09);
      g.beginPath(); g.arc(x, y + s * 0.45, s * 0.7, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.arc(x, y - s * 0.5, s * 0.48, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#e5484d"; g.fillRect(x - s * 0.42, y - s * 0.17, s * 0.84, s * 0.16);   // шарф
      g.fillStyle = "#3a3f4a"; g.fillRect(x - s * 0.4, y - s * 0.98, s * 0.8, s * 0.12); g.fillRect(x - s * 0.26, y - s * 1.32, s * 0.52, s * 0.36);   // шляпа
      g.beginPath(); g.arc(x - s * 0.17, y - s * 0.56, s * 0.07, 0, 7); g.arc(x + s * 0.17, y - s * 0.56, s * 0.07, 0, 7); g.fill();
      g.fillStyle = "#f08a24"; g.beginPath(); g.moveTo(x, y - s * 0.45); g.lineTo(x + s * 0.35, y - s * 0.38); g.lineTo(x, y - s * 0.33); g.fill();
    }
    g.restore();
  }

  // ёлка: 4 яруса, нижние рисуем первыми, верхние ложатся поверх
  var TIERS = [[0, .3, .36], [.17, .52, .57], [.37, .76, .79], [.57, 1, 1]];   // верх, низ (доли высоты), полуширина (доля полуширины основания)
  function tierPath(g, L, i){
    var tr = TIERS[i], top = L.ty + L.th * tr[0], bot = L.ty + L.th * tr[1], hw = L.wb / 2 * tr[2], cx = L.cx;
    var n = 3 + i, step = hw * 2 / n, sag = Math.min(step * 0.28, L.th * 0.03);
    g.beginPath(); g.moveTo(cx, top - (i === 0 ? L.th * 0.02 : 0)); g.lineTo(cx + hw, bot);
    for(var k = 0; k < n; k++){ var x1 = cx + hw - step * k, x2 = x1 - step; g.quadraticCurveTo((x1 + x2) / 2, bot + sag * 2, x2, bot); }
    g.closePath();
  }
  function inTree(L, x, y){
    for(var i = 0; i < 4; i++){
      var tr = TIERS[i], top = L.ty + L.th * tr[0], bot = L.ty + L.th * tr[1], hw = L.wb / 2 * tr[2];
      if(y >= top && y <= bot + 4){ var w = hw * (y - top) / (bot - top) + 6; if(Math.abs(x - L.cx) <= w) return true; }
    }
    return false;
  }
  function garland(g, L, time, col){
    var rows = [[.24, .27], [.45, .5], [.67, .74], [.88, .96]];   // где ряд начинается слева и заканчивается справа (доли высоты)
    var idx = 0;
    rows.forEach(function(r, ri){
      var y1 = L.ty + L.th * r[0], y2 = L.ty + L.th * r[1];
      var w1 = halfAt(L, y1) * 0.92, w2 = halfAt(L, y2) * 0.92;
      var x1 = L.cx - w1, x2 = L.cx + w2, mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + L.th * 0.06;
      g.strokeStyle = col.dark ? "rgba(255,255,255,.25)" : "rgba(40,60,40,.35)"; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(mx, my, x2, y2); g.stroke();
      var n = Math.max(4, Math.round((x2 - x1) / (L.wb * 0.09)));
      for(var k = 1; k < n; k++){
        var t = k / n, x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2, y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2;
        var c = LIGHTS[idx % LIGHTS.length], a = 0.55 + 0.45 * Math.sin(time * 2.2 + idx * 1.7), rr = Math.max(2.5, L.wb * 0.014);
        g.globalAlpha = a * 0.35; g.fillStyle = c; g.beginPath(); g.arc(x, y + rr * 0.6, rr * 2.4, 0, 7); g.fill();
        g.globalAlpha = 0.6 + 0.4 * a; g.beginPath(); g.arc(x, y + rr * 0.6, rr, 0, 7); g.fill();
        g.globalAlpha = 1; idx++;
      }
    });
  }
  function halfAt(L, y){   // ширина силуэта (самый широкий ярус на этой высоте)
    var w = 0;
    for(var i = 0; i < 4; i++){ var tr = TIERS[i], top = L.ty + L.th * tr[0], bot = L.ty + L.th * tr[1]; if(y >= top && y <= bot) w = Math.max(w, L.wb / 2 * tr[2] * (y - top) / (bot - top)); }
    return w;
  }
  function gift(g, x, y, w, h, c, rib){
    g.fillStyle = c; g.fillRect(x, y, w, h);
    g.fillStyle = "rgba(0,0,0,.08)"; g.fillRect(x, y, w, h * 0.22);
    g.fillStyle = rib; g.fillRect(x + w / 2 - w * 0.07, y, w * 0.14, h); g.fillRect(x, y + h * 0.3, w, h * 0.13);
    g.strokeStyle = rib; g.lineWidth = Math.max(2, w * 0.07); g.lineCap = "round";
    g.beginPath(); g.ellipse(x + w / 2 - w * 0.14, y - h * 0.08, w * 0.15, h * 0.1, -0.5, 0, 7); g.stroke();
    g.beginPath(); g.ellipse(x + w / 2 + w * 0.14, y - h * 0.08, w * 0.15, h * 0.1, 0.5, 0, 7); g.stroke();
  }
  function scene(g, L, d, time, col, snow, W, H, allOn){
    // снег за ёлкой
    if(snow){ g.fillStyle = col.dark ? "rgba(255,255,255,.7)" : "rgba(150,175,205,.55)";
      snow.forEach(function(f){ g.beginPath(); g.arc(f.x * W, f.y * H, f.r, 0, 7); g.fill(); }); }
    // сугроб
    g.fillStyle = col.dark ? "#2a2f3d" : "#e8eef5";
    g.beginPath(); g.ellipse(L.cx, L.base + L.th * 0.07, L.wb * 0.78, L.th * 0.07, 0, 0, 7); g.fill();
    // ствол
    g.fillStyle = "#8a5a3b"; g.fillRect(L.cx - L.wb * 0.06, L.ty + L.th * 0.97, L.wb * 0.12, L.base - (L.ty + L.th * 0.97) + L.th * 0.02);
    var greens = col.dark ? ["#3e9e69", "#36905e", "#2f8354", "#29764b"] : ["#3a9a63", "#338c59", "#2c7f4f", "#257245"];
    for(var i = 3; i >= 0; i--){ g.fillStyle = greens[i]; tierPath(g, L, i); g.fill();
      g.save(); tierPath(g, L, i); g.clip(); g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(L.cx - L.wb, L.ty - L.th, L.wb, L.th * 3); g.restore(); }
    // подарки
    var gw = L.wb * 0.22;
    gift(g, L.cx - L.wb * 0.42, L.base - gw * 0.8, gw, gw * 0.8, col.accent, "#ffffff");
    gift(g, L.cx + L.wb * 0.22, L.base - gw * 0.62, gw * 0.8, gw * 0.62, "#e5484d", "#f2b632");
    gift(g, L.cx + L.wb * 0.08, L.base - gw * 0.42, gw * 0.55, gw * 0.42, "#f2b632", "#4a90e2");
    if(d.g) garland(g, L, allOn ? 0.75 : time, col);
    var s = L.s;
    d.o.forEach(function(o){ var p = toXY(L, o[1], o[2]); drawOrn(g, o[0], p.x, p.y, o[0] === "star" ? s * 1.5 : s, col, true); });
  }
  function toXY(L, u, v){ return { x: L.cx + u * L.wb, y: L.ty + v * L.th }; }
  function layout(W, H, pad, x0){   // W×H — область под ёлку, x0 — её левый край
    var ty = H * 0.09 + (pad || 0), base = H * 0.93, th = (base - ty) / 1.1;
    var wb = Math.min(W * 0.84, th * 0.82);
    return { cx: (x0 || 0) + W / 2, ty: ty, th: th, wb: wb, base: base, s: Math.max(8, Math.min(22, wb * 0.045)) };
  }
  function isRed(hex){ var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec((hex || "").trim()); if(!m) return false;
    var r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16); return r > 170 && g < 110 && b < 120; }

  ADVG.tree = {
    title: { ru: "Наряди ёлку", zh: "装饰新年树" },
    hint: { ru: "Перетаскивайте игрушки на ёлку", zh: "把装饰拖到树上" },
    lives: 0, score: false,
    create: function(ctx){
      var d = load(), time = 0, drag = null, snow = [], col = ctx.col, saving = false;
      col.redAcc = isRed(col.accent);
      function mkSnow(){ snow = []; var n = Math.round(Math.min(60, ctx.W * ctx.H / 6000)); for(var i = 0; i < n; i++) snow.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2, v: 0.02 + Math.random() * 0.04, ph: Math.random() * 6 }); }
      mkSnow();
      function pal(){   // полка: снизу 1–2 ряда ячеек не меньше 48px; если экран широкий и низкий — столбиками справа
        var n = TYPES.length, W = ctx.W, H = ctx.H, items = [], i;
        if(W > H * 1.2){
          var rows = Math.max(1, Math.floor((H - 12) / 54)), cols = Math.ceil(n / rows), cs = 56, w = cols * cs + 12, rh = Math.min(64, (H - 12) / rows);
          var y0 = (H - rh * Math.min(rows, n)) / 2, x0 = W - w + 6;
          for(i = 0; i < n; i++) items.push({ t: TYPES[i], x: x0 + cs * Math.floor(i / rows) + cs / 2, y: y0 + rh * (i % rows) + rh / 2, r: Math.min(cs, rh) / 2 - 2 });
          return { side: true, w: w, h: 0, items: items };
        }
        var cols2 = Math.max(1, Math.min(n, Math.floor((W - 16) / 50))), rows2 = Math.ceil(n / cols2), cell = Math.min(64, (W - 16) / cols2), rh2 = 56;
        var h = rows2 * rh2 + 12, yy = H - h + 6;
        for(i = 0; i < n; i++){ var row = Math.floor(i / cols2), inRow = Math.min(cols2, n - row * cols2), xs = (W - cell * inRow) / 2;
          items.push({ t: TYPES[i], x: xs + cell * (i % cols2) + cell / 2, y: yy + rh2 * row + rh2 / 2, r: Math.min(cell, rh2) / 2 - 2 }); }
        return { side: false, w: 0, h: h, items: items };
      }
      function lay(P){ return layout(ctx.W - P.w, ctx.H - P.h, 0, 0); }
      function L(){ return lay(pal()); }
      function persist(){ save(d); }
      function toUV(Lt, x, y){ return [(x - Lt.cx) / Lt.wb, (y - Lt.ty) / Lt.th]; }
      function shareImg(){
        if(saving) return; saving = true;
        var S = 1080, H2 = 1350, c = document.createElement("canvas"); c.width = S; c.height = H2;
        var g = c.getContext("2d");
        var gr = g.createLinearGradient(0, 0, 0, H2);
        if(col.dark){ gr.addColorStop(0, "#1d2033"); gr.addColorStop(1, "#0e0d14"); } else { gr.addColorStop(0, "#eaf1f9"); gr.addColorStop(1, "#ffffff"); }
        g.fillStyle = gr; g.fillRect(0, 0, S, H2);
        g.fillStyle = col.accent; g.globalAlpha = 0.08; g.beginPath(); g.arc(S / 2, H2 * 0.56, S * 0.46, 0, 7); g.fill(); g.globalAlpha = 1;
        var fl = []; for(var i = 0; i < 70; i++) fl.push({ x: Math.random(), y: Math.random(), r: 2 + Math.random() * 4 });
        var Lt = layout(S, H2, 170, 0); Lt.s = Math.max(16, Math.min(44, Lt.wb * 0.045));
        scene(g, Lt, d, 0, col, fl, S, H2, true);
        g.fillStyle = col.dark ? "#eceaf6" : "#1c1c1e"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = ctx.font(78, 800);
        g.fillText(ctx.t("С Новым годом!", "新年快乐！"), S / 2, 110);
        c.toBlob(function(blob){
          saving = false; if(!blob) return;
          var name = ctx.lang === "zh" ? "xinnian-shu.png" : "yolka.png", file = null;
          try{ file = new File([blob], name, { type: "image/png" }); }catch(e){}
          function dl(){ var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
          if(file && navigator.canShare && navigator.canShare({ files: [file] })){ navigator.share({ files: [file] }).catch(function(e){ if(!e || e.name !== "AbortError") dl(); }); }
          else dl();
        }, "image/png");
      }
      return {
        reset: function(){},
        resize: function(){ mkSnow(); },
        buttons: [
          { ru: "Гирлянда", zh: "彩灯", act: function(){ d.g = d.g ? 0 : 1; persist(); } },
          { ru: "Очистить", zh: "清空", act: function(){ d.o = []; persist(); } },
          { ru: "Сохранить картинку", zh: "保存图片", act: shareImg }
        ],
        step: function(dt){
          time += dt;
          snow.forEach(function(f){ f.y += f.v * dt; f.x += Math.sin(time + f.ph) * 0.004 * dt; if(f.y > 1.02){ f.y = -0.02; f.x = Math.random(); } });
        },
        draw: function(g){
          var P = pal(), Lt = lay(P);
          scene(g, Lt, d, time, col, snow, ctx.W - P.w, ctx.H - P.h, false);
          if(!d.o.length && !drag){
            g.fillStyle = col.muted; g.textAlign = "center"; g.textBaseline = "middle"; g.font = ctx.font(14, 600);
            g.fillText(ctx.t("Перетащите игрушки на ёлку", "把装饰拖到树上"), Lt.cx, Math.max(14, Lt.ty * 0.45));
          }
          // полка
          g.fillStyle = col.card; g.beginPath(); var rr = 18;
          if(P.side){ var px = ctx.W - P.w;
            g.moveTo(px + rr, 0); g.lineTo(ctx.W, 0); g.lineTo(ctx.W, ctx.H); g.lineTo(px + rr, ctx.H); g.quadraticCurveTo(px, ctx.H, px, ctx.H - rr); g.lineTo(px, rr); g.quadraticCurveTo(px, 0, px + rr, 0); g.closePath(); g.fill();
          } else { var py = ctx.H - P.h;
            g.moveTo(0, py + rr); g.quadraticCurveTo(0, py, rr, py); g.lineTo(ctx.W - rr, py); g.quadraticCurveTo(ctx.W, py, ctx.W, py + rr); g.lineTo(ctx.W, ctx.H); g.lineTo(0, ctx.H); g.closePath(); g.fill();
            g.strokeStyle = col.line; g.lineWidth = 1; g.beginPath(); g.moveTo(rr, py + 0.5); g.lineTo(ctx.W - rr, py + 0.5); g.stroke(); }
          P.items.forEach(function(it){
            g.fillStyle = col.soft; g.beginPath(); g.arc(it.x, it.y, it.r, 0, 7); g.fill();
            var s = it.r * (it.t === "star" ? 0.48 : it.t === "icicle" || it.t === "cone" ? 0.5 : 0.56);
            drawOrn(g, it.t, it.x, it.y + (it.t === "icicle" ? -s * 0.25 : it.t === "snowman" ? s * 0.15 : 0), s, col, false);
          });
          if(drag){ var s2 = drag.t === "star" ? Lt.s * 1.5 : Lt.s, ok = drag.t === "star" ? inTree(Lt, drag.x, drag.y) || drag.y < Lt.ty + Lt.th * 0.2 : inTree(Lt, drag.x, drag.y);
            g.globalAlpha = ok ? 1 : 0.5; drawOrn(g, drag.t, drag.x, drag.y, s2, col, ok); g.globalAlpha = 1; }
        },
        down: function(p){
          var P = pal(), Lt = lay(P), i;
          for(i = 0; i < P.items.length; i++){ var it = P.items[i]; if(Math.abs(p.x - it.x) < it.r + 4 && Math.abs(p.y - it.y) < it.r + 4){ drag = { t: it.t, x: p.x, y: p.y - 34, dx: 0, dy: -34 }; return; } }
          for(i = d.o.length - 1; i >= 0; i--){ var o = d.o[i], q = toXY(Lt, o[1], o[2]), r = (o[0] === "star" ? Lt.s * 1.5 : Lt.s) * 1.5 + 6;
            if((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y) < r * r){ d.o.splice(i, 1); drag = { t: o[0], x: q.x, y: q.y, dx: q.x - p.x, dy: q.y - p.y }; return; } }
        },
        move: function(p){ if(drag){ drag.x = p.x + drag.dx; drag.y = p.y + drag.dy; } },
        up: function(){
          if(!drag) return;
          var Lt = L(), t = drag.t;
          if(t === "star"){
            if(inTree(Lt, drag.x, drag.y) || (drag.y < Lt.ty + Lt.th * 0.2 && Math.abs(drag.x - Lt.cx) < Lt.wb * 0.4)){
              d.o = d.o.filter(function(o){ return o[0] !== "star"; }); d.o.push(["star", 0, -0.01]); }
          } else if(inTree(Lt, drag.x, drag.y)){
            var uv = toUV(Lt, drag.x, drag.y); d.o.push([t, Math.round(uv[0] * 1000) / 1000, Math.round(uv[1] * 1000) / 1000]);
          }
          drag = null; persist();
        }
      };
    }
  };
})();
