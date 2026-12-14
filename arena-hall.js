// Indoor competition hall. All art is drawn once at build time. The distant
// tiers, trusses and floodlights share a single wrap-around draw call.
const palettes = {
  comic: {
    roof: '#183573', beam: '#3257a3', glass: '#82cdfb', seats: [0x29498a, 0x315399, 0x385fa5, 0x406ab3],
    ribbon: '#184bb1', stripe: '#ffcd46', glow: '#c9f9ff', fans: [0xffab35, 0x5fd7df, 0xef5a77, 0x8b8bff, 0x4b85ff, 0xffffff]
  },
  arena: {
    roof: '#08102c', beam: '#17254d', glass: '#3b5794', seats: [0x141c44, 0x18214e, 0x1c2658, 0x202b62],
    ribbon: '#142459', stripe: '#ef4266', glow: '#fff2cf', fans: [0xd8263a, 0xeafaff, 0x2f6bff, 0x3a4580, 0xf2b134, 0x8a93b8]
  },
  neon: {
    roof: '#07021a', beam: '#280960', glass: '#5a25aa', seats: [0x1a0a3a, 0x160832, 0x12062a, 0x0e0522],
    ribbon: '#1a0a3a', stripe: '#ff3df2', glow: '#29f3ff', fans: [0x29f3ff, 0xff3df2, 0x7a5cff, 0x2bff88, 0xffe14d]
  }
};

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  return c.getContext('2d');
}
function repeatMap(T, g, x, y = 1) {
  const texture = new T.CanvasTexture(g.canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(x, y);
  return texture;
}
function star(g, x, y, size) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.52 : size, a = i * Math.PI / 5;
    g.lineTo(x + r * Math.sin(a), y - r * Math.cos(a));
  }
  g.fill();
}
function upperBowl(T, hall, p, random) {
  const g = canvas(1024, 512);
  const sky = g.createLinearGradient(0, 0, 0, 460);
  sky.addColorStop(0, p.roof); sky.addColorStop(0.54, p.beam); sky.addColorStop(0.91, p.glass); sky.addColorStop(1, p.beam);
  g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
  // Window mullions, roof braces and suspended pennants.
  g.strokeStyle = p.roof; g.lineWidth = 5;
  for (let x = 0; x <= 1024; x += 64) {
    g.beginPath(); g.moveTo(x, 418); g.lineTo(x, 163); g.lineTo(x + 64, 226); g.stroke();
    if (x % 256 !== 0) continue;
    g.fillStyle = p.ribbon;
    g.beginPath(); g.moveTo(x + 13, 250); g.lineTo(x + 51, 250); g.lineTo(x + 51, 318);
    g.lineTo(x + 32, 330); g.lineTo(x + 13, 318); g.fill();
    g.fillStyle = p.stripe; star(g, x + 32, 290, 14);
  }
  for (const y of [161, 224, 246, 358]) {
    g.fillStyle = p.roof; g.fillRect(0, y, 1024, 8);
    g.fillStyle = p.beam; g.fillRect(0, y, 1024, 2);
  }
  // Distant spectators are painted into the end tiers behind the live crowd.
  g.fillStyle = p.roof; g.fillRect(0, 386, 1024, 126);
  for (let row = 0; row < 6; row++) {
    const y = 404 + row * 17;
    for (let x = 6; x < 1024; x += 11) {
      if (random() < 0.15 || x % 256 < 20) continue;
      g.fillStyle = '#' + p.fans[Math.floor(random() * p.fans.length)].toString(16).padStart(6, '0');
      g.globalAlpha = 0.4 + 0.4 * random();
      g.fillRect(x - 4, y - 9, 8, 9);
      g.fillStyle = random() > 0.5 ? '#ffa678' : '#ffde9c';
      g.fillRect(x - 2, y - 14, 4, 5);
    }
    g.globalAlpha = 1;
    g.fillStyle = p.beam; g.fillRect(0, y, 1024, 2);
  }
  g.fillStyle = p.ribbon; g.fillRect(0, 372, 1024, 14);
  g.fillStyle = p.stripe; g.fillRect(0, 372, 1024, 2);
  for (let x = 32; x < 1024; x += 64) star(g, x, 380, 5);
  // Bake the light falloff and lamps together, with no per-frame bloom pass.
  for (let x = 160; x < 1024; x += 256) {
    const halo = g.createRadialGradient(x, 252, 15, x, 252, 113);
    halo.addColorStop(0, p.glow + 'dd'); halo.addColorStop(0.32, p.glow + '4d'); halo.addColorStop(1, p.glow + '00');
    g.fillStyle = halo; g.fillRect(x - 120, 132, 240, 240);
    g.fillStyle = '#fff';
    for (let i = -3; i <= 3; i++) for (const y of [243, 254]) g.fillRect(x + i * 11 - 4, y, 8, 8);
  }
  const shell = new T.Mesh(new T.CylinderGeometry(35, 35, 28, 64, 1, true),
    new T.MeshBasicMaterial({map: repeatMap(T, g, 4), side: T.BackSide, toneMapped: false, fog: false}));
  shell.position.y = 13.85;
  hall.add(shell);
}

function ribbons(T, hall, p, venue, app) {
  const g = canvas(1024, 64);
  g.fillStyle = p.ribbon; g.fillRect(0, 0, 1024, 64);
  g.fillStyle = p.stripe; g.fillRect(0, 0, 1024, 3);
  g.fillStyle = '#ffffff28'; g.fillRect(0, 58, 1024, 2);
  g.font = 'italic 900 33px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let x = 0; x < 1024; x += 512) {
    if (venue.board) {
      g.fillStyle = venue.board[x / 256]; g.fillRect(x, 3, 256, 55);
      g.fillStyle = venue.board[1 + x / 256]; g.fillRect(x + 256, 3, 256, 55);
    }
    g.fillStyle = '#fff'; g.fillText(x && venue.name ? venue.name.toUpperCase() : 'FLIP STARS', x + 128, 33, 235);
    g.fillStyle = p.stripe;
    star(g, x + 384, 32, 20);
    for (const d of [-1, 1]) {
      star(g, x + 384 + d * 40, 32, 11);
      for (const y of [25, 35]) g.fillRect(x + 384 + d * 84 - 28, y, 56, 5);
    }
  }
  const material = new T.MeshBasicMaterial({map: repeatMap(T, g, 3), toneMapped: false});
  const start = endBoard(app,-1), finish = endBoard(app,1);
  const geometry = new T.PlaneGeometry(finish-start, .78);
  const short = new T.PlaneGeometry(2*BOARD_Z, .78);
  for (const side of [-1, 1]) {
    const board = new T.Mesh(geometry, material);
    board.position.set((start+finish)/2, 0.39, side * BOARD_Z);
    board.rotation.y = side > 0 ? Math.PI : 0;
    const end = new T.Mesh(short, material);
    end.position.set(endBoard(app,side), .39, 0);
    end.rotation.y = -side * Math.PI/2;
    hall.add(board, end);
  }
}

function maple(T, floor, random) {
  const g = canvas(512, 512);
  g.fillStyle = '#eed7b3'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    const offset = Math.floor(180 * random());
    for (let x = offset - 256; x < 512; x += 256) {
      g.fillStyle = 'rgba(191,109,36,' + (0.08 + random() * 0.08) + ')';
      g.fillRect(x, y, 255, 31);
    }
  }
  floor.material.map = repeatMap(T, g, 14, 14);
}

export function buildHall(T, hall, look, floor, box, venue, background, app) {
  let seed = 853;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const palette = palettes[look];
  if (!venue.sky) {
    background.set(palette.roof);
    if (look === 'comic') maple(T, floor, random);
    upperBowl(T, hall, palette, random);
  }
  ribbons(T, hall, palette, venue, app);
  const seats = venue.stands || palette.seats;
  for (let i = 0; i < 4; i++) {
    const h = 1.2 + i * 1.4;
    for (const side of [-1, 1]) box(48, h, 2.2, seats[i], 0, h / 2 - 0.12, side * (11 + i * 2.2), { r: 1, ei: 0.25 });
  }
  liveCrowd(T, hall, look, palette.fans);
  beams(T, hall, look);
}

// Each stand is one instanced mesh. The shader lifts both arms about the
// shoulders when the crowd applauds, without any per-fan work on the CPU.
function liveCrowd(THREE, env, lk, PAL) {
  const rnd = (() => { let s = 12345; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const T = { u: { value: 0 }, cheer: { value: 0 }, gasp: { value: 0 } };
  // ---- crowd: a seated fan is a body capsule with a head on top, merged into one small geometry ----
  const body = new THREE.CylinderGeometry(0.18, 0.16, 0.56, 6); body.translate(0, 0.36, 0);
  const head = new THREE.SphereGeometry(0.145, 6, 5); head.translate(0, 0.79, 0);
  const merge = (a, b) => { const g = new THREE.BufferGeometry(), pa = a.attributes.position.array, pb = b.attributes.position.array, na = a.attributes.normal.array, nb = b.attributes.normal.array;
    const p = new Float32Array(pa.length + pb.length); p.set(pa); p.set(pb, pa.length); const n = new Float32Array(na.length + nb.length); n.set(na); n.set(nb, na.length);
    const ia = a.index.array, ib = b.index.array, idx = new Uint16Array(ia.length + ib.length); idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + pa.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g; };
  const armStart = body.attributes.position.count + head.attributes.position.count;
  let fanGeo = merge(body, head); body.dispose(); head.dispose();
  for (const side of [-1, 1]) {
    const arm = new THREE.BoxGeometry(0.09, 0.42, 0.10);
    arm.translate(side * 0.163, 0.39, 0);
    const prev = fanGeo;
    fanGeo = merge(prev, arm);
    prev.dispose(); arm.dispose();
  }
  const arms = new Float32Array(fanGeo.attributes.position.count);
  arms.fill(1, armStart);
  fanGeo.setAttribute('isArm', new THREE.BufferAttribute(arms, 1));
  const seats = [];
  for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
    const y = 1.2 + i * 1.4 - 0.12, z = side * (11 + i * 2.2);
    for (let x = -23; x <= 23; x += 0.78) { if (rnd() < 0.14) continue; seats.push([x + (rnd() - 0.5) * 0.25, y, z + (rnd() - 0.5) * 0.4, side]); }
  }
  const mat = lk === 'neon' ? new THREE.MeshBasicMaterial({ color: 0xffffff }) : lk === 'comic' ? new THREE.MeshToonMaterial({ color: 0xffffff }) : new THREE.MeshLambertMaterial({ color: 0xffffff });
  if (lk === 'comic') mat.color.setRGB(0.56, 0.61, 0.74);
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uT: T.u, uCheer: T.cheer, uGasp: T.gasp });
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute float isArm; uniform float uT, uCheer, uGasp;\nvoid main() {')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float id = float(gl_InstanceID);
        float ph = fract(sin(id * 12.9898) * 43758.5453) * 6.283;
        float wave = sin(uT * 8.4 + ph);
        float lift = uCheer * (0.8 + 0.2 * wave);
        if (isArm > 0.5) {
          float side = sign(position.x);
          float angle = side * (0.13 + lift * 2.73);
          vec2 shoulder = vec2(side * 0.155, 0.57);
          vec2 dir = position.xy - shoulder;
          transformed.xy = shoulder + cos(angle) * dir + sin(angle) * vec2(-dir.y, dir.x);
        }
        transformed.y += 0.016 * sin(uT * 1.7 + ph) + lift * (0.22 + 0.18 * wave);
        transformed.z += uGasp * 0.18 * transformed.y;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        if (position.y > 0.64 || (isArm > 0.5 && position.y < 0.25)) {
          float shade = fract(sin(float(gl_InstanceID) * 71.3) * 1437.51);
          vec3 skin = mix(vec3(0.34, 0.11, 0.05), vec3(0.98, 0.68, 0.40), shade);
          vec3 hair = mix(vec3(0.04, 0.02, 0.06), vec3(0.52, 0.24, 0.07), shade * shade);
          vColor.rgb = position.y > 0.83 ? hair : skin;
        }`);
  };
  // Each stand can be culled independently, including the seats behind the camera.
  const sections = Array.from({length: 8}, () => []);
  for (const seat of seats) {
    const section = Math.floor((seat[0] + 24) / 12) + (seat[3] > 0 ? 4 : 0);
    sections[section].push(seat);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (const section of sections) {
    const crowd = new THREE.InstancedMesh(fanGeo, mat, section.length);
    section.forEach(([x, y, z, side], i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), side > 0 ? Math.PI : 0); const s = 0.9 + rnd() * 0.25;
      m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)); crowd.setMatrixAt(i, m4);
      c.set(PAL[Math.floor(rnd() * PAL.length)]); if (lk === 'neon') c.multiplyScalar(0.35 + rnd() * 0.65); else if (lk === 'arena') c.multiplyScalar(0.55 + rnd() * 0.3);
      crowd.setColorAt(i, c);
    });
    crowd.computeBoundingSphere();
    crowd.boundingSphere.radius += 0.6; // room for the cheering animation
    env.add(crowd);
  }
  let want = 0;
  env.userData.react = (name, options) => {
    if (name === 'crowd.combo') {
      want = Math.max(want, 0.21 + options.level * 0.17);
      return;
    }
    if (name === 'crowd.gasp' || name === 'crowd.ooh') T.gasp.value = 1;
    else want = Math.max(want, name === 'crowd.roar' ? 1.2 : name === 'crowd.cheer' ? 1 : 0.68);
  };
  env.userData.resetCrowd = () => { T.cheer.value = want = T.gasp.value = 0; };
  env.userData.animateCrowd = (dt, reducedMotion) => {
    if (reducedMotion) return env.userData.resetCrowd();
    T.u.value += dt;
    T.cheer.value += (want - T.cheer.value) * (1 - Math.exp(-dt * 9));
    want *= Math.exp(-dt * 1.18);
    T.gasp.value *= Math.exp(-dt * 2.5);
  };
}

function beams(THREE, env, lk) {
  // ---- light beams from the roof (arena and neon), very faint so they cost little ----
  if (lk !== 'comic') {
    const beamM = new THREE.MeshBasicMaterial({ color: lk === 'neon' ? 0xff3df2 : 0xfff2cc, transparent: true, opacity: lk === 'neon' ? 0.07 : 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beamG = new THREE.ConeGeometry(1.6, 9, 16, 1, true); beamG.translate(0, -4.5, 0);
    for (const [x, z, k] of [[-5, -3, 0], [5, -3, 1], [-5, 3, 1], [5, 3, 0]]) {
      const b = new THREE.Mesh(beamG, k && lk === 'neon' ? beamM.clone() : beamM); if (k && lk === 'neon') b.material.color.set(0x29f3ff);
      b.position.set(x * 0.6, 9.2, z * 0.6); b.rotation.z = -x * 0.03; b.rotation.x = z * 0.03; b.renderOrder = 2; env.add(b);
    }
  }
}

// The ribbons mark the inside face of the audience barrier. Keep it fixed in
// hall space even when a pass changes origin, heading, or sandbox scale.
export const BOARD_Z = 9.4;
const endBoard = (app, side) => app === 'vault' && side < 0 ? -28 : side * 24;
export function installHallPhysics(T, R, world, groups, app, equipment) {
  const body = world.createRigidBody(R.RigidBodyDesc.fixed());
  const add = (shape, group, friction) => world.createCollider(shape.setCollisionGroups(group).setFriction(friction), body);
  const box = (w,h,d,x,y,z) => R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z);
  const wall = shape => add(shape.setRestitution(.68).setRestitutionCombineRule(R.CoefficientCombineRule.Max), groups.GROUP_WALL, .24);
  // Extend the catch screen above the boards so a high salto can't clear it.
  for (const side of [-1,1]) {
    wall(box(84, 44, 1, 0, 20, side * (BOARD_Z + .5)));
    wall(box(1, 44, 84, endBoard(app,side) + side*.5, 20, 0));
  }
  add(box(84, .4, 84, 0, -.32, 0), groups.GROUP_WORLD, 1.2);
  if (app === 'floor') add(box(14, .12, 14, 0, -.06, 0), groups.GROUP_WORLD, 1.2);
  const up = new T.Vector3(0,1,0);
  for (const c of equipment?.colliders || []) {
    // Rings and bars have their own grip bodies. Vault geometry varies by age.
    const mat = c.role === 'landing' || c.role === 'floor';
    const vault = app === 'vault' && (c.role === 'support' || c.role === 'springboard');
    const handle = c.role === 'grip' && app === 'pommel';
    if (!mat && !vault && !handle && c.role !== 'structure') continue;
    let shape;
    if (c.shape === 'convex') shape = R.ColliderDesc.convexHull(new Float32Array(c.points.flat()));
    if (c.shape === 'box') shape = box(...c.size, ...c.pos);
    if (c.shape === 'capsule') {
      const a = new T.Vector3(...c.a), b = new T.Vector3(...c.b);
      const mid = a.clone().lerp(b,.5), axis = b.sub(a);
      shape = R.ColliderDesc.capsule(axis.length()/2,c.radius)
        .setTranslation(mid.x,mid.y,mid.z).setRotation(new T.Quaternion().setFromUnitVectors(up,axis.normalize()));
    }
    if (c.shape === 'cylinder' && c.axis === 'x') {
      shape = R.ColliderDesc.cylinder(c.length/2,c.radius).setTranslation(...c.pos)
        .setRotation({x:0,y:0,z:Math.SQRT1_2,w:Math.SQRT1_2});
    }
    const group = handle ? groups.GROUP_GRIP : c.role === 'structure' ? groups.GROUP_FRAME : groups.GROUP_WORLD;
    if (shape) add(shape, group, mat ? 1.2 : c.friction ?? .55);
  }
  let lastYaw, lastOffset, lastHeight;
  return (yaw, offset, height) => {
    if (yaw === lastYaw && offset === lastOffset && height === lastHeight) return;
    body.setRotation({x:0,y:-Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},false);
    body.setTranslation({x:0,y:-height,z:-offset},false);
    lastYaw = yaw; lastOffset = offset; lastHeight = height;
  };
}
