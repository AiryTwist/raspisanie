/* Правки статей Словаря по общему коду — работает и в «Расписании», и в отдельном «Словаре ЛА» (slovar/).
   Сам Словарь (gym/data.json) не меняется: правки лежат в Supabase (scripts/slovar.sql) и накладываются поверх при загрузке.
   Читают правки все; менять может тот, кто ввёл код (проверяет сервер). Правка: {t, zh, d, dz, say:[…], goal:[рус, кит], dose:{возраст: текст}, how:[[рус, кит], …]} —
   только изменённые поля. Журнал «было — стало» видят те, кто ввёл код: «Проверено», «Переозвучить», «Отменить».
   Пользуется общим из app.js: LS, rpc, esc, icon, pushSheet, openSheet, refreshSheet, sheetBack, closeSheet, toast, render, state, SH, $. */
(function(){
const TXT = ["t","zh","d","dz","say","add","addz","url","off","pic"], TM = ["goal","dose","how"], AGES = [["1-4","1–4 класс"],["5-8","5–8 класс"],["9-11","9–11 класс"],["sport","Студенты"]];
const NAME = {t:"Название", zh:"Название на китайском", d:"Описание", dz:"Описание на китайском", say:"Как сказать", goal:"Зачем", dose:"Сколько", how:"Как исправить", add:"От преподавателя", addz:"От преподавателя, на китайском", url:"Ссылка", off:"Видна ли статья", pic:"Картинка"};
const isOwn = id => /^nw-/.test(id);   // статья, которую добавил преподаватель: целиком лежит в базе правок, {c: папка, t, d, …}
const same = (a, b) => JSON.stringify(a===undefined ? null : a)===JSON.stringify(b===undefined ? null : b), copy = x => x===undefined ? undefined : JSON.parse(JSON.stringify(x));
let C = LS.get("slEdits", null); if(!C || !C.items) C = {ver:"", items:{}};
let H = null, FEED = null, FERR = "", busy = false;   // H — Словарь (gym.js): item, tm, reindex, redraw
const isRep = r => r.kind==="note" && !!(r.v && r.v.rep);   // сообщил студент через «Нашли ошибку?»
const me = () => LS.get("slMe", null);                // {code, who} — после верного кода

/* ---------- наложение ---------- */
const tmOf = (T, k, id) => { for(const ch in T||{}) if(T[ch][k] && T[ch][k][id]) return T[ch][k][id]; return null; };
const src = (T, id, f) => tmOf(T, f==="how" ? "fix" : "ex", id);
function put(it, T, v){   // сначала вернуть исходное, потом положить правку: повторное наложение безопасно
  const b = it._b || (it._b = {}); let ch = false;
  TXT.concat(TM).forEach(f => { const o = TXT.includes(f) ? it : src(T, it.id, f); if(!o) return;
    if(!(f in b)){ if(!v || v[f]===undefined) return; b[f] = copy(o[f]); }
    const nv = v && v[f]!==undefined ? copy(f==="dose" ? Object.assign({}, b[f], v[f]) : v[f]) : copy(b[f]);
    if(!same(o[f], nv)){ o[f] = nv; ch = true; } });
  return ch;
}
const mkOwn = (id, v) => ({id, c:v.c, t:v.t||"", zh:v.zh||"", d:v.d||"", dz:v.dz||"", say:v.say||[], add:v.add, addz:v.addz, url:v.url, off:v.off, pic:v.pic, fig:[], ln:[], lnz:[], src:"добавлено преподавателем", own:1});
function patch(d){ const m = {}, cs = new Set((d.cats||[]).map(c => c.id)); (d.items||[]).forEach(it => m[it.id] = it); for(const id in C.items){ const v = C.items[id].v; if(!v) continue; if(isOwn(id)){ if(!m[id] && cs.has(v.c)) d.items.push(mkOwn(id, v)); } else if(m[id]) put(m[id], d.athlTm, v); } }
function syncOwn(){ let n = 0; const ids = new Set(Object.keys(C.items).filter(isOwn)); H.items().forEach(it => { if(it.own) ids.add(it.id); });
  ids.forEach(id => { const v = (C.items[id]||{}).v, it = H.item(id); if(!v){ if(it){ H.del(id); n++; } return; } const x = mkOwn(id, v); if(!it){ if(H.add(x)) n++; } else if(!same(x, Object.fromEntries(Object.keys(x).map(k => [k, it[k]])))){ Object.assign(it, x); H.reindex(it); n++; } }); return n; }
function applyAll(){ if(!H) return false; let n = syncOwn(); H.items().forEach(it => { if(it.own) return; const e = C.items[it.id]; if((e && e.v || it._b) && put(it, H.T(), e && e.v)){ H.reindex(it); n++; } }); return n > 0; }
async function pull(){
  try{ const r = await rpc("sl_list", {p_ver:C.ver||""}); if(r && !r.same && r.items){ C = {ver:r.ver, items:r.items}; try{ LS.set("slEdits", C); }catch(e){} if(applyAll()) H.redraw(); if(window.SLG) SLG.words(); } }catch(e){}   // нет сети — остаются правки, сохранённые на телефоне
}
async function feed(){ const m = me(); if(!m) return; try{ const r = await rpc("sl_feed", {p_code:m.code}); if(r.err){ FERR = r.err; if(r.err==="code"){ LS.del("slMe"); FEED = null; if(window.ACC && ACC.tdrop) ACC.tdrop(); } } else { FEED = r.rows.filter(x => !/^(kw|gp|bk|ly)-/.test(x.id) && !(window.SLOVAR_LA && isRep(x) && H && !H.item(x.id))); FERR = ""; } }catch(e){ FERR = "net"; }
  if($("sl_feed")) refreshSheet(); place(); }
function place(){ const b = document.querySelector("[data-slrow]"); if(!b) return; if(window.SLOVAR_LA){ b.outerHTML = row(); return; } b.remove(); const g = document.querySelector("#gmain .gtiles"); if(!g) return; if(nNew()) g.insertAdjacentHTML("beforebegin", row()); else g.parentElement.lastElementChild.insertAdjacentHTML("afterend", row()); }   // есть непроверенные — плашка над разделами, нет — внизу
function attach(h){ H = h; pull(); feed(); }
let seen = Date.now();
document.addEventListener("visibilitychange", () => { if(document.visibilityState==="visible" && H && Date.now()-seen > 60000){ seen = Date.now(); pull(); feed(); } });

/* ---------- ударение: в данных «`» после гласной, в полях — видимый знак ---------- */
const show = s => String(s||"").replace(/`/g, "\u0301"), back = s => String(s||"").replace(/\u0301/g, "`").replace(/[ \t]+/g, " ").trim();
const ERR = {code:"Код не подошёл", wait:"Слишком много неверных попыток. Подождите 15 минут", conflict:"Эту статью только что поправил другой человек. Закройте окно и откройте статью ещё раз", bad:"Не получилось сохранить: проверьте поля", net:"Нет связи. Проверьте интернет и попробуйте ещё раз"};
const say = (id, k) => { const m = $(id); if(m) m.textContent = ERR[k] || k || ""; };
const call = async (fn, a) => { try{ return await rpc(fn, a); }catch(e){ return {err:"net"}; } };

/* ---------- вход по коду ---------- */
function openLogin(){
  const m = me() || {};
  pushSheet(() => openSheet(`<h2>${window.SLOVAR_LA ? "Для преподавателя" : "Правка словаря"}</h2><p class="muted">${window.SLOVAR_LA ? "Введите кодовое слово. Появятся группы, отчёт и кнопка «Изменить» у каждой статьи." + (window.ACC && ACC.me() ? " Аккаунт запомнит его, второй раз вводить не придётся." : "") : "Введите код: появится кнопка «Изменить» у каждой статьи."}</p>
    <div class="form"><label>${window.SLOVAR_LA ? "Кодовое слово" : "Код"}<input id="sl_code" autocomplete="off" autocapitalize="off" spellcheck="false"></label><label>Как подписывать ваши правки<input id="sl_who" maxlength="40" value="${esc(m.who||(window.ACC && ACC.me()||{}).login||"")}" placeholder="Имя"></label></div>
    <div class="btnrow"><button class="btn" data-sl="login">Войти</button></div><p id="sl_m" role="status" class="muted"></p>`));
}
async function login(b){
  const code = $("sl_code").value.trim(), who = $("sl_who").value.trim(); if(!code) return say("sl_m", "Введите код"); if(!who) return say("sl_m", "Напишите имя");
  b.disabled = true; const r = await call("sl_check", {p_code:code}); b.disabled = false; if(!r.ok) return say("sl_m", r.err || "net");
  LS.set("slMe", {code, who}); if(window.ACC && ACC.tkeep){ ACC.tkeep(); ACC.role(); } closeSheet(() => { toast(window.SLOVAR_LA ? "Включён режим преподавателя" : "Готово: теперь можно менять статьи"); render(); }); feed();
}

/* ---------- окно правки ---------- */
const ta = (id, label, val, n) => `<label>${label}<textarea id="${id}" rows="${n||2}">${esc(show(val))}</textarea></label>`;
let NEW = null; const itemOf = id => H.item(id) || (NEW && NEW.id===id ? NEW : {id, say:[]});   // NEW — статья, которую сейчас добавляют
function openNew(c){ NEW = {id:"nw-" + [...crypto.getRandomValues(new Uint8Array(4))].map(x => x.toString(16).padStart(2, "0")).join(""), c, t:"", zh:"", d:"", dz:"", say:[], own:1}; openEdit(NEW.id); }
function openEdit(id){
  const it = itemOf(id), nw = NEW && NEW.id===id && !H.item(id), hist = (FEED||[]).some(r => r.id===id); const ex = src(H.T(), id, "goal"), fx = src(H.T(), id, "how");
  pushSheet(() => openSheet(`<div data-sledit="${esc(id)}"><h2>${nw ? "Новая статья" : "Изменить статью"}</h2>${nw ? "" : `<div id="sl_pic">${picBlock(id)}</div>`}
    <div class="form">${ta("sl_t", NAME.t, it.t, 1)}${ta("sl_d", NAME.d, it.d, 6)}${ta("sl_say", NAME.say + " — каждая фраза с новой строки", (it.say||[]).join("\n"), 3)}${ta("sl_add", "Дописать от себя: появится под описанием", it.add, 2)}<label>Ссылка, например на видео<input id="sl_url" inputmode="url" autocomplete="off" value="${esc(it.url||"")}" placeholder="https://"></label>
    <button type="button" class="btn small ghost" data-sl="acc">Ударение</button><p class="muted small">Поставьте курсор сразу после гласной и нажмите «Ударение». Ещё раз — убрать.</p>
    ${ex ? ta("sl_goal", NAME.goal, ex.goal[0], 2) + AGES.filter(a => ex.dose[a[0]]).map(a => `<label>${NAME.dose}: ${a[1]}<input id="sl_dose_${a[0]}" value="${esc(ex.dose[a[0]])}"></label>`).join("") : ""}
    ${fx ? ta("sl_how", NAME.how + " — каждый совет с новой строки", fx.how.map(x => x[0]).join("\n"), 4) : ""}</div>
    <details class="tw:my-3"><summary class="tw:min-h-11 tw:cursor-pointer tw:py-2 tw:font-semibold">Китайский перевод</summary><div class="form">${ta("sl_zh", NAME.zh, it.zh, 1)}${ta("sl_dz", NAME.dz, it.dz, 5)}${ta("sl_addz", NAME.add, it.addz, 2)}${ex ? ta("sl_goalz", NAME.goal, ex.goal[1], 2) : ""}${fx ? ta("sl_howz", NAME.how, fx.how.map(x => x[1]).join("\n"), 4) : ""}</div></details>
    ${nw ? "" : `<div class="form">${ta("sl_note", "Что исправить в рисунке, анимации или озвучке", "", 2)}</div>`}
    <div class="btnrow"><button class="btn" data-sl="save">${nw ? "Добавить" : "Сохранить"}</button></div><p id="sl_m" role="status" class="muted"></p>
    ${nw ? "" : `<div class="btnrow tw:mt-4 tw:flex-wrap">${hist ? `<button class="btn small ghost" data-sl="hist" data-id="${esc(id)}">История правок</button>` : ""}${!it.own && txtV(id) ? `<button class="btn small ghost" data-sl="orig">Вернуть исходный текст</button>` : ""}<button class="btn small ghost" data-sl="off">${it.own ? "Удалить статью" : it.off ? "Вернуть в словарь" : "Убрать из словаря"}</button></div>`}</div>`));
  document.querySelectorAll("[data-sledit] textarea").forEach(e => { if(e.offsetParent) grow(e); });
}
/* ---------- картинка статьи: скрыть, поставить свою, вернуть. Сохраняется сразу, отдельно от текста ---------- */
const picBlock = id => { const it = itemOf(id), p = it.pic, has = H.figs(it).length > 0 || !!(it._fg ? it._fg.an : it.an), one = it.figs && it.figs[0]; if(it.figs && it.figs.length) H.need(it);
  return `<div class="tw:mb-4 tw:rounded-2xl tw:bg-[var(--card)] tw:p-3"><b>Картинка</b>${one ? H.figBox(one, 0) : ""}<p class="muted small tw:my-1">${p && p.x ? "Скрыта: студенты видят только текст." : p ? "Стоит ваша картинка. Прежняя сохранена." : has ? "Если в рисунке ошибка, его можно скрыть, пока не исправим, или заменить своим." : "У этой статьи картинки нет. Можно добавить свою."}</p>
    <div class="btnrow tw:flex-wrap"><label class="btn small tw:cursor-pointer">${p && p.f ? "Заменить другой" : "Поставить свою"}<input type="file" accept="image/*" class="tw:sr-only" data-slpicf="${esc(id)}"></label>${!(p && p.x) && has ? `<button type="button" class="btn small ghost" data-sl="picx">Скрыть картинку</button>` : ""}${p ? `<button type="button" class="btn small ghost" data-sl="picr">${has ? "Вернуть прежнюю" : "Убрать картинку"}</button>` : ""}</div><p id="sl_pm" role="status" class="muted small tw:m-0"></p></div>`; };
async function picSet(id, p, msg){ if(busy) return; busy = true; say("sl_pm", "Сохраняем…"); const v = {...((C.items[id]||{}).v || {})}; if(p) v.pic = p; else delete v.pic; const ok = await send(id, Object.keys(v).length ? v : null, "sl_pm"); busy = false; if(!ok) return; const e = $("sl_pic"); if(e) e.innerHTML = picBlock(id); toast(msg); }
const jpg = (im, max, q) => { const k = Math.min(1, max/Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.naturalWidth*k)); c.height = Math.max(1, Math.round(im.naturalHeight*k)); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, c.width, c.height); return {u:c.toDataURL("image/jpeg", q), w:c.width, h:c.height}; };
async function picFile(e){ const id = e.dataset.slpicf, f = e.files[0]; e.value = ""; if(!f || busy) return; const m = me(); if(!m) return openLogin(); say("sl_pm", "Загружаем…"); const url = URL.createObjectURL(f), im = new Image();
  try{ im.src = url; await im.decode(); if(!im.naturalWidth) throw 0; }catch(x){ URL.revokeObjectURL(url); return say("sl_pm", "Этот файл не открылся. Нужна картинка: JPG или PNG"); }
  let big = null, th = null; for(const [s, q] of [[1400,.85],[1200,.75],[900,.7],[700,.6]]){ big = jpg(im, s, q); if(big.u.length < 650000) break; } for(const [s, q] of [[220,.7],[160,.6],[110,.5]]){ th = jpg(im, s, q); if(th.u.length < 9000) break; } URL.revokeObjectURL(url);
  const k = [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, "0")).join(""), r = await call("sl_file_put", {p_code:m.code, p_id:k, p_i:0, p_d:big.u}); if(r.err) return say("sl_pm", r.err==="full" ? "Место для файлов закончилось" : r.err);
  picKeep(k, big.u); await picSet(id, {f:k, w:big.w, h:big.h, th:th.u}, "Картинка заменена: её уже видят все"); }
/* полная картинка: один раз из базы, дальше из памяти телефона */
const PU = k => new URL("sl-pic/" + k, location.href).href.split("#")[0], picKeep = (k, u) => { if(window.caches) caches.open("sl-pics").then(c => c.put(PU(k), new Response(u))).catch(() => {}); };
async function picGet(k){ try{ const h = await (await caches.open("sl-pics")).match(PU(k)); if(h) return await h.text(); }catch(e){} const u = await rpc("sl_file_get", {p_id:k, p_i:0}); if(typeof u!=="string") throw 0; picKeep(k, u); return u; }
document.addEventListener("change", e => { if(e.target.dataset && e.target.dataset.slpicf) picFile(e.target); });
async function report(id, v){ try{ const r = await rpc("sl_rep", {p_id:id, p_v:v}); return !!r.ok; }catch(e){ return false; } }

const keepV = id => { const v = (C.items[id]||{}).v || {}, o = {}; ["off","pic"].forEach(k => { if(v[k]) o[k] = v[k]; }); return Object.keys(o).length ? o : null; };   // что остаётся, когда возвращают исходный текст
const txtV = id => { const v = (C.items[id]||{}).v; return !!v && Object.keys(v).some(k => k!=="off" && k!=="pic"); };
const lines = id => back2($(id).value), back2 = s => String(s).split("\n").map(back).filter(Boolean);
function collect(id){   // все поля формы → правка целиком; поле, равное исходному, в неё не входит
  const it = itemOf(id), b = it._b || {}, ex = src(H.T(), id, "goal"), fx = src(H.T(), id, "how"), now = {}, v = {}, bad = [];
  now.t = back($("sl_t").value.replace(/\n/g, " ")); now.zh = back($("sl_zh").value.replace(/\n/g, " ")); now.d = back($("sl_d").value); now.dz = back($("sl_dz").value); now.say = lines("sl_say"); now.add = back($("sl_add").value); now.addz = back($("sl_addz").value); now.url = $("sl_url").value.trim(); if(/^[\w-]+(\.[\w-]+)+(\/|$)/.test(now.url)) now.url = "https://" + now.url;
  if(now.url && !/^https?:\/\/[^\s"<>]{4,400}$/.test(now.url)) bad.push("Проверьте ссылку: она начинается с https://");
  if(!now.t) bad.push("Напишите название"); if(!now.d) bad.push("Напишите описание");
  if(ex){ now.goal = [back($("sl_goal").value), back($("sl_goalz").value)]; now.dose = {}; AGES.forEach(a => { const e = $("sl_dose_" + a[0]); if(e) now.dose[a[0]] = e.value.trim() || ex.dose[a[0]]; }); }
  if(fx){ const r = lines("sl_how"), z = lines("sl_howz"); now.how = r.map((x, i) => [x, z[i] || ""]); if(!r.length) bad.push("Напишите, как исправить"); }
  for(const f in now){ const o = TXT.includes(f) ? it : src(H.T(), id, f), base = f in b ? b[f] : o[f], eq = Array.isArray(base) || typeof base==="object" ? same(norm(base), norm(now[f])) : back(base)===now[f];
    if(!eq) v[f] = f==="dose" ? Object.fromEntries(Object.entries(now.dose).filter(([k, x]) => x!==base[k])) : now[f]; }
  if(it.own){ const o = {c:it.c}; for(const f in now) if(Array.isArray(now[f]) ? now[f].length : now[f]) o[f] = now[f]; if(it.pic) o.pic = it.pic; return {v:o, bad:bad[0]}; }
  if(it.off) v.off = 1; if(it.pic) v.pic = it.pic; return {v:Object.keys(v).length ? v : null, bad:bad[0]};
}
const norm = x => Array.isArray(x) ? x.map(norm) : x && typeof x==="object" ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, norm(y)])) : back(x);
function full(id, v){ if(isOwn(id)) return Object.fromEntries(TXT.map(f => [f, v ? v[f] : undefined])); const it = H.item(id), b = it._b || {}, o = {}; TXT.concat(TM).forEach(f => { const s = TXT.includes(f) ? it : src(H.T(), id, f); if(s) o[f] = v && v[f]!==undefined ? (f==="dose" ? Object.assign({}, f in b ? b[f] : s[f], v[f]) : v[f]) : f in b ? b[f] : s[f]; }); return o; }   // статья целиком с правкой v
async function send(id, v, msg){   // true — сохранено
  const m = me(); if(!m){ openLogin(); return false; }
  const cur = C.items[id], a = full(id, cur && cur.v), z = full(id, v), was = {}; Object.keys(z).forEach(f => { if(!same(a[f], z[f])) was[f] = a[f]===undefined ? null : a[f]; });
  if(!Object.keys(was).length) return true;
  const r = await call("sl_put", {p_code:m.code, p_who:m.who, p_id:id, p_prev:cur ? cur.n : 0, p_v:v, p_was:was});
  if(r.err){ say(msg, r.err); if(r.err==="conflict") pull(); return false; }
  C.items[id] = {n:r.n, v}; C.ver = ""; try{ LS.set("slEdits", C); }catch(e){}   // номер версии сбрасываем: следующая проверка возьмёт полный список
  if(isOwn(id)) syncOwn(); else if(put(H.item(id), H.T(), v)) H.reindex(H.item(id)); feed(); return true;
}
async function save(b){
  const id = b.closest("[data-sledit]").dataset.sledit, c = collect(id), note = $("sl_note") ? $("sl_note").value.trim() : "", nw = isOwn(id) && !H.item(id); if(c.bad) return say("sl_m", c.bad); if(busy) return;
  busy = true; b.disabled = true; let ok = await send(id, c.v, "sl_m");
  if(ok && note){ const m = me(), r = await call("sl_note", {p_code:m.code, p_who:m.who, p_id:id, p_text:note}); if(r.err){ ok = false; say("sl_m", r.err); } else feed(); }
  busy = false; b.disabled = false; if(ok){ sheetBack(); NEW = null; toast(nw ? "Статья добавлена, её уже видят все" : note ? "Сохранено, замечание отправлено" : "Сохранено: правку уже видят все"); setTimeout(() => H.redraw(), 80); }
}
function accent(){   // знак ударения у курсора в том поле, где он стоял
  const e = LAST; if(!e || !document.body.contains(e)) return toast("Сначала поставьте курсор после гласной"); const p = e.selectionStart, s = e.value;
  if(s[p]==="\u0301" || s[p-1]==="\u0301"){ const q = s[p]==="\u0301" ? p : p-1; e.value = s.slice(0, q) + s.slice(q+1); e.focus(); e.setSelectionRange(q, q); return; }
  if(!/[аеёиоуыэюя]/i.test(s[p-1]||"")){ e.focus(); return toast("Курсор должен стоять сразу после гласной"); }
  e.value = s.slice(0, p) + "\u0301" + s.slice(p); e.focus(); e.setSelectionRange(p+1, p+1);
}
const grow = e => { e.style.minHeight = "0"; e.style.height = "auto"; e.style.height = e.scrollHeight + 4 + "px"; };   // поле — по высоте текста
document.addEventListener("input", e => { if(e.target.matches && e.target.matches("[data-sledit] textarea")) grow(e.target); });
document.addEventListener("toggle", e => { if(e.target.closest && e.target.closest("[data-sledit]")) e.target.querySelectorAll("textarea").forEach(grow); }, true);
let LAST = null; document.addEventListener("focusin", e => { if(e.target.matches && e.target.matches("[data-sledit] textarea")) LAST = e.target; });

/* ---------- журнал правок ---------- */
const ST = {new:"новое", ok:"проверено", voice:"ждёт переделки", done:"переделано", merged:"внесено в словарь"};
const voiceF = r => r.kind==="ed" && !isOwn(r.id) && r.was && ("t" in r.was || "say" in r.was), zhF = r => { const w = r.was; return !!w && r.kind==="ed" && !!r.v && ("d" in w && !("dz" in w) || "t" in w && !("zh" in w) || pair(r, "goal") || pair(r, "how")); };
const pair = (r, f) => { const a = r.was[f], z = r.v && r.v[f]; if(!a || !z) return false; const p = x => f==="goal" ? [x] : x, k = i => JSON.stringify(p(a).map(y => y[i]))!==JSON.stringify(p(z).map(y => y[i])); return k(0) && !k(1); };
const when = s => new Date(s).toLocaleString("ru-RU", {day:"numeric", month:"long", hour:"2-digit", minute:"2-digit"});
const nNew = () => (FEED||[]).filter(r => r.st==="new").length;
const title = id => { const it = H && H.item(id); if(it) return show(it.t); const r = (FEED||[]).find(x => x.id===id && (x.v && x.v.t || x.was && x.was.t)); return r ? show(r.v && r.v.t || r.was.t) : id; };
const RW = {pic:"картинка", txt:"текст", zh:"перевод", snd:"озвучка"}, wOf = r => (Array.isArray(r.v.w) ? r.v.w : []).map(k => RW[k]).filter(Boolean).join(", ") || "без уточнения", stOf = r => isRep(r) && r.st==="ok" ? "исправлено" : ST[r.st];
const jrow = r => `<button class="row" data-sl="one" data-n="${r.n}"><span><b>${esc(title(r.id))}</b><small>${r.st==="new" ? "Новая · " : isRep(r) ? stOf(r)[0].toUpperCase() + stOf(r).slice(1) + " · " : ""}${esc(r.who)} · ${when(r.at)} · ${isRep(r) ? "ошибка: " + wOf(r) : r.kind==="note" ? "замечание" : isOwn(r.id) && !r.pv ? "новая статья" : isOwn(r.id) && !r.v ? "статья удалена" : Object.keys(r.was||{}).map(f => f==="off" ? (r.v && r.v.off ? "убрана из словаря" : "возвращена в словарь") : NAME[f].toLowerCase()).join(", ")}</small></span>${icon("chev","sm muted")}</button>`;
function openHist(id){ pushSheet(() => openSheet(`<h2>История правок</h2><p class="muted">${esc(title(id))}</p><div class="list">${(FEED||[]).filter(r => r.id===id).map(jrow).join("")}</div>`)); }
const str = (f, x) => f==="pic" ? (!x ? "из словаря" : x.x ? "скрыта" : "своя картинка") : f==="off" ? (x ? "убрана из словаря" : "видна всем") : x==null || x==="" ? "—" : f==="say" ? x.join("\n") : f==="goal" ? x.filter(Boolean).join("\n") : f==="how" ? x.map(y => y.filter(Boolean).join(" ")).join("\n") : f==="dose" ? AGES.filter(a => x[a[0]]).map(a => a[1] + ": " + x[a[0]]).join("\n") : x;
function openFeed(){ feed();
  pushSheet(() => { const L = FEED||[], g = [["Ошибки, о которых сообщили студенты", L.filter(r => r.st==="new" && isRep(r))], ["Новые правки", L.filter(r => r.st==="new" && !isRep(r))], ["Ждут переделки", L.filter(r => r.st==="voice")], ["Раньше", L.filter(r => !["new","voice"].includes(r.st))]];
    openSheet(`<div id="sl_feed"><h2>Правки словаря</h2>${FERR ? `<p class="muted">${ERR[FERR]||""}</p>` : !FEED ? `<p class="muted">Загружаем…</p>` : !L.length ? `<p class="muted">Правок пока нет.</p>` : ""}${g.filter(x => x[1].length).map(([h, rs]) => `<h3>${h}</h3><div class="list">${rs.map(jrow).join("")}</div>`).join("")}
    <p class="tw:mt-6"><button class="btn small ghost" data-sl="out">Выйти из режима правки</button></p></div>`); });
}
const repPic = r => { const it = H.item(r.id), v = r.v; if(!it || typeof v.f!=="string" || !(v.x>=0 && v.x<=1 && v.y>=0 && v.y<=1)) return ""; H.need(it); const h = H.figBox(v.f, 0, [v.x, v.y]); return h ? `<div class="gsheet">${h}</div>` : H.figs(it).includes(v.f) ? `<p class="gsheet muted">Загружаем картинку…</p>` : `<p class="gsheet muted">Место было отмечено на картинке, которую потом заменили.</p>`; };
function openOne(n){
  pushSheet(() => { const r = (FEED||[]).find(x => x.n===n); if(!r) return openSheet(`<p class="muted">Запись не найдена.</p>`);
    const z = r.kind==="ed" && (H.item(r.id) || isOwn(r.id)) ? full(r.id, r.v) : {}, box = (h, x, dim) => `<div class="tw:mt-1 tw:rounded-xl tw:p-3 tw:text-base tw:leading-6 tw:whitespace-pre-line ${dim ? "tw:bg-[var(--card2)] tw:text-[var(--muted)]" : "tw:bg-[var(--accent-soft)]"}"><span class="tw:block tw:text-sm tw:font-semibold">${h}</span>${esc(show(x))}</div>`;
    openSheet(`<h2>${esc(title(r.id))}</h2><p class="muted">${esc(r.who)} · ${when(r.at)} · ${stOf(r)}</p>
      ${isRep(r) ? `<p class="tw:my-2"><b>Что неверно:</b> ${wOf(r)}${r.v.zh ? " (студент читает по-китайски)" : ""}</p>${r.v.text ? box("Сообщение", r.v.text) : ""}${repPic(r)}` : r.kind==="note" ? box("Замечание", r.v.text) : Object.keys(r.was||{}).map(f => `<h3>${NAME[f]}</h3>${box("Было", str(f, r.was[f]), true)}${box("Стало", str(f, z[f]))}`).join("")}
      ${voiceF(r) ? `<p class="tw:mt-4">Изменились слова, которые озвучены. Старая запись к ним больше не включается, пока читает голос телефона.</p>` : ""}${zhF(r) ? `<p class="tw:mt-2">Русский текст изменился, а китайский остался прежним. Проверьте перевод.</p>` : ""}
      <div class="btnrow tw:flex-wrap">${r.st==="new"||r.st==="voice"||r.st==="done" ? `<button class="btn" data-sl="mark" data-n="${n}" data-st="ok">${isRep(r) ? "Исправлено" : "Проверено"}</button>` : ""}${r.st!=="voice" && r.st!=="merged" ? `<button class="btn ghost" data-sl="mark" data-n="${n}" data-st="voice">${r.kind==="note" ? "Передать на переделку" : "Переозвучить"}</button>` : ""}${isRep(r) && H.item(r.id) ? `<button class="btn ghost" data-sl="edit" data-id="${esc(r.id)}">Изменить статью</button>` : ""}${H.item(r.id) ? `<button class="btn ghost" data-gopen="${esc(r.id)}">Открыть статью</button>` : ""}${r.kind==="ed" ? `<button class="btn ghost" data-sl="undo" data-n="${n}">${r.last ? "Отменить правку" : "Вернуть этот вариант"}</button>` : ""}</div><p id="sl_m" role="status" class="muted"></p>`); });
}
async function mark(b){ const m = me(), n = +b.dataset.n; if(!m) return; b.disabled = true; const r = await call("sl_mark", {p_code:m.code, p_n:n, p_st:b.dataset.st}); b.disabled = false; if(r.err) return say("sl_m", r.err);
  const x = (FEED||[]).find(y => y.n===n); if(x) x.st = b.dataset.st; place(); sheetBack(); }
async function undo(b){ const r = (FEED||[]).find(x => x.n===+b.dataset.n); if(!r || busy) return; busy = true; b.disabled = true; await pull(); const ok = await send(r.id, r.last ? r.pv : r.v, "sl_m"); busy = false; b.disabled = false; if(ok){ sheetBack(); toast("Готово"); setTimeout(() => H.redraw(), 80); } }

/* ---------- кнопки в Словаре ---------- */
const btn = it => me() && !it.my && !it._zm ? `<button data-sl="edit" data-id="${esc(it.id)}">Изменить</button>` : "";
/* внизу папки, только преподавателю: добавить статью и вернуть убранные */
const foot = c => { if(!me()) return ""; const L = H ? H.items().filter(it => it.c===c && it.off) : [];
  return `<button class="btn wide ghost tw:mt-3" data-sl="new" data-c="${esc(c)}">Добавить статью в эту папку</button>${L.length ? `<h3>Убраны из словаря</h3><div class="list">${L.map(it => `<button class="row" data-gopen="${esc(it.id)}"><span><b>${esc(show(it.t))}</b><small>Студенты её не видят</small></span>${icon("chev","sm muted")}</button>`).join("")}</div>` : ""}`; };
async function setOff(b){ const id = b.closest("[data-sledit]").dataset.sledit, it = H.item(id); if(!it || busy) return; if(it.own && !b.dataset.sure){ b.dataset.sure = 1; b.textContent = "Точно удалить?"; return; }
  busy = true; b.disabled = true; const v = {...((C.items[id]||{}).v || {})}, on = !it.off; if(on) v.off = 1; else delete v.off; const ok = await send(id, it.own || !Object.keys(v).length ? null : v, "sl_m"); busy = false; b.disabled = false;
  if(ok){ toast(it.own ? "Статья удалена" : on ? "Статью студенты больше не видят. Вернуть можно внизу папки" : "Статья снова видна всем"); if(it.own) closeSheet(() => H.redraw()); else { sheetBack(); setTimeout(() => H.redraw(), 80); } } }
const row = () => { const n = nNew(); return `<button class="gzmtog${n ? " on" : ""}" data-slrow data-sl="${me() ? "feed" : "enter"}"><b>${icon("edit","sm")}</b><span>${me() ? "Правки словаря" : "Править словарь"}<small>${me() ? (n ? "Есть непроверенные" : "Журнал изменений") : "Вход по коду"}</small></span>${n ? `<i>${n}</i>` : icon("chev","sm muted")}</button>`; };
const visible = () => !!me() || (typeof isAdmin==="function" && isAdmin() && typeof pinOk==="function" && pinOk());   // вход видит только владелец; в «Словаре ЛА» он в настройках, а строка — в блоке преподавателя (slovar/groups.js)
const top = () => visible() && nNew() ? row() : "", bottom = () => visible() && !nNew() ? row() : "";
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-sl]"); if(!b || !H) return; const k = b.dataset.sl;
  if(k==="enter") openLogin(); else if(k==="login") login(b); else if(k==="edit") openEdit(b.dataset.id); else if(k==="save") save(b); else if(k==="acc") accent(); else if(k==="new") openNew(b.dataset.c); else if(k==="hist") openHist(b.dataset.id); else if(k==="off") setOff(b); else if(k==="picx" || k==="picr") picSet(b.closest("[data-sledit]").dataset.sledit, k==="picx" ? {x:1} : null, k==="picx" ? "Картинку больше не видно" : "Картинка вернулась");
  else if(k==="orig"){ if(busy) return; busy = true; (id => send(id, keepV(id), "sl_m"))(b.closest("[data-sledit]").dataset.sledit).then(ok => { busy = false; if(ok){ sheetBack(); toast("Вернули исходный текст"); setTimeout(() => H.redraw(), 80); } }); }
  else if(k==="feed") openFeed(); else if(k==="one") openOne(+b.dataset.n); else if(k==="mark") mark(b); else if(k==="undo") undo(b);
  else if(k==="out"){ if(window.ACC && ACC.tout) ACC.tout(); LS.del("slMe"); FEED = null; closeSheet(() => render()); } });
/* кодовые слова групп «Словаря ЛА» лежат в той же таблице под номерами kw-…: статьями они не являются, в журнал не попадают (slovar/groups.js) */
const aux = id => (C.items[id]||{}).v || null;
async function auxPut(id, v){ const m = me(); let r; for(let i = 0; i < 2; i++){ r = await call("sl_put", {p_code:m.code, p_who:m.who, p_id:id, p_prev:(C.items[id]||{}).n || 0, p_v:v, p_was:null}); if(r.err!=="conflict") break; C.ver = ""; await pull(); } if(r.err) return r.err;
  C.items[id] = {n:r.n, v}; C.ver = ""; try{ LS.set("slEdits", C); }catch(e){} call("sl_mark", {p_code:m.code, p_n:r.n, p_st:"ok"}); return ""; }
const auxIds = p => Object.keys(C.items).filter(id => id.startsWith(p));
window.SLED = {picGet, report, aux, auxIds, feed, login:openLogin, auxPut, patch, attach, foot, btn, top, bottom, row};
})();
