/* Hushsong Roads (preview) — waking a place: the band plays its way through town, battle by battle, to the venue
   where a Loud Din sits. Health carries over (a tenth comes back after each fight, the fountain gives more).
   The town starts grey; each part the band clears fills with colour, and winning at the venue wakes the lot.
   Kept light for phones: the scenery is drawn once into small pictures (a grey and a colour one), and each frame
   only places those, the pets and a few sparks. (Called a "siege" in the code, from the first version.) */
(function (H) {
  'use strict';
  const UI = H.UI, A = H.Art, Au = H.Audio, el = UI.el, add = UI.add, txt = UI.txt, key = UI.key, tr = (s, v) => H.T(s, v);
  const R = H.ROADS, Rd = H.Roads, RU = UI.Roads, W = H.RW;
  const ROOM = 170, LEAD = 40, SW = 230, SH = 200;   // room spacing; each room's scenery is a SW x SH picture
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
    const cv = el('canvas', 'rd-ccv'), hud = el('div', 'rd-top'), info = el('div', 'rd-card'), hpRow = el('div', 'rd-sghp'), fx = el('div', 'rd-sgfx');
    add(hud, key(tr('‹ Leave'), () => UI.confirm(tr('Leave {place}?', { place: placeName }), tr('The band walks out. Next time it starts again at the edge of town.'), tr('Leave'), () => { Rd.siegeLeave(); UI.go('roads', {}); }, 'coral'), 'soft sm backk'), el('div', 'disp grow', tr('Waking {place}', { place: placeName })));
    const dots = el('div', 'rd-rooms'); rooms.forEach((rm) => dots.appendChild(el('i', rm.t === 'heal' ? 'heal' : rm.t === 'keeper' ? 'keep' : '')));
    add(root, cv, fx, hud, hpRow, dots, info);
    const x = cv.getContext('2d'), Wu = UI.W, Hu = UI.Hh, floorY = Hu * 0.7, roomX = (i) => (i + 1) * ROOM;
    let k = 1;
    // backing pixels: at most 2 per CSS pixel, so a 3x phone screen does not draw more than it needs
    const fit = () => { const r = root.getBoundingClientRect(); k = Math.min(2, window.devicePixelRatio || 1) * (r.width / Wu); cv.width = Math.round(Wu * k); cv.height = Math.round(Hu * k); };
    fit();

    // ---------- scenery, drawn once ----------
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext('2d'); g.scale(k, k); return [c, g]; };
    const greyOf = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d');
      if ('filter' in g) { g.filter = 'grayscale(0.78) brightness(1.04)'; g.drawImage(src, 0, 0); g.filter = 'none'; }
      else { g.drawImage(src, 0, 0); const im = g.getImageData(0, 0, c.width, c.height), d = im.data; for (let i = 0; i < d.length; i += 4) { const l = d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15; for (let j = 0; j < 3; j++) d[i + j] = l * 0.8 + d[i + j] * 0.2; } g.putImageData(im, 0, 0); }
      return c; };
    const house = (g, X, w, h, wall, roof, door) => { const top = floorY - h; g.fillStyle = wall; g.fillRect(X, top, w, h); g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(X, top, w, h);
      g.fillStyle = roof; g.beginPath(); g.moveTo(X - 6, top + 1); g.lineTo(X + w / 2, top - w * 0.45); g.lineTo(X + w + 6, top + 1); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ffe9a8'; g.lineWidth = 1.2; for (let wy = top + 10; wy < floorY - 26; wy += 22) for (let wx = X + 7; wx < X + w - 12; wx += 16) { g.fillRect(wx, wy, 9, 10); g.strokeRect(wx, wy, 9, 10); }
      if (door) { g.fillStyle = '#7a5236'; g.fillRect(X + w / 2 - 6, floorY - 18, 12, 18); g.strokeRect(X + w / 2 - 6, floorY - 18, 12, 18); } };
    const bunting = (g, x0, y0, x1, y1) => { const my = Math.max(y0, y1) + 14; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, my, x1, y1); g.stroke();
      for (let i = 1; i < 9; i++) { const t = i / 9, px = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1, py = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1; g.fillStyle = BUNT[i % BUNT.length]; g.beginPath(); g.moveTo(px - 4, py); g.lineTo(px + 4, py); g.lineTo(px, py + 8); g.closePath(); g.fill(); g.stroke(); } };
    const wallC = '#f0dcc0';
    // one room's scenery, origin at the room's x; covers x from -50 to SW - 50, and SH up from just below the ground line
    const scene = (rm) => {
      const [c, g] = mk(SW, SH); g.translate(50, SH - 8 - floorY); const roof = ROOF[reg] || '#c8563a';
      if (rm.at === 'gate') { house(g, -40, 44, 70, wallC, roof, true); g.fillStyle = '#a8724a'; g.fillRect(20, floorY - 40, 4, 40); g.fillStyle = '#f8e6b8'; g.fillRect(4, floorY - 44, 40, 12); g.strokeStyle = INK; g.lineWidth = 1.2; g.strokeRect(4, floorY - 44, 40, 12);
        g.fillStyle = '#a8724a'; g.fillRect(56, floorY - 66, 5, 66); g.fillRect(118, floorY - 66, 5, 66); g.strokeStyle = '#a8724a'; g.lineWidth = 5; g.beginPath(); g.moveTo(56, floorY - 64); g.quadraticCurveTo(90, floorY - 90, 123, floorY - 64); g.stroke(); bunting(g, 58, floorY - 68, 121, floorY - 68); house(g, 140, 50, 84, wallC, roof, true); }
      if (rm.at === 'yard') { house(g, -44, 56, 92, wallC, roof, true);
        for (const [sx, cl] of [[30, '#ff6aa0'], [86, '#4aa8f0']]) { g.fillStyle = '#a8724a'; g.fillRect(sx, floorY - 30, 3, 30); g.fillRect(sx + 40, floorY - 30, 3, 30); g.fillStyle = '#c9a467'; g.fillRect(sx - 2, floorY - 14, 48, 6); g.strokeStyle = INK; g.lineWidth = 1.2; g.strokeRect(sx - 2, floorY - 14, 48, 6);
          for (let s = 0; s < 4; s++) { g.fillStyle = s % 2 ? '#ffffff' : cl; g.beginPath(); g.moveTo(sx - 4 + s * 13, floorY - 30); g.lineTo(sx + 9 + s * 13, floorY - 30); g.lineTo(sx + 9 + s * 13, floorY - 24); g.quadraticCurveTo(sx + 2.5 + s * 13, floorY - 20, sx - 4 + s * 13, floorY - 24); g.closePath(); g.fill(); g.stroke(); } }
        house(g, 146, 46, 76, wallC, roof, false); bunting(g, 12, floorY - 82, 150, floorY - 70); }
      if (rm.t === 'heal') { house(g, -46, 40, 80, wallC, roof, true); g.fillStyle = '#b8b4a0'; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.ellipse(44, floorY - 6, 40, 9, 0, 0, 6.29); g.fill(); g.stroke(); g.fillStyle = '#5ccfe0'; g.beginPath(); g.ellipse(44, floorY - 8, 33, 6, 0, 0, 6.29); g.fill();
        g.fillStyle = '#b8b4a0'; g.fillRect(40, floorY - 40, 8, 32); g.strokeRect(40, floorY - 40, 8, 32); g.beginPath(); g.ellipse(44, floorY - 40, 14, 4, 0, 0, 6.29); g.fill(); g.stroke(); g.strokeStyle = '#9fe6f2'; g.lineWidth = 2; g.beginPath(); g.moveTo(38, floorY - 42); g.quadraticCurveTo(26, floorY - 46, 22, floorY - 12); g.moveTo(50, floorY - 42); g.quadraticCurveTo(62, floorY - 46, 66, floorY - 12); g.stroke(); house(g, 140, 52, 96, wallC, roof, true); }
      if (rm.at === 'tower') { house(g, -42, 46, 88, wallC, roof, true); g.fillStyle = '#a8724a'; for (const px of [30, 110]) g.fillRect(px, floorY - 56, 4, 56); g.fillStyle = roof; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(20, floorY - 56); g.lineTo(72, floorY - 80); g.lineTo(124, floorY - 56); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#c9a467'; g.fillRect(24, floorY - 10, 96, 10); g.strokeRect(24, floorY - 10, 96, 10); bunting(g, 22, floorY - 56, 122, floorY - 56); house(g, 144, 50, 104, wallC, roof, false); }
      if (rm.t === 'keeper') { const vx = 26, vw = 130, vh = 118, top = floorY - vh; g.fillStyle = '#f4e2c4'; g.fillRect(vx, top, vw, vh); g.strokeStyle = INK; g.lineWidth = 1.8; g.strokeRect(vx, top, vw, vh); g.fillStyle = roof; g.beginPath(); g.moveTo(vx - 10, top + 2); g.lineTo(vx + vw / 2, top - 46); g.lineTo(vx + vw + 10, top + 2); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#7a5236'; g.fillRect(vx + vw / 2 - 18, floorY - 46, 36, 46); g.strokeRect(vx + vw / 2 - 18, floorY - 46, 36, 46); g.fillStyle = '#ffe9a8'; for (const wx of [vx + 12, vx + vw - 34]) { g.fillRect(wx, top + 22, 22, 26); g.strokeRect(wx, top + 22, 22, 26); }
        g.fillStyle = '#fff8e6'; g.fillRect(vx + 20, top + 3, vw - 40, 15); g.strokeRect(vx + 20, top + 3, vw - 40, 15); g.fillStyle = INK; g.font = `800 9px ${H.fontStack ? H.fontStack(true) : 'sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(venue, vx + vw / 2, top + 11, vw - 46); bunting(g, vx - 6, top + 1, vx + vw + 6, top + 1); }
      return [greyOf(c), c];
    };
    const sets = rooms.map(scene);
    // the sky and far hills, also drawn once; a strip of nearer hills that slides behind the town
    const [bgC, bg] = mk(Wu, floorY);
    { const g = bg.createLinearGradient(0, 0, 0, floorY); g.addColorStop(0, '#9fd0ee'); g.addColorStop(0.75, W.REG[reg].mist || '#eef2f6'); bg.fillStyle = g; bg.fillRect(0, 0, Wu, floorY); bg.fillStyle = 'rgba(255,240,190,.9)'; bg.beginPath(); bg.arc(Wu * 0.78, floorY * 0.2, 20, 0, 6.29); bg.fill();
      bg.fillStyle = 'rgba(255,255,255,.85)'; for (const [cx, cy] of [[30, 0.14], [120, 0.26], [70, 0.38]]) { bg.beginPath(); bg.ellipse(cx, floorY * cy, 30, 9, 0, 0, 6.29); bg.ellipse(cx + 18, floorY * cy - 5, 18, 9, 0, 0, 6.29); bg.fill(); }
      bg.fillStyle = pal.hill; bg.globalAlpha = 0.7; bg.beginPath(); bg.moveTo(0, floorY); for (let X = 0; X <= Wu + 6; X += 6) bg.lineTo(X, floorY - 60 - Math.sin(X * 0.03) * 16 - Math.sin(X * 0.071) * 8); bg.lineTo(Wu, floorY); bg.fill(); bg.globalAlpha = 1; }
    const bgGrey = greyOf(bgC);
    const HT = 400, [hillC, hg] = mk(HT, 60); hg.fillStyle = pal.forest; hg.globalAlpha = 0.8; hg.beginPath(); hg.moveTo(0, 60); for (let X = 0; X <= HT; X += 5) hg.lineTo(X, 30 - Math.sin((X / HT) * 6.283 * 3) * 12 - Math.sin((X / HT) * 6.283 * 7) * 5); hg.lineTo(HT, 60); hg.fill();
    const hillGrey = greyOf(hillC);

    // ---------- state ----------
    const at = () => (S.siege ? S.siege.room : rooms.length);
    let room = at(), bandX = roomX(room) - LEAD - (fresh ? 70 : 0), goal = roomX(room) - LEAD, waiting = false, shown = -1, t0 = performance.now(), raf = 0, T = 0;
    let camX = null, shake = 0, wipe = -1, mode = fresh ? 'intro' : 'walk', introT = 0, keeperT = -1, dim = 0, all = 0;
    const lit = rooms.map((_, i) => (i < room ? 1 : 0)), spawnT = {}, healT = {}, parts = [], hpShown = {};
    const band = () => Rd.bandPets().filter(Boolean);
    for (const p of band()) hpShown[p.id] = Rd.siegeHp(p);
    if (pr.res && pr.res.hpBefore) for (const p of band()) if (pr.res.hpBefore[p.id] != null) hpShown[p.id] = pr.res.hpBefore[p.id];

    // ---------- health ----------
    const hpEls = {};
    const drawHp = () => {
      hpRow.innerHTML = '';
      for (const p of band()) { const v = hpShown[p.id] || 0, row = el('div', 'rd-sgp' + (v <= 0 ? ' down' : '')), bar = el('div', 'rd-sgbar'), fill = el('i'); fill.style.width = Math.round(v * 100) + '%'; fill.className = v < 0.3 ? 'low' : v < 0.6 ? 'mid' : ''; bar.appendChild(fill);
        add(row, UI.sp(p.form, 0.42, { anim: false }), add(el('div', 'grow'), bar, el('span', 'small', v <= 0 ? tr('Resting') : Math.round(v * 100) + '%'))); hpRow.appendChild(row); hpEls[p.id] = { fill, row }; }
    };
    const tweenHp = (to, label, done) => {
      const from = Object.assign({}, hpShown), s0 = performance.now();
      for (const p of band()) if (to[p.id] > (from[p.id] || 0) + 0.001 && hpEls[p.id]) { const pop = el('span', 'rd-sgpop', label); hpEls[p.id].row.appendChild(pop); setTimeout(() => pop.remove(), 1400); }
      const step = () => { const q = ease((performance.now() - s0) / 800); for (const p of band()) hpShown[p.id] = (from[p.id] || 0) + ((to[p.id] != null ? to[p.id] : from[p.id] || 0) - (from[p.id] || 0)) * q; drawHp(); if (q < 1) requestAnimationFrame(step); else if (done) done(); };
      requestAnimationFrame(step);
    };
    drawHp();

    // ---------- each frame: place the pictures, then the pets and a few sparks ----------
    const sprC = new Map();
    const spr = (key0, X, Y, size, flip, alpha) => { const px = Math.round(size * k), ck = key0 + '|' + px; let c = sprC.get(ck); if (!c) { c = A.sprite(key0, '', px); sprC.set(ck, c); } x.globalAlpha = alpha == null ? 1 : alpha; if (flip) { x.save(); x.translate(X, Y); x.scale(-1, 1); x.drawImage(c, -size / 2, -size * 0.85, size, size); x.restore(); } else x.drawImage(c, X - size / 2, Y - size * 0.85, size, size); x.globalAlpha = 1; };
    const world = (cam, colour) => {
      x.drawImage(colour ? bgC : bgGrey, 0, 0, Wu, floorY);
      const hx = (((-cam * 0.3) % HT) + HT) % HT - HT; for (let X = hx; X < Wu; X += HT) x.drawImage(colour ? hillC : hillGrey, X, floorY - 50, HT, 60);
      x.fillStyle = colour ? pal.low : '#cfd2c4'; x.fillRect(0, floorY, Wu, Hu - floorY); x.fillStyle = colour ? '#e9d6a6' : '#e4ddcc'; x.fillRect(0, floorY + 14, Wu, 20);
      x.fillStyle = 'rgba(43,33,64,.1)'; for (let i = 0; i < 6; i++) { const X = ((i * 47 - cam) % 282 + 282) % 282 - 20; x.fillRect(X, floorY + 22 + (i % 2) * 5, 14, 4); }
      rooms.forEach((rm, i) => { const X = roomX(i) - cam; if (X < -SW || X > Wu + 60) return; const [g, c] = sets[i], sx = X - 50, sy = floorY - SH + 8;
        if (colour) x.drawImage(c, sx, sy, SW, SH); else { x.drawImage(g, sx, sy, SW, SH); if (lit[i] > 0) { x.globalAlpha = lit[i]; x.drawImage(c, sx, sy, SW, SH); x.globalAlpha = 1; } } });
    };
    const draw = () => {
      const target = bandX - Wu * (rooms[room] && rooms[room].t === 'keeper' ? 0.3 : 0.36); if (camX == null) camX = target;
      let cam;
      if (mode === 'intro') { const q = ease(Math.min(1, introT / 3)); const from = roomX(last) - Wu * 0.3; cam = from + (target - from) * q; } else { camX += (target - camX) * 0.12; cam = camX; }
      x.setTransform(k, 0, 0, k, shake ? (Math.random() - 0.5) * shake * k : 0, 0);
      world(cam, all >= 1);
      if (wipe >= 0) { x.save(); x.beginPath(); x.arc(roomX(last) - cam + 90, floorY - 50, wipe, 0, 6.29); x.clip(); world(cam, true); x.restore(); }
      // Din waiting at the next fight: they drop in as the band comes close
      const rm = rooms[room];
      if (rm && rm.t !== 'heal' && spawnT[room] != null) { const X = roomX(room) - cam + 22; rm.din.forEach((d, j) => { const tt = Math.min(1, (T - spawnT[room] - j * 0.15) / 0.45); if (tt <= 0) return; const big = rm.t === 'keeper' && j === 0, drop = (1 - ease(tt)) * -120;
        spr(d, X + (big ? 48 : j * 28), floorY + 4 + drop + Math.sin(T * 3 + j) * 2 + (j % 2) * 5, big ? 76 * (keeperT >= 0 ? 1 + 0.2 * Math.max(0, 1 - (T - keeperT) / 1.2) : 1) : 42, true); }); }
      // the band
      const walking = bandX < goal - 0.5;
      band().forEach((p, j) => { const v = hpShown[p.id] || 0; spr(p.form, bandX - cam - j * 28, floorY + 4 - (walking && v > 0 ? Math.abs(Math.sin(T * 11 + j)) * 4 : 0), 42, false, v > 0 ? 1 : 0.4); });
      if (healT[room] != null) { const q = T - healT[room]; if (q < 1.6) { x.globalAlpha = Math.max(0, 0.5 - q * 0.3); x.fillStyle = '#bff3ef'; x.beginPath(); x.arc(roomX(room) - cam + 44, floorY - 20, 30 + q * 40, 0, 6.29); x.fill(); x.globalAlpha = 1; } }
      // sparks and notes
      for (const p of parts) { const q = p.life / p.max; x.globalAlpha = 1 - q; if (p.k === 'note') { x.fillStyle = p.col; x.font = 'bold 14px sans-serif'; x.fillText('♪', p.x - cam, p.y); } else { x.fillStyle = p.col; x.fillRect(p.x - cam - 1.5, p.y - 1.5, 3, 3); } }
      x.globalAlpha = 1;
      if (dim > 0) { x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = `rgba(30,20,50,${dim})`; x.fillRect(0, 0, Wu, Hu); }
    };
    const burst = (wx, wy, n, kind, cols) => { for (let i = 0; i < n && parts.length < 60; i++) { const a = Math.random() * 6.28, sp = 30 + Math.random() * 60; parts.push({ k: kind, x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0, max: 0.8 + Math.random() * 0.7, col: cols[i % cols.length] }); } };
    // a part of town wakes up: its picture fades from grey to colour, with notes
    const light = (i) => { const s0 = performance.now(); const step = () => { lit[i] = ease((performance.now() - s0) / 900); if (lit[i] < 1) requestAnimationFrame(step); }; step(); burst(roomX(i) + 40, floorY - 50, 12, 'note', BUNT); };
    let idleFrames = 0;
    const loop = (now) => {
      const dt = Math.min(0.05, (now - t0) / 1000); t0 = now; T += dt;
      if (mode === 'intro') { introT += dt; if (introT > 3.2) { mode = 'walk'; endIntro(); } }
      else if (mode === 'walk') { if (bandX < goal) bandX = Math.min(goal, bandX + dt * 75); else if (!waiting) arrive(); }
      shake = Math.max(0, shake - dt * 16);
      for (const p of parts) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.k === 'note' ? -8 : 50) * dt; }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life > parts[i].max) parts.splice(i, 1);
      // while only the Din's breathing moves, draw every other frame
      const still = waiting && !parts.length && !shake && wipe < 0 && mode !== 'intro'; idleFrames = still ? idleFrames + 1 : 0;
      if (!still || idleFrames % 2 === 0) draw();
      raf = requestAnimationFrame(loop);
    };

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
      if (rm.t === 'keeper') return keeperIntro();
      const left = rooms.slice(room).filter((r) => r.t !== 'heal').length;
      setInfo(H.T.list(rm.din.map((d) => H.DIN[d].n)), tr('{where} · level {n} · {left} battles to {venue}', { where: tr(WHERE[rm.at] || 'In town'), n: rm.lv, left, venue }), [[tr('Play them out'), fight, 'coral']]);
    };
    const healNow = () => {
      info.hidden = true; const i = room, r = Rd.siegeHeal(); healT[i] = T; lit[i] = 0; light(i); Au.sfx('heal');
      const to = {}; for (const p of band()) to[p.id] = r[p.id] ? r[p.id][1] : hpShown[p.id];
      tweenHp(to, '+' + Math.round(rooms[i].amt * 100) + '%', () => setTimeout(advance, 300));
    };
    const keeperIntro = () => {
      const rm = rooms[room], kd = H.DIN[rm.din[0]]; letterbox(true); keeperT = T; Au.sfx('boss'); shake = 3;
      const s0 = performance.now(); const dimIn = () => { dim = Math.min(0.3, ((performance.now() - s0) / 1200) * 0.3); if (dim < 0.3 && mode !== 'end' && info.hidden !== false) requestAnimationFrame(dimIn); }; info.hidden = true; dimIn();
      setTimeout(() => titleCard(tr('Loud {din}', { din: kd.n }), tr('It sits in {venue} · level {n}', { venue, n: rm.lv }), 'boss', 1800), 400);
      setTimeout(() => { letterbox(false); dim = 0; setInfo(venue, tr('Play the Loud one out and {place} wakes up. Your band has what health it has left.', { place: placeName }), [[tr('Play it out'), fight, 'coral']]); }, 2400);
    };
    // the venue wakes: colour spreads out from it over the whole town, notes, confetti, the stamp
    const victory = () => {
      mode = 'end'; info.hidden = true; hud.style.opacity = '0'; hpRow.style.opacity = '0'; dots.style.opacity = '0'; letterbox(true); Au.sfx('win');
      const vx = roomX(last) + 90; burst(vx, floorY - 70, 20, 'note', BUNT);
      const s0 = performance.now(); const grow = () => { const q = (performance.now() - s0) / 1500; wipe = ease(Math.min(1, q)) * Wu * 1.6; if (q < 1) requestAnimationFrame(grow); else { wipe = -1; all = 1; } }; requestAnimationFrame(grow);
      setTimeout(() => { burst(vx - 60, floorY - 90, 14, 'note', BUNT); Au.sfx('good'); }, 600);
      setTimeout(() => { UI.confetti(40); fx.appendChild(add(el('div', 'rd-sgstamp'), el('div', 'disp', tr('{place} sings!', { place: placeName })), el('div', 'small', tr('It is yours now')))); Au.sfx('stamp'); }, 1300);
      setTimeout(() => { letterbox(false); setInfo(tr('{place} is awake!', { place: placeName }), tr('{n} battles, all the way to {venue}. The whole place is singing again.', { n: fights, venue }), [[tr('Into {place}', { place: placeName }), () => UI.go('roads', { captured: id }), 'gold']]); }, 2900);
    };
    const endIntro = () => { letterbox(false); hud.style.opacity = ''; hpRow.style.opacity = ''; dots.style.opacity = ''; setInfo(tr('Waking {place}', { place: placeName }), tr('{n} battles through town to {venue}. Health carries over: only a tenth comes back after each one.', { n: fights, venue })); };

    // ---------- coming in ----------
    dots.querySelectorAll('i').forEach((d, j) => d.classList.toggle('done', j < room));
    if (mode === 'intro') {
      letterbox(true); hud.style.opacity = '0'; hpRow.style.opacity = '0'; dots.style.opacity = '0'; Au.sfx('cue');
      setTimeout(() => titleCard(tr('Wake up {place}', { place: placeName }), tr('{n} battles to {venue}', { n: fights, venue }), 'intro', 2200), 500);
      cv.addEventListener('click', () => { if (mode === 'intro') introT = 3.2; });
    } else if (!pr.res) setInfo(tr('Waking {place}', { place: placeName }), tr('The band plays on.'));
    if (pr.res) {
      const out = pr.res; waiting = true; info.hidden = true;
      if (!out.win) {
        setTimeout(() => UI.modal(txt('disp big center', tr('Too much noise')), txt('center dim', tr('Your band falls back to {venue}. Rest up, get stronger, and come back to the edge of town.', { venue: tr(Rd.place(out.back).venue || Rd.place(out.back).n) })),
          key(tr('Fall back'), () => { UI.closeModal(); const t = Rd.poiT(out.back); S.pos = { q: t.q, r: t.r }; Rd.save(); UI.go('roads', {}); }, 'go wide big')), 80);
      } else {
        // the room just won: the band still stands there; the next room is announced only after it walks on
        const i = out.siegeRoom - 1; room = out.siegeWon ? last : i; bandX = goal = roomX(i) - LEAD; camX = null; lit[i] = 0; shown = -1;
        const next = out.siegeWon ? victory : () => { tweenHp(out.hpAfter, '+10%', () => { light(i); Au.sfx('good'); setTimeout(advance, 600); }); };
        setTimeout(() => RU.result(out, () => { UI.closeModal(); next(); }), 80);
      }
    }
    raf = requestAnimationFrame(loop);
    const onR = () => fit(); window.addEventListener('resize', onR);
    return { leave: () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onR); } };
  };
})(window.H);
