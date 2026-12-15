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
  let P = gymnast.parts;
  const HEAD = opts.headScale ?? 1.16;
  const gearColors = data => Object.fromEntries(['wrist','guards','shoes'].filter(k => /^#[\da-f]{6}$/i.test(data?.[k])).map(k => [k,data[k]]));
  let gear = gearColors(opts.gear);
  const group = new THREE.Group(), items = [];
  let look = opts.look || 'arena', hairStyle = opts.hair || 'short', legwear = opts.legwear || 'shorts';
  const M = {};           // materials by key (game code sets M.top.color etc. directly; that keeps working)
  const C = {};           // the colour objects the materials share
  for (const k of ['skin', 'top', 'shorts', 'sock', 'hair', 'trim', 'eyes', 'wrist', 'guards', 'shoes']) C[k] = new THREE.Color();
  const autoTrim = () => { const t = C.top, l = 0.299 * t.r + 0.587 * t.g + 0.114 * t.b; return l > 0.72 ? new THREE.Color(0x1a2350) : new THREE.Color(0xffffff); };
  function readColors(c) {
    for (const k in c) if (C[k] && c[k] != null) C[k].set(c[k]);
    if (c.top != null && !col.trim) C.trim.copy(autoTrim());
  }
  readColors(col); readColors(gear);

  // ---------------- materials ----------------
  const toonGrad = (() => { const d = new Uint8Array([96, 96, 96, 255, 176, 176, 176, 255, 236, 236, 236, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 4, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const RIM = { arena: [0xa8bcff, 0.32, 3.0], comic: [0xffffff, 0.0, 3.0], neon: [0x7ff6ff, 0.9, 2.2] };
  const rimU = { uRimCol: { value: new THREE.Color() }, uRimPow: { value: 3 } };
  function setRim() { const [c, k, p] = RIM[look]; rimU.uRimCol.value.set(c).multiplyScalar(k); rimU.uRimPow.value = p; }
  setRim();
  // leotard designs, painted in the trunk shader. Index = uDesign.
  const DESIGNS = ['classic', 'plain', 'sash', 'stripes', 'star', 'lightning', 'flames', 'gold', 'champion'];
  let design = Math.max(0, DESIGNS.indexOf(opts.design || 'classic'));
  const trunkU = { uSkin: { value: C.skin }, uTop: { value: C.top }, uShorts: { value: C.shorts }, uTrim: { value: C.trim }, uNeon: { value: 0 }, uDesign: { value: design } };
  // fresnel rim on any lit material; the trunk material also paints the kit regions
  function patch(m, trunk) {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, rimU);
      let f = sh.fragmentShader.replace('void main() {', 'uniform vec3 uRimCol; uniform float uRimPow;\nvoid main() {')
        .replace('#include <opaque_fragment>', 'outgoingLight += uRimCol * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), uRimPow);\n#include <opaque_fragment>');
      if (trunk) {
        Object.assign(sh.uniforms, trunkU);
        sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec4 kit; attribute vec3 rp; varying vec4 vKit; varying vec3 vRp;\nvoid main() {\nvKit = kit; vRp = rp;');
        f = f.replace('void main() {', `uniform vec3 uSkin, uTop, uShorts, uTrim; uniform float uNeon; uniform int uDesign; varying vec4 vKit; varying vec3 vRp;
float kitK;
float band(float d, float w) { float a = max(fwidth(d), 1e-4); return 1.0 - smoothstep(w - a, w + a, abs(d)); }
float starD(vec2 p, float r) { // 5-point star distance, negative inside (after Inigo Quilez)
  const vec2 k1 = vec2(0.809016994375, -0.587785252292); const vec2 k2 = vec2(-0.809016994375, -0.587785252292);
  p.x = abs(p.x); p -= 2.0 * max(dot(k1, p), 0.0) * k1; p -= 2.0 * max(dot(k2, p), 0.0) * k2; p.x = abs(p.x); p.y -= r;
  vec2 ba = 0.45 * vec2(-k1.y, k1.x) - vec2(0.0, 1.0); float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y); }
void main() {`)
          .replace('#include <color_fragment>', `
            // vKit: x = leotard (+ inside), y = shorts (+ inside), z = chest chevron distance, w = unused
            vec2 aa = max(fwidth(vKit.xy), vec2(1e-4)); float az = max(fwidth(vKit.z), 1e-4);
            float inTop = smoothstep(-aa.x, aa.x, vKit.x), inSh = smoothstep(-aa.y, aa.y, vKit.y);
            float pipe = inTop * (1.0 - smoothstep(0.0065 - aa.x, 0.0065 + aa.x, vKit.x));
            float chev = 1.0 - smoothstep(0.016 - az, 0.016 + az, abs(vKit.z));
            // designs: m = mask in the pattern colour
            vec3 pc = uTrim, tc = uTrim; float m = 0.0; vec3 q = vRp; float fr = step(0.0, q.z);
            if (uDesign == 0) m = chev;
            else if (uDesign == 2) m = band(q.y - 1.2 - 0.85 * q.x, 0.03);
            else if (uDesign == 3) m = max(band(q.z, 0.011), band(abs(q.z) - 0.03, 0.006));
            else if (uDesign == 4) { float d = starD(vec2(q.x, q.y - 1.29), 0.075); float a = max(fwidth(d), 1e-4); m = fr * (1.0 - smoothstep(-a, a, d)); }
            else if (uDesign == 5) { float tri = abs(fract(q.x / 0.09) - 0.5) * 2.0; m = band(q.y - 1.24 - 0.05 * tri + 0.02 * (1.0 - fr), 0.014); }
            else if (uDesign == 6) { float ft = 1.06 + 0.07 * abs(sin(q.x * 34.0 + 1.3)) + 0.04 * abs(sin(q.x * 71.0)); float a = max(fwidth(q.y - ft), 1e-4); m = 1.0 - smoothstep(-a, a, q.y - ft); pc = mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.82, 0.2), clamp((ft - q.y) / 0.1, 0.0, 1.0)); }
            else if (uDesign == 7) { tc = vec3(1.0, 0.76, 0.2); pc = tc; m = max(chev, max(band(q.z, 0.011), band(abs(q.z) - 0.03, 0.006))); }
            else if (uDesign == 8) {
              // Champion: twin gold chevrons and a bright star on a midnight bib.
              float d = starD(vec2(q.x, q.y - 1.29), 0.073);
              float a = max(fwidth(d), 0.0001);
              float stripes = q.y - 1.14 - 0.52 * abs(q.x);
              tc = vec3(1.0, 0.65, 0.05);
              pc = mix(tc, vec3(1.0, 0.96, 0.46), smoothstep(1.17,1.34,q.y));
              m = max(max(band(stripes,0.015), band(stripes+0.046,0.007)),1.0-smoothstep(-a,a,d));
            }
            vec3 fabric = uDesign == 8 && q.y > 1.065 ? vec3(0.015,0.036,0.19) : uTop;
            vec3 c = mix(uSkin, mix(mix(fabric, pc, m * step(0.012, vKit.x)), tc, pipe), inTop);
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
    if (key === 'ink') return new THREE.MeshBasicMaterial({ color: 0x2a1a14 });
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
  const MAT_KEYS = ['skin', 'top', 'shorts', 'sock', 'hair', 'trim', 'eyeWhite', 'iris', 'mouth', 'ink', 'shine', 'trunk', 'outline', 'wrist', 'guards', 'shoes'];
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
    const g = new THREE.Group(); group.add(g); items.push([name, g]);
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


  // ---------------- the body ----------------
  function buildLegs() {
    const rHip = 0.094, rKnee = 0.062, rAnk = 0.039;
    for (const sd of ['L', 'R']) {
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
      if (gear.shoes) {
        for (const p of ft) p.mat = 'shoes';
        piece(ft, ball(0.028, 12, 8), 'trim', [0, -0.018, 0], [0,0,0], [1.45,0.23,4]);
      }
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
      if (gear.wrist) {
        piece(fa, limb([[-0.024,0.044],[-0.028,0.047],[-0.076,0.043],[-0.081,0.039]]), 'wrist');
        piece(fa, new THREE.CylinderGeometry(0.047,0.046,0.009,16), 'trim', [0,-0.041,0]);
      }
      if (gear.guards) {
        piece(fa, limb([[-0.08,0.038],[-0.085,0.042],[-0.127,0.039],[-0.137,0.035]]), 'guards');
        piece(fa, ball(0.034,12,8), 'guards', [-sx * 0.018,-0.165,0], [0,0,0], [0.26,1.4,0.91]);
        piece(fa, new THREE.CylinderGeometry(0.042,0.042,0.01,16), 'trim', [0,-0.102,0]);
      }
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
    }
    piece(hd, ball(0.011, 12, 10), 'skin', [0, -0.024, 0.1035], [0, 0, 0], [1.05, 0.9, 0.85], { outline: false }); // nose
    buildHair(hd);
    // stylised: a bigger head than real life, lifted a little so the neck still shows
    const big = new THREE.Matrix4().makeTranslation(0, 0.004, 0.006).multiply(new THREE.Matrix4().makeScale(HEAD, HEAD, HEAD));
    for (const p of hd) p.g.applyMatrix4(big);
    setPieces('head', hd);
    buildFace(big);
  }
  // ---------------- face: brows, lids and mouths that change with the moment ----------------
  // happy (default smile), focus (in the air / on the apparatus), grin (stuck landing), wince (a fall)
  const FACE = {
    happy: { lid: -0.62, brow: 0.0, by: 0, mouth: 'smile' },
    strain: { lid: -0.08, brow: 0.36, by: -0.006, mouth: 'clench' },
    focus: { lid: -0.22, brow: 0.32, by: -0.005, mouth: 'line' },
    grin: { lid: -0.42, brow: -0.12, by: 0.006, mouth: 'grin' },
    wince: { lid: 1.35, brow: -0.42, by: 0.002, mouth: 'clench' },
    oops: { lid: -0.85, brow: -0.38, by: 0.009, mouth: 'o' },
  };
  let face = null, faceName = 'happy', faceUntil = 0, faceAuto = opts.autoFace !== false, lastRes = null, lidNow = FACE.happy.lid, browNow = FACE.happy.brow, byNow = 0;
  function buildFace(big) {
    const h = holders.head;
    if (face) { h.g.remove(face.g); face.g.traverse(o => o.geometry?.dispose()); }
    const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(big); h.g.add(g);
    const mk = (geo, key, p, r = [0, 0, 0], sc = [1, 1, 1], parent = g) => { const m = new THREE.Mesh(geo, M[key]); m.position.set(...p); m.rotation.set(...r); m.scale.set(...sc); m.userData.key = key; parent.add(m); return m; };
    const F = { g, brows: [], lids: [], lash: [], mouths: {} };
    for (const sx of [-1, 1]) {
      const b = mk(new THREE.CapsuleGeometry(0.0056, 0.026, 3, 6), 'hair', [sx * 0.041, 0.036, 0.1], [0, sx * 0.3, 0], [1, 1, 0.7]); b.userData.sx = sx; F.brows.push(b);
      // eyelid: a skin cap over the eye that rolls down; its pivot carries the eye's shape
      const piv = new THREE.Group(); piv.position.set(sx * 0.04, -0.004, 0.091); piv.rotation.y = sx * 0.25; piv.scale.set(0.0278, 0.0328, 0.0212); g.add(piv);
      const lid = mk(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 'skin', [0, 0, 0], [0, 0, 0], [1, 1, 1], piv); F.lids.push(lid);
      const lash = mk(new THREE.TorusGeometry(0.019, 0.003, 4, 12, Math.PI * 0.7), 'ink', [sx * 0.04, 0.004, 0.1115], [0, sx * 0.25, Math.PI * 1.15], [1, 0.5, 1]); lash.visible = false; F.lash.push(lash);
    }
    F.mouths.smile = mk(new THREE.TorusGeometry(0.021, 0.0046, 6, 16, Math.PI * 0.74), 'mouth', [0, -0.039, 0.1005], [-0.35, 0, Math.PI * 1.13], [1, 0.85, 1]);
    F.mouths.line = mk(new THREE.CapsuleGeometry(0.0038, 0.016, 3, 6), 'mouth', [0, -0.043, 0.1035], [0, 0, Math.PI / 2], [1, 1, 0.8]);
    const grin = new THREE.Group(); g.add(grin); F.mouths.grin = grin;
    mk(new THREE.SphereGeometry(0.021, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 'mouth', [0, -0.033, 0.096], [-0.25, 0, 0], [1.55, 0.95, 0.44], grin);
    mk(new THREE.SphereGeometry(0.019, 12, 6), 'eyeWhite', [0, -0.0365, 0.0985], [-0.25, 0, 0], [1.45, 0.2, 0.46], grin);
    F.mouths.o = mk(new THREE.SphereGeometry(0.012, 12, 8), 'mouth', [0, -0.043, 0.0985], [0, 0, 0], [0.9, 1.15, 0.45]);
    const cl = new THREE.Group(); g.add(cl); F.mouths.clench = cl;
    mk(new THREE.SphereGeometry(0.02, 14, 8), 'mouth', [0, -0.043, 0.097], [0, 0, 0], [1.2, 0.36, 0.4], cl);
    mk(new THREE.SphereGeometry(0.0185, 12, 6), 'eyeWhite', [0, -0.043, 0.0985], [0, 0, 0], [1.15, 0.13, 0.4], cl);
    face = F; showFace(true);
  }
  function showFace(snap) {
    if (!face) return;
    const f = FACE[faceName] || FACE.happy;
    for (const k in face.mouths) face.mouths[k].visible = k === f.mouth;
    if (snap) { lidNow = f.lid; browNow = f.brow; byNow = f.by; }
    lidNow += (f.lid - lidNow) * 0.3; browNow += (f.brow - browNow) * 0.3; byNow += (f.by - byNow) * 0.3;
    for (const l of face.lids) l.rotation.x = lidNow;
    for (const l of face.lash) l.visible = lidNow > 1.0;
    for (const b of face.brows) { const sx = b.userData.sx; b.rotation.z = Math.PI / 2 + sx * browNow; b.position.y = 0.036 + byNow; }
  }
  const BUSY = /^(air|flight|run|hurdle|punch|push|block|kick|swing|giant|hold|press|circle|support|hang|lift|wheel|roll|bounce|rise|lower|set)$/;
  function autoFace() {
    const st = gymnast.st; if (!st) return;
    const now = performance.now();
    if (st.lastResult && st.lastResult !== lastRes) {
      lastRes = st.lastResult;
      if (lastRes.landing === 'stuck' && !(lastRes.ded > 0.05)) { faceName = 'grin'; faceUntil = now + 2600; }
      else if (lastRes.landing !== 'fall' && lastRes.ded > 0.05) { faceName = 'oops'; faceUntil = now + 1300; fxSweat(1.3); }
    }
    if (st.ragdoll || st.phase === 'fall' || st.phase === 'getup') { faceName = 'wince'; faceUntil = now + 900; return; }
    if (Math.abs(st.wobble || 0) > 0.45 || st.stumble) { faceName = 'oops'; faceUntil = now + 500; return; }
    if (now < faceUntil) return;
    faceName = BUSY.test(st.phase || '') ? 'focus' : 'happy';
  }
  // setFace(name): fixed face (turns automatic faces off); setFace(name, s): for s seconds; setFace('auto'): automatic again
  function setFace(name, seconds = 0, snap = false) { if (name === 'auto') { faceAuto = true; faceUntil = 0; return; } if (!FACE[name]) return; faceName = name; faceUntil = seconds ? performance.now() + seconds * 1000 : (faceAuto ? 0 : Infinity); if (!seconds) faceAuto = false; showFace(snap); }

  // ---------------- chalk: a puff of white dust from the hands ----------------
  const CH = 40, chPos = new Float32Array(CH * 3), chVel = new Float32Array(CH * 3), chAge = new Float32Array(CH).fill(9);
  const chGeo = new THREE.BufferGeometry(); chGeo.setAttribute('position', new THREE.BufferAttribute(chPos, 3));
  const chalk = new THREE.Points(chGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.035, transparent: true, opacity: 0.8, depthWrite: false }));
  chalk.frustumCulled = false; chalk.visible = false; group.add(chalk);
  let chalkColor = opts.gear?.arcadeChalk || 0xffffff;
  let chT = 0, chLast = 0;
  const hand = (sd, out) => { const b = P['farm' + sd].body, t = b.translation(), q = b.rotation(); out.set(0, -0.19, 0).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)); out.x += t.x; out.y += t.y; out.z += t.z; return out; };
  function puff(spot = 'hands', amount = 1) {
    const feet = spot === 'feet';
    const a = feet ? P.footL.body.translation() : hand('L', new V3());
    const b = feet ? P.footR.body.translation() : hand('R', new V3());
    chalk.material.size = 0.035 * amount;
    const spread = feet ? 2.8 * amount : 0.9 * amount;
    for (let i = 0; i < CH; i++) {
      const h = spot === 'L' ? a : spot === 'R' ? b : (i % 2 ? a : b), r = () => Math.random() - 0.5;
      chPos[i * 3] = h.x + r() * 0.06; chPos[i * 3 + 1] = h.y + r() * 0.06; chPos[i * 3 + 2] = h.z + r() * 0.06;
      chVel[i * 3] = r() * spread; chVel[i * 3 + 1] = 0.15 + Math.random() * (feet ? 0.2 : 0.5); chVel[i * 3 + 2] = r() * spread; chAge[i] = 0;
    }
    chalk.visible = true; chT = 0; chLast = performance.now(); chalk.material.color.set(chalkColor);
  }
  function chalkStep() {
    if (!chalk.visible) return;
    const now = performance.now(), dt = Math.min(0.05, (now - chLast) / 1000); chLast = now; chT += dt;
    for (let i = 0; i < CH; i++) { chAge[i] += dt; const d = Math.exp(-2.5 * dt); chVel[i * 3] *= d; chVel[i * 3 + 1] = chVel[i * 3 + 1] * d - 0.15 * dt; chVel[i * 3 + 2] *= d; for (let k = 0; k < 3; k++) chPos[i * 3 + k] += chVel[i * 3 + k] * dt; }
    chalk.material.opacity = 0.8 * Math.max(0, 1 - chT / 1.4); chGeo.attributes.position.needsUpdate = true;
    if (chT > 1.4) chalk.visible = false;
  }
  function buildHair(hd) {
    const cap = (r, tilt, theta = 0.52, sy = 1.04) => piece(hd, new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI * theta), 'hair', [0, 0.012, -0.006], [-tilt, 0, 0], [0.96, sy, 1.03]);
    const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    if (hairStyle === 'buzz') { cap(0.1235, 0.42, 0.5, 1.0); return; }
    if (hairStyle === 'crest') {
      cap(0.1235,0.42,0.5,1);
      for (let i=-4;i<=4;i++) {
        const a=i*.31;
        piece(hd,ball(.045,12,8),'hair',[0,.012+.108*Math.cos(a),.108*Math.sin(a)-.009], [a,0,0],[.72,1.2,.75]);
      }
      return;
    }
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
    geo.setAttribute('rp', new THREE.BufferAttribute(new Float32Array(rest.flatMap(r => [r.x, r.y, r.z])), 3));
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

  let trunk = null, trunkMesh = null, trunkLine = null;
  if (opts.style === 'blocks') buildBlocks(); else buildSmooth();

  // ---------------- why it went wrong: an OOF burst, dizzy stars and dust on a fall; sweat and a "!" on a wobble ----------------
  const fx = (() => {
    const cache = (globalThis.__gvFxTex ||= {});
    const tex = (key, draw, n = 128) => cache[key] || (cache[key] = (() => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })());
    const starPath = (g, cx, cy, R, r, k = 5) => { g.beginPath(); for (let i = 0; i < k * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / k, rr = i % 2 ? r : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); };
    const T = {
      oof: () => tex('oof', (g, n) => { starPath(g, n / 2, n / 2, n * 0.48, n * 0.3, 11); g.fillStyle = '#ffd23f'; g.fill(); g.lineWidth = n * 0.03; g.strokeStyle = '#e63946'; g.stroke();
        g.font = `900 ${n * 0.24}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = n * 0.05; g.strokeStyle = '#2a1030'; g.strokeText('OOF!', n / 2, n * 0.53); g.fillStyle = '#fff'; g.fillText('OOF!', n / 2, n * 0.53); }, 256),
      star: () => tex('star', (g, n) => { starPath(g, n / 2, n / 2, n * 0.46, n * 0.2); g.fillStyle = '#ffe14d'; g.fill(); g.lineWidth = n * 0.06; g.strokeStyle = '#d99a00'; g.stroke(); }, 64),
      sweat: () => tex('sweat', (g, n) => { g.beginPath(); g.moveTo(n * 0.5, n * 0.08); g.bezierCurveTo(n * 0.9, n * 0.55, n * 0.82, n * 0.92, n * 0.5, n * 0.92); g.bezierCurveTo(n * 0.18, n * 0.92, n * 0.1, n * 0.55, n * 0.5, n * 0.08); g.fillStyle = '#7fd3ff'; g.fill(); g.lineWidth = n * 0.06; g.strokeStyle = '#1a6fb0'; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(n * 0.42, n * 0.62, n * 0.07, n * 0.12, 0.3, 0, 7); g.fill(); }, 64),
      bang: () => tex('bang', (g, n) => { g.beginPath(); g.arc(n / 2, n / 2, n * 0.44, 0, 7); g.fillStyle = '#ff4757'; g.fill(); g.lineWidth = n * 0.06; g.strokeStyle = '#fff'; g.stroke(); g.font = `900 ${n * 0.62}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('!', n / 2, n * 0.55); }, 64),
    };
    const g = new THREE.Group(); group.add(g);
    const spr = (t, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t(), depthTest: false, transparent: true })); m.scale.setScalar(s); m.renderOrder = 10; m.visible = false; g.add(m); return m; };
    const oof = spr(T.oof, 0.6), stars = [0, 1, 2].map(() => spr(T.star, 0.12)), sweat = spr(T.sweat, 0.11), bang = spr(T.bang, 0.2);
    return { g, oof, stars, sweat, bang, oofT: -1, starsUntil: 0, sweatUntil: 0, wasRag: false, last: 0 };
  })();
  function fxSweat(s) { fx.sweatUntil = performance.now() + s * 1000; }
  function fxStep() {
    const st = gymnast.st, now = performance.now(), dt = Math.min(0.05, (now - (fx.last || now)) / 1000); fx.last = now;
    const hp = P.head.body.translation();
    const rag = !!(st && st.ragdoll);
    if (rag && !fx.wasRag) {      // the moment he goes over
      fx.oofT = 0; fx.starsUntil = now + 3200;
      const pp = P.pelvis.body.translation();
      for (let i = 0; i < CH; i++) { const r = () => Math.random() - 0.5; chPos[i * 3] = pp.x + r() * 0.3; chPos[i * 3 + 1] = 0.05; chPos[i * 3 + 2] = pp.z + r() * 0.3; chVel[i * 3] = r() * 2.2; chVel[i * 3 + 1] = 0.3 + Math.random() * 0.6; chVel[i * 3 + 2] = r() * 2.2; }
      chalk.visible = true; chT = 0; chLast = now; chalk.material.size = 0.035; chalk.material.color.set(0xe8e2d4);
    }
    fx.wasRag = rag;
    if (fx.oofT >= 0) {
      fx.oofT += dt; const t = fx.oofT, pop = t < 0.15 ? t / 0.15 * 1.25 : t < 0.3 ? 1.25 - (t - 0.15) / 0.15 * 0.25 : 1;
      fx.oof.visible = t < 1.3; fx.oof.position.set(hp.x, hp.y + 0.45 + t * 0.25, hp.z); fx.oof.scale.setScalar(0.6 * pop); fx.oof.material.opacity = t < 1.0 ? 1 : Math.max(0, 1 - (t - 1.0) / 0.3);
      if (t >= 1.3) fx.oofT = -1;
    }
    const dizzy = now < fx.starsUntil && !(st && /^(air|flight|run)$/.test(st.phase || ''));
    fx.stars.forEach((s, i) => { s.visible = dizzy; if (dizzy) { const a = now / 260 + i * Math.PI * 2 / 3; s.position.set(hp.x + Math.cos(a) * 0.17, hp.y + 0.17 + Math.sin(a * 2) * 0.015, hp.z + Math.sin(a) * 0.17); } });
    // st.stumble (physics: windmill / stumble steps after a bad landing) reads like a big wobble
    const w = Math.max(Math.abs((st && st.wobble) || 0), st && st.stumble ? 0.8 : 0);
    fx.sweat.visible = !rag && (w > 0.45 || now < fx.sweatUntil);
    if (fx.sweat.visible) { const b = (now / 400) % 1; fx.sweat.position.set(hp.x + 0.13, hp.y + 0.1 - b * 0.06, hp.z + 0.04); fx.sweat.material.opacity = 1 - b * 0.6; }
    fx.bang.visible = !rag && w > 0.75; if (fx.bang.visible) { fx.bang.position.set(hp.x, hp.y + 0.33, hp.z); fx.bang.scale.setScalar(0.2 * (1 + 0.15 * Math.sin(now / 60))); }
  }

  // A restart replaces the physics world, but the skeleton and materials are unchanged.
  function bind(next) {
    gymnast = next;
    P = next.parts;
    lastPhase = null; lastRes = null;
    setFace('happy', 0, true);
    setFace('auto');
    chAge.fill(9);
    chalk.visible = false;
    fx.oof.visible = false;
    fx.oofT = -1;
    fx.wasRag = false;
    fx.starsUntil = fx.sweatUntil = 0;
    update();
  }

  // ---------------- API ----------------
  // The body transforms are copied afresh each frame. Keep secondary motion
  // local to the mesh so contacts, balance and recorded poses stay untouched.
  let lastPhase, phaseStart;
  // A flared arm rotates as a chain around the shoulder, including the hand.
  const pivot = new V3(), axis = new V3();
  function presentArm(side, angle) {
    const upper = holders['uarm' + side].g, fore = holders['farm' + side].g;
    pivot.set(0, 0.12, 0).applyQuaternion(upper.quaternion).add(upper.position);
    axis.set(0, 0, 1).applyQuaternion(upper.quaternion);
    tmpQ.setFromAxisAngle(axis, side === 'L' ? angle : -angle);
    for (const arm of [upper, fore]) {
      arm.position.sub(pivot).applyQuaternion(tmpQ).add(pivot);
      arm.quaternion.premultiply(tmpQ);
    }
  }
  // The physics controller starts preparing the ankles early so it can stand
  // safely. Keep the visible toe line through the flight, unwinding above the
  // mat. Vault's landing deck sits higher than the other contact surfaces.
  function pointToes(app) {
    const deck = app === 'vault' ? 0.3 : 0;
    for (const side of ['L', 'R']) {
      const foot = holders['foot' + side].g;
      const clear = THREE.MathUtils.smoothstep(foot.position.y - deck, 0.24, 0.98);
      if (!clear) continue;
      tmpQ.copy(holders['shin' + side].g.quaternion).invert().multiply(foot.quaternion);
      const pitch = 2 * Math.atan2(tmpQ.x * Math.sign(tmpQ.w), Math.abs(tmpQ.w));
      const turn = Math.min(1.1, Math.max(0, 1.29 - pitch)) * clear;
      foot.translateY(0.045).translateZ(-0.05).rotateX(turn).translateZ(0.05).translateY(-0.045);
    }
  }
  function accents(app, impact) {
    const {phase, t, skill, pose, wobble, ragdoll} = gymnast.st;
    if (lastPhase !== phase || t < phaseStart) { lastPhase = phase; phaseStart = t; }
    if (ragdoll) return;
    const age = t - phaseStart;
    const head = holders.head.g;
    const pulse = (duration) => Math.sin(Math.PI * Math.min(1, age / duration));
    if (phase === 'set' && app === 'floor') {
      head.rotateX(0.14 * pulse(0.26));
      if (pose === 'crouch') for (const side of ['L','R']) {
        const arm = holders['farm' + side].g;
        arm.translateY(0.14).rotateX(-0.22 * pulse(0.26)).translateY(-0.14);
      }
    }
    if (phase === 'air' || phase === 'giant' || phase === 'swing' || phase === 'hold' || phase === 'circle') pointToes(app);
    if (phase === 'air' && pose === 'prep') head.rotateX(0.1);
    // A controlled lift of the chin and opening of the shoulders on a stick.
    // Let the arm sweep flow into the controller's existing return to rest.
    if (phase === 'recover' && gymnast.st.lastResult?.landing === 'stuck') {
      const lift = pulse(0.54);
      head.translateY(-0.14).rotateX(-0.12 * lift).translateY(0.14);
      for (const side of ['L','R']) presentArm(side, 0.24 * lift);
    }
    if (phase === 'land') {
      const load = Math.min(1, (impact || 3) / 6);
      head.rotateX(load * Math.sin(age * 21) * Math.exp(-age * 6) * 0.36);
      for (const side of ['L','R']) {
        presentArm(side, 0.19 * load * pulse(0.43));
        if (pose !== 'land') continue;
        holders['farm' + side].g.translateY(0.14).rotateX(-0.23 * load * pulse(0.32)).translateY(-0.14);
      }
    }
    if (phase !== 'hold' || (app !== 'rings' && app !== 'pbars')) return;
    const rings = app === 'rings', wob = Math.min(1, Math.abs(wobble || 0));
    const settle = Math.exp(-age * 4) * Math.sin(age * 15);
    const strain = rings ? (0.014 + wob * 0.035) : 0.008;
    head.rotateX(0.13 * settle - (skill === 'pbHandstand' ? 0.09 : 0) * Math.min(1, age * 4));
    for (const side of ['L','R']) {
      const tremor = strain * Math.sin(t * 43 + (side === 'L' ? 0 : 1.8));
      const angle = 0.09 * settle + tremor;
      // Pivot at the fixed shoulder and wrist. Both segments meet at the elbow.
      holders['uarm' + side].g.translateY(0.12).rotateX(angle).translateY(-0.12);
      holders['farm' + side].g.translateY(-0.19).rotateX(-angle * 0.79).translateY(0.19);
    }
  }
  function update(app, impact) {
    for (const [name, g] of items) { const b = P[name].body, t = b.translation(), q = b.rotation(); g.position.set(t.x, t.y, t.z); g.quaternion.set(q.x, q.y, q.z, q.w); }
    if (app && opts.style !== 'blocks') accents(app, impact);
    if (trunk) trunk();
    if (faceAuto) autoFace();
    showFace();
    chalkStep();
    if (opts.fx !== false && opts.style !== 'blocks') fxStep();
  }
  function relink() {
    for (const n in holders) { const h = holders[n]; h.mesh.material = h.mesh.userData.matKeys.map(k => M[k]); h.line.material = M.outline; h.line.visible = look !== 'arena'; }
    if (face) face.g.traverse(o => { if (o.isMesh) o.material = M[o.userData.key]; });
    if (trunkMesh) { trunkMesh.material = M.trunk; trunkLine.material = M.outline; trunkLine.visible = look !== 'arena'; }
  }
  function setColors(c) {
    readColors(c);
    if (c.eyes != null && M.iris) M.iris.color.copy(C.eyes);
    for (const k of ['skin', 'top', 'shorts', 'sock', 'hair', 'trim']) if (M[k]) { if (M[k].color !== C[k]) M[k].color.copy(C[k]); if (look === 'neon') M[k].emissive.copy(C[k]); }
  }
  function setGear(data) {
    chalkColor = data?.arcadeChalk || 0xffffff;
    const next = gearColors(data);
    if (opts.style === 'blocks' || JSON.stringify(next) === JSON.stringify(gear)) return;
    const old = gear;
    gear = next;
    readColors(next);
    for (const k in next) if (look === 'neon') M[k].emissive.copy(C[k]);
    if (!!old.wrist !== !!gear.wrist || !!old.guards !== !!gear.guards) buildArms();
    if (!!old.shoes !== !!gear.shoes) buildLegs();
  }
  function setDesign(d) { const i = DESIGNS.indexOf(d); if (i < 0) return; design = i; trunkU.uDesign.value = i; }
  function setLook(l) { if (!RIM[l] || l === look) return; look = l; buildMaterials(); relink(); api.look = look; }
  function rebuild() { if (opts.style === 'blocks') return; buildLegs(); buildHead(); for (const n in holders) holders[n].g.updateMatrixWorld(); update(); }
  function setHair(s) { if (!s || s === hairStyle) return; hairStyle = s; if (opts.style !== 'blocks') { buildHead(); update(); } }
  function setLegwear(w) { if (!w || w === legwear) return; legwear = w; if (opts.style !== 'blocks') { buildLegs(); update(); } }
  update();
  const api = { group, bind, update, setColors, setLook, setHair, setLegwear, setGear, setFace, setDesign, puff, materials: M, look, rebuild, DESIGNS };
  return api;
}
