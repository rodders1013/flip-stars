// Flip Stars arenas: themed surroundings for the gym lane, switchable like the looks.
// Original designs. Everything is procedural (no image files), so a new arena is just data + a props function.
//
//   import { ARENAS, createArena } from './arenas.js';
//   const arena = createArena(THREE, scene, 'beach', { from: -15, to: 60 }); // lane runs along +Z, camera sits on the -X side
//   arena.pal  -> colours for course pieces (mats, track, accent)
//   arena.update(t) each frame (bobbing, twinkles); arena.dispose() before switching.
//
// Conventions: metres, Y up, lane along +Z at x = 0, camera on -X looking at +X, so props go at x > 3.

const rand = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

export const ARENAS = [
  { id: 'gym', name: 'Club Gym', icon: 'gym', sky: ['#1b2a6b', '#0a1230'], fog: 0x0a1230, ground: 0x2a3150, track: 0x2457c8, line: 0xffffff,
    hemi: [0xc9d6ff, 0x1a2040, 1.1], sun: [0xffffff, 2.4], mats: [0x3d7bff, 0xff5a6a, 0xffcf3a], accent: 0xffcf3a, bar: 0xd9dee8 },
  { id: 'beach', name: 'Sunny Beach', icon: 'beach', sky: ['#4fb8ff', '#ffe7a8'], fog: 0xbfe6ff, ground: 0xf2d79b, track: 0x27b3c9, line: 0xffffff,
    hemi: [0xffffff, 0xd8b678, 1.3], sun: [0xfff1d0, 2.8], mats: [0xff7a59, 0x2fd2b0, 0xffd23f], accent: 0xff7a59, bar: 0xffffff },
  { id: 'space', name: 'Space Station', icon: 'space', sky: ['#06021a', '#1d0b45'], fog: 0x0b0524, ground: 0x1a1538, track: 0x6b3cff, line: 0x38f0ff,
    hemi: [0x9a8cff, 0x120a30, 1.0], sun: [0xd6e4ff, 2.2], mats: [0x38f0ff, 0xff3df0, 0xa6ff3d], accent: 0x38f0ff, bar: 0xc8d2ff, glow: true },
  { id: 'jungle', name: 'Jungle Ruins', icon: 'jungle', sky: ['#7fd67a', '#e9ffd0'], fog: 0xb5e3a6, ground: 0x4c7a3a, track: 0x8a5a33, line: 0xf6e7b0,
    hemi: [0xeaffd8, 0x2c4a1f, 1.2], sun: [0xfff4c8, 2.4], mats: [0xf2a33a, 0x5cc46b, 0xe0534a], accent: 0xf2a33a, bar: 0xe9d9b0 },
  { id: 'snow', name: 'Snowy Peaks', icon: 'snow', sky: ['#8fc6ff', '#f0f7ff'], fog: 0xdcecff, ground: 0xf4f8ff, track: 0x5b8def, line: 0xffffff,
    hemi: [0xffffff, 0xaac4e8, 1.3], sun: [0xffffff, 2.5], mats: [0x5b8def, 0xff6b8a, 0x8fe3ff], accent: 0xff6b8a, bar: 0xe8eef8, snow: true },
  { id: 'candy', name: 'Candy Land', icon: 'candy', sky: ['#ff9ad5', '#ffe3f4'], fog: 0xffd1ec, ground: 0xfff0f8, track: 0xff5fa8, line: 0xffffff,
    hemi: [0xffffff, 0xffb3dc, 1.3], sun: [0xfff4fb, 2.4], mats: [0x7a5cff, 0x3fd7ff, 0xffd23f], accent: 0x7a5cff, bar: 0xffffff },
];
export const arenaById = id => ARENAS.find(a => a.id === id) || ARENAS[0];

export function createArena(THREE, scene, id, { from = -15, to = 60 } = {}) {
  const A = arenaById(id), root = new THREE.Group(); root.name = 'arena:' + A.id;
  const R = rand(id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const owned = [];
  const M = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o }); owned.push(m); return m; };
  const B = (m, g, x, y, z) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); root.add(mesh); owned.push(g); return mesh; };
  const len = to - from, mid = (from + to) / 2;

  // sky gradient as background
  const cv = document.createElement('canvas'); cv.width = 2; cv.height = 256;
  const cx = cv.getContext('2d'), gr = cx.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, A.sky[0]); gr.addColorStop(1, A.sky[1]);
  cx.fillStyle = gr; cx.fillRect(0, 0, 2, 256);
  const skyTex = new THREE.CanvasTexture(cv); skyTex.colorSpace = THREE.SRGBColorSpace; owned.push(skyTex);
  const prevBg = scene.background, prevFog = scene.fog;
  scene.background = skyTex; scene.fog = new THREE.Fog(A.fog, 26, 70);

  // lights
  const hemi = new THREE.HemisphereLight(A.hemi[0], A.hemi[1], A.hemi[2]);
  const sun = new THREE.DirectionalLight(A.sun[0], A.sun[1]);
  sun.position.set(-4, 10, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  root.add(hemi, sun, sun.target);

  // ground + the tumbling track down the lane
  const g = B(M(A.ground, { roughness: 0.95 }), new THREE.BoxGeometry(80, 0.04, len + 60), 0, -0.04, mid); g.receiveShadow = true;
  const tr = B(M(A.track, { roughness: 0.9 }), new THREE.BoxGeometry(2.2, 0.02, len), 0, -0.009, mid); tr.receiveShadow = true;
  for (const s of [-1, 1]) B(M(A.line, { roughness: 0.6, emissive: A.glow ? A.line : 0, emissiveIntensity: A.glow ? 0.8 : 0 }), new THREE.BoxGeometry(0.06, 0.022, len), s * 1.1, -0.008, mid);

  const anim = [];
  const P = PROPS[A.id]; if (P) P({ THREE, root, M, B, R, from, to, anim, A, owned });
  scene.add(root);
  return {
    A, pal: A, root,
    update(t) { for (const f of anim) f(t); },
    dispose() { scene.remove(root); for (const o of owned) o.dispose?.(); scene.background = prevBg; scene.fog = prevFog; },
  };
}

// ---------- props per arena: kept low-poly and cheap (iPad) ----------
const PROPS = {
  gym({ THREE, root, M, B, R, from, to }) {
    const wall = M(0x141c44, { roughness: 1 });
    for (let i = 0; i < 4; i++) B(wall, new THREE.BoxGeometry(2, 1.2 + i * 1.3, to - from + 40), 10 + i * 2, (1.2 + i * 1.3) / 2, (from + to) / 2);
    const lamp = M(0xfff2cc, { emissive: 0xfff2cc, emissiveIntensity: 1 }), lg = new THREE.SphereGeometry(0.25, 12, 8);
    for (let z = from - 10; z < to + 10; z += 3) B(lamp, lg, 16, 7 + (Math.round(z) % 2) * 0.8, z);
    const cols = [0xff5a6a, 0xffcf3a, 0x2fd27a, 0x3d7bff];
    for (let z = from; z < to; z += 6) { const f = B(M(cols[Math.floor(R() * 4)], { side: THREE.DoubleSide }), new THREE.PlaneGeometry(2.4, 1.1), 9, 3.2, z); f.rotation.y = -Math.PI / 2; }
    // crowd dots on the stands
    const crowd = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 6, 5), M(0xffffff), 500), m4 = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < 500; i++) { const row = Math.floor(R() * 4); m4.makeTranslation(10 + row * 2 - 0.6, 1.4 + row * 1.3, from - 15 + R() * (to - from + 30)); crowd.setMatrixAt(i, m4); crowd.setColorAt(i, c.setHSL(R(), 0.6, 0.55)); }
    root.add(crowd);
  },
  beach({ THREE, root, M, B, R, from, to, anim }) {
    const sea = B(M(0x2a9df4, { roughness: 0.3, metalness: 0.1 }), new THREE.BoxGeometry(60, 0.02, to - from + 80), 38, -0.01, (from + to) / 2);
    anim.push(t => { sea.position.y = -0.01 + Math.sin(t * 0.8) * 0.03; });
    B(M(0xfff0a0, { emissive: 0xffd84a, emissiveIntensity: 1 }), new THREE.SphereGeometry(3, 20, 14), 60, 16, from + 30);
    const trunk = M(0x9a6a3a), leaf = M(0x2fb24a, { side: THREE.DoubleSide });
    for (let z = from; z < to; z += 5 + R() * 4) {
      const x = 5 + R() * 8, h = 3 + R() * 2.5, p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.z = (R() - 0.5) * 0.3; root.add(p);
      const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, h, 7), trunk); tk.position.y = h / 2; p.add(tk);
      for (let k = 0; k < 6; k++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.2, 4), leaf); l.position.y = h; l.rotation.set(Math.PI / 2 - 0.5, (k / 6) * Math.PI * 2, 0, 'YXZ'); l.translateY(1); p.add(l); }
    }
    const um = [0xff5a6a, 0xffffff, 0x2fd2b0, 0xffd23f];
    for (let z = from + 4; z < to; z += 9) { const u = B(M(um[Math.floor(R() * 4)]), new THREE.ConeGeometry(1.3, 0.6, 10), 4 + R() * 3, 2.2, z); B(M(0xffffff), new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), u.position.x, 1.1, z); }
  },
  space({ THREE, root, M, B, R, from, to, anim }) {
    const n = 900, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = 20 + R() * 40; pos[i * 3 + 1] = R() * 40 - 5; pos[i * 3 + 2] = from - 40 + R() * (to - from + 80); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sm = new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, sizeAttenuation: true, fog: false }); const stars = new THREE.Points(sg, sm); root.add(stars);
    anim.push(t => { sm.opacity = 0.75 + 0.25 * Math.sin(t * 2); sm.transparent = true; });
    const planet = B(M(0xff7ad9, { roughness: 0.7, fog: false }), new THREE.SphereGeometry(6, 28, 20), 45, 12, from + 25);
    const ring = B(M(0xffd36a, { side: THREE.DoubleSide, fog: false }), new THREE.RingGeometry(8, 10, 40), 45, 12, from + 25); ring.rotation.set(1.2, 0.3, 0);
    anim.push(t => { planet.rotation.y = t * 0.05; });
    B(M(0xa6ff3d, { emissive: 0xa6ff3d, emissiveIntensity: 0.6, fog: false }), new THREE.SphereGeometry(2, 18, 12), 40, 20, to - 5);
    // station deck rails + glowing posts
    const post = M(0x38f0ff, { emissive: 0x38f0ff, emissiveIntensity: 1.2 });
    for (let z = from; z < to; z += 4) B(post, new THREE.BoxGeometry(0.12, 1.6, 0.12), 3.2, 0.8, z);
    B(post, new THREE.BoxGeometry(0.08, 0.08, to - from), 3.2, 1.6, (from + to) / 2);
    const panel = M(0x2a2260, { metalness: 0.4, roughness: 0.5 });
    for (let z = from; z < to; z += 6) { B(panel, new THREE.BoxGeometry(0.5, 3 + R() * 3, 4.6), 7, 2.5, z); }
  },
  jungle({ THREE, root, M, B, R, from, to }) {
    const trunk = M(0x6b4a2b), leaf = [M(0x2f8f3a), M(0x3fae48), M(0x1f6e2d)];
    for (let z = from - 6; z < to + 6; z += 2.5 + R() * 2.5) {
      const x = 5 + R() * 14, h = 4 + R() * 5;
      B(trunk, new THREE.CylinderGeometry(0.25, 0.4, h, 7), x, h / 2, z);
      B(leaf[Math.floor(R() * 3)], new THREE.IcosahedronGeometry(1.6 + R() * 1.4, 0), x, h + 0.6, z);
    }
    const stone = M(0xa39b85, { roughness: 1 }), moss = M(0x5f8f42);
    for (let z = from + 3; z < to; z += 12) { // ruined temple steps
      for (let k = 0; k < 4; k++) B(stone, new THREE.BoxGeometry(4 - k * 0.8, 0.8, 4 - k * 0.8), 9, 0.4 + k * 0.8, z);
      B(moss, new THREE.BoxGeometry(1.4, 0.3, 1.4), 9, 3.35, z);
    }
    for (let z = from; z < to; z += 3.3) { const f = B(M([0xff5a8a, 0xffd23f, 0xff8a3d][Math.floor(R() * 3)]), new THREE.SphereGeometry(0.18, 8, 6), 2.4 + R() * 2, 0.18, z + R()); f.scale.y = 0.6; }
  },
  snow({ THREE, root, M, B, R, from, to, anim }) {
    const rock = M(0x8a9bb8, { roughness: 1 }), cap = M(0xffffff, { roughness: 0.7 });
    for (let z = from - 20; z < to + 20; z += 9 + R() * 6) {
      const h = 10 + R() * 12, r = 6 + R() * 5, x = 30 + R() * 15;
      B(rock, new THREE.ConeGeometry(r, h, 7), x, h / 2 - 0.5, z);
      B(cap, new THREE.ConeGeometry(r * 0.42, h * 0.42, 7), x, h - h * 0.21 - 0.45, z);
    }
    const pine = M(0x2a6b4f);
    for (let z = from; z < to; z += 2 + R() * 3) { const x = 5 + R() * 10, h = 1.6 + R() * 2; B(pine, new THREE.ConeGeometry(h * 0.35, h, 7), x, h / 2 + 0.3, z); B(cap, new THREE.ConeGeometry(h * 0.18, h * 0.3, 7), x, h * 0.88 + 0.3, z); }
    const n = 600, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = -6 + R() * 24; pos[i * 3 + 1] = R() * 12; pos[i * 3 + 2] = from + R() * (to - from); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const flakes = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07 })); root.add(flakes);
    let last = 0; anim.push(t => { const dt = Math.min(0.05, t - last); last = t; const a = sg.attributes.position.array; for (let i = 0; i < n; i++) { a[i * 3 + 1] -= dt * (0.6 + (i % 5) * 0.12); a[i * 3 + 2] += Math.sin(t + i) * dt * 0.2; if (a[i * 3 + 1] < 0) a[i * 3 + 1] = 12; } sg.attributes.position.needsUpdate = true; });
  },
  candy({ THREE, root, M, B, R, from, to, anim }) {
    const cols = [0xff5fa8, 0x7a5cff, 0x3fd7ff, 0xffd23f, 0x5ce08a];
    const stick = M(0xffffff);
    const pops = [];
    for (let z = from; z < to; z += 3 + R() * 3) {
      const x = 5 + R() * 9, h = 2 + R() * 3;
      B(stick, new THREE.CylinderGeometry(0.07, 0.07, h, 6), x, h / 2, z);
      const p = B(M(cols[Math.floor(R() * 5)], { roughness: 0.4 }), new THREE.TorusGeometry(0.55, 0.25, 10, 22), x, h + 0.5, z); p.rotation.y = Math.PI / 2; pops.push(p);
    }
    anim.push(t => { pops.forEach((p, i) => { p.rotation.z = t * 0.6 + i; }); });
    for (let z = from + 2; z < to; z += 7) { // cupcake hills
      const c = cols[Math.floor(R() * 5)], x = 14 + R() * 8;
      B(M(0xc98a52), new THREE.CylinderGeometry(2.2, 1.6, 2, 12), x, 1, z);
      B(M(c, { roughness: 0.5 }), new THREE.SphereGeometry(2.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), x, 2, z);
      B(M(0xff3355), new THREE.SphereGeometry(0.4, 10, 8), x, 4.5, z);
    }
    const cl = M(0xffffff, { roughness: 1 });
    const clouds = [];
    for (let i = 0; i < 10; i++) { const z = from + R() * (to - from), y = 9 + R() * 5, x = 22 + R() * 15; for (let k = 0; k < 3; k++) clouds.push(B(cl, new THREE.SphereGeometry(1.4 + R(), 10, 8), x, y + R() * 0.5, z + k * 1.4)); }
    anim.push(t => { clouds.forEach((c, i) => { c.position.y += Math.sin(t * 0.5 + i) * 0.002; }); });
  },
};
