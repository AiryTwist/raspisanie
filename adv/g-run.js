/* Адвент-игра «Новогодний забег»: бег по вечерней заснеженной улице Петербурга, три дорожки с трамвайными рельсами.
   Смахивание влево/вправо — дорожка, вверх — прыжок, вниз — перекат (в воздухе — быстрый спуск). Стрелки, A/D/W/S, пробел.
   Короткое нажатие: левая/правая треть — шаг в сторону, середина — прыжок.
   Трамваи: стоящие (обойти или забежать на крышу по горке-трапу, по крышам — с вагона на вагон, на них бывают сугробы и растяжки) и едущие навстречу (с фарами).
   Препятствия: низкие (барьер, санки) — прыгать, задел — споткнулся; растяжка — перекатиться под ней; снеговик и ёлочный базар — только обойти.
   Районы (ZONES) сменяют друг друга и вид улицы, на границе часто развилка (gate): куда бежать, выбирает игрок; каток скользкий, на спуске — санки; внутри района идут участки (SEC): крыши, встречные трамваи, снежные комья, ярмарка, змейка.
   Лоб в лоб — конец игры. Споткнулся — сзади догоняет дворник с метлой (~3 с); споткнулся ещё раз, пока он рядом, — пойман.
   Бонусы: тюбинг (спасает от одного удара), варежки-магнит, валенки (суперпрыжок), летучая упряжка (над всеми препятствиями), горячий шоколад (замедление), звезда ×2; время действия прокачивается на главной.
   Очки: дистанция × множитель + мандарины.
   Мир: X — дорожки (-1, 0, 1), Y — высота, z — расстояние вперёд от героини; всё в «ширинах дорожки», экран — перспективная проекция. */
(function(){
  window.ADVG = window.ADVG || {};
  var D0 = 8, ZN = -4.4, ZMAX = 56,   // D0 — насколько камера позади героини (меньше — всё впереди съёживается), ZN — ближняя граница рисунка
      ROAD = 1.6, WALL = 3.9, ROOF = 10.6, VAULT = 8.4, BLEN = 9, HS = 0.64;   // HS — рост героини на рисунке (проверка столкновений от него не зависит)
  var JV = 8.4, JV_SUPER = 12.6, GR = 27, ROLL = 0.62;
  var RH = 2.15, CAR = 6.5, GAP = 1.2, RAMP = 4.5, MR = 0.55, FLY = 3.4;
  var FACADES = ["#d9b36c", "#d99a8f", "#9cc5b0", "#a7bcd9", "#e3cfa2", "#c98f7a"];
  var BULBS = ["#ff6b6b", "#ffd166", "#6ec1ff", "#7ee08a", "#ff9ff3"];
  var H_STAND = 1.12, H_ROLL = 0.55;
  // низкие — прыгать (задел — споткнулся), высокая растяжка — перекат, сплошные — только обойти
  var KIND = { barrier: { p: "low", h: 0.45 }, sled: { p: "low", h: 0.5 }, garl: { p: "high" }, snowman: { p: "solid", h: 1.45 }, stall: { p: "solid", h: 1.75 },
    ball: { p: "solid", h: 1.5 }, cap: { p: "low", h: 0.4 }, hole: { p: "low", h: 0.3 } };   // ball — снежный ком катится навстречу, cap — сугроб на крыше вагона
  // правило вида: перепрыгнуть можно только низкое с красно-белой полосой; сплошное — всегда заметно выше героини; растяжка — с просветом снизу
  var SEENKEY = "advRunSeen", SEEN_N = 1, HINT_Y = { barrier: 0.95, sled: 0.95, cap: 1.05, garl: 1.85, snowman: 1.85, stall: 2.35, ball: 1.65, hole: 0.75 };   // первая встреча с каждым видом — значок со стрелкой над препятствием; дальше никогда
  // районы: сменяются каждые ZL; sec — какие участки в них бывают
  // noTram — без трамваев; ice — скользко, вместо барьеров проруби; slide — на санках: быстрее, только повороты и трамплины; open — без домов по бокам; c — цвета в проёме развилки
  var ZL = 216, SLIDE_V = 1.22, ZONES = {
    street: { ru: "Улица", zh: "大街", sec: ["mix", "roofs", "rush"], c: ["#6b7fc0", "#ffe0a0"] },
    park: { ru: "Парк", zh: "公园", sec: ["balls", "slalom", "mix"], open: 1, c: ["#2f6f78", "#bfe9d2"] },
    fair: { ru: "Ярмарка", zh: "集市", sec: ["market", "slalom", "roofs"], open: 1, c: ["#c2485a", "#ffd98a"] },
    quay: { ru: "Набережная", zh: "河堤", sec: ["roofs", "mix", "roofs"], c: ["#4a68b0", "#bcd8ff"] },
    tunnel: { ru: "Тоннель", zh: "隧道", sec: ["rush", "roofs", "market"], c: ["#1f2750", "#6a76b8"] },
    yard: { ru: "Двор-колодец", zh: "院子", sec: ["market", "slalom", "mix"], noTram: 1, c: ["#b98a3e", "#ffe6a8"] },
    bridge: { ru: "Мост", zh: "大桥", sec: ["rush", "roofs", "mix"], open: 1, c: ["#3f5a94", "#ffd9b0"] },
    rink: { ru: "Каток", zh: "冰湖", sec: ["ice"], noTram: 1, ice: 1, open: 1, c: ["#4f9bd0", "#e2f6ff"] },
    slide: { ru: "Санный спуск", zh: "雪橇滑道", sec: ["sled"], noTram: 1, slide: 1, open: 1, c: ["#6a5fb5", "#ffffff"] } };
  var WEATHER = { blizz: ["Метель! Плохо видно", "暴风雪！看不清"], night: ["Стемнело — включаем фонарик", "天黑了，打开手电"], fire: ["Салют!", "放烟花啦！"] };
  // задания на одну партию: n — сколько нужно по уровням, r — награда
  function pl(n, a, b, c){ var d = n % 10, h = n % 100; return n + " " + (d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c); }
  var QUESTS = {
    roofs: { n: [4, 6, 8], ru: function(n){ return "Пробегите по " + n + " вагонам подряд, не спускаясь на землю"; }, zh: function(n){ return "连续跑过" + n + "节车顶，不落地"; } },
    rolls: { n: [5, 8, 12], ru: function(n){ return "Перекатитесь под растяжкой " + pl(n, "раз", "раза", "раз"); }, zh: function(n){ return "从横幅下翻滚" + n + "次"; } },
    jumps: { n: [8, 14, 20], ru: function(n){ return "Перепрыгните " + pl(n, "препятствие", "препятствия", "препятствий"); }, zh: function(n){ return "跳过" + n + "个障碍"; } },
    mand: { n: [12, 20, 30], ru: function(n){ return "Соберите " + pl(n, "мандарин", "мандарина", "мандаринов"); }, zh: function(n){ return "收集" + n + "个橘子"; } },
    pads: { n: [2, 3, 5], ru: function(n){ return "Подпрыгните на трамплине " + pl(n, "раз", "раза", "раз"); }, zh: function(n){ return "踩" + n + "次弹簧垫"; } },
    dist: { n: [600, 1000, 1500], ru: function(n){ return "Пробегите " + n + " метров"; }, zh: function(n){ return "跑" + n + "米"; } },
    clean: { n: [350, 600, 900], ru: function(n){ return "Пробегите " + n + " метров и ни разу не споткнитесь"; }, zh: function(n){ return "不绊倒，连续跑" + n + "米"; } },
    zones: { n: [3, 5, 7], ru: function(n){ return "Побывайте в " + n + " районах"; }, zh: function(n){ return "经过" + n + "个地方"; } },
    forks: { n: [2, 3, 5], ru: function(n){ return "Пройдите " + pl(n, "развилку", "развилки", "развилок"); }, zh: function(n){ return "通过" + n + "个岔路口"; } },
    rink: { n: [1, 1, 2], ru: function(n){ return n > 1 ? "Проедьте каток до конца 2 раза" : "Проедьте каток до конца"; }, zh: function(n){ return "滑完冰湖" + (n > 1 ? n + "次" : ""); } },
    slide: { n: [1, 1, 2], ru: function(n){ return n > 1 ? "Скатитесь на санках до конца 2 раза" : "Скатитесь на санках до конца"; }, zh: function(n){ return "坐雪橇滑到底" + (n > 1 ? n + "次" : ""); } } };
  QUESTS.items = { n: [2, 3, 5], ru: function(n){ return "Возьмите " + pl(n, "бустер", "бустера", "бустеров"); }, zh: function(n){ return "拿到" + n + "个道具"; } };
  QUESTS.roofm = { n: [3, 6, 10], ru: function(n){ return "Соберите " + pl(n, "мандарин", "мандарина", "мандаринов") + " на крышах трамваев"; }, zh: function(n){ return "在车顶收集" + n + "个橘子"; } };
  // подпись на плашке «выполнено»
  var QS = { roofs: ["Вагоны подряд", "连续车顶"], rolls: ["Растяжки", "横幅"], jumps: ["Препятствия", "障碍"], mand: ["Мандарины", "橘子"], pads: ["Трамплины", "弹簧垫"], dist: ["Метры", "米数"], clean: ["Не споткнуться", "不绊倒"], zones: ["Районы", "地点"], forks: ["Развилки", "岔路口"], rink: ["Каток", "冰湖"], slide: ["Санки", "雪橇"], items: ["Бустеры", "道具"], roofm: ["На крышах", "车顶橘子"] };
  var DONE_T = 1.8;   // сколько секунд видна плашка
  var QSLOT = 15 * 60000;   // новый набор заданий каждые 15 минут, по часам
  var QREW = [15, 25, 40];
  // участок: веса препятствий и сколько дорожек занимать
  var SEC = {
    mix: { w: { low: 2, solid: 2, high: 1.5, tramR: 2.2, tram: 1, moving: 1.1, empty: 1.2 }, n: [1, 3] },
    roofs: { w: { tramR: 5, tram: 2.5, low: 0.8, high: 0.6 }, n: [2, 3], cars: [2, 4] },
    rush: { w: { moving: 5, low: 1.5, high: 1.2, empty: 0.6 }, n: [2, 3] },
    balls: { w: { ball: 5, low: 1.5, solid: 1.2, empty: 0.6 }, n: [2, 3] },
    market: { w: { solid: 2.5, high: 3, low: 3, empty: 0.4 }, n: [2, 3] },
    ice: { w: { low: 3.5, solid: 2.2, high: 1, empty: 0.6 }, n: [1, 3] },
    sled: { w: { solid: 5, empty: 1.5 }, n: [1, 2], pads: 0.4 },
    slalom: { slalom: true } };
  var DOG_Z = 3, PAD_V = 13, BALL_R = 0.64;
  // во сколько раз крупнее рисуем препятствие: [ширина, высота]
  var OS = { barrier: [1, 1.2], sled: [1.05, 1], garl: [1, 1.06], cap: [1, 1], ball: [1, 1], snowman: [1.08, 1.12], stall: [1, 1] };
  // секунды действия по уровням прокачки; UP_PRICE — цена следующего уровня
  var PW = { board: [12, 15, 18, 22], magnet: [6, 7, 8, 10], boots: [6, 7, 8, 10], dogs: [4, 5, 6, 7], choco: [3, 4, 5, 6], mult: [8, 10, 12, 15] }, UP_PRICE = [150, 300, 500];
  var PW_INFO = { board: ["Спасает от одного удара", "抵挡一次撞击"], magnet: ["Притягивает мандарины", "吸引附近的橘子"], boots: ["Прыжок намного выше", "跳得更高"], dogs: ["Хаски везут по воздуху над всеми препятствиями", "哈士奇拉着雪橇从空中飞过所有障碍"], choco: ["Всё вокруг замедляется", "周围的一切变慢"], mult: ["Очки за бег идут вдвое быстрее", "跑步得分翻倍"], gift: ["Внутри 3–8 мандаринов, а иногда тюбинг", "里面有3–8个橘子，有时是雪圈"] };
  var PW_NAME = { board: ["Тюбинг", "雪圈"], magnet: ["Магнит", "磁铁"], boots: ["Валенки-прыгуны", "弹跳毡靴"], dogs: ["Собачья упряжка", "雪橇犬"], choco: ["Горячий шоколад", "热巧克力"], mult: ["Очки ×2", "双倍得分"], gift: ["Подарок", "礼物"] };
  // у каждого бонуса свой цвет: сияние на дороге и полоска времени сверху
  var PW_C = { board: "#2f8fe8", magnet: "#e5383f", boots: "#2fa865", dogs: "#ff7a1f", choco: "#a5622b", mult: "#f2b417", gift: "#a04fe0" };
  // кошелёк между забегами: мандарины, купленные ключи и тюбинги
  var BAGKEY = "advRunBag", TIPKEY = "advRunTip", LEARNKEY = "advRunLearn", GIFT_T = 15, PRICE_T = 150, PRICE_K = 420, PRICE_S = 500, MAND_ROW = 0.42, MAND_ONE = 0.18, MAND_ROOF = 0.6, MAND_STEP = 1.6, CONT_COST = [1, 2, 4, 8], TUBE_CD = 10, CHOCO_V = 15;   // шоколад — только когда разогнались (≈46-я секунда)
  var TIPS = [["Смахните в сторону — сменить дорожку", "左右滑动 — 换跑道"], ["Смахните вверх — прыжок", "向上滑 — 跳跃"], ["Смахните вниз — перекат", "向下滑 — 翻滚"]];

  function hsh(i){ var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function hex(c){ if(c.charAt(0) === "r") return c.match(/\d+/g).map(Number); var n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
  function mix(a, b, t){ var A = hex(a), B = hex(b); return "rgb(" + Math.round(A[0] + (B[0] - A[0]) * t) + "," + Math.round(A[1] + (B[1] - A[1]) * t) + "," + Math.round(A[2] + (B[2] - A[2]) * t) + ")"; }
  function rr(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function star(g, x, yy, R, r){ g.beginPath(); for(var i = 0; i < 10; i++){ var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; g.lineTo(x + Math.cos(a) * q, yy + Math.sin(a) * q); } g.closePath(); }

  // ---------- наряды: вид со спины. Единица — ширина дорожки, (0,0) — между ступнями, рост ≈ 1.3
  // P: { ph — фаза бега, run, t, magnet, boots, accent }
  var SKINS = [
    { id: "girl", ru: "Девочка в шубке", zh: "小皮袄女孩", c: "#3f72bf", c2: "#ffffff" },
    { id: "ded", ru: "Дед Мороз", zh: "严寒老人", c: "#cf2f3a", c2: "#ffffff" },
    { id: "sneg", ru: "Снегурочка", zh: "雪姑娘", c: "#6fb4ee", c2: "#ffffff" },
    { id: "snowman", ru: "Снеговик", zh: "雪人", c: "#f7faff", c2: "#e5484d" },
    { id: "peng", ru: "Пингвин", zh: "企鹅", c: "#2c3a5e", c2: "#ffb03a" },
    { id: "deer", ru: "Олень", zh: "驯鹿", c: "#a86f3c", c2: "#fff3df" },
    { id: "bear", ru: "Белый медвежонок", zh: "小白熊", c: "#f7f9ff", c2: "#3f7fd0" },
    { id: "cat", ru: "Кот в шапке", zh: "戴帽小猫", c: "#f0a04b", c2: "#cf2f3a" }
  ];
  function skinOf(id){ for(var i = 0; i < SKINS.length; i++) if(SKINS[i].id === id) return SKINS[i]; return SKINS[0]; }
  function grad(g, c1, c2, y0, y1){ var q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, c1); q.addColorStop(1, c2); return q; }
  function dot(g, x, yy, r, c){ g.fillStyle = c; g.beginPath(); g.arc(x, yy, r, 0, 7); g.fill(); }
  function oval(g, x, yy, a, b, rot, c){ g.fillStyle = c; g.beginPath(); g.ellipse(x, yy, a, b, rot, 0, 7); g.fill(); }
  function line(g, pp, w, c){ g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(pp[0], pp[1]); for(var i = 2; i < pp.length; i += 2) g.lineTo(pp[i], pp[i + 1]); g.stroke(); }
  function snowfl(g, x, yy, r, c){ g.strokeStyle = c; g.lineWidth = r * 0.24; g.beginPath(); for(var i = 0; i < 3; i++){ var a = i * Math.PI / 3 + Math.PI / 6; g.moveTo(x - Math.cos(a) * r, yy - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, yy + Math.sin(a) * r); } g.stroke(); }
  function legs2(g, P, leg, boot, w){ var a = Math.sin(P.ph), l1 = P.run ? Math.max(0, a) * 0.2 : 0.02, l2 = P.run ? Math.max(0, -a) * 0.2 : 0.02; w = w || 0.1;
    [[-0.1, l1], [0.1, l2]].forEach(function(L){ line(g, [L[0], -0.4, L[0], -0.12 - L[1]], w, leg); g.fillStyle = P.boots ? "#a9abba" : boot; rr(g, L[0] - 0.075, -0.17 - L[1], 0.15, 0.17, 0.06); g.fill();
      if(P.boots){ g.fillStyle = "#e5484d"; g.fillRect(L[0] - 0.075, -0.16 - L[1], 0.15, 0.03); } }); }
  function arms2(g, P, c, hand, w){ var a = P.run ? Math.sin(P.ph) * 0.1 : 0;
    [[-1, a], [1, -a]].forEach(function(A){ line(g, [A[0] * 0.17, -0.72, A[0] * 0.27, -0.6 - A[1] * 0.4, A[0] * 0.3, -0.48 - A[1]], w || 0.12, c);
      if(P.magnet) dot(g, A[0] * 0.3, -0.45 - A[1], 0.12, "rgba(255,225,120,.55)"); if(hand) dot(g, A[0] * 0.3, -0.45 - A[1], 0.07, P.magnet ? "#e5484d" : hand); }); }
  function coat2(g, c1, c2, hem, W0){ var w = W0 || 0.3; g.fillStyle = grad(g, c1, c2, -0.85, -0.3); g.beginPath(); g.moveTo(-0.17, -0.82); g.quadraticCurveTo(0, -0.88, 0.17, -0.82); g.quadraticCurveTo(0.22, -0.55, w, -0.3); g.quadraticCurveTo(0, -0.24, -w, -0.3); g.quadraticCurveTo(-0.22, -0.55, -0.17, -0.82); g.fill();
    if(hem) for(var i = -4; i <= 4; i++) dot(g, i * w / 4.2, -0.285 + (1 - i * i / 16) * 0.03, 0.055, hem); }
  function scarf2(g, P, c, c2){ var f = Math.sin(P.t * 9) * 0.04; g.fillStyle = c; g.beginPath(); g.moveTo(0.06, -0.83); g.quadraticCurveTo(0.24, -0.82 + f, 0.42, -0.72 - f); g.lineTo(0.4, -0.61 - f); g.quadraticCurveTo(0.22, -0.7 + f, 0.05, -0.74); g.closePath(); g.fill();
    line(g, [0.35, -0.745 - f * 0.7, 0.335, -0.65 - f * 0.7], 0.025, c2); line(g, [0.29, -0.77 - f * 0.4, 0.275, -0.68 - f * 0.4], 0.025, c2);
    g.fillStyle = c; rr(g, -0.2, -0.86, 0.4, 0.11, 0.055); g.fill(); [-0.12, -0.02, 0.08].forEach(function(x){ line(g, [x, -0.845, x + 0.02, -0.77], 0.022, c2); }); }
  function santaHat(g, P, c1, c2){ var w = Math.sin(P.ph) * (P.run ? 0.03 : 0);
    g.fillStyle = grad(g, c1, c2, -1.4, -1.05); g.beginPath(); g.moveTo(-0.2, -1.07); g.quadraticCurveTo(-0.17, -1.36, 0.06, -1.36); g.quadraticCurveTo(0.25, -1.33, 0.28 + w, -1.13); g.quadraticCurveTo(0.2, -1.2, 0.18, -1.07); g.closePath(); g.fill();
    dot(g, 0.285 + w, -1.1, 0.065, "#ffffff"); for(var i = -3; i <= 3; i++) dot(g, i * 0.066, -1.075 - (1 - i * i / 9) * 0.015, 0.055, "#ffffff"); }
  function braid(g, P, c1, c2, n, bow){ var sw = Math.sin(P.ph * 0.5) * (P.run ? 0.04 : 0); for(var i = 0; i < n; i++){ var x = sw * i / n; oval(g, x - 0.022, -0.86 + i * 0.075, 0.05, 0.05, 0.5, i % 2 ? c1 : c2); oval(g, x + 0.022, -0.83 + i * 0.075, 0.05, 0.05, -0.5, i % 2 ? c2 : c1); }
    var yb = -0.84 + n * 0.075; oval(g, sw, yb + 0.06, 0.035, 0.06, 0, c1); oval(g, sw - 0.055, yb, 0.055, 0.035, 0.4, bow); oval(g, sw + 0.055, yb, 0.055, 0.035, -0.4, bow); dot(g, sw, yb, 0.026, "#ffffff"); }
  var HERO = {
    girl: function(g, P){   // синяя шубка с мехом, вязаная шапка с узором, коса с бантом
      legs2(g, P, "#33344a", "#7a4a30"); arms2(g, P, "#3f72bf", P.accent); coat2(g, "#5b92dc", "#2f5ca8", "#ffffff");
      line(g, [-0.19, -0.55, 0, -0.52, 0.19, -0.55], 0.045, "#24488a"); snowfl(g, -0.15, -0.41, 0.045, "rgba(255,255,255,.75)"); snowfl(g, 0.15, -0.41, 0.045, "rgba(255,255,255,.75)");
      dot(g, 0, -0.99, 0.2, "#dba552"); scarf2(g, P, P.accent, "rgba(255,255,255,.7)"); braid(g, P, "#e6b766", "#cb9440", 3, "#ff7a9a");
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(0, -1.04, 0.215, Math.PI, 0); g.closePath(); g.fill();
      [-0.12, -0.04, 0.04, 0.12].forEach(function(x){ g.fillStyle = P.accent; g.beginPath(); g.moveTo(x, -1.2); g.lineTo(x + 0.03, -1.165); g.lineTo(x, -1.13); g.lineTo(x - 0.03, -1.165); g.closePath(); g.fill(); });
      g.fillStyle = P.accent; rr(g, -0.225, -1.1, 0.45, 0.09, 0.045); g.fill(); dot(g, 0, -1.29, 0.08, "#ffffff"); dot(g, 0.02, -1.275, 0.045, "#e3e9f6"); },
    ded: function(g, P){   // красная шуба с золотой вышивкой, мешок с подарками
      legs2(g, P, "#4a2a2a", "#f1f3f8", 0.12); arms2(g, P, "#c22b36", "#3f9a63", 0.13); coat2(g, "#e4434c", "#a81f2b", "#ffffff", 0.34);
      snowfl(g, -0.23, -0.39, 0.05, "#ffd873"); snowfl(g, 0.23, -0.39, 0.05, "#ffd873");
      [-1, 1].forEach(function(q){ dot(g, q * 0.13, -0.88, 0.08, "#ffffff"); dot(g, q * 0.18, -0.96, 0.075, "#f3f6fc"); }); dot(g, 0, -0.98, 0.19, "#ffffff");
      g.fillStyle = "#e5484d"; g.fillRect(-0.1, -0.83, 0.1, 0.12); g.fillStyle = "#3fa66b"; g.fillRect(0.0, -0.87, 0.1, 0.16); g.fillStyle = "#ffd34d"; g.fillRect(0.035, -0.87, 0.03, 0.16); g.fillRect(-0.065, -0.83, 0.03, 0.12);
      g.fillStyle = grad(g, "#d9a968", "#a3713a", -0.78, -0.36); g.beginPath(); g.moveTo(-0.11, -0.76); g.quadraticCurveTo(-0.27, -0.5, -0.17, -0.38); g.quadraticCurveTo(0, -0.32, 0.17, -0.38); g.quadraticCurveTo(0.27, -0.5, 0.11, -0.76); g.closePath(); g.fill();
      line(g, [-0.11, -0.745, 0, -0.72, 0.11, -0.745], 0.04, "#ffd34d"); g.fillStyle = "#ffe9b8"; star(g, 0, -0.53, 0.085, 0.038); g.fill();
      santaHat(g, P, "#ee5058", "#b8232f"); },
    sneg: function(g, P){   // голубая шубка со снежинками, кокошник с жемчугом, длинная коса
      legs2(g, P, "#d9e6fb", "#ffffff"); arms2(g, P, "#6fb4ee", "#ffffff"); coat2(g, "#a5d8ff", "#4f93dc", "#ffffff", 0.33);
      snowfl(g, -0.17, -0.45, 0.06, "#ffffff"); snowfl(g, 0.17, -0.45, 0.06, "#ffffff"); snowfl(g, -0.12, -0.65, 0.035, "#ffffff"); snowfl(g, 0.12, -0.65, 0.035, "#ffffff");
      g.fillStyle = grad(g, "#8fcbff", "#3c78cc", -1.38, -0.95); g.beginPath(); g.moveTo(-0.26, -0.98); g.quadraticCurveTo(-0.24, -1.2, 0, -1.38); g.quadraticCurveTo(0.24, -1.2, 0.26, -0.98); g.closePath(); g.fill();
      for(var i = -4; i <= 4; i++) dot(g, i * 0.058, -1.35 + Math.pow(Math.abs(i) / 4, 1.5) * 0.34, 0.024, "#ffffff"); snowfl(g, 0, -1.24, 0.05, "#ffffff");
      dot(g, 0, -0.99, 0.195, "#eebf62"); line(g, [-0.18, -1.05, 0, -1.09, 0.18, -1.05], 0.035, "#5a9ae6");
      for(i = -3; i <= 3; i++) dot(g, i * 0.06, -0.82, 0.055, "#ffffff"); braid(g, P, "#f6d382", "#dca443", 6, "#5a9ae6"); },
    snowman: function(g, P){   // комья, цилиндр с остролистом, полосатый шарф
      var b = P.run ? Math.abs(Math.sin(P.ph)) * 0.03 : 0, a = P.run ? Math.sin(P.ph) * 0.08 : 0;
      [[-1, a], [1, -a]].forEach(function(A){ line(g, [A[0] * 0.17, -0.66, A[0] * 0.38, -0.8 - A[1]], 0.04, "#7a5230"); line(g, [A[0] * 0.31, -0.75 - A[1] * 0.7, A[0] * 0.42, -0.72 - A[1]], 0.028, "#7a5230"); if(P.magnet) dot(g, A[0] * 0.38, -0.8 - A[1], 0.08, "#e5484d"); });
      function ball2(yy, r){ var q = g.createRadialGradient(-r * 0.35, yy - r * 0.4, r * 0.1, 0, yy, r); q.addColorStop(0, "#ffffff"); q.addColorStop(0.65, "#eef4ff"); q.addColorStop(1, "#bfd0ec"); dot(g, 0, yy, r, q); }
      ball2(-0.27, 0.28); ball2(-0.64 - b, 0.215); ball2(-0.97 - b, 0.185); snowfl(g, 0.12, -0.24, 0.045, "#b4c9ea"); snowfl(g, -0.13, -0.33, 0.035, "#b4c9ea");
      if(P.boots){ dot(g, -0.12, -0.05, 0.08, "#a9abba"); dot(g, 0.12, -0.05, 0.08, "#a9abba"); }
      g.save(); g.translate(0, -b); scarf2(g, P, "#e5484d", "#ffffff"); g.fillStyle = "#39435f"; g.beginPath(); g.ellipse(0, -1.11, 0.25, 0.05, 0, 0, 7); g.fill(); g.fillStyle = grad(g, "#56638a", "#2f3853", -1.38, -1.1); rr(g, -0.15, -1.37, 0.3, 0.27, 0.04); g.fill();
      g.fillStyle = "#e5484d"; g.fillRect(-0.15, -1.18, 0.3, 0.055); oval(g, 0.1, -1.2, 0.05, 0.026, -0.6, "#4fae6c"); oval(g, 0.15, -1.17, 0.05, 0.026, 0.4, "#4fae6c"); dot(g, 0.11, -1.165, 0.022, "#ffd34d"); g.restore(); },
    peng: function(g, P){   // тёмно-синяя спинка с бликом, меховые наушники
      var a = Math.sin(P.ph), w = P.run ? a * 0.05 : 0, l1 = P.run ? Math.max(0, a) * 0.13 : 0, l2 = P.run ? Math.max(0, -a) * 0.13 : 0;
      oval(g, -0.12, -0.05 - l1, 0.12, 0.055, 0, P.boots ? "#a9abba" : "#ff9d2e"); oval(g, 0.12, -0.05 - l2, 0.12, 0.055, 0, P.boots ? "#a9abba" : "#ff9d2e");
      g.save(); g.rotate(w); [-1, 1].forEach(function(q){ oval(g, q * 0.3, -0.53, 0.07, 0.21, -q * (0.5 + Math.abs(w) * 4), "#22304f"); if(P.magnet) dot(g, q * 0.38, -0.38, 0.07, "#e5484d"); });
      g.fillStyle = grad(g, "#4a5f94", "#1f2a47", -1.25, -0.1); g.beginPath(); g.moveTo(0, -1.24); g.bezierCurveTo(0.27, -1.24, 0.24, -0.95, 0.27, -0.72); g.bezierCurveTo(0.38, -0.25, 0.2, -0.06, 0, -0.06); g.bezierCurveTo(-0.2, -0.06, -0.38, -0.25, -0.27, -0.72); g.bezierCurveTo(-0.24, -0.95, -0.27, -1.24, 0, -1.24); g.fill();
      oval(g, -0.12, -0.5, 0.05, 0.2, 0.15, "rgba(255,255,255,.14)"); g.fillStyle = "#1b253f"; g.beginPath(); g.moveTo(-0.07, -0.12); g.lineTo(0, 0.0); g.lineTo(0.07, -0.12); g.closePath(); g.fill();
      scarf2(g, P, "#3fa66b", "#ffe08a"); g.strokeStyle = "#e5484d"; g.lineWidth = 0.05; g.beginPath(); g.arc(0, -1.03, 0.235, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); [-1, 1].forEach(function(q){ dot(g, q * 0.24, -1.0, 0.085, "#ff7f86"); dot(g, q * 0.25, -1.01, 0.05, "#ffb3b7"); }); g.restore(); },
    deer: function(g, P){   // пятнышки, белый хвостик, гирлянда на рогах
      legs2(g, P, "#8d5a2e", "#4a2f1c", 0.11); arms2(g, P, "#9a6433", "#4a2f1c", 0.11); g.fillStyle = grad(g, "#c48a50", "#8f5a2c", -0.85, -0.25); g.beginPath(); g.ellipse(0, -0.54, 0.25, 0.32, 0, 0, 7); g.fill();
      [[-0.11, -0.66], [0.1, -0.7], [0.0, -0.58], [-0.14, -0.5], [0.15, -0.54]].forEach(function(q){ dot(g, q[0], q[1], 0.028, "#ffe9c9"); }); var tw = P.run ? Math.sin(P.ph * 2) * 0.02 : 0; oval(g, tw, -0.34, 0.075, 0.095, 0, "#fff6e6"); oval(g, tw, -0.31, 0.04, 0.055, 0, "#f0d9b8");
      [-1, 1].forEach(function(q){ line(g, [q * 0.08, -1.14, q * 0.15, -1.26, q * 0.17, -1.42], 0.042, "#ecd2a2"); line(g, [q * 0.15, -1.27, q * 0.27, -1.34], 0.036, "#ecd2a2"); line(g, [q * 0.11, -1.2, q * 0.05, -1.3], 0.03, "#ecd2a2"); oval(g, q * 0.23, -1.05, 0.1, 0.05, -q * 0.45, "#9a6433"); oval(g, q * 0.235, -1.045, 0.06, 0.026, -q * 0.45, "#f2c6a6"); });
      dot(g, 0, -0.99, 0.195, grad(g, "#c98f55", "#a26a37", -1.18, -0.8)); oval(g, 0, -1.13, 0.05, 0.06, 0, "#8f5a2c");
      [[-0.27, -1.34], [-0.17, -1.42], [-0.12, -1.24], [0.12, -1.24], [0.17, -1.42], [0.27, -1.34]].forEach(function(q, i){ var on = (Math.floor(P.t * 3) + i) % 2; dot(g, q[0], q[1], on ? 0.042 : 0.034, BULBS[i % BULBS.length]); });
      scarf2(g, P, "#cf2f3a", "#ffffff"); dot(g, -0.1, -0.74, 0.045, "#ffd34d"); dot(g, -0.1, -0.725, 0.014, "#8a6410"); },
    bear: function(g, P){   // свитер с северным узором, круглые ушки
      legs2(g, P, "#eef2fb", "#dfe6f4", 0.14); arms2(g, P, "#3f7fd0", "#ffffff", 0.14); g.fillStyle = grad(g, "#ffffff", "#d5dff0", -0.8, -0.2); g.beginPath(); g.ellipse(0, -0.44, 0.285, 0.26, 0, 0, 7); g.fill();
      g.fillStyle = grad(g, "#5b9be8", "#2f66b4", -0.86, -0.38); g.beginPath(); g.moveTo(-0.17, -0.83); g.quadraticCurveTo(0, -0.88, 0.17, -0.83); g.quadraticCurveTo(0.29, -0.62, 0.29, -0.4); g.quadraticCurveTo(0, -0.33, -0.29, -0.4); g.quadraticCurveTo(-0.29, -0.62, -0.17, -0.83); g.fill();
      line(g, [-0.23, -0.67, 0, -0.64, 0.23, -0.67], 0.025, "#ffffff"); line(g, [-0.28, -0.46, 0, -0.41, 0.28, -0.46], 0.035, "#ffffff"); [-0.16, 0, 0.16].forEach(function(x){ snowfl(g, x, -0.545, 0.05, "#ffffff"); }); dot(g, 0, -0.31, 0.075, "#ffffff"); dot(g, 0.015, -0.295, 0.045, "#e3eaf6");
      [-1, 1].forEach(function(q){ dot(g, q * 0.165, -1.17, 0.085, "#f4f7fe"); dot(g, q * 0.165, -1.165, 0.045, "#d5dff0"); }); dot(g, 0, -0.99, 0.22, grad(g, "#ffffff", "#dde6f5", -1.2, -0.78)); scarf2(g, P, "#ffb03a", "#ffffff"); },
    cat: function(g, P){   // рыжий, полосатый, хвост качается; красный колпак
      var sw = Math.sin(P.t * 5) * 0.09; legs2(g, P, "#ee9b45", "#fff4e4", 0.11); arms2(g, P, "#ee9b45", "#fff4e4", 0.11);
      g.fillStyle = grad(g, "#ffb966", "#dd8330", -0.85, -0.25); g.beginPath(); g.ellipse(0, -0.53, 0.245, 0.31, 0, 0, 7); g.fill();
      [-0.68, -0.57, -0.46].forEach(function(yy){ line(g, [-0.2, yy, -0.1, yy + 0.03], 0.035, "#c56a1e"); line(g, [0.2, yy, 0.1, yy + 0.03], 0.035, "#c56a1e"); });
      g.strokeStyle = "#ee9b45"; g.lineWidth = 0.1; g.beginPath(); g.moveTo(0, -0.32); g.bezierCurveTo(0.22 + sw, -0.2, 0.42 + sw, -0.35, 0.3 + sw, -0.6); g.stroke(); g.strokeStyle = "#fff4e4"; g.beginPath(); g.moveTo(0.325 + sw, -0.53); g.lineTo(0.3 + sw, -0.6); g.stroke();
      [-1, 1].forEach(function(q){ g.fillStyle = "#ee9b45"; g.beginPath(); g.moveTo(q * 0.21, -1.0); g.lineTo(q * 0.25, -1.27); g.lineTo(q * 0.06, -1.15); g.closePath(); g.fill(); }); dot(g, 0, -0.98, 0.205, grad(g, "#ffb966", "#e58c38", -1.18, -0.78));
      [-0.07, 0, 0.07].forEach(function(x){ line(g, [x, -0.99, x * 0.9, -0.9], 0.03, "#c56a1e"); }); scarf2(g, P, "#3fa66b", "#ffffff"); santaHat(g, P, "#ee5058", "#b8232f"); }
  };
  // объёмные фигурки (adv/spr.js); нет картинки — false, рисуем по-старому
  function S3(g, n, x, y, u, sx, sy){ return !!window.advSpr && window.advSpr(g, n, x, y, u, sx, sy); }
  function f8(ph, n){ var f = ph / 6.2832 % 1; return Math.floor((f < 0 ? f + 1 : f) * n) % n; }
  function drawSkin(g, id, u, P){ g.save(); g.scale(u, u); g.lineCap = "round"; g.lineJoin = "round"; (HERO[id] || HERO.girl)(g, P); g.restore(); }

  ADVG.run = {
    title: { ru: "Новогодний забег", zh: "新年快跑" },
    keys: { ru: "Стрелки или WASD, пробел — прыжок, E — тюбинг.", zh: "方向键或 WASD，空格跳跃，E 使用雪圈。" },
    hint: { ru: "Смахивайте: в стороны — дорожка, вверх — прыжок, вниз — перекат. На развилках выбирайте, куда бежать. Двойное нажатие — тюбинг.",
            zh: "滑动屏幕：左右换道，上滑跳跃，下滑翻滚。到岔路口自己选路。双击屏幕 — 使用雪圈。" },
    sheets: function(){ var b = null; try{ b = JSON.parse(localStorage.getItem("advRunBag") || "null"); }catch(e){} return ["run", "items", "back_" + skinOf(b && b.cur).id]; },   // листы фигурок, которые нужны сразу
    lives: 0, score: true, home: true,   // home — главная страница игры: «Выйти» ведёт на неё, покупки только там
    create: function(ctx){
      var C = ctx.col, dark = C.dark;
      var SKY_T = dark ? "#0d1430" : "#2f4a86", SKY_B = dark ? "#3b2f5e" : "#b89ac8", FOG = dark ? "#2e2850" : "#a593c0";
      var SNOW = dark ? "#b9c3d8" : "#eef2f8", SNOW2 = dark ? "#9eaac2" : "#d7dfeb", WALK = dark ? "#cdd5e6" : "#f7f9fc";
      var SHADE = dark ? "#2a2f55" : "#3a3f6a", RAIL = dark ? "rgba(70,78,105,.75)" : "rgba(120,130,155,.7)";
      var cx, hy, gy0, LW, W, H;
      var bag = loadBag(), freeKey = true, contN = 0, cont = null, tubeCD = 0, lastTap = 0, tubeTipT = 0, bagDirty = false, bagSaveT = 0, contBtn = null, noBtn = null, tubeBtn = null;
      function loadBag(){ var b = null; try{ b = JSON.parse(localStorage.getItem(BAGKEY) || "null"); }catch(e){}
        if(!b || typeof b !== "object") b = {}; var r = { m: Math.max(0, +b.m || 0), k: Math.max(0, +b.k || 0), t: Math.max(0, +b.t || 0), g: b.g ? 1 : 0, v: +b.v || 0, own: Array.isArray(b.own) ? b.own : [], cur: b.cur || "girl", qd: Math.max(0, +b.qd || 0), qs: +b.qs || 0, up: {},
          q: (Array.isArray(b.q) ? b.q : []).filter(function(q){ return q && QUESTS[q.k] && +q.n > 0 && +q.r > 0; }).slice(0, 3).map(function(q){ return { k: q.k, n: +q.n, r: Math.min(60, +q.r), d: q.d ? 1 : 0 }; }) };
        for(var u in PW) r.up[u] = Math.max(0, Math.min(3, Math.floor(+(b.up || {})[u] || 0)));
        if(r.cur !== "girl" && r.own.indexOf(r.cur) < 0) r.cur = "girl";
        if(r.v === 2){ r.m = r.m * 4; r.v = 3; try{ localStorage.setItem(BAGKEY, JSON.stringify(r)); }catch(e){} }   // v354 по ошибке делила запас на 4 — возвращаем
        if(!r.g){ r.g = 1; r.t += GIFT_T; try{ localStorage.setItem(BAGKEY, JSON.stringify(r)); }catch(e){} }   // стартовый подарок: 15 тюбингов, один раз
        return r; }
      // набор из трёх случайных заданий меняется целиком раз в 15 минут; выполнил все — ждёшь следующих
      function qslot(){ return Math.floor(Date.now() / QSLOT); }
      function tasksDue(){ return bag.qs !== qslot() || bag.q.length < 3; }
      function freshQuests(){ if(!tasksDue()) return; var had = bag.q.map(function(q){ return q.k; }); bag.q = []; bag.qs = qslot();
        while(bag.q.length < 3){ var c = Object.keys(QUESTS).filter(function(k){ return had.indexOf(k) < 0; }), k = c[Math.floor(Math.random() * c.length)], lv = Math.floor(Math.random() * (1 + Math.min(2, Math.floor(bag.qd / 3)))); had.push(k); bag.q.push({ k: k, n: QUESTS[k].n[lv], r: QREW[lv], d: 0 }); }
        saveBag(); }
      function tasksLeft(){ return Math.max(0, Math.ceil(((bag.qs + 1) * QSLOT - Date.now()) / 1000)); }
      function dur(p){ return PW[p][Math.min(3, bag.up[p] || 0)]; }
      // сколько набрано сейчас; «подряд» и «не споткнуться» — текущая серия, чтобы было видно, что она сбилась
      function qval(k){ return Math.floor((k === "roofs" ? qc.roof0 : k === "clean" ? dist - (qc.clean0 || 0) : qc[k]) || 0); }
      function questCheck(dt){
        for(var i = 0; i < bag.q.length; i++){ var q = bag.q[i]; if(q.d || (qc[q.k] || 0) < q.n) continue; q.d = 1; bag.qd++; bag.m += q.r; saveBag(); doneQ.push({ s: ctx.t(QS[q.k][0], QS[q.k][1]) + "  +" + q.r, t: 0 }); }
        for(i = doneQ.length - 1; i >= 0; i--){ doneQ[i].t += dt; if(doneQ[i].t > DONE_T) doneQ.splice(i, 1); } }
      function tasks(){ return bag.q.map(function(q){ return { text: ctx.t(QUESTS[q.k].ru(q.n), QUESTS[q.k].zh(q.n)), n: q.n, p: q.d ? q.n : Math.min(q.n, ctx.state === "pause" ? qval(q.k) : Math.floor(qc[q.k] || 0)), done: !!q.d, r: q.r }; }); }
      function saveBag(){ bagDirty = false; try{ localStorage.setItem(BAGKEY, JSON.stringify(bag)); }catch(e){} }
      var camY = 0, px, lane, lastLane, y, vy, floorY, rollT, queuedRoll, dist, speed, t, inv, stumCool, chase, chX, over;
      var slow = 1, dogY = 0, skyA = 0, skyL = 0, gate, flash, boost, tilt, pvx, rowZ, wt, fw, qc = {}, roofCar, zones, zoneShown, secK, secLeft, slOpen, padGap, emptyN = 0, seen = {}, rowSeen = {}, doneQ = [], objs, resv, hz, prevA, nextA, rowN, magA, flakes, parts, pops, sw, pw, pts, tip, tipT, tipDone, tipOn, learn, tutQ, tut, rampSeen;
      // обучение: что игрок уже умеет (биты: 0 — в сторону, 1 — прыжок, 2 — перекат, 3 — дворник, 4 — горка); хранится между партиями
      function loadLearn(){ try{ return +localStorage.getItem(LEARNKEY) || 0; }catch(e){ return 0; } }
      function learnBit(n){ if(learn & (1 << n)) return false; learn |= 1 << n; try{ localStorage.setItem(LEARNKEY, String(learn)); }catch(e){} return true; }

      function lay(){ W = ctx.W; H = ctx.H; cx = W / 2; gy0 = H * 0.87; hy = H * (0.33 - 0.09 * (tilt || 0)); LW = Math.min(Math.max(Math.min(W * 0.28, H * 0.19), W / 9.5), H * 0.21); }
      function K(z){ return D0 / (Math.max(z, ZN) + D0); }
      function SX(X, z){ return cx + X * LW * K(z); }
      function SY(Y, z){ var k = K(z); return hy + ((gy0 - hy) + camY * LW) * k - Y * LW * k; }
      function quad(g, x1, y1, z1, x2, y2, z2, x3, y3, z3, x4, y4, z4){
        g.beginPath(); g.moveTo(SX(x1, z1), SY(y1, z1)); g.lineTo(SX(x2, z2), SY(y2, z2)); g.lineTo(SX(x3, z3), SY(y3, z3)); g.lineTo(SX(x4, z4), SY(y4, z4)); g.closePath();
      }

      function reset(){
        lay(); camY = 0; px = 0; lane = 0; lastLane = 0; y = 0; vy = 0; floorY = 0; rollT = 0; queuedRoll = false; dist = 0; speed = 9; t = 0; inv = 0; stumCool = 0; chase = 0; chX = 0; over = false;
        objs = []; resv = []; hz = []; prevA = 0; nextA = 34; gate = null; flash = 0; boost = 1; tilt = 0; pvx = 0; rowZ = "street"; wt = { k: "", a: 0, next: 22 + Math.random() * 10, last: "" }; fw = []; qc = {}; roofCar = null; zones = ["street"]; zoneShown = 0; secK = "mix"; secLeft = 5; slOpen = 0; padGap = 0; rowN = 0; magA = 0; parts = []; pops = []; sw = null; pts = 0;
        pw = { board: 0, magnet: 0, boots: 0, dogs: 0, choco: 0, mult: 0 }; slow = 1; dogY = 0; tip = 0; tipT = 0; tipDone = false; tipOn = false; learn = loadLearn(); tut = []; rampSeen = false;
        tutQ = [0, 1, 2].filter(function(n){ return !(learn & (1 << n)); });   // первые ряды — учебные, только для ещё не освоенных жестов
        try{ seen = JSON.parse(localStorage.getItem(SEENKEY) || "{}") || {}; }catch(e){ seen = {}; }
        if(bagDirty) saveBag(); bag = loadBag(); freeKey = true; contN = 0; cont = null; tubeCD = 0; lastTap = 0; bagDirty = false; bagSaveT = 0; freshQuests(); doneQ = [];
        var tubeSeen = false; try{ tubeSeen = !!localStorage.getItem(TIPKEY); }catch(e){}
        tubeTipT = !tubeSeen && bag.t > 0 ? 4 : 0;
        if(!flakes){ flakes = []; for(var i = 0; i < 60; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2, v: 0.05 + Math.random() * 0.08, ph: Math.random() * 6 }); }
      }

      // ---------- генератор
      function laneRes(l, a0, a1){ for(var i = 0; i < resv.length; i++){ var r = resv[i]; if(r.l === l && r.to > a0 && r.from < a1) return r; } return null; }
      function nonpassAhead(a){ var n = 0; for(var l = 0; l < 3; l++){ for(var i = 0; i < resv.length; i++){ var r = resv[i]; if(r.l === l - 1 && !r.pass && r.to > a - 3 && r.from < a + 22){ n++; break; } } } return n; }
      // ---------- проверка на проходимость: новый ряд ставится, только если его можно пройти с ЛЮБОЙ дорожки
      // (с земли и с крыши), с запасом на реакцию. hz — помехи в координатах «где в этот момент героиня»:
      //   { l, k:"tram", a, b, ramp } — вагон занимает дорожку от a до b; { l, k:"low"|"high"|"solid", a } — точка
      var T_STEP = 0.05, T_REACT = 4, T_ACT = 5, T_FALL = 11;   // шаг, с; паузы в шагах: реакция после прошлого ряда, после жеста, после спрыгивания с крыши
      function tramSpan(a, len, mov){ return mov ? len / (1 + MR) : len; }   // едущий навстречу проносится быстрее
      function carsLen(cars){ return cars * CAR + (cars - 1) * GAP; }
      function survives(h, p0, p1, l0, v){
        var ds = v * T_STEP, cur = {}, i, q;
        function tramAt(l, x0, x1){ for(var n = 0; n < h.length; n++){ q = h[n]; if(q.k === "tram" && q.l === l && q.b > x0 && q.a - (q.ramp ? RAMP : 0) < x1) return q; } return null; }
        function blockedSoon(l, up, x0, x1){ for(var n = 0; n < h.length; n++){ q = h[n]; if(q.l === l && !up && !q.up && q.k !== "low" && q.k !== "high" && q.a > x0 && q.a <= x1) return true; } return false; }
        cur[(l0 + 1) * 100 + (tramAt(l0, p0, p0 + 0.01) ? 50 : 0) + T_REACT] = 1;
        for(var p = p0; p < p1; p += ds){
          var nx = {}, any = false;
          for(var key0 in cur){
            var l = Math.floor(key0 / 100) - 1, up = key0 % 100 >= 50, c = key0 % 50;
            for(var d = -1; d <= 1; d++){
              if(d && c > 0) continue;
              var nl = l + d; if(nl < -1 || nl > 1) continue;
              if(d && blockedSoon(l, up, p, p + ds * 5)) continue;   // уходить в сторону в последний миг не требуем
              var m = d ? 0.5 : 0, T = tramAt(nl, p - m, p + ds + m), nup = up, nc = d ? T_ACT : Math.max(0, c - 1), ok = true;
              if(up){ if(!T){ nup = false; nc = Math.max(nc, T_FALL); } }
              else if(T){ if(!d && T.ramp && p <= T.a - RAMP) nup = true; else continue; }   // с земли на крышу — только с начала горки
              for(i = 0; i < h.length; i++){ q = h[i]; if(q.k === "tram" || !!q.up !== nup || q.l !== nl || q.a <= p || q.a > p + ds) continue;
                if(q.k === "solid" || nc > 0){ ok = false; break; } nc = T_ACT; }
              if(ok){ nx[(nl + 1) * 100 + (nup ? 50 : 0) + nc] = 1; any = true; }
            }
          }
          if(!any) return false; cur = nx;
        }
        return true;
      }
      function baseV(){ return Math.min(22, 9 + t * 0.13); }
      function zMul(a){ return ZONES[zoneAt(a)].slide ? SLIDE_V : 1; }
      function rowV(a){ return baseV() * Math.max(zMul(a), zMul(prevA)); }   // скорость, с которой героиня придёт к ряду a
      function fair(row, a){ var h = hz.concat(row), v = Math.min(22, baseV() + 0.6) * Math.max(zMul(a), zMul(prevA)); for(var l = -1; l <= 1; l++) if(!survives(h, prevA + 0.5, a + 0.5, l, v)) return false; return true; }
      // развилка на границе районов: gate = { i — номер района за ней, a, opts — 2 или 3 района на выбор, st — вид }; что за ней, решает дорожка
      function planGate(a){ while(!gate && zones.length * ZL < a + 60){ var i = zones.length, last = zones.slice(-3), c = Object.keys(ZONES).filter(function(z){ return last.indexOf(z) < 0; }); c.sort(function(){ return Math.random() - 0.5; });
          if(i === 1 || Math.random() < 0.65){ gate = { i: i, a: i * ZL, opts: c.slice(0, i > 1 && Math.random() < 0.4 ? 3 : 2), st: Math.floor(Math.random() * 4) }; for(var n = objs.length - 1; n >= 0; n--) if(objs[n].k === "mand" && objs[n].a > gate.a - 3) objs.splice(n, 1); }
          else zones.push(c[0]); } }
      function passGate(){ var G = gate, l = Math.max(-1, Math.min(1, Math.round(px))), mid = G.opts.length === 2 && l === 0, n = G.opts.length === 3 ? l + 1 : mid ? (px < 0 ? 0 : 1) : l < 0 ? 0 : 1, free = inv > 0 || pw.dogs > 0;
        zones[G.i] = G.opts[n]; gate = null; hz = []; resv = []; prevA = G.a; nextA = G.a + Math.max(24, speed * 1.3); flash = 1; qc.forks = (qc.forks || 0) + 1;
        if(mid && !free) crash(null); }
      // сколько места до развилки или до района без трамваев
      function room(a){ if(gate) return gate.a - Math.max(10, speed * 0.9) - a; var i = Math.floor(a / ZL) + 1; return zones[i] && ZONES[zones[i]].noTram ? i * ZL - a : 999; }
      function topA(a, cars){ return a + (cars - 1) * (CAR + GAP) + CAR * 0.4; }   // препятствие на крыше — на последнем вагоне
      function zoneAt(a){ return zones[Math.max(0, Math.min(zones.length - 1, Math.floor(a / ZL)))]; }
      function rowHz(a, cont){ var out = [];
        for(var i = 0; i < 3; i++){ var c = cont[i]; if(!c || c.k === "res") continue;
          if(c.k === "pad") continue;
          if(c.cars) out.push({ l: i - 1, k: "tram", a: a, b: a + tramSpan(a, carsLen(c.cars), c.k === "moving"), ramp: c.k === "tramR" });
          if(c.top) out.push({ l: i - 1, k: KIND[c.top].p, a: topA(a, c.cars), up: true });
          if(!c.cars) out.push({ l: i - 1, k: KIND[c.k].p, a: a }); }
        return out; }
      function pick(ws){ var s = 0, k; for(k in ws) s += ws[k]; var r = Math.random() * s; for(k in ws){ r -= ws[k]; if(r <= 0) return k; } return k; }
      function mand(l, a, yy, base){ objs.push({ k: "mand", lane: l, lx: l, a: a, y: yy, base: base || null }); }
      function addTram(l, a, ramp, cars){
        var len = carsLen(cars);
        var T = { k: "tram", lane: l, a0: a, a1: a + len, cars: cars, mov: false, ramp: !!ramp, prevRel: -1 };
        objs.push(T);
        var R = null; if(ramp){ R = { k: "ramp", lane: l, a0: a - RAMP, a1: a }; objs.push(R); }
        resv.push({ l: l, from: a - RAMP - 2, to: a + len + 2, pass: !!ramp });
        if(ramp && Math.random() < MAND_ROOF){
          for(var m = 0; m < 3; m++) mand(l, a + 1.6 + m * MAND_STEP, RH + 0.35, T);
        }
        return T;
      }
      function addMoving(l, a, cars){
        var len = carsLen(cars);
        var T = { k: "tram", lane: l, meet: a, a0: 0, a1: 0, cars: cars, mov: true, len: len, prevRel: -1 };
        T.a0 = a + (a - dist) * MR; T.a1 = T.a0 + len; objs.push(T);
        resv.push({ l: l, from: a - 4, to: a + ZMAX * MR + len + 6, pass: false });
      }
      // случайный ряд: на каждую дорожку — null (пусто), {k:"res"} (занята длинным трамваем) или препятствие
      function rollRow(a){
        var cont = [null, null, null], free = [], i;
        for(i = 0; i < 3; i++) if(laneRes(i - 1, a - RAMP - 2, a + 3)) cont[i] = { k: "res" }; else free.push(i);
        free.sort(function(){ return Math.random() - 0.5; });
        var Z = ZONES[zoneAt(a)], rm = room(a), LOW = Z.ice ? "hole" : "barrier";
        if(free.length === 3 && t > 25 && !Z.slide && Math.random() < 0.1){ var full = Math.random() < 0.5 ? "garl" : LOW; return [{ k: full }, { k: full }, { k: full }]; }
        var S = SEC[secK], top = secK === "roofs" ? 0.65 : 0.35;
        if(S.slalom){   // змейка: открытая дорожка сдвигается от ряда к ряду, на остальных — сплошные
          for(i = 0; i < free.length; i++) if(free[i] !== slOpen + 1 && Math.random() < 0.85) cont[free[i]] = { k: Math.random() < 0.5 ? "snowman" : "stall" };
          return cont; }
        var nMax = t < 10 ? 1 : t < 35 ? Math.min(2, S.n[1]) : S.n[1], nMin = t < 20 ? 1 : S.n[0], n = Math.min(free.length, nMin + Math.floor(Math.random() * (nMax - nMin + 1))), np = nonpassAhead(a);
        for(i = 0; i < n; i++){
          var ws = {}; for(var w in S.w) ws[w] = S.w[w];
          if(Z.noTram || rm < CAR + 3) delete ws.tram, delete ws.tramR; if(Z.noTram || rm < 48) delete ws.moving; if(rm < 34) delete ws.ball;
          if(t < 6) delete ws.high;
          if(t < 5) delete ws.tramR, delete ws.tram;
          if(t < 18) delete ws.moving; if(t < 14) delete ws.ball;
          var k = t < 8 ? (Math.random() < 0.7 ? "low" : "empty") : pick(ws);   // начало — только низкие барьеры: учимся
          var hard = k === "solid" || k === "tram" || k === "moving" || k === "ball";
          if(hard && np >= 2){ if(Z.slide) continue; k = Math.random() < 0.5 ? "low" : (t > 6 ? "high" : "low"); hard = false; }
          if(hard) np++;
          if(k === "empty") continue;
          if(k === "low") k = Z.ice ? "hole" : Math.random() < 0.55 ? "barrier" : "sled"; else if(k === "high") k = "garl"; else if(k === "solid") k = Math.random() < 0.55 ? "snowman" : "stall";
          var c = cont[free[i]] = { k: k };
          if(k === "tram" || k === "tramR") { var cr = S.cars || [1, 3]; c.cars = Math.min(cr[1], cr[0] + Math.floor(Math.random() * Math.min(cr[1] - cr[0] + 1, 1 + t / 30))); c.cars = Math.max(1, Math.min(c.cars, Math.floor((rm + GAP) / (CAR + GAP)))); if(c.cars > 1 && t > 15 && Math.random() < top) c.top = Math.random() < 0.6 ? "cap" : "garl"; } else if(k === "moving") c.cars = Math.random() < 0.5 ? 1 : 2;
        }
        // трамплин на пустой дорожке: подбрасывает к мандаринам
        if(t > 10 && rm > 25 && Math.random() < (S.pads || 0.13)) for(i = 0; i < 3; i++) if(!cont[i]){ cont[i] = { k: "pad" }; break; }
        return cont;
      }
      function nextSec(a){ var z = ZONES[zoneAt(a)].sec, c = z.filter(function(x){ return x !== secK; }); if(!c.length) c = z;
        secK = t < 9 ? "mix" : c[Math.floor(Math.random() * c.length)]; secLeft = secK === "roofs" ? 6 : secK === "slalom" ? 5 : 4 + Math.floor(Math.random() * 2); }
      function makeRow(a){
        rowN++; var i, q;
        for(i = hz.length - 1; i >= 0; i--) if((hz[i].b || hz[i].a) < prevA) hz.splice(i, 1);
        if(tutQ.length){   // учебный ряд: снеговик посередине — уйти в сторону; барьер во всю ширину — прыгнуть; растяжка во всю ширину — перекатиться
          var gq = tutQ.shift();
          if(gq === 0){ objs.push({ k: "snowman", lane: 0, a: a, y: 0 }); hz.push({ l: 0, k: "solid", a: a }); }
          else for(q = -1; q <= 1; q++){ var kq = gq === 1 ? "barrier" : "garl"; objs.push({ k: kq, lane: q, a: a, y: 0 }); hz.push({ l: q, k: KIND[kq].p, a: a }); }
          tut.push({ g: gq, a: a, done: false }); prevA = a; return;
        }
        if(zoneAt(a) !== rowZ){ rowZ = zoneAt(a); secLeft = 0; }   // новый район — новый участок
        if(secLeft-- <= 0) nextSec(a);
        if(SEC[secK].slalom) slOpen = slOpen ? 0 : (Math.random() < 0.5 ? -1 : 1);
        padGap = 0;
        var lanes = [-1, 0, 1], cont = null, row = [];
        for(var tr = 0; tr < 12 && !cont; tr++){ var c0 = rollRow(a); row = rowHz(a, c0); if(fair(row, a)) cont = c0; }
        if(!cont){ emptyN++; row = []; cont = lanes.map(function(l){ return laneRes(l, a - RAMP - 2, a + 3) ? { k: "res" } : null; }); }   // не нашлось — пустой ряд, передышка
        hz = hz.concat(row); prevA = a;
        // мандарины — не больше чем на одной дорожке ряда
        var mr = Math.random(), ml = mr < MAND_ROW + MAND_ONE ? Math.floor(Math.random() * 3) : -1, chain = mr < MAND_ROW, rich = a < magA, free = [];
        // сразу за магнитом — богатые ряды: цепочки на двух дорожках, если они проходимы
        if(rich){ for(i = 0; i < 3; i++) if(!cont[i] || (KIND[cont[i].k] && KIND[cont[i].k].p !== "solid" && !cont[i].cars)) free.push(i); while(free.length > 2) free.splice(Math.floor(Math.random() * free.length), 1); chain = true; }
        for(i = 0; i < 3; i++){
          var l = lanes[i], c = cont[i];
          if(c && c.k === "res") continue;
          if(c && c.cars){ if(c.k === "moving") addMoving(l, a, c.cars); else { var TT = addTram(l, a, c.k === "tramR", c.cars); if(c.top) objs.push({ k: c.top, lane: l, a: topA(a, c.cars), y: 0, yb: RH, base: TT }); } continue; }
          if(c && c.k === "ball"){ objs.push({ k: "ball", lane: l, meet: a, a: a + (a - dist) * MR, y: 0 }); resv.push({ l: l, from: a - 4, to: a + ZMAX * MR + 4, pass: false }); continue; }
          if(c && c.k === "pad"){ objs.push({ k: "pad", lane: l, a: a, y: 0 }); padGap = rowV(a) * 0.6;
            for(var pt = 0.36; pt < 0.65; pt += 0.13) mand(l, a + rowV(a) * pt, PAD_V * pt - GR * pt * pt / 2 + 0.3); continue; }
          if(c) objs.push({ k: c.k, lane: l, a: a, y: 0 });
          // дугой над низким, низом под растяжкой
          if((rich ? free.indexOf(i) >= 0 : i === ml) && (!c || KIND[c.k].p !== "solid")){
            var mn = !chain || (c && KIND[c.k].p === "high") ? 1 : c ? 3 : rich ? 5 : 3 + Math.floor(Math.random() * 2), from = a - (mn - 1) / 2 * MAND_STEP;   // редкая короткая цепочка из 3–4 или один
            for(var mi = 0; mi < mn; mi++){ var s = from + mi * MAND_STEP;
              if(laneRes(l, s - 0.6, s + 0.6)) continue;
              var yy = 0.32; if(c && KIND[c.k].p === "low"){ var d = (s - a) / 3; yy = 0.32 + Math.max(0, 1 - d * d) * (KIND[c.k].h + 0.55); }
              mand(l, s, yy);
            }
          }
        }
        // бонус — раз в несколько рядов, на свободной дорожке
        if(rowN % 8 === 4 && !objs.some(function(o){ return o.k === "item" && !o.taken && o.a > dist - 1; })){   // на дороге — не больше одного
          var cand = []; for(i = 0; i < 3; i++) if(cont[i] === null && !laneRes(lanes[i], a - 5, a - 2)) cand.push(i);
          if(cand.length){ var pk = pick({ board: 1.6, magnet: 2.5, boots: 2, dogs: 1.6, choco: baseV() >= CHOCO_V ? 1.6 : 0, mult: 2, gift: 1.6 }); objs.push({ k: "item", p: pk, lane: lanes[cand[Math.floor(Math.random() * cand.length)]], lx: 0, a: a - 3.5, y: 0.45 }); objs[objs.length - 1].lx = objs[objs.length - 1].lane; if(pk === "magnet") magA = a + rowV(a) * dur("magnet"); }
        }
      }

      // ---------- управление
      function tipAct(n){ learnBit(n); for(var i = 0; i < tut.length; i++) if(tut[i].g === n) tut[i].done = true; }
      function moveLane(d){ var nl = Math.max(-1, Math.min(1, lane + d)); if(nl !== lane){ lastLane = lane; lane = nl; } tipAct(0); }
      function grounded(){ return pw.dogs <= 0 && y <= floorY + 0.02 && vy <= 0; }
      function jump(){ if(grounded()){ vy = pw.boots > 0 ? JV_SUPER : JV; rollT = 0; queuedRoll = false; } tipAct(1); }
      function roll(){ if(pw.dogs > 0) return; var sl = ZONES[zoneAt(dist)].slide && ZONES[zoneAt(dist + speed)].slide;   // на санях не перекатиться
        if(!grounded()){ vy = Math.min(vy, -14); queuedRoll = !sl; } else if(sl) return; else rollT = ROLL; tipAct(2); }
      function act(dir){ if(over || cont) return; if(dir === "l") moveLane(-1); else if(dir === "r") moveLane(1); else if(dir === "u") jump(); else roll(); }

      function burst(x, yy, c, n){ for(var i = 0; i < n && parts.length < 80; i++){ var an = Math.random() * 6.283, v = 40 + Math.random() * 120; parts.push({ x: x, y: yy, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 40, t: 0, life: 0.4 + Math.random() * 0.3, c: c }); } }
      function pop(s){ pops = [{ x: cx, s: s, t: 0 }]; }   // одна надпись, в небе над горизонтом: дорогу не закрывает
      function crash(o){
        if(inv > 0) { if(o) o.ghost = true; return; }
        if(pw.board > 0){ breakTube(); return; }
        ctx.shake(); if(navigator.vibrate) try{ navigator.vibrate([60, 40, 90]); }catch(e){}
        die();
      }
      function stumble(){
        if(inv > 0 || stumCool > 0) return;
        if(pw.board > 0){ breakTube(); return; }
        stumCool = 0.7; qc.clean0 = dist; ctx.shake(); if(navigator.vibrate) try{ navigator.vibrate(40); }catch(e){}
        if(chase > 0){ chase = 0; crash(null); return; }
        chase = 3.2;
        if(learnBit(3)) pop(ctx.t("Ещё раз споткнётесь — дворник поймает", "再绊倒一次就会被抓住"));
      }
      // тюбинг ломается и сносит всё рядом и на ~1,5 с бега вперёд — снежным облачком
      function breakTube(){
        pw.board = 0; tubeCD = TUBE_CD; inv = 1.0; stumCool = 0.7; ctx.shake();
        clearAhead(dist - 2.5, dist + speed * 1.6 + 2);
        pop(ctx.t("Тюбинг спас!", "雪圈救了你！"));
      }
      function puff(X, Y, z){ var x = SX(X, z), yy = SY(Y, z), u = LW * K(z);
        for(var i = 0; i < 7 && parts.length < 120; i++){ var an = Math.random() * 6.283, v = 20 + Math.random() * 60;
          parts.push({ x: x + Math.cos(an) * u * 0.2, y: yy + Math.sin(an) * u * 0.2, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 30, t: 0, life: 0.7 + Math.random() * 0.3, c: "#ffffff", s: u * (0.12 + Math.random() * 0.12), g: 0 }); } }
      function clearAhead(a0, a1){
        var gone = [];
        for(var i = objs.length - 1; i >= 0; i--){ var o = objs[i];
          if(KIND[o.k] && o.a >= a0 && o.a <= a1){ puff(o.lane, 0.5, o.a - dist); objs.splice(i, 1); }
          else if((o.k === "tram" || o.k === "ramp") && o.a1 >= a0 && o.a0 <= a1){ gone.push(o); puff(o.lane, o.k === "tram" ? 0.8 : 0.4, Math.max(o.a0, dist) - dist); if(o.k === "tram") puff(o.lane, 0.8, Math.min(o.a1, a1) - dist); objs.splice(i, 1); }
        }
        if(gone.length) for(i = objs.length - 1; i >= 0; i--) if(objs[i].base && gone.indexOf(objs[i].base) >= 0) objs.splice(i, 1);
      }
      // проигрыш: если хватает ключей — пауза «Продолжить?», иначе конец
      function contCost(){ return CONT_COST[Math.min(contN, CONT_COST.length - 1)]; }
      function keysHave(){ return (freeKey ? 1 : 0) + bag.k; }
      function die(){ if(keysHave() >= contCost()) cont = { t: 5 }; else finish(); }
      function finish(){ cont = null; over = true; saveBag(); ctx.over(); }
      function doContinue(){
        var c = contCost(); if(keysHave() < c) return finish();
        if(freeKey){ freeKey = false; c--; } bag.k -= c; saveBag();
        contN++; cont = null; inv = 2; chase = 0; stumCool = 0; rollT = 0; vy = 0;
        clearAhead(dist - 3, dist + speed * 2 + 4);
        pop(ctx.t("Бежим дальше!", "继续跑！"));
      }
      function tryTube(){
        if(over || cont) return;
        if(pw.board > 0) return;
        if(tubeCD > 0){ pop(ctx.t("Тюбинг через " + Math.ceil(tubeCD) + " с", Math.ceil(tubeCD) + "秒后可用雪圈")); return; }
        if(bag.t <= 0){ pop(ctx.t("Тюбингов нет", "没有雪圈了")); return; }
        bag.t--; saveBag(); pw.board = dur("board"); pop(ctx.t(PW_NAME.board[0], PW_NAME.board[1]));
        if(tubeTipT > 0){ tubeTipT = 0; try{ localStorage.setItem(TIPKEY, "1"); }catch(e){} }
      }
      function activate(p){
        if(p === "gift"){
          if(Math.random() < 0.25){ bag.t++; saveBag(); pop(ctx.t("Подарок: тюбинг в запас", "礼物：雪圈一个")); }
          else { var n = 3 + Math.floor(Math.random() * 6); bag.m += n; saveBag(); pop(ctx.t("Подарок: " + pl(n, "мандарин", "мандарина", "мандаринов"), "礼物：" + n + "个橘子")); }
          return;
        }
        if(p === "board" && (pw.board > 0 || tubeCD > 0)){ bag.t++; saveBag(); pop(ctx.t("Тюбинг в запас", "雪圈 +1")); return; }
        pw[p] = dur(p); pop(ctx.t(PW_NAME[p][0], PW_NAME[p][1]));
        if(p === "dogs"){
          vy = 0; rollT = 0; queuedRoll = false; dogY = y;
          skyL = lane; skyA = dist + speed * slow * 0.8;
        }
      }

      // мандарины в небе, пока везут хаски: цепочки по три, следующая — на той же дорожке или на соседней
      function skyRow(){
        var v = speed * slow, end = dist + Math.min(ZMAX, v * (pw.dogs - 0.3)), len = 2 * MAND_STEP;
        skyA = Math.max(skyA, dist + v * 0.6);
        while(skyA + len < end && !(gate && skyA + len > gate.a - 3)){
          for(var m = 0; m < 3; m++){ mand(skyL, skyA + m * MAND_STEP, FLY + 0.15); objs[objs.length - 1].sky = 1; }
          skyA += len + v * 0.65;
          if(Math.random() < 0.6) skyL = skyL ? 0 : Math.random() < 0.5 ? -1 : 1;
        }
      }
      function skyClear(){ for(var n = objs.length - 1; n >= 0; n--) if(objs[n].sky) objs.splice(n, 1); }

      // мелкий шаг: на большой скорости кадр длинный, и героиня перескакивала конец горки — «врезалась» в трамвай
      function step(dt){ for(var n = Math.ceil(dt / 0.017), i = 0; i < n && !over; i++) tick(dt / n); }
      function tick(dt){
        lay(); if(over) return;
        if(cont){ cont.t -= dt; if(cont.t <= 0) finish(); return; }
        if(bagDirty){ bagSaveT += dt; if(bagSaveT > 2){ bagSaveT = 0; saveBag(); } }
        if(tubeCD > 0) tubeCD = Math.max(0, tubeCD - dt);
        // учебная пауза: перед учебным препятствием игра почти замирает, пока игрок не сделает нужный жест
        while(tut.length && tut[0].a < dist - 1) tut.shift();
        var cu = tut[0]; tipOn = false;
        if(cu && !cu.done && cu.a - dist < speed * 0.85 + 1.5){ tipOn = true; tip = cu.g; tipT += dt; dt *= 0.08; } else tipT = 0;
        if(!tipOn && !tut.length && tubeTipT > 0){ tubeTipT -= dt; if(tubeTipT <= 0) try{ localStorage.setItem(TIPKEY, "1"); }catch(e){} }
        if(!rampSeen && !(learn & 16)){ for(var ri = 0; ri < objs.length; ri++){ var ro = objs[ri]; if(ro.k === "ramp" && ro.a0 - dist < speed * 1.3 && ro.a0 > dist){ rampSeen = true; learnBit(4); pop(ctx.t("По горке — на крышу трамвая", "沿雪坡跑上电车车顶")); break; } } }
        // горячий шоколад: замедляется всё, кроме самих бонусов — на них время идёт как обычно
        var rdt = dt; slow += ((pw.choco > 0 ? 0.6 : 1) - slow) * Math.min(1, dt * 5); dt *= slow;
        t += dt;
        var Zn = ZONES[zoneAt(dist)]; boost += ((Zn.slide ? SLIDE_V : 1) - boost) * Math.min(1, dt * 1.6); tilt += ((Zn.slide ? 1 : 0) - tilt) * Math.min(1, dt * 2); if(flash > 0) flash = Math.max(0, flash - dt * 2.2);
        speed = baseV() * boost; weather(dt);
        var dd = speed * dt; dist += dd;
        pts += dd * 1.2 * (pw.mult > 0 ? 2 : 1);
        for(var p in pw) if(pw[p] > 0 && p !== "board"){ pw[p] -= rdt; if(pw[p] <= 0){ pw[p] = 0; if(p === "dogs"){ inv = Math.max(inv, 1.2); skyClear(); } } }
        if(pw.dogs > 0) skyRow();
        if(pw.board > 0){ pw.board -= rdt; if(pw.board <= 0){ pw.board = 0; tubeCD = TUBE_CD; } }
        if(inv > 0) inv -= dt; if(stumCool > 0) stumCool -= dt; if(chase > 0) chase -= dt;
        // на льду — заносит: дорожку сменяет плавнее и чуть проскакивает
        if(Zn.ice && pw.dogs <= 0 && floorY < 0.01){ pvx += ((lane - px) * 144 - pvx * 11) * dt; px += pvx * dt; if((px - lane) * pvx > 0 && Math.abs(px - lane) > 0.4){ px = lane + (px > lane ? 0.4 : -0.4); pvx = 0; } }
        else { pvx = 0; px += (lane - px) * Math.min(1, dt * 15); }
        if(gate && dist >= gate.a){ passGate(); if(over || cont) return; }
        chX += (px - chX) * Math.min(1, dt * 5);
        if(rollT > 0) rollT -= dt;
        var i, o, z;
        // едущие трамваи
        for(i = 0; i < objs.length; i++){ o = objs[i]; if(o.k === "tram" && o.mov){ o.a0 = o.meet + (o.meet - dist) * MR; o.a1 = o.a0 + o.len; } else if(o.k === "ball" && !o.done) o.a = o.meet + (o.meet - dist) * MR; }
        var zi = Math.floor(dist / ZL); if(zi > zoneShown){ var was = zones[zoneShown]; zoneShown = zi; if(was === "rink" || was === "slide") qc[was] = (qc[was] || 0) + 1; var zn0 = ZONES[zoneAt(dist)]; pop(ctx.t(zn0.ru, zn0.zh)); }
        qc.dist = dist; qc.zones = zi + 1; qc.clean = Math.max(qc.clean || 0, dist - (qc.clean0 || 0)); questCheck(rdt);
        // пол под ногами: горки и крыши; столкновения с трамваями
        var floor = 0;
        if(pw.dogs > 0){ y += (FLY - y) * Math.min(1, dt * 4); vy = 0; }
        else {
          for(i = 0; i < objs.length; i++){
            o = objs[i]; if(o.k !== "tram" && o.k !== "ramp") continue;
            var ov = Math.abs(px - o.lane) < 0.5, along = dist >= o.a0 - 0.05 && dist <= o.a1, rel = dist - o.a0;
            if(o.k === "ramp"){ if(ov && along) floor = Math.max(floor, Math.max(0, rel) / RAMP * RH); continue; }
            if(ov && along && !o.ghost){
              if(y >= RH - 0.12 || (o.ramp && o.prevRel < 0 && o.prevOv && y > RH * 0.6)){ floor = Math.max(floor, RH); if(y < RH + 0.1){ var rc = o.a0 + "/" + Math.floor(rel / (CAR + GAP)); if(rc !== roofCar){ roofCar = rc; qc.roof0 = (qc.roof0 || 0) + 1; qc.roofs = Math.max(qc.roofs || 0, qc.roof0); } } }
              else if(inv > 0) o.ghost = true;
              else if(o.prevRel < 0 && o.prevOv){ crash(o); if(over || cont) return; }
              else if(!o.sideCool){ o.sideCool = 0.5; lane = lastLane; stumble(); if(over || cont) return; }
            }
            if(o.sideCool){ o.sideCool -= dt; if(o.sideCool <= 0) o.sideCool = 0; }
            o.prevRel = rel; o.prevOv = ov;
          }
          if(vy > 0 || y > floor + 0.02){
            vy -= GR * dt; y += vy * dt;
            if(y <= floor){ y = floor; vy = 0; if(queuedRoll){ rollT = ROLL; queuedRoll = false; } }
          } else { y = floor; vy = 0; if(queuedRoll){ rollT = ROLL; queuedRoll = false; } }
        }
        floorY = floor; if(pw.dogs > 0 || y < 0.02){ qc.roof0 = 0; roofCar = null; }
        camY += ((pw.dogs > 0 ? FLY : floor) * 0.75 - camY) * Math.min(1, dt * 3);
        if(pw.dogs > 0) dogY += (Math.min(FLY + 0.1, y + 0.45) - dogY) * Math.min(1, dt * 9);   // собаки набирают высоту первыми
        // точечные препятствия — проверка в момент, когда героиня до них добегает
        var hh = rollT > 0 ? H_ROLL : H_STAND;
        for(i = objs.length - 1; i >= 0; i--){
          o = objs[i]; if(!o) continue;   // тюбинг мог только что снести несколько препятствий
          z = (o.a != null ? o.a : o.a1) - dist;
          if(KIND[o.k] && !o.done && z <= 0.15){
            o.done = true; if((seen[o.k] || 0) < SEEN_N && pw.dogs <= 0 && rowSeen[o.k] !== o.a){ rowSeen[o.k] = o.a; seen[o.k] = (seen[o.k] || 0) + 1; try{ localStorage.setItem(SEENKEY, JSON.stringify(seen)); }catch(e){} }
            if(Math.abs(px - o.lane) < 0.5 && inv <= 0 && pw.dogs <= 0){
              var kd = KIND[o.k], yr = y - (o.yb || 0);   // высота относительно крыши, если препятствие на ней
              if(yr < -0.3){ /* бежим внизу, препятствие на крыше */ }
              else if(kd.p === "low" && yr >= kd.h && yr < 3) qc.jumps = (qc.jumps || 0) + 1;
              else if(kd.p === "low" && yr < kd.h){ o.hit = 0.01; stumble(); }
              else if(kd.p === "high" && yr + hh > 0.78 && yr < 1.5){ o.hit = 0.01; crash(o); }
              else if(kd.p === "solid" && yr < kd.h - 0.05){ o.hit = 0.01; crash(o); }
              if(over || cont) return;
              if(kd.p === "high" && !o.hit && yr >= -0.3 && rollT > 0) qc.rolls = (qc.rolls || 0) + 1;
            }
          }
          if(o.hit) o.hit += dt;
          if(o.k === "pad" && !o.done && z <= 0.15){ o.done = true; if(Math.abs(px - o.lane) < 0.5 && y < 0.4 && pw.dogs <= 0){ vy = PAD_V; y = Math.max(y, 0.05); rollT = 0; queuedRoll = false; o.hop = 0.01; qc.pads = (qc.pads || 0) + 1; } }
          if(o.hop) o.hop += dt;
          // мандарины и бонусы
          if((o.k === "mand" || o.k === "item") && !o.taken){
            if(pw.magnet > 0 && o.k === "mand" && z < 9 && z > -0.5) o.mag = true;
            if(o.mag){ var kk = Math.min(1, dt * 9); o.lx += (px - o.lx) * kk; o.y += (y + 0.55 - o.y) * kk; o.a -= (o.a - dist) * Math.min(1, dt * 6); z = o.a - dist; }
            if(z < 0.5 && z > -0.4 && Math.abs(o.lx - px) < 0.55 && o.y >= y - 0.25 && o.y <= y + hh + 0.2){
              o.taken = true; var bx = SX(px, 0), by = SY(o.y, 0);
              if(o.k === "item"){ qc.items = (qc.items || 0) + 1; burst(bx, by, PW_C[o.p], 18); activate(o.p); }
              else { bag.m++; qc.mand = (qc.mand || 0) + 1; if(pw.dogs <= 0 && floorY > RH - 0.1) qc.roofm = (qc.roofm || 0) + 1; bagDirty = true; burst(bx, by, "#ffb340", 6); }
            }
          }
          if((o.a1 != null ? o.a1 : o.a) - dist < ZN - 0.2 || o.taken){ if(objs[i] === o) objs.splice(i, 1); }
        }
        for(i = resv.length - 1; i >= 0; i--) if(resv[i].to < dist - 5) resv.splice(i, 1);
        while(nextA < dist + ZMAX){ planGate(nextA); if(gate && nextA > gate.a - Math.max(18, speed * 1.3)) break;   // перед развилкой — чисто, чтобы успеть выбрать
          var zb = Math.floor(nextA / ZL) * ZL; if(zb > 0 && ZONES[zoneAt(zb - 1)].slide && !ZONES[zoneAt(nextA)].slide) nextA = Math.max(nextA, zb + speed);   // после санок — время встать на ноги
          makeRow(nextA); nextA += padGap + rowV(nextA) * (Math.max(0.72, 1.45 - t * 0.011) + (ZONES[zoneAt(nextA)].ice ? 0.16 : 0)) + Math.random() * 3; }
        for(i = parts.length - 1; i >= 0; i--){ var q = parts[i]; q.t += dt; q.vy += (q.g === 0 ? 0 : 300) * dt; if(q.g === 0){ q.vx *= 0.96; q.vy *= 0.96; } q.x += q.vx * dt; q.y += q.vy * dt; if(q.t > q.life) parts.splice(i, 1); }
        for(i = pops.length - 1; i >= 0; i--){ pops[i].t += dt; if(pops[i].t > 1.5) pops.splice(i, 1); }
        if(pw.dogs > 0 && parts.length < 70 && Math.random() < dt * 45) parts.push({ x: SX(px, 0) + (Math.random() - 0.5) * LW * 0.45, y: SY(y - 0.02, 0), vx: (Math.random() - 0.5) * 50, vy: 50 + Math.random() * 90, t: 0, life: 0.7, c: Math.random() < 0.6 ? "#ffd34d" : "#ffffff", g: 0, s: LW * (0.02 + Math.random() * 0.025) });   // золотая пыль за санями
        ctx.score(Math.floor(pts));
      }

      // ---------- погода: ясно → метель, ночь с фонариком или салют → снова ясно
      function weather(dt){
        var ind = zoneAt(dist) === "tunnel";
        wt.next -= dt;
        if(wt.next <= 0){ if(wt.k){ wt.last = wt.k; wt.k = ""; wt.next = 16 + Math.random() * 12; } else if(!ind){ var c = Object.keys(WEATHER).filter(function(k){ return k !== wt.last; }); wt.k = wt.show = c[Math.floor(Math.random() * c.length)]; wt.next = 14 + Math.random() * 5; pop(ctx.t(WEATHER[wt.k][0], WEATHER[wt.k][1])); } }
        wt.a += ((wt.k && !ind ? 1 : 0) - wt.a) * Math.min(1, dt * (ind ? 5 : 1.5));
        for(var i = fw.length - 1; i >= 0; i--){ fw[i].t += dt; if(fw[i].t > 1.7) fw.splice(i, 1); }
        if(wt.k === "fire" && !ind && fw.length < 6 && Math.random() < dt * 2.6) fw.push({ x: 0.5 + (Math.random() - 0.5) * 0.7, y: 0.24 + Math.random() * 0.42, r: 0.8 + Math.random() * 0.6, c: BULBS[Math.floor(Math.random() * 5)], t: 0, n: 14 + Math.floor(Math.random() * 6) });
      }
      function wOn(k){ return wt && wt.show === k ? wt.a : 0; }
      function drawFire(g){ if(!fw || !fw.length) return; g.save(); g.lineCap = "round";
        for(var i = 0; i < fw.length; i++){ var f = fw[i], x = f.x * W, yy = f.y * hy, up = 0.4;
          if(f.t < up){ var q = f.t / up; g.globalAlpha = 0.9; g.strokeStyle = "#ffe9b0"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, hy - (hy - yy) * q); g.lineTo(x, Math.min(hy, hy - (hy - yy) * q + 14)); g.stroke(); continue; }
          var p = (f.t - up) / 1.3, R = LW * f.r * (1 - Math.pow(1 - p, 3)); g.globalAlpha = Math.max(0, 1 - p); g.fillStyle = g.strokeStyle = f.c; g.lineWidth = Math.max(2, LW * 0.028);
          for(var n = 0; n < f.n; n++){ var a = n / f.n * 6.283, dy = p * p * LW * 0.18; g.beginPath(); g.moveTo(x + Math.cos(a) * R * 0.6, yy + Math.sin(a) * R * 0.6 + dy * 0.6); g.lineTo(x + Math.cos(a) * R, yy + Math.sin(a) * R + dy); g.stroke(); g.beginPath(); g.arc(x + Math.cos(a + 0.2) * R * 0.45, yy + Math.sin(a + 0.2) * R * 0.45 + dy, LW * 0.018, 0, 7); g.fill(); } }
        g.restore(); }
      // поверх улицы: мгла метели, темнота с пятном фонарика
      function drawWeather(g){ var a = wOn("blizz"), i;
        if(a > 0.01){ var y0 = SY(0, 46), y1 = SY(0, 7), gr = g.createLinearGradient(0, y0 - LW * 0.9, 0, y1), wc = dark ? "150,160,195" : "226,232,246"; gr.addColorStop(0, "rgba(" + wc + "," + 0.62 * a + ")"); gr.addColorStop(0.45, "rgba(" + wc + "," + 0.5 * a + ")"); gr.addColorStop(1, "rgba(" + wc + ",0)"); g.fillStyle = "rgba(" + wc + "," + 0.62 * a + ")"; g.fillRect(0, 0, W, Math.max(0, y0 - LW * 0.9)); g.fillStyle = gr; g.fillRect(0, y0 - LW * 0.9, W, y1 - y0 + LW * 0.9);
          g.strokeStyle = "rgba(255,255,255," + 0.75 * a + ")"; g.lineCap = "round"; g.beginPath(); g.lineWidth = 2; for(i = 0; i < 70; i++){ var q = (t * (0.9 + hsh(i) * 0.7) + hsh(i + 9)) % 1, x = (1.25 - q * 1.5) * W + (hsh(i + 40) - 0.5) * W * 0.6, yy = (hsh(i + 80) * 1.2 - 0.3 + q * 0.5) * H, L = 12 + hsh(i + 3) * 22; g.moveTo(x, yy); g.lineTo(x + L, yy - L * 0.36); } g.stroke(); }
        a = wOn("night");
        if(a > 0.01){ var fx = SX(px * 0.75, 5), fy = SY(0.5, 9), R = Math.max(LW * 2.1, H * 0.3), g2; g.save(); g.translate(fx, fy); g.scale(1, 1.25); g2 = g.createRadialGradient(0, 0, R * 0.35, 0, 0, R * 1.25); g2.addColorStop(0, "rgba(255,236,170," + 0.1 * a + ")"); g2.addColorStop(0.35, "rgba(40,36,60," + 0.12 * a + ")"); g2.addColorStop(1, "rgba(7,9,28," + 0.66 * a + ")"); g.fillStyle = g2; g.fillRect(-W * 2, -H * 2, W * 4, H * 4); g.restore(); } }

      // ---------- развилка: стена поперёк улицы с проёмами; за ней ничего не рисуем
      function gateX(n, i){ return n === 3 ? i - 1 : i ? 1 : -1; }
      function drawGate(g){ if(!gate) return; var z = gate.a - dist; if(z > ZMAX || z < 0.02) return;
        var n = gate.opts.length, st = gate.st, u = LW * K(z), X = 40, i, j, top = [10.4, 6.6, 6.9, 6.2][st], base = ["#d6a25e", "#8f5a30", "#a9d6f0", "#2d6a4a"][st];
        g.save(); g.globalAlpha = 1 - fogA(z); g.lineJoin = "round"; function f(c){ return fogC(c, z); } function px0(x){ return SX(x, z); } function py(y1){ return SY(y1, z); } function rect(x0, y0, x1, y1){ g.fillRect(px0(x0), py(y1), px0(x1) - px0(x0), py(y0) - py(y1)); }
        g.fillStyle = f(base); rect(-X, 0, X, top);
        if(st === 0){   // дом с арками
          g.fillStyle = f("#b98246"); rect(-X, 0, X, 0.5); g.fillStyle = f("#f3e4c4"); rect(-X, 5.0, X, 5.2); rect(-X, top - 0.3, X, top);
          for(i = -9; i <= 9; i++) for(j = 0; j < 2; j++){ g.fillStyle = f(hsh(i * 3 + j + gate.i) < 0.6 ? "#ffd47a" : "#4a4f78"); rect(i * 1.25 - 0.33, 5.7 + j * 2.2, i * 1.25 + 0.33, 7.2 + j * 2.2); }
          g.fillStyle = f("#ffffff"); rect(-X, top, X, top + 0.25);
        } else if(st === 1){   // деревянные ворота с теремками
          g.fillStyle = f("#75461f"); for(i = -20; i <= 20; i++) rect(i * 0.55 - 0.03, 0, i * 0.55 + 0.03, top); g.fillStyle = f("#b5773f"); rect(-X, 4.9, X, 5.25);
          [-2.7, 0, 2.7].forEach(function(cx1, k1){ var hw = k1 === 1 ? 1 : 0.85, h1 = k1 === 1 ? 2.5 : 1.9; g.fillStyle = f(["#3fa66b", "#d9444f", "#4a78d0"][k1]); g.beginPath(); g.moveTo(px0(cx1 - hw), py(top)); g.lineTo(px0(cx1), py(top + h1)); g.lineTo(px0(cx1 + hw), py(top)); g.closePath(); g.fill(); g.fillStyle = f("#ffd34d"); star(g, px0(cx1), py(top + h1), u * 0.28, u * 0.12); g.fill(); });
          g.fillStyle = f("#ffffff"); rect(-X, top - 0.05, X, top + 0.18);
        } else if(st === 2){   // ледяная стена с зубцами
          for(i = -14; i <= 14; i++) if(i % 2){ g.fillStyle = f("#bfe4f8"); rect(i * 0.8 - 0.4, top, i * 0.8 + 0.4, top + 0.75); }
          g.strokeStyle = f("#e9f8ff"); g.lineWidth = Math.max(1, u * 0.035); g.beginPath(); for(j = 0; j < 8; j++){ g.moveTo(px0(-X), py(j * 0.86)); g.lineTo(px0(X), py(j * 0.86)); for(i = -10; i <= 10; i++){ var bx0 = i * 1.4 + (j % 2 ? 0.7 : 0); g.moveTo(px0(bx0), py(j * 0.86)); g.lineTo(px0(bx0), py(j * 0.86 + 0.86)); } } g.stroke();
        } else {   // стена из ёлок с огоньками
          for(i = -9; i <= 9; i++){ g.fillStyle = f(i % 2 ? "#2f7d52" : "#276a45"); g.beginPath(); g.moveTo(px0(i * 1.1 - 1), py(4.6)); g.lineTo(px0(i * 1.1), py(8 + (i % 2) * 0.8)); g.lineTo(px0(i * 1.1 + 1), py(4.6)); g.closePath(); g.fill(); }
          for(i = 0; i < 60; i++){ g.fillStyle = f(BULBS[i % 5]); g.beginPath(); g.arc(px0((hsh(i) - 0.5) * 9), py(0.4 + hsh(i + 70) * 6), Math.max(1, u * ((Math.floor(t * 3) + i) % 3 ? 0.07 : 0.045)), 0, 7); g.fill(); } }
        for(i = 0; i < n; i++){ var x = gateX(n, i), hw = n === 3 ? 0.41 : 0.5, h = 3.3, Z = ZONES[gate.opts[i]], xl = px0(x - hw), xr = px0(x + hw), yb = py(0), yt = py(h), gr = g.createLinearGradient(0, py(h + 0.6), 0, yb);
          gr.addColorStop(0, Z.c[0]); gr.addColorStop(0.75, Z.c[1]); gr.addColorStop(1, "#ffffff"); g.fillStyle = gr; g.beginPath(); g.moveTo(xl, yb); g.lineTo(xl, yt); g.ellipse((xl + xr) / 2, yt, (xr - xl) / 2, u * 0.6, 0, Math.PI, 0); g.lineTo(xr, yb); g.closePath(); g.fill();
          g.strokeStyle = f(["#fff3d8", "#ffd34d", "#ffffff", "#e5484d"][st]); g.lineWidth = Math.max(1.5, u * 0.09); g.beginPath(); g.moveTo(xl, yb); g.lineTo(xl, yt); g.ellipse((xl + xr) / 2, yt, (xr - xl) / 2, u * 0.6, 0, Math.PI, 0); g.lineTo(xr, yb); g.stroke();
          if(u > 14){ g.save(); g.translate(px0(x), py(2.5)); zoneIcon(g, gate.opts[i], u * 0.32, "#ffffff"); g.restore(); } }
        if(n === 2){ var r = Math.max(8, u * 0.22), a = r * 0.5; g.translate(cx, py(1.5)); g.fillStyle = "#d9363e"; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = r * 0.2; g.lineCap = "round"; g.stroke(); g.beginPath(); g.moveTo(-a, 0); g.lineTo(a, 0); [-1, 1].forEach(function(q){ g.moveTo(q * a * 0.45, -a * 0.5); g.lineTo(q * a, 0); g.lineTo(q * a * 0.45, a * 0.5); }); g.stroke(); }
        g.restore(); }
      // крупные таблички с названиями — видно заранее, куда какая дорожка ведёт
      function drawSigns(g){ if(!gate || over) return; var z = gate.a - dist, al = Math.min(1, (speed * 3.2 - z) / 6); if(al <= 0) return;
        var n = gate.opts.length, sp = Math.min(W * 0.31, 200) * (n === 3 ? 1 : 0.8), yy = Math.max(74, H * 0.2), r = Math.min(24, H * 0.05), cur = Math.round(px); g.save(); g.textAlign = "center"; g.textBaseline = "middle"; g.lineCap = "round"; g.lineJoin = "round";
        for(var i = 0; i < n; i++){ var gx = gateX(n, i), on = gx === cur, x = cx + gx * sp, Z = ZONES[gate.opts[i]], nm = ctx.t(Z.ru, Z.zh), fs = 14; g.font = ctx.font(fs, 800); while(n === 3 && fs > 10 && g.measureText(nm).width + 14 > sp - 10) g.font = ctx.font(--fs, 800); var w = Math.max(r * 2 + 16, g.measureText(nm).width + (n === 3 ? 14 : 20)), h = r * 2 + 34, k = on && n === 2 ? 1.08 : 1;
          g.save(); g.globalAlpha = al; g.translate(x, yy); g.scale(k, k); g.fillStyle = on ? C.accent : dark ? "rgba(20,24,44,.85)" : "rgba(255,255,255,.93)"; rr(g, -w / 2, -h / 2, w, h, 14); g.fill();
          g.save(); g.translate(0, -h / 2 + r + 6); zoneIcon(g, gate.opts[i], r * 0.8, on ? "#ffffff" : C.accent); g.restore(); g.fillStyle = on ? "#ffffff" : C.ink; g.fillText(nm, 0, h / 2 - 14);
          if(!on){ var d = gx < cur ? -1 : 1, ax = d * (w / 2 + 9 + Math.sin(t * 7) * 2); g.strokeStyle = "#ffffff"; g.lineWidth = 4; g.beginPath(); if(ax + x > 6 && ax + x < W - 6){ g.moveTo(ax - d * 4, -7); g.lineTo(ax + d * 3, 0); g.lineTo(ax - d * 4, 7); } g.stroke(); }
          g.restore(); }
        g.restore(); }
      // значки районов: линии одного цвета
      function zoneIcon(g, k, r, c){ g.save(); g.strokeStyle = g.fillStyle = c; g.lineWidth = r * 0.17; g.lineCap = "round"; g.lineJoin = "round"; g.scale(1, 1); g.beginPath();
        function L(){ var p = arguments; g.moveTo(p[0] * r, p[1] * r); for(var i = 2; i < p.length; i += 2) g.lineTo(p[i] * r, p[i + 1] * r); }
        if(k === "street"){ L(-0.7, 0.8, -0.7, -0.4, 0, -0.85, 0.7, -0.4, 0.7, 0.8, -0.7, 0.8); L(-0.25, 0.8, -0.25, 0.25, 0.25, 0.25, 0.25, 0.8); L(-0.25, -0.2, 0.25, -0.2); }
        else if(k === "park"){ L(0, -0.9, 0.5, -0.2, -0.5, -0.2, 0, -0.9); L(-0.3, -0.15, -0.7, 0.5, 0.7, 0.5, 0.3, -0.15); L(0, 0.5, 0, 0.9); }
        else if(k === "fair"){ L(-0.8, -0.2, -0.6, -0.8, 0.6, -0.8, 0.8, -0.2, -0.8, -0.2); L(-0.65, -0.1, -0.65, 0.8, 0.65, 0.8, 0.65, -0.1); L(-0.65, 0.3, 0.65, 0.3); L(-0.25, -0.75, -0.3, -0.25); L(0.25, -0.75, 0.3, -0.25); }
        else if(k === "quay"){ [-0.35, 0.15, 0.65].forEach(function(yy){ g.moveTo(-0.85 * r, yy * r); g.bezierCurveTo(-0.45 * r, (yy - 0.4) * r, -0.35 * r, (yy + 0.35) * r, 0, yy * r); g.bezierCurveTo(0.35 * r, (yy - 0.4) * r, 0.45 * r, (yy + 0.35) * r, 0.85 * r, yy * r); }); }
        else if(k === "tunnel"){ g.moveTo(-0.8 * r, 0.8 * r); g.lineTo(-0.8 * r, 0); g.arc(0, 0, 0.8 * r, Math.PI, 0); g.lineTo(0.8 * r, 0.8 * r); g.moveTo(-0.4 * r, 0.8 * r); g.lineTo(-0.4 * r, 0.1 * r); g.arc(0, 0.1 * r, 0.4 * r, Math.PI, 0); g.lineTo(0.4 * r, 0.8 * r); }
        else if(k === "yard"){ L(-0.85, -0.6, 0.85, -0.6); L(-0.6, -0.6, -0.7, -0.1, -0.45, -0.15, -0.45, 0.6, 0.15, 0.6, 0.15, -0.15, 0.4, -0.1, 0.3, -0.6); L(0.6, -0.6, 0.6, 0.2, 0.8, 0.2); }
        else if(k === "bridge"){ L(-0.9, 0.35, 0.9, 0.35); L(-0.5, 0.8, -0.5, -0.7); L(0.5, 0.8, 0.5, -0.7); g.moveTo(-0.9 * r, 0.2 * r); g.quadraticCurveTo(-0.7 * r, -0.4 * r, -0.5 * r, -0.65 * r); g.quadraticCurveTo(0, 0.5 * r, 0.5 * r, -0.65 * r); g.quadraticCurveTo(0.7 * r, -0.4 * r, 0.9 * r, 0.2 * r); }
        else if(k === "rink"){ L(-0.5, -0.8, -0.5, 0.3, 0.65, 0.3); g.moveTo(0.65 * r, 0.3 * r); g.quadraticCurveTo(0.7 * r, -0.1 * r, 0.1 * r, -0.2 * r); L(0.1, -0.2, 0, -0.8, -0.5, -0.8); L(-0.7, 0.7, 0.75, 0.7); L(-0.3, 0.3, -0.3, 0.7); L(0.45, 0.3, 0.45, 0.7); }
        else { L(-0.8, 0, 0.55, 0); L(-0.55, 0, -0.55, 0.5); L(0.3, 0, 0.3, 0.5); g.moveTo(-0.85 * r, 0.5 * r); g.lineTo(0.55 * r, 0.5 * r); g.quadraticCurveTo(0.95 * r, 0.45 * r, 0.8 * r, -0.05 * r); L(-0.6, -0.4, 0, -0.75); }
        g.stroke(); g.restore(); }

      // ---------- окружение
      function drawSky(g){
        g.fillStyle = FOG; g.fillRect(0, 0, W, H);
        var gr = g.createLinearGradient(0, 0, 0, hy + 10); gr.addColorStop(0, SKY_T); gr.addColorStop(1, SKY_B);
        g.fillStyle = gr; g.fillRect(0, 0, W, hy + 2);
        g.fillStyle = "rgba(255,255,255,.7)";
        for(var i = 0; i < 18; i++){ var sx = hsh(i) * W, sy = hsh(i + 50) * hy * 0.7, tw = 0.5 + 0.5 * Math.sin(t * 2 + i); g.globalAlpha = 0.3 + 0.5 * tw; g.fillRect(sx, sy, 1.6, 1.6); }
        g.globalAlpha = 1;
        var LW0 = LW, base = hy + 1; LW *= 1.7;   // дальний город крупнее
        var bw = LW * 0.5;
        g.fillStyle = mix(FOG, SHADE, 0.35);
        for(var b = -6; b <= 6; b++){ var h2 = LW * (0.12 + hsh(b + 9) * 0.12); g.fillRect(cx + b * bw * 0.5 - bw * 0.25, base - h2, bw * 0.5 + 1, h2); }
        var sh = LW * 0.9, sp = LW * 0.02;
        g.fillStyle = mix(FOG, SHADE, 0.2); g.fillRect(cx - LW * 0.16, base - LW * 0.26, LW * 0.32, LW * 0.26);
        g.fillStyle = "#e9c25a"; g.fillRect(cx - LW * 0.06, base - LW * 0.4, LW * 0.12, LW * 0.15);
        g.beginPath(); g.moveTo(cx - sp * 1.6, base - LW * 0.4); g.lineTo(cx, base - sh); g.lineTo(cx + sp * 1.6, base - LW * 0.4); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,215,110,.25)"; g.beginPath(); g.arc(cx, base - sh, LW * 0.05 + Math.sin(t * 3), 0, 7); g.fill();
        LW = LW0;
        g.fillStyle = FOG; g.fillRect(0, base - 1, W, SY(0, ZMAX) - base + 3);
      }
      function fogA(z){ var b = wOn("blizz"), f = Math.max(0, Math.min(1, (z - ZMAX * 0.55) / (ZMAX * 0.45))); return b ? Math.max(f, b * 0.85 * Math.max(0, Math.min(1, (z - 20) / 20))) : f; }
      function drawGround(g){
        var zn = ZN, zf = ZMAX;
        g.fillStyle = WALK; quad(g, -WALL, 0, zn, -ROAD, 0, zn, -ROAD, 0, zf, -WALL, 0, zf); g.fill();
        quad(g, ROAD, 0, zn, WALL, 0, zn, WALL, 0, zf, ROAD, 0, zf); g.fill();
        var gr = g.createLinearGradient(0, SY(0, zf), 0, H);
        gr.addColorStop(0, FOG); gr.addColorStop(0.25, SNOW2); gr.addColorStop(1, SNOW);
        g.fillStyle = gr; quad(g, -ROAD, 0, zn, ROAD, 0, zn, ROAD, 0, zf, -ROAD, 0, zf); g.fill();
        g.strokeStyle = dark ? "#7d88a3" : "#b7c2d4"; g.lineWidth = 2;
        g.beginPath(); g.moveTo(SX(-ROAD, zn), SY(0, zn)); g.lineTo(SX(-ROAD, zf), SY(0, zf)); g.moveTo(SX(ROAD, zn), SY(0, zn)); g.lineTo(SX(ROAD, zf), SY(0, zf)); g.stroke();
        // трамвайные рельсы и шпалы
        g.fillStyle = dark ? "rgba(90,100,130,.22)" : "rgba(150,165,195,.2)";
        var off = dist % 1.6;
        for(var z = -off - 6.4; z < 40; z += 1.6){ var za = Math.max(z, ZN), z2 = z + 0.35; if(z2 <= za) continue;
          for(var l = -1; l <= 1; l++){ quad(g, l - 0.32, 0, za, l + 0.32, 0, za, l + 0.32, 0, z2, l - 0.32, 0, z2); g.fill(); } }
        g.strokeStyle = RAIL; g.lineWidth = 1.5;
        g.beginPath();
        for(l = -1; l <= 1; l++){ [-0.22, 0.22].forEach(function(o){ g.moveTo(SX(l + o, zn), SY(0, zn)); g.lineTo(SX(l + o, zf), SY(0, zf)); }); }
        g.stroke();
      }
      // своя земля у районов без трамваев: закрывает рельсы
      function drawFloor(g){ var i1 = Math.floor((dist + ZMAX) / ZL), i, z, q, zf;
        for(i = Math.max(0, Math.floor((dist + ZN) / ZL)); i <= i1; i++){ var k = zones[i]; if(!k || !ZONES[k].noTram) continue; var z0 = Math.max(i * ZL - dist, ZN), z1 = Math.min((i + 1) * ZL - dist, ZMAX); if(z1 <= z0) continue;
          var X = k === "yard" ? ROAD : WALL, cc = k === "yard" ? (dark ? ["#a39a8f", "#8d8794"] : ["#e0d6c6", "#cfc4bd"]) : k === "rink" ? (dark ? ["#7fb0d6", "#6d94c2"] : ["#c5e8fa", "#a9d0ee"]) : (dark ? ["#c3cde2", "#a6b2cb"] : ["#f6faff", "#dfe8f6"]);
          var gr = g.createLinearGradient(0, SY(0, ZMAX), 0, H); gr.addColorStop(0, FOG); gr.addColorStop(0.22, cc[1]); gr.addColorStop(1, cc[0]); g.fillStyle = gr; quad(g, -X, 0, z0, X, 0, z0, X, 0, z1, -X, 0, z1); g.fill();
          zf = Math.min(z1, 34); g.lineCap = "round";
          if(k === "yard"){ g.strokeStyle = dark ? "rgba(60,55,75,.4)" : "rgba(130,115,110,.35)"; g.lineWidth = 1; g.beginPath(); for(z = Math.ceil((dist + z0) / 0.9) * 0.9 - dist; z < zf; z += 0.9){ g.moveTo(SX(-X, z), SY(0, z)); g.lineTo(SX(X, z), SY(0, z)); var od = Math.round((z + dist) / 0.9) % 2 ? 0 : 0.32; for(q = -2; q <= 2; q++){ var bx = q * 0.64 + od; if(bx < -X || bx > X || z + 0.9 > z1) continue; g.moveTo(SX(bx, z), SY(0, z)); g.lineTo(SX(bx, z + 0.9), SY(0, z + 0.9)); } } g.stroke(); }
          else if(k === "rink"){ g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1.6; g.beginPath(); for(q = Math.floor((dist + z0) / 2.2); q * 2.2 < dist + zf; q++){ z = q * 2.2 - dist; if(z < z0 || z + 2.4 > z1) continue; var sx = (hsh(q) - 0.5) * 5, sd = (hsh(q + 5) - 0.5) * 2.2; g.moveTo(SX(sx, z), SY(0, z)); g.quadraticCurveTo(SX(sx + sd, z + 1), SY(0, z + 1), SX(sx + sd * 0.7, z + 2.4), SY(0, z + 2.4)); } g.stroke();
            g.fillStyle = "rgba(255,255,255,.28)"; for(q = Math.floor((dist + z0) / 7); q * 7 < dist + zf; q++){ z = q * 7 - dist; if(z < z0 || z + 3 > z1) continue; sx = (hsh(q + 30) - 0.5) * 5; quad(g, sx, 0, z, sx + 0.8, 0, z, sx + 1.7, 0, z + 3, sx + 0.9, 0, z + 3); g.fill(); }
            g.strokeStyle = dark ? "rgba(60,100,150,.4)" : "rgba(90,150,200,.35)"; g.lineWidth = 1.5; g.beginPath(); [-0.5, 0.5].forEach(function(x){ g.moveTo(SX(x, z0), SY(0, z0)); g.lineTo(SX(x, z1), SY(0, z1)); }); g.stroke(); }
          else { [-1, 0, 1].forEach(function(l){ g.fillStyle = dark ? "rgba(110,140,190,.38)" : "rgba(150,190,232,.42)"; quad(g, l - 0.33, 0, z0, l + 0.33, 0, z0, l + 0.33, 0, z1, l - 0.33, 0, z1); g.fill(); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2; g.beginPath(); [-0.33, 0.33].forEach(function(o){ g.moveTo(SX(l + o, z0), SY(0, z0)); g.lineTo(SX(l + o, z1), SY(0, z1)); }); g.stroke(); });
            g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 2; g.beginPath(); for(q = Math.floor((dist + z0) / 1.5); q * 1.5 < dist + zf; q++){ z = q * 1.5 - dist; if(z < z0 || z + 1.6 > z1) continue; sx = (hsh(q) - 0.5) * 6.6; g.moveTo(SX(sx, z), SY(0, z)); g.lineTo(SX(sx, z + 1.6), SY(0, z + 1.6)); } g.stroke(); } } }
      // от дальнего квартала к ближнему, вместе со сводом тоннеля — чтобы ближние дома закрывали дальнее
      function drawSides(g){ for(var i = Math.min(Math.floor((dist + ZMAX) / BLEN), gate ? gate.a / BLEN - 1 : 1e9), i0 = Math.floor((dist + ZN) / BLEN); i >= i0; i--){ drawSide(g, -1, i); drawSide(g, 1, i); drawVault(g, i); } }
      function drawSide(g, s, only){
        var X = s * WALL;
        for(var i = only; i === only; i--){
          var a0 = Math.max(i * BLEN, dist + ZN), a1 = Math.min(i * BLEN + BLEN, dist + ZMAX), z0 = a0 - dist, z1 = a1 - dist;
          if(z1 <= z0) continue;
          var zk = zoneAt(i * BLEN), before = i > 0 ? zoneAt((i - 1) * BLEN) : zk;
          if(zk === "park"){ sidePark(g, s, i, z0, z1); continue; }
          if(zk === "tunnel"){ sideTunnel(g, s, i, z0, z1); continue; }
          if((zk === "quay" && s > 0) || zk === "bridge"){ sideRiver(g, i, z0, z1, s, zk === "bridge"); continue; }
          if(zk === "rink"){ sideRink(g, s, i, z0, z1); continue; }
          if(zk === "slide"){ sideHill(g, s, i, z0, z1); continue; }
          if(zk === "yard"){ sideYard(g, s, i, z0, z1); continue; }
          if(zk === "fair"){ sideFair(g, s, i, z0, z1); continue; }
          var hroof = ROOF - (i % 3 === 0 ? 0.9 : 0) + hsh(i * 3 + s) * 0.8, ci = Math.floor(hsh(i * 7 + (s > 0 ? 1 : 0)) * FACADES.length);
          var fa = fogA((z0 + z1) / 2);
          var wc = mix(FACADES[ci], fa > 0 ? FOG : SHADE, fa > 0 ? 0.4 + fa * 0.5 : (dark ? 0.55 : 0.4)), near = z0 < 24 && fa <= 0;
          if(near){ var hg = g.createLinearGradient(0, SY(hroof, z0), 0, SY(0, z0)); hg.addColorStop(0, mix(FACADES[ci], SHADE, dark ? 0.68 : 0.55)); hg.addColorStop(0.55, wc); hg.addColorStop(1, mix(FACADES[ci], "#ffb765", dark ? 0.12 : 0.22)); wc = hg; }
          g.fillStyle = wc;
          quad(g, X, 0, z0, X, 0, z1, X, hroof, z1, X, hroof, z0); g.fill();
          if(i * BLEN > dist && (ZONES[before].open || (before === "quay" && s > 0))){ g.fillStyle = mix(FACADES[ci], SHADE, 0.55); quad(g, X, 0, z0, s * 14, 0, z0, s * 14, hroof, z0, X, hroof, z0); g.fill(); }   // торец дома на границе района
          g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 1;
          g.beginPath(); [hroof - 0.2, 2.75, 5.1].forEach(function(ly){ g.moveTo(SX(X, z0), SY(ly, z0)); g.lineTo(SX(X, z1), SY(ly, z1)); }); g.stroke();
          if(near){   // карнизы со снегом и гранитный цоколь
            var XL = X - s * 0.16, led = mix(FACADES[ci], "#fff3dc", dark ? 0.12 : 0.4);
            [[hroof - 0.42, 0.34], [2.62, 0.16]].forEach(function(q){ g.fillStyle = led; quad(g, XL, q[0], z0, XL, q[0], z1, XL, q[0] + q[1], z1, XL, q[0] + q[1], z0); g.fill(); g.fillStyle = SNOW; quad(g, XL, q[0] + q[1], z0, XL, q[0] + q[1], z1, XL, q[0] + q[1] + 0.13, z1, XL, q[0] + q[1] + 0.13, z0); g.fill(); });
            g.fillStyle = "rgba(60,50,80,.35)"; quad(g, X, 0, z0, X, 0, z1, X, 0.42, z1, X, 0.42, z0); g.fill(); }
          for(var w = 0; w < 3; w++){
            var wa = i * BLEN + 1.4 + w * 2.8, wz0 = wa - dist, wz1 = wz0 + 1.3;
            if(wz0 < ZN || wz1 > ZMAX) continue;
            for(var f = 0; f < 3; f++){   // три высоких этажа над витринами
              var lit = hsh(i * 13 + w * 5 + f * 3 + s * 77) < 0.55, y0 = 3.15 + f * 2.35, y1 = y0 + 1.5;
              var frm = near && wz0 < 17; if(frm){ g.fillStyle = dark ? "rgba(214,204,214,.5)" : "rgba(255,246,228,.75)"; quad(g, X, y0 - 0.1, wz0 - 0.12, X, y0 - 0.1, wz1 + 0.12, X, y1 + 0.14, wz1 + 0.12, X, y1 + 0.14, wz0 - 0.12); g.fill(); }
              if(near){ var wg = g.createLinearGradient(0, SY(y1, wz0), 0, SY(y0, wz0)); wg.addColorStop(0, lit ? "#ffe9a8" : dark ? "#1d2140" : "#2f3763"); wg.addColorStop(1, lit ? "#f7a94a" : dark ? "#39406a" : "#5d6a9c"); g.fillStyle = wg; }
              else g.fillStyle = lit ? (fa > 0.5 ? mix("#ffd47a", FOG, fa - 0.3) : "#ffd47a") : (dark ? "#262b4c" : "#3e4570");
              quad(g, X, y0, wz0, X, y0, wz1, X, y1, wz1, X, y1, wz0); g.fill();
              if(frm){ var wm = (wz0 + wz1) / 2, yc = y0 + 1; g.strokeStyle = lit ? "rgba(140,84,40,.8)" : "rgba(225,228,245,.55)"; g.lineWidth = Math.max(1, LW * K(wm) * 0.05); g.beginPath(); g.moveTo(SX(X, wm), SY(y0, wm)); g.lineTo(SX(X, wm), SY(y1, wm)); g.moveTo(SX(X, wz0), SY(yc, wz0)); g.lineTo(SX(X, wz1), SY(yc, wz1)); g.stroke();
                g.fillStyle = SNOW; quad(g, X - s * 0.1, y0 - 0.12, wz0 - 0.16, X - s * 0.1, y0 - 0.12, wz1 + 0.16, X - s * 0.1, y0 + 0.02, wz1 + 0.16, X - s * 0.1, y0 + 0.02, wz0 - 0.16); g.fill(); }
            }
            if(hsh(i * 5 + w + s * 31) < 0.35 && wz0 > ZN){ g.fillStyle = "rgba(255,212,122,.75)"; quad(g, X, 0.4, wz0, X, 0.4, wz1, X, 2.2, wz1, X, 2.2, wz0); g.fill(); }
          }
          if(z0 < 26){
            for(var b = Math.ceil(a0 / 0.8) * 0.8; b < a1 && b - dist < 26; b += 0.8){
              var bz = b - dist, k = K(bz), sag = 0.12 * Math.sin((b % 4) / 4 * Math.PI);
              var bi = Math.round(b / 0.8), on = (Math.floor(t * 3) + bi) % 3 !== 0;
              g.fillStyle = BULBS[bi % BULBS.length]; g.globalAlpha = on ? 1 : 0.35;
              g.beginPath(); g.arc(SX(X - s * 0.02, bz), SY(4.6 - sag, bz), Math.max(1, LW * k * 0.045), 0, 7); g.fill();
            }
            g.globalAlpha = 1;
          }
        }
      }
      function fogC(c, z){ var f = fogA(z); return f > 0 ? mix(c, FOG, f * 0.85) : c; }
      function field(g, s, z0, z1, c, X1){ g.fillStyle = fogC(c, (z0 + z1) / 2); quad(g, s * WALL, 0, z0, s * WALL, 0, z1, s * X1, 0, z1, s * X1, 0, z0); g.fill(); }
      // парк: снежная поляна, ели с огоньками, оградка
      function sidePark(g, s, i, z0, z1){
        field(g, s, z0, z1, dark ? "#aeb9d2" : "#e4ebf6", 26);
        for(var n = 5; n >= 0; n--){ var z = i * BLEN + n * 1.5 + 0.4 - dist; if(z < ZN || z > ZMAX) continue;
          var h = hsh(i * 17 + n * 5 + s * 3), X = s * (WALL + (n % 2 ? 0.8 + h * 0.5 : 2.7 + h * 2.4)), u = LW * K(z), hh = 3.6 + h * 3, x = SX(X, z), yy = SY(0, z);
          g.globalAlpha = 1 - fogA(z) * 0.85; tree(g, x, yy, u * hh * 0.55, u * hh);
          if(u > 6) for(var b = 0; b < 6; b++){ g.fillStyle = BULBS[(b + n) % 5]; g.globalAlpha = ((Math.floor(t * 3) + b + n) % 3 ? 1 : 0.4) * (1 - fogA(z)); g.beginPath(); g.arc(x + (hsh(b + n * 7 + i) - 0.5) * u * hh * 0.3 * (1.2 - b / 6), yy - u * hh * (0.2 + b * 0.12), Math.max(1, u * 0.055), 0, 7); g.fill(); }
          g.globalAlpha = 1; }
        g.strokeStyle = fogC(dark ? "#1f3a33" : "#37614f", z0); g.lineWidth = Math.max(1, LW * K(z0) * 0.05); var X0 = s * WALL; g.beginPath();
        [0.3, 0.6].forEach(function(y1){ g.moveTo(SX(X0, z0), SY(y1, z0)); g.lineTo(SX(X0, z1), SY(y1, z1)); }); g.stroke();
        for(var a = Math.ceil((dist + z0) / 1.5) * 1.5; a < dist + z1; a += 1.5){ var pz = a - dist, k = K(pz); g.lineWidth = Math.max(1, LW * k * 0.05); g.beginPath(); g.moveTo(SX(X0, pz), SY(0, pz)); g.lineTo(SX(X0, pz), SY(0.72, pz)); g.stroke(); }
      }
      // набережная: гранитный парапет, замёрзшая река, огни другого берега
      function farBank(g, s, i, z0, z1){ var X = s * 22, h = 2.4 + hsh(i * 11 + s) * 1.8; g.fillStyle = fogC(mix(FACADES[Math.floor(hsh(i * 7 + s) * 6)], SHADE, 0.5), z0); quad(g, X, 0, z0, X, 0, z1, X, h, z1, X, h, z0); g.fill(); }
      function sideRiver(g, i, z0, z1, s, br){
        field(g, s, z0, z1, dark ? "#50669c" : "#9dbce6", 40); farBank(g, s, i, z0, z1);
        g.fillStyle = "rgba(255,255,255,.35)"; for(var n = 0; n < 4; n++){ var a = i * BLEN + n * 2.2, z = a - dist; if(z < ZN || z + 1 > ZMAX) continue; var x = s * (WALL + 1.6 + hsh(i * 5 + n) * 9); quad(g, x, 0, z, x + s * 1.6, 0, z, x + s * 2, 0, z + 0.7, x + s * 0.4, 0, z + 0.7); g.fill(); }
        if(!br){ g.fillStyle = fogC(dark ? "#5d647e" : "#8c93aa", z0); quad(g, s * WALL, 0, z0, s * WALL, 0, z1, s * WALL, 0.7, z1, s * WALL, 0.7, z0); g.fill();
          g.fillStyle = fogC("#f4f7fc", z0); quad(g, s * WALL, 0.7, z0, s * WALL, 0.7, z1, s * (WALL + 0.35), 0.7, z1, s * (WALL + 0.35), 0.7, z0); g.fill(); return; }
        // мост: чугунная решётка и башни с тросами
        var X = s * WALL, ir = fogC(dark ? "#1d2a4a" : "#2f4675", z0), k; g.strokeStyle = ir; g.lineWidth = Math.max(1, LW * K(z0) * 0.05); g.beginPath(); [0.15, 1.05].forEach(function(y1){ g.moveTo(SX(X, z0), SY(y1, z0)); g.lineTo(SX(X, z1), SY(y1, z1)); }); g.stroke();
        for(a = Math.ceil((dist + z0) / 0.75) * 0.75; a < dist + z1 && a - dist < 30; a += 0.75){ z = a - dist; k = K(z); g.lineWidth = Math.max(1, LW * k * 0.035); g.beginPath(); g.moveTo(SX(X, z), SY(0.15, z)); g.lineTo(SX(X, z), SY(1.05, z)); g.stroke(); g.beginPath(); g.arc(SX(X, z), SY(0.62, z), LW * k * 0.09, 0, 7); g.stroke(); }
        function cab(b){ var q = ((b / (BLEN * 3)) % 1 + 1) % 1, v = Math.abs(q - 0.5) * 2; return 1.4 + v * v * 7; }
        g.strokeStyle = fogC(dark ? "#8f9cc4" : "#dfe7fa", z0); g.beginPath(); for(n = 0; n <= 6; n++){ z = z0 + (z1 - z0) * n / 6; g.lineTo(SX(X, z), SY(cab(z + dist), z)); } g.lineWidth = Math.max(1.5, LW * K(z0) * 0.07); g.stroke();
        g.lineWidth = 1; g.beginPath(); for(a = Math.ceil((dist + z0) / 1.5) * 1.5; a < dist + z1; a += 1.5){ z = a - dist; g.moveTo(SX(X, z), SY(1.05, z)); g.lineTo(SX(X, z), SY(cab(a), z)); } g.stroke();
        if(i % 3 === 0 && i * BLEN - dist > ZN){ z = i * BLEN - dist; var X2 = s * (WALL + 0.9); g.fillStyle = fogC(dark ? "#4b587f" : "#7387b8", z); quad(g, X, 0, z, X2, 0, z, X2, 9, z, X, 9, z); g.fill(); g.fillStyle = fogC("#f4f7fc", z); quad(g, X - s * 0.1, 9, z, X2 + s * 0.1, 9, z, X2 + s * 0.1, 9.35, z, X - s * 0.1, 9.35, z); g.fill(); g.fillStyle = fogC("#ffd34d", z); star(g, SX(s * (WALL + 0.45), z), SY(7.9, z), LW * K(z) * 0.32, LW * K(z) * 0.14); g.fill(); }
      }
      // каток на Неве: сугробы по краю, флажки, рыбаки у лунок, дальний берег
      function sideRink(g, s, i, z0, z1){
        field(g, s, z0, z1, dark ? "#6a93bf" : "#b9ddf3", 40); farBank(g, s, i, z0, z1);
        for(var n = 3; n >= 0; n--){ var z = i * BLEN + n * 2.25 + 0.5 - dist; if(z < ZN || z > ZMAX) continue; var u = LW * K(z), x = SX(s * (WALL + 0.3), z), yy = SY(0, z), h = hsh(i * 7 + n + s); g.globalAlpha = 1 - fogA(z) * 0.85;
          if(n === 1 && h < 0.6){ var fx1 = SX(s * (WALL + 3), z); g.fillStyle = "#2f4c78"; g.beginPath(); g.ellipse(fx1 - s * u * 0.8, yy, u * 0.3, u * 0.08, 0, 0, 7); g.fill(); g.fillStyle = ["#e5484d", "#3fa66b", "#8a6be0"][(i % 3 + 3) % 3]; rr(g, fx1 - u * 0.3, yy - u * 0.75, u * 0.6, u * 0.75, u * 0.2); g.fill(); dot(g, fx1, yy - u * 0.9, u * 0.2, "#f0c39a"); g.fillStyle = "#4a3828"; g.beginPath(); g.arc(fx1, yy - u * 0.95, u * 0.22, Math.PI, 0); g.closePath(); g.fill(); g.strokeStyle = "#6b4a2b"; g.lineWidth = Math.max(1, u * 0.03); g.beginPath(); g.moveTo(fx1, yy - u * 0.5); g.lineTo(fx1 - s * u * 0.8, yy - u * 0.7); g.lineTo(fx1 - s * u * 0.8, yy); g.stroke(); }
          g.fillStyle = dark ? "#c6d2e8" : "#ffffff"; g.beginPath(); g.ellipse(x, yy, u * 1.1, u * (0.35 + h * 0.25), 0, Math.PI, 0); g.fill();
          g.strokeStyle = "#8a5a32"; g.lineWidth = Math.max(1, u * 0.05); g.beginPath(); g.moveTo(x, yy - u * 0.2); g.lineTo(x, yy - u * 1.6); g.stroke(); g.fillStyle = BULBS[((i * 4 + n) % 5 + 5) % 5]; g.beginPath(); g.moveTo(x, yy - u * 1.6); g.lineTo(x - s * u * 0.5, yy - u * (1.42 + 0.05 * Math.sin(t * 6 + n))); g.lineTo(x, yy - u * 1.22); g.closePath(); g.fill(); g.globalAlpha = 1; }
      }
      // санный спуск: снежные валы, высокие ели, факелы
      function sideHill(g, s, i, z0, z1){
        field(g, s, z0, z1, dark ? "#b3bfda" : "#eaf1fb", 40);
        for(var n = 5; n >= 0; n--){ var z = i * BLEN + n * 1.5 + 0.4 - dist; if(z < ZN || z > ZMAX) continue; var h = hsh(i * 19 + n * 3 + s * 7), u = LW * K(z), X = s * (WALL + 1.6 + h * 5), hh = 4 + h * 4; g.globalAlpha = 1 - fogA(z) * 0.85; tree(g, SX(X, z), SY(0.7, z), u * hh * 0.5, u * hh); g.globalAlpha = 1; }
        g.fillStyle = fogC(dark ? "#9fb0d0" : "#d3e1f4", z0); quad(g, s * WALL, 0, z0, s * WALL, 0, z1, s * (WALL + 0.35), 0.75, z1, s * (WALL + 0.35), 0.75, z0); g.fill(); g.fillStyle = fogC(dark ? "#c8d3e8" : "#ffffff", z0); quad(g, s * (WALL + 0.35), 0.75, z0, s * (WALL + 0.35), 0.75, z1, s * (WALL + 1.3), 0.75, z1, s * (WALL + 1.3), 0.75, z0); g.fill();
        z = i * BLEN + 3 - dist; if(z > ZN && z < ZMAX){ u = LW * K(z); var x = SX(s * (WALL + 0.5), z), yy = SY(0.75, z), fl = 1 + 0.15 * Math.sin(t * 14 + i); g.globalAlpha = 1 - fogA(z) * 0.85; g.strokeStyle = "#6b4a2b"; g.lineWidth = Math.max(1.5, u * 0.09); g.beginPath(); g.moveTo(x, yy); g.lineTo(x, yy - u * 1.2); g.stroke(); dot(g, x, yy - u * 1.45, u * 0.55 * fl, "rgba(255,190,80,.25)"); oval(g, x, yy - u * 1.45, u * 0.15, u * 0.3 * fl, 0, "#ff8a3d"); oval(g, x, yy - u * 1.38, u * 0.08, u * 0.17 * fl, 0, "#ffe08a"); g.globalAlpha = 1; }
      }
      // двор-колодец: высокие охристые стены вплотную, окна, водосточные трубы, парадные
      function sideYard(g, s, i, z0, z1){
        var X = s * WALL, hr = 15; g.fillStyle = fogC(mix(i % 2 ? "#dba94f" : "#d19a45", SHADE, dark ? 0.42 : 0.18), z0); quad(g, X, 0, z0, X, 0, z1, X, hr, z1, X, hr, z0); g.fill(); g.fillStyle = fogC(mix("#8a7466", SHADE, 0.25), z0); quad(g, X, 0, z0, X, 0, z1, X, 0.8, z1, X, 0.8, z0); g.fill();
        for(var w = 0; w < 3; w++) for(var f = 0; f < 5; f++){ var wz = i * BLEN + 1 + w * 2.9 - dist; if(wz < ZN || wz + 1.3 > ZMAX) continue; var y0 = 1.5 + f * 2.5, door = w === 1 && f === 0 && i % 2 === 0; g.fillStyle = fogC("#f6e3b6", wz); quad(g, X, door ? 0 : y0 - 0.12, wz - 0.12, X, door ? 0 : y0 - 0.12, wz + 1.42, X, y0 + 1.6, wz + 1.42, X, y0 + 1.6, wz - 0.12); g.fill(); g.fillStyle = fogC(door ? "#6b3b26" : hsh(i * 9 + w * 4 + f + s * 5) < 0.55 ? "#ffd47a" : "#3e4570", wz); quad(g, X, door ? 0 : y0, wz, X, door ? 0 : y0, wz + 1.3, X, y0 + 1.48, wz + 1.3, X, y0 + 1.48, wz); g.fill(); }
        if(z0 > ZN + 0.1){ g.strokeStyle = fogC("#8f99ac", z0); g.lineWidth = Math.max(1.5, LW * K(z0) * 0.12); g.beginPath(); g.moveTo(SX(X, z0), SY(0.2, z0)); g.lineTo(SX(X, z0), SY(hr, z0)); g.stroke(); }
      }
      // ярмарка: ряды домиков с полосатыми навесами
      function sideFair(g, s, i, z0, z1){
        field(g, s, z0, z1, dark ? "#aeb9d2" : "#e4ebf6", WALL + 4); var XB = s * (WALL + 3.6);
        g.fillStyle = fogC(mix(FACADES[Math.floor(hsh(i * 7 + s) * 6)], SHADE, 0.5), z0); quad(g, XB, 0, z0, XB, 0, z1, XB, 10.6, z1, XB, 10.6, z0); g.fill();
        for(var w = 0; w < 3; w++) for(var f = 0; f < 3; f++){ var wz = i * BLEN + 1.2 + w * 2.9 - dist; if(wz < ZN || wz + 1.2 > ZMAX) continue; g.fillStyle = fogC(hsh(i * 9 + w * 4 + f + s) < 0.6 ? "#ffd47a" : "#3e4570", wz); quad(g, XB, 3.15 + f * 2.35, wz, XB, 3.15 + f * 2.35, wz + 1.2, XB, 4.65 + f * 2.35, wz + 1.2, XB, 4.65 + f * 2.35, wz); g.fill(); }
        for(var n = 1; n >= 0; n--){ var a0 = i * BLEN + n * 4.5 + 0.4, b0 = Math.max(a0 - dist, ZN), b1 = Math.min(a0 + 3.7 - dist, ZMAX); if(b1 <= b0) continue;
          var X = s * WALL, XF = s * (WALL + 1.7), wood = n ? "#a8693a" : "#8f5630", str = [["#e5484d", "#ffffff"], ["#3fa66b", "#fff3d6"], ["#5a7fe0", "#ffffff"]][Math.floor(hsh(i * 3 + n + s) * 3)];
          if(a0 > dist - 1.6){ g.fillStyle = fogC(mix(wood, SHADE, 0.35), b0); quad(g, X, 0, b0, XF, 0, b0, XF, 2.5, b0, X, 2.1, b0); g.fill(); }
          g.fillStyle = fogC(wood, b0); quad(g, X, 0, b0, X, 0, b1, X, 2.1, b1, X, 2.1, b0); g.fill();
          g.fillStyle = fogC("#ffdf8f", b0); quad(g, X, 0.95, b0, X, 0.95, b1, X, 1.75, b1, X, 1.75, b0); g.fill();
          for(var m = 0; m < 4; m++){ var gz = a0 + 0.5 + m * 0.85 - dist; if(gz < ZN || gz > ZMAX) continue; g.fillStyle = fogC(BULBS[(m + i + n) % 5], gz); g.beginPath(); g.arc(SX(X, gz), SY(1.13, gz), Math.max(1, LW * K(gz) * 0.14), 0, 7); g.fill(); }
          for(m = 0; m < 6; m++){ var c0 = a0 + m * 3.7 / 6 - dist, c1 = c0 + 3.7 / 6; if(c0 < ZN || c1 > ZMAX) continue; g.fillStyle = fogC(str[m % 2], c0); quad(g, X - s * 0.4, 1.7, c0, X - s * 0.4, 1.7, c1, X, 2.25, c1, X, 2.25, c0); g.fill(); }
          g.fillStyle = fogC("#f6f9ff", b0); quad(g, X, 2.2, b0, X, 2.2, b1, XF, 2.75, b1, XF, 2.75, b0); g.fill(); }
      }
      // тоннель: плитка, полосы света; свод и портал — в drawVault
      function sideTunnel(g, s, i, z0, z1){
        var X = s * WALL; g.fillStyle = fogC(i % 2 ? "#3b4676" : "#435086", z0); quad(g, X, 0, z0, X, 0, z1, X, VAULT, z1, X, VAULT, z0); g.fill();
        g.fillStyle = fogC("#2a3158", z0); quad(g, X, 0, z0, X, 0, z1, X, 0.8, z1, X, 0.8, z0); g.fill();
        g.fillStyle = fogC(BULBS[(i % 5 + 5) % 5], z0); quad(g, X, 0.8, z0, X, 0.8, z1, X, 0.95, z1, X, 0.95, z0); g.fill();
        for(var n = 0; n < 3; n++){ var z = i * BLEN + 0.8 + n * 3 - dist; if(z < ZN || z + 1.5 > ZMAX) continue; g.fillStyle = fogC("#ffe9a8", z); quad(g, X, 3.6, z, X, 3.6, z + 1.5, X, 3.95, z + 1.5, X, 3.95, z); g.fill();
          g.fillStyle = "rgba(255,233,168,.14)"; quad(g, X, 1, z - 0.2, X, 1, z + 1.7, X, 3.6, z + 1.5, X, 3.6, z); g.fill(); }
      }
      function drawVault(g, only){
        for(var i = only; i === only; i--){ if(zoneAt(i * BLEN) !== "tunnel") continue; var z0 = Math.max(i * BLEN - dist, ZN), z1 = Math.min((i + 1) * BLEN - dist, ZMAX); if(z1 <= z0) continue;
          g.fillStyle = fogC(i % 2 ? "#2b335c" : "#323b69", z0); quad(g, -WALL, VAULT, z0, WALL, VAULT, z0, WALL, VAULT, z1, -WALL, VAULT, z1); g.fill();
          for(var n = 0; n < 3; n++){ var z = i * BLEN + n * 3 + 0.6 - dist; if(z < ZN || z + 1.4 > ZMAX) continue; g.fillStyle = fogC(BULBS[((n + i) % 5 + 5) % 5], z); quad(g, -0.9, VAULT, z, 0.9, VAULT, z, 0.9, VAULT, z + 0.35, -0.9, VAULT, z + 0.35); g.fill(); }
          if(i > 0 && z0 > ZN && zoneAt((i - 1) * BLEN) !== "tunnel"){   // портал
            g.fillStyle = fogC("#59628f", z0); quad(g, -14, 0, z0, -WALL, 0, z0, -WALL, 11, z0, -14, 11, z0); g.fill(); quad(g, WALL, 0, z0, 14, 0, z0, 14, 11, z0, WALL, 11, z0); g.fill(); quad(g, -WALL, VAULT, z0, WALL, VAULT, z0, WALL, 11, z0, -WALL, 11, z0); g.fill();
            g.strokeStyle = fogC("#ffd34d", z0); g.lineWidth = Math.max(1, LW * K(z0) * 0.12); g.beginPath(); g.moveTo(SX(-WALL, z0), SY(0, z0)); g.lineTo(SX(-WALL, z0), SY(VAULT, z0)); g.lineTo(SX(WALL, z0), SY(VAULT, z0)); g.lineTo(SX(WALL, z0), SY(0, z0)); g.stroke();
            g.fillStyle = fogC("#f6f9ff", z0); quad(g, -14, 11, z0, 14, 11, z0, 14, 11.5, z0, -14, 11.5, z0); g.fill(); }
        }
      }
      // северное сияние над парком
      function drawAurora(g){ var i = dist / ZL, f = i % 1, cur = zoneAt(dist) === "park", nx = zoneAt(dist + ZL) === "park", al = cur ? Math.min(1, (1 - f) * 8) : nx ? Math.max(0, (f - 0.85) / 0.15) : 0; if(al <= 0) return;
        g.save(); g.globalCompositeOperation = "lighter"; var cw = W / 40;
        for(var b = 0; b < 3; b++){ var hh = hy * (0.5 - b * 0.08), gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, "rgba(80,220,190,0)"); gr.addColorStop(0.75, b % 2 ? "rgba(120,120,255,.26)" : "rgba(60,220,160,.28)"); gr.addColorStop(1, "rgba(80,220,190,0)"); g.fillStyle = gr;
          for(var c = 0; c < 40; c++){ var dy = hy * (0.02 + b * 0.16) + Math.sin(c * 0.17 + t * 0.5 + b * 2) * hy * 0.09; g.globalAlpha = al * (0.55 + 0.45 * Math.sin(c * 0.45 + t * 0.9 + b * 3)); g.save(); g.translate(c * cw, dy); g.fillRect(0, 0, cw + 0.5, hh); g.restore(); } }
        g.restore(); }
      function laundry(g, i, z){ var u = LW * K(z), j, n = 7; function yy(x){ return 5.7 - 0.5 * (1 - x * x / (WALL * WALL)); } if(z < 7) return; g.save(); g.globalAlpha = Math.min(1 - fogA(z), (z - 7) / 5); g.strokeStyle = "rgba(60,50,60,.8)"; g.lineWidth = Math.max(1, u * 0.025); g.beginPath(); for(j = -4; j <= 4; j++) g.lineTo(SX(j / 4 * WALL, z), SY(yy(j / 4 * WALL), z)); g.stroke();
        for(j = 0; j < n; j++){ var x = -3 + j, sx = SX(x, z), sy = SY(yy(x), z), h = hsh(i * 5 + j), w = u * 0.55, sw1 = Math.sin(t * 2 + j) * u * 0.05; g.fillStyle = ["#ffffff", "#e5747a", "#7fb2e8", "#f3d27a", "#8fcba5"][Math.floor(h * 5)];
          if(j % 2){ g.beginPath(); g.moveTo(sx - w * 0.5, sy); g.lineTo(sx + w * 0.5, sy); g.lineTo(sx + w * 0.5 + sw1, sy + u * 0.8); g.lineTo(sx - w * 0.5 + sw1, sy + u * 0.8); g.closePath(); g.fill(); }
          else { g.beginPath(); g.moveTo(sx - w * 0.35, sy); g.lineTo(sx + w * 0.35, sy); g.lineTo(sx + w * 0.7 + sw1, sy + u * 0.25); g.lineTo(sx + w * 0.36 + sw1, sy + u * 0.32); g.lineTo(sx + w * 0.36 + sw1, sy + u * 0.8); g.lineTo(sx - w * 0.36 + sw1, sy + u * 0.8); g.lineTo(sx - w * 0.36 + sw1, sy + u * 0.32); g.lineTo(sx - w * 0.7 + sw1, sy + u * 0.25); g.closePath(); g.fill(); } }
        g.restore(); }
      function drawOverhead(g, zFrom, zTo){
        var first = Math.ceil((dist + zFrom) / 18), last = Math.floor((dist + zTo) / 18);
        for(var i = last; i >= first; i--){
          var z = i * 18 - dist; if(z < ZN || z > ZMAX || zoneAt(i * 18) === "tunnel" || zoneAt(i * 18) === "slide" || (gate && i * 18 > gate.a - 0.5)) continue;
          if(zoneAt(i * 18) === "yard"){ laundry(g, i, z); continue; }
          var k = K(z), fa = fogA(z);
          g.globalAlpha = 1 - fa * 0.8;
          [-1, 1].forEach(function(s){
            var X = s * 2.75; g.strokeStyle = dark ? "#1c2038" : "#2e3354"; g.lineWidth = Math.max(1, LW * k * 0.06);
            g.beginPath(); g.moveTo(SX(X, z), SY(0, z)); g.lineTo(SX(X, z), SY(3.7, z)); g.lineTo(SX(X - s * 0.3, z), SY(3.85, z)); g.stroke();
            var lx = SX(X - s * 0.3, z), ly = SY(3.72, z), lr = LW * k * 0.62; if(lr > 5){ var lg = g.createRadialGradient(lx, ly, 0, lx, ly, lr); lg.addColorStop(0, "rgba(255,226,150,.6)"); lg.addColorStop(0.35, "rgba(255,214,130,.22)"); lg.addColorStop(1, "rgba(255,210,120,0)"); g.fillStyle = lg; } else g.fillStyle = "rgba(255,220,140,.22)"; g.beginPath(); g.arc(lx, ly, lr > 5 ? lr : lr * 0.5, 0, 7); g.fill();
            if(lr > 5){ g.fillStyle = "rgba(255,220,140,.16)"; g.beginPath(); g.ellipse(SX(X - s * 0.3, z), SY(0, z), LW * k * 0.75, LW * k * 0.16, 0, 0, 7); g.fill(); }
            g.fillStyle = "#fff1c4"; g.beginPath(); g.arc(SX(X - s * 0.3, z), SY(3.76, z), Math.max(1.2, LW * k * 0.08), 0, 7); g.fill();
          });
          var n = 14;
          g.strokeStyle = "rgba(40,40,60,.5)"; g.lineWidth = 1; g.beginPath();
          for(var j = 0; j <= n; j++){ var X2 = -WALL + j / n * WALL * 2, sg = 5.6 - 0.6 * Math.sin(j / n * Math.PI); if(j) g.lineTo(SX(X2, z), SY(sg, z)); else g.moveTo(SX(X2, z), SY(sg, z)); }
          g.stroke();
          for(j = 1; j < n; j++){ var X3 = -WALL + j / n * WALL * 2, sg2 = 5.6 - 0.6 * Math.sin(j / n * Math.PI), on = (Math.floor(t * 2.5) + j) % 2;
            g.fillStyle = BULBS[(j + i) % BULBS.length]; g.globalAlpha = (on ? 1 : 0.45) * (1 - fa * 0.8);
            g.beginPath(); g.arc(SX(X3, z), SY(sg2 - 0.06, z), Math.max(1, LW * k * 0.05), 0, 7); g.fill(); }
          g.globalAlpha = 1 - fa * 0.8;
          if(!S3(g, "star", SX(0, z), SY(4.9, z), LW * k * 0.18)){ g.fillStyle = "#ffd34d"; star(g, SX(0, z), SY(4.9, z), LW * k * 0.13, LW * k * 0.055); g.fill(); }
          g.globalAlpha = 1;
        }
      }

      // ---------- трамвай: вагоны от дальнего к ближнему; бок виден у крайних дорожек
      function drawTram(g, T){
        var X0 = T.lane - 0.46, X1 = T.lane + 0.46, side = T.lane < 0 ? X1 : T.lane > 0 ? X0 : null;
        var RED = T.mov ? "#c8323a" : "#b8323c", CREAM = "#f1e6cf", ROOFC = dark ? "#8f9dbb" : "#b4c4df";
        for(var c = T.cars - 1; c >= 0; c--){
          var c0 = T.a0 + c * (CAR + GAP), c1 = c0 + CAR, z0 = Math.max(c0 - dist, ZN), z1 = c1 - dist;
          if(z1 < ZN || z0 > ZMAX) continue; z1 = Math.min(z1, ZMAX);
          var fa = fogA(z0); g.globalAlpha = (1 - fa) * (T.ghost ? 0.45 : 1);
          if(side !== null){
            var sx0 = SX(side, z0), sx1 = SX(side, z1), sg1 = g.createLinearGradient(sx0, 0, sx1, 0), sg2 = g.createLinearGradient(sx0, 0, sx1, 0); sg1.addColorStop(0, "#c62c37"); sg1.addColorStop(1, "#8f1f2c"); sg2.addColorStop(0, "#f3e6cb"); sg2.addColorStop(1, "#c9b99c");
            g.fillStyle = sg1; quad(g, side, 0.12, z0, side, 0.12, z1, side, RH * 0.47, z1, side, RH * 0.47, z0); g.fill();
            g.fillStyle = sg2; quad(g, side, RH * 0.47, z0, side, RH * 0.47, z1, side, RH, z1, side, RH, z0); g.fill();
            for(var w = c0 + 0.5; w < c1 - 1; w += 1.25){ var wz = w - dist; if(wz < ZN || wz + 0.9 > ZMAX) continue;
              g.fillStyle = "#ffd98a"; quad(g, side, RH * 0.57, wz, side, RH * 0.57, wz + 0.9, side, RH * 0.87, wz + 0.9, side, RH * 0.87, wz); g.fill(); }
            g.fillStyle = "#2b2f45"; quad(g, side, 0, z0, side, 0, z1, side, 0.12, z1, side, 0.12, z0); g.fill();
          }
          g.fillStyle = ROOFC; quad(g, X0, RH, z0, X1, RH, z0, X1, RH, z1, X0, RH, z1); g.fill();
          g.strokeStyle = "rgba(0,0,0,.15)"; g.lineWidth = 1; g.beginPath();
          g.moveTo(SX(T.lane, z0), SY(RH, z0)); g.lineTo(SX(T.lane, z1), SY(RH, z1)); g.stroke();
          if(c === 0 && T.mov){   // токоприёмник — у едущих: по крышам стоящих бегают
            var pz = Math.max(c0 + 2 - dist, ZN); g.strokeStyle = dark ? "#1c2038" : "#3a3f5a"; g.lineWidth = Math.max(1, LW * K(pz) * 0.03);
            g.beginPath(); g.moveTo(SX(T.lane - 0.2, pz), SY(RH, pz)); g.lineTo(SX(T.lane, pz + 0.6), SY(RH + 0.5, pz + 0.6)); g.lineTo(SX(T.lane + 0.2, pz), SY(RH, pz)); g.stroke();
          }
          if(c0 - dist > ZN){   // торец
            var zf = c0 - dist, k = K(zf), u = LW * k, fx0 = SX(X0, zf), fx1 = SX(X1, zf), fy0 = SY(0, zf), fy1 = SY(RH, zf), fw = fx1 - fx0, fh = fy0 - fy1;
            if(!S3(g, T.mov && c === 0 ? "tram1" : "tram0", (fx0 + fx1) / 2, fy0, u, 1.02, fh / (2.065 * u))){
            g.fillStyle = RED; rr(g, fx0, fy1, fw, fh, Math.min(fw, fh) * 0.08); g.fill();
            g.fillStyle = CREAM; rr(g, fx0, fy1, fw, fh * 0.55, Math.min(fw, fh) * 0.08); g.fill();
            g.fillStyle = T.mov ? (dark ? "#1b2440" : "#26304f") : "#ffd98a"; rr(g, fx0 + fw * 0.1, fy1 + fh * 0.08, fw * 0.8, fh * 0.34, fw * 0.04); g.fill();
            g.fillStyle = "#2b2f45"; g.fillRect(fx0, fy0 - fh * 0.08, fw, fh * 0.08);
            g.fillStyle = "#ffffff"; g.fillRect(fx0 + fw * 0.35, fy1 + fh * 0.48, fw * 0.3, fh * 0.07);
            if(T.mov && c === 0){
              // фары: видно издалека
              var lr = Math.max(2.2, u * 0.06);
              [0.2, 0.8].forEach(function(f){ var lx = fx0 + fw * f, ly = fy0 - fh * 0.2;
                g.fillStyle = "rgba(255,240,170,.35)"; g.beginPath(); g.arc(lx, ly, lr * 3, 0, 7); g.fill();
                g.fillStyle = "#fff6c8"; g.beginPath(); g.arc(lx, ly, lr, 0, 7); g.fill(); });
            } else {
              g.fillStyle = "#ff4d4d"; [0.15, 0.85].forEach(function(f){ g.beginPath(); g.arc(fx0 + fw * f, fy0 - fh * 0.2, Math.max(1.2, u * 0.035), 0, 7); g.fill(); });
            } }
          }
          if(c > 0){ var gz = c0 - GAP - dist; if(gz > ZN){ g.fillStyle = "#2b2f45"; quad(g, T.lane - 0.08, 0.4, gz, T.lane + 0.08, 0.4, gz, T.lane + 0.08, 0.4, gz + GAP, T.lane - 0.08, 0.4, gz + GAP); g.fill(); } }
        }
        // свет фар на снегу
        if(T.mov){ var zz = T.a0 - dist; if(zz > 0 && zz < ZMAX){ g.globalAlpha = 0.22 * (1 - fogA(zz)); g.fillStyle = "#fff2b0"; quad(g, X0, 0, zz, X1, 0, zz, X1 + 0.15, 0, Math.max(zz - 6, ZN), X0 - 0.15, 0, Math.max(zz - 6, ZN)); g.fill(); } }
        g.globalAlpha = 1;
      }
      // горка-трап: деревянный настил со снегом
      function drawRamp(g, R){
        var X0 = R.lane - 0.46, X1 = R.lane + 0.46, z0 = R.a0 - dist, z1 = R.a1 - dist, side = R.lane < 0 ? X1 : R.lane > 0 ? X0 : null;
        if(z1 < ZN || z0 > ZMAX) return;
        var zs = Math.max(z0, ZN), ys = (zs - z0) / RAMP * RH;
        g.globalAlpha = 1 - fogA(z0);
        if(side !== null){ g.fillStyle = "#7a5534"; g.beginPath(); g.moveTo(SX(side, zs), SY(0, zs)); g.lineTo(SX(side, z1), SY(0, z1)); g.lineTo(SX(side, z1), SY(RH, z1)); g.lineTo(SX(side, zs), SY(ys, zs)); g.closePath(); g.fill(); }
        g.fillStyle = "#a8743f"; quad(g, X0, ys, zs, X1, ys, zs, X1, RH, z1, X0, RH, z1); g.fill();
        g.strokeStyle = "#7a5534"; g.lineWidth = 1.2; g.beginPath();
        for(var s = 0.35; s < RAMP; s += 0.55){ var zz = z0 + s; if(zz < zs) continue; var yy = s / RAMP * RH; g.moveTo(SX(X0, zz), SY(yy, zz)); g.lineTo(SX(X1, zz), SY(yy, zz)); }
        g.stroke();
        g.fillStyle = WALK; quad(g, X0, ys, zs, X0 + 0.12, ys, zs, X0 + 0.12, RH, z1, X0, RH, z1); g.fill(); quad(g, X1 - 0.12, ys, zs, X1, ys, zs, X1, RH, z1, X1 - 0.12, RH, z1); g.fill();
        g.globalAlpha = 1;
      }

      // ---------- значки бонусов: (0,0) — центр, r — радиус
      function icon(g, p, r){
        if(S3(g, p === "mand" ? "mand" : "i_" + p, 0, 0, r)) return;
        g.save(); g.lineJoin = "round"; g.lineCap = "round";
        var i;
        if(p === "board"){   // тюбинг-ватрушка: синий бублик с жёлтыми дольками и ручками
          g.lineCap = "butt"; g.save(); g.scale(1, 0.8); g.strokeStyle = "#1c62ad"; g.lineWidth = r * 0.52; g.beginPath(); g.arc(0, r * 0.1, r * 0.68, 0, 7); g.stroke(); g.strokeStyle = "#3d9cf2"; g.lineWidth = r * 0.48; g.beginPath(); g.arc(0, 0, r * 0.68, 0, 7); g.stroke();
          g.strokeStyle = "#ffd84a"; for(i = 0; i < 4; i++){ g.beginPath(); g.arc(0, 0, r * 0.68, i * 1.571 + 0.45, i * 1.571 + 1.12); g.stroke(); }
          g.strokeStyle = "rgba(255,255,255,.65)"; g.lineCap = "round"; g.lineWidth = r * 0.09; g.beginPath(); g.arc(0, 0, r * 0.8, 3.7, 5.2); g.stroke(); g.restore();
        } else if(p === "magnet"){   // красный магнит-подкова в вязаных манжетах, с искрами
          g.rotate(0.35); g.lineCap = "butt"; g.strokeStyle = "#a81d28"; g.lineWidth = r * 0.44; g.beginPath(); g.moveTo(-r * 0.46, -r * 0.45); g.lineTo(-r * 0.46, r * 0.14); g.arc(0, r * 0.14, r * 0.46, Math.PI, 0, true); g.lineTo(r * 0.46, -r * 0.45); g.stroke();
          g.strokeStyle = "#f0474e"; g.lineWidth = r * 0.34; g.stroke(); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = r * 0.07; g.beginPath(); g.arc(0, r * 0.14, r * 0.55, 2.9, 1.7, true); g.stroke();
          [-1, 1].forEach(function(q){ g.fillStyle = "#ffffff"; rr(g, q * r * 0.46 - r * 0.27, -r * 0.72, r * 0.54, r * 0.36, r * 0.12); g.fill(); g.fillStyle = "#c3cde0"; g.fillRect(q * r * 0.46 - r * 0.1, -r * 0.68, r * 0.05, r * 0.28); g.fillRect(q * r * 0.46 + r * 0.07, -r * 0.68, r * 0.05, r * 0.28); });
          g.strokeStyle = "#ffc93c"; g.lineCap = "round"; g.lineWidth = r * 0.1; g.beginPath(); [-0.46, 0, 0.46].forEach(function(x){ g.moveTo(x * r, -r * 0.84); g.lineTo(x * 1.25 * r, -r * 1.02); }); g.stroke();
        } else if(p === "boots"){   // пара зелёных валенок на пружинах
          [-1, 1].forEach(function(q){ g.save(); g.translate(q * r * 0.44 - r * 0.06, q < 0 ? -r * 0.12 : 0);
            g.strokeStyle = "#8a94a8"; g.lineWidth = r * 0.1; g.beginPath(); for(i = 0; i < 6; i++) g.lineTo((i % 2 ? 0.24 : -0.14) * r, (0.46 + i * 0.1) * r); g.stroke();
            g.fillStyle = q < 0 ? "#238a50" : "#35b56e"; g.beginPath(); g.moveTo(-r * 0.27, -r * 0.7); g.lineTo(r * 0.17, -r * 0.7); g.lineTo(r * 0.18, -r * 0.05); g.quadraticCurveTo(r * 0.56, r * 0.0, r * 0.52, r * 0.42); g.lineTo(-r * 0.29, r * 0.42); g.closePath(); g.fill();
            g.fillStyle = "#1a6b3d"; rr(g, -r * 0.32, r * 0.34, r * 0.87, r * 0.13, r * 0.05); g.fill(); g.fillStyle = "#ffffff"; rr(g, -r * 0.34, -r * 0.86, r * 0.58, r * 0.27, r * 0.12); g.fill();
            snowfl(g, -r * 0.05, -r * 0.26, r * 0.14, "#ffffff"); g.restore(); });
        } else if(p === "dogs"){   // мордочка хаски
          [-1, 1].forEach(function(q){ g.fillStyle = "#4a566e"; g.beginPath(); g.moveTo(q * r * 0.2, -r * 0.5); g.lineTo(q * r * 0.66, -r * 1.02); g.lineTo(q * r * 0.8, -r * 0.1); g.closePath(); g.fill(); g.fillStyle = "#f2b8ae"; g.beginPath(); g.moveTo(q * r * 0.4, -r * 0.52); g.lineTo(q * r * 0.6, -r * 0.8); g.lineTo(q * r * 0.67, -r * 0.34); g.closePath(); g.fill(); });
          oval(g, 0, 0, r * 0.82, r * 0.74, 0, "#5f6d88"); [-1, 1].forEach(function(q){ oval(g, q * r * 0.4, r * 0.18, r * 0.38, r * 0.46, q * 0.25, "#ffffff"); oval(g, q * r * 0.3, -r * 0.3, r * 0.17, r * 0.11, q * 0.3, "#ffffff"); }); oval(g, 0, r * 0.38, r * 0.4, r * 0.4, 0, "#ffffff");
          oval(g, 0, r * 0.66, r * 0.15, r * 0.24, 0, "#ff7d8c"); oval(g, 0, r * 0.44, r * 0.27, r * 0.14, 0, "#ffffff"); [-1, 1].forEach(function(q){ dot(g, q * r * 0.32, -r * 0.03, r * 0.14, "#2a3350"); dot(g, q * r * 0.32, -r * 0.03, r * 0.1, "#58b8ff"); dot(g, q * r * 0.32, -r * 0.03, r * 0.05, "#141a30"); }); oval(g, 0, r * 0.25, r * 0.17, r * 0.12, 0, "#1f2740");
        } else if(p === "choco"){   // кружка какао со сливками, зефирками и карамельной тростью
          g.strokeStyle = "#ffffff"; g.lineWidth = r * 0.17; g.beginPath(); g.moveTo(r * 0.24, -r * 0.3); g.lineTo(r * 0.42, -r * 0.88); g.arc(r * 0.6, -r * 0.82, r * 0.18, Math.PI, 0.3); g.stroke(); g.strokeStyle = "#e5383f"; g.setLineDash([r * 0.13, r * 0.17]); g.lineCap = "butt"; g.stroke(); g.setLineDash([]); g.lineCap = "round";
          g.strokeStyle = "#b04a2c"; g.lineWidth = r * 0.2; g.beginPath(); g.arc(r * 0.6, r * 0.26, r * 0.3, -1.5, 1.6); g.stroke();
          g.fillStyle = "#d2603a"; g.beginPath(); g.moveTo(-r * 0.74, -r * 0.24); g.lineTo(r * 0.6, -r * 0.24); g.lineTo(r * 0.5, r * 0.72); g.quadraticCurveTo(r * 0.46, r * 0.9, r * 0.28, r * 0.9); g.lineTo(-r * 0.42, r * 0.9); g.quadraticCurveTo(-r * 0.6, r * 0.9, -r * 0.64, r * 0.72); g.closePath(); g.fill();
          snowfl(g, -r * 0.07, r * 0.34, r * 0.27, "#ffffff"); oval(g, -r * 0.07, -r * 0.24, r * 0.7, r * 0.2, 0, "#6b3a1c"); [[-0.42, -0.36, 0.24], [0.1, -0.38, 0.25], [-0.17, -0.56, 0.26]].forEach(function(q){ dot(g, q[0] * r, q[1] * r, q[2] * r, "#fff6e6"); }); dot(g, -r * 0.36, -r * 0.42, r * 0.08, "#e8cfa8");
        } else if(p === "gift"){   // фиолетовая коробка с большим бантом
          g.fillStyle = "#8a3cc9"; rr(g, -r * 0.66, -r * 0.22, r * 1.32, r * 1.02, r * 0.1); g.fill(); g.fillStyle = "#6f2ba8"; g.fillRect(r * 0.24, -r * 0.2, r * 0.42, r * 0.95); g.fillStyle = "#b468f0"; rr(g, -r * 0.78, -r * 0.42, r * 1.56, r * 0.34, r * 0.09); g.fill();
          g.fillStyle = "#ffd84a"; g.fillRect(-r * 0.14, -r * 0.42, r * 0.28, r * 1.22); [-1, 1].forEach(function(q){ oval(g, q * r * 0.34, -r * 0.66, r * 0.34, r * 0.21, q * 0.45, "#ffd84a"); oval(g, q * r * 0.36, -r * 0.66, r * 0.16, r * 0.09, q * 0.45, "#c98f12"); }); dot(g, 0, -r * 0.52, r * 0.16, "#ffeb9c");
        } else if(p === "key"){
          g.strokeStyle = "#e0a81a"; g.lineWidth = r * 0.22; g.beginPath(); g.arc(-r * 0.4, 0, r * 0.32, 0, 7); g.stroke();
          g.beginPath(); g.moveTo(-r * 0.08, 0); g.lineTo(r * 0.8, 0); g.moveTo(r * 0.55, 0); g.lineTo(r * 0.55, r * 0.32); g.moveTo(r * 0.78, 0); g.lineTo(r * 0.78, r * 0.26); g.stroke();
        } else if(p === "mand"){
          g.fillStyle = "#f59a23"; g.beginPath(); g.arc(0, r * 0.08, r * 0.78, 0, 7); g.fill();
          g.fillStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.ellipse(-r * 0.28, -r * 0.2, r * 0.22, r * 0.13, -0.6, 0, 7); g.fill();
          g.fillStyle = "#4f9a5c"; g.beginPath(); g.ellipse(r * 0.25, -r * 0.72, r * 0.3, r * 0.13, -0.5, 0, 7); g.fill();
        } else if(p === "mult"){   // золотая звезда ×2
          g.fillStyle = "#c98200"; star(g, 0, r * 0.06, r * 1.08, r * 0.56); g.fill(); g.fillStyle = "#ffcf3f"; star(g, 0, 0, r * 1.02, r * 0.52); g.fill();
          g.fillStyle = "#5a3300"; g.font = ctx.font(Math.max(8, Math.round(r * 0.72)), 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("×2", 0, r * 0.08);
        }
        g.restore();
      }

      // ---------- препятствия и мелочь: (0,0) — середина основания, u — ширина дорожки в пикселях
      function drawObj(g, o){
        if(o.k === "tram") return drawTram(g, o);
        if(o.k === "ramp") return drawRamp(g, o);
        var z = o.a - dist; if(z > ZMAX || z < ZN) return;
        var k = K(z), u = LW * k, x = SX(o.lx != null ? o.lx : o.lane, z), by = SY(o.yb || 0, z), fa = fogA(z);
        if(u < 1.5) return;
        g.save(); g.globalAlpha = (1 - fa) * (o.hit ? Math.max(0.25, 1 - o.hit * 2) : 1);
        g.translate(x, by); g.lineJoin = "round"; g.lineCap = "round";
        if(KIND[o.k] && o.k !== "garl" && !o.yb){ g.fillStyle = "rgba(40,50,90,.18)"; g.beginPath(); g.ellipse(0, 0, u * 0.42, u * 0.08, 0, 0, 7); g.fill(); }
        var i, blink = Math.floor(t * 3) % 2;
        if(o.k === "ball"){ g.fillStyle = "rgba(255,255,255,.55)"; for(i = 0; i < 4; i++){ g.beginPath(); g.arc((i - 1.5) * u * 0.28, -u * 0.05, u * (0.1 + 0.04 * Math.sin(t * 9 + i * 2)), 0, 7); g.fill(); } }
        if(o.k === "mand"){ var mr = u * 0.15, mb = -o.y * u + Math.sin(t * 5 + o.a) * u * 0.02; if(window.advSprOk && advSprOk("mand")){ g.fillStyle = "rgba(255,180,60,.22)"; g.beginPath(); g.arc(0, mb, mr * 1.5, 0, 7); g.fill(); S3(g, "mand", 0, mb, mr); g.restore(); return; } }
        if(o.k === "pad" && window.advSprOk && advSprOk("pad")){ var hq = o.hop ? Math.max(0, 1 - o.hop * 3) : 0; S3(g, "pad", 0, 0, u, 1, 1 + hq * 0.45); g.strokeStyle = "#ffffff"; g.lineWidth = Math.max(1.5, u * 0.05); for(i = 0; i < 2; i++){ var ayy = -u * (0.62 + i * 0.16 + 0.05 * Math.sin(t * 6)); g.beginPath(); g.moveTo(-u * 0.13, ayy); g.lineTo(0, ayy - u * 0.1); g.lineTo(u * 0.13, ayy); g.stroke(); } g.restore(); return; }
        var sn = o.k === "ball" ? "ball" + (5 - f8(o.a * 1.6, 6)) : o.k === "garl" ? "garl" + blink : o.k === "stall" ? "fir" + blink : KIND[o.k] ? o.k : null;
        if(sn && S3(g, sn, 0, 0, u)){ g.restore(); return; }
        if(OS[o.k]) g.scale(OS[o.k][0], OS[o.k][1]);
        if(o.k === "ball"){   // снежный ком: крутится, за ним снежная пыль
          var R = u * BALL_R, ro = o.a * 1.6; g.fillStyle = "rgba(255,255,255,.55)"; for(i = 0; i < 4; i++){ g.beginPath(); g.arc((i - 1.5) * u * 0.28, -u * 0.05, u * (0.1 + 0.04 * Math.sin(t * 9 + i * 2)), 0, 7); g.fill(); }
          var bg = g.createRadialGradient(-R * 0.35, -R * 1.4, R * 0.1, 0, -R, R); bg.addColorStop(0, "#ffffff"); bg.addColorStop(0.6, "#e6eefb"); bg.addColorStop(1, "#9fb4d6"); g.fillStyle = bg; g.beginPath(); g.arc(0, -R, R, 0, 7); g.fill();
          g.save(); g.beginPath(); g.arc(0, -R, R, 0, 7); g.clip(); g.strokeStyle = "rgba(110,135,180,.55)"; g.lineWidth = Math.max(1, u * 0.035); for(i = 0; i < 3; i++){ var bp = ((ro / 6.283 + i / 3) % 1 + 1) % 1 * 2 - 1; g.beginPath(); g.ellipse(0, -R + bp * R, R * Math.sqrt(1 - bp * bp), R * 0.16, 0, 0, Math.PI); g.stroke(); }
          g.fillStyle = "#7a5230"; g.fillRect(-R * 0.5, -R + Math.sin(ro) * R * 0.7, R * 0.35, R * 0.07); g.restore();
          g.strokeStyle = "#7f96bd"; g.lineWidth = Math.max(1, u * 0.025); g.beginPath(); g.arc(0, -R, R, 0, 7); g.stroke();
        } else if(o.k === "cap"){   // сугроб на крыше
          g.fillStyle = "#b9c8e2"; g.beginPath(); g.moveTo(-u * 0.44, 0); g.bezierCurveTo(-u * 0.38, -u * 0.36, -u * 0.12, -u * 0.5, 0, -u * 0.42); g.bezierCurveTo(u * 0.2, -u * 0.54, u * 0.4, -u * 0.26, u * 0.44, 0); g.closePath(); g.fill();
          g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(-u * 0.4, -u * 0.08); g.bezierCurveTo(-u * 0.34, -u * 0.36, -u * 0.12, -u * 0.5, 0, -u * 0.42); g.bezierCurveTo(u * 0.18, -u * 0.52, u * 0.34, -u * 0.28, u * 0.38, -u * 0.12); g.quadraticCurveTo(0, -u * 0.26, -u * 0.4, -u * 0.08); g.fill();
          stripes(g, -u * 0.44, -u * 0.2, u * 0.88, u * 0.13, u);
        } else if(o.k === "hole"){   // прорубь: тёмная вода и низкая лента с красно-белой полосой
          oval(g, 0, 0, u * 0.47, u * 0.17, 0, "#f4fbff"); oval(g, 0, u * 0.01, u * 0.41, u * 0.13, 0, "#1f4a7a"); oval(g, -u * 0.08, u * 0.04, u * 0.22, u * 0.04, 0, "rgba(140,200,240,.55)");
          g.fillStyle = "#6b4a2b"; g.fillRect(-u * 0.45, -u * 0.3, u * 0.05, u * 0.36); g.fillRect(u * 0.4, -u * 0.3, u * 0.05, u * 0.36); stripes(g, -u * 0.45, -u * 0.27, u * 0.9, u * 0.12, u);
        } else if(o.k === "pad"){   // трамплин: подарок на пружине
          var hp = o.hop ? Math.max(0, 1 - o.hop * 3) * 0.25 : 0, top0 = -u * (0.16 + hp); g.strokeStyle = "#7d88a3"; g.lineWidth = Math.max(1, u * 0.04); g.beginPath(); for(i = 0; i <= 6; i++) g.lineTo((i % 2 ? 1 : -1) * u * 0.2, top0 * i / 6); g.stroke();
          g.fillStyle = "#ff7fa8"; rr(g, -u * 0.4, top0 - u * 0.12, u * 0.8, u * 0.14, u * 0.04); g.fill(); g.fillStyle = "#ffd34d"; g.fillRect(-u * 0.05, top0 - u * 0.12, u * 0.1, u * 0.14);
          g.strokeStyle = "#ffffff"; g.lineWidth = Math.max(1.5, u * 0.05); for(i = 0; i < 2; i++){ var ay = top0 - u * (0.3 + i * 0.16 + 0.05 * Math.sin(t * 6)); g.beginPath(); g.moveTo(-u * 0.13, ay); g.lineTo(0, ay - u * 0.1); g.lineTo(u * 0.13, ay); g.stroke(); }
        } else if(o.k === "barrier"){
          g.fillStyle = "#6b4a2b"; g.fillRect(-u * 0.38, -u * 0.36, u * 0.07, u * 0.36); g.fillRect(u * 0.31, -u * 0.36, u * 0.07, u * 0.36);
          g.save(); rr(g, -u * 0.46, -u * 0.42, u * 0.92, u * 0.17, u * 0.03); g.clip();
          g.fillStyle = "#e5484d"; g.fillRect(-u * 0.5, -u * 0.45, u, u * 0.2);
          g.fillStyle = "#ffffff"; for(i = -3; i < 4; i++){ g.beginPath(); g.moveTo(i * u * 0.16, -u * 0.25); g.lineTo(i * u * 0.16 + u * 0.08, -u * 0.25); g.lineTo(i * u * 0.16 + u * 0.16, -u * 0.43); g.lineTo(i * u * 0.16 + u * 0.08, -u * 0.43); g.closePath(); g.fill(); }
          g.restore();
          g.fillStyle = SNOW; g.beginPath(); g.ellipse(0, -u * 0.43, u * 0.45, u * 0.05, 0, Math.PI, 0); g.fill();
          g.fillStyle = WALK; g.beginPath(); g.ellipse(0, 0, u * 0.48, u * 0.1, 0, Math.PI, 0); g.fill();
        } else if(o.k === "sled"){
          g.strokeStyle = "#8a5a32"; g.lineWidth = Math.max(1.5, u * 0.04);
          g.beginPath(); g.moveTo(-u * 0.36, -u * 0.02); g.lineTo(u * 0.28, -u * 0.02); g.quadraticCurveTo(u * 0.42, -u * 0.02, u * 0.4, -u * 0.14); g.stroke();
          g.beginPath(); g.moveTo(-u * 0.25, -u * 0.02); g.lineTo(-u * 0.25, -u * 0.16); g.moveTo(u * 0.2, -u * 0.02); g.lineTo(u * 0.2, -u * 0.16); g.stroke();
          box(g, -u * 0.36, -u * 0.44, u * 0.2, u * 0.17, "#5a8ee0", "#ffffff"); box(g, -u * 0.11, -u * 0.46, u * 0.2, u * 0.19, "#3fa66b", "#ffffff"); box(g, u * 0.14, -u * 0.43, u * 0.19, u * 0.16, "#8a6be0", "#ffd34d");
          stripes(g, -u * 0.42, -u * 0.28, u * 0.82, u * 0.14, u);
        } else if(o.k === "garl"){
          var top = -u * 1.45, b0 = -u * 0.8, b1 = -u * 1.25;
          g.strokeStyle = dark ? "#2b2f4a" : "#4a4f6e"; g.lineWidth = Math.max(1.5, u * 0.05);
          g.beginPath(); g.moveTo(-u * 0.47, 0); g.lineTo(-u * 0.47, top); g.moveTo(u * 0.47, 0); g.lineTo(u * 0.47, top); g.stroke();
          g.fillStyle = "#b0263a"; rr(g, -u * 0.47, b1, u * 0.94, b0 - b1, u * 0.04); g.fill();
          g.strokeStyle = "#ffd34d"; g.lineWidth = Math.max(1, u * 0.025); rr(g, -u * 0.43, b1 + u * 0.04, u * 0.86, b0 - b1 - u * 0.08, u * 0.03); g.stroke();
          flake(g, 0, (b0 + b1) / 2, u * 0.12); flake(g, -u * 0.25, (b0 + b1) / 2, u * 0.07); flake(g, u * 0.25, (b0 + b1) / 2, u * 0.07);
          var ga = g.globalAlpha;
          for(var j = 0; j < 7; j++){ var on = (Math.floor(t * 4) + j) % 2; g.fillStyle = BULBS[j % BULBS.length]; g.globalAlpha = ga * (on ? 1 : 0.5);
            g.beginPath(); g.arc(-u * 0.4 + j * u * 0.8 / 6, b0 + u * 0.05 + Math.sin(j / 6 * Math.PI) * u * 0.05, Math.max(1, u * 0.035), 0, 7); g.fill(); }
          g.globalAlpha = ga;
        } else if(o.k === "snowman"){
          ball(g, 0, -u * 0.26, u * 0.27); ball(g, 0, -u * 0.7, u * 0.2); ball(g, 0, -u * 1.03, u * 0.15);
          g.fillStyle = "#3a3d48";
          for(i = 0; i < 2; i++){ g.beginPath(); g.arc(0, -u * (0.62 + i * 0.13), Math.max(1, u * 0.022), 0, 7); g.fill(); }
          g.beginPath(); g.arc(-u * 0.05, -u * 1.06, Math.max(1, u * 0.02), 0, 7); g.arc(u * 0.05, -u * 1.06, Math.max(1, u * 0.02), 0, 7); g.fill();
          g.fillStyle = "#f08a2a"; g.beginPath(); g.moveTo(-u * 0.025, -u * 1.0); g.lineTo(u * 0.025, -u * 1.0); g.lineTo(0, -u * 0.95); g.closePath(); g.fill();
          g.fillStyle = "#7a8796"; g.beginPath(); g.moveTo(-u * 0.12, -u * 1.14); g.lineTo(u * 0.12, -u * 1.14); g.lineTo(u * 0.09, -u * 1.34); g.lineTo(-u * 0.09, -u * 1.34); g.closePath(); g.fill();
          g.fillStyle = C.accent; g.fillRect(-u * 0.17, -u * 0.9, u * 0.34, u * 0.06);
          g.strokeStyle = "#6b4a2b"; g.lineWidth = Math.max(1, u * 0.025);
          g.beginPath(); g.moveTo(-u * 0.18, -u * 0.72); g.lineTo(-u * 0.42, -u * 0.9); g.moveTo(u * 0.18, -u * 0.72); g.lineTo(u * 0.42, -u * 0.9); g.stroke();
        } else if(o.k === "stall"){
          // большая новогодняя ёлка: вдвое выше героини, во всю дорожку — только обойти
          g.fillStyle = WALK; g.beginPath(); g.ellipse(0, 0, u * 0.46, u * 0.11, 0, Math.PI, 0); g.fill();
          tree(g, 0, 0, u * 0.98, u * 2.0);
          for(i = 0; i < 11; i++){ var ly = 0.32 + (i / 11) * 1.35, lw2 = 0.36 * (1 - (ly - 0.2) / 1.75); g.fillStyle = BULBS[i % 5]; g.beginPath(); g.arc(Math.sin(i * 2.4) * lw2 * u, -ly * u, Math.max(1, u * ((Math.floor(t * 3) + i) % 3 ? 0.045 : 0.03)), 0, 7); g.fill(); }
          g.fillStyle = "#ffd34d"; star(g, 0, -u * 1.99, u * 0.14, u * 0.06); g.fill();
        } else if(o.k === "mand"){
          var my = -o.y * u, r = u * 0.13, bob = Math.sin(t * 5 + o.a) * u * 0.02;
          g.fillStyle = "rgba(255,180,60,.25)"; g.beginPath(); g.arc(0, my + bob, r * 1.6, 0, 7); g.fill();
          g.fillStyle = "#f59a23"; g.beginPath(); g.arc(0, my + bob, r, 0, 7); g.fill();
          g.fillStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.ellipse(-r * 0.35, my + bob - r * 0.35, r * 0.28, r * 0.16, -0.6, 0, 7); g.fill();
          g.fillStyle = "#4f9a5c"; g.beginPath(); g.ellipse(r * 0.3, my + bob - r * 0.95, r * 0.36, r * 0.15, -0.5, 0, 7); g.fill();
        } else if(o.k === "item"){
          // без общей рамки: свой силуэт, столб света своего цвета и лучи
          var pc = PW_C[o.p], iy = -(o.y + 0.16) * u + Math.sin(t * 4) * u * 0.05, ir = u * 0.33, ga2 = g.globalAlpha, bm = g.createLinearGradient(0, 0, 0, -u * 1.7); bm.addColorStop(0, pc); bm.addColorStop(1, "rgba(255,255,255,0)");
          g.globalAlpha = ga2 * 0.38; g.fillStyle = bm; g.beginPath(); g.moveTo(-u * 0.3, 0); g.lineTo(-u * 0.44, -u * 1.7); g.lineTo(u * 0.44, -u * 1.7); g.lineTo(u * 0.3, 0); g.closePath(); g.fill();
          g.globalAlpha = ga2 * 0.8; g.strokeStyle = pc; g.lineWidth = Math.max(1.5, u * 0.045); g.beginPath(); g.ellipse(0, 0, u * 0.36, u * 0.1, 0, 0, 7); g.stroke();
          g.translate(0, iy); g.save(); g.rotate(t * 0.8); g.globalAlpha = ga2 * 0.55; g.strokeStyle = "#ffffff"; g.lineWidth = Math.max(1, u * 0.04); g.beginPath(); for(i = 0; i < 8; i++){ var ra = i * 0.785; g.moveTo(Math.cos(ra) * ir * 1.32, Math.sin(ra) * ir * 1.32); g.lineTo(Math.cos(ra) * ir * 1.6, Math.sin(ra) * ir * 1.6); } g.stroke(); g.restore();
          g.globalAlpha = ga2; g.rotate(Math.sin(t * 2.6) * 0.1); if(!S3(g, "i_" + o.p, 0, 0, ir * 1.12)) advSticker(g, ir * 1.25, ir * 1.25, ir * 1.25, ir * 1.25, function(g){ icon(g, o.p, ir); });
        }
        g.restore();
      }
      // красно-белая полоса — знак «перепрыгни»
      function stripes(g, x, yy, w, h, u){ g.save(); rr(g, x, yy, w, h, h * 0.25); g.clip(); g.fillStyle = "#ffffff"; g.fillRect(x, yy, w, h); g.fillStyle = "#e5484d"; for(var q = -1; q < 7; q++){ var sx = x + q * w / 6; g.beginPath(); g.moveTo(sx, yy + h); g.lineTo(sx + w / 12, yy + h); g.lineTo(sx + w / 12 + h * 0.6, yy); g.lineTo(sx + h * 0.6, yy); g.closePath(); g.fill(); } g.restore(); }
      // значок над незнакомым препятствием: вверх — прыжок, вниз — перекат, в стороны — обойти
      function drawHint(g, o){
        if(o.done || !KIND[o.k] || (seen[o.k] || 0) >= SEEN_N) return; var z = o.a - dist; if(z < 1 || z > 18) return;
        var k = K(z), u = LW * k, r = Math.max(13, u * 0.24), x = SX(o.lane, z), yy = SY((o.yb || 0) + HINT_Y[o.k], z) - r * 0.6 - Math.abs(Math.sin(t * 5)) * r * 0.25, p = KIND[o.k].p, c = p === "low" ? "#2f9a5b" : p === "high" ? "#3f7fd0" : "#d9363e";
        g.save(); g.globalAlpha = Math.min(1, (18 - z) / 4); g.translate(x, yy); g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = r * 0.2; g.lineCap = "round"; g.lineJoin = "round"; g.stroke();
        var a = r * 0.5; g.beginPath(); if(p === "solid"){ g.moveTo(-a, 0); g.lineTo(a, 0); [-1, 1].forEach(function(q){ g.moveTo(q * a * 0.45, -a * 0.5); g.lineTo(q * a, 0); g.lineTo(q * a * 0.45, a * 0.5); }); } else { var d = p === "low" ? -1 : 1; g.moveTo(0, -d * a); g.lineTo(0, d * a); g.moveTo(-a * 0.6, d * a * 0.35); g.lineTo(0, d * a); g.lineTo(a * 0.6, d * a * 0.35); } g.stroke(); g.restore();
      }
      function box(g, x, yy, w, h, c, rib){
        g.fillStyle = c; g.fillRect(x, yy, w, h);
        g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(x + w * 0.62, yy, w * 0.38, h);
        g.fillStyle = rib; g.fillRect(x + w * 0.43, yy, w * 0.14, h); g.fillRect(x, yy + h * 0.4, w, h * 0.16);
        g.strokeStyle = rib; g.lineWidth = Math.max(1, w * 0.08);
        g.beginPath(); g.ellipse(x + w * 0.38, yy - h * 0.08, w * 0.12, h * 0.08, -0.5, 0, 7); g.ellipse(x + w * 0.62, yy - h * 0.08, w * 0.12, h * 0.08, 0.5, 0, 7); g.stroke();
      }
      function ball(g, x, yy, r){
        g.fillStyle = dark ? "#e4e9f1" : "#ffffff"; g.beginPath(); g.arc(x, yy, r, 0, 7); g.fill();
        g.fillStyle = "rgba(110,130,170,.18)"; g.beginPath(); g.arc(x + r * 0.25, yy + r * 0.2, r * 0.8, 0, 7); g.fill();
        g.strokeStyle = "#c7d0de"; g.lineWidth = 1; g.beginPath(); g.arc(x, yy, r, 0, 7); g.stroke();
      }
      function tree(g, x, yy, w, h){
        if(S3(g, "firp", x, yy, h / 2.1)) return;
        g.fillStyle = "#6b4a2b"; g.fillRect(x - w * 0.06, yy - h * 0.12, w * 0.12, h * 0.12);
        g.fillStyle = dark ? "#2f6a49" : "#2f7d52";
        for(var i = 0; i < 3; i++){ var ty = yy - h * 0.1 - i * h * 0.27, tw = w * (1 - i * 0.25); g.beginPath(); g.moveTo(x - tw / 2, ty); g.lineTo(x + tw / 2, ty); g.lineTo(x, ty - h * 0.42); g.closePath(); g.fill(); }
        g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.moveTo(x - w * 0.2, yy - h * 0.66); g.lineTo(x + w * 0.2, yy - h * 0.66); g.lineTo(x, yy - h * 0.92); g.closePath(); g.fill();
      }
      function flake(g, x, yy, r){
        g.save(); g.strokeStyle = "#ffffff"; g.lineWidth = Math.max(1, r * 0.18); g.beginPath();
        for(var i = 0; i < 6; i++){ var a = i * Math.PI / 3; g.moveTo(x, yy); g.lineTo(x + Math.cos(a) * r, yy + Math.sin(a) * r); }
        g.stroke(); g.restore();
      }

      // ---------- героиня со спины
      function drawHero(g){
        var u = LW * HS, x = SX(px, 0), gyy = SY(y, 0), fy = SY(floorY, 0);
        var sh = Math.max(0.35, 1 - (y - floorY) * 0.3);
        g.fillStyle = "rgba(40,50,90,.22)"; g.beginPath(); g.ellipse(x, fy, u * 0.26 * sh, u * 0.06 * sh, 0, 0, 7); g.fill();
        if(inv > 0 && Math.floor(inv * 10) % 2 === 0) g.globalAlpha = 0.4;
        var onFloor = y <= floorY + 0.02 && pw.dogs <= 0;
        var ph = t * (6 + speed * 0.45), Zh = ZONES[zoneAt(dist)], sledge = Zh.slide || pw.dogs > 0, run = onFloor && rollT <= 0 && !sledge, bob = run ? Math.abs(Math.sin(ph)) * u * 0.035 : 0;
        if(pw.dogs > 0) drawDogs(g, x, gyy);
        g.save(); g.translate(x, gyy - bob);
        g.lineCap = "round"; g.lineJoin = "round";
        // тюбинг под ногами
        if(pw.board > 0){ g.lineCap = "butt"; g.strokeStyle = "#3d9cf2"; g.lineWidth = u * 0.11; g.beginPath(); g.ellipse(0, -u * 0.03, u * 0.36, u * 0.11, 0, 0, 7); g.stroke(); g.strokeStyle = "#ffd84a"; for(var tb = 0; tb < 4; tb++){ g.beginPath(); g.ellipse(0, -u * 0.03, u * 0.36, u * 0.11, 0, tb * 1.571 + 0.45, tb * 1.571 + 1.12); g.stroke(); } g.lineCap = "round";
          g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = u * 0.03; g.beginPath(); g.ellipse(0, -u * 0.05, u * 0.36, u * 0.11, 0, 3.4, 5.2); g.stroke(); }
        if(rollT > 0){
          // перекат: свернулась клубком
          var rp = (ROLL - rollT) / ROLL * Math.PI * 2;
          g.translate(0, -u * 0.3); g.rotate(-rp);
          var sk = skinOf(bag.cur);
          if(!S3(g, "b_" + sk.id + "_r", 0, 0, u)) advSticker(g, u * 0.45, u * 0.45, u * 0.45, u * 0.45, function(g){ g.lineCap = "round";
            g.fillStyle = sk.c; g.beginPath(); g.arc(0, 0, u * 0.3, 0, 7); g.fill();
            g.strokeStyle = sk.c2; g.lineWidth = u * 0.08; g.beginPath(); g.arc(0, 0, u * 0.25, 0.3, 1.8); g.stroke();
            g.strokeStyle = C.accent; g.lineWidth = u * 0.08; g.beginPath(); g.arc(0, 0, u * 0.18, 3.4, 4.8); g.stroke();
            dot(g, 0, -u * 0.3, u * 0.08, sk.c2); dot(g, u * 0.22, u * 0.18, u * 0.06, C.accent); });
          g.restore(); g.globalAlpha = 1; return;
        }
        g.rotate((lane - px) * (Zh.ice || sledge ? 0.42 : 0.25)); if(Zh.ice) ph *= 0.45;   // на льду — широкие шаги
        if(pw.boots > 0){ g.fillStyle = "rgba(70,215,120,.5)"; g.beginPath(); g.ellipse(0, 0, u * 0.36, u * 0.1, 0, 0, 7); g.fill(); }
        if(S3(g, "b_" + skinOf(bag.cur).id + (sledge ? "_s" : run ? f8(ph, 8) : "_j"), 0, 0, u)){ if(pw.magnet > 0){ g.save(); g.translate(u * 0.44, -u * 0.62 + Math.sin(t * 5) * u * 0.03); g.rotate(0.3 + Math.sin(t * 7) * 0.12); S3(g, "i_magnet", 0, 0, u * 0.17); g.restore(); } }
        else advSticker(g, u * 0.62, u * 1.5, u * 0.62, u * 0.12, function(g){ drawSkin(g, bag.cur, u, { ph: ph, run: run, t: t, magnet: pw.magnet > 0, boots: pw.boots > 0, accent: C.accent }); });
        if(Zh.ice && !sledge){ var s1 = run ? Math.max(0, Math.sin(ph)) * 0.2 : 0, s2 = run ? Math.max(0, -Math.sin(ph)) * 0.2 : 0; line(g, [-u * 0.17, -u * s1 + u * 0.02, -u * 0.04, -u * s1 + u * 0.02], u * 0.045, "#5f7fae"); line(g, [u * 0.04, -u * s2 + u * 0.02, u * 0.17, -u * s2 + u * 0.02], u * 0.045, "#5f7fae"); }
        if(sledge){   // санки: сиденье, полозья, снежная пыль
          line(g, [-u * 0.3, -u * 0.16, -u * 0.3, u * 0.03], u * 0.05, "#6b4a2b"); line(g, [u * 0.3, -u * 0.16, u * 0.3, u * 0.03], u * 0.05, "#6b4a2b"); g.fillStyle = "#c8323a"; rr(g, -u * 0.38, -u * 0.27, u * 0.76, u * 0.15, u * 0.05); g.fill(); g.fillStyle = "#ffd34d"; g.fillRect(-u * 0.34, -u * 0.21, u * 0.68, u * 0.03);
          line(g, [-u * 0.36, u * 0.04, -u * 0.24, u * 0.04], u * 0.05, "#8d99b0"); line(g, [u * 0.24, u * 0.04, u * 0.36, u * 0.04], u * 0.05, "#8d99b0");
          if(onFloor) for(var sp1 = 0; sp1 < 6; sp1++){ var sq = (t * 3 + sp1 / 6) % 1, sg = sp1 % 2 ? 1 : -1; dot(g, sg * u * (0.36 + sq * 0.4), u * 0.05 - Math.sin(sq * 3.14) * u * 0.2, u * 0.05 * (1 - sq * 0.6), "rgba(255,255,255,.85)"); } }
        g.restore(); g.globalAlpha = 1;
      }
      // две хаски впереди саней: бегут вразнобой, упряжь красная
      function drawDogs(g, hx, hyy){ var z = DOG_Z, u = LW * K(z) * 0.74, X = px + (lane - px) * 0.5, i;
        g.save(); g.lineCap = "round"; g.lineJoin = "round"; if(inv > 0 || pw.dogs > 1.5 || Math.floor(pw.dogs * 8) % 2 === 0) g.globalAlpha = 1; else g.globalAlpha = 0.45;   // мигают, когда скоро убегут
        for(i = -1; i <= 1; i += 2){ var x = SX(X + i * 0.3, z), ph = t * 17 + (i > 0 ? 1.7 : 0), yy = SY(dogY, z) - Math.abs(Math.sin(ph)) * u * 0.09;
          line(g, [hx + i * LW * HS * 0.26, hyy - LW * HS * 0.16, x, yy - u * 0.42], Math.max(2, u * 0.05), "#c8323a");
          if(S3(g, "dog" + (i < 0 ? 0 : 1) + f8(ph, 8), x, yy, u)) continue;
          g.save(); g.translate(x, yy); advSticker(g, u * 0.42, u * 1.08, u * 0.42, u * 0.1, function(g){ g.lineCap = "round"; var a = Math.sin(ph) * 0.1, c = i < 0 ? "#56637d" : "#7a6656", w = Math.sin(t * 13 + i) * 0.05; g.scale(u, u);
            [[-0.13, a], [0.13, -a]].forEach(function(L){ line(g, [L[0], -0.3, L[0], -0.05 - Math.max(0, L[1])], 0.1, "#ffffff"); });
            [-1, 1].forEach(function(q){ g.fillStyle = c; g.beginPath(); g.moveTo(q * 0.03, -0.86); g.lineTo(q * 0.15, -1.04); g.lineTo(q * 0.19, -0.74); g.closePath(); g.fill(); }); oval(g, 0, -0.72, 0.19, 0.18, 0, c);
            oval(g, 0, -0.42, 0.24, 0.27, 0, c); oval(g, -0.14, -0.27, 0.1, 0.14, 0.2, "#ffffff"); oval(g, 0.14, -0.27, 0.1, 0.14, -0.2, "#ffffff"); line(g, [-0.19, -0.56, 0, -0.52, 0.19, -0.56], 0.055, "#e5383f"); line(g, [0, -0.52, 0, -0.36], 0.045, "#e5383f");
            g.strokeStyle = c; g.lineWidth = 0.12; g.beginPath(); g.moveTo(0, -0.34); g.quadraticCurveTo(0.2 + w, -0.42, 0.12 + w, -0.6); g.stroke(); line(g, [0.12 + w, -0.6, 0.04 + w, -0.63], 0.1, "#ffffff"); }); g.restore(); }
        g.restore(); }
      // дворник с метлой — догоняет сзади, пока не прошли ~3 с после спотыкания
      function drawChaser(g){
        if(chase <= 0) return;
        var e = Math.max(0, Math.min(1, (3.2 - chase) / 0.35, chase / 0.5)), u = LW * 0.84;
        var x = SX(chX, 0), by = SY(floorY, 0) + LW * 0.85 + (1 - e) * u * 1.6, ph = t * 12;
        if(S3(g, "dv" + f8(ph, 4), x, by, u)) return;
        g.save(); g.translate(x, by); g.lineCap = "round"; g.lineJoin = "round";
        var l1 = Math.max(0, Math.sin(ph)) * 0.15, l2 = Math.max(0, -Math.sin(ph)) * 0.15;
        g.strokeStyle = "#2b2b3c"; g.lineWidth = u * 0.1;
        g.beginPath(); g.moveTo(-u * 0.1, -u * 0.45); g.lineTo(-u * 0.1, -u * (0.05 + l1)); g.moveTo(u * 0.1, -u * 0.45); g.lineTo(u * 0.1, -u * (0.05 + l2)); g.stroke();
        g.fillStyle = "#4a4f63"; rr(g, -u * 0.26, -u * 0.98, u * 0.52, u * 0.58, u * 0.1); g.fill();
        g.fillStyle = "#ff8a1f"; rr(g, -u * 0.24, -u * 0.95, u * 0.48, u * 0.4, u * 0.08); g.fill();
        g.fillStyle = "#e9eef5"; g.fillRect(-u * 0.24, -u * 0.72, u * 0.48, u * 0.05);
        // метла поднята и машет
        var sa = -0.5 + Math.sin(t * 9) * 0.35;
        g.save(); g.translate(u * 0.22, -u * 0.85); g.rotate(sa);
        g.strokeStyle = "#8a5a32"; g.lineWidth = u * 0.05; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -u * 0.75); g.stroke();
        g.strokeStyle = "#c9a15a"; g.lineWidth = u * 0.025;
        for(var i = -3; i <= 3; i++){ g.beginPath(); g.moveTo(0, -u * 0.72); g.lineTo(i * u * 0.05, -u * 1.05); g.stroke(); }
        g.restore();
        g.strokeStyle = "#4a4f63"; g.lineWidth = u * 0.1; g.beginPath(); g.moveTo(u * 0.2, -u * 0.9); g.lineTo(u * 0.24, -u * 0.82); g.stroke();
        // ушанка
        g.fillStyle = "#4a3828"; g.beginPath(); g.arc(0, -u * 1.08, u * 0.16, 0, 7); g.fill();
        g.fillStyle = "#5b4636"; rr(g, -u * 0.19, -u * 1.3, u * 0.38, u * 0.2, u * 0.08); g.fill();
        rr(g, -u * 0.21, -u * 1.15, u * 0.08, u * 0.17, u * 0.03); g.fill(); rr(g, u * 0.13, -u * 1.15, u * 0.08, u * 0.17, u * 0.03); g.fill();
        g.restore();
      }
      function drawWallet(g){
        var items = [["mand", bag.m], ["key", bag.k], ["board", bag.t]], fs = 14, x = W - 10, yy = 10;
        g.font = ctx.font(fs, 800); g.textBaseline = "middle"; g.textAlign = "left";
        var w = 12; for(var i = 0; i < 3; i++) w += 22 + g.measureText(String(items[i][1])).width + 10;
        g.fillStyle = dark ? "rgba(20,24,44,.7)" : "rgba(255,255,255,.85)"; rr(g, x - w, yy, w, 28, 14); g.fill();
        var cx2 = x - w + 10;
        for(i = 0; i < 3; i++){ g.save(); g.translate(cx2 + 9, yy + 14); icon(g, items[i][0], 9); g.restore();
          g.fillStyle = C.ink; g.fillText(String(items[i][1]), cx2 + 22, yy + 15); cx2 += 22 + g.measureText(String(items[i][1])).width + 10; }
        g.textBaseline = "alphabetic";
      }
      function drawTubeBtn(g){
        tubeBtn = null;
        if(over || cont || ctx.state !== "play" || (bag.t <= 0 && pw.board <= 0 && tubeCD <= 0)) return;
        var r = 26, x = W - r - 14, yy = H - r - 14; tubeBtn = { x: x, y: yy, r: r + 8 };
        g.fillStyle = dark ? "rgba(20,24,44,.75)" : "rgba(255,255,255,.9)"; g.beginPath(); g.arc(x, yy, r, 0, 7); g.fill();
        g.save(); g.translate(x, yy); g.globalAlpha = tubeCD > 0 ? 0.4 : 1; icon(g, "board", r * 0.75); g.restore(); g.globalAlpha = 1;
        g.lineWidth = 4; g.lineCap = "round";
        if(pw.board > 0){ g.strokeStyle = PW_C.board; g.beginPath(); g.arc(x, yy, r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pw.board / dur("board")); g.stroke(); }
        else if(tubeCD > 0){ g.strokeStyle = dark ? "rgba(255,255,255,.5)" : "rgba(0,0,0,.3)"; g.beginPath(); g.arc(x, yy, r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - tubeCD / TUBE_CD)); g.stroke();
          g.fillStyle = C.ink; g.font = ctx.font(13, 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(Math.ceil(tubeCD)), x, yy + 1); }
        if(bag.t > 0){ g.fillStyle = C.accent; g.beginPath(); g.arc(x + r * 0.72, yy - r * 0.72, 10, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = ctx.font(12, 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(bag.t), x + r * 0.72, yy - r * 0.72 + 1); }
        g.textAlign = "start"; g.textBaseline = "alphabetic";
      }
      function drawCont(g){
        contBtn = noBtn = null; if(!cont) return;
        g.fillStyle = "rgba(10,12,30,.55)"; g.fillRect(0, 0, W, H);
        var w = Math.min(300, W - 40), h = 250, x = cx - w / 2, yy = H / 2 - h / 2, c = contCost();
        g.fillStyle = C.card; rr(g, x, yy, w, h, 22); g.fill();
        g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = C.ink; g.font = ctx.font(20, 800); g.fillText(ctx.t("Продолжить?", "继续吗？"), cx, yy + 30);
        // таймер-кольцо с цифрой
        var R0 = 30, ry = yy + 86; g.lineWidth = 6; g.strokeStyle = C.soft; g.beginPath(); g.arc(cx, ry, R0, 0, 7); g.stroke();
        g.strokeStyle = C.accent; g.beginPath(); g.arc(cx, ry, R0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cont.t / 5); g.stroke();
        g.fillStyle = C.accent; g.font = ctx.font(28, 800); g.fillText(String(Math.ceil(cont.t)), cx, ry + 1);
        // кнопка: ключ × цена
        var bw = w - 40, bh = 48, bx = cx - bw / 2, by = yy + 138; contBtn = { x: bx, y: by, w: bw, h: bh };
        g.fillStyle = C.accent; rr(g, bx, by, bw, bh, 14); g.fill();
        g.fillStyle = "#ffffff"; g.font = ctx.font(17, 800);
        var lbl = ctx.t("Продолжить", "继续") + "  ", lw = g.measureText(lbl).width, tw = lw + 26 + g.measureText("× " + c).width;
        g.textAlign = "left"; g.fillText(lbl, cx - tw / 2, by + bh / 2 + 1);
        g.save(); g.translate(cx - tw / 2 + lw + 10, by + bh / 2); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); icon(g, "key", 10); g.restore();
        g.fillStyle = "#ffffff"; g.fillText("× " + c, cx - tw / 2 + lw + 26, by + bh / 2 + 1);
        g.textAlign = "center"; g.fillStyle = C.muted; g.font = ctx.font(13, 700);
        g.fillText(freeKey ? ctx.t("Один ключ в каждой партии — бесплатно", "每局送一把钥匙") : ctx.t("Ключей: ", "钥匙：") + bag.k, cx, by + bh + 18);
        noBtn = { x: x, y: by + bh + 30, w: w, h: 30 };
        g.fillStyle = C.muted; g.font = ctx.font(14, 700); g.fillText(ctx.t("Нет, закончить", "不了，结束"), cx, by + bh + 44);
        g.textAlign = "start"; g.textBaseline = "alphabetic";
      }
      // задание выполнено — в углу ненадолго появляется зелёная плашка; ход заданий — только на паузе и в конце (решение Даши)
      function drawDone(g, yy){
        g.textBaseline = "middle"; g.textAlign = "left"; g.font = ctx.font(13, 800); g.lineCap = g.lineJoin = "round";
        for(var i = 0; i < doneQ.length; i++){ var d = doneQ[i], w = g.measureText(d.s).width + 42, a = Math.min(1, d.t / 0.15, (DONE_T - d.t) / 0.3);
          g.save(); g.globalAlpha = Math.max(0, a); g.translate(10 - (1 - a) * 14, yy + 14 + i * 32); g.fillStyle = "#2f9a5b"; rr(g, 0, -14, w, 28, 14); g.fill();
          g.strokeStyle = "#ffffff"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(11, 0); g.lineTo(16, 5); g.lineTo(24, -5); g.stroke(); g.fillStyle = "#ffffff"; g.fillText(d.s, 31, 1); g.restore(); }
        g.textAlign = "start"; g.textBaseline = "alphabetic";
      }
      function drawHud(g){
        var x = 10, yy = 10, list = ["board", "magnet", "boots", "dogs", "choco", "mult"];
        for(var i = 0; i < list.length; i++){
          var p = list[i]; if(pw[p] <= 0) continue;
          g.fillStyle = dark ? "rgba(20,24,44,.6)" : "rgba(255,255,255,.75)"; rr(g, x, yy, 100, 24, 12); g.fill();
          g.save(); g.translate(x + 14, yy + 12); icon(g, p, 10); g.restore();
          g.fillStyle = dark ? "rgba(255,255,255,.18)" : "rgba(0,0,0,.1)"; rr(g, x + 28, yy + 8, 62, 8, 4); g.fill();
          g.fillStyle = PW_C[p]; rr(g, x + 28, yy + 8, Math.max(4, 62 * pw[p] / dur(p)), 8, 4); g.fill();
          yy += 28;
        }
        if(ctx.state !== "intro") drawDone(g, Math.max(yy, 44));   // под копилкой, чтобы не наезжать на неё
      }
      function key(o){
        if(o.k === "tram" || o.k === "ramp") return o.a0 <= dist && dist <= o.a1 + 0.3 ? dist + 0.02 : (o.a1 < dist ? o.a1 : o.a0);
        if(o.base && o.a > dist) return key(o.base) - 0.001;
        return o.a;
      }

      function draw(g){
        lay();
        drawSky(g); drawAurora(g); drawFire(g); drawGround(g); drawFloor(g); drawGate(g); drawSides(g);
        drawOverhead(g, 6, ZMAX);
        var i;
        for(i = 0; i < objs.length; i++) objs[i].key = key(objs[i]);
        objs.sort(function(p, q){ return q.key - p.key; });
        var heroDone = false;
        for(i = 0; i < objs.length; i++){
          var o = objs[i];
          if(!heroDone && o.key < dist - 0.05){ drawHero(g); heroDone = true; }
          drawObj(g, o);
        }
        if(pw.dogs <= 0) for(i = 0; i < objs.length; i++) drawHint(g, objs[i]);
        if(!heroDone) drawHero(g);
        drawChaser(g);
        drawOverhead(g, ZN, 6); drawWeather(g);
        if(tilt > 0.05 && ctx.state === "play"){ g.strokeStyle = "rgba(255,255,255," + 0.5 * tilt + ")"; g.lineWidth = 2; g.beginPath(); for(i = 0; i < 14; i++){ var sq = (t * 1.6 + hsh(i)) % 1, an = (i / 14) * 6.283, r0 = Math.max(W, H) * (0.3 + sq * 0.45), r1 = r0 + 20 + sq * 40; g.moveTo(cx + Math.cos(an) * r0, hy + H * 0.15 + Math.sin(an) * r0); g.lineTo(cx + Math.cos(an) * r1, hy + H * 0.15 + Math.sin(an) * r1); } g.stroke(); }   // ветер на спуске
        var now = performance.now() / 1000;
        g.fillStyle = "rgba(255,255,255,.8)";
        for(i = 0; i < flakes.length; i++){ var f = flakes[i]; f.y += f.v * 0.016 * (1 + speed * 0.05); if(f.y > 1.02){ f.y = -0.02; f.x = Math.random(); }
          var fx = f.x * W + Math.sin(now + f.ph) * 8 + (f.x - 0.5) * f.y * 40; g.beginPath(); g.arc(fx, f.y * H, f.r, 0, 7); g.fill(); }
        for(i = 0; i < parts.length; i++){ var p = parts[i]; g.globalAlpha = Math.max(0, 1 - p.t / p.life); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s ? p.s * (0.7 + p.t / p.life * 0.6) : 2.5, 0, 7); g.fill(); }
        g.globalAlpha = 1;
        if(slow < 0.98){ var sa2 = (1 - slow) / 0.4, vg = g.createRadialGradient(cx, H * 0.55, Math.min(W, H) * 0.35, cx, H * 0.55, Math.max(W, H) * 0.7); vg.addColorStop(0, "rgba(255,170,80,0)"); vg.addColorStop(1, "rgba(190,95,30," + 0.5 * sa2 + ")"); g.fillStyle = vg; g.fillRect(0, 0, W, H); }   // тёплая рамка: время замедлено
        if(flash > 0){ g.fillStyle = "rgba(255,255,255," + flash * 0.9 + ")"; g.fillRect(0, 0, W, H); }
        if(!tipOn) drawSigns(g);
        g.textAlign = "center"; g.textBaseline = "middle";
        for(i = 0; i < pops.length; i++){ var P = pops[i], py = hy - 28 - P.t * 5, pf = 17; g.globalAlpha = Math.max(0, Math.min(1, (1.5 - P.t) / 0.4)); g.font = ctx.font(pf, 800);
          var pw2 = g.measureText(P.s).width + 26; while(pw2 > W - 16 && pf > 11){ g.font = ctx.font(--pf, 800); pw2 = g.measureText(P.s).width + 26; } g.fillStyle = "#ffd34d"; rr(g, P.x - pw2 / 2, py - 16, pw2, 32, 16); g.fill();
          g.fillStyle = "#5a3a00"; g.fillText(P.s, P.x, py + 1); }
        g.globalAlpha = 1;
        // подсказки по одной
        if(tipOn && !over){
          var s = ctx.t(TIPS[tip][0], TIPS[tip][1]), fs = Math.round(Math.max(15, Math.min(20, W * 0.045)));
          g.font = ctx.font(fs, 800); var tw = g.measureText(s).width + 32, a = Math.min(1, tipT * 4);
          while(tw > W - 20 && fs > 11){ fs--; g.font = ctx.font(fs, 800); tw = g.measureText(s).width + 28; }
          g.globalAlpha = a; g.fillStyle = dark ? "rgba(20,24,44,.8)" : "rgba(255,255,255,.9)"; rr(g, cx - tw / 2, H * 0.27, tw, fs + 22, (fs + 22) / 2); g.fill();
          g.fillStyle = C.accent; g.fillText(s, cx, H * 0.27 + (fs + 22) / 2 + 1); g.globalAlpha = 1;
        }
        if(!tipOn && !tut.length && tubeTipT > 0 && !over){
          var s2 = ctx.t("Двойное нажатие — тюбинг", "双击屏幕 — 使用雪圈"), fs2 = 17;
          g.font = ctx.font(fs2, 800); var tw2 = g.measureText(s2).width + 32;
          g.globalAlpha = Math.min(1, tubeTipT * 2); g.fillStyle = dark ? "rgba(20,24,44,.8)" : "rgba(255,255,255,.9)"; rr(g, cx - tw2 / 2, H * 0.27, tw2, fs2 + 22, (fs2 + 22) / 2); g.fill();
          g.fillStyle = C.accent; g.fillText(s2, cx, H * 0.27 + (fs2 + 22) / 2 + 1); g.globalAlpha = 1;
        }
        g.textAlign = "start"; g.textBaseline = "alphabetic";
        drawHud(g); if(ctx.state !== "intro") drawWallet(g); drawTubeBtn(g); drawCont(g);
      }

      // ---------- ввод
      function inR(p, b){ return b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
      function down(p){
        if(cont){ if(inR(p, contBtn)) doContinue(); else if(inR(p, noBtn)) finish(); sw = null; return; }
        if(tubeBtn && Math.hypot(p.x - tubeBtn.x, p.y - tubeBtn.y) < tubeBtn.r){ tryTube(); sw = null; return; }
        sw = { x: p.x, y: p.y, t: performance.now(), used: false };
      }
      function move(p){
        if(!sw || sw.used) return;
        var dx = p.x - sw.x, dy = p.y - sw.y, th = Math.max(24, Math.min(W, H) * 0.05);
        if(Math.abs(dx) < th && Math.abs(dy) < th) return;
        sw.used = true;
        act(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "l" : "r") : (dy < 0 ? "u" : "d"));
      }
      function up(p){
        // короткое нажатие без смахивания: двойное — включить тюбинг
        if(sw && !sw.used){ move(p); if(!sw.used && performance.now() - sw.t < 300){ var now = performance.now(); if(now - lastTap < 330){ lastTap = 0; tryTube(); } else lastTap = now; } }
        sw = null;
      }
      function keyDown(e){
        if(e.repeat) return;   // зажатая клавиша не перескакивает через дорожки
        var k = (e.key || "").toLowerCase(), m = { arrowleft: "l", a: "l", arrowright: "r", d: "r", arrowup: "u", w: "u", " ": "u", arrowdown: "d", s: "d", shift: "d" }[k];
        if(cont){ if(k === "enter" || k === " ") doContinue(); else if(k === "escape" || k === "n") finish(); e.preventDefault && e.preventDefault(); return; }
        if(k === "e" || k === "enter"){ tryTube(); e.preventDefault && e.preventDefault(); return; }
        if(!m) return; act(m); e.preventDefault && e.preventDefault();
      }

      // магазин — только на главной странице игры (рамка: game.shop)
      function buy(what){ var pr = what === "t" ? PRICE_T : PRICE_K; if(ctx.state !== "intro") return; bag = loadBag(); if(bag.m < pr) return; bag.m -= pr; bag[what]++; saveBag(); }
      function good(what, ic, ru, zh, pr){ return { name: function(){ return ctx.t(ru, zh); }, price: pr, have: function(){ return bag[what]; }, can: function(){ return bag.m >= pr; }, act: function(){ buy(what); }, icon: function(g, r){ icon(g, ic, r); } }; }
      function upg(p){ function lv(){ return bag.up[p] || 0; } return { name: function(){ return ctx.t(PW_NAME[p][0], PW_NAME[p][1]); }, info: function(){ return ctx.t(PW_INFO[p][0], PW_INFO[p][1]); }, max: PW[p] ? 3 : 0, lv: lv, sec: function(){ return PW[p] ? PW[p][lv()] : 0; }, next: function(){ return PW[p] ? PW[p][lv() + 1] : 0; }, price: function(){ return UP_PRICE[lv()]; }, can: function(){ return lv() < 3 && bag.m >= UP_PRICE[lv()]; },
        act: function(){ if(ctx.state !== "intro" || !PW[p]) return; bag = loadBag(); var c = UP_PRICE[lv()]; if(lv() >= 3 || bag.m < c) return; bag.m -= c; bag.up[p] = lv() + 1; saveBag(); }, icon: function(g, r){ icon(g, p, r * 0.92); } }; }
      var shop = { ups: ["magnet", "dogs", "choco", "boots", "mult", "board", "gift"].map(upg), money: function(){ return bag.m; }, coin: function(g, r){ icon(g, "mand", r); },
        items: [good("t", "board", "Тюбинг", "雪圈", PRICE_T), good("k", "key", "Ключ", "钥匙", PRICE_K)],
        skins: SKINS.map(function(q){ return { name: function(){ return ctx.t(q.ru, q.zh); }, price: PRICE_S, own: function(){ return q.id === "girl" || bag.own.indexOf(q.id) >= 0; }, on: function(){ return bag.cur === q.id; }, can: function(){ return bag.m >= PRICE_S; },
          act: function(){ if(ctx.state !== "intro") return; bag = loadBag(); if(q.id !== "girl" && bag.own.indexOf(q.id) < 0){ if(bag.m < PRICE_S) return; bag.m -= PRICE_S; bag.own.push(q.id); } bag.cur = q.id; saveBag(); },
          icon: function(g, r){ g.translate(0, r * 0.93); var u = r * 1.32; if(!S3(g, "k_" + q.id, 0, 0, u * 0.98)) advSticker(g, u * 0.62, u * 1.5, u * 0.62, u * 0.12, function(g){ drawSkin(g, q.id, u, { ph: 0.9, run: true, t: 0.2, accent: C.accent }); }); } }; }) };
      // картинка на главной: героиня в своём наряде бежит по вечерней улице
      function cover(g, w, h, tm){
        var i, hy = h * 0.42, cx = w / 2, sky = g.createLinearGradient(0, 0, 0, hy * 1.2); sky.addColorStop(0, "#26305c"); sky.addColorStop(1, "#d98a86"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
        for(i = 0; i < 12; i++){ var bx = i * w / 12, dm = Math.abs(i - 5.5) / 5.5, bh = h * (0.12 + dm * 0.34); g.fillStyle = i % 2 ? "#8b5a63" : "#a06c62"; g.fillRect(bx, hy - bh, w / 12 + 1, bh + 2);
          g.fillStyle = "#ffd98a"; for(var q = 0; q < 3; q++) if(hy - bh + 6 + q * 12 < hy - 8){ g.fillRect(bx + w / 48, hy - bh + 6 + q * 12, 4, 6); g.fillRect(bx + w / 20, hy - bh + 6 + q * 12, 4, 6); } }
        g.fillStyle = "#e6edf8"; g.fillRect(0, hy, w, h - hy);
        g.fillStyle = "#c3cfe4"; g.beginPath(); g.moveTo(cx - w * 0.07, hy); g.lineTo(cx + w * 0.07, hy); g.lineTo(cx + w * 0.36, h); g.lineTo(cx - w * 0.36, h); g.fill();
        g.strokeStyle = "#ffffff"; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - w * 0.023, hy); g.lineTo(cx - w * 0.12, h); g.moveTo(cx + w * 0.023, hy); g.lineTo(cx + w * 0.12, h); g.stroke();
        function ic(p, x, yy, r){ g.save(); g.translate(x, yy + Math.sin(tm * 2.5 + x) * 2.5); icon(g, p, r); g.restore(); }
        ic("dogs", w * 0.15, h * 0.62, h * 0.17); ic("choco", w * 0.85, h * 0.62, h * 0.16); ic("mand", w * 0.34, h * 0.7, h * 0.08); ic("mand", w * 0.66, h * 0.7, h * 0.08);
        g.save(); g.translate(cx, h * 0.95 - Math.abs(Math.sin(tm * 7)) * 3); var u = h * 0.56; if(!S3(g, "b_" + skinOf(bag.cur).id + f8(tm * 7, 8), 0, 0, u)) advSticker(g, u * 0.62, u * 1.5, u * 0.62, u * 0.12, function(g){ drawSkin(g, skinOf(bag.cur).id, u, { ph: tm * 7, run: true, t: tm, accent: C.accent }); }); g.restore();
        g.fillStyle = "rgba(255,255,255,.8)"; for(i = 0; i < 22; i++){ g.beginPath(); g.arc((i * 0.618 % 1) * w, ((i * 0.37 + tm * 0.06) % 1) * h, 1 + i % 3 * 0.5, 0, 7); g.fill(); }
      }
      var api = { cover: cover, reset: reset, step: step, draw: draw, down: down, move: move, up: up, key: keyDown, resize: lay, shop: shop, tasks: tasks, tasksDue: tasksDue, tasksNew: freshQuests, tasksLeft: tasksLeft, destroy: function(){ if(bagDirty) saveBag(); } };
      if(window.ADVG_DEBUG) window.ADVG_DEBUG.run = { st: function(){ return { t: t, dist: dist, y: y, floor: floorY, lane: lane, pw: pw, chase: chase, over: over, n: objs.length, objs: objs, cont: cont, bag: bag, tubeCD: tubeCD, contN: contN, freeKey: freeKey, speed: speed, px: px, vy: vy, sec: secK, zone: zoneAt(dist), zones: zones, gate: gate, wt: wt, qc: qc, setZones: function(z){ zones = z; gate = null; }, setWeather: function(k, a){ wt.k = wt.show = k; wt.a = a; wt.next = 60; }, setGate: function(o){ gate = o; }, setT: function(x){ t = x; speed = Math.min(22, 9 + t * 0.13); }, jumpY: function(v){ y = v; floorY = v; vy = 0; }, jumpTo: function(d){ dist = d; nextA = d + 20; prevA = d; zoneShown = Math.floor(d / ZL); objs = []; resv = []; hz = []; }, rows: rowN, empty: emptyN, mand: qc.mand || 0 }; }, pw: activate, act: act, stumble: stumble, tube: tryTube, cont: doContinue, finish: finish };
      return api;
    }
  };
})();
