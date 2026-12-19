/* Advent winter scene: Saint Petersburg evening that assembles itself over December.
   Each day = one element. Later days may rest on earlier ones (cat on a roof, garland
   on lamps), never the other way round. Drawn in currentColor line-art; #ffc94d only
   for lights. */
(function () {
  var S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  var F = 'fill="currentColor" fill-opacity=".12"';
  var F2 = 'fill="currentColor" fill-opacity=".22"';
  var Y = '#ffc94d';
  var g = function (s) { return '<g ' + S + '>' + s + '</g>'; };
  var r1 = function (n) { return Math.round(n * 10) / 10; };

  // window: lit (warm) or dark
  function win(x, y, w, h, lit) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1" stroke-width="1.5" ' +
      (lit ? 'fill="' + Y + '"' : 'fill="currentColor" fill-opacity=".1"') + '/>';
  }
  // 4-point sparkle star
  function star(x, y, r) {
    var k = r * 0.22;
    return '<path d="M' + x + ' ' + (y - r) + 'Q' + (x + k) + ' ' + (y - k) + ' ' + (x + r) + ' ' + y +
      'Q' + (x + k) + ' ' + (y + k) + ' ' + x + ' ' + (y + r) + 'Q' + (x - k) + ' ' + (y + k) + ' ' + (x - r) + ' ' + y +
      'Q' + (x - k) + ' ' + (y - k) + ' ' + x + ' ' + (y - r) + 'Z" ' + F2 + ' stroke-width="1.6"/>';
  }
  // 5-point star (tree top)
  function star5(cx, cy, R, fill) {
    var d = '';
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.45 : R;
      d += (i ? 'L' : 'M') + r1(cx + rr * Math.cos(a)) + ' ' + r1(cy + rr * Math.sin(a));
    }
    return '<path d="' + d + 'Z" fill="' + fill + '" stroke-width="1.6"/>';
  }
  // snowflake
  function flake(x, y, r) {
    var d = '';
    for (var i = 0; i < 6; i++) {
      var a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
      var ex = x + r * c, ey = y + r * s;
      d += 'M' + x + ' ' + y + 'L' + r1(ex) + ' ' + r1(ey);
      if (r >= 99) {
        var mx = x + r * 0.62 * c, my = y + r * 0.62 * s, b = r * 0.3;
        d += 'M' + r1(mx + b * Math.cos(a + 2.5)) + ' ' + r1(my + b * Math.sin(a + 2.5)) + 'L' + r1(mx) + ' ' + r1(my) +
          'L' + r1(mx + b * Math.cos(a - 2.5)) + ' ' + r1(my + b * Math.sin(a - 2.5));
      }
    }
    return '<path d="' + d + '" stroke-width="1.2"/>';
  }
  // crescent: outer circle (cx,cy,R) minus circle shifted by (dx,dy) radius r
  function crescent(cx, cy, R, dx, dy, r) {
    var d = Math.hypot(dx, dy), a = (R * R - r * r + d * d) / (2 * d), h = Math.sqrt(R * R - a * a);
    var ux = dx / d, uy = dy / d, px = cx + a * ux, py = cy + a * uy;
    var p1 = [r1(px - h * uy), r1(py + h * ux)], p2 = [r1(px + h * uy), r1(py - h * ux)];
    return '<path d="M' + p1 + 'A' + R + ' ' + R + ' 0 1 1 ' + p2 + 'A' + r + ' ' + r + ' 0 1 0 ' + p1 + 'Z" ' + F2 + '/>';
  }
  // firework burst
  function burst(cx, cy, r, n, rot, dots) {
    var d = '', o = '';
    for (var i = 0; i < n; i++) {
      var a = rot + i * 2 * Math.PI / n, c = Math.cos(a), s = Math.sin(a);
      d += 'M' + r1(cx + r * 0.38 * c) + ' ' + r1(cy + r * 0.38 * s) + 'L' + r1(cx + r * 0.82 * c) + ' ' + r1(cy + r * 0.82 * s);
      if (dots) o += '<circle cx="' + r1(cx + r * c) + '" cy="' + r1(cy + r * s) + '" r="1.9" fill="' + Y + '" stroke-width="1.1"/>';
    }
    return '<path d="' + d + '" stroke-width="1.7"/>' + o;
  }
  // street lamp standing on a parapet post at x
  function lamp(x) {
    return '<circle cx="' + x + '" cy="80" r="12" fill="' + Y + '" fill-opacity=".22" stroke="none"/>' +
      '<path d="M' + (x - 4) + ' 164l1.5-6h5l1.5 6M' + x + ' 158V87M' + x + ' 100q-6 0-7-5M' + x + ' 100q6 0 7-5"/>' +
      '<path d="M' + (x - 5) + ' 87h10l-1.8-11h-6.4z" fill="' + Y + '" stroke-width="1.6"/>' +
      '<path d="M' + (x - 6) + ' 76h12M' + x + ' 76v-4"/>';
  }
  // garland curve between lamps (quadratic)
  var GA = [226, 92], GC = [287, 104], GB = [348, 92];
  function gq(t) {
    var u = 1 - t;
    return [u * u * GA[0] + 2 * u * t * GC[0] + t * t * GB[0], u * u * GA[1] + 2 * u * t * GC[1] + t * t * GB[1]];
  }
  function gAtX(x) { var t = (x - GA[0]) / (GB[0] - GA[0]); return gq(t); } // x is linear in t here

  // ---------- base ----------
  var base =
    '<g ' + S + '>' +
    // faint distant skyline
    '<path d="M0 150V140h14v-6h10v6h18v-8l6-4 6 4v8h20v-5h16v5h22v-7h12v7h18M196 150v-10h10v-5l5-6 5 6v5h10v10" stroke-width="1.2" opacity=".14"/>' +
    '<path d="M0 150H360" opacity=".45"/>' +
    // river ripples behind the embankment
    '<path d="M240 156h18M276 158h26M318 155h22M252 162h14" stroke-width="1.4" opacity=".22"/>' +
    // snow drifts
    '<path d="M0 214Q50 206 104 212T214 210T300 213T360 208" stroke-width="1.5" opacity=".25"/>' +
    '<path d="M6 160h20M150 161h14M224 190h30" stroke-width="1.3" opacity=".18"/>' +
    '</g>';

  var I = {};

  // 1 crescent moon
  I[1] = g('<circle cx="32" cy="34" r="19" fill="' + Y + '" fill-opacity=".07" stroke="none"/>' + crescent(32, 34, 14, 7, -5, 12));

  // 2 star
  I[2] = g(star(78, 18, 6));

  // 3 tall tenement house
  I[3] = g('<path d="M4 150V88h42v62" ' + F + '/><rect x="2" y="83" width="46" height="5" rx="1" ' + F2 + '/>' +
    win(9, 94, 7, 9, 1) + win(21.5, 94, 7, 9, 0) + win(34, 94, 7, 9, 1) +
    win(9, 108, 7, 9, 0) + win(21.5, 108, 7, 9, 1) + win(34, 108, 7, 9, 1) +
    win(9, 122, 7, 9, 1) + win(21.5, 122, 7, 9, 0) + win(34, 122, 7, 9, 0) +
    '<path d="M21 150v-8a4 4 0 0 1 8 0v8"/><path d="M9 137h7M34 137h7" stroke-width="1.5"/>');

  // 4 street lamp (left)
  I[4] = g(lamp(226));

  // 5 spire (Admiralty-like)
  I[5] = g('<rect x="138" y="128" width="26" height="22" ' + F + '/><path d="M136 128h30"/>' +
    '<path d="M143 133v17M148 133v17M154 133v17M159 133v17" stroke-width="1.4"/>' +
    '<rect x="143" y="108" width="16" height="20" ' + F + '/><path d="M148 128v-8a3 3 0 0 1 6 0v8" stroke-width="1.5"/>' +
    '<path d="M141 108h20M146 108V97h10v11" ' + F + '/><path d="M149.3 97v11M152.7 97v11" stroke-width="1.2"/>' +
    '<path d="M145 97q6-9 12 0" ' + F2 + '/><path d="M149.6 89.5L151 24l1.4 65.5" ' + F2 + ' stroke-width="1.6"/>' +
    '<circle cx="151" cy="22" r="1.8" fill="currentColor"/><path d="M151 20v-6l5 2-5 2" stroke-width="1.4"/>');

  // 6 gabled house
  I[6] = g('<path d="M52 150V96h40v54" ' + F + '/><path d="M82 81V72h6v14.5" ' + F2 + '/>' +
    '<path d="M48 97L72 70L96 97" ' + F2 + '/>' +
    '<circle cx="72" cy="87" r="3.8" fill="' + Y + '" stroke-width="1.5"/>' +
    win(57, 103, 7, 10, 1) + win(68.5, 103, 7, 10, 0) + win(80, 103, 7, 10, 1) +
    win(57, 119, 7, 10, 0) + win(68.5, 119, 7, 10, 1) + win(80, 119, 7, 10, 0) +
    win(57, 135, 7, 9, 1) + win(80, 135, 7, 9, 1) + '<path d="M68 150v-12h8v12"/>');

  // 7 star
  I[7] = g(star(120, 56, 4.5));

  // 8 granite embankment with cast-iron railing
  (function () {
    var s = '<path d="M222 169H360M222 183H360" stroke-width="1.8"/>';
    var posts = [222, 284, 344];
    posts.forEach(function (p) { s += '<rect x="' + p + '" y="164" width="8" height="22" rx="1" ' + F2 + '/>'; });
    var segs = [[230, 284], [292, 344], [352, 362]], c = '';
    segs.forEach(function (sg) {
      for (var x = sg[0] + 6; x <= sg[1] - 5; x += 10) c += '<circle cx="' + x + '" cy="176" r="4.2" stroke-width="1.5"/>';
    });
    I[8] = g(s + c);
  })();

  // 9 house with mansard roof
  I[9] = g('<path d="M100 150V106h30v44" ' + F + '/><path d="M98 106L104 94H126L132 106Z" ' + F2 + '/>' +
    win(112, 97.5, 6, 6, 1) + win(105, 112, 7, 10, 0) + win(118, 112, 7, 10, 1) + win(105, 126, 7, 10, 1) + win(118, 126, 7, 10, 0) +
    '<path d="M104 150v-7a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v7" fill="' + Y + '" fill-opacity=".85" stroke-width="1.6"/><path d="M115 140v10" stroke-width="1.4"/>');

  // 10 stone bridge over the Neva
  I[10] = g('<path d="M234 150V128H360V150H352V146A24 12 0 0 0 304 146V150H296V146A27 12 0 0 0 242 146V150Z" ' + F + '/>' +
    '<path d="M232 123H360" stroke-width="1.6"/><path d="M240 123v5M250 123v5M260 123v5M322 123v5M332 123v5M342 123v5M352 123v5" stroke-width="1.3"/>' +
    '<path d="M250 154h14M318 154h12" stroke-width="1.4" opacity=".5"/>');

  // 11 tram on the bridge
  I[11] = g('<rect x="268" y="111" width="44" height="16" rx="4" ' + F2 + '/>' +
    win(273, 115, 7, 6, 1) + win(283, 115, 7, 6, 1) + win(293, 115, 7, 6, 0) + win(303, 115, 5, 6, 1) +
    '<path d="M268 123h44" stroke-width="1.3"/><circle cx="277" cy="127.5" r="2" ' + F2 + ' stroke-width="1.4"/><circle cx="303" cy="127.5" r="2" ' + F2 + ' stroke-width="1.4"/>' +
    '<path d="M285 111l7-5-5-4M282 102h12" stroke-width="1.5"/>');

  // 12 chimney smoke
  I[12] = g('<path d="M85 69q-5-5 0-10t0-10q-4-4 1-9" opacity=".7"/><path d="M90 64q4-4 1-8" stroke-width="1.6" opacity=".55"/>');

  // 13 snowman
  I[13] = g('<circle cx="24" cy="197" r="10" ' + F + '/><circle cx="24" cy="180" r="7.5" ' + F + '/><circle cx="24" cy="166.5" r="6" ' + F + '/>' +
    '<path d="M18 160.5h12M20 160.5v-6h8v6" ' + F2 + '/><path d="M24.5 167.5l4.5 1.3-4.5.6z" fill="currentColor" stroke-width="1"/>' +
    '<circle cx="21.8" cy="165" r="1" fill="currentColor" stroke="none"/><circle cx="26.2" cy="165" r="1" fill="currentColor" stroke="none"/>' +
    '<path d="M18.5 172.5q5.5 3 11 0M27 174l2 6" stroke-width="1.6"/>' +
    '<circle cx="24" cy="179" r="1" fill="currentColor" stroke="none"/><circle cx="24" cy="184" r="1" fill="currentColor" stroke="none"/>' +
    '<path d="M17 179l-9-6M31 179l9-6M11 175l-2-4M37 175l2-4" stroke-width="1.6"/>');

  // 14 snowflakes
  I[14] = g(flake(104, 26, 5) + flake(206, 34, 6));

  // 15 cat on the mansard roof
  I[15] = g('<g transform="translate(120 94) scale(1.25)"><path d="M-5 0q-1-8 4-8.5q5 .5 4 8.5z" ' + F2 + ' stroke-width="1.4"/>' +
    '<path d="M-3.5-11.5a3.3 3.3 0 1 0 6 0l-.2-3-1.5 1.6a3.5 3.5 0 0 0-2.6 0l-1.5-1.6z" ' + F2 + ' stroke-width="1.4"/>' +
    '<path d="M3 -.5q5 0 4.5-5" stroke-width="1.4"/></g>');

  // 16 bench with snow
  I[16] = g('<path d="M52 172h36M52 178h36" stroke-width="1.8"/><path d="M54 172v24M86 172v24M50 187h40" />' +
    '<path d="M49 186q4-5 9-2q6-4 12-1q6-4 12-1q5-2 8 4z" ' + F2 + ' stroke-width="1.5"/><path d="M53 171q3-3 7-1q6-3 10 0" stroke-width="1.4"/>');

  // 17 street lamp (right)
  I[17] = g(lamp(348));

  // 18 bullfinches on the railing
  (function () {
    function bird(x, flip) {
      var k = flip ? -1 : 1;
      return '<g transform="translate(' + x + ' 168) scale(' + k + ' 1)">' +
        '<path d="M-7-2l-5 1.5" stroke-width="1.8"/>' +
        '<ellipse cx="-1" cy="-6" rx="6.5" ry="5.5" ' + F + ' stroke-width="1.5"/>' +
        '<path d="M-5-3.5q4 3.5 9 0q1.5-2 1-4.5q-5 3-10 4.5z" fill="currentColor" fill-opacity=".45" stroke="none"/>' +
        '<circle cx="4" cy="-11" r="3.6" ' + F + ' stroke-width="1.5"/>' +
        '<path d="M.6-11.6a3.6 3.6 0 0 1 6.9-.3q-3.5-1.4-6.9.3z" fill="currentColor" stroke="none"/>' +
        '<path d="M7.4-10.3l2.4.9-2.3.9z" fill="currentColor" stroke-width="1"/>' +
        '<path d="M-6-8q3-2 6 1" stroke-width="1.3"/><path d="M-2-.5v1.5M1-.5v1.5" stroke-width="1.2"/></g>';
    }
    I[18] = g(bird(305, false) + bird(331, true));
  })();

  // 19 mittens on the snowman's arms
  (function () {
    function mit(x, y, rot) {
      return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')"><path d="M-3 4v-6a3 3.4 0 0 1 6 0v6z" ' + F2 + ' stroke-width="1.4"/>' +
        '<path d="M-3 0.5l-2-1.5" stroke-width="1.4"/><path d="M-3.4 4h6.8" stroke-width="1.6"/></g>';
    }
    I[19] = g(mit(8, 170, -30) + mit(40, 170, 30));
  })();

  // 20 garland between the lamps
  (function () {
    var s = '<path d="M' + GA + 'Q' + GC + ' ' + GB + '" stroke-width="1.3"/>';
    for (var i = 1; i < 12; i++) {
      var p = gq(i / 12);
      s += '<circle cx="' + r1(p[0]) + '" cy="' + r1(p[1] + 2.2) + '" r="2.1" fill="' + Y + '" stroke-width="1.1"/>';
    }
    I[20] = g(s);
  })();

  // 21 rabbit
  I[21] = g('<g transform="translate(244 206)"><path d="M-8 0q-2-9 5-11q6-1 9 4q1 5-2 7z" ' + F + ' stroke-width="1.6"/>' +
    '<circle cx="5" cy="-12" r="4" ' + F + ' stroke-width="1.6"/><path d="M4-15.5q-3-7 0-9q2 3 1.5 9M7-15.3q1-7 4-8q1 4-2.5 8.5" stroke-width="1.5"/>' +
    '<circle cx="-8.5" cy="-4" r="1.8" stroke-width="1.4"/><circle cx="6.3" cy="-12.3" r=".9" fill="currentColor" stroke="none"/></g>');

  // 22 skating rink with a skater
  I[22] = g('<ellipse cx="128" cy="201" rx="28" ry="8" ' + F + '/><path d="M110 203q10 3 22-1M138 199q8-1 12 2" stroke-width="1.3" opacity=".6"/>' +
    '<circle cx="129" cy="172" r="4" ' + F + ' stroke-width="1.7"/><path d="M125 170.5q4-7 8 0" ' + F2 + ' stroke-width="1.5"/><circle cx="129" cy="165" r="1.4" fill="currentColor"/>' +
    '<path d="M129 176.5l1.5 11M121 182l8.5-3.5 9 1.5M130.5 187.5l-3 10M130.5 187.5l9 6" stroke-width="1.9"/>' +
    '<path d="M124 197.8h7M138 195l5 2.5" stroke-width="1.6"/><path d="M127 177.5l-5 4" stroke-width="1.5"/>');

  // 23 star
  I[23] = g(star(188, 14, 5));

  // 24 New Year tree
  I[24] = g('<path d="M190 86L177 106Q190 102 203 106Z" ' + F + '/><path d="M184 99L172 127Q190 122 208 127L196 99" ' + F + '/>' +
    '<path d="M180 121L167 153Q190 147 213 153L200 121" ' + F + '/><path d="M176 147L163 183Q190 176 217 183L204 147" ' + F + '/>' +
    '<path d="M186 180v13h8v-13"/>' + star5(190, 80, 6, Y) +
    '<path d="M177 140q13 7 26-2M172 168q18 8 38-3" stroke-width="1.3"/>' +
    [[181, 142.5], [190, 145], [199, 141.5], [178, 170], [190, 173], [202, 170]].map(function (p) {
      return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.9" fill="' + Y + '" stroke-width="1.1"/>';
    }).join('') +
    '<circle cx="186" cy="114" r="2.5" ' + F2 + ' stroke-width="1.5"/><circle cx="196" cy="117" r="2.5" ' + F2 + ' stroke-width="1.5"/><circle cx="193" cy="96" r="2.2" ' + F2 + ' stroke-width="1.5"/>' +
    '<circle cx="182" cy="157" r="2.6" ' + F2 + ' stroke-width="1.5"/><circle cx="199" cy="159" r="2.6" ' + F2 + ' stroke-width="1.5"/>');

  // 25 gifts under the tree
  I[25] = g('<rect x="166" y="185" width="14" height="11" rx="1" ' + F2 + '/><path d="M173 185v11M166 189.5h14M173 185q-4-5-5-1 2 1 5 1q4-5 5-1-2 1-5 1" stroke-width="1.4"/>' +
    '<rect x="199" y="187" width="12" height="9" rx="1" ' + F + '/><path d="M205 187v9M205 187q-3-4-4-1 1 1 4 1q3-4 4-1-1 1-4 1" stroke-width="1.4"/>' +
    '<rect x="211.5" y="190" width="8" height="6" rx="1" ' + F2 + '/><path d="M215.5 190v6" stroke-width="1.3"/>');

  // 26 footprints in the snow
  (function () {
    var s = '';
    for (var i = 0; i < 8; i++) {
      var t = i / 7, x = 260 + t * 92, y = 212 - t * 14 + Math.sin(t * 3) * 2, side = i % 2 ? -1 : 1;
      var ang = -9, ox = side * 2.6 * Math.sin(ang * Math.PI / 180), oy = side * 2.6;
      var cx = r1(x + ox), cy = r1(y + oy);
      s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="2.6" ry="1.5" transform="rotate(' + ang + ' ' + cx + ' ' + cy + ')" ' + F2 + ' stroke-width="1.2"/>';
    }
    I[26] = g(s);
  })();

  // 27 snowflakes
  I[27] = g(flake(172, 52, 4.5) + flake(60, 54, 4) + flake(232, 60, 4));

  // 28 sled
  I[28] = g('<path d="M50 211h34q6 0 6-6" stroke-width="1.9"/><path d="M55 205h28" stroke-width="2.6"/><path d="M58 205v6M80 205v6" stroke-width="1.6"/>' +
    '<path d="M56 205q-8-2-10 4" stroke-width="1.4"/>');

  // 29 snow on the roofs
  I[29] = g('<path d="M1.5 83.5q2-4 7-3q5-3 10-1q6-3 11-1q5-3 10-.5q5-2 8.5 5.5z" ' + F2 + ' stroke-width="1.5"/>' +
    '<path d="M47 97.5L71.5 69.3q.5-.8 1 0L97 97.5q-4-.5-5.5-3L72 73.5L52.5 94.5q-2 3-5.5 3z" ' + F2 + ' stroke-width="1.4"/>' +
    '<path d="M81.5 72q3-3 7 0" stroke-width="1.4"/>' +
    '<path d="M103.5 94.5q3-4 7-2q4-3 7-1q4-2 6.5-.5q2.5-1 3 3.5z" ' + F2 + ' stroke-width="1.4"/>' +
    '<path d="M136 128.3q4-3 9-1q5-2 10 0q6-2 11 1" stroke-width="1.4"/>');

  // 30 Chinese lanterns hanging from the garland
  (function () {
    function lan(x) {
      var p = gAtX(x), y = r1(p[1]);
      return '<path d="M' + x + ' ' + y + 'v4" stroke-width="1.3"/><path d="M' + (x - 3) + ' ' + (y + 4) + 'h6M' + (x - 3) + ' ' + (y + 18) + 'h6" stroke-width="1.6"/>' +
        '<ellipse cx="' + x + '" cy="' + (y + 11) + '" rx="6" ry="7" fill="' + Y + '" stroke-width="1.6"/>' +
        '<path d="M' + x + ' ' + (y + 4) + 'v14M' + (x - 3) + ' ' + (y + 5) + 'q-2.5 6 0 13M' + (x + 3) + ' ' + (y + 5) + 'q2.5 6 0 13" stroke-width="1.1"/>' +
        '<path d="M' + x + ' ' + (y + 18) + 'v5" stroke-width="1.4"/>';
    }
    I[30] = g(lan(250) + lan(326));
  })();

  // 31 fireworks over the city
  I[31] = g(burst(290, 38, 22, 12, 0.13, true) + burst(337, 18, 12, 9, 0.4, false) + burst(250, 22, 13, 8, 0.2, true) +
    '<circle cx="290" cy="38" r="2" fill="' + Y + '" stroke-width="1.2"/>' +
        '<circle cx="318" cy="50" r="1.4" fill="' + Y + '" stroke="none"/><circle cx="262" cy="52" r="1.2" fill="' + Y + '" stroke="none"/><circle cx="352" cy="40" r="1.2" fill="' + Y + '" stroke="none"/>');

  window.ADV_SCENE = { vb: '0 0 360 220', base: base, items: I };
})();
