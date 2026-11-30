/* Hushsong — opening a shell, as a full-screen moment.
   The shell drops in and settles; it wobbles three times, a crack spreading each time and light leaking out;
   then it bursts: the halves fly apart, a flash, rays, sparks in the pet's family colour, a silhouette rises
   and fills with colour, and the name comes in. A tap skips straight to the reveal. */
(function (H) {
  'use strict';
  const UI = H.UI, Au = H.Audio, el = UI.el, add = UI.add, tr = (s, v) => H.T(s, v);
  const FAM = { drum: '#ff9a4a', string: '#2ecb6e', breath: '#4aa8f0', brass: '#ffc928', voice: '#ff6aa0' };
  // the cracks, drawn on a 100 x 100 box over the shell
  const CRACKS = ['M50 18 L46 30 L53 38 L47 48', 'M47 48 L38 55 L42 64 L33 72', 'M47 48 L58 56 L55 66 L66 74 L62 84'];

  // o: { form, sp, isNew, echo, title, sub }; done: called when the player goes on
  UI.shellShow = (o, done) => {
    const sp = o.sp || H.FORMS[o.form].sp, fam = H.SPECIES[sp] ? H.SPECIES[sp].family : 'voice', col = FAM[fam] || '#ffc928';
    const ov = el('div', 'shx'); ov.style.setProperty('--fc', col);
    const rays = el('div', 'shx-rays'), glow = el('div', 'shx-glow'), stage = el('div', 'shx-stage');
    const shell = el('div', 'shx-shell'), sh = UI.sp('shell', 2.3, { anim: false }), halves = el('div', 'shx-halves');
    const half = (side) => { const w = el('div', 'shx-half ' + side), c = UI.sp('shell', 2.3, { anim: false }); w.appendChild(c); return w; };
    halves.append(half('l'), half('r'));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('class', 'shx-cracks');
    const paths = CRACKS.map((d) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.appendChild(p); return p; });
    const leak = el('div', 'shx-leak');
    add(shell, leak, sh, svg);
    const pet = el('div', 'shx-pet'), petC = UI.sp(o.form || sp, 2.3), sil = UI.sp(o.form || sp, 2.3, { anim: false, variant: 'sil' }); sil.classList.add('shx-sil'); add(pet, petC, sil);
    const sparks = el('div', 'shx-sparks'), flash = el('div', 'shx-flash');
    const info = el('div', 'shx-info'), name = el('div', 'disp big', H.FORMS[o.form || sp].n), tag = el('div', 'shx-tag', o.title || (o.isNew ? tr('New pet!') : tr('Another {pet}', { pet: H.FORMS[sp].n })));
    const sub = el('div', 'shx-sub', o.sub || (o.isNew ? '' : tr('+{n} {pet} echoes', { n: o.echo || 1, pet: H.FORMS[sp].n })));
    const chip = UI.famChip ? UI.famChip(fam) : null;
    const go = UI.key(tr('Great'), () => close(), 'go wide big'); go.classList.add('shx-go');
    add(info, tag, name, chip, sub, go);
    add(stage, glow, rays, halves, shell, pet, sparks);
    add(ov, stage, flash, info, el('div', 'shx-skip', tr('Tap to skip')));
    document.getElementById('game').appendChild(ov);

    const timers = []; let phase = 0, closed = false;
    const at = (ms, fn) => timers.push(setTimeout(() => { if (!closed) fn(); }, ms));
    const burst = (n) => {
      for (let i = 0; i < n; i++) {
        const s = el('i', i % 3 ? '' : 'note'); const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 160;
        s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d - 40 + 'px'); s.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
        s.style.animationDelay = Math.random() * 0.15 + 's'; s.style.background = i % 4 === 0 ? '#ffffff' : i % 4 === 1 ? col : ['#ffc928', '#ff6aa0', '#4aa8f0', '#2ecb6e'][i % 4];
        if (s.className === 'note') { s.textContent = '♪'; s.style.background = 'none'; s.style.color = i % 2 ? col : '#ffffff'; }
        sparks.appendChild(s);
      }
    };
    const wob = (i) => { shell.classList.remove('w1', 'w2', 'w3'); void shell.offsetWidth; shell.classList.add('w' + (i + 1)); paths[i].classList.add('on'); leak.style.opacity = String(0.3 + i * 0.3); Au.sfx('crack'); if (navigator.vibrate) navigator.vibrate(20 + i * 15); };
    const pop = () => {
      phase = 2; ov.classList.add('open'); Au.sfx('evolve'); if (navigator.vibrate) navigator.vibrate([30, 40, 60]);
      burst(36); at(650, () => { phase = 3; ov.classList.add('colour'); Au.sfx('noise', sp); });
      at(1100, () => { phase = 4; ov.classList.add('named'); if (o.isNew) { Au.sfx('win'); UI.confetti(50); } else Au.sfx('good'); });
    };
    // the timeline
    Au.sfx('cue'); at(80, () => ov.classList.add('in'));
    at(900, () => wob(0)); at(1550, () => wob(1)); at(2200, () => wob(2));
    at(2850, pop);
    const skip = () => { if (phase >= 2) return; timers.forEach(clearTimeout); timers.length = 0; paths.forEach((p) => p.classList.add('on')); ov.classList.add('in'); pop(); };
    ov.addEventListener('click', (e) => { if (e.target.closest('.shx-go')) return; if (phase < 2) skip(); });
    const close = () => { if (closed) return; closed = true; timers.forEach(clearTimeout); ov.classList.add('bye'); setTimeout(() => ov.remove(), 320); if (done) done(); };
    return { close };
  };
})(window.H);
