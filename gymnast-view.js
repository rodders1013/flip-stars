// Three.js body for a gymnast from gymnast.js. Pass in the THREE namespace you already use.
// const view = createGymnastView(THREE, gymnast, { colors: { top: 0xd8263a }, look: 'arena', hair: 'short' });
// scene.add(view.group); view.update() each frame.
// v3 (gymnast look thread): stylised athlete. One skin for the trunk with the leotard, piping, chest chevron and shorts
// drawn in the shader (crisp edges at any zoom), muscled limbs, hands with thumbs, gym slippers, a face (eyes, brows,
// nose, ears, smile) and four hair styles. Looks: 'arena' (lit, soft rim light), 'comic' (toon bands + ink outline),
// 'neon' (glowing kit + light outline). Parts are merged per body so the whole gymnast is about 25 draw calls.
// API: { group, update, setColors, setLook, setHair, setLegwear, materials, look }
//   setColors({ skin, top, shorts, sock, hair, trim, eyes })  numbers or CSS strings
//   setLook('arena'|'comic'|'neon')  setHair('short'|'spiky'|'curly'|'buzz'|'quiff')  setLegwear('shorts'|'longs')
// opts.style 'blocks' gives the very first capsule look.
export function createGymnastView(THREE, gymnast, opts = {}) {
  const col = { skin: 0xe2b08a, top: 0xd8263a, shorts: 0x1a2350, sock: 0xf4f4f4, hair: 0x3a2618, trim: null, eyes: 0x4a2e1a, ...(opts.colors || {}) };
  const P = gymnast.parts, HEAD = opts.headScale ?? 1.16;
  const group = new THREE.Group(), items = [];
  let look = opts.look || 'arena', hairStyle = opts.hair || 'short', legwear = opts.legwear || 'shorts';
  const M = {};           // materials by key (game code sets M.top.color etc. directly; that keeps working)
  const C = {};           // the colour objects the materials share
  for (const k of ['skin', 'top', 'shorts', 'sock', 'hair', 'trim', 'eyes']) C[k] = new THREE.Color();
  const autoTrim = () => { const t = C.top, l = 0.299 * t.r + 0.587 * t.g + 0.114 * t.b; return l > 0.72 ? new THREE.Color(0x1a2350) : new THREE.Color(0xffffff); };
  function readColors(c) {
    for (const k in c) if (C[k] && c[k] != null) C[k].set(c[k]);
    if (c.top != null && !col.trim) C.trim.copy(autoTrim());
  }
  readColors(col);

  // ---------------- materials ----------------
  const toonGrad = (() => { const d = new Uint8Array([96, 96, 96, 255, 176, 176, 176, 255, 236, 236, 236, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 4, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const RIM = { arena: [0xa8bcff, 0.32, 3.0], comic: [0xffffff, 0.0, 3.0], neon: [0x7ff6ff, 0.9, 2.2] };
  const rimU = { uRimCol: { value: new THREE.Color() }, uRimPow: { value: 3 } };
  function setRim() { const [c, k, p] = RIM[look]; rimU.uRimCol.value.set(c).multiplyScalar(k); rimU.uRimPow.value = p; }
  setRim();
  const trunkU = { uSkin: { value: C.skin }, uTop: { value: C.top }, uShorts: { value: C.shorts }, uTrim: { value: C.trim }, uNeon: { value: 0 } };
  // fresnel rim on any lit material; the trunk material also paints the kit regions
  function patch(m, trunk) {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, rimU);
      let f = sh.fragmentShader.replace('void main() {', 'uniform vec3 uRimCol; uniform float uRimPow;\nvoid main() {')
        .replace('#include <opaque_fragment>', 'outgoingLight += uRimCol * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), uRimPow);\n#include <opaque_fragment>');
      if (trunk) {
        Object.assign(sh.uniforms, trunkU);
        sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec4 kit; varying vec4 vKit;\nvoid main() {\nvKit = kit;');
        f = f.replace('void main() {', 'uniform vec3 uSkin, uTop, uShorts, uTrim; uniform float uNeon; varying vec4 vKit;\nfloat kitK;\nvoid main() {')
          .replace('#include <color_fragment>', `
            // vKit: x = leotard (+ inside), y = shorts (+ inside), z = chest chevron distance, w = unused
            vec2 aa = max(fwidth(vKit.xy), vec2(1e-4)); float az = max(fwidth(vKit.z), 1e-4);
            float inTop = smoothstep(-aa.x, aa.x, vKit.x), inSh = smoothstep(-aa.y, aa.y, vKit.y);
            float pipe = inTop * (1.0 - smoothstep(0.0065 - aa.x, 0.0065 + aa.x, vKit.x));
            float chev = 1.0 - smoothstep(0.016 - az, 0.016 + az, abs(vKit.z));
            vec3 c = mix(uSkin, mix(uTop, uTrim, max(pipe, chev * step(0.012, vKit.x))), inTop);
            float band = 1.0 - smoothstep(0.016 - aa.y, 0.016 + aa.y, vKit.y);
            c = mix(c, uShorts * mix(1.0, 0.72, band), inSh);
            kitK = max(inTop, inSh);
            diffuseColor.rgb *= c;`)
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uNeon * diffuseColor.rgb * mix(0.12, 0.6, kitK);');
      }
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => (trunk ? 'gvT' : 'gvR');
    return m;
  }
  const NEON_EI = { skin: 0.12, hair: 0.35, sock: 0.6, top: 0.6, shorts: 0.6, trim: 0.8 };
  function makeMat(key) {
    const ROUGH = { skin: 0.55, top: 0.36, shorts: 0.5, sock: 0.7, hair: 0.62, trim: 0.4 };
    if (key === 'eyeWhite') return new THREE.MeshBasicMaterial({ color: look === 'neon' ? 0xe8fbff : 0xfbfbf6 });
    if (key === 'shine') return new THREE.MeshBasicMaterial({ color: 0xffffff });
    if (key === 'iris') return new THREE.MeshBasicMaterial({ color: C.eyes.clone().multiplyScalar(look === 'arena' ? 0.85 : 1) });
    if (key === 'mouth') return new THREE.MeshBasicMaterial({ color: look === 'neon' ? 0xff4fb8 : 0x6a2a2a });
    if (key === 'outline') return outlineMat();
    const trunk = key === 'trunk';
    let m;
    if (look === 'comic') m = new THREE.MeshToonMaterial({ gradientMap: toonGrad });
    else m = new THREE.MeshStandardMaterial({ roughness: trunk ? 0.45 : ROUGH[key] ?? 0.5, metalness: 0 });
    if (trunk) m.color.set(0xffffff); else m.color = C[key];
    if (look === 'neon' && !trunk) { m.emissive.copy(m.color); m.emissiveIntensity = NEON_EI[key] ?? 0.4; }
    return patch(m, trunk);
  }
  function outlineMat() {
    const neon = look === 'neon';
    return new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(neon ? 0x55f4ff : 0x18122e) }, uW: { value: neon ? 0.0035 : 0.0042 }, uWs: { value: neon ? 0.0016 : 0.0021 }, uA: { value: neon ? 0.55 : 1 } },
      vertexShader: `uniform float uW, uWs; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal);
        mv.xyz += n * (uW + uWs * max(0.0, -mv.z)); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'uniform vec3 uCol; uniform float uA; void main(){ gl_FragColor = vec4(uCol, uA); }',
      side: THREE.BackSide, transparent: neon, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 4, depthWrite: !neon, blending: neon ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
  }
  const MAT_KEYS = ['skin', 'top', 'shorts', 'sock', 'hair', 'trim', 'eyeWhite', 'iris', 'mouth', 'shine', 'trunk', 'outline'];
  function buildMaterials() {
    for (const k of MAT_KEYS) { if (M[k]) M[k].dispose(); M[k] = makeMat(k); }
    M.eye = M.iris; // old key
    trunkU.uNeon.value = look === 'neon' ? 1 : 0;
    setRim();
  }
  buildMaterials();

  // ---------------- geometry helpers ----------------
  const V3 = THREE.Vector3, tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
  const ball = (r, w = 16, h = 11) => new THREE.SphereGeometry(r, w, h);
  // a limb: smooth profile through [y, radius] points (top to bottom), turned about the y axis
  const limb = (pts, seg = 18) => {
    const c = new THREE.SplineCurve(pts.map(([y, r]) => new THREE.Vector2(r, y)));
    return new THREE.LatheGeometry(c.getPoints(pts.length * 3).reverse(), Math.round(seg * 0.8));
  };
  // parts collect into merged meshes per body: piece(list, geo, matKey, pos, rot, scale, {outline})
  const piece = (list, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], o = {}) => {
    tmpM.compose(new V3(...p), tmpQ.setFromEuler(tmpE.set(r[0], r[1], r[2])), new V3(...s));
    const g = geo.index ? geo : geo; g.applyMatrix4(tmpM); list.push({ g, mat, outline: o.outline !== false });
  };
  function merge(list, onlyOutline) {
    const use = onlyOutline ? list.filter(p => p.outline) : list.slice();
    const order = onlyOutline ? use : MAT_KEYS.flatMap(k => use.filter(p => p.mat === k));
    let nv = 0, ni = 0;
    for (const { g } of order) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
    const geo = new THREE.BufferGeometry(), mats = [];
    let ov = 0, oi = 0, gs = 0, cur = null;
    for (const { g, mat } of order) {
      pos.set(g.attributes.position.array, ov * 3); nor.set(g.attributes.normal.array, ov * 3);
      const n = g.index ? g.index.count : g.attributes.position.count;
      for (let i = 0; i < n; i++) idx[oi + i] = (g.index ? g.index.array[i] : i) + ov;
      if (!onlyOutline && mat !== cur) { if (cur !== null) geo.addGroup(gs, oi - gs, mats.length - 1); mats.push(mat); cur = mat; gs = oi; }
      ov += g.attributes.position.count; oi += n; g.dispose();
    }
    if (!onlyOutline && cur !== null) geo.addGroup(gs, oi - gs, mats.length - 1);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    return { geo, mats };
  }
  // one holder per physics body: a merged mesh plus its outline hull
  const holders = {};
  function holder(name) {
    if (holders[name]) return holders[name];
    const g = new THREE.Group(); group.add(g); items.push([P[name].body, g]);
    return (holders[name] = { g, mesh: null, line: null });
  }
  function setPieces(name, list) {
    const h = holder(name);
    for (const m of [h.mesh, h.line]) if (m) { h.g.remove(m); m.geometry.dispose(); }
    const ol = merge(list.map(p => ({ ...p, g: p.g.clone() })), true), full = merge(list, false);
    h.mesh = new THREE.Mesh(full.geo, full.mats.map(k => M[k])); h.mesh.castShadow = true; h.mesh.receiveShadow = !!opts.selfShadow; h.mesh.userData.matKeys = full.mats;
    h.line = new THREE.Mesh(ol.geo, M.outline); h.line.userData.outline = true; h.line.visible = look !== 'arena';
    h.g.add(h.mesh, h.line);
  }

  let trunk = null, trunkMesh = null, trunkLine = null;
  if (opts.style === 'blocks') buildBlocks(); else buildSmooth();

  // ---------------- the body ----------------
  function buildLegs() {
    const rHip = 0.094, rKnee = 0.062, rAnk = 0.039;
    for (const sd of ['L', 'R']) {
      const sx = sd === 'L' ? 1 : -1;
      // thigh: hip joint 0.19 above the centre, knee 0.21 below. Quads bulge at the front, a little to the inside.
      const th = [];
      piece(th, limb([[0.19, rHip], [0.12, 0.097], [0.03, 0.091], [-0.08, 0.08], [-0.16, 0.068], [-0.21, rKnee]], 22), 'skin', [0, 0, 0], [0, 0, 0], [1, 1, 1.04]);
      piece(th, ball(rKnee, 14, 10), 'skin', [0, -0.21, 0]);
      piece(th, ball(0.03, 12, 8), 'skin', [0, -0.2, 0.034], [0, 0, 0], [1.1, 1.2, 0.7], { outline: false }); // kneecap
      if (legwear === 'longs') {
        piece(th, limb([[0.195, rHip + 0.006], [0.12, 0.098], [0.02, 0.092], [-0.1, 0.08], [-0.21, rKnee + 0.007]], 22), 'shorts', [0, 0, 0], [0, 0, 0], [1, 1, 1.04]);
        piece(th, ball(rKnee + 0.007, 14, 10), 'shorts', [0, -0.21, 0]);
      } else {
        // loose gym shorts with a flared hem and a trim band
        piece(th, limb([[0.195, rHip + 0.006], [0.14, 0.103], [0.09, 0.104], [0.05, 0.104], [0.03, 0.104]], 22), 'shorts', [0, 0, 0], [0, 0, 0], [1, 1, 1.05]);
        piece(th, new THREE.TorusGeometry(0.101, 0.0075, 6, 26), 'trim', [0, 0.034, 0], [Math.PI / 2, 0, 0], [1, 1.05, 1], { outline: false });
      }
      piece(th, ball(rHip + 0.006, 16, 10), legwear === 'longs' ? 'shorts' : 'shorts', [0, 0.19, 0]);
      setPieces('thigh' + sd, th);
      // shin: knee 0.20 above the centre, ankle 0.21 below; calf bulges at the back
      const sh = [];
      piece(sh, limb([[0.20, rKnee], [0.14, 0.064], [0.08, 0.066], [0.0, 0.058], [-0.08, 0.047], [-0.21, rAnk]], 20), 'skin');
      piece(sh, ball(0.047, 14, 10), 'skin', [0, 0.07, -0.016], [0, 0, 0], [1, 1.9, 0.9], { outline: false }); // calf
      piece(sh, ball(rKnee, 14, 10), 'skin', [0, 0.2, 0]);
      if (legwear === 'longs') {
        piece(sh, limb([[0.205, rKnee + 0.007], [0.12, 0.07], [0.04, 0.066], [-0.08, 0.058], [-0.205, 0.052]], 20), 'shorts', [0, 0, 0], [0, 0, 0], [1, 1, 1.05]);
        piece(sh, ball(rKnee + 0.007, 14, 10), 'shorts', [0, 0.2, 0]);
      } else piece(sh, limb([[-0.095, 0.0525], [-0.11, 0.0515], [-0.16, 0.047], [-0.212, rAnk + 0.006]]), 'sock');
      setPieces('shin' + sd, sh);
      // foot: a gym slipper. The ankle sits at (0, 0.045, -0.05) in the foot.
      const ft = [];
      piece(ft, ball(rAnk + 0.005, 14, 10), 'sock', [0, 0.045, -0.05]);
      piece(ft, limb([[0.1, 0.022], [0.07, 0.034], [0.0, 0.041], [-0.06, 0.038], [-0.095, 0.03]], 16), 'sock', [0, 0.006, 0.0], [Math.PI / 2, 0, 0], [1, 1, 0.72]);
      piece(ft, ball(0.026, 12, 8), 'sock', [0, 0.008, 0.1], [0, 0, 0], [1, 0.72, 1]);
      piece(ft, ball(0.031, 12, 8), 'sock', [0, 0.01, -0.092], [0, 0, 0], [1, 0.8, 1]);
      setPieces('foot' + sd, ft);
    }
  }
  function buildArms() {
    const rSh = 0.07, rEl = 0.045, rWr = 0.032;
    for (const sd of ['L', 'R']) {
      const sx = sd === 'L' ? 1 : -1;
      // upper arm: shoulder 0.12 above the centre, elbow 0.14 below. Big gymnast shoulders, biceps at the front.
      const ua = [];
      piece(ua, limb([[0.12, rSh], [0.07, 0.066], [0.01, 0.06], [-0.06, 0.055], [-0.14, rEl]], 18), 'skin');
      piece(ua, ball(rSh - 0.004, 16, 12), 'skin', [sx * 0.003, 0.105, 0], [0, 0, 0], [1.04, 1.1, 1.02]); // deltoid
      piece(ua, ball(0.04, 12, 10), 'skin', [0, -0.03, 0.022], [0, 0, 0], [1, 2.0, 0.9], { outline: false }); // biceps
      piece(ua, ball(rEl, 14, 10), 'skin', [0, -0.14, 0]);
      setPieces('uarm' + sd, ua);
      // forearm: elbow 0.14 above the centre, wrist 0.13 below; hand with a thumb (palm faces the body)
      const fa = [];
      piece(fa, limb([[0.14, rEl], [0.09, 0.051], [0.02, 0.046], [-0.07, 0.037], [-0.13, rWr]], 16), 'skin');
      piece(fa, ball(rEl, 14, 10), 'skin', [0, 0.14, 0]);
      piece(fa, ball(rWr, 12, 8), 'skin', [0, -0.13, 0]);
      piece(fa, ball(0.042, 14, 10), 'skin', [0, -0.168, 0.002], [0, 0, 0], [0.52, 1.05, 1.0]);      // palm
      piece(fa, ball(0.036, 14, 10), 'skin', [-sx * 0.003, -0.21, 0.004], [0.12, 0, 0], [0.46, 1.05, 0.95]); // fingers
      piece(fa, new THREE.CapsuleGeometry(0.0115, 0.03, 4, 8), 'skin', [-sx * 0.012, -0.172, 0.036], [0.55, 0, -sx * 0.2]); // thumb
      setPieces('farm' + sd, fa);
    }
  }
  function buildHead() {
    const hd = [];
    // skull + jaw; the face looks along +z
    // one smooth egg: full at the temples, rounder cheeks, a soft chin
    piece(hd, limb([[0.122, 0.002], [0.112, 0.05], [0.085, 0.092], [0.04, 0.11], [0.0, 0.11], [-0.04, 0.103], [-0.075, 0.084], [-0.1, 0.055], [-0.113, 0.02], [-0.115, 0.002]], 30), 'skin', [0, 0, 0.002], [0, 0, 0], [0.93, 1, 0.98]);
    for (const sx of [-1, 1]) {
      piece(hd, ball(0.025, 12, 10), 'skin', [sx * 0.101, -0.008, -0.004], [0, 0, 0], [0.42, 1, 0.72]);                  // ears
      piece(hd, ball(0.0255, 16, 12), 'eyeWhite', [sx * 0.04, -0.004, 0.091], [0, sx * 0.25, 0], [1, 1.2, 0.6], { outline: false });
      piece(hd, ball(0.0158, 14, 10), 'iris', [sx * 0.039, -0.004, 0.1035], [0, sx * 0.2, 0], [1, 1.12, 0.45], { outline: false });
      piece(hd, ball(0.0052, 8, 6), 'shine', [sx * 0.039 + 0.0065, 0.0045, 0.1092], [0, 0, 0], [1, 1, 0.5], { outline: false });
      piece(hd, new THREE.CapsuleGeometry(0.0056, 0.026, 3, 6), 'hair', [sx * 0.041, 0.036, 0.1], [0, sx * 0.3, Math.PI / 2 + sx * 0.18], [1, 1, 0.7], { outline: false }); // brows
    }
    piece(hd, ball(0.011, 12, 10), 'skin', [0, -0.024, 0.1035], [0, 0, 0], [1.05, 0.9, 0.85], { outline: false }); // nose
    piece(hd, new THREE.TorusGeometry(0.021, 0.0046, 6, 16, Math.PI * 0.74), 'mouth', [0, -0.039, 0.1005], [-0.35, 0, Math.PI * 1.13], [1, 0.85, 1], { outline: false }); // smile
    buildHair(hd);
    // stylised: a bigger head than real life, lifted a little so the neck still shows
    const big = new THREE.Matrix4().makeTranslation(0, 0.004, 0.006).multiply(new THREE.Matrix4().makeScale(HEAD, HEAD, HEAD));
    for (const p of hd) p.g.applyMatrix4(big);
    setPieces('head', hd);
  }
  function buildHair(hd) {
    const cap = (r, tilt, theta = 0.52, sy = 1.04) => piece(hd, new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI * theta), 'hair', [0, 0.012, -0.006], [-tilt, 0, 0], [0.96, sy, 1.03]);
    const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    if (hairStyle === 'buzz') { cap(0.1235, 0.42, 0.5, 1.0); return; }
    if (hairStyle === 'spiky') {
      cap(0.1255, 0.38, 0.5);
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * Math.PI * 2, ring = i % 2 ? 0.55 : 0.85, h = 0.05 + rnd() * 0.02;
        const dir = new V3(Math.sin(a) * ring, 0.9, Math.cos(a) * ring * 0.9 - 0.15).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir), e = new THREE.Euler().setFromQuaternion(q);
        const c = dir.clone().multiplyScalar(0.1); piece(hd, new THREE.ConeGeometry(0.026, h, 7), 'hair', [c.x * 0.96, c.y + 0.03, c.z], [e.x, e.y, e.z]);
      }
      piece(hd, new THREE.ConeGeometry(0.03, 0.07, 7), 'hair', [0, 0.11, 0.06], [1.1, 0, 0]);
      return;
    }
    if (hairStyle === 'curly') {
      cap(0.126, 0.36, 0.52);
      for (let i = 0; i < 34; i++) {
        const u = rnd(), v = rnd(), a = u * Math.PI * 2, el = Math.acos(1 - v * 0.95) * 0.95;
        const d = new V3(Math.sin(el) * Math.sin(a), Math.cos(el), Math.sin(el) * Math.cos(a));
        if (d.z > 0.55 && d.y < 0.75) continue;          // keep the forehead clear
        d.applyAxisAngle(new V3(1, 0, 0), -0.25);
        piece(hd, ball(0.026 + rnd() * 0.01, 8, 6), 'hair', [d.x * 0.112, d.y * 0.118 + 0.012, d.z * 0.112 - 0.006]);
      }
      return;
    }
    // short (default) and quiff: a cap with a swept fringe
    cap(0.126, 0.4, 0.53);
    const quiff = hairStyle === 'quiff';
    for (let i = 0; i < 5; i++) {
      const t = (i - 2) / 2, x = t * 0.06;
      piece(hd, ball(quiff ? 0.042 : 0.036, 14, 10), 'hair', [x, 0.084 + (quiff ? 0.03 : 0) - Math.abs(t) * 0.014, 0.074 - Math.abs(t) * 0.016], [0.55 + (quiff ? 0.5 : 0), t * 0.4, -0.3], [1.3, 0.5, 1]);
    }
    for (const sx of [-1, 1]) piece(hd, ball(0.03, 10, 8), 'hair', [sx * 0.096, 0.03, 0.03], [0, 0, 0], [0.42, 1.1, 0.8], { outline: false }); // sideburns
  }
  function buildSmooth() {
    buildLegs(); buildArms(); buildHead();
    // neck follows the chest; it tucks into the head sphere and the trunk
    const ch = [];
    piece(ch, limb([[0.28, 0.048], [0.22, 0.051], [0.17, 0.06], [0.14, 0.075]], 16), 'skin', [0, 0, 0.004]);
    setPieces('chest', ch);
    buildTrunk();
  }

  // One skin from crotch to neck, bending between the pelvis and chest bodies (weights blend across the waist).
  // The kit is painted in the shader from three fields stored per vertex, so its edges stay sharp.
  function buildTrunk() {
    const cP = P.pelvis.center[1], cC = P.chest.center[1];
    //  y (rest, metres above floor), half width, front depth, back depth
    const K = [[0.828, 0.02, 0.02, 0.02], [0.842, 0.1, 0.066, 0.072], [0.875, 0.148, 0.09, 0.112], [0.92, 0.165, 0.098, 0.118], [0.97, 0.162, 0.096, 0.104],
      [1.02, 0.15, 0.092, 0.09], [1.07, 0.139, 0.09, 0.084], [1.12, 0.143, 0.094, 0.086], [1.18, 0.16, 0.103, 0.093], [1.24, 0.184, 0.113, 0.1],
      [1.3, 0.2, 0.121, 0.103], [1.35, 0.206, 0.117, 0.102], [1.39, 0.2, 0.104, 0.096], [1.42, 0.172, 0.088, 0.086], [1.442, 0.118, 0.07, 0.07], [1.462, 0.066, 0.058, 0.055]];
    const SUB = 3, N = 36;
    // Catmull-Rom through the key rings
    const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const rings = [];
    for (let i = 0; i < K.length - 1; i++) for (let s = 0; s < SUB; s++) {
      const t = s / SUB, a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)];
      rings.push([0, 1, 2, 3].map(j => cr(a[j], b[j], c[j], d[j], t)));
    }
    rings.push(K[K.length - 1]);
    const nv = rings.length * N, rest = [], idx = [];
    const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    const kit = new Float32Array(nv * 4);
    for (let i = 0; i < rings.length; i++) for (let k = 0; k < N; k++) {
      const [y, rx, rf, rb] = rings[i], a = k / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const q = 1 / Math.pow(Math.pow(Math.abs(c), 2.4) + Math.pow(Math.abs(s), 2.4), 1 / 2.4); // squared-off ellipse
      const x = rx * c * q, z = (s >= 0 ? rf : rb) * s * q;
      // pecs: a little extra at the front of the chest, lats flare at the back
      const zz = z + (s > 0 ? 0.012 * Math.exp(-(((y - 1.31) / 0.045) ** 2)) * Math.exp(-(((Math.abs(x) - 0.085) / 0.06) ** 2)) : 0);
      rest.push({ x, y, z: zz, w: sm((y - 1.0) / 0.2) });
      const ax = Math.abs(x), front = sm((zz + 0.02) / 0.04);
      const arm = (((ax - 0.236) / 0.1) ** 2 + ((y - 1.4) / 0.168) ** 2 - 1) * 0.06;  // >0 outside the armhole
      const neckY = 1.435 * (1 - front) + (1.398 + 1.6 * x * x) * front;            // scoop at the front
      const o = (i * N + k) * 4;
      kit[o] = Math.min(arm, neckY - y, y - 0.97);         // leotard (top) inside > 0
      kit[o + 1] = 0.985 - y;                               // shorts inside > 0
      kit[o + 2] = y - (1.205 + 0.42 * ax) + (front > 0.5 ? 0 : 0.03);  // chest chevron (lower at the back)
      kit[o + 3] = 0;
    }
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < N; k++) {
      const a = i * N + k, b = i * N + (k + 1) % N, c = a + N, d = b + N;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(nv * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('kit', new THREE.BufferAttribute(kit, 4));
    geo.setIndex(idx);
    trunkMesh = new THREE.Mesh(geo, M.trunk); trunkMesh.castShadow = true; trunkMesh.receiveShadow = !!opts.selfShadow; trunkMesh.frustumCulled = false; group.add(trunkMesh);
    trunkLine = new THREE.Mesh(geo, M.outline); trunkLine.frustumCulled = false; trunkLine.userData.outline = true; trunkLine.visible = look !== 'arena'; group.add(trunkLine);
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
      const L = [], n = p.name, add = (geo, mat, x, y, z, sx = 1, sz = 1, rx = 0) => piece(L, geo, mat, [x, y, z], [rx, 0, 0], [sx, 1, sz]);
      if (n === 'chest') { add(cap(0.15, 0.1, 16), 'top', 0, 0, 0, 1.15, 0.75); add(cap(0.055, 0.08), 'skin', 0, 0.2, 0); add(ball(0.062), 'top', 0.21, 0.12, 0); add(ball(0.062), 'top', -0.21, 0.12, 0); }
      else if (n === 'pelvis') { add(cap(0.13, 0.06, 16), 'shorts', 0, 0.01, 0, 1.15, 0.8); add(cap(0.125, 0.1, 16), 'top', 0, 0.1, 0, 1.1, 0.72); }
      else if (n === 'head') { add(ball(0.105), 'skin', 0, 0, 0); add(new THREE.SphereGeometry(0.11, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), 'hair', 0, 0.01, -0.012); }
      else if (n.startsWith('uarm')) { add(cap(0.047, 0.22), 'skin', 0, 0, 0); }
      else if (n.startsWith('farm')) { add(cap(0.04, 0.22), 'skin', 0, 0, 0); add(ball(0.05), 'skin', 0, 0.13, 0); add(ball(0.05), 'skin', 0, -0.17, 0, 0.8, 1.1); }
      else if (n.startsWith('thigh')) { add(cap(0.074, 0.3, 12), 'shorts', 0, 0, 0); add(ball(0.08), 'shorts', 0, 0.17, 0); }
      else if (n.startsWith('shin')) { add(cap(0.052, 0.3), 'skin', 0, 0, 0); add(ball(0.062), 'skin', 0, 0.2, 0); }
      else if (n.startsWith('foot')) { add(cap(0.04, 0.16, 8), 'sock', 0, -0.005, 0, 1, 1, Math.PI / 2); add(ball(0.05), 'sock', 0, 0.03, -0.05); }
      setPieces(n, L);
    }
  }

  // ---------------- API ----------------
  function update() {
    for (const [b, g] of items) { const t = b.translation(), q = b.rotation(); g.position.set(t.x, t.y, t.z); g.quaternion.set(q.x, q.y, q.z, q.w); }
    if (trunk) trunk();
  }
  function relink() {
    for (const n in holders) { const h = holders[n]; h.mesh.material = h.mesh.userData.matKeys.map(k => M[k]); h.line.material = M.outline; h.line.visible = look !== 'arena'; }
    if (trunkMesh) { trunkMesh.material = M.trunk; trunkLine.material = M.outline; trunkLine.visible = look !== 'arena'; }
  }
  function setColors(c) {
    readColors(c);
    if (c.eyes != null && M.iris) M.iris.color.copy(C.eyes);
    for (const k of ['skin', 'top', 'shorts', 'sock', 'hair', 'trim']) if (M[k]) { if (M[k].color !== C[k]) M[k].color.copy(C[k]); if (look === 'neon') M[k].emissive.copy(C[k]); }
  }
  function setLook(l) { if (!RIM[l] || l === look) return; look = l; buildMaterials(); relink(); api.look = look; }
  function rebuild() { if (opts.style === 'blocks') return; buildLegs(); buildHead(); for (const n in holders) holders[n].g.updateMatrixWorld(); update(); }
  function setHair(s) { if (!s || s === hairStyle) return; hairStyle = s; if (opts.style !== 'blocks') { buildHead(); update(); } }
  function setLegwear(w) { if (!w || w === legwear) return; legwear = w; if (opts.style !== 'blocks') { buildLegs(); update(); } }
  update();
  const api = { group, update, setColors, setLook, setHair, setLegwear, materials: M, look, rebuild };
  return api;
}
