/* Hushsong Roads (preview) — a siege: the band fights its way into a place, battle by battle, to the keeper in the keep.
   Health carries over (a tenth comes back after each fight, a well heals more), and taking the keep is the big moment:
   the colour floods back from the keep outwards, the Din banners turn into the band's own, and the place is yours. */
(function (H) {
  'use strict';
  const UI = H.UI, A = H.Art, Au = H.Audio, el = UI.el, add = UI.add, box = UI.box, txt = UI.txt, key = UI.key, tr = (s, v) => H.T(s, v);
  const R = H.ROADS, Rd = H.Roads, RU = UI.Roads, W = H.RW;
  const ROOM = 170, LEAD = 78;
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const ROOF = { marsh: '#c8563a', works: '#7a3e34', dunes: '#e0a04e', ridge: '#5a6aa0' };
  const FLAGS = ['#ff6aa0', '#2ecb6e', '#4aa8f0', '#ffc928', '#ff9234'];

  UI.screens.roadssiege = (root, pr) => {
    if (!Rd.S) Rd.load(); const S = Rd.S;
    let fresh = false;
    if (pr.id && (!S.siege || S.siege.id !== pr.id)) { Rd.siegeStart(pr.id); fresh = true; }
    if (!S.siege && !(pr.res && pr.res.siegeWon)) return UI.go('roads', {});
    const id = S.siege ? S.siege.id : pr.res.siegeWon, P = Rd.place(id), reg = P.reg, pal = W.REG[reg].pal, rooms = Rd.siegeRooms(id), last = rooms.length - 1;
    root.classList.add('rd-siege'); UI.music('camp', R.REGIONS[reg].bg);
    const placeName = tr(P.n);

    // ---------- the page: canvas, top bar, health, room dots, the card at the bottom ----------
    const cv = el('canvas', 'rd-ccv'), hud = el('div', 'rd-top'), info = el('div', 'rd-card'), hpRow = el('div', 'rd-sghp'), fx = el('div', 'rd-sgfx');
    add(hud, key(tr('‹ Leave'), () => UI.confirm(tr('Give up the siege?'), tr('The band walks out. Next time the siege starts again at the gate.'), tr('Give up'), () => { Rd.siegeLeave(); UI.go('roads', {}); }, 'coral'), 'soft sm backk'), el('div', 'disp grow', tr('Siege of {place}', { place: placeName })));
    const dots = el('div', 'rd-rooms'); rooms.forEach((rm) => dots.appendChild(el('i', rm.t === 'heal' ? 'heal' : rm.t === 'keeper' ? 'keep' : '')));
    add(root, cv, fx, hud, hpRow, dots, info);
    const x = cv.getContext('2d'); const Wu = UI.W, Hu = UI.Hh; let k = 1;
    const fit = () => { const r = root.getBoundingClientRect(); k = Math.min(3, window.devicePixelRatio || 1) * (r.width / Wu); cv.width = Math.round(Wu * k); cv.height = Math.round(Hu * k); };
    fit();

    // ---------- state ----------
    const at = () => (S.siege ? S.siege.room : rooms.length);
    let room = at(), bandX = room * ROOM + ROOM - LEAD - (fresh ? 60 : 0), goal = room * ROOM + ROOM - LEAD, waiting = false, shown = -1, t0 = performance.now(), raf = 0, T = 0;
    let camX = null, shake = 0, song = 0, wipe = -1, mode = fresh ? 'intro' : 'walk', introT = 0, keeperT = -1;
    const gateUp = {}, spawnT = {}, healT = {}, parts = [], hpShown = {};
    const floorY = Hu * 0.7, roomX = (i) => (i + 1) * ROOM;
    const band = () => Rd.bandPets().filter(Boolean);
    for (const p of band()) hpShown[p.id] = Rd.siegeHp(p);
    if (pr.res && pr.res.hpBefore) for (const p of band()) hpShown[p.id] = pr.res.hpBefore[p.id] != null ? pr.res.hpBefore[p.id] : hpShown[p.id];
    for (let i = 0; i < room; i++) gateUp[i] = 1;

    // ---------- health bars ----------
    const hpEls = {};
    const drawHp = () => {
      hpRow.innerHTML = '';
      for (const p of band()) { const v = hpShown[p.id] || 0, row = el('div', 'rd-sgp' + (v <= 0 ? ' down' : '')), bar = el('div', 'rd-sgbar'), fill = el('i'); fill.style.width = Math.round(v * 100) + '%'; fill.className = v < 0.3 ? 'low' : v < 0.6 ? 'mid' : ''; bar.appendChild(fill);
        add(row, UI.sp(p.form, 0.42, { anim: false }), add(el('div', 'grow'), bar, el('span', 'small', v <= 0 ? tr('Down') : Math.round(v * 100) + '%'))); hpRow.appendChild(row); hpEls[p.id] = { fill, row }; }
    };
    const tweenHp = (to, label, done) => {
      const from = Object.assign({}, hpShown), s0 = performance.now();
      for (const p of band()) if (to[p.id] > (from[p.id] || 0) + 0.001 && hpEls[p.id]) { const pop = el('span', 'rd-sgpop', label); hpEls[p.id].row.appendChild(pop); setTimeout(() => pop.remove(), 1400); }
      const step = () => { const q = ease((performance.now() - s0) / 900); for (const p of band()) hpShown[p.id] = (from[p.id] || 0) + ((to[p.id] != null ? to[p.id] : from[p.id] || 0) - (from[p.id] || 0)) * q; drawHp(); if (q < 1) requestAnimationFrame(step); else if (done) done(); };
      requestAnimationFrame(step);
    };
    drawHp();

    // ---------- drawing ----------
    const sprC = new Map();
    const spr = (key0, X, Y, size, flip, alpha) => { const px = Math.round(size * k * 1.2), ck = key0 + px; let c = sprC.get(ck); if (!c) { c = A.sprite(key0, '', px); sprC.set(ck, c); } x.save(); x.globalAlpha = alpha == null ? 1 : alpha; x.translate(X, Y); if (flip) x.scale(-1, 1); x.drawImage(c, -size / 2, -size * 0.85, size, size); x.restore(); };
    const wall = (X, w, top, col) => { x.fillStyle = col; x.fillRect(X, top, w, floorY - top); for (let m = X; m < X + w - 4; m += 12) x.fillRect(m, top - 7, 7, 7); x.strokeStyle = 'rgba(43,33,64,.35)'; x.lineWidth = 1; for (let y = top + 9; y < floorY; y += 9) { x.beginPath(); x.moveTo(X, y); x.lineTo(X + w, y); x.stroke(); } };
    const tower = (X, w, top, col, roof) => { x.fillStyle = col; x.fillRect(X, top, w, floorY - top); x.fillStyle = roof; x.beginPath(); if (reg === 'dunes') { x.ellipse(X + w / 2, top, w * 0.55, w * 0.5, 0, Math.PI, 0); } else { x.moveTo(X - 5, top); x.lineTo(X + w / 2, top - w * 0.9); x.lineTo(X + w + 5, top); } x.fill(); x.strokeStyle = '#2b2140'; x.lineWidth = 1.5; x.stroke(); x.strokeRect(X, top, w, floorY - top); x.fillStyle = '#2b2140'; x.fillRect(X + w / 2 - 3, top + 14, 6, 10); };
    const banner = (X, Y, i, cap) => { const wv = Math.sin(T * 3 + i) * 3; x.strokeStyle = '#2b2140'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X, Y); x.lineTo(X, Y - 34); x.stroke();
      x.fillStyle = cap ? FLAGS[i % FLAGS.length] : '#55486e'; x.beginPath(); x.moveTo(X, Y - 34); x.quadraticCurveTo(X + 10, Y - 34 + wv, X + 20, Y - 32); x.lineTo(X + 20 + wv * 0.4, Y - 18); x.quadraticCurveTo(X + 10, Y - 20 - wv, X, Y - 18); x.fill(); x.stroke();
      if (!cap) { x.strokeStyle = '#9a8cc0'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(X + 4, Y - 26); for (let j = 0; j < 4; j++) x.lineTo(X + 6 + j * 3.5, Y - 26 + (j % 2 ? -4 : 4)); x.stroke(); } else { x.fillStyle = '#fff'; x.font = 'bold 10px sans-serif'; x.fillText('♪', X + 7, Y - 22); } };
    const world = (cam) => {
      const par = (f) => -cam * f, mist = W.REG[reg].mist || '#eef2f6';
      const g = x.createLinearGradient(0, 0, 0, floorY); g.addColorStop(0, '#9fd0ee'); g.addColorStop(0.7, mist); g.addColorStop(1, mist); x.fillStyle = g; x.fillRect(0, 0, Wu, Hu);
      // sun and slow clouds
      x.fillStyle = 'rgba(255,240,190,.9)'; x.beginPath(); x.arc(Wu * 0.78 + par(0.03), floorY * 0.22, 22, 0, 6.29); x.fill();
      x.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 5; i++) { const X = ((i * 150 + par(0.08) + T * 6) % 750 + 750) % 750 - 100, Y = floorY * (0.12 + (i % 3) * 0.1); x.beginPath(); x.ellipse(X, Y, 34, 10, 0, 0, 6.29); x.ellipse(X + 20, Y - 6, 20, 10, 0, 0, 6.29); x.fill(); }
      // two rows of hills
      for (const [f, col, amp, base] of [[0.15, pal.hill, 26, floorY - 70], [0.3, pal.forest, 18, floorY - 40]]) { x.fillStyle = col; x.globalAlpha = 0.75; x.beginPath(); x.moveTo(0, floorY); for (let X = 0; X <= Wu + 10; X += 10) x.lineTo(X, base - Math.sin((X - par(f)) * 0.018) * amp - Math.sin((X - par(f)) * 0.041) * amp * 0.4); x.lineTo(Wu, floorY); x.fill(); x.globalAlpha = 1; }
      // the far curtain wall, and the keep at the end of it
      const fw = par(0.55), keepX = roomX(last) * 0.55 + fw + 40;
      wall(fw + roomX(0) * 0.55 - 40, roomX(last) * 0.55 + 40, floorY - 92, pal.wall);
      tower(keepX - 30, 60, floorY - 150, pal.wall, ROOF[reg]); tower(keepX - 62, 28, floorY - 128, pal.wall, ROOF[reg]); tower(keepX + 34, 28, floorY - 128, pal.wall, ROOF[reg]);
      for (let i = 0; i < 6; i++) banner(fw + roomX(0) * 0.55 + i * ((roomX(last) * 0.55) / 5), floorY - 92, i, song > 0.5);
      banner(keepX, floorY - 150 - 50, 7, song > 0.5);
      // ground and the road in
      x.fillStyle = pal.low; x.fillRect(0, floorY, Wu, Hu - floorY); x.fillStyle = 'rgba(0,0,0,.06)'; x.fillRect(0, floorY, Wu, 6);
      x.fillStyle = '#e9d6a6'; x.fillRect(0, floorY + 16, Wu, 22); x.fillStyle = 'rgba(43,33,64,.12)'; for (let i = 0; i < 14; i++) { const X = ((i * 41 + par(1)) % 574 + 574) % 574 - 30; x.beginPath(); x.ellipse(X, floorY + 27 + (i % 2) * 5, 8, 3, 0, 0, 6.29); x.fill(); }
      x.strokeStyle = '#2b2140'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, floorY); x.lineTo(Wu, floorY); x.stroke();
      // each room: a gatehouse, a yard, a well, a tower, the keep door
      rooms.forEach((rm, i) => {
        const X = roomX(i) - cam; if (X < -140 || X > Wu + 140) return;
        if (rm.at === 'gate') { tower(X + 18, 30, floorY - 120, pal.wall, ROOF[reg]); tower(X + 74, 30, floorY - 120, pal.wall, ROOF[reg]); wall(X + 48, 26, floorY - 96, pal.wall); x.fillStyle = '#2b2140'; x.beginPath(); x.moveTo(X + 48, floorY); x.lineTo(X + 48, floorY - 50); x.quadraticCurveTo(X + 61, floorY - 66, X + 74, floorY - 50); x.lineTo(X + 74, floorY); x.fill();
          const up = ease(gateUp[i] || 0) * 52; x.strokeStyle = '#8a8a9a'; x.lineWidth = 2; x.save(); x.beginPath(); x.rect(X + 48, floorY - 66, 26, 66); x.clip(); for (let gx = X + 51; gx < X + 74; gx += 6) { x.beginPath(); x.moveTo(gx, floorY - 66 - up); x.lineTo(gx, floorY - up); x.stroke(); } for (let gy = floorY - 60 - up; gy < floorY - up; gy += 8) { x.beginPath(); x.moveTo(X + 48, gy); x.lineTo(X + 74, gy); x.stroke(); } x.restore(); }
        if (rm.at === 'yard') { for (const [dx, h] of [[-10, 14], [4, 18], [70, 14]]) { x.fillStyle = '#a8724a'; x.fillRect(X + dx, floorY - h, 14, h); x.strokeStyle = '#2b2140'; x.lineWidth = 1.2; x.strokeRect(X + dx, floorY - h, 14, h); } x.fillStyle = '#55486e'; x.fillRect(X + 92, floorY - 60, 3, 60); banner(X + 93, floorY - 26, 3, song > 0.5); }
        if (rm.t === 'heal') { const gl = healT[i] != null ? Math.max(0, 1 - (T - healT[i]) / 2) : 0.25 + 0.15 * Math.sin(T * 2.5); x.fillStyle = `rgba(120,230,255,${0.25 + gl * 0.5})`; x.beginPath(); x.arc(X + 40, floorY - 14, 30 + gl * 26, 0, 6.29); x.fill();
          x.fillStyle = '#b8b4a0'; x.fillRect(X + 22, floorY - 18, 36, 18); x.strokeStyle = '#2b2140'; x.lineWidth = 1.5; x.strokeRect(X + 22, floorY - 18, 36, 18); x.fillStyle = '#5ccfe0'; x.beginPath(); x.ellipse(X + 40, floorY - 18, 16, 4, 0, 0, 6.29); x.fill();
          x.fillStyle = '#7a5236'; x.fillRect(X + 20, floorY - 48, 3, 30); x.fillRect(X + 57, floorY - 48, 3, 30); x.fillStyle = ROOF[reg]; x.beginPath(); x.moveTo(X + 14, floorY - 46); x.lineTo(X + 40, floorY - 62); x.lineTo(X + 66, floorY - 46); x.fill(); x.stroke(); }
        if (rm.at === 'tower') { tower(X + 50, 44, floorY - 150, pal.wall, ROOF[reg]); banner(X + 72, floorY - 150 - 40, 5, song > 0.5); }
        if (rm.t === 'keeper') { wall(X + 20, 130, floorY - 130, pal.wall); tower(X + 6, 30, floorY - 168, pal.wall, ROOF[reg]); tower(X + 140, 30, floorY - 168, pal.wall, ROOF[reg]);
          x.fillStyle = '#5a3a2a'; x.beginPath(); x.moveTo(X + 60, floorY); x.lineTo(X + 60, floorY - 56); x.quadraticCurveTo(X + 85, floorY - 82, X + 110, floorY - 56); x.lineTo(X + 110, floorY); x.fill(); x.strokeStyle = '#2b2140'; x.lineWidth = 2; x.stroke();
          banner(X + 40, floorY - 130, 1, song > 0.5); banner(X + 128, floorY - 130, 2, song > 0.5); }
      });
      // Din waiting in the next fight: they drop in when the band comes close
      const i = room, rm = rooms[i];
      if (rm && rm.t !== 'heal') { const X = roomX(i) - cam + 36; const st = spawnT[i]; if (st != null) rm.din.forEach((d, j) => { const tt = Math.min(1, (T - st - j * 0.15) / 0.45); if (tt <= 0) return; const big = rm.t === 'keeper' && j === 0, drop = (1 - ease(tt)) * -160, bob = Math.sin(T * 3 + j) * 2;
        spr(d, X + (big ? 46 : j * 28), floorY + 4 + drop + bob + (j % 2) * 5, big ? 78 * (keeperT >= 0 ? 1 + 0.25 * Math.max(0, 1 - (T - keeperT) / 1.2) : 1) : 44, true); }); }
      // the band, walking right
      const walking = bandX < goal - 0.5;
      band().forEach((p, j) => { const v = hpShown[p.id] || 0; spr(p.form, bandX - cam - j * 28, floorY + 4 - (walking && v > 0 ? Math.abs(Math.sin(T * 11 + j)) * 4 : 0), 44, false, v > 0 ? 1 : 0.35); });
      // torches in the foreground
      for (let j = -1; j < 5; j++) { const X = ((j * 150 + par(1.3)) % 750 + 750) % 750 - 60, fl = 4 + Math.sin(T * 9 + j * 3) * 1.6; x.fillStyle = '#7a5236'; x.fillRect(X, floorY + 30, 4, 26); x.fillStyle = '#ff9234'; x.beginPath(); x.ellipse(X + 2, floorY + 27 - fl / 2, 3.2, fl, 0, 0, 6.29); x.fill(); x.fillStyle = 'rgba(255,170,60,.14)'; x.beginPath(); x.arc(X + 2, floorY + 25, 20, 0, 6.29); x.fill(); }
    };
    const draw = () => {
      const target = bandX - Wu * (rooms[room] && rooms[room].t === 'keeper' ? 0.3 : 0.36); if (camX == null) camX = target;
      let cam = camX;
      if (mode === 'intro') { const q = ease(Math.min(1, introT / 3.4)); const from = roomX(last) - Wu * 0.35; cam = from + (target - from) * q; }
      else { camX += (target - camX) * 0.12; cam = camX; }
      const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
      x.setTransform(k, 0, 0, k, sx * k, sy * k);
      // a silent place is grey; when the keep falls, colour floods out from it
      const grey = 0.72 * (1 - song);
      if (wipe < 0) { x.filter = grey > 0.01 ? `grayscale(${grey})` : 'none'; world(cam); x.filter = 'none'; }
      else { x.filter = 'grayscale(0.72)'; world(cam); x.filter = 'none'; x.save(); x.beginPath(); x.arc(roomX(last) - cam + 85, floorY - 60, wipe, 0, 6.29); x.clip(); world(cam); x.restore(); }
      // particles: dust, sparkles, notes
      for (const p of parts) { const q = p.life / p.max; x.globalAlpha = 1 - q; if (p.k === 'note') { x.fillStyle = p.col; x.font = 'bold 16px sans-serif'; x.fillText('♪', p.x - cam, p.y); } else { x.fillStyle = p.col; x.beginPath(); x.arc(p.x - cam, p.y, p.r * (p.k === 'dust' ? 1 + q : 1 - q * 0.5), 0, 6.29); x.fill(); } }
      x.globalAlpha = 1;
    };
    const burst = (wx, wy, n, kind, cols) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, sp = kind === 'dust' ? 20 + Math.random() * 40 : 30 + Math.random() * 70; parts.push({ k: kind, x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'note' ? 50 : 20), r: kind === 'dust' ? 5 + Math.random() * 6 : 2 + Math.random() * 2, life: 0, max: 0.8 + Math.random() * 0.8, col: cols[i % cols.length] }); } };
    const loop = (now) => {
      const dt = Math.min(0.05, (now - t0) / 1000); t0 = now; T += dt;
      if (mode === 'intro') { introT += dt; if (introT > 3.6) { mode = 'walk'; endIntro(); } }
      else if (mode === 'walk') { if (bandX < goal) bandX = Math.min(goal, bandX + dt * 75); else if (!waiting) arrive(); }
      shake = Math.max(0, shake - dt * 18);
      for (const p of parts) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.k === 'note' ? -10 : 60) * dt; }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life > parts[i].max) parts.splice(i, 1);
      draw(); raf = requestAnimationFrame(loop);
    };

    // ---------- overlays: letterbox, title cards, the big stamp ----------
    const letterbox = (on) => root.classList.toggle('rd-lbox', on);
    const titleCard = (big, small, cls, ms) => { const c = add(el('div', 'rd-sgtitle ' + (cls || '')), el('div', 'disp', big), small ? el('div', 'small', small) : null); fx.appendChild(c); setTimeout(() => c.classList.add('out'), ms || 2200); setTimeout(() => c.remove(), (ms || 2200) + 600); return c; };

    // ---------- the card at the bottom ----------
    const setInfo = (title, hint, acts) => { info.innerHTML = ''; info.hidden = false; add(info, el('div', 'rd-ct', title), hint ? el('div', 'rd-ch', hint) : null); if (acts) info.appendChild(add(el('div', 'rd-ca'), ...acts.map(([l, f, c]) => key(l, f, c || 'go')))); };
    const fight = () => { if (!Rd.siegeAlive()) return; Rd.fightSiege(); UI.flashOut(() => UI.go('battle', { roads: 1 })); };
    const advance = () => { room = at(); dots.querySelectorAll('i').forEach((d, j) => d.classList.toggle('done', j < room)); goal = room >= rooms.length ? roomX(last) + 40 : roomX(room) - LEAD; waiting = false; mode = 'walk'; };
    const arrive = () => {
      waiting = true; if (shown === room) return; shown = room;
      const rm = rooms[room]; if (!rm) return;
      if (rm.t === 'heal') return setInfo(tr('A well in the yard'), tr('Cool water. Every pet gets back {p} of its health, and a pet that fell gets back up.', { p: Math.round(rm.amt * 100) + '%' }), [[tr('Drink'), heal, 'gold']]);
      spawnT[room] = T; Au.sfx('cue'); setTimeout(() => { shake = Math.max(shake, 4); }, 450);
      const names = H.T.list(rm.din.map((d) => H.DIN[d].n)), left = rooms.slice(room).filter((r) => r.t !== 'heal').length;
      if (rm.t === 'keeper') return keeperIntro();
      setInfo(names, tr('{where} · level {n} · {left} battles to the keep', { where: tr(rm.at === 'gate' ? 'The gate' : rm.at === 'yard' ? 'The yard' : 'The tower'), n: rm.lv, left }), [[tr('Fight'), fight, 'coral']]);
    };
    const heal = () => {
      info.innerHTML = ''; info.hidden = true; const i = room, r = Rd.siegeHeal(); healT[i] = T; Au.sfx('heal');
      for (const p of band()) burst(bandX, floorY - 30, 6, 'note', ['#2ecb6e', '#4aa8f0', '#ffffff']);
      const to = {}; for (const p of band()) to[p.id] = r[p.id] ? r[p.id][1] : hpShown[p.id];
      tweenHp(to, '+' + Math.round(rooms[i].amt * 100) + '%', () => setTimeout(advance, 400));
    };
    // the keeper: the light drops, it swells up, its name comes in big
    const keeperIntro = () => {
      const rm = rooms[room], kd = H.DIN[rm.din[0]]; letterbox(true); root.classList.add('rd-dark'); keeperT = T; Au.sfx('boss'); shake = 10;
      setTimeout(() => { titleCard(tr('Loud {din}', { din: kd.n }), tr('Keeper of {place} · level {n}', { place: placeName, n: rm.lv }), 'boss', 2000); }, 500);
      setTimeout(() => { letterbox(false); root.classList.remove('rd-dark'); setInfo(tr('The keep'), tr('Win this and {place} is yours. Your band has what health it has left.', { place: placeName }), [[tr('Storm the keep'), fight, 'coral']]); }, 2700);
    };
    // the band takes the keep: the colour comes back from the keep, the banners turn, confetti, the stamp
    const victory = () => {
      mode = 'end'; info.innerHTML = ''; info.hidden = true; hud.style.opacity = '0'; hpRow.style.opacity = '0'; dots.style.opacity = '0';
      letterbox(true); Au.sfx('win'); shake = 12;
      const keepWX = roomX(last) + 85; burst(keepWX, floorY - 60, 24, 'dust', ['#d9d2ea', '#ffffff']);
      const s0 = performance.now();
      const grow = () => { const q = (performance.now() - s0) / 1600; wipe = ease(Math.min(1, q)) * Wu * 1.8; if (q > 0.35 && song < 1) song = Math.min(1, (q - 0.35) * 2.2); if (q < 1.2) requestAnimationFrame(grow); else { wipe = -1; song = 1; } };
      requestAnimationFrame(grow);
      setTimeout(() => { for (let j = 0; j < 4; j++) setTimeout(() => { burst(keepWX - 120 + j * 70, floorY - 100 - (j % 2) * 40, 14, 'note', FLAGS); Au.sfx('good'); }, j * 260); }, 700);
      setTimeout(() => { UI.confetti(60); const st = add(el('div', 'rd-sgstamp'), el('div', 'disp', tr('Taken!')), el('div', 'small', tr('{place} is yours', { place: placeName }))); fx.appendChild(st); Au.sfx('stamp'); shake = 6; }, 1500);
      setTimeout(() => { letterbox(false); setInfo(tr('{place} is yours!', { place: placeName }), tr('{n} battles, all the way to the keep. The whole place is waking up.', { n: rooms.filter((r) => r.t !== 'heal').length }), [[tr('Into {place}', { place: placeName }), () => UI.go('roads', { captured: id }), 'gold']]); }, 3200);
    };
    const endIntro = () => { letterbox(false); hud.style.opacity = ''; hpRow.style.opacity = ''; dots.style.opacity = ''; setInfo(tr('Siege of {place}', { place: placeName }), tr('{n} battles to the keep. Health carries over: only a tenth comes back after each fight.', { n: rooms.filter((r) => r.t !== 'heal').length })); };

    // ---------- coming in ----------
    if (mode === 'intro') {
      letterbox(true); hud.style.opacity = '0'; hpRow.style.opacity = '0'; dots.style.opacity = '0'; Au.sfx('boss');
      setTimeout(() => titleCard(tr('The Siege of {place}', { place: placeName }), tr('{n} battles to the keep', { n: rooms.filter((r) => r.t !== 'heal').length }), 'intro', 2400), 600);
      cv.addEventListener('click', () => { if (mode === 'intro') introT = 3.6; });
    } else setInfo(tr('Siege of {place}', { place: placeName }), tr('The band marches on.'));
    dots.querySelectorAll('i').forEach((d, j) => d.classList.toggle('done', j < room));
    if (pr.res) {
      const out = pr.res; shown = room; waiting = true; mode = 'walk';
      if (!out.win) {
        setTimeout(() => UI.modal(txt('disp big center', tr('The siege is broken')), txt('center dim', tr('Your band falls back to {venue}. Heal up, get stronger, and march in again from the gate.', { venue: tr(Rd.place(out.back).venue || Rd.place(out.back).n) })),
          key(tr('Fall back'), () => { UI.closeModal(); const t = Rd.poiT(out.back); S.pos = { q: t.q, r: t.r }; Rd.save(); UI.go('roads', {}); }, 'go wide big')), 80);
      } else {
        // the result, then the health left (plus the tenth), then the gate goes up and the band moves on
        const done = out.siegeWon ? victory : () => { UI.closeModal(); info.hidden = true; const i = out.siegeRoom - 1; tweenHp(out.hpAfter, '+10%', () => { gateUp[i] = 0; const s0 = performance.now(); const lift = () => { gateUp[i] = Math.min(1, (performance.now() - s0) / 900); if (gateUp[i] < 1) requestAnimationFrame(lift); }; lift(); shake = 5; burst(roomX(i) + 60, floorY - 20, 10, 'dust', ['#d9d2ea', '#c9c0d8']); Au.sfx('crack'); setTimeout(advance, 700); }); };
        bandX = roomX(out.siegeRoom - 1) - LEAD; goal = bandX; camX = null; room = out.siegeRoom;
        if (out.siegeWon) { room = rooms.length; for (let i = 0; i < rooms.length; i++) gateUp[i] = 1; }
        else room = out.siegeRoom - 1;
        setTimeout(() => RU.result(out, () => { UI.closeModal(); room = out.siegeWon ? rooms.length : out.siegeRoom - 1; done(); }), 80);
      }
    }
    raf = requestAnimationFrame(loop);
    const onR = () => fit(); window.addEventListener('resize', onR);
    return { leave: () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onR); } };
  };
})(window.H);
