/* Hushsong Roads (preview) — the map screen: the 3D map with the quest tracker, the card at the bottom, venues, results and pets joining. */
(function (H) {
  'use strict';
  const UI = H.UI, A = H.Art, Au = H.Audio, el = UI.el, add = UI.add, box = UI.box, txt = UI.txt, key = UI.key, tr = (s, v) => H.T(s, v);
  const R = H.ROADS, Rd = H.Roads, W = H.RW, M = H.RoadsMap;
  const RU = (UI.Roads = {});
  const qIndex = (id) => R.QUESTS.findIndex((q) => q.id === id);
  // houses around each village and town, picked once from the land next to it
  const HOUSES = {};
  const housesOf = (P) => {
    if (HOUSES[P.id]) return HOUSES[P.id];
    const t = Rd.poiT(P.id), ring1 = W.nbs(t), ring = P.size === 'town' ? [...new Set([...ring1, ...ring1.flatMap((n) => W.nbs(n))])].filter((n) => n !== t) : ring1;
    const ok = ring.filter((n) => n.kind >= 1 && n.kind <= 4 && !n.poi && !n.river.length && n.reg === t.reg), keys = P.size === 'town' ? ['rd_townhouse', 'rd_townhouse', 'rd_house', 'rd_cottage'] : ['rd_cottage', 'rd_house', 'rd_cottage'];
    const want = P.size === 'town' ? 7 : 3, out = [];
    ok.sort((a, b) => W.hash(a.q * 7 + 3, a.r * 11) - W.hash(b.q * 7 + 3, b.r * 11));
    for (const n of ok.slice(0, want)) { const j = W.hash(n.q, n.r + 17); out.push({ t: n, x: n.x + (j - 0.5) * 0.5, z: n.z + (W.hash(n.r, n.q) - 0.5) * 0.4, key: keys[out.length % keys.length], size: P.size === 'town' ? 1.15 : 1.0 }); }
    return (HOUSES[P.id] = out);
  };
  const kindOf = (P) => (P.size ? tr(P.size === 'town' ? 'Town' : 'Village') + (P.kind && !/town|village/i.test(P.kind) ? ' · ' + tr(P.kind) : '') : tr(P.kind));
  const placeName = (P) => tr(P.n);
  const petName = (sp) => H.FORMS[sp].n;

  /* ---------- what the map shows ---------- */
  const songOf = (t) => { const S = Rd.S, bd = S.bosses[t.reg]; if (t.closed || !t.kind && !t.owner) return bd && !t.closed ? 1 : 0; if (bd) return 1; if (t.owner && S.caps[t.owner]) return 1; return S.hum[W.key(t.q, t.r)] ? 0.5 : 0; };
  const target = () => {
    const S = Rd.S, q = Rd.quest(); if (!q) return null;
    if (q.id === 'walk') return Rd.BEND;
    if (q.id === 'fight') return Rd.group('tut1').home;
    if (q.id === 'friend') return Rd.group('tut2').home;
    if (q.id === 'wake') { const g = Rd.GROUPS.find((x) => x.place === 'hush' && x.guard && Rd.groupLive(x)); return g ? g.home : Rd.poiT('hush'); }
    if (q.id === 'build' || q.id === 'smith') return Rd.poiT('hush');
    if (q.id === 'chapel') return Rd.poiT('chapel');
    if (q.cap) return Rd.poiT(q.cap);
    if (q.boss) return Rd.poiT(R.REGIONS[q.boss].stage);
    if (q.all) { const here = M.here(); const left = Rd.capsOf(q.all).filter((id) => !S.caps[id]).map((id) => Rd.poiT(id)); return left.sort((a, b) => W.hexDist(a, here) - W.hexDist(b, here))[0] || null; }
    return null;
  };
  // the goal on the map: a beacon over it, a sparkling trail to it, and an arrow at the screen's edge when it is out of view
  let goalKey = '', arrow = null, busy = false;
  const goalUpdate = () => {
    const t = busy ? null : target(), here = M.here(); M.beacon = t;
    const k = (t ? t.q + ',' + t.r : '-') + '|' + (here ? here.q + ',' + here.r : '-');
    if (k === goalKey) return; goalKey = k;
    const p = t && here && t !== here ? W.path(here, t, null, (u) => Rd.allowed(u) || u === t) : null;
    M.trail = p ? [here, ...p].slice(0, 40) : [];
  };
  // stop a patch of land from colouring in until its moment comes
  const hold = (fn) => { for (const t of W.list) if (fn(t)) t.delay = 1e9; };
  const sprites = () => {
    const S = Rd.S, G = M.G, out = [], now = G.now, b = G.band;
    if (b) {
      const moving = !!b.to;
      Rd.bandPets().filter(Boolean).reverse().map((p, i, arr) => [p.form, (arr.length - 1 - i) * 0.56, 1]).forEach(([k, dist, size], i) => {
        const p = dist ? M.at(dist) : { x: b.x, z: b.z, face: b.face };
        out.push({ key: k, x: p.x, z: p.z, size, hop: moving && k !== 'rd_wagon' ? Math.abs(Math.sin(now * 9 + i * 1.3)) * 0.12 : 0, flip: (p.face || 1) < 0 && k === 'rd_wagon', band: true });
      });
    }
    for (const g of Rd.liveGroups()) {
      const f = Rd.foes(g), t = g.home, hop = Math.abs(Math.sin(now * 3 + t.q)) * 0.05;
      out.push({ key: f.din[0].id, x: t.x, z: t.z, size: g.guard ? 1.2 : 1.05, hop, pick: { group: g }, flip: true });
      // the bands that stand between you and a village or town get a marker over their heads
      if (g.guard && S.quest >= qIndex('wake')) out.push({ key: 'rd_mark', x: t.x, z: t.z, tile: t, size: 0.42, hop: 1.35 + Math.sin(now * 4 + t.q) * 0.08, noShadow: true });
    }
    for (const P of R.PLACES) {
      const t = Rd.poiT(P.id);
      // the rest of the village or town: houses on the land around it (more for a town), grey until it sings
      if (P.cap && M.G.zoom > 0.32) for (const h of housesOf(P)) out.push({ key: h.key, x: h.x, z: h.z, tile: h.t, size: h.size, song: t.song });
      if (P.cap || P.stage || P.dungeon) out.push({ key: P.art, x: t.x, z: t.z - 0.4, tile: t, size: P.stage ? 2.4 : 2.2, song: P.dungeon ? (Rd.ds(P.dungeon).cleared ? 1 : 0) : t.song, pick: { place: P } });
      if (P.cap && !S.caps[P.id] && S.quest >= qIndex('wake')) out.push({ key: P.keeper, x: t.x + 1.05, z: t.z + 0.1, tile: t, size: 1.15, hop: Math.abs(Math.sin(now * 2)) * 0.04, pick: { place: P }, flip: true });
      if (P.stage && Rd.bossOpen(P.reg) && !Rd.bossDone(P.reg)) out.push({ key: P.boss, x: t.x + 1.1, z: t.z + 0.15, tile: t, size: 1.3, hop: Math.abs(Math.sin(now * 1.5)) * 0.05, pick: { place: P }, flip: true });
      if (P.cap && S.caps[P.id]) (S.builds[P.id] || []).forEach((bid, i) => { const o = [[-1.15, 0.35], [1.15, 0.45], [0.1, 1.0], [-0.9, -0.75]][i]; out.push({ key: R.BUILDS[bid].art, x: t.x + o[0], z: t.z + o[1], tile: t, size: 0.9, song: t.song }); });
      if (P.secret && S.found[P.id + '_seen'] && !S.found[P.id]) {
        if (P.secret === 'page') out.push({ key: 'rd_page', x: t.x, z: t.z, tile: t, size: 0.65, hop: 0.15 + Math.sin(now * 3) * 0.06, pick: { place: P } });
        else { out.push({ key: 'rd_glade', x: t.x, z: t.z - 0.2, tile: t, size: 1.3, pick: { place: P } }); out.push({ key: P.pet, x: t.x + 0.55, z: t.z + 0.2, tile: t, size: 0.8, grey: true, hop: Math.abs(Math.sin(now * 2.2)) * 0.06, pick: { place: P } }); }
      }
    }
    const ht = Rd.poiT('hush'); out.push({ key: R.TILLY.sprite, x: ht.x - 1.0, z: ht.z + 0.55, tile: ht, size: 0.85, hop: Math.abs(Math.sin(now * 1.4)) * 0.03, pick: { tilly: 1 } });
    const tg = target(); if (tg) out.push({ key: 'rd_mark', x: tg.x, z: tg.z, tile: tg, size: 0.62, hop: 1.5 + Math.sin(now * 3) * 0.12, noShadow: true });
    return out;
  };

  /* ---------- the screen ---------- */
  let card = null, labels = [], tracker = null, chipEls = null, regionLabels = [], navEl = null;
  UI.screens.roads = (root, pr) => {
    if (!Rd.S) Rd.load();
    const S = Rd.S;
    if (!S.started || !S.pets.length) return UI.go('roadsstory', { scene: 'prologue' });
    root.classList.add('rd-root');
    if (!M.ready) {
      add(root, box('rd-wait', UI.sp('rd_wagon', 1.6), txt('disp', tr('Raising the map…'))));
      M.load(() => { if (UI.cur && UI.cur.name === 'roads') UI.go('roads', pr); }, () => { root.innerHTML = ''; add(root, box('rd-wait', txt('disp', tr('The map needs the internet the first time.')), key(tr('‹ Home'), () => UI.go('home'), 'soft'))); });
      return {};
    }
    UI.music('camp', R.REGIONS[Rd.hereReg()].bg);
    const mapBox = el('div', 'rd-map'), labelBox = el('div', 'rd-labels'); add(root, mapBox, labelBox);
    // top: home, player level, purses
    const top = el('div', 'rd-top'); chipEls = {};
    const home = key(tr('‹ Home'), () => { Au.sfx('back'); UI.go('home'); }, 'soft sm backk');
    const lv = el('button', 'rd-lv'); lv.type = 'button'; chipEls.lv = lv; lv.addEventListener('click', () => { Au.sfx('tap'); RU.talents(); });
    chipEls.notes = UI.purse('ic_note', S.notes, tr('Notes')); chipEls.echo = UI.purse('ic_echo', S.echo, tr('Echoes'));
    add(top, home, lv, el('span', 'grow'), chipEls.notes, chipEls.echo); root.appendChild(top);
    tracker = el('button', 'rd-quest'); tracker.type = 'button'; tracker.addEventListener('click', () => { const t = target(); if (t) { M.G.cam.x = t.x; M.G.cam.z = t.z; M.G.follow = false; Au.sfx('tap'); } }); root.appendChild(tracker);
    // bottom: the card and the dock
    card = el('div', 'rd-card'); const bottom = el('div', 'rd-bottom'); root.appendChild(bottom); bottom.appendChild(card);
    const ctr = el('button', 'rd-centre'); ctr.type = 'button'; ctr.setAttribute('aria-label', tr('Back to the band')); ctr.appendChild(UI.icon('ic_home', 1)); ctr.addEventListener('click', () => { Au.sfx('tap'); M.G.follow = true; M.G.zoom = Math.max(M.G.zoom, 0.8); }); root.appendChild(ctr);
    navEl = UI.nav('roads'); bottom.appendChild(navEl);
    regionLabels = W.REG_ALL.map((id) => { const R0 = W.REG[id], l = el('div', 'rd-reg' + (R0.closed ? ' closed' : '')); labelBox.appendChild(l); const t = W.list.filter((u) => u.reg === id && u.kind).sort((a, b) => Math.hypot(a.x - R0.at[0], a.z - R0.at[1]) - Math.hypot(b.x - R0.at[0], b.z - R0.at[1]))[0]; return { id, l, t, land: W.list.filter((u) => u.reg === id && u.kind && !u.closed) }; });
    // place names over the map
    labels = R.PLACES.filter((P) => P.cap || P.stage || P.dungeon).map((P) => { const l = el('div', 'rd-lab' + (P.dungeon ? ' dun' : P.stage ? ' boss' : '')); l.textContent = placeName(P); labelBox.appendChild(l); return { P, l }; });

    M.songOf = songOf; M.G.sprites = sprites; M.speed = Rd.has('feet') ? 3.1 : 2.4;
    M.speedK = (a, b) => (Rd.has('paths') && a.road.includes(b) ? 1.5 : 1) * (Rd.has('beacon') && b.owner && Rd.S.caps[b.owner] ? 1.25 : 1);
    const here = S.pos ? W.at(S.pos.q, S.pos.r) : Rd.poiT('hush');
    if (!M.G.band || M.here() !== here) M.placeBand(here);
    M.G.onTap = onTap; M.G.onStep = onStep; M.G.onArrive = onArrive; M.onFrame = frame;
    const res0 = pr.res, capId = pr.captured || (res0 && res0.capture); if (capId) hold((u) => u.owner === capId); if (res0 && res0.boss) hold((u) => u.reg === res0.bossReg && !u.closed);
    goalKey = ''; busy = false;
    M.attach(mapBox);
    refresh(); idle();
    // after a battle: the result, then whatever it set going
    if (pr.captured) setTimeout(() => capture(pr.captured), 400); else if (pr.res) setTimeout(() => RU.result(pr.res), 60); else if (pr.talents) setTimeout(RU.talents, 60); else setTimeout(nextUp, 300);
    arrow = el('button', 'rd-goalarrow'); arrow.type = 'button'; arrow.hidden = true; add(arrow, el('i'), el('span', '', '!'), el('small')); arrow.addEventListener('click', () => { const t = target(); if (t) { Au.sfx('tap'); M.fly(t.x, t.z, null, 0.8); } }); root.appendChild(arrow);
    return { leave: () => { M.detach(); M.onFrame = null; M.beacon = null; M.trail = []; } };
  };
  let lastQ = '', lastGoal = '';
  const refresh = () => {
    if (navEl && navEl.isConnected) { const n2 = UI.nav('roads'); navEl.replaceWith(n2); navEl = n2; }
    const S = Rd.S; if (!chipEls) return;
    chipEls.lv.innerHTML = ''; add(chipEls.lv, el('b', '', tr('Lv {n}', { n: S.plv })), UI.meter(S.plv >= R.MAX_PLAYER ? 1 : S.pxp / R.playerNeed(S.plv))); if (Rd.points()) chipEls.lv.appendChild(el('span', 'pip', String(Rd.points())));
    chipEls.notes.querySelector('.pn').textContent = UI.fmt(S.notes); chipEls.echo.querySelector('.pn').textContent = UI.fmt(S.echo);
    const q = Rd.quest(); tracker.innerHTML = '';
    if (q) { let goal = tr(q.goal); if (q.all) goal += ' · ' + Rd.capCount(q.all) + '/' + Rd.capTotal(q.all); if (q.id === 'wake') goal += ' · ' + (2 - Rd.guardsLeft('hush')) + '/2'; add(tracker, UI.icon('ic_bang', 0.8), add(el('div', 'grow'), el('b', '', tr(q.n)), el('span', '', goal))); }
    tracker.hidden = !q;
    // the tracker shines when a new quest arrives and bumps when its count moves
    const qid = q ? q.id : '', gtxt = tracker.textContent;
    if (qid !== lastQ && lastQ) { tracker.classList.remove('new'); void tracker.offsetWidth; tracker.classList.add('new'); }
    else if (qid && gtxt !== lastGoal && lastGoal) { tracker.classList.remove('bump'); void tracker.offsetWidth; tracker.classList.add('bump'); }
    lastQ = qid; lastGoal = gtxt;
    goalUpdate();
  };
  RU.refresh = refresh;
  const frame = () => {
    const far = M.G.zoom < 0.55;
    goalUpdate();
    if (arrow) { const t = M.beacon, box0 = arrow.parentNode, Wd = box0 ? box0.clientWidth : 0, Ht = box0 ? box0.clientHeight : 0, p = t && M.project(t, 1.2), top = Ht * 0.16, bot = Ht * 0.66;
      if (!p || busy || (p.x > 24 && p.x < Wd - 24 && p.y > top && p.y < bot)) arrow.hidden = true;
      else { const cx = Wd / 2, cy = (top + bot) / 2, dx = p.x - cx, dy = p.y - cy, k = Math.min((Wd / 2 - 30) / Math.abs(dx || 1e-3), ((bot - top) / 2) / Math.abs(dy || 1e-3)); arrow.hidden = false; arrow.style.left = cx + dx * k + 'px'; arrow.style.top = cy + dy * k + 'px'; arrow.style.setProperty('--a', Math.atan2(dx, -dy) + 'rad');
        const here = M.here(); arrow.querySelector('small').textContent = here ? tr('{n} away', { n: W.hexDist(here, t) }) : ''; } }
    for (const { id, l, t, land: land0 } of regionLabels) { const p = far && t && M.project(t, 1); if (!p) { l.style.opacity = 0; continue; } l.style.opacity = p.a; l.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`; const R0 = W.REG[id], land = land0;
      const shut = !Rd.regOpen(id); l.classList.toggle('closed', shut);
      l.innerHTML = `<b>${tr(R0.n)}</b><span>${shut ? (R.REGIONS[id] ? tr('Closed · beat the boss before it') : tr('Closed · later preview')) : tr('{n}/{m} villages and towns · {s} sings', { n: Rd.capCount(id), m: Rd.capTotal(id), s: Math.round((land.reduce((a, u) => a + (u.song || 0), 0) / Math.max(1, land.length)) * 100) + '%' })}</span>`; }
    for (const { P, l } of labels) {
      const p = !far && M.project(Rd.poiT(P.id), P.stage ? 2.7 : 2.4);
      if (!p) { l.style.opacity = 0; continue; }
      l.style.opacity = p.a * W.sat((p.y - 60) / 30); l.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`;
      l.classList.toggle('open', !!(Rd.S.caps[P.id] || (P.stage && Rd.bossDone(P.reg))));
    }
  };

  /* ---------- the card at the bottom ---------- */
  const setCard = (title, sub, hint, acts) => {
    if (!card) return; card.innerHTML = '';
    add(card, el('div', 'rd-ct', title), sub ? el('div', 'rd-cs', sub) : null, hint ? el('div', 'rd-ch', hint) : null);
    if (acts && acts.length) card.appendChild(add(el('div', 'rd-ca'), ...acts.map(([label, fn, cls]) => key(label, fn, cls || 'go'))));
    card.classList.toggle('bare', !(acts && acts.length));   // just words over the map: no box
  };
  RU.setCard = setCard;
  const kindName = (t) => tr((W.REG[t.reg].kinds || W.KIND)[t.kind].n);
  const quietName = (t) => (t.song > 0.9 ? tr('singing') : t.song > 0.3 ? tr('humming') : tr('silent'));
  const areaName = (t) => (t.owner ? tr('{place} lands', { place: placeName(Rd.place(t.owner)) }) : tr(W.REG[t.reg].n));
  const idle = () => { const t = M.here(); if (!t) return; setCard(tr('Your band'), areaName(t) + ' · ' + kindName(t).toLowerCase() + ' · ' + quietName(t), tr('Tap the land to travel. Drag to look around, pinch to zoom.')); };
  RU.idle = idle;

  /* ---------- moving and tapping ---------- */
  const go = (t, intent) => {
    const here = M.here(), path = t === here ? [] : W.path(here, t, null, Rd.allowed);
    if (!path) { UI.toast(tr('No way through from here.')); return false; }
    if (!path.length) { onArrive(here, intent); return true; }
    M.travel(path, intent); return true;
  };
  const nextTo = (t) => { const here = M.here(); if (W.hexDist(here, t) <= 1) return here; let best = null, bl = 1e9; for (const n of W.nbs(t)) { if (!Rd.allowed(n)) continue; const p = W.path(here, n, null, Rd.allowed); if (p && p.length < bl) { bl = p.length; best = n; } } return best; };
  const onTap = (t, s) => {
    if (s && s.pick) { if (s.pick.group) return tapGroup(s.pick.group); if (s.pick.place) return tapPlace(s.pick.place); if (s.pick.tilly) return RU.talk(); }
    if (!t) return;
    M.pulse(t.x, t.z, '#ffffff');
    const g = Rd.liveGroups().find((x) => x.home === t); if (g) return tapGroup(g);
    if (t.poi && (t.poi.cap || t.poi.stage || t.poi.dungeon || (t.poi.secret && Rd.S.found[t.poi.id + '_seen'] && !Rd.S.found[t.poi.id]))) return tapPlace(Rd.place(t.poi.id));
    if (!Rd.allowed(t)) {
      if (t.closed) return closedCard(t);
      if (W.walk(t)) return setCard(tr('Not yet'), areaName(t), tr('Tilly wants you near Hushwick until it is awake.'));
      return setCard(kindName(t), areaName(t) + ' · ' + quietName(t), tr((W.REG[t.reg].kinds || W.KIND)[t.kind].d || W.KIND[t.kind].d));
    }
    if (go(t, null)) setCard(tr('On the road'), areaName(t) + ' · ' + kindName(t).toLowerCase(), tr('Tap the land to travel.'));
  };
  const tapGroup = (g) => {
    const here = M.here();
    if (W.hexDist(here, g.home) <= 1 && !M.moving()) return fightCard(g);
    const n = nextTo(g.home); if (!n) return UI.toast(tr('No way through from here.'));
    const f = Rd.foes(g); setCard(dinNames(f), tr('Din · level {n}', { n: g.lv }), tr('On the way…')); go(n, { group: g });
  };
  const closedCard = (t) => { const prev = Object.keys(R.REGIONS).find((k) => R.REGIONS[k].opens === t.reg);
    return setCard(tr(W.REG[t.reg].n), tr('Closed · thick noise'), prev ? tr('This land is still deep in noise. It thins once {reg} sings and its boss is beaten.', { reg: tr(W.REG[prev].n) }) : tr('This land is still deep in noise. Its road opens in a later preview.')); };
  const tapPlace = (P) => { if (Rd.poiT(P.id).closed) return closedCard(Rd.poiT(P.id));
    const t = Rd.poiT(P.id);
    if (P.secret && !Rd.allowed(t)) return setCard(tr(P.n), tr('Secret'), tr('Not yet.'));
    if (M.here() === t && !M.moving()) return onArrive(t, { place: P });
    setCard(placeName(P), tr(P.kind), tr('On the way…')); go(t, { place: P });
  };
  const dinNames = (f) => H.T.list(f.din.map((d) => H.DIN[d.id].n).concat(f.pet ? [tr('Wild {pet}', { pet: petName(f.pet.sp) })] : []));
  let lastReg = null, lastOwner = null, ownerT = 0;
  const onStep = (t) => {
    const out = Rd.enter(t); refresh();
    if (t.reg !== lastReg) { if (lastReg) RU.FX.area(tr('Entering'), tr(W.REG[t.reg].n)); lastReg = t.reg; lastOwner = t.owner; }
    else if (t.owner && t.owner !== lastOwner) { lastOwner = t.owner; if (performance.now() - ownerT > 9000) { ownerT = performance.now(); const P = Rd.place(t.owner); RU.FX.area(Rd.S.caps[P.id] ? tr('Singing lands') : tr('Silent lands'), placeName(P)); } }
    for (const id of out.found) { const P = Rd.place(id); UI.toast(P.secret === 'page' ? tr('Something glints nearby.') : tr('You hear a quiet tune nearby.')); Au.sfx('star'); }
    const P = t.poi && Rd.place(t.poi.id);
    if (P && P.secret === 'page' && Rd.S.found[P.id + '_seen'] && !Rd.S.found[P.id]) { takePage(P); return true; }
    // Din next to the road stop the band
    const intent = M.G.band.intent, near = Rd.liveGroups().find((g) => W.hexDist(g.home, t) <= 1);
    if (near && !(intent && intent.group === near && M.G.band.path.length)) { M.G.band.intent = null; fightCard(near, !(intent && intent.group === near)); return true; }
    if (Rd.done.length) { setTimeout(nextUp, 200); return true; }
    return false;
  };
  const onArrive = (t, intent) => {
    if (intent && intent.group) { if (Rd.groupLive(intent.group)) fightCard(intent.group); else idle(); return; }
    if (intent && intent.place) return placeCard(intent.place);
    idle();
  };

  /* ---------- fights ---------- */
  const toBattle = () => { UI.flashOut(() => UI.go('battle', { roads: 1 })); };
  UI.flashOut = (fn) => { const f = el('div', 'rd-flash'); document.getElementById('game').appendChild(f); Au.sfx('boss'); setTimeout(() => { fn(); setTimeout(() => f.remove(), 260); }, 260); };
  const bandReady = () => { if (Rd.bandPets().some(Boolean)) return true; UI.toast(tr('Put a pet in your band first.')); return false; };
  const fightCard = (g, ambush) => {
    const f = Rd.foes(g), hint = g.guard ? tr('It guards {place}.', { place: placeName(Rd.place(g.place)) }) : tr('Din eat songs. Sometimes a wild pet is stuck with them: beat the Din first and it stops fighting.');
    setCard(dinNames(f), (ambush ? tr('They block the road') + ' · ' : '') + tr('level {n}', { n: g.lv }), hint, [[tr('Fight'), () => { if (!bandReady()) return; Rd.fightGroup(g); toBattle(); }, 'coral']]);
  };
  const placeCard = (P) => {
    const S = Rd.S, t = Rd.poiT(P.id);
    if (P.cap) {
      if (S.caps[P.id]) { const tt = Rd.poiT(P.id), here = S.pos && S.pos.q === tt.q && S.pos.r === tt.r, acts = [[tr('Enter'), () => RU.venue(P), 'gold']];
        if (Rd.has('nighttrain') && !here) acts.push([tr('Night train'), () => { S.pos = { q: tt.q, r: tt.r }; S.lastVenue = P.id; Rd.save(); M.placeBand(tt); M.G.follow = true; Au.sfx('good'); UI.toast(tr('The night train pulls into {place}.', { place: placeName(P) })); refresh(); }, 'go']);
        return setCard(tr(P.venue), placeName(P) + ' · ' + tr('yours'), tr('Build, upgrade your gear and see what is on offer.'), acts); }
      if (S.quest < qIndex('wake')) return setCard(placeName(P), kindOf(P) + ' · ' + tr('silent'), tr('Tilly is waiting by the well.'), [[tr('Talk to Tilly'), () => RU.talk(), 'go']]);
      const left = Rd.guardsLeft(P.id);
      if (left) return setCard(placeName(P), kindOf(P) + ' · ' + tr('silent'), tr('{n} marked Din bands guard the way in. Beat them first, then you can march in.', { n: left }));
      const kd = H.DIN[P.keeper], rooms = Rd.siegeRooms(P.id), n = rooms.filter((r) => r.t !== 'heal').length, on = S.siege && S.siege.id === P.id;
      const go = () => { if (!bandReady()) return; UI.flashOut(() => UI.go('roadssiege', { id: P.id })); };
      return setCard(tr('Wake {place}', { place: placeName(P) }), tr('A Loud {din} sits in {venue} · levels {a} to {b}', { din: kd.n, venue: tr(P.venue), a: rooms[0].lv, b: rooms[rooms.length - 1].lv }),
        (on ? tr('Your band is half-way through town. Pick up where you left off.') : tr('{n} battles through town to {venue}. Health carries over between them, so bring your best three.', { n, venue: tr(P.venue) })) + ' ' + tr('Waking it: +{e} echoes.', { e: R.WAKE_ECHO[P.size] || 1 }), [[on ? tr('Back into town') : tr('March in'), go, 'coral']]);
    }
    if (P.stage) {
      if (Rd.bossDone(P.reg)) return setCard(placeName(P), tr('Boss stage · singing'), tr(P.doneD));
      if (!Rd.bossOpen(P.reg)) return setCard(placeName(P), tr('Boss stage · closed'), tr('A wall of fog. It lifts when every village and town in {reg} sings ({n}/{m}).', { reg: tr(W.REG[P.reg].n), n: Rd.capCount(P.reg), m: Rd.capTotal(P.reg) }));
      return setCard(H.DIN[P.boss].n, tr('Boss · level {n}', { n: P.lv[0] }), tr(P.bossD), [[tr('Fight'), () => { if (!bandReady()) return; Rd.fightBoss(P.id); toBattle(); }, 'coral']]);
    }
    if (P.dungeon) {
      if (S.quest < qIndex('wake') + 1) return setCard(placeName(P), tr('Dungeon · closed'), tr('Water fills the doorway. Come back once Hushwick is awake.'));
      const D = R.DUNGEONS[P.dungeon], DS = Rd.ds(P.dungeon);
      return setCard(placeName(P), tr('Dungeon · level {n}', { n: D.lv }) + (DS.cleared ? ' · ' + tr('cleared') : ''), tr('A side-scrolling run: Din in the dark, a chest or two, and something loud at the bottom.') + ' ' + (DS.cleared ? '' : tr('The first time through, a shell waits at the end.') + ' ') + (Rd.owns(D.pet) ? '' : tr('A rare pet lives down here. It sometimes turns up in a fight.')), [[tr('Go in'), () => { if (!bandReady()) return; UI.flashOut(() => UI.go('roadschapel', { dg: P.dungeon })); }, 'gold']]);
    }
    if (P.secret === 'pet') {
      if (S.found[P.id]) return setCard(tr(P.n), tr('Secret · found'), tr('Just a stump and some flowers now.'));
      return setCard(tr('Wild {pet}', { pet: petName(P.pet) }), tr('Secret · level {n}', { n: P.lv }), tr('A {pet} plays alone in the glade, all grey. Win it over.', { pet: petName(P.pet) }), [[tr('Fight'), () => { if (!bandReady()) return; Rd.fightGlade(P.id); toBattle(); }, 'coral']]);
    }
    if (P.secret === 'page') return takePage(P);
    return idle();
  };
  const takePage = (P) => {
    const r = Rd.takePage(P.id); if (!r) return idle(); refresh(); Au.sfx('win');
    const t = Rd.poiT(P.id); M.notes(t.x, t.z, 6);
    UI.modal(UI.sp('rd_page', 1.6), txt('disp', tr('A lost page')), txt('dim', tr('A torn page of "{song}". The rest of it is somewhere out there.', { song: tr(P.song) })),
      box('row wrap center', UI.notes(r.notes), UI.echoes(r.echo), el('span', 'chip', tr('+{n} XP', { n: r.pxp }))), key(tr('Nice'), () => { UI.closeModal(); idle(); nextUp(); }, 'go wide'));
  };

  /* ---------- after a battle ---------- */
  RU.result = (out, done) => {
    const S = Rd.S, kids = [];
    if (!out.win) {
      kids.push(txt('disp big', tr('Your band is out')), txt('dim', tr('They limp back to {venue}. Nothing is lost. Level up a little and try again.', { venue: tr(Rd.place(out.back).venue || Rd.place(out.back).n) })));
      kids.push(key(tr('OK'), () => { UI.closeModal(); idle(); }, 'go wide big'));
      const t = Rd.poiT(out.back); Rd.S.pos = { q: t.q, r: t.r }; M.placeBand(t); Rd.save();
      return UI.modal(...kids);
    }
    kids.push(txt('disp big', out.boss ? tr('Muffle is gone!') : out.capture ? tr('{place} is yours!', { place: placeName(Rd.place(out.capture)) }) : tr('You win!')));
    const rew = box('row wrap center', UI.notes(out.notes), el('span', 'chip', tr('+{n} XP', { n: out.pxp })));
    if (out.echo) rew.appendChild(UI.echoes(out.echo));
    kids.push(rew);
    if (out.holdNotes) kids.push(txt('small dim center', tr('{n} of those notes came from your holdings.', { n: out.holdNotes })));
    if (out.pups) kids.push(box('rd-lvup row', UI.icon('ic_star', 0.9), txt('small', tr('<b>Player level {n}!</b> A talent point to spend.', { n: S.plv }))));
    const pets = el('div', 'rd-pxp'); for (const r of out.pets.filter((x) => x.band)) { const p = Rd.pet(r.id); if (!p) continue; pets.appendChild(add(el('div', 'rd-pxr'), UI.sp(p.form, 0.5, { anim: false }), add(el('div', 'grow'), el('b', '', H.FORMS[p.form].n + ' · ' + tr('Lv {n}', { n: p.lvl })), UI.meter(p.xp / R.petNeed(p.lvl))), r.ups ? el('span', 'chip up', tr('Level up!')) : el('span', 'dim small', '+' + r.xp))); }
    kids.push(pets);
    if (out.item) kids.push(UI.itemRow(out.item));
    if (out.shellOpen) kids.push(box('rd-lvup row', UI.sp('shell', 0.6, { anim: false }), txt('small', tr('<b>A shell!</b> It opens when you go on.'))));
    const after = () => {
      if (out.shellOpen && !out.shellShown) { out.shellShown = 1; UI.closeModal(); return RU.reveal(out.shellOpen, after); }
      if (out.pups && !out.lvShown) { out.lvShown = 1; UI.closeModal(); return RU.FX.levelUp(S.plv, after); }
      UI.closeModal(); refresh();
      if (done) return done();
      if (out.capture) return capture(out.capture);
      if (out.boss) return regionWake(out.bossReg, () => UI.go('roadsstory', { scene: out.bossReg === 'marsh' ? 'finale' : 'finale_' + out.bossReg }));
      idle(); nextUp();
    };
    if (out.wild && out.wild.shown && out.wild.joined) kids.push(box('rd-lvup row', UI.sp(out.wild.sp, 0.6, { anim: false }), txt('small', out.wild.dup ? tr('<b>{pet}</b> sang along: +1 echo for it.', { pet: petName(out.wild.sp) }) : tr('<b>{pet}</b> joined your band.', { pet: petName(out.wild.sp) }))));
    if (out.wild && !out.wild.shown) {
      kids.push(key(tr('Continue'), () => joinScene(out.wild, after), 'go wide big'));
    } else kids.push(key(tr('Continue'), after, 'go wide big'));
    UI.modal(...kids);
    UI.cur.modalBack = () => { const k = document.querySelector('#modal .key.go'); if (k) k.click(); };
  };
  // a wild pet makes up its mind: grey, then the chance rolls, then colour (or it slips away)
  const joinScene = (w, after) => {
    const sp = el('div', 'rd-join'), img = UI.sp(w.sp, 1.8), grey = UI.sp(w.sp, 1.8); grey.classList.add('rd-greyp'); { const gx = grey.getContext('2d'); gx.clearRect(0, 0, grey.width, grey.height); gx.drawImage(M.sprite(w.sp, true, grey.width), 0, 0); } add(sp, img, grey);
    const lines = el('div', 'rd-odds'); for (const [label, v] of w.sure ? [[w.sure && w.parts ? 'First meeting' : 'First meeting', 1]] : w.parts) lines.appendChild(box('row', el('span', 'grow', tr(label)), el('b', '', '+' + Math.round(v * 100) + '%')));
    const tot = txt('disp center', tr('{p} chance', { p: Math.round(w.chance * 100) + '%' }));
    const verdict = txt('disp big center rd-verdict', '');
    const btn = key(tr('Continue'), () => after(), 'go wide big'); btn.style.visibility = 'hidden';
    UI.modal(txt('disp center', tr('Wild {pet}', { pet: petName(w.sp) })), sp, lines, tot, verdict, btn);
    setTimeout(() => {
      if (w.joined) { sp.classList.add('ok'); Au.sfx('win'); verdict.innerHTML = w.dup ? tr('It sings along! +1 echo for {pet}.', { pet: petName(w.sp) }) : tr('{pet} joins your band!', { pet: petName(w.sp) }); UI.confetti(30); }
      else { sp.classList.add('no'); Au.sfx('lose'); verdict.innerHTML = tr('It slipped away. Next time it will trust you a little more.'); }
      btn.style.visibility = 'visible';
    }, 1500);
  };
  // a capture: the colour ripples out from the place, then its story
  // the camera pulls back over the village's land, a wave of song runs out across it (a rainbow front with a stave of light
  // behind it, flowers and notes popping up, trees swaying), fireworks go up, the name comes down on a ribbon; then its story
  const capture = (id) => {
    const P = Rd.place(id), t = Rd.poiT(id), mine = (u) => u.owner === id, own = W.list.filter((u) => mine(u) && u.kind), far = Math.max(4, ...own.map((u) => Math.hypot(u.x - t.x, u.z - t.z))) + 1.5;
    busy = true; hold(mine); M.puff(t.x + 1, t.z, 10, '#d9d2ea'); setCard(placeName(P), tr('Waking up…'), '');
    M.fly(t.x, t.z + 0.6, Math.max(0.5, Math.min(0.85, 7.5 / far)), 1.4, () => {
      M.ripple(t, mine); M.wave(t.x, t.z, { delay: 0.3, speed: 14, max: far, ids: mine, notes: 1.3 }); M.notes(t.x, t.z, 10); Au.sfx('win');
      setTimeout(() => { M.fireworks(t.x, t.z, 6, 2.5, 1.6); Au.sfx('level'); }, 500); setTimeout(() => M.fireworks(t.x, t.z, 4, 3.5, 1.6), 1500);
      RU.FX.capture(P.size === 'town' ? tr('A town wakes up') : tr('A village wakes up'), placeName(P), tr('{n} tiles of land sing again', { n: own.length }), 3600);
      setTimeout(() => UI.go('roadsstory', { scene: 'capture', place: id }), 4600);
    });
  };
  // a region's boss is beaten: the camera rises over the whole region and the wave runs from the stage across all of it
  const regionWake = (reg, then) => {
    const st = Rd.poiT(R.REGIONS[reg].stage), mine = (u) => u.reg === reg && !u.closed, land = W.list.filter((u) => mine(u) && u.kind);
    const far = Math.max(...land.map((u) => Math.hypot(u.x - st.x, u.z - st.z))) + 2, cx = land.reduce((a, u) => a + u.x, 0) / land.length, cz = land.reduce((a, u) => a + u.z, 0) / land.length;
    busy = true; hold(mine); setCard(tr(W.REG[reg].n), tr('Waking up…'), '');
    M.fly(st.x, st.z, 0.62, 0.9, () => M.fly((st.x + cx) / 2, (st.z + cz) / 2 + 2, 0.27, 2.4));
    setTimeout(() => {
      M.ripple(st, mine); M.wave(st.x, st.z, { delay: 0.3, speed: 14, max: far, ids: mine, notes: 3, size: 2.6 }); Au.sfx('win');
      for (let i = 0; i < 9; i++) setTimeout(() => { const u = land[Math.floor(Math.random() * land.length)]; M.fireworks(u.x, u.z, 3, 1.5, 2.6); if (i % 3 === 0) Au.sfx('level'); }, 400 + i * 420);
      RU.FX.region(tr(W.REG[reg].n), tr('Muffle is gone. Every hill and pond hums along.'), 4600);
    }, 1300);
    setTimeout(() => { busy = false; then(); }, 1300 + 6000);
  };

  /* ---------- quests: finished ones are paid and the next one is told ---------- */
  const nextUp = () => {
    if (!UI.cur || UI.cur.name !== 'roads' || !document.getElementById('modal').hidden || busy) return;
    const done = Rd.takeDone(); refresh();
    if (done.length) {
      const d = done[0]; Rd.done = done.slice(1);
      Au.sfx('win');
      const rew = box('row wrap center'); if (d.q.notes) rew.appendChild(UI.notes(d.q.notes)); if (d.q.echo) rew.appendChild(UI.echoes(d.q.echo)); if (d.q.xp) rew.appendChild(el('span', 'chip', tr('+{n} XP', { n: d.q.xp })));
      busy = true; goalUpdate();
      return RU.FX.quest(d.q, d.ups, Rd.quest(), () => { busy = false; nextUp(); });
    }
    const q = Rd.quest(); if (q && !Rd.S.flags['talk_' + q.id]) RU.talk();
    const bf = q && q.all && (q.all === 'marsh' ? 'bossopen' : 'bossopen_' + q.all);
    if (bf && Rd.bossOpen(q.all) && !Rd.S.flags[bf]) { Rd.S.flags[bf] = 1; Rd.save(); return UI.go('roadsstory', { scene: bf }); }
  };
  RU.nextUp = nextUp;
  RU.capture = (id) => capture(id); RU.regionWake = (reg, then) => regionWake(reg, then || (() => {})); RU.showGoal = () => showGoal();
  RU.talk = () => {
    const q = Rd.quest(); if (!q) return; Rd.S.flags['talk_' + q.id] = 1; Rd.save();
    const extra = q.gift && Rd.S.flags['gift_' + q.id] ? UI.itemRow(Rd.S.items.find((x) => x.type === q.gift) || Rd.S.items[0]) : null;
    UI.modal(add(el('div', 'rd-talk'), UI.sp(R.TILLY.sprite, 1.3), add(el('div', 'grow'), el('b', '', tr(R.TILLY.n)), el('div', '', tr(q.talk)))), extra,
      add(el('div', 'rd-qnext'), UI.icon('ic_bang', 0.8), add(el('div', 'grow'), el('b', '', tr(q.n)), el('span', '', tr(q.goal)))),
      key(q.id === 'talent' ? tr('Open the talents') : tr('On my way'), () => { UI.closeModal(); if (q.id === 'talent') RU.talents(); else showGoal(); }, 'go wide big'));
  };
  // where the new goal is: the camera flies there, the beacon pulses and the goal is named, then the camera comes back
  const showGoal = () => {
    const q = Rd.quest(), t = target(), b = M.G.band; if (!q || !t || !b || UI.cur.name !== 'roads') return;
    busy = false; goalKey = ''; goalUpdate();
    const near = Math.hypot(t.x - b.x, t.z - b.z) < 3;
    const show = () => { M.pulse(t.x, t.z, '#ffd25a'); setTimeout(() => M.pulse(t.x, t.z, '#ffffff'), 250); Au.sfx('chime'); RU.FX.goal(tr(q.n), tr(q.goal)); };
    if (near) return show();
    M.fly(t.x, t.z, Math.max(0.7, M.G.zoom * 0.85), 1.1, () => { show(); setTimeout(() => M.fly(b.x, b.z, 1, 1.0, () => { M.G.follow = true; }), 2000); });
  };

  /* ---------- venue: rest, build, the smith, the merchant ---------- */
  RU.venue = (P) => {
    const S = Rd.S, kids = [txt('label', placeName(P)), txt('disp big', tr(P.venue))]; S.lastVenue = P.id; Rd.save();
    const bonusText = { xp: (v) => tr('+{p} XP per battle', { p: Math.round(v * 100) + '%' }), tempo: (v) => tr('+{p} Speed', { p: Math.round(v * 100) + '%' }), join: (v) => tr('+{p} join chance', { p: Math.round(v * 100) + '%' }), poise: (v) => tr('+{n} Guard', { n: v }), hp: (v) => tr('+{p} HP', { p: Math.round(v * 100) + '%' }) };
    const bk = Object.keys(P.bonus)[0];
    kids.push(box('rd-hold', UI.icon('ic_note', 0.9), txt('small grow', tr('Pays <b>{n} notes</b> after every battle you win. Gives the band <b>{b}</b>.', { n: P.yield, b: bonusText[bk](P.bonus[bk]) }))));
    kids.push(txt('label', tr('Build')));
    const built = S.builds[P.id] || [], full = built.length >= Rd.slots();
    kids.push(txt('small dim', tr('{n} of {m} spots used.', { n: built.length, m: Rd.slots() })));
    for (const bid of R.BUILD_ORDER) {
      const B = R.BUILDS[bid], have = built.includes(bid), c = Rd.buildCost(bid), open = Rd.buildOpen(bid);
      if (!open && !have) { kids.push(box('rd-brow row locked', UI.sp(B.art, 0.5, { anim: false }), add(el('div', 'grow'), el('b', '', tr(B.n)), el('div', 'small dim', tr('Learn the {t} talent first.', { t: tr(Rd.tech(B.tech).n) }))), UI.icon('ic_lock', 0.9))); continue; }
      const b = key(have ? tr('Built') : full ? tr('No room') : String(c), () => { const r = Rd.build(P.id, bid); if (r) { Au.sfx('buy'); UI.closeModal(); RU.venue(P); refresh(); nextLater(); if (r.echo) { UI.toast(tr('The Monument goes up: +{n} echoes!', { n: r.echo })); UI.confetti(24); } } }, have ? 'soft sm' : 'gold sm'); b.disabled = have || full || S.notes < c; if (!have && !full) b.prepend(UI.icon('ic_note', 0.7));
      kids.push(box('rd-brow row', UI.sp(B.art, 0.5, { anim: false }), add(el('div', 'grow'), el('b', '', tr(B.n)), el('div', 'small dim', tr(B.d))), b));
    }
    if (Rd.has('ferry')) { const others = R.CAPS.filter((id) => id !== P.id && S.caps[id]); if (others.length) { kids.push(txt('label', tr('Coach service'))); for (const id of others) kids.push(key(tr('Travel to {place}', { place: placeName(Rd.place(id)) }), () => { const t = Rd.poiT(id); S.pos = { q: t.q, r: t.r }; S.lastVenue = id; Rd.save(); M.placeBand(t); M.G.follow = true; UI.closeModal(); Au.sfx('good'); UI.toast(tr('The coach drops you at {place}.', { place: placeName(Rd.place(id)) })); refresh(); }, 'soft wide sm')); } }
    if (P.smith) { kids.push(txt('label', tr('The smith'))); kids.push(key(tr('Upgrade gear'), () => { UI.closeModal(); RU.smith(); }, 'blue wide')); }
    if (P.merchant) { kids.push(txt('label', tr('Shell merchant'))); const c = Rd.shellPrice(), b = key(tr('Buy a shell'), () => { const r = Rd.buyShell(); if (r) { Au.sfx('buy'); UI.closeModal(); refresh(); RU.reveal(r); } }, 'gold wide'); b.appendChild(UI.purse('ic_note', c)); b.disabled = S.notes < c; kids.push(b, txt('small dim', tr('"Very rare," he says. The price goes up each time.'))); }
    kids.push(key(tr('Close'), () => { UI.closeModal(); nextUp(); }, 'soft wide'));
    UI.modal(...kids);
  };
  const nextLater = () => setTimeout(() => { if (document.getElementById('modal').hidden) nextUp(); }, 400);
  RU.smith = () => {
    const S = Rd.S, kids = [txt('disp big', tr('The smith')), txt('dim small', tr('Better gear for notes. The last step to Legendary needs echoes too.'))];
    if (!S.items.length) kids.push(txt('dim', tr('You have no gear yet. Din sometimes drop some.')));
    for (const it of S.items.slice().sort((a, b) => H.RARITY_ORDER.indexOf(b.rar) - H.RARITY_ORDER.indexOf(a.rar))) {
      const c = Rd.upgradeCost(it), b = c ? key('', () => { if (Rd.upgrade(it)) { Au.sfx('stamp'); RU.smith(); refresh(); nextLater(); } }, 'gold sm') : el('span', 'chip', tr('Best'));
      if (c) { b.appendChild(UI.purse('ic_note', c.notes)); if (c.echo) b.appendChild(UI.purse('ic_echo', c.echo)); b.disabled = !Rd.canUpgrade(it); }
      const owner = Rd.itemOwner(it.id); kids.push(add(UI.itemRow(it, 'div', owner ? UI.sp(owner.form, 0.36, { anim: false }) : null), b));
    }
    kids.push(key(tr('Close'), () => { UI.closeModal(); nextUp(); }, 'soft wide'));
    UI.modal(...kids);
  };
  // a shell opens the moment you get it
  // an opened shell, played out in full: r is { sp, pet, dup } from Rd.openShell
  RU.reveal = (r, after) => { if (!r) return after && after(); UI.closeModal(); UI.shellShow({ form: r.pet ? r.pet.form : r.sp, sp: r.sp, isNew: !r.dup, echo: H.ECHO_DUP }, () => { refresh(); if (after) after(); }); };
  RU.shells = () => {
    const S = Rd.S;
    if (!S.shells) return UI.modal(UI.sp('shell', 1.4), txt('disp', tr('No shells')), txt('dim', tr('Shells are rare. Bosses, some quests, the Songbook and one merchant in Reedwick have them.')), key(tr('Close'), UI.closeModal, 'soft wide'));
    UI.modal(UI.sp('shell', 1.6), txt('disp', tr('{n} shells', { n: S.shells })), txt('dim', tr('Any pet at all could be inside.')), key(tr('Open one'), () => {
      const r = Rd.openShell(); refresh(); UI.closeModal(); Au.sfx('win'); UI.confetti(30);
      UI.modal(UI.sp(r.sp, 1.8), txt('disp center', r.dup ? tr('{pet} again', { pet: petName(r.sp) }) : tr('{pet} joins your band!', { pet: petName(r.sp) })), txt('dim center', r.dup ? tr('It turns into an echo for {pet}.', { pet: petName(r.sp) }) : tr('Find it in your band.')), key(tr('Nice'), () => { UI.closeModal(); if (Rd.S.shells) RU.shells(); }, 'go wide'));
    }, 'gold wide big'), key(tr('Close'), UI.closeModal, 'soft wide'));
  };

  /* ---------- talents ---------- */
  RU.talents = () => UI.go('roadstech', {});


})(typeof window !== 'undefined' ? (window.H = window.H || {}) : (globalThis.H = globalThis.H || {}));
