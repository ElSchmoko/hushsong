/* Hushsong Roads (preview) — the rules: the save, the band, battles on the map, pets joining, places, holdings, gear, talents, quests.
   No DOM. A fresh start of its own: it never reads or changes the main game's save. */
(function (H) {
  'use strict';
  const R = H.ROADS, W = H.RW, Rd = (H.Roads = {});
  const KEY = 'hushsong.roads.v1';

  /* ---------- the save ---------- */
  Rd.fresh = () => ({ v: 1, started: 0, pets: [], band: [null, null, null], nextId: 1, items: [], nextItem: 1, notes: 0, echo: 0, petEcho: {}, seen: {}, shells: 0, bought: 0,
    plv: 1, pxp: 0, talents: {}, quest: 0, caps: {}, builds: {}, book: {}, meets: {}, groups: {}, gen: 1, hum: {}, found: {}, pos: null, lastVenue: 'hush',
    chapel: { room: 0, cleared: 0, runs: 0 }, dung: {}, siege: null, fight: null, flags: {}, wins: 0, boss: 0, bosses: {}, open: {}, ens: {}, stats: {}, recs: {} });
  Rd.load = () => {
    let S = null; try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
    if (!S || S.v !== 1) S = Rd.fresh();
    const d = Rd.fresh(); for (const k in d) if (S[k] == null) S[k] = d[k];
    // saves from before the new regions: Muffle beaten means the foundry is open
    if (S.boss && !S.bosses.marsh) { S.bosses.marsh = 1; S.open.works = 1; const i = R.QUESTS.findIndex((q) => q.id === 'done'); if (S.quest >= i) S.quest = R.QUESTS.findIndex((q) => q.id === 'east'); }
    Rd.S = S; Rd.world(); W.setOpen(S.open); return S;
  };
  let saveT = 0;
  Rd.save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(Rd.S)); } catch (e) { /* storage unavailable */ } }, 100); };
  Rd.wipe = () => { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } Rd.S = Rd.fresh(); Rd.world(); W.setOpen({}); return Rd.S; };

  /* ---------- the world: built once, then the patrols are laid out on it ---------- */
  let built = false;
  Rd.world = () => {
    if (built) return; built = true;
    W.build(); W.place(R.PLACES, R.LINKS);
    // every place you can capture: two guards on its doorstep, and patrols across its land
    Rd.GROUPS = [];
    const taken = new Set(W.POI.map((p) => p.t));
    const pick = (cands, n, seed, minGap) => { const out = []; const sorted = cands.slice().sort((a, b) => W.hash(a.q * 7 + seed, a.r * 13) - W.hash(b.q * 7 + seed, b.r * 13)); for (const t of sorted) { if (out.length >= n) break; if (taken.has(t) || out.some((o) => W.hexDist(o, t) < minGap) || Rd.GROUPS.some((g) => W.hexDist(g.home, t) < minGap)) continue; out.push(t); taken.add(t); } return out; };
    for (const P of R.PLACES.filter((p) => p.cap)) {
      const place = W.poi(P.id), land = W.list.filter((t) => W.walk(t) && t.owner === P.id);
      pick(land.filter((t) => { const d = W.hexDist(t, place.t); return d >= 2 && d <= 3; }), 2, 11, 2).forEach((t, i) => Rd.GROUPS.push({ id: P.id + '_g' + i, place: P.id, guard: 1, home: t, lv: P.lv[1] }));
      pick(land.filter((t) => W.hexDist(t, place.t) >= (P.id === 'hush' ? 3 : 4) && (P.id !== 'hush' || W.hexDist(t, place.t) <= 5)), P.id === 'hush' ? 4 : 7, 29, 2).forEach((t, i) => Rd.GROUPS.push({ id: P.id + '_p' + i, place: P.id, home: t, lv: P.lv[0] + (i % (P.lv[1] - P.lv[0] + 1)), spare: i >= (P.id === 'hush' ? 2 : 3) }));
    }
    // the two tutorial fights, on the road out of Hushwick
    const hush = W.poi('hush').t, bend = W.list.filter((t) => t.road.length && W.walk(t) && W.hexDist(t, hush) === 3 && !taken.has(t))[0] || W.near(hush.x + 4, hush.z, (t) => W.hexDist(t, hush) === 3);
    Rd.BEND = bend; taken.add(bend);
    const tut = (id, near, cfg) => { const t = W.list.filter((u) => W.walk(u) && !taken.has(u) && !u.road.length && W.hexDist(u, near) <= 2 && W.hexDist(u, near) >= 1 && W.hexDist(u, hush) <= 5 && W.hexDist(u, hush) >= 2).sort((a, b) => W.hexDist(b, hush) - W.hexDist(a, hush))[0]; taken.add(t); Rd.GROUPS.push({ id, place: 'hush', tut: 1, home: t, lv: cfg.lv, fixed: cfg }); };
    tut('tut1', bend, R.TUTORIAL.fight); tut('tut2', bend, R.TUTORIAL.friend);
  };
  Rd.group = (id) => Rd.GROUPS.find((g) => g.id === id);
  Rd.place = (id) => R.PLACES.find((p) => p.id === id);
  Rd.poiT = (id) => W.poi(id).t;
  Rd.regOpen = (reg) => !W.REG[reg].closed || !!Rd.S.open[reg];
  Rd.bossDone = (reg) => !!Rd.S.bosses[reg];
  Rd.hereReg = () => { const S = Rd.S, t = S.pos && W.at(S.pos.q, S.pos.r); return t ? t.reg : 'marsh'; };
  Rd.curReg = () => { const q = Rd.quest(); return (q && (q.all || q.boss || (q.cap && Rd.place(q.cap).reg))) || Rd.hereReg(); };

  /* What a patrol holds right now: a few Din and maybe a wild pet. It changes each time patrols come back (after a rest). */
  const groundOf = (t) => (W.nbs(t).some((n) => n.kind === 0) || t.kind === 1 ? 'shore' : t.kind === 3 ? 'woods' : t.kind === 4 ? 'hills' : 'meadow');
  Rd.foes = (g) => {
    const S = Rd.S, gen = (S.groups[g.id] && S.groups[g.id].gen) || 1;
    if (g.fixed) { const f = g.fixed; return { din: f.din.map((id) => ({ id, lvl: f.lv })), pet: f.pet ? { sp: f.pet, lvl: f.petLv } : null }; }
    const rnd = H.rng(W.hash(g.home.q * 31 + gen * 7, g.home.r * 17 + gen) * 1e9), P = Rd.place(g.place), n = g.guard ? 2 + (g.lv >= 4 ? 1 : 0) : g.lv <= 2 ? 1 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 2);
    const din = Array.from({ length: n }, () => ({ id: P.din[Math.floor(rnd() * P.din.length)], lvl: Math.max(1, g.lv - (rnd() < 0.4 ? 1 : 0)) }));
    const have = S.pets.length; if (have < 3 && rnd() > 0.1) din.length = Math.min(din.length, Math.max(1, have));
    if (Rd.has('quiet') && din.length > 1) din.length--;
    return { din, pet: null };
  };
  // A patrol is out on the map unless it was beaten since the last rest. Guards stay beaten; tutorial fights only show during their quest.
  Rd.groupLive = (g) => {
    const S = Rd.S, st = S.groups[g.id];
    if (g.tut) { const q = Rd.quest(); return !(st && st.beaten) && q && (g.id === 'tut1' ? q.id === 'fight' : q.id === 'friend'); }
    if (S.quest < 3 || g.home.closed) return false;   // the first three quests: only their own fights are out
    if (g.guard && S.caps[g.place]) return false;
    if (Rd.fenced() && W.hexDist(g.home, Rd.poiT('hush')) > Rd.quest().fence) return false;
    if (g.spare && !(st && st.on)) return false;
    return !(st && st.beaten);
  };
  Rd.liveGroups = () => Rd.GROUPS.filter(Rd.groupLive);

  /* ---------- pets ---------- */
  Rd.pet = (id) => Rd.S.pets.find((p) => p.id === id) || null;
  Rd.bandPets = () => Rd.S.band.map((id) => (id ? Rd.pet(id) : null));
  Rd.species = (p) => H.FORMS[p.form].sp;
  Rd.owns = (sp) => Rd.S.pets.some((p) => Rd.species(p) === sp);
  Rd.addPet = (sp, lvl) => {
    const S = Rd.S, pet = { id: S.nextId++, form: sp, t1: false, t2: false, rank: 0, gear: [null, null], lvl: lvl || 1, xp: 0 };
    S.pets.push(pet); S.seen[sp] = 1; S.book[sp] = 3; const i = S.band.indexOf(null); if (i >= 0) S.band[i] = pet.id; return pet;
  };
  Rd.setBand = (slot, petId) => { const S = Rd.S, was = S.band.indexOf(petId); if (was >= 0) S.band[was] = S.band[slot]; S.band[slot] = petId; };
  const petLevelUp = (pet, xp) => { let ups = 0; pet.xp += xp; while (pet.lvl < R.MAX_PET && pet.xp >= R.petNeed(pet.lvl)) { pet.xp -= R.petNeed(pet.lvl); pet.lvl++; ups++; } if (pet.lvl >= R.MAX_PET) pet.xp = 0; return ups; };
  Rd.gainPlayer = (xp) => { const S = Rd.S; let ups = 0; S.pxp += xp; while (S.plv < R.MAX_PLAYER && S.pxp >= R.playerNeed(S.plv)) { S.pxp -= R.playerNeed(S.plv); S.plv++; ups++; } return ups; };

  /* ---------- holdings, buildings and talents: what they add up to ---------- */
  Rd.has = (t) => !!Rd.S.talents[t];
  Rd.capsOf = (reg) => R.PLACES.filter((p) => p.cap && p.reg === reg).map((p) => p.id);
  Rd.capCount = (reg) => Rd.capsOf(reg || Rd.curReg()).filter((id) => Rd.S.caps[id]).length;
  Rd.capTotal = (reg) => Rd.capsOf(reg || Rd.curReg()).length;
  Rd.capAll = () => R.CAPS.filter((id) => Rd.S.caps[id]).length;
  Rd.bonus = () => {
    const S = Rd.S, b = { xp: 0, hp: 0, poise: 0, tempo: 0, join: 0, notes: 0, recover: 0 };
    for (const id of R.CAPS) if (S.caps[id]) {
      const P = Rd.place(id); for (const k in P.bonus) b[k] += P.bonus[k];
      b.notes += P.yield; for (const bid of S.builds[id] || []) { const B = R.BUILDS[bid]; b.notes += B.notes || 0; b.xp += B.xp || 0; b.hp += B.hp || 0; b.join += B.join || 0; b.recover += B.recover || 0; }
    }
    if (Rd.has('neighbour')) b.notes = Math.round(b.notes * 1.5);
    if (Rd.has('kind')) b.join += 0.05;
    if (Rd.has('charm')) b.join += 0.1;
    if (Rd.has('tough')) b.hp += 0.05;
    if (Rd.has('headline')) { b.hp += 0.1; b.xp += 0.1; }
    if (Rd.has('crier')) { b.poise += Rd.capAll(); b.hp += 0.02 * Rd.capAll(); }
    b.hp += 0.05 * Object.keys(S.bosses).length;   // each region's song, once its boss is gone
    return b;
  };
  Rd.buildCost = (bid) => Math.round(R.BUILDS[bid].cost * (Rd.has('hands') ? 0.75 : 1));
  Rd.slots = () => (Rd.has('expand') ? 4 : 3);
  Rd.buildOpen = (bid) => !R.BUILDS[bid].tech || Rd.has(R.BUILDS[bid].tech);
  Rd.build = (placeId, bid) => {
    const S = Rd.S, have = (S.builds[placeId] = S.builds[placeId] || []), c = Rd.buildCost(bid);
    if (!S.caps[placeId] || have.includes(bid) || S.notes < c || !Rd.buildOpen(bid) || have.length >= Rd.slots()) return false;
    S.notes -= c; have.push(bid); const B = R.BUILDS[bid]; if (B.echoOnce) S.echo += B.echoOnce; Rd.check('build'); return B.echoOnce ? { echo: B.echoOnce } : true;
  };
  // the tech tree: one point per player level; a node needs the ones above it
  Rd.tech = (id) => R.TECH.find((t) => t.id === id);
  Rd.spent = () => Object.keys(Rd.S.talents).reduce((a, id) => a + ((Rd.tech(id) || {}).cost || 1), 0);
  Rd.points = () => Math.max(0, Rd.S.plv - 1 - Rd.spent());
  Rd.techOpen = (t) => (t.any ? (t.req || []).some(Rd.has) : (t.req || []).every(Rd.has));
  Rd.canTech = (t) => !Rd.has(t.id) && Rd.techOpen(t) && Rd.points() >= t.cost;
  Rd.learn = (t) => { if (!Rd.canTech(t)) return false; Rd.S.talents[t.id] = 1; Rd.check('talent'); Rd.save(); return true; };

  /* ---------- join chances ---------- */
  Rd.joinChance = (sp, dinFirst) => {
    const S = Rd.S, J = R.JOIN, bandHas = Rd.bandPets().some((p) => p && Rd.species(p) === sp);
    const parts = [['Base', J.base]];
    if (dinFirst) parts.push(['Din beaten first', J.dinFirst]);
    if (bandHas) parts.push(['Same pet in your band', J.same]);
    const m = Math.min(J.meetMax, (S.meets[sp] || 0) * J.perMeet); if (m) parts.push(['Met before', m]);
    const b = Rd.bonus().join; if (b) parts.push(['Holdings and talents', b]);
    return { parts, total: Math.min(1, parts.reduce((a, p) => a + p[1], 0)) };
  };

  /* ---------- battles ---------- */
  // fight: what is about to be fought. kind: group, keeper, boss, chapel, glade.
  // A wild pet is never shown on the map: it may turn up with the Din when the fight starts.
  Rd.fightGroup = (g) => { const f = Rd.foes(g); let pet = f.pet; if (!pet && !g.guard && !g.fixed && Math.random() < R.WILD_CHANCE + (Rd.has('lure') ? 0.15 : 0)) { const pool = R.WILD[g.home.reg][groundOf(g.home)]; pet = { sp: pool[Math.floor(Math.random() * pool.length)], lvl: g.lv }; if (Rd.S.pets.length < 3 && f.din.length > 1) f.din.pop(); } Rd.S.fight = { kind: 'group', id: g.id, din: f.din, pet }; Rd.save(); };
  Rd.fightKeeper = (placeId) => { const P = Rd.place(placeId); Rd.S.fight = { kind: 'keeper', id: placeId, din: [{ id: P.keeper, lvl: P.lv[1], loud: 1 }, { id: P.din[0], lvl: P.lv[0] }] }; Rd.save(); };
  Rd.fightBoss = (id) => { const P = Rd.place(id || 'lily'); Rd.S.fight = { kind: 'boss', id: P.id, boss: 1, din: [{ id: P.boss, lvl: P.lv[0] }].concat(P.adds.map((a) => ({ id: a, lvl: P.lv[1] }))) }; Rd.save(); };
  Rd.fightGlade = (id) => { const P = Rd.place(id || 'glade'); Rd.S.fight = { kind: 'glade', id: P.id, din: [], pet: { sp: P.pet, lvl: P.lv, sure: !Rd.owns(P.pet) } }; Rd.save(); };
  // dungeons: the chapel keeps its old save slot; the others live in S.dung
  Rd.ds = (dg) => (!dg || dg === 'chapel' ? Rd.S.chapel : (Rd.S.dung[dg] = Rd.S.dung[dg] || { room: 0, cleared: 0, runs: 0 }));
  Rd.fightRoom = (i, dg) => { dg = dg || 'chapel'; const D = R.DUNGEONS[dg], rm = D.rooms[i]; Rd.S.fight = rm.t === 'boss' ? { kind: 'chapel', dg, room: i, boss: 1, din: [{ id: rm.boss, lvl: rm.lv }].concat(rm.adds.map((a) => ({ id: a, lvl: rm.lv - 1 }))) }
      : { kind: 'chapel', dg, room: i, din: rm.din.map((id, k) => ({ id, lvl: rm.lv, loud: rm.loud && k === 0 })), pet: Math.random() < D.petChance ? { sp: D.pet, lvl: rm.lv } : null }; Rd.save(); };
  Rd.stage = () => {
    const S = Rd.S, f = S.fight, t = S.pos && W.at(S.pos.q, S.pos.r), reg = t ? t.reg : 'marsh', sing = !!(S.bosses[reg] || (t && t.owner && S.caps[t.owner]) || (f && f.kind === 'chapel' && Rd.ds(f.dg).cleared));
    return { region: f && f.kind === 'chapel' ? 'caves' : R.REGIONS[reg].bg, boss: !!(f && f.boss), level: f ? Math.max(...f.din.map((d) => d.lvl), f.pet ? f.pet.lvl : 1) : 1, sing };
  };
  Rd.startBattle = (rnd) => {
    const S = Rd.S, f = S.fight, b = Rd.bonus(), sg = f.kind === 'siege' && S.siege, pets = Rd.bandPets().map((p) => (p && sg && Rd.siegeHp(p) <= 0 ? null : p));
    const allies = pets.map((p) => { if (!p) return null; const u = H.buildPetUnit(p, p.lvl, S); u.perks = u.perks.concat([{ mod: { hp: b.hp, poise: b.poise, tempo: b.tempo } }]); if (Rd.has('opener')) u.perks.push({ startGauge: 0.3 }); return u; });
    if (f.pet && f.din.length > 2) f.din = f.din.slice(0, 2);   // three on a side at most: with a wild pet, two Din
    const enemies = f.din.map((d) => H.buildDinUnit(d.id, d.lvl, d.loud));
    if (f.pet) { const u = H.buildRivalUnit(f.pet.sp, f.pet.lvl, 0.85); u.name = H.T('Wild {pet}', { pet: H.FORMS[f.pet.sp].n }); u.wild = f.pet.sp; enemies.push(u); S.book[f.pet.sp] = Math.max(S.book[f.pet.sp] || 0, 2); }
    const live = pets.filter(Boolean), ens = live.length === 3 ? H.ensembleOf(live.map((p) => H.SPECIES[Rd.species(p)].family)) : null;
    const battle = new H.Battle({ allies, enemies, rng: rnd, ensemble: ens ? ens.id : null });
    for (const u of battle.units) { if (u.side === 0 && u.petId == null && pets[u.slot]) u.petId = pets[u.slot].id; if (u.spec && u.spec.wild) u.wild = u.spec.wild; }   // the battle copies only some fields from what it is given   // which pet is which, for health that carries over
    if (sg) for (const u of battle.units) if (u.side === 0 && u.petId) u.hp = Math.max(1, Math.round(u.max * Rd.siegeHp(Rd.pet(u.petId))));
    // note who falls in which order: a wild pet is easier to win over once its Din are beaten
    battle.fallOrder = []; const emit = battle.emit.bind(battle);
    battle.emit = (e) => { emit(e); if (e.t !== 'fall') return; battle.fallOrder.push(e.u); const foes = battle.units.filter((u) => u.side === 1);
      if (foes.some((u) => u.wild && u.alive) && foes.every((u) => u.wild || !u.alive)) for (const u of foes) if (u.wild && u.alive) { u.alive = false; u.hp = 0; u.calmed = true; battle.calmed = true; emit({ t: 'fall', u: u.uid }); } };
    return battle;
  };
  // The result of a fight. Returns everything the result sheet shows.
  Rd.finishBattle = (win, battle, rnd) => {
    const S = Rd.S, f = S.fight, out = { win, kind: f.kind, room: f.room, notes: 0, pxp: 0, pets: [], item: null, wild: null, capture: null, boss: false };
    rnd = rnd || Math.random; S.fight = null;
    if (!win) { out.back = S.lastVenue; out.dg = f.dg; if (f.kind === 'chapel') Rd.ds(f.dg).room = 0; if (f.kind === 'siege') { out.siegeLost = f.id; S.siege = null; } Rd.save(); return out; }
    S.wins++;
    const b = Rd.bonus(), mult = (d) => (d.loud ? 1.5 : 1) * (H.DIN[d.id] && H.DIN[d.id].boss ? 3 : 1);
    let xp = 0; for (const d of f.din) { xp += R.dinXp(d.lvl) * mult(d); out.notes += Math.round(R.dinNotes(d.lvl) * mult(d)); }
    if (f.pet) xp += R.dinXp(f.pet.lvl);
    xp = Math.round(xp * (1 + b.xp)); out.notes += b.notes; out.holdNotes = b.notes;
    const inBand = Rd.bandPets().filter(Boolean);
    for (const p of S.pets) { const g = inBand.includes(p) ? xp : Rd.has('warmup') ? Math.round(xp / 2) : 0; if (!g) continue; const ups = petLevelUp(p, g); out.pets.push({ id: p.id, xp: g, ups, band: inBand.includes(p) }); }
    S.notes += out.notes;
    out.pxp = Math.round(f.din.reduce((a, d) => a + d.lvl * 1.5 * mult(d), 0) + (f.pet ? f.pet.lvl * 1.5 : 0)); out.pups = Rd.gainPlayer(out.pxp);
    if (rnd() < R.DROP) out.item = Rd.addItem(rnd() < 0.8 ? 'c' : 'r', rnd);
    // a wild pet: maybe it joins
    if (f.pet) {
      const sp = f.pet.sp, wildU = battle && battle.units.find((u) => u.wild), din = battle ? battle.units.filter((u) => u.side === 1 && !u.wild) : [];
      const dinFirst = !!(battle && battle.calmed);
      const tutorial = f.kind === 'group' && f.id === 'tut2';
      const ch = Rd.joinChance(sp, dinFirst), sure = tutorial || f.pet.sure, joined = sure || rnd() < ch.total;
      out.wild = { sp, lvl: f.pet.lvl, chance: sure ? 1 : ch.total, parts: ch.parts, joined, sure };
      if (joined) { if (Rd.owns(sp)) { S.petEcho[sp] = (S.petEcho[sp] || 0) + 1; out.wild.dup = true; S.book[sp] = 3; } else out.wild.pet = Rd.addPet(sp, f.pet.lvl).id; S.meets[sp] = 0; }
      else S.meets[sp] = (S.meets[sp] || 0) + 1;
    }
    // what the fight was for
    if (f.kind === 'group') { const st = (S.groups[f.id] = S.groups[f.id] || { gen: S.gen }); st.beaten = 1; const g0 = Rd.group(f.id);
      if (g0 && !g0.guard && !g0.tut) { const here = S.pos && W.at(S.pos.q, S.pos.r), opts = Rd.GROUPS.filter((g) => !g.guard && !g.tut && g !== g0 && !g.home.closed && g.home.reg === g0.home.reg && !Rd.groupLive(g) && (!here || W.hexDist(g.home, here) >= 3)); const nearDoor = (g) => R.CAPS.some((id) => !S.caps[id] && W.hexDist(g.home, Rd.poiT(id)) <= 2), pool = opts.filter((g) => g.place === g0.place && !nearDoor(g)), n = pool[Math.floor(rnd() * pool.length)]; if (n) S.groups[n.id] = { gen: ++S.gen, beaten: 0, on: 1 }; } }
    if (f.kind === 'siege') {
      // health carries on: what each pet has left, plus a fifth back. A pet that fell stays down until the fountain.
      const sg = S.siege; out.hpBefore = {}; out.hpAfter = {};
      for (const p of Rd.bandPets().filter(Boolean)) { const u = battle && battle.units.find((x) => x.side === 0 && x.petId === p.id); const was = Rd.siegeHp(p); out.hpBefore[p.id] = u ? (u.alive ? u.hp / u.max : 0) : was; const back = R.SIEGE.recover + (Rd.has('encore') ? 0.1 : 0) + Rd.bonus().recover; sg.hp[p.id] = u ? (u.alive ? Math.min(1, u.hp / u.max + back) : Rd.has('rally') ? 0.1 : 0) : was; out.hpAfter[p.id] = sg.hp[p.id]; }
      sg.room = f.room + 1; out.siegeRoom = sg.room;
      if (f.keeper) { S.caps[f.id] = 1; out.capture = f.id; out.siegeWon = f.id; S.lastVenue = f.id; S.siege = null; const we = R.WAKE_ECHO[Rd.place(f.id).size] || 1; S.echo += we; out.echo = (out.echo || 0) + we; out.pups += Rd.gainPlayer(R.SIEGE.xp); out.pxp += R.SIEGE.xp; }
    }
    if (f.kind === 'keeper') { S.caps[f.id] = 1; out.capture = f.id; S.lastVenue = f.id; out.pups += Rd.gainPlayer(50); out.pxp += 50; }
    if (f.kind === 'boss') { const reg = Rd.place(f.id).reg, nx = R.REGIONS[reg].opens; S.bosses[reg] = 1; if (reg === 'marsh') S.boss = 1; if (nx) { S.open[nx] = 1; W.setOpen(S.open); out.opens = nx; } out.boss = true; out.bossReg = reg; S.shells += 1; out.shellOpen = Rd.openShell(rnd); S.echo += 3; out.echo = 3; }
    if (f.kind === 'glade') { S.found[f.id] = 1; }
    if (f.kind === 'chapel') { const DS = Rd.ds(f.dg); DS.room = f.room + 1; out.chapelNext = DS.room; out.dg = f.dg || 'chapel'; }
    Rd.check('battle', out); Rd.save(); return out;
  };

  /* ---------- sieges: taking a place is a run of battles to its keep ---------- */
  // rooms: fights on the way in, a well that heals, and the keeper at the end. Health carries over between them.
  Rd.siegeRooms = (id) => {
    const P = Rd.place(id), [lo, hi] = P.lv, mid = Math.round((lo + hi) / 2), d = P.din, small = id === 'hush';
    if (small) return [{ t: 'fight', at: 'gate', din: [d[0]], lv: lo }, { t: 'heal', amt: 0.4 }, { t: 'keeper', din: [P.keeper, d[1]], lv: hi }];
    const up = R.SIEGE.up;
    return [{ t: 'fight', at: 'gate', din: [d[0], d[1], d[2]], lv: lo + up }, { t: 'fight', at: 'yard', din: [d[1], d[2], d[0]], lv: mid + up }, { t: 'heal', amt: R.SIEGE.heal },
      { t: 'fight', at: 'tower', din: [d[2], d[0], d[1]], lv: hi + up, loud: 1 }, { t: 'keeper', din: [P.keeper, d[0], d[2]], lv: hi + up + 1 }];
  };
  Rd.siegeHp = (p) => { const sg = Rd.S.siege; return sg && p && sg.hp[p.id] != null ? sg.hp[p.id] : 1; };
  Rd.siegeStart = (id) => { const S = Rd.S; S.siege = { id, room: 0, hp: {} }; for (const p of Rd.bandPets().filter(Boolean)) S.siege.hp[p.id] = 1; Rd.save(); };
  Rd.siegeAlive = () => Rd.bandPets().some((p) => p && Rd.siegeHp(p) > 0);
  Rd.siegeHeal = () => {
    const S = Rd.S, sg = S.siege, rm = Rd.siegeRooms(sg.id)[sg.room], out = {};
    for (const p of Rd.bandPets().filter(Boolean)) { const was = Rd.siegeHp(p); sg.hp[p.id] = Math.min(1, Math.max(was, 0) + rm.amt); out[p.id] = [was, sg.hp[p.id]]; }
    sg.room++; Rd.save(); return out;
  };
  Rd.fightSiege = () => {
    const S = Rd.S, sg = S.siege, rm = Rd.siegeRooms(sg.id)[sg.room], have = S.pets.length;
    let din = rm.din.map((id, k) => ({ id, lvl: rm.lv - (rm.t === 'keeper' && k ? 1 : 0), loud: (rm.t === 'keeper' && k === 0) || (rm.loud && k === 0) ? 1 : 0 }));
    if (have < 3 && rm.t !== 'keeper') din = din.slice(0, Math.max(1, have));
    S.fight = { kind: 'siege', id: sg.id, room: sg.room, keeper: rm.t === 'keeper', boss: rm.t === 'keeper', din }; Rd.save();
  };
  Rd.siegeLeave = () => { Rd.S.siege = null; Rd.save(); };

  /* ---------- the chapel ---------- */
  Rd.chapelStart = (dg) => { Rd.ds(dg).room = 0; Rd.save(); };
  Rd.chapelChest = (i, rnd, dg) => {
    const S = Rd.S, DS = Rd.ds(dg), rm = R.DUNGEONS[dg || 'chapel'].rooms[i], first = !DS.cleared, out = { notes: Math.round(rm.notes * (first ? 1 : 0.5) * (Rd.has('nose') ? 2 : 1)) };
    S.notes += out.notes; if (rm.item && first) out.item = Rd.addItem(rm.item, rnd || Math.random); DS.room = i + 1; Rd.save(); return out;
  };
  Rd.chapelDone = (dg) => {
    const S = Rd.S, DS = Rd.ds(dg), D = R.DUNGEONS[dg || 'chapel'], first = !DS.cleared, out = { first, echo: 0 };
    if (first) { DS.cleared = 1; S.echo += D.reward.echo; out.echo = D.reward.echo; S.shells += D.reward.shells; out.shell = Rd.openShell(); }
    DS.runs++; DS.room = 0; Rd.check('chapel'); Rd.save(); return out;
  };

  /* ---------- gear ---------- */
  Rd.addItem = (rar, rnd) => { const S = Rd.S, keys = Object.keys(H.ITEM_TYPES), it = { id: S.nextItem++, rar, type: keys[Math.floor((rnd || Math.random)() * keys.length)] }; S.items.push(it); return it; };
  Rd.itemOwner = (id) => Rd.S.pets.find((p) => p.gear.includes(id)) || null;
  Rd.upgradeCost = (it) => R.UPGRADE[it.rar] || null;
  Rd.canUpgrade = (it) => { const c = Rd.upgradeCost(it), S = Rd.S; return !!c && S.notes >= c.notes && S.echo >= (c.echo || 0) && (it.rar !== 'e' || H.freeLegends(S, it.type).length > 0); };
  Rd.upgrade = (it, rnd) => {
    if (!Rd.canUpgrade(it)) return false; const S = Rd.S, c = Rd.upgradeCost(it); S.notes -= c.notes; S.echo -= c.echo || 0;
    it.rar = c.to; if (it.rar === 'l') { const free = H.freeLegends(S, it.type); it.leg = free[Math.floor((rnd || Math.random)() * free.length)]; }
    Rd.check('upgrade'); return true;
  };
  Rd.equip = (pet, slot, id) => { for (const p of Rd.S.pets) p.gear = p.gear.map((g) => (g === id ? null : g)); pet.gear[slot] = id; };

  /* ---------- evolving: a pet needs the level and the echoes ---------- */
  Rd.evoCheck = (pet, formId) => {
    const f = H.FORMS[formId], need = R.EVO_LV[f.tier] || 99;
    const c = H.evoCheck(Rd.S, pet, formId);
    return pet.lvl < need ? Object.assign({}, c, { ok: false, lv: need }) : c;
  };
  Rd.evolve = (pet, formId) => Rd.evoCheck(pet, formId).ok && H.evolve(Rd.S, pet, formId);

  /* ---------- shells ---------- */
  Rd.shellPrice = () => Math.round(R.SHELL_PRICE * (1 + R.SHELL_STEP * Rd.S.bought) * (Rd.has('haggle') ? 0.75 : 1));
  Rd.buyShell = () => { const S = Rd.S, c = Rd.shellPrice(); if (S.notes < c) return null; S.notes -= c; S.bought++; S.shells++; const r = Rd.openShell(); Rd.save(); return r; };
  Rd.openShell = (rnd) => {
    const S = Rd.S; if (S.shells <= 0) return null; S.shells--;
    const sp = H.SPECIES_ORDER[Math.floor((rnd || Math.random)() * H.SPECIES_ORDER.length)];
    if (Rd.owns(sp)) { S.petEcho[sp] = (S.petEcho[sp] || 0) + H.ECHO_DUP; return { sp, dup: true }; }
    const lead = Rd.S.pets.reduce((m, p) => Math.max(m, p.lvl), 1); return { sp, pet: Rd.addPet(sp, Math.max(1, lead - 2)) };
  };
  Rd.chooseStarter = (sp) => { const S = Rd.S; if (S.pets.length) return null; S.started = 1; const p = Rd.addPet(sp, R.START_LV); S.pos = { q: Rd.poiT('hush').q, r: Rd.poiT('hush').r }; Rd.save(); return p; };

  /* ---------- the map: walking, secrets, resting ---------- */
  Rd.fenced = () => { const q = Rd.quest(); return !!(q && q.fence); };
  Rd.allowed = (t) => W.walk(t) && (!Rd.fenced() || W.hexDist(t, Rd.poiT('hush')) <= Rd.quest().fence);
  Rd.enter = (t) => {
    const S = Rd.S, out = { found: [] }; S.pos = { q: t.q, r: t.r };
    for (const u of W.nbs(t).concat([t])) S.hum[W.key(u.q, u.r)] = 1;
    const reach = Rd.has('ears') ? 4 : 2;
    for (const P of R.PLACES.filter((p) => p.secret)) { const pt = Rd.poiT(P.id); if (!S.found[P.id + '_seen'] && W.hexDist(pt, t) <= reach) { S.found[P.id + '_seen'] = 1; out.found.push(P.id); } }
    // book: wild pets the band walks past are seen
    for (const g of Rd.liveGroups()) if (W.hexDist(g.home, t) <= 3) { const f = Rd.foes(g); if (f.pet && !S.book[f.pet.sp]) S.book[f.pet.sp] = 1; }
    if (Rd.quest() && Rd.quest().id === 'walk' && W.hexDist(t, Rd.BEND) <= 1) Rd.check('walk');
    Rd.save(); return out;
  };
  Rd.takePage = (id) => { const S = Rd.S; if (S.found[id]) return null; S.found[id] = 1; S.echo += 1; S.notes += 30; const ups = Rd.gainPlayer(30); Rd.save(); return { echo: 1, notes: 30, pxp: 30, ups }; };
  Rd.rest = (placeId) => {
    const S = Rd.S; S.lastVenue = placeId; S.gen++;
    for (const g of Rd.GROUPS) if (!g.guard && !g.tut && S.groups[g.id] && S.groups[g.id].beaten) S.groups[g.id] = { gen: S.gen, beaten: 0, on: g.spare ? 0 : 1 };
    Rd.save();
  };
  Rd.guardsLeft = (placeId) => Rd.GROUPS.filter((g) => g.place === placeId && g.guard && !(Rd.S.groups[g.id] && Rd.S.groups[g.id].beaten)).length;
  Rd.bossOpen = (reg) => { reg = reg || Rd.curReg(); return Rd.capCount(reg) === Rd.capTotal(reg); };

  /* ---------- the songbook ---------- */
  Rd.bookFlag = (reg) => (reg && reg !== 'marsh' ? 'book_' + reg : 'book');
  Rd.bookDone = (reg) => R.BOOKS[reg || 'marsh'].every((sp) => Rd.S.book[sp] === 3);
  Rd.claimBook = (reg) => { const S = Rd.S, fl = Rd.bookFlag(reg); if (!Rd.bookDone(reg) || S.flags[fl]) return false; S.flags[fl] = 1; S.shells++; const r = Rd.openShell(); Rd.save(); return r; };

  /* ---------- borrowed main-game screens: the fields they read ---------- */
  Rd.view = (main) => {
    const S = Rd.S;
    if (!Object.getOwnPropertyDescriptor(S, 'team')) Object.defineProperty(S, 'team', { get: () => S.band, set: (v) => { S.band = v; }, enumerable: false, configurable: true });
    Object.defineProperty(S, 'settings', { get: () => (main && main.settings) || {}, enumerable: false, configurable: true });
    return S;
  };

  /* ---------- records: achievements with a reward each ---------- */
  Rd.recState = (r) => (Rd.S.recs[r.id] ? 'claimed' : (() => { const [a, b] = r.prog(Rd.S); return a >= b ? 'ready' : 'open'; })());
  Rd.recsReady = () => R.RECORDS.some((r) => Rd.recState(r) === 'ready');
  Rd.claimRec = (id) => {
    const S = Rd.S, r = R.RECORDS.find((x) => x.id === id); if (!r || Rd.recState(r) !== 'ready') return null;
    S.recs[id] = 1; S.echo += r.echo || 0; S.notes += r.notes || 0; let shell = null; if (r.shells) { S.shells += r.shells; shell = Rd.openShell(); } Rd.save(); return { r, shell };
  };

  /* ---------- quests ---------- */
  Rd.quest = () => R.QUESTS[Rd.S.quest] || null;
  // Something happened: does it finish the current quest? Returns the finished quest (and pays it), or null.
  Rd.done = [];
  Rd.check = (ev) => {
    const S = Rd.S, q = Rd.quest(); if (!q || q.end) return null;
    const ok = { walk: ev === 'walk', fight: S.groups.tut1 && S.groups.tut1.beaten, friend: S.groups.tut2 && S.groups.tut2.beaten, wake: S.caps.hush, talent: Object.keys(S.talents).length > 0,
      build: (S.builds.hush || []).includes('windmill'), smith: ev === 'upgrade' || S.flags.upgraded, chapel: S.chapel.cleared }[q.id] || (q.all && Rd.bossOpen(q.all)) || (q.boss && Rd.bossDone(q.boss)) || (q.cap && S.caps[q.cap]);
    if (ev === 'upgrade') S.flags.upgraded = 1;
    if (!ok) return null;
    S.quest++; S.notes += q.notes || 0; S.echo += q.echo || 0; const ups = Rd.gainPlayer(q.xp || 0);
    const next = Rd.quest(); if (next && next.gift && !S.flags['gift_' + next.id]) { S.flags['gift_' + next.id] = 1; const it = { id: S.nextItem++, rar: 'c', type: next.gift }; S.items.push(it); }
    Rd.done.push({ q, ups }); Rd.save();
    // quests can finish one after another (a talent picked early, say)
    Rd.check('');
    return q;
  };
  Rd.takeDone = () => { const d = Rd.done; Rd.done = []; return d; };
})(typeof window !== 'undefined' ? (window.H = window.H || {}) : (globalThis.H = globalThis.H || {}));
