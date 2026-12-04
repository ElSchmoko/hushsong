/* Hushsong — five pets for the opening of a fight. Same rules as the others: an instrument first, with just enough creature
   in it to have a face, and forms told apart by outline and colour. */
(function (H) {
  'use strict';
  const A = H.Art, INK = A.INK, T = A.PET, { SP, LOOK, BASE, P, eye, eyes, blush, smile, star4, CREAM, WHITE } = T;
  const tri = (g, a, b, c, col) => g.p(`M${a[0]} ${a[1]} L${b[0]} ${b[1]} L${c[0]} ${c[1]} Z`, col);
  const mouthO = (g, x, y, s) => { g.e(x, y, 8 * s, 9 * s, INK); g.e(x, y + 3 * s, 4.5 * s, 4 * s, '#ff6b7a'); };

  // shared extras for the Knock line, placed relative to the body's top edge
  const knockExtras = (g, p, f, top, cx) => {
    if (f.sticks) for (const [a, b, r] of f.quad ? [[-30, -78, -28], [-10, -86, -8], [10, -86, 8], [30, -78, 28]] : [[-18, -82, -18], [18, -82, 18]]) {
      g.push(cx + a * 0.2, top + 6, 1, r); g.r(-6, -78, 12, 80, 6, p.wood); g.r(-3, -74, 4, 70, 2, p.wl); g.pop();
    }
    if (f.plume) for (let i = 0; i < 5; i++) { const a = -2.3 + i * 0.4; g.e(cx + Math.cos(a) * 30, top - 18 + Math.sin(a) * 30, 8, 22, ['#ff5a6a', '#ffc928', '#3fd070', '#5ac8f0', '#ff8ab8'][i], (a * 180) / Math.PI + 90); }
  };

  // Knock: a turtle facing us, peeking out from under a tall boxy shell. The cajón's front plate is the shell's
  //    face, the sound hole sits up top, and the head, feet and tail poke out of the box's edges.
  SP.knock = { pal: (m) => P(m, { skin: '#9ad86a', sd: '#68b04a', hole: '#2e1a24', gold: '#ffc928', wood: '#8a4a26', wl: '#c8843a', frill: '#ffffff' }), hat: [100, 58, 0.7], eyes: [86, 114, 142, 0.75], chin: [100, 170, 0.5],
    draw: (g, p, f) => {
      g.push(100, 184, 1.04); g.push(-100, -184);
      const W = f.wide ? 142 : f.narrow ? 112 : 126, Hh = f.narrow ? 92 : f.wide ? 76 : 84, x0 = 100 - W / 2, B = 146, top = B - Hh, R = 30, D = 14;
      knockExtras(g, p, f, top + 26, 100);
      // feet at the four corners
      for (const sx of [-1, 1]) { g.e(100 + sx * (W / 2 - 6), B + 10, 16, 20, p.sd); g.e(100 + sx * (W / 2 - 22), B + 26, 18, 12, p.skin); for (const k of [-8, 0, 8]) g.c(100 + sx * (W / 2 - 22) + k, B + 34, 3, p.sd); }
      // top of the box seen a little from above
      g.p(`M${x0 + 6} ${top} Q${x0 + 10} ${top - D} ${x0 + R} ${top - D} H${x0 + W - R} Q${x0 + W - 10} ${top - D} ${x0 + W - 6} ${top} Z`, p.l);
      if (f.fort) for (let i = 0; i < 4; i++) g.r(x0 + 16 + i * ((W - 48) / 3), top - D - 14, 16, 18, 3, p.d);
      // the front plate
      g.p(`M${x0} ${B} V${top + 8} Q${x0} ${top} ${x0 + 10} ${top} H${x0 + W - 10} Q${x0 + W} ${top} ${x0 + W} ${top + 8} V${B} Z`, p.m);
      g.p(`M100 ${B} V${top} H${x0 + W - 10} Q${x0 + W} ${top} ${x0 + W} ${top + 8} V${B} Z`, p.d);
      g.r(x0 + 12, top + 10, W - 24, Hh - 24, 10, A.light(p.m, 0.2)); g.r(100, top + 10, W / 2 - 12, Hh - 24, 10, A.light(p.d, 0.12));
      for (const [cx, cy] of [[x0 + 20, top + 18], [x0 + W - 20, top + 18], [x0 + 20, B - 22], [x0 + W - 20, B - 22]]) g.c(cx, cy, 3.4, p.gold);
      g.c(100, top + 30, 15, p.dd); g.c(100, top + 30, 10.5, p.hole);
      // green rim along the bottom edge
      for (let i = 0; i < 7; i++) g.e(x0 + 8 + i * ((W - 16) / 6), B + 1, 12, 7, i % 2 ? p.sd : p.skin);
      if (f.frill) for (let i = 0; i < 8; i++) g.c(x0 + 6 + i * ((W - 12) / 7), B + 8, 8, i % 2 ? p.frill : p.l);
      // the head poking out the front, under the plate
      g.e(100, 150, 34, 28, p.skin); g.p('M100 178 A34 28 0 0 0 134 150 A38 32 0 0 1 70 172 A34 28 0 0 0 100 178Z', p.sd);
      g.e(100, 164, 18, 9, A.light(p.skin, 0.35));
      eyes(g, 87, 113, 146, 0.78); smile(g, 100, 162, 8); blush(g, 76, 160, 0.65); blush(g, 124, 160, 0.65);
      g.pop(); g.pop();
    } };
  // The Bolero line is a wider box (frills for Fandango, battlements for Habanera); the Clave line carries its clave sticks
  // (four for Paradiddle, a feather plume for Batucada).

  // Gliss: a swan whose neck rises into a harp. The Pedal Harp line stands on its pedals (a raised wing for Swan Lake,
  // a taller frame for Arpeggio); the Aeolian line grows a feathered tail (leaves for Pastorale, a scrolled frame for Lyric).
  SP.gliss = { pal: (m) => P(m, { str: '#fff1d0', gold: '#ffc928', gd: '#d89a12', beak: '#ff9a3a', leaf: '#3fbf6a', wing: A.light(m, 0.55) }),
    hat: [58, 22, 0.55], eyes: [60, 60, 44, 0.7], chin: [112, 168, 0.6],
    draw: (g, p, f) => {
      g.push(100, 184, 1.04); g.push(-100, -184);
      const hx = 56, hy = f.tall ? 34 : 44;
      const tx = f.tall ? 156 : 150, ty = f.tall ? 30 : 44, bodyRx = f.pedals ? 60 : 56;
      if (f.wing) { g.p('M120 140 Q120 60 182 30 Q176 70 196 84 Q172 96 190 116 Q164 120 170 140 Z', p.wing); g.p('M150 134 Q156 92 186 76', p.wing); g.s('M140 132 Q148 86 180 48 M154 134 Q166 104 190 92', p.l, 3); }
      if (f.feathers) for (const [a, l] of [[-40, 42], [-18, 48], [6, 40]]) { g.push(162, 140, 1, a); g.e(l / 2, 0, l / 2, 10, p.wing); g.s(`M0 0 L${l} 0`, p.d, 2.5); g.pop(); }
      // feet and pedals
      g.e(92, 182, 13, 6, p.beak); g.e(132, 182, 13, 6, p.beak);
      if (f.pedals) for (let i = 0; i < 4; i++) g.r(86 + i * 14, 172, 9, 12, 3, p.gold);
      // the harp: a curved top bar from the head to the back of the body, with strings down to the body
      const bar = `M${hx + 8} ${hy - 2} Q${(hx + tx) / 2 + 6} ${hy - (f.tall ? 34 : 26)} ${tx} ${ty} Q${tx + 22} ${ty + 22} ${tx + 10} 128`;
      const Q = (t) => { const x0 = hx + 8, y0 = hy - 2, cx = (hx + tx) / 2 + 6, cy = hy - (f.tall ? 34 : 26); const u = 1 - t; return [u * u * x0 + 2 * u * t * cx + t * t * tx, u * u * y0 + 2 * u * t * cy + t * t * ty]; };
      const n = f.tall ? 8 : 6;
      for (let i = 1; i <= n; i++) { const [x, y] = Q(i / (n + 1)); const by = 150 - 26 * Math.sqrt(Math.max(0, 1 - ((x - 112) / bodyRx) ** 2)); g.s(`M${x} ${y + 4} L${x} ${by}`, p.str, 2.6); }
      g.s(bar, p.gold, 11); g.s(bar, p.gd, 3.5);
      if (f.scroll) { g.c(tx + 4, ty - 4, 15, p.gold); g.c(tx + 4, ty - 4, 8, p.gd); g.c(tx + 4, ty - 4, 3.5, p.gold); }
      if (f.leafy) for (let i = 1; i <= 4; i++) { const [x, y] = Q(i / 5); g.e(x, y - 9, 6, 11, p.leaf, 30 + i * 20); }
      // the swan: body, neck and head
      g.e(112, 150, bodyRx, 30, p.m); g.p(`M112 180 A${bodyRx} 30 0 0 0 ${112 + bodyRx} 150 A${bodyRx + 10} 38 0 0 1 80 176 A${bodyRx} 30 0 0 0 112 180Z`, p.d);
      tri(g, [158, 136], [184, 118], [166, 154], p.m);
      g.e(118, 152, 30, 14, p.l, -8); g.s('M100 150 Q118 162 140 146', p.d, 3);
      g.s(`M78 146 C50 124 46 96 ${hx - 2} ${hy + 30} C${hx - 8} ${hy + 18} ${hx - 6} ${hy + 6} ${hx} ${hy}`, p.m, 20);
      g.s(`M84 144 C58 124 54 98 ${hx + 6} ${hy + 30}`, p.d, 5);
      g.c(hx, hy, 19, p.m); g.p(`M${hx} ${hy + 19} A19 19 0 0 0 ${hx + 19} ${hy} A24 24 0 0 1 ${hx - 10} ${hy + 16} Z`, p.d);
      g.p(`M${hx - 16} ${hy - 4} L${hx - 40} ${hy + 4} L${hx - 15} ${hy + 10} Z`, p.beak); g.c(hx - 14, hy + 2, 5, INK);
      eye(g, hx + 2, hy - 2, 0.8); blush(g, hx + 4, hy + 10, 0.6);
      g.pop(); g.pop();
    } };

  // Conk: a hermit crab peeking out of a conch. The Triton line grows spikes (barnacles and a wider shell for Breakwater,
  // a breaking wave for Riptide); the Tidepool line wears seaweed (bubbles for Spring Tide, a lily for Lagoon).
  SP.conk = { pal: (m) => P(m, { inner: '#ffd6c8', id: '#f0a898', crab: '#ff7a4a', cd: '#d8502a', weed: '#3fbf6a', wd: '#2a9a58', barn: '#fff1d0', foam: '#ffffff', wave: '#5ac8f0' }),
    hat: [150, 40, 0.6], eyes: [56, 86, 92, 0.75], chin: [70, 160, 0.6],
    draw: (g, p, f) => {
      g.push(100, 184, f.wide ? 1.0 : 1.06); g.push(-100, -184);
      const S = f.wide ? 1.1 : 1;
      if (f.wave) { g.p('M10 120 Q2 60 50 40 Q96 26 112 60 Q88 48 72 66 Q92 64 96 84 Q60 70 44 96 Q34 110 10 120Z', p.wave); g.p('M50 40 Q96 26 112 60 Q88 48 72 66 Z', p.foam); }
      if (f.weed) for (const [x, h, c] of [[150, 64, p.weed], [166, 50, p.wd]]) g.s(`M${x} 160 Q${x - 10} ${160 - h / 2} ${x + 6} ${160 - h} Q${x + 14} ${150 - h} ${x + 4} ${140 - h}`, c, 8);
      // crab legs under the shell
      for (const [x, d] of [[92, -1], [112, 0], [134, 1]]) g.s(`M${x} 160 Q${x + d * 8} 172 ${x + d * 10 + 6} 182`, p.cd, 7);
      // the shell: a big body whorl and a spire to the upper right
      g.push(112, 112, S);
      g.e(0, 6, 62, 52, p.m, -24); g.p('M10 -44 A62 52 -24 0 1 46 52 A70 60 -24 0 1 -20 54 A62 52 -24 0 0 10 -44Z', p.d);
      for (const [x, y, r] of [[40, -44, 26], [58, -66, 16], [68, -80, 9]]) { g.c(x, y, r, p.m); g.p(`M${x} ${y - r} A${r} ${r} 0 0 1 ${x + r} ${y} L${x} ${y} Z`, p.d); }
      g.s('M-30 -28 Q20 -50 58 -16 M-46 4 Q10 -20 60 20', p.d, 4);
      if (f.spikes) for (const [x, y, a] of [[-26, -40, -40], [4, -50, -10], [32, -46, 20], [60, -26, 50], [56, -60, 10]]) { g.push(x, y, 1, a); tri(g, [-9, 4], [0, -20], [9, 4], p.dd); g.pop(); }
      if (f.barn) for (const [x, y] of [[-20, 20], [6, 32], [30, 12], [16, -10]]) { g.c(x, y, 7, p.barn); g.c(x, y, 3, p.dd); }
      if (f.star) { g.push(26, 18, 1, 12); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 - 1.57; g.e(Math.cos(a) * 9, Math.sin(a) * 9, 4.5, 10, '#ffb020', (a * 180) / Math.PI + 90); } g.c(0, 0, 6, '#ffb020'); g.pop(); }
      g.pop();
      // the opening and the crab inside it
      const lip = f.flare ? 40 : 34;
      g.e(66, 136, lip, 44, p.inner, -18); g.e(70, 140, lip - 10, 34, p.id, -18);
      g.e(64, 146, 26, 20, p.crab); g.p('M64 166 A26 20 0 0 0 90 146 A30 24 0 0 1 48 162 Z', p.cd);
      // eyes on stalks
      for (const [x, tx] of [[56, 48], [76, 84]]) { g.s(`M${x} 136 Q${x - 2} 116 ${tx} 100`, p.crab, 7); g.c(tx, 94, 14, WHITE); }
      eye(g, 49, 95, 0.75); eye(g, 85, 95, 0.75);
      // claws
      g.push(28, 152, 1, -20); g.e(0, 0, 18, 13, p.crab); g.p('M-4 -8 L-24 -18 L-10 -2 Z', p.crab); g.p('M-4 8 L-22 14 L-10 2 Z', p.cd); g.pop();
      g.push(96, 166, 0.7, 30); g.e(0, 0, 16, 12, p.crab); g.p('M6 -6 L24 -14 L12 0 Z', p.cd); g.pop();
      smile(g, 64, 152, 6); blush(g, 46, 150, 0.6); blush(g, 82, 152, 0.6);
      if (f.bubbles) for (const [x, y, r] of [[140, 40, 10], [122, 22, 7], [158, 18, 5], [24, 60, 7]]) { g.c(x, y, r, A.light(p.m, 0.8)); g.c(x - r * 0.3, y - r * 0.3, r * 0.3, WHITE); }
      if (f.lily) { g.e(152, 58, 26, 9, p.weed); for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.5; g.e(152 + Math.cos(a) * 11, 50 + Math.sin(a) * 9, 5, 11, '#ff8ab8', (a * 180) / Math.PI + 90); } g.c(152, 50, 5, '#ffd24a'); }
      g.pop(); g.pop();
    } };

  // Halloo: a long alphorn that is also a salamander: its head is the mouthpiece, its tail the bell. The Alpenhorn line is
  // bound in rattan (a second bell for Yodel, mountains behind Echo Valley); the Ranz line wears a cowbell (a glow for Alpenglow, snow for Summit).
  SP.halloo = { pal: (m) => P(m, { spot: '#ffd24a', inn: '#5a2a12', band: '#8a4a26', bl: '#c8843a', gold: '#ffc928', gd: '#d89a12', snow: '#ffffff', rock: '#9a94c0', rd: '#7a72a8' }),
    hat: [40, 92, 0.6], eyes: [30, 56, 106, 0.8], chin: [44, 140, 0.55],
    draw: (g, p, f) => {
      g.push(100, 184, 1.04); g.push(-100, -184);
      if (f.peaks) { g.p('M60 150 L104 54 L138 120 L160 82 L198 150 Z', p.rock); g.p('M104 54 L120 88 L112 82 L104 92 L96 80 L88 88 Z', p.snow); g.p('M160 82 L172 104 L164 100 L156 106 L150 98 Z', p.snow); }
      if (f.glow) for (let i = 0; i < 7; i++) { const a = -3.0 + i * 0.4; g.s(`M${168 + Math.cos(a) * 48} ${96 + Math.sin(a) * 48} L${168 + Math.cos(a) * 70} ${96 + Math.sin(a) * 70}`, '#ffd24a', 6); }
      // the tube: from the head down along the ground to the bell
      const TUBE = 'M50 122 C76 140 104 168 150 168';
      g.push(0, 5); g.s(TUBE, INK, 26); g.pop();
      g.s(TUBE, p.m, 26); g.push(-2, -6); g.s('M58 120 C82 138 108 160 148 160', p.l, 5); g.pop();
      // legs
      g.s('M74 140 L66 180 M98 158 L96 182', p.d, 9); g.s('M122 166 L128 182 M142 168 L150 182', p.d, 9);
      for (const x of [64, 94, 128, 152]) g.e(x, 182, 9, 5, p.dd);
      // spots, or rattan bands
      if (f.bands) for (const [x, y, a] of [[84, 146, 46], [112, 162, 30], [136, 168, 12]]) { g.push(x, y, 1, a); g.r(-4, -15, 9, 30, 3, p.band); g.r(-2, -15, 3, 30, 1, p.bl); g.pop(); }
      else for (const [x, y, r] of [[76, 138, 5.5], [96, 154, 5], [118, 164, 5.5], [138, 168, 4.5]]) g.c(x, y, r, p.spot);
      // the bell rises at the end, opening upward
      const bell = (x, y, sc, rot) => { g.push(x, y, sc, rot); g.p('M-14 30 L-32 -22 H32 L14 30 Z', p.m); g.p('M0 30 L0 -22 H32 L14 30 Z', p.d); g.e(0, -22, 32, 10, p.l); g.e(0, -21, 23, 6, p.inn); g.pop(); };
      g.s('M146 168 Q170 166 168 138', p.m, 24);
      if (f.twin) { g.s('M150 166 Q190 166 186 130', p.m, 16); bell(186, 116, 0.6, 18); }
      bell(168, 120, 1, -6);
      if (f.snow) { g.p('M136 98 Q150 86 168 92 Q186 86 200 98 Q192 104 184 100 Q176 108 168 100 Q158 108 150 100 Q142 106 136 98Z', p.snow); star4(g, 130, 56, 8, p.snow); star4(g, 196, 60, 6, p.snow); }
      // the head: a wide salamander face at the mouthpiece
      g.e(42, 112, 34, 26, p.m); g.p('M42 138 A34 26 0 0 0 76 112 A40 30 0 0 1 22 132 A34 26 0 0 0 42 138Z', p.d);
      g.c(28, 94, 13, p.m); g.c(56, 94, 13, p.m); g.c(28, 94, 10, WHITE); g.c(56, 94, 10, WHITE); eyes(g, 29, 57, 95, 0.75);
      smile(g, 42, 118, 12); blush(g, 18, 116, 0.7); blush(g, 66, 116, 0.7);
      if (f.cowbell) { g.s('M30 136 Q42 142 54 136', p.band, 4); g.push(42, 140); g.p('M-10 0 H10 L14 22 H-14 Z', p.gold); g.p('M0 0 H10 L14 22 H0 Z', p.gd); g.c(0, 24, 4, p.dd); g.pop(); }
      g.pop(); g.pop();
    } };

  // shared Whirr marks on a cassette face: reel windows that are the eyes, and the line's signs
  const reels = (g, p, f, cx, cy, gap, r) => {
    g.r(cx - gap - r - 6, cy - r - 4, (gap + r + 6) * 2, (r + 4) * 2, r + 4, p.win);
    for (const x of [cx - gap, cx + gap]) { g.c(x, cy, r, WHITE); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; g.r(x + Math.cos(a) * (r - 4) - 2, cy + Math.sin(a) * (r - 4) - 2, 4, 4, 1, p.ld); } eye(g, x, cy, r / 17); }
    if (f.pause) { g.r(cx - 7, cy - 9, 5, 18, 2, p.red); g.r(cx + 2, cy - 9, 5, 18, 2, p.red); }
    if (f.ff) { tri(g, [cx - 10, cy - 8], [cx, cy], [cx - 10, cy + 8], p.label); tri(g, [cx, cy - 8], [cx + 10, cy], [cx, cy + 8], p.label); }
  };

  // Whirr: a raccoon. Its head is a cassette: the tape window is its bandit mask, the reels its eyes, and its
  //    big ringed tail is wound tape.
  SP.whirr = { pal: (m) => P(m, { tape: '#5a3220', tl: '#8a5230', label: '#fff1d0', ld: '#efe2c8', win: '#2e2640', case: '#e8f0ff', cd: '#c0cce8', red: '#ff5a5a', ink2: '#3f6fd8', muz: '#fff4e6', nose: '#2e2640' }), hat: [100, 46, 0.8], eyes: [76, 124, 92, 0.9], chin: [100, 128, 0.6],
    draw: (g, p, f) => {
      g.push(100, 184, 1.04); g.push(-100, -184);
      if (f.arrows) { g.s('M44 44 A62 34 0 0 1 156 44', p.d, 8); tri(g, [150, 30], [170, 48], [146, 54], p.d); }
      if (f.ff) for (const y of [118, 138, 158]) g.s(`M4 ${y} H24`, p.l, 6);
      // tail: rings of wound tape curling up behind
      const tail = [[150, 172, 18], [166, 158, 18], [176, 140, 17], [180, 120, 16], [176, 101, 14], [166, 86, 12]];
      tail.forEach(([x, y, r], i) => g.c(x, y, r, i % 2 ? p.tape : p.m));
      if (f.droop) g.s('M166 86 Q150 70 160 56 Q172 44 158 34', p.tl, 5);
      // body, sitting
      g.e(100, 150, 50, 34, p.m); g.p('M100 184 A50 34 0 0 0 150 150 A56 40 0 0 1 70 182 Z', p.d);
      g.e(100, 156, 28, 22, p.muz);
      for (const x of [68, 132]) g.e(x, 180, 16, 7, p.dd);
      for (const x of [82, 118]) { g.e(x, 146, 10, 13, p.d); }
      // the cassette head with ears
      const x0 = 38, y0 = 54, W = 124, Hh = 80;
      for (const sx of [-1, 1]) { tri(g, [100 + sx * 54, y0 + 8], [100 + sx * 58, y0 - 26], [100 + sx * 28, y0 + 2], p.m); tri(g, [100 + sx * 50, y0 + 4], [100 + sx * 54, y0 - 16], [100 + sx * 34, y0 + 2], p.dd); }
      if (f.case) { g.r(x0 - 10, y0 - 10, W + 20, Hh + 20, 16, p.case); g.r(100, y0 - 10, W / 2 + 10, Hh + 20, 16, p.cd); }
      g.r(x0, y0, W, Hh, 16, p.m); g.p(`M100 ${y0} H${x0 + W - 16} Q${x0 + W} ${y0} ${x0 + W} ${y0 + 16} V${y0 + Hh - 16} Q${x0 + W} ${y0 + Hh} ${x0 + W - 16} ${y0 + Hh} H100 Z`, p.d);
      g.r(x0 + 12, y0 + 8, W - 24, 14, 6, p.label); g.r(100, y0 + 8, W / 2 - 12, 14, 6, p.ld);
      if (f.scrawl) g.s(`M${x0 + 20} ${y0 + 15} q6 -5 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0`, p.ink2, 2.4);
      reels(g, p, f, 100, y0 + 41, 26, 17);
      // muzzle and nose under the mask
      g.e(100, y0 + 68, 20, 12, p.muz); g.e(100, y0 + 62, 7, 5, p.nose); smile(g, 100, y0 + 68, 7);
      blush(g, 56, y0 + 64, 0.75); blush(g, 144, y0 + 64, 0.75);
      for (const [cx, cy] of [[x0 + 8, y0 + Hh - 8], [x0 + W - 8, y0 + Hh - 8]]) g.c(cx, cy, 2.6, p.dd);
      g.pop(); g.pop();
    } };
  // The B-Side line sits in its clear case (a scribbled label for Lo-Fi, rewind arrows for Replay); the Pause line shows
  // the pause sign in its mask (loose tape for Slow Mo, fast-forward arrows and speed lines for Fast Forward).

  Object.assign(BASE, { knock: '#e8a05a', gliss: '#eef0ff', conk: '#ff9ab0', halloo: '#4a3a5a', whirr: '#6a8ae8' });
  Object.assign(LOOK, {
    bolero: { c: '#d8463a', f: { wide: 1 } }, fandango: { c: '#ff5a8a', f: { wide: 1, frill: 1 } }, habanera: { c: '#2f8a86', f: { wide: 1, fort: 1 } },
    clave: { c: '#f0c030', f: { narrow: 1, sticks: 1 } }, paradiddle: { c: '#8a5ad8', f: { narrow: 1, sticks: 1, quad: 1 } }, batucada: { c: '#3ab85a', f: { narrow: 1, sticks: 1, plume: 1 }, pal: { sh: '#ffd24a', shd: '#e0a812' } },
    pedalharp: { c: '#4a7ae8', f: { pedals: 1 } }, swanlake: { c: '#b8a8f0', f: { pedals: 1, wing: 1 } }, arpeggio: { c: '#2a3a8a', f: { pedals: 1, tall: 1 }, pal: { gold: '#d8dcea', gd: '#a0a8c4' } },
    aeolian: { c: '#7fe0b0', f: { feathers: 1 } }, pastorale: { c: '#c8e870', f: { feathers: 1, leafy: 1 } }, lyric: { c: '#ffa8a0', f: { feathers: 1, scroll: 1 } },
    triton: { c: '#2fb8a8', f: { spikes: 1 } }, breakwater: { c: '#5a7ab8', f: { spikes: 1, barn: 1, wide: 1 } }, riptide: { c: '#2a6ad8', f: { spikes: 1, wave: 1 } },
    tidepool: { c: '#c8a0f0', f: { weed: 1, star: 1 } }, springtide: { c: '#5ad8a0', f: { weed: 1, star: 1, bubbles: 1 } }, lagoon: { c: '#30c0d0', f: { weed: 1, flare: 1, lily: 1 } },
    alpenhorn: { c: '#b8402a', f: { bands: 1 } }, yodel: { c: '#e04a9a', f: { bands: 1, twin: 1 } }, echovalley: { c: '#3a4ab8', f: { bands: 1, peaks: 1 } },
    ranz: { c: '#ffc83a', f: { cowbell: 1 }, pal: { spot: '#c8781a' } }, alpenglow: { c: '#ff7a5a', f: { cowbell: 1, glow: 1 }, pal: { spot: '#ffe08a' } }, summit: { c: '#5ab0f0', f: { cowbell: 1, snow: 1 }, pal: { spot: '#ffffff' } },
    bside: { c: '#4a4a6a', f: { case: 1 } }, lofi: { c: '#9a7ac8', f: { case: 1, scrawl: 1 } }, replay: { c: '#2fb8b8', f: { case: 1, arrows: 1 } },
    pause: { c: '#e8403a', f: { pause: 1 } }, slowmo: { c: '#8ab0f0', f: { pause: 1, droop: 1 } }, fastforward: { c: '#ff9a2a', f: { ff: 1 } },
  });
  A.buildPets();
})(window.H);
