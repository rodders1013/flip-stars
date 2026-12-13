// Three.js body for a gymnast from gymnast.js. Pass in the THREE namespace you already use.
// const view = createGymnastView(THREE, gymnast, { colors: { top: 0xd8263a } }); scene.add(view.group); view.update() each frame.
// v2: one continuous body. Limbs are tapered and meet in equal-radius joints, so elbows, knees, hips and shoulders stay
// closed at any angle; the trunk is a single skin that bends between pelvis and chest. opts.style 'blocks' gives the old look.
export function createGymnastView(THREE, gymnast, opts = {}) {
  const col = { skin: 0xe2b08a, top: 0xd8263a, shorts: 0x1a2350, sock: 0xf4f4f4, hair: 0x3a2618, ...(opts.colors || {}) };
  const M = {};
  for (const k in col) M[k] = new THREE.MeshStandardMaterial({ color: col[k], roughness: k === 'top' ? 0.45 : 0.65 });
  M.eye = new THREE.MeshStandardMaterial({ color: 0x1b1b22, roughness: 0.4 });
  const group = new THREE.Group(), items = [];
  const P = gymnast.parts;
  const ball = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  // a limb: smooth profile through [y, radius] points (top to bottom), turned about the y axis
  const limb = (pts, seg = 18) => {
    const c = new THREE.SplineCurve(pts.map(([y, r]) => new THREE.Vector2(r, y)));
    return new THREE.LatheGeometry(c.getPoints(pts.length * 5).reverse(), seg);
  };
  const holder = name => { const g = new THREE.Group(); group.add(g); items.push([P[name].body, g]); return g; };
  const put = (g, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };

  let trunk = null;
  if (opts.style === 'blocks') buildBlocks(); else buildSmooth();

  function buildSmooth() {
    const rHip = 0.088, rKnee = 0.057, rAnk = 0.037, rSh = 0.055, rEl = 0.038, rWr = 0.028;
    for (const sd of ['L', 'R']) {
      // leg: hip joint is 0.19 above the thigh centre, knee 0.21 below; knee 0.20 above the shin centre, ankle 0.21 below
      const th = holder('thigh' + sd);
      put(th, limb([[0.19, rHip], [0.11, 0.09], [0.0, 0.082], [-0.11, 0.069], [-0.21, rKnee]]), M.skin);
      put(th, limb([[0.19, rHip + 0.004], [0.11, 0.094], [0.03, 0.089], [-0.02, 0.086]]), M.shorts);
      put(th, ball(rHip + 0.004), M.shorts, 0, 0.19, 0); put(th, ball(rKnee), M.skin, 0, -0.21, 0);
      const sh = holder('shin' + sd);
      put(sh, limb([[0.20, rKnee], [0.12, 0.06], [0.06, 0.061], [-0.06, 0.047], [-0.21, rAnk]]), M.skin, 0, 0, 0, 1, 1, 1.06);
      put(sh, ball(rKnee), M.skin, 0, 0.20, 0);
      put(sh, limb([[-0.10, 0.045], [-0.16, 0.041], [-0.21, rAnk + 0.003]]), M.sock);
      const ft = holder('foot' + sd); // ankle sits at (0, 0.045, -0.05) in the foot
      put(ft, ball(rAnk + 0.004), M.sock, 0, 0.045, -0.05);
      const sole = put(ft, limb([[0.1, 0.024], [0.06, 0.036], [-0.02, 0.04], [-0.07, 0.037], [-0.095, 0.03]], 14), M.sock, 0, 0.004, 0.0, 1, 1, 0.74); sole.rotation.x = Math.PI / 2;
      put(ft, ball(0.025, 12, 8), M.sock, 0, 0.004, 0.1, 1, 0.74, 1); put(ft, ball(0.031, 12, 8), M.sock, 0, 0.004, -0.095, 1, 0.74, 1);
      // arm: shoulder joint 0.12 above the upper arm centre, elbow 0.14 below; elbow 0.14 above the forearm centre
      const ua = holder('uarm' + sd);
      put(ua, limb([[0.12, rSh], [0.05, 0.052], [-0.04, 0.047], [-0.14, rEl]]), M.skin);
      put(ua, ball(rSh + 0.006), M.top, 0, 0.12, 0); put(ua, ball(rEl), M.skin, 0, -0.14, 0);
      const fa = holder('farm' + sd);
      put(fa, limb([[0.14, rEl], [0.07, 0.041], [-0.02, 0.036], [-0.13, rWr]]), M.skin);
      put(fa, ball(rEl), M.skin, 0, 0.14, 0);
      put(fa, ball(0.042, 14, 10), M.skin, 0, -0.175, 0, 0.55, 1.3, 1.0); put(fa, ball(rWr), M.skin, 0, -0.13, 0);
    }
    const hd = holder('head');
    put(hd, ball(0.105, 24, 16), M.skin, 0, 0, 0, 0.94, 1.1, 1);
    put(hd, new THREE.SphereGeometry(0.11, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), M.hair, 0, 0.012, -0.014, 0.95, 1.1, 1.02);
    for (const sx of [-1, 1]) { put(hd, ball(0.013, 8, 6), M.eye, sx * 0.038, 0.005, 0.094); put(hd, ball(0.02, 8, 6), M.skin, sx * 0.097, -0.005, 0, 0.5, 1, 0.8); }
    put(hd, ball(0.014, 8, 6), M.skin, 0, -0.022, 0.102);
    // neck follows the chest; it tucks into the head sphere
    put(holder('chest'), limb([[0.27, 0.046], [0.2, 0.05], [0.15, 0.058]], 14), M.skin);
    buildTrunk();
  }

  // One skin from crotch to neck, bending between the pelvis and chest bodies (weights blend across the waist).
  function buildTrunk() {
    const cP = P.pelvis.center[1], cC = P.chest.center[1];
    //            y      rx     rz   (rest, metres above the floor)
    const rings = [[0.835, 0.02, 0.02], [0.845, 0.1, 0.07], [0.875, 0.15, 0.098], [0.92, 0.168, 0.108], [0.97, 0.166, 0.108], [1.02, 0.152, 0.099], [1.07, 0.143, 0.092],
      [1.12, 0.143, 0.092], [1.18, 0.156, 0.099], [1.25, 0.178, 0.108], [1.32, 0.194, 0.112], [1.375, 0.2, 0.108], [1.415, 0.185, 0.096], [1.44, 0.13, 0.078], [1.462, 0.07, 0.06]];
    const N = 28, nv = rings.length * N, rest = [], idx = [];
    const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    for (let i = 0; i < rings.length; i++) for (let k = 0; k < N; k++) {
      const [y, rx, rz] = rings[i], a = k / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      // slightly squared-off ellipse; the back is a little flatter than the front
      const q = 1 / Math.pow(Math.pow(Math.abs(c), 2.4) + Math.pow(Math.abs(s), 2.4), 1 / 2.4);
      rest.push({ x: rx * c * q, y, z: rz * s * q * (s < 0 ? 0.9 : 1.02), w: sm((y - 1.0) / 0.2) });
    }
    const band = { shorts: [], top: [] };
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < N; k++) {
      const a = i * N + k, b = i * N + (k + 1) % N, c = a + N, d = b + N;
      (rings[i + 1][0] <= 1.0 ? band.shorts : band.top).push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(nv * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex([...band.shorts, ...band.top]);
    geo.addGroup(0, band.shorts.length, 0); geo.addGroup(band.shorts.length, band.top.length, 1);
    const mesh = new THREE.Mesh(geo, [M.shorts, M.top]); mesh.castShadow = true; mesh.frustumCulled = false; group.add(mesh);
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
    trunk = () => {
      const tp = P.pelvis.body.translation(), tc = P.chest.body.translation(), rp = P.pelvis.body.rotation(), rc = P.chest.body.rotation();
      qa.set(rp.x, rp.y, rp.z, rp.w); qb.set(rc.x, rc.y, rc.z, rc.w);
      for (let i = 0; i < nv; i++) {
        const r = rest[i];
        va.set(r.x, r.y - cP, r.z).applyQuaternion(qa); vb.set(r.x, r.y - cC, r.z).applyQuaternion(qb);
        pos[i * 3] = (va.x + tp.x) * (1 - r.w) + (vb.x + tc.x) * r.w;
        pos[i * 3 + 1] = (va.y + tp.y) * (1 - r.w) + (vb.y + tc.y) * r.w;
        pos[i * 3 + 2] = (va.z + tp.z) * (1 - r.w) + (vb.z + tc.z) * r.w;
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    };
  }

  function buildBlocks() { // the first look: one capsule or ball per part
    const cap = (r, len, seg = 10) => new THREE.CapsuleGeometry(r, len, 4, seg);
    for (const p of gymnast.list) {
      if (!p.collider) continue;
      const g = holder(p.name), n = p.name, add = (geo, mat, x, y, z, sx = 1, sz = 1) => put(g, geo, mat, x, y, z, sx, 1, sz);
      if (n === 'chest') { add(cap(0.15, 0.1, 16), M.top, 0, 0, 0, 1.15, 0.75); add(cap(0.055, 0.08), M.skin, 0, 0.2, 0); add(ball(0.062), M.top, 0.21, 0.12, 0); add(ball(0.062), M.top, -0.21, 0.12, 0); }
      else if (n === 'pelvis') { add(cap(0.13, 0.06, 16), M.shorts, 0, 0.01, 0, 1.15, 0.8); add(cap(0.125, 0.1, 16), M.top, 0, 0.1, 0, 1.1, 0.72); }
      else if (n === 'head') { add(new THREE.SphereGeometry(0.105, 20, 14), M.skin); add(new THREE.SphereGeometry(0.11, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), M.hair, 0, 0.01, -0.012); }
      else if (n.startsWith('uarm')) { add(cap(0.047, 0.22), M.skin); }
      else if (n.startsWith('farm')) { add(cap(0.04, 0.22), M.skin); add(ball(0.05), M.skin, 0, 0.13, 0); add(ball(0.05), M.skin, 0, -0.17, 0, 0.8, 1.1); }
      else if (n.startsWith('thigh')) { add(cap(0.074, 0.3, 12), M.shorts); add(ball(0.08), M.shorts, 0, 0.17, 0); }
      else if (n.startsWith('shin')) { add(cap(0.052, 0.3), M.skin); add(ball(0.062), M.skin, 0, 0.2, 0); }
      else if (n.startsWith('foot')) { const m = add(cap(0.04, 0.16, 8), M.sock, 0, -0.005, 0); m.rotation.x = Math.PI / 2; add(ball(0.05), M.sock, 0, 0.03, -0.05); }
    }
  }

  function update() {
    for (const [b, g] of items) { const t = b.translation(), q = b.rotation(); g.position.set(t.x, t.y, t.z); g.quaternion.set(q.x, q.y, q.z, q.w); }
    if (trunk) trunk();
  }
  function setColors(c) { for (const k in c) if (M[k]) M[k].color.set(c[k]); }
  update();
  return { group, update, setColors, materials: M };
}
