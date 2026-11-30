/* Hushsong Roads (preview) — the story player, the Records screen and the side-scrolling Drowned Chapel. */
(function (H) {
  'use strict';
  const UI = H.UI, A = H.Art, Au = H.Audio, el = UI.el, add = UI.add, box = UI.box, txt = UI.txt, key = UI.key, tr = (s, v) => H.T(s, v);
  const R = H.ROADS, Rd = H.Roads, RU = UI.Roads;

  /* ---------- the story player: a backdrop, a cast that moves, and a line under it ---------- */
  UI.screens.roadsstory = (root, pr) => {
    if (!Rd.S) Rd.load();
    const scene = R.SCENES[pr.scene] || R.SCENES.prologue, P = pr.place ? Rd.place(pr.place) : null;
    root.classList.add('rd-story'); UI.music(pr.scene === 'prologue' ? 'silent' : 'camp', pr.scene === 'chapel' ? 'caves' : 'fen');
    const stage = el('div', 'rd-stage'), cast = el('div', 'rd-cast'), panel = el('div', 'rd-line'), who = el('div', 'rd-who'), line = el('div', 'rd-say'), next = key(tr('Next'), () => go(i + 1), 'go wide');
    add(panel, who, line, next); add(root, stage, cast, panel);
    const skip = key(tr('Skip'), () => finish(), 'soft sm rd-skip'); if (pr.scene !== 'prologue' || Rd.S.pets.length) root.appendChild(skip);
    let i = -1, bgKey = '', typer = 0;
    const expand = (k) => { const band = Rd.bandPets().filter(Boolean).map((p) => p.form); return k === '$band' ? (band.length ? band : ['hum']) : k === '$starter' || k === '$lead' ? [band[0] || 'hum'] : [k]; };
    const say = (s) => { clearInterval(typer); line.textContent = ''; let k = 0; typer = setInterval(() => { k += 2; line.textContent = s.slice(0, k); if (k >= s.length) clearInterval(typer); }, window.__hsSpeed ? 1 : 22); };
    const go = (k) => {
      if (k >= scene.length) return finish();
      i = k; const b0 = scene[k], b = b0.bg === '$reg' ? Object.assign({}, b0, { bg: R.REGIONS[P ? P.reg : 'marsh'].bg }) : b0;
      // the backdrop: a new one fades in over the old (a ripple of colour when the music comes back)
      const bk = b.bg + '|' + b.mode;
      if (bk !== bgKey) { if (!bgKey && b.ripple) { const g0 = UI.bgEl(b.bg, UI.W, UI.Hh, 0.5, 'grey'); g0.classList.add('rd-bg'); stage.appendChild(g0); } const c = UI.bgEl(b.bg, UI.W, UI.Hh, 0.5, b.mode); c.classList.add('rd-bg'); if (b.ripple || (bgKey && b.mode !== 'grey')) c.classList.add('ripple'); stage.appendChild(c); bgKey = bk; const old = stage.querySelectorAll('.rd-bg'); if (old.length > 3) old[0].remove(); }
      cast.innerHTML = '';
      for (const [k0, x, act] of b.cast) {
        const keys = expand(k0);
        keys.forEach((kk, j) => { const big = kk === 'shell' ? 1.5 : H.DIN[kk] && H.DIN[kk].boss ? 1.6 : 1.5, s = UI.sp(kk, big, { anim: false }), wrap = add(el('div', 'rd-actor act-' + act), s); wrap.style.left = (x + (j - (keys.length - 1) / 2) * 0.24) * 100 + '%'; wrap.style.animationDelay = j * 0.12 + 's'; cast.appendChild(wrap); });
      }
      if (b.ripple) { Au.sfx('level'); UI.confetti(24); }
      if (b.cast.some((c) => c[2] === 'crack')) setTimeout(() => Au.sfx('crack'), 500);
      who.textContent = b.who ? tr(b.who) : ''; who.hidden = !b.who;
      let s = b.line; if (P && s === '$story0') s = P.story[0]; if (P && s === '$story1') s = P.story[1];
      line.classList.toggle('head', !!P && b.line === '$story0');
      say(tr(s));
      next.hidden = !!b.pick; if (b.pick) setTimeout(picker, 1400);
    };
    const finish = () => { clearInterval(typer); if (pr.scene === 'prologue' && !Rd.S.pets.length) return picker(); UI.go('roads', {}); };
    // choosing a starter: four cards, one per class
    const picker = () => {
      let sel = null; const grid = el('div', 'rd-pick'), ok = key(tr('Choose'), () => { if (!sel) return; Rd.chooseStarter(sel); UI.closeModal(); Au.sfx('evolve'); go(i + 1); }, 'go wide big'); ok.disabled = true;
      for (const [sp, role] of R.STARTERS) {
        const c = el('button', 'rd-pc'); c.type = 'button';
        add(c, UI.sp(sp, 1, { anim: false }), el('b', '', H.FORMS[sp].n), UI.roleChip(role), el('div', 'small dim', H.SPECIES[sp].lore.split('. ')[0] + '.'));
        c.addEventListener('click', () => { sel = sp; grid.querySelectorAll('.rd-pc').forEach((x) => x.classList.toggle('on', x === c)); ok.disabled = false; ok.textContent = tr('Choose {pet}', { pet: H.FORMS[sp].n }); Au.sfx('tap'); });
        grid.appendChild(c);
      }
      UI.modal(txt('disp center', tr('Who is in the shell?')), txt('dim small center', tr('One pet for each class. The rest you will meet on the road.')), grid, ok);
      UI.cur.modalBack = () => {};
    };
    go(0);
    return { leave: () => clearInterval(typer) };
  };

  /* ---------- the Score (the tech tree): three branches, two paths in each, four steps down ---------- */
  UI.screens.roadstech = (root, pr) => {
    if (!Rd.S) Rd.load(); const S = Rd.S; let br = pr.br || 'band'; UI.music('camp', R.REGIONS[Rd.hereReg()].bg);
    const can = (b) => R.TECH.some((t) => t.br === b && Rd.canTech(t));
    const sheet = (t) => {
      const has = Rd.has(t.id), open = Rd.techOpen(t), reqs = (t.req || []).map((id) => tr(Rd.tech(id).n));
      const b = key(has ? tr('Learned') : (t.cost === 1 ? tr('Learn · 1 point') : tr('Learn · {n} points', { n: t.cost })), () => { if (!Rd.learn(t)) return; Au.sfx('stamp'); UI.closeModal(); draw(t.id); }, has ? 'soft wide' : 'gold wide big'); b.disabled = has || !Rd.canTech(t);
      UI.modal(txt('label', tr(R.BRANCHES.find((x) => x.id === t.br).n)), txt('disp big', tr(t.n)), txt('', tr(t.d)),
        !has && !open ? txt('small bad', tr('Needs {list} first.', { list: H.T.list(reqs) })) : !has && Rd.points() < t.cost ? txt('small dim', tr('You have {n} of {m} points. Every player level gives one more.', { n: Rd.points(), m: t.cost })) : null,
        b, key(tr('Close'), UI.closeModal, 'soft wide'));
    };
    const draw = (justLearned) => {
      root.innerHTML = '';
      const bar = el('div', 'bar'); add(bar, txt('disp', tr('The Score')), add(el('span', 'chip rd-pts' + (Rd.points() ? ' on' : '')), UI.icon('ic_star', 0.8), tr('{n} points', { n: Rd.points() }))); root.appendChild(bar);
      const seg = el('div', 'seg'); seg.style.gridTemplateColumns = '1fr 1fr 1fr';
      for (const B of R.BRANCHES) { const b = el('button', B.id === br ? 'on' : '', tr(B.n)); b.type = 'button'; if (can(B.id)) b.appendChild(el('i', 'rd-ttdot')); b.addEventListener('click', () => { if (br === B.id) return; br = B.id; UI.cur.params.br = br; Au.sfx('tap'); draw(); }); seg.appendChild(b); }
      root.appendChild(seg);
      const body = el('div', 'scroll'), pad = el('div', 'pad'), B = R.BRANCHES.find((x) => x.id === br);
      pad.appendChild(txt('small dim center', tr(B.d) + ' · ' + tr('One point every player level. A step needs the one above it.')));
      // two paths side by side, four steps down, a line between each step and the next
      const list = R.TECH.filter((t) => t.br === br), tree = el('div', 'rd-tt');
      for (let tier = 0; tier < 4; tier++) for (let col = 0; col < 2; col++) {
        const row = list.filter((t) => t.tier === tier), t = row[col]; if (!t) { tree.appendChild(el('div')); continue; }
        const has = Rd.has(t.id), ok = Rd.canTech(t), open = Rd.techOpen(t), n = el('button', 'rd-ttn ' + (has ? 'has' : ok ? 'can' : open ? 'open' : 'locked') + (justLearned === t.id ? ' fresh' : '')); n.type = 'button';
        add(n, add(el('div', 'rd-ttic'), UI.icon(has ? 'ic_check' : open ? 'ic_star' : 'ic_lock', 0.85)), add(el('div', 'grow'), el('b', '', tr(t.n)), el('div', 'small', tr(t.d))), el('span', 'rd-ttc', String(t.cost)));
        if (tier < 3) n.classList.add('down');
        n.addEventListener('click', () => { Au.sfx('tap'); sheet(t); }); tree.appendChild(n);
      }
      pad.appendChild(tree); body.appendChild(pad); add(root, body, UI.nav('roadstech'));
    };
    draw();
  };

  /* ---------- records: the quest log and achievements, laid out like the main game's Records ---------- */
  UI.screens.roadsrecords = (root) => {
    if (!Rd.S) Rd.load(); const S = Rd.S; UI.music('camp', R.REGIONS[Rd.hereReg()].bg);
    const order = { ready: 0, open: 1, claimed: 2 };
    const reward = (r) => { const rew = el('div', 'row small rew'); if (r.shells) rew.appendChild(UI.purse('ic_shell', '+' + r.shells, tr('Shells'))); if (r.echo) rew.appendChild(UI.purse('ic_echo', '+' + r.echo, tr('Echoes'))); if (r.notes) rew.appendChild(UI.purse('ic_note', '+' + r.notes, tr('Notes'))); return rew; };
    const claim = (r) => {
      const got = Rd.claimRec(r.id); if (!got) return; Au.sfx('win'); draw();
      UI.modal(box('row center spinin', UI.icon('ic_record', 4)), txt('disp big center', tr(r.n)), txt('center', tr(r.d)), reward(r), key(tr('Great'), () => { UI.closeModal(); if (got.shell) RU.reveal(got.shell); }, 'go wide big'));
    };
    const draw = () => {
      const keep = root.querySelector('.scroll'), top = keep ? keep.scrollTop : 0;
      root.innerHTML = ''; const bar = el('div', 'bar'); add(bar, txt('disp', tr('Records')), ...UI.wallet()); root.appendChild(bar);
      const body = el('div', 'scroll'), pad = el('div', 'pad'); pad.style.paddingTop = '0';
      // the quest log: done ones ticked, the current one open, later ones hidden
      const qs = R.QUESTS.filter((q) => !q.end), done = Math.min(S.quest, qs.length);
      pad.appendChild(box('row between cathd', txt('disp', tr('Quests')), txt('chip', done + ' / ' + qs.length)));
      R.QUESTS.forEach((q, i) => {
        if (i > S.quest) return; const cur = i === S.quest, c = el('div', 'rec ' + (cur ? 'open' : 'claimed'));
        add(c, UI.icon(cur ? 'ic_bang' : 'ic_record', 1.5), add(el('div', 'grow col'), el('b', 'rn', tr(q.n)), el('div', 'small', tr(q.goal)), cur && !q.end ? el('div', 'small dim', tr(q.talk)) : null), cur ? null : UI.icon('ic_check', 1.2));
        pad.appendChild(c);
      });
      if (S.quest < R.QUESTS.length - 1) pad.appendChild(txt('small dim center', tr('{n} more quests ahead.', { n: R.QUESTS.length - 1 - S.quest })));
      for (const [cat, name] of R.RECORD_CATS) {
        const list = R.RECORDS.filter((r) => r.cat === cat), n = list.filter((r) => S.recs[r.id]).length;
        pad.appendChild(box('row between cathd', txt('disp', tr(name)), txt('chip', n + ' / ' + list.length)));
        list.slice().sort((a, b) => order[Rd.recState(a)] - order[Rd.recState(b)]).forEach((r) => {
          const state = Rd.recState(r), [a, b] = r.prog(S), c = el('div', 'rec ' + state), m = UI.meter(Math.min(1, a / b)); m.classList.add('gold');
          add(c, UI.icon(state === 'open' ? 'ic_recordoff' : 'ic_record', 1.5), add(el('div', 'grow col'), el('b', 'rn', tr(r.n)), el('div', 'small', tr(r.d)), state === 'claimed' || b === 1 ? null : box('row', add(el('div', 'grow'), m), txt('small dim', `${UI.fmt(Math.min(a, b))} / ${UI.fmt(b)}`)), state === 'claimed' ? null : reward(r)));
          if (state === 'ready') c.appendChild(key(tr('Claim'), () => claim(r), 'go sm')); else if (state === 'claimed') c.appendChild(UI.icon('ic_check', 1.2));
          pad.appendChild(c);
        });
      }
      body.appendChild(pad); add(root, body, UI.nav('roadsrecords')); body.scrollTop = top;
    };
    draw();
  };

  /* ---------- the Drowned Chapel: a side-scrolling run ---------- */
  const ROOM = 150, LEAD = 70;   // layout units between rooms, and how far before a room the band stops
  UI.screens.roadschapel = (root, pr) => {
    if (!Rd.S) Rd.load(); const S = Rd.S, C = R.CHAPEL;
    root.classList.add('rd-chapel'); UI.music('camp', 'caves');
    const cv = el('canvas', 'rd-ccv'), hud = el('div', 'rd-top'), info = el('div', 'rd-card');
    add(hud, key(tr('‹ Leave'), () => UI.confirm(tr('Leave the chapel?'), tr('You start from the door next time.'), tr('Leave'), () => { Rd.chapelStart(); UI.go('roads', {}); }), 'soft sm backk'), el('div', 'disp grow', tr(C.n)));
    const dots = el('div', 'rd-rooms'); C.rooms.forEach((rm, k) => dots.appendChild(el('i', k < S.chapel.room ? 'done' : '')));
    add(root, cv, hud, dots, info);
    const x = cv.getContext('2d'); let Wu = UI.W, Hu = UI.Hh, k = 1;
    const fit = () => { const r = root.getBoundingClientRect(); k = Math.min(3, window.devicePixelRatio || 1) * (r.width / Wu); cv.width = Math.round(Wu * k); cv.height = Math.round(Hu * k); };
    fit();
    let room = S.chapel.room, bandX = room * ROOM - LEAD - 40, goal = room * ROOM - LEAD, t0 = performance.now(), raf = 0, waiting = false, shown = -1, opened = {};
    const floorY = Hu * 0.72;
    const spr = (key0, X, Y, size, flip, grey) => { const c = grey ? H.RoadsMap.sprite(key0, true, Math.round(size * k * 1.2)) : A.sprite(key0, '', Math.round(size * k * 1.2)); x.save(); x.translate(X, Y); if (flip) x.scale(-1, 1); x.drawImage(c, -size / 2, -size * 0.85, size, size); x.restore(); };
    const draw = (now) => {
      const cam = bandX - Wu * 0.3; x.setTransform(k, 0, 0, k, 0, 0);
      // stone, far to near, each layer moving at its own speed
      const g = x.createLinearGradient(0, 0, 0, Hu); g.addColorStop(0, '#2b2a48'); g.addColorStop(0.7, '#3d3e66'); g.addColorStop(1, '#262540'); x.fillStyle = g; x.fillRect(0, 0, Wu, Hu);
      const par = (f) => -cam * f;
      const top = Math.max(60, floorY - Hu * 0.62), ah = floorY - 30 - top;
      // the vaulted ceiling and the far wall with its coloured windows
      x.fillStyle = '#25243f'; for (let i = -1; i < 7; i++) { const X = ((i * 90 + par(0.2)) % 630 + 630) % 630 - 90; x.beginPath(); x.moveTo(X, 0); x.quadraticCurveTo(X + 45, top * 0.9, X + 90, 0); x.lineTo(X + 90, 0); x.fill(); }
      for (let i = -1; i < 8; i++) { const X = ((i * 70 + par(0.3)) % 560 + 560) % 560 - 70; x.fillStyle = '#34345a'; x.beginPath(); x.moveTo(X, floorY - 30); x.lineTo(X, top + 40); x.quadraticCurveTo(X + 30, top, X + 60, top + 40); x.lineTo(X + 60, floorY - 30); x.fill();
        x.fillStyle = (i % 3) ? '#5a72b8' : '#b86aa0'; x.globalAlpha = 0.35 + 0.1 * Math.sin(now / 900 + i); x.beginPath(); x.moveTo(X + 14, floorY - 30 - ah * 0.3); x.lineTo(X + 14, top + 52); x.quadraticCurveTo(X + 30, top + 26, X + 46, top + 52); x.lineTo(X + 46, floorY - 30 - ah * 0.3); x.fill(); x.globalAlpha = 1;
        x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1; x.beginPath(); x.moveTo(X + 30, top + 30); x.lineTo(X + 30, floorY - 30 - ah * 0.3); x.stroke(); }
      // light falling through the windows
      x.fillStyle = 'rgba(180,200,255,.06)'; for (let i = 0; i < 4; i++) { const X = ((i * 140 + par(0.3) + 20) % 560 + 560) % 560 - 70; x.beginPath(); x.moveTo(X, top + 40); x.lineTo(X + 40, top + 40); x.lineTo(X + 90, floorY + 20); x.lineTo(X + 20, floorY + 20); x.fill(); }
      for (let i = -1; i < 6; i++) { const X = ((i * 110 + par(0.65)) % 660 + 660) % 660 - 110; x.fillStyle = '#4a4a78'; x.fillRect(X, 0, 22, floorY); x.fillStyle = '#5a5a8a'; x.fillRect(X - 4, top - 6, 30, 10); x.fillRect(X - 4, floorY - 12, 30, 12); x.strokeStyle = '#2b2140'; x.lineWidth = 1.2; x.strokeRect(X, -2, 22, floorY + 2);
        x.strokeStyle = '#7a7aa8'; x.beginPath(); for (let y = 8; y < top - 10; y += 7) { x.moveTo(X + 11, y); x.lineTo(X + 11 + (y % 14 ? 2 : -2), y + 6); } x.stroke(); }
      x.fillStyle = '#5c5a7a'; x.fillRect(0, floorY, Wu, Hu - floorY); x.fillStyle = '#4a7aa8'; x.globalAlpha = 0.55; x.fillRect(0, floorY + 8, Wu, Hu - floorY); x.globalAlpha = 1;
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; for (let i = 0; i < 9; i++) { const X = ((i * 47 + par(1) + now / 40) % 420 + 420) % 420 - 30; x.beginPath(); x.moveTo(X, floorY + 18 + (i % 3) * 9); x.lineTo(X + 14, floorY + 18 + (i % 3) * 9); x.stroke(); }
      x.strokeStyle = '#2b2140'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, floorY); x.lineTo(Wu, floorY); x.stroke();
      // the rooms ahead: Din, chests, a pet, the boss
      C.rooms.forEach((rm, i) => {
        if (i < room) return; const X = i * ROOM - cam, done = i < room; if (X < -60 || X > Wu + 60 || done) return;
        if (rm.t === 'fight') rm.din.forEach((d, j) => spr(d, X + j * 26, floorY + 4 + (j % 2) * 6, 44, true));
        if (rm.t === 'chest') spr(opened[i] ? 'nd_rest' : 'ev_crate', X, floorY + 4, 36);
        if (rm.t === 'boss') { spr(rm.boss, X + 10, floorY + 6, 80, true); rm.adds.forEach((d, j) => spr(d, X - 34 - j * 24, floorY + 4, 40, true)); }
      });
      // candles that flicker in the foreground
      for (let i = -1; i < 5; i++) { const X = ((i * 130 + par(1.25)) % 650 + 650) % 650 - 60, fl = 3 + Math.sin(now / 120 + i * 3) * 1.2; x.fillStyle = '#e8e0c8'; x.fillRect(X, floorY + 26, 5, 16); x.fillStyle = '#ffc928'; x.beginPath(); x.ellipse(X + 2.5, floorY + 24 - fl / 2, 2.4, fl, 0, 0, 6.29); x.fill(); x.fillStyle = 'rgba(255,201,40,.12)'; x.beginPath(); x.arc(X + 2.5, floorY + 22, 18, 0, 6.29); x.fill(); }
      // the band, walking right
      const walking = bandX < goal - 0.5; const band = Rd.bandPets().filter(Boolean);
      band.forEach((p, j) => spr(p.form, bandX - cam - j * 30, floorY + 4 - (walking ? Math.abs(Math.sin(now / 90 + j)) * 4 : 0), 44, false));
    };
    const loop = (now) => {
      const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
      if (bandX < goal) bandX = Math.min(goal, bandX + dt * 70); else if (!waiting) arrive();
      draw(now); raf = requestAnimationFrame(loop);
    };
    const setInfo = (title, hint, acts) => { info.innerHTML = ''; add(info, el('div', 'rd-ct', title), hint ? el('div', 'rd-ch', hint) : null); if (acts) info.appendChild(add(el('div', 'rd-ca'), ...acts.map(([l, f, c]) => key(l, f, c || 'go')))); };
    const fight = () => { Rd.fightRoom(room); UI.flashOut(() => UI.go('battle', { roads: 1 })); };
    const advance = () => { room++; S.chapel.room = room; Rd.save(); dots.querySelectorAll('i').forEach((d, j) => d.classList.toggle('done', j < room)); goal = room * ROOM - LEAD; waiting = false; if (room >= C.rooms.length) goal = room * ROOM; };
    const arrive = () => {
      waiting = true; if (shown === room) return; shown = room;
      if (room >= C.rooms.length) { const out = Rd.chapelDone(); if (out.first) return out.shell ? RU.reveal(out.shell, () => UI.go('roadsstory', { scene: 'chapel' })) : UI.go('roadsstory', { scene: 'chapel' }); UI.toast(tr('Out into the daylight.')); return UI.go('roads', {}); }
      const rm = C.rooms[room];
      if (rm.t === 'fight') setInfo(H.T.list(rm.din.map((d) => H.DIN[d].n)), tr('Din in the dark, level {n}.', { n: rm.lv }) + ' ' + (Rd.owns(C.pet) ? '' : tr('Somewhere down here a {pet} still sings.', { pet: S.book[C.pet] ? H.FORMS[C.pet].n : '???' })), [[tr('Fight'), fight, 'coral']]);
      if (rm.t === 'chest') setInfo(tr('An old chest'), tr('It is wet, but it opens.'), [[tr('Open'), () => { const r = Rd.chapelChest(room); opened[room] = 1; Au.sfx('coin'); UI.modal(UI.sp('ev_crate', 1.3), txt('disp center', tr('Inside')), box('row wrap center', UI.notes(r.notes)), r.item ? UI.itemRow(r.item) : null, key(tr('Take it'), () => { UI.closeModal(); room = S.chapel.room - 1; advance(); }, 'go wide')); }, 'gold']]);
      if (rm.t === 'boss') setInfo(H.DIN[rm.boss].n, tr('The noise at the bottom of the chapel. Level {n}.', { n: rm.lv }), [[tr('Fight'), fight, 'coral']]);
    };
    // back from a battle: the result first, then onwards
    if (pr.res) { const out = pr.res; room = S.chapel.room; bandX = (room - 1) * ROOM - LEAD; goal = bandX; waiting = true; shown = room - 1; setTimeout(() => RU.result(out, () => { UI.closeModal(); goal = room * ROOM - LEAD; waiting = false; shown = -1; if (room >= C.rooms.length) goal = room * ROOM; }), 60); }
    else setInfo(tr(C.n), tr('The band wades in.'));
    raf = requestAnimationFrame(loop);
    const onR = () => fit(); window.addEventListener('resize', onR);
    return { leave: () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onR); } };
  };

  /* ---------- the door into the preview ---------- */
  UI.screens.roadsintro = (root) => {
    if (!Rd.S) Rd.load(); const S = Rd.S; UI.music('camp', 'fen');
    root.classList.add('rd-intro');
    const bg = UI.bgEl('fen', UI.W, UI.Hh, 0.5, 'hush'); bg.classList.add('rd-bg'); root.appendChild(bg);
    const col = el('div', 'rd-introc');
    add(col, el('span', 'tag', tr('Preview')), txt('rd-title', tr('Hushsong Roads')),
      txt('rd-blurb', tr('Take a band across Reed Marsh on a 3D map. Befriend wild pets, free five places from the Din, and face Muffle.')),
      txt('small rd-blurb dim', tr('A fresh start with its own save. Your pets and items stay safe in the main game.')));
    const band = el('div', 'parade'); for (const sp of S.pets.length ? Rd.bandPets().filter(Boolean).map((p) => p.form) : ['thud', 'twang', 'hum', 'howl']) band.appendChild(UI.sp(sp, 1.1)); col.appendChild(band);
    col.appendChild(key(S.started && S.pets.length ? tr('Continue') : tr('Begin'), () => { Au.sfx('tap', 4); UI.go(S.started && S.pets.length ? 'roads' : 'roadsstory', { scene: 'prologue' }); }, 'go wide big'));
    if (S.started) col.appendChild(key(tr('Start over'), () => UI.confirm(tr('Start over?'), tr('Your preview progress goes. The main game is not touched.'), tr('Start over'), () => { Rd.wipe(); H.RoadsMap.G.band = null; for (const t of H.RW.list) { t.song = null; } UI.redraw(); }, 'coral'), 'soft wide'));
    col.appendChild(key(tr('‹ Home'), () => UI.go('home'), 'soft wide backk'));
    root.appendChild(col);
    return {};
  };
})(typeof window !== 'undefined' ? (window.H = window.H || {}) : (globalThis.H = globalThis.H || {}));
