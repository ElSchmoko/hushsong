/* Hushsong Roads (preview) — waking a place: the band plays its way through town, battle by battle, to the venue
   where a Loud Din sits. Health carries over (a fifth comes back after each fight, the fountain gives more).
   The town starts grey; each part the band clears fills with colour, and winning at the venue wakes the lot.
   Kept light for phones: the scenery is drawn once into pictures (a grey and a colour one) that the browser slides
   around as layers; nothing is repainted while you watch. Pets and Din are small pictures moved the same way.
   (Called a "siege" in the code, from the first version.) */
(function (H) {
  'use strict';
  const UI = H.UI, A = H.Art, Au = H.Audio, el = UI.el, add = UI.add, txt = UI.txt, key = UI.key, tr = (s, v) => H.T(s, v);
  const R = H.ROADS, Rd = H.Roads, RU = UI.Roads, W = H.RW;
  const ROOM = 170, LEAD = 40, SH = 210;   // room spacing; each stretch of town is a ROOM x SH picture
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const ROOF = { marsh: '#c8563a', works: '#8a4a3a', dunes: '#e0a04e', ridge: '#5a6aa0' };
  const BUNT = ['#ff6aa0', '#2ecb6e', '#4aa8f0', '#ffc928', '#ff9234'];
  const INK = '#2b2140';
  const WHERE = { gate: H.T.k('The edge of town'), yard: H.T.k('The market'), tower: H.T.k('Main street') };

  UI.screens.roadssiege = (root, pr) => {
    if (!Rd.S) Rd.load(); const S = Rd.S;
    let fresh = false;
    if (pr.id && (!S.siege || S.siege.id !== pr.id)) { Rd.siegeStart(pr.id); fresh = true; }
    if (!S.siege && !(pr.res && pr.res.siegeWon)) return UI.go('roads', {});
    const id = S.siege ? S.siege.id : pr.res.siegeWon, P = Rd.place(id), reg = P.reg, pal = W.REG[reg].pal, rooms = Rd.siegeRooms(id), last = rooms.length - 1;
    const placeName = tr(P.n), venue = tr(P.venue || P.n), fights = rooms.filter((r) => r.t !== 'heal').length;
    root.classList.add('rd-siege'); UI.music('camp', R.REGIONS[reg].bg);

    // ---------- the page ----------
    const stage = el('div', 'sg-stage'), hud = el('div', 'rd-top'), info = el('div', 'rd-card'), hpRow = el('div', 'rd-sghp'), fx = el('div', 'rd-sgfx');
    add(hud, key(tr('‹ Leave'), () => UI.confirm(tr('Leave {place}?', { place: placeName }), tr('The band walks out. Next time it starts again at the edge of town.'), tr('Leave'), () => { Rd.siegeLeave(); UI.go('roads', {}); }, 'coral'), 'soft sm backk'), el('div', 'disp grow', tr('Waking {place}', { place: placeName })));
    const dots = el('div', 'rd-rooms'); rooms.forEach((rm) => dots.appendChild(el('i', rm.t === 'heal' ? 'heal' : rm.t === 'keeper' ? 'keep' : '')));
    add(root, stage, fx, hud, hpRow, dots, info);
    const Wu = UI.W, Hu = UI.Hh, floorY = Hu * 0.7, roomX = (i) => (i + 1) * ROOM;
    const css = root.getBoundingClientRect().width / Wu;   // CSS pixels per unit
    // backing pixels for the pictures: at most 1.5 per CSS pixel, which is plenty for flat sticker art
    const k = Math.min(1.5, window.devicePixelRatio || 1) * css;
    const TS = 0.82;   // the town sits further back: smaller, and it slides slower
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext('2d'); g.scale(k, k); return [c, g]; };
    const greyOf = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d');
      if ('filter' in g) { g.filter = 'grayscale(0.78) brightness(1.04)'; g.drawImage(src, 0, 0); g.filter = 'none'; }
      else { g.drawImage(src, 0, 0); const im = g.getImageData(0, 0, c.width, c.height), d = im.data; for (let i = 0; i < d.length; i += 4) { const l = d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15; for (let j = 0; j < 3; j++) d[i + j] = l * 0.8 + d[i + j] * 0.2; } g.putImageData(im, 0, 0); }
      return c; };

    // ---- the pieces of a town, drawn with some care since they are only drawn once ----
    const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1))))); return `rgb(${c[0]},${c[1]},${c[2]})`; };
    const WALLS = ['#f3e3c6', '#f6d2b8', '#dcebd6', '#e6dcf2', '#f2e6a8', '#d6e6f2'], roofC = ROOF[reg] || '#c8563a';
    const winBox = (g, wx, wy, ww, wh, shut) => {
      if (shut) { g.fillStyle = shut; g.fillRect(wx - 4, wy, 3.5, wh); g.fillRect(wx + ww + 0.5, wy, 3.5, wh); g.strokeRect(wx - 4, wy, 3.5, wh); g.strokeRect(wx + ww + 0.5, wy, 3.5, wh); }
      g.fillStyle = '#fff8ec'; g.fillRect(wx - 1.2, wy - 1.2, ww + 2.4, wh + 2.4); g.fillStyle = '#ffe39a'; g.fillRect(wx, wy, ww, wh); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(wx + 1, wy + 1, ww * 0.35, wh * 0.4);
      g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(wx - 1.2, wy - 1.2, ww + 2.4, wh + 2.4); g.lineWidth = 0.8; g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.moveTo(wx, wy + wh / 2); g.lineTo(wx + ww, wy + wh / 2); g.stroke(); };
    const flowers = (g, fx, fy, fw) => { g.fillStyle = '#a8724a'; g.fillRect(fx - 2, fy, fw + 4, 3.5); g.strokeStyle = INK; g.lineWidth = 0.8; g.strokeRect(fx - 2, fy, fw + 4, 3.5); for (let q = 0; q < fw; q += 3.2) { g.fillStyle = q % 6.4 < 3 ? '#ff6aa0' : '#ffd24a'; g.beginPath(); g.arc(fx + q + 1, fy - 0.6, 1.5, 0, 6.29); g.fill(); } g.fillStyle = '#5cc472'; g.fillRect(fx, fy - 0.6, fw, 1); };
    // a house: wall with a shaded side, a tiled roof with a chimney, framed windows with shutters and flower boxes, a door with a step and a lamp
    const house = (g, X, w, h, o) => {
      o = o || {}; const top = floorY - h, wall = o.wall || WALLS[0], roof = o.roof || roofC, rh = o.rh || w * 0.42;
      g.fillStyle = wall; g.fillRect(X, top, w, h); g.fillStyle = 'rgba(60,40,80,.09)'; g.fillRect(X + w * 0.78, top, w * 0.22, h);
      if (o.timber) { g.strokeStyle = '#7a5236'; g.lineWidth = 2; for (let fy = top + 4; fy < floorY - 2; fy += 26) { g.beginPath(); g.moveTo(X, fy); g.lineTo(X + w, fy); g.stroke(); } g.beginPath(); g.moveTo(X + 2, top); g.lineTo(X + 2, floorY); g.moveTo(X + w - 2, top); g.lineTo(X + w - 2, floorY); g.stroke(); }
      g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(X, top, w, h);
      if (o.chimney) { g.fillStyle = shade(wall, 0.8); g.fillRect(X + w * 0.68, top - rh * 0.78, 8, rh * 0.6); g.strokeRect(X + w * 0.68, top - rh * 0.78, 8, rh * 0.6); g.fillStyle = '#5a4a5a'; g.fillRect(X + w * 0.68 - 1.5, top - rh * 0.8, 11, 3); }
      g.save(); g.beginPath(); g.moveTo(X - 6, top + 1); g.lineTo(X + w / 2, top - rh); g.lineTo(X + w + 6, top + 1); g.closePath(); g.fillStyle = roof; g.fill(); g.clip();
      g.strokeStyle = shade(roof, 0.78); g.lineWidth = 1; for (let ry = top - rh + 7; ry < top; ry += 5.5) { g.beginPath(); g.moveTo(X - 8, ry); g.lineTo(X + w + 8, ry); g.stroke(); for (let rx = X - 8 + ((ry * 1.7) % 7); rx < X + w + 8; rx += 7) { g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx, ry + 5.5); g.stroke(); } }
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(X + w / 2, top - rh, w, rh + 2); g.restore();
      g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X - 6, top + 1); g.lineTo(X + w / 2, top - rh); g.lineTo(X + w + 6, top + 1); g.closePath(); g.stroke();
      g.fillStyle = shade(roof, 0.7); g.fillRect(X - 6, top, w + 12, 2.5);
      const ww = 8, wh = 10, cols = Math.max(1, Math.floor((w - 10) / 16)), gap = (w - cols * ww) / (cols + 1);
      for (let fy = top + 9, fl = 0; fy < floorY - 30; fy += 24, fl++) for (let cI = 0; cI < cols; cI++) { const wx = X + gap + cI * (ww + gap); winBox(g, wx, fy, ww, wh, o.shut); if (fl === 0 && o.flowers) flowers(g, wx, fy + wh + 2, ww); }
      if (o.door !== false) { const dx = X + (o.doorAt != null ? o.doorAt : w / 2) - 6; g.fillStyle = shade(wall, 0.85); g.fillRect(dx - 2, floorY - 2, 16, 2); g.fillStyle = o.doorC || '#7a4a5a'; g.beginPath(); g.moveTo(dx, floorY - 2); g.lineTo(dx, floorY - 15); g.quadraticCurveTo(dx + 6, floorY - 21, dx + 12, floorY - 15); g.lineTo(dx + 12, floorY - 2); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#ffc928'; g.beginPath(); g.arc(dx + 9, floorY - 8, 1, 0, 6.29); g.fill();
        g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(dx + 15, floorY - 20); g.lineTo(dx + 19, floorY - 20); g.stroke(); g.fillStyle = '#ffe9a8'; g.fillRect(dx + 17, floorY - 20, 4, 5); g.strokeRect(dx + 17, floorY - 20, 4, 5); }
      if (o.awning) { const ay = floorY - 26; for (let s = 0; s < Math.ceil(w / 8); s++) { g.fillStyle = s % 2 ? '#ffffff' : o.awning; g.beginPath(); g.moveTo(X - 2 + s * 8, ay); g.lineTo(X + 6 + s * 8, ay); g.lineTo(X + 6 + s * 8, ay + 6); g.quadraticCurveTo(X + 2 + s * 8, ay + 9, X - 2 + s * 8, ay + 6); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.8; g.stroke(); } }
    };
    const bush = (g, bx, r, col) => { g.fillStyle = col || pal.tree; g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.arc(bx, floorY - r * 0.7, r, Math.PI * 0.95, Math.PI * 2.05); g.arc(bx + r * 0.9, floorY - r * 0.9, r * 0.8, Math.PI, Math.PI * 2.1); g.lineTo(bx + r * 1.7, floorY); g.lineTo(bx - r, floorY); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(bx - r * 0.3, floorY - r, r * 0.35, 0, 6.29); g.fill(); };
    const lamp = (g, lx) => { g.fillStyle = '#4a4060'; g.fillRect(lx - 1, floorY - 40, 2.4, 40); g.fillRect(lx - 3, floorY - 3, 6.4, 3); g.fillStyle = '#ffe9a8'; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(lx - 4, floorY - 40); g.lineTo(lx + 5, floorY - 40); g.lineTo(lx + 3.5, floorY - 48); g.lineTo(lx - 2.5, floorY - 48); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#4a4060'; g.beginPath(); g.moveTo(lx - 4, floorY - 48); g.lineTo(lx + 0.5, floorY - 52); g.lineTo(lx + 5, floorY - 48); g.closePath(); g.fill(); };
    const bunting = (g, x0, y0, x1, y1) => { const my = Math.max(y0, y1) + 12; g.strokeStyle = INK; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, my, x1, y1); g.stroke();
      const n = Math.max(4, Math.round((x1 - x0) / 9)); for (let i = 1; i < n; i++) { const t = i / n, px = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1, py = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1; g.fillStyle = BUNT[i % BUNT.length]; g.beginPath(); g.moveTo(px - 3.5, py); g.lineTo(px + 3.5, py); g.lineTo(px, py + 7); g.closePath(); g.fill(); g.stroke(); } };
    const crate = (g, cx, w, h, fruit) => { g.fillStyle = '#c9a467'; g.fillRect(cx, floorY - h, w, h); g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(cx, floorY - h, w, h); g.beginPath(); g.moveTo(cx, floorY - h / 2); g.lineTo(cx + w, floorY - h / 2); g.stroke(); if (fruit) for (let q = 2; q < w - 1; q += 3.4) { g.fillStyle = fruit; g.beginPath(); g.arc(cx + q, floorY - h - 1, 1.8, 0, 6.29); g.fill(); } };
    // one stretch of town, origin at the room's x, filling x -35..135: stretches sit side by side with no overlap
    const OX = 35;
    const scene = (rm, idx) => {
      const [c, g] = mk(ROOM, SH); g.translate(OX, SH - 10 - floorY); const W0 = (n) => WALLS[(idx * 2 + n) % WALLS.length];
      if (rm.at === 'gate') {
        house(g, -29, 36, 66, { wall: W0(0), chimney: 1, flowers: 1, shut: '#5cc472' }); bush(g, 12, 8);
        g.fillStyle = '#a8724a'; g.strokeStyle = INK; g.lineWidth = 1.2; for (const px of [30, 96]) { g.fillRect(px, floorY - 64, 6, 64); g.strokeRect(px, floorY - 64, 6, 64); }
        g.lineWidth = 6; g.strokeStyle = '#a8724a'; g.beginPath(); g.moveTo(31, floorY - 60); g.quadraticCurveTo(66, floorY - 90, 101, floorY - 60); g.stroke(); g.lineWidth = 1.2; g.strokeStyle = INK; g.beginPath(); g.moveTo(28, floorY - 63); g.quadraticCurveTo(66, floorY - 95, 104, floorY - 63); g.stroke();
        g.fillStyle = '#fff3d6'; g.fillRect(44, floorY - 86, 44, 12); g.strokeRect(44, floorY - 86, 44, 12); g.fillStyle = INK; g.font = `800 7px ${H.fontStack ? H.fontStack(true) : 'sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(placeName, 66, floorY - 80, 40);
        bunting(g, 34, floorY - 58, 98, floorY - 58); bush(g, 108, 7, shade(pal.tree, 1.1)); house(g, 112, 17, 58, { wall: W0(1), door: false, shut: '#4aa8f0' });
      }
      if (rm.at === 'yard') {
        house(g, -29, 40, 82, { wall: W0(0), timber: 1, flowers: 1, awning: '#ff6aa0' });
        for (const [sx, cl, fr] of [[22, '#ff6aa0', '#ff7a5a'], [70, '#4aa8f0', '#8ed46a']]) { g.fillStyle = '#8a5a3a'; g.fillRect(sx, floorY - 32, 2.5, 32); g.fillRect(sx + 36, floorY - 32, 2.5, 32); g.fillStyle = '#c9a467'; g.fillRect(sx - 2, floorY - 14, 42, 5); g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(sx - 2, floorY - 14, 42, 5);
          for (let q = 0; q < 38; q += 3.4) { g.fillStyle = q % 6.8 < 3.4 ? fr : '#ffd24a'; g.beginPath(); g.arc(sx + q, floorY - 15.5, 1.8, 0, 6.29); g.fill(); }
          for (let st = 0; st < 5; st++) { g.fillStyle = st % 2 ? '#ffffff' : cl; g.beginPath(); g.moveTo(sx - 4 + st * 9.6, floorY - 34); g.lineTo(sx + 5.6 + st * 9.6, floorY - 34); g.lineTo(sx + 5.6 + st * 9.6, floorY - 28); g.quadraticCurveTo(sx + 0.8 + st * 9.6, floorY - 24, sx - 4 + st * 9.6, floorY - 28); g.closePath(); g.fill(); g.stroke(); } }
        crate(g, 60, 9, 7, '#ff7a5a'); crate(g, 112, 10, 8, '#8ed46a'); bunting(g, -10, floorY - 90, 134, floorY - 82); house(g, 114, 15, 70, { wall: W0(1), door: false });
      }
      if (rm.t === 'heal') {
        house(g, -29, 30, 74, { wall: W0(0), chimney: 1, shut: '#ff9234', flowers: 1 });
        g.fillStyle = shade(pal.rock || '#b8b4a0', 1.05); g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.ellipse(50, floorY - 5, 34, 7, 0, 0, 6.29); g.fill(); g.stroke(); g.fillRect(16, floorY - 6, 68, 6); g.strokeRect(16, floorY - 6, 68, 6);
        g.fillStyle = '#5ccfe0'; g.beginPath(); g.ellipse(50, floorY - 6, 29, 4.5, 0, 0, 6.29); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(34, floorY - 7, 10, 1.2); g.fillRect(56, floorY - 5.5, 8, 1.2);
        g.fillStyle = shade(pal.rock || '#b8b4a0', 1.05); g.fillRect(46, floorY - 36, 8, 31); g.strokeRect(46, floorY - 36, 8, 31); g.beginPath(); g.ellipse(50, floorY - 36, 13, 3.5, 0, 0, 6.29); g.fill(); g.stroke(); g.beginPath(); g.ellipse(50, floorY - 46, 6, 2, 0, 0, 6.29); g.fill(); g.stroke(); g.fillRect(48.5, floorY - 46, 3, 10);
        g.strokeStyle = '#8fe0f0'; g.lineWidth = 1.8; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(50 + d * 5, floorY - 47); g.quadraticCurveTo(50 + d * 15, floorY - 54, 50 + d * 22, floorY - 8); g.stroke(); g.beginPath(); g.moveTo(50 + d * 11, floorY - 37); g.quadraticCurveTo(50 + d * 19, floorY - 40, 50 + d * 25, floorY - 8); g.stroke(); }
        g.fillStyle = '#a8724a'; g.strokeStyle = INK; g.lineWidth = 1; g.fillRect(92, floorY - 9, 22, 3); g.strokeRect(92, floorY - 9, 22, 3); g.fillRect(94, floorY - 6, 2, 6); g.fillRect(110, floorY - 6, 2, 6);
        lamp(g, 88); house(g, 112, 17, 88, { wall: W0(1), door: false, shut: '#8a5ab0' });
      }
      if (rm.at === 'tower') {
        house(g, -29, 42, 94, { wall: W0(0), timber: 1, chimney: 1, flowers: 1 });
        const bx = 64; g.fillStyle = '#c9a467'; g.strokeStyle = INK; g.lineWidth = 1.2; g.fillRect(bx - 34, floorY - 9, 68, 9); g.strokeRect(bx - 34, floorY - 9, 68, 9); g.fillStyle = '#a8724a'; for (let st = -28; st <= 28; st += 8) g.fillRect(bx + st, floorY - 8, 4, 8);
        g.fillStyle = '#fff6e4'; for (const px of [-30, -10, 10, 30]) { g.fillRect(bx + px - 1.5, floorY - 46, 3, 37); g.strokeRect(bx + px - 1.5, floorY - 46, 3, 37); }
        g.fillStyle = roofC; g.beginPath(); g.moveTo(bx - 40, floorY - 45); g.quadraticCurveTo(bx, floorY - 64, bx + 40, floorY - 45); g.lineTo(bx + 34, floorY - 41); g.lineTo(bx - 34, floorY - 41); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ffc928'; g.beginPath(); g.arc(bx, floorY - 62, 3.5, 0, 6.29); g.fill(); g.stroke();
        for (let st = -36; st <= 30; st += 11) { g.fillStyle = BUNT[(st + 40) % 5]; g.beginPath(); g.moveTo(bx + st, floorY - 41); g.lineTo(bx + st + 6, floorY - 41); g.lineTo(bx + st + 3, floorY - 35); g.closePath(); g.fill(); g.stroke(); }
        house(g, 106, 23, 104, { wall: W0(1), door: false, chimney: 1 });
      }
      if (rm.t === 'keeper') {
        const vx = -10, vw = 128, vh = 112, top = floorY - vh, wall = '#f4dcc0';
        house(g, -29, 18, 70, { wall: W0(0), door: false });
        g.fillStyle = wall; g.fillRect(vx, top, vw, vh); g.fillStyle = 'rgba(60,40,80,.08)'; g.fillRect(vx + vw * 0.8, top, vw * 0.2, vh); g.strokeStyle = INK; g.lineWidth = 1.8; g.strokeRect(vx, top, vw, vh);
        g.fillStyle = roofC; g.beginPath(); g.moveTo(vx - 8, top + 2); g.lineTo(vx + 22, top - 30); g.lineTo(vx + vw - 22, top - 30); g.lineTo(vx + vw + 8, top + 2); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = shade(roofC, 0.75); g.fillRect(vx - 8, top, vw + 16, 3);
        for (const wx of [vx + 10, vx + 34, vx + vw - 46, vx + vw - 22]) winBox(g, wx, top + 16, 11, 14, '#8a5ab0');
        // marquee sign with little lights, the venue's name
        g.fillStyle = '#3e3060'; g.fillRect(vx + 22, top + 38, vw - 44, 18); g.strokeRect(vx + 22, top + 38, vw - 44, 18); g.fillStyle = '#ffe9a8'; for (let q = vx + 25; q < vx + vw - 22; q += 5) { g.beginPath(); g.arc(q, top + 40, 1, 0, 6.29); g.arc(q, top + 54, 1, 0, 6.29); g.fill(); }
        g.fillStyle = '#fff8e6'; g.font = `800 8px ${H.fontStack ? H.fontStack(true) : 'sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(venue, vx + vw / 2, top + 47, vw - 54);
        g.fillStyle = '#7a3e2a'; g.fillRect(vx + vw / 2 - 16, floorY - 34, 32, 34); g.strokeStyle = INK; g.strokeRect(vx + vw / 2 - 16, floorY - 34, 32, 34); g.beginPath(); g.moveTo(vx + vw / 2, floorY - 34); g.lineTo(vx + vw / 2, floorY); g.stroke();
        for (const px of [vx + 8, vx + vw - 26]) { g.fillStyle = '#fff3d6'; g.fillRect(px, floorY - 34, 18, 22); g.strokeRect(px, floorY - 34, 18, 22); g.fillStyle = BUNT[px % 5]; g.fillRect(px + 3, floorY - 31, 12, 8); g.fillStyle = INK; g.fillRect(px + 3, floorY - 21, 12, 1.4); g.fillRect(px + 3, floorY - 18, 8, 1.4); }
        bunting(g, vx - 4, top + 4, vx + vw + 4, top + 4);
      }
      return [greyOf(c), c];
    };
    const sets = rooms.map(scene);
    // the sky; far hills; a row of distant rooftops; the cobbled street. All drawn once, slid behind the town
    const [bgC, bg] = mk(Wu, floorY);
    { const g = bg.createLinearGradient(0, 0, 0, floorY); g.addColorStop(0, '#9fd0ee'); g.addColorStop(0.75, W.REG[reg].mist || '#eef2f6'); bg.fillStyle = g; bg.fillRect(0, 0, Wu, floorY); bg.fillStyle = 'rgba(255,240,190,.9)'; bg.beginPath(); bg.arc(Wu * 0.78, floorY * 0.2, 20, 0, 6.29); bg.fill();
      bg.fillStyle = 'rgba(255,255,255,.85)'; for (const [cx, cy] of [[30, 0.14], [120, 0.26], [70, 0.38]]) { bg.beginPath(); bg.ellipse(cx, floorY * cy, 30, 9, 0, 0, 6.29); bg.ellipse(cx + 18, floorY * cy - 5, 18, 9, 0, 0, 6.29); bg.fill(); }
      bg.fillStyle = pal.hill; bg.globalAlpha = 0.6; bg.beginPath(); bg.moveTo(0, floorY); for (let X = 0; X <= Wu + 6; X += 6) bg.lineTo(X, floorY - 70 - Math.sin(X * 0.03) * 16 - Math.sin(X * 0.071) * 8); bg.lineTo(Wu, floorY); bg.fill(); bg.globalAlpha = 1; }
    const bgGrey = greyOf(bgC);
    const HT = 400, [hillC, hg] = mk(HT, 90);
    { const mistC = W.REG[reg].mist || '#eef2f6'; hg.fillStyle = shade(mistC, 0.86); let X = 0, n = 0; while (X < HT) { const w = 18 + ((n * 37) % 14), h = 26 + ((n * 53) % 22); hg.fillRect(X, 90 - h, w, h); hg.beginPath(); hg.moveTo(X - 3, 90 - h); hg.lineTo(X + w / 2, 90 - h - w * 0.45); hg.lineTo(X + w + 3, 90 - h); hg.fill(); if (n % 4 === 1) hg.fillRect(X + w * 0.6, 90 - h - w * 0.5, 4, 10); X += w + 2 + ((n * 11) % 6); n++; }
      hg.fillStyle = pal.forest; hg.globalAlpha = 0.55; for (let q = 0; q < HT; q += 23) { hg.beginPath(); hg.arc(q + 8, 86, 9 + (q % 7), Math.PI, 0); hg.fill(); } hg.globalAlpha = 1; }
    const hillGrey = greyOf(hillC);
    const CT = 120, [cobC, cg] = mk(CT, 44);
    { cg.fillStyle = '#e2d4b4'; cg.fillRect(0, 0, CT, 44); cg.fillStyle = '#cbbd9c'; cg.fillRect(0, 0, CT, 3); cg.fillStyle = 'rgba(60,40,80,.12)'; for (let row = 0, y = 8; y < 44; row++, y += 7) for (let q = (row % 2) * 6; q < CT; q += 12) { cg.beginPath(); cg.ellipse(q + 5, y, 5, 2.6, 0, 0, 6.29); cg.fill(); } }
    const cobGrey = greyOf(cobC);

    // ---------- layers: sky, distant rooftops, the town, the street, the actors ----------
    const worldW = roomX(last) + ROOM + Wu;
    const layer = (cls, w, h, x, y) => { const d = el('div', 'sg-l ' + cls); d.style.width = w * css + 'px'; d.style.height = h * css + 'px'; d.style.left = x * css + 'px'; d.style.top = y * css + 'px'; stage.appendChild(d); return d; };
    const pic = (c, w, h, x, y, cls) => { c.className = 'sg-pic' + (cls ? ' ' + cls : ''); c.style.width = w * css + 'px'; c.style.height = h * css + 'px'; c.style.left = (x || 0) * css + 'px'; c.style.top = (y || 0) * css + 'px'; return c; };
    const tiled = (tile, tw, th, w) => { const [c, g] = mk(w, th); g.setTransform(1, 0, 0, 1, 0, 0); for (let X = 0; X < c.width; X += tile.width) g.drawImage(tile, X, 0); return c; };
    const sky = layer('sg-sky', Wu, floorY, 0, 0); add(sky, pic(bgGrey, Wu, floorY), pic(bgC, Wu, floorY, 0, 0, 'col'));
    const farW = worldW * 0.4 + Wu + HT, far = layer('sg-far', farW, 90, 0, floorY - 112); add(far, pic(tiled(hillGrey, HT, 90, farW), farW, 90), pic(tiled(hillC, HT, 90, farW), farW, 90, 0, 0, 'col'));
    const town = layer('sg-town', worldW, SH, 0, floorY - 14 - SH + 10); town.style.transformOrigin = '0 100%';
    const townGrey = mk(worldW, SH)[0], tg = townGrey.getContext('2d'); tg.setTransform(1, 0, 0, 1, 0, 0);
    const lit = rooms.map(() => 0), colSets = [];
    rooms.forEach((rm, i) => { const [g, c] = sets[i]; tg.drawImage(g, Math.round((roomX(i) - OX) * k), 0); colSets.push(pic(c, ROOM, SH, roomX(i) - OX, 0, 'col')); });
    add(town, pic(townGrey, worldW, SH), ...colSets);
    const grass = layer('sg-grass', Wu, Hu - floorY + 14, 0, floorY - 14); grass.style.background = pal.low; const grassGrey = el('div', 'sg-grassg'); grass.appendChild(grassGrey);
    const street = layer('sg-street', worldW + CT, 44, 0, floorY - 6); add(street, pic(tiled(cobC, CT, 44, worldW + CT), worldW + CT, 44));
    const act = layer('sg-act', worldW, Hu, 0, 0);
    const dimEl = layer('sg-dim', Wu, Hu, 0, 0);
    const setLit = (i, v) => { lit[i] = v; colSets[i].style.opacity = v; };
    const setAll = (v) => { for (const c of stage.querySelectorAll('.sg-sky .col, .sg-far .col')) c.style.opacity = v; grassGrey.style.opacity = 1 - v; };
    setAll(0);

    // actors: one small picture each, moved by transform
    const actors = new Map();
    const actor = (keyId, size, flip) => { const ak = keyId + '|' + size + '|' + (flip ? 1 : 0); let a = actors.get(ak); if (!a) { const c = A.sprite(keyId, '', Math.round(size * k)); const d = el('div', 'sg-a' + (flip ? ' flip' : '')); d.style.width = size * css + 'px'; d.style.height = size * css + 'px'; c.style.width = '100%'; c.style.height = '100%'; d.appendChild(c); act.appendChild(d); a = { d, size, seen: true }; actors.set(ak, a); } a.seen = true; return a; };
    const place = (a, x, y, alpha, sc) => { a.d.style.transform = `translate3d(${(x - a.size / 2) * css}px, ${(y - a.size * 0.85) * css}px, 0)` + (sc && sc !== 1 ? ` scale(${sc})` : ''); a.d.style.opacity = alpha == null ? 1 : alpha; a.d.style.display = ''; };

    // ---------- state ----------
    const at = () => (S.siege ? S.siege.room : rooms.length);
    let room = at(), bandX = roomX(room) - LEAD - (fresh ? 70 : 0), goal = roomX(room) - LEAD, waiting = false, shown = -1, t0 = performance.now(), raf = 0, T = 0;
    let camX = null, shake = 0, mode = fresh ? 'intro' : 'walk', introT = 0, keeperT = -1;
    const spawnT = {}, hpShown = {};
    for (let i = 0; i < room; i++) setLit(i, 1);
    const band = () => Rd.bandPets().filter(Boolean);
    for (const p of band()) hpShown[p.id] = Rd.siegeHp(p);
    if (pr.res && pr.res.hpBefore) for (const p of band()) if (pr.res.hpBefore[p.id] != null) hpShown[p.id] = pr.res.hpBefore[p.id];

    // ---------- health ----------
    const hpEls = {};
    const drawHp = () => {
      hpRow.innerHTML = '';
      for (const p of band()) { const v = hpShown[p.id] || 0, row = el('div', 'rd-sgp' + (v <= 0 ? ' down' : '')), bar = el('div', 'rd-sgbar'), fill = el('i'), lab = el('span', 'small', v <= 0 ? tr('Resting') : Math.round(v * 100) + '%'); fill.style.width = Math.round(v * 100) + '%'; fill.className = v < 0.3 ? 'low' : v < 0.6 ? 'mid' : ''; bar.appendChild(fill);
        add(row, UI.sp(p.form, 0.42, { anim: false }), add(el('div', 'grow'), bar, lab)); hpRow.appendChild(row); hpEls[p.id] = { fill, row, lab }; }
    };
    const setHpBars = () => { for (const p of band()) { const e = hpEls[p.id]; if (!e) continue; const v = hpShown[p.id] || 0; e.fill.style.width = Math.round(v * 100) + '%'; e.fill.className = v < 0.3 ? 'low' : v < 0.6 ? 'mid' : ''; e.lab.textContent = v <= 0 ? tr('Resting') : Math.round(v * 100) + '%'; e.row.classList.toggle('down', v <= 0); } };
    const tweenHp = (to, label, done) => {
      const from = Object.assign({}, hpShown), s0 = performance.now();
      for (const p of band()) if (to[p.id] > (from[p.id] || 0) + 0.001 && hpEls[p.id]) { const pop = el('span', 'rd-sgpop', label); hpEls[p.id].row.appendChild(pop); setTimeout(() => pop.remove(), 1400); }
      const step = () => { const q = ease((performance.now() - s0) / 800); for (const p of band()) hpShown[p.id] = (from[p.id] || 0) + ((to[p.id] != null ? to[p.id] : from[p.id] || 0) - (from[p.id] || 0)) * q; setHpBars(); if (q < 1) requestAnimationFrame(step); else if (done) done(); };
      requestAnimationFrame(step);
    };
    drawHp();

    // ---------- notes and sparkles: little DOM pieces with a CSS flight ----------
    const notes = (wx, wy, n) => { for (let i = 0; i < n; i++) { const e = el('i', 'sg-note', i % 3 ? '♪' : '♫'), a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 50; e.style.left = (wx - (camX || 0)) * css + 'px'; e.style.top = wy * css + 'px'; e.style.setProperty('--dx', Math.cos(a) * d * css * 0.5 + 'px'); e.style.setProperty('--dy', (Math.sin(a) * d * 0.4 - 40) * css * 0.5 + 'px'); e.style.color = BUNT[i % BUNT.length]; e.style.animationDelay = Math.random() * 0.2 + 's'; fx.appendChild(e); setTimeout(() => e.remove(), 1500); } };

    // ---------- each frame: a few transforms ----------
    const frame = () => {
      const target = bandX - Wu * (rooms[room] && rooms[room].t === 'keeper' ? 0.3 : 0.36); if (camX == null) camX = target;
      let cam;
      if (mode === 'intro') { const q = ease(Math.min(1, introT / 3)); const from = roomX(last) - Wu * 0.3; cam = from + (target - from) * q; } else { camX += (target - camX) * 0.12; cam = camX; }
      const sx = shake ? (Math.random() - 0.5) * shake : 0;
      far.style.transform = `translate3d(${(-cam * 0.4 + sx) * css}px,0,0)`;
      town.style.transform = `translate3d(${(-cam * TS + Wu * 0.1 + sx) * css}px,0,0) scale(${TS})`;
      street.style.transform = `translate3d(${(-(((cam % CT) + CT) % CT) + sx) * css}px,0,0)`;
      act.style.transform = `translate3d(${(-cam + sx) * css}px,0,0)`;
      for (const a of actors.values()) a.seen = false;
      // Din at the next fight walk in from the right when the band gets there
      const rm = rooms[room];
      if (rm && rm.t !== 'heal' && spawnT[room] != null) rm.din.forEach((d, j) => { const big = rm.t === 'keeper' && j === 0, size = big ? 70 : 40, home = roomX(room) + 24 + (big ? 44 : j * 28), q = Math.min(1, (T - spawnT[room] - j * 0.18) / 1.3), from = cam + Wu + 30 + j * 20, x = from + (home - from) * ease(q), walk = q < 1 ? Math.abs(Math.sin(T * 10 + j)) * 3 : 0;
        place(actor(d, size, true), x, floorY + 6 - walk + Math.sin(T * 3 + j) * 1.5 + (j % 2) * 4, 1, big && keeperT >= 0 ? 1 + 0.2 * Math.max(0, 1 - (T - keeperT) / 1.2) : 1); });
      const walking = bandX < goal - 0.5;
      band().forEach((p, j) => { const v = hpShown[p.id] || 0; place(actor(p.form, 40, false), bandX - j * 27, floorY + 6 - (walking && v > 0 ? Math.abs(Math.sin(T * 11 + j)) * 4 : 0), v > 0 ? 1 : 0.4); });
      for (const a of actors.values()) if (!a.seen) a.d.style.display = 'none';
    };
    const loop = (now) => {
      const dt = Math.min(0.05, (now - t0) / 1000); t0 = now; T += dt;
      if (mode === 'intro') { introT += dt; if (introT > 3.2) { mode = 'walk'; endIntro(); } }
      else if (mode === 'walk') { if (bandX < goal) bandX = Math.min(goal, bandX + dt * 75); else if (!waiting) arrive(); }
      shake = Math.max(0, shake - dt * 16);
      frame(); raf = requestAnimationFrame(loop);
    };
    // a part of town wakes up: its picture fades from grey to colour, with notes
    const light = (i) => { setLit(i, 1); notes(roomX(i) + 40, floorY - 50, 10); };

    // ---------- overlays and the card ----------
    const letterbox = (on) => root.classList.toggle('rd-lbox', on);
    const titleCard = (big, small, cls, ms) => { const c = add(el('div', 'rd-sgtitle ' + (cls || '')), el('div', 'disp', big), small ? el('div', 'small', small) : null); fx.appendChild(c); setTimeout(() => c.classList.add('out'), ms || 2000); setTimeout(() => c.remove(), (ms || 2000) + 600); };
    const setInfo = (title, hint, acts) => { info.innerHTML = ''; info.hidden = false; add(info, el('div', 'rd-ct', title), hint ? el('div', 'rd-ch', hint) : null); if (acts) info.appendChild(add(el('div', 'rd-ca'), ...acts.map(([l, f, c]) => key(l, f, c || 'go')))); };
    const fight = () => { if (!Rd.siegeAlive()) return; Rd.fightSiege(); UI.flashOut(() => UI.go('battle', { roads: 1 })); };
    const advance = () => { room = at(); dots.querySelectorAll('i').forEach((d, j) => d.classList.toggle('done', j < room)); goal = room >= rooms.length ? roomX(last) + 30 : roomX(room) - LEAD; waiting = false; mode = 'walk'; };
    const arrive = () => {
      waiting = true; if (shown === room) return; shown = room;
      const rm = rooms[room]; if (!rm) return;
      if (rm.t === 'heal') return setInfo(tr('The fountain'), tr('The band sits by the water and catches its breath. Every pet gets back {p} of its health, and a pet that was resting gets back up.', { p: Math.round(rm.amt * 100) + '%' }), [[tr('Rest a while'), healNow, 'gold']]);
      spawnT[room] = T; Au.sfx('cue');
      if (rm.t === 'keeper') return setTimeout(keeperIntro, 900);
      const left = rooms.slice(room).filter((r) => r.t !== 'heal').length;
      setTimeout(() => setInfo(H.T.list(rm.din.map((d) => H.DIN[d].n)), tr('{where} · level {n} · {left} battles to {venue}', { where: tr(WHERE[rm.at] || 'In town'), n: rm.lv, left, venue }), [[tr('Play them out'), fight, 'coral']]), 900);
    };
    const healNow = () => {
      info.hidden = true; const i = room, r = Rd.siegeHeal(); setLit(i, 0); light(i); Au.sfx('heal');
      const pulse = el('i', 'sg-pulse'); pulse.style.left = ((roomX(i) + 44 - camX) * TS + Wu * 0.1) * css + 'px'; pulse.style.top = (floorY - 20) * css + 'px'; fx.appendChild(pulse); setTimeout(() => pulse.remove(), 1600);
      const to = {}; for (const p of band()) to[p.id] = r[p.id] ? r[p.id][1] : hpShown[p.id];
      tweenHp(to, '+' + Math.round(rooms[i].amt * 100) + '%', () => setTimeout(advance, 300));
    };
    const keeperIntro = () => {
      const rm = rooms[room], kd = H.DIN[rm.din[0]]; letterbox(true); keeperT = T; Au.sfx('boss'); shake = 3; info.hidden = true; dimEl.classList.add('on');
      setTimeout(() => titleCard(tr('Loud {din}', { din: kd.n }), tr('It sits in {venue} · level {n}', { venue, n: rm.lv }), 'boss', 1800), 400);
      setTimeout(() => { letterbox(false); dimEl.classList.remove('on'); setInfo(venue, tr('Play the Loud one out and {place} wakes up. Your band has what health it has left.', { place: placeName }), [[tr('Play it out'), fight, 'coral']]); }, 2400);
    };
    // the venue wakes: colour spreads out from it over the whole town, notes, confetti, the stamp
    const victory = () => {
      mode = 'end'; info.hidden = true; hud.style.opacity = '0'; hpRow.style.opacity = '0'; dots.style.opacity = '0'; letterbox(true); Au.sfx('win');
      for (let i = last; i >= 0; i--) setTimeout(() => setLit(i, 1), (last - i) * 220);
      setTimeout(() => setAll(1), 300); notes(roomX(last) + 60, floorY - 60, 14);
      setTimeout(() => { notes(roomX(last) - 40, floorY - 80, 12); Au.sfx('good'); }, 600);
      setTimeout(() => { UI.confetti(40); fx.appendChild(add(el('div', 'rd-sgstamp'), el('div', 'disp', tr('{place} sings!', { place: placeName })))); Au.sfx('stamp'); }, 1300);
      setTimeout(() => { letterbox(false); setInfo(tr('{place} is awake!', { place: placeName }), tr('{n} battles, all the way to {venue}. Every street is singing again.', { n: fights, venue }), [[tr('Into {place}', { place: placeName }), () => UI.go('roads', { captured: id }), 'gold']]); }, 2900);
    };
    const endIntro = () => { letterbox(false); hud.style.opacity = ''; hpRow.style.opacity = ''; dots.style.opacity = ''; setInfo(tr('Waking {place}', { place: placeName }), tr('{n} battles through town to {venue}. Health carries over: only a fifth comes back after each one.', { n: fights, venue })); };

    // ---------- coming in ----------
    dots.querySelectorAll('i').forEach((d, j) => d.classList.toggle('done', j < room));
    if (mode === 'intro') {
      letterbox(true); hud.style.opacity = '0'; hpRow.style.opacity = '0'; dots.style.opacity = '0'; Au.sfx('cue');
      setTimeout(() => titleCard(tr('Wake up {place}', { place: placeName }), tr('{n} battles to {venue}', { n: fights, venue }), 'intro', 2200), 500);
      stage.addEventListener('click', () => { if (mode === 'intro') introT = 3.2; });
    } else if (!pr.res) setInfo(tr('Waking {place}', { place: placeName }), tr('The band plays on.'));
    if (pr.res) {
      const out = pr.res; waiting = true; info.hidden = true;
      if (!out.win) {
        setTimeout(() => UI.modal(txt('disp big center', tr('Too much noise')), txt('center dim', tr('Your band falls back to {venue}. Rest up, get stronger, and come back to the edge of town.', { venue: tr(Rd.place(out.back).venue || Rd.place(out.back).n) })),
          key(tr('Fall back'), () => { UI.closeModal(); const t = Rd.poiT(out.back); S.pos = { q: t.q, r: t.r }; Rd.save(); UI.go('roads', {}); }, 'go wide big')), 80);
      } else {
        // the room just won: the band still stands there; the next room is announced only after it walks on
        const i = out.siegeRoom - 1; room = out.siegeWon ? last : i; bandX = goal = roomX(i) - LEAD; camX = null; setLit(i, 0); shown = -1;
        const back = Math.round((R.SIEGE.recover + (Rd.has('encore') ? 0.1 : 0) + Rd.bonus().recover) * 100);
        const next = out.siegeWon ? victory : () => { tweenHp(out.hpAfter, '+' + back + '%', () => { light(i); Au.sfx('good'); setTimeout(advance, 600); }); };
        setTimeout(() => RU.result(out, () => { UI.closeModal(); next(); }), 80);
      }
    }
    raf = requestAnimationFrame(loop);
    return { leave: () => { cancelAnimationFrame(raf); } };
  };
})(window.H);
