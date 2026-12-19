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
   ctx: W, H (геттеры, меняются при повороте), col {accent, soft, ink, muted, bg, card, line, dark},
        score(n) / add(k) / getScore(), lives(n) / hurt() (минус жизнь, на нуле — конец), over() — конец партии,
        t(ru,zh) — строка на языке студента, lang, font(px, weight) — строка шрифта приложения, shake() — лёгкая тряска,
        state — "intro" | "play" | "pause" | "over", refresh() — обновить надписи кнопок (они и так обновляются каждый кадр).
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
    + ".advg .agpanel .big{font-size:44px;font-weight:800;color:var(--accent);line-height:1.1;margin:4px 0}"
    + ".advg .agpanel .rec{color:var(--accent);font-weight:800}.advg .agpanel p.keys{font-size:13px;margin-top:-8px}"
    + ".advg .agpanel .row2{display:flex;gap:8px;justify-content:center}"
    + ".advg .agrk{border:0;background:var(--accent-soft);color:var(--accent);border-radius:14px;padding:4px 10px 4px 8px;display:flex;align-items:center;gap:5px;font:inherit;cursor:pointer;line-height:1.05;text-align:left}"
    + ".advg .agrk svg{width:18px;height:18px;flex:0 0 18px}.advg .agrk b{font-size:16px;font-weight:800;display:block}.advg .agrk small{font-size:11px;font-weight:700;display:block;opacity:.8}"
    + ".advg .agpanel{max-height:100%;overflow:auto}.advg .agpanel.wide{max-width:420px;padding:18px 14px}.advg .agbd{text-align:left;margin:4px 0 14px;min-height:80px}"
    + ".advg .agpanel button.agrkl{background:none;padding:2px 6px;margin:-8px 0 14px;color:var(--accent);font-weight:700;font-size:15px;text-decoration:underline;text-underline-offset:3px}"
    + ".advg.shk .agcv{animation:agshk .25s}@keyframes agshk{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}";
  var XSVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var HEART = function(on){ return '<svg viewBox="0 0 24 24" fill="' + (on ? "var(--accent)" : "none") + '" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" opacity="' + (on ? 1 : .35) + '"><path d="M12 20s-7-4.4-9.2-8.6C1.2 8.3 3 5 6.3 5c2 0 3.3 1.1 3.9 2.2h3.6C14.4 6.1 15.7 5 17.7 5 21 5 22.8 8.3 21.2 11.4 19 15.6 12 20 12 20z"/></svg>'; };

  window.advPlay = function(name, o){
    o = o || {};
    var G = ADVG[name]; if(!G) return;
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
        panel('<h3>' + T("Игра окончена", "游戏结束") + '</h3><div class="big">' + score + '</div><p>' + (rec ? '<span class="rec">' + T("Новый рекорд!", "新纪录！") + '</span>' : best ? T("Рекорд: ", "最高分：") + best : "") + '</p>' + (o.lb ? '<button class="agrkl" data-a="board" hidden></button>' : '')
          + '<div class="row2"><button class="main" data-a="again">' + T("Ещё раз", "再来一次") + '</button>' + (pbtns() || '<button data-a="close">' + T("Выйти", "退出") + '</button>') + '</div>'); showScore(); rank(rec ? 1500 : 0); }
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
      panel('<h3>' + T("Лучшие игроки", "最佳玩家") + '</h3><div class="agbd"><p style="text-align:center">' + T("Загружаю…", "加载中…") + '</p></div><button class="main" data-a="bdback">' + T("Назад", "返回") + '</button>', "wide");
      back = was;
      o.lb.board().then(function(h){ var d = q(".agbd"); if(d) d.innerHTML = h; }, function(){ var d = q(".agbd"); if(d) d.innerHTML = '<p style="text-align:center">' + T("Нет интернета", "没有网络") + '</p>'; }); }
    var cur = "";
    function pbtns(){ return (game && game.panelBtns || []).map(function(b, i){ return '<button data-a="pb' + i + '">' + T(b.ru, b.zh) + '</button>'; }).join(""); }
    function panel(html, cls){ cur = cls ? cur : html; var old = q(".agov"); if(old) old.remove(); if(!html) return; var d = document.createElement("div"); d.className = "agov"; d.innerHTML = '<div class="agpanel' + (cls ? " " + cls : "") + '">' + html + '</div>'; wrap.appendChild(d);
      d.addEventListener("click", function(e){ var b = e.target.closest("button"); if(!b) return; e.stopPropagation(); var a = b.getAttribute("data-a");
        if(a === "board"){ board(); return; }
        if(a && a.slice(0, 2) === "pb"){ var pb = game.panelBtns[+a.slice(2)]; pb && pb.act(); return; } if(a === "bdback"){ panel(back); if(state === "over") rank(0); return; }
        if(a === "again" || a === "go") start(); else if(a === "resume") resume(); else close(); }); }
    function resume(){ state = "play"; panel(""); last = 0; }
    function pause(){ if(state !== "play" || G.score === false) return; state = "pause";
      panel('<h3>' + T("Пауза", "暂停") + '</h3><div class="row2"><button class="main" data-a="resume">' + T("Продолжить", "继续") + '</button><button data-a="close">' + T("Выйти", "退出") + '</button></div>'); }
    // на компьютере — строка с клавишами
    var desk = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
    function keysLine(){ if(!desk) return ""; var k = G.keys ? T(G.keys.ru, G.keys.zh) + " " : "";
      return '<p class="keys">' + k + T("P или Esc — пауза.", "P 或 Esc — 暂停。") + '</p>'; }
    function start(){ panel(""); score = 0; lives = G.lives || 0; showScore(); showLives(); game.reset(); state = "play"; last = 0; }
    fit(); game = G.create(ctx);
    var btns = [];
    function updBtns(){ for(var i = 0; i < btns.length; i++){ var b = btns[i], el = b._el;
      var txt = b.label ? b.label() : T(b.ru, b.zh); if(el.textContent !== txt) el.textContent = txt;
      var dis = !!((b.idle && (state === "play" || state === "pause")) || (b.disabled && b.disabled())); if(el.disabled !== dis) el.disabled = dis; } }
    if(game.buttons && game.buttons.length){ var bb = q(".agbtns"); bb.hidden = false; game.buttons.forEach(function(b){ var el = document.createElement("button"); b._el = el; btns.push(b);
      el.onclick = function(){ if(el.disabled) return; b.act(); updBtns(); }; bb.appendChild(el); }); updBtns(); fit(); }
    showScore(); showLives();
    game.reset();
    if(G.score === false){ state = "play"; }
    else panel('<h3>' + T(G.title.ru, G.title.zh) + '</h3>' + (G.noHint ? '' : '<p>' + T(G.hint.ru, G.hint.zh) + '</p>') + keysLine() + (best ? '<p>' + T("Рекорд: ", "最高分：") + best + '</p>' : '')
      + (game.panelBtns ? '<div class="row2"><button class="main" data-a="go">' + T("Начать", "开始") + '</button>' + pbtns() + '</div>' : '<button class="main" data-a="go">' + T("Начать", "开始") + '</button>'));
    function frame(ts){
      raf = requestAnimationFrame(frame);
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
      if(state === "play" && dt > 0) game.step(dt);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); game.draw(g);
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
      if(k === "escape"){ if(state === "pause") resume(); else close(); return; }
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
    function close(fromPop){ if(closed) return; closed = true; document.removeEventListener("keyup", onKeyUp); cancelAnimationFrame(raf); window.removeEventListener("resize", onRes); document.removeEventListener("visibilitychange", onVis); document.removeEventListener("keydown", onKey);
      game.destroy && game.destroy(); box.remove(); if(window.advgCur === me) window.advgCur = null;
      if(fromPop !== true && history.state && history.state.advg){ window.advgBack = true; history.back(); }
      o.onClose && o.onClose(); }
    var me = { close: close }; window.advgCur = me;
    try{ history.pushState(Object.assign({}, history.state || {}, { advg: 1 }), ""); }catch(e){}
    q(".agx").onclick = close;
    if(o.lb){ var rb = q(".agrk"); if(rb) rb.onclick = board; rank(0); }
    return me;
  };
})();
