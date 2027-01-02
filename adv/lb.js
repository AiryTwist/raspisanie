/* «Лучшие игроки» — рейтинг по играм адвента. Сервер: scripts/lb.sql (lb_put, lb_top).
   Игрок = случайный lbId (синхронизируется с аккаунтом). Наружу — только прозвище, картинка в кружке и очки.
   Прозвище: «Какой» + «Кто» — две колонки-барабана (рамка в центре стоит, слова крутятся), «Случайное» — целиком; или своё, до 24 знаков.
   Рейтинг: пьедестал для тройки + список до 10-го + своё место. Тот же рейтинг открывается в самой игре (lbApi → games.js).
   Подключается лениво из app.js (lbLoad), сам добавляет свои действия в ACT и стили. */
(function(){
  // картинки в кружке: [рисунок из PICS, фон, цвет линий]. Номер хранится на сервере — новые только в конец!
  var LB_AV = [["n-snowman","#dcecfb","#2f6fae"],["n-deer","#fde3d3","#b4562c"],["n-mitten","#fbdde2","#b8364d"],["tree-pine","#d9f2e6","#2b7a55"],
    ["citrus","#fdebcf","#c36a12"],["n-candycane","#fbdde2","#b8364d"],["a-penguin","#dcecfb","#2f5f8f"],["gift","#e9e1fb","#6a4fc0"],
    ["snowflake","#ddf3f8","#2a7f93"],["n-sled","#fde3d3","#a5502a"],["a-fox","#fdebcf","#c0582a"],["n-star","#fbefc9","#a07610"],
    ["bell","#fbefc9","#9a6d0c"],["n-hat","#fbdde2","#a8323f"],["a-bear","#efe4d8","#7a5534"],["cookie","#efe4d8","#8a5a2c"],
    ["n-candle","#fbefc9","#a5680f"],["a-panda","#e8e8ee","#3d3d4f"],["c-tram","#d9f2e6","#2b7a55"],["party-popper","#e9e1fb","#6a4fc0"],
    ["coffee","#efe4d8","#7a5534"],["sparkles","#e9e1fb","#5b4bdb"],["a-dog","#fdebcf","#a5680f"],["cake","#fbdde2","#b8364d"],
    ["cat","#e8e8ee","#4a4a5e"],["rabbit","#f3e6f6","#8a4a9a"],["bird","#fbdde2","#b8364d"],["candy","#fde3ec","#c03a6c"],
    ["crown","#fbefc9","#a07610"],["moon","#e3e6fb","#3f4fa8"],["star","#fbefc9","#a5680f"],["heart","#fbdde2","#c0364d"],
    ["music","#e9e1fb","#6a4fc0"],["rocket","#dcecfb","#2f5f8f"],["g-hockey","#ddf3f8","#2a6f88"],["mountain","#e3eef5","#3e6a85"],
    ["e-icecream","#fde3ec","#b8466c"],["e-cupcake","#fde3d3","#b4562c"],["flame","#fdebcf","#c8501a"],["o-glasses","#e8e8ee","#3d3d4f"]];

  // прилагательные — мужской род; женский и средний строятся сами (lbAdj)
  var ADJ_RU = ["Хрустящий","Сонный","Шустрый","Отважный","Ленивый","Блестящий","Задумчивый","Бодрый","Летучий","Тайный","Весёлый","Пушистый",
    "Ледяной","Сладкий","Звёздный","Озорной","Скромный","Мудрый","Быстрый","Хитрый","Румяный","Сказочный","Волшебный","Храбрый","Уютный",
    "Тёплый","Сияющий","Грозный","Мечтательный","Счастливый","Загадочный","Неуловимый","Искристый","Довольный","Праздничный","Снежный",
    "Морозный","Бесстрашный","Мандариновый","Карамельный","Важный","Громкий","Деловитый","Кругленький","Прыгучий"];
  // существительные: [слово, род m/f/n]
  var NOUN_RU = [["Мандарин","m"],["Снеговик","m"],["Дворник","m"],["Оливье","m"],["Олень","m"],["Пингвин","m"],["Пряник","m"],["Тюбинг","m"],
    ["Трамвай","m"],["Дед Мороз","m"],["Леденец","m"],["Снегирь","m"],["Медведь","m"],["Ёжик","m"],["Валенок","m"],["Фонарик","m"],["Сугроб","m"],
    ["Колпак","m"],["Шарф","m"],["Сырник","m"],["Сосулька","f"],["Варежка","f"],["Снежинка","f"],["Ёлка","f"],["Хлопушка","f"],["Гирлянда","f"],
    ["Снегурочка","f"],["Сова","f"],["Белка","f"],["Шапка","f"],["Лиса","f"],["Звезда","f"],["Конфета","f"],["Шишка","f"],["Ватрушка","f"],
    ["Печенье","n"],["Облако","n"],["Эскимо","n"],["Какао","n"],["Яблоко","n"]];
  var ADJ_ZH = ["调皮的","困困的","勇敢的","闪亮的","快乐的","软软的","聪明的","神秘的","害羞的","胖乎乎的","甜甜的","飞快的","懒洋洋的","暖暖的",
    "冰冰的","爱笑的","酷酷的","圆滚滚的","机灵的","好奇的","淡定的","认真的","无敌的","会飞的","迷糊的","毛茸茸的","亮晶晶的","安静的","急性子的","爱跳舞的",
    "霸气的","呆萌的","温柔的","活泼的","优雅的","爱睡觉的","胆小的","傲娇的","乐呵呵的","热乎乎的"];
  var NOUN_ZH = ["橘子","雪人","饺子","灯笼","企鹅","熊猫","小鹿","雪花","新年树","手套","围巾","糖葫芦","汤圆","鞭炮","烟花","小狐狸","松鼠","冰柱",
    "雪球","红包","年糕","电车","雪橇","热可可","星星","铃铛","姜饼人","北极熊","兔子","包子","小猫","小狗","馒头","春卷","月饼","柿子","窗花","小熊猫","奶茶","冰淇淋"];

  function lbAdj(a, g){
    if(g === "m") return a;
    var st = a.slice(0, -2), soft = /[жшчщ]$/.test(st);   // «Хрустящий» → «Хрустящая / Хрустящее», «Сладкий» → «Сладкая / Сладкое»
    return st + (g === "f" ? "ая" : soft ? "ее" : "ое");
  }
  var zh = function(){ return Z(); };
  var lists = function(){ return zh() ? [ADJ_ZH, NOUN_ZH] : [ADJ_RU, NOUN_RU]; };
  function word(k, i, p){ var l = lists(); i = i % l[k].length;
    if(zh()) return l[k][i];
    return k === 1 ? l[1][i][0] : lbAdj(l[0][i], l[1][p[1] % l[1].length][1]); }
  function genNick(p){ return zh() ? word(0, p[0], p) + word(1, p[1], p) : word(0, p[0], p) + " " + word(1, p[1], p); }
  var rnd = function(n){ return Math.floor(Math.random() * n); };
  function randParts(){ var l = lists(); return [rnd(l[0].length), rnd(l[1].length)]; }

  var T = function(){ return zh() ? {
      t:"最佳玩家", me:"这是你", you:"你的昵称", edit:"修改", empty:"还没有人上榜，快来当第一名吧！", load:"加载中…", off:"没有网络，排行榜暂时打不开",
      notYet:"玩一局，你的成绩就会出现在这里", few:"有了成绩，排行榜就会出现。快玩一局吧！", hidT:"在排行榜上显示我的成绩", hidOn:"开启 · 别人能看到你", hidOff:"已隐藏 · 你的成绩不在排行榜上", hidden:"你的成绩已从排行榜隐藏", total:function(n){ return "共" + n + "名玩家"; }, nickT:"昵称和头像", pic:"头像",
      play:"玩这个游戏", adj:"什么样的", noun:"谁", rand:"随机昵称", own:"或者自己写", ownPh:"最多24个字", save:"保存", saved:"已保存",
      wheel:"上下滑动，把词转到框里", privacy:"排行榜上只显示昵称、头像和分数。" } : {
      t:"Лучшие игроки", me:"это вы", you:"Ваше прозвище", edit:"изменить", empty:"Пока никого нет — станьте первым!", load:"Загружаю…", off:"Нет интернета — рейтинг сейчас не открыть",
      notYet:"Сыграйте — и ваш результат появится здесь", few:"Рейтинг появится, когда в игре будут результаты. Сыграйте!", hidT:"Показывать мои результаты в рейтинге", hidOn:"включено · вас видят другие", hidOff:"скрыто · ваших результатов в рейтинге нет", hidden:"Ваши результаты скрыты из рейтинга", total:function(n){ return "Всего " + n + " " + plural(n, "игрок", "игрока", "игроков"); }, nickT:"Прозвище и картинка", pic:"Картинка",
      play:"Играть", adj:"Какой", noun:"Кто", rand:"Случайное прозвище", own:"Или впишите своё", ownPh:"до 24 знаков", save:"Сохранить", saved:"Сохранено",
      wheel:"Крутите колонки — в рамке ваше прозвище", privacy:"В рейтинге видно только прозвище, картинку и очки." }; };

  // профиль игрока
  function prof(){
    var id = LS.get("lbId", null);
    if(!id){ id = bytesB64(crypto.getRandomValues(new Uint8Array(12))).replace(/[^A-Za-z0-9]/g, ""); if(id.length < 12) id += Date.now().toString(36); LS.set("lbId", id); }
    var nick = LS.get("lbNick", ""), av = LS.get("lbAv", null);
    if(!nick){ var p = randParts(); LS.set("lbParts", p); nick = genNick(p); LS.set("lbNick", nick); }
    if(av === null || !LB_AV[av]){ av = rnd(LB_AV.length); LS.set("lbAv", av); }
    return { id:id, nick:nick, av:av };
  }
  function avHTML(i, cls){ var a = LB_AV[i] || LB_AV[0];
    return '<span class="lbav ' + (cls || "") + '" style="background:' + a[1] + ';color:' + a[2] + '">' + picSvg(a[0]) + '</span>'; }

  // сервер
  var CACHE = {}, PEND = Promise.resolve();   // game -> {d, t}; PEND — последняя отправка рекорда
  // староста может убрать себя из рейтинга (lbHide, синхронизируется): тогда ничего не отправляем, а с сервера всё стёрто
  var hid = function(){ return !!LS.get("lbHide", false); };
  function put(game, score){ if(hid()) return Promise.resolve(); var p = prof(); return rpc("lb_put", { p_pid:p.id, p_game:game, p_score:score | 0, p_nick:p.nick, p_av:p.av }); }
  window.lbPush = function(game, score){
    if((typeof inPreview === "function" && inPreview()) || hid()) return Promise.resolve();
    PEND = put(game, score).then(function(){ var s = LS.get("lbSent", {}) || {}; s[game] = Math.max(s[game] || 0, score); LS.set("lbSent", s); delete CACHE[game]; }).catch(function(){});
    return PEND;
  };
  // догнать рекорды, поставленные до рейтинга или без интернета
  function flush(){
    if((typeof inPreview === "function" && inPreview()) || hid()) return Promise.resolve();
    var best = LS.get("advBest", {}) || {}, sent = LS.get("lbSent", {}) || {};
    return Promise.all(ADV_GAMES.filter(function(g){ return (best[g] || 0) > (sent[g] || 0); }).map(function(g){ return lbPush(g, best[g]); }));
  }
  window.lbFlush = flush;
  // староста отмечает себя на сервере один раз с устройства: её результаты не открывают рейтинг для других
  var staff = function(){ if(typeof isAdmin !== "function" || !isAdmin() || LS.get("lbStaff", "") === prof().id) return Promise.resolve();
    return rpc("lb_staff_me", { p_pid:prof().id }).then(function(){ LS.set("lbStaff", prof().id); }).catch(function(){}); };
  var cnt = function(d){ return d.real != null ? d.real : (d.total || 0); };   // сколько игроков, не считая старосту
  function fetchTop(g){
    return PEND.then(staff).then(flush).then(function(){ return rpc("lb_top", { p_game:g, p_pid:prof().id }); })
      .then(function(d){ d = d || { top:[] }; CACHE[g] = { d:d, t:Date.now() }; return d; });
  }

  // рейтинг игры показывается, когда в ней есть результаты хотя бы у LB_MIN игроков, кроме старосты
  var LB_MIN = 1;
  // вид рейтинга: пьедестал + список
  function boardHTML(d){
    var t = T(), top = d.top || [];
    if(cnt(d) < LB_MIN) return '<p class="muted lbmsg">' + t.few + '</p>';
    var you = function(x){ return x.me ? '<small class="lbyou">' + t.me + '</small>' : ''; };
    var spot = function(x, pl){ if(!x) return '<div class="lbpc ' + pl + ' none"></div>';
      return '<div class="lbpc ' + pl + (x.me ? " me" : "") + '">' + (pl === "p1" ? '<span class="lbcrown">' + picSvg("crown") + '</span>' : '')
        + '<span class="lbring m' + Math.min(x.r, 3) + '">' + avHTML(x.a, pl === "p1" ? "xl" : "lg") + '</span>'
        + '<b class="lbpn">' + esc(x.n) + '</b>' + you(x) + '<span class="lbps">' + x.s + '</span><div class="lbped"><span>' + x.r + '</span></div></div>'; };
    var h = '<div class="lbpod">' + spot(top[1], "p2") + spot(top[0], "p1") + spot(top[2], "p3") + '</div>';
    var row = function(x){ return '<div class="lbrow' + (x.me ? " me" : "") + '"><span class="lbrk">' + x.r + '</span>' + avHTML(x.a)
      + '<span class="lbnm"><b>' + esc(x.n) + '</b>' + you(x) + '</span><span class="lbsc">' + x.s + '</span></div>'; };
    var rest = top.slice(3), inTop = top.some(function(x){ return x.me; });
    if(rest.length || (d.me && !inTop)) h += '<div class="list lblist">' + rest.map(row).join("") + (d.me && !inTop ? (rest.length ? '<div class="lbgap">⋯</div>' : '') + row({ r:d.me.r, n:d.me.n, a:d.me.a, s:d.me.s, me:true }) : '') + '</div>';
    if(d.total > 1) h += '<p class="muted small lbtot">' + t.total(d.total) + '</p>';
    if(!d.me) h += '<p class="muted small lbtot">' + (hid() ? t.hidden : t.notYet) + '</p>';
    return h;
  }

  // для игры: место рядом с очками и рейтинг поверх поля
  window.lbApi = function(g){ return {
    icon: picSvg("crown"),
    rank: function(){ return fetchTop(g).then(function(d){ return d.me && cnt(d) >= LB_MIN ? { r:d.me.r, total:d.total } : null; }); },
    board: function(){ return fetchTop(g).then(boardHTML); }
  }; };

  // лист «Лучшие игроки»
  var cur = null, busy = {};
  function openGames(){
    var op = advDays();
    return ADV_GAMES.filter(function(g){ var n = +Object.keys(ADV_PLAN).find(function(k){ return ADV_PLAN[k] === "g:" + g; }); return op.includes(n); });
  }
  function load(g){
    var c = CACHE[g]; if(busy[g] || (c && c.d !== "off" && Date.now() - c.t < 30000)) return;
    busy[g] = true;
    fetchTop(g).catch(function(){ CACHE[g] = { d:"off", t:0 }; }).then(function(){ busy[g] = false; if(document.querySelector("#sheet .lbtop")) refreshSheet(); });
  }
  window.openLb = function(g){
    var t = T(), a = AT(), gs = openGames(); if(!gs.length) gs = ADV_GAMES.slice(0, 1);
    if(g && gs.includes(g)) cur = g; if(!cur || !gs.includes(cur)) cur = gs[0];
    var p = prof(); load(cur);
    var c = CACHE[cur], d = c && c.d;
    var body = !d ? '<p class="muted lbmsg">' + t.load + '</p>' : d === "off" ? '<p class="muted lbmsg">' + t.off + '</p>' : boardHTML(d);
    openSheet('<h2>' + picSvg("crown", "h2pic") + ' ' + t.t + '</h2>'
      + (gs.length > 1 ? '<div class="seg lbseg">' + gs.map(function(x){ return '<button data-act="lbGame" data-v="' + x + '" class="' + (x === cur ? "on" : "") + '">' + esc(a.games[x][0]) + '</button>'; }).join("") + '</div>'
        : '<p class="muted">' + esc(a.games[cur][0]) + '</p>')
      + '<div class="lbtop">' + body + '</div><button class="btn lbplay" data-act="advGame" data-v="' + cur + '">' + t.play + '</button>'
      + '<div class="list"><button class="row" data-act="lbNick">' + avHTML(p.av, "sm") + '<span><small>' + t.you + ' · ' + t.edit + '</small><b>' + esc(p.nick) + '</b></span>' + icon("chev", "sm muted") + '</button></div>'
      + (typeof isAdmin === "function" && isAdmin() ? '<div class="list"><label class="switch"><span>' + t.hidT + '<small class="muted" style="display:block;font-weight:500">' + (hid() ? t.hidOff : t.hidOn) + '</small></span><input type="checkbox" data-act="lbHide" ' + (hid() ? "" : "checked") + '></label></div>' : '')
      + '<p class="muted small">' + t.privacy + '</p>');
  };

  // редактор прозвища: две колонки-барабана
  var IH = 40, E = null;   // E = {p:[adj, noun], own:"", av}
  function eNick(){ return (E.own || "").trim() || genNick(E.p); }
  function colHTML(k){ var l = lists()[k], h = '<div class="lbcol" data-k="' + k + '"><div class="lbpad"></div>';
    for(var i = 0; i < l.length; i++) h += '<div class="lbit" data-i="' + i + '">' + esc(word(k, i, E.p)) + '</div>';
    return h + '<div class="lbpad"></div></div>'; }
  function wheelSync(){   // подписи и выделение после смены слова
    var sh = document.getElementById("sheet"); if(!sh) return;
    sh.querySelectorAll(".lbcol").forEach(function(c){ var k = +c.dataset.k;
      c.querySelectorAll(".lbit").forEach(function(it){ var i = +it.dataset.i; it.classList.toggle("on", i === E.p[k]);
        if(k === 0 && !zh()){ var w = word(0, i, E.p); if(it.textContent !== w) it.textContent = w; } }); });
    var b = sh.querySelector(".lbprev b"); if(b) b.textContent = eNick();
    var w = sh.querySelector(".lbwheel"); if(w) w.classList.toggle("dim", (E.own || "").trim() !== "");
  }
  function wheelInit(){
    var sh = document.getElementById("sheet");
    sh.querySelectorAll(".lbcol").forEach(function(c){ var k = +c.dataset.k, n = lists()[k].length, raf = 0;
      c.scrollTop = E.p[k] * IH;
      c.addEventListener("scroll", function(){ if(raf) return; raf = requestAnimationFrame(function(){ raf = 0;
        var i = Math.max(0, Math.min(n - 1, Math.round(c.scrollTop / IH)));
        if(i !== E.p[k]){ E.p[k] = i; if(E.own){ E.own = ""; var inp = document.getElementById("lb_own"); if(inp) inp.value = ""; } wheelSync(); } }); }, { passive:true });
      c.addEventListener("click", function(e){ var it = e.target.closest(".lbit"); if(it) c.scrollTo({ top:+it.dataset.i * IH, behavior:"smooth" }); });
    });
    var inp = document.getElementById("lb_own");
    if(inp) inp.addEventListener("input", function(){ E.own = inp.value.slice(0, 24); wheelSync(); });
    wheelSync();
  }
  window.openLbNick = function(){
    var t = T(), p = prof();
    if(!E){ var pp = LS.get("lbParts", null), ok = Array.isArray(pp) && pp.length === 2, l = lists();
      var parts = ok ? [pp[0] % l[0].length, pp[1] % l[1].length] : randParts();
      E = { p:parts, own:ok && genNick(parts) === p.nick ? "" : p.nick, av:p.av }; }
    openSheet('<h2>' + t.nickT + '</h2>'
      + '<div class="lbprev">' + avHTML(E.av, "xl") + '<b>' + esc(eNick()) + '</b></div>'
      + '<h3>' + t.pic + '</h3><div class="lbavs">' + LB_AV.map(function(x, i){ return '<button data-act="lbAv" data-v="' + i + '" class="' + (i === E.av ? "on" : "") + '" aria-label="' + (i + 1) + '">' + avHTML(i) + '</button>'; }).join("") + '</div>'
      + '<div class="lbwhd"><span>' + t.adj + '</span><span>' + t.noun + '</span></div>'
      + '<div class="lbwheel"><div class="lbband"></div>' + colHTML(0) + colHTML(1) + '</div>'
      + '<p class="muted small lbwhint">' + t.wheel + '</p>'
      + '<div class="lbrand"><button class="btn ghost small" data-act="lbRand">' + picSvg("dices") + ' ' + t.rand + '</button></div>'
      + '<label class="lbown"><small>' + t.own + '</small><input id="lb_own" maxlength="24" autocomplete="off" placeholder="' + t.ownPh + '" value="' + esc(E.own || "") + '"></label>'
      + '<button class="btn" data-act="lbSave">' + t.save + '</button>');
    wheelInit();
  };

  Object.assign(ACT, {
    lbGame:function(v){ cur = v; refreshSheet(); },
    lbHide:function(){ var h = !hid(); LS.set("lbHide", h); CACHE = {};
      if(h) PEND = rpc("lb_del", { p_pid:prof().id }).catch(function(){ LS.set("lbHide", false); toast(T().off); });   // стереть свои записи на сервере
      else { LS.set("lbSent", {}); PEND = flush().catch(function(){}); }   // вернуть: заново отправить рекорды
      PEND.then(function(){ CACHE = {}; if(document.querySelector("#sheet .lbtop")) refreshSheet(); });
      refreshSheet(); },
    lbNick:function(){ E = null; pushSheet(openLbNick); },
    lbAv:function(v){ E.av = +v; var sh = document.getElementById("sheet");
      sh.querySelectorAll(".lbavs button").forEach(function(b){ b.classList.toggle("on", +b.dataset.v === E.av); });
      var pv = sh.querySelector(".lbprev .lbav"); if(pv) pv.outerHTML = avHTML(E.av, "xl"); },
    lbRand:function(){ E.p = randParts(); E.own = ""; var inp = document.getElementById("lb_own"); if(inp) inp.value = "";
      document.querySelectorAll("#sheet .lbcol").forEach(function(c){ c.scrollTo({ top:E.p[+c.dataset.k] * IH, behavior:"smooth" }); }); wheelSync(); },
    lbSave:function(){
      var nick = eNick().replace(/\s+/g, " ").slice(0, 24);
      LS.set("lbNick", nick); LS.set("lbParts", E.p); LS.set("lbAv", E.av); CACHE = {};
      var best = LS.get("advBest", {}) || {}, g = ADV_GAMES.find(function(x){ return best[x]; }) || ADV_GAMES[0];
      PEND = put(g, best[g] || 0).catch(function(){});   // прозвище и картинка обновятся во всех играх
      toast(T().saved); history.back(); }
  });

  var st = document.createElement("style");
  st.textContent = ".lbav{flex:0 0 34px;width:34px;height:34px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}.lbav .pic{width:20px;height:20px}"
    + ".row .lbav,.lbrow .lbav{flex:0 0 34px!important;width:34px;max-width:34px}.row .lbav.sm{flex-basis:30px!important;max-width:30px}"
    + ".lbav.sm{flex-basis:30px;width:30px;height:30px}.lbav.lg{width:56px;height:56px}.lbav.lg .pic{width:30px;height:30px}.lbav.xl{width:76px;height:76px}.lbav.xl .pic{width:42px;height:42px}"
    + ".btn.lbplay{display:block;width:100%;text-align:center;margin:0 0 14px}"
    + ".lbseg{overflow-x:auto;scrollbar-width:none}.lbseg::-webkit-scrollbar{display:none}.lbseg button{flex:1 0 auto;padding-left:10px;padding-right:10px;white-space:nowrap;font-size:13px}"
    // пьедестал
    + ".lbpod{display:grid;grid-template-columns:1fr 1.15fr 1fr;align-items:end;gap:6px;padding:14px 8px 0;margin-bottom:12px;border-radius:var(--r,18px);background:linear-gradient(180deg,var(--accent-soft),transparent 85%);overflow:hidden}"
    + ".lbpc{display:flex;flex-direction:column;align-items:center;text-align:center;min-width:0}.lbpc.none{visibility:hidden}"
    + ".lbcrown{color:#e0a800;margin-bottom:-6px;animation:lbbob 2.4s ease-in-out infinite}.lbcrown .pic{width:28px;height:28px;fill:#ffd54a}"
    + "@keyframes lbbob{50%{transform:translateY(-3px)}}@media (prefers-reduced-motion:reduce){.lbcrown{animation:none}}"
    + ".lbring{border-radius:50%;padding:3px;margin-bottom:6px;display:inline-flex}.lbring.m1{background:linear-gradient(135deg,#ffe27a,#e0a800)}.lbring.m2{background:linear-gradient(135deg,#eef1f5,#a9b2bf)}.lbring.m3{background:linear-gradient(135deg,#f4c49a,#c27a3e)}"
    + ".lbring .lbav{border:2px solid var(--card);flex:none!important}.lbprev .lbav{flex:none}"
    + ".lbpn{font-size:14px;line-height:1.2;max-width:100%;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word;color:var(--ink)}"
    + ".lbps{font-weight:800;font-size:15px;color:var(--ink);margin:2px 0 6px;font-variant-numeric:tabular-nums}"
    + ".lbped{width:100%;border-radius:12px 12px 0 0;display:flex;align-items:flex-start;justify-content:center;padding-top:6px;background:var(--card);box-shadow:0 0 0 1.5px var(--accent-soft) inset}.p2 .lbped,.p3 .lbped{background:linear-gradient(180deg,var(--accent-soft),var(--card))}"
    + ".lbped span{font-weight:900;font-size:22px;color:var(--accent)}.p1 .lbped{height:64px;background:var(--accent)}.p1 .lbped span{color:#fff;font-size:26px}.p2 .lbped{height:46px}.p3 .lbped{height:34px}"
    + ".lbyou{display:inline-block;background:var(--accent);color:#fff!important;border-radius:999px;padding:1px 8px;font-size:11px!important;font-weight:700;margin-top:2px;align-self:center}"
    + ".lbpc .lbyou{margin:3px 0 0}.lbnm .lbyou{align-self:flex-start}"
    // список
    + ".lbrow{display:flex;align-items:center;gap:10px;padding:9px 14px;border-bottom:.5px solid var(--line)}.lbrow:last-child{border-bottom:0}"
    + ".lbrow.me{background:var(--accent-soft);box-shadow:3px 0 0 var(--accent) inset}"
    + ".lbrk{flex:0 0 26px;height:26px;border-radius:50%;background:var(--card2,rgba(0,0,0,.05));display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}"
    + ".lbrow.me .lbrk{background:var(--accent);color:#fff}"
    + ".lbnm{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start}.lbnm b{max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--ink)}"
    + ".lbsc{font-weight:800;font-variant-numeric:tabular-nums;color:var(--ink)}.lbgap{text-align:center;color:var(--muted);padding:2px 0;border-bottom:.5px solid var(--line)}"
    + ".lbmsg{text-align:center;padding:24px 8px}.lbtot{text-align:center;margin:-2px 0 12px}"
    // редактор
    + ".lbprev{display:flex;flex-direction:column;align-items:center;gap:8px;margin:6px 0 4px}.lbprev b{font-size:20px;text-align:center}"
    + ".lbavs{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:6px;margin-bottom:14px}"
    + ".lbavs button{display:flex;align-items:center;justify-content:center;padding:4px;border-radius:50%;border:2px solid transparent}.lbavs button.on{border-color:var(--accent)}"
    + ".lbwhd{display:grid;grid-template-columns:1fr 1fr;text-align:center;font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px}"
    + ".lbwheel{position:relative;display:grid;grid-template-columns:1fr 1fr;height:" + (IH * 5) + "px;background:var(--card);border-radius:var(--r,18px);box-shadow:var(--shadow);overflow:hidden;transition:opacity .2s}.lbwheel.dim{opacity:.45}"
    + ".lbband{position:absolute;left:8px;right:8px;top:" + (IH * 2) + "px;height:" + IH + "px;border-radius:12px;background:var(--accent-soft);box-shadow:0 0 0 1.5px var(--accent) inset;pointer-events:none}"
    + ".lbcol{position:relative;height:100%;min-height:0;overflow-y:auto;scroll-snap-type:y mandatory;scrollbar-width:none;-webkit-mask-image:linear-gradient(transparent,#000 30%,#000 70%,transparent);mask-image:linear-gradient(transparent,#000 30%,#000 70%,transparent);overscroll-behavior:contain;touch-action:pan-y}"
    + ".lbcol::-webkit-scrollbar{display:none}.lbpad{height:" + (IH * 2) + "px}"
    + ".lbit{height:" + IH + "px;line-height:" + IH + "px;text-align:center;scroll-snap-align:center;font-size:16px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 8px;cursor:pointer;transition:color .15s}"
    + ".lbit.on{color:var(--ink);font-weight:800}"
    + ".lbwhint{text-align:center;margin:6px 0 4px}.lbrand{text-align:center}.lbrand .btn .pic{width:18px;height:18px;vertical-align:-3px}"
    + ".lbown{display:block;margin:14px 0}.lbown small{display:block;color:var(--muted);margin-bottom:4px}"
    + ".lbown input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit}";
  document.head.appendChild(st);
})();
