/* Адвент-игра «Новогодний забег»: бег по вечерней заснеженной улице Петербурга, три дорожки с трамвайными рельсами.
   Смахивание влево/вправо — дорожка, вверх — прыжок, вниз — перекат (в воздухе — быстрый спуск). Стрелки, A/D/W/S, пробел.
   Короткое нажатие: левая/правая треть — шаг в сторону, середина — прыжок.
   Трамваи: стоящие (обойти или забежать на крышу по горке-трапу, по крышам — с вагона на вагон) и едущие навстречу (с фарами).
   Препятствия: низкие (барьер, санки) — прыгать, задел — споткнулся; растяжка — перекатиться под ней; снеговик и ёлочный базар — только обойти.
   Лоб в лоб — конец игры. Споткнулся — сзади догоняет дворник с метлой (~3 с); споткнулся ещё раз, пока он рядом, — пойман.
   Бонусы: тюбинг (спасает от одного удара), варежки-магнит, валенки (суперпрыжок), ракета (полёт над улицей), звезда ×2.
   Очки: дистанция × множитель + мандарины.
   Мир: X — дорожки (-1, 0, 1), Y — высота, z — расстояние вперёд от героини; всё в «ширинах дорожки», экран — перспективная проекция. */
(function(){
  window.ADVG = window.ADVG || {};
  var D0 = 3.2, ZMAX = 42, ROAD = 1.6, WALL = 2.45, ROOF = 3.7, BLEN = 9;
  var JV = 8.4, JV_SUPER = 12.6, GR = 27, ROLL = 0.62;
  var RH = 1.5, CAR = 6.5, GAP = 1.2, RAMP = 4.5, MR = 0.55, FLY = 2.7;
  var FACADES = ["#d9b36c", "#d99a8f", "#9cc5b0", "#a7bcd9", "#e3cfa2", "#c98f7a"];
  var BULBS = ["#ff6b6b", "#ffd166", "#6ec1ff", "#7ee08a", "#ff9ff3"];
  var H_STAND = 1.12, H_ROLL = 0.55;
  // низкие — прыгать (задел — споткнулся), высокая растяжка — перекат, сплошные — только обойти
  var KIND = { barrier: { p: "low", h: 0.42 }, sled: { p: "low", h: 0.7 }, garl: { p: "high" }, snowman: { p: "solid", h: 1.35 }, stall: { p: "solid", h: 1.4 } };
  var PW = { board: 30, magnet: 10, boots: 10, rocket: 6, mult: 15 };
  var PW_NAME = { board: ["Тюбинг", "雪圈"], magnet: ["Варежки-магнит", "磁力手套"], boots: ["Валенки-прыгуны", "弹跳毡靴"], rocket: ["Ракета!", "烟花火箭！"], mult: ["Очки ×2", "双倍得分"] };
  // кошелёк между забегами: мандарины, купленные ключи и тюбинги
  var BAGKEY = "advRunBag", TIPKEY = "advRunTip", LEARNKEY = "advRunLearn", GIFT_T = 15, PRICE_T = 500, PRICE_K = 1500, CONT_COST = [1, 2, 4, 8], TUBE_CD = 10;
  var TIPS = [["Смахните в сторону — сменить дорожку", "左右滑动 — 换跑道"], ["Смахните вверх — прыжок", "向上滑 — 跳跃"], ["Смахните вниз — перекат", "向下滑 — 翻滚"]];

  function hsh(i){ var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function hex(c){ var n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
  function mix(a, b, t){ var A = hex(a), B = hex(b); return "rgb(" + Math.round(A[0] + (B[0] - A[0]) * t) + "," + Math.round(A[1] + (B[1] - A[1]) * t) + "," + Math.round(A[2] + (B[2] - A[2]) * t) + ")"; }
  function rr(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function star(g, x, yy, R, r){ g.beginPath(); for(var i = 0; i < 10; i++){ var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; g.lineTo(x + Math.cos(a) * q, yy + Math.sin(a) * q); } g.closePath(); }

  ADVG.run = {
    title: { ru: "Новогодний забег", zh: "新年快跑" },
    keys: { ru: "Стрелки или WASD, пробел — прыжок, E — тюбинг.", zh: "方向键或 WASD，空格跳跃，E 使用雪圈。" },
    hint: { ru: "Смахивайте: в стороны — дорожка, вверх — прыжок, вниз — перекат. Забегайте по горкам на трамваи, собирайте мандарины — за них можно купить тюбинг и ключ. Двойное нажатие — тюбинг.",
            zh: "滑动屏幕：左右换道，上滑跳跃，下滑翻滚。从雪坡跑上电车车顶，收集橘子——可以用来买雪圈和钥匙。双击屏幕 — 使用雪圈。" },
    lives: 0, score: true,
    create: function(ctx){
      var C = ctx.col, dark = C.dark;
      var SKY_T = dark ? "#0d1430" : "#2f4a86", SKY_B = dark ? "#3b2f5e" : "#b89ac8", FOG = dark ? "#2e2850" : "#a593c0";
      var SNOW = dark ? "#b9c3d8" : "#eef2f8", SNOW2 = dark ? "#9eaac2" : "#d7dfeb", WALK = dark ? "#cdd5e6" : "#f7f9fc";
      var SHADE = dark ? "#2a2f55" : "#3a3f6a", RAIL = dark ? "rgba(70,78,105,.75)" : "rgba(120,130,155,.7)";
      var cx, hy, gy0, LW, W, H;
      var bag = loadBag(), freeKey = true, contN = 0, cont = null, tubeCD = 0, lastTap = 0, tubeTipT = 0, bagDirty = false, bagSaveT = 0, contBtn = null, noBtn = null, tubeBtn = null;
      function loadBag(){ var b = null; try{ b = JSON.parse(localStorage.getItem(BAGKEY) || "null"); }catch(e){}
        if(!b || typeof b !== "object") b = {}; var r = { m: Math.max(0, +b.m || 0), k: Math.max(0, +b.k || 0), t: Math.max(0, +b.t || 0), g: b.g ? 1 : 0, v: +b.v || 0 };
        if(r.v === 2){ r.m = r.m * 4; r.v = 3; try{ localStorage.setItem(BAGKEY, JSON.stringify(r)); }catch(e){} }   // v354 по ошибке делила запас на 4 — возвращаем
        if(!r.g){ r.g = 1; r.t += GIFT_T; try{ localStorage.setItem(BAGKEY, JSON.stringify(r)); }catch(e){} }   // стартовый подарок: 15 тюбингов, один раз
        return r; }
      function saveBag(){ bagDirty = false; try{ localStorage.setItem(BAGKEY, JSON.stringify(bag)); }catch(e){} }
      var camY = 0, px, lane, lastLane, y, vy, floorY, rollT, queuedRoll, dist, speed, t, inv, stumCool, chase, chX, over;
      var objs, resv, nextA, rowN, flakes, parts, pops, sw, pw, pts, mandPts, tip, tipT, tipDone, tipOn, learn, tutQ, tut, rampSeen;
      // обучение: что игрок уже умеет (биты: 0 — в сторону, 1 — прыжок, 2 — перекат, 3 — дворник, 4 — горка); хранится между партиями
      function loadLearn(){ try{ return +localStorage.getItem(LEARNKEY) || 0; }catch(e){ return 0; } }
      function learnBit(n){ if(learn & (1 << n)) return false; learn |= 1 << n; try{ localStorage.setItem(LEARNKEY, String(learn)); }catch(e){} return true; }

      function lay(){ W = ctx.W; H = ctx.H; cx = W / 2; gy0 = H * 0.87; hy = H * 0.33; LW = Math.min(Math.max(Math.min(W * 0.27, H * 0.19), W / 8.5), H * 0.24); }
      function K(z){ return D0 / (Math.max(z, -1.8) + D0); }
      function SX(X, z){ return cx + X * LW * K(z); }
      function SY(Y, z){ var k = K(z); return hy + ((gy0 - hy) + camY * LW) * k - Y * LW * k; }
      function quad(g, x1, y1, z1, x2, y2, z2, x3, y3, z3, x4, y4, z4){
        g.beginPath(); g.moveTo(SX(x1, z1), SY(y1, z1)); g.lineTo(SX(x2, z2), SY(y2, z2)); g.lineTo(SX(x3, z3), SY(y3, z3)); g.lineTo(SX(x4, z4), SY(y4, z4)); g.closePath();
      }

      function reset(){
        lay(); camY = 0; px = 0; lane = 0; lastLane = 0; y = 0; vy = 0; floorY = 0; rollT = 0; queuedRoll = false; dist = 0; speed = 9; t = 0; inv = 0; stumCool = 0; chase = 0; chX = 0; over = false;
        objs = []; resv = []; nextA = 34; rowN = 0; parts = []; pops = []; sw = null; pts = 0; mandPts = 0;
        pw = { board: 0, magnet: 0, boots: 0, rocket: 0, mult: 0 }; tip = 0; tipT = 0; tipDone = false; tipOn = false; learn = loadLearn(); tut = []; rampSeen = false;
        tutQ = [0, 1, 2].filter(function(n){ return !(learn & (1 << n)); });   // первые ряды — учебные, только для ещё не освоенных жестов
        bag = loadBag(); freeKey = true; contN = 0; cont = null; tubeCD = 0; lastTap = 0; bagDirty = false; bagSaveT = 0;
        var seen = false; try{ seen = !!localStorage.getItem(TIPKEY); }catch(e){}
        tubeTipT = !seen && bag.t > 0 ? 4 : 0;
        if(!flakes){ flakes = []; for(var i = 0; i < 60; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2, v: 0.05 + Math.random() * 0.08, ph: Math.random() * 6 }); }
      }

      // ---------- генератор
      function laneRes(l, a0, a1){ for(var i = 0; i < resv.length; i++){ var r = resv[i]; if(r.l === l && r.to > a0 && r.from < a1) return r; } return null; }
      function nonpassAhead(a){ var n = 0; for(var l = 0; l < 3; l++){ for(var i = 0; i < resv.length; i++){ var r = resv[i]; if(r.l === l && !r.pass && r.to > a - 3 && r.from < a + 22){ n++; break; } } } return n; }
      function pick(ws){ var s = 0, k; for(k in ws) s += ws[k]; var r = Math.random() * s; for(k in ws){ r -= ws[k]; if(r <= 0) return k; } return k; }
      function mand(l, a, yy, base){ objs.push({ k: "mand", lane: l, lx: l, a: a, y: yy, base: base || null }); }
      function addTram(l, a, ramp){
        var cars = 1 + Math.floor(Math.random() * Math.min(3, 1 + t / 30)), len = cars * CAR + (cars - 1) * GAP;
        var T = { k: "tram", lane: l, a0: a, a1: a + len, cars: cars, mov: false, prevRel: -1 };
        objs.push(T);
        var R = null; if(ramp){ R = { k: "ramp", lane: l, a0: a - RAMP, a1: a }; objs.push(R); }
        resv.push({ l: l, from: a - RAMP - 2, to: a + len + 2, pass: !!ramp });
        if(ramp && Math.random() < 0.8){
          for(var s = a - RAMP + 0.6; s < a; s += 1.5) mand(l, s, (s - (a - RAMP)) / RAMP * RH + 0.35, R);
          for(s = a + 0.8; s < a + len - 0.6; s += 1.5) mand(l, s, RH + 0.35, T);
        }
        return T;
      }
      function addMoving(l, a){
        var cars = Math.random() < 0.5 ? 1 : 2, len = cars * CAR + (cars - 1) * GAP;
        var T = { k: "tram", lane: l, meet: a, a0: 0, a1: 0, cars: cars, mov: true, len: len, prevRel: -1 };
        T.a0 = a + (a - dist) * MR; T.a1 = T.a0 + len; objs.push(T);
        resv.push({ l: l, from: a - 4, to: a + ZMAX * MR + len + 6, pass: false });
      }
      function makeRow(a){
        if(tutQ.length){   // учебный ряд: снеговик посередине — уйти в сторону; барьер во всю ширину — прыгнуть; растяжка во всю ширину — перекатиться
          rowN++; var gq = tutQ.shift();
          if(gq === 0) objs.push({ k: "snowman", lane: 0, a: a, y: 0 });
          else for(var q = -1; q <= 1; q++) objs.push({ k: gq === 1 ? "barrier" : "garl", lane: q, a: a, y: 0 });
          tut.push({ g: gq, a: a, done: false }); return;
        }
        rowN++;
        var lanes = [-1, 0, 1], cont = [null, null, null], free = [], pass = [false, false, false];
        for(var i = 0; i < 3; i++){ var r = laneRes(lanes[i], a - 3, a + 3); if(r){ cont[i] = "res"; pass[i] = r.pass; } else free.push(i); }
        free.sort(function(){ return Math.random() - 0.5; });
        if(free.length === 3 && t > 25 && Math.random() < 0.1){ var full = Math.random() < 0.5 ? "garl" : "barrier"; cont = [full, full, full]; }
        else {
          var nMax = t < 10 ? 1 : t < 35 ? 2 : 3, n = Math.min(free.length, 1 + Math.floor(Math.random() * nMax)), np = nonpassAhead(a);
          for(i = 0; i < n; i++){
            var ws = { low: 2, solid: 2, empty: 1.2 };
            if(t > 6) ws.high = 1.5;
            if(t > 5) ws.tramR = 2.2, ws.tram = 1;
            if(t > 18) ws.moving = 1.1;
            var k = t < 8 ? (Math.random() < 0.7 ? "low" : "empty") : pick(ws);   // начало — только низкие барьеры: учимся
            if((k === "solid" || k === "tram" || k === "moving") && np >= 2) k = Math.random() < 0.5 ? "low" : (t > 6 ? "high" : "low");
            if(k === "solid" || k === "tram" || k === "moving") np++;
            cont[free[i]] = k === "empty" ? null : k;
          }
        }
        var ok = false; for(i = 0; i < 3; i++){ var c = cont[i]; if(c === null || c === "low" || c === "high" || c === "tramR" || c === "barrier" || c === "garl" || (c === "res" && pass[i])) ok = true; }
        if(!ok){ for(i = 0; i < 3; i++) if(cont[i] !== "res"){ cont[i] = null; ok = true; break; } }
        var safe = [];
        for(i = 0; i < 3; i++){
          var l = lanes[i]; c = cont[i];
          if(c === "res"){ if(pass[i]) safe.push(i); continue; }
          if(c === "low") c = Math.random() < 0.55 ? "barrier" : "sled";
          if(c === "high") c = "garl";
          if(c === "solid") c = Math.random() < 0.55 ? "snowman" : "stall";
          if(c === "tramR" || c === "tram"){ addTram(l, a, c === "tramR"); if(c === "tramR") safe.push(i); continue; }
          if(c === "moving"){ addMoving(l, a); continue; }
          if(c) objs.push({ k: c, lane: l, a: a, y: 0 });
          if(!c || KIND[c].p !== "solid") safe.push(i);
          // мандарины по дорожке: дугой над низким, низом под растяжкой
          if(Math.random() < 0.55 && (!c || KIND[c].p !== "solid")){
            var from = a - Math.min(14, 4 + speed * 0.7), to = c ? a + 3 : a - 2;
            for(var s = from; s <= to; s += 1.5){
              if(laneRes(l, s - 0.6, s + 0.6) && !(s > a - 3)) continue;
              var yy = 0.32; if(c && KIND[c].p === "low"){ var d = (s - a) / 3; yy = 0.32 + Math.max(0, 1 - d * d) * (KIND[c].h + 0.55); }
              mand(l, s, yy);
            }
          }
        }
        // бонус — раз в несколько рядов, на свободной дорожке
        if(rowN % 8 === 4){
          var cand = []; for(i = 0; i < 3; i++) if(cont[i] === null && !laneRes(lanes[i], a - 5, a - 2)) cand.push(i);
          if(cand.length){ var pk = pick({ board: 1.6, magnet: 2.5, boots: 2, rocket: 1.5, mult: 2, gift: 1.6 }); objs.push({ k: "item", p: pk, lane: lanes[cand[Math.floor(Math.random() * cand.length)]], lx: 0, a: a - 3.5, y: 0.45 }); objs[objs.length - 1].lx = objs[objs.length - 1].lane; }
        }
      }

      // ---------- управление
      function tipAct(n){ learnBit(n); for(var i = 0; i < tut.length; i++) if(tut[i].g === n) tut[i].done = true; }
      function moveLane(d){ var nl = Math.max(-1, Math.min(1, lane + d)); if(nl !== lane){ lastLane = lane; lane = nl; } tipAct(0); }
      function grounded(){ return pw.rocket <= 0 && y <= floorY + 0.02 && vy <= 0; }
      function jump(){ if(grounded()){ vy = pw.boots > 0 ? JV_SUPER : JV; rollT = 0; queuedRoll = false; } tipAct(1); }
      function roll(){ if(pw.rocket > 0) return; if(!grounded()){ vy = Math.min(vy, -14); queuedRoll = true; } else rollT = ROLL; tipAct(2); }
      function act(dir){ if(over || cont) return; if(dir === "l") moveLane(-1); else if(dir === "r") moveLane(1); else if(dir === "u") jump(); else roll(); }

      function burst(x, yy, c, n){ for(var i = 0; i < n && parts.length < 80; i++){ var an = Math.random() * 6.283, v = 40 + Math.random() * 120; parts.push({ x: x, y: yy, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 40, t: 0, life: 0.4 + Math.random() * 0.3, c: c }); } }
      function pop(s){ pops.push({ x: cx, y: H * 0.3 + pops.length * 30, s: s, t: 0 }); }
      function crash(o){
        if(inv > 0) { if(o) o.ghost = true; return; }
        if(pw.board > 0){ breakTube(); return; }
        ctx.shake(); if(navigator.vibrate) try{ navigator.vibrate([60, 40, 90]); }catch(e){}
        die();
      }
      function stumble(){
        if(inv > 0 || stumCool > 0) return;
        if(pw.board > 0){ breakTube(); return; }
        stumCool = 0.7; ctx.shake(); if(navigator.vibrate) try{ navigator.vibrate(40); }catch(e){}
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
        bag.t--; saveBag(); pw.board = PW.board; pop(ctx.t(PW_NAME.board[0], PW_NAME.board[1]));
        if(tubeTipT > 0){ tubeTipT = 0; try{ localStorage.setItem(TIPKEY, "1"); }catch(e){} }
      }
      function activate(p){
        if(p === "gift"){
          if(Math.random() < 0.25){ bag.t++; saveBag(); pop(ctx.t("Подарок: тюбинг в запас", "礼物：雪圈一个")); }
          else { var n = 10 + Math.floor(Math.random() * 21); bag.m += n; mandPts += n * 3; saveBag(); pop(ctx.t("Подарок: " + n + " мандаринов", "礼物：" + n + "个橘子")); }
          return;
        }
        if(p === "board" && (pw.board > 0 || tubeCD > 0)){ bag.t++; saveBag(); pop(ctx.t("Тюбинг в запас", "雪圈 +1")); return; }
        pw[p] = PW[p]; pop(ctx.t(PW_NAME[p][0], PW_NAME[p][1]));
        if(p === "rocket"){
          vy = 0; rollT = 0;
          var l = lane, s = dist + 9, end = dist + speed * (PW.rocket - 0.6);
          for(; s < end; s += 1.6){ if(Math.random() < 0.12) l = Math.max(-1, Math.min(1, l + (Math.random() < 0.5 ? -1 : 1))); mand(l, s, FLY + 0.15); }
        }
      }

      function step(dt){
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
        t += dt;
        speed = Math.min(22, 9 + t * 0.13);
        var dd = speed * dt; dist += dd;
        pts += dd * 0.6 * (pw.mult > 0 ? 2 : 1);
        for(var p in pw) if(pw[p] > 0 && p !== "board"){ pw[p] -= dt; if(pw[p] <= 0){ pw[p] = 0; if(p === "rocket") inv = Math.max(inv, 1.2); } }
        if(pw.board > 0){ pw.board -= dt; if(pw.board <= 0){ pw.board = 0; tubeCD = TUBE_CD; } }
        if(inv > 0) inv -= dt; if(stumCool > 0) stumCool -= dt; if(chase > 0) chase -= dt;
        px += (lane - px) * Math.min(1, dt * 15);
        chX += (px - chX) * Math.min(1, dt * 5);
        if(rollT > 0) rollT -= dt;
        var i, o, z;
        // едущие трамваи
        for(i = 0; i < objs.length; i++){ o = objs[i]; if(o.k === "tram" && o.mov){ o.a0 = o.meet + (o.meet - dist) * MR; o.a1 = o.a0 + o.len; } }
        // пол под ногами: горки и крыши; столкновения с трамваями
        var floor = 0;
        if(pw.rocket > 0){ y += (FLY - y) * Math.min(1, dt * 4); vy = 0; }
        else {
          for(i = 0; i < objs.length; i++){
            o = objs[i]; if(o.k !== "tram" && o.k !== "ramp") continue;
            var ov = Math.abs(px - o.lane) < 0.5, along = dist >= o.a0 - 0.05 && dist <= o.a1, rel = dist - o.a0;
            if(o.k === "ramp"){ if(ov && along) floor = Math.max(floor, Math.max(0, rel) / RAMP * RH); continue; }
            if(ov && along && !o.ghost){
              if(y >= RH - 0.12) floor = Math.max(floor, RH);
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
          } else { y = floor; vy = 0; }
        }
        floorY = floor;
        camY += ((pw.rocket > 0 ? FLY : floor) * 0.75 - camY) * Math.min(1, dt * 3);
        // точечные препятствия — проверка в момент, когда героиня до них добегает
        var hh = rollT > 0 ? H_ROLL : H_STAND;
        for(i = objs.length - 1; i >= 0; i--){
          o = objs[i]; z = (o.a != null ? o.a : o.a1) - dist;
          if(KIND[o.k] && !o.done && z <= 0.15){
            o.done = true;
            if(Math.abs(px - o.lane) < 0.5 && inv <= 0 && pw.rocket <= 0){
              var kd = KIND[o.k];
              if(kd.p === "low" && y < kd.h){ o.hit = 0.01; stumble(); }
              else if(kd.p === "high" && y + hh > 0.78 && y < 1.4){ o.hit = 0.01; crash(o); }
              else if(kd.p === "solid" && y < kd.h - 0.05){ o.hit = 0.01; crash(o); }
              if(over || cont) return;
            }
          }
          if(o.hit) o.hit += dt;
          // мандарины и бонусы
          if((o.k === "mand" || o.k === "item") && !o.taken){
            if(pw.magnet > 0 && o.k === "mand" && z < 9 && z > -0.5) o.mag = true;
            if(o.mag){ var kk = Math.min(1, dt * 9); o.lx += (px - o.lx) * kk; o.y += (y + 0.55 - o.y) * kk; o.a -= (o.a - dist) * Math.min(1, dt * 6); z = o.a - dist; }
            if(z < 0.5 && z > -0.4 && Math.abs(o.lx - px) < 0.55 && o.y >= y - 0.25 && o.y <= y + hh + 0.2){
              o.taken = true; var bx = SX(px, 0), by = SY(o.y, 0);
              if(o.k === "item"){ activate(o.p); burst(bx, by, C.accent, 16); }
              else { mandPts += 3; bag.m++; bagDirty = true; burst(bx, by, "#ffb340", 5); }
            }
          }
          if((o.a1 != null ? o.a1 : o.a) - dist < -3 || o.taken) objs.splice(i, 1);
        }
        for(i = resv.length - 1; i >= 0; i--) if(resv[i].to < dist - 5) resv.splice(i, 1);
        while(nextA < dist + ZMAX){ makeRow(nextA); nextA += speed * Math.max(0.72, 1.45 - t * 0.011) + Math.random() * 3; }
        for(i = parts.length - 1; i >= 0; i--){ var q = parts[i]; q.t += dt; q.vy += (q.g === 0 ? 0 : 300) * dt; if(q.g === 0){ q.vx *= 0.96; q.vy *= 0.96; } q.x += q.vx * dt; q.y += q.vy * dt; if(q.t > q.life) parts.splice(i, 1); }
        for(i = pops.length - 1; i >= 0; i--){ pops[i].t += dt; if(pops[i].t > 1.5) pops.splice(i, 1); }
        if(pw.rocket > 0 && parts.length < 70){ var hx = SX(px, 0), hy2 = SY(y + 0.35, 0); parts.push({ x: hx + (Math.random() - 0.5) * 8, y: hy2, vx: (Math.random() - 0.5) * 40, vy: 120 + Math.random() * 80, t: 0, life: 0.35, c: Math.random() < 0.5 ? "#ffd34d" : "#ff8a3d" }); }
        ctx.score(Math.floor(pts + mandPts));
      }

      // ---------- окружение
      function drawSky(g){
        g.fillStyle = FOG; g.fillRect(0, 0, W, H);
        var gr = g.createLinearGradient(0, 0, 0, hy + 10); gr.addColorStop(0, SKY_T); gr.addColorStop(1, SKY_B);
        g.fillStyle = gr; g.fillRect(0, 0, W, hy + 2);
        g.fillStyle = "rgba(255,255,255,.7)";
        for(var i = 0; i < 18; i++){ var sx = hsh(i) * W, sy = hsh(i + 50) * hy * 0.7, tw = 0.5 + 0.5 * Math.sin(t * 2 + i); g.globalAlpha = 0.3 + 0.5 * tw; g.fillRect(sx, sy, 1.6, 1.6); }
        g.globalAlpha = 1;
        var bw = LW * 0.5, base = hy + 1;
        g.fillStyle = mix(FOG, SHADE, 0.35);
        for(var b = -6; b <= 6; b++){ var h2 = LW * (0.12 + hsh(b + 9) * 0.12); g.fillRect(cx + b * bw * 0.5 - bw * 0.25, base - h2, bw * 0.5 + 1, h2); }
        var sh = LW * 0.9, sp = LW * 0.02;
        g.fillStyle = mix(FOG, SHADE, 0.2); g.fillRect(cx - LW * 0.16, base - LW * 0.26, LW * 0.32, LW * 0.26);
        g.fillStyle = "#e9c25a"; g.fillRect(cx - LW * 0.06, base - LW * 0.4, LW * 0.12, LW * 0.15);
        g.beginPath(); g.moveTo(cx - sp * 1.6, base - LW * 0.4); g.lineTo(cx, base - sh); g.lineTo(cx + sp * 1.6, base - LW * 0.4); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,215,110,.25)"; g.beginPath(); g.arc(cx, base - sh, LW * 0.05 + Math.sin(t * 3), 0, 7); g.fill();
        g.fillStyle = FOG; g.fillRect(0, base - 1, W, SY(0, ZMAX) - base + 3);
      }
      function fogA(z){ return Math.max(0, Math.min(1, (z - ZMAX * 0.55) / (ZMAX * 0.45))); }
      function drawGround(g){
        var zn = -1.8, zf = ZMAX;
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
        for(var z = -off - 1.6; z < 24; z += 1.6){ var za = Math.max(z, -1.8), z2 = z + 0.35; if(z2 <= za) continue;
          for(var l = -1; l <= 1; l++){ quad(g, l - 0.32, 0, za, l + 0.32, 0, za, l + 0.32, 0, z2, l - 0.32, 0, z2); g.fill(); } }
        g.strokeStyle = RAIL; g.lineWidth = 1.5;
        g.beginPath();
        for(l = -1; l <= 1; l++){ [-0.22, 0.22].forEach(function(o){ g.moveTo(SX(l + o, zn), SY(0, zn)); g.lineTo(SX(l + o, zf), SY(0, zf)); }); }
        g.stroke();
      }
      function drawSide(g, s){
        var X = s * WALL, i0 = Math.floor((dist - 1.8) / BLEN), i1 = Math.floor((dist + ZMAX) / BLEN);
        for(var i = i1; i >= i0; i--){
          var a0 = Math.max(i * BLEN, dist - 1.8), a1 = Math.min(i * BLEN + BLEN, dist + ZMAX), z0 = a0 - dist, z1 = a1 - dist;
          if(z1 <= z0) continue;
          var hroof = ROOF - (i % 3 === 0 ? 0.35 : 0) + hsh(i * 3 + s) * 0.3, ci = Math.floor(hsh(i * 7 + (s > 0 ? 1 : 0)) * FACADES.length);
          var fa = fogA((z0 + z1) / 2);
          g.fillStyle = mix(FACADES[ci], fa > 0 ? FOG : SHADE, fa > 0 ? 0.4 + fa * 0.5 : (dark ? 0.55 : 0.4));
          quad(g, X, 0, z0, X, 0, z1, X, hroof, z1, X, hroof, z0); g.fill();
          g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 1;
          g.beginPath(); g.moveTo(SX(X, z0), SY(hroof - 0.12, z0)); g.lineTo(SX(X, z1), SY(hroof - 0.12, z1)); g.moveTo(SX(X, z0), SY(1.15, z0)); g.lineTo(SX(X, z1), SY(1.15, z1)); g.stroke();
          for(var w = 0; w < 3; w++){
            var wa = i * BLEN + 1.4 + w * 2.8, wz0 = wa - dist, wz1 = wz0 + 1.3;
            if(wz0 < -1.8 || wz1 > ZMAX) continue;
            for(var f = 0; f < 2; f++){
              var lit = hsh(i * 13 + w * 5 + f * 3 + s * 77) < 0.62, y0 = f ? 2.35 : 1.35, y1 = f ? Math.min(hroof - 0.35, 3.15) : 2.0;
              g.fillStyle = lit ? (fa > 0.5 ? mix("#ffd47a", FOG, fa - 0.3) : "#ffd47a") : (dark ? "#262b4c" : "#3e4570");
              quad(g, X, y0, wz0, X, y0, wz1, X, y1, wz1, X, y1, wz0); g.fill();
            }
            if(hsh(i * 5 + w + s * 31) < 0.35 && wz0 > -1.7){ g.fillStyle = "rgba(255,212,122,.75)"; quad(g, X, 0.2, wz0, X, 0.2, wz1, X, 0.95, wz1, X, 0.95, wz0); g.fill(); }
          }
          if(z0 < 26){
            for(var b = Math.ceil(a0 / 0.8) * 0.8; b < a1 && b - dist < 26; b += 0.8){
              var bz = b - dist, k = K(bz), sag = 0.12 * Math.sin((b % 4) / 4 * Math.PI);
              var bi = Math.round(b / 0.8), on = (Math.floor(t * 3) + bi) % 3 !== 0;
              g.fillStyle = BULBS[bi % BULBS.length]; g.globalAlpha = on ? 1 : 0.35;
              g.beginPath(); g.arc(SX(X - s * 0.02, bz), SY(3.0 - sag, bz), Math.max(1, LW * k * 0.045), 0, 7); g.fill();
            }
            g.globalAlpha = 1;
          }
        }
      }
      function drawOverhead(g, zFrom, zTo){
        var first = Math.ceil((dist + zFrom) / 18), last = Math.floor((dist + zTo) / 18);
        for(var i = last; i >= first; i--){
          var z = i * 18 - dist; if(z < -1.2 || z > ZMAX) continue;
          var k = K(z), fa = fogA(z);
          g.globalAlpha = 1 - fa * 0.8;
          [-1, 1].forEach(function(s){
            var X = s * 1.95; g.strokeStyle = dark ? "#1c2038" : "#2e3354"; g.lineWidth = Math.max(1, LW * k * 0.06);
            g.beginPath(); g.moveTo(SX(X, z), SY(0, z)); g.lineTo(SX(X, z), SY(2.6, z)); g.lineTo(SX(X - s * 0.25, z), SY(2.75, z)); g.stroke();
            g.fillStyle = "rgba(255,220,140,.22)"; g.beginPath(); g.arc(SX(X - s * 0.25, z), SY(2.62, z), LW * k * 0.32, 0, 7); g.fill();
            g.fillStyle = "#fff1c4"; g.beginPath(); g.arc(SX(X - s * 0.25, z), SY(2.66, z), Math.max(1.2, LW * k * 0.08), 0, 7); g.fill();
          });
          var n = 14;
          g.strokeStyle = "rgba(40,40,60,.5)"; g.lineWidth = 1; g.beginPath();
          for(var j = 0; j <= n; j++){ var X2 = -WALL + j / n * WALL * 2, sg = 3.75 - 0.45 * Math.sin(j / n * Math.PI); if(j) g.lineTo(SX(X2, z), SY(sg, z)); else g.moveTo(SX(X2, z), SY(sg, z)); }
          g.stroke();
          for(j = 1; j < n; j++){ var X3 = -WALL + j / n * WALL * 2, sg2 = 3.75 - 0.45 * Math.sin(j / n * Math.PI), on = (Math.floor(t * 2.5) + j) % 2;
            g.fillStyle = BULBS[(j + i) % BULBS.length]; g.globalAlpha = (on ? 1 : 0.45) * (1 - fa * 0.8);
            g.beginPath(); g.arc(SX(X3, z), SY(sg2 - 0.06, z), Math.max(1, LW * k * 0.05), 0, 7); g.fill(); }
          g.globalAlpha = 1 - fa * 0.8;
          g.fillStyle = "#ffd34d"; star(g, SX(0, z), SY(3.2, z), LW * k * 0.22, LW * k * 0.09); g.fill();
          g.globalAlpha = 1;
        }
      }

      // ---------- трамвай: вагоны от дальнего к ближнему; бок виден у крайних дорожек
      function drawTram(g, T){
        var X0 = T.lane - 0.43, X1 = T.lane + 0.43, side = T.lane < 0 ? X1 : T.lane > 0 ? X0 : null;
        var RED = T.mov ? "#c8323a" : "#b8323c", CREAM = "#f1e6cf", ROOFC = dark ? "#7f8698" : "#a3a9b6";
        for(var c = T.cars - 1; c >= 0; c--){
          var c0 = T.a0 + c * (CAR + GAP), c1 = c0 + CAR, z0 = Math.max(c0 - dist, -1.6), z1 = c1 - dist;
          if(z1 < -1.6 || z0 > ZMAX) continue; z1 = Math.min(z1, ZMAX);
          var fa = fogA(z0); g.globalAlpha = (1 - fa) * (T.ghost ? 0.45 : 1);
          if(side !== null){
            g.fillStyle = RED; quad(g, side, 0.12, z0, side, 0.12, z1, side, 0.7, z1, side, 0.7, z0); g.fill();
            g.fillStyle = CREAM; quad(g, side, 0.7, z0, side, 0.7, z1, side, RH, z1, side, RH, z0); g.fill();
            for(var w = c0 + 0.5; w < c1 - 1; w += 1.25){ var wz = w - dist; if(wz < -1.6 || wz + 0.9 > ZMAX) continue;
              g.fillStyle = "#ffd98a"; quad(g, side, 0.85, wz, side, 0.85, wz + 0.9, side, 1.3, wz + 0.9, side, 1.3, wz); g.fill(); }
            g.fillStyle = "#2b2f45"; quad(g, side, 0, z0, side, 0, z1, side, 0.12, z1, side, 0.12, z0); g.fill();
          }
          g.fillStyle = ROOFC; quad(g, X0, RH, z0, X1, RH, z0, X1, RH, z1, X0, RH, z1); g.fill();
          g.strokeStyle = "rgba(0,0,0,.15)"; g.lineWidth = 1; g.beginPath();
          g.moveTo(SX(T.lane, z0), SY(RH, z0)); g.lineTo(SX(T.lane, z1), SY(RH, z1)); g.stroke();
          if(c === 0){   // токоприёмник на первом вагоне
            var pz = Math.max(c0 + 2 - dist, -1.5); g.strokeStyle = dark ? "#1c2038" : "#3a3f5a"; g.lineWidth = Math.max(1, LW * K(pz) * 0.03);
            g.beginPath(); g.moveTo(SX(T.lane - 0.2, pz), SY(RH, pz)); g.lineTo(SX(T.lane, pz + 0.6), SY(RH + 0.5, pz + 0.6)); g.lineTo(SX(T.lane + 0.2, pz), SY(RH, pz)); g.stroke();
          }
          if(c0 - dist > -1.6){   // торец
            var zf = c0 - dist, k = K(zf), u = LW * k, fx0 = SX(X0, zf), fx1 = SX(X1, zf), fy0 = SY(0, zf), fy1 = SY(RH, zf), fw = fx1 - fx0, fh = fy0 - fy1;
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
            }
          }
          if(c > 0){ var gz = c0 - GAP - dist; if(gz > -1.5){ g.fillStyle = "#2b2f45"; quad(g, T.lane - 0.08, 0.4, gz, T.lane + 0.08, 0.4, gz, T.lane + 0.08, 0.4, gz + GAP, T.lane - 0.08, 0.4, gz + GAP); g.fill(); } }
        }
        // свет фар на снегу
        if(T.mov){ var zz = T.a0 - dist; if(zz > 0 && zz < ZMAX){ g.globalAlpha = 0.22 * (1 - fogA(zz)); g.fillStyle = "#fff2b0"; quad(g, X0, 0, zz, X1, 0, zz, X1 + 0.15, 0, Math.max(zz - 6, -1.5), X0 - 0.15, 0, Math.max(zz - 6, -1.5)); g.fill(); } }
        g.globalAlpha = 1;
      }
      // горка-трап: деревянный настил со снегом
      function drawRamp(g, R){
        var X0 = R.lane - 0.43, X1 = R.lane + 0.43, z0 = R.a0 - dist, z1 = R.a1 - dist, side = R.lane < 0 ? X1 : R.lane > 0 ? X0 : null;
        if(z1 < -1.6 || z0 > ZMAX) return;
        var zs = Math.max(z0, -1.6), ys = (zs - z0) / RAMP * RH;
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
        g.save(); g.lineJoin = "round"; g.lineCap = "round";
        if(p === "board"){
          g.strokeStyle = C.accent; g.lineWidth = r * 0.42; g.beginPath(); g.ellipse(0, 0, r * 0.72, r * 0.5, 0, 0, 7); g.stroke();
          g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = r * 0.12; g.beginPath(); g.ellipse(0, 0, r * 0.72, r * 0.5, 0, 3.6, 4.8); g.stroke();
        } else if(p === "magnet"){
          [-1, 1].forEach(function(s){ g.save(); g.translate(s * r * 0.36, 0); g.rotate(s * 0.25);
            g.fillStyle = s < 0 ? "#e5484d" : C.accent; rr(g, -r * 0.3, -r * 0.55, r * 0.6, r * 0.95, r * 0.28); g.fill();
            g.beginPath(); g.ellipse(-s * r * 0.33, -r * 0.05, r * 0.14, r * 0.24, s * 0.5, 0, 7); g.fill();
            g.fillStyle = "#ffffff"; g.fillRect(-r * 0.32, r * 0.3, r * 0.64, r * 0.2); g.restore(); });
        } else if(p === "boots"){
          g.fillStyle = "#8d8f9c"; g.beginPath(); g.moveTo(-r * 0.4, -r * 0.7); g.lineTo(r * 0.1, -r * 0.7); g.lineTo(r * 0.12, r * 0.15); g.lineTo(r * 0.6, r * 0.2); g.quadraticCurveTo(r * 0.75, r * 0.55, r * 0.45, r * 0.6); g.lineTo(-r * 0.4, r * 0.6); g.closePath(); g.fill();
          g.fillStyle = "#e5484d"; g.fillRect(-r * 0.4, -r * 0.45, r * 0.5, r * 0.12);
          g.strokeStyle = "#ffd34d"; g.lineWidth = r * 0.14; g.beginPath(); g.moveTo(r * 0.55, -r * 0.2); g.lineTo(r * 0.55, -r * 0.75); g.moveTo(r * 0.38, -r * 0.55); g.lineTo(r * 0.55, -r * 0.75); g.lineTo(r * 0.72, -r * 0.55); g.stroke();
        } else if(p === "rocket"){
          g.rotate(0.5);
          g.fillStyle = "#e5484d"; rr(g, -r * 0.22, -r * 0.45, r * 0.44, r * 0.95, r * 0.08); g.fill();
          g.fillStyle = "#ffd34d"; g.fillRect(-r * 0.22, -r * 0.15, r * 0.44, r * 0.12); g.fillRect(-r * 0.22, r * 0.15, r * 0.44, r * 0.12);
          g.beginPath(); g.moveTo(-r * 0.22, -r * 0.45); g.lineTo(0, -r * 0.82); g.lineTo(r * 0.22, -r * 0.45); g.closePath(); g.fill();
          g.fillStyle = "#ff8a3d"; g.beginPath(); g.moveTo(-r * 0.15, r * 0.52); g.lineTo(0, r * 0.9); g.lineTo(r * 0.15, r * 0.52); g.closePath(); g.fill();
        } else if(p === "gift"){
          g.fillStyle = C.accent; g.fillRect(-r * 0.6, -r * 0.35, r * 1.2, r * 0.95);
          g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(r * 0.15, -r * 0.35, r * 0.45, r * 0.95);
          g.fillStyle = "#ffd34d"; g.fillRect(-r * 0.12, -r * 0.35, r * 0.24, r * 0.95); g.fillRect(-r * 0.7, -r * 0.5, r * 1.4, r * 0.25);
          g.strokeStyle = "#ffd34d"; g.lineWidth = r * 0.16; g.beginPath(); g.ellipse(-r * 0.25, -r * 0.68, r * 0.22, r * 0.14, -0.5, 0, 7); g.ellipse(r * 0.25, -r * 0.68, r * 0.22, r * 0.14, 0.5, 0, 7); g.stroke();
        } else if(p === "key"){
          g.strokeStyle = "#e0a81a"; g.lineWidth = r * 0.22; g.beginPath(); g.arc(-r * 0.4, 0, r * 0.32, 0, 7); g.stroke();
          g.beginPath(); g.moveTo(-r * 0.08, 0); g.lineTo(r * 0.8, 0); g.moveTo(r * 0.55, 0); g.lineTo(r * 0.55, r * 0.32); g.moveTo(r * 0.78, 0); g.lineTo(r * 0.78, r * 0.26); g.stroke();
        } else if(p === "mand"){
          g.fillStyle = "#f59a23"; g.beginPath(); g.arc(0, r * 0.08, r * 0.78, 0, 7); g.fill();
          g.fillStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.ellipse(-r * 0.28, -r * 0.2, r * 0.22, r * 0.13, -0.6, 0, 7); g.fill();
          g.fillStyle = "#4f9a5c"; g.beginPath(); g.ellipse(r * 0.25, -r * 0.72, r * 0.3, r * 0.13, -0.5, 0, 7); g.fill();
        } else if(p === "mult"){
          g.fillStyle = "#ffc93c"; star(g, 0, 0, r * 0.9, r * 0.42); g.fill();
          g.fillStyle = "#7a4b00"; g.font = ctx.font(Math.max(8, Math.round(r * 0.62)), 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("×2", 0, r * 0.06);
        }
        g.restore();
      }

      // ---------- препятствия и мелочь: (0,0) — середина основания, u — ширина дорожки в пикселях
      function drawObj(g, o){
        if(o.k === "tram") return drawTram(g, o);
        if(o.k === "ramp") return drawRamp(g, o);
        var z = o.a - dist; if(z > ZMAX || z < -1.25) return;
        var k = K(z), u = LW * k, x = SX(o.lx != null ? o.lx : o.lane, z), by = SY(0, z), fa = fogA(z);
        if(u < 1.5) return;
        g.save(); g.globalAlpha = (1 - fa) * (o.hit ? Math.max(0.25, 1 - o.hit * 2) : 1);
        g.translate(x, by); g.lineJoin = "round"; g.lineCap = "round";
        if(KIND[o.k] && o.k !== "garl"){ g.fillStyle = "rgba(40,50,90,.18)"; g.beginPath(); g.ellipse(0, 0, u * 0.42, u * 0.08, 0, 0, 7); g.fill(); }
        var i;
        if(o.k === "barrier"){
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
          g.fillStyle = "#b5783f"; g.fillRect(-u * 0.38, -u * 0.22, u * 0.74, u * 0.07);
          box(g, -u * 0.32, -u * 0.5, u * 0.34, u * 0.28, "#e5484d", "#ffd34d");
          box(g, u * 0.04, -u * 0.46, u * 0.3, u * 0.24, "#3fa66b", "#ffffff");
          box(g, -u * 0.18, -u * 0.72, u * 0.3, u * 0.22, C.accent, "#ffffff");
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
          tree(g, -u * 0.22, 0, u * 0.36, u * 1.15); tree(g, u * 0.2, 0, u * 0.32, u * 1.0); tree(g, 0, 0, u * 0.4, u * 1.4);
          g.fillStyle = "#a8743f"; g.fillRect(-u * 0.48, -u * 0.32, u * 0.96, u * 0.06); g.fillRect(-u * 0.48, -u * 0.16, u * 0.96, u * 0.06);
          for(i = 0; i < 6; i++) g.fillRect(-u * 0.46 + i * u * 0.18, -u * 0.4, u * 0.05, u * 0.4);
          g.fillStyle = SNOW; g.beginPath(); g.ellipse(0, -u * 0.4, u * 0.5, u * 0.04, 0, Math.PI, 0); g.fill();
        } else if(o.k === "mand"){
          var my = -o.y * u, r = u * 0.13, bob = Math.sin(t * 5 + o.a) * u * 0.02;
          g.fillStyle = "rgba(255,180,60,.25)"; g.beginPath(); g.arc(0, my + bob, r * 1.6, 0, 7); g.fill();
          g.fillStyle = "#f59a23"; g.beginPath(); g.arc(0, my + bob, r, 0, 7); g.fill();
          g.fillStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.ellipse(-r * 0.35, my + bob - r * 0.35, r * 0.28, r * 0.16, -0.6, 0, 7); g.fill();
          g.fillStyle = "#4f9a5c"; g.beginPath(); g.ellipse(r * 0.3, my + bob - r * 0.95, r * 0.36, r * 0.15, -0.5, 0, 7); g.fill();
        } else if(o.k === "item"){
          var iy = -o.y * u + Math.sin(t * 4) * u * 0.04, ir = u * 0.24;
          g.fillStyle = "rgba(255,240,180,.35)"; g.beginPath(); g.arc(0, iy, ir * 1.5, 0, 7); g.fill();
          g.fillStyle = "#ffffff"; g.beginPath(); g.arc(0, iy, ir * 1.05, 0, 7); g.fill();
          g.strokeStyle = C.accent; g.lineWidth = Math.max(1.5, u * 0.03); g.stroke();
          g.translate(0, iy); icon(g, o.p, ir * 0.85);
        }
        g.restore();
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
        var u = LW * K(0), x = SX(px, 0), gyy = SY(y, 0), fy = SY(floorY, 0);
        var sh = Math.max(0.35, 1 - (y - floorY) * 0.3);
        g.fillStyle = "rgba(40,50,90,.22)"; g.beginPath(); g.ellipse(x, fy, u * 0.26 * sh, u * 0.06 * sh, 0, 0, 7); g.fill();
        if(inv > 0 && Math.floor(inv * 10) % 2 === 0) g.globalAlpha = 0.4;
        var onFloor = y <= floorY + 0.02 && pw.rocket <= 0;
        var ph = t * (6 + speed * 0.45), run = onFloor && rollT <= 0, bob = run ? Math.abs(Math.sin(ph)) * u * 0.035 : 0;
        var COAT = dark ? "#4f7fc4" : "#3f72bf", FUR = "#ffffff", TIGHT = "#2b2b3c", BOOT = pw.boots > 0 ? "#9a9cab" : "#5b3b2a", HAIR = "#d9a95a";
        g.save(); g.translate(x, gyy - bob);
        g.lineCap = "round"; g.lineJoin = "round";
        // тюбинг под ногами
        if(pw.board > 0){ g.strokeStyle = C.accent; g.lineWidth = u * 0.1; g.beginPath(); g.ellipse(0, -u * 0.03, u * 0.36, u * 0.11, 0, 0, 7); g.stroke();
          g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = u * 0.03; g.beginPath(); g.ellipse(0, -u * 0.05, u * 0.36, u * 0.11, 0, 3.4, 5.2); g.stroke(); }
        if(rollT > 0){
          // перекат: свернулась клубком
          var rp = (ROLL - rollT) / ROLL * Math.PI * 2;
          g.translate(0, -u * 0.3); g.rotate(-rp);
          g.fillStyle = COAT; g.beginPath(); g.arc(0, 0, u * 0.3, 0, 7); g.fill();
          g.strokeStyle = FUR; g.lineWidth = u * 0.07; g.beginPath(); g.arc(0, 0, u * 0.25, 0.3, 1.6); g.stroke();
          g.strokeStyle = C.accent; g.lineWidth = u * 0.08; g.beginPath(); g.arc(0, 0, u * 0.2, 3.4, 4.6); g.stroke();
          g.fillStyle = FUR; g.beginPath(); g.arc(0, -u * 0.3, u * 0.07, 0, 7); g.fill();
          g.fillStyle = C.accent; g.beginPath(); g.arc(u * 0.22, u * 0.18, u * 0.06, 0, 7); g.fill();
          g.restore(); g.globalAlpha = 1; return;
        }
        g.rotate((lane - px) * 0.25);
        var s1 = Math.sin(ph), l1 = run ? Math.max(0, s1) * 0.2 : 0.12, l2 = run ? Math.max(0, -s1) * 0.2 : 0.12;
        [[-0.1, l1], [0.1, l2]].forEach(function(L){
          g.strokeStyle = TIGHT; g.lineWidth = u * 0.085;
          g.beginPath(); g.moveTo(L[0] * u, -u * 0.44); g.lineTo(L[0] * u, -u * (0.1 + L[1])); g.stroke();
          g.fillStyle = BOOT; rr(g, L[0] * u - u * 0.06, -u * (0.16 + L[1]), u * 0.12, u * 0.16, u * 0.04); g.fill();
        });
        g.fillStyle = COAT;
        g.beginPath(); g.moveTo(-u * 0.17, -u * 0.92); g.lineTo(u * 0.17, -u * 0.92); g.lineTo(u * 0.27, -u * 0.4); g.lineTo(-u * 0.27, -u * 0.4); g.closePath(); g.fill();
        g.fillStyle = "rgba(0,0,0,.12)"; g.beginPath(); g.moveTo(u * 0.02, -u * 0.9); g.lineTo(u * 0.17, -u * 0.92); g.lineTo(u * 0.27, -u * 0.4); g.lineTo(u * 0.06, -u * 0.4); g.closePath(); g.fill();
        g.fillStyle = FUR; rr(g, -u * 0.29, -u * 0.46, u * 0.58, u * 0.08, u * 0.04); g.fill();
        var a1 = run ? Math.sin(ph) * 0.09 : -0.12, a2 = run ? -Math.sin(ph) * 0.09 : -0.12;
        [[-1, a1], [1, a2]].forEach(function(A){
          g.strokeStyle = COAT; g.lineWidth = u * 0.09;
          g.beginPath(); g.moveTo(A[0] * u * 0.15, -u * 0.86); g.lineTo(A[0] * u * 0.27, -u * (0.62 + A[1])); g.stroke();
          if(pw.magnet > 0){ g.fillStyle = "rgba(255,230,140,.45)"; g.beginPath(); g.arc(A[0] * u * 0.28, -u * (0.58 + A[1]), u * 0.1, 0, 7); g.fill(); }
          g.fillStyle = C.accent; g.beginPath(); g.arc(A[0] * u * 0.28, -u * (0.58 + A[1]), u * 0.055, 0, 7); g.fill();
        });
        var sw2 = Math.sin(ph * 0.5) * u * 0.03;
        g.strokeStyle = HAIR; g.lineWidth = u * 0.07;
        g.beginPath(); g.moveTo(0, -u * 0.98); g.quadraticCurveTo(sw2, -u * 0.8, sw2 * 1.6, -u * 0.62); g.stroke();
        g.strokeStyle = "rgba(120,80,30,.45)"; g.lineWidth = 1;
        for(var i = 0; i < 4; i++){ var by = -u * (0.92 - i * 0.075), bx = sw2 * (i / 3); g.beginPath(); g.moveTo(bx - u * 0.03, by); g.lineTo(bx + u * 0.03, by + u * 0.03); g.stroke(); }
        g.fillStyle = C.accent; g.beginPath(); g.arc(sw2 * 1.6, -u * 0.6, u * 0.03, 0, 7); g.fill();
        // ракета за спиной
        if(pw.rocket > 0){
          g.fillStyle = "#e5484d"; rr(g, -u * 0.09, -u * 0.98, u * 0.18, u * 0.5, u * 0.04); g.fill();
          g.fillStyle = "#ffd34d"; g.fillRect(-u * 0.09, -u * 0.8, u * 0.18, u * 0.05); g.beginPath(); g.moveTo(-u * 0.09, -u * 0.98); g.lineTo(0, -u * 1.14); g.lineTo(u * 0.09, -u * 0.98); g.closePath(); g.fill();
          g.fillStyle = Math.floor(t * 20) % 2 ? "#ffd34d" : "#ff8a3d"; g.beginPath(); g.moveTo(-u * 0.07, -u * 0.48); g.lineTo(0, -u * 0.48 + u * (0.25 + Math.random() * 0.1)); g.lineTo(u * 0.07, -u * 0.48); g.closePath(); g.fill();
        }
        g.fillStyle = HAIR; g.beginPath(); g.arc(0, -u * 1.04, u * 0.14, 0, 7); g.fill();
        g.fillStyle = FUR; g.beginPath(); g.arc(0, -u * 1.08, u * 0.15, Math.PI * 1.02, Math.PI * 1.98); g.fill();
        g.fillStyle = C.accent; rr(g, -u * 0.16, -u * 1.1, u * 0.32, u * 0.06, u * 0.03); g.fill();
        g.fillStyle = FUR; g.beginPath(); g.arc(0, -u * 1.25 - (run ? Math.abs(Math.cos(ph)) * u * 0.02 : 0), u * 0.06, 0, 7); g.fill();
        g.fillStyle = C.accent; rr(g, -u * 0.16, -u * 0.95, u * 0.32, u * 0.08, u * 0.04); g.fill();
        var fl = Math.sin(t * 9) * u * 0.04;
        g.beginPath(); g.moveTo(u * 0.06, -u * 0.92);
        g.quadraticCurveTo(u * 0.22, -u * 0.86 + fl, u * 0.34, -u * 0.8 - fl);
        g.lineTo(u * 0.36, -u * 0.72 - fl); g.quadraticCurveTo(u * 0.22, -u * 0.78 + fl, u * 0.08, -u * 0.84); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,255,255,.6)"; g.fillRect(u * 0.3, -u * 0.8 - fl, u * 0.02, u * 0.08);
        g.restore(); g.globalAlpha = 1;
      }
      // дворник с метлой — догоняет сзади, пока не прошли ~3 с после спотыкания
      function drawChaser(g){
        if(chase <= 0) return;
        var e = Math.max(0, Math.min(1, (3.2 - chase) / 0.35, chase / 0.5)), u = LW * 0.72;
        var x = SX(chX, 0), by = SY(0, 0) + LW * 0.45 + (1 - e) * u * 1.6, ph = t * 12;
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
        if(pw.board > 0){ g.strokeStyle = C.accent; g.beginPath(); g.arc(x, yy, r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pw.board / PW.board); g.stroke(); }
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
      function drawHud(g){
        var x = 10, yy = 10, list = ["board", "magnet", "boots", "rocket", "mult"];
        for(var i = 0; i < list.length; i++){
          var p = list[i]; if(pw[p] <= 0) continue;
          g.fillStyle = dark ? "rgba(20,24,44,.6)" : "rgba(255,255,255,.75)"; rr(g, x, yy, 100, 24, 12); g.fill();
          g.save(); g.translate(x + 14, yy + 12); icon(g, p, 9); g.restore();
          g.fillStyle = dark ? "rgba(255,255,255,.18)" : "rgba(0,0,0,.1)"; rr(g, x + 28, yy + 8, 62, 8, 4); g.fill();
          g.fillStyle = C.accent; rr(g, x + 28, yy + 8, Math.max(4, 62 * pw[p] / PW[p]), 8, 4); g.fill();
          yy += 28;
        }
      }
      function key(o){
        if(o.k === "tram" || o.k === "ramp") return o.a0 <= dist && dist <= o.a1 + 0.3 ? dist + 0.02 : (o.a1 < dist ? o.a1 : o.a0);
        if(o.base && o.a > dist) return key(o.base) - 0.001;
        return o.a;
      }

      function draw(g){
        lay();
        drawSky(g); drawGround(g); drawSide(g, -1); drawSide(g, 1);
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
        if(!heroDone) drawHero(g);
        drawChaser(g);
        drawOverhead(g, -1.2, 6);
        var now = performance.now() / 1000;
        g.fillStyle = "rgba(255,255,255,.8)";
        for(i = 0; i < flakes.length; i++){ var f = flakes[i]; f.y += f.v * 0.016 * (1 + speed * 0.05); if(f.y > 1.02){ f.y = -0.02; f.x = Math.random(); }
          var fx = f.x * W + Math.sin(now + f.ph) * 8 + (f.x - 0.5) * f.y * 40; g.beginPath(); g.arc(fx, f.y * H, f.r, 0, 7); g.fill(); }
        for(i = 0; i < parts.length; i++){ var p = parts[i]; g.globalAlpha = Math.max(0, 1 - p.t / p.life); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s ? p.s * (0.7 + p.t / p.life * 0.6) : 2.5, 0, 7); g.fill(); }
        g.globalAlpha = 1;
        g.textAlign = "center"; g.textBaseline = "middle";
        for(i = 0; i < pops.length; i++){ var P = pops[i], py = P.y - P.t * 20, pf = 17; g.globalAlpha = Math.max(0, Math.min(1, (1.5 - P.t) / 0.4)); g.font = ctx.font(pf, 800);
          var pw2 = g.measureText(P.s).width + 26; g.fillStyle = "#ffd34d"; rr(g, P.x - pw2 / 2, py - 16, pw2, 32, 16); g.fill();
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
        drawHud(g); drawWallet(g); drawTubeBtn(g); drawCont(g);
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

      function buy(what){ var pr = what === "t" ? PRICE_T : PRICE_K; if(ctx.state === "play" || bag.m < pr) return; bag = loadBag(); if(bag.m < pr) return; bag.m -= pr; bag[what]++; saveBag();
        var x = what === "t" ? W - 30 : W - 70; burst(x, 24, what === "t" ? C.accent : "#e0a81a", 14); }
      var buttons = [
        { idle: true, act: function(){ buy("t"); }, disabled: function(){ return bag.m < PRICE_T; },
          label: function(){ return ctx.t("Тюбинг за " + PRICE_T, "买雪圈 " + PRICE_T); } },
        { idle: true, act: function(){ buy("k"); }, disabled: function(){ return bag.m < PRICE_K; },
          label: function(){ return ctx.t("Ключ за " + PRICE_K, "买钥匙 " + PRICE_K); } }
      ];
      var api = { reset: reset, step: step, draw: draw, down: down, move: move, up: up, key: keyDown, resize: lay, buttons: buttons, destroy: function(){ if(bagDirty) saveBag(); } };
      if(window.ADVG_DEBUG) window.ADVG_DEBUG.run = { st: function(){ return { t: t, dist: dist, y: y, floor: floorY, lane: lane, pw: pw, chase: chase, over: over, n: objs.length, objs: objs, cont: cont, bag: bag, tubeCD: tubeCD, contN: contN, freeKey: freeKey, mand: mandPts / 3 }; }, pw: activate, act: act, stumble: stumble, tube: tryTube, cont: doContinue, finish: finish };
      return api;
    }
  };
})();
