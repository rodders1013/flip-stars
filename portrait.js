// Gymnast pictures for the menus (gymnast look thread). Uses the same 3D body as the game (gymnast-view.js),
// posed with poseFK from gymnast.js, so no physics engine is needed in the menus.
//   const GP = createPortraits(THREE, { createGymnastView, poseFK });
//   img.src = GP.picture(kit, { pose: 'victory', look: 'arena', frame: 'full'|'face', w, h });   // data URL, cached
//   GP.live(el, kit, { look, anim: 'idle'|'turn'|'skill', skill })  // one live canvas, moved between screens
//   GP.stopLive()
// kit: { skin, top, shorts, hair, hs }  (CSS colours or numbers; hs = hair style)
export function createPortraits(THREE, { createGymnastView, poseFK }) {
  // ---------- a pose-driven stand-in for the physics gymnast ----------
  const NAMES = ['pelvis', 'chest', 'head', 'slL', 'slR', 'uarmL', 'uarmR', 'farmL', 'farmR', 'hlL', 'hlR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];
  function makeStub() {
    const rest = poseFK('stand'), parts = {}, list = [];
    for (const n of NAMES) {
      const s = { t: { x: 0, y: 0, z: 0 }, q: { x: 0, y: 0, z: 0, w: 1 } };
      const p = { name: n, center: rest[n].p.slice(), collider: !/^(sl|hl)/.test(n), body: { translation: () => s.t, rotation: () => s.q }, s };
      parts[n] = p; list.push(p);
    }
    const set = pose => { if (typeof pose === 'string' && POSE[pose]) pose = POSE[pose]; const f = poseFK(pose); for (const n of NAMES) { const p = parts[n].s, r = f[n]; p.t.x = r.p[0]; p.t.y = r.p[1]; p.t.z = r.p[2]; Object.assign(p.q, r.q); } return f; };
    return { parts, list, set };
  }
  // ---------- poses (same joint names and signs as gymnast.js POSES) ----------
  const POSE = {
    stand: { sh: -0.06, ab: 0.12, el: -0.22, kn: 0.04, neck: -0.04 },
    victory: { neck: -0.18, sh: -2.62, ab: 0.62, el: -0.12, kn: 0.03, spine: -0.06 },
    proud: { neck: -0.06, sh: -0.12, ab: 0.3, el: -0.42, spine: -0.03, hab: 0.07, kn: 0.03 },
    flex: { neck: -0.1, shL: -0.3, abL: 1.45, elL: -1.9, shR: -0.25, abR: 1.45, elR: -1.9, hab: 0.06 },
    wave: { neck: -0.1, shL: -0.25, abL: 2.6, elL: -0.7, shR: -0.06, abR: 0.14, elR: -0.2, kn: 0.03 },
    salute: { neck: -0.12, sh: -2.72, ab: 0.42, el: -0.14, kn: 0.04 },
    salute1: { neck: -0.2, spine: -0.1, shL: -2.85, abL: 0.35, elL: -0.08, shR: -0.08, abR: 0.18, elR: -0.25, kn: 0.03 },
    clapA: { neck: 0.1, spine: 0.05, sh: -1.05, ab: -0.12, el: -1.15, kn: 0.05 },
    clapB: { neck: 0.1, spine: 0.05, sh: -1.0, ab: 0.28, el: -1.25, kn: 0.05 },
    ready: { sh: -3.0, kn: 0.04 },
    star: { sh: -2.6, ab: 0.7, hab: 0.55, an: 1.2 },
    crouch: { spine: 0.25, neck: 0.1, sh: 0.75, el: -0.15, hip: -1.0, kn: 1.35, an: -0.45 },
    ball: { spine: 0.75, neck: 0.7, sh: -1.5, el: -0.5, hip: -2.3, kn: 2.4, an: 0.2 },
    pike: { spine: 0.55, neck: 0.25, sh: -1.25, hip: -2.45, an: 1.2 },
    layout: { spine: -0.1, neck: -0.05, sh: -0.25, hip: 0.05, an: 1.2 },
    twist: { spine: -0.03, sh: -0.75, el: -2.3, ab: -0.15, hip: 0.03, an: 1.2 },
    straddle: { spine: 0.45, neck: 0.1, sh: -1.5, ab: 0.35, hip: -1.75, hab: 0.85, an: 1.2 },
    land: { spine: 0.2, sh: -1.3, ab: 0.32, el: -0.38, hip: -0.7, kn: 1.0, an: -0.36 },
    stick: { neck: -0.1, sh: -2.5, ab: 0.75, el: -0.12, hip: -0.12, kn: 0.15, an: -0.05 },
    handstand: { neck: -0.25, sh: -3.08, an: 1.2 },
    hang: { neck: -0.1, sh: -3.05, an: 1.2 },
    cross: { sh: -0.1, ab: 1.55, el: 0, an: 1.1, neck: -0.05 },
    lsit: { sh: 0.05, ab: 0.08, el: 0, hip: -1.57, an: 1.1, neck: 0.05 },
    planche: { sh: -0.9, ab: 0.1, el: 0, an: 1.2, neck: -0.4, spine: -0.05 },
    scale: { neck: -0.55, spine: -0.12, sh: -0.2, ab: 1.45, hipL: -1.3, hipR: 0.25, anL: 0, anR: 0.7 },
    split: { sh: -2.6, ab: 0.4, hipL: -1.55, hipR: 1.0, anL: 1.1, anR: 1.1, kn: 0 },
  };
  const JN = ['spine', 'neck', 'shL', 'shR', 'abL', 'abR', 'elL', 'elR', 'hipL', 'hipR', 'habL', 'habR', 'knL', 'knR', 'anL', 'anR'];
  const expand = p => { if (typeof p === 'string') p = POSE[p] || POSE.stand; const o = {}; for (const n of JN) o[n] = p[n] ?? p[n.replace(/[LR]$/, '')] ?? 0; return o; };
  const mix = (a, b, t) => { const o = {}; for (const n of JN) o[n] = a[n] + (b[n] - a[n]) * t; return o; };
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  const hex = c => typeof c === 'number' ? c : new THREE.Color(c).getHex();

  // ---------- scene per look ----------
  function makeScene() {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x404060, 1), key = new THREE.DirectionalLight(0xffffff, 2.5), fill = new THREE.DirectionalLight(0xffffff, 0.6), rim = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(2.2, 3.2, 3.4); key.castShadow = true; key.shadow.mapSize.set(512, 512); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01; Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.5, far: 10 }); fill.position.set(-3, 1.2, 2); rim.position.set(-1.5, 2.5, -3);
    scene.add(hemi, key, fill, rim, key.target);
    // soft contact shadow
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.002; scene.add(blob);
    const stub = makeStub(); stub.set('stand');
    const root = new THREE.Group(); scene.add(root);
    const view = createGymnastView(THREE, stub, { selfShadow: true });
    root.add(view.group);
    const S = { scene, cam, hemi, key, fill, rim, blob, stub, root, view, look: null, kitKey: '' };
    return S;
  }
  const LIGHT = {
    arena: { hemi: [0xdfe8ff, 0x3a3550, 0.9], key: [0xfff1e0, 2.6], fill: [0xb8c8ff, 0.7], rim: [0x9fc0ff, 2.2] },
    comic: { hemi: [0xffffff, 0x8aa0d0, 1.5], key: [0xffffff, 2.2], fill: [0xffffff, 0.4], rim: [0xffffff, 0.6] },
    neon: { hemi: [0x9a8cff, 0x140630, 0.8], key: [0xffffff, 1.4], fill: [0xff3df2, 0.5], rim: [0x29f3ff, 3.0] },
  };
  function withGear(kit) {
    let gear;
    try { gear = JSON.parse(localStorage.getItem('gymui-journey'))?.equipped; } catch {}
    return { ...kit, gear: kit.gear || gear };
  }
  function dress(S, kit, look) {
    const k = JSON.stringify([kit.skin, kit.top, kit.shorts, kit.hair, kit.hs, kit.design, kit.gear, look]);
    if (k === S.kitKey) return; S.kitKey = k;
    S.view.setLook?.(look); S.view.setGear?.(kit.gear);
    const neon = look === 'neon';
    S.view.setColors({ skin: hex(kit.skin), top: neon ? 0xff2bd6 : hex(kit.top), shorts: neon ? 0x2b1a8a : hex(kit.shorts), hair: hex(kit.hair), sock: neon ? 0x29f3ff : 0xf4f4f4 });
    S.view.setHair?.(kit.hs || 'short'); S.view.setDesign?.(kit.design || 'classic');
    const L = LIGHT[look];
    S.hemi.color.set(L.hemi[0]); S.hemi.groundColor.set(L.hemi[1]); S.hemi.intensity = L.hemi[2];
    for (const n of ['key', 'fill', 'rim']) { S[n].color.set(L[n][0]); S[n].intensity = L[n][1]; }
    S.blob.material.opacity = neon ? 0.5 : 1;
  }
  // frame the camera on the posed body: 'full' (head to feet) or 'face'
  const box = new THREE.Box3(), v = new THREE.Vector3();
  function frame(S, kind, aspect, yaw = 0.32, pad = 1.08) {
    box.makeEmpty();
    S.root.updateMatrixWorld(true);
    for (const n of NAMES) { const p = S.stub.parts[n].s.t; v.set(p.x, p.y, p.z).applyMatrix4(S.root.matrixWorld); box.expandByPoint(v); }
    box.min.y = Math.min(box.min.y, 0); box.expandByScalar(kind === 'face' ? 0 : 0.14);
    let cx, cy, cz, hgt, wid;
    if (kind === 'torso') {
      const c = S.stub.parts.chest.s.t; v.set(c.x, c.y, c.z).applyMatrix4(S.root.matrixWorld);
      cx = v.x; cy = v.y - 0.02; cz = v.z; hgt = 0.62; wid = 0.6;
    } else if (kind === 'face') {
      const h = S.stub.parts.head.s.t; v.set(h.x, h.y, h.z).applyMatrix4(S.root.matrixWorld);
      cx = v.x; cy = v.y - 0.02; cz = v.z; hgt = 0.36; wid = 0.36;
    } else { cx = (box.min.x + box.max.x) / 2; cy = (box.min.y + box.max.y) / 2; cz = (box.min.z + box.max.z) / 2; hgt = box.max.y - box.min.y; wid = Math.max(box.max.x - box.min.x, box.max.z - box.min.z); }
    const fov = S.cam.fov * Math.PI / 180, need = Math.max(hgt, wid / aspect) * pad;
    const d = need / 2 / Math.tan(fov / 2) + 0.2;
    const tilt = kind === 'full' ? 0.08 : 0.02;
    S.cam.aspect = aspect; S.cam.position.set(cx + Math.sin(yaw) * d, cy + d * tilt, cz + Math.cos(yaw) * d); S.cam.lookAt(cx, cy, cz); S.cam.updateProjectionMatrix();
    S.key.position.set(cx + 2.2, cy + 3.2, cz + 3.4); S.key.target.position.set(cx, cy, cz);
  }

  // ---------- still pictures ----------
  let still = null; const cache = new Map();
  function stillR() {
    if (still) return still;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.setClearColor(0x000000, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    return (still = { r, S: makeScene() });
  }
  function picture(kit, o = {}) {
    kit = withGear(kit);
    const look = o.look || 'arena', w = o.w || 300, h = o.h || 420, pose = o.pose || 'victory', fr = o.frame || 'full';
    const key = JSON.stringify([kit.skin, kit.top, kit.shorts, kit.hair, kit.hs, kit.design, kit.gear, look, w, h, pose, fr, o.yaw, o.face]);
    if (cache.has(key)) return cache.get(key);
    try {
      const { r, S } = stillR();
      dress(S, kit, look);
      S.root.rotation.set(0, 0, 0); S.root.position.set(0, 0, 0);
      S.stub.set(typeof pose === 'string' ? (POSE[pose] || pose) : pose); S.view.update();
      S.blob.visible = fr === 'full'; S.view.setFace?.(o.face || 'happy', 0, true);
      frame(S, fr, w / h, o.yaw ?? (fr === 'face' ? 0.18 : 0.32));
      if (r.domElement.width !== w || r.domElement.height !== h) r.setSize(w, h, false);
      r.render(S.scene, S.cam);
      const url = r.domElement.toDataURL('image/png');
      if (cache.size > 60) cache.delete(cache.keys().next().value);
      cache.set(key, url); return url;
    } catch (e) { console.warn('portrait', e); return ''; }
  }

  // ---------- one live canvas, moved to whichever screen needs it ----------
  let L = null;
  function liveR() {
    if (L) return L;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.setClearColor(0x000000, 0);
    r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const c = r.domElement; c.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y';
    L = { r, S: makeScene(), el: null, opts: {}, t0: 0, raf: 0, yaw: 0.3, drag: null, spinV: 0 };
    c.addEventListener('pointerdown', e => { L.drag = { x: e.clientX, yaw: L.yaw }; L.spinV = 0; });
    addEventListener('pointermove', e => { if (L.drag) { const ny = L.drag.yaw + (e.clientX - L.drag.x) * 0.012; L.spinV = ny - L.yaw; L.yaw = ny; } });
    addEventListener('pointerup', () => { L.drag = null; });
    return L;
  }
  function live(el, kit, o = {}) {
    const R = liveR();
    for (const n of [...el.children]) if (n !== R.r.domElement) n.remove();   // the old drawing, if any
    if (R.r.domElement.parentNode !== el) el.appendChild(R.r.domElement);
    if (R.el !== el) { R.el = el; R.clock = 0; R.yaw = o.yaw ?? 0.3; R.target = null; }
    R.kit = withGear(kit); R.opts = o;
    if (o.anim === 'skill' && o.skill.id) {
      import('./preview-clips.js').then(({ default: clips }) => {
        if (R.opts !== o) return;
        o.skill.clip = decodeClip(clips[o.skill.id]);
        R.clock = 0;
      }).catch(() => {
        if (R.opts === o && R.el === el) {
          stopLive();
          el.textContent = 'Preview unavailable. Try again.';
        }
      });
    }
    dress(R.S, R.kit, o.look || 'arena');
    R.last = 0;
    if (o.restart) R.clock = 0;
    if (!R.raf) R.raf = requestAnimationFrame(tick);
  }
  function stopLive() { if (L) { cancelAnimationFrame(L.raf); L.raf = 0; if (L.el && L.r.domElement.parentNode === L.el) L.el.removeChild(L.r.domElement); L.el = null; } }
  function tick(now) {
    const R = L; R.raf = 0;
    if (!R.el || !R.el.isConnected || !R.el.offsetParent) { stopLive(); return; }
    R.raf = requestAnimationFrame(tick);
    // Keep the lobby animation light. Dragging and move previews stay full rate.
    if (R.opts.anim === 'idle' && !R.drag && Math.abs(R.spinV) < 0.0001 && R.target == null && now - R.last < 32) return;
    const w = R.el.clientWidth, h = R.el.clientHeight; if (w < 4 || h < 4) return;
    const cs = R.r.getSize(R.size ||= new THREE.Vector2()); if (cs.x !== w || cs.y !== h) R.r.setSize(w, h, false);
    const S = R.S, o = R.opts, dtr = Math.min(0.1, (now - (R.last || now)) / 1000); R.last = now;
    R.clock = (R.clock || 0) + dtr * (R.el.classList.contains('slow') ? 0.3 : 1);
    if (o.restart) { R.clock = 0; o.restart = false; }
    const t = R.clock;
    if (R.target != null && !R.drag) { R.turnT = Math.min(1, R.turnT + dtr / 0.8); R.yaw = R.turnFrom + (R.target - R.turnFrom) * ease(R.turnT); if (R.turnT >= 1) R.target = null; }
    if (!R.drag) { R.yaw += R.spinV; R.spinV *= 0.92; if (o.anim === 'turn' && Math.abs(R.spinV) < 0.001) R.yaw += 0.004; }
    S.root.rotation.set(0, 0, 0); S.root.position.set(0, 0, 0);
    let base = 'victory';
    if (S.activeProp) S.activeProp.visible = false;
    if (S.rings) S.rings.visible = false;
    if (o.anim === 'skill' && !o.skill.id) {
      animSkill(S, o.skill, t);
      S.blob.visible = true;
      S.blob.position.set(S.root.position.x, 0.002, 0);
      fixedFrame(S, w / h, R.yaw + (o.skill.__shape?.hold ? 1.0 : 0));
    }
    else if (o.anim === 'skill' && o.skill.clip) replay(S, o.skill, t, w / h, R.yaw);
    else {
      S.blob.visible = true; S.blob.position.set(0, 0.002, 0);
      // idle: breathe, sway, and every few seconds a wave or a flex
      base = o.pose || (o.anim === 'turn' ? 'proud' : 'victory');
      S.stub.set(base); frame(S, 'full', w / h, R.yaw, o.pad || 1.06);   // frame on the still pose so gestures don't move the camera
      // every 8 s a gesture: wave, chalk up (claps and a puff of chalk), flex, salute
      const b = Math.sin(t * 2.1), cyc = t % 8, alt = (o.gestures || ['wave', 'chalk', 'flex', 'salute1'])[Math.floor(t / 8) % (o.gestures || [0, 0, 0, 0]).length];
      let p = expand(base);
      const gest = cyc > 4 && cyc < 7.4 ? ease((cyc - 4) / 0.5) * (1 - ease((cyc - 6.9) / 0.5)) : 0;
      if (gest > 0 && !o.still) {
        let g;
        if (alt === 'chalk') { const k = Math.floor((cyc - 4.4) / 0.2); g = mix(expand('clapB'), expand('clapA'), k >= 0 && k < 6 && k % 2 === 0 ? 1 : 0.15); if (k === 7 && R.puffAt !== Math.floor(t / 8)) { R.puffAt = Math.floor(t / 8); S.view.puff?.(); } }
        else { g = expand(alt); if (alt === 'wave') g.elL += Math.sin(t * 9) * 0.35 * gest; }
        p = mix(p, g, gest);
      }
      S.view.setFace?.(alt === 'flex' && gest > 0.5 ? 'grin' : 'happy');
      p.spine += b * 0.025; p.neck += Math.sin(t * 0.9) * 0.05; p.shL += b * 0.03; p.shR += b * 0.03;
      p.knL += 0.03 + Math.max(0, Math.sin(t * 1.05)) * 0.05; p.knR += 0.03 + Math.max(0, -Math.sin(t * 1.05)) * 0.05;
      S.stub.set(p);
      S.root.position.y = -footLift(S);
    }
    S.view.update();
    R.r.render(S.scene, S.cam);
  }
  function fixedFrame(S, aspect, yaw) {
    const need = Math.max(2.7, 2.1 / aspect), d = need / 2 / Math.tan(S.cam.fov * Math.PI / 360), a = 0.45 + (yaw - 0.3);
    S.cam.aspect = aspect; S.cam.position.set(d * Math.cos(a), 1.32 + d * 0.04, d * Math.sin(a));
    S.cam.lookAt(0, 1.32, 0); S.cam.updateProjectionMatrix();
  }

  // Bonus moves outside the Trick Book library still use a keyframed demonstration.
  function skillShape(sk) {
    const n = (sk.name || '').toLowerCase();
    if (/cross|maltese|planche|l-sit|lever|press|handstand|scale|v-sit|support|hold/.test(n) && !/salto|flip|dismount|back|front/.test(n.replace(/back uprise|press to/, ''))) {
      const hold = /maltese/.test(n) ? 'planche' : /planche/.test(n) ? 'planche' : /cross/.test(n) ? 'cross' : /l-sit|v-sit/.test(n) ? 'lsit' : /scale/.test(n) ? 'scale' : 'handstand';
      return { hold, inv: /handstand|press/.test(n) || hold === 'handstand', hang: hold === 'cross' };
    }
    if (sk.app==='floor' && /jump|split leap/.test(n)) {
      const shape=/split/.test(n)?'split':/star/.test(n)?'star':/straddle/.test(n)?'straddle':/pike/.test(n)?'pike':/tuck/.test(n)?'ball':'ready';
      return {jump:true,turns:0,twists:/double turn/.test(n)?2:/full turn/.test(n)?1:0,shape};
    }
    const turns = /triple/.test(n) ? 3 : /double|kovacs|kolman|cassina|morisue/.test(n) ? 2 : 1;
    const twists = /double.?double|double full|2\/1|double twist/.test(n) ? 2 : /full|1\/1|kolman|cassina|twist/.test(n) ? 1 : /half|1\/2|barani|round.?off/.test(n) ? 0.5 : 0;
    const shape = /pike|piked/.test(n) ? 'pike' : /layout|stretched|lay(?!o)|flyaway.*layout/.test(n) ? 'layout' : /straddle|tkatchev/.test(n) ? 'straddle' : /cartwheel|wheel|round.?off|walkover|handspring|flic/.test(n) ? 'layout' : twists >= 1 ? 'layout' : 'ball';
    const fwd = /front|forward|handspring|walkover|dive|barani/.test(n) && !/back/.test(n);
    return { roll: /roll/.test(n), shape, turns: /handspring|walkover|round.?off|cartwheel|flic/.test(n) ? 1 : turns, twists, fwd, side: /cartwheel|round.?off/.test(n) };
  }
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ax = new THREE.Vector3();
  // FK keeps the pelvis still, so bent knees lift the feet: this is how far to drop the body to stand on the floor
  const footLift = S => Math.min(S.stub.parts.footL.s.t.y, S.stub.parts.footR.s.t.y) - 0.035;
  function rings(S, on) {
    if (!S.rings) {
      const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xc8913f, roughness: 0.5 }), st = new THREE.MeshStandardMaterial({ color: 0x2a2f45, roughness: 0.8 });
      for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 8, 24), m); r.position.set(sx * 0.25, 0, 0); r.rotation.y = Math.PI / 2; g.add(r); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3, 6), st); s.position.set(sx * 0.25, 1.59, 0); g.add(s); }
      S.scene.add(g); S.rings = g;
    }
    S.rings.visible = on;
  }
  function animSkill(S, sk, t) {
    const sh = sk.__shape || (sk.__shape = skillShape(sk));
    const T = sh.hold ? 4.2 : 2.6 + sh.turns * 0.35, u = (t % T) / T;
    rings(S, !!sh.hang);
    S.view.setFace?.(sh.hold ? (u > 0.2 && u < 0.85 ? 'focus' : 'happy') : u > 0.22 && u < 0.8 ? 'focus' : u >= 0.8 ? 'grin' : 'happy');
    if (sh.hold) {
      const a = sh.hang ? 'hang' : sh.inv ? 'stand' : 'stand', k = ease((u - 0.12) / 0.3) * (1 - ease((u - 0.82) / 0.15));
      S.stub.set(mix(expand(a === 'hang' ? 'hang' : 'stand'), expand(sh.hold), k));
      if (sh.inv) { const f = ease((u - 0.1) / 0.3) * (1 - ease((u - 0.8) / 0.18)); S.root.rotation.x = Math.PI * f; S.root.position.y = 1.85 * f; S.stub.set(mix(expand('ready'), expand(sh.hold), f)); }
      if (sh.hang) { S.root.position.y = 0.4; S.root.updateMatrixWorld(true); const hp = S.stub.parts.farmL.s.t, v = new THREE.Vector3(hp.x, hp.y - 0.2, hp.z).applyMatrix4(S.root.matrixWorld); S.rings.position.set(0, Math.max(v.y, 2.0), 0); }
      else if (!sh.inv && sh.hold !== 'planche') S.root.position.y = -footLift(S);
      if (sh.hold === 'planche') { const f = ease((u - 0.1) / 0.3) * (1 - ease((u - 0.8) / 0.18)); S.root.rotation.x = -Math.PI / 2 * f + 0; S.root.position.y = 0.9 * f; S.root.position.z = 0; }
      return;
    }
    // phases: stand 0-.12, crouch .12-.24, flight .24-.78, land .78-.9, stand
    const pS = expand('stand'), pC = expand('crouch'), pF = expand(sh.shape), pL = expand('land'), pK = expand('stick');
    const dir = sh.fwd ? 1 : -1, D = sh.jump ? (sh.shape === 'split' ? 0.6 : 0) : sh.roll ? 0.5 : 0.35;
    let p, rot = 0, y = 0, x = u < 0.5 ? -dir * D / 2 : dir * D / 2, tw = 0;
    if (u < 0.12) p = mix(pS, expand('ready'), ease(u / 0.12));
    else if (u < 0.24) p = mix(expand('ready'), pC, ease((u - 0.12) / 0.12));
    else if (u < 0.78) {
      const f = (u - 0.24) / 0.54, open = 1 - ease((f - 0.8) / 0.2), close = ease(f / 0.18);
      p = mix(mix(pC, pF, close), expand('layout'), 1 - open);
      if (sh.twists) p = mix(p, expand('twist'), Math.min(close, open) * 0.85);
      rot = dir * TAU * sh.turns * ease(f); y = sh.roll ? 0 : 4 * (sh.jump ? 0.62 : 0.9) * f * (1 - f); x = dir * D * (ease(f) - 0.5); tw = sh.twists * TAU * ease((f - 0.15) / 0.65);
    } else if (u < 0.9) { p = mix(pL, pK, ease((u - 0.78) / 0.12)); }
    else p = mix(pK, pS, ease((u - 0.9) / 0.1));
    S.stub.set(p);
    // on the floor before and after the flight: drop so the feet touch (blended across take-off and landing)
    const gw = 1 - Math.min(ease((u - 0.22) / 0.05), 1 - ease((u - 0.76) / 0.04));
    y -= footLift(S) * gw;
    if (sh.roll && rot) y -= 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.24) / 0.54)));
    // rotate the whole body about its middle (about 1.0 m up), lift it on a parabola
    const cy = 1.0;
    qa.setFromAxisAngle(ax.set(1, 0, 0), -rot); qb.setFromAxisAngle(ax.set(0, 1, 0), tw);
    if (sh.side) qa.setFromAxisAngle(ax.set(0, 0, 1), rot);
    S.root.quaternion.copy(qa).multiply(qb);
    const off = new THREE.Vector3(0, -cy, 0).applyQuaternion(S.root.quaternion);
    S.root.position.set(off.x, cy + y + off.y, x + off.z);
  }
  const TAU = Math.PI * 2;

  // One record per keyframe. See tools/preview_clips.py for the capture format.
  function decodeClip(encoded) {
    const bytes = new DataView(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)).buffer);
    const frames = [];
    const bounds = new THREE.Box3();
    let time = 0;
    for (let i = 0; i < bytes.byteLength; i += 27) {
      time += bytes.getUint8(i) / 30;
      const position = new THREE.Vector3(...[1, 3, 5].map(k => bytes.getInt16(i + k, true) / 1000));
      const rotation = new THREE.Quaternion(...[7, 8, 9, 10].map(k => bytes.getInt8(i + k))).normalize();
      const pose = JN.map((_, j) => bytes.getInt8(i + 11 + j));
      const rest = poseFK(Object.fromEntries(JN.map((key, j) => [key, pose[j] * Math.PI / 128])));
      for (const name of NAMES) {
        v.fromArray(rest[name].p);
        v.y -= rest.pelvis.p[1];
        bounds.expandByPoint(v.applyQuaternion(rotation).add(position));
      }
      frames.push({ time, position, rotation, pose });
    }
    frames.center = bounds.getCenter(new THREE.Vector3());
    return frames;
  }

  function equipment(S, app) {
    S.props ||= {};
    if (S.props[app]) return S.props[app];
    const group = new THREE.Group();
    S.scene.add(group);
    const wood = new THREE.MeshStandardMaterial({ color: 0xebae64 });
    const blue = new THREE.MeshStandardMaterial({ color: 0x2452a5 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x344666 });
    function add(geometry, material, x, y, z, parent = group) {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z); parent.add(m);
      return m;
    }
    const rod = (r, h) => new THREE.CylinderGeometry(r, r, h, 16);
    const sides = [-1, 1];
    if (app === 'highbar') add(rod(0.02, 2.4), metal, 0, 2.5, 0).rotation.z = Math.PI / 2;
    if (app === 'pbars') for (const s of sides) add(rod(0.025, 3.5), wood, s * 0.25, 1.8, 0).rotation.x = Math.PI / 2;
    if (app === 'rings') for (const s of sides) {
      const ring = new THREE.Group();
      group.add(ring);
      add(new THREE.TorusGeometry(0.09, 0.014, 8, 24), wood, 0, 0.09, 0, ring).rotation.y = Math.PI / 2;
      add(rod(0.012, 3), metal, 0, 1.68, 0, ring);
    }
    if (app === 'vault' || app === 'pommel') {
      const vault = app === 'vault';
      add(new THREE.BoxGeometry(...(vault ? [0.95, 0.25, 1.1] : [1.6, 0.3, 0.35])), wood, 0, vault ? 1.225 : 1, 0);
      add(rod(0.18, 1.1), blue, 0, 0.55, 0);
      if (vault) {
        add(new THREE.BoxGeometry(0.6, 0.12, 1.2), blue, 0, 0.06, -2.5);
        add(new THREE.BoxGeometry(3, 0.3, 6), blue, 0, 0.15, 3.6);
      } else for (const s of sides) {
        add(rod(0.02, 0.24), metal, s * 0.29, 1.29, 0).rotation.x = Math.PI / 2;
        for (const end of sides) add(rod(0.02, 0.15), metal, s * 0.29, 1.22, end * 0.1);
      }
    }
    if (app === 'mushroom') add(rod(0.3, 0.3), wood, 0, 0.15, 0);
    return S.props[app] = group;
  }

  const pelvis = new THREE.Vector3(), focus = new THREE.Vector3();
  function replay(S, sk, t, aspect, yaw) {
    const frames = sk.clip, duration = frames.at(-1).time;
    const time = Math.max(0, Math.min(duration, (t * 0.86) % (duration + 0.75) - 0.2));
    const i = Math.max(1, frames.findIndex(f => f.time >= time));
    const a = frames[i - 1], b = frames[i], u = (time - a.time) / (b.time - a.time);
    const pose = {};
    JN.forEach((key, j) => {
      const delta = ((b.pose[j] - a.pose[j] + 384) % 256) - 128;
      pose[key] = (a.pose[j] + u * delta) * Math.PI / 128;
    });
    S.stub.set(pose);
    S.view.setFace?.(time === duration ? 'grin' : 'focus');
    pelvis.lerpVectors(a.position, b.position, u);
    S.root.quaternion.slerpQuaternions(a.rotation, b.rotation, u);
    // Follow a travelling move while keeping its takeoff and landing visible.
    focus.subVectors(pelvis, frames.center);
    const vertical = focus.y;
    focus.y = 0;
    focus.clampLength(0, 0.48);
    focus.y = Math.max(-0.42, Math.min(0.42, vertical));
    focus.subVectors(pelvis, focus);
    S.root.position.set(0, -S.stub.parts.pelvis.center[1], 0).applyQuaternion(S.root.quaternion).add(pelvis).sub(focus);
    S.blob.position.copy(pelvis).sub(focus);
    S.blob.position.y = (sk.app === 'vault' && pelvis.z > 0.6 ? 0.305 : 0) - focus.y;
    S.blob.visible = pelvis.y < 1.55;
    const props = equipment(S, sk.id.startsWith('mr') ? 'mushroom' : sk.app);
    S.activeProp = props;
    props.visible = true; props.position.copy(focus).negate();
    if (sk.app === 'rings') {
      // Follow each wrist through the support and cross, then release on dismount.
      S.root.updateMatrixWorld(true);
      props.children.forEach((ring, j) => {
        const hand = S.stub.parts[j ? 'farmR' : 'farmL'].s;
        ring.position.set(0, -0.15, 0).applyQuaternion(hand.q).add(hand.t).applyMatrix4(S.root.matrixWorld).add(focus);
        if (Math.abs(ring.position.y - 2.7) > 0.16) ring.position.set(j ? -0.25 : 0.25, 2.69, 0);
      });
    }
    const angle = yaw + (sk.app === 'rings' || sk.app === 'pommel' ? 0.85 : 0.15);
    const d = Math.max(3.36, 3.45 / aspect) / (2 * Math.tan(S.cam.fov * Math.PI / 360));
    S.cam.aspect = aspect;
    S.cam.position.set(d * Math.cos(angle), d * 0.08, d * Math.sin(angle));
    S.cam.lookAt(0, 0, 0); S.cam.updateProjectionMatrix();
  }
  function spin() { if (L) L.spinV = 0, L.target = (L.target ?? L.yaw) + Math.PI, L.turnFrom = L.yaw, L.turnT = 0; }
  return { picture, live, stopLive, spin, POSE };
}
