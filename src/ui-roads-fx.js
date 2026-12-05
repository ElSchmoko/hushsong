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

  /* ---------- the opening: a short, warm story of the world (with a wink or two) before the prologue ---------- */
  UI.screens.roadstrailer = (root) => {
    root.classList.add('fx-tr'); UI.music('camp', 'fen');
    const stage = el('div', 'fx-stage'); root.appendChild(stage);
    let dead = false; const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(() => { if (!dead) fn(); }, window.__hsSpeed ? 1 : ms));
    const finish = () => { if (dead) return; dead = true; timers.forEach(clearTimeout); Au.sfx('tap'); UI.go('roadsstory', { scene: 'prologue' }); };
    root.appendChild(key(tr('Skip'), finish, 'soft sm fx-skip'));
    let cur = null;
    const shot = (...kids) => { const s = add(el('div', 'fx-shot'), ...kids); stage.appendChild(s); const old = cur; cur = s; requestAnimationFrame(() => s.classList.add('on')); if (old) { old.classList.add('off'); setTimeout(() => old.remove(), 1000); } return s; };
    const back = (bg, mode) => { const c = UI.bgEl(bg, UI.W, UI.Hh, 0.5, mode); c.classList.add('fx-ken'); return c; };
    const line = (s, cls) => el('div', 'fx-say ' + (cls || ''), s);
    const pet = (sp, i, sz) => { const w = el('div', 'fx-pet'); w.style.setProperty('--i', String(i || 0)); w.appendChild(UI.sp(sp, sz || 1.25, { anim: false })); return w; };
    const L = [
      [0, () => { const s = shot(back('fen', 'sing'), el('div', 'fx-vig soft'), line(tr('Once, the whole world sang.'))); notesBurst(s, 10, 0.3); Au.sfx('chime'); }],
      [3400, () => shot(back('works', 'sing'), el('div', 'fx-vig soft'), line(tr('Bells rang in the foundries.')))],
      [5600, () => shot(back('dunes', 'sing'), el('div', 'fx-vig soft'), line(tr('The wind hummed over the dunes.')))],
      [7800, () => shot(back('fen', 'sing'), el('div', 'fx-vig soft'), line(tr('Even the frogs sang, in rounds.')), el('div', 'fx-whisper', tr('(Mostly in tune.)')))],
      // the Din arrive and the colour goes
      [10600, () => { shot(back('fen', 'grey'), el('div', 'fx-vig'), add(el('div', 'fx-row din'), pet('racket', 0), pet('hiss', 1)), line(tr('Then the Din came, and gobbled up every song.'))); Au.sfx('noise'); }],
      [14000, () => shot(back('fen', 'grey'), el('div', 'fx-vig'), line(tr('Now it is very, very quiet.')), el('div', 'fx-whisper', tr('The frogs are not happy about it.')))],
      // but a shell still hums
      [17000, () => { shot(el('div', 'fx-rays'), el('div', 'fx-spot'), add(el('div', 'fx-shell'), UI.sp('shell', 1.6, { anim: false })), line(tr('But one old shell is still humming…'))); Au.sfx('chime'); }],
      [19800, () => { const row = add(el('div', 'fx-row band'), ...R.STARTERS.map(([sp], i) => pet(sp, i, 0.92))); shot(el('div', 'fx-rays'), el('div', 'fx-spot'), row, line(tr('…and someone has to start a band.'))); Au.sfx('evolve'); }],
      // the title, as the colour comes back
      [23000, () => {
        const s = shot(back('fen', 'sing'), el('div', 'fx-vig soft'), el('div', 'fx-rays big'), el('div', 'fx-ring'),
          add(el('div', 'fx-logo'), letters(tr('Hushsong'), 'fx-word'), letters(tr('Roads'), 'fx-word two')), el('div', 'fx-tag', tr('Bring the music home.')));
        Au.sfx('level'); notesBurst(s, 18, 0); UI.confetti(30);
      }],
      [27400, finish],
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
