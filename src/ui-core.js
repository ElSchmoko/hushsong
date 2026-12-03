/* Hushsong — interface plumbing: sizing, saving, navigation, shared pieces. */
(function (H) {
  'use strict';
  const tr = (s, v) => H.T(s, v);
  const A = H.Art, Au = H.Audio;
  const UI = (H.UI = { screens: {}, cur: null, W: 180, Hh: 300, u: 2, frame: 0 });
  const SAVE_KEY = 'hushsong.save.v4', OLD_KEY = 'hushsong.save.v3';

  const el = (UI.el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; });
  UI.add = (parent, ...kids) => { for (const k of kids.flat()) if (k) parent.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); return parent; };
  UI.box = (cls, ...kids) => UI.add(el('div', cls), ...kids);
  UI.txt = (cls, html) => el('div', cls, html);
  UI.icon = (key, scale) => A.el(key, scale || 1);
  UI.sp = (key, scale, opts) => { const c = A.el(key, scale || 1, Object.assign({ anim: true }, opts || {})); c.classList.add('spr'); return c; };
  UI.key = (label, fn, cls, note) => { const b = el('button', 'key ' + (cls || ''), label); b.type = 'button'; b.addEventListener('click', (e) => { if (b.disabled) return; Au.sfx('tap', note); fn(e); }); return b; };
  // An onboarding pointer: a pulsing ring, a bouncing arrow and a short label saying what to do there.
  UI.coach = (b, on, text) => {
    if (!on) return b; b.classList.add('coach'); const t = el('span', 'coachtip', text); b.appendChild(t);
    // keep the label on screen when the thing it points at sits near an edge
    requestAnimationFrame(() => { const g = document.getElementById('game'); if (!g || !t.isConnected) return; const G = g.getBoundingClientRect(), R = t.getBoundingClientRect(), pad = UI.u * 4;
      const dx = R.left < G.left + pad ? G.left + pad - R.left : R.right > G.right - pad ? G.right - pad - R.right : 0; if (dx) t.style.marginLeft = dx + 'px'; });
    return b;
  };
  UI.gearKey = (fn) => { const b = UI.key('', fn, 'sm menuk'); b.appendChild(UI.icon('ic_gear')); b.setAttribute('aria-label', tr('Menu')); return b; };
  UI.bgEl = (k, w, h, hf, mode) => { const src = A.bgMode(k, w, h, hf, mode), c = A.make(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); c.className = 'bgc'; c.style.width = `calc(var(--u) * ${w})`; c.style.height = `calc(var(--u) * ${h})`; return c; };

  // status names in move text, picked out in bold; built again when the language changes
  let stRe = null, stBad = null, stLang = '';
  const stBuild = () => {
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), names = Object.values(H.STATUS).map((s) => esc(s.n)).sort((a, b) => b.length - a.length).join('|');
    const cjk = H.lang === 'ja' || H.lang === 'zh' || H.lang === 'ko';
    stRe = new RegExp(cjk ? '(' + names + ')' : '(?<![\\p{L}])(' + names + ')(?![\\p{L}])', 'gu');
    stBad = new Set(Object.values(H.STATUS).filter((s) => !s.buff).map((s) => s.n)); stLang = H.lang;
  };
  UI.rich = (s) => { if (stLang !== H.lang || !stRe) stBuild(); return String(s).replace(stRe, (m) => `<b class="st ${stBad.has(m) ? 'bad' : ''}">${m}</b>`); };
  UI.famChip = (fam) => UI.add(el('span', 'chip ' + fam), UI.icon('fam_' + fam), H.FAMILIES[fam].n);
  UI.roleChip = (role) => UI.add(el('span', 'chip'), UI.icon('role_' + role), H.ROLES[role].n);
  // a row of stat cells: [[value, English label], …]
  UI.statsHTML = (cells) => cells.map(([v, l]) => `<div><b>${v}</b><span class="label">${H.T(l)}</span></div>`).join('');
  UI.fmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'k' : String(n));
  UI.purse = (icon, n, label) => { const p = UI.add(el('span', 'purse'), UI.icon(icon), el('span', 'pn', typeof n === 'number' ? UI.fmt(n) : String(n))); if (label) p.setAttribute('aria-label', label + ': ' + n); return p; };
  UI.notes = (n) => UI.purse('ic_note', n, tr('Notes'));
  UI.echoes = (n) => UI.purse('ic_echo', n, tr('Echoes'));
  // the two currencies, shown at the top of every menu
  UI.wallet = () => [UI.notes(UI.S.notes), UI.echoes(UI.S.echo || 0)];
  // The first time echoes turn up, a few words on what they are for.
  // The first time each kind of echo turns up, a few words on what it is for. pet: whose echoes they are (from a shell).
  UI.echoIntro = (pet) => {
    const S = UI.S, k = pet ? 'petEchoIntro' : 'echoIntro'; if (S.flags[k]) return null; S.flags[k] = 1; const n = pet && H.FORMS[H.petSpecies(pet)].n;
    return UI.add(el('div', 'echointro'), UI.icon('ic_echo', 1.4), UI.add(el('div', 'grow'), el('b', '', pet ? tr('You found {n} echoes!', { n }) : tr('You found an echo!')),
      el('div', 'small', pet ? tr('They help {n} evolve, and later buy stars.', { n }) : tr('Plain echoes help any pet evolve. Spend them on a pet\'s page.')))); };
  // after a level up: the modes that just opened
  UI.unlockNote = (ups) => { const S = UI.S, from = S.level - (ups || 0), got = [[H.DAILY.unlock, H.T.k('Daily Gig')], [H.SOLO.unlock, H.T.k('Solo')], [H.ENCORE.unlock, H.T.k('Encore')], [H.TOUR.unlock, H.T.k('Tour')], [H.PVP.unlock, H.T.k('Battle of the Bands')]].filter(([lv]) => from < lv && S.level >= lv); return got.length ? UI.add(el('div', 'unlocked'), UI.icon('ic_bang', 0.9), el('span', '', tr('<b>New on Home:</b> {modes}', { modes: H.T.list(got.map((x) => tr(x[1]))) }))) : null; };
  // a slim row of rewards along a line: [{ k: what it is for, icon, n: how much, got }]. A paid one shows a tick.
  UI.track = (steps, cls) => { const t = el('div', 'rtrack ' + (cls || '')); steps.forEach((x) => { const p = el('span', 'rt' + (x.got ? ' got' : '') + (x.wide ? ' wide' : '')); if (x.k != null) p.appendChild(el('i', '', String(x.k))); p.appendChild(UI.icon(x.got ? 'ic_check' : x.icon, x.got ? 0.62 : 0.6)); if (x.n != null) p.appendChild(el('b', '', String(x.n))); p.setAttribute('aria-label', x.got ? tr('{label}, paid', { label: x.label || '' }) : x.label || ''); t.appendChild(p); }); return t; };
  // celebrations: confetti bursting from the middle, or raining from the top; a rubber stamp that lands with a thump
  UI.confetti = (n, rain) => {
    const g = document.getElementById('game'); if (!g || window.__hsSpeed) return; const c = el('div', 'confetti' + (rain ? ' rain' : '')), cols = ['#ff6b5e', '#ffc928', '#2fd0d0', '#6fd46a', '#c88af8', '#ff9ad8', '#ffffff'];
    for (let i = 0; i < n; i++) { const b = el('i'), a = Math.random() * 6.283, r = 40 + Math.random() * 70; b.style.background = cols[i % cols.length]; b.style.setProperty('--dx', (rain ? (Math.random() - 0.5) * 60 : Math.cos(a) * r) + 'px'); b.style.setProperty('--dy', (rain ? 0 : Math.sin(a) * r * 0.8 - 40) + 'px'); b.style.setProperty('--r', Math.round((Math.random() - 0.5) * 1080) + 'deg');
      if (rain) { b.style.left = Math.random() * 100 + '%'; b.style.animationDelay = Math.random() * 2.2 + 's'; b.style.animationDuration = 2.4 + Math.random() * 1.6 + 's'; } else b.style.animationDelay = Math.random() * 0.12 + 's';
      if (i % 3 === 0) b.style.borderRadius = '50%'; c.appendChild(b); }
    g.appendChild(c); setTimeout(() => c.remove(), rain ? 6500 : 2400);
  };
  UI.stamp = (text, cls) => { const s = el('div', 'stampmark ' + (cls || ''), text); if (!window.__hsSpeed) setTimeout(() => Au.sfx('stamp'), 260); return s; };
  UI.stars = (rank) => (rank ? UI.add(el('span', 'chip'), UI.icon('ic_star'), String(rank)) : null);
  // an equipment row: icon, name, rarity, what it does
  UI.itemRow = (it, tag, right) => { const b = el(tag || 'div', 'item r-' + it.rar); if (tag === 'button') b.type = 'button'; UI.add(b, UI.icon(A.itemIcon(it), 1.25), el('div', 'grow', `<div class="rar">${H.RARITY[it.rar].n}</div><b>${H.itemName(it)}</b><div>${H.itemText(it)}</div>`)); if (right) { right.classList.add('who'); b.appendChild(right); } return b; };
  // the tab bar under the main screens
  /* The Roads preview borrows the Band, Pets, Pet and Bag screens: while it is open, UI.S is its own save
     (with the main save's settings), and UI.mainS keeps the main save safe. Battles always see the main save. */
  const SHARED = { team: 1, pets: 1, pet: 1, bag: 1 };
  UI.mainS = null; UI.rdOn = false;
  UI.useRoads = (on) => {
    if (on && H.Roads) { if (!H.Roads.S) H.Roads.load(); if (!UI.mainS) UI.mainS = UI.S; UI.S = H.Roads.view(UI.mainS); }
    else if (!on && UI.mainS) { UI.S = UI.mainS; UI.mainS = null; }
  };
  const roadsNav = (cur) => {
    const Rd = H.Roads, R0 = H.ROADS, RS = Rd.S, n = el('div', 'nav rdnav');
    const evo = RS.pets.some((p) => H.nextForms(p).some((k) => Rd.evoCheck(p, k).ok)) || Object.keys(H.ROADS.BOOKS).some((r) => Rd.regOpen(r) && Rd.bookDone(r) && !RS.flags[Rd.bookFlag(r)]);
    for (const [id, icon, name, pip] of [['roads', 'ic_home', tr('Map'), 0], ['team', 'ic_team', tr('Band'), 0], ['pets', 'ic_pets', tr('Pets'), evo ? '!' : 0], ['bag', 'ic_bag', tr('Bag'), H.mergeGroups(RS).length ? '!' : 0], ['roadstech', 'ic_star', tr('Talents'), Rd.points() > 0 && R0.TECH.some(Rd.canTech) ? Rd.points() : 0], ['roadsrecords', 'ic_record', tr('Records'), Rd.recsReady() ? '!' : 0]]) {
      const b = el('button', 'tab' + (id === cur ? ' on' : '')); b.type = 'button'; if (id === cur) b.setAttribute('aria-current', 'page'); UI.add(b, UI.icon(icon, 1), el('span', '', name)); if (pip) b.appendChild(el('span', 'pip', String(pip)));
      b.addEventListener('click', () => { if (id === cur) return; Au.sfx('tap'); UI.go(id, {}); }); n.appendChild(b);
    }
    return n;
  };
  UI.nav = (cur) => {
    if (UI.mainS) return roadsNav(cur);
    const S = UI.S, n = el('div', 'nav');
    for (const [id, icon, name, pip] of [['home', 'ic_home', tr('Home'), H.recordsReady(S) ? '!' : 0], ['team', 'ic_team', tr('Band'), 0], ['pets', 'ic_pets', tr('Pets'), H.canEvolveAny(S) ? '!' : 0], ['shells', 'ic_shell', tr('Shells'), S.shells], ['bag', 'ic_bag', tr('Bag'), H.mergeGroups(S).length ? '!' : 0]]) {
      const b = el('button', 'tab' + (id === cur ? ' on' : '')); b.type = 'button'; if (id === cur) b.setAttribute('aria-current', 'page'); UI.add(b, UI.icon(icon, icon === 'ic_shell' ? 1.16 : 1), el('span', '', name)); if (pip) b.appendChild(el('span', 'pip', String(pip))); UI.coach(b, id === 'shells' && S.flags.coach === 'shell' && cur !== 'shells', tr('Open your shell here'));
      b.addEventListener('click', () => { if (id === cur) return; Au.sfx('tap'); UI.go(id, {}); }); n.appendChild(b);
    }
    return n;
  };
  UI.moveCard = (kind, ab, isNew) => {
    const names = { beat: tr('Basic'), phrase: tr('Skill'), finale: tr('Special'), passive: tr('Always on') };
    const cd = kind === 'passive' ? '' : ' · ' + (ab.cd ? tr('wait {n}', { n: ab.cd }) : tr('any time'));
    return el('div', 'move ' + kind + (isNew ? ' new' : ''), `<div class="hd"><b>${ab.n}</b><span class="label">${names[kind]}${cd}${isNew ? ' · ' + tr('new') : ''}</span></div><div class="dim small">${UI.rich(ab.fx ? H.describe(ab) : ab.d)}</div>`);
  };
  UI.formInfo = (formId, markNew) => {
    const f = H.FORMS[formId], kit = H.kitOf(formId), out = [], nw = (k) => markNew && !!f[k];
    out.push(UI.moveCard('beat', kit.beat, nw('beat')), UI.moveCard('phrase', kit.phrase, nw('phrase')));
    if (kit.finale) out.push(UI.moveCard('finale', kit.finale, nw('finale')));
    if (kit.passive) out.push(UI.moveCard('passive', kit.passive, nw('passive')));
    return out;
  };
  UI.meter2 = (a, b) => { const m = UI.meter(a); const j = el('i', 'more'); j.style.left = Math.round(Math.min(1, a) * 100) + '%'; j.style.width = Math.round(Math.max(0, Math.min(1, a + b) - Math.min(1, a)) * 100) + '%'; m.appendChild(j); return m; };
  UI.meter = (frac) => { const m = el('div', 'meter'); const i = el('i'); i.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%'; m.appendChild(i); return m; };
  UI.statSheet = (S, pet) => { const b = H.petSheet(S, pet); return { hp: b.hp, vol: b.vol, poise: b.poise, tempo: b.tempo, crit: b.crit }; };

  // One layout unit is --u CSS pixels. Phones fill the screen; wider windows get a framed card.
  UI.resize = () => {
    const app = document.getElementById('app'), game = document.getElementById('game'), framed = app.clientWidth > 520;
    const aw = framed ? Math.min(app.clientWidth - 40, 470) : app.clientWidth, ah = framed ? app.clientHeight - 40 : app.clientHeight;
    let u = aw / 190, W = 190; if (ah / u < 320) { u = ah / 320; W = Math.min(204, Math.floor(aw / u)); }
    u = Math.max(1.2, Math.round(u * 1000) / 1000);
    UI.u = u; UI.W = W; UI.Hh = Math.max(320, Math.min(framed ? 400 : 440, Math.floor(ah / u)));
    A.k = u * Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    app.classList.toggle('framed', framed);
    game.style.setProperty('--u', u + 'px'); game.style.setProperty('--w', UI.W); game.style.setProperty('--h', UI.Hh);
  };

  UI.S = null;
  UI.load = () => {
    let S = null;
    try { const hot = window.claude && window.claude.hot && window.claude.hot.data; if (hot && hot.S) S = hot.S; } catch (e) { /* no hot data */ }
    if (!S) try { const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(OLD_KEY); if (raw) S = JSON.parse(raw); } catch (e) { S = null; }
    if (!S || !Array.isArray(S.pets) || !(S.v >= 3)) S = H.newState();
    return UI.adopt(S);
  };
  // make any saved game fit this version
  UI.adopt = (S) => {
    S = H.migrate(S);
    const d = H.newState(); for (const k in d) if (S[k] == null && d[k] != null) S[k] = d[k]; for (const k in d.settings) if (S.settings[k] == null) S.settings[k] = d.settings[k];
    S.pets = S.pets.filter((p) => H.FORMS[p.form]); S.pets.forEach((p) => { if (!p.gear) p.gear = [null, null]; p.gear = p.gear.map((id) => (id && S.items.some((x) => x.id === id) ? id : null)); if (!p.rank) p.rank = 0; }); S.team = S.team.map((id) => (S.pets.some((p) => p.id === id) ? id : null));
    if (!S.flags.ensrec) { S.flags.ensrec = 1; for (const e of H.ENSEMBLES) if (S.ens[e.id] && S.ens[e.id].reh) S.records['ens_' + e.id] = 1; }   // older saves were already paid for these
    if (!S.flags.wild100) { S.flags.wild100 = 1; S.echo += H.ECHO_FLOORS * Math.floor((S.stage - 1) / H.ECHO_EVERY); }   // older saves get the echoes for the hundreds they already cleared
    if (!S.flags.bossEcho) { S.flags.bossEcho = 1; S.echo += H.ECHO_BOSS * Math.min(10, Math.floor((S.stage - 1) / 10)); if (S.echo > 0) S.flags.echoIntro = 1; }
    if (!S.flags.bossEcho2) { S.flags.bossEcho2 = 1; S.echo += H.ECHO_BOSS * Math.max(0, Math.floor((S.stage - 1) / 10) - 10); }   // bosses past floor 100 pay an echo too now
    if (Object.values(S.petEcho || {}).some((x) => x > 0)) S.flags.petEchoIntro = 1;
    if (!S.flags.leg100 && S.stage > 100) { S.flags.leg100 = 1; H.rollLegend(S, Math.random); }   // the floor-100 Legendary for saves already past it   // and for the region bosses up to floor 100
    if (H.fixTourRun) H.fixTourRun(S);   // a tour from an older build
    UI.S = S; return S;
  };
  let saveT = null;
  UI.save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(UI.mainS || UI.S)); if (UI.mainS) H.Roads.save(); } catch (e) { /* storage unavailable: play on without saving */ } }, 120); };
  UI.wipe = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } UI.S = H.newState(); };

  UI.go = (name, params) => {
    const scr = document.getElementById('screen'); if (UI.cur && UI.cur.leave) UI.cur.leave();
    scr.innerHTML = ''; scr.className = ''; scr.style.background = ''; UI.closeModal(); UI.cur = { name, params: params || {} };   // a screen's own classes (dark backdrops) never outlive it
    if (name.indexOf('roads') === 0) UI.rdOn = true; else if (!SHARED[name] && name !== 'battle') UI.rdOn = false;
    UI.useRoads(UI.rdOn && name !== 'battle'); if (name === 'battle') document.querySelectorAll('.confetti').forEach((c) => c.remove());
    let out;
    try { out = UI.screens[name](scr, params || {}) || {}; }
    catch (e) { console.error(e); if (name === 'home' || name === 'title') throw e; UI.toast(tr('Something went wrong there. Back to Home.')); return UI.go('home'); }
    UI.cur.leave = out.leave;
    A.tick(UI.frame); UI.save();
  };
  UI.redraw = () => UI.go(UI.cur.name, UI.cur.params);
  /* Back (the phone's back button or gesture): one step up. An open sheet closes first; a screen can set UI.cur.back, or
     UI.cur.modalBack for its sheets; a screen with a ‹ Back key goes where that key goes; tab screens go Home.
     Returns false on Home and the title, where the app may go to the background. */
  const STEP = { adventure: 'home', team: 'home', pets: 'home', shells: 'home', bag: 'home', solostop: 'gigs', soloend: 'solo', tourstop: 'gigs', tourend: 'tour' };
  UI.back = () => {
    const m = document.getElementById('modal'), c = UI.cur || {}, name = c.name;
    if (!m.hidden) { if (c.modalBack) c.modalBack(); else { Au.sfx('back'); UI.closeModal(); } return true; }
    if (c.back) { c.back(); return true; }
    if (name === 'intro' || (name === 'shells' && !UI.S.pets.length)) return true;   // the first minutes: the story and the first shell lead on by themselves
    if (name === 'story' || name === 'bossreward') { const k = document.querySelector('#screen .key.go'); if (k) k.click(); return true; }
    const b = document.querySelector('#screen .backk'); if (b) { b.click(); return true; }
    if (UI.rdOn && STEP[name]) { Au.sfx('back'); UI.go('roads', {}); return true; }
    if (STEP[name]) { Au.sfx('back'); UI.go(STEP[name], {}); return true; }
    return false;
  };
  /* text that does not fit its box (longer words in other languages) is set a little smaller, down to 70%, before it is cut */
  const FIT = '.key, .disp, .ptwn, .ftitle, .pvenue, .label, .stats .label, .cnm, .ftitle, .fkick, .fsub, .sub, .tag, .lunm, .stagepill, .phint, .pkick, .pvenue, .pregion, .rn, .tabs .tab span, .seg button, .chip, .small';
  const fitEl = (e) => {
    if (!e.isConnected) return; if (e.dataset.fs0 == null) e.dataset.fs0 = e.style.fontSize || ''; e.style.fontSize = e.dataset.fs0;
    const w = e.clientWidth; if (!w || e.scrollWidth <= w + 1) return;
    const f = parseFloat(getComputedStyle(e).fontSize); e.style.fontSize = (f * Math.max(0.7, (w - 1) / e.scrollWidth)).toFixed(2) + 'px';
  };
  const fitQ = new Set(); let fitT = 0;
  const fitRun = () => { fitT = 0; const roots = [...fitQ]; fitQ.clear(); for (const r of roots) { if (!r.isConnected) continue; if (r.matches && r.matches(FIT)) fitEl(r); if (r.querySelectorAll) r.querySelectorAll(FIT).forEach(fitEl); } };
  UI.fit = (root) => { fitQ.add(root); if (!fitT) fitT = requestAnimationFrame(fitRun); };
  UI.fitWatch = () => { const mo = new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') { if (m.target.parentElement) UI.fit(m.target.parentElement); } else for (const n of m.addedNodes) if (n.nodeType === 1) UI.fit(n); else if (n.parentElement) UI.fit(n.parentElement); } }); for (const id of ['screen', 'modal']) mo.observe(document.getElementById(id), { childList: true, subtree: true, characterData: true }); };
  UI.modal = (...kids) => { const m = document.getElementById('modal'); m.innerHTML = ''; const s = UI.box('sheet', ...kids); m.appendChild(s); m.hidden = false; A.tick(UI.frame); return s; };
  UI.closeModal = () => { clearInterval(UI.chainT); const m = document.getElementById('modal'); m.hidden = true; m.innerHTML = ''; };
  let toastT = null;
  UI.toast = (msg) => { const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 1800); };
  UI.confirm = (title, body, yes, fn, cls) => UI.modal(UI.txt('disp', title), UI.txt('dim', body), UI.key(yes, () => { UI.closeModal(); fn(); }, 'wide ' + (cls || 'gold')), UI.key(tr('Cancel'), UI.closeModal, 'wide soft'));
  UI.topbar = (title, back, right) => { const bar = el('div', 'bar'); if (back) bar.appendChild(UI.key(tr('‹ Back'), () => { Au.sfx('back'); back(); }, 'soft sm backk')); bar.appendChild(el('div', 'disp', title)); UI.add(bar, right); return bar; };
  UI.music = (mode, prog, hold) => Au.music.set(mode, mode === 'silent' ? [] : Au.layersFor(H.teamPets(UI.S)), (H.REGIONS[prog] && H.REGIONS[prog].prog) || prog, prog, hold);

  /* how to play, in one sheet */
  UI.help = () => {
    const loop = el('div', 'loop'); H.FAMILY_ORDER.forEach((f) => UI.add(loop, UI.famChip(f), UI.txt('dim', '›'))); loop.appendChild(UI.famChip('drum'));
    const sec = (t, ...lines) => [UI.txt('label', t), ...lines.map((l) => UI.txt('dim', l))];
    const kids = [UI.txt('disp', tr('How to play')),
      UI.txt('', tr('Win floors to go further. Every 10th floor is a <b>boss</b>. Shells hold random pets.')),
      UI.txt('', tr('Pets and enemies act when their yellow bar fills. <b>Tap an enemy</b> to use the chosen move on it, tap a round icon to switch moves, and <b>press and hold</b> anyone to see their stats. While you aim, the blinking part of a health bar is what the move will take.')),
      UI.txt('label', tr('Stats'))];
    [[H.T.k('HP'), H.T.k('Damage it can take before it falls.')], [H.T.k('Power'), H.T.k('How hard its moves hit, heal and shield.')], [H.T.k('Guard'), H.T.k('Cuts the damage it takes. 50 Guard takes a third off.')], [H.T.k('Speed'), H.T.k('How often it gets a turn.')], [H.T.k('Crit'), H.T.k('Chance that a hit deals 50% more. Every pet starts at 5%.')]]
      .forEach(([n, d]) => kids.push(UI.box('row', UI.txt('stat-n', `<b>${tr(n)}</b>`), UI.txt('grow small dim', tr(d)))));
    kids.push(UI.txt('label', tr('Families')), UI.txt('dim', tr('Each beats the next in the loop: 30% more damage dealt, 20% less taken.')), loop, UI.txt('label', tr('Effects')), UI.txt('dim', tr('The number on an effect is the turns it has left.')));
    Object.keys(H.STATUS).forEach((s) => kids.push(UI.box('row', UI.icon('st_' + s), UI.txt('grow small', tr('<b>{n}.</b>', { n: H.STATUS[s].n }) + H.T.sep() + `<span class="dim">${H.STATUS[s].d}</span>`))));
    kids.push(
      ...sec(tr('Echoes and stars'), tr('Pets evolve twice with echoes, then add stars: up to 10, each +3% HP and Power. A shell with a pet you have gives an echo only that pet can use. Plain echoes, shown at the top, fit any pet.')),
      ...sec(tr('Notes and experience'), tr('New floors pay notes, which buy shells. Adventure battles give experience, less on floors far below your level. Other modes give none.')),
      ...sec(tr('Ensembles'), tr('Three pets of three families, or all of one, form an ensemble: an opening tune and a boon for the band.')),
      ...sec(tr('Rehearsal'), tr('Beaten bosses of floors 10 to 100 return at your level. Each pays an echo once a week, resetting on Monday.')),
      ...sec(tr('Equipment'), tr('Each pet wears two pieces. Wins may drop more: the Adventure screen shows the chance. 3 spare pieces of a kind merge into the next rarity. 3 Epics make a Legendary of that kind, while one is left to find.')),
      ...sec(tr('Daily Gig'), tr('From level {unlock}: one battle a day with a house rule that changes how battles work, the same for everyone. The first win each day pays; retry freely.', { unlock: H.DAILY.unlock })),
      ...sec(tr('Solo'), H.GATES.solo ? tr('From level {unlock}: one pet tours a branching road of five gigs, stops and a boss. Boons last the tour, and some work together. The first wins each day pay.', { unlock: H.SOLO.unlock }) : tr('From level {unlock}: one pet tours a branching road of five gigs, stops and a boss. Boons last the tour, and some work together. Every gig win and boss win pays.', { unlock: H.SOLO.unlock })),
      ...sec(tr('Encore'), tr('From level {unlock}: endless waves, each a little tougher. HP carries over and fallen pets sit out. Every wave cleared pays {notes} notes; milestone waves pay once a week.', { unlock: H.ENCORE.unlock, notes: H.ENCORE.notes })),
      ...sec(tr('Tour'), tr('From level {unlock}: the whole band on a World Tour of five legs, each five gigs and a boss, every leg much tougher than the last. HP carries over; a pet that falls sits out until a campfire, a Benefit show or the next leg. Boons work on the whole band, and legs 1, 3 and 5 start with a Headliner: a big change with a price. Gigs pay notes, bosses an echo and equipment, the last boss a shell and a Legendary.', { unlock: H.TOUR.unlock })),
      ...sec(tr('Battle of the Bands'), tr('From level {unlock}: lock in a band and take on other players\' bands, online. You lead your band (or turn on Auto) while the rival band plays on its own, both at the lower level. The first {perDay} matches each day pay: a win {win} notes, a loss {loss}, the fifth match a shell too, and they move your Applause on the Bands board. After that, play on for fun, with no rewards.', { unlock: H.PVP.unlock, perDay: H.PVP.perDay, win: H.PVP.win, loss: H.PVP.loss })),
      ...sec(tr('Records'), tr('Hard goals that pay shells, echoes and Home backdrops.')),
      UI.key(tr('Got it'), UI.closeModal, 'wide go'));
    UI.modal(...kids);
  };
  // languages, each in its own name; the game redraws in the new one
  UI.langName = () => (H.LANGS.find((l) => l[0] === H.lang) || H.LANGS[0])[1];
  UI.langPicker = () => {
    const S = UI.S, list = UI.box('langs');
    for (const [code, name] of H.LANGS) {
      if (!H.langReady(code)) continue;
      const b = UI.key('', async () => {
        if (list.dataset.busy) return; list.dataset.busy = 1;
        S.settings.lang = await H.loadLang(code); UI.save(); UI.closeModal(); UI.redraw();
      }, 'wide ' + (code === H.lang ? 'gold' : 'soft'));
      b.lang = code; UI.add(b, UI.el('span', 'grow', name), code === H.lang ? UI.icon('ic_check', 0.8) : null); list.appendChild(b);
    }
    UI.modal(UI.box('row center', UI.icon('ic_lang', 1.4), UI.txt('disp', tr('Language'))), list);
  };
  UI.langKey = (cls) => { const b = UI.key('', () => UI.langPicker(), cls || 'soft sm'); UI.add(b, UI.icon('ic_lang', 0.9), UI.el('span', '', UI.langName())); b.setAttribute('aria-label', tr('Language') + ': ' + UI.langName()); return b; };
  // which build this is: tools/pwa.js writes the app's build number over the placeholder (a plain test build keeps it)
  const BUILD = '__HS_BUILD__';
  UI.buildText = () => (/^\d+$/.test(BUILD) ? tr('Build {n}', { n: BUILD }) : tr('Test build'));
  UI.settings = (extra) => {
    const S = UI.S, st = S.settings, apply = () => { Au.vol.music = st.music; Au.vol.sfx = st.sfx; Au.vol.sound = st.sound; Au.applyVol(); UI.save(); };
    const pct = (x) => Math.round(x * 100) + '%', vols = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
    const stepper = (label, key) => { const v = el('b', '', pct(st[key])); const mv = (d) => { st[key] = vols[Math.max(0, Math.min(10, vols.indexOf(st[key]) + d))]; v.textContent = pct(st[key]); apply(); }; return UI.box('row between', UI.txt('', label), UI.box('switch', UI.key('−', () => mv(-1), 'soft sm'), v, UI.key('+', () => mv(1), 'soft sm'))); };
    const snd = UI.key(st.sound ? tr('Sound: on') : tr('Sound: off'), () => { st.sound = st.sound ? 0 : 1; snd.innerHTML = st.sound ? tr('Sound: on') : tr('Sound: off'); apply(); }, 'wide soft');
    UI.modal(UI.txt('disp', tr('Menu')), extra || null, UI.key(tr('How to play'), () => UI.help(), 'wide soft'), extra ? null : UI.langKey('wide soft'), snd, stepper(tr('Music'), 'music'), stepper(tr('Effects'), 'sfx'),
      extra ? null : UI.key(tr('Save code'), () => UI.saveCode(), 'wide soft'),
      UI.key(tr('Close'), UI.closeModal, 'wide'),
      // the one key that loses things sits apart, in red, and its question names what goes
      extra ? null : UI.box('dangerzone', UI.key(tr('Start over'), () => UI.confirm(tr('Erase this game?'), tr('All {pets}, your way to floor {stage}, and every note, shell and echo are gone for good. A save code made first can bring them back.', { pets: tr('{n} pets', { n: S.pets.length }), stage: S.stage }), tr('Erase everything'), () => { UI.wipe(); UI.go('title'); }, 'danger'), 'wide danger sm')),
      UI.txt('dim small center', UI.buildText()));
  };

  /* a save you can carry: the whole game as one line of text */
  const PRE = 'HUSH1.';
  UI.encode = (S) => PRE + btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  UI.decode = (code) => { try { const t = String(code).replace(/\s+/g, ''); if (!t.startsWith(PRE)) return null; const S = JSON.parse(decodeURIComponent(escape(atob(t.slice(PRE.length))))); return S && Array.isArray(S.pets) && S.pets.length && S.v >= 3 ? S : null; } catch (e) { return null; } };
  UI.saveCode = () => {
    const out = el('textarea', 'code'); out.readOnly = true; out.value = UI.encode(UI.S); out.setAttribute('aria-label', tr('Your save code')); out.addEventListener('focus', () => out.select());
    const inp = el('textarea', 'code'); inp.placeholder = tr('Paste a save code here'); inp.setAttribute('aria-label', tr('Save code to load'));
    const copy = UI.key(tr('Copy my code'), () => { const done = () => UI.toast(tr('Copied. Keep it somewhere safe.')); out.focus(); out.select(); try { navigator.clipboard.writeText(out.value).then(done, () => { try { document.execCommand('copy'); done(); } catch (e) { UI.toast(tr('Select the text and copy it by hand.')); } }); } catch (e) { try { document.execCommand('copy'); done(); } catch (e2) { UI.toast(tr('Select the text and copy it by hand.')); } } }, 'wide gold');
    const load = UI.key(tr('Load this code'), () => { const S = UI.decode(inp.value); if (!S) { UI.toast(tr('That is not a Hushsong save code.')); return; } UI.confirm(tr('Load this save?'), tr('It holds {pets} on floor {stage}. It replaces the game on this device.', { pets: tr('{n} pets', { n: S.pets.length }), stage: S.stage }), tr('Load it'), () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* no storage */ } try { const hot = window.claude && window.claude.hot; if (hot && hot.data) hot.data.S = null; } catch (e) { /* no hot data */ } UI.adopt(S); UI.go('title'); }); }, 'wide soft');
    UI.modal(UI.txt('disp', tr('Save code')), UI.txt('dim small', tr('Your game saves itself on this device. This code is a copy to keep, or to carry on elsewhere.')), out, copy, UI.txt('label', tr('Load a code')), inp, load, UI.key(tr('Close'), UI.closeModal, 'wide'));
  };

  UI.boot = () => {
    UI.load(); UI.resize(); UI.fitWatch();
    // As an installed web app the phone's back goes through the browser history: keep one step in hand and spend it on UI.back.
    if (window.top === window && !(window.claude && window.claude.hot) && window.history && history.pushState) {
      try { history.replaceState({ hs: 'root' }, ''); history.pushState({ hs: 'top' }, ''); } catch (e) { /* no history */ }
      window.addEventListener('popstate', () => { if (UI.back()) { try { history.pushState({ hs: 'top' }, ''); } catch (e) { /* no history */ } } else history.back(); });
    }
    if (H.Net) { H.Net.flush(UI.S, UI.save); window.addEventListener('online', () => H.Net.flush(UI.mainS || UI.S, UI.save)); }
    const st = UI.S.settings; Au.vol.music = st.music; Au.vol.sfx = st.sfx; Au.vol.sound = st.sound;
    // On a phone the keyboard shrinks the window: while a text field has focus, keep the layout as it is (a redraw would drop the field and close the keyboard), and look again once typing is done.
    const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
    let rsT = null; const onResize = () => { clearTimeout(rsT); rsT = setTimeout(() => { if (typing()) return; const was = [UI.u, UI.W, UI.Hh, A.k].join(); UI.resize(); UI.fit(document.getElementById('screen')); if ([UI.u, UI.W, UI.Hh, A.k].join() === was) return; if (UI.cur && UI.cur.name !== 'battle' && document.getElementById('modal').hidden) UI.redraw(); }, 180); };
    window.addEventListener('resize', onResize); document.addEventListener('focusout', () => setTimeout(onResize, 350));
    const wake = () => { const fresh = !Au.ctx; if (Au.init()) { Au.applyVol(); if (fresh) Au.music.set(Au.music.mode, Au.music.layers, Au.music.prog); } };
    window.addEventListener('pointerdown', wake); window.addEventListener('keydown', wake);
    setInterval(() => { UI.frame ^= 1; A.tick(UI.frame); }, 520);
    document.addEventListener('visibilitychange', () => { if (Au.ctx) { if (document.hidden) Au.ctx.suspend(); else Au.ctx.resume(); } });
    try { if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ S: UI.S })); } catch (e) { /* not in a viewer */ }
    // the language: the one chosen before, else the device's on a first run
    if (st.lang == null) st.lang = UI.S.pets.length ? 'en' : H.guessLang();
    const langP = H.loadLang(st.lang).then((c) => { st.lang = c; }, () => {});
    const start = () => langP.then(() => UI.go('title')); let begun = false; const once = () => { if (!begun) { begun = true; start(); } };
    try { Promise.all([document.fonts.load("800 20px 'Baloo 2'"), document.fonts.load("700 14px 'Nunito'")]).then(once, once); setTimeout(once, 1200); } catch (e) { once(); }
  };
})(window.H);
