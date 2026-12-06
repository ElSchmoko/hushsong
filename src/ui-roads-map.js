/* Hushsong Roads (preview) — the 3D map. One continuous toon landscape cut into hexes, with ink contours, rivers, woods, grass,
   cloud shadows, low mist and drifting motes. Land grows out of the mist as it comes on screen.
   One map for the whole session: the screen lends it a box to draw in and takes it back when it leaves.
   three.js is loaded the first time the map is needed (lib/three.min.js next to the game, else from a CDN). */
(function (H) {
  'use strict';
  const M = (H.RoadsMap = { ready: false });
  const W = H.RW, A = H.Art;
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  M.load = (done, fail) => {
    if (window.THREE) { if (!M.ready) build(); return done(); }
    const add = (src, next) => { const s = document.createElement('script'); s.src = src; s.onload = () => { build(); done(); }; s.onerror = next; document.head.appendChild(s); };
    add('lib/three.min.js', () => add(CDN, fail));
  };

  /* ---------- colour: a silent tile is greyed, a singing one in full colour ---------- */
  const HUSH = [201, 195, 216];
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const greyOf = (c) => { const l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; return [0, 1, 2].map((i) => l * 0.62 + HUSH[i] * 0.38); };
  M.greyOf = greyOf;
  const greyCache = new Map();
  M.sprite = (key, grey, px) => {
    const src = A.sprite(key, '', px); if (!grey) return src;
    const ck = key + '|' + px; if (greyCache.has(ck)) return greyCache.get(ck);
    const c = A.make(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const g = greyOf([d[i], d[i + 1], d[i + 2]]); d[i] = g[0]; d[i + 1] = g[1]; d[i + 2] = g[2]; }
    x.putImageData(im, 0, 0); greyCache.set(ck, c); return c;
  };

  let uWave, beam, beamRing, lodMat, T, renderer, scene, sprScene, camera, sun, hemi, uSway, ocean, clouds, mist, mistT, landMat, waterMat, riverMat, tileGroup, edgeMat, edgeScene, edgeCam, depthRT, depthOnly, uT, uMist, P, motes, moteGeo, moteMat, mPos, mSeed, shadowGeo, shadowMat;
  const SEA_Y = 0.1, DEPTH = 2.6, INK = 0x2b2140;

  /* ---------- the band on the map ---------- */
  const G = (M.G = { zoom: 1, follow: true, cam: { x: 0, z: 0 }, fx: [], dots: [], now: 0, band: null, onStep: null, onArrive: null, onTap: null, sprites: () => [], marker: null });
  const lerp = (a, b, t) => a + (b - a) * t;
  M.placeBand = (t) => {
    G.band = { from: t, to: null, prog: 0, path: [], x: t.x, z: t.z, trail: [], face: 1, intent: null };
    for (let i = 0; i < 60; i++) G.band.trail.push({ x: t.x - i * 0.04, z: t.z, face: 1 });
    G.cam.x = t.x; G.cam.z = t.z;
  };
  M.here = () => (G.band ? G.band.to || G.band.from : null);
  M.travel = (path, intent) => { const b = G.band; b.path = path.slice(); b.intent = intent || null; G.dots = path.slice(); G.follow = true; };
  M.stop = () => { if (G.band) { G.band.path = []; G.dots = []; } };
  M.moving = () => !!(G.band && (G.band.to || G.band.path.length));
  M.speed = 2.4;

  /* ---------- tile songs: shown colour follows the save, and a capture sends a ripple out ---------- */
  M.songOf = () => 0;   // set by the screen: what colour a tile should have now (0..1)
  M.ripple = (from, ids) => { for (const t of W.list) if (ids(t)) t.delay = G.now + 0.4 + Math.hypot(t.x - from.x, t.z - from.z) * 0.07; };
  M.puff = (x, z, n, col) => { for (let i = 0; i < (n || 8); i++) { const a = Math.random() * 6.28, sp = 0.6 + Math.random(); G.fx.push({ k: 'puff', x, z, y: 0.4, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * 0.6, vy: 0.6 + Math.random(), life: 0, max: 0.6 + Math.random() * 0.3, col: col || '#ffffff' }); } };
  const NOTEC = ['#ff6aa0', '#2ecb6e', '#4aa8f0', '#ffc928', '#ff9234'], BLOOMC = ['#ff8ab8', '#ffffff', '#b48cff', '#7fd4ff'];
  /* ---------- big moments ---------- */
  // a wave of song from (x, z): o.speed (units a second), o.max (how far), o.ids (which tiles get notes and flowers), o.notes (how many)
  M.wave = (x, z, o) => { o = o || {}; G.wave = { x, z, t0: G.now + (o.delay || 0), speed: o.speed || 14, max: o.max || 12, ids: o.ids || null, n: o.notes == null ? 1 : o.notes, size: o.size || 1 }; };
  // move the camera somewhere (and zoom) over dur seconds, eased in and out
  M.fly = (x, z, zoom, dur, then) => { G.follow = false; G.vel = null; G.fly = { x0: G.cam.x, z0: G.cam.z, zm0: G.zoom, x, z, zm: zoom == null ? G.zoom : zoom, t0: G.now, dur: dur || 1.2, then }; };
  M.fireworks = (x, z, n, spread, sz) => { sz = sz || 1; for (let i = 0; i < (n || 5); i++) { const a = Math.random() * 6.283, d = Math.random() * (spread || 2); G.fx.push({ k: 'spark', x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y: 0.3, vx: 0, vz: 0, vy: (4.2 + Math.random() * 1.6) * Math.sqrt(sz), g: 3 * Math.sqrt(sz), life: -i * 0.28 - Math.random() * 0.2, max: 0.75, s: 0.34 * sz, sz, boom: 1, col: ['#ffd25a', '#ff8ab8', '#7fd4ff', '#b8f08a', '#c4a8ff'][i % 5] }); } };
  M.pulse = (x, z, col) => { G.fx.push({ k: 'ring', x, z, y: 0.25, vx: 0, vz: 0, vy: 0, life: 0, max: 0.55, col: col || '#ffffff' }); };
  M.beacon = null; M.trail = [];
  M.notes = (x, z, n) => { for (let i = 0; i < (n || 5); i++) G.fx.push({ k: 'note', x: x + (Math.random() - 0.5) * 1.2, z: z + (Math.random() - 0.5) * 0.6, y: 0.6, vx: (Math.random() - 0.5) * 0.4, vz: 0, vy: 0.9 + Math.random() * 0.5, life: -i * 0.15, max: 1.6, col: ['#ff6aa0', '#2ecb6e', '#4aa8f0', '#ffc928', '#ff9234'][i % 5] }); };

  /* ---------- building the scene, once ---------- */
  function build() {
    if (M.ready) return; M.ready = true; T = window.THREE;
    renderer = new T.WebGLRenderer({ antialias: true }); renderer.autoClear = false; renderer.info.autoReset = false; M.info = () => M._info;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    M.canvas = renderer.domElement; M.canvas.className = 'rd-canvas';
    scene = new T.Scene(); sprScene = new T.Scene(); mist = new T.Color('#f2eef8');
    mistT = mist.clone(); scene.background = mist; scene.fog = new T.Fog(mist, 16, 30);
    camera = new T.PerspectiveCamera(36, 1, 0.5, 140);
    hemi = new T.HemisphereLight(0xffffff, 0xc4bce0, 0.62); scene.add(hemi);
    sun = new T.DirectionalLight(0xfff3e0, 0.52);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
    scene.add(sun); scene.add(sun.target);
    const grad = new T.DataTexture(new Uint8Array([164, 164, 170, 255, 198, 198, 202, 255, 230, 230, 230, 255, 255, 255, 255, 255]), 4, 1, T.RGBAFormat);
    grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true;
    uT = { value: 0 }; uMist = { value: mist.clone() }; uSway = { value: 1 }; uWave = { value: new T.Vector4(0, 0, 0, 0) };
    // tile songs for the shader (one byte per tile, 128 x 64 tiles at most)
    songBytes = new Uint8Array(128 * 64 * 4); songTex = new T.DataTexture(songBytes, 128, 64, T.RGBAFormat); songTex.minFilter = songTex.magFilter = T.NearestFilter; songTex.needsUpdate = true;
    const NOISE = 'float hn(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hn(i), hn(i + vec2(1.0, 0.0)), f.x), mix(hn(i + vec2(0.0, 1.0)), hn(i + vec2(1.0, 1.0)), f.x), f.y); }';
    // a capture's wave of song, drawn into the land itself: a rainbow front, the five lines of a stave trailing behind it
    // (sheet music sweeping over the hills), white flecks on the front and a warm glow left in its wake
    const WAVE = `if (uWave.w > 0.0) { float d = distance(vWP.xz, uWave.xy), r = uWave.z, x = d - r;
      vec3 rb = 0.6 + 0.4 * cos(6.2832 * (d * 0.045 - uT * 0.25 + vec3(0.0, 0.33, 0.67)));
      float front = exp(-x * x / 0.5), staff = 0.0;
      for (int i = 0; i < 5; i++) { float y = x + 1.5 + float(i) * 0.34; staff += exp(-y * y / 0.0035); }
      staff *= smoothstep(-4.5, -1.2, x);
      float wake = smoothstep(0.0, -1.0, x) * (1.0 - smoothstep(-1.0, -9.0, x)) * 0.16, fleck = step(0.93, hn(floor(vWP.xz * 7.0) + floor(uT * 8.0))) * front;
      totalEmissiveRadiance += (rb * front * 0.75 + vec3(1.0, 0.92, 0.7) * (staff * 0.65 + wake) + vec3(fleck)) * uWave.w; }\n`;
    const make = (grid, opt) => {
      const mat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uT = uT; sh.uniforms.uMist = uMist; sh.uniforms.uSway = uSway; sh.uniforms.uSong = { value: songTex }; sh.uniforms.uWave = uWave;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying float vSw; uniform float uT, uSway; uniform vec4 uWave;\nattribute float sway;\nattribute vec3 sid; attribute vec3 swt; uniform sampler2D uSong; varying float vK;\nfloat songAt(float i){ return texture2D(uSong, vec2((mod(i, 128.0) + 0.5) / 128.0, (floor(i / 128.0) + 0.5) / 64.0)).r; }' + (opt.terr ? '\nattribute vec3 terr; varying vec3 vTr;' : ''))
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n' +
            (opt.sway ? '{ vec4 w0 = modelMatrix * vec4(transformed, 1.0); transformed.x += sin(uT * 1.7 + w0.x * 0.8 + w0.z * 0.5) * 0.028 * sway * uSway; transformed.z += cos(uT * 1.3 + w0.z * 0.7) * 0.018 * sway * uSway;\n  if (uWave.w > 0.0 && sway > 0.0) { vec2 dv = w0.xz - uWave.xy; float dd = length(dv), kk = exp(-pow((dd - uWave.z + 0.6) / 1.3, 2.0)) * uWave.w; transformed.xz += dv / max(dd, 0.001) * kk * sway * 0.45; transformed.y += kk * sway * 0.22; } }' : '') +
            (opt.wave ? '{ vec4 w = modelMatrix * vec4(transformed, 1.0); transformed.y += sin(w.x * 1.1 + uT * 1.3) * 0.02 + sin(w.z * 1.4 - uT * 1.1 + w.x * 0.4) * 0.015; }' : ''))
          .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vSw = sway; { float ws = swt.x + swt.y + swt.z; vK = 0.3 + 0.7 * (songAt(sid.x) * swt.x + songAt(sid.y) * swt.y + songAt(sid.z) * swt.z) / max(ws, 0.001); }' + (opt.terr ? ' vTr = terr;' : ''));
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying float vSw; varying float vK; uniform float uT; uniform vec3 uMist; uniform vec4 uWave;\n' + (opt.terr ? 'varying vec3 vTr;\n' : '') + 'float hexd(vec2 p){ p = abs(p); return max(p.x, dot(p, vec2(0.5, 0.8660254))); }\n' + NOISE)
          .replace('#include <color_fragment>', `#include <color_fragment>
            { float c = vn(vWP.xz * 0.07 + uT * vec2(0.05, 0.02)) * 0.65 + vn(vWP.xz * 0.17 - uT * vec2(0.03, 0.04)) * 0.35; diffuseColor.rgb *= 1.0 - smoothstep(0.52, 0.7, c) * 0.12; }` +
            // fine detail near the camera: rock strata and cracks, wind ripples on snow, sheep tracks round the hills
            (opt.terr ? `
            float snowM = 0.0;
            if (vTr.y > 0.15) {
              // snow: a sharp, ragged edge; bluish where wind has rippled it
              float sn = vTr.y + (vn(vWP.xz * 1.9 + 3.0) - 0.5) * 0.42` + (opt.far ? `;
              snowM = smoothstep(0.47, 0.55, sn); vec3 sc = vec3(0.96, 0.97, 1.0);` : ` + (vn(vWP.xz * 6.5) - 0.5) * 0.14;
              snowM = smoothstep(0.49, 0.53, sn);
              float rip = vn(vec2(vWP.x * 2.4 + vWP.z * 1.1, vWP.z * 0.8 - vWP.x * 0.35) * 1.9);
              vec3 sc = mix(vec3(1.0), vec3(0.84, 0.89, 1.0), smoothstep(0.45, 0.75, rip) * 0.6);`) + `
              diffuseColor.rgb = mix(diffuseColor.rgb, sc, snowM);
            }
            ` + (opt.far ? '' : `{ float fd = (1.0 - smoothstep(12.0, 30.0, length(vWP - cameraPosition))) * (1.0 - snowM);
              if (fd > 0.0 && vTr.x + vTr.z > 0.01) {
                float w1 = vn(vWP.xz * 0.8), w2 = vn(vWP.xz * 2.7 + vec2(vWP.y * 2.1)) - 0.5;
                if (vTr.x > 0.01) { float st = fract(vWP.y * 5.5 + w1 * 1.7), strata = smoothstep(0.66, 0.8, st) * (1.0 - smoothstep(0.9, 1.0, st));
                  diffuseColor.rgb *= 1.0 - vTr.x * fd * (strata * 0.15 + smoothstep(0.12, 0.2, w2) * 0.1 - w2 * 0.16); }
                if (vTr.z > 0.01) { float tk = fract(vWP.y * 10.0 + w1 * 1.3);
                  diffuseColor.rgb *= 1.0 - vTr.z * fd * ((1.0 - smoothstep(0.0, 0.08, abs(tk - 0.5))) * 0.1 - w2 * 0.08); }
              } }`) : '') +
            (opt.wave ? '\n{ float fd = 1.0 - smoothstep(10.0, 26.0, length(vWP - cameraPosition)); float n = sin(vWP.x * 2.2 + uT * 1.5) * sin(vWP.z * 1.7 - uT * 1.2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), smoothstep(0.8, 0.97, n) * 0.35 * fd); }' : '') +
            // shore foam: vSw is how close the water is to land (0 deep, 1 at the shore); a line laps in and out
            (opt.foam ? '\n{ float fd = 1.0 - smoothstep(18.0, 45.0, length(vWP - cameraPosition)); float lap = 0.8 + 0.07 * sin(uT * 1.3 + vWP.x * 0.8 + vWP.z * 0.55); float f = (1.0 - smoothstep(0.0, 0.03, abs(vSw - lap))) * 0.6 * step(0.01, vSw) + smoothstep(0.955, 0.995, vSw) * 0.8; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), f * fd); }' : '') +
            // rivers: soft bright bands that slide downhill (vSw holds the height of the riverbed)
            (opt.flow ? '\n{ float fd = 1.0 - smoothstep(14.0, 34.0, length(vWP - cameraPosition)); float s = sin((vSw * 22.0 + uT * 0.55) * 6.2832 + sin(vWP.x * 2.0) * 0.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), smoothstep(0.55, 0.95, s) * 0.3 * fd); }' : ''))
          .replace('#include <emissivemap_fragment>', '{ float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); diffuseColor.rgb = mix(vec3(l * 0.62) + vec3(0.7882, 0.7647, 0.8471) * 0.38, diffuseColor.rgb, vK); }\n#include <emissivemap_fragment>\n' + WAVE + (opt.terr && !opt.far ? '\nif (snowM > 0.0) { vec3 gc = floor(vWP * 22.0); float g = hn(gc.xz + gc.y * 7.13), fd = 1.0 - smoothstep(8.0, 20.0, length(vWP - cameraPosition)); totalEmissiveRadiance += vec3(step(0.988, g) * max(0.0, sin(uT * 3.0 + g * 70.0)) * snowM * fd * 0.7); }' : ''))
          .replace('#include <fog_fragment>', `{ float mh = 1.0 - smoothstep(0.05, 0.32, vWP.y), mn = vn(vWP.xz * 0.11 + vec2(uT * 0.05, uT * 0.01)) * 0.7 + vn(vWP.xz * 0.31 - uT * 0.04) * 0.3;
              gl_FragColor.rgb = mix(gl_FragColor.rgb, uMist, mh * 0.32 * smoothstep(0.45, 0.85, mn)); }
            #include <fog_fragment>`);
      };
      return mat;
    };
    // no grid lines: the hexes stay underneath, for walking and for who holds what
    landMat = make(0, { sway: true, terr: true }); lodMat = make(0, { terr: true, far: true }); waterMat = make(0, { wave: true, foam: true }); riverMat = make(0, { wave: true, flow: true });
    tileGroup = new T.Group(); scene.add(tileGroup);
    {
      const bm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT, uC: { value: new T.Color('#ffc928') } },
        vertexShader: 'varying vec2 vUv; varying float vC; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vC = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform float uT; uniform vec3 uC; varying vec2 vUv; varying float vC; void main(){ float up = vUv.y, bands = pow(0.5 + 0.5 * sin(up * 22.0 - uT * 5.0), 4.0), core = pow(vC, 3.0); float a = pow(1.0 - up, 1.1) * (0.4 + 0.55 * core + 0.3 * bands); gl_FragColor = vec4(mix(uC, vec3(1.0, 0.98, 0.9), core * 0.8 + bands * 0.2), a); }' });
      beam = new T.Mesh(new T.CylinderGeometry(0.4, 0.75, 7, 20, 1, true), bm); beam.geometry.translate(0, 3.5, 0); beam.layers.set(1); beam.visible = false; beam.renderOrder = 5; scene.add(beam);
      const rm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform float uT; varying vec2 vUv; void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p), k = fract(uT * 0.7); float ring = exp(-pow((r - 0.35 - k * 0.6) / 0.05, 2.0)) * (1.0 - k) + exp(-pow((r - 0.42) / 0.04, 2.0)) * 0.8; gl_FragColor = vec4(1.0, 0.85, 0.4, ring); }' });
      beamRing = new T.Mesh(new T.PlaneGeometry(3.2, 3.2), rm); beamRing.rotation.x = -Math.PI / 2; beamRing.layers.set(1); beamRing.visible = false; beamRing.renderOrder = 4; scene.add(beamRing);
    }
    // low-poly pieces, built once
    const M4 = new T.Matrix4(), Qn = new T.Quaternion(), Eu = new T.Euler(), Vs = new T.Vector3(), Vp = new T.Vector3();
    const flat = (geo) => { const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals(); return g; };
    const merge = (parts) => {
      const pos = [], nor = [];
      for (const [geo, x, y, z, rx, ry, rz, s, sy] of parts) { const g = flat(geo.clone()); Eu.set(rx || 0, ry || 0, rz || 0); Qn.setFromEuler(Eu); M4.compose(Vp.set(x || 0, y || 0, z || 0), Qn, Vs.set(s || 1, (s || 1) * (sy || 1), s || 1)); g.applyMatrix4(M4); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
      const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return out;
    };
    P = {
      trunk: merge([[new T.CylinderGeometry(0.035, 0.05, 0.32, 5), 0, 0.16, 0]]),
      blob: merge([[new T.IcosahedronGeometry(0.25, 0), 0, 0.5, 0], [new T.IcosahedronGeometry(0.17, 0), 0.13, 0.62, 0.06]]),
      pine: merge([[new T.ConeGeometry(0.23, 0.46, 7), 0, 0.36, 0], [new T.ConeGeometry(0.18, 0.4, 7), 0, 0.58, 0], [new T.ConeGeometry(0.12, 0.3, 7), 0, 0.78, 0]]),
      snowtip: merge([[new T.ConeGeometry(0.075, 0.13, 7), 0, 0.9, 0]]),
      bush: merge([[new T.IcosahedronGeometry(0.14, 0), 0, 0.08, 0, 0, 0, 0, 1, 0.7], [new T.IcosahedronGeometry(0.1, 0), 0.1, 0.06, 0.04, 0, 0, 0, 1, 0.7]]),
      cactus: merge([[new T.CylinderGeometry(0.055, 0.065, 0.5, 6), 0, 0.25, 0], [new T.CylinderGeometry(0.035, 0.035, 0.18, 5), 0.12, 0.36, 0], [new T.CylinderGeometry(0.035, 0.035, 0.1, 5), 0.075, 0.27, 0, 0, 0, Math.PI / 2]]),
      rock: merge([[new T.DodecahedronGeometry(0.12, 0), 0, 0.05, 0, 0.3, 0.6, 0, 1, 0.65]]),
      tuft: merge([[new T.ConeGeometry(0.02, 0.16, 3), 0, 0.08, 0, 0, 0, 0.25], [new T.ConeGeometry(0.02, 0.2, 3), 0.04, 0.1, 0.02, 0.1, 0, -0.1], [new T.ConeGeometry(0.02, 0.14, 3), -0.03, 0.07, 0.03, -0.2, 0, -0.3]]),
      flower: merge([[new T.IcosahedronGeometry(0.035, 0), 0, 0.12, 0], [new T.IcosahedronGeometry(0.03, 0), 0.07, 0.09, 0.04]]),
      reed: merge([[new T.ConeGeometry(0.02, 0.36, 3), 0, 0.18, 0], [new T.ConeGeometry(0.02, 0.3, 3), 0.06, 0.15, 0.03, 0, 0, -0.15], [new T.ConeGeometry(0.02, 0.32, 3), -0.05, 0.16, -0.02, 0, 0, 0.15]]),
      cat: merge([[new T.CylinderGeometry(0.03, 0.03, 0.08, 5), 0, 0.37, 0], [new T.CylinderGeometry(0.028, 0.028, 0.07, 5), 0.085, 0.31, 0.03]]),
      lily: merge([[new T.CylinderGeometry(0.11, 0.11, 0.015, 8), 0, 0, 0]]),
      // the lands to come
      palm: merge([[new T.CylinderGeometry(0.025, 0.04, 0.34, 5), 0.03, 0.17, 0, 0, 0, -0.18], [new T.CylinderGeometry(0.022, 0.026, 0.3, 5), 0.1, 0.45, 0, 0, 0, -0.42]]),
      frond: merge([0, 1, 2, 3, 4, 5].map((k) => [new T.ConeGeometry(0.06, 0.34, 3), 0.17 + Math.cos(k * 1.05) * 0.13, 0.58, Math.sin(k * 1.05) * 0.13, Math.sin(k * 1.05) * 1.15, 0, -Math.cos(k * 1.05) * 1.15, 1, 0.35])),
      coral: merge([[new T.ConeGeometry(0.03, 0.2, 5), 0, 0.1, 0], [new T.ConeGeometry(0.025, 0.16, 5), 0.05, 0.08, 0.02, 0, 0, -0.5], [new T.ConeGeometry(0.025, 0.15, 5), -0.04, 0.07, -0.02, 0.4, 0, 0.5], [new T.IcosahedronGeometry(0.05, 0), 0.02, 0.02, 0.06]]),
      giant: merge([[new T.CylinderGeometry(0.06, 0.11, 0.62, 6), 0, 0.31, 0], [new T.CylinderGeometry(0.02, 0.03, 0.22, 4), 0.1, 0.45, 0, 0, 0, -0.9]]),
      crown: merge([[new T.IcosahedronGeometry(0.36, 0), 0, 0.86, 0, 0, 0, 0, 1, 0.75], [new T.IcosahedronGeometry(0.25, 0), 0.22, 0.74, 0.1, 0, 0, 0, 1, 0.8], [new T.IcosahedronGeometry(0.22, 0), -0.2, 0.76, -0.08, 0, 0, 0, 1, 0.8]]),
      stem: merge([[new T.CylinderGeometry(0.025, 0.035, 0.14, 6), 0, 0.07, 0], [new T.CylinderGeometry(0.018, 0.024, 0.09, 6), 0.08, 0.045, 0.03]]),
      cap: merge([[new T.SphereGeometry(0.075, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.13, 0, 0, 0, 0, 1, 0.7], [new T.SphereGeometry(0.05, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), 0.08, 0.085, 0.03, 0, 0, 0, 1, 0.7]]),
      acacia: merge([[new T.CylinderGeometry(0.02, 0.035, 0.42, 5), 0, 0.21, 0, 0, 0, 0.12], [new T.CylinderGeometry(0.015, 0.02, 0.2, 4), -0.07, 0.36, 0, 0, 0, 0.7]]),
      flat: merge([[new T.CylinderGeometry(0.3, 0.22, 0.09, 8), 0.02, 0.46, 0], [new T.CylinderGeometry(0.17, 0.13, 0.07, 7), -0.15, 0.43, 0.05]]),
      tor: merge([[new T.DodecahedronGeometry(0.15, 0), 0, 0.1, 0, 0.2, 0.4, 0, 1, 0.75], [new T.DodecahedronGeometry(0.11, 0), 0.03, 0.27, 0.02, 0.5, 1.1, 0.2, 1, 0.8], [new T.DodecahedronGeometry(0.08, 0), -0.01, 0.4, -0.01, 0.1, 0.3, 0.4, 1, 0.85]]),
      mound: merge([[new T.ConeGeometry(0.08, 0.3, 6), 0, 0.15, 0], [new T.ConeGeometry(0.05, 0.2, 5), 0.06, 0.1, 0.03]]),
      crystal: merge([[new T.OctahedronGeometry(0.07, 0), 0, 0.16, 0, 0, 0, 0.1, 1, 3], [new T.OctahedronGeometry(0.05, 0), 0.07, 0.1, 0.02, 0, 0, -0.55, 1, 2.6], [new T.OctahedronGeometry(0.045, 0), -0.06, 0.08, -0.03, 0.5, 0, 0.5, 1, 2.4]]),
      plank: merge([[new T.BoxGeometry(0.34, 0.05, 0.86), 0, 0, 0], [new T.BoxGeometry(0.03, 0.12, 0.86), 0.16, 0.08, 0], [new T.BoxGeometry(0.03, 0.12, 0.86), -0.16, 0.08, 0]]),
    };
    // drifting motes
    const MOTES = 150; mPos = new Float32Array(MOTES * 3); mSeed = Array.from({ length: MOTES }, () => [Math.random(), Math.random(), Math.random()]);
    moteGeo = new T.BufferGeometry(); moteGeo.setAttribute('position', new T.BufferAttribute(mPos, 3));
    const dc = A.make(32, 32), dx = dc.getContext('2d'), dg = dx.createRadialGradient(16, 16, 0, 16, 16, 16); dg.addColorStop(0, 'rgba(255,255,255,1)'); dg.addColorStop(0.5, 'rgba(255,255,255,.6)'); dg.addColorStop(1, 'rgba(255,255,255,0)'); dx.fillStyle = dg; dx.fillRect(0, 0, 32, 32);
    moteMat = new T.PointsMaterial({ size: 0.11, map: new T.CanvasTexture(dc), transparent: true, depthWrite: false, opacity: 0.75, color: 0xfff6c0 });
    motes = new T.Points(moteGeo, moteMat); motes.layers.set(1); motes.frustumCulled = false; scene.add(motes);
    // ink contours
    depthRT = new T.WebGLRenderTarget(1, 1); depthRT.depthTexture = new T.DepthTexture(1, 1); depthRT.depthTexture.type = T.UnsignedIntType;
    depthOnly = new T.MeshBasicMaterial({ colorWrite: false });
    edgeMat = new T.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { tDepth: { value: depthRT.depthTexture }, px: { value: new T.Vector2() }, cNear: { value: camera.near }, cFar: { value: camera.far }, ink: { value: new T.Color(INK) }, fogNear: { value: 16 }, fogFar: { value: 30 }, thr: { value: 0.009 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `#include <packing>
        uniform sampler2D tDepth; uniform vec2 px; uniform float cNear, cFar, fogNear, fogFar, thr; uniform vec3 ink; varying vec2 vUv;
        float iz(vec2 uv){ return -1.0 / perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cNear, cFar); }
        void main(){
          float c = iz(vUv);
          float l1 = iz(vUv - vec2(px.x, 0.0)), r1 = iz(vUv + vec2(px.x, 0.0)), d1 = iz(vUv - vec2(0.0, px.y)), u1 = iz(vUv + vec2(0.0, px.y));
          float l2 = iz(vUv - vec2(px.x, 0.0) * 2.0), r2 = iz(vUv + vec2(px.x, 0.0) * 2.0), d2 = iz(vUv - vec2(0.0, px.y) * 2.0), u2 = iz(vUv + vec2(0.0, px.y) * 2.0);
          float a1 = max(abs(l1 + r1 - 2.0 * c), abs(d1 + u1 - 2.0 * c)) / c, a2 = max(abs(l2 + r2 - 2.0 * c), abs(d2 + u2 - 2.0 * c)) / c;
          // a speck from a bump shows at one distance only; a real edge shows at both
          float lap = min(a1, a2);
          gl_FragColor = vec4(ink, smoothstep(thr, thr * 2.6, lap) * (1.0 - smoothstep(fogNear, fogFar, 1.0 / c)) * 0.78);
        }`,
    });
    edgeScene = new T.Scene(); edgeCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); edgeScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), edgeMat));
    const RIM = W.RAD * 1.42;
    ocean = new T.Mesh(new T.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uMist: uMist, rim: { value: RIM }, deep: { value: new T.Color('#4fb6d6') }, fogNear: { value: 16 }, fogFar: { value: 30 } },
      vertexShader: 'varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 uMist, deep; uniform float rim, fogNear, fogFar; varying vec3 vWP; void main(){ float r = length(vWP.xz), a = smoothstep(rim - 5.0, rim + 1.0, r); float f = smoothstep(fogNear, fogFar * 1.3, length(vWP - cameraPosition)); gl_FragColor = vec4(mix(deep, uMist, max(f, 0.25)), a); }',
    }));
    ocean.position.y = SEA_Y - 0.06; ocean.renderOrder = -2; ocean.layers.set(1); scene.add(ocean);
    const cc = A.make(128, 128), cx = cc.getContext('2d'); for (const [x, y, r] of [[64, 74, 40], [38, 80, 26], [92, 80, 28], [56, 56, 26], [80, 58, 22]]) { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.6, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = g; cx.fillRect(0, 0, 128, 128); }
    const cloudTex = new T.CanvasTexture(cc); clouds = [];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + Math.random() * 0.2, r = RIM + 2 + Math.random() * 7, s = new T.Sprite(new T.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.85, fog: true })); s.position.set(Math.cos(a) * r, SEA_Y + 0.4 + Math.random() * 0.8, Math.sin(a) * r); const k = 5 + Math.random() * 5; s.scale.set(k, k * 0.55, 1); s.userData = { a, r, sp: 0.004 + Math.random() * 0.006 }; s.layers.set(1); scene.add(s); clouds.push(s); }
    shadowGeo = new T.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2); shadowMat = new T.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.18, depthWrite: false });
    camera.layers.enable(1); camera.layers.enable(2);
    bindInput(M.canvas);
  }

  /* ---------- a tile: land, small plants and water, each its own mesh ---------- */
  const CORN = [0, 1, 2, 3, 4, 5].map((k) => [Math.cos(Math.PI / 6 + (k * Math.PI) / 3), Math.sin(Math.PI / 6 + (k * Math.PI) / 3)]);
  const segD = (px, pz, bx, bz) => { const l2 = bx * bx + bz * bz, k = Math.max(0, Math.min(1, (px * bx + pz * bz) / l2)); return Math.hypot(px - bx * k, pz - bz * k); };
  const rnd = (t, i) => W.hash(t.q * 41 + i * 7, t.r * 23 - i * 3);
  const mixHex = (a, b, k) => { const x = rgb(a), y = rgb(b); return [0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * k); };
  const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const palC = {}, pc = (id) => palC[id] || (palC[id] = Object.fromEntries(Object.entries(W.REG[id].pal).map(([k, v]) => [k, rgb(v)])));
  const SNOW = { ridge: 1.5, dunes: 9 };
  // water colour blends between regions too
  const waterCol = (w) => { const out = [0, 0, 0]; for (const [id, k] of regMix(w)) { const c = pc(id).water; out[0] += c[0] * k; out[1] += c[1] * k; out[2] += c[2] * k; } return out; };
  const FOAM = rgb('#e2fff8');
  // what the ground is at a world point, as soft bands rather than hexes: the elevation (with a little wobble) picks
  // shore, meadow, woods, hills or mountain, each fading into the next; neighbouring regions fade into each other too
  const bandsOf = (wx, wz, e) => {
    const S = W.sat, sm = W.sm, ej = e + (W.vnoise(wx * 0.9 + 4, wz * 0.9 + 1) - 0.5) * 0.024 + (W.vnoise(wx * 2.3, wz * 2.3) - 0.5) * 0.008, T4 = W.T;
    const lo = sm(S((ej - T4[1] + 0.008) / 0.016)), fo = sm(S((ej - T4[2] + 0.01) / 0.02)), hi = sm(S((ej - T4[3] + 0.01) / 0.02)), mo = sm(S((ej - T4[4] + 0.01) / 0.02));
    return { lo, fo, hi, mo, shore: 1 - lo, low: lo - fo, forest: fo - hi, hill: hi - mo, mount: mo };
  };
  const regMix = (w) => { const out = []; let sum = 0; for (const id in w) { const v = w[id] * w[id]; if (v > 0.0004) { out.push([id, v]); sum += v; } } for (const o of out) o[1] /= sum; return out; };
  // ground colour plus how much of it is rock, snow and hillside (the shader adds fine detail for those)
  function ground(wx, wz, y, ny, e, w, curv) {
    const S = W.sat, sm = W.sm, B = bandsOf(wx, wz, e), slope = 1 - ny;
    const n = W.vnoise(wx * 0.7 + 7, wz * 0.7 + 3), n2 = W.vnoise(wx * 1.3, wz * 1.3), n3 = W.vnoise(wx * 2.6 + 11, wz * 2.6 + 5);
    const out = [0, 0, 0]; let rockT = 0, snowT = 0, hillT = 0;
    for (const [id, k] of regMix(w)) {
      const p = pc(id);
      let c = mix3(p.shore, p.low, B.lo); c = mix3(c, p.forest, B.fo); c = mix3(c, p.hill, B.hi);
      // meadow grass drifts across the lowland
      c = mix3(c, p.grass, S((n - 0.4) * 1.4) * 0.8 * (1 - B.hi) * B.lo);
      // hills: sunny crests, earthy patches on the steeper sides
      const earth = sm(S((slope - 0.16) / 0.2)) * (0.22 + n3 * 0.3) * B.hi;
      c = mix3(c, p.low, S(curv * 7) * 0.25 * B.hi); c = mix3(c, p.rock, earth);
      // rock: steep faces and high ground; grass keeps hold of low, flat ledges
      let rock = Math.max(sm(S((0.68 - ny) / 0.1)), sm(S((y - 0.92) / 0.14)));
      rock *= 1 - sm(S((ny - 0.86) / 0.08)) * (1 - sm(S((y - 1.2) / 0.2))) * 0.85;
      let rc = mix3(p.mount, p.wall, S((0.78 - ny) * 1.5) * (0.55 + n3 * 0.45));
      rc = mix3(rc, p.rock, S(S((y - 1.0) / 1.3) * 0.5 + (n2 - 0.5) * 0.3));
      c = mix3(c, rc, rock);
      // snow: a ragged snowline, drifts on flat ledges below it, bare rock where it is too steep to hold
      // snow: the shader draws it, crisp and ragged, from this smooth amount (over 0.5 means snow)
      const sl = W.REG[id].snow || SNOW[id] || 1.95, cap = S(0.5 + (y - sl - 0.08) * 1.6) * sm(S((ny - 0.3) / 0.3)), ledge = S(0.5 + (y - sl + 0.25) * 1.5) * sm(S((ny - 0.86) / 0.08)) * 0.85;
      for (let i = 0; i < 3; i++) out[i] += c[i] * k;
      rockT += rock * k; snowT += Math.max(cap, ledge) * k; hillT += B.hi * (1 - rock) * sm(S((slope - 0.06) / 0.14)) * k;
    }
    const j = 0.975 + n2 * 0.045;
    return [[out[0] * j, out[1] * j, out[2] * j], rockT, snowT, hillT];
  }
  const Z3 = [0, 0, 0];
  // unit directions to the six neighbours, in W.NB order
  const DIR = W.NB.map(([dq, dr]) => { const [x, z] = W.hexToXZ(dq, dr), l = Math.hypot(x, z); return [x / l, z / l]; });
  class Bucket {
    constructor() { this.pos = []; this.nor = []; this.col = []; this.sw = []; this.tr = []; this.sid = []; this.swt = []; }
    tri(a, b, c, rgbOf, outward) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const mx = (a[0] + b[0] + c[0]) / 3, mz = (a[2] + b[2] + c[2]) / 3;
      if (outward ? nx * mx + nz * mz < 0 : ny < 0) { [b, c] = [c, b]; nx = -nx; ny = -ny; nz = -nz; }
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const c0 = typeof rgbOf === 'function' ? rgbOf((a[1] + b[1] + c[1]) / 3, ny, mx, mz) : rgbOf, lit = 0.8 + 0.2 * Math.max(0, nx * -0.55 + ny * 0.75 + nz * 0.36);
      for (const p of [a, b, c]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(nx, ny, nz); this.col.push(c0[0] * lit, c0[1] * lit, c0[2] * lit); this.sw.push(0); this.tr.push(0, 0, 0); }
    }
    // a, b, c: { p: [x, y, z], n: [x, y, z], c: [r, g, b], s: extra value per vertex }
    triV(a, b, c) {
      const ux = b.p[0] - a.p[0], uz = b.p[2] - a.p[2], vx = c.p[0] - a.p[0], vz = c.p[2] - a.p[2];
      if (uz * vx - ux * vz < 0) [b, c] = [c, b];
      for (const v of [a, b, c]) { this.pos.push(v.p[0], v.p[1], v.p[2]); this.nor.push(v.n[0], v.n[1], v.n[2]); this.col.push(v.c[0], v.c[1], v.c[2]); this.sw.push(v.s || 0); const m = v.m || Z3; this.tr.push(m[0], m[1], m[2]); }
    }
    put(geo, x, y, z, s, ry, c3, sway, sy) {
      const p = geo.attributes.position.array, n = geo.attributes.normal.array, c = Math.cos(ry || 0), sn = Math.sin(ry || 0), h = s * (sy || 1);
      for (let i = 0; i < p.length; i += 3) {
        const lx = p[i] * s, ly = p[i + 1] * h, lz = p[i + 2] * s;
        this.pos.push(x + lx * c - lz * sn, y + ly, z + lx * sn + lz * c); this.nor.push(n[i] * c - n[i + 2] * sn, n[i + 1], n[i] * sn + n[i + 2] * c);
        this.col.push(c3[0], c3[1], c3[2]); this.sw.push(sway ? Math.max(0, p[i + 1]) * sway : 0); this.tr.push(0, 0, 0);
      }
    }
    // copy this tile's pieces into a chunk, in world space, with the song weights of each point:
    // its own tile and up to two neighbours, weighted along a wandering line (the same nudge whichever tile asks, so both sides agree)
    appendTo(dst, t) {
      const nv = this.pos.length / 3, memo = new Map(), nb = t.nbl;
      for (let i = 0; i < nv; i++) {
        const lx = this.pos[i * 3], lz = this.pos[i * 3 + 2], key = Math.round(lx * 20) * 1000 + Math.round(lz * 20);
        let r = memo.get(key);
        if (!r) { r = songW(t, lx, lz); memo.set(key, r); }
        dst.pos.push(lx + t.x, this.pos[i * 3 + 1], lz + t.z); dst.nor.push(this.nor[i * 3], this.nor[i * 3 + 1], this.nor[i * 3 + 2]);
        dst.col.push(this.col[i * 3], this.col[i * 3 + 1], this.col[i * 3 + 2]); dst.sw.push(this.sw[i]); dst.tr.push(this.tr[i * 3], this.tr[i * 3 + 1], this.tr[i * 3 + 2]);
        dst.sid.push(t.li, r[1] >= 0 ? nb[r[1]].li : t.li, r[3] >= 0 ? nb[r[3]].li : t.li); dst.swt.push(r[0], r[1] >= 0 ? r[2] : 0, r[3] >= 0 ? r[4] : 0);
      }
    }
    // one mesh for a whole chunk; its arrays are dropped once they are on the graphics card
    mesh(mat) {
      if (!this.pos.length) return null;
      const g = new T.BufferGeometry(), U8 = (a, k) => { const o = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) o[i] = Math.max(0, Math.min(255, Math.round(a[i] * k))); return o; };
      const free = function () { this.array = null; };
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.nor), 3));
      g.setAttribute('color', new T.BufferAttribute(U8(this.col, 1), 3, true)); g.setAttribute('sway', new T.BufferAttribute(new Float32Array(this.sw), 1));
      g.setAttribute('terr', new T.BufferAttribute(U8(this.tr, 255), 3, true)); g.setAttribute('sid', new T.BufferAttribute(new Float32Array(this.sid), 3)); g.setAttribute('swt', new T.BufferAttribute(U8(this.swt, 255), 3, true));
      g.computeBoundingSphere();
      for (const k in g.attributes) g.attributes[k].onUpload(free);
      return new T.Mesh(g, mat);
    }
  }
  // song weights of a point in a tile: [own weight, neighbour dir, weight, neighbour dir, weight] (dir -1: none)
  const songW = (t, lx, lz) => {
    const inside = (px, pz) => { let m = -9; for (let k = 0; k < 6; k++) { const v = px * DIR[k][0] + pz * DIR[k][1]; if (v > m) m = v; } return 0.866 - m; };
    const gIn = (ed) => W.sm(W.sat((ed + 0.4) / 0.8)), r = [1, -1, 0, -1, 0];
    if (inside(lx, lz) >= 0.82) return r;
    const wx = t.x + lx, wz = t.z + lz, x = lx + (W.vnoise(wx * 0.9 + 3, wz * 0.9) - 0.5) * 0.8, z = lz + (W.vnoise(wx * 0.9, wz * 0.9 + 7) - 0.5) * 0.8;
    r[0] = gIn(inside(x, z)); let j = 1;
    for (let k = 0; k < 6 && j < 5; k++) { if (x * DIR[k][0] + z * DIR[k][1] < 0.3) continue; const wk = gIn(inside(x - DIR[k][0] * 1.7320508, z - DIR[k][1] * 1.7320508)); if (wk > 0.001) { r[j] = k; r[j + 1] = wk; j += 2; } }
    return r;
  };
  M.buildTile = (t) => buildTile(t);
  function buildTile(t) {
    const water = t.kind === 0, reg = t.reg, pal = W.REG[reg].pal, nbs = W.nbs(t);
    const coast = water ? nbs.some((n) => n.kind > 0) : nbs.some((n) => n.kind === 0), N = water ? (coast ? 5 : 3) : t.kind >= 4 ? 7 : 5;
    const land = new Bucket(), det = new Bucket(), wat = new Bucket();
    // heights are shared by neighbouring points: every sextant sits on one lattice, so a small memo keeps the cost down
    const memo = new Map(), Hm = (x, z) => { const k = Math.round(x * 1000) * 100003 + Math.round(z * 1000); let v = memo.get(k); if (v == null) { v = W.HE(t.x + x, t.z + z); memo.set(k, v); } return v; };
    const Y = (x, z) => Math.max(SEA_Y - 0.3, Hm(x, z).h);
    const side = rgb(pal.wall);
    const L1 = [CORN[0][0] / N, CORN[0][1] / N], L2 = [CORN[1][0] / N, CORN[1][1] / N], det2 = L1[0] * L2[1] - L1[1] * L2[0];
    // the ground: every tile has some, under water too (it shows where a lake or the sea runs shallow)
    const vert = (x, z) => {
      const he = Hm(x, z), y = Y(x, z), a = Y(x + L1[0], z + L1[1]), b = Y(x - L1[0], z - L1[1]), c = Y(x + L2[0], z + L2[1]), d = Y(x - L2[0], z - L2[1]), e = Y(x + L2[0] - L1[0], z + L2[1] - L1[1]), f = Y(x - L2[0] + L1[0], z - L2[1] + L1[1]);
      const g1 = (a - b) / 2, g2 = (c - d) / 2, hx = (g1 * L2[1] - g2 * L1[1]) / det2, hz = (g2 * L1[0] - g1 * L2[0]) / det2, nl = Math.hypot(hx, 1, hz), n = [-hx / nl, 1 / nl, -hz / nl];
      // baked shade: hollows, the feet of slopes and riverbanks a touch darker
      const avg = (a + b + c + d + e + f) / 6, hollow = W.sat((avg - y) * 5.5) * 0.2, bank = W.sat(1 - W.riverD(t.x + x, t.z + z) / 0.55) * 0.1;
      const lit = 0.88 + 0.12 * Math.max(0, n[0] * -0.55 + n[1] * 0.75 + n[2] * 0.36), k = lit * (1 - hollow - bank) * (y < SEA_Y ? 0.85 : 1);
      const [col, rock, snow, hill] = ground(t.x + x, t.z + z, y, n[1], he.e, he.w, y - avg);
      return { p: [x, y, z], n, c: col.map((v) => v * k), m: [rock, snow, hill], y };
    };
    // the water: a flat sheet at sea level, paler where the ground beneath comes up (vSw: 0 deep, 1 at the waterline)
    const wvert = (x, z) => { const he = Hm(x, z), kk = W.sat(1 - (SEA_Y - he.h) / 0.28), wc = waterCol(he.w), deep = wc.map((v) => v * 0.97), shallow = mix3(wc, FOAM, 0.5), c = deep.map((v, i) => v + (shallow[i] - v) * Math.pow(kk, 1.6) * 0.75); return { p: [x, SEA_Y, z], n: [0, 1, 0], c, s: kk, y: Hm(x, z).h }; };
    const wantWater = water || coast;
    let low = !wantWater ? 9 : 0;
    for (let k = 0; k < 6; k++) {
      const B = CORN[k], C = CORN[(k + 1) % 6], Pt = [], Wt = [];
      for (let i = 0; i <= N; i++) { Pt.push([]); Wt.push([]); for (let j = 0; j <= N - i; j++) { const x = (B[0] * i) / N + (C[0] * j) / N, z = (B[1] * i) / N + (C[1] * j) / N; const v = water && !coast ? { y: -9 } : vert(x, z); Pt[i].push(v); low = Math.min(low, v.y); if (wantWater) Wt[i].push(wvert(x, z)); } }
      const tri3 = (P0, i0, j0, i1, j1, i2, j2, ok) => { const a = P0[i0][j0], b = P0[i1][j1], c = P0[i2][j2]; if (ok(a.y, b.y, c.y)) (P0 === Pt ? land : wat).triV(a, b, c); };
      // ground under deep water is never seen: skip it; water over dry land is never seen either
      const gOk = water ? (a, b, c) => Math.max(a, b, c) > SEA_Y - 0.08 : () => true, wOk = (a, b, c) => Math.min(a, b, c) < SEA_Y + 0.04;
      for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) {
        tri3(Pt, i, j, i + 1, j, i, j + 1, gOk); if (i + j < N - 1) tri3(Pt, i + 1, j, i + 1, j + 1, i, j + 1, gOk);
        if (wantWater) { tri3(Wt, i, j, i + 1, j, i, j + 1, wOk); if (i + j < N - 1) tri3(Wt, i + 1, j, i + 1, j + 1, i, j + 1, wOk); }
      }
      // sides, seen only while a tile rises out of the mist
      if (!water || coast) for (let s2 = 0; s2 < N; s2++) { const a = Pt[N - s2][s2].p, b = Pt[N - s2 - 1][s2 + 1].p, dep = -DEPTH; land.tri(a, b, [b[0], dep, b[2]], side, true); land.tri(a, [b[0], dep, b[2]], [a[0], dep, a[2]], side, true); }
      if (water) for (let s2 = 0; s2 < N; s2++) { const a = Wt[N - s2][s2].p, b = Wt[N - s2 - 1][s2 + 1].p, dep = SEA_Y - 0.12, wc = rgb(pal.water); wat.tri(a, b, [b[0], dep, b[2]], wc, true); wat.tri(a, [b[0], dep, b[2]], [a[0], dep, a[2]], wc, true); }
    }
    // plants and stones follow the land's bands too, so woods and meadows have ragged natural edges, not hex ones
    const dry = (x, z) => Y(x, z) > SEA_Y + 0.05;
    const clear = (x, z, r) => { if (t.poi && Math.hypot(x, z) < 0.6) return false; for (const n of t.road) if (segD(x, z, (n.x - t.x) / 2, (n.z - t.z) / 2) < r) return false; return W.riverD(t.x + x, t.z + z) > r + 0.12; };
    // candidate spots spread over the whole hex (not a circle), kept if the ground there wants them
    const spots = (n, seed, want) => { const out = []; for (let i = 0; i < n; i++) { const x = (rnd(t, seed + i) * 2 - 1) * 0.98, z = (rnd(t, seed + 50 + i) * 2 - 1) * 0.98, k = rnd(t, seed + 90 + i); if (Math.max(Math.abs(x) * 0.866 + Math.abs(z) * 0.5, Math.abs(z)) > 0.9) continue; if (!dry(x, z) || !clear(x, z, 0.2)) continue; const he = Hm(x, z), B = bandsOf(t.x + x, t.z + z, he.e); if (rnd(t, seed + 130 + i) < want(B, he.w)) out.push([x, z, k, he.w]); } return out; };
    const pick = (w, k) => { let acc = 0; for (const [id, v] of regMix(w)) { acc += v; if (k * 0.999 < acc) return id; } return reg; };
    const shade = (hex, k) => rgb(hex).map((v) => v * (0.9 + k * 0.2));
    if (t.kind > 0 || coast) {
      for (const [x, z, k, w] of spots(16, 10, (B, w) => (B.forest * 0.62 + B.hill * 0.1 + B.low * 0.025) * (1 - (w.dunes || 0) * 0.66))) {
        const y0 = Y(x, z); if (y0 > 1.15) continue;
        const s = 0.7 + k * 0.55, ry = k * 6.28, r2 = pick(w, rnd(t, Math.round(k * 997))), p2 = W.REG[r2].pal;
        if (r2 === 'keys') { land.put(P.palm, x, y0, z, s, ry, rgb('#a87a52'), 0.4); land.put(P.frond, x, y0, z, s, ry, shade(k > 0.5 ? p2.tree : p2.tree2, k), 1.1); }
        else if (r2 === 'hollow') { const big = s * 1.35; land.put(P.giant, x, y0, z, big, ry, rgb('#5e4a5a'), 0.2); land.put(P.crown, x, y0, z, big, ry, shade(k > 0.45 ? p2.tree : p2.tree2, k), 0.6); }
        else if (r2 === 'steppe') { land.put(P.acacia, x, y0, z, s, ry, rgb('#6e5236'), 0.3); land.put(P.flat, x, y0, z, s, ry, shade(k > 0.5 ? p2.tree : p2.tree2, k), 0.5); }
        else if (r2 === 'glass') { if (k > 0.55) land.put(P.crystal, x, y0, z, s * 1.4, ry, rgb(['#8ff0ff', '#ffb4e8', '#c4a8ff', '#a8ffd8'][Math.floor(k * 7.99) % 4]), 0); else { land.put(P.trunk, x, y0, z, s, ry, rgb('#8a7a9a'), 0.3); land.put(P.blob, x, y0, z, s, ry, shade(k > 0.3 ? p2.tree2 : p2.tree, k), 0.8); } }
        else if (r2 === 'ridge') { land.put(P.trunk, x, y0, z, s, ry, rgb('#7a5236'), 0.3); land.put(P.pine, x, y0, z, s, ry, shade(p2.tree, k), 0.9); land.put(P.snowtip, x, y0, z, s, ry, rgb('#ffffff'), 0.9); }
        else if (r2 === 'dunes') { if (k > 0.5) land.put(P.cactus, x, y0, z, s * 0.9, ry, shade('#4fae6a', k), 0); else det.put(P.bush, x, y0, z, s * 1.2, ry, shade('#b8b060', k), 0.6); }
        else { const autumn = ['#e0783e', '#ffb050', '#e8503a', '#ffd060', '#c4a040'], c = r2 === 'works' ? autumn[Math.floor(k * 4.99)] : k > 0.5 ? p2.tree : p2.tree2, big = r2 === 'marsh' && k > 0.7; land.put(P.trunk, x, y0, z, s, ry, rgb('#7a5236'), 0.3); land.put(P.blob, x, y0, z, s * (big ? 1.2 : 1), ry, shade(c, k), 0.8, big ? 0.8 : 1); }
      }
      for (const [x, z, k, w] of spots(6, 200, (B, w) => B.forest * 0.7 * (1 - (w.dunes || 0)))) det.put(P.bush, x, Y(x, z), z, 0.8 + k * 0.5, k * 6, shade(W.REG[pick(w, k)].pal.tree2, k * 0.6), 0.5);
      for (const [x, z, k, w] of spots(9, 300, (B) => B.low * 0.9 + B.hill * 0.55 + B.shore * 0.35 + B.forest * 0.22)) { const r2 = pick(w, k); det.put(P.tuft, x, Y(x, z), z, 0.9 + k * 0.6, k * 6.28, shade(r2 === 'dunes' ? '#c8a858' : W.REG[r2].pal.grass, k * 0.5 - 0.15), 1.6); }
      { const fl = ['#ff6aa0', '#ffffff', '#ffc928', '#b48cff']; for (const [x, z, k] of spots(4, 400, (B, w) => B.low * 0.75 * (1 - (w.dunes || 0)))) det.put(P.flower, x, Y(x, z), z, 1, k * 6, rgb(fl[Math.floor(k * 3.99)]), 1.2); }
      for (const [x, z, k, w] of spots(5, 500, (B, w) => B.hill * 0.6 + B.mount * 0.45 + (w.dunes || 0) * 0.35 + 0.05)) land.put(P.rock, x, Y(x, z), z, 0.7 + k * 1.1, k * 6, shade(W.REG[pick(w, k)].pal.rock, k), 0);
      for (const [x, z, k] of spots(5, 600, (B, w) => (B.shore + B.low * 0.5) * W.sat(((w.marsh || 0) - 0.3) * 2) * 0.7)) { const y0 = Y(x, z); det.put(P.reed, x, y0, z, 0.9 + k * 0.4, k * 6, shade('#4f9a4a', k), 1.4); det.put(P.cat, x, y0, z, 0.9 + k * 0.4, k * 6, rgb('#8a5a3a'), 1.4); }
    }
    if (t.kind > 0 || coast) {
      // mushrooms in the hollow wood, tors and mounds on the steppe, crystal shards on the glass slopes
      for (const [x, z, k, w] of spots(5, 700, (B, w) => (w.hollow || 0) * (B.forest + B.low * 0.4) * 0.8)) { const y0 = Y(x, z); det.put(P.stem, x, y0, z, 1 + k * 0.6, k * 6, rgb('#f0e6d8'), 0); det.put(P.cap, x, y0, z, 1 + k * 0.6, k * 6, rgb(['#e8506a', '#b07cff', '#ff9a5a', '#7ce0ff'][Math.floor(k * 3.99)]), 0); }
      for (const [x, z, k, w] of spots(3, 720, (B, w) => (w.steppe || 0) * (B.low * 0.25 + B.hill * 0.6))) land.put(k > 0.4 ? P.tor : P.mound, x, Y(x, z), z, 0.8 + k * 0.7, k * 6, k > 0.4 ? shade(W.REG.steppe.pal.rock, k) : rgb('#c0784e'), 0);
      for (const [x, z, k, w] of spots(8, 740, (B, w) => (w.glass || 0) * (B.hill * 0.9 + B.mount * 0.8 + B.low * 0.2 + B.forest * 0.2))) land.put(P.crystal, x, Y(x, z), z, 1.2 + k * 1.3, k * 6, rgb(['#8ff0ff', '#ffb4e8', '#c4a8ff', '#a8ffd8'][Math.floor(k * 3.99)]), 0);
    }
    // coral heads in the shallows of the keys, just breaking the surface
    if ((water || coast) && t.reg === 'keys') for (let i = 0; i < 5; i++) { const x = (rnd(t, 900 + i) * 2 - 1) * 0.85, z = (rnd(t, 950 + i) * 2 - 1) * 0.85, k = rnd(t, 990 + i), y0 = Y(x, z); if (y0 < SEA_Y - 0.03 && y0 > SEA_Y - 0.3) det.put(P.coral, x, SEA_Y - 0.06, z, 0.9 + k * 0.7, k * 6, rgb(['#ff8a9a', '#ffb060', '#c48cff', '#ff6ab4'][Math.floor(k * 3.99)]), 0); }
    if (!water) {
      for (const n of t.road) {
        const ex = (n.x - t.x) / 2, ez = (n.z - t.z) / 2, L = Math.hypot(ex, ez), px = -ez / L, pz = ex / L, S = 6;
        for (const [w, lift, hex] of [[0.17, 0.03, '#c9a467'], [0.11, 0.045, '#f8e6b8']]) {
          const c3 = rgb(hex), pt = (k, sd) => { const x = (ex * k) / S - (ex / L) * (k === 0 ? w : 0) + px * w * sd, z = (ez * k) / S - (ez / L) * (k === 0 ? w : 0) + pz * w * sd; return [x, Math.max(SEA_Y + 0.02, Y(x, z)) + lift, z]; };
          for (let k = 0; k < S; k++) { const a = pt(k, -1), b = pt(k, 1), c = pt(k + 1, 1), d = pt(k + 1, -1); land.tri(a, b, c, c3); land.tri(a, c, d, c3); }
        }
      }
      if (t.river.length) {
        const wc = rgb(pal.water).map((v) => Math.min(255, v * 1.05)), WY = (x, z) => Math.max(SEA_Y, Y(x, z)) + 0.075;
        for (const n of t.river) {
          const ex = (n.x - t.x) / 2, ez = (n.z - t.z) / 2, L = Math.hypot(ex, ez), px = -ez / L, pz = ex / L, S = 6, w = 0.2;
          const pt = (k, sd) => { const x = (ex * k) / S + px * w * sd, z = (ez * k) / S + pz * w * sd; return [x, WY(x, z), z]; };
          const rv = (q) => ({ p: q, n: [0, 1, 0], c: wc, s: Hm(q[0], q[2]).h });
          for (let k = 0; k < S; k++) { const a = rv(pt(k, -1)), b = rv(pt(k, 1)), c = rv(pt(k + 1, 1)), d = rv(pt(k + 1, -1)); wat.triV(a, b, c); wat.triV(a, c, d); }
        }
        const ring = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * 6.283, x = Math.cos(a) * 0.2, z = Math.sin(a) * 0.2; return [x, WY(x, z), z]; });
        for (let i = 0; i < 8; i++) wat.triV({ p: [0, WY(0, 0), 0], n: [0, 1, 0], c: wc, s: Hm(0, 0).h }, { p: ring[i], n: [0, 1, 0], c: wc, s: Hm(ring[i][0], ring[i][2]).h }, { p: ring[i + 1], n: [0, 1, 0], c: wc, s: Hm(ring[i + 1][0], ring[i + 1][2]).h });
        if (t.road.length) { const n = t.road[0], ang = Math.atan2(n.x - t.x, n.z - t.z); land.put(P.plank, 0, Y(0, 0) + 0.2, 0, 1, ang, rgb('#a8724a'), 0); }
      }
    } else if (reg === 'marsh' && !t.sea) for (const [x, z, k] of (() => { const o = []; for (let i = 0; i < 4; i++) { const a = rnd(t, 800 + i) * 6.283, r = Math.sqrt(rnd(t, 850 + i)) * 0.8, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Y(x, z) < SEA_Y - 0.04) o.push([x, z, rnd(t, 890 + i)]); } return o; })()) det.put(P.lily, x, SEA_Y + 0.03, z, 0.8 + k * 0.6, k * 6, shade('#5cc472', k), 0);
    // rivers keep their own flowing water; a tile with a river and a bit of shore gets both kinds
    return { land, det, wat: t.river.length && !water && !coast ? null : wat, riv: t.river.length && !water && !coast ? wat : null };
  }

  /* ---------- the land in chunks ---------- */
  // The island is cut into square chunks. Each chunk has a simple version (a flat hex fan per tile, used far away and
  // until the detailed one is ready) and a detailed version (every tile's ground, plants and water merged into a few
  // meshes). So the whole view is a few dozen draw calls, not thousands. Songs are not baked in: each point knows which
  // tiles it belongs to, and the shader greys or colours it from a small texture of tile songs.
  let lodGroup = null, lodOn = false; const chunks = [];
  const LOD_IN = 0.42, LOD_OUT = 0.5, CH = 8;
  let songTex = null, songBytes = null;
  function chunkPrep() {
    W.list.forEach((t, i) => { t.li = i; });
    for (const t of W.list) t.nbl = W.NB.map(([a, b]) => W.at(t.q + a, t.r + b) || t);
    lodGroup = new T.Group(); scene.add(lodGroup);
    const by = new Map(); for (const t of W.list) { const key = Math.floor(t.x / CH) + ',' + Math.floor(t.z / CH); if (!by.has(key)) by.set(key, []); by.get(key).push(t); }
    for (const tiles of by.values()) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const t of tiles) { x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z); }
      chunks.push({ tiles, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 + 1.4, box: new T.Box3(new T.Vector3(x0 - 1, -0.6, z0 - 1), new T.Vector3(x1 + 1, 2.6, z1 + 1)), lod: null, det: null, job: null, away: 0 }); }
  }
  // corners are shared by three tiles: their height and ground colour are worked out once
  const cornerC = new Map();
  const LOWY = SEA_Y - 0.2;
  const corner = (x, z) => { const k = Math.round(x * 100) * 100003 + Math.round(z * 100); let v = cornerC.get(k); if (v == null) { const he = W.HE(x, z), y = Math.max(LOWY, he.h), g = ground(x, z, y, 0.9, he.e, he.w, 0); v = { y, c: g[0], m: [g[1], g[2], 0], ts: [] }; for (const [dx, dz] of [[0.25, 0], [-0.125, 0.2165], [-0.125, -0.2165]]) { const u = W.at(...W.xzToHex(x + dx, z + dz)); if (u && !v.ts.includes(u.li)) v.ts.push(u.li); } cornerC.set(k, v); } return v; };
  const pushV = (B, v) => { B.pos.push(v.p[0], v.p[1], v.p[2]); B.col.push(v.c[0], v.c[1], v.c[2]); B.sw.push(0); const m = v.m || Z3; B.tr.push(m[0], m[1], m[2]); const ts = v.ts; B.sid.push(ts[0], ts[1] != null ? ts[1] : ts[0], ts[2] != null ? ts[2] : ts[0]); B.swt.push(1, ts[1] != null ? 1 : 0, ts[2] != null ? 1 : 0); };
  const pushTri = (B, tri) => { const [a, b, c] = tri.map((v) => v.p), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } const l = Math.hypot(nx, ny, nz) || 1; for (const v of tri) { pushV(B, v); B.nor.push(nx / l, ny / l, nz / l); } };
  function lodBuild(tiles) {
    const L = new Bucket(), Wt = new Bucket();
    for (const t of tiles) {
      const pal = W.REG[t.reg].pal, own = [t.li];
      const he = W.HE(t.x, t.z), yc = Math.max(LOWY, he.h), g0 = ground(t.x, t.z, yc, 0.9, he.e, he.w, 0), mid = { p: [t.x, yc, t.z], c: g0[0], m: [g0[1], g0[2], 0], ts: own };
      const pts = CORN.map(([cx0, cz0]) => { const x = t.x + cx0, z = t.z + cz0, v = corner(x, z); return { p: [x, v.y, z], c: v.c, m: v.m, ts: v.ts }; });
      // per triangle: ground only where some of it is above the water, water only where some ground is below it
      const W0 = (x, z, ts) => ({ p: [x, SEA_Y, z], c: waterCol(W.HE(x, z).w), ts });
      for (let k = 0; k < 6; k++) { const b = pts[(k + 1) % 6], c = pts[k], ys = [yc, b.p[1], c.p[1]];
        if (Math.max(...ys) > SEA_Y - 0.03) pushTri(L, [mid, b, c]);
        if (Math.min(...ys) < SEA_Y + 0.01) pushTri(Wt, [W0(t.x, t.z, own), W0(b.p[0], b.p[2], b.ts), W0(c.p[0], c.p[2], c.ts)]); }
      if (t.kind === 0) continue;
      // roads and rivers as plain strips, so the map still reads from far away
      for (const [list, hex, w] of [[t.river, pal.water, 0.24], [t.road, '#f2dca8', 0.16]]) { const c3 = rgb(hex);
        for (const n of list) { const ex = (n.x - t.x) / 2, ez = (n.z - t.z) / 2, Lx = Math.hypot(ex, ez), px = (-ez / Lx) * w, pz = (ex / Lx) * w, y0 = Math.max(SEA_Y, yc) + 0.03, y1 = Math.max(SEA_Y + 0.01, W.H(t.x + ex, t.z + ez)) + 0.03;
          const V = (x, y, z) => ({ p: [x, y, z], c: c3, ts: own }), A0 = V(t.x - px, y0, t.z - pz), B0 = V(t.x + px, y0, t.z + pz), C0 = V(t.x + ex + px, y1, t.z + ez + pz), D0 = V(t.x + ex - px, y1, t.z + ez - pz); pushTri(L, [A0, B0, C0]); pushTri(L, [A0, C0, D0]); } }
    }
    const out = []; for (const [B, mat] of [[L, lodMat], [Wt, waterMat]]) { const m = B.mesh(mat); if (m) { m.visible = false; lodGroup.add(m); out.push(m); } }
    return out;
  }
  // the detailed version, a few tiles at a time; true when finished
  function detStep(c, until) {
    if (!c.job) c.job = { i: 0, b: { land: new Bucket(), det: new Bucket(), wat: new Bucket(), riv: new Bucket() } };
    const J = c.job;
    while (J.i < c.tiles.length) { if (performance.now() > until) return false; const t = c.tiles[J.i++], r = buildTile(t); for (const k of ['land', 'det', 'wat', 'riv']) if (r[k]) r[k].appendTo(J.b[k], t); }
    const lm = J.b.land.mesh(landMat), dm = J.b.det.mesh(landMat), wm = J.b.wat.mesh(waterMat), rm = J.b.riv.mesh(riverMat);
    c.det = [lm, dm, wm, rm].filter(Boolean);
    if (lm) { lm.castShadow = true; lm.receiveShadow = true; }
    if (dm) { dm.receiveShadow = true; dm.layers.set(2); }
    for (const m of [wm, rm]) if (m) m.receiveShadow = true;
    for (const m of c.det) tileGroup.add(m);
    c.job = null; return true;
  }
  const dropDet = (c) => { for (const m of c.det) { tileGroup.remove(m); m.geometry.dispose(); } c.det = null; };
  // the songs of all tiles, one byte each, read by the land's shader
  const songsToTex = () => {
    const L = W.list; let moved = false;
    for (let i = 0; i < L.length; i++) { const v = Math.round((L[i].song || 0) * 255); if (songBytes[i * 4] !== v) { songBytes[i * 4] = v; moved = true; } }
    if (moved) songTex.needsUpdate = true;
  };
  /* ---------- sprites: Hushsong's own sticker art, facing the camera ---------- */
  const texCache = new Map();
  const tex = (key, grey) => { const ck = key + (grey ? '|g' : ''); if (texCache.has(ck)) return texCache.get(ck); const tx = new T.CanvasTexture(M.sprite(key, grey, 256)); tx.anisotropy = 4; texCache.set(ck, tx); return tx; };
  const fxTex = new Map();
  const fxT = (k, col) => {
    const ck = k + col; if (fxTex.has(ck)) return fxTex.get(ck);
    const c = A.make(64, 64), x = c.getContext('2d'); x.lineWidth = 6; x.strokeStyle = '#2b2140'; x.fillStyle = col;
    if (k === 'smoke') { const g = x.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
    else if (k === 'spark') { const g = x.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, col); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, rr = i % 2 ? 9 : 31; x.lineTo(32 + Math.cos(a) * rr, 32 + Math.sin(a) * rr); } x.fill(); }
    else if (k === 'bloom') { x.lineWidth = 5; for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 - 1.57; x.beginPath(); x.ellipse(32 + Math.cos(a) * 14, 32 + Math.sin(a) * 14, 11, 8, a, 0, 6.29); x.fill(); x.stroke(); } x.fillStyle = '#ffd84a'; x.beginPath(); x.arc(32, 32, 8, 0, 6.29); x.fill(); x.stroke(); }
    else if (k === 'ring') { x.strokeStyle = col; x.lineWidth = 5; x.beginPath(); x.arc(32, 32, 26, 0, 6.29); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 2; x.beginPath(); x.arc(32, 32, 22, 0, 6.29); x.stroke(); }
    else if (k === 'bang') { x.fillStyle = '#ffd25a'; x.beginPath(); x.arc(32, 32, 26, 0, 6.29); x.fill(); x.stroke(); x.fillStyle = '#2b2140'; x.fillRect(28, 14, 8, 22); x.beginPath(); x.arc(32, 46, 5, 0, 6.29); x.fill(); }
    else if (k === 'note') { x.beginPath(); x.ellipse(24, 46, 12, 9, -0.4, 0, 6.29); x.fill(); x.stroke(); x.beginPath(); x.moveTo(35, 44); x.lineTo(35, 10); x.lineTo(50, 20); x.stroke(); }
    else { x.beginPath(); x.arc(32, 32, 22, 0, 6.29); x.fill(); x.stroke(); }
    const t = new T.CanvasTexture(c); fxTex.set(ck, t); return t;
  };
  const pool = [], shadows = [];
  const sprite = (i) => {
    if (!pool[i]) { const s = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false, fog: false })); s.center.set(0.5, 0.15); sprScene.add(s); pool[i] = s; }
    const s = pool[i]; s.visible = true; s.userData = {}; s.renderOrder = 0; s.material.depthTest = true; return s;
  };
  const MOTE = {
    marsh: { col: '#f2ff9c', size: 0.12, wind: 0.08, rise: 0.05, h0: 0.15, h: 1.3, wob: 0.25, blink: 1 },
    works: { col: '#ffad48', size: 0.085, wind: 0.1, rise: 0.45, h0: 0.2, h: 3.2, wob: 0.15 },
    dunes: { col: '#f6e2ac', size: 0.07, wind: 1.3, rise: 0.02, h0: 0.06, h: 0.7, wob: 0.05 },
    ridge: { col: '#ffffff', size: 0.09, wind: 0.2, rise: -0.35, h0: 0.1, h: 3, wob: 0.2 },
    keys: { col: '#e6fffb', size: 0.07, wind: 0.25, rise: 0.25, h0: 0.05, h: 1.2, wob: 0.3, blink: 1 },
    hollow: { col: '#b9a4ff', size: 0.1, wind: 0.04, rise: 0.12, h0: 0.2, h: 1.8, wob: 0.35, blink: 1 },
    steppe: { col: '#fff0b8', size: 0.06, wind: 0.9, rise: 0.05, h0: 0.1, h: 1.2, wob: 0.12 },
    glass: { col: '#dff6ff', size: 0.08, wind: 0.1, rise: 0.08, h0: 0.2, h: 2.4, wob: 0.15, blink: 1 },
  };
  const feet = [];
  const foot = (i) => { if (!feet[i]) { const m = new T.Mesh(shadowGeo, new T.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0, depthWrite: false })); m.scale.set(0.09, 1, 0.06); m.layers.set(1); scene.add(m); feet[i] = m; } feet[i].visible = true; return feet[i]; };
  const shadow = (i) => { if (!shadows[i]) { const m = new T.Mesh(shadowGeo, shadowMat); m.layers.set(1); scene.add(m); shadows[i] = m; } shadows[i].visible = true; return shadows[i]; };

  /* ---------- attach to a screen, and the loop ---------- */
  let box = null, Wd = 1, Ht = 1, raf = 0, last = 0, first = true, attachT = 0, qAcc = 0, qN = 0, lowRes = false;
  M.quality = 3;
  M.attach = (el) => {
    box = el; el.appendChild(M.canvas); first = true;
    for (const t of W.list) if (t.song == null) t.song = M.songOf(t);
    resize(); last = attachT = performance.now(); qAcc = 0; qN = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  };
  M.detach = () => { cancelAnimationFrame(raf); raf = 0; if (M.canvas && M.canvas.parentNode) M.canvas.parentNode.removeChild(M.canvas); box = null; };
  const resize = () => {
    if (!box) return; const r = box.getBoundingClientRect(); Wd = Math.max(1, r.width); Ht = Math.max(1, r.height); const dpr = Math.min(window.devicePixelRatio || 1, lowRes ? 1.25 : 2);
    renderer.setPixelRatio(dpr); renderer.setSize(Wd, Ht, false); camera.aspect = Wd / Ht; camera.updateProjectionMatrix();
    depthRT.setSize(Math.round(Wd * dpr), Math.round(Ht * dpr)); edgeMat.uniforms.px.value.set(1 / (Wd * dpr), 1 / (Ht * dpr));
  };
  window.addEventListener('resize', () => setTimeout(resize, 50));

  const look = { x: 0, z: 0 }, tmpC = { r: 0, g: 0, b: 0 };
  let D = 15, shadowK = 1;
  // zoomed in the camera tips down for a close, dioramic view; zoomed out it looks almost straight down, like a map
  const pitchOf = (z) => 1.2 - 0.42 * W.sat((z - 0.22) / 1.58);
  const placeCamera = () => {
    const s2 = Math.max(22, Math.min(Wd, Ht * 0.78) / 11.5) * G.zoom, span = Wd / s2, PITCH = pitchOf(G.zoom);
    D = Math.max(8, Math.min(90, (span * 0.95) / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect)));
    look.x = G.cam.x; look.z = G.cam.z;
    camera.position.set(G.cam.x, 0.3 + D * Math.sin(PITCH), G.cam.z + D * Math.cos(PITCH)); camera.lookAt(G.cam.x, 0.3, G.cam.z); camera.updateMatrixWorld();
    scene.fog.near = D * 0.95; scene.fog.far = D * 1.6; edgeMat.uniforms.fogNear.value = scene.fog.near; edgeMat.uniforms.fogFar.value = scene.fog.far;
    ocean.material.uniforms.fogNear.value = scene.fog.near; ocean.material.uniforms.fogFar.value = scene.fog.far;
    // shadows: one small map kept close to where you look, faded out as you zoom away (the hemisphere light makes up the brightness)
    shadowK = M.quality < 2 ? 0 : 1 - W.sat((D - 46) / 28);
    sun.intensity = 0.52 * shadowK; hemi.intensity = 0.62 + 0.3 * (1 - shadowK);
    const sx = Math.round(G.cam.x / 2.5) * 2.5, sz = Math.round((G.cam.z - D * 0.06) / 2.5) * 2.5; sun.position.set(sx - 11, 11, sz + 6); sun.target.position.set(sx, 0, sz); sun.target.updateMatrixWorld();
    const sc = sun.shadow.camera, b = Math.min(17.5, Math.max(7.5, Math.ceil(D * 0.42 + 1.5))); if (sc.right !== b) { sc.left = -b; sc.right = b; sc.top = b; sc.bottom = -b; sc.near = 1; sc.far = 60; sc.updateProjectionMatrix(); }
    // the air takes the colour of the region you look at
    const w = W.regionW(G.cam.x, G.cam.z); tmpC.r = tmpC.g = tmpC.b = 0;
    for (const id in w) { const c = rgb(W.REG[id].mist || '#f2eef8'); tmpC.r += c[0] * w[id]; tmpC.g += c[1] * w[id]; tmpC.b += c[2] * w[id]; }
    mistT.setRGB(tmpC.r / 255, tmpC.g / 255, tmpC.b / 255); mist.lerp(mistT, 0.06); scene.fog.color.copy(mist); uMist.value.copy(mist);
  };
  // the land no longer rises tile by tile: everything in view is simply there
  const popOf = () => 1, riseOf = () => 0;
  M.popOf = popOf;
  const groundY = (x, z) => { const t = W.at(...W.xzToHex(x, z)); return !t || t.kind === 0 ? SEA_Y : Math.max(SEA_Y + 0.02, W.H(x, z)); };
  M.groundY = groundY;
  let lastB = 0, v3 = null, lastCam = null, projM = null, frus = null, sph = null, changed = false;

  function tick(dt) {
    G.now += dt; uT.value += dt;
    if (G.zoom !== G.zSet) G.zoomT = G.zoom;   // somebody set the zoom directly: go there at once
    if (G.zoomT != null) G.zoom += (G.zoomT - G.zoom) * (1 - Math.exp(-dt * 11)); G.zSet = G.zoom;
    // a scripted camera move (captures, quests): eased in and out, taking the zoom along
    if (G.fly) { const f = G.fly, k = W.sat((G.now - f.t0) / f.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; G.cam.x = lerp(f.x0, f.x, e); G.cam.z = lerp(f.z0, f.z, e); G.zoom = G.zSet = lerp(f.zm0, f.zm, e); G.zoomT = null; G.follow = false; if (k >= 1) { G.fly = null; if (f.then) f.then(); } }
    // the wave of song: its radius and strength go to the shader; notes and flowers pop up along its front
    if (G.wave) {
      const wv = G.wave, r = (G.now - wv.t0) * wv.speed, fade = wv.speed * 0.9, str = r < 0 ? 0 : r > wv.max ? Math.max(0, 1 - (r - wv.max) / fade) : Math.min(1, r / 1.5);
      uWave.value.set(wv.x, wv.z, Math.max(0, r), str);
      if (r > 0 && r < wv.max) for (let i = 0; i < 4; i++) {
        const a = Math.random() * 6.283, x = wv.x + Math.cos(a) * r, z = wv.z + Math.sin(a) * r, t = W.at(...W.xzToHex(x, z));
        if (!t || !t.kind || t.kind === 5 || (wv.ids && !wv.ids(t))) continue;
        const rate = dt * wv.n * (2 + r * 0.6);
        if (Math.random() < rate) G.fx.push({ k: 'note', x, z, y: 0.25, vx: (Math.random() - 0.5) * 0.3, vz: 0, vy: (1.1 + Math.random() * 0.6) * wv.size, life: 0, max: 1.5, s: 0.4 * wv.size, col: NOTEC[Math.floor(Math.random() * 5)] });
        if (Math.random() < rate * 0.8) G.fx.push({ k: 'bloom', x, z, y: 0.06, vx: 0, vz: 0, vy: 0, life: 0, max: 2.2, s: (0.22 + Math.random() * 0.14) * wv.size, pop: 1, col: BLOOMC[Math.floor(Math.random() * 4)] });
        if (Math.random() < rate * 0.6) G.fx.push({ k: 'spark', x, z, y: 0.2, vx: 0, vz: 0, vy: 0.5, life: 0, max: 0.8, s: 0.3 * wv.size, col: '#fff6c8' });
      }
      if (r > wv.max + fade) { G.wave = null; uWave.value.w = 0; }
    }
    if (G.vel && !G.drag) { G.cam.x += G.vel.x * dt; G.cam.z += G.vel.z * dt; const k = Math.exp(-dt * 4.5); G.vel.x *= k; G.vel.z *= k; if (Math.hypot(G.vel.x, G.vel.z) < 0.05 || G.follow) G.vel = null; }
    const b = G.band;
    if (b) {
      const nxt = b.to || b.path[0]; let rem = dt * M.speed * (M.speedK && nxt ? M.speedK(b.from, nxt) : 1);
      while (rem > 0) {
        if (!b.to) { if (!b.path.length) break; b.to = b.path.shift(); b.prog = 0; G.dots = b.path.slice(); }
        const len = Math.hypot(b.to.x - b.from.x, b.to.z - b.from.z) || 1, step = Math.min(rem, (1 - b.prog) * len);
        b.prog += step / len; rem -= step;
        if (b.prog >= 0.999) { b.from = b.to; b.to = null; b.prog = 0; const stop = G.onStep && G.onStep(b.from); if (stop) { b.path = []; G.dots = []; break; } if (!b.path.length) { G.dots = []; b.arrT = G.now; const it = b.intent; b.intent = null; if (G.onArrive) G.onArrive(b.from, it); break; } }
      }
      const f = b.from, t = b.to || b.from, nx = lerp(f.x, t.x, b.prog), nz = lerp(f.z, t.z, b.prog);
      if (Math.abs(nx - b.x) > 0.001) b.face = nx > b.x ? 1 : -1;
      b.x = nx; b.z = nz;
      const tr = b.trail[0]; if (Math.hypot(tr.x - b.x, tr.z - b.z) > 0.04) { b.trail.unshift({ x: b.x, z: b.z, face: b.face }); b.moveT = G.now; } if (b.trail.length > 80) b.trail.pop();
      if (G.follow) { const k = 1 - Math.exp(-dt * 4); G.cam.x += (b.x - G.cam.x) * k; G.cam.z += (b.z - G.cam.z) * k; }
    }
    for (const t of W.list) { const target = M.songOf(t); if (t.song == null) t.song = target; if (t.song < target && G.now >= (t.delay || 0)) t.song = Math.min(target, t.song + dt * 1.6); else if (t.song > target) t.song = target; }
    for (const p of G.fx) { p.life += dt; if (p.life < 0) continue; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.vy -= (p.k === 'puff' ? 1.2 : p.g || 0) * dt; if (p.g) { p.vx *= 1 - dt * 1.2; p.vz *= 1 - dt * 1.2; } }
    G.dt = dt;
    // fireworks: a rocket climbs, then bursts into stars and notes that fall slowly
    for (const p of G.fx) if (p.boom && p.life >= p.max && !p.done) { p.done = 1; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, b = (Math.random() - 0.3) * 1.6, sp = 1.6 + Math.random() * 0.8; const z0 = p.sz || 1; G.fx.push({ k: i % 4 ? 'spark' : 'note', x: p.x, z: p.z, y: p.y, vx: Math.cos(a) * sp * z0, vz: Math.sin(a) * sp * 0.6 * z0, vy: (b + 0.6) * z0, g: 1.6 * z0, life: 0, max: 1.3 + Math.random() * 0.4, s: (i % 4 ? 0.28 : 0.42) * z0, col: i % 4 ? p.col : NOTEC[i % 5] }); } }
    G.fx = G.fx.filter((p) => p.life < p.max);
  }
  M.at = (dist) => { const b = G.band; let acc = 0; for (let i = 1; i < b.trail.length; i++) { const p = b.trail[i - 1], q = b.trail[i], l = Math.hypot(p.x - q.x, p.z - q.z); if (acc + l >= dist) { const k = (dist - acc) / l; return { x: lerp(p.x, q.x, k), z: lerp(p.z, q.z, k), face: p.face || 1 }; } acc += l; } return b.trail[b.trail.length - 1]; };

  function render() {
    if (!v3) { v3 = new T.Vector3(); lastCam = new T.Vector3(1e9, 0, 0); projM = new T.Matrix4(); frus = new T.Frustum(); sph = new T.Sphere(); }
    placeCamera();
    const now = G.now, R = D * 2.2;
    if (!chunks.length) chunkPrep();
    if (G.zoom < LOD_IN) lodOn = true; else if (G.zoom > LOD_OUT) lodOn = false;
    songsToTex();
    // which chunks are in view, and which are near enough to get ready
    projM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frus.setFromProjectionMatrix(projM);
    const t0 = performance.now(), until = t0 + (first ? 350 : 5), dt0 = G.dt || 0.016;
    const want = [];
    for (const c of chunks) {
      const dc = Math.max(Math.abs(c.cx - G.cam.x), Math.abs(c.cz - G.cam.z)) - c.r; c.vis = dc < R && frus.intersectsBox(c.box); sph.center.set(c.cx, 0.6, c.cz); sph.radius = c.r + 7; c.near = dc < R + 7 && frus.intersectsSphere(sph);
      if (c.vis && !c.lod) { c.lod = lodBuild(c.tiles); changed = true; }
      if (!lodOn && c.near && !c.det) want.push(c);
      if (c.det && !c.near) { c.away += dt0; if (c.away > 25) dropDet(c); } else c.away = 0;
    }
    // detailed land: nearest chunks first, a few milliseconds' worth a frame
    if (want.length) { want.sort((a, b) => Math.hypot(a.cx - G.cam.x, a.cz - G.cam.z) - Math.hypot(b.cx - G.cam.x, b.cz - G.cam.z)); for (const c of want) { if (performance.now() > until) break; if (detStep(c, until)) changed = true; } }
    // the simple versions of the rest, quietly in the background
    else if (performance.now() < until) { const c = chunks.find((q) => !q.lod); if (c) c.lod = lodBuild(c.tiles); }
    for (const c of chunks) {
      const showDet = !lodOn && !!c.det;
      if (c.lod) for (const m of c.lod) m.visible = c.vis && !showDet;
      if (c.det) for (const m of c.det) m.visible = showDet && c.vis;
    }
    const rising = changed; changed = false;
    first = false;
    // motes: each region has its own — fireflies over the marsh, embers in the foundry, blowing sand in the dunes
    const reg = W.regionAt(G.cam.x, G.cam.z), MP = MOTE[reg] || MOTE.marsh, wrap = (v, m) => ((v % m) + m) % m;
    motes.visible = M.quality >= 3 && G.zoom > 0.35;
    if (motes.visible) {
      const span = Math.min(R * 0.7, 26);
      for (let i = 0; i < mPos.length / 3; i++) { const s = mSeed[i]; mPos[i * 3] = G.cam.x + wrap(s[0] * span + now * MP.wind * (0.6 + s[2]) + Math.sin(now * 0.7 + i) * MP.wob, span) - span / 2; mPos[i * 3 + 1] = MP.h0 + wrap(s[1] * MP.h + now * MP.rise * (0.5 + s[2]), MP.h); mPos[i * 3 + 2] = G.cam.z + (wrap(s[2] * span + Math.cos(now * 0.5 + i) * MP.wob * 2, span) - span / 2) * 0.8; }
      moteGeo.attributes.position.needsUpdate = true; moteMat.color.set(MP.col); moteMat.size = MP.size; moteMat.opacity = MP.blink ? 0.5 + 0.35 * Math.sin(now * 2.3) : 0.8;
    }
    for (const c of clouds) { c.visible = M.quality >= 3; const u = c.userData; u.a += u.sp * (G.dt || 0.016); c.position.x = Math.cos(u.a) * u.r; c.position.z = Math.sin(u.a) * u.r; }
    // footprints behind the band, fading once it stands still
    let fi = 0;
    if (G.band && G.band.moveT != null) {
      const fade = 1 - W.sat((now - G.band.moveT - 1.2) / 2.5);
      if (fade > 0) for (let i = 0; i < 14; i++) { const q = M.at(0.5 + i * 0.22), t0 = W.at(...W.xzToHex(q.x, q.z)); if (!t0 || t0.kind === 0) continue; const m = foot(fi++), side = i % 2 ? 0.05 : -0.05; m.position.set(q.x, groundY(q.x, q.z + side) + 0.025, q.z + side); m.material.opacity = 0.2 * (1 - i / 14) * fade * popOf(t0); }
    }
    for (let i = fi; i < feet.length; i++) feet[i].visible = false;
    // sprites
    let si = 0, sh = 0;
    for (const sp of G.sprites()) {
      const tt = sp.tile || W.at(...W.xzToHex(sp.x, sp.z)), a = popOf(tt) * (sp.alpha == null ? 1 : sp.alpha);
      if (a <= 0.02) continue;
      const y = groundY(sp.x, sp.z) + riseOf(tt), w = sp.size * 1.5 * (sp.scale || 1);
      const hop = (sp.hop || 0) + (sp.band && G.band && G.band.arrT != null ? Math.max(0, Math.sin(W.sat((now - G.band.arrT) / 0.42) * Math.PI)) * 0.28 : 0);
      // a place that sings puffs a little smoke, and now and then a note
      if (sp.pick && sp.pick.place && sp.pick.place.cap && sp.song > 0.99 && M.quality >= 2) { if (Math.random() < (G.dt || 0) * 0.8) G.fx.push({ k: 'smoke', x: sp.x + w * 0.16, z: sp.z - 0.05, y: w * 0.62, vx: 0.12, vz: 0, vy: 0.32, life: 0, max: 2.6, col: '#ffffff' }); if (Math.random() < (G.dt || 0) * 0.08) M.notes(sp.x, sp.z, 1); }
      const put = (grey, op, nudge) => { const s = sprite(si++); s.material.map = tex(sp.key, grey); s.material.opacity = op; s.position.set(sp.x, y + hop, sp.z + nudge); s.scale.set(sp.flip ? -w : w, w, 1); s.userData.sp = sp; };
      if (sp.band) { put(false, a * 0.35, 0); pool[si - 1].material.depthTest = false; pool[si - 1].renderOrder = -1; }
      if (sp.song != null) { put(true, a, 0); if (sp.song > 0.01) put(false, a * sp.song, 0.01); } else put(!!sp.grey, a, 0);
      if (!sp.noShadow) { const m = shadow(sh++); m.position.set(sp.x, y + 0.02, sp.z); m.scale.set(w * 0.62, 1, w * 0.3); }
    }
    for (const t of G.dots) { if (popOf(t) < 1) continue; const s = sprite(si++); s.material.map = fxT('dot', '#ffffff'); s.material.opacity = 1; const r = 0.2 + Math.sin(now * 6 - t.x) * 0.03; s.position.set(t.x, groundY(t.x, t.z) + 0.12, t.z); s.scale.set(r, r, 1); }
    // the quest goal: a shaft of light, a ring on the ground and a bobbing "!"; a sparkling trail leads to it
    const bt = M.beacon;
    if (bt) { const y0 = groundY(bt.x, bt.z), big = 1 / Math.max(0.3, Math.min(1, G.zoom)); beam.visible = beamRing.visible = true; beam.position.set(bt.x, y0, bt.z); beam.scale.set(big, big, big); beamRing.position.set(bt.x, y0 + 0.06, bt.z); beamRing.scale.set(big, big, 1);
      const s = sprite(si++); s.material.map = fxT('bang', '#ffd25a'); s.material.opacity = 1; s.material.depthTest = false; s.renderOrder = 6; const bs = 0.7 * Math.sqrt(big); s.position.set(bt.x, y0 + 3.5 * Math.sqrt(big) + Math.sin(now * 3) * 0.15, bt.z); s.scale.set(bs, bs, 1); }
    else beam.visible = beamRing.visible = false;
    if (M.trail.length > 1 && !G.dots.length && !lodOn) { let acc = 0; const L = M.trail;
      for (let i = 1; i < L.length && si < 400; i++) { const a = L[i - 1], b = L[i], len = Math.hypot(b.x - a.x, b.z - a.z);
        for (let u = (0.5 - (acc % 0.5)) % 0.5; u < len; u += 0.5) { const s0 = acc + u, x = lerp(a.x, b.x, u / len), z = lerp(a.z, b.z, u / len), glow = Math.pow(Math.max(0, Math.sin(s0 * 0.7 - now * 4)), 8);
          const s = sprite(si++); s.material.map = fxT('dot', '#ffd25a'); s.material.opacity = 0.9; const r = 0.22 + glow * 0.16; s.position.set(x, groundY(x, z) + 0.14 + glow * 0.08, z); s.scale.set(r, r, 1); }
        acc += len; } }
    for (const p of G.fx) { if (p.life < 0) continue; const k = p.life / p.max, s = sprite(si++); s.material.map = fxT(p.k, p.col); s.material.opacity = p.k === 'smoke' ? 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.4)) : 1 - k * k; s.position.set(p.x, groundY(p.x, p.z) + p.y, p.z); let r = p.k === 'puff' ? 0.25 + k * 0.35 : p.k === 'smoke' ? 0.22 + k * 0.6 : p.k === 'ring' ? 0.3 + k * 1.8 : p.s || 0.4; if (p.pop) { r *= Math.min(1, p.life * 7) * (1 + 0.3 * Math.max(0, Math.sin(p.life * 14)) * Math.max(0, 1 - p.life * 2)); s.material.opacity = Math.min(1, (p.max - p.life) * 2.5); } if (p.k === 'spark') s.material.opacity = (1 - k) * (0.6 + 0.4 * Math.sin(p.life * 30)); if (p.k === 'ring') s.material.opacity = (1 - k) * 0.9; s.scale.set(r, r, 1); }
    for (let i = 0; i < pool.length; i++) { if (i >= si) pool[i].visible = false; else pool[i].center.set(0.5, pool[i].userData.sp ? 0.15 : 0.5); }
    for (let i = sh; i < shadows.length; i++) shadows[i].visible = false;
    // shadows are redrawn only when the view or the land has moved
    if (shadowK > 0.01 && (rising || lastCam.distanceToSquared(sun.position) > 0.01 || lastB !== sun.shadow.camera.right)) { renderer.shadowMap.needsUpdate = true; lastCam.copy(sun.position); lastB = sun.shadow.camera.right; }
    const edges = M.quality >= 1 && !lodOn, far = G.zoom < 0.42 || M.quality < 1;
    uSway.value = far ? 0 : 1;
    renderer.setClearColor(mist, 1);
    if (edges) { renderer.setRenderTarget(depthRT); renderer.clear(); camera.layers.set(0); scene.overrideMaterial = depthOnly; renderer.render(scene, camera); scene.overrideMaterial = null; }
    camera.layers.enableAll(); if (far) camera.layers.disable(2);
    renderer.setRenderTarget(null); renderer.clear();
    renderer.render(scene, camera); if (edges) renderer.render(edgeScene, edgeCam); renderer.render(sprScene, camera); M._info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; renderer.info.reset();
  }
  function loop(ms) {
    if (!box) return; const dt = Math.min(0.05, (ms - last) / 1000); last = ms;
    if (!box.isConnected) { M.detach(); return; }
    const r = box.getBoundingClientRect(); if (Math.abs(r.width - Wd) > 1 || Math.abs(r.height - Ht) > 1) resize();
    tick(dt); render(); if (M.onFrame) M.onFrame(dt);
    // if a phone struggles, drop the extras one by one: motes and clouds, then shadows, then the ink lines and some resolution
    if (!M.lockQuality && performance.now() - attachT > 4000) { qAcc += dt; qN++; if (qAcc > 2.5) { if (qAcc / qN > 1 / 36 && M.quality > 0) { M.quality--; if (M.quality === 0) { lowRes = true; resize(); } } qAcc = 0; qN = 0; } }
    raf = requestAnimationFrame(loop);
  }

  /* ---------- picking, projection, input ---------- */
  let ray = null, ndc = null, plane = null, hitP = null;
  const aim = (px, py) => { if (!ray) { ray = new T.Raycaster(); ray.layers.enableAll(); ndc = new T.Vector2(); plane = new T.Plane(new T.Vector3(0, 1, 0), -0.3); hitP = new T.Vector3(); } ray.camera = camera; ndc.set((px / Wd) * 2 - 1, -(py / Ht) * 2 + 1); ray.setFromCamera(ndc, camera); };
  const local = (e) => { const r = M.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  M.ground = (px, py) => { aim(px, py); return ray.ray.intersectPlane(plane, hitP) ? [hitP.x, hitP.z] : null; };
  M.pick = (px, py) => {
    aim(px, py);
    const sps = pool.filter((s) => s.visible && s.userData.sp && s.userData.sp.pick);
    const hs = ray.intersectObjects(sps, false);
    if (hs.length) return { s: hs[0].object.userData.sp, t: null };
    const o = ray.ray.origin, d = ray.ray.direction;
    // walk the ray down from the height of the highest peaks until it meets the ground
    if (d.y < -0.01) for (let k = 0, s0 = Math.max(0, (o.y - 3) / -d.y); k < 800; k++) { const s = s0 + k * 0.08, x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s; if (y < groundY(x, z)) { const t = W.at(...W.xzToHex(x, z)); return { t: t || null, s: null }; } if (y < SEA_Y) break; }
    return { t: null, s: null };
  };
  // where a tile shows on screen, in pixels of the map box (null if behind the camera)
  M.project = (t, hgt) => { if (!v3) return null; const p = popOf(t); if (p <= 0) return null; v3.set(t.x, groundY(t.x, t.z) + riseOf(t) + (hgt || 0), t.z).project(camera); if (v3.z > 1) return null; return { x: (v3.x * 0.5 + 0.5) * Wd, y: (-v3.y * 0.5 + 0.5) * Ht, a: Math.min(1, p * 2) }; };
  function bindInput(el) {
    const pts = new Map(); let down = null, pinch = 0;
    // a first finger starts afresh: a finger lifted while a sheet was open must not linger as a 'second' one
    el.addEventListener('pointerdown', (e) => { if (e.isPrimary) { pts.clear(); pinch = 0; } el.setPointerCapture(e.pointerId); const p = local(e); pts.set(e.pointerId, p); if (pts.size === 1) { down = { x: p[0], y: p[1], t: performance.now(), moved: false, last: p }; G.vel = null; G.drag = true; } else { if (down) down.moved = true; pinch = 0; } });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return; const p = local(e); pts.set(e.pointerId, p);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) G.zoomT = Math.max(0.22, Math.min(1.8, (G.zoomT || G.zoom) * (d / pinch))); pinch = d; return; }
      if (!down) return;
      if (!down.moved && Math.hypot(p[0] - down.x, p[1] - down.y) > 8) { down.moved = true; G.follow = false; }
      if (down.moved) { const g0 = M.ground(down.last[0], down.last[1]), g1 = M.ground(p[0], p[1]), tn = performance.now(); if (g0 && g1) { const dx = g0[0] - g1[0], dz = g0[1] - g1[1], dts = Math.max(0.008, (tn - (down.lt || tn - 16)) / 1000); G.cam.x += dx; G.cam.z += dz; down.v = { x: dx / dts, z: dz / dts }; } down.lt = tn; down.last = p; }
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size === 0) { G.drag = false; if (down && down.moved && down.v && performance.now() - (down.lt || 0) < 90) G.vel = { x: down.v.x * 0.9, z: down.v.z * 0.9 }; } if (down && !down.moved && pts.size === 0 && performance.now() - down.t < 500 && G.onTap) { const p = local(e), hit = M.pick(p[0], p[1]); G.onTap(hit.t, hit.s); } if (pts.size === 0) down = null; pinch = 0; };
    el.addEventListener('pointerup', up); const drop = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (!pts.size) { down = null; G.drag = false; } }; el.addEventListener('pointercancel', drop); el.addEventListener('lostpointercapture', drop);
    el.addEventListener('wheel', (e) => { e.preventDefault(); G.zoomT = Math.max(0.22, Math.min(1.8, (G.zoomT || G.zoom) * Math.exp(-e.deltaY * 0.0012))); }, { passive: false });
  }
})(typeof window !== 'undefined' ? (window.H = window.H || {}) : (globalThis.H = globalThis.H || {}));
