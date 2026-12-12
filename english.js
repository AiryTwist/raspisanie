/* «Английский · зачёт» (только у владельца): экраны «Тренажёр», «Памятки», «Слушать», «Шпаргалка», «Пробный тест», «Мой монолог».
   Грузится из cards.js при первом открытии. Данные — gym/english.json (собирает angliyskiy_zachet/_build/build_english.py).
   Карточки раздела живут в движке cards.js (тема «en»). Пользуется общим из app.js: LS, esc, icon, picSvg, toast.

   Плеер: один <audio>, живёт, пока открыта страница (экран можно сменить — звук продолжается). Дорожки идут одна за другой,
   место в каждой дорожке запоминается (LS enPos), на заблокированном экране Android управляется через Media Session.

   ТРЕНАЖЁР: банк заданий — angliyskiy_zachet/_build/exercises.py (+ ex/*.py), собирается в english.json (ex.levels, ex.items).
   Прогресс — LS enEx: {id задания: {a попыток, c верных, l последний ответ 1/0}}; l===0 — «Мои ошибки». Ошибка возвращается через 3 задания и в следующих сессиях.
   ПАМЯТКИ: angliyskiy_zachet/memo/*.html (index.json) кладутся в english.json (memos) и показываются в изолированной рамке (iframe srcdoc, без скриптов).

   МОНОЛОГ: дорожка 11 и текст «Мой монолог» берутся из english.json — положить текст в angliyskiy_zachet/monolog.txt
   (и запись monolog.mp3, если есть) и запустить _build/build_english.py. В этом файле ничего менять не нужно. */
(function(){
const A = new Audio(); A.preload = "metadata";
// личное аудио (en-priv/: монолог и ответы её голосом) на сайте зашифровано, как gym/; расшифровываем через sfetch (app.js) в blob и держим в памяти
const PV = new Map();
const isPv = u => typeof u==="string" && u.startsWith("en-priv/");
function pvGet(u){ let v = PV.get(u); if(typeof v==="string") return Promise.resolve(v);
  if(!v){ v = sfetch(u, true).then(r => { if(!r.ok) throw 0; const b = URL.createObjectURL(new Blob([r.bytes], {type:"audio/mpeg"})); PV.set(u, b); return b; }); v.catch(() => PV.delete(u)); PV.set(u, v); }
  return v; }
function srcTo(el, u, go){ el._u = u;
  if(!isPv(u)){ el.src = u; if(go) go(); return; }
  const v = PV.get(u); if(typeof v==="string"){ el.src = v; if(go) go(); return; }
  if(/\/\d\d-/.test(u)) toast("Загружаю запись…");
  pvGet(u).then(b => { if(el._u!==u) return; el.src = b; if(go) go(); }).catch(() => toast("Не получилось загрузить запись. Проверьте интернет")); }
const pvWarmIn = o => { try{ pvWarm([...new Set(JSON.stringify(o || null).match(/en-priv\/[\w.-]+\.mp3/g) || [])]); }catch(e){} };
function pvWarm(list){ const q = list.filter(u => isPv(u) && !PV.has(u)); const run = () => { const u = q.shift(); if(u) pvGet(u).catch(() => {}).then(run); }; run(); run(); }
const P = {i:-1, tracks:[], data:null, saved:0, ans:false, pi:-1, ci:-1, rc:0, hd:"", wait:null, us:0, txKey:"", sl:null};
const pos = () => LS.get("enPos", {}) || {}, done = () => LS.get("enDone", {}) || {};
const opt = (k, def) => { const v = LS.get(k, def); return v==null ? def : v; };
const fmt = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s/60) + ":" + String(s%60).padStart(2, "0"); };
const hasFile = t => !!(t && t.file);
const cur = () => P.tracks[P.i] || null;
const $$ = id => document.getElementById(id);
const phs = t => (t && t.ph) || [];

// порядок и состав списка: свой плейлист (какие дорожки играть и в каком порядке)
function plOrder(){
  const pl = opt("enPl", {}) || {}, off = new Set(pl.off || []), ord = pl.ord || [], ids = P.tracks.filter(hasFile).map(t => t.id);
  const sorted = ord.filter(x => ids.includes(x)).concat(ids.filter(x => !ord.includes(x)));
  return sorted.map(id => ({id, off:off.has(id)}));
}
const files = () => plOrder().filter(x => !x.off).map(x => P.tracks.findIndex(t => t.id===x.id));

function savePos(force){
  const t = cur(); if(!t || !A.duration) return; const now = Date.now();
  if(!force && now - P.saved < 3000) return; P.saved = now;
  const o = pos(); o[t.id] = Math.floor(A.currentTime); LS.set("enPos", o); LS.set("enLast", t.id);
}
const chOf = (t, ct) => { const c = (t && t.ch) || []; let k = -1; c.forEach((x, i) => { if(x.t <= ct + 0.05) k = i; }); return k; };
const phAt = (t, ct) => { const p = phs(t); let k = -1; for(let i = 0; i < p.length; i++){ if(p[i].t <= ct + 0.05) k = i; else break; } return k; };
function meta(){
  const t = cur(); if(!t || !("mediaSession" in navigator)) return;
  const c = ((t.ch || [])[P.ci] || {}).n;
  try{ navigator.mediaSession.metadata = new MediaMetadata({title:c || t.title, artist:c ? t.title : "Английский · зачёт", album:"Подготовка к зачёту",
    artwork:[{src:"icon-ru-192.png", sizes:"192x192", type:"image/png"}, {src:"icon-ru-512.png", sizes:"512x512", type:"image/png"}]}); }catch(e){}
}
function applyRate(){ const r = +opt("enSpeed", 1) || 1; A.defaultPlaybackRate = r; A.playbackRate = r; try{ A.preservesPitch = true; }catch(e){} }
function load(i, play, at){
  const t = P.tracks[i]; if(!hasFile(t)) return;
  savePos(true); P.i = i; LS.set("enLast", t.id); P.pi = -1; P.ci = -1; P.hd = ""; P.rc = 0; clearWait();
  const a0 = at != null ? at : (+pos()[t.id] || 0);
  srcTo(A, t.file, () => { applyRate();
    A.addEventListener("loadedmetadata", () => { if(a0 > 0.5 && a0 < A.duration - 3) try{ A.currentTime = a0; }catch(e){} applyRate(); paint(); }, {once:true});
    if(play) A.play().catch(() => toast("Не получилось запустить звук — нажмите ещё раз")); });
  meta();
  paint();
}
function clearWait(){ if(P.wait){ clearTimeout(P.wait); P.wait = null; } }
function step(d){
  const f = files(), k = f.indexOf(P.i); let j = k + d;
  if(k < 0){ if(!f.length) return false; j = d > 0 ? 0 : f.length - 1; }
  if(j < 0 || j >= f.length) return false;
  load(f[j], true); return true;
}
function toggle(){ if(P.i < 0) return startLast(); if(P.wait){ clearWait(); A.play().catch(() => {}); return; } if(A.paused) A.play().catch(() => {}); else A.pause(); }
function startLast(){
  const f = files(); if(!f.length) return;
  const id = LS.get("enLast", null), i = P.tracks.findIndex(t => t.id===id && hasFile(t));
  load(i >= 0 ? i : f[0], true);
}
function seek(sec){ const d = A.duration || (cur() && cur().dur) || 0; clearWait(); P.hd = ""; P.rc = 0; try{ A.currentTime = Math.max(0, Math.min(d ? d - 0.2 : sec, sec)); }catch(e){} P.pi = phAt(cur(), A.currentTime); tick(); markPh(); }
const enPh = t => phs(t).map((p, i) => p.en ? i : -1).filter(i => i >= 0);
function phNext(){ const t = cur(); const e = enPh(t); if(!e.length) return step(1); const ct = A.currentTime, i = e.find(k => t.ph[k].t > ct + 0.25); if(i == null){ if(!step(1)) toast("Это последняя фраза"); return; } seek(t.ph[i].t); }
function phCurEn(t, ct){ const e = enPh(t), k = phAt(t, ct); let r = -1; e.forEach(i => { if(i <= k) r = i; }); return r >= 0 ? r : e[0]; }
function phPrev(){ const t = cur(); const e = enPh(t); if(!e.length){ if(A.currentTime > 3) seek(0); else if(!step(-1)) seek(0); return; }
  const ct = A.currentTime, i = phCurEn(t, ct); if(i == null) return; const st = t.ph[i].t;
  if(ct - st > 1.5) return seek(st);
  const j = e.indexOf(i); if(j > 0) seek(t.ph[e[j - 1]].t); else if(!step(-1)) seek(0); }
function phRepeat(){ const t = cur(); if(!t) return startLast(); const i = phCurEn(t, A.currentTime); if(i == null) return seek(Math.max(0, A.currentTime - 10)); seek(t.ph[i].t); A.play().catch(() => {}); }
function slewEnd(){ P.sl = null; const e = $$("enSlSt"); if(e) e.textContent = ""; }

// конец фразы: повтор ×N и автопауза
function phase(){
  const t = cur(); if(!t || !t.ph || A.paused || P.wait) return;
  const ct = A.currentTime, i = phAt(t, ct); if(i < 0) return;
  if(i !== P.pi){ P.pi = i; P.rc = 0; markPh(); }
  const k = chOf(t, ct); if(k !== P.ci){ P.ci = k; meta(); chPaint(); }
  const p = t.ph[i]; if(!p.en) return;
  const end = p.s != null ? p.s : p.e, key = t.id + ":" + i + ":" + P.rc;
  if(ct >= end - 0.05 && ct < p.e + 2 && P.hd !== key){
    P.hd = key; const rep = +opt("enRep", 1) || 1, ap = +opt("enAP", 0) || 0;
    if(P.rc + 1 < rep){ P.rc++; try{ A.currentTime = p.t; }catch(e){} return; }
    P.rc = 0;
    if(ap > 0){ A.pause(); P.wait = setTimeout(() => { P.wait = null; A.play().catch(() => {}); }, ap * 1000 / (+opt("enSpeed", 1) || 1)); }
  }
}
setInterval(() => { if(!A.paused) phase(); }, 120);
A.addEventListener("timeupdate", () => { savePos(false); tick(); phase(); });
A.addEventListener("play", () => { paint(); if("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing"; });
A.addEventListener("pause", () => { savePos(true); paint(); if("mediaSession" in navigator) navigator.mediaSession.playbackState = P.wait ? "playing" : "paused"; });
A.addEventListener("ended", () => {
  const t = cur(); if(t){ const o = pos(), d = done(); o[t.id] = 0; d[t.id] = 1; LS.set("enPos", o); LS.set("enDone", d); }
  if(P.sl && P.sl.mode==="track"){ slewEnd(); paint(); return; }
  if(!step(1)) paint();   // последняя дорожка — просто остановиться
});
A.addEventListener("error", () => { if(P.i >= 0) toast("Дорожка не открылась — проверьте интернет"); });
if("mediaSession" in navigator){
  const ms = (a, f) => { try{ navigator.mediaSession.setActionHandler(a, f); }catch(e){} };
  ms("play", () => A.play().catch(() => {})); ms("pause", () => A.pause());
  ms("seekbackward", () => seek(A.currentTime - 10)); ms("seekforward", () => seek(A.currentTime + 10));
  ms("previoustrack", phRepeatOrPrev); ms("nexttrack", phNext);
  ms("seekto", e => { if(e && e.seekTime != null) seek(e.seekTime); });
}
function phRepeatOrPrev(){ const t = cur(); if(!t || !enPh(t).length) return phPrev(); phPrev(); }

// обновить уже нарисованный плеер, не перерисовывая экран
function tick(){
  const s = $$("enSeek"); if(!s) return;
  const d = A.duration || (cur() && cur().dur) || 0;
  if(document.activeElement !== s){ s.max = Math.max(1, Math.floor(d)); s.value = Math.floor(A.currentTime); }
  const c = $$("enCur"), r = $$("enLeft"); if(c) c.textContent = fmt(A.currentTime); if(r) r.textContent = "−" + fmt(d - A.currentTime);
  if("mediaSession" in navigator && d && navigator.mediaSession.setPositionState) try{ navigator.mediaSession.setPositionState({duration:d, playbackRate:A.playbackRate || 1, position:Math.min(A.currentTime, d)}); }catch(e){}
}
function chPaint(){ const e = $$("enChN"), t = cur(); if(e) e.textContent = t && t.ch && t.ch[P.ci] ? t.ch[P.ci].n : ""; document.querySelectorAll("[data-enchap]").forEach(b => b.classList.toggle("on", +b.dataset.enchap===P.ci)); }
function markPh(){
  const box = $$("enTx"); if(!box) return;
  const on = box.querySelector(".txr.on"); if(on) on.classList.remove("on");
  const el = box.querySelector(`[data-txi="${P.pi}"]`); if(!el) return; el.classList.add("on");
  if(Date.now() - P.us > 4000){ try{ box.scrollTo({top:Math.max(0, el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2), behavior:"smooth"}); }catch(e){} }
}
const bmList = () => opt("enBm", []) || [];
function txHtml(t){
  const m = opt("enTxt", "en"), p = phs(t), bm = new Set(bmList().filter(b => b.id===(t && t.id)).map(b => b.i));
  if(!p.length) return `<p class="muted small">Для этой дорожки текста по фразам пока нет.</p>`;
  if(m==="off") return `<p class="muted small">Текст скрыт. Включить его можно в настройках ниже.</p>`;
  return p.map((x, i) => x.en
    ? `<div class="txr${bm.has(i) ? " bm" : ""}" data-txi="${i}"><div class="txt" data-txgo="${i}"><span lang="en" class="txe">${tapG(x.en)}</span>${x.x ? `<span lang="en" class="txx">${tapG(x.x)}</span>` : ""}${m==="both" && x.ru ? `<small>${esc(x.ru)}</small>` : ""}</div><button class="txb" data-txbm="${i}" aria-label="Трудное место">${picSvg("bookmark")}</button></div>`
    : `<div class="txr nar" data-txi="${i}"><div class="txt" data-txgo="${i}"><small>${esc(x.ru || "")}</small></div></div>`).join("");
}
function txPaint(){ const box = $$("enTx"), t = cur(); if(!box) return; box.innerHTML = txHtml(t); P.txKey = (t ? t.id : "") + "|" + opt("enTxt", "en"); markPh(); }
function paint(){
  const b = $$("enPlay"); if(b){ const pl = !A.paused || !!P.wait; b.classList.toggle("on", pl); b.setAttribute("aria-label", pl ? "Пауза" : "Слушать"); b.innerHTML = pl ? PAUSE : PLAY; }
  const n = $$("enNowT"); if(n){ const t = cur(); n.textContent = t ? t.title : "Выберите дорожку"; }
  document.querySelectorAll(".enrow").forEach(r => { const on = P.tracks[P.i] && r.dataset.entr===P.tracks[P.i].id; r.classList.toggle("on", on); r.classList.toggle("play", on && !A.paused); });
  const t = cur(); if($$("enTx") && P.txKey !== (t ? t.id : "") + "|" + opt("enTxt", "en")) txPaint();
  chPaint(); tick();
}

const PLAY = `<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/></svg>`;
const PAUSE = `<svg viewBox="0 0 24 24"><path d="M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z" fill="currentColor" stroke="none"/></svg>`;
const SKIPB = `<svg viewBox="0 0 24 24"><path d="M6 5v14M19 5.5v13L9 12z"/></svg>`, SKIPF = `<svg viewBox="0 0 24 24"><path d="M18 5v14M5 5.5v13L15 12z"/></svg>`;
const crumb = () => `<button class="ccrumb" data-cback>${icon("back","sm")} Английский · зачёт</button>`;
const head = (ic, h, sub) => `<div class="chead"><span class="cem big">${picSvg(ic)}</span><div><h2>${h}</h2>${sub ? `<small class="muted">${sub}</small>` : ""}</div></div>`;

function listenView(d){
  P.tracks = d.tracks || [];
  if(P.i < 0){ const id = LS.get("enLast", null), i = P.tracks.findIndex(t => t.id===id && hasFile(t)); if(i >= 0){ P.i = i; A.preload = "metadata"; meta();
      srcTo(A, P.tracks[i].file, () => { applyRate(); A.addEventListener("loadedmetadata", () => { const at = +pos()[P.tracks[i].id] || 0; if(at > 0.5 && at < A.duration - 3) try{ A.currentTime = at; }catch(e){} paint(); }, {once:true}); }); } }
  const t = cur(), po = pos(), dn = done(), ord = plOrder(), tot = P.tracks.filter(hasFile).reduce((s, x) => s + x.dur, 0);
  const seg = (k, items, def) => `<div class="enseg">` + items.map(([v, lb]) => `<button data-enopt="${k}:${v}" class="${String(opt(k, def))===String(v) ? "on" : ""}">${lb}</button>`).join("") + `</div>`;
  const rows = ord.map(o => { const x = P.tracks.find(y => y.id===o.id), p = +po[x.id] || 0;
    return `<button class="crow enrow${t && t.id===x.id ? " on" : ""}${t && t.id===x.id && !A.paused ? " play" : ""}${o.off ? " soon" : ""}" data-entr="${x.id}">
      <span class="enn">${dn[x.id] ? "✓" : x.id}</span><span class="cct"><b>${esc(x.title)}</b><small>${fmt(x.dur)}${p > 5 && !dn[x.id] ? " · остановились на " + fmt(p) : ""}${o.off ? " · не в списке" : ""}</small></span><i class="eneq"><u></u><u></u><u></u></i></button>`; }).join("")
    + P.tracks.filter(x => !hasFile(x)).map(x => `<button class="crow enrow soon" disabled><span class="enn">${x.id}</span><span class="cct"><b>${esc(x.title)}</b><small>запись появится позже</small></span></button>`).join("");
  const dur0 = (t && (A.duration || t.dur)) || 0, hasPh = !!(t && phs(t).length), bm = bmList().length;
  let h = crumb() + head("headphones", "Слушать", `${P.tracks.filter(hasFile).length} дорожек · ${Math.round(tot/60)} мин`);
  h += `<div class="ennow"><div class="ennowt" id="enNowT">${t ? esc(t.title) : "Выберите дорожку"}</div><div class="enchn" id="enChN">${t && t.ch && t.ch[P.ci] ? esc(t.ch[P.ci].n) : ""}</div></div>`;
  h += `<div class="entx" id="enTx">${t ? txHtml(t) : `<p class="muted small">Нажмите на дорожку ниже, и здесь появится текст по фразам.</p>`}</div>`;
  h += `<div class="endock"><input id="enSeek" class="enseek" type="range" min="0" max="${Math.max(1, Math.floor(dur0))}" value="${Math.floor(A.currentTime || 0)}" aria-label="Место в дорожке">
      <div class="entime"><span id="enCur">${fmt(A.currentTime)}</span><span id="enLeft">−${fmt(dur0 - A.currentTime)}</span></div>
      <div class="encb"><button data-enprev aria-label="Предыдущая фраза">${SKIPB}</button><button data-enback aria-label="Назад на 10 секунд" class="enb15">−10</button>
      <button id="enPlay" class="enplay${A.paused && !P.wait ? "" : " on"}" data-enplay aria-label="${A.paused ? "Слушать" : "Пауза"}">${A.paused && !P.wait ? PLAY : PAUSE}</button>
      <button data-enfwd aria-label="Вперёд на 10 секунд" class="enb15">+10</button><button data-ennext aria-label="Следующая фраза">${SKIPF}</button></div>
      <div class="encb2"><button class="btn ghost small" data-enrep>${picSvg("repeat")} Повторить фразу</button><button class="btn ghost small" data-enbm>${picSvg("bookmark")} Трудное</button><button class="btn ghost small" data-enspd id="enSpd">${(+opt("enSpeed", 1) || 1)}×</button></div></div>`;
  if(!hasPh && t) h += `<p class="muted small enhint">Для этой дорожки нет разметки по фразам: работают кнопки ±10 секунд и скорость.</p>`;
  if(t && t.ch && t.ch.length > 1) h += `<h3 class="ch3">Главы</h3><div class="enchaps">` + t.ch.map((c, i) => `<button data-enchap="${i}" class="${i===P.ci ? "on" : ""}"><b>${esc(c.n)}</b><small>${fmt(c.t)}</small></button>`).join("") + `</div>`;
  h += `<h3 class="ch3">Настройки</h3><div class="endoc ensets">
    <div class="enset"><span>Текст</span>${seg("enTxt", [["off", "Скрыть"], ["en", "English"], ["both", "English + русский"]], "en")}</div>
    <div class="enset"><span>Повторять фразу</span>${seg("enRep", [[1, "1"], [2, "2"], [3, "3"]], 1)}</div>
    <div class="enset"><span>Пауза после фразы</span>${seg("enAP", [[0, "Нет"], [3, "3 с"], [5, "5 с"], [8, "8 с"]], 0)}</div>
    <div class="enset"><span>Скорость</span>${seg("enSpeed", [[0.75, "0,75"], [0.9, "0,9"], [1, "1"], [1.25, "1,25"]], 1)}</div>
    <div class="enset"><span>Остановить</span><div class="enseg"><button data-ensl="0" class="${P.sl ? "" : "on"}">Не надо</button><button data-ensl="track" class="${P.sl && P.sl.mode==="track" ? "on" : ""}">После трека</button><button data-ensl="15" class="${P.sl && P.sl.mode==="time" && P.sl.m===15 ? "on" : ""}">15 мин</button><button data-ensl="30" class="${P.sl && P.sl.mode==="time" && P.sl.m===30 ? "on" : ""}">30 мин</button></div><small class="muted" id="enSlSt"></small></div></div>`;
  h += `<button class="crow" data-cen="bm"><span class="cem">${picSvg("bookmark")}</span><span class="cct"><b>Трудные места</b><small>${bm ? bm + " сохранено: послушать ещё раз" : "нажмите «Трудное» в плеере, и фраза сохранится здесь"}</small></span>${icon("chev","sm muted")}</button>`
    + `<button class="crow" data-cen="pl"><span class="cem">${picSvg("list")}</span><span class="cct"><b>Свой список и порядок</b><small>выбрать дорожки и поменять очерёдность</small></span>${icon("chev","sm muted")}</button>`
    + `<button class="crow" data-cen="off"><span class="cem">${picSvg("download")}</span><span class="cct"><b>Работа без интернета</b><small>скачать дорожки в телефон</small></span>${icon("chev","sm muted")}</button>`;
  h += `<h3 class="ch3">Дорожки</h3>` + rows;
  setTimeout(() => { markPh(); }, 60);
  return h;
}
function bmView(d){
  const L = bmList(); P.tracks = d.tracks || P.tracks;
  return crumb() + head("bookmark", "Трудные места", "фразы, которые вы отметили") + (L.length ? L.map((b, k) => { const t = P.tracks.find(x => x.id===b.id) || {};
    return `<div class="crow bmr"><button class="bmp" data-bmplay="${k}" aria-label="Послушать"><span class="cem">${picSvg("headphones")}</span></button><span class="cct"><b lang="en">${esc(b.en)}</b><small>${esc(b.ru || "")} · дорожка ${esc(b.id)}${t.title ? ": " + esc(t.title) : ""}</small></span><button class="bmx" data-bmdel="${k}" aria-label="Убрать">${picSvg("trash")}</button></div>`; }).join("") : `<div class="endoc"><p class="muted">Пока пусто. Во время прослушивания нажмите «Трудное», и текущая фраза появится здесь.</p></div>`);
}
function plView(d){
  P.tracks = d.tracks || P.tracks; const o = plOrder();
  return crumb() + head("list", "Свой список и порядок", "отметьте, что слушать, и расставьте по порядку")
    + o.map((x, k) => { const t = P.tracks.find(y => y.id===x.id); return `<div class="crow plr"><button class="plc${x.off ? "" : " on"}" data-plon="${x.id}" aria-label="Включить в список">${x.off ? "" : CHK}</button><span class="cct"><b>${esc(t.title)}</b><small>${fmt(t.dur)}</small></span><button class="plm" data-plmv="${x.id}|-1" ${k===0 ? "disabled" : ""} aria-label="Выше">&uarr;</button><button class="plm" data-plmv="${x.id}|1" ${k===o.length - 1 ? "disabled" : ""} aria-label="Ниже">&darr;</button></div>`; }).join("")
    + `<p class="muted small enhint">Дорожки без галочки пропускаются при воспроизведении подряд, но остаются в списке и их можно включить вручную.</p>`;
}
function playAt(id, sec){ const i = P.tracks.findIndex(t => t.id===id && hasFile(t)); if(i < 0) return; load(i, true, Math.max(0, sec - 0.1)); }
const docView = (ic, title, sub, body) => crumb() + head(ic, title, sub) + `<div class="endoc">${body}</div>`;
function testView(d){
  return crumb() + head("notebook-pen", "Пробный тест", "как письменное задание на зачёте") + `<div class="endoc">${d.test}</div>`
    + `<button class="btn wide${P.ans ? " ghost" : ""}" data-enans>${P.ans ? "Скрыть ответы" : "Показать ответы"}</button>`
    + (P.ans ? `<div class="endoc enans"><h2>Ответы</h2>${d.answers}</div>` : "");
}

// ---------- тренажёр ----------
const X = {sess:null, start:null};
const exProg = () => LS.get("enEx", {}) || {};
const exItems = d => (d.ex && d.ex.items) || [];
const exLevels = d => (d.ex && d.ex.levels) || [];
const exIdx = d => { if(!d._ix){ d._ix = {}; exItems(d).forEach(i => d._ix[i.id] = i); } return d._ix; };
const normA = s => String(s == null ? "" : s).replace(/[’‘`]/g, "'").toLowerCase().replace(/[.,;:!?]/g, " ").replace(/\s+/g, " ").trim();
const shuf = a => { a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rightOf = it => it.k==="c" ? it.o[it.a] : it.a[0];
const checkAns = (it, v) => it.k==="c" ? v === it.a : it.a.some(x => normA(x) === normA(v));
const exSize = () => LS.get("enSz", 10) === 5 ? 5 : 10;
const EX_MEMO = {"1":"00", "2a":"02", "2b":"03", "3":"09", "4a":"04", "4b":"05", "5":"06", "6":"07", "7":"01", adj:"10", tb:"01", hear:"07", gaps:"01"};
const memoOf = (d, pre) => (d.memos || []).find(m => m.id.startsWith(pre + "-"));
const dstr = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
const logGet = () => LS.get("enLog", {}) || {};
function logInc(k){ const o = logGet(), t = dstr(new Date()); o[t] = o[t] || {}; o[t][k] = (o[t][k] || 0) + 1; LS.set("enLog", o); }
const logN = k => (logGet()[dstr(new Date())] || {})[k] || 0;

// подсветка: глаголы-помощники (персиковый) и окончания основного глагола (сиреневый), как в памятках
const HELP = new Set(["am","is","are","was","were","do","does","did","don't","doesn't","didn't","wasn't","weren't","isn't","aren't"]);
const NOING = new Set(["morning","evening","thing","nothing","something","anything","everything","during","building","ceiling","wedding","sibling"]);
const NOED = new Set(["tired","bored","interested","excited","worried","married","annoyed","speed","hundred","indeed","breed","proceed","exceed","succeed","weed","creed"]);
const S3 = (() => { const m = {}; "work play make go study watch like live read get speak finish start help love want come take write sing listen cook drink eat see buy have teach need know look use wake run swim sleep talk meet call break lose forget give put prepare dance walk stay enjoy bake open phone invite arrive visit ask answer".split(" ").forEach(b => {
  if(b==="have") m.has = "s"; else if(/[^aeiou]y$/.test(b)) m[b.slice(0, -1) + "ies"] = "ies"; else if(/(s|sh|ch|x|o)$/.test(b)) m[b + "es"] = "es"; else m[b + "s"] = "s"; }); return m; })();
function hlWord(w){
  const m = String(w).match(/^([^A-Za-z']*)([A-Za-z']+)([^A-Za-z']*)$/); if(!m) return esc(w);
  const pre = esc(m[1]), post = esc(m[3]), core = m[2].replace(/’/g, "'"), lo = core.toLowerCase();
  if(HELP.has(lo)) return pre + `<span class="hv">${esc(core)}</span>` + post;
  let stem = "", end = "";
  if(/^[a-z]{3,}ing$/.test(lo) && !NOING.has(lo)){ stem = core.slice(0, -3); end = core.slice(-3); }
  else if(/^[a-z]{3,}ed$/.test(lo) && !NOED.has(lo)){ stem = core.slice(0, -2); end = core.slice(-2); }
  else if(S3[lo]){ end = core.slice(core.length - S3[lo].length); stem = core.slice(0, core.length - end.length); }
  if(end) return pre + esc(stem) + `<span class="he">${esc(end)}</span>` + post;
  return esc(w);
}
const hlText = s => String(s || "").split(/([A-Za-z]+(?:['’][A-Za-z]+)*)/).map((p, i) => i % 2 ? hlWord(p) : esc(p)).join("");
function wdiff(user, right){
  const a = String(user || "").trim().split(/\s+/).filter(Boolean), b = String(right || "").trim().split(/\s+/).filter(Boolean);
  const ka = a.map(normA), kb = b.map(normA), n = a.length, m = b.length, Lm = Array.from({length:n + 1}, () => new Array(m + 1).fill(0));
  for(let i = n - 1; i >= 0; i--) for(let j = m - 1; j >= 0; j--) Lm[i][j] = ka[i]===kb[j] ? Lm[i + 1][j + 1] + 1 : Math.max(Lm[i + 1][j], Lm[i][j + 1]);
  const ua = a.map(w => ({w, bad:true})), rb = b.map(w => ({w, bad:true})); let i = 0, j = 0;
  while(i < n && j < m){ if(ka[i]===kb[j]){ ua[i].bad = false; rb[j].bad = false; i++; j++; } else if(Lm[i + 1][j] >= Lm[i][j + 1]) i++; else j++; }
  return {ua, rb, same:Lm[0][0]};
}
function bestVariant(it, val){ let best = it.a[0], bs = -1; it.a.forEach(v => { const d = wdiff(val, v), sc = d.same * 100 - Math.abs(v.split(/\s+/).length - String(val).trim().split(/\s+/).length); if(sc > bs){ bs = sc; best = v; } }); return best; }
const wordsHtml = (list, cls) => list.map(x => `<span class="${x.bad ? cls : ""}">${hlWord(x.w)}</span>`).join(" ");
function fmtQ(q){ return esc(q).replace(/___/g, '<span class="exgap"></span>').replace(/\*(.+?)\*/g, "<mark>$1</mark>"); }
function fullSent(it){
  if(!it.q.includes("___") || it.q.split("___").length !== 2) return "";
  const r = rightOf(it); let s = it.q.replace(/\*/g, "").replace(/\s*\([^)]*\)/g, "");
  s = s.replace(/^[^:]*:\s*/, m => /[а-яё]/i.test(m) ? "" : m);
  const gl = glFor(P.data || {}, null);
  return s.split("___").map(x => tapSent(x, gl, true)).join(`<b>${tapSent(r, gl, true)}</b>`);
}
const lvStat = d => { const pr = exProg(), its = exItems(d); return exLevels(d).map(l => { const own = its.filter(i => i.l===l.id); let seen = 0, m = 0, a = 0, c = 0;
  own.forEach(i => { const r = pr[i.id]; if(r){ seen++; if(r.l===1) m++; a += r.a || 0; c += r.c || 0; } });
  return {id:l.id, n:own.length, seen, m, a, c, pct:a ? Math.round(c / a * 100) : null, done:own.length > 0 && m / own.length >= 0.7}; }); };
const mistN = d => { const pr = exProg(); return exItems(d).filter(i => pr[i.id] && pr[i.id].l===0).length; };

function newSess(d, mode){
  const pr = exProg(), all = exItems(d), mist = mode==="mist", mix = mode==="mix", size = exSize();
  let pool;
  if(mist) pool = all.filter(i => pr[i.id] && pr[i.id].l===0);
  else if(mix){ const st = lvStat(d).filter(s => s.seen > 0).map(s => s.id); pool = all.filter(i => st.includes(i.l)); if(!pool.length) pool = all.filter(i => i.l==="gaps"); }
  else pool = all.filter(i => i.l===mode);
  if(!pool.length) return null;
  let pick = [];
  const wrongOf = a => shuf(a.filter(i => pr[i.id] && pr[i.id].l===0)), freshOf = a => a.filter(i => !pr[i.id]), oldOf = a => shuf(a.filter(i => pr[i.id] && pr[i.id].l===1)).sort((x, y) => pr[x.id].a - pr[y.id].a);
  if(mix){
    const byL = shuf([...new Set(pool.map(i => i.l))]).map(l => { const own = pool.filter(i => i.l===l); return [...wrongOf(own), ...shuf(freshOf(own).slice(0, 12)), ...oldOf(own)]; });
    for(let r = 0; pick.length < size && r < 12; r++) byL.forEach(q => { if(pick.length < size && q[r]) pick.push(q[r]); });
  } else {
    const wrong = wrongOf(pool); pick = wrong.slice(0, mist ? size : Math.min(3, Math.ceil(size / 3)));
    const need = () => size - pick.length;
    if(need() > 0) pick = pick.concat(shuf(freshOf(pool).slice(0, 24)).slice(0, need()));
    if(need() > 0) pick = pick.concat(oldOf(pool).slice(0, need()));
    if(need() > 0) pick = pick.concat(wrong.slice(pick.length, pick.length + need()));
  }
  const S = {mode, q:shuf(pick).map(i => i.id), i:0, first:{}, rt:{}, stage:"ask", ok:false, val:null, sel:null, gu:false, gq:false, ord:[], pool:[], built:[], logged:false};
  setItem(d, S); return S;
}
function setItem(d, S){
  const it = exIdx(d)[S.q[S.i]]; S.stage = "ask"; S.val = null; S.sel = null; S.built = []; S.gu = false; S.gq = false;
  S.ord = it.k==="c" ? shuf(it.o.map((_, k) => k)) : [];
  S.pool = it.k==="o" ? shuf(it.words.map((_, k) => k)) : [];
}
function exAnswer(d, val, skip){
  const S = X.sess, it = exIdx(d)[S.q[S.i]]; if(!S || S.stage!=="ask") return;
  const ok = !skip && checkAns(it, val); S.stage = "fb"; S.ok = ok; S.val = skip ? null : val; S.skip = !!skip;
  const pr = exProg(), r = pr[it.id] || {a:0, c:0, l:null}; r.a++; if(ok) r.c++; r.l = ok ? 1 : 0; pr[it.id] = r; LS.set("enEx", pr);
  if(!(it.id in S.first)) S.first[it.id] = ok;
  if(!ok){ const n = S.rt[it.id] || 0; if(n < 2){ S.rt[it.id] = n + 1; S.q.splice(Math.min(S.q.length, S.i + 4), 0, it.id); } }   // вернётся через 3 других задания
}
function exGuess(d, g){   // «Угадала»: как ошибка для повторения, но не показывается как неверное
  const S = X.sess; if(!S || S.stage!=="fb" || !S.ok || g===S.gu) return;
  const id = S.q[S.i], pr = exProg(), r = pr[id]; if(!r) return; S.gu = g;
  if(g){ r.l = 0; r.g = (r.g || 0) + 1; if((S.rt[id] || 0) < 2){ S.rt[id] = (S.rt[id] || 0) + 1; S.q.splice(Math.min(S.q.length, S.i + 4), 0, id); S.gq = true; } }
  else { r.l = 1; if(S.gq){ const k = S.q.indexOf(id, S.i + 1); if(k >= 0) S.q.splice(k, 1); S.rt[id] = Math.max(0, (S.rt[id] || 1) - 1); S.gq = false; } }
  LS.set("enEx", pr);
}
function exNext(d){
  const S = X.sess; if(!S) return; S.i++;
  if(S.i >= S.q.length){ S.stage = "end"; if(!S.logged){ S.logged = true; logInc(S.mode==="mix" ? "mix" : "sess"); } return; }
  setItem(d, S);
}

// ----- план на день -----
const EN_DAY = new Date(2026, 11, 14, 15, 0, 0), EN_PLACE = "Мойка, 10 корпус, 23 ауд.";
function planSteps(d){
  const now = new Date(), day = dstr(now), S = lvStat(d), st = id => S.find(x => x.id===id) || {done:false}, memv = LS.get("enMemo", {}) || {}, tk = (LS.get("enTick", {}) || {})[day] || {};
  const lv = (id, label) => ({key:"lv" + id, label, go:{cen:"exs", lv:id}, auto:() => st(id).done});
  const memos = (pres, label, key) => ({key, label, go:() => { const ms = pres.map(p => memoOf(d, p)).filter(Boolean), n = ms.find(m => !memv[m.id]) || ms[0]; return n ? {cen:"memo:" + n.id} : {cen:"memo"}; }, auto:() => pres.map(p => memoOf(d, p)).filter(Boolean).every(m => memv[m.id])});
  const tell = (n, label) => ({key:"tell", label, go:{cen:"tell"}, auto:() => logN("tell") >= n});
  const trk = (ids, label, key, auto) => ({key, label, go:{cen:"listen"}, auto:() => !!auto && ids.every(i => (LS.get("enDone", {}) || {})[i])});
  const brk = (label, key, lvid) => ({key, label, go:{cen:"exs", lv:lvid}, auto:() => false});
  const errs = {key:"mist", label:"Мои ошибки: разобрать все", go:{cen:"exs", lv:"mist"}, auto:() => mistN(d)===0};
  const reh = (d.fu ? {key:"reh", label:"Репетиция зачёта: беседа и письменная часть", go:{cen:"reh"}, auto:() => { const r = LS.get("enReh", null); return !!r && dstr(new Date(r.at))===day; }}
    : {key:"ft", label:"Пробный тест как File Test", go:{cen:"ft"}, auto:() => Object.keys(LS.get("enFT", {}) || {}).filter(k => k!=="w").length >= 5});
  let steps;
  if(day==="2026-12-12") steps = [trk(["17"], "На работе сначала: дорожка 17 «Слова из проверки»", "w0", true), trk(["11", "13", "12"], "Потом: треки 11, 13, 12 по кругу", "w1", true), brk("Перерывы: «Мои пробелы» по 5 заданий", "b1", "gaps"),
    memos(["02", "04"], "Вечер: памятки Present Simple и Past Simple, конструктор «кто / форма»", "m1"), {key:"dgv", label:"Вечер: «Проверка базы», глаголы от первой формы", go:{cen:"diag:v"}, auto:() => false}, lv("gaps", "Вечер: «Мои пробелы» до конца"), tell(1, "Вечер: рассказать монолог один раз, с подсказками")];
  else if(day==="2026-12-13") steps = [trk(["15", "14", "16", "01"], "На работе: треки 15, 14, 16, 01 (в 01 только «Хорошие» и «Плохие черты»)", "w2", false), brk("Перерывы: «Мои ошибки» по 5 заданий", "b2", "mist"),
    memos(["06"], "Вечер: памятка «when и while»", "m2"), lv("5", "Вечер: ступень «Past Simple или Continuous»"), tell(1, "Вечер: рассказать монолог без подсказок")];
  else if(day==="2026-12-14" && now < EN_DAY) steps = [reh, errs, tell(1, "Монолог один раз вслух"),
    {key:"rq", label:"Перед выходом: справочник «Вопросы»", go:{cen:"ref:q"}, auto:() => false}, {key:"ra", label:"Перед выходом: список прилагательных", go:{cen:"ref:adj"}, auto:() => false}];
  else steps = [errs];
  return steps.map(s => ({...s, manual:s.key in tk, done:s.key in tk ? !!tk[s.key] : !!s.auto()}));
}
const planNext = d => { const s = planSteps(d).find(x => !x.done); return s ? {s, go:typeof s.go==="function" ? s.go() : s.go} : null; };
const goAttr = g => `data-cen="${esc(g.cen)}"` + (g.lv ? ` data-exlv="${esc(g.lv)}"` : "");
const CHK = `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
function resumeRow(d){
  const id = LS.get("enLast", null), t = (d.tracks || []).find(x => x.id===id && hasFile(x)); if(!t) return "";
  const p = +pos()[t.id] || 0; if(p < 5 && !(done()[t.id])) return "";
  const k = chOf(t, p), c = k >= 0 && t.ch ? t.ch[k].n : "";
  return `<button class="crow enres" data-enresume data-cen="listen"><span class="cem">${picSvg("headphones")}</span><span class="cct"><b>Продолжить слушать</b><small>${esc(t.title)}${c ? " · " + esc(c) : ""} · с ${fmt(p)}</small></span>${icon("chev","sm muted")}</button>`;
}
function hubView(d){
  P.tracks = d.tracks || P.tracks; P.data = d;
  if(mwSync()) setTimeout(render, 0);
  const now = new Date(), n = Math.round((new Date(2026, 11, 14) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  const steps = planSteps(d), nx = planNext(d), nm = mistN(d), past = now >= EN_DAY;
  const row = (k, ic, b, sm, extra) => `<button class="crow" data-cen="${k}" ${extra || ""}><span class="cem">${picSvg(ic)}</span><span class="cct"><b>${b}</b><small>${sm}</small></span>${icon("chev","sm muted")}</button>`;
  let h = `<div class="enhero"><div class="enhl">${past ? "Зачёт" : "До зачёта"}</div><div class="enhd">${past ? "позади" : n > 0 ? n + " дн." : "сегодня"}</div><small>14 декабря, 15:00 · ${EN_PLACE}</small>`;
  if(!past) h += nx ? `<button class="btn wide enhgo" ${goAttr(nx.go)}>Дальше по плану<small>${esc(nx.s.label)}</small></button>` : `<div class="enhok">План на сегодня выполнен. Можно ещё потренироваться ниже.</div>`;
  h += `</div>`;
  h += `<h3 class="ch3">План на сегодня</h3><div class="enplan">` + steps.map(s => { const g = typeof s.go==="function" ? s.go() : s.go;
    return `<div class="enpl${s.done ? " done" : ""}"><button class="enck${s.done ? " on" : ""}" data-enck="${s.key}" data-on="${s.done ? 1 : 0}" aria-label="${s.done ? "Снять отметку" : "Отметить"}">${CHK}</button><button class="enplb" ${goAttr(g)}>${esc(s.label)}</button></div>`; }).join("") + `</div>`;
  const optl = `<small class="enopt">по желанию</small>`, nmw = myWords().length;
  h += `<h3 class="ch3">Учить ${optl}</h3>` + row("memo", "notebook-text", "Памятки", `${(d.memos || []).length} страниц со схемами`) + row("ref", "book-open", "Справочник", "времена, вопросы, глаголы, прилагательные") + row("off", "download", "Работа без интернета", "скачать дорожки и озвучку в телефон") + row("read", "book-open", "Читать", "10 коротких текстов: нажмите на слово, чтобы увидеть перевод")
    + (nmw ? `<button class="crow" data-cset="${MW_SET}"><span class="cem">${picSvg("bookmark")}</span><span class="cct"><b>Мои слова</b><small>${nmw} ${nmw%10===1 && nmw%100!==11 ? "слово" : nmw%10 >= 2 && nmw%10 <= 4 && (nmw%100 < 10 || nmw%100 >= 20) ? "слова" : "слов"}: карточки из слов, которые вы нажимали в текстах</small></span>${icon("chev","sm muted")}</button>`
      : `<div class="crow enmwe"><span class="cem">${picSvg("bookmark")}</span><span class="cct"><b>Мои слова</b><small>нажмите на слово в «Читать», в монологе или в «Продолжи разговор», и оно появится здесь карточкой</small></span></div>`)
    + `<button class="crow" data-enscroll><span class="cem">${picSvg("book-open")}</span><span class="cct"><b>Карточки</b><small>слова и фразы: ниже на этой странице</small></span>${icon("chev","sm muted")}</button>`;
  h += `<h3 class="ch3">Тренироваться</h3>` + (d.fu ? `<button class="crow enreh" data-cen="reh"><span class="cem">${picSvg("clipboard-list")}</span><span class="cct"><b>Репетиция зачёта</b><small>${LS.get("enReh", null) ? "прошлый раз: беседа " + LS.get("enReh", null).s.ok + " из " + LS.get("enReh", null).s.n + ", письменно " + LS.get("enReh", null).w.ok + " из " + LS.get("enReh", null).w.n : "10 вопросов вслух и 15 заданий на 15 минут"}</small></span>${icon("chev","sm muted")}</button>` : "") + row("ex", "dumbbell", "Тренажёр", `${exItems(d).length} заданий по ступеням`)
    + row("exs", "triangle-alert", "Мои ошибки", nm ? `${nm} ${nm%10===1 && nm%100!==11 ? "задание ждёт" : "заданий ждут"} повторения` : "ошибок нет", `data-exlv="mist"`)
    + (d.diag ? row("diag", "clipboard-list", "Проверка базы", (() => { const s = dgStat(d); return s.wd.length + s.vd.length ? `слова ${s.wk.length} из ${s.wd.length} · глаголы ${s.vk.length} из ${s.vd.length}` : `${dgW(d).length} слов и ${dgV(d).length} глаголов в трёх формах`; })()) : "")
    + row("test", "notebook-pen", "Пробный тест", "как письменное задание, ответы скрыты") + row("ft", "clipboard-list", "Пробный тест как File Test", "грамматика, лексика, произношение, чтение, письмо");
  const nTr = (d.tracks || []).filter(x => x.file).length;
  h += `<h3 class="ch3">Говорить и слушать ${optl}</h3>` + (d.fu ? row("fu", "messages-square", "Продолжи разговор", "вопрос, ваш ответ и вопросы-продолжения") : "") + row("tell", "timer", "Рассказать монолог", "три круга по времени: 3:00, 2:00, 1:30") + row("mono", "message-circle", "Шёпотом за мной", "фразы монолога по одной, текст и перевод")
    + resumeRow(d) + row("listen", "headphones", "Слушать", `${nTr} дорожек, играют подряд`);
  return h;
}

function levelsView(d){
  const pr = exProg(), lv = exLevels(d), its = exItems(d), S = lvStat(d), nm = mistN(d), sz = exSize();
  const cur = S.find(s => !s.done);
  let a = 0, c = 0; Object.values(pr).forEach(r => { if(r){ a += r.a || 0; c += r.c || 0; } });
  let h = crumb() + head("dumbbell", "Тренажёр", `${its.length} заданий · усвоено ${S.reduce((x, y) => x + y.m, 0)}` + (a ? ` · верно ${Math.round(c / a * 100)}%` : ""));
  h += `<div class="exseg" role="group" aria-label="Размер сессии"><span>Сессия</span><button class="${sz===10 ? "on" : ""}" data-exsz="10">10 заданий</button><button class="${sz===5 ? "on" : ""}" data-exsz="5">5 минут · 5 заданий</button></div>`;
  h += `<button class="crow" data-cen="exs" data-exlv="mix"><span class="cem">${picSvg("repeat")}</span><span class="cct"><b>Микс</b><small>вперемешку из ступеней, которые вы уже начали</small></span>${icon("chev","sm muted")}</button>`;
  if(nm) h += `<button class="crow exmist" data-cen="exs" data-exlv="mist"><span class="cem">${picSvg("triangle-alert")}</span><span class="cct"><b>Мои ошибки</b><small>${nm} ${nm%10===1 && nm%100!==11 ? "задание ждёт" : "заданий ждут"} повторения</small></span>${icon("chev","sm muted")}</button>`;
  h += `<h3 class="ch3">Путь</h3><ol class="expath">` + lv.map((l, k) => {
    const s = S[k], cls = s.done ? "done" : cur && cur.id===l.id ? "now" : "next", mp = EX_MEMO[l.id] ? memoOf(d, EX_MEMO[l.id]) : null;
    return `<li class="exstep ${cls}"><span class="exnode">${s.done ? CHK : k + 1}</span><div class="exsc"><button class="exstepb" data-cen="exs" data-exlv="${l.id}"><i>${esc(l.g)}</i><b>${esc(l.n)}</b><small>${esc(l.d)}</small>
      <small class="exst">${s.seen ? `верно ${s.pct != null ? s.pct : 0}% · усвоено ${s.m} из ${l.c}` : `${l.c} заданий`}</small><span class="exprog"><i style="width:${l.c ? Math.round(s.m / l.c * 100) : 0}%"></i></span></button>`
      + (mp ? `<button class="exmemo" data-cen="memo:${esc(mp.id)}">Памятка: ${esc(mp.title)}</button>` : "") + `</div></li>`; }).join("") + `</ol>`;
  return h;
}
function askBody(d, S, it){
  const fb = S.stage==="fb";
  if(it.k==="c"){
    return `<div class="exopts">` + S.ord.map(k => { let cl = "exopt";
      if(fb){ if(k === it.a) cl += " ok"; else if(k === S.val) cl += " bad"; else cl += " dim"; } else if(k === S.sel) cl += " sel";
      return `<button class="${cl}" data-exopt="${k}" ${fb ? "disabled" : ""} lang="${it.tx ? "ru" : "en"}">${esc(it.o[k])}</button>`; }).join("") + `</div>`;
  }
  if(it.k==="o"){
    const bl = S.built.map((k, n) => `<button class="exchip on" data-exun="${n}" ${fb ? "disabled" : ""} lang="en">${esc(it.words[k])}</button>`).join("");
    const pl = S.pool.map(k => `<button class="exchip${S.built.includes(k) ? " used" : ""}" data-exadd="${k}" ${fb || S.built.includes(k) ? "disabled" : ""} lang="en">${esc(it.words[k])}</button>`).join("");
    return `<div class="exbuilt${fb ? (S.ok ? " ok" : " bad") : ""}">${bl || `<span class="muted small">Нажимайте на слова по порядку</span>`}</div><div class="expool">${pl}</div>`
      + (fb || !S.built.length ? "" : `<div class="btnrow"><button class="btn ghost small" data-exclear>Сначала</button></div>`);
  }
  const help = it.words && !fb ? `<div class="expool exhelp">${it.words.map(w => `<button class="exchip" data-exhelp="${esc(w)}" lang="en">${esc(w)}</button>`).join("")}</div>` : "";
  return help + `<input id="exin" class="exin${fb ? (S.ok ? " ok" : " bad") : ""}" type="text" lang="en" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="Впишите ответ" value="${fb && S.val != null ? esc(S.val) : ""}" ${fb ? "readonly" : ""}>`;
}
function readyNow(S, it){
  if(it.k==="c") return S.sel != null;
  if(it.k==="o") return it.x ? S.built.length > 0 : S.built.length === it.words.length;
  const i = $$("exin"); return !!(i && normA(i.value));
}
function errOf(d, it, S){ if(!it.ee || S.val==null) return null; return it.k==='c' ? it.ee[String(S.val)] : it.ee[normA(String(S.val))]; }
function fbPanel(d, S, it){
  let h = "";
  if(S.ok){
    const full = fullSent(it);
    h += `<div class="exfh">Верно</div>` + (full ? `<div class="exfull" lang="en" data-tsent>${full}</div>` : (it.k!=="c" ? `<div class="exfull" lang="en">${hlText(rightOf(it))}</div>` : ""))
      + `<p class="exwhy">${hlText(it.w)}</p>`
      + `<div class="exkg"><span>Как ответили?</span><button class="${S.gu ? "" : "on"}" data-exg="0">Знала</button><button class="${S.gu ? "on" : ""}" data-exg="1">Угадала</button></div>`;
  } else {
    const rt = it.k==="c" ? it.o[it.a] : bestVariant(it, S.val || ""), usr = it.k==="c" ? (S.val != null ? it.o[S.val] : "") : (S.val || "");
    const latin = /[A-Za-z]/.test(rt) && !it.tx, df = latin && usr ? wdiff(usr, rt) : null;
    h += `<div class="exfh">Пока не так</div>`;
    h += `<div class="exuser">${S.skip || !usr ? "<span class=\"muted\">Вы ответили: не знаю</span>" : `<span class="muted">Ваш ответ:</span> <span lang="${latin ? "en" : "ru"}">${df ? wordsHtml(df.ua, "bad") : esc(usr)}</span>`}</div>`
      + `<div class="exright" lang="${latin ? "en" : "ru"}"><span class="muted">Правильно:</span> <b>${df ? wordsHtml(df.rb, "miss") : esc(rt)}</b></div>`
      + `<p class="exwhy">${hlText(it.w)}</p>`;
  }
  const eid = S.ok ? null : errOf(d, it, S), er = eid && d.errs && d.errs[eid];
  if(er) h += `<div class="exerr"><b>Почему неправильно: ${esc(er.t)}</b>${er.m.split("\n").map(l => /^Неверно:/.test(l) ? `<div><span class="rno">Неверно</span> <span lang="en" class="rbad">${esc(l.replace(/^Неверно:\s*/, ""))}</span></div>` : /^Верно:/.test(l) ? `<div><span class="rok">Верно</span> <span lang="en" class="rgood">${esc(l.replace(/^Верно:\s*/, ""))}</span></div>` : `<p>${esc(l)}</p>`).join("")}</div>`;
  h += `<button class="btn ghost small exref" ${refGoAttr(er && er.r ? er.r : refLinkFor(it))}>Подробнее в справочнике</button>`;
  if(it.tx) h += `<button class="btn ghost small exshowb" data-exshow>Показать текст</button><div class="exfull exshowt" lang="en" hidden><b>${esc(it.tx)}</b></div>`;
  return h;
}
function sessView(d){
  if(X.start){ const m = X.start; X.start = null; X.sess = newSess(d, m); }
  const S = X.sess; if(!S) return levelsView(d);
  const back = `<button class="ccrumb" data-cback>${icon("back","sm")} Ступени</button>`;
  if(S.stage==="end") return endView(d, S, back);
  const it = exIdx(d)[S.q[S.i]], lv = exLevels(d).find(l => l.id===it.l) || {}, fb = S.stage==="fb";
  let h = back + `<div class="exbar"><span class="exbarb"><i style="width:${Math.round((S.i + (fb ? 1 : 0)) / S.q.length * 100)}%"></i></span><span>${S.i + 1} из ${S.q.length}</span></div>`
    + `<div class="exlv">${S.mode==="mist" ? "Мои ошибки" : S.mode==="mix" ? "Микс · " + esc(lv.n || "") : esc(lv.g || "") + " · " + esc(lv.n || "")}</div><div class="exq" ${it.au ? "" : 'lang="en"'}>${fmtQ(it.q)}</div>`
    + (it.au ? `<button class="btn ghost exlisten" data-explay="${esc(it.au)}">${picSvg("headphones")} Послушать</button>` : "") + askBody(d, S, it) + `<div class="exspace"></div>`;
  h += fb ? `<div class="exdock fb"><div class="exdin"><div class="exfbp ${S.ok ? "ok" : "bad"}">${fbPanel(d, S, it)}<button class="btn wide exnext" data-exnext>Дальше</button></div></div></div>`
    : `<div class="exdock"><div class="exdin"><button class="btn wide exchk" data-excheck ${readyNow(S, it) ? "" : "disabled"}>Проверить</button>${it.k==="c" ? "" : `<button class="btn ghost wide exidk" data-exskip>Не знаю</button>`}</div></div>`;
  return h;
}
function endView(d, S, back){
  const ids = Object.keys(S.first), ok = ids.filter(i => S.first[i]).length, bad = ids.filter(i => !S.first[i]), ix = exIdx(d), nm = mistN(d), nx = planNext(d);
  let h = back + head("circle-check", "Готово", `верно ${ok} из ${ids.length}`);
  h += `<div class="exprog big"><i style="width:${ids.length ? Math.round(ok / ids.length * 100) : 0}%"></i></div>`;
  if(bad.length) h += `<h3 class="ch3">Что стоит повторить</h3>` + bad.map(i => { const it = ix[i], lat = it.k!=="c" || !it.tx; return `<div class="exmiss"><div class="exq sm" ${lat ? 'lang="en"' : ""}>${fmtQ(it.q)}</div><div class="exright" ${lat ? 'lang="en"' : ""}><b>${hlText(rightOf(it))}</b></div><p class="exwhy">${hlText(it.w)}</p></div>`; }).join("");
  else h += `<p class="muted">Без ошибок. Можно переходить дальше.</p>`;
  h += `<div class="btnrow">` + (nx ? `<button class="btn wide" ${goAttr(nx.go)}>Дальше по плану<small>${esc(nx.s.label)}</small></button>` : "")
    + `<button class="btn ${nx ? "ghost" : ""}" data-exmore="${S.mode}">Ещё ${exSize()}</button>${nm && S.mode!=="mist" ? `<button class="btn ghost" data-exmore="mist">Мои ошибки (${nm})</button>` : ""}<button class="btn ghost" data-cback>К ступеням</button></div>`;
  return h;
}
function focusIn(){ const i = $$("exin"); if(i && !i.readOnly){ try{ i.focus({preventScroll:true}); }catch(e){} } else { const b = document.querySelector(".exnext"); if(b) try{ b.focus({preventScroll:true}); }catch(e){} } }
const QA = new Audio();
function playQ(src){ try{ QA.pause(); srcTo(QA, src, () => { try{ QA.currentTime = 0; }catch(e){} QA.play().catch(() => toast("Не получилось запустить звук — нажмите ещё раз")); }); }catch(e){} }
const act = fn => { fn(); render(); setTimeout(focusIn, 60); setTimeout(autoPlay, 120); };
function autoPlay(){ const S = X.sess; if(!S || S.stage!=="ask" || !P.data) return; const it = exIdx(P.data)[S.q[S.i]]; if(it && it.au && S.pl !== S.i + ":" + S.q.length){ S.pl = S.i + ":" + S.q.length; playQ(it.au); } }


// ---------- памятки ----------
function memoListView(d){
  const ms = d.memos || [];
  if(!ms.length) return crumb() + head("notebook-text", "Памятки", "схемы и правила") + `<div class="endoc"><p class="muted">Памятки появятся позже.</p></div>`;
  return crumb() + head("notebook-text", "Памятки", `${ms.length} страниц со схемами`) + ms.map(m => `<button class="crow" data-cen="memo:${esc(m.id)}"><span class="cem">${picSvg("notebook-text")}</span><span class="cct"><b>${esc(m.title)}</b></span>${icon("chev","sm muted")}</button>`).join("");
}
function memoView(d, id, old){
  if(!old && d.gram && d.gram.pages && d.gram.pages[id]){ P.gmId = id; return gramView(d, id); }
  const m = (d.memos || []).find(x => x.id===id); if(!m) return memoListView(d);
  { const mv = LS.get("enMemo", {}) || {}; if(!mv[id]){ mv[id] = 1; LS.set("enMemo", mv); } }
  const i = d.memos.indexOf(m), nx = d.memos[i + 1];
  return `<button class="ccrumb" data-cback>${icon("back","sm")} Памятки</button>`
    + `<iframe class="enmemo" sandbox="allow-same-origin" title="${esc(m.title)}" srcdoc="${esc(m.html)}"></iframe>`
    + (nx ? `<button class="btn ghost wide" data-cen="memo:${esc(nx.id)}">Дальше: ${esc(nx.title)}</button>` : "");
}
// ---------- памятки по временам: конструктор «кто / + − ? / глагол» и теория (данные: english.json -> gram, собирает _build/gram.py) ----------
const GM = {s:0, m:"+", v:0, t:"ps", q:{}};
const gmRu = () => LS.get("enGrRu", true) !== false;
const lcp = (a, b) => { let i = 0; while(i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
const gmEnd = (w, base) => { const k = lcp(w, base); if(w === "has" || k < 2 || (w.length - k > 3 && !/ing$|ed$/.test(w))) return [["", w]]; return [[w.slice(0, k), w.slice(k)]]; };
function gmBuild(G, t, vi, si, m){
  const v = G.verbs[vi], S = G.subj[si], s3 = si >= 2 && si <= 4, sub = S[0], subC = sub === "I" ? "I" : sub;
  const T = G.time[t], st = v.st && (t === "pc" || t === "pstc");
  if(st) return {stat:true, v};
  const be = t === "pc" ? (si === 0 ? "am" : s3 ? "is" : "are") : (si === 0 || s3 ? "was" : "were");
  const tok = [];   // [текст, класс]: hv — помощник, he — окончание / особая форма
  const word = (w, base) => { gmEnd(w, base).forEach(([a, b]) => { tok.push([a, ""]); tok.push([b, "he"]); }); };
  const objT = v.whr === "obj" && m === "wh" ? "" : v.obj, timT = v.whr === "t" && m === "wh" ? "" : T[0];
  const tail = () => { if(objT) tok.push([" " + objT, ""]); if(timT) tok.push([" " + timT, ""]); };
  const q = m === "?" || m === "wh", wh = m === "wh" ? v.wh + " " : "";
  let why = "", aux = "";
  if(t === "ps"){
    aux = s3 ? "does" : "do";
    if(m === "+"){ tok.push([subC + " ", ""]); if(s3) word(v.s3, v.v); else tok.push([v.v, ""]); tail(); why = s3 ? `${sub} = he / she / it, поэтому к глаголу добавляем -s: ${v.s3}.` : `${sub}: глагол без изменений.`; }
    else if(m === "−"){ tok.push([subC + " ", ""]); tok.push([s3 ? "doesn't" : "don't", "hv"]); tok.push([" " + v.v, ""]); tail(); why = s3 ? `${sub} → doesn't. -s ушло к doesn't, глагол чистый: ${v.v}.` : `${sub} → don't + глагол.`; }
    else { tok.push([wh, ""]); tok.push([wh ? aux : aux[0].toUpperCase() + aux.slice(1), "hv"]); tok.push([" " + sub + " " + v.v, ""]); tail(); why = s3 ? `Вопрос: ${wh ? v.wh + " + " : ""}does + ${sub} + глагол без -s (${v.v}).` : `Вопрос: ${wh ? v.wh + " + " : ""}do + ${sub} + глагол.`; }
  } else if(t === "pc" || t === "pstc"){
    aux = be;
    if(m === "+"){ tok.push([subC + " ", ""]); tok.push([be, "hv"]); tok.push([" ", ""]); word(v.ing, v.v); tail(); why = `${sub} → ${be}, и к глаголу -ing: ${v.ing}.`; }
    else if(m === "−"){ tok.push([subC + " ", ""]); tok.push([be + " not", "hv"]); tok.push([" ", ""]); word(v.ing, v.v); tail(); why = `not ставим после ${be}. -ing остаётся.`; }
    else { tok.push([wh, ""]); tok.push([wh ? be : be[0].toUpperCase() + be.slice(1), "hv"]); tok.push([" " + sub + " ", ""]); word(v.ing, v.v); tail(); why = `Вопрос: ${be} переходит в начало${wh ? ", после " + v.wh : ""}, -ing остаётся.`; }
  } else {
    aux = "did"; const reg = /ed$/.test(v.past);
    if(m === "+"){ tok.push([subC + " ", ""]); if(reg) word(v.past, v.v); else tok.push([v.past, "he"]); tail(); why = reg ? `Правильный глагол: + ed → ${v.past}. Для всех одинаково.` : `Неправильный глагол: ${v.v} → ${v.past} (2-я форма). Для всех одинаково.`; }
    else if(m === "−"){ tok.push([subC + " ", ""]); tok.push(["didn't", "hv"]); tok.push([" " + v.v, ""]); tail(); why = `didn't + начальная форма: ${v.v}, не ${v.past}.`; }
    else { tok.push([wh, ""]); tok.push([wh ? "did" : "Did", "hv"]); tok.push([" " + sub + " " + v.v, ""]); tail(); why = `Вопрос: ${wh ? v.wh + " + " : ""}did + кто + начальная форма (${v.v}, не ${v.past}).`; }
  }
  let en = tok.map(([a, c]) => a ? (c ? `<span class="${c}">${esc(a)}</span>` : esc(a)) : "").join("");
  en = en.replace(/^(<span class="hv">)?([a-z])/, (x, sp, ch) => (sp || "") + ch.toUpperCase()) + (q ? "?" : ".");
  // русский
  const rf = t === "ps" ? v.rp : t === "pc" ? (v.rpc || v.rp) : t === "pst" ? v.rpa : (v.rpac || v.rpa);
  const rv = (m === "−" ? "не " : "") + rf[si], rs = S[1], ro = objT ? v.ru : "", rt = timT ? T[1] : "";
  let ru = "";
  const wr = m === "wh" ? v.whru + " " : "";
  if(t === "ps") ru = `${wr}${rs} ${rv}${ro ? " " + ro : ""}${rt ? " " + rt : ""}`;
  else if(t === "pc") ru = `${wr}${rs}${rt ? " " + rt : ""} ${rv}${ro ? " " + ro : ""}`;
  else ru = `${wr}${rt ? rt + " " : ""}${rs} ${rv}${ro ? " " + ro : ""}`;
  ru = ru.replace(/\s+/g, " ").trim(); ru = ru[0].toUpperCase() + ru.slice(1) + (q ? "?" : ".");
  let ans = null;
  if(m === "?"){
    const ai = si === 0 ? 1 : si === 1 ? 0 : si, as = G.subj[ai][0], a3 = ai >= 2 && ai <= 4;
    const ax = t === "ps" ? (a3 ? "does" : "do") : t === "pst" ? "did" : t === "pc" ? (ai === 0 ? "am" : a3 ? "is" : "are") : (ai === 0 || a3 ? "was" : "were");
    ans = [`Yes, ${as} ${ax}.`, ax === "am" ? "No, I'm not." : `No, ${as} ${({do:"don't", does:"doesn't", did:"didn't", is:"isn't", are:"aren't", was:"wasn't", were:"weren't"})[ax]}.`];
  }
  return {en, ru, why, ans};
}
function gmTimeline(k){
  const W = 300, y = 34, ax = `<line x1="10" y1="${y}" x2="290" y2="${y}" stroke="currentColor" stroke-width="1.5"/><path d="M290 ${y} l-7 -4 v8z" fill="currentColor"/>`;
  const now = `<line x1="200" y1="${y - 12}" x2="200" y2="${y + 12}" stroke="var(--accent)" stroke-width="2"/><text x="200" y="${y + 26}" text-anchor="middle" font-size="11" fill="var(--accent)">сейчас</text>`;
  const past = `<text x="70" y="${y + 26}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7">прошлое</text>`;
  const X = (x, c) => `<path d="M${x - 6} ${y - 6} l12 12 M${x + 6} ${y - 6} l-12 12" stroke="${c || "var(--accent)"}" stroke-width="2.4" stroke-linecap="round"/>`;
  const wave = (a, b) => { let d = `M${a} ${y}`; for(let x = a; x < b; x += 12) d += ` q3 -8 6 0 q3 8 6 0`; return `<path d="${d}" fill="none" stroke="#b07cd6" stroke-width="2.4"/>`; };
  let body = "";
  if(k === "habit") body = [40, 80, 120, 160, 200, 240].map(x => X(x, x === 200 ? "var(--accent)" : "#b07cd6")).join("") + `<text x="140" y="12" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7">снова и снова: обычно, каждый день</text>`;
  else if(k === "now") body = wave(176, 226) + `<text x="200" y="12" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7">идёт прямо сейчас</text>`;
  else if(k === "past") body = X(80) + `<text x="80" y="12" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7">случилось и закончилось</text>`;
  else if(k === "pastnow") body = wave(50, 120) + X(90, "var(--accent)") + `<text x="90" y="12" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7">шло — и тут что-то случилось</text>`;
  else return "";
  return `<svg viewBox="0 0 ${W} 64" style="width:100%;max-width:420px;display:block;margin:6px auto;color:var(--ink)">${ax}${body}${now}${k === "past" || k === "pastnow" ? past : ""}</svg>`;
}
function gmWidget(G, fixed){
  const t = fixed || GM.t, r = gmBuild(G, t, GM.v, GM.s, GM.m), ru = gmRu();
  const seg = (k, items, cur) => `<div class="enseg" style="margin:6px 0">` + items.map(([v, lb]) => `<button class="${String(cur) === String(v) ? "on" : ""}" data-gm="${k}:${v}" ${lb.length > 6 ? "" : 'style="flex:0 1 auto;min-width:44px"'}>${lb}</button>`).join("") + `</div>`;
  const ctl = (fixed ? "" : `<div class="muted small">Время</div>` + seg("t", Object.keys(G.tname).map(k => [k, G.tname[k]]), t))
    + `<div class="muted small">Кто</div>` + seg("s", G.subj.map((x, i) => [i, x[0]]), GM.s)
    + `<div class="muted small">Форма</div>` + seg("m", [["+", "+ утверждение"], ["−", "− отрицание"], ["?", "? вопрос"], ["wh", "Wh-вопрос"]], GM.m)
    + `<div class="muted small">Глагол</div>` + seg("v", G.verbs.map((x, i) => [i, x.v]), GM.v);
  let h = `<div class="endoc gmw" style="border:1.5px solid var(--accent);border-radius:14px"><div style="padding:12px;border-radius:12px;background:var(--accent-soft);margin-bottom:10px">`;
  if(r.stat) h += `<div lang="en" style="font-size:19px;font-weight:600">I like it.</div><p style="margin:6px 0 0">${esc(r.v.v)} — глагол состояния. В ${esc(G.tname[t])} его не ставят: даже про «сейчас» говорят I like it, а не I am liking it. Выберите другой глагол.</p>`;
  else h += `<div lang="en" style="font-size:20px;font-weight:600;line-height:1.35">${r.en}</div>` + (ru ? `<div style="margin-top:4px;color:var(--muted)">${esc(r.ru)}</div>` : "")
    + (r.ans ? `<div lang="en" style="margin-top:8px;font-size:15px"><b>Коротко:</b> ${hlText(r.ans[0])} / ${hlText(r.ans[1])}</div>` : "")
    + `<p style="margin:8px 0 0;font-size:14.5px"><b>Почему так:</b> ${esc(r.why)}</p>`;
  h += `</div>` + ctl + `<div class="btnrow" style="margin-top:8px;align-items:center;gap:10px"><span class="small muted"><span class="hv">помощник</span> · <span class="he">окончание</span></span><button class="btn ghost small" data-gm="ru">${ru ? "Скрыть перевод" : "Показать перевод"}</button></div></div>`;
  return h;
}
function gramView(d, id){
  const G = d.gram, p = G.pages[id], ms = d.memos || [], i = ms.findIndex(m => m.id === id), nx = ms[i + 1];
  { const mv = LS.get("enMemo", {}) || {}; if(!mv[id]){ mv[id] = 1; LS.set("enMemo", mv); } }
  if(p.t !== "all") GM.t = p.t;
  const sec = t => `<h3 class="ch3">${t}</h3>`;
  let h = `<button class="ccrumb" data-cback>${icon("back","sm")} Памятки</button>` + head("notebook-text", esc(p.title), esc(p.ru || ""));
  h += `<div class="endoc"><p style="font-size:16.5px;margin:0">${esc(p.short)}</p>${gmTimeline(p.tl)}</div>`;
  h += sec("Собери предложение") + gmWidget(G, p.t === "all" ? null : p.t);
  if(p.t === "all"){
    h += sec("Все четыре времени рядом") + `<div class="endoc">` + ["ps", "pc", "pst", "pstc"].map(t => { const r = gmBuild(G, t, GM.v, GM.s, "+"); return r.stat ? "" : `<div style="margin:6px 0"><b>${esc(G.tname[t])}</b><div lang="en" style="font-size:16px">${r.en}</div></div>`; }).join("") + `</div>`;
  }
  if(p.when) h += sec("Когда используем") + `<div class="endoc">` + p.when.map(w => `<div style="margin:0 0 12px"><b>${esc(w.h)}</b><div lang="en" data-tsent style="font-size:16px">${tapG(w.en)}</div><div class="muted small">${esc(w.ru)}</div></div>`).join("") + `</div>`;
  if(p.signals) h += sec("Слова-подсказки") + `<div class="endoc"><div style="display:flex;flex-wrap:wrap;gap:6px">` + p.signals.map(x => `<span style="padding:5px 10px;border-radius:999px;background:var(--accent-soft)"><b lang="en">${esc(x.en)}</b> <span class="muted small">${esc(x.ru)}</span></span>`).join("") + `</div>${p.signal_note ? `<p style="margin:10px 0 0">${hlText(p.signal_note)}</p>` : ""}</div>`;
  if(p.form) h += sec("Как строить") + `<div class="endoc"><table style="width:100%;border-collapse:collapse"><tbody>` + p.form.map(f => `<tr><td style="width:2.2em;font-weight:700;font-size:18px;vertical-align:top;padding:6px 0">${esc(f.k)}</td><td style="padding:6px 0">${hlText(f.f)}<div lang="en" style="font-size:16px">${hlText(f.ex)}</div></td></tr>`).join("") + `</tbody></table>`
    + (p.short_ans ? `<p style="margin:10px 0 4px"><b>Короткие ответы</b></p>` + p.short_ans.map(a => `<div lang="en" style="margin:3px 0">${hlText(a.q)} — ${hlText(a.y)} / ${hlText(a.n)}</div>`).join("") : "")
    + (p.key ? `<p style="margin:12px 0 0;padding:10px;border-radius:10px;background:var(--accent-soft)">${hlText(p.key)}</p>` : "") + `</div>`;
  if(p.spell) h += sec("Правописание") + `<div class="endoc">` + p.spell.map(x => `<div style="margin:4px 0"><b>${esc(x.r)}:</b> <span lang="en">${hlText(x.ex)}</span></div>`).join("") + (p.stative ? `<p style="margin:10px 0 0">${hlText(p.stative)}</p>` : "") + `</div>`;
  if(p.contrast) h += sec("Не путать с " + esc(p.contrast.other)) + `<div class="endoc"><div lang="en" style="margin:4px 0">${hlText(p.contrast.a)}</div><div lang="en" style="margin:4px 0">${hlText(p.contrast.b)}</div></div>`;
  if(p.errs) h += sec("Частые ошибки") + `<div class="endoc">` + p.errs.map(e => `<div style="margin:0 0 10px"><div><span class="rno">Неверно</span> <span lang="en" class="rbad">${esc(e.bad)}</span></div><div><span class="rok">Верно</span> <span lang="en" class="rgood">${hlText(e.good)}</span></div><div class="muted small">${esc(e.why)}</div></div>`).join("") + `</div>`;
  if(p.quiz){
    const st = GM.q[id] = GM.q[id] || {};
    h += sec("Проверь себя") + `<div class="endoc">` + p.quiz.map((q, qi) => { const a = st[qi];
      return `<div style="margin:0 0 14px"><div lang="en" style="font-size:16px;margin-bottom:6px">${fmtQ(q.q)}</div><div class="exopts">` + q.o.map((o, oi) => { let cl = "exopt"; if(a != null){ if(oi === q.a) cl += " ok"; else if(oi === a) cl += " bad"; else cl += " dim"; }
        return `<button class="${cl}" data-gmq="${qi}:${oi}" lang="en" ${a != null ? "disabled" : ""}>${esc(o)}</button>`; }).join("") + `</div>` + (a != null ? `<p class="exwhy" style="margin:6px 0 0">${a === q.a ? "Верно. " : "Правильно: " + esc(q.o[q.a]) + ". "}${hlText(q.w)}</p>` : "") + `</div>`; }).join("")
      + (Object.keys(st).length ? `<button class="btn ghost small" data-gmq="reset">Пройти ещё раз</button>` : "") + `</div>`;
  }
  h += `<div class="btnrow">` + (nx ? `<button class="btn ghost wide" data-cen="memo:${esc(nx.id)}">Дальше: ${esc(nx.title)}</button>` : "") + `<button class="btn ghost small" data-cen="memoold:${esc(id)}">Старая версия (схема одной страницей)</button></div>`;
  return h;
}
document.addEventListener("click", e => {
  if(state.screen!=="cards" || !P.data) return;
  const b = e.target.closest("[data-gm],[data-gmq]"); if(!b) return;
  if(b.dataset.gm){ const [k, v] = b.dataset.gm.split(":");
    if(k === "ru"){ LS.set("enGrRu", !gmRu()); render(); return; }
    if(k === "s" || k === "v") GM[k] = +v; else GM[k] = v; render(); return; }
  const sub = P.gmId; if(!sub) return;
  if(b.dataset.gmq === "reset"){ GM.q[sub] = {}; render(); return; }
  const [qi, oi] = b.dataset.gmq.split(":").map(Number); GM.q[sub] = GM.q[sub] || {}; if(GM.q[sub][qi] == null){ GM.q[sub][qi] = oi; render(); }
});
function fitMemo(f){ try{ const h = f.contentDocument.documentElement.scrollHeight; if(h) f.style.height = (h + 4) + "px"; }catch(e){} }
document.addEventListener("load", e => { const f = e.target; if(f && f.classList && f.classList.contains("enmemo")){ fitMemo(f); setTimeout(() => fitMemo(f), 300); setTimeout(() => fitMemo(f), 1200); } }, true);
window.addEventListener("resize", () => document.querySelectorAll(".enmemo").forEach(fitMemo));

// ---------- монолог: «Рассказать 4/3/2», «Шёпотом за мной», пробный тест как File Test ----------
const ROUNDS = [180, 120, 90];
const mmss = n => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
const T = {st:"prep", r:0, on:false, hint:false, rec:false, res:[], ctx:null, tm:null, end:0, t0:0, rc:null, stream:null, chunks:[], used:0};
const canRec = () => typeof MediaRecorder !== "undefined" && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
function tAbort(){ clearInterval(T.tm); T.tm = null; T.on = false; try{ if(T.rc && T.rc.state!=="inactive"){ T.rc.onstop = null; T.rc.stop(); } }catch(e){} tStream(); T.rc = null; if(T.st==="run") T.st = "prep"; }
function tStream(){ try{ if(T.stream) T.stream.getTracks().forEach(x => x.stop()); }catch(e){} T.stream = null; }
function tReset(){ tAbort(); T.res.forEach(r => { if(r.url) try{ URL.revokeObjectURL(r.url); }catch(e){} }); T.res = []; T.r = 0; T.st = "prep"; }
async function tStart(){
  T.chunks = []; T.rc = null;
  if(T.rec && canRec()){
    try{
      T.stream = await navigator.mediaDevices.getUserMedia({audio:true});
      T.rc = new MediaRecorder(T.stream); T.rc.ondataavailable = e => { if(e.data && e.data.size) T.chunks.push(e.data); };
      T.rc.start();
    }catch(e){ toast("Микрофон недоступен. Считаем только время"); T.rc = null; tStream(); }
  }
  T.st = "run"; T.on = true; T.t0 = Date.now(); T.end = T.t0 + ROUNDS[T.r] * 1000;
  clearInterval(T.tm); T.tm = setInterval(tTick, 250); render(); tTick();
}
function tTick(){
  const el = $$("tlLeft"); if(!el){ tAbort(); return; }
  const left = Math.max(0, Math.ceil((T.end - Date.now()) / 1000)); el.textContent = mmss(left);
  const bar = $$("tlBar"); if(bar) bar.style.width = Math.round((1 - left / ROUNDS[T.r]) * 100) + "%";
  if(left <= 0) tFinish();
}
function tFinish(){
  if(!T.on) return; T.on = false; clearInterval(T.tm); T.tm = null;
  const used = Math.min(ROUNDS[T.r], Math.round((Date.now() - T.t0) / 1000)), rc = T.rc, done = url => { T.res[T.r] = {used, url, plan:ROUNDS[T.r]}; logInc("tell"); T.st = "done"; tStream(); T.rc = null; render(); };
  if(rc && rc.state!=="inactive"){ rc.onstop = () => { let url = null; try{ if(T.chunks.length) url = URL.createObjectURL(new Blob(T.chunks, {type:rc.mimeType || "audio/webm"})); }catch(e){} done(url); }; try{ rc.stop(); }catch(e){ done(null); } }
  else done(null);
  try{ if(navigator.vibrate) navigator.vibrate(200); }catch(e){}
}
function tellView(d){
  const m = d.mono || {}, ps = m.paras || [], cl = m.clips || [];
  const back = `<button class="ccrumb" data-cback>${icon("back","sm")} Мой монолог</button>`;
  if(T.st==="run" && !T.on) T.st = "prep";
  let h = back + head("timer", "Рассказать монолог", "три круга: 3:00, 2:00, 1:30");
  if(!ps.length) return h + `<div class="endoc"><p class="muted">Монолог ещё не подготовлен для этого упражнения.</p></div>`;
  h += `<p class="muted small enhint">Вы рассказываете один и тот же монолог три раза подряд, и каждый раз времени меньше. Повтор помогает говорить свободнее, а меньше времени заставляет говорить быстрее и без лишних пауз. Так слова начинают приходить сами. Сначала держите перед глазами подсказки, потом пробуйте без них.</p>`;
  const hints = () => `<div class="endoc tlhints" lang="en">` + ps.map(p => T.hint ? `<p data-tsent>${cl.filter(c => c.p===p.p).map(c => tapSent(c.en, glFor(d, null), true)).join(" ")}</p>` : `<p class="tlh"><span>${esc(p.hint)}</span></p>`).join("") + `</div>`;
  const hintBtn = `<button class="btn ghost small" data-tl="hint">${T.hint ? "Спрятать текст" : "Показать весь текст"}</button>`;
  if(T.st==="end"){
    h += `<h3 class="ch3">Что получилось</h3><div class="tlcmp">` + ROUNDS.map((n, i) => { const r = T.res[i];
      return `<div class="tlrow"><b>Раунд ${i + 1}</b><span>${r ? (r.url ? "запись " : "время ") + mmss(r.used) : "пропущен"} из ${mmss(n)}</span>${r && r.url ? `<audio controls preload="none" src="${r.url}"></audio>` : ""}</div>`; }).join("") + `</div>`
      + `<p class="muted small enhint">${T.res.some(r => r && r.url) ? "Послушайте первую и последнюю записи подряд: в последней речь обычно ровнее. " : ""}Не гонитесь за идеалом. Если третий круг прошёл быстрее и спокойнее первого, упражнение сработало. Записи лежат только на этом устройстве, в памяти страницы, и исчезнут, когда вы её закроете.</p>`
      + `<div class="btnrow"><button class="btn" data-tl="again">Ещё раз с начала</button><button class="btn ghost" data-cback>К монологу</button></div>`;
    return h;
  }
  const r = T.r;
  if(T.st==="done"){
    const x = T.res[r] || {};
    h += `<div class="tlbig done"><div class="tlcap">Раунд ${r + 1} из 3 готов</div><div class="tltime sm">${mmss(x.used || 0)}</div></div>`
      + (x.url ? `<audio class="tlaud" controls src="${x.url}"></audio><p class="muted small">Послушайте себя. Запись остаётся только на этом устройстве.</p>` : "")
      + `<div class="btnrow">` + (r < 2 ? `<button class="btn" data-tl="next">Раунд ${r + 2}: ${mmss(ROUNDS[r + 1])}</button>` : `<button class="btn" data-tl="fin">Показать итог</button>`) + `<button class="btn ghost" data-tl="redo">Повторить этот раунд</button></div>`;
    return h;
  }
  const running = T.st==="run";
  h += `<div class="tlbig${running ? " on" : ""}"><div class="tlcap">Раунд ${r + 1} из 3</div><div class="tltime" id="tlLeft">${mmss(running ? Math.max(0, Math.ceil((T.end - Date.now()) / 1000)) : ROUNDS[r])}</div><div class="tlbarw"><i id="tlBar" style="width:0"></i></div>`
    + (running ? `<div class="muted small">${T.rc ? "Идёт запись" : "Говорите"}</div>` : "") + `</div>`;
  if(!running){
    h += `<div class="endoc tlnote">Подсказки: по первым словам каждого абзаца вспомните, о чём говорить.</div>`;
    h += canRec() ? `<label class="tlrec"><input type="checkbox" data-tl="rec" ${T.rec ? "checked" : ""}> Записывать мой голос <small class="muted">микрофон спросит разрешение, когда вы нажмёте «Начать». Запись хранится только на этом устройстве.</small></label>`
      : `<p class="muted small">На этом устройстве запись голоса недоступна, поэтому будет только таймер.</p>`;
  }
  h += hints() + `<div class="btnrow">` + (running ? `<button class="btn" data-tl="stop">Закончить раньше</button>` : `<button class="btn" data-tl="go">Начать</button>`) + hintBtn + `</div>`;
  return h;
}
const SH = {a:new Audio(), mode:"", i:-1, tm:null, ru:false};
const shClips = () => (P.data && P.data.mono && P.data.mono.clips) || [];
function shMark(i, wait){ document.querySelectorAll(".enss").forEach(b => { const on = +b.dataset.enss === i; b.classList.toggle("on", on && !wait); b.classList.toggle("wait", on && !!wait); }); const bt = $$("enTurn"), ba = $$("enAll"); if(bt) bt.textContent = SH.mode==="turn" ? "Остановить" : "По очереди: шёпотом за мной"; if(ba) ba.textContent = SH.mode==="all" ? "Остановить" : "Весь монолог подряд"; }
function shStop(){ clearTimeout(SH.tm); SH.tm = null; try{ SH.a.pause(); }catch(e){} SH.mode = ""; SH.i = -1; shMark(-1); }
function shPlay(i){
  const c = shClips()[i]; if(!c){ shStop(); return; }
  try{ A.pause(); }catch(e){} SH.i = i; shMark(i); srcTo(SH.a, c.a, () => SH.a.play().catch(() => { toast("Не получилось запустить звук — нажмите ещё раз"); shStop(); }));
  const b = document.querySelector(`.enss[data-enss="${i}"]`); if(b && SH.mode!=="one") b.scrollIntoView({block:"center", behavior:"smooth"});
}
SH.a.addEventListener("ended", () => {
  if(!document.querySelector(".enss")){ shStop(); return; }
  const cl = shClips(), c = cl[SH.i];
  if(SH.mode==="one"){ SH.mode = ""; shMark(-1); }
  else if(SH.mode==="all"){ SH.tm = setTimeout(() => { if(SH.mode==="all") SH.i + 1 < cl.length ? shPlay(SH.i + 1) : shStop(); }, 250); }
  else if(SH.mode==="turn"){ shMark(SH.i, true); SH.tm = setTimeout(() => { if(SH.mode==="turn") SH.i + 1 < cl.length ? shPlay(SH.i + 1) : shStop(); }, Math.round((c.d || 2) * 1000 + 500)); }
});
SH.a.addEventListener("error", () => { if(SH.mode){ toast("Фраза не открылась — проверьте интернет"); shStop(); } });
function monoView(d){
  pvWarmIn(d.mono);
  const m = d.mono || {}, tx = (m.text || "").trim(), t11 = (d.tracks || []).find(x => x.id==="11"), cl = m.clips || [];
  const hd = crumb() + head("message-circle", m.title || "Мой монолог", "рассказ о себе на зачёте");
  if(!tx && !cl.length) return hd + `<div class="endoc"><p class="muted">Текст монолога появится позже. Здесь будет рассказ о себе по-английски и его запись: дорожка 11 в разделе «Слушать».</p></div>`;
  let h = hd + `<button class="btn wide" data-cen="tell">${picSvg("timer")} Рассказать монолог: 3, 2, 1,5 минуты</button>`
    + (t11 && hasFile(t11) ? `<button class="btn ghost wide" data-enmono>${picSvg("headphones")} Слушать запись</button>` : "");
  if(!cl.length) return h + `<div class="endoc enmono" lang="en">${tx.split(/\n\s*\n/).map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}</div>`;
  h += `<h3 class="ch3">Шёпотом за мной</h3><p class="muted small enhint">Нажмите на любую фразу, чтобы услышать её. В режиме «по очереди» звучит фраза, потом столько же тишины: повторите её шёпотом, не глядя в текст, если можете.</p>`
    + `<div class="btnrow ensh"><button class="btn" id="enTurn" data-enturn>По очереди: шёпотом за мной</button><button class="btn ghost" id="enAll" data-enall>Весь монолог подряд</button><button class="btn ghost small" data-enru>${SH.ru ? "Скрыть перевод" : "Показать перевод"}</button></div>`;
  const ps = [...new Set(cl.map(c => c.p))];
  h += ps.map(p => `<div class="endoc enpara" lang="en">` + cl.filter(c => c.p===p).map(c => `<button class="enss" data-enss="${cl.indexOf(c)}"><span>${tapSent(c.en, glFor(d, null))}</span>${SH.ru ? `<small lang="ru">${esc(c.ru)}</small>` : ""}</button>`).join("") + `</div>`).join("");
  setTimeout(() => shMark(SH.mode ? SH.i : -1, false), 30);
  return h;
}
function ftView(d){
  const f = d.ft; if(!f) return crumb() + head("clipboard-list", "Пробный тест как File Test", "") + `<div class="endoc"><p class="muted">Тест появится позже.</p></div>`;
  let h = crumb() + head("clipboard-list", "Пробный тест как File Test", `${f.total} баллов · около 60 минут`) + `<div class="endoc enft">${f.html}</div>`
    + `<button class="btn wide${P.ftAns ? " ghost" : ""}" data-enftans>${P.ftAns ? "Скрыть ответы" : "Показать ответы"}</button>`;
  if(P.ftAns) h += `<div class="endoc enans enft">${f.answers}</div>`;
  setTimeout(ftFill, 30); return h;
}
const ftGet = () => LS.get("enFT", {}) || {};
function ftSum(){ const o = ftGet(), t = $$("ftTot"); if(t) t.textContent = Object.keys(o).filter(k => k!=="w").reduce((a, k) => a + (+o[k] || 0), 0); }
function ftFill(){
  const o = ftGet(); document.querySelectorAll("[data-ftsec]").forEach(i => { if(o[i.dataset.ftsec] != null) i.value = o[i.dataset.ftsec]; });
  const w = document.querySelector("[data-ftw]"); if(w){ w.value = o.w || ""; ftWc(); } ftSum();
}
function ftWc(){ const w = document.querySelector("[data-ftw]"), c = $$("ftWc"); if(w && c) c.textContent = (w.value.trim().match(/\S+/g) || []).length; }
// ---------- справочник ----------
const RPAGES = [["ps","clock"],["pc","timer"],["pst","history"],["pcn","hourglass"]];
function refPage(d, id){ return ((d.ref || {}).pages || []).find(p => p.id===id); }
function refLinkFor(it){
  const q = (it.q || "") + " " + (it.w || ""), l = it.l;
  if(/What (is|are|does|do) .*(like|look)|look like/i.test(it.q || "")) return "q:like";
  if(l==="prep") return /home|work|kitchen|table|bus|floor|station|park|Russia|Petersburg|university|floor/i.test(it.q) ? "prep:place" : "prep:time";
  if(l==="adj") return "adj:tbl";
  if(l==="hear") return "q:qw";
  if(l==="5") return "pcn:whenwhile";
  if(l==="6") return /краткий|Yes, I|short/i.test(q) ? "q:short" : "q:order";
  if(l==="2b") return /-ing|удвоен|убира/.test(it.w || "") ? "pc:spell" : "pc:form";
  if(l==="2a" || l==="1") return /-es|ies/.test(it.w || "") ? "ps:spell" : "ps:form";
  if(l==="4a") return /неправильн|irregular/i.test(it.w || "") ? "irr:all" : "pst:form";
  if(l==="4b") return "pcn:form";
  return "ref";
}
function refGoAttr(link){ return `data-cen="${link==="ref" ? "ref" : "ref:" + link}"`; }
const rfrow = (sub, ic, b, sm) => `<button class="crow" data-cen="${sub}"><span class="cem">${picSvg(ic)}</span><span class="cct"><b>${b}</b><small>${sm}</small></span>${icon("chev","sm muted")}</button>`;
function pickHtml(d){
  const R = d.ref, pk = X.pk || {};
  const opt = (k, v, t, sm) => `<button class="rfopt${pk[k]===v ? " on" : ""}" data-rfpk="${k}:${v}"><b>${t}</b>${sm ? `<small>${sm}</small>` : ""}</button>`;
  let h = `<div class="rfq1">Когда это происходит?</div><div class="rfopts">` + opt("w", "hab", "Обычно, всегда", "привычка, факт") + opt("w", "now", "Прямо сейчас", "идёт в этот момент") + opt("w", "past", "В прошлом", "уже было") + `</div>`;
  let res = pk.w==="hab" ? "ps" : pk.w==="now" ? "pc" : null;
  if(pk.w==="past"){
    h += `<div class="rfq1">Что важно?</div><div class="rfopts">` + opt("m", "ev", "Событие, что сделала", "закончилось, как факт") + opt("m", "pr", "Процесс в тот момент", "что делала тогда") + `</div>`;
    if(pk.m) res = pk.m==="ev" ? "pst" : "pcn";
  }
  if(res){
    const g = R.grid.find(x => x.p===res);
    h += `<div class="rfres"><div class="rfrn">${esc(g.name)}</div><div class="rfm"><span class="rb h">${esc(g.helper)}</span></div><div class="rfrl" lang="en">+ ${esc(g.plus)}<br>− ${esc(g.minus)}<br>? ${esc(g.q)}</div><div class="rfrx" lang="en">${esc(g.ex)}</div><button class="btn small" data-cen="ref:${res}">Открыть страницу</button></div>`;
  }
  return h;
}
function refHome(d){
  const R = d.ref; if(!R) return crumb() + `<p class="muted">Справочник не загрузился.</p>`;
  let h = crumb() + head("book-open", "Справочник", "правила, таблицы, слова");
  h += `<input class="rfq big" id="rfs" data-rfs type="search" placeholder="Найти: yesterday, while, went" autocapitalize="off" autocorrect="off" spellcheck="false"><div id="rfres" class="rfsres"></div>`;
  h += `<h3 class="ch3">Какое время мне нужно?</h3><div id="rfpk" class="rfpk">${pickHtml(d)}</div>`;
  h += `<h3 class="ch3">Четыре времени рядом</h3><div class="rfgrid">` + R.grid.map(g => `<button class="rfcell" data-cen="ref:${g.p}"><b>${esc(g.name)}</b><span class="rb h">${esc(g.helper)}</span><small lang="en">+ ${esc(g.plus)}<br>− ${esc(g.minus)}<br>? ${esc(g.q)}</small><small class="rfmk" lang="en">${esc(g.mark)}</small><i lang="en">${esc(g.ex)}</i></button>`).join("") + `</div>`;
  h += `<h3 class="ch3">Ещё</h3>` + R.pages.filter(p => !RPAGES.some(r => r[0]===p.id)).map(p => rfrow("ref:" + p.id, p.ico, esc(p.title), esc(p.sub))).join("")
    + rfrow("cheat", "file-text", "Всё на одной странице", "прежняя шпаргалка");
  return h;
}
function chkHtml(d, ids){
  const ix = exIdx(d); const its = ids.map(i => ix[i]).filter(Boolean); if(!its.length) return "";
  return `<h3 class="rfh">Проверь себя</h3>` + its.map(it => `<div class="rfck" data-rfid="${esc(it.id)}"><div class="exq sm" lang="en">${fmtQ(it.q)}</div><div class="rfcko">` + it.o.map((o, k) => `<button data-rfck="${esc(it.id)}|${k}" lang="en">${esc(o)}</button>`).join("") + `</div><p class="rfcw" hidden></p></div>`).join("");
}
function rfShort(t){
  const M = {"Шкала времени":"Шкала", "Когда используем":"Когда", "Формулы: плюс, минус, вопрос":"Формулы", "Слова-подсказки":"Слова", "Примеры из вашего монолога":"Из монолога", "Типичные ошибки":"Ошибки", "Глаголы, которые не бывают в -ing":"Без -ing"};
  return M[t] || (t.indexOf("Не путай") === 0 ? "Не путай" : t.replace("Правописание окончания ", "Окончание "));
}
function refPageView(d, id, sec, q){
  const p = refPage(d, id); if(!p) return refHome(d);
  const gl0 = glFor(d, null);
  let h = `<button class="ccrumb" data-cen="ref">${icon("back","sm")} Справочник</button>` + head(p.ico, esc(p.title), esc(p.sub));
  if(p.secs.length > 2) h += `<div class="rfnav">` + p.secs.map(s => `<button data-rfgo="${s.id}">${esc(rfShort(s.t))}</button>`).join("") + `</div>`;
  h += p.secs.map(s => `<section class="rfs" id="rf-${s.id}"><h3 class="rfh">${esc(s.t)}</h3>${s.h.replace(/<span lang="en">([^<]*)<\/span>/g, (m, t) => `<span lang="en">${tapSent(unesc(t), gl0)}</span>`)}</section>`).join("");
  if(p.chk && p.chk.length) h += chkHtml(d, p.chk);
  if(p.lv) h += `<button class="btn wide rftrain" data-cen="exs" data-exlv="${p.lv}">Тренировать эту тему</button>`;
  if(X.refLast !== "ref:" + [id, sec, q].join(":")){ X.refLast = "ref:" + [id, sec, q].join(":"); setTimeout(() => refAfter(sec, q), 80); }
  return h;
}
function rfFilter(inp){ const t = inp.value.trim().toLowerCase(), tb = inp.closest("section").querySelector("tbody"); if(tb) tb.querySelectorAll("tr").forEach(r => { r.hidden = !!t && !(r.dataset.q || "").includes(t); }); }
function refAfter(sec, q){
  const inp = document.querySelector("[data-rfq]");
  if(inp && q){ inp.value = q; rfFilter(inp); }
  const t = sec && sec!=="-" ? $$("rf-" + sec) : null;
  if(t) t.scrollIntoView({block:"start"}); else window.scrollTo(0, 0);
  if(t){ t.classList.add("rfhi"); setTimeout(() => t.classList.remove("rfhi"), 2200); }
}
function refSearch(d, raw){
  const q = raw.trim().toLowerCase(), box = $$("rfres"); if(!box) return;
  if(!q){ box.innerHTML = ""; return; }
  const sc = d.ref.idx.map(x => { let s = 0; for(const k of x.k){ if(k===q) s = Math.max(s, 3); else if(q.length > 1 && (k.startsWith(q) || x.t.toLowerCase().startsWith(q))) s = Math.max(s, 2); else if(q.length > 2 && (k.includes(q) || x.t.toLowerCase().includes(q))) s = Math.max(s, 1); } return [s, x]; }).filter(a => a[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 8);
  box.innerHTML = sc.length ? sc.map(([, x]) => `<button class="rfhit" data-cen="ref:${x.p}:${x.s}${x.q ? ":" + esc(x.q) : ""}"><b lang="en">${esc(x.t)}</b>${x.d ? `<small>${esc(x.d)}</small>` : ""}</button>`).join("") : `<p class="muted rfnone">Ничего не нашлось. Попробуйте другое слово или посмотрите ниже.</p>`;
}
document.addEventListener("input", e => {
  if(e.target && e.target.matches && e.target.matches("[data-rfs]") && P.data) refSearch(P.data, e.target.value);
  else if(e.target && e.target.matches && e.target.matches("[data-rfq]")) rfFilter(e.target);
});
document.addEventListener("click", e => {
  if(state.screen!=="cards" || !P.data) return;
  const b = e.target.closest("[data-rfpk],[data-rfgo],[data-rfck]"); if(!b) return;
  if(b.dataset.rfpk){ const [k, v] = b.dataset.rfpk.split(":"); X.pk = X.pk || {}; if(k==="w") X.pk = {w:v}; else X.pk.m = v; const box = $$("rfpk"); if(box) box.innerHTML = pickHtml(P.data); return; }
  if(b.dataset.rfgo){ const t = $$("rf-" + b.dataset.rfgo); if(t) t.scrollIntoView({block:"start", behavior:"smooth"}); return; }
  if(b.dataset.rfck){
    const [id, k] = b.dataset.rfck.split("|"), it = exIdx(P.data)[id], box = b.closest(".rfck"); if(!it || box.classList.contains("done")) return;
    box.classList.add("done"); const ok = +k===it.a;
    box.querySelectorAll("[data-rfck]").forEach((x, i) => { x.disabled = true; if(i===it.a) x.classList.add("ok"); else if(i===+k) x.classList.add("bad"); });
    const w = box.querySelector(".rfcw"); w.hidden = false; w.innerHTML = `<b>${ok ? "Верно." : "Не так."}</b> ${hlText(it.w)}`;
  }
});
// ---------- нажми на слово: перевод; «Мои слова» ----------
const unesc = s => String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const glFor = (d, loc) => { if(!d._gm) d._gm = {}; const k = loc ? (loc._id || (loc._id = Math.random().toString(36).slice(2))) : "-"; return d._gm[k] || (d._gm[k] = Object.assign({}, d.gl || {}, loc || {})); };
function tapSent(s, gl, inner){
  s = String(s); const parts = s.split(/([A-Za-z]+(?:['’][A-Za-z]+)*)/), W = []; parts.forEach((p, i) => { if(i % 2) W.push(i); });
  let out = "", pos = 0, k = 0;
  const word = p => hlWord(p);
  while(k < W.length){
    let hit = null;
    for(let n = Math.min(5, W.length - k); n >= 1 && !hit; n--){
      let ok = true; const key = [];
      for(let j = 0; j < n; j++){ key.push(parts[W[k + j]].toLowerCase().replace(/’/g, "'")); if(j > 0 && !/^[  -]+$/.test(parts[W[k + j] - 1])){ ok = false; break; } }
      if(ok && gl[key.join(" ")]) hit = {n, key:key.join(" ")};
    }
    const a = W[k], b = hit ? W[k + hit.n - 1] : a;
    for(let i = pos; i < a; i++) out += esc(parts[i]);
    let inner = ""; for(let i = a; i <= b; i++) inner += i % 2 ? word(parts[i]) : esc(parts[i]);
    out += hit ? `<span class="tw" data-tw="${esc(hit.key)}" data-r="${esc(gl[hit.key])}">${inner}</span>` : inner;
    pos = b + 1; k += hit ? hit.n : 1;
  }
  for(let i = pos; i < parts.length; i++) out += esc(parts[i]);
  return inner ? out : `<span class="tsent" data-tsent>${out}</span>`;
}
const myWords = () => LS.get("enMyWords", []) || [];
// «почему здесь стоит»: короткое правило по слову и соседям в предложении
const IRRP = {was:"be", were:"be", went:"go", had:"have", did:"do", saw:"see", bought:"buy", met:"meet", spent:"spend", got:"get", woke:"wake", broke:"break", fell:"fall", lost:"lose", won:"win", could:"can", knew:"know", sold:"sell", made:"make", took:"take", ate:"eat", swam:"swim", ran:"run", came:"come", began:"begin", felt:"feel", left:"leave", told:"tell", thought:"think", wrote:"write", gave:"give", said:"say", paid:"pay", sent:"send", sat:"sit", stood:"stand", slept:"sleep", sang:"sing", spoke:"speak", drank:"drink", drove:"drive", flew:"fly", forgot:"forget", found:"find", kept:"keep", heard:"hear", drew:"draw", taught:"teach", caught:"catch", wore:"wear", rode:"ride", brought:"bring", built:"build", understood:"understand", rang:"ring"};
function gramNote(w, sent){
  const T = (String(sent).toLowerCase().replace(/’/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) || []), lw = String(w).toLowerCase(), k = T.indexOf(lw.split(" ")[0]);
  const nx = k >= 0 ? T[k + 1] || "" : "", nx2 = k >= 0 ? T[k + 2] || "" : "", pv = k > 0 ? T[k - 1] : "", first = k === 0 || /^(what|where|when|who|why|how|which)$/.test(pv);
  const ing = x => /ing$/.test(x) && x.length > 4 && !NOING.has(x);
  if(/^(am|is|are|'m|'s|'re)$/.test(lw) || /^(i'm|he's|she's|it's|you're|we're|they're)$/.test(lw)){
    if(ing(nx) || (/^(not|n't)$/.test(nx) && ing(nx2))) return "Present Continuous: am / is / are + глагол с -ing — что происходит сейчас. I am working = я сейчас работаю.";
    if(first) return "Вопрос с be: am / is / are переходит в начало. Is she kind? = Она добрая?";
    return "Глагол be. В английском в предложении всегда есть глагол, поэтому be нужен там, где по-русски ничего нет: She is kind = Она добрая. I для am, he/she/it для is, you/we/they для are.";
  }
  if(/^(isn't|aren't)$/.test(lw)) return "Отрицание с be: is not / are not. She isn't lazy = Она не ленивая.";
  if(/^(was|were|wasn't|weren't)$/.test(lw)){
    if(ing(nx) || ing(nx2)) return "Past Continuous: was / were + глагол с -ing — что происходило в какой-то момент в прошлом. I was working when she called.";
    return "Be в прошедшем: was для I / he / she / it, were для you / we / they. I was at home = Я была дома.";
  }
  if(/^(do|does)$/.test(lw) && (first || /^(not|n't)$/.test(nx))) return "Помощник Present Simple для вопроса или отрицания: do для I / you / we / they, does для he / she / it. После него глагол в начальной форме, без -s: Does she work?";
  if(/^(don't|doesn't)$/.test(lw)) return "Отрицание в Present Simple: don't для I / you / we / they, doesn't для he / she / it. После него глагол без -s: She doesn't work.";
  if(lw === "did" && (first || /^(not|n't)$/.test(nx))) return "Помощник Past Simple для вопроса или отрицания. После did глагол в начальной форме: Did you go? (не went).";
  if(lw === "didn't") return "Отрицание в Past Simple: didn't + начальная форма. I didn't go (не went).";
  if(/^(a|an)$/.test(lw)) return "Неопределённый артикль: один, какой-то из многих. Ставится перед одним предметом, который можно посчитать. an — перед гласным звуком: an apple.";
  if(lw === "the") return "Определённый артикль: тот самый, понятно какой. Не переводится.";
  if(lw === "will") return "Будущее время: will + глагол. I will call you = Я позвоню.";
  if(/^(have|has)$/.test(lw) && /ed$|^(been|done|gone|seen|had|made|got)$/.test(nx)) return "Present Perfect: have / has + третья форма — результат к настоящему моменту.";
  if(lw === "has") return "have для he / she / it превращается в has: She has a cat.";
  if(IRRP[lw]) return `Past Simple неправильного глагола ${IRRP[lw]}: прошедшее время у него особое. ${IRRP[lw]} → ${lw}.`;
  if(ing(lw)) return /^(am|is|are|was|were|'m|'s|'re|not)$/.test(pv) ? "Форма -ing после be: действие идёт (сейчас или в тот момент)." : /^(like|love|enjoy|hate|stop|start|finish|prefer)$/.test(pv) ? `После ${pv} глагол часто идёт с -ing: I like dancing.` : "Форма с -ing: здесь глагол работает как название занятия (swimming — плавание).";
  if(/ed$/.test(lw) && lw.length > 4 && !NOED.has(lw)) return "Окончание -ed: Past Simple правильного глагола (сделал в прошлом). work → worked.";
  if(S3[lw]) return "Окончание -s: Present Simple для he / she / it. She works, he lives.";
  return "";
}
function twClose(){ const p = $$("twp"); if(p) p.remove(); document.querySelectorAll(".tw.on").forEach(x => x.classList.remove("on")); }
function twOpen(el){
  twClose(); el.classList.add("on");
  const w = el.dataset.tw, r = el.dataset.r, sc = el.closest("[data-tsent]"), sent = sc ? sc.textContent.trim() : "";
  const saved = myWords().some(x => x.w===w);
  const p = document.createElement("div"); p.id = "twp"; p.className = "twp";
  const gn = gramNote(w, sent);
  p.innerHTML = `<div class="twh"><b lang="en">${esc(w)}</b><span>${esc(r)}</span></div>${gn ? `<div class="twg" style="margin-top:6px;font-size:13.5px;line-height:1.35;color:var(--muted)"><b style="color:var(--ink)">Почему здесь:</b> ${esc(gn)}</div>` : ""}<div class="twb"><button class="btn small${saved ? " ghost" : ""}" data-twsave>${saved ? "Убрать из «Мои слова»" : "В «Мои слова»"}</button><button class="btn ghost small" data-twx>Закрыть</button></div>`;
  p.dataset.w = w; p.dataset.r = r; p.dataset.s = sent; p.dataset.t = (document.querySelector(".rdtitle") || {}).textContent || "";
  document.body.appendChild(p);
}
document.addEventListener("click", e => {
  if(state.screen!=="cards") return;
  const tw = e.target.closest(".tw");
  if(tw){ e.preventDefault(); e.stopImmediatePropagation(); if(tw.classList.contains("on")) twClose(); else twOpen(tw); return; }
  const p = $$("twp"); if(!p) return;
  const b = e.target.closest("[data-twsave],[data-twx]");
  if(b && b.dataset.twx!==undefined){ twClose(); return; }
  if(b){
    let l = myWords(); const w = p.dataset.w;
    if(l.some(x => x.w===w)){ l = l.filter(x => x.w!==w); toast("Убрано из «Мои слова»"); }
    else { l.push({w, r:p.dataset.r, s:p.dataset.s, t:p.dataset.t, at:Date.now()}); toast("Сохранено в «Мои слова»"); }
    LS.set("enMyWords", l); mwSync(); twClose(); return;
  }
  if(!e.target.closest("#twp")) twClose();
}, true);

// ---------- читать ----------
const RD = new Audio(); RD.onended = () => rdNext();
function rdStop(){ try{ RD.pause(); }catch(e){} X.rdq = null; document.querySelectorAll(".rds.on").forEach(x => x.classList.remove("on")); const b = document.querySelector("[data-rdall]"); if(b) b.textContent = "Слушать весь текст"; }
function rdPlay(i){ const els = document.querySelectorAll(".rds[data-a]"); if(!els[i]) return rdStop(); els.forEach(x => x.classList.remove("on")); els[i].classList.add("on"); X.rdi = i; srcTo(RD, els[i].dataset.a, () => RD.play().catch(() => { toast("Не получилось запустить звук"); rdStop(); })); }
function rdNext(){ if(X.rdq){ const els = document.querySelectorAll(".rds[data-a]"); let n = (X.rdi || 0) + 1; while(els[n] && els[n].hasAttribute("data-dup")) n++; rdPlay(n); } else document.querySelectorAll(".rds.on").forEach(x => x.classList.remove("on")); }
const rdProg = () => LS.get("enRead", {}) || {};
function readListView(d){
  const L = d.read || [], pr = rdProg();
  return crumb() + head("book-open", "Читать", `${L.length} коротких текстов: нажимайте на слово, чтобы увидеть перевод`)
    + L.map(t => { const p = pr[t.id]; return `<button class="crow" data-cen="read:${t.id}"><span class="cem">${picSvg(t.me ? "message-circle" : "book-open")}</span><span class="cct"><b>${esc(t.title)}</b><small>${t.me ? "ваш монолог, с озвучкой ваших записей" : esc(t.focus.split(";")[0])}${p ? ` · вопросов верно: ${p.c} из ${p.n}` : ""}</small></span>${icon("chev","sm muted")}</button>`; }).join("");
}
function readView(d, id){
  pvWarmIn((d.read || []).find(t => t.id===id));
  const t = (d.read || []).find(x => x.id===id); if(!t) return readListView(d);
  rdStop(); X.rdid = id; const gl = glFor(d, t.gl);
  let h = `<button class="ccrumb" data-cen="read">${icon("back","sm")} Тексты</button>` + `<div class="chead"><span class="cem big">${picSvg("book-open")}</span><div><h2 class="rdtitle">${esc(t.title)}</h2><small class="muted">нажмите на слово или выражение: появится перевод</small></div></div>`;
  h += `<div class="btnrow"><button class="btn" data-rdall${t.sents.some(s => s.a) ? "" : " hidden"}>Слушать весь текст</button><button class="btn ghost small" data-rdru>${X.rdru ? "Скрыть перевод" : "Показать перевод"}</button></div>`;
  let si = 0, pos = 0;
  t.paras.forEach(pp => {
    h += `<div class="endoc rdp">`; let any = false;
    while(si < t.sents.length){ const s = t.sents[si], ix = pp.indexOf(s.en, pos); if(ix < 0) break; pos = ix + s.en.length;
      h += `<div class="rds"${s.a ? ` data-a="${esc(s.a)}"` : ""}${s.dup ? " data-dup" : ""}>${s.a ? `<button class="rfplay" data-rdone="${si}" aria-label="Послушать">▶</button>` : `<span class="rfplay none"></span>`}<div lang="en">${tapSent(s.en, gl)}${X.rdru ? `<small lang="ru">${esc(s.ru)}</small>` : ""}</div></div>`; si++; any = true; }
    pos = 0; h += `</div>`;
  });
  if(t.nw && t.nw.length) h += `<h3 class="ch3">Новые слова</h3><div class="rchips" lang="en">` + t.nw.map(w => `<span class="rch">${esc(w)}</span>`).join("") + `</div>`;
  h += `<h3 class="ch3">Вопросы к тексту</h3>` + t.qs.map((q, i) => {
    let b = `<div class="rfck rdq" data-rdqi="${i}"><div class="exq sm" lang="en">${tapSent(q.q_en, gl)}</div><small class="muted">${esc(q.q_ru)}</small>`;
    if(q.type==="open") b += `<button class="btn ghost small" data-rdopen="${i}">Показать пример ответа</button><p class="rfcw" hidden><span lang="en"><b>${tapSent(q.answer, gl)}</b></span><br>${esc(q.why_ru)}</p>`;
    else { const os = q.type==="tf" ? ["True", "False"] : q.options; b += `<div class="rfcko">` + os.map((o, k) => `<button lang="en" data-rdq="${i}|${k}">${esc(o)}</button>`).join("") + `</div><p class="rfcw" hidden></p>`; }
    return b + `</div>`; }).join("");
  return h;
}
document.addEventListener("click", e => {
  if(state.screen!=="cards" || !P.data) return;
  const b = e.target.closest("[data-rdall],[data-rdone],[data-rdru],[data-rdq],[data-rdopen]"); if(!b) return;
  const d = b.dataset;
  if(d.rdru!==undefined){ X.rdru = !X.rdru; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  if(d.rdall!==undefined){ if(X.rdq){ rdStop(); return; } X.rdq = true; b.textContent = "Остановить"; rdPlay(0); return; }
  if(d.rdone!==undefined){ X.rdq = null; const els = [...document.querySelectorAll(".rds[data-a]")], i = els.findIndex(x => x.contains(b)); if(i >= 0) rdPlay(i); return; }
  if(d.rdopen!==undefined){ const p = b.parentElement.querySelector(".rfcw"); p.hidden = !p.hidden; return; }
  if(d.rdq!==undefined){
    const [qi, k] = d.rdq.split("|").map(Number), box = b.closest(".rdq"), tt = (P.data.read || []).find(x => x.id===X.rdid); if(!tt || box.classList.contains("done")) return;
    const q = tt.qs[qi], right = q.type==="tf" ? (q.answer ? 0 : 1) : q.options.indexOf(q.answer); box.classList.add("done");
    box.querySelectorAll("[data-rdq]").forEach((x, i) => { x.disabled = true; if(i===right) x.classList.add("ok"); else if(i===k) x.classList.add("bad"); });
    const w = box.querySelector(".rfcw"); w.hidden = false; w.innerHTML = `<b>${k===right ? "Верно." : "Не так."}</b> ${esc(q.why_ru)}`;
    const pr = rdProg(); pr[tt.id] = pr[tt.id] || {c:0, n:0, d:{}}; if(!pr[tt.id].d[qi]){ pr[tt.id].d[qi] = 1; pr[tt.id].n++; if(k===right) pr[tt.id].c++; LS.set("enRead", pr); }
  }
});
// ---------- работа без интернета ----------
Object.assign(PICS, {"download":"<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>","list":"<path d=\"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01\"/>","trash":"<path d=\"M3 6h18\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>"});
const OFFN = "en-offline";
function offUrls(d){
  const set = new Set((JSON.stringify(d).match(/en-(audio|priv)\/[\w.-]+\.mp3/g) || []));
  (d.tracks || []).forEach(t => { if(t.file) set.add(t.file); });
  return [...set];
}
const offAbs = u => new URL(u, document.baseURI).toString();
async function offState(d){
  if(!window.caches) return {ok:false, none:true};
  const urls = offUrls(d), c = await caches.open(OFFN), have = new Set((await c.keys()).map(r => r.url));
  const miss = urls.filter(u => !have.has(offAbs(u)));
  let bytes = 0; const sz = LS.get("enOffMb", 0) || 0;
  return {n:urls.length, have:urls.length - miss.length, miss, mb:sz};
}
const OFFX = {run:false, stop:false};
async function offRun(d){
  if(OFFX.run) return; OFFX.run = true; OFFX.stop = false;
  try{ if(navigator.storage && navigator.storage.persist) navigator.storage.persist(); }catch(e){}
  const st = await offState(d), c = await caches.open(OFFN); let done = st.have, bytes = (LS.get("enOffMb", 0) || 0) * 1048576, fail = 0;
  const q = st.miss.slice(), upd = () => { const e = $$("offprog"); if(e) e.innerHTML = `Скачано ${done} из ${st.n} файлов · ${Math.round(bytes / 1048576)} МБ`; const b = $$("offbar"); if(b) b.style.width = Math.round(done / st.n * 100) + "%"; };
  upd();
  const worker = async () => { while(q.length && !OFFX.stop){ const u = q.shift();
    try{ const r = await fetch(offAbs(u), {cache:"no-store"}); if(!r.ok || r.status!==200) throw 0; const copy = r.clone(); const b = await r.blob(); await c.put(offAbs(u), new Response(b, {status:200, headers:{"Content-Type":"audio/mpeg", "Content-Length":String(b.size)}})); bytes += b.size; done++; }
    catch(e){ fail++; } upd(); } };
  await Promise.all([worker(), worker(), worker()]);
  LS.set("enOffMb", Math.round(bytes / 1048576)); OFFX.run = false;
  if(fail && !OFFX.stop) toast(`Не скачалось файлов: ${fail}. Нажмите «Докачать»`);
  if(state.screen==="cards") render();
}
function offView(d){
  const urls = offUrls(d), mb = Math.round((d.tracks || []).reduce((s, t) => s + (t.kb || 0), 0) / 1024 + urls.length * 0.02);
  let h = crumb() + head("download", "Работа без интернета", "дорожки и озвучка в памяти телефона");
  h += `<div class="endoc"><p>Скачайте всё один раз, пока есть Wi-Fi: потом дорожки и озвучка играют без интернета, с перемоткой.</p><p><b>Объём около ${mb} МБ.</b> Скачивайте по Wi-Fi.</p><div class="offbox" id="offst"><div class="muted">Проверяю…</div></div></div>`;
  setTimeout(() => offPaint(d), 30); return h;
}
async function offPaint(d){
  const box = $$("offst"); if(!box) return; const s = await offState(d);
  if(s.none){ box.innerHTML = `<p class="muted">Этот браузер не умеет хранить файлы для работы без интернета.</p>`; return; }
  if(OFFX.run){ box.innerHTML = `<div class="offbarw"><i id="offbar" style="width:${Math.round(s.have / s.n * 100)}%"></i></div><div id="offprog" class="muted"></div><button class="btn ghost" data-offstop>Остановить</button>`; return; }
  if(!s.miss.length) box.innerHTML = `<div class="offok">Скачано · ${s.mb || "?"} МБ</div><p class="muted small">Все ${s.n} файлов в памяти телефона. Всё играет без интернета.</p><button class="btn ghost" data-offdel>Удалить скачанное</button>`;
  else box.innerHTML = (s.have ? `<div class="muted">Скачано ${s.have} из ${s.n} файлов</div><div class="offbarw"><i style="width:${Math.round(s.have / s.n * 100)}%"></i></div>` : "") + `<button class="btn wide" data-offgo>${s.have ? "Докачать" : "Скачать для работы без интернета"}</button>` + (s.have ? `<button class="btn ghost" data-offdel>Удалить скачанное</button>` : "");
}
document.addEventListener("click", async e => {
  if(state.screen!=="cards" || !P.data) return;
  const b = e.target.closest("[data-offgo],[data-offdel],[data-offstop]"); if(!b) return;
  if(b.dataset.offgo!==undefined){ offRun(P.data); setTimeout(() => offPaint(P.data), 80); return; }
  if(b.dataset.offstop!==undefined){ OFFX.stop = true; return; }
  if(b.dataset.offdel!==undefined){ if(!confirm("Удалить скачанные дорожки и озвучку из памяти телефона?")) return; await caches.delete(OFFN); LS.set("enOffMb", 0); toast("Скачанное удалено"); offPaint(P.data); }
});

function view(sub, d){
  if(!d) return `<div class="loading">${SPIN}</div>`;
  P.data = d; P.tracks = d.tracks || P.tracks;
  if(!(sub && sub.startsWith("ref"))) X.refLast = null;
  if(sub==="off") return offView(d);
  if(sub==="read") return readListView(d);
  if(sub && sub.startsWith("read:")) return readView(d, sub.slice(5));
  if(sub==="ref") { X.refLast = null; return refHome(d); }
  if(sub && sub.startsWith("ref:")){ const a = sub.split(":"); return refPageView(d, a[1], a[2], a.slice(3).join(":")); }
  if(sub==="ex") return levelsView(d);
  if(sub==="exs") return sessView(d);
  if(sub==="memo") return memoListView(d);
  if(sub && sub.startsWith("memo:")) return memoView(d, sub.slice(5));
  if(sub && sub.startsWith("memoold:")) return memoView(d, sub.slice(8), true);
  if(sub==="listen") return listenView(d);
  if(sub==="bm") return bmView(d);
  if(sub==="pl") return plView(d);
  if(sub==="cheat") return docView("file-text", "Шпаргалка", "всё на одной странице", d.cheat);
  if(sub==="test") return testView(d);
  if(sub==="mono") return monoView(d);
  if(sub==="tell") return tellView(d);
  if(sub==="ft") return ftView(d);
  if(sub==="reh") return rehView(d);
  if(sub==="diag" || (sub && sub.startsWith("diag:"))){ const pt = sub.slice(5) || null; if(pt !== DG.part){ DG.part = pt; DG.fb = null; setTimeout(() => { const i = document.querySelector('[data-dgk="0"],[data-dgw]'); if(i) i.focus(); }, 120); } return diagView(d); }
  if(sub && (sub==="fu" || sub.startsWith("fu:"))) return fuView(d, sub);
  return listenView(d);
}

document.addEventListener("click", e => {
  if(state.screen!=="cards") return;
  const b = e.target.closest("[data-entr],[data-enplay],[data-enprev],[data-ennext],[data-enback],[data-enfwd],[data-enans],[data-enmono]"); if(!b) return;
  const d = b.dataset;
  if(d.entr!==undefined){ const i = P.tracks.findIndex(t => t.id===d.entr); if(i < 0) return; if(i===P.i){ toggle(); } else load(i, true); return; }
  if(d.enplay!==undefined) return toggle();
  if(d.enprev!==undefined) return phPrev();
  if(d.ennext!==undefined){ phNext(); return; }
  if(d.enback!==undefined){ seek(A.currentTime - 10); return; }
  if(d.enfwd!==undefined){ seek(A.currentTime + 10); return; }
  if(d.enans!==undefined){ P.ans = !P.ans; render(); if(P.ans) setTimeout(() => { const x = document.querySelector(".enans"); if(x) x.scrollIntoView({block:"start", behavior:"smooth"}); }, 50); return; }
  if(d.enmono!==undefined){ const i = P.tracks.findIndex(t => t.id==="11"); if(i >= 0) load(i, true); }
});

// тренажёр и план: капча-фаза, чтобы выставить задание до того, как cards.js перейдёт на экран (кнопки с data-cen="exs")
document.addEventListener("click", e => {
  if(state.screen!=="cards" || !P.data) return;
  const b = e.target.closest("[data-exlv],[data-exopt],[data-exadd],[data-exun],[data-excheck],[data-exskip],[data-exclear],[data-exnext],[data-exmore],[data-exhelp],[data-explay],[data-exshow],[data-exg],[data-exsz],[data-enck],[data-enscroll]"); if(!b) return;
  const d = b.dataset, S = X.sess, D0 = P.data;
  if(d.exlv!==undefined){ X.start = d.exlv; setTimeout(focusIn, 120); setTimeout(autoPlay, 200); return; }   // дальше переходит cards.js (data-cen)
  if(d.enck!==undefined){ const o = LS.get("enTick", {}) || {}, day = dstr(new Date()); o[day] = o[day] || {}; o[day][d.enck] = d.on === "1" ? 0 : 1; LS.set("enTick", o); render(); return; }
  if(d.enscroll!==undefined){ const h = $$("enCards"); if(h) h.scrollIntoView({block:"start", behavior:"smooth"}); return; }
  if(d.exsz!==undefined){ LS.set("enSz", +d.exsz); render(); return; }
  if(d.exhelp!==undefined){ const i = $$("exin"); if(i && !i.readOnly){ i.value = (i.value.trim() + " " + d.exhelp).trim() + " "; syncChk(); try{ i.focus({preventScroll:true}); }catch(e){} } return; }
  if(d.explay!==undefined){ playQ(d.explay); return; }
  if(d.exshow!==undefined){ const t = document.querySelector(".exshowt"); if(t){ t.hidden = !t.hidden; b.textContent = t.hidden ? "Показать текст" : "Скрыть текст"; } return; }
  if(!S) return;
  const it = exIdx(D0)[S.q[S.i]];
  if(d.exg!==undefined){ exGuess(D0, d.exg==="1"); document.querySelectorAll("[data-exg]").forEach(x => x.classList.toggle("on", (x.dataset.exg==="1") === S.gu)); return; }
  if(d.exopt!==undefined) return act(() => { if(S.stage==="ask") S.sel = +d.exopt; });
  if(d.exadd!==undefined) return act(() => { if(S.stage==="ask" && !S.built.includes(+d.exadd)) S.built.push(+d.exadd); });
  if(d.exun!==undefined) return act(() => { if(S.stage==="ask") S.built.splice(+d.exun, 1); });
  if(d.exclear!==undefined) return act(() => { S.built = []; });
  if(d.excheck!==undefined) return act(() => {
    if(S.stage!=="ask") return;
    if(it.k==="c"){ if(S.sel != null) exAnswer(D0, S.sel); }
    else if(it.k==="o"){ if(it.x ? S.built.length > 0 : S.built.length === it.words.length) exAnswer(D0, S.built.map(k => it.words[k]).join(" ")); }
    else { const v = ($$("exin") || {}).value || ""; if(normA(v)) exAnswer(D0, v); }
  });
  if(d.exskip!==undefined) return act(() => { if(S.stage==="ask") exAnswer(D0, "", true); });
  if(d.exnext!==undefined) return act(() => { exNext(D0); window.scrollTo(0, 0); });
  if(d.exmore!==undefined) return act(() => { const n = newSess(D0, d.exmore); if(n) X.sess = n; else toast("Ошибок не осталось"); window.scrollTo(0, 0); });
}, true);
function syncChk(){ const S = X.sess, b = document.querySelector(".exchk"); if(!S || !b || !P.data) return; const it = exIdx(P.data)[S.q[S.i]]; b.disabled = !readyNow(S, it); }
document.addEventListener("input", e => { if(e.target && e.target.id==="exin") syncChk(); });
document.addEventListener("keydown", e => {
  if(e.key!=="Enter" || e.repeat || state.screen!=="cards" || !P.data || !X.sess) return;
  const S = X.sess, D0 = P.data; if(!document.querySelector(".exq") || document.querySelector(".dgv,[data-dgw]")) return;
  if(S.stage==="ask" && e.target && e.target.id==="exin"){ const v = e.target.value; e.preventDefault(); if(normA(v)) act(() => exAnswer(D0, v)); }
  else if(S.stage==="fb" && !(e.target && e.target.closest && e.target.closest("[data-exnext],[data-exg]"))){ e.preventDefault(); act(() => { exNext(D0); window.scrollTo(0, 0); }); }
});

document.addEventListener("click", e => {
  if(state.screen!=="cards" || !P.data) return;
  const b = e.target.closest("[data-tl],[data-enss],[data-enturn],[data-enall],[data-enru],[data-enftans]"); if(!b) return;
  const d = b.dataset;
  if(d.tl!==undefined){
    const k = d.tl;
    if(k==="rec"){ T.rec = b.checked; return; }
    if(k==="hint"){ T.hint = !T.hint; render(); return; }
    if(k==="go"){ tStart(); return; }
    if(k==="stop"){ tFinish(); return; }
    if(k==="next"){ T.r++; T.st = "prep"; render(); return; }
    if(k==="redo"){ T.st = "prep"; render(); return; }
    if(k==="fin"){ T.st = "end"; render(); return; }
    if(k==="again"){ tReset(); render(); return; }
    return;
  }
  if(d.enss!==undefined){ const i = +d.enss; if(SH.mode==="one" && SH.i===i){ shStop(); return; } clearTimeout(SH.tm); SH.mode = "one"; shPlay(i); return; }
  if(d.enturn!==undefined){ if(SH.mode==="turn"){ shStop(); return; } clearTimeout(SH.tm); SH.mode = "turn"; shPlay(0); return; }
  if(d.enall!==undefined){ if(SH.mode==="all"){ shStop(); return; } clearTimeout(SH.tm); SH.mode = "all"; shPlay(0); return; }
  if(d.enru!==undefined){ SH.ru = !SH.ru; render(); return; }
  if(d.enftans!==undefined){ P.ftAns = !P.ftAns; render(); if(P.ftAns) setTimeout(() => { const x = document.querySelector(".enans.enft"); if(x) x.scrollIntoView({block:"start", behavior:"smooth"}); }, 50); }
});
document.addEventListener("input", e => {
  const t = e.target;
  if(t.dataset && t.dataset.ftsec){ const o = ftGet(), mx = +t.max || 99; let v = t.value === "" ? null : Math.max(0, Math.min(mx, +t.value)); if(v == null) delete o[t.dataset.ftsec]; else o[t.dataset.ftsec] = v; LS.set("enFT", o); ftSum(); }
  else if(t.dataset && t.dataset.ftw!==undefined){ const o = ftGet(); o.w = t.value; LS.set("enFT", o); ftWc(); }
});
document.addEventListener("input", e => { if(e.target.id==="enSeek"){ const v = +e.target.value; if(A.duration) A.currentTime = v; const c = $$("enCur"); if(c) c.textContent = fmt(v); } });
window.addEventListener("pagehide", () => savePos(true));

const st = document.createElement("style"); st.id = "enjscss"; st.textContent = `
.enopt{font-size:12px;font-weight:500;color:var(--muted);margin-left:6px;letter-spacing:0;text-transform:none;font-style:italic}
.enreh{background:var(--accent-soft);border-color:var(--accent)} .enmwe{opacity:.8}
.fud{background:var(--card);border:1px solid var(--line);border-radius:16px;margin:0 0 8px;overflow:hidden} .fud>summary{display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;list-style:none} .fud>summary::-webkit-details-marker{display:none}
.fud>summary b{flex:1;font-size:16px} .fud>summary small{color:var(--muted)} .fud>summary svg{transition:transform .2s} .fud[open]>summary svg{transform:rotate(90deg)}
.fuq{padding:10px 14px 12px;border-top:1px solid var(--line)} .fuq.main{background:var(--accent-soft)} .fuqt{font-size:17px;font-weight:600;line-height:1.4;margin:0 0 6px} .fuqt+small{display:block;margin:0 0 6px}
.fupb{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:4px 0 0} .fupl{width:40px;height:40px;border-radius:50%;border:1.5px solid var(--accent);background:var(--card);color:var(--accent);display:grid;place-items:center;padding:0;cursor:pointer} .fupl svg{width:19px;height:19px} .fupl.n{background:var(--accent);color:var(--accent-ink,#fff)}
.fua{margin:8px 0 0;padding:8px 10px;border-radius:12px;background:var(--bg);border-left:3px solid var(--accent);font-size:16px;line-height:1.45} .fua>small{display:block} .fuc{padding:8px 14px 2px;font-size:13px;color:var(--muted);border-top:1px solid var(--line)}
.fuf{padding:4px 12px} .fur{display:flex;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--line)} .fur:last-child{border:0} .fur small{display:block}
.rhq{margin:6px 0 10px;display:flex;flex-direction:column;gap:8px} .rhhear{min-height:56px;font-size:17px} .rhhear svg{width:22px;height:22px;vertical-align:-5px} .rhq .exq{margin:2px 0}
.rhm{padding:10px 14px 12px} .rhmt{font-size:18px;line-height:1.45;margin:2px 0 4px} .rhrate{margin:6px 0 12px} .rhrate button{flex:1;min-height:46px;font-size:15px} .rhstop{background:var(--exam)}
.rhtop{display:flex;justify-content:space-between;align-items:baseline;margin:0 0 8px;font-size:14px;color:var(--muted)} .rhleft{font-size:26px;font-variant-numeric:tabular-nums;color:var(--accent)} .rhleft.low{color:var(--exam)}
.rhdots{display:flex;gap:5px;flex-wrap:wrap;margin:0 0 12px} .rhdots button{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;border:1.5px solid var(--line);background:var(--card);color:var(--muted);font-size:13px;font-weight:600;padding:0} .rhdots button.on{background:var(--accent-soft);border-color:var(--accent);color:var(--accent)} .rhdots button.cur{box-shadow:0 0 0 2px var(--accent);color:var(--ink)}
.rhres{padding:8px 14px} .rhr{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:5px 0} .rhr .exprog{grid-column:1/3;margin:2px 0} .rhw1{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:0 0 8px} .rhw1 small{display:block;margin:0 0 6px}
.ennow{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px 14px 10px;margin:0 0 8px}
.ennowt{font-weight:700;font-size:16px;text-align:center;margin-bottom:8px;min-height:21px}
.enseek{width:100%;accent-color:var(--accent);margin:0}
.entime{display:flex;justify-content:space-between;font-size:12.5px;color:var(--muted);font-variant-numeric:tabular-nums}
.encb{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:6px}
.encb button{width:46px;height:46px;border-radius:50%;background:var(--card2);color:var(--ink);display:grid;place-items:center;border:0}
.encb button svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.encb .enb15{font-size:13px;font-weight:700;color:var(--muted)}
.encb .enplay{width:60px;height:60px;background:var(--accent);color:var(--accent-ink,#fff)} .encb .enplay svg{width:28px;height:28px}
.enhint{margin:0 2px 10px}
.enrow .enn{width:30px;height:30px;flex:none;border-radius:50%;background:var(--card2);color:var(--muted);display:grid;place-items:center;font-size:13px;font-weight:700}
.enrow.on{background:var(--accent-soft)} .enrow.on .enn{background:var(--accent);color:var(--accent-ink,#fff)}
.enrow.soon{opacity:.55}
.eneq{display:none;gap:2px;align-items:flex-end;height:16px;flex:none} .enrow.play .eneq{display:flex}
.eneq u{width:3px;background:var(--accent);border-radius:2px;animation:eneq 1s ease-in-out infinite;height:6px} .eneq u:nth-child(2){animation-delay:.2s} .eneq u:nth-child(3){animation-delay:.4s}
@keyframes eneq{0%,100%{height:5px}50%{height:15px}}
.endoc{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:6px 14px 12px;margin:0 0 12px;font-size:15px;line-height:1.5;overflow-wrap:anywhere}
.endoc h1{font-size:18px;margin:10px 0 6px} .endoc h2{font-size:17px;margin:16px 0 6px;color:var(--accent)}
.endoc p{margin:6px 0} .endoc table{width:100%;border-collapse:collapse;font-size:14px;margin:6px 0;display:block;overflow-x:auto}
.endoc th,.endoc td{border:1px solid var(--line);padding:5px 7px;text-align:left;vertical-align:top} .endoc th{background:var(--accent-soft)}
.endoc.enans{border-color:var(--accent)} .endoc.enans h2{margin-top:8px}
.endoc.enmono{font-size:17px;line-height:1.6}

.exbar{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--muted);margin:0 0 8px;font-variant-numeric:tabular-nums}
.exbarb,.exprog{flex:1;height:6px;border-radius:4px;background:var(--card2);overflow:hidden;display:block} .exbarb i,.exprog i{display:block;height:100%;background:var(--accent);border-radius:4px;transition:width .25s}
.exprog{flex:none;margin:5px 0 3px;width:100%} .exprog.big{height:10px;margin:2px 0 12px}
.exlv{font-size:13px;color:var(--muted);margin:0 0 6px} .exh{margin-left:8px;background:var(--accent-soft);color:var(--accent);border-radius:8px;padding:1px 8px;font-weight:700}
.exq{font-size:21px;line-height:1.4;font-weight:600;margin:6px 0 14px;overflow-wrap:anywhere} .exq.sm{font-size:15.5px;margin:0 0 3px}
.exq mark{background:var(--accent-soft);color:var(--accent);border-radius:5px;padding:0 4px}
.exgap{display:inline-block;min-width:64px;border-bottom:3px solid var(--accent);margin:0 3px;vertical-align:-2px}
.exopts{display:flex;flex-direction:column;gap:8px;margin:0 0 12px}
.exopt{background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:13px 14px;font-size:17px;text-align:left;color:var(--ink);min-height:50px;font-weight:500}
.exopt:active:not(:disabled){background:var(--accent-soft);border-color:var(--accent)}
.exopt.ok{background:var(--ok-soft);border-color:var(--ok);color:var(--ink);font-weight:700} .exopt.bad{background:var(--exam-soft);border-color:var(--exam)} .exopt.dim{opacity:.5}
.exin{width:100%;font-size:19px;padding:13px 14px;border-radius:14px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);margin:0 0 4px}
.exin:focus{outline:none;border-color:var(--accent)} .exin.ok{border-color:var(--ok);background:var(--ok-soft)} .exin.bad{border-color:var(--exam);background:var(--exam-soft)}
.exbuilt{min-height:56px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;border:1.5px dashed var(--line);border-radius:14px;padding:8px;margin:0 0 10px}
.exbuilt.ok{border-color:var(--ok);border-style:solid;background:var(--ok-soft)} .exbuilt.bad{border-color:var(--exam);border-style:solid;background:var(--exam-soft)}
.expool{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 6px}
.exchip{background:var(--card);border:1.5px solid var(--line);border-radius:12px;padding:9px 13px;font-size:17px;color:var(--ink);font-weight:500}
.exchip.on{background:var(--accent-soft);border-color:var(--accent);color:var(--accent)} .exchip.used{opacity:.25}
.exfb{border-radius:14px;padding:11px 14px;margin:12px 0 10px;border:1.5px solid var(--line);background:var(--card)}
.exfb.ok{background:var(--ok-soft);border-color:var(--ok)} .exfb.bad{background:var(--exam-soft);border-color:var(--exam)}
.exfb>b{font-size:16px} .exfb.ok>b{color:var(--ok)} .exfb.bad>b{color:var(--exam)}
.exright{margin-top:4px;font-size:16px} .exfull{margin-top:4px;font-size:15px;color:var(--muted)} .exfull b{color:var(--ink)}
.exwhy{margin:6px 0 0;font-size:14.5px;line-height:1.45}
.exmiss{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:0 0 8px} .exmiss .exwhy{color:var(--muted);font-size:13.5px}
.exlvr .cct small{display:block} .exlisten{margin:0 0 12px} .exlisten svg{width:20px;height:20px} .exshowb{margin-top:8px} .exmist{background:var(--exam-soft)}
.exnext{margin-top:2px}
.enmh{font-size:19px;margin:0 0 8px}
.enmemo{width:100%;border:1px solid var(--line);border-radius:14px;background:#faf8f4;display:block;margin:0 0 12px;min-height:200px}
button:disabled.exchip.used{opacity:.25} .btn:disabled{opacity:.45}

.tlbig{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px 14px 14px;margin:0 0 10px;text-align:center}
.tlbig.on{border-color:var(--accent)} .tlcap{font-size:14px;color:var(--muted)} .tltime{font-size:68px;line-height:1.1;font-weight:700;font-variant-numeric:tabular-nums;color:var(--accent);margin:4px 0 8px} .tltime.sm{font-size:40px}
.tlbarw{height:6px;border-radius:4px;background:var(--card2);overflow:hidden;margin:0 6px 8px} .tlbarw i{display:block;height:100%;background:var(--accent);transition:width .3s linear}
.tlhints p{margin:6px 0} .tlh span{display:inline-block;background:var(--accent-soft);color:var(--accent);border-radius:10px;padding:3px 10px;font-weight:600}
.tlnote{font-size:14px;color:var(--muted)} .tlrec{display:block;margin:6px 2px 10px;font-size:14.5px;line-height:1.4} .tlrec input{margin-right:8px;transform:scale(1.2)} .tlrec small{display:block;margin-left:26px}
.tlaud{width:100%;margin:0 0 6px} .tlcmp{display:flex;flex-direction:column;gap:8px;margin:0 0 10px}
.tlrow{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 12px;display:grid;grid-template-columns:auto 1fr;gap:4px 12px;align-items:center} .tlrow audio{grid-column:1/3;width:100%}
.ensh{margin:0 0 10px}
.enpara{display:flex;flex-direction:column;gap:2px;padding:6px 8px}
.enss{display:block;width:100%;text-align:left;background:none;border:0;border-radius:10px;padding:8px 8px;font-size:16.5px;line-height:1.4;color:var(--ink)} .enss small{display:block;color:var(--muted);font-size:13.5px;margin-top:2px}
.enss.on{background:var(--accent-soft);color:var(--accent)} .enss.wait{background:var(--warn-bg);box-shadow:inset 0 0 0 1.5px var(--warn-line)}
.enft{font-size:15px} .enft .ftsec{font-size:18px;margin:18px 0 4px;border-bottom:2px solid var(--accent);padding-bottom:3px} .enft .ftsec small,.enft .fth small{font-weight:500;color:var(--muted);font-size:13px}
.enft .fth{font-size:15px;color:var(--ink);margin:12px 0 2px} .enft .ftt{margin:0 0 2px} .enft ol{margin:4px 0 6px 0;padding-left:22px} .enft li{margin:4px 0}
.ftg{display:inline-block;min-width:80px;border-bottom:1.5px solid var(--ink);margin:0 2px;vertical-align:-1px} .ftbox{background:var(--accent-soft);border-radius:10px;padding:6px 10px}
.ftread{background:var(--card2);border-radius:12px;padding:10px 12px} .ftscore{margin:10px 0 2px;font-weight:600} .ftin{width:64px;font-size:16px;padding:6px 8px;border-radius:10px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);text-align:center}
.ftw{width:100%;font-size:16px;line-height:1.45;padding:10px 12px;border-radius:12px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);margin:4px 0}
.ftsum{font-size:17px;margin:12px 0}
.enhero{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px 14px 14px;margin:0 0 4px;text-align:center}
.enhl{font-size:14px;color:var(--muted)} .enhd{font-size:46px;line-height:1.1;font-weight:700;color:var(--accent);margin:2px 0 2px} .enhero>small{display:block;color:var(--muted);margin:0 0 10px}
.enhgo{margin:4px 0 0;flex-direction:column;gap:1px;padding:12px 16px} .enhgo small,.exnext small,.btn small{font-weight:500;opacity:.85;font-size:12.5px} .enhok{font-size:14.5px;color:var(--muted)}
.enplan{display:flex;flex-direction:column;gap:6px;margin:0 0 6px}
.enpl{display:flex;align-items:center;gap:10px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:6px 10px 6px 8px}
.enck{flex:none;width:30px;height:30px;border-radius:50%;border:2px solid var(--line);background:none;display:grid;place-items:center;color:transparent;padding:0}
.enck svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.enck.on{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff)} .enck:disabled{opacity:1}
.enplb{flex:1;text-align:left;background:none;border:0;color:var(--ink);font-size:15px;line-height:1.3;padding:7px 2px} .enpl.done .enplb{color:var(--muted);text-decoration:line-through;text-decoration-color:var(--line)}
.exseg{display:flex;align-items:center;gap:6px;margin:0 0 8px;flex-wrap:wrap} .exseg span{font-size:13px;color:var(--muted);margin-right:2px}
.exseg button{border:1.5px solid var(--line);background:var(--card);color:var(--ink);border-radius:12px;padding:7px 12px;font-size:13.5px;font-weight:600} .exseg button.on{background:var(--accent-soft);border-color:var(--accent);color:var(--accent)}
.expath{list-style:none;margin:0;padding:0} .exstep{position:relative;padding:0 0 10px 46px}
.exstep::before{content:"";position:absolute;left:15px;top:30px;bottom:-2px;width:2px;background:var(--line)} .exstep:last-child::before{display:none} .exstep.done::before{background:var(--accent)}
.exnode{position:absolute;left:0;top:10px;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:14px;background:var(--card2);color:var(--muted);border:2px solid var(--line)}
.exnode svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.exstep.done .exnode{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff)} .exstep.now .exnode{background:var(--card);border-color:var(--accent);color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}
.exsc{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden} .exstep.now .exsc{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-soft)} .exstep.next .exsc{opacity:.92}
.exstepb{display:block;width:100%;text-align:left;background:none;border:0;padding:10px 12px 9px;color:var(--ink)} .exstepb i{display:block;font-style:normal;font-size:11.5px;color:var(--muted);text-transform:uppercase;letter-spacing:.03em}
.exstepb b{display:block;font-size:16px;margin:1px 0} .exstepb small{display:block;color:var(--muted);font-size:13px} .exstepb .exst{margin-top:2px}
.exstepb .exprog{margin:6px 0 0}
.exmemo{display:block;width:100%;text-align:left;background:var(--accent-soft);border:0;border-top:1px solid var(--line);color:var(--accent);font-size:13px;font-weight:600;padding:7px 12px}
.exbar{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--muted);margin:0 0 8px;font-variant-numeric:tabular-nums}
.exbarb{flex:1;height:12px;border-radius:7px;background:var(--card2);overflow:hidden;display:block} .exbarb i{display:block;height:100%;background:var(--accent);border-radius:7px;transition:width .3s}
.exspace{height:230px}
.exdock{position:fixed;left:0;right:0;bottom:0;z-index:60;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-top:1px solid var(--line);padding:10px 14px calc(10px + env(safe-area-inset-bottom))}
.exdock.fb{padding:0;background:none;border:0;backdrop-filter:none;-webkit-backdrop-filter:none}
.exdin{max-width:620px;margin:0 auto;display:flex;flex-direction:column;gap:6px} .exdock.fb .exdin{display:block}
.exchk{margin:0} .exidk{margin:0;min-height:38px;font-size:14px}
.exfbp{border-radius:20px 20px 0 0;padding:14px 16px calc(12px + env(safe-area-inset-bottom));max-height:64vh;overflow:auto;box-shadow:0 -6px 22px rgba(0,0,0,.12);animation:exup .22s ease-out}
.exfbp.ok{background:var(--ok-soft);border-top:2px solid var(--ok)} .exfbp.bad{background:var(--card);border-top:2px solid var(--exam)}
@keyframes exup{from{transform:translateY(60%);opacity:.4}to{transform:none;opacity:1}}
.exfh{font-size:18px;font-weight:700;margin:0 0 4px} .exfbp.ok .exfh{color:var(--ok)} .exfbp.bad .exfh{color:var(--exam)}
.exuser{font-size:16px;margin:2px 0} .exright{font-size:17px;margin:4px 0;padding:6px 10px;border-radius:10px;background:var(--ok-soft);color:var(--ink)} .exright b{font-weight:600}
.exfull{font-size:15.5px;margin:2px 0}
.exfbp .exwhy{margin:6px 0 8px;font-size:14.5px;line-height:1.45;color:var(--ink)}
.exfbp .bad{background:var(--exam-soft);color:var(--exam);border-radius:4px;padding:0 3px;text-decoration:line-through} .exfbp .miss{background:rgba(31,157,85,.22);border-radius:4px;padding:0 3px;font-weight:700}
.exkg{display:flex;align-items:center;gap:6px;margin:0 0 10px;font-size:13px;color:var(--muted)}
.exkg button{border:1.5px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;padding:5px 11px;font-size:13px;font-weight:600} .exkg button.on{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}
.hv{background:rgba(227,154,75,.30);border-radius:4px;padding:0 3px;font-weight:600} .he{background:rgba(176,114,193,.30);border-radius:3px;padding:0 1px}
.exopt.sel{border-color:var(--accent);background:var(--accent-soft);color:var(--accent);font-weight:600}
html.ensect .advgar,html.ensect .flakes,html.ensect .snowtop,html.ensect .goldtop,html.ensect #top .hdart,html.ensect .snowspot,html.ensect .advtop{display:none!important}
.rfq{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);padding:10px 12px;font:inherit;font-size:16px;margin:0 0 10px} .rfq.big{margin:4px 0 8px}
.rfsres{display:flex;flex-direction:column;gap:6px;margin:0 0 6px} .rfhit{display:flex;flex-direction:column;align-items:flex-start;text-align:left;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:9px 12px;font:inherit;color:var(--ink);cursor:pointer} .rfhit small{color:var(--muted);font-size:13px} .rfnone{margin:4px 2px}
.rfpk{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px} .rfq1{font-weight:600;margin:4px 0 8px;font-size:15px} .rfopts{display:flex;flex-direction:column;gap:6px;margin:0 0 10px}
.rfopt{display:flex;flex-direction:column;align-items:flex-start;text-align:left;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:12px;padding:9px 12px;font:inherit;cursor:pointer} .rfopt small{color:var(--muted);font-size:13px} .rfopt.on{border-color:var(--accent);background:var(--accent-soft)}
.rfres{border-top:1px dashed var(--line);padding-top:10px;margin-top:4px} .rfrn{font-size:19px;font-weight:700;color:var(--accent);margin:0 0 4px} .rfrl{font-size:15px;line-height:1.6;margin:6px 0} .rfrx{font-style:italic;margin:0 0 10px;font-size:15px}
.rfgrid{display:grid;grid-template-columns:1fr 1fr;gap:8px} .rfcell{display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px;font:inherit;color:var(--ink);cursor:pointer;min-width:0}
.rfcell b{font-size:14.5px} .rfcell small{font-size:12.5px;line-height:1.45;color:var(--ink)} .rfcell .rfmk{color:var(--muted)} .rfcell i{font-size:12.5px;color:var(--muted);overflow-wrap:anywhere}
.rb{display:inline-block;border-radius:7px;padding:2px 8px;margin:2px 3px 2px 0;font-size:14px;font-weight:600;border:1px solid transparent}
.rb.h{background:#fde2c4;border-color:#e39a4b;color:#6b3d0a} .rb.v{background:#d9f0dd;border-color:#5fae6c;color:#1d4b27} .rb.e{background:#ecd3f1;border-color:#b072c1;color:#4f1f5c} .rb.s{background:#d6e6fa;border-color:#6c9ad4;color:#173d6b} .rb.q{background:#fbf0b6;border-color:#d4bb3c;color:#554700} .rb.r{background:#e9e9e9;border-color:#bbb;color:#333}
.rfm{margin:6px 0 8px}
.rfnav{display:flex;gap:6px;overflow-x:auto;padding:2px 0 10px;margin:0 -2px;scrollbar-width:none} .rfnav button{flex:0 0 auto;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:999px;padding:6px 12px;font:inherit;font-size:13.5px;cursor:pointer}
.rfs{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:4px 14px 12px;margin:0 0 10px;scroll-margin-top:64px;overflow-wrap:anywhere;font-size:15px;line-height:1.5} .rfs.rfhi{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.rfh{font-size:16.5px;margin:12px 0 6px;color:var(--accent)} .rfs h4{font-size:15px;margin:14px 0 4px} .rfs ul{margin:4px 0;padding-left:20px} .rfs li{margin:4px 0}
.rtw{overflow-x:auto;margin:6px 0} .rt td,.rt th{overflow-wrap:normal} .radj{min-width:520px} .rirr{min-width:300px} .rt{border-collapse:collapse;width:100%;font-size:14px} .rt th{text-align:left;font-weight:600;color:var(--muted);font-size:12.5px;border-bottom:1px solid var(--line);padding:5px 6px} .rt td{border-bottom:1px solid var(--line);padding:6px;vertical-align:top} .rt small{color:var(--muted)}
.rirr td:nth-child(1),.rirr td:nth-child(2){white-space:nowrap}
.rtag{display:inline-block;margin-left:5px;font-size:10.5px;color:var(--muted);border:1px solid var(--line);border-radius:6px;padding:0 4px;font-weight:400}
.rchips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0} .rch{background:var(--accent-soft);color:var(--ink);border-radius:999px;padding:4px 11px;font-size:14px}
.rnote{background:var(--bg);border-left:3px solid var(--accent);border-radius:6px;padding:6px 10px;margin:8px 0;font-size:14px}
.rtl{width:100%;height:auto;margin:6px 0} .rtl .tla{stroke:var(--muted);stroke-width:2} .rtl .tlt{fill:var(--muted);font-size:10px} .rtl .tlm{fill:var(--accent)} .rtl .tlx{stroke:var(--exam);stroke-width:2.5;fill:none}
.rfex{display:flex;gap:10px;align-items:flex-start;padding:7px 0;border-bottom:1px solid var(--line)} .rfex:last-child{border:0} .rfex small{display:block;color:var(--muted)}
.rfplay{flex:0 0 auto;width:30px;height:30px;border-radius:50%;border:1px solid var(--accent);background:var(--accent-soft);color:var(--accent);font-size:11px;cursor:pointer;padding:0} .rfplay.none{border:0;background:none;cursor:default}
.rmis{padding:7px 0;border-bottom:1px solid var(--line)} .rmis:last-child{border:0} .rmis small{display:block;color:var(--muted);margin-top:2px}
.rno,.rok{display:inline-block;font-size:12px;font-weight:700;margin-right:4px} .rno{color:var(--exam)} .rok{color:var(--ok)} .rbad{text-decoration:line-through;text-decoration-color:var(--exam)} .rgood{font-weight:600}
.rdl dt{font-weight:700;margin:10px 0 2px} .rdl dd{margin:0 0 4px;color:var(--ink)}
.rfck{border:1px solid var(--line);border-radius:12px;padding:10px;margin:0 0 8px;background:var(--bg)} .rfcko{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0} .rfcko button{border:1.5px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;padding:7px 12px;font:inherit;cursor:pointer}
.rfcko button.ok{border-color:var(--ok);background:var(--ok-soft)} .rfcko button.bad{border-color:var(--exam);background:var(--exam-soft)} .rfcw{margin:4px 0 0;font-size:14px}
.rftrain{margin:8px 0 6px} .exref{margin-top:8px}
.tw{border-bottom:1px dotted rgba(31,130,90,.45);cursor:pointer} .tw.on{background:var(--accent-soft);border-radius:4px}
.twp{position:fixed;left:10px;right:10px;bottom:calc(74px + env(safe-area-inset-bottom));z-index:60;background:var(--card);border:1px solid var(--accent);border-radius:16px;padding:10px 14px;box-shadow:0 6px 24px rgba(0,0,0,.18)}
.twh{display:flex;flex-direction:column;gap:2px;margin:0 0 8px} .twh b{font-size:18px} .twh span{font-size:15.5px} .twb{display:flex;gap:8px}
.rds{display:flex;gap:10px;align-items:flex-start;padding:6px 4px;border-radius:10px} .rds.on{background:var(--accent-soft)} .rds small{display:block;color:var(--muted)} .rdp{font-size:16.5px;line-height:1.55}
.exerr{background:var(--bg);border-left:3px solid var(--exam);border-radius:8px;padding:8px 12px;margin:8px 0;font-size:14.5px} .exerr p{margin:4px 0}
.exerr,.exerr p{color:var(--ink)} .exerr>b{color:var(--exam);display:block;margin-bottom:2px}
.offbarw{height:8px;border-radius:6px;background:var(--line);margin:8px 0;overflow:hidden} .offbarw i{display:block;height:100%;background:var(--accent);transition:width .3s} .offok{font-weight:700;color:var(--ok);font-size:17px;margin:4px 0} .offbox .btn{margin:6px 6px 0 0}
.ennow{text-align:center;padding:6px 10px 4px;margin:0} .ennowt{font-size:17px;margin:0} .enchn{color:var(--accent);font-size:14px;min-height:18px;font-weight:600}
.entx{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:6px 6px;height:42vh;min-height:230px;overflow-y:auto;margin:6px 0 0;-webkit-overflow-scrolling:touch}
.txr{display:flex;align-items:flex-start;gap:4px;border-radius:10px;padding:2px 4px;border-left:3px solid transparent} .txr.on{background:var(--accent-soft);border-left-color:var(--accent)}
.txt{flex:1;padding:7px 6px;cursor:pointer;min-width:0;overflow-wrap:anywhere} .txe{display:block;font-size:17px;font-weight:600;line-height:1.35} .txx{display:block;font-size:15px;color:var(--ink);margin-top:2px} .txt small{display:block;color:var(--muted);font-size:13.5px;line-height:1.4} .txr.nar .txt small{font-style:italic}
.txb{flex:none;width:40px;height:40px;border:0;background:none;color:var(--muted);border-radius:10px;display:grid;place-items:center;cursor:pointer} .txb svg{width:19px;height:19px} .txr.bm .txb{color:var(--accent)} .txr.bm .txb svg{fill:var(--accent)}
.endock{position:sticky;bottom:calc(70px + env(safe-area-inset-bottom));background:var(--card);border:1px solid var(--line);border-radius:18px;padding:10px 12px 10px;margin:10px 0;box-shadow:0 4px 18px rgba(0,0,0,.14);z-index:5}
.encb2{display:flex;gap:6px;margin-top:8px} .encb2 .btn{flex:1;min-height:42px;padding:6px 8px;font-size:14px} .encb2 .btn svg{width:16px;height:16px;vertical-align:-3px}
.encb button{width:50px;height:50px} .encb .enplay{width:64px;height:64px}
.enchaps{display:flex;gap:6px;overflow-x:auto;padding:0 0 8px} .enchaps button{flex:0 0 auto;display:flex;flex-direction:column;align-items:flex-start;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:12px;padding:8px 12px;font:inherit;font-size:14px;cursor:pointer} .enchaps button small{color:var(--muted)} .enchaps button.on{border-color:var(--accent);background:var(--accent-soft)}
.ensets{padding:8px 12px} .enset{margin:8px 0} .enset>span{display:block;font-size:13px;color:var(--muted);margin:0 0 4px} .enseg{display:flex;gap:6px;flex-wrap:wrap} .enseg button{flex:1 1 auto;min-height:40px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:10px;font:inherit;font-size:14px;padding:6px 10px;cursor:pointer} .enseg button.on{border-color:var(--accent);background:var(--accent-soft);font-weight:600}
.bmr,.plr{display:flex;align-items:center;gap:10px} .bmp,.bmx,.plm{flex:none;border:0;background:none;color:var(--accent);cursor:pointer;width:44px;height:44px;display:grid;place-items:center;font-size:18px} .bmx{color:var(--muted)} .plm:disabled{opacity:.3}
.plc{flex:none;width:30px;height:30px;border-radius:8px;border:2px solid var(--line);background:var(--bg);display:grid;place-items:center;color:#fff;cursor:pointer;padding:0} .plc.on{background:var(--accent);border-color:var(--accent)} .plc svg{width:18px;height:18px}
@media (prefers-reduced-motion:reduce){.eneq u{animation:none}.exbarb i,.exprog i{transition:none}}
`;
document.head.appendChild(st);document.addEventListener("click", e => {
  if(state.screen!=="cards" || !P.data) return;
  const b = e.target.closest("[data-enrep],[data-enbm],[data-enspd],[data-enchap],[data-enopt],[data-ensl],[data-txgo],[data-txbm],[data-bmplay],[data-bmdel],[data-plon],[data-plmv],[data-enresume]"); if(!b) return;
  const d = b.dataset;
  if(d.enresume!==undefined){ startLast(); return; }
  if(d.enrep!==undefined){ phRepeat(); return; }
  if(d.enspd!==undefined){ const L = [0.75, 0.9, 1, 1.25], c = +opt("enSpeed", 1) || 1, n = L[(L.indexOf(c) + 1) % L.length]; LS.set("enSpeed", n); applyRate(); b.textContent = n + "×"; document.querySelectorAll('[data-enopt^="enSpeed:"]').forEach(x => x.classList.toggle("on", +x.dataset.enopt.split(":")[1]===n)); return; }
  if(d.enchap!==undefined){ const t = cur(); if(t && t.ch[+d.enchap]){ seek(t.ch[+d.enchap].t); A.play().catch(() => {}); } return; }
  if(d.enopt!==undefined){ const [k, v] = d.enopt.split(":"); LS.set(k, k==="enTxt" ? v : +v); b.parentElement.querySelectorAll("button").forEach(x => x.classList.toggle("on", x===b)); if(k==="enSpeed"){ applyRate(); const s = $$("enSpd"); if(s) s.textContent = (+v) + "×"; } if(k==="enTxt") txPaint(); return; }
  if(d.ensl!==undefined){
    if(P.slt){ clearTimeout(P.slt); P.slt = null; } const v = d.ensl, st = $$("enSlSt");
    if(v==="0"){ P.sl = null; if(st) st.textContent = ""; } else if(v==="track"){ P.sl = {mode:"track"}; if(st) st.textContent = "Остановится в конце этой дорожки."; }
    else { const m = +v; P.sl = {mode:"time", m}; P.slt = setTimeout(() => { A.pause(); P.sl = null; P.slt = null; toast("Воспроизведение остановлено"); paint(); }, m * 60000); if(st) st.textContent = `Остановится через ${m} мин.`; }
    b.parentElement.querySelectorAll("button").forEach(x => x.classList.toggle("on", x===b)); return; }
  if(d.txgo!==undefined){ const t = cur(), p = phs(t)[+d.txgo]; if(p){ seek(p.t); A.play().catch(() => {}); } return; }
  if(d.txbm!==undefined || d.enbm!==undefined){
    const t = cur(); if(!t) return; const i = d.txbm!==undefined ? +d.txbm : phCurEn(t, A.currentTime), p = phs(t)[i]; if(!p) { toast("Для этой дорожки нет фраз"); return; }
    let L = bmList(); const k = L.findIndex(x => x.id===t.id && x.i===i);
    if(k >= 0){ L.splice(k, 1); toast("Убрано из трудных мест"); } else { L.push({id:t.id, i, t:p.t, en:p.en, ru:p.ru || ""}); toast("Сохранено в «Трудные места»"); }
    LS.set("enBm", L); const row = document.querySelector(`#enTx [data-txi="${i}"]`); if(row) row.classList.toggle("bm", k < 0); return; }
  if(d.bmplay!==undefined){ const x = bmList()[+d.bmplay]; if(x) playAt(x.id, x.t); return; }
  if(d.bmdel!==undefined){ const L = bmList(); L.splice(+d.bmdel, 1); LS.set("enBm", L); render(); return; }
  if(d.plon!==undefined){ const pl = opt("enPl", {}) || {}, off = new Set(pl.off || []); if(off.has(d.plon)) off.delete(d.plon); else off.add(d.plon); pl.off = [...off]; pl.ord = plOrder().map(x => x.id); LS.set("enPl", pl); render(); return; }
  if(d.plmv!==undefined){ const [id, s] = d.plmv.split("|"), o = plOrder().map(x => x.id), k = o.indexOf(id), j = k + (+s); if(j >= 0 && j < o.length){ [o[k], o[j]] = [o[j], o[k]]; const pl = opt("enPl", {}) || {}; pl.ord = o; LS.set("enPl", pl); render(); } }
});
document.addEventListener("pointerdown", e => { if(e.target.closest && e.target.closest("#enTx")) P.us = Date.now(); }, true);
document.addEventListener("wheel", e => { if(e.target.closest && e.target.closest("#enTx")) P.us = Date.now(); }, {passive:true, capture:true});

// ---------- «Мои слова»: слова из тапа -> набор карточек обычного движка ----------
const MW_SET = "s_enmw";
const mwHash = w => { let h = 5381; for(const c of String(w)) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(36); };
function mwSync(){
  const arr = k => { const v = LS.get(k, []); return Array.isArray(v) ? v.slice() : []; };
  let l = myWords().slice(), sets = arr("cardSets"), own = arr("cardOwn"), ch = false, wch = false;
  let s = sets.find(x => x.id===MW_SET); const had = !!s;
  if(!s){ if(!l.length) return false; s = {id:MW_SET, name:"Мои слова", em:"i:book-open", refs:[], at:Date.now()}; sets.push(s); ch = true; }
  const refs = new Set(s.refs), keep = [];
  l.forEach(x => {
    if(x.o){ const inSet = refs.has("o:" + x.o), hasOwn = own.some(o => o.id===x.o);
      if(had && (!inSet || !hasOwn)){ wch = true; if(hasOwn) own = own.filter(o => o.id!==x.o); ch = true; return; }   // убрали в карточках — убираем и из списка слов
    }
    keep.push(x);
  });
  const ids = new Set();
  keep.forEach(x => {
    const id = x.o || ("ow_" + mwHash(x.w)); ids.add(id); const b = x.r + (x.s ? "\n«" + x.s + "»" : "");
    if(!x.o){ x.o = id; wch = true; }
    const k = own.findIndex(o => o.id===id);
    if(k < 0){ own.push({id, f:x.w, b, at:x.at || Date.now()}); ch = true; } else if(own[k].b!==b || own[k].f!==x.w){ own[k].b = b; own[k].f = x.w; ch = true; }
    if(!refs.has("o:" + id)){ s.refs.push("o:" + id); refs.add("o:" + id); ch = true; }
  });
  s.refs.slice().forEach(r => { if(r.startsWith("o:ow_") && !ids.has(r.slice(2))){ s.refs = s.refs.filter(y => y!==r); own = own.filter(o => o.id!==r.slice(2)); ch = true; } });
  if(ch){ LS.set("cardSets", sets); LS.set("cardOwn", own); }
  if(wch || keep.length!==l.length) LS.set("enMyWords", keep);
  return ch;
}

// ---------- «Продолжи разговор» ----------
const fuTopics = d => (d.fu && d.fu.topics) || [];
const tapG = (s) => tapSent(s, glFor(P.data || {}, null));
const playB = (src, cls, lb) => src ? `<button class="fupl ${cls || ""}" data-fplay="${esc(src)}" aria-label="${esc(lb || "Послушать")}">${picSvg("headphones")}</button>` : "";
function fuView(d, sub){
  pvWarmIn(d.fu);
  const F = d.fu; if(!F) return crumb() + head("messages-square", "Продолжи разговор", "") + `<div class="endoc"><p class="muted">Раздел появится позже.</p></div>`;
  const open = sub && /^fu:\d+$/.test(sub) ? +sub.slice(3) : -1, t16 = (d.tracks || []).find(x => x.id==="16" && hasFile(x));
  let h = crumb() + head("messages-square", "Продолжи разговор", "вопрос, ваш ответ и вопросы-продолжения");
  h += `<p class="muted small enhint">Преподаватель часто спрашивает дальше: «Where do you study?», а потом «What year are you in?». Здесь у каждой темы свои продолжения. Нажмите на слово, чтобы увидеть перевод. Вопросы озвучены нейтральным голосом (медленно и обычным темпом), ваши ответы читает локальный голос.</p>`;
  if(t16) h += `<button class="btn ghost wide exlisten" data-cen="listen" data-enfu16>${picSvg("headphones")} Слушать всё подряд: дорожка 16</button>`;
  fuTopics(d).forEach((tp, ti) => {
    const main = tp.items.find(x => x.m), rest = tp.items.filter(x => !x.m);
    h += `<details class="fud" ${ti===open ? "open" : ""} id="fu-${ti}"><summary>${icon("chev", "sm")}<b>${esc(tp.t)}</b><small>${tp.items.length} ${tp.items.length%10===1 && tp.items.length%100!==11 ? "вопрос" : tp.items.length%10 >= 2 && tp.items.length%10 <= 4 && (tp.items.length%100 < 10 || tp.items.length%100 >= 20) ? "вопроса" : "вопросов"}</small></summary>`;
    if(main) h += `<div class="fuq main"><div class="fuqt" lang="en">${tapG(main.q)}</div><div class="fupb">${playB(main.qs, "", "Вопрос медленно")}${playB(main.qn, "n", "Вопрос обычным темпом")}<small class="muted">медленно · обычно</small></div>
      <div class="fua"><small class="muted">Ваш ответ</small><div lang="en">${tapG(main.a)}</div>${main.ar ? `<small class="muted">${esc(main.ar)}</small>` : ""}<div class="fupb">${playB(main.au, "", "Ответ")}</div></div></div>`;
    if(rest.length){ if(main) h += `<div class="fuc">А потом могут спросить</div>`;
      h += rest.map((x, k) => `<div class="fuq"><div class="fuqt" lang="en">${tapG(x.q)}</div>${x.qr ? `<small class="muted">${esc(x.qr)}</small>` : ""}<div class="fupb">${playB(x.qs, "", "Вопрос медленно")}${playB(x.qn, "n", "Вопрос обычным темпом")}<button class="btn ghost small" data-fuans>Показать ответ</button></div>
        <div class="fua" hidden><div lang="en">${tapG(x.a)}</div>${x.ar ? `<small class="muted">${esc(x.ar)}</small>` : ""}<div class="fupb">${playB(x.au, "", "Ответ")}</div></div></div>`).join(""); }
    h += `</details>`;
  });
  if(F.fill && F.fill.length) h += `<h3 class="ch3">Выиграть время</h3><div class="endoc fuf">` + F.fill.map(x => `<div class="fur">${playB(x.a)}<div><span lang="en">${tapG(x.en)}</span><small class="muted">${esc(x.ru)}</small></div></div>`).join("") + `</div>`;
  if(F.day && F.day.length) h += `<h3 class="ch3">В аудитории</h3><div class="endoc fuf">` + F.day.map(x => `<div class="fur">${playB(x.au)}<div><span lang="en">${tapG(x.en)}</span><small class="muted">${esc(x.ru)}</small></div></div>`).join("") + `</div>`;
  if(open >= 0) setTimeout(() => { const e = $$("fu-" + open); if(e) e.scrollIntoView({block:"start"}); }, 60);
  return h;
}
document.addEventListener("click", e => {
  if(state.screen!=="cards" || !P.data) return;
  const b = e.target.closest("[data-fplay],[data-fuans],[data-enfu16]"); if(!b) return;
  if(b.dataset.fplay){ try{ A.pause(); }catch(x){} playQ(b.dataset.fplay); return; }
  if(b.dataset.fuans!==undefined){ const a = b.closest(".fuq").querySelector(".fua"); a.hidden = !a.hidden; b.textContent = a.hidden ? "Показать ответ" : "Скрыть ответ"; return; }
  if(b.dataset.enfu16!==undefined){ const i = P.tracks.findIndex(t => t.id==="16" && hasFile(t)); if(i >= 0) load(i, true); }
});

// ---------- «Репетиция зачёта» ----------
const RH = {st:"intro", q:[], i:0, shown:false, ratings:[], wr:null, rec:false, rc:null, stream:null, chunks:[], url:null, tm:null, qa:false, res:null};
const rhGet = () => LS.get("enReh", null);
function rhPick(d){
  const pool = []; fuTopics(d).forEach(tp => tp.items.forEach(x => pool.push(Object.assign({topic:tp.t}, x)))); let out = [];
  const cnt = {}; shuf(pool).forEach(x => { if(out.length < 10 && (cnt[x.topic] || 0) < 2){ out.push(x); cnt[x.topic] = (cnt[x.topic] || 0) + 1; } });
  shuf(pool).forEach(x => { if(out.length < 10 && !out.includes(x)) out.push(x); });
  return out;
}
function rhPickW(d){
  const its = exItems(d).filter(i => i.l!=="voc"), byL = {}; its.forEach(i => (byL[i.l] = byL[i.l] || []).push(i));
  const ls = shuf(Object.keys(byL)).map(l => shuf(byL[l])), out = [];
  for(let r = 0; out.length < 15 && r < 3; r++) ls.forEach(q => { if(out.length < 15 && q[r] && !(q[r].l==="hear" && out.filter(o => o.l==="hear").length >= 2)) out.push(q[r]); });
  return shuf(out);
}
function rhStop(){ try{ if(RH.rc && RH.rc.state!=="inactive"){ RH.rc.onstop = null; RH.rc.stop(); } }catch(e){} try{ if(RH.stream) RH.stream.getTracks().forEach(x => x.stop()); }catch(e){} RH.rc = null; RH.stream = null; }
function rhClearUrl(){ if(RH.url){ try{ URL.revokeObjectURL(RH.url); }catch(e){} RH.url = null; } }
function rhStart(d){ rhStop(); rhClearUrl(); clearInterval(RH.tm); RH.tm = null; Object.assign(RH, {st:"talk", q:rhPick(d), i:0, shown:false, ratings:[], wr:null, res:null, qa:false}); }
function rhPlayQ(){ const q = RH.q[RH.i]; if(!q || !q.qn) return; try{ A.pause(); }catch(e){} try{ QA.pause(); srcTo(QA, q.qn, () => { try{ QA.currentTime = 0; }catch(e){} QA.play().catch(() => {}); }); }catch(e){} }
async function rhRec(on){
  if(!on){ if(RH.rc && RH.rc.state!=="inactive"){ RH.rc.onstop = () => { try{ if(RH.chunks.length) RH.url = URL.createObjectURL(new Blob(RH.chunks, {type:RH.rc.mimeType || "audio/webm"})); }catch(e){} rhStop(); render(); }; RH.rc.stop(); } return; }
  rhClearUrl(); RH.chunks = [];
  try{ RH.stream = await navigator.mediaDevices.getUserMedia({audio:true}); RH.rc = new MediaRecorder(RH.stream); RH.rc.ondataavailable = e => { if(e.data && e.data.size) RH.chunks.push(e.data); }; RH.rc.start(); render(); }
  catch(e){ toast("Микрофон недоступен. Отвечайте вслух без записи"); rhStop(); }
}
function rhWrStart(d){
  const items = rhPickW(d); RH.wr = {items, i:0, ans:items.map(it => ({sel:null, built:[], val:""})), ord:items.map(it => it.k==="c" ? shuf(it.o.map((_, k) => k)) : []), pool:items.map(it => it.k==="o" ? shuf(it.words.map((_, k) => k)) : []), end:Date.now() + 15 * 60000};
  RH.st = "write"; clearInterval(RH.tm); RH.tm = setInterval(rhTick, 500);
}
function rhTick(){
  const el = $$("rhLeft"); if(!el){ if(RH.st!=="write" || !document.querySelector(".rhw")){ clearInterval(RH.tm); RH.tm = null; } return; }
  const left = Math.max(0, Math.ceil((RH.wr.end - Date.now()) / 1000)); el.textContent = mmss(left); el.classList.toggle("low", left < 120);
  if(left <= 0){ rhFinish(P.data); render(); }
}
const rhAns = (it, a) => it.k==="c" ? a.sel : it.k==="o" ? a.built.length ? a.built : null : (a.val || "").trim() ? a.val : null;
function rhOk(it, a, k){ const W = RH.wr; if(it.k==="c") return a.sel === it.a; if(it.k==="o") return !!a.built.length && checkAns(it, a.built.map(j => it.words[j]).join(" ")); return !!(a.val || "").trim() && checkAns(it, a.val); }
function rhFinish(d){
  clearInterval(RH.tm); RH.tm = null; rhStop(); const W = RH.wr; if(!W) return; const pr = exProg(), by = {}, bad = []; let ok = 0;
  W.items.forEach((it, i) => { const good = rhOk(it, W.ans[i]), r = pr[it.id] || {a:0, c:0, l:null}; r.a++; if(good) r.c++; r.l = good ? 1 : 0; pr[it.id] = r;
    const b = by[it.l] = by[it.l] || [0, 0]; b[1]++; if(good){ ok++; b[0]++; } else bad.push(i); });
  LS.set("enEx", pr);
  const sb = {}; RH.q.forEach((q, i) => { const b = sb[q.topic] = sb[q.topic] || [0, 0]; b[1]++; if(RH.ratings[i]===1) b[0]++; });
  const sok = RH.ratings.filter(x => x===1).length, bi = bad.map(i => W.items[i].id);
  RH.res = {at:Date.now(), w:{ok, n:W.items.length, by, bad:bi, used:Math.round((15 * 60000 - Math.max(0, W.end - Date.now())) / 1000)}, s:{ok:sok, n:RH.q.length, by:sb}};
  LS.set("enReh", RH.res); logInc("reh"); RH.st = "end";
}
function rhIntro(d){
  const last = rhGet();
  let h = crumb() + head("clipboard-list", "Репетиция зачёта", "беседа и письменная часть, как в понедельник");
  h += `<div class="endoc"><p><b>Часть 1. Беседа.</b> Десять вопросов преподавателя. Каждый звучит сам, обычным темпом, как на зачёте. Вы отвечаете вслух, потом смотрите образец и отмечаете, получилось ли.</p><p><b>Часть 2. Письменно.</b> Пятнадцать заданий на 15 минут. Пока идёт время, подсказок нет: результат покажется в конце.</p><p class="muted small">Лучше в наушниках и там, где можно говорить вслух.</p></div>`;
  if(last) h += `<p class="muted small enhint">Прошлый раз: беседа ${last.s.ok} из ${last.s.n}, письменно ${last.w.ok} из ${last.w.n}.</p>`;
  h += `<button class="btn wide" data-rh="go">Начать репетицию</button><button class="btn ghost wide" data-rh="w">Только письменная часть</button>`;
  return h;
}
function rhTalk(d){
  const q = RH.q[RH.i], n = RH.q.length;
  let h = `<button class="ccrumb" data-rh="quit">${icon("back","sm")} Выйти из репетиции</button><div class="exbar"><span class="exbarb"><i style="width:${Math.round(RH.i / n * 100)}%"></i></span><span>${RH.i + 1} из ${n}</span></div>`;
  h += `<div class="exlv">Беседа · ${esc(q.topic)}</div><div class="rhq"><button class="btn rhhear" data-rh="hear">${picSvg("headphones")} Послушать вопрос ещё раз</button>`
    + `<button class="btn ghost small" data-rh="qt">${RH.qa ? "Спрятать текст вопроса" : "Показать текст вопроса"}</button>${RH.qa ? `<div class="exq" lang="en">${tapG(q.q)}${q.qr ? `<small class="muted">${esc(q.qr)}</small>` : ""}</div>` : ""}</div>`;
  h += `<p class="muted small enhint">Ответьте вслух, полным предложением. Если нужно время, скажите: «Well…» или «Let me think».</p>`;
  if(canRec()){
    const rec = RH.rc && RH.rc.state==="recording";
    h += rec ? `<button class="btn wide rhstop" data-rh="recstop">${picSvg("mic")} Закончить запись</button><p class="muted small">Идёт запись. Она хранится только в памяти страницы.</p>`
      : `<label class="tlrec"><input type="checkbox" data-rh="rec" ${RH.rec ? "checked" : ""}> Записывать мой голос <small class="muted">по желанию; запись не сохраняется нигде, кроме памяти страницы</small></label>`
        + (RH.rec && !RH.shown ? `<button class="btn ghost wide" data-rh="recgo">${picSvg("mic")} Записать ответ</button>` : "") + (RH.url ? `<audio class="tlaud" controls src="${RH.url}"></audio>` : "");
  }
  if(!RH.shown) h += `<button class="btn wide" data-rh="show">Показать образец</button>`;
  else h += `<div class="endoc rhm"><small class="muted">Образец ответа</small><div lang="en" class="rhmt">${tapG(q.a)}</div>${q.ar ? `<small class="muted">${esc(q.ar)}</small>` : ""}<div class="fupb">${playB(q.au, "", "Послушать образец")}</div></div>
    <div class="exkg rhrate"><span>Как получилось?</span><button data-rh="r1">Получилось</button><button data-rh="r0">Ещё поработать</button></div>`;
  return h;
}
function rhItemBody(it, a, i){
  const W = RH.wr;
  if(it.k==="c") return `<div class="exopts">` + W.ord[i].map(k => `<button class="exopt${a.sel===k ? " sel" : ""}" data-rhopt="${k}" lang="${it.tx ? "ru" : "en"}">${esc(it.o[k])}</button>`).join("") + `</div>`;
  if(it.k==="o") return `<div class="exbuilt">${a.built.length ? a.built.map((k, n) => `<button class="exchip on" data-rhun="${n}" lang="en">${esc(it.words[k])}</button>`).join("") : `<span class="muted small">Нажимайте на слова по порядку</span>`}</div><div class="expool">`
    + W.pool[i].map(k => `<button class="exchip${a.built.includes(k) ? " used" : ""}" data-rhadd="${k}" ${a.built.includes(k) ? "disabled" : ""} lang="en">${esc(it.words[k])}</button>`).join("") + `</div>` + (a.built.length ? `<button class="btn ghost small" data-rhclr>Сначала</button>` : "");
  return `<input class="exin" data-rhin type="text" lang="en" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" placeholder="Впишите ответ" value="${esc(a.val || "")}">`;
}
function rhWrite(d){
  const W = RH.wr, it = W.items[W.i], a = W.ans[W.i], n = W.items.length, left = Math.max(0, Math.ceil((W.end - Date.now()) / 1000));
  const lv = exLevels(d).find(l => l.id===it.l) || {};
  let h = `<div class="rhw"><button class="ccrumb" data-rh="quit">${icon("back","sm")} Выйти из репетиции</button><div class="rhtop"><span>Письменно · ${W.i + 1} из ${n}</span><b id="rhLeft" class="rhleft${left < 120 ? " low" : ""}">${mmss(left)}</b></div>`;
  h += `<div class="rhdots">` + W.items.map((x, i) => `<button class="${i===W.i ? "cur" : ""}${rhAns(x, W.ans[i]) != null ? " on" : ""}" data-rhgo="${i}" aria-label="Задание ${i + 1}">${i + 1}</button>`).join("") + `</div>`;
  h += `<div class="exq" ${it.au ? "" : 'lang="en"'}>${fmtQ(it.q)}</div>` + (it.au ? `<button class="btn ghost exlisten" data-explay="${esc(it.au)}">${picSvg("headphones")} Послушать</button>` : "") + rhItemBody(it, a, W.i);
  h += `<div class="exspace"></div><div class="exdock"><div class="exdin"><div class="btnrow">` + (W.i > 0 ? `<button class="btn ghost" data-rhgo="${W.i - 1}">Назад</button>` : "")
    + (W.i < n - 1 ? `<button class="btn" data-rhgo="${W.i + 1}">Дальше</button>` : `<button class="btn" data-rh="fin">Сдать работу</button>`) + `</div>` + (W.i < n - 1 ? `<button class="btn ghost small" data-rh="fin">Сдать сейчас</button>` : "") + `</div></div></div>`;
  return h;
}
function rhEnd(d){
  const R = RH.res || rhGet(); if(!R) return rhIntro(d);
  const lv = exLevels(d), nm = id => (lv.find(l => l.id===id) || {}).n || id, ix = exIdx(d);
  let h = crumb() + head("circle-check", "Итог репетиции", (R.s.n ? `беседа ${R.s.ok} из ${R.s.n} · ` : "") + `письменно ${R.w.ok} из ${R.w.n}`);
  const bar = (a, b) => `<span class="exprog"><i style="width:${b ? Math.round(a / b * 100) : 0}%"></i></span>`;
  h += `<h3 class="ch3">Письменная часть по темам</h3><div class="endoc rhres">` + Object.keys(R.w.by).map(k => `<div class="rhr"><b>${esc(nm(k))}</b><span>${R.w.by[k][0]} из ${R.w.by[k][1]}</span>${bar(R.w.by[k][0], R.w.by[k][1])}</div>`).join("") + `</div>`;
  h += `<h3 class="ch3">Беседа по темам</h3><div class="endoc rhres">` + Object.keys(R.s.by).map(k => `<div class="rhr"><b>${esc(k)}</b><span>${R.s.by[k][0]} из ${R.s.by[k][1]}</span>${bar(R.s.by[k][0], R.s.by[k][1])}</div>`).join("") + `</div>`;
  const wl = Object.keys(R.w.by).filter(k => R.w.by[k][0] < R.w.by[k][1]).sort((x, y) => (R.w.by[y][1] - R.w.by[y][0]) - (R.w.by[x][1] - R.w.by[x][0])).slice(0, 4);
  const ft = fuTopics(d), sw = Object.keys(R.s.by).filter(k => R.s.by[k][0] < R.s.by[k][1]);
  h += `<h3 class="ch3">Слабые темы</h3>`;
  if(!wl.length && !sw.length) h += `<p class="muted">Слабых мест не видно. Повторите «Мои ошибки» и можно отдыхать.</p>`;
  wl.forEach(k => { const bi = (R.w.bad || []).map(id => ix[id]).find(x => x && x.l===k);
    h += `<div class="rhw1"><b>${esc(nm(k))}</b><small class="muted">неверно ${R.w.by[k][1] - R.w.by[k][0]} из ${R.w.by[k][1]}</small><div class="btnrow"><button class="btn small" data-cen="exs" data-exlv="${esc(k)}">Тренировать ступень</button><button class="btn ghost small" ${refGoAttr(bi ? refLinkFor(bi) : "ref")}>Справочник</button></div></div>`; });
  sw.forEach(k => { const ti = ft.findIndex(t => t.t===k);
    h += `<div class="rhw1"><b>Беседа: ${esc(k)}</b><small class="muted">образец стоит посмотреть ещё раз</small><div class="btnrow"><button class="btn small" data-cen="${ti >= 0 ? "fu:" + ti : "fu"}">Продолжи разговор</button><button class="btn ghost small" data-cen="ref:q">Справочник: вопросы</button></div></div>`; });
  if((R.w.bad || []).length && ix[R.w.bad[0]]) h += `<h3 class="ch3">Что стоит повторить</h3>` + R.w.bad.map(id => ix[id]).filter(Boolean).map(it => { const lat = it.k!=="c" || !it.tx; return `<div class="exmiss"><div class="exq sm" ${lat ? 'lang="en"' : ""}>${fmtQ(it.q)}</div><div class="exright" ${lat ? 'lang="en"' : ""}><b>${hlText(rightOf(it))}</b></div><p class="exwhy">${hlText(it.w)}</p></div>`; }).join("");
  h += `<div class="btnrow"><button class="btn" data-rh="again">Ещё раз</button><button class="btn ghost" data-cen="exs" data-exlv="mist">Мои ошибки</button><button class="btn ghost" data-cback>К разделу</button></div>`;
  return h;
}
function rehView(d){
  pvWarmIn(d.fu);
  if(RH.st==="talk" && !RH.q.length) RH.st = "intro";
  if(RH.st==="write" && !RH.wr) RH.st = "intro";
  if(RH.st==="intro") return rhIntro(d);
  if(RH.st==="talk") return rhTalk(d);
  if(RH.st==="write"){ if(!RH.tm) RH.tm = setInterval(rhTick, 500); return rhWrite(d); }
  return rhEnd(d);
}
document.addEventListener("click", e => {
  if(state.screen!=="cards" || !P.data) return;
  const b = e.target.closest("[data-rh],[data-rhopt],[data-rhadd],[data-rhun],[data-rhclr],[data-rhgo]"); if(!b) return;
  const d = P.data, D0 = b.dataset, W = RH.wr, keep = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
  if(D0.rhopt!==undefined){ W.ans[W.i].sel = +D0.rhopt; keep(); return; }
  if(D0.rhadd!==undefined){ const a = W.ans[W.i]; if(!a.built.includes(+D0.rhadd)) a.built.push(+D0.rhadd); keep(); return; }
  if(D0.rhun!==undefined){ W.ans[W.i].built.splice(+D0.rhun, 1); keep(); return; }
  if(D0.rhclr!==undefined){ W.ans[W.i].built = []; keep(); return; }
  if(D0.rhgo!==undefined){ W.i = +D0.rhgo; render(); window.scrollTo(0, 0); return; }
  const k = D0.rh;
  if(k==="go"){ rhStart(d); render(); window.scrollTo(0, 0); setTimeout(rhPlayQ, 150); return; }
  if(k==="w"){ rhStop(); RH.q = []; RH.ratings = []; rhWrStart(d); render(); window.scrollTo(0, 0); return; }
  if(k==="quit"){ if(!confirm("Выйти из репетиции? Ответы не сохранятся.")) return; rhStop(); rhClearUrl(); clearInterval(RH.tm); RH.tm = null; RH.st = "intro"; RH.wr = null; RH.q = []; render(); return; }
  if(k==="hear"){ rhPlayQ(); return; }
  if(k==="qt"){ RH.qa = !RH.qa; keep(); return; }
  if(k==="rec"){ RH.rec = b.checked; keep(); return; }
  if(k==="recgo"){ rhRec(true); return; }
  if(k==="recstop"){ rhRec(false); return; }
  if(k==="show"){ rhStop(); RH.shown = true; render(); return; }
  if(k==="r1" || k==="r0"){ try{ QA.pause(); }catch(x){} RH.ratings[RH.i] = k==="r1" ? 1 : 0; rhStop(); rhClearUrl(); RH.i++; RH.shown = false; RH.qa = false;
    if(RH.i >= RH.q.length){ rhWrStart(d); } render(); window.scrollTo(0, 0); if(RH.st==="talk") setTimeout(rhPlayQ, 150); return; }
  if(k==="fin"){ const left = RH.wr.items.filter((it, i) => rhAns(it, RH.wr.ans[i]) == null).length; if(left && !confirm(`Не отвечено заданий: ${left}. Сдать работу?`)) return; rhFinish(d); render(); window.scrollTo(0, 0); return; }
  if(k==="again"){ RH.st = "intro"; RH.res = null; render(); window.scrollTo(0, 0); return; }
});
document.addEventListener("input", e => { if(e.target && e.target.dataset && e.target.dataset.rhin!==undefined && RH.wr){ RH.wr.ans[RH.wr.i].val = e.target.value; } });

// ---------- «Проверка базы»: все слова (выбрать перевод) и три формы неправильных глаголов ----------
const DG = {part:null, sel:null, fb:null, tm:null};
const dgGet = () => { const o = LS.get("enDiag", null) || {}; o.w = o.w || {}; o.v = o.v || {}; return o; };
const dgL = (d, k) => (d.diag && d.diag[k]) || [], dgW = d => [...dgL(d, "b"), ...dgL(d, "w"), ...dgL(d, "x")], dgWP = () => ["b", "w", "x"].includes(DG.part) ? DG.part : "w", dgV = d => (d.diag && d.diag.v) || [];
const dgAlts = f => f.split("|");
const dgOkV = (f, u) => dgAlts(f).some(x => normA(x) === normA(u)) || (f.includes("|") && normA(u) === normA(dgAlts(f).join(" ")));
function dgStat(d){
  const o = dgGet(), W = dgW(d), V = dgV(d);
  const wd = W.filter(w => o.w[w.id]), wk = wd.filter(w => (o.w[w.id].k === 1 || o.w[w.id].k === 3) && !o.w[w.id].g);
  const vs = m => { const d0 = V.filter(v => o.v[dgVK(v, m)]); return {d:d0, k:d0.filter(v => o.v[dgVK(v, m)].ok.every(Boolean) && !o.v[dgVK(v, m)].g)}; };
  const v1 = vs("v"), v2 = vs("vr"), vd = [...v1.d, ...v2.d], vk = [...v1.k, ...v2.k];
  return {o, W, V, wd, wk, vd, vk, v1, v2};
}
function dgNextW(d){ const o = dgGet(); return dgL(d, dgWP()).find(w => !o.w[w.id]); }
const dgVM = () => DG.part === "vr" ? "vr" : "v";   // v: дана 1-я форма -> 2-я, 3-я, перевод; vr: дан перевод -> три формы
const dgVK = (v, m) => (m || dgVM()) === "v" ? "1:" + v.f[0] : v.f[0];
function dgNextV(d){ const o = dgGet(); return dgV(d).find(v => !o.v[dgVK(v)]); }
const pctS = (a, b) => b ? Math.round(a / b * 100) + "%" : "";
function diagView(d){
  if(!d.diag) return crumb() + head("clipboard-list", "Проверка базы", "") + `<div class="endoc"><p class="muted">Раздел появится позже.</p></div>`;
  if(DG.part === "w" || DG.part === "b" || DG.part === "x") return dgWordView(d);
  if(DG.part === "v" || DG.part === "vr") return dgVerbView(d);
  if(DG.part === "r") return dgResView(d);
  const s = dgStat(d);
  let h = crumb() + head("clipboard-list", "Проверка базы", "все слова раздела и три формы глаголов");
  h += `<p class="muted small enhint">Уверены — «Проверить». Есть догадка — впишите её и нажмите «Предполагаю». Совсем не знаете — «Не знаю». Можно прерваться, место запомнится. В конце нажмите «Результат» и пришлите его в чат.</p>`;
  const part = (k, ic, b, done, all, sm) => `<button class="crow" data-cen="diag:${k}"><span class="cem">${picSvg(ic)}</span><span class="cct"><b>${b}</b><small>${done >= all ? "готово" : done ? `пройдено ${done} из ${all}` : sm}</small><span class="exprog"><i style="width:${all ? Math.round(done / all * 100) : 0}%"></i></span></span>${icon("chev","sm muted")}</button>`;
  const bl = dgL(d, "b"), wl = dgL(d, "w"), dn = l => l.filter(w => s.o.w[w.id]).length;
  h += part("b", "message-circle", "1. Базовые слова", dn(bl), bl.length, `${bl.length} слов для беседы: часто, вчера, семья, места`);
  const xl = dgL(d, "x"); if(xl.length) h += part("x", "pencil", "2. Базовые слова наоборот", dn(xl), xl.length, `${xl.length} слов: русское слово, вы пишете по-английски`);
  h += part("w", "book-open", "3. Слова по темам зачёта", dn(wl), wl.length, `${wl.length} слов и фраз из учебника и списков преподавателя`);
  h += part("v", "repeat", "4. Глаголы: от первой формы", s.v1.d.length, s.V.length, `${s.V.length} глаголов: дана 1-я форма, вписать 2-ю, 3-ю и перевод`);
  h += part("vr", "repeat", "5. Глаголы: от перевода", s.v2.d.length, s.V.length, `${s.V.length} глаголов: дан перевод, вписать все три формы`);
  const nidk = Object.values(s.o.w).filter(x => x.k === 2).length + Object.values(s.o.v).filter(x => !x.u.some(Boolean)).length;
  if(s.wd.length || s.vd.length) h += `<button class="btn wide" data-cen="diag:r">Результат</button><div class="btnrow">` + (nidk ? `<button class="btn ghost small" data-dg="redo">Ещё раз всё, где «Не знаю» (${nidk})</button>` : "") + `<button class="btn ghost small" data-dg="reset">Начать заново</button></div>`;
  return h;
}
function dgBar(n, all){ return `<div class="exbar"><span class="exbarb"><i style="width:${all ? Math.round(n / all * 100) : 0}%"></i></span><span>${n + 1} из ${all}</span></div>`; }
const dgBack = `<button class="ccrumb" data-cback>${icon("back","sm")} Проверка базы</button>`;
const ruN = x => String(x || "").toLowerCase().replace(/ё/g, "е").replace(/\([^)]*\)/g, " ").replace(/[^а-яa-z\s-]/g, " ").replace(/\s+/g, " ").trim();
const ruV = d => String(d).split(/[,;/]|\bили\b/).map(ruN).filter(Boolean);
const stemEq = (a, b) => { if(a === b) return true; if(a.length < 4 || b.length < 4) return false; let i = 0; while(i < a.length && i < b.length && a[i] === b[i]) i++; return i >= Math.max(4, Math.min(a.length, b.length) - 2); };
function dgOkW(w, u){   // мягкая проверка: любой вариант перевода, окончания не важны
  const un = ruN(u), uw = un.split(" ").filter(x => x.length > 1); if(!un) return false;
  return ruV(w.d).some(v => { if(v === un) return true; const vw = v.split(" ").filter(x => x.length > 1); return vw.length && vw.every(x => uw.some(y => stemEq(x, y))) || stemEq(v.replace(/ /g, ""), ruN(u).replace(/ /g, "")); });
}
// пока печатают в разделе — прячем нижнее меню (иначе оно поднимается с клавиатурой и закрывает кнопки)
document.addEventListener("focusin", e => { if(e.target && e.target.matches && e.target.matches("textarea.exin,input.exin,textarea,input[type=text]") && document.documentElement.classList.contains("ensect")) document.documentElement.classList.add("entyping"); });
document.addEventListener("focusout", () => setTimeout(() => { const a = document.activeElement; if(!(a && a.matches && a.matches("textarea,input"))) document.documentElement.classList.remove("entyping"); }, 50));
if(!document.getElementById("enTypCss")){ const st = document.createElement("style"); st.id = "enTypCss"; st.textContent = "html.entyping #nav{display:none!important}"; document.head.appendChild(st); }
// кнопки сразу под полем, а не внизу экрана: иначе открытая клавиатура поднимает их поверх поля
const DG_BTNS = (chk, gs) => `<div class="dgbt" style="margin-top:12px;display:flex;flex-direction:column;gap:8px"><button class="btn wide" data-dg="${chk}">Проверить</button><div style="display:flex;gap:8px"><button class="btn ghost" style="flex:1" data-dg="${gs}">Предполагаю</button><button class="btn ghost" style="flex:1" data-dg="idk">Не знаю</button></div></div>`;
function dgWordView(d){
  const w = DG.fb ? dgW(d).find(x => x.id === DG.fb.id) : dgNextW(d);
  if(!w){ DG.part = null; return diagView(d); }
  const W = dgL(d, dgWP()), n = W.indexOf(w), fb = DG.fb, rv = !!w.rev;
  let h = dgBack + dgBar(n, W.length) + `<div class="exlv">${rv ? "Напишите по-английски · " : ""}${esc((d.diag.g || {})[w.g] || "")}</div>` + (rv ? `<div class="exq">${esc(w.d)}</div>` : `<div class="exq" lang="en">${esc(w.t)}</div>`)
    + (w.a && (!rv || fb) ? `<button class="btn ghost exlisten" data-explay="en-audio/${esc(w.a)}">${picSvg("headphones")} Послушать</button>` : "");
  h += `<textarea rows="1" class="exin dgwin${fb ? (fb.k === 1 || fb.k === 3 ? " ok" : fb.k === 0 ? " bad" : "") : ""}" data-dgw type="text" lang="${rv ? "en" : "ru"}" autocomplete="off" ${rv ? 'autocapitalize="off" autocorrect="off" spellcheck="false"' : ""} enterkeyhint="done" placeholder="${rv ? "По-английски: можно предположение" : "Перевод: можно предположение"}" ${fb ? "readonly" : ""} style="resize:none;overflow:hidden;font:inherit;line-height:1.3">${fb && fb.u ? esc(fb.u) : ""}</textarea><div class="exspace"></div>`;
  if(fb){
    const ok = fb.k === 1 || fb.k === 3, ttl = fb.k === 1 ? (fb.g ? "Предположение верное" : "Верно") : fb.k === 3 ? "Засчитано" : fb.k === 2 ? "Запомните" : "Правильно так";
    h += `<div class="exdock fb"><div class="exdin"><div class="exfbp ${ok ? "ok" : "bad"}"><div class="exfh">${ttl}</div><div class="exright">${rv ? `${esc(w.d)} — <b lang="en">${esc((w.alt || [w.t]).join(" / "))}</b>` : `<b lang="en">${esc(w.t)}</b> — ${esc(w.d)}`}</div>`
      + (fb.k === 0 ? `<div class="btnrow"><button class="btn ghost small" data-dg="mine">${rv ? "Засчитать: это опечатка" : "Я это и имела в виду"}</button></div>` : "")
      + `<button class="btn wide exnext" data-dg="next">Дальше</button></div></div></div>`;
  } else h = h.replace('<div class="exspace"></div>', "") + DG_BTNS("wchk", "wgs");
  return h;
}
function dgCheckW(d, gs){
  const w = dgNextW(d); if(!w) return; const u = (($$q => $$q ? $$q.value : "")(document.querySelector("[data-dgw]")) || "").trim();
  if(!u) return toast(w.rev ? "Впишите слово или нажмите «Не знаю»" : "Впишите перевод или нажмите «Не знаю»");
  const k = (w.rev ? (w.alt || [w.t]).some(x => normA(x) === normA(u)) : dgOkW(w, u)) ? 1 : 0; dgSave(o => { o.w[w.id] = gs ? {k, u, g:1} : {k, u}; }); DG.fb = {id:w.id, k, u, g:gs ? 1 : 0};
}
function dgVerbView(d){
  const m = dgVM(), v = DG.fb ? dgV(d).find(x => dgVK(x) === DG.fb.id) : dgNextV(d);
  if(!v){ DG.part = null; return diagView(d); }
  const V = dgV(d), n = V.indexOf(v), fb = DG.fb, fr = m === "v";
  const lab = fr ? ["2 форма (прошедшее)", "3 форма", "перевод"] : ["1 форма (начальная)", "2 форма (прошедшее)", "3 форма"];
  const rt = fr ? [dgAlts(v.f[1]).join(" / "), dgAlts(v.f[2]).join(" / "), v.r] : v.f.map(f => dgAlts(f).join(" / "));
  let h = dgBack + dgBar(n, V.length) + `<div class="exlv">${fr ? "Впишите 2-ю и 3-ю формы и перевод" : "Впишите три формы"}</div>` + (fr ? `<div class="exq" lang="en">${esc(v.f[0])}</div>` : `<div class="exq">${esc(v.r)}</div>`);
  h += `<div class="dgv">` + lab.map((lb, k) => { const u = fb ? fb.u[k] : "", ok = fb && fb.ok[k], ru = fr && k === 2;
    return `<label class="dgl"><span class="muted small">${lb}</span><textarea rows="1" class="exin dgin${fb ? (ok ? " ok" : " bad") : ""}" data-dgk="${k}" type="text" lang="${ru ? "ru" : "en"}" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="${k < 2 ? "next" : "done"}" ${fb ? "readonly" : ""} style="resize:none;overflow:hidden;font:inherit;line-height:1.3">${esc(u)}</textarea></label>`
      + (fb && !ok ? `<div class="exright small"><span class="muted">Правильно:</span> <b ${ru ? "" : 'lang="en"'}>${esc(rt[k])}</b>${fb.ok[k] === false && ru && u ? ` <button class="btn ghost small" data-dg="vmine">Я это и имела в виду</button>` : ""}</div>` : ""); }).join("") + `</div><div class="exspace"></div>`;
  h += fb ? `<div class="exdock fb"><div class="exdin"><div class="exfbp ${fb.ok.every(Boolean) ? "ok" : "bad"}"><div class="exfh">${fb.ok.every(Boolean) ? (fb.g ? "Предположение верное" : "Верно") : "Правильно так"}</div><div class="exright"><b lang="en">${v.f.map(f => dgAlts(f).join("/")).join(" — ")}</b> — ${esc(v.r)}</div><button class="btn wide exnext" data-dg="next">Дальше</button></div></div></div>`
    : DG_BTNS("vchk", "vgs");
  if(!fb) h = h.replace('<div class="exspace"></div>', "");
  return h;
}
function dgReport(d){
  const s = dgStat(d), o = s.o, L = [];
  L.push("Проверка базы, " + new Date().toLocaleDateString("ru-RU"));
  const blk = (title, list, lb) => { const dn = list.filter(w => o.w[w.id]); if(!dn.length) return; const kn = w => (o.w[w.id].k === 1 || o.w[w.id].k === 3) && !o.w[w.id].g, gok = dn.filter(w => (o.w[w.id].k === 1 || o.w[w.id].k === 3) && o.w[w.id].g);
    L.push(""); L.push(`${title}: знаю ${dn.filter(kn).length} из ${dn.length} пройденных (всего ${list.length})`);
    Object.keys(d.diag.g || {}).forEach(g => { const a = dn.filter(w => w.g === g); if(a.length) L.push(`  ${d.diag.g[g]}: ${a.filter(kn).length} из ${a.length}`); });
    const idk = dn.filter(w => o.w[w.id].k === 2), bad = dn.filter(w => o.w[w.id].k === 0), mine = dn.filter(w => o.w[w.id].k === 3 && !o.w[w.id].g), gs = idk.filter(w => o.w[w.id].u);
    if(gok.length) L.push("Предположение оказалось верным: " + gok.map(w => `${lb(w)} («${o.w[w.id].u}»)`).join("; "));
    if(idk.length) L.push("Не знаю: " + idk.map(lb).join(", "));
    if(bad.length) L.push("Неверно: " + bad.map(w => `${lb(w)} (${o.w[w.id].g ? "предположила" : "написала"} «${o.w[w.id].u || ""}»)`).join("; "));
    if(mine.length) L.push("Засчитала сама: " + mine.map(w => `${lb(w)} («${o.w[w.id].u}»)`).join("; "));
    if(gs.length) L.push("Предположения при «Не знаю»: " + gs.map(w => `${lb(w)} («${o.w[w.id].u}»)`).join("; ")); };
  blk("Базовые слова, с английского", dgL(d, "b"), w => w.t);
  blk("Базовые слова наоборот, с русского", dgL(d, "x"), w => `${w.d} → ${w.t}`);
  blk("Слова по темам зачёта", dgL(d, "w"), w => w.t);
  L.push("");
  const vrep = (title, m, lab) => { const x = m === "v" ? s.v1 : s.v2; if(!x.d.length) return; const r = v => o.v[dgVK(v, m)], nm = v => v.f.map(f => dgAlts(f)[0]).join("-") + " (" + v.r + ")";
    L.push(""); L.push(`${title}: всё верно ${x.k.length} из ${x.d.length} пройденных (всего ${s.V.length})`);
    const vg = x.d.filter(v => r(v).ok.every(Boolean) && r(v).g), vi = x.d.filter(v => !r(v).u.some(Boolean)), vb = x.d.filter(v => !r(v).ok.every(Boolean) && r(v).u.some(Boolean));
    if(vg.length) L.push("Предположение оказалось верным: " + vg.map(nm).join("; "));
    if(vi.length) L.push("Не знаю: " + vi.map(nm).join("; "));
    if(vb.length) L.push("Ошибки: " + vb.map(v => `${nm(v)} — ${r(v).g ? "предположила" : "написала"}: ${r(v).u.map((x, k) => lab[k] + " " + (x || "—") + (r(v).ok[k] ? "" : " ✗")).join(", ")}`).join("; ")); };
  vrep("Глаголы от первой формы", "v", ["2ф", "3ф", "перевод"]);
  vrep("Глаголы от перевода", "vr", ["1ф", "2ф", "3ф"]);
  return L.join("\n");
}
function dgResView(d){
  const s = dgStat(d), o = s.o, idk = s.wd.filter(w => o.w[w.id].k === 0 || o.w[w.id].k === 2 || o.w[w.id].g), vb = s.V.filter(v => ["v", "vr"].some(m => { const r = o.v[dgVK(v, m)]; return r && (!r.ok.every(Boolean) || r.g); }));
  let h = dgBack + head("circle-check", "Результат", `слова: ${s.wk.length} из ${s.wd.length} ${pctS(s.wk.length, s.wd.length)} · глаголы: ${s.vk.length} из ${s.vd.length}`);
  h += `<button class="btn wide" data-dg="copy">Скопировать результат для чата</button><textarea class="dgtx" readonly rows="6" style="display:block;width:100%;box-sizing:border-box;margin:10px 0;padding:10px;border-radius:12px;border:1px solid rgba(0,0,0,.12);font:inherit;font-size:13px;background:transparent;color:inherit">${esc(dgReport(d))}</textarea>`;
  if(idk.length) h += `<button class="btn ghost wide" data-dg="tomw">Добавить ${idk.length} незнакомых слов в «Мои слова»</button>`;
  if(idk.length) h += `<h3 class="ch3">Слова, которые стоит выучить</h3><div class="endoc"><table><tbody>` + idk.map(w => `<tr><td lang="en"><b>${esc(w.t)}</b></td><td>${esc(w.d)}</td></tr>`).join("") + `</tbody></table></div>`;
  if(vb.length) h += `<h3 class="ch3">Глаголы, которые стоит повторить</h3><div class="endoc"><table><tbody>` + vb.map(v => `<tr><td lang="en"><b>${v.f.map(f => dgAlts(f).join("/")).join(" — ")}</b></td><td>${esc(v.r)}</td></tr>`).join("") + `</tbody></table></div>`;
  return h;
}
function dgSave(fn){ const o = dgGet(); fn(o); LS.set("enDiag", o); }
function dgCheckV(d, gs){
  const v = dgNextV(d); if(!v) return; const fr = dgVM() === "v", key = dgVK(v);
  const u = [0, 1, 2].map(k => ((document.querySelector(`[data-dgk="${k}"]`) || {}).value || "").trim());
  if(!u.some(Boolean)) return toast("Впишите хотя бы одну форму или нажмите «Не знаю»");
  const ok = fr ? [!!u[0] && dgOkV(v.f[1], u[0]), !!u[1] && dgOkV(v.f[2], u[1]), !!u[2] && dgOkW({d:v.r}, u[2])] : v.f.map((f, k) => !!u[k] && dgOkV(f, u[k]));
  dgSave(o => { o.v[key] = gs ? {u, ok, g:1} : {u, ok}; }); DG.fb = {id:key, u, ok, g:gs ? 1 : 0};
}
document.addEventListener("click", e => {
  if(state.screen!=="cards" || !P.data) return;
  const b = e.target.closest("[data-dg]"); if(!b) return;
  const d = P.data, k = b.dataset.dg; clearTimeout(DG.tm);
  if(k === "wchk" || k === "wgs"){ dgCheckW(d, k === "wgs"); render(); setTimeout(() => { const x = document.querySelector('[data-dg="next"]'); if(x) x.focus(); }, 60); return; }
  if(k === "mine"){ if(!DG.fb) return; const id = DG.fb.id; dgSave(o => { if(o.w[id]) o.w[id].k = 3; }); DG.fb.k = 3; render(); return; }
  if(k === "home"){ DG.part = null; DG.fb = null; render(); window.scrollTo(0, 0); return; }
  if(k === "w" || k === "b" || k === "x" || k === "v" || k === "vr" || k === "r"){ DG.part = k; DG.fb = null; render(); window.scrollTo(0, 0); setTimeout(() => { const i = document.querySelector('[data-dgk="0"],[data-dgw]'); if(i) i.focus(); }, 80); return; }
  if(k === "reset"){ if(!confirm("Стереть ответы проверки и пройти её заново?")) return; LS.set("enDiag", {}); DG.fb = null; render(); return; }
  if(k === "next"){ DG.fb = null; render(); window.scrollTo(0, 0); setTimeout(() => { const i = document.querySelector('[data-dgk="0"],[data-dgw]'); if(i) i.focus(); }, 80); return; }
  if(k === "idk"){
    if(DG.part === "w" || DG.part === "b" || DG.part === "x"){ const w = dgNextW(d); if(!w) return; const u = ((document.querySelector("[data-dgw]") || {}).value || "").trim(); dgSave(o => { o.w[w.id] = {k:2, u}; }); DG.fb = {id:w.id, k:2, u}; }
    else { const v = dgNextV(d); if(!v) return; const key = dgVK(v); dgSave(o => { o.v[key] = {u:["", "", ""], ok:[false, false, false]}; }); DG.fb = {id:key, u:["", "", ""], ok:[false, false, false]}; }
    render(); return;
  }
  if(k === "vchk" || k === "vgs"){ dgCheckV(d, k === "vgs"); render(); return; }
  if(k === "vmine"){ if(!DG.fb) return; const id = DG.fb.id; DG.fb.ok[2] = true; dgSave(o => { if(o.v[id]) o.v[id].ok[2] = true; }); render(); return; }
  if(k === "redo"){ dgSave(o => { Object.keys(o.w).forEach(id => { if(o.w[id].k === 2) delete o.w[id]; }); Object.keys(o.v).forEach(id => { if(!o.v[id].u.some(Boolean)) delete o.v[id]; }); }); DG.fb = null; render(); toast("Слова с «Не знаю» вернулись в проверку"); return; }
  if(k === "copy"){
    const t = dgReport(d), ta = document.querySelector(".dgtx");
    const fall = () => { if(ta){ ta.focus(); ta.select(); try{ document.execCommand("copy"); toast("Скопировано"); }catch(e){ toast("Выделите текст ниже и скопируйте"); } } };
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => toast("Скопировано. Вставьте в чат"), fall); else fall();
    return;
  }
  if(k === "tomw"){
    const o = dgGet(), l = myWords(); let n = 0;
    dgW(d).filter(w => o.w[w.id] && (o.w[w.id].k === 0 || o.w[w.id].k === 2 || o.w[w.id].g)).forEach(w => { if(!l.some(x => x.w === w.t)){ l.push({w:w.t, r:w.d, s:"", t:"Проверка базы", at:Date.now()}); n++; } });
    LS.set("enMyWords", l); mwSync(); toast(n ? `Добавлено слов: ${n}` : "Эти слова уже в «Мои слова»"); return;
  }
});
document.addEventListener("keydown", e => {
  if(e.key !== "Enter" || e.repeat || state.screen!=="cards" || (DG.part !== "w" && DG.part !== "b" && DG.part !== "x") || !P.data) return;
  if(e.target && e.target.dataset && e.target.dataset.dgw !== undefined && !DG.fb){ e.preventDefault(); dgCheckW(P.data); render(); setTimeout(() => { const x = document.querySelector('[data-dg="next"]'); if(x) x.focus(); }, 60); }
});
document.addEventListener("keydown", e => {
  if(e.key !== "Enter" || state.screen!=="cards" || (DG.part !== "v" && DG.part !== "vr") || !e.target || !e.target.dataset || e.target.dataset.dgk === undefined) return;
  e.preventDefault(); const k = +e.target.dataset.dgk;
  if(k < 2){ const nx = document.querySelector(`[data-dgk="${k + 1}"]`); if(nx) nx.focus(); }
  else if(!DG.fb && P.data){ dgCheckV(P.data); render(); setTimeout(() => { const b = document.querySelector('[data-dg="next"]'); if(b) b.focus(); }, 60); }
});

window.ENG = {view, hub:hubView, dg:{next:() => dgNextW(P.data), nextV:() => dgNextV(P.data), report:() => dgReport(P.data), mw:() => myWords()}, info:() => ({i:P.i, t:A.currentTime, paused:A.paused, src:A.src, dur:A.duration, err:A.error && A.error.code})};
})();
