/* Адвент-календарь: общая рамка для мини-игр.
   Игра — файл adv/g-<имя>.js, который кладёт описание в ADVG.<имя>:
     ADVG.snow = {
       title:{ru,zh}, hint:{ru,zh},      // название и одна строка «как играть» (показывается перед стартом)
       keys:{ru,zh},                     // необязательно: управление с клавиатуры — строка видна только на компьютере (мышь/тачпад)
       // клавиатура: рамка сама даёт Esc/P — пауза, Enter/пробел — старт и «ещё раз»; игре приходят key(e) и keyUp(e),
       // где e.key для букв взят из e.code — WASD работает и на русской раскладке
       lives:3,                          // сколько жизней (0 — без жизней), сердечки рисует рамка
       score:true,                       // показывать счёт и рекорд (false — для «Наряди ёлку»)
       create(ctx){ return {             // ctx описан ниже
         reset(){},                      // новая партия (вызывается перед каждой, в том числе первой)
         step(dt){},                     // dt — секунды (не больше 0.05)
         draw(g){},                      // g — CanvasRenderingContext2D, уже в CSS-пикселях
         down(p){}, move(p){}, up(p){},  // p = {x,y} в CSS-пикселях холста; необязательные
         buttons:[{ru,zh,act(){}}]       // необязательные кнопки под холстом (для ёлки);
                                         // у кнопки ещё можно: label() — живая надпись, disabled() — неактивна,
                                         // idle:true — неактивна во время партии (покупки только до старта и после конца)
       }; }
     };
     home:true — у игры есть главная страница: «Выйти», крестик и «назад» из партии ведут на неё, а закрывает игру только она сама.
     Сверху на ней картинка, если игра вернула cover(g, w, h, t) (t — секунды, рисунок живой).
     Там же магазин, если игра вернула shop:{ money(), coin(g,r), items:[{name(), price, have(), can(), act(), icon(g,r)}],
     skins:[{name(), price, own(), on(), can(), act(), icon(g,r)}] } (skins — страница «Наряды»).
   ctx: W, H (геттеры, меняются при повороте), col {accent, soft, ink, muted, bg, card, line, dark},
        score(n) / add(k) / getScore(), lives(n) / hurt() (минус жизнь, на нуле — конец), over() — конец партии,
        t(ru,zh) — строка на языке студента, lang, font(px, weight) — строка шрифта приложения, shake() — лёгкая тряска,
        state — "intro" | "play" | "pause" | "count" (отсчёт после паузы) | "over", refresh() — обновить надписи кнопок (они и так обновляются каждый кадр).
   Открытие: advPlay("snow", {lang:"ru", best:12, onBest:n=>…, onClose:()=>…, lb}). Рекорд хранит приложение.
   lb (необязательно, adv/lb.js → lbApi(игра)): rank() → Promise<{r,total}|null>, board() → Promise<html>, icon — рисунок короны.
   С ним рядом с очками видно место в рейтинге; нажатие — рейтинг прямо в игре (партия встаёт на паузу). */
(function(){
  window.ADVG = window.ADVG || {};
  var CSS = ".advg{position:fixed;inset:0;z-index:300;background:var(--bg);display:flex;flex-direction:column;touch-action:none;user-select:none;-webkit-user-select:none;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}"
    + ".advg .agbar{display:flex;align-items:center;gap:10px;padding:10px 12px;min-height:52px}"
    + ".advg .agx{width:40px;height:40px;border:0;border-radius:50%;background:var(--card);color:var(--ink);display:flex;align-items:center;justify-content:center;box-shadow:var(--shadow);cursor:pointer}"
    + ".advg .agx svg{width:20px;height:20px}"
    + ".advg .agt{flex:1;font-weight:800;font-size:17px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".advg .agsc{font-weight:800;font-size:20px;color:var(--accent);min-width:28px;text-align:right}"
    + ".advg .agbest{font-size:12px;color:var(--muted);font-weight:700;text-align:right;line-height:1.1}"
    + ".advg .aglv{display:flex;gap:2px}.advg .aglv svg{width:18px;height:18px}"
    + ".advg .agcv{flex:1;position:relative;min-height:0}.advg canvas{position:absolute;inset:0;width:100%;height:100%;display:block}"
    + ".advg .agbtns{display:flex;gap:8px;justify-content:center;padding:10px 12px;flex-wrap:wrap}"
    + ".advg .agbtns[hidden]{display:none}.advg .agbtns button:disabled{opacity:.45;cursor:default}.advg .agpanel h3{color:var(--ink);text-transform:none;letter-spacing:0;font-size:20px}"
    + ".advg .agbtns button,.advg .agpanel button{border:0;border-radius:14px;padding:12px 18px;font:inherit;font-weight:700;font-size:15px;background:var(--accent-soft);color:var(--accent);cursor:pointer}"
    + ".advg .agpanel button.main{background:var(--accent);color:#fff}"
    + ".advg .agov{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:20px}"
    + ".advg .agpanel{background:var(--card);border-radius:22px;box-shadow:0 10px 40px rgba(0,0,0,.18);padding:22px 20px;max-width:320px;width:100%;text-align:center;color:var(--ink)}"
    + ".advg .agpanel h3{margin:0 0 6px;font-size:20px}.advg .agpanel p{margin:0 0 16px;color:var(--muted);font-size:15px;line-height:1.35}"
    + ".advg .agpanel .agcover{position:static;height:112px;border-radius:16px;margin:0 0 12px}"
    + ".advg .agpanel .big{font-size:44px;font-weight:800;color:var(--accent);line-height:1.1;margin:4px 0}"
    + ".advg .agpanel .rec{color:var(--accent);font-weight:800}.advg .agpanel p.keys{font-size:13px;margin-top:-8px}"
    + ".advg .agpanel .row2{display:flex;gap:8px;justify-content:center}"
    + ".advg .agrk{border:0;background:var(--accent-soft);color:var(--accent);border-radius:14px;padding:4px 10px 4px 8px;display:flex;align-items:center;gap:5px;font:inherit;cursor:pointer;line-height:1.05;text-align:left}"
    + ".advg .agrk svg{width:18px;height:18px;flex:0 0 18px}.advg .agrk b{font-size:16px;font-weight:800;display:block}.advg .agrk small{font-size:11px;font-weight:700;display:block;opacity:.8}"
    + ".advg .agpanel{max-height:100%;overflow:auto}.advg .agpanel.wide{max-width:420px;padding:18px 14px}.advg .agbd{text-align:left;margin:4px 0 14px;min-height:80px}"
    + ".advg .agpanel button.agrkl{background:none;padding:2px 6px;margin:-8px 0 14px;color:var(--accent);font-weight:700;font-size:15px;text-decoration:underline;text-underline-offset:3px}"
    + ".advg .agov.home{align-items:flex-end;padding:14px}.advg .agov.home .agpanel{max-width:380px;padding:18px 16px 16px;touch-action:pan-y}.advg .agov.home p{margin-bottom:12px;font-size:14px}"
    + ".advg .agshop{display:flex;gap:10px;margin:0 0 14px}.advg .agshop>div{flex:1;min-width:0;background:var(--bg);border-radius:16px;padding:10px 8px;display:flex;flex-direction:column;align-items:center;gap:3px}"
    + ".advg .agshop b{font-size:15px}.advg .agshop small{font-size:12px;color:var(--muted);font-weight:700}.advg .agpanel .agshop button{width:100%;padding:9px 6px;margin-top:5px;display:flex;align-items:center;justify-content:center;gap:6px}.advg .agshop button:disabled{opacity:.45;cursor:default}"
    + ".advg .agtasks{list-style:none;margin:0 0 12px;padding:0;text-align:left;font-size:14px;line-height:1.3}.advg .agtasks li{display:flex;gap:10px;align-items:center;padding:7px 0;border-top:1px solid rgba(128,128,150,.22)}.advg .agtasks li:first-child{border-top:0}.advg .agtasks span{flex:1}.advg .agtasks small{display:block;opacity:.7;font-weight:700}.advg .agtasks b{display:inline-flex;gap:4px;align-items:center;white-space:nowrap}.advg .agtasks li.ok span{opacity:.6}.advg .agpanel .agtm{margin:-4px 0 12px;font-size:13px;font-weight:700}.advg .agth{margin:12px 0 2px;font-size:15px}"
    + ".advg .agmoney{display:inline-flex;align-items:center;gap:6px;font-weight:800;font-size:17px;margin:0 0 10px}.advg .agov.home button.main{width:100%;padding:15px;font-size:17px;position:sticky;bottom:0;box-shadow:0 0 0 6px var(--card)}"
    + ".advg .agskins{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:8px;margin:0 0 14px}.advg .agskins>div{border:2px solid transparent;background:var(--bg);border-radius:16px;padding:8px 6px;display:flex;flex-direction:column;align-items:center}.advg .agskins>div.on{border-color:var(--accent)}"
    + ".advg .agskins b{font-size:13px;line-height:1.2;min-height:32px;display:flex;align-items:center}.advg .agpanel .agskins button{width:100%;padding:8px 4px;font-size:14px;display:flex;align-items:center;justify-content:center;gap:5px}.advg .agskins button:disabled{opacity:.45;cursor:default}"
    + ".advg .agtwo{display:grid;grid-template-columns:1fr 1fr;gap:10px}.advg .agups{display:grid;gap:8px;margin:0 0 14px}.advg .agups>div{display:flex;align-items:center;gap:10px;text-align:left;background:var(--bg);border-radius:16px;padding:9px 10px}.advg .agups span{flex:1;min-width:0}.advg .agups b{display:block;font-size:15px}.advg .agups small{display:block;font-size:12.5px;line-height:1.25;opacity:.75}.advg .agups em{font-style:normal;font-weight:800;font-size:13px}.advg .agups u{text-decoration:none;white-space:nowrap}.advg .agups i{display:inline-block;width:14px;height:6px;border-radius:3px;margin-right:3px;background:rgba(128,128,150,.35)}.advg .agups i.on{background:var(--accent)}.advg .agpanel .agups button{flex:none;min-width:82px;padding:9px 8px;font-size:14px;display:flex;align-items:center;justify-content:center;gap:5px}.advg .agups button:disabled{opacity:.45;cursor:default}"
    + ".advg .agpanel button.agsk{width:100%;margin-bottom:10px;padding:13px}"
    + ".advg.shk .agcv{animation:agshk .25s}@keyframes agshk{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}";
  var XSVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var PSVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M8.5 6v12M15.5 6v12"/></svg>';
  var HEART = function(on){ return '<svg viewBox="0 0 24 24" fill="' + (on ? "var(--accent)" : "none") + '" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" opacity="' + (on ? 1 : .35) + '"><path d="M12 20s-7-4.4-9.2-8.6C1.2 8.3 3 5 6.3 5c2 0 3.3 1.1 3.9 2.2h3.6C14.4 6.1 15.7 5 17.7 5 21 5 22.8 8.3 21.2 11.4 19 15.6 12 20 12 20z"/></svg>'; };

  // фон, нарисованный один раз на размер и тему: дальше просто картинка. paint(g, W, H)
  var BGC = {};
  window.advBg = function(g, key, W, H, paint){ if(typeof document === "undefined" || !document.createElement) return; var c = BGC[key], d = Math.min(window.devicePixelRatio || 1, 2);
    if(!c || c.W !== W || c.H !== H || c.d !== d){ c = BGC[key] = document.createElement("canvas"); c.W = W; c.H = H; c.d = d; c.width = Math.ceil(W * d); c.height = Math.ceil(H * d); var x = c.getContext("2d"); if(!x) return; x.scale(d, d); c.again = paint(x, W, H); }
    g.drawImage(c, 0, 0, W, H); if(c.again) delete BGC[key]; };   // paint вернул true — фигурки ещё не загрузились, нарисовать заново
  // зимнее небо, холмы и ёлки; gy — где кончаются холмы
  window.advWinter = function(g, W, H, dark, gy){ var i, sky = g.createLinearGradient(0, 0, 0, gy), wait = false; (dark ? [[0, "#111a3a"], [0.6, "#2b3868"], [1, "#54598c"]] : [[0, "#4a86d0"], [0.55, "#8dbfec"], [1, "#f3e4e2"]]).forEach(function(q){ sky.addColorStop(q[0], q[1]); }); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    var mx = W * 0.8, my = H * 0.16, mr = Math.min(W, H) * 0.06, gl = g.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 5); gl.addColorStop(0, dark ? "rgba(255,240,200,.5)" : "rgba(255,250,225,.9)"); gl.addColorStop(1, "rgba(255,240,200,0)"); g.fillStyle = gl; g.fillRect(0, 0, W, H); g.fillStyle = dark ? "#fdf1cf" : "#fffbe8"; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
    if(dark){ g.fillStyle = "#ffffff"; for(i = 0; i < 50; i++){ g.globalAlpha = 0.25 + (i * 0.37 % 1) * 0.6; g.beginPath(); g.arc((i * 0.618 % 1) * W, (i * 0.273 % 1) * gy * 0.75, 0.6 + i % 3 * 0.4, 0, 7); g.fill(); } g.globalAlpha = 1; }
    function hill(y0, a, ph, c1, c2){ var hg = g.createLinearGradient(0, y0 - a, 0, y0 + a * 3); hg.addColorStop(0, c1); hg.addColorStop(1, c2); g.fillStyle = hg; g.beginPath(); g.moveTo(0, H); for(var x = 0; x <= W + 12; x += 12) g.lineTo(x, y0 - a * Math.sin(x / W * 5 + ph)); g.lineTo(W, H); g.fill(); }
    function firs(n, y0, a, ph, s, al){ g.globalAlpha = al; for(var j = 0; j < n; j++){ var x = ((j + 0.3 + (j * 0.618 % 1) * 0.5) / n) * W, u = s * (0.75 + (j * 0.37 % 1) * 0.5); if(!(window.advArt && advArt(g, "firs", x, y0 - a * Math.sin(x / W * 5 + ph) + u * 0.08, u))) wait = true; } g.globalAlpha = 1; }
    var S = Math.min(W, H * 0.7); hill(gy - H * 0.13, H * 0.03, 0.4, dark ? "#6b76a6" : "#dfeaf8", dark ? "#4c5788" : "#c3d6ee"); firs(9, gy - H * 0.13, H * 0.03, 0.4, S * 0.05, 0.75);
    hill(gy - H * 0.05, H * 0.025, 2.4, dark ? "#98a5cd" : "#f3f8fe", dark ? "#6d79a8" : "#d3e1f3"); firs(5, gy - H * 0.05, H * 0.025, 2.4, S * 0.09, 1); return wait; };

  // персонаж «наклейкой»: fn рисует его в (0,0), вокруг — тёмный контур, сверху — свет и тень. l,t,r,b — размеры поля от точки (0,0)
  var SA = null, SB = null;
  window.advSticker = function(g, l, tp, r, b, fn){
    var m = g.getTransform(), k = Math.min(4, Math.max(0.5, Math.hypot(m.a, m.b))), pad = 4, w = Math.ceil((l + r) * k) + pad * 2, h = Math.ceil((tp + b) * k) + pad * 2, i;
    if(!SA){ SA = document.createElement("canvas"); SB = document.createElement("canvas"); }
    if(SA.width < w || SA.height < h){ SA.width = SB.width = Math.max(SA.width, w); SA.height = SB.height = Math.max(SA.height, h); }
    var A = SA.getContext("2d"), B = SB.getContext("2d");
    [A, B].forEach(function(c){ c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.clearRect(0, 0, c.canvas.width, c.canvas.height); });
    A.save(); A.setTransform(k, 0, 0, k, l * k + pad, tp * k + pad); fn(A); A.restore();
    var o = Math.max(1, Math.min(3, (tp + b) * k * 0.011));
    for(i = 0; i < 8; i++) B.drawImage(SA, 0, 0, w, h, Math.cos(i * Math.PI / 4) * o, Math.sin(i * Math.PI / 4) * o, w, h);
    B.globalCompositeOperation = "source-in"; B.fillStyle = "#28304f"; B.fillRect(0, 0, w, h);
    A.globalCompositeOperation = "source-atop"; var q = A.createLinearGradient(0, 0, w, h * 0.8); q.addColorStop(0.2, "rgba(255,255,255,.2)"); q.addColorStop(0.5, "rgba(255,255,255,0)"); q.addColorStop(0.85, "rgba(25,30,80,.2)"); A.fillStyle = q; A.fillRect(0, 0, w, h);
    B.globalCompositeOperation = "source-over"; B.drawImage(SA, 0, 0, w, h, 0, 0, w, h);
    g.drawImage(SB, 0, 0, w, h, -l - pad / k, -tp - pad / k, w / k, h / k);
  };

  window.advPlay = function(name, o){
    o = o || {};
    var G = ADVG[name]; if(!G) return;
    if(window.advSprLoad && G.sheets) advSprLoad(typeof G.sheets === "function" ? G.sheets() : G.sheets);   // объёмные фигурки — только у забега (adv/spr.js)
    if(!document.getElementById("advgcss")){ var st = document.createElement("style"); st.id = "advgcss"; st.textContent = CSS; document.head.appendChild(st); }
    var lang = o.lang === "zh" ? "zh" : "ru", T = function(ru, zh){ return lang === "zh" ? (zh || ru) : ru; };
    var best = +o.best || 0;
    var box = document.createElement("div"); box.className = "advg";
    box.innerHTML = '<div class="agbar"><button class="agx" aria-label="' + T("Закрыть", "关闭") + '">' + XSVG + '</button><div class="agt"></div>'
      + (G.lives ? '<div class="aglv"></div>' : '') + (o.lb && G.score !== false ? '<button class="agrk" aria-label="' + T("Лучшие игроки", "最佳玩家") + '">' + (o.lb.icon || "") + '<span><b>…</b></span></button>' : '') + (G.score !== false ? '<div><div class="agsc">0</div><div class="agbest"></div></div>' : '')
      + '</div><div class="agcv"><canvas></canvas></div><div class="agbtns" hidden></div>';
    document.body.appendChild(box);
    var q = function(s){ return box.querySelector(s); };
    q(".agt").textContent = T(G.title.ru, G.title.zh);
    var cv = q("canvas"), g = cv.getContext("2d"), wrap = q(".agcv");
    var W = 0, H = 0, dpr = 1;
    function fit(){ var r = wrap.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2.5); W = Math.max(1, r.width); H = Math.max(1, r.height);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    var cs = getComputedStyle(document.documentElement), cvar = function(n, d){ return (cs.getPropertyValue(n) || "").trim() || d; };
    var col = { accent: cvar("--accent", "#5b4bdb"), soft: cvar("--accent-soft", "rgba(91,75,219,.12)"), ink: cvar("--ink", "#1c1c1e"), muted: cvar("--muted", "#6e6e73"),
      bg: cvar("--bg", "#f5f5f7"), card: cvar("--card", "#fff"), line: cvar("--line", "#e5e5ea"), dark: document.documentElement.getAttribute("data-theme") === "dark" };
    var fam = (getComputedStyle(document.body).fontFamily) || "sans-serif";
    var score = 0, lives = G.lives || 0, state = "intro", raf = 0, last = 0, game;
    function showScore(){ var s = q(".agsc"); if(s){ s.textContent = score; q(".agbest").textContent = best ? T("рекорд ", "最高 ") + best : ""; } }
    function showLives(){ var l = q(".aglv"); if(l){ var h = ""; for(var i = 0; i < G.lives; i++) h += HEART(i < lives); l.innerHTML = h; } }
    var ctx = {
      get W(){ return W; }, get H(){ return H; }, get state(){ return state; }, col: col, lang: lang, t: T, refresh: function(){ updBtns(); },
      font: function(px, w){ return (w || 700) + " " + px + "px " + fam; },
      score: function(n){ score = Math.max(0, n | 0); showScore(); }, add: function(k){ ctx.score(score + (k == null ? 1 : k)); }, getScore: function(){ return score; },
      lives: function(n){ lives = n; showLives(); }, getLives: function(){ return lives; },
      hurt: function(){ if(state !== "play") return; lives--; showLives(); ctx.shake(); if(navigator.vibrate) try{ navigator.vibrate(40); }catch(e){} if(lives <= 0) ctx.over(); },
      shake: function(){ box.classList.remove("shk"); void box.offsetWidth; box.classList.add("shk"); },
      over: function(){ if(state !== "play") return; state = "over"; var rec = score > best && score > 0; if(rec){ best = score; o.onBest && o.onBest(best); }
        panel('<h3>' + T("Игра окончена", "游戏结束") + '</h3><div class="big">' + score + '</div><p>' + (rec ? '<span class="rec">' + T("Новый рекорд!", "新纪录！") + '</span>' : best ? T("Рекорд: ", "最高分：") + best : "") + '</p>' + (o.lb ? '<button class="agrkl" data-a="board" hidden></button>' : '') + tasksHtml()
          + '<div class="row2"><button class="main" data-a="again">' + T("Ещё раз", "再来一次") + '</button>' + (pbtns() || '<button data-a="close">' + exitTxt() + '</button>') + '</div>'); if(game.tasks) icons(game.shop); showScore(); rank(rec ? 1500 : 0); }
    };
    // место в рейтинге (после рекорда — чуть позже, когда результат дошёл до сервера)
    var rkN = 0;
    function rank(delay){ if(!o.lb) return; var my = ++rkN;
      setTimeout(function(){ o.lb.rank().then(function(x){ if(my !== rkN) return;
        var b = q(".agrk"); if(b) b.innerHTML = (o.lb.icon || "") + (x ? '<span><b>' + x.r + '</b><small>' + T("место", "名") + '</small></span>' : '<span><small>' + T("рейтинг", "排行榜") + '</small></span>');
        var l = q(".agrkl"); if(l && x){ l.textContent = T("Место в рейтинге: " + x.r + " из " + x.total, "排名：第" + x.r + "名（共" + x.total + "人）"); l.hidden = false; }
      }).catch(function(){ var b = q(".agrk"); if(b) b.innerHTML = (o.lb.icon || "") + '<span><small>' + T("рейтинг", "排行榜") + '</small></span>'; }); }, delay || 0); }
    // рейтинг прямо в игре
    var back = "";
    function board(){ if(!o.lb) return; if(state === "play") pause(); var was = cur;
      panel('<h3>' + T("Лучшие игроки", "最佳玩家") + '</h3><div class="agbd"><p style="text-align:center">' + T("Загружаю…", "加载中…") + '</p></div><div class="row2">' + (state === "pause" ? '' : '<button class="main" data-a="go">' + T("Играть", "开始玩") + '</button>') + '<button' + (state === "pause" ? ' class="main"' : '') + ' data-a="bdback">' + T("Назад", "返回") + '</button></div>', "wide");
      back = was;
      o.lb.board().then(function(h){ var d = q(".agbd"); if(d) d.innerHTML = h; }, function(){ var d = q(".agbd"); if(d) d.innerHTML = '<p style="text-align:center">' + T("Нет интернета", "没有网络") + '</p>'; }); }
    var cur = "";
    function pbtns(){ return (game && game.panelBtns || []).map(function(b, i){ return '<button data-a="pb' + i + '">' + T(b.ru, b.zh) + '</button>'; }).join(""); }
    function panel(html, cls){ cur = cls ? cur : html; var old = q(".agov"); if(old) old.remove(); if(!html) return; var d = document.createElement("div"); d.className = "agov"; d.innerHTML = '<div class="agpanel' + (cls ? " " + cls : "") + '">' + html + '</div>'; wrap.appendChild(d);
      d.addEventListener("click", function(e){ var b = e.target.closest("button"); if(!b) return; e.stopPropagation(); var a = b.getAttribute("data-a");
        if(a === "board"){ board(); return; }
        if(a && a.slice(0, 2) === "pb"){ var pb = game.panelBtns[+a.slice(2)]; pb && pb.act(); return; } if(a && a.slice(0, 3) === "buy"){ game.shop.items[+a.slice(3)].act(); home(); return; }
        if(a === "skins"){ skins(); return; } if(a === "ups"){ ups(); return; } if(a && a.slice(0, 3) === "upg"){ game.shop.ups[+a.slice(3)].act(); ups(); return; } if(a === "tohome"){ home(); return; }
        if(a && a.slice(0, 4) === "skin"){ game.shop.skins[+a.slice(4)].act(); skins(); return; }
        if(a === "bdback"){ if(G.home && state === "intro") home(); else { panel(back); if(game.tasks) icons(game.shop); } if(state === "over") rank(0); return; }
        if(a === "again" || a === "go") start(); else if(a === "resume") resume(); else leave(); }); }
    // после паузы — отсчёт 3-2-1, чтобы успеть приготовиться (у игр с главной страницей)
    var cnt = 0, RCNT = 2.1;
    function resume(){ panel(""); last = 0; if(G.home){ state = "count"; cnt = RCNT; } else state = "play"; }
    function drawCount(){ var n = Math.ceil(cnt / RCNT * 3), f = cnt / RCNT * 3 % 1, R = Math.min(W, H) * 0.13;
      g.fillStyle = "rgba(20,24,50,.55)"; g.beginPath(); g.arc(W / 2, H * 0.4, R, 0, 7); g.fill();
      g.strokeStyle = "#ffffff"; g.lineWidth = R * 0.1; g.lineCap = "round"; g.beginPath(); g.arc(W / 2, H * 0.4, R * 0.86, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (f || 1)); g.stroke();
      g.fillStyle = "#ffffff"; g.font = ctx.font(Math.round(R), 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), W / 2, H * 0.4 + R * 0.04); g.textAlign = "start"; g.textBaseline = "alphabetic"; }
    // кнопка слева вверху: во время партии — пауза, иначе крестик
    var xPause = null;
    function updX(){ var p = !!G.home && (state === "play" || state === "count"); if(p === xPause) return; xPause = p; var b = q(".agx"); b.innerHTML = p ? PSVG : XSVG; b.setAttribute("aria-label", p ? T("Пауза", "暂停") : T("Закрыть", "关闭")); }
    function pause(){ if((state !== "play" && state !== "count") || G.score === false) return; state = "pause";
      panel('<h3>' + T("Пауза", "暂停") + '</h3>' + tasksHtml() + '<div class="row2"><button class="main" data-a="resume">' + T("Продолжить", "继续") + '</button><button data-a="close">' + exitTxt() + '</button></div>'); if(game.tasks) icons(game.shop); }
    function exitTxt(){ return G.home ? T("На главную", "返回主页") : T("Выйти", "退出"); }
    // задания на партию (game.tasks) — на главной и на паузе
    function tasksHtml(){ if(!game.tasks) return ""; return '<ul class="agtasks">' + game.tasks().map(function(q){
      return '<li' + (q.done ? ' class="ok"' : '') + '><span>' + q.text + '<small>' + (q.done ? T("Выполнено", "已完成") : state === "intro" ? T("за одну партию", "一局内完成") : q.p + T(" из ", " / ") + q.n) + '</small></span><b>+' + q.r + '<canvas data-ic="coin"></canvas></b></li>'; }).join("") + '</ul><p class="agtm">' + timerTxt() + '</p>'; }
    // набор заданий меняется раз в 15 минут; посреди партии — нет
    function timerTxt(){ if(game.tasksDue()) return T("Новые задания — в следующей партии", "下一局换新任务"); var s = game.tasksLeft(), all = game.tasks().every(function(q){ return q.done; });
      return (all ? T("Все задания выполнены! ", "任务全部完成！") : "") + T("Новые через ", "新任务倒计时 ") + Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
    function tickTasks(){ if(!game.tasks || state === "play" || state === "count") return; var e = q(".agtm");
      if(state === "intro" && game.tasksDue()){ game.tasksNew(); if(e){ var y0 = q(".agpanel").scrollTop; home(); q(".agpanel").scrollTop = y0; } return; }
      if(e){ var s = timerTxt(); if(e.textContent !== s) e.textContent = s; } }
    // главная страница игры: отсюда начинают партию и только здесь покупают
    function home(){
      var sh = game.shop, h = (game.cover ? '<canvas class="agcover"></canvas>' : '') + '<h3>' + T(G.title.ru, G.title.zh) + '</h3>' + (G.noHint ? '' : '<p>' + T(G.hint.ru, G.hint.zh) + '</p>') + keysLine() + (best ? '<p>' + T("Рекорд: ", "最高分：") + best + '</p>' : '');
      if(sh) h += '<div class="agmoney"><canvas data-ic="coin"></canvas><span>' + sh.money() + '</span></div><div class="agshop">' + sh.items.map(function(it, i){
        return '<div><canvas data-ic="' + i + '"></canvas><b>' + it.name() + '</b><small>' + T("У вас: ", "已有：") + it.have() + '</small><button data-a="buy' + i + '"' + (it.can() ? '' : ' disabled') + '>' + it.price + '<canvas data-ic="coin"></canvas></button></div>'; }).join("") + '</div>';
      if(sh && sh.skins) h += '<div class="agtwo"><button class="agsk" data-a="skins">' + T("Наряды", "装扮") + '</button>' + (sh.ups ? '<button class="agsk" data-a="ups">' + T("Бустеры", "道具") + '</button>' : '') + '</div>';
      if(!sh) h += pbtns().replace(/<button /g, '<button class="agsk" ') + (o.lb ? '<button class="agsk" data-a="board">' + T("Лучшие игроки", "最佳玩家") + '</button>' : '');
      if(game.tasks) h += '<h4 class="agth">' + T("Задания", "任务") + '</h4><p>' + T("Засчитываются сами во время бега, каждое — за одну партию.", "跑步时自动计数，每个任务要在一局内完成。") + '</p>' + tasksHtml();
      panel(h + '<button class="main" data-a="go">' + T("Начать", "开始") + '</button>');
      homeIcons(sh);
    }
    // наряды — вторая страница главной
    function skins(){ var sh = game.shop, old = q(".agov .agpanel"), top = old ? old.scrollTop : 0;
      panel('<h3>' + T("Наряды", "装扮") + '</h3><div class="agmoney"><canvas data-ic="coin"></canvas><span>' + sh.money() + '</span></div><div class="agskins">' + sh.skins.map(function(it, i){ var own = it.own(), on = it.on();
        return '<div' + (on ? ' class="on"' : '') + '><canvas data-ic="s' + i + '"></canvas><b>' + it.name() + '</b><button data-a="skin' + i + '"' + (on || (!own && !it.can()) ? ' disabled' : '') + '>' + (on ? T("Надет", "已穿上") : own ? T("Надеть", "穿上") : it.price + '<canvas data-ic="coin"></canvas>') + '</button></div>'; }).join("")
        + '</div><button class="main" data-a="tohome">' + T("Готово", "完成") + '</button>');
      homeIcons(sh); q(".agov .agpanel").scrollTop = top; }
    // бустеры: что делает каждый и прокачка времени
    function ups(){ var sh = game.shop, old = q(".agov .agpanel"), top = old && old.querySelector(".agups") ? old.scrollTop : 0;
      panel('<h3>' + T("Бустеры", "道具") + '</h3><p>' + T("Прокачайте бустер — будет действовать дольше.", "升级后道具持续时间更长。") + '</p><div class="agmoney"><canvas data-ic="coin"></canvas><span>' + sh.money() + '</span></div><div class="agups">' + sh.ups.map(function(it, i){ var lv = it.lv(), full = lv >= it.max, d = ""; for(var n = 0; n < it.max; n++) d += '<i' + (n < lv ? ' class="on"' : '') + '></i>';
        return '<div><canvas data-ic="u' + i + '"></canvas><span><b>' + it.name() + '</b><small>' + it.info() + '</small>' + (it.max ? '<em>' + it.sec() + T(" с", "秒") + (full ? '' : ' → ' + it.next() + T(" с", "秒")) + '</em> <u>' + d + '</u>' : '') + '</span>' + (it.max ? '<button data-a="upg' + i + '"' + (it.can() ? '' : ' disabled') + '>' + (full ? T("Максимум", "已满级") : it.price() + '<canvas data-ic="coin"></canvas>') + '</button>' : '') + '</div>'; }).join("")
        + '</div><button class="main" data-a="tohome">' + T("Готово", "完成") + '</button>');
      homeIcons(sh); q(".agov .agpanel").scrollTop = top; }
    function homeIcons(sh){ q(".agov").classList.add("home"); icons(sh); }
    function icons(sh){ var ov = q(".agov");
      if(sh) ov.querySelectorAll("canvas[data-ic]").forEach(function(c){ var ic = c.getAttribute("data-ic"), sk = ic.charAt(0) === "s", up = ic.charAt(0) === "u", px = ic === "coin" ? 20 : sk ? 92 : up ? 46 : 38, d = Math.min(window.devicePixelRatio || 1, 3);
        c.width = c.height = px * d; c.style.cssText = "position:static;width:" + px + "px;height:" + px + "px"; var x = c.getContext("2d"); x.scale(d, d); x.translate(px / 2, px / 2); (ic === "coin" ? sh.coin : sk ? sh.skins[+ic.slice(1)].icon : up ? sh.ups[+ic.slice(1)].icon : sh.items[+ic].icon)(x, px * (up ? 0.4 : 0.45)); });
    }
    function drawCover(ts){ var c = q(".agcover"); if(!c) return; var w = c.clientWidth, h = c.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2.5); if(!w) return;
      if(c.width !== Math.round(w * d) || c.height !== Math.round(h * d)){ c.width = Math.round(w * d); c.height = Math.round(h * d); }
      var x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x.save(); game.cover(x, w, h, ts / 1000); x.restore(); }
    function toHome(){ state = "intro"; lives = G.lives || 0; showLives(); score = 0; last = 0; showScore(); game.reset(); home(); rank(0); }
    // выход: из партии — на главную, с главной — из игры
    function leave(){ if(G.home && state !== "intro") toHome(); else close(); }
    // на компьютере — строка с клавишами
    var desk = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
    function keysLine(){ if(!desk) return ""; var k = G.keys ? T(G.keys.ru, G.keys.zh) + " " : "";
      return '<p class="keys">' + k + T("P или Esc — пауза.", "P 或 Esc — 暂停。") + '</p>'; }
    function start(){ panel(""); score = 0; lives = G.lives || 0; showScore(); showLives(); game.reset(); state = "play"; last = 0; }
    window.advArtAc = ctx.col.accent;
    fit(); game = G.create(ctx);
    window.advSprOn = function(){ if(q(".agov canvas[data-ic]")) icons(game.shop); };   // фигурки догрузились — перерисовать значки в открытом окне
    var btns = [];
    function updBtns(){ for(var i = 0; i < btns.length; i++){ var b = btns[i], el = b._el;
      var txt = b.label ? b.label() : T(b.ru, b.zh); if(el.textContent !== txt) el.textContent = txt;
      var dis = !!((b.idle && (state === "play" || state === "pause")) || (b.disabled && b.disabled())); if(el.disabled !== dis) el.disabled = dis; } }
    if(game.buttons && game.buttons.length){ var bb = q(".agbtns"); bb.hidden = false; game.buttons.forEach(function(b){ var el = document.createElement("button"); b._el = el; btns.push(b);
      el.onclick = function(){ if(el.disabled) return; b.act(); updBtns(); }; bb.appendChild(el); }); updBtns(); fit(); }
    showScore(); showLives();
    game.reset();
    if(G.score === false){ state = "play"; }
    else if(G.home) home();
    else panel('<h3>' + T(G.title.ru, G.title.zh) + '</h3>' + (G.noHint ? '' : '<p>' + T(G.hint.ru, G.hint.zh) + '</p>') + keysLine() + (best ? '<p>' + T("Рекорд: ", "最高分：") + best + '</p>' : '')
      + (game.panelBtns ? '<div class="row2"><button class="main" data-a="go">' + T("Начать", "开始") + '</button>' + pbtns() + '</div>' : '<button class="main" data-a="go">' + T("Начать", "开始") + '</button>'));
    function frame(ts){
      raf = requestAnimationFrame(frame);
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
      if(state === "play" && dt > 0) game.step(dt);
      if(state === "count"){ cnt -= dt; if(cnt <= 0) state = "play"; }
      updX(); tickTasks();
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); game.draw(g); if(state === "count") drawCount();
      if(state === "intro" && game.cover) drawCover(ts);
      if(btns.length) updBtns();
    }
    raf = requestAnimationFrame(frame);
    function pt(e){ var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId }; }
    cv.addEventListener("pointerdown", function(e){ if(state !== "play") return; try{ cv.setPointerCapture(e.pointerId); }catch(x){} game.down && game.down(pt(e)); e.preventDefault(); });
    cv.addEventListener("pointermove", function(e){ if(state !== "play") return; game.move && game.move(pt(e)); });
    cv.addEventListener("pointerup", function(e){ if(state !== "play") return; game.up && game.up(pt(e)); });
    cv.addEventListener("pointercancel", function(e){ if(state !== "play") return; game.up && game.up(pt(e)); });
    // буквы — по физической клавише (e.code), чтобы WASD/P работали и в русской раскладке
    function norm(e){ var c = e.code || "", k = /^Key[A-Z]$/.test(c) ? c.slice(3).toLowerCase() : c === "Space" ? " " : e.key;
      return { key: k, code: c, repeat: e.repeat, shiftKey: e.shiftKey, preventDefault: function(){ e.preventDefault(); } }; }
    function onKey(e){ if(e.ctrlKey || e.metaKey || e.altKey) return;
      var n = norm(e), k = (n.key || "").toLowerCase(), go = k === " " || k === "enter";
      if(state === "play"){
        if(k === "escape" || (k === "p" && G.score !== false)){ e.preventDefault(); pause(); if(G.score === false && k === "escape") close(); return; }
        if(game.key) game.key(n);
        if(go) e.preventDefault();   // пробел не прокручивает страницу и не нажимает кнопку под фокусом
        return; }
      if(state === "count"){ if(k === "escape" || k === "p"){ e.preventDefault(); pause(); } return; }
      if(k === "escape"){ if(state === "pause") resume(); else leave(); return; }
      if(e.repeat) return;
      if(state === "pause" && (go || k === "p")){ e.preventDefault(); resume(); return; }
      if(go && q(".agov")){ var mb = q(".agov button.main"); if(mb){ e.preventDefault(); mb.click(); } }
    }
    function onKeyUp(e){ if(state === "play" && game.keyUp) game.keyUp(norm(e)); }
    function onVis(){ if(document.hidden) pause(); }
    var onRes = function(){ fit(); game.resize && game.resize(); };
    window.addEventListener("resize", onRes); document.addEventListener("visibilitychange", onVis); document.addEventListener("keydown", onKey); document.addEventListener("keyup", onKeyUp);
    // игра — шаг истории: системная «назад» закрывает игру (app.js, popstate → advgCur), крестик/Esc — убирают этот шаг сами
    var closed = false;
    function close(fromPop){ if(closed) return;
      if(fromPop === true && G.home && state !== "intro"){ window.advgCur = me; pushStep(); toHome(); return; }   // «назад» из партии — на главную игры
      closed = true; document.removeEventListener("keyup", onKeyUp); cancelAnimationFrame(raf); window.removeEventListener("resize", onRes); document.removeEventListener("visibilitychange", onVis); document.removeEventListener("keydown", onKey);
      window.advSprOn = null; game.destroy && game.destroy(); box.remove(); if(window.advgCur === me) window.advgCur = null;
      if(fromPop !== true && history.state && history.state.advg){ window.advgBack = true; history.back(); }
      o.onClose && o.onClose(); }
    var me = { close: close }; window.advgCur = me;
    function pushStep(){ try{ history.pushState(Object.assign({}, history.state || {}, { advg: 1 }), ""); }catch(e){} }
    pushStep();
    q(".agx").onclick = function(){ if(G.home && (state === "play" || state === "count")) pause(); else leave(); };   // в партии это кнопка паузы
    if(o.lb){ var rb = q(".agrk"); if(rb) rb.onclick = board; rank(0); }
    return me;
  };
})();
