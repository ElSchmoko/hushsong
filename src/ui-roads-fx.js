/* Hushsong Roads (preview) — the big moments: the trailer before the prologue, banners for captures and new lands,
   the quest-complete ceremony, level-ups and the goal arrow. Everything here is DOM and CSS (see .fx-* in style.css). */
(function (H) {
  'use strict';
  const UI = H.UI, Au = H.Audio, el = UI.el, add = UI.add, key = UI.key, tr = (s, v) => H.T(s, v);
  const R = H.ROADS, Rd = H.Roads, RU = UI.Roads;
  const FX = (RU.FX = {});
  // overlays sit over the screen (and its modal), inside the app frame
  const layer = (cls) => { const scr = document.getElementById('screen'), d = el('div', cls); (scr.parentNode || document.body).appendChild(d); return d; };
  const later = (ms, fn) => setTimeout(fn, window.__hsSpeed ? 1 : ms);
  // a word whose letters drop in one after another
  const letters = (s, cls) => { const w = el('div', cls); [...s].forEach((ch, i) => { const c = el('span', ch === ' ' ? 'sp' : '', ch === ' ' ? ' ' : ch); c.style.setProperty('--i', i); w.appendChild(c); }); return w; };
  const notesBurst = (host, n, y) => { for (let i = 0; i < n; i++) { const s = el('span', 'fx-note', ['♪', '♫', '♩', '♬'][i % 4]); s.style.setProperty('--x', (Math.random() * 2 - 1).toFixed(2)); s.style.setProperty('--y', (y || 0) + ''); s.style.setProperty('--r', (Math.random() * 60 - 30).toFixed(0) + 'deg'); s.style.setProperty('--d', (Math.random() * 0.4).toFixed(2) + 's'); s.style.color = ['#ff6aa0', '#2ecb6e', '#4aa8f0', '#ffc928', '#ff9234'][i % 5]; host.appendChild(s); } };

  /* ---------- the trailer: a film's coming-attractions spot, played entirely straight (it should not be) ---------- */
  UI.screens.roadstrailer = (root) => {
    root.classList.add('fx-tr'); UI.music('boss', 'fen');
    const stage = el('div', 'fx-stage'); root.appendChild(stage);
    add(root, el('div', 'fx-bars'));
    let dead = false; const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(() => { if (!dead) fn(); }, window.__hsSpeed ? 1 : ms));
    const finish = () => { if (dead) return; dead = true; timers.forEach(clearTimeout); Au.sfx('tap'); UI.go('roadsstory', { scene: 'prologue' }); };
    const skip = key(tr('Skip'), finish, 'soft sm fx-skip'); root.appendChild(skip);
    let cur = null;
    const shot = (cls, ...kids) => { const s = add(el('div', 'fx-shot ' + (cls || '')), ...kids); stage.appendChild(s); const old = cur; cur = s; requestAnimationFrame(() => s.classList.add('on')); if (old) { old.classList.add('off'); setTimeout(() => old.remove(), 700); } return s; };
    const back = (bg, mode, cls) => { const c = UI.bgEl(bg, UI.W, UI.Hh, 0.5, mode); c.classList.add('fx-ken'); if (cls) c.classList.add(cls); return c; };
    const flash = () => { const f = el('div', 'fx-flash'); root.appendChild(f); setTimeout(() => f.remove(), 600); };
    const quake = () => { root.classList.remove('quake'); void root.offsetWidth; root.classList.add('quake'); };
    const slam = (s, cls) => { const t = el('div', 'fx-tt ' + (cls || ''), s); return t; };
    const pet = (sp, cls) => { const w = el('div', 'fx-pet ' + (cls || '')); w.appendChild(UI.sp(sp, 1.3, { anim: false })); return w; };
    const L = [
      [0, () => shot('', el('div', 'fx-presents', tr('A Hushsong production')), el('div', 'fx-whisper late', tr('(probably)')))],
      [2600, () => { shot('', back('fen', 'grey'), el('div', 'fx-vig'), slam(tr('In a world…'))); Au.sfx('boss'); }],
      [5000, () => { const s = shot('', back('fen', 'grey', 'slow'), el('div', 'fx-vig red'), add(el('div', 'fx-row din'), pet('racket', 'l'), pet('hiss', 'r')), slam(tr('…where the Din ate every song'), 'low')); Au.sfx('noise'); quake(); return s; }],
      [7800, () => { shot('', el('div', 'fx-vig'), slam(tr('Even the jingles.'), 'small')); }],
      [9300, () => { shot('', el('div', 'fx-vig'), slam(tr('Especially the jingles.'), 'small'), el('div', 'fx-whisper', tr('They had it coming.'))); Au.sfx('stamp'); }],
      // quick cuts across the land, each a flash and a name stamped on it
      [11300, () => { flash(); shot('cut', back('works', 'hush', 'punch'), el('div', 'fx-vig'), slam(tr('Foundries'), 'stamp c1')); Au.sfx('hit'); quake(); }],
      [12000, () => { flash(); shot('cut', back('dunes', 'hush', 'punch'), el('div', 'fx-vig'), slam(tr('Deserts'), 'stamp c2')); Au.sfx('hit'); quake(); }],
      [12700, () => { flash(); shot('cut', back('ridge', 'hush', 'punch'), el('div', 'fx-vig'), slam(tr('Mountains'), 'stamp c3')); Au.sfx('hit'); quake(); }],
      [13400, () => { flash(); shot('cut', back('fen', 'hush', 'punch'), el('div', 'fx-vig'), slam(tr('A marsh'), 'stamp c4'), el('div', 'fx-whisper', tr('(mostly the marsh)'))); Au.sfx('hit'); quake(); }],
      [15000, () => { const row = add(el('div', 'fx-row band'), ...R.STARTERS.map(([sp]) => pet(sp, 'sil'))); shot('', el('div', 'fx-rays'), el('div', 'fx-spot'), row, slam(tr('One band.'))); Au.sfx('stamp'); quake(); }],
      [16900, () => { const row = add(el('div', 'fx-row band'), pet(R.STARTERS[1][0], 'sil gone'), pet(R.STARTERS[0][0], 'sil keep'), pet(R.STARTERS[2][0], 'sil gone')); shot('', el('div', 'fx-rays'), el('div', 'fx-spot narrow'), row, slam(tr('Of one pet.'))); Au.sfx('stamp'); }],
      [18700, () => { shot('', el('div', 'fx-vig'), slam(tr('(The others have agents.)'), 'small')); }],
      [20300, () => { const walk = add(el('div', 'fx-walk'), add(el('div', 'fx-hop'), UI.sp(R.STARTERS[0][0], 1, { anim: false })), UI.sp('rd_wagon', 1.3, { anim: false })); const s = shot('', back('fen', 'sing', 'slow'), el('div', 'fx-vig soft'), slam(tr('Who will hum their way across a mildly inconvenient continent'), 'low long'), walk); Au.sfx('level'); notesBurst(s, 14, 0.2); }],
      // the title: rays, a flare, a shockwave, gold letters dropping in
      [23600, () => {
        const s = shot('title', back('fen', 'sing'), el('div', 'fx-vig soft'), el('div', 'fx-rays big'), el('div', 'fx-ring'), el('div', 'fx-flare'),
          add(el('div', 'fx-logo'), letters(tr('Hushsong'), 'fx-word'), letters(tr('Roads'), 'fx-word two')), el('div', 'fx-tag', tr('This summer, the music fights back.')));
        flash(); quake(); Au.sfx('curtain'); setTimeout(() => Au.sfx('win'), 300); notesBurst(s, 22, 0); UI.confetti(40);
      }],
      [28200, () => { shot('', add(el('div', 'fx-rating'), el('b', '', '♪'), add(el('div', ''), el('b', '', tr('Rated N for Noise')), el('span', '', tr('Contains mild peril, strong rhythm, and a wagon.')))), el('div', 'fx-whisper', tr('No Din were harmed. They were un-harmed, which is louder.'))); }],
      [31200, finish],
    ];
    for (const [t, fn] of L) at(t, fn);
    return { leave: () => { dead = true; timers.forEach(clearTimeout); } };
  };

  // notes drifting up behind a scene, forever (CSS does the motion)
  FX.motes = (n, cls) => { const m = el('div', 'fx-motes ' + (cls || '')); for (let i = 0; i < (n || 10); i++) { const s = el('span', '', ['♪', '♫', '♩', '♬'][i % 4]); s.style.left = ((i * 37 + 11) % 100) + '%'; s.style.animationDelay = -((i * 1.7) % 7).toFixed(2) + 's'; s.style.animationDuration = (6 + (i % 4) * 1.3).toFixed(1) + 's'; s.style.color = ['#ff6aa0', '#2ecb6e', '#4aa8f0', '#ffc928', '#ff9234'][i % 5]; m.appendChild(s); } return m; };
  FX.letters = letters;

  /* ---------- banners over the map ---------- */
  // a village or town wakes: a gold ribbon, a stave behind it, the name dropping in letter by letter, notes flying off
  FX.capture = (kick, name, sub, ms) => {
    const b = layer('fx-ban'); add(b, el('div', 'fx-staff'), el('div', 'fx-rib'), el('div', 'fx-kick', kick), letters(name, 'fx-big'), sub ? el('div', 'fx-sub', sub) : null);
    notesBurst(b, 16, 0); later(ms || 3200, () => { b.classList.add('out'); setTimeout(() => b.remove(), 600); }); return b;
  };
  // a whole region sings: the same, bigger, with a crown of rays
  FX.region = (name, sub, ms) => {
    const b = layer('fx-ban reg'); add(b, el('div', 'fx-rays big'), el('div', 'fx-staff'), el('div', 'fx-rib'), el('div', 'fx-kick', tr('The whole region sings')), letters(name, 'fx-big'), sub ? el('div', 'fx-sub', sub) : null);
    notesBurst(b, 26, 0); later(ms || 4200, () => { b.classList.add('out'); setTimeout(() => b.remove(), 600); }); return b;
  };
  // walking into new land: a quiet name card, like a chapter heading
  let areaB = null;
  FX.area = (kick, name) => {
    if (areaB) areaB.remove();
    const b = layer('fx-area'); areaB = b; add(b, el('div', 'fx-akick', kick), el('div', 'fx-aname', name), el('div', 'fx-aline'));
    later(2600, () => { b.classList.add('out'); setTimeout(() => { b.remove(); if (areaB === b) areaB = null; }, 700); });
  };
  // a new goal, shown where it is
  FX.goal = (title, goal) => {
    const b = layer('fx-goal'); add(b, el('div', 'fx-gk', tr('New goal')), el('b', '', title), el('span', '', goal));
    later(2400, () => { b.classList.add('out'); setTimeout(() => b.remove(), 500); });
  };

  /* ---------- quest complete: a page of sheet music unrolls, the stamp comes down, the rewards fly to your purse ---------- */
  FX.quest = (q, ups, next, done) => {
    const ov = layer('fx-q'), page = el('div', 'fx-page');
    const rw = el('div', 'fx-rw'); const items = [];
    if (q.notes) items.push(['note', UI.notes(q.notes)]); if (q.echo) items.push(['echo', UI.echoes(q.echo)]); if (q.xp) items.push(['xp', el('span', 'chip', tr('+{n} XP', { n: q.xp }))]);
    items.forEach(([, e], i) => { e.style.setProperty('--i', i); rw.appendChild(e); });
    add(page, el('div', 'fx-roll t'), el('div', 'fx-qk', tr('Quest complete')), el('div', 'fx-qn', tr(q.n)), rw,
      ups ? add(el('div', 'fx-qlv'), UI.icon('ic_star', 0.8), el('span', '', tr('Player level {n}!', { n: Rd.S.plv }))) : null,
      el('div', 'fx-stamp', tr('Done!')), el('div', 'fx-roll b'));
    const nx = next ? add(el('div', 'fx-qnext'), UI.sp(R.TILLY.sprite, 0.8, { anim: false }), add(el('div', 'grow'), el('span', 'fx-qk2', tr('Next')), el('b', '', tr(next.n)))) : null;
    const tap = el('div', 'fx-tap', tr('Tap to go on'));
    add(ov, page, nx, tap); Au.sfx('curtain');
    later(650, () => { Au.sfx('stamp'); ov.classList.add('quake'); notesBurst(page, 12, -0.2); });
    // the rewards fly up to the purses in the top bar, which bump when they land
    later(1500, () => {
      const targets = { note: '.rd-top .purse:nth-of-type(1)', echo: '.rd-top .purse:nth-of-type(2)', xp: '.rd-lv' };
      for (const [k, e] of items) { const to = document.querySelector(targets[k]); if (!to) continue; FX.fly(e, to, k === 'echo' ? 'ic_echo' : k === 'xp' ? 'ic_star' : 'ic_note'); }
      Au.sfx('coin');
    });
    let closed = false; const close = () => { if (closed) return; closed = true; ov.classList.add('out'); setTimeout(() => { ov.remove(); if (ups) FX.levelUp(Rd.S.plv, done); else if (done) done(); }, 300); };
    later(900, () => ov.addEventListener('click', close));
  };
  // icons fly from one element to another along a little arc
  FX.fly = (from, to, icon) => {
    const host = document.getElementById('screen').parentNode, hb = host.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    for (let i = 0; i < 6; i++) {
      const f = el('div', 'fx-fly'); f.appendChild(UI.icon(icon, 0.9)); host.appendChild(f);
      const x0 = a.left + a.width / 2 - hb.left + (Math.random() - 0.5) * 20, y0 = a.top + a.height / 2 - hb.top, x1 = b.left + b.width / 2 - hb.left, y1 = b.top + b.height / 2 - hb.top;
      f.style.left = x0 + 'px'; f.style.top = y0 + 'px'; f.style.setProperty('--dx', x1 - x0 + 'px'); f.style.setProperty('--dy', y1 - y0 + 'px'); f.style.animationDelay = i * 0.06 + 's';
      setTimeout(() => f.remove(), 1100 + i * 60);
    }
    setTimeout(() => { to.classList.remove('bump'); void to.offsetWidth; to.classList.add('bump'); }, 800);
  };
  // a level-up: rays, the number, a talent point
  FX.levelUp = (n, done) => {
    const ov = layer('fx-lv'); add(ov, el('div', 'fx-rays big'), add(el('div', 'fx-lvc'), el('div', 'fx-lvk', tr('Level up!')), el('div', 'fx-lvn', String(n)), el('div', 'fx-lvs', tr('A talent point to spend'))));
    Au.sfx('level'); UI.confetti(36); notesBurst(ov, 18, 0);
    let closed = false; const close = () => { if (closed) return; closed = true; ov.classList.add('out'); setTimeout(() => { ov.remove(); if (done) done(); }, 300); };
    later(600, () => ov.addEventListener('click', close)); later(3200, close);
  };
})(typeof window !== 'undefined' ? (window.H = window.H || {}) : (globalThis.H = globalThis.H || {}));
