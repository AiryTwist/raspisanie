/* Адвент-календарь: открытка «Поделиться» (картинка 1080×1350 для WhatsApp / WeChat / Telegram).
   window.advCard({kind:"pred"|"recipe"|"film"|"act", lang:"ru"|"zh", day, accent:"#17855a", data, labels:{title, sub, footer}}) → Promise<Blob PNG>
   labels.title — подпись сверху (по умолчанию по kind), labels.sub — строка даты (по умолчанию «N декабря» / «12月N日»), labels.footer — подпись внизу.
   Всё рисуется на canvas, без картинок и без эмодзи. Файл самостоятельный. */
(function(){
  "use strict";
  const W = 1080, H = 1350;
  const F_RU = '"AppInter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const F_ZH = '"AppInter", "PingFang SC", "Noto Sans CJK SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
  const TXT = {
    ru: { pred:"Предсказание на год", recipe:"Рецепт дня", film:"Фильм на вечер", act:"Зимнее дело",
          ing:"Понадобится", steps:"Как готовить", date:d=>`${d} декабря` },
    zh: { pred:"新年预言", recipe:"今日食谱", film:"今晚看什么", act:"冬日小事",
          ing:"材料", steps:"做法", date:d=>`12月${d}日` }
  };

  /* ---------- цвет ---------- */
  function rgb(hex){
    let h = String(hex || "#17855a").trim().replace("#", "");
    if (h.length === 3) h = h.split("").map(c => c + c).join("");
    const n = parseInt(h, 16);
    return isNaN(n) ? [23,133,90] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const css = (c, al) => al == null ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${al})`;
  function palette(accent){
    let a = rgb(accent);
    const lum = (0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]) / 255;
    if (lum > 0.62) a = mix(a, [0,0,0], 0.35);             // слишком светлый акцент — притемнить, чтобы линии читались
    const W3 = [255,255,255], K = [22,26,30];
    return {
      acc: css(a), accA: al => css(a, al),
      deep: css(mix(a, K, 0.45)),                            // заголовки
      ink: css(mix(a, K, 0.86)),                             // основной текст
      muted: css(mix(mix(a, [110,116,124], 0.8), W3, 0.05)), // второстепенный
      bg1: css(mix(a, W3, 0.86)), bg2: css(mix(a, W3, 0.76)),
      tint: css(mix(a, W3, 0.92)), tint2: css(mix(a, W3, 0.82)),
      quote: css(mix(a, W3, 0.62)), light: css(mix(a, W3, 0.55)), soft: css(mix(a, W3, 0.35))
    };
  }

  /* ---------- перенос текста ---------- */
  const CJK = /[⺀-⿿　-〿぀-ヿ㐀-䶿一-鿿豈-﫿︰-﹏＀-￯]/;
  const NO_START = "。，、．！？；：）》」』】〕〉”’…—–-·%‰℃°,.!?;:)]}»";
  const NO_END = "（《「『【〔〈“‘([{«";
  const isCJK = s => CJK.test(s);
  // токены: иероглиф = токен, слово (с пробелами после него) = токен
  function tokens(text){
    const raw = String(text == null ? "" : text).replace(/\s+/g, " ").trim()
      .match(/[⺀-⿿　-〿぀-ヿ㐀-䶿一-鿿豈-﫿︰-﹏＀-￯]|[^\s⺀-⿿　-〿぀-ヿ㐀-䶿一-鿿豈-﫿︰-﹏＀-￯]+ ?| /g) || [];
    const out = [];
    for (const t of raw){
      const head = t.trim()[0] || "";
      const prev = out[out.length - 1];
      // знак препинания / тире не начинает строку — приклеиваем к предыдущему
      if (prev != null && head && NO_START.includes(head) && (isCJK(t) || t.trim().length <= 2 || /^[—–-]/.test(t))){ out[out.length - 1] = prev + t; continue; }
      // открывающая скобка/кавычка и короткие предлоги (в, и, с, на…) не остаются в конце строки
      const last = prev == null ? "" : (prev.endsWith(" ") ? prev.trimEnd().split(" ").pop() : "");
      const glue = prev != null && (NO_END.includes(prev.trim().slice(-1)) ||
        /^[а-яё]{1,2}\.?$/i.test(last) || /^\d+([.,]\d+)?([–-]\d+)?$/.test(last));
      if (glue){ out[out.length - 1] = prev + t; continue; }
      out.push(t);
    }
    return out;
  }
  function ellipsize(ctx, s, maxW){
    s = s.replace(/[\s,.;:，。、；：—–-]+$/, "");
    while (s && ctx.measureText(s + "…").width > maxW) s = s.slice(0, -1).replace(/[\s,.;:，。、；：—–-]+$/, "");
    return s + "…";
  }
  // ctx.font должен быть уже задан. Возвращает массив строк.
  function wrap(ctx, text, maxW, maxLines){
    const lines = []; let cur = "";
    const fits = s => ctx.measureText(s.trimEnd()).width <= maxW;
    for (const t of tokens(text)){
      if (fits(cur + t)){ cur += t; continue; }
      if (cur.trim()){ lines.push(cur.trimEnd()); cur = ""; }
      if (fits(t)){ cur = t; continue; }
      for (const ch of t){                                  // слишком длинное слово — режем по буквам
        if (!fits(cur + ch) && cur){ lines.push(cur.trimEnd()); cur = ""; }
        cur += ch;
      }
    }
    if (cur.trim()) lines.push(cur.trimEnd());
    if (maxLines && lines.length > maxLines){
      const cut = lines.slice(0, maxLines);
      cut[maxLines - 1] = ellipsize(ctx, cut[maxLines - 1] + (isCJK(cut[maxLines - 1]) ? "" : " ") + lines[maxLines], maxW);
      return cut;
    }
    return lines;
  }

  // ровные строки для текста по центру: самая узкая ширина при том же числе строк
  function wrapBalanced(ctx, text, maxW, maxLines){
    const base = wrap(ctx, text, maxW, maxLines);
    if (base.length < 2 || (maxLines && base.length >= maxLines)) return base;
    let lo = maxW * 0.5, hi = maxW;
    for (let i = 0; i < 12; i++){ const mid = (lo + hi) / 2; if (wrap(ctx, text, mid).length > base.length) lo = mid; else hi = mid; }
    return wrap(ctx, text, hi + 1);
  }

  /* ---------- рисование: мелочи ---------- */
  function rr(x, X, Y, w, h, r){
    x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
    x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
  }
  function spaced(x, text, cx, y, sp){                       // текст с разрядкой, по центру
    const chars = [...text], ws = chars.map(c => x.measureText(c).width);
    const total = ws.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
    let px = cx - total / 2; const al = x.textAlign; x.textAlign = "left";
    chars.forEach((c, i) => { x.fillText(c, px, y); px += ws[i] + sp; });
    x.textAlign = al; return total;
  }
  function snowflake(x, cx, cy, r, color, lw){
    x.save(); x.translate(cx, cy); x.strokeStyle = color; x.lineWidth = lw || Math.max(1.5, r / 9); x.lineCap = "round";
    for (let i = 0; i < 6; i++){
      x.save(); x.rotate(i * Math.PI / 3);
      x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -r);
      const b1 = r * 0.5, b2 = r * 0.76, l1 = r * 0.3, l2 = r * 0.2;
      x.moveTo(0, -b1); x.lineTo(-l1 * 0.8, -b1 - l1 * 0.75); x.moveTo(0, -b1); x.lineTo(l1 * 0.8, -b1 - l1 * 0.75);
      x.moveTo(0, -b2); x.lineTo(-l2 * 0.8, -b2 - l2 * 0.75); x.moveTo(0, -b2); x.lineTo(l2 * 0.8, -b2 - l2 * 0.75);
      x.stroke(); x.restore();
    }
    x.restore();
  }
  function star(x, cx, cy, r, color){                        // четырёхлучевая искорка
    x.save(); x.fillStyle = color; x.beginPath();
    for (let i = 0; i < 8; i++){
      const a = i * Math.PI / 4 - Math.PI / 2, rad = i % 2 ? r * 0.28 : r;
      x.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    x.closePath(); x.fill(); x.restore();
  }
  function firBranch(x, X, Y, len, ang, color, lw){          // веточка ели: изогнутый стебель + мягкие иголки
    x.save(); x.translate(X, Y); x.rotate(ang); x.strokeStyle = color; x.lineCap = "round";
    const bend = -len * 0.08, at = t => [len * t, bend * 4 * t * (1 - t)];
    x.lineWidth = lw * 1.2; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(len * 0.5, bend * 2, len, 0); x.stroke();
    x.lineWidth = lw * 0.8;
    const n = Math.round(len / 9);
    for (let i = 1; i <= n; i++){
      const t = i / (n + 1), [px, py] = at(t), nl = len * 0.17 * (1 - t * 0.6) + 6;
      for (const side of [-1, 1]){
        x.beginPath(); x.moveTo(px, py);
        x.quadraticCurveTo(px + nl * 0.25, py + side * nl * 0.55, px + nl * 0.62, py + side * nl * 0.82);
        x.stroke();
      }
    }
    const [tx, ty] = at(1); x.beginPath(); x.moveTo(tx - 4, ty); x.lineTo(tx + 10, ty); x.stroke();
    x.restore();
  }
  function berries(x, X, Y, r, P){
    [[0,0],[r * 1.9,-r * 0.6],[r * 0.9,r * 1.6]].forEach(([dx, dy]) => {
      x.fillStyle = P.acc; x.beginPath(); x.arc(X + dx, Y + dy, r, 0, 7); x.fill();
      x.fillStyle = "rgba(255,255,255,.55)"; x.beginPath(); x.arc(X + dx - r * 0.33, Y + dy - r * 0.33, r * 0.3, 0, 7); x.fill();
    });
  }
  function garland(x, P){                                    // гирлянда-фестоны с шариками сверху
    const pts = [-40, 300, 780, 1120], top = 22, sag = 92;
    x.strokeStyle = P.accA(0.55); x.lineWidth = 3; x.lineCap = "round";
    const bulbs = [];
    for (let k = 0; k < pts.length - 1; k++){
      const a = pts[k], b = pts[k + 1], m = (a + b) / 2;
      x.beginPath(); x.moveTo(a, top); x.quadraticCurveTo(m, top + sag * 2, b, top); x.stroke();
      for (let i = 1; i < 6; i++){
        const t = i / 6, bx = (1 - t) * (1 - t) * a + 2 * (1 - t) * t * m + t * t * b, by = (1 - t) * (1 - t) * top + 2 * (1 - t) * t * (top + sag * 2) + t * t * top;
        bulbs.push([bx, by, (k * 5 + i) % 3]);
      }
    }
    bulbs.forEach(([bx, by, v]) => {
      x.fillStyle = P.accA(0.7); rr(x, bx - 5, by, 10, 9, 2); x.fill();
      x.fillStyle = v === 0 ? P.acc : v === 1 ? P.light : P.deep;
      x.beginPath(); x.ellipse(bx, by + 24, 11, 15, 0, 0, 7); x.fill();
      x.fillStyle = "rgba(255,255,255,.6)"; x.beginPath(); x.ellipse(bx - 4, by + 19, 2.6, 4.5, -0.4, 0, 7); x.fill();
    });
    // крепления
    pts.slice(1, -1).forEach(px => { snowflake(x, px, top + 4, 16, P.accA(0.75), 2.4); });
  }
  function rnd(seed){ let s = seed * 9301 + 49297; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }

  /* ---------- фон, карточка, шапка, подвал ---------- */
  const CARD = { x: 64, y: 156, w: W - 128, h: 1086, r: 46 };
  const CX = W / 2, IN = 128;                                // внутренние поля: контент от IN до W-IN
  const CW = W - IN * 2;

  function frame(x, P, o, F){
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, P.bg1); g.addColorStop(1, P.bg2);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // мягкие пятна света
    const rg = x.createRadialGradient(W * 0.8, H * 0.12, 10, W * 0.8, H * 0.12, 520);
    rg.addColorStop(0, "rgba(255,255,255,.55)"); rg.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = rg; x.fillRect(0, 0, W, H);
    // снежинки по фону
    const r = rnd(o.day || 1);
    for (let i = 0; i < 26; i++){
      const sx = r() * W, sy = 120 + r() * (H - 120), sr = 7 + r() * 16;
      if (sx > CARD.x - 10 && sx < CARD.x + CARD.w + 10 && sy > CARD.y - 10 && sy < CARD.y + CARD.h + 10) continue;
      if (r() < 0.55) snowflake(x, sx, sy, sr, P.accA(0.22 + r() * 0.15)); else { x.fillStyle = "rgba(255,255,255,.85)"; x.beginPath(); x.arc(sx, sy, 2 + r() * 3, 0, 7); x.fill(); }
    }
    garland(x, P);
    // веточки ели выглядывают из-за нижних углов карточки
    const by = CARD.y + CARD.h;
    firBranch(x, CARD.x + 40, by - 30, 190, Math.PI * 0.86, P.acc, 3);
    firBranch(x, CARD.x + 60, by - 10, 170, Math.PI * 0.68, P.accA(0.75), 3);
    firBranch(x, CARD.x + CARD.w - 40, by - 30, 190, Math.PI * 0.14, P.acc, 3);
    firBranch(x, CARD.x + CARD.w - 60, by - 10, 170, Math.PI * 0.32, P.accA(0.75), 3);
    // карточка с тенью
    x.save(); x.shadowColor = P.accA(0.22); x.shadowBlur = 50; x.shadowOffsetY = 16;
    x.fillStyle = "#fff"; rr(x, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r); x.fill(); x.restore();
    x.strokeStyle = P.accA(0.18); x.lineWidth = 2; rr(x, CARD.x + 16, CARD.y + 16, CARD.w - 32, CARD.h - 32, CARD.r - 14); x.stroke();
    berries(x, CARD.x + 14, by + 4, 9, P); berries(x, CARD.x + CARD.w - 34, by + 4, 9, P);
    // шапка
    x.textAlign = "center"; x.textBaseline = "alphabetic";
    const T = TXT[o.lang] || TXT.ru, L = o.labels || {};
    const title = L.title || T[o.kind] || "", date = L.sub || T.date(o.day);
    x.fillStyle = P.acc; x.font = `700 30px ${F}`;
    const tw = spaced(x, o.lang === "zh" ? title : title.toUpperCase(), CX, CARD.y + 92, o.lang === "zh" ? 8 : 4.5);
    snowflake(x, CX - tw / 2 - 34, CARD.y + 81, 13, P.acc, 2.4); snowflake(x, CX + tw / 2 + 34, CARD.y + 81, 13, P.acc, 2.4);
    x.fillStyle = P.muted; x.font = `500 30px ${F}`; x.fillText(date, CX, CARD.y + 140);
    // разделитель: линия — искорка — линия
    const dy = CARD.y + 178;
    x.strokeStyle = P.accA(0.3); x.lineWidth = 2;
    x.beginPath(); x.moveTo(CX - 150, dy); x.lineTo(CX - 22, dy); x.moveTo(CX + 22, dy); x.lineTo(CX + 150, dy); x.stroke();
    star(x, CX, dy, 12, P.acc);
    // подвал
    if (L.footer){ x.fillStyle = P.deep; x.font = `600 28px ${F}`; spaced(x, L.footer, CX, H - 50, 2); }
  }
  const BODY = { top: CARD.y + 218, bottom: CARD.y + CARD.h - 62 };

  /* ---------- раскладки (dry-run: считаем высоту, потом рисуем) ---------- */
  // каждая раскладка: (x, P, data, s, clamp, F, zh) → {h, draw(y)}
  function txtBlock(x, text, font, maxW, lh, maxLines, bal){
    x.font = font; const lines = (bal ? wrapBalanced : wrap)(x, text, maxW, maxLines);
    return { lines, h: lines.length * lh, font, lh };
  }
  function drawLines(x, b, X, y, color, align){
    x.font = b.font; x.fillStyle = color; x.textAlign = align || "left";
    b.lines.forEach((l, i) => x.fillText(l, X, y + b.lh * (i + 0.78)));
  }

  function layPred(x, P, text, s, clamp, F, zh){
    const size = s * 2, lh = size * (zh ? 1.5 : 1.32);
    const b = txtBlock(x, text, `500 ${size}px ${F}`, CW - 40, lh, clamp ? 6 : 0, true);
    const q = 70, gap = 34, orn = 70;
    return { h: q + gap + b.h + orn, draw(y){
      drawQuote(x, CX, y + q / 2, 34, P.quote);
      drawLines(x, b, CX, y + q + gap, P.ink, "center");
      const oy = y + q + gap + b.h + orn - 18;
      x.strokeStyle = P.accA(0.35); x.lineWidth = 2;
      x.beginPath(); x.moveTo(CX - 90, oy); x.lineTo(CX - 30, oy); x.moveTo(CX + 30, oy); x.lineTo(CX + 90, oy); x.stroke();
      snowflake(x, CX, oy, 16, P.acc, 2.4);
    }};
  }
  function drawQuote(x, cx, cy, sz, color){                  // «“» нарисованная: две капли
    x.save(); x.fillStyle = color;
    [-0.62, 0.62].forEach(k => {
      const ox = cx + k * sz, r = sz * 0.42;
      x.beginPath(); x.arc(ox, cy + sz * 0.18, r, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.moveTo(ox - r, cy + sz * 0.18);
      x.quadraticCurveTo(ox - r * 1.05, cy - sz * 0.62, ox + r * 0.75, cy - sz * 0.78);
      x.quadraticCurveTo(ox - r * 0.1, cy - sz * 0.35, ox + r * 0.2, cy - sz * 0.15);
      x.closePath(); x.fill();
    });
    x.restore();
  }

  function heading(x, P, text, X, y, F, zh, w){
    x.font = `700 ${zh ? 28 : 25}px ${F}`; x.fillStyle = P.acc; x.textAlign = "left";
    const label = zh ? text : text.toUpperCase();
    let px = X; for (const c of label){ x.fillText(c, px, y); px += x.measureText(c).width + (zh ? 6 : 3); }
    x.strokeStyle = P.accA(0.2); x.lineWidth = 2; x.beginPath(); x.moveTo(px + 14, y - 9); x.lineTo(X + w, y - 9); x.stroke();
  }

  function layRecipe(x, P, r, s, clamp, F, zh, T, withTip){
    const parts = [];
    const tb = txtBlock(x, r.t, `700 ${Math.round(s * 1.75)}px ${F}`, CW, s * 1.75 * 1.2, clamp ? 2 : 0, true);
    parts.push({ h: tb.h, draw: y => drawLines(x, tb, CX, y, P.deep, "center") });
    if (r.n){
      const fs = Math.round(s * 0.9); x.font = `600 ${fs}px ${F}`; const nw = x.measureText(r.n).width + fs * 1.6, ph = fs * 1.75;
      parts.push({ h: ph, gap: s * 0.55, draw: y => {
        x.fillStyle = P.tint2; rr(x, CX - nw / 2, y, nw, ph, ph / 2); x.fill();
        x.font = `600 ${fs}px ${F}`; x.fillStyle = P.deep; x.textAlign = "center"; x.fillText(r.n, CX, y + ph * 0.66);
      }});
    }
    const hh = 34;
    parts.push({ h: hh, gap: s * 1.1, draw: y => heading(x, P, T.ing, IN, y + 26, F, zh, CW) });
    // продукты: две колонки, если их больше четырёх
    const ing = r.i || [], two = ing.length > 4, colGap = 44, colW = two ? (CW - colGap) / 2 : CW, bulX = s * 0.95;
    const fsI = Math.round(s * 0.95), lhI = fsI * 1.3, rowGap = s * 0.42;
    const ib = ing.map(t => txtBlock(x, t, `400 ${fsI}px ${F}`, colW - bulX, lhI, clamp ? 2 : 0));
    const half = two ? Math.ceil(ing.length / 2) : ing.length;
    const colH = arr => arr.reduce((a, b) => a + b.h + rowGap, -rowGap);
    const ih = Math.max(colH(ib.slice(0, half)), two ? colH(ib.slice(half)) : 0);
    parts.push({ h: ih, gap: s * 0.6, draw: y => {
      [ib.slice(0, half), ib.slice(half)].forEach((col, ci) => {
        let yy = y; const X = IN + ci * (colW + colGap);
        col.forEach(b => {
          x.fillStyle = P.acc; x.beginPath(); x.arc(X + 7, yy + lhI * 0.5, 5.5, 0, 7); x.fill();
          drawLines(x, b, X + bulX, yy, P.ink); yy += b.h + rowGap;
        });
      });
    }});
    parts.push({ h: hh, gap: s * 1.1, draw: y => heading(x, P, T.steps, IN, y + 26, F, zh, CW) });
    const fsS = Math.round(s * 0.95), lhS = fsS * 1.32, numR = s * 0.62, numX = numR * 2 + 18;
    (r.s || []).forEach((t, i) => {
      const b = txtBlock(x, t, `400 ${fsS}px ${F}`, CW - numX, lhS, clamp ? (clamp > 1 ? 1 : 2) : 0);
      parts.push({ h: b.h, gap: i ? s * 0.5 : s * 0.6, draw: y => {
        x.fillStyle = P.acc; x.beginPath(); x.arc(IN + numR, y + lhS * 0.5, numR, 0, 7); x.fill();
        x.fillStyle = "#fff"; x.font = `700 ${Math.round(numR * 1.15)}px ${F}`; x.textAlign = "center";
        x.fillText(String(i + 1), IN + numR, y + lhS * 0.5 + numR * 0.4);
        drawLines(x, b, IN + numX, y, P.ink);
      }});
    });
    if (withTip && r.tip){
      const fsT = Math.round(s * 0.88), lhT = fsT * 1.35, pad = s * 0.75, ico = 40;
      const b = txtBlock(x, r.tip, `${zh ? 400 : "italic 400"} ${fsT}px ${F}`, CW - pad * 2 - ico, lhT, 0);
      parts.push({ h: b.h + pad * 1.6, gap: s * 1.0, draw: y => {
        x.fillStyle = P.tint; rr(x, IN, y, CW, b.h + pad * 1.6, 22); x.fill();
        star(x, IN + pad + 12, y + pad * 0.8 + lhT * 0.5, 14, P.acc);
        drawLines(x, b, IN + pad + ico, y + pad * 0.8, P.deep);
      }});
    }
    return stack(parts);
  }
  function stack(parts){
    const h = parts.reduce((a, p) => a + p.h + (p.gap || 0), 0);
    return { h, draw(y){ parts.forEach(p => { y += p.gap || 0; p.draw(y); y += p.h; }); } };
  }

  function layFilms(x, P, films, s, clamp, F, zh){
    const parts = [];
    (films || []).slice(0, 2).forEach((f, i) => {
      if (i) parts.push({ h: 40, gap: s * 1.1, draw: y => {
        x.strokeStyle = P.accA(0.25); x.lineWidth = 2; x.beginPath(); x.moveTo(IN + 60, y + 20); x.lineTo(CX - 40, y + 20); x.moveTo(CX + 40, y + 20); x.lineTo(W - IN - 60, y + 20); x.stroke();
        snowflake(x, CX, y + 20, 16, P.acc, 2.4);
      }});
      const tb = txtBlock(x, f.t, `700 ${Math.round(s * 1.5)}px ${F}`, CW - 92, s * 1.5 * 1.22, clamp ? 2 : 0);
      const tx = IN + 92;
      parts.push({ h: Math.max(tb.h, 70), gap: i ? s * 1.1 : 0, draw: y => {
        filmIcon(x, IN + 32, y + Math.min(tb.lh, 70) / 2 + 2, P);
        drawLines(x, tb, tx, y, P.deep);
      }});
      if (f.o){ const ob = txtBlock(x, f.o, `italic 400 ${Math.round(s * 0.88)}px ${F}`, CW - 92, s * 0.88 * 1.3, 1);
        parts.push({ h: ob.h, gap: s * 0.15, draw: y => drawLines(x, ob, tx, y, P.muted) }); }
      if (f.y){ const yb = txtBlock(x, f.y, `600 ${Math.round(s * 0.84)}px ${F}`, CW - 92, s * 0.84 * 1.3, 1);
        parts.push({ h: yb.h, gap: s * 0.3, draw: y => drawLines(x, yb, tx, y, P.acc) }); }
      if (f.w){ const wb = txtBlock(x, f.w, `400 ${s}px ${F}`, CW - 92, s * (zh ? 1.5 : 1.38), clamp ? 4 : 0);
        parts.push({ h: wb.h, gap: s * 0.55, draw: y => drawLines(x, wb, tx, y, P.ink) }); }
    });
    return stack(parts);
  }
  function filmIcon(x, cx, cy, P){                           // хлопушка-кадр: рамка с перфорацией
    x.save(); x.strokeStyle = P.acc; x.lineWidth = 3; x.lineJoin = "round";
    rr(x, cx - 28, cy - 22, 56, 44, 8); x.stroke();
    x.fillStyle = P.acc;
    for (let i = 0; i < 4; i++){ rr(x, cx - 22 + i * 12.5, cy - 17, 7, 6, 1.5); x.fill(); rr(x, cx - 22 + i * 12.5, cy + 11, 7, 6, 1.5); x.fill(); }
    x.beginPath(); x.moveTo(cx - 5, cy - 7); x.lineTo(cx + 8, cy); x.lineTo(cx - 5, cy + 7); x.closePath(); x.fill();
    x.restore();
  }

  function layAct(x, P, a, s, clamp, F, zh){
    const parts = [];
    const hb = txtBlock(x, a.h, `700 ${Math.round(s * 1.9)}px ${F}`, CW - 20, s * 1.9 * 1.2, clamp ? 3 : 0, true);
    parts.push({ h: hb.h, draw: y => drawLines(x, hb, CX, y, P.deep, "center") });
    parts.push({ h: 30, gap: s * 0.6, draw: y => star(x, CX, y + 15, 13, P.acc) });
    if (a.d){ const db = txtBlock(x, a.d, `400 ${Math.round(s * 1.02)}px ${F}`, CW - 30, s * 1.02 * (zh ? 1.55 : 1.42), clamp ? 6 : 0, true);
      parts.push({ h: db.h, gap: s * 0.6, draw: y => drawLines(x, db, CX, y, P.ink, "center") }); }
    if (a.f && a.f.length){
      const pad = s * 0.95, fsT = Math.round(s * 0.92), fsB = Math.round(s * 0.86), icoW = 46;
      const tb = txtBlock(x, a.f[0], `700 ${fsT}px ${F}`, CW - pad * 2 - icoW, fsT * 1.3, 2);
      const bb = txtBlock(x, a.f[1] || "", `400 ${fsB}px ${F}`, CW - pad * 2, fsB * (zh ? 1.55 : 1.42), clamp ? (clamp > 1 ? 4 : 6) : 0);
      const bh = pad + tb.h + s * 0.45 + bb.h + pad;
      parts.push({ h: bh, gap: s * 1.3, draw: y => {
        x.fillStyle = P.tint; rr(x, IN - 10, y, CW + 20, bh, 26); x.fill();
        x.strokeStyle = P.accA(0.18); x.lineWidth = 2; rr(x, IN - 10, y, CW + 20, bh, 26); x.stroke();
        bulb(x, IN + pad + 12, y + pad + tb.lh * 0.48, P);
        drawLines(x, tb, IN + pad + icoW, y + pad, P.deep);
        drawLines(x, bb, IN + pad, y + pad + tb.h + s * 0.45, P.ink);
      }});
    }
    return stack(parts);
  }
  function bulb(x, cx, cy, P){                               // лампочка-идея линиями
    x.save(); x.strokeStyle = P.acc; x.lineWidth = 3; x.lineCap = "round";
    x.beginPath(); x.arc(cx, cy - 4, 12, Math.PI * 0.8, Math.PI * 2.2); x.lineTo(cx + 5, cy + 12); x.lineTo(cx - 5, cy + 12); x.closePath(); x.stroke();
    x.beginPath(); x.moveTo(cx - 5, cy + 17); x.lineTo(cx + 5, cy + 17); x.stroke();
    x.restore();
  }

  /* ---------- подбор размера ---------- */
  function fit(make, sMax, sMin, avail, clamps){
    for (const clamp of clamps || [0, 1, 2]){
      for (let s = sMax; s >= sMin; s -= 1){ const L = make(s, clamp); if (L.h <= avail) return L; }
    }
    return null;
  }

  async function fontsReady(F){
    try {
      if (document.fonts){
        const ws = ["400", "500", "600", "700", "italic 400"];
        await Promise.race([
          Promise.all(ws.map(w => document.fonts.load(`${w} 40px AppInter`, "Аа Яя Aa 0123"))),
          new Promise(r => setTimeout(r, 1500))
        ]);
        await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
      }
    } catch(e){}
  }

  window.advCard = async function(o){
    o = o || {};
    const zh = o.lang === "zh", F = zh ? F_ZH : F_RU, T = TXT[zh ? "zh" : "ru"], P = palette(o.accent);
    await fontsReady(F);
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    frame(x, P, o, F);
    const avail = BODY.bottom - BODY.top, d = o.data;
    let L = null;
    if (o.kind === "pred") L = fit((s, cl) => layPred(x, P, typeof d === "string" ? d : (d && (d[zh ? 1 : 0] || d.t)) || "", s, cl, F, zh), zh ? 36 : 36, 22, avail);
    else if (o.kind === "recipe") L = fit((s, cl) => layRecipe(x, P, d || {}, s, cl, F, zh, T, true), 34, 26, avail, [0])
                                || fit((s, cl) => layRecipe(x, P, d || {}, s, cl, F, zh, T, false), 34, 25, avail, [0])
                                || fit((s, cl) => layRecipe(x, P, d || {}, s, cl, F, zh, T, false), 30, 22, avail, [1, 2]);
    else if (o.kind === "film") L = fit((s, cl) => layFilms(x, P, d, s, cl, F, zh), 38, 22, avail);
    else if (o.kind === "act") L = fit((s, cl) => layAct(x, P, d || {}, s, cl, F, zh), 38, 22, avail);
    if (L){
      // по вертикали — чуть выше центра, чтобы снизу было воздуха больше
      const y = BODY.top + Math.max(0, (avail - L.h) * (o.kind === "pred" ? 0.45 : 0.4));
      x.save(); x.beginPath(); x.rect(CARD.x, BODY.top - 10, CARD.w, avail + 30); x.clip();
      L.draw(y); x.restore();
    }
    return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error("toBlob failed")), "image/png"));
  };
  window.advCard.wrap = wrap;   // для тестов
})();
