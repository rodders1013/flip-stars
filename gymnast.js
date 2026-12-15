// Gymnast physics module: a 3D active ragdoll (Rapier) with a skill controller.
// Engine-neutral about rendering: no Three.js in here. See README.md beside this file.
//
// Conventions: metres, Y up. At heading 0 the gymnast faces +Z and their left is +X.
// Joint angles (radians): flexion joints rotate the child about the parent's lateral (+X) axis.
//   hip / shoulder / elbow flexion are negative, knee / spine / neck flexion positive,
//   ankle + = pointed toes. "ab" (arm) and "hab" (leg) abduction are + away from the midline.
// Whole-body attitude is tracked as: theta = somersault angle about the lane's lateral axis
// (backward rotation is negative), phi = twist about the body's long axis, tilt = lean out of plane.

export const VERSION = '0.26.0';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---------- tiny quaternion / vector helpers ({x,y,z,w} like Rapier) ----------
const qmul = (a, b) => ({
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z });
const qconj = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const qaxis = (ax, ay, az, ang) => { const s = Math.sin(ang / 2); return { x: ax * s, y: ay * s, z: az * s, w: Math.cos(ang / 2) }; };
const qrot = (q, v) => {
  const { x, y, z, w } = q, vx = v[0], vy = v[1], vz = v[2];
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  return [vx + w * tx + y * tz - z * ty, vy + w * ty + z * tx - x * tz, vz + w * tz + x * ty - y * tx];
};
const rotvec = q => { // rotation vector of quaternion (shortest way)
  let { x, y, z, w } = q; if (w < 0) { x = -x; y = -y; z = -z; w = -w; }
  const s = Math.hypot(x, y, z); if (s < 1e-9) return [0, 0, 0];
  const a = 2 * Math.atan2(s, w) / s; return [x * a, y * a, z * a];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---------- modes ----------
export const MODES = {
  realistic: { name: 'Realistic', assist: 1.3, air: 0.35, cap: 0, fall: 0.62, tol: 1, power: 1 },
  arcade:    { name: 'Arcade', assist: 1.8, air: 1.0, cap: 4.8, fall: 0.95, tol: 1.4, power: 1 },
  crazy:     { name: 'Crazy', assist: 2.4, air: 1.4, cap: 4.5, fall: 1.25, tol: 1.4, power: 1.45 },
};

// ---------- body ----------
// name, shape, size, centre (standing rest pose), mass (kg)
const PARTS = [
  ['pelvis', 'box', [0.15, 0.09, 0.10], [0, 0.97, 0], 12.4],
  ['chest', 'box', [0.17, 0.17, 0.11], [0, 1.28, 0], 18.6],
  ['head', 'ball', [0.11], [0, 1.60, 0.01], 4.96],
  ['slL', 'link', [0.06], [0.23, 1.40, 0], 0.5],
  ['slR', 'link', [0.06], [-0.23, 1.40, 0], 0.5],
  ['uarmL', 'cap', [0.11, 0.045], [0.23, 1.28, 0], 1.74],
  ['uarmR', 'cap', [0.11, 0.045], [-0.23, 1.28, 0], 1.74],
  ['farmL', 'cap', [0.11, 0.04], [0.23, 1.0, 0], 1.36],
  ['farmR', 'cap', [0.11, 0.04], [-0.23, 1.0, 0], 1.36],
  ['hlL', 'link', [0.2], [0.09, 0.89, 0], 1.0],
  ['hlR', 'link', [0.2], [-0.09, 0.89, 0], 1.0],
  ['thighL', 'cap', [0.15, 0.07], [0.09, 0.70, 0], 6.2],
  ['thighR', 'cap', [0.15, 0.07], [-0.09, 0.70, 0], 6.2],
  ['shinL', 'cap', [0.15, 0.05], [0.09, 0.29, 0], 2.88],
  ['shinR', 'cap', [0.15, 0.05], [-0.09, 0.29, 0], 2.88],
  ['footL', 'box', [0.045, 0.035, 0.12], [0.09, 0.035, 0.05], 0.9],
  ['footR', 'box', [0.045, 0.035, 0.12], [-0.09, 0.035, 0.05], 0.9],
];
// joint name, parent, child, anchor (rest, world), axis, limits, [stiffness, damping]
const X = [1, 0, 0], ZP = [0, 0, 1], ZN = [0, 0, -1];
const JOINTS = [
  ['spine', 'pelvis', 'chest', [0, 1.10, 0], X, [-0.6, 1.0], [2500, 160]],
  ['neck', 'chest', 'head', [0, 1.46, 0], X, [-0.7, 0.8], [250, 10]],
  ['shL', 'chest', 'slL', [0.23, 1.40, 0], X, [-3.14, 1.2], [450, 25]],
  ['shR', 'chest', 'slR', [-0.23, 1.40, 0], X, [-3.14, 1.2], [450, 25]],
  ['abL', 'slL', 'uarmL', [0.23, 1.40, 0], ZP, [-0.5, 3.0], [450, 25]],
  ['abR', 'slR', 'uarmR', [-0.23, 1.40, 0], ZN, [-0.5, 3.0], [450, 25]],
  ['elL', 'uarmL', 'farmL', [0.23, 1.14, 0], X, [-2.5, 0], [150, 6]],
  ['elR', 'uarmR', 'farmR', [-0.23, 1.14, 0], X, [-2.5, 0], [150, 6]],
  ['hipL', 'pelvis', 'hlL', [0.09, 0.89, 0], X, [-2.6, 0.6], [2800, 170]],
  ['hipR', 'pelvis', 'hlR', [-0.09, 0.89, 0], X, [-2.6, 0.6], [2800, 170]],
  ['habL', 'hlL', 'thighL', [0.09, 0.89, 0], ZP, [-0.25, 1.5], [2400, 150]],
  ['habR', 'hlR', 'thighR', [-0.09, 0.89, 0], ZN, [-0.25, 1.5], [2400, 150]],
  ['knL', 'thighL', 'shinL', [0.09, 0.49, 0], X, [0, 2.6], [2600, 150]],
  ['knR', 'thighR', 'shinR', [-0.09, 0.49, 0], X, [0, 2.6], [2600, 150]],
  ['anL', 'shinL', 'footL', [0.09, 0.08, 0], X, [-0.6, 1.35], [1000, 40]],
  ['anR', 'shinR', 'footR', [-0.09, 0.08, 0], X, [-0.6, 1.35], [1000, 40]],
];

// ---------- poses ----------
// Symmetric keys (sh, ab, el, hip, hab, kn, an) apply to both sides; shL / shR etc. override.
// "lean" is the pelvis pitch the balance assist aims for while on the ground (+ = forward).
export const POSES = {
  stand:    { sh: -0.04, ab: 0.06, el: -0.16, kn: 0.04 },
  ready:    { sh: -3.0, kn: 0.04 },
  salute:   { neck: -0.12, sh: -2.72, ab: 0.42, el: -0.14, kn: 0.04 },
  armsOpen: { sh: -1.0, ab: 0.95, el: -0.22, kn: 0.04 }, // arms coming down sideways out of the salute
  crouch:   { spine: 0.25, neck: 0.1, sh: 0.75, el: -0.15, hip: -1.0, kn: 1.35, an: -0.45, lean: 0.55 },
  push:     { spine: -0.25, neck: -0.35, sh: -3.0, hip: 0.15, an: 0.65 },
  pushF:    { spine: 0.1, neck: 0.1, sh: -2.6, hip: -0.1, an: 0.65, lean: 0.1 },
  punch:    { spine: -0.05, sh: -2.9, hip: -0.12, kn: 0.22, an: -0.1 },
  set:      { spine: -0.12, neck: -0.1, sh: -2.9, ab: 0.12, el: -0.1, hip: 0.08, an: 1.2 },
  tuck:     { spine: 0.62, neck: 0.38, sh: -0.65, el: -1.0, ab: 0.15, hip: -2.48, kn: 2.48, an: 1.2 }, // hands on the shins
  pike:     { spine: 0.55, neck: 0.25, sh: -1.25, hip: -2.45, an: 1.2 },
  superman: { spine: -0.31, neck: -0.15, sh: -3.02, ab: 0.2, el: -0.03, hip: 0.18, an: 1.2 },
  layout:   { spine: -0.1, neck: -0.05, sh: -0.25, hip: 0.05, an: 1.2 },
  straddle: { spine: 0.45, neck: 0.1, sh: -1.5, ab: 0.35, hip: -1.75, hab: 0.85, an: 1.2 },
  star:     { sh: -2.6, ab: 0.7, hab: 0.55, an: 1.2 },
  twist:    { spine: -0.03, sh: -0.75, el: -2.3, ab: -0.15, hip: 0.03, an: 1.2 },
  prep:     { spine: 0.05, sh: -2.3, ab: 0.28, el: -0.2, hip: -0.3, kn: 0.3, an: 0.2 },
  land:     { spine: 0.2, sh: -1.3, ab: 0.32, el: -0.38, hip: -0.7, kn: 1.0, an: -0.36, lean: 0.3 },
  stick:    { spine: 0.05, sh: -1.75, ab: 0.45, el: -0.26, hip: -0.22, kn: 0.32, an: -0.12, lean: 0.06 },
  sit:      { spine: 0.12, sh: 0.6, hip: -0.97, kn: 1.3, an: -0.40, lean: -0.15 },
  arch:     { spine: -0.4, neck: -0.45, sh: -3.05, hip: 0.3, an: 1.2 },
  snap:     { spine: 0.35, neck: 0.1, sh: -2.9, hip: -0.75, kn: 0.1, an: 0.2 },
  lunge:    { sh: -3.0, hipL: -0.75, knL: 0.8, anL: -0.1, hipR: 0.35, knR: 0.1, anR: 0.3, lean: 0.12 },
  kick:     { neck: -0.3, sh: -3.05, hipL: -0.55, knL: 0.05, anL: 0.6, hipR: 0.5, anR: 0.7 },
  handstand:{ neck: -0.25, sh: -3.08, an: 1.2 },
  stepDown: { neck: -0.3, sh: -3.05, hipL: -2.0, knL: 0.2, anL: -0.2, hipR: 0.15, anR: 0.7 },
  ball:     { spine: 0.81, neck: 0.7, sh: -1.5, el: -0.5, hip: -2.36, kn: 2.45, an: 0.45 },
  squat:    { spine: 0.35, neck: 0.3, sh: -1.3, el: -0.2, hip: -1.9, kn: 2.2, an: -0.5, lean: 1.25 },
  hurdleL:  { sh: -2.9, hipL: -0.7, knL: 0.5, anL: -0.1, hipR: 0.3, knR: 0.5, anR: 0.4 },
  hurdleP:  { sh: -2.7, hip: -0.35, kn: 0.25, an: -0.1 },
  wheel:    { neck: -0.15, sh: -3.0, ab: 0.3, hab: 0.8, an: 1.2 },
  wheelIn:  { sh: -3.0, ab: 0.3, hab: 0.75, hipL: -0.5, knL: 0.6, anL: -0.1, lean: 0.1 },
  hang:     { neck: -0.1, sh: -3.05, an: 1.2 },
  hbArch:   { neck: -0.25, sh: -3.1, spine: -0.32, hip: 0.32, an: 1.2 },
  hbKick:   { neck: 0.1, sh: -2.65, spine: 0.28, hip: -0.5, an: 1.2 },
  scale:    { neck: -0.55, spine: -0.12, sh: -0.2, ab: 1.45, hipL: -1.3, hipR: 0.25, anL: 0, anR: 0.7, lean: 1.3 },
  arabesque:{ neck: -0.2, spine: -0.45, sh: -0.2, ab: 1.45, hipL: -0.6, hipR: 0.55, anL: 0, anR: 0.7, lean: 0.6 },
  pressFold:{ spine: 0.35, neck: -0.45, sh: -1.85, hip: -2.1, hab: 0.6, an: 0 },
  pressMid: { neck: -0.25, sh: -3.0, hip: -1.4, hab: 0.85, an: 1.2 },
  dive:     { spine: 0.12, neck: -0.2, sh: -2.5, hip: -0.3, an: 1.2 },
  halfOpen: { spine: 0.45, neck: 0.2, sh: -1.0, el: -0.8, ab: 0.15, hip: -1.75, kn: 1.75, an: 0.9 },
  limp:     { sh: -0.3, el: -0.4, hip: -0.2, kn: 0.3 },
};
function expandPose(p) {
  if (typeof p === 'string') { if (!POSES[p]) throw new Error('unknown pose ' + p); p = POSES[p]; }
  const o = { lean: p.lean || 0 };
  for (const J of JOINTS) { const n = J[0]; o[n] = p[n] ?? p[n.replace(/[LR]$/, '')] ?? 0; }
  return o;
}

// Forward kinematics of a pose in the rest frame (pelvis at its rest centre, identity rotation).
export function poseFK(pose) { return fk(pose); }
function fk(pose) {
  const P = expandPose(pose), out = { pelvis: { p: PARTS[0][3].slice(), q: { x: 0, y: 0, z: 0, w: 1 } } };
  const centre = Object.fromEntries(PARTS.map(p => [p[0], p[3]]));
  for (const [n, a, b, anc, ax] of JOINTS) {
    const pa = out[a], q = qmul(pa.q, qaxis(ax[0], ax[1], ax[2], P[n]));
    const aw = qrot(pa.q, [anc[0] - centre[a][0], anc[1] - centre[a][1], anc[2] - centre[a][2]]);
    const r = qrot(q, [centre[b][0] - anc[0], centre[b][1] - anc[1], centre[b][2] - anc[2]]);
    out[b] = { p: [pa.p[0] + aw[0] + r[0], pa.p[1] + aw[1] + r[1], pa.p[2] + aw[2] + r[2]], q };
  }
  return out;
}
const transI = (shape, s, m) => shape === 'box' ? m / 3 * (s[1] * s[1] + s[2] * s[2])
  : shape === 'ball' ? 0.4 * m * s[0] * s[0] : shape === 'cap' ? m * ((2 * s[0] + s[1]) ** 2 / 12 + s[1] * s[1] / 4) : s[0]; // link bodies carry an explicit inertia (keeps the stiff 2-axis joints calm)
// Moment of inertia of a pose about the lateral axis through its centre of mass.
export function poseInertia(pose) {
  const f = fk(pose); let M = 0, cy = 0, cz = 0;
  for (const [n, , , , m] of PARTS) { M += m; cy += f[n].p[1] * m; cz += f[n].p[2] * m; }
  cy /= M; cz /= M; let I = 0;
  for (const [n, sh, s, , m] of PARTS) I += m * ((f[n].p[1] - cy) ** 2 + (f[n].p[2] - cz) ** 2) + transI(sh, s, m);
  return I;
}

// ---------- world helper ----------
export const GROUP_GYMNAST = (0x0001 << 16) | 0x001e, GROUP_WORLD = (0x0002 << 16) | 0x0001;
export const GROUP_GRIP = (16 << 16) | 1;
export const GROUP_WALL = (4 << 16) | 1, GROUP_FRAME = (8 << 16) | 1;
// Scripted hand and foot placements may ignore the ground, never the perimeter or frames.
const GROUP_REACH = (1 << 16) | 12;
export function createWorld(R, { gravity = 9.81, floor = true } = {}) {
  const world = new R.World({ x: 0, y: -gravity, z: 0 });
  world.timestep = 1 / 120;
  world.numSolverIterations = 12;
  if (floor) {
    const fb = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, -0.1, 0));
    world.createCollider(R.ColliderDesc.cuboid(40, 0.1, 40).setFriction(1.2).setCollisionGroups(GROUP_WORLD), fb);
  }
  return world;
}

// A rigid bar across the lane (high bar, or one rail of the parallel bars). Returns what gym.useBar() needs.
export function createBar(R, world, { height = 2.8, x = 0, z = 0, length = 2.4, radius = 0.014, collider = true } = {}) {
  const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, height, z));
  if (collider) world.createCollider(R.ColliderDesc.capsule(length / 2, radius).setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }).setFriction(0.9).setCollisionGroups(GROUP_WORLD), body);
  return { body, p: [x, height, z], half: length / 2, radius };
}

// Parallel bars: two rails along the lane (+Z at heading 0), `width` apart. Returns what gym.usePBars() needs.
export function createPBars(R, world, { height = 1.8, width = 0.5, length = 3.5, x = 0, z = 0 } = {}) {
  const rail = sx => {
    const p = [x + sx * width / 2, height, z], radius = 0.025;
    const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(...p));
    world.createCollider(R.ColliderDesc.capsule(length / 2 - radius, radius)
      .setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }).setFriction(.8).setCollisionGroups(GROUP_GRIP), body);
    return { body, p, half: length / 2, radius, dir: [0, 0, 1] };
  };
  return { L: rail(1), R: rail(-1), p: [x, height, z], height, width, length };
}

// Still rings: two ring bodies hanging on rigid 'cables' from fixed points, so they swing with the gymnast. Returns what gym.useRings() needs.
export function createRings(R, world, { height = 2.8, width = 0.5, cable = 3.0, radius = .09, x = 0, z = 0, damping = 1.2 } = {}) {
  const ring = sx => {
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x + sx * width / 2, height, z).setLinearDamping(damping).setAngularDamping(4)
      .setAdditionalMassProperties(2.5, { x: 0, y: 0, z: 0 }, { x: 0.3, y: 0.3, z: 0.3 }, { x: 0, y: 0, z: 0, w: 1 }));
    // Keep the centre open and the pendulum mass independent of the contact shapes.
    const add = shape => world.createCollider(shape.setDensity(0).setFriction(.7).setCollisionGroups(GROUP_GRIP), body);
    const r = radius, arc = Math.PI / 10, mid = r * Math.cos(arc);
    for (let i = 0; i < 10; i++) {
      const a = arc * (2 * i + 1);
      add(R.ColliderDesc.capsule(r * Math.sin(arc), .014)
        .setRotation({ x: Math.sin(a/2), y: 0, z: 0, w: Math.cos(a/2) })
        .setTranslation(0, mid * Math.sin(a), -mid * Math.cos(a)));
    }
    add(R.ColliderDesc.capsule((cable-r)/2, .012).setTranslation(0, (cable+r)/2, 0));
    const top = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x + sx * width / 2, height + cable, z));
    world.createImpulseJoint(R.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: cable, z: 0 }), top, body, true);
    return { body, top, point: true, p: [x + sx * width / 2, height, z], half: 0 };
  };
  const L = ring(1), Rr = ring(-1);
  return { L, R: Rr, height, width, cable, bar: { rings: true, p: [x, height, z], half: 0, radius: 0.014 } };
}

// Pommel mushroom: a round padded top to circle on. height = top of the dome above the floor. Returns what gym.useMushroom() needs.
export function createMushroom(R, world, { height = 0.45, radius = 0.3, x = 0, z = 0, grip = 0.13, collider = true } = {}) {
  const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, height, z));
  if (collider) world.createCollider(R.ColliderDesc.cylinder(Math.max(0.02, height / 2 - 0.02), radius).setTranslation(0, -height / 2 - 0.02, 0).setFriction(0.9).setCollisionGroups(GROUP_WORLD), body);
  const hand = sx => ({ body, point: true, anchor: [sx * grip, 0.02, 0], p: [x + sx * grip, height + 0.02, z], half: 0 });
  return { body, L: hand(1), R: hand(-1), p: [x, height, z], height, radius, standBack: 1.38 * Math.sin(Math.acos(clamp((height + 0.56) / 1.38, 0.3, 0.98))) };
}

// Pommel horse: body along X with two pommels (handles). height = top of the leather above the floor (FIG 1.05 m from the mat).
// Same shape of result as createMushroom, so gym.useHorse() / the circle skills use it the same way.
export function createPommelHorse(R, world, { height = 1.05, length = 1.6, width = 0.35, pommelGap = 0.43, pommelHeight = 0.12, x = 0, z = 0, collider = true } = {}) {
  const top = height + pommelHeight;
  const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, top, z));
  if (collider) world.createCollider(R.ColliderDesc.cuboid(length / 2, 0.14, width / 2).setTranslation(0, -pommelHeight - 0.14, 0).setFriction(0.6).setCollisionGroups(GROUP_WORLD), body);
  const hand = sx => ({ body, point: true, anchor: [sx * pommelGap / 2, 0.02, 0], p: [x + sx * pommelGap / 2, top + 0.02, z], half: 0 });
  return { body, horse: true, L: hand(1), R: hand(-1), p: [x, top, z], height: top, bodyHeight: height, length, width, pommelGap, pommelHeight, lean: 0.4, standBack: 0.56 };
}

// Vault set-up along +Z at heading 0: springboard, table and landing mats. Returns what gym.useVault() needs.
// boardZ is where the feet should hit the board; the run-up is on the -Z side.
export function createVault(R, world, { height = 1.35, boardZ = 0, gap = 1.7, matHeight = 0.2, tableLength = 1.2, tableWidth = 0.95, colliders = true } = {}) {
  const tableZ = boardZ + gap; // front edge of the table; gap = from where the feet hit the board
  if (colliders) {
    const fixed = (x, y, z) => world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z));
    const add = (hx, hy, hz, body, f = 1) => world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setFriction(f).setCollisionGroups(GROUP_WORLD), body);
    add(tableWidth / 2, 0.1, tableLength / 2, fixed(0, height - 0.1, tableZ + tableLength / 2));
    add(0.18, (height - 0.2) / 2, 0.25, fixed(0, (height - 0.2) / 2, tableZ + tableLength / 2));
    add(0.3, 0.06, 0.6, fixed(0, 0.06, boardZ - 0.2), 1.3);
    add(1.5, matHeight / 2, 3, fixed(0, matHeight / 2, tableZ + tableLength + 3.0), 1.3);
  }
  return { tableY: height, tableZ, tableLength, tableWidth, boardZ, boardY: 0.12, matY: matHeight, matZ: tableZ + tableLength };
}

// ---------- the gymnast ----------
export function createGymnast(R, world, opts = {}) {
  const mode = { ...(MODES[opts.mode] || MODES.arcade), ...(opts.modeOverrides || {}) };
  const dt = world.timestep;
  world.__g0 ??= Math.abs(world.gravity.y);
  let G = Math.abs(world.gravity.y), airAssist = 0;
  const sb = { gravity: 1, bounce: 1, spin: 1, slowmo: 1, size: 1, air: 1 }; // sandbox multipliers, see setSandbox
  let groundY = opts.groundY ?? 0; // height of the surface he will land on (moves can change it, e.g. vault mats)
  const heading = opts.heading ?? 0;
  const origin = opts.position ?? [0, 0, 0];
  const laneQ = qaxis(0, 1, 0, heading), laneQi = qconj(laneQ);
  const toLane = v => qrot(laneQi, v), fromLane = v => qrot(laneQ, v);
  const eX = fromLane([1, 0, 0]);

  const parts = {}, list = [];
  for (const [name, shape, s, c, mass] of PARTS) {
    const wp = fromLane(c);
    const desc = R.RigidBodyDesc.dynamic().setTranslation(wp[0] + origin[0], wp[1] + origin[1] + groundY, wp[2] + origin[2])
      .setRotation(laneQ).setAngularDamping(0.05).setCanSleep(false).setCcdEnabled(shape !== 'link');
    let body, collider = null;
    if (shape === 'link') {
      const I = s[0];
      desc.setAdditionalMassProperties(mass, { x: 0, y: 0, z: 0 }, { x: I, y: I, z: I }, { x: 0, y: 0, z: 0, w: 1 });
      body = world.createRigidBody(desc);
    } else {
      body = world.createRigidBody(desc);
      const cd = shape === 'box' ? R.ColliderDesc.cuboid(s[0], s[1], s[2])
        : shape === 'ball' ? R.ColliderDesc.ball(s[0]) : R.ColliderDesc.capsule(s[0], s[1]);
      cd.setMass(mass).setFriction(name.startsWith('foot') ? 1.5 : 0.8).setRestitution(0).setCollisionGroups(GROUP_GYMNAST);
      collider = world.createCollider(cd, body);
    }
    const p = { name, shape, size: s, body, collider, center: c, mass, It: transI(shape, s, mass), touch: false };
    parts[name] = p; list.push(p);
  }
  const joints = JOINTS.map(([name, a, b, w, ax, lim, k]) => {
    const pa = parts[a], pb = parts[b];
    const jd = R.JointData.revolute(
      { x: w[0] - pa.center[0], y: w[1] - pa.center[1], z: w[2] - pa.center[2] },
      { x: w[0] - pb.center[0], y: w[1] - pb.center[1], z: w[2] - pb.center[2] },
      { x: ax[0], y: ax[1], z: ax[2] });
    jd.limitsEnabled = true; jd.limits = lim;
    const j = world.createImpulseJoint(jd, pa.body, pb.body, true);
    j.setContactsEnabled(false);
    j.configureMotorModel(R.MotorModel.ForceBased);
    return { name, j, k, lim, pos: 0, vel: 0, vmax: /^(sh|ab|el)/.test(name) ? 15 : 13, amax: (opts.jointAccel ?? 1) * (/^(sh|ab|el)/.test(name) ? 520 : /^(neck|spine)/.test(name) ? 300 : 460), boost: 1, boostTo: 1, loose: /^(el|neck)/.test(name) ? 1 : /^(sh|ab)/.test(name) ? 0.8 : name === 'spine' ? 0.45 : /^an/.test(name) ? 1 : 0, fam: name.replace(/[LR]$/, ''), arm: /^(sh|ab|el)/.test(name), side: /L$/.test(name) ? 1 : /R$/.test(name) ? -1 : 0 };
  });
  const MASS = list.reduce((s, p) => s + p.mass, 0);
  const I_PREP = poseInertia('prep'), I_HALF = poseInertia('halfOpen');

  // ----- state -----
  const st = { ext: { lift: 0, push: 0, torque: 0 },
    t: 0, mode: opts.mode || 'arcade', skill: null, phase: 'idle', ragdoll: false,
    theta: 0, phi: 0, tilt: 0, thetaRate: 0, grounded: true, airTime: 0, psi: 0, bar: null,
    pose: 'stand', lastResult: null,
  };
  const events = [];
  const emit = (type, data) => events.push({ type, t: st.t, ...data });
  // pose command + smoothing
  const cmd = { pose: expandPose('stand'), gain: 1, w: 30, gainNow: 1, stiff: null };
  // assists
  const as = { att: 'full', strength: 1.6, com: 1.6, thetaRef: 0, phiRef: 0, phiRate: 0, lean: null, leanNow: 0, lift: 0, liftY: 0.97, steer: null, on: 'feet', drive: null, hover: 0 };
  const touch = { feet: false, hands: false, body: false, head: false, any: false };

  // stiff: optional extra stiffness per joint family, e.g. { el: 4, sh: 2.5 } to lock the arms for support
  function setPose(pose, { gain = 1, blend = 0.18, stiff = null } = {}) {
    st.pose = typeof pose === 'string' ? pose : 'custom';
    cmd.pose = expandPose(pose);
    // Squeeze the legs together through a double turn. A fast spin otherwise
    // pulls the ankles apart while the shoulders are already slowing down.
    if (st.skill === 'jumpDoubleTurn' && st.phase === 'air' && pose === 'twist') {
      cmd.pose.habL = cmd.pose.habR = -0.055;
      stiff = { hab: 6, hip: 3, kn: 2 };
    }
    cmd.gain = gain; cmd.w = 6 / Math.max(0.03, blend); cmd.track = false; rollAsym();
    for (const J of joints) J.boostTo = stiff ? stiff[J.name.replace(/[LR]$/, '')] ?? 1 : 1;
  }
  const soft = opts.looseness ?? 1, asymK = opts.asymmetry ?? 1;
  // Left and right are never mirror images: every new pose rolls small per-side differences in timing and shape
  // (arms always, legs only around the landing), so the limbs do not move as if tied together.
  let seed = (opts.seed ?? 12345) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
  const asy = { dw: 0, sh: 0, ab: 0, el: 0, an: 0, leg: 0 };
  const rollAsym = () => { asy.dw = 0.2 * rnd(); asy.sh = 0.08 * rnd(); asy.ab = 0.05 * rnd(); asy.el = 0.12 * rnd(); asy.an = 0.1 * rnd(); asy.leg = (0.05 + 0.03 * Math.abs(rnd())) * (rnd() < 0 ? -1 : 1); };
  const LAND_POSES = { prep: 1, land: 1, stick: 1 };
  function sideBias(J, sd) { // [target offset, follower speed factor] for this joint
    if (!asymK || st.ragdoll) return [0, 1];
    const f = J.fam;
    if (f === 'sh' || f === 'ab' || f === 'el') { if (J.boostTo > 1.5 || grips.L || grips.R) return [0, 1]; return [sd * asy[f] * asymK, 1 + sd * asy.dw * asymK]; }
    const landing = LAND_POSES[st.pose];
    let off = 0;
    if (landing && f === 'hip') off = -sd * asy.leg * asymK; else if (landing && f === 'kn') off = sd * asy.leg * 0.9 * asymK;
    else if (f === 'an') off = sd * asy.an * asymK * (landing ? 1 : 0.4);
    if (st.adjust && (st.adjust.side > 0) === (sd > 0)) { // a foot shifting to find its balance: unweight, lift a touch, replant
      const b = Math.sin(Math.PI * clamp(st.adjust.t / st.adjust.T, 0, 1));
      off += f === 'kn' ? 0.42 * b : f === 'hip' ? -0.24 * b + st.adjust.reach * b : f === 'an' ? 0.2 * b : f === 'hab' ? st.adjust.out * b : 0;
    }
    return [off, f === 'an' || landing ? 1 - sd * asy.dw * asymK * 0.6 : 1];
  }
  // small life while he stands: breathing, a slow sway of the arms, soft knees
  function life(J) {
    if (!soft) return 0;
    const t = st.t, n = J.name, sd = n.endsWith('L') ? 1 : -1;
    if (st.phase === 'hold' && curDef?.apparatus) {
      // The hands stay fixed. Balance corrections travel up through the shoulders.
      const w = st.wobble || 0, strain = curDef.apparatus === 'rings' ? 1 : 0.5;
      if (n.startsWith('sh')) return soft * strain * (0.045 * w + 0.018 * Math.sin(t * 9 + sd));
      if (n.startsWith('ab')) return soft * strain * sd * 0.014 * Math.sin(t * 13);
      if (n === 'spine') return soft * (0.025 * w + 0.009 * Math.sin(t * 3));
      return 0;
    }
    if (st.phase === 'hold' && curDef && !curDef.apparatus) { // a held balance is never still: the shoulders, hips and ankles keep correcting, each side a little differently
      const w = st.wobble || 0;
      if (n === 'spine') return (0.07 * w + 0.012 * Math.sin(t * 2.3)) * soft;
      if (n.startsWith('sh')) return (0.13 * w + 0.02 * Math.sin(t * 1.7 + sd)) * soft;
      if (n.startsWith('hip')) return (-0.17 * w + 0.03 * sd * Math.sin(t * 1.3 + 0.5)) * soft;
      if (n.startsWith('kn')) return 0.025 * (1 + Math.sin(t * 2.1 + sd)) * soft;
      if (n.startsWith('an')) return 0.09 * Math.sin(t * 2.9 + 2 * sd) * soft;
      if (n === 'neck') return 0.04 * Math.sin(t * 0.9) * soft;
      return 0;
    }
    if (st.phase !== 'idle') return 0;
    if (n === 'spine') return 0.018 * Math.sin(t * 1.9) * soft;
    if (n === 'neck') return 0.03 * Math.sin(t * 0.7 + 1) * soft;
    if (n.startsWith('sh')) return (0.035 * Math.sin(t * 1.9 + 0.6) + 0.03 * sd * Math.sin(t * 0.8)) * soft;
    if (n.startsWith('el')) return -0.12 * soft + 0.03 * Math.sin(t * 1.3 + sd) * soft;
    if (n.startsWith('ab')) return 0.04 * soft;
    if (n.startsWith('kn')) return 0.03 * soft;
    return 0;
  }
  const EASE0 = 0.4, EASEG = 4.0, OPENT = 0.08, BRAKE = 1, ARMEASE = 0.42, ARMPH = new Set(['air', 'land', 'step', 'punch', 'run', 'hurdle']); // OPENT: seconds of extra turn while he opens out. BRAKE: braking limit as a share of the start-up limit. ARMEASE: arm limit in the phases where arms only follow
  function driveJoints() {
    const w = cmd.w;
    cmd.gainNow += (cmd.gain - cmd.gainNow) * Math.min(1, dt * 14);
    const g = cmd.gainNow, gd = Math.sqrt(g);
    // how hard the joints may start and stop: gentle for ordinary pose changes (ease in, ease out), harder only for explosive ones (punch, push, snap)
    const ease = grips.L || grips.R ? 1 : EASE0 + (1 - EASE0) * clamp((cmd.gain - 1) / EASEG, 0, 1); // on the apparatus the swing needs its full speed (the apparatus module shapes that motion)
    const armSoft = ease === 1 && (grips.L || grips.R) ? false : ARMPH.has(st.phase); // arms carry little of the move in the air and on landing, so they never need to whip
    for (const J of joints) {
      const target = clamp(cmd.pose[J.name], J.lim[0], J.lim[1]), amax = J.amax * (armSoft && J.arm ? Math.min(ease, ARMEASE) : cmd.track && !J.arm ? 1 : ease);
      // critically damped follower (implicit, so any blend time is stable) with a human speed limit
      // ... and a human limit on how hard a joint can start moving, so a new pose never snaps in within one frame:
      // speeding up is capped at amax; the speed is also capped so that braking into the target needs no more than amax
      // Looseness: arms, head and spine follow a little later than the legs and settle with a small overshoot
      // (overlapping action), unless the move has locked them stiff for support.
      const loose = J.boostTo > 1.5 || st.ragdoll || grips.L || grips.R ? 0 : J.loose * soft, bias = J.side ? sideBias(J, J.side) : [0, 1], wj = w * (1 - 0.3 * loose) * bias[1], z = 1 - 0.32 * loose;
      const e = clamp(target + bias[0], J.lim[0], J.lim[1]) + life(J) - J.pos, cap = Math.min(J.vmax, Math.sqrt(2 * amax * Math.abs(e)) + amax * dt);
      let v = clamp((J.vel + wj * wj * e * dt) / (1 + 2 * z * wj * dt + wj * wj * dt * dt), -cap, cap);
      if (Math.abs(v) > Math.abs(J.vel) || v * J.vel < 0) v = clamp(v, J.vel - amax * dt, J.vel + amax * dt);
      else if (BRAKE > 0) { const ab = amax * BRAKE * dt; v = clamp(v, J.vel - ab, J.vel + ab); } // a new pose that asks a moving limb to stop or turn back: it slows down first, it never stops dead
      J.vel = v; J.pos += J.vel * dt;
      if (J.pos < J.lim[0] - 0.05) { J.pos = J.lim[0] - 0.05; J.vel = Math.max(0, J.vel); } else if (J.pos > J.lim[1] + 0.05) { J.pos = J.lim[1] + 0.05; J.vel = Math.min(0, J.vel); }
      J.boost += (J.boostTo - J.boost) * Math.min(1, dt * 14);
      const give = 1 - 0.28 * loose; // loose joints also give a little under load instead of holding like rods
      J.j.configureMotor(J.pos, J.vel, J.k[0] * g * J.boost * give, J.k[1] * gd * Math.sqrt(J.boost) * give);
    }
  }

  // ----- measurement -----
  function com() {
    let x = 0, y = 0, z = 0, vx = 0, vy = 0, vz = 0;
    for (const p of list) {
      const t = p.body.translation(), v = p.body.linvel(), m = p.mass;
      x += t.x * m; y += t.y * m; z += t.z * m; vx += v.x * m; vy += v.y * m; vz += v.z * m;
    }
    return { p: [x / MASS, y / MASS, z / MASS], v: [vx / MASS, vy / MASS, vz / MASS] };
  }
  // angular momentum and inertia about the lane's lateral axis through the COM
  const GYRO = 1;
  function spin(c = com()) {
    let L = 0, I = 0;
    for (const p of list) {
      const t = p.body.translation(), v = p.body.linvel(), w = p.body.angvel();
      const r = [t.x - c.p[0], t.y - c.p[1], t.z - c.p[2]], rv = [v.x - c.v[0], v.y - c.v[1], v.z - c.v[2]];
      const rl = dot(r, eX);
      L += p.mass * dot(cross(r, rv), eX) + p.It * dot([w.x, w.y, w.z], eX);
      I += p.mass * (dot(r, r) - rl * rl) + p.It;
    }
    return { L, I, w: L / I };
  }
  let thRaw = 0, phRaw = 0;
  function measure() {
    const q = parts.pelvis.body.rotation(), ql = qmul(laneQi, q);
    const u = qrot(ql, [0, 1, 0]);
    st.tilt = Math.asin(clamp(u[0], -1, 1));
    if (Math.abs(u[0]) < 0.95) {
      const th = Math.atan2(u[2], u[1]);
      let d = th - thRaw; d -= TAU * Math.round(d / TAU); st.theta += d; thRaw = th;
      const b = qrot(ql, [1, 0, 0]);
      let e = [1 - u[0] * u[0], -u[1] * u[0], -u[2] * u[0]]; const n = Math.hypot(...e); e = e.map(v => v / n);
      const ph = Math.atan2(dot(cross(e, b), u), dot(e, b));
      d = ph - phRaw; d -= TAU * Math.round(d / TAU); st.phi += d; phRaw = ph;
    }
    const w = parts.pelvis.body.angvel(); st.thetaRate = dot([w.x, w.y, w.z], eX);
  }
  function readContacts() {
    touch.wall = false;
    for (const p of list) {
      if (!p.collider) continue;
      let hit = false;
      world.contactPairsWith(p.collider, other => {
        // Brushing a rail or a moving ring isn't a landing.
        const group = other.collisionGroups();
        if (group === GROUP_GRIP || group === GROUP_FRAME) return;
        const wall = group === GROUP_WALL;
        if (wall ? touch.wall : hit) return;
        world.contactPair(p.collider, other, m => {
          if (!m.numContacts()) return;
          if (wall) touch.wall = true;
          else hit = true;
        });
      });
      p.touch = hit;
    }
    touch.feet = parts.footL.touch || parts.footR.touch;
    touch.hands = parts.farmL.touch || parts.farmR.touch;
    touch.head = parts.head.touch;
    touch.body = parts.head.touch || parts.chest.touch || parts.pelvis.touch || parts.thighL.touch || parts.thighR.touch || parts.uarmL.touch || parts.uarmR.touch;
    touch.shins = parts.shinL.touch || parts.shinR.touch;
    touch.any = touch.feet || touch.hands || touch.body || touch.shins;
    if (touch.any) st.airTime = 0; else st.airTime += dt;
    st.grounded = touch.feet;
  }
  const upright = th => TAU * Math.round(th / TAU);
  const handPos = side => { const b = parts['farm' + side].body, t = b.translation(), o = qrot(b.rotation(), [0, -0.15, 0]); return [t.x + o[0], t.y + o[1], t.z + o[2]]; };
  // +1 when facing down the lane, -1 after a half turn (so "backward" always means the gymnast's own backward)
  const face = () => Math.cos(as.phiRef) >= 0 ? 1 : -1;
  // seconds until the COM falls to height h (ballistic)
  function timeTo(h, c = com()) {
    const d = c.p[1] - h, vy = c.v[1], disc = vy * vy + 2 * G * d;
    return disc <= 0 ? 0 : (vy + Math.sqrt(disc)) / G;
  }

  // ----- assists -----
  function torqueBoth(t) {
    const i = { x: t[0] * dt, y: t[1] * dt, z: t[2] * dt };
    parts.pelvis.body.applyTorqueImpulse(i, true);
    parts.chest.body.applyTorqueImpulse({ x: i.x * 0.8, y: i.y * 0.8, z: i.z * 0.8 }, true);
  }
  const FFK = 0, SOFTK = 1, AXD = 0.45; let ffTh = 0, ffW = 0; // AXD: share of the guide's damping used about the body's own long axis (chatter starts near 0.7); the guide for supported moves is followed softly (half the old stiffness), with its turning speed fed forward
  const LIFTK = { rise: 0, press: 0, support: 0, hold: 0, roll: 0, down: 0.5 }; // share of the helper lift left in each floor phase: rolls, the rise out of a roll and the handstand are carried by his own arms and legs
  function applyAssists() {
    st.ext.lift = 0; st.ext.push = 0; st.ext.torque = 0;
    if (as.att === 'off' || st.ragdoll) return;
    const air = as.att === 'air';
    const s = as.strength;
    as.leanNow += ((as.lean ?? cmd.pose.lean) - as.leanNow) * Math.min(1, dt * 9);
    const lean = as.leanNow;
    const thRef = air ? st.theta : as.thetaRef;
    const qRef = !air && as.qRef ? as.qRef : qmul(qmul(qmul(laneQ, qaxis(1, 0, 0, thRef)), qaxis(0, 1, 0, as.phiRef)), qaxis(1, 0, 0, air ? 0 : lean));
    // the reference's own turning speed, so the damping does not drag behind it: given for circles, measured from the moving guide otherwise
    let wR = !air && as.qRef && as.wRef ? as.wRef : null;
    if (!air && !as.qRef && FFK) {
      const dth = clamp((thRef - ffTh) / dt, -12, 12); ffTh = thRef; ffW += (dth - ffW) * Math.min(1, dt * 30);
      if (Math.abs(ffW) > 0.05) wR = [eX[0] * ffW * FFK, eX[1] * ffW * FFK, eX[2] * ffW * FFK];
    } else { ffTh = thRef; ffW = 0; }
    const K = air ? 520 : 900 * (as.qRef ? 1 : SOFTK), D = air ? 46 : 90, maxT = (air ? 300 : 260) * s;
    for (const [p, k, extra] of [[parts.pelvis, 1, 0], [parts.chest, 0.8, air ? null : cmd.pose.spine]]) {
      const b = p.body, q = b.rotation();
      let ref = qRef;
      if (extra === null) { // chest in the air: follow the pelvis reference but keep its own pitch
        ref = null;
      } else if (extra) ref = qmul(qRef, qaxis(1, 0, 0, extra));
      const w = b.angvel();
      let wv = wR ? [w.x - wR[0], w.y - wR[1], w.z - wR[2]] : [w.x, w.y, w.z];
      let e;
      if (ref) e = rotvec(qmul(ref, qconj(q)));
      else { // air + chest: only use twist/tilt error of the pelvis (shared), skip
        continue;
      }
      if (air) { // leave the somersault alone
        const ex = dot(e, eX); e = [e[0] - ex * eX[0], e[1] - ex * eX[1], e[2] - ex * eX[2]];
        const wx = dot(wv, eX); wv = [wv[0] - wx * eX[0], wv[1] - wx * eX[1], wv[2] - wx * eX[2]];
        const u = qrot(q, [0, 1, 0]); wv = [wv[0] - as.phiRate * u[0], wv[1] - as.phiRate * u[1], wv[2] - as.phiRate * u[2]];
      }
      if (!air) { // about his own long axis the body is light: full damping there overshoots within one tick and chatters at 60 Hz, using up the whole guide torque
        const u = qrot(q, [0, 1, 0]), wu = dot(wv, u) * (1 - AXD); wv = [wv[0] - wu * u[0], wv[1] - wu * u[1], wv[2] - wu * u[2]];
      }
      let t = [(K * e[0] - D * wv[0]) * k * s, (K * e[1] - D * wv[1]) * k * s, (K * e[2] - D * wv[2]) * k * s];
      const n = Math.hypot(...t); if (n > maxT) t = t.map(v => v * maxT / n);
      if (air) {
        const tx = dot(t, eX); t = [t[0] - tx * eX[0], t[1] - tx * eX[1], t[2] - tx * eX[2]];
        if (Math.abs(as.phiRate) > 1 && GYRO) { // fast twist: the twist's angular momentum has to be carried round with the somersault, or the body tips over sideways
          const c = com(), u = qrot(q, [0, 1, 0]); let Iu = 0;
          for (const pp of list) { const tr = pp.body.translation(), r = [tr.x - c.p[0], tr.y - c.p[1], tr.z - c.p[2]], ru = dot(r, u); Iu += pp.mass * (dot(r, r) - ru * ru) + pp.It * 0.3; }
          const wS = spin(c).w * GYRO, Lt = Iu * as.phiRate, g = cross([eX[0] * wS, eX[1] * wS, eX[2] * wS], [u[0] * Lt, u[1] * Lt, u[2] * Lt]);
          t = [t[0] + g[0], t[1] + g[1], t[2] + g[2]];
        }
        torqueBoth(t);
      } else { b.applyTorqueImpulse({ x: t[0] * dt, y: t[1] * dt, z: t[2] * dt }, true); st.ext.torque += Math.hypot(...t); }
    }
    if (as.com > 0 && (as.on === 'hands' ? touch.hands : as.on === 'feet' ? touch.feet : parts[as.on].touch)) { // keep the COM over the supporting feet or hands
      const c = com(); let tx, tz;
      if (as.on === 'hands') { const a = handPos('L'), b = handPos('R'); tx = (a[0] + b[0]) / 2; tz = (a[2] + b[2]) / 2; }
      else {
        const a = parts[as.on === 'footR' ? 'footR' : 'footL'].body.translation(), b = parts[as.on === 'footL' ? 'footL' : 'footR'].body.translation();
        const f = qrot(qmul(laneQ, qaxis(0, 1, 0, as.phiRef)), [0, 0, 1]);
        tx = (a.x + b.x) / 2 + 0.03 * f[0]; tz = (a.z + b.z) / 2 + 0.03 * f[2];
      }
      let fx = (1400 * (tx - c.p[0]) - 260 * c.v[0]) * as.com, fz = (1400 * (tz - c.p[2]) - 260 * c.v[2]) * as.com;
      const n = Math.hypot(fx, fz), mx = 500 * as.com; if (n > mx) { fx *= mx / n; fz *= mx / n; }
      parts.pelvis.body.applyImpulse({ x: fx * dt, y: 0, z: fz * dt }, true); st.ext.push = Math.hypot(fx, fz) / (MASS * G);
    }
    if (st.adjust) { st.adjust.t += dt; if (st.adjust.t >= st.adjust.T) st.adjust = null; }
    if (sliding.length) slideGrips();
    if (as.hold) { // keep the shoulders where the support needs them (over the hands, leaning away from the legs)
      const a = parts.slL.body.translation(), b = parts.slR.body.translation(), cb = parts.chest.body, v = cb.linvel(), h = as.hold;
      let F = [3200 * (h.p[0] - (a.x + b.x) / 2) - 300 * v.x, 3200 * (h.p[1] - (a.y + b.y) / 2) - 300 * v.y, 3200 * (h.p[2] - (a.z + b.z) / 2) - 300 * v.z];
      const n = Math.hypot(...F), mx = 1700 * (h.k ?? 1); if (n > mx) F = F.map(c => c * mx / n);
      F[1] += (h.ff ?? 0) * MASS * G; // part of his weight carried straight through the arms
      cb.applyImpulse({ x: F[0] * dt, y: F[1] * dt, z: F[2] * dt }, true);
    }
    if (as.drive) { // gentle horizontal speed guidance along the lane while supported
      const c = com(), v = toLane(c.v), f = fromLane([clamp(MASS * 5 * ((as.drive.vx ?? 0) - v[0]), -300, 300), 0, clamp(MASS * 6 * (as.drive.vz - v[2]), -as.drive.max, as.drive.max)]);
      parts.pelvis.body.applyImpulse({ x: f[0] * dt, y: 0, z: f[2] * dt }, true);
    }
    if (as.lift > 0) {
      const b = parts.pelvis.body, y = b.translation().y - groundY, vy = b.linvel().y;
      const F = clamp(as.hover * MASS * G + 3000 * (as.liftY - y) - 300 * vy, 0, (as.hover ? 2.4 : 1.7) * MASS * G) * as.lift * (as.hover || !CORE.has(curDef) ? 1 : LIFTK[st.phase] ?? 1);
      b.applyImpulse({ x: 0, y: F * dt, z: 0 }, true); st.ext.lift = F / (MASS * G);
    }
    if (as.steer) { // nudge the somersault so the predicted contact angle hits the target
      const c = com(), tr = timeTo(as.steer.h, c);
      if (tr > 0.02 && tr < 0.75) {
        const sp = spin(c), e = as.steer.target - ((as.steer.theta ?? st.theta) + (as.steer.open === false ? sp.L / I_PREP : sp.w) * tr);
        const t = clamp(130 * e, -220, 220) * as.steer.k;
        torqueBoth([eX[0] * t, eX[1] * t, eX[2] * t]);
      }
    }
  }
  // move whole-body velocity toward a target without disturbing joint motion
  function nudge(tgt, alpha) {
    const c = com(), sp = spin(c);
    const vt = fromLane([tgt.vx ?? 0, tgt.vy, tgt.vz]);
    const dv = [(vt[0] - c.v[0]) * alpha, (vt[1] - c.v[1]) * alpha, (vt[2] - c.v[2]) * alpha];
    const dw = ((tgt.L !== undefined ? tgt.L / sp.I : tgt.w) - sp.w) * alpha, dW = [eX[0] * dw, eX[1] * dw, eX[2] * dw];
    for (const p of list) {
      const b = p.body, t = b.translation(), v = b.linvel(), w = b.angvel();
      const r = [t.x - c.p[0], t.y - c.p[1], t.z - c.p[2]], x = cross(dW, r);
      b.setLinvel({ x: v.x + dv[0] + x[0], y: v.y + dv[1] + x[1], z: v.z + dv[2] + x[2] }, true);
      b.setAngvel({ x: w.x + dW[0], y: w.y + dW[1], z: w.z + dW[2] }, true);
    }
  }

  // ----- skill building blocks (generators; one yield = one physics step) -----
  function* wait(t) { for (let n = Math.max(1, Math.round(t / dt)); n > 0; n--) yield; }
  function* launch(tgt, T) {
    if (!tgt.fixed && (sb.air !== 1 || sb.spin !== 1)) { // sandbox: more take-off power, and the rotation kept in step with the longer flight, times the spin setting
      const ka = Math.sqrt(sb.air), kr = sb.spin / ka; tgt = { ...tgt, vy: tgt.vy * ka };
      if (tgt.L !== undefined) tgt.L *= kr; else if (tgt.w) tgt.w *= kr;
    }
    const n = Math.max(1, Math.round(T / dt));
    for (let i = 0; i < n; i++) { nudge(tgt, 1 / (n - i)); yield; }
    // the floor can steal speed on the last contact frames: hold the target until clear of it
    for (let i = 0; i < 4 && touch.any; i++) { nudge({ ...tgt, vy: tgt.vy - G * dt * (i + 1) }, 1); yield; }
    emit('takeoff', { vy: tgt.vy, vz: tgt.vz, w: tgt.w });
  }
  function ground(strength = 1.6, comK = strength) {
    as.att = 'full'; as.strength = strength; as.com = comK; as.thetaRef = upright(st.theta); as.steer = null; as.lean = null; as.phiRate = 0; as.on = 'feet'; as.drive = null; as.lift = 0; as.hover = 0; as.qRef = null; as.hold = null;
    as.phiRef = Math.PI / 2 * Math.round(as.phiRef / (Math.PI / 2));
  }
  // rotation speed needed at take-off for a planned flight
  function planSpin({ need, T, shape, I0 }) {
    const Is = poseInertia(shape), tIn = Math.min(0.14, T * 0.2), tOut = Math.max(0.16, 0.24 * T);
    const S = tIn / ((I0 + Is) / 2) + Math.max(0, T - tIn - tOut) / Is + tOut / ((Is + I_PREP) / 2);
    return need / S * (1 + 0.1 * Math.max(0, 1 - Is / I_PREP)); // angular momentum; spare spin only if opening can shed it
  }
  const [LW0, LW1, LK0, LK1] = opts.liveK ?? [0.3, 1.2, 0.2, 1.2]; // live play: steer window (rad) = LW0 + LW1 * forgive, steer strength = LK0 + LK1 * forgive
  const LAND_H = 0.93; // COM height when the feet reach the floor in the landing-ready shape
  // Airborne phase: hold a shape, twist, open at the right moment. Ends when the feet touch.
  function* flight({ saltos = 0, twists = 0, shape = 'layout', aim = 0, input = null, from = null, morphable = false, spring = 0, fullIn = false, superman = false, bonusTwist = null }) {
    const arcade = morphable ? opts.arcadeLevel?.() || 0 : 0;
    const T = timeTo(groundY + LAND_H), th0 = from ?? upright(st.theta); let target = th0 + TAU * saltos + aim;
    const ph0 = as.phiRef; let ph1 = ph0 + TAU * twists, sg = Math.sign(saltos), phA = ph0, tw0 = 0, twT = T * (fullIn ? 0.4 : 0.74);
    as.att = 'air'; as.strength = 1; as.com = 0; as.lean = null;
    as.steer = { target, h: groundY + LAND_H, k: mode.air };
    const res = { saltos, twists, shape, T, shapeTime: 0, opened: null, peakY: 0 };
    let cued = false;
    // live play: the player's hold and let-go decide the somersault; help only near a good landing (fg 0..1, Fun ~1, Real ~0.3)
    const LIVE = input ? input() : null, live = !!(LIVE && LIVE.live), fg = live ? (LIVE.forgive ?? mode.forgive ?? (mode.tol > 1 ? 1 : 0.3)) : 1;
    let t = 0, open = false, half = false, saved = false, cur = '', thB = st.theta; const shapeT = {}; // thB: whole-body angle (pelvis angle swings about when the shape changes)
    st.phase = 'air';
    // Changing the move in mid-air (gym.interrupt): another salto if the height allows, more twist, a new shape.
    const actual = () => { const main = Object.keys(shapeT).sort((a, b) => shapeT[b] - shapeT[a])[0] || shape, d0 = Math.cos(ph0) >= 0 ? 1 : -1;
      return { shape: main, saltos: Math.round((st.theta - th0) / TAU * d0 * 4) / 4, twists: Math.round(Math.abs(st.phi - ph0) / TAU * 2) / 2, shapes: Object.fromEntries(Object.entries(shapeT).map(([k, v]) => [k, +v.toFixed(2)])) }; };
    fl = !morphable ? null : { actual, shape(n) { // the player changes body shape in the air: the spin follows from the new inertia, nothing is added
      if (!POSES[n] || !['tuck', 'pike', 'layout', 'straddle', 'star'].includes(n)) return false;
      const tr = timeTo(groundY + LAND_H); if (tr < 0.15) return false;
      if (n !== shape) { shape = n; res.shaped = (res.shaped || 0) + 1; if (open && tr > 0.3) { open = false; half = false; res.opened = null; } emit('shape', { shape: n }); }
      return true;
    }, try(def, o) {
      const c = com(), tr = timeTo(groundY + LAND_H, c), sp = spin(c); if (tr < 0.24) return false;
      const tw = def.twists || 0, nShape = o.shape || def.shape;
      // the same plain salto again = one more somersault; a different shape or a twisting salto = change this one
      let add = (def.saltos || 0) * face(); if (sg && add && (tw || (nShape && nShape !== shape))) add = 0;
      // what one more somersault would take: the spin to add, and (Fun and Crazy, while still rising) extra height when the spin alone would be too fast
      const plan = () => {
        const dir = Math.sign(add); if (sg && dir !== sg) return null;
        const tgt2 = (sg ? target : th0 + aim) + TAU * add, sh = nShape || shape, Is = poseInertia(sh === 'layout' && Math.abs(saltos + add) > 1 ? 'tuck' : sh);
        // A single flip from a jump can start at the apex. Give the body enough time
        // to tuck and open, but leave a late press for the next take-off.
        if (spring && !sg && Math.abs(add) === 1 && !tw) {
          if (c.v[1] < -0.8) return null;
          const contact = tgt2 + (def.aim || 0) * face();
          const duration = Math.max(tr, 0.55);
          const vy = tr < duration ? (groundY + LAND_H - c.p[1]) / duration + G * duration / 2 : null;
          const Lneed = dir * (contact - thB) * Is / (duration - 0.16);
          return { dir, tgt2: contact, sh, Lneed, Lcur: 0, vy };
        }
        const spinBudget = arcade ? 1.18 + arcade * 0.02 : 1;
        const boost = mode.tol > 1 ? (mode.power > 1.2 ? 3 : 1.7) : 1.08, wMax = mode.tol > 1 ? (mode.power > 1.2 ? 18 : 15.5 * spinBudget) : 0, Lcur = Math.max(0, dir * sp.L);
        let tA = tr - 0.14, vy = null;
        if (tA >= 0.2) { const Ln = dir * (tgt2 - thB) * Is / tA; if (Ln <= Lcur * boost || Ln / Is <= wMax) return { dir, tgt2, sh, Lneed: Ln, Lcur, vy }; }
        if (!wMax || c.v[1] <= 0.5) return null;
        tA = dir * (tgt2 - thB) / (wMax * 0.92); const t2 = tA + 0.14, dy = groundY + LAND_H - c.p[1];
        vy = (dy + 0.5 * G * t2 * t2) / t2; if (vy > (mode.power > 1.2 ? 7.5 : 6.4) * Math.sqrt(sb.air)) return null;
        return { dir, tgt2, sh, Lneed: dir * (tgt2 - thB) * Is / tA, Lcur, vy: Math.max(vy, c.v[1]) };
      };
      const pl = add ? plan() : null;
      if (add && !pl) { if (!sg || (!tw && (!nShape || nShape === shape))) return false; add = 0; }
      if (add) {
        const { dir, tgt2, sh, Lneed, Lcur, vy } = pl;
        if (Lneed > Lcur || vy !== null) { const v = toLane(c.v); nudge({ vx: v[0], vy: vy ?? v[1], vz: v[2], L: dir * Math.max(Lneed, Lcur) }, 1); if (vy !== null) res.T = t + timeTo(groundY + LAND_H); }
        // Judge the flip by the shape used during rotation, even after a long straight jump.
        if (spring && !sg) {
          for (const pose in shapeT) delete shapeT[pose];
          res.shapeTime = 0;
        }
        saltos += add; target = tgt2; sg = dir; as.steer.target = target; res.extra = (res.extra || 0) + def.saltos;
        shape = sh === 'layout' && Math.abs(saltos) > 1 ? 'tuck' : sh; open = false; half = false; saved = false; res.ideal = undefined; res.opened = null;
      } else {
        const sh = tw && !nShape ? shape : nShape || shape, changed = sh !== shape;
        if (!changed && !tw) return false;
        if (sg && changed) { // the new shape must still get the rotation round (a little help in Fun, more in Crazy)
          const tA = tr - 0.14, Ln = sg * (target - thB) * poseInertia(sh) / Math.max(0.05, tA), Lc = Math.max(0, sg * sp.L);
          if (Ln > Lc * 1.06) { if (tA < 0.2 || Ln > Lc * (mode.tol > 1 ? (mode.power > 1.2 ? 3 : 1.7) : 1.06)) return false; const v = toLane(c.v); nudge({ vx: v[0], vy: v[1], vz: v[2], L: sg * Ln }, 1); }
        }
        if (changed) { shape = sh; if (open && tr > 0.32) { open = false; res.opened = null; } }
      }
      if (tw) {
        if (tr < 0.3 + 0.18 * tw) { if (!add) return false; }
        else { phA = as.phiRef; ph1 += TAU * tw; tw0 = t; twT = tr * 0.74; twists += tw; res.twists = twists; }
      }
      res.shape = shape; res.morph = (res.morph || []).concat(def.id);
      emit('morph', { id: def.id, saltos: saltos * face(), twists, shape });
      return true;
    } };
    while (true) {
      const c = com(), tr = timeTo(groundY + LAND_H, c), sp = spin(c);
      if (t > 0.1 && touch.feet) break;
      if (t > 9) break;
      res.peakY = Math.max(res.peakY, c.p[1] - groundY);
      if (!cued && c.v[1] < 0 && tr < 0.4) { cued = true; emit('cue', { what: 'landing', in: tr }); }
      thB += sp.w * dt; as.steer.theta = thB;
      as.steer.open = open; as.steer.k = open || tr < 0.22 ? (input ? Math.max(mode.air, 0.75) : mode.air) : 0; // a player-timed opening gets a little more help
      if (live) { const wo0 = sp.L / I_PREP, pe = saltos ? sg * (thB + wo0 * tr - target) : 0; res.pe = pe; st.livePe = pe; st.liveWin = LW0 + LW1 * fg; as.steer.k = open && Math.abs(pe) < LW0 + LW1 * fg ? LK0 + LK1 * fg : 0; }
      if (input) { // player-controlled: { shape: 'tuck'|'pike'|'layout'|..., open: bool, twist: turns per second (optional) }
        const i = input(); shape = i.shape || shape;
        // left too late: he opens by himself once he would over-rotate too far to save (later in Realistic) (costs a step or worse, not a crash on his back)
        const wo = sp.L / I_PREP;
        if (!live && !saved && saltos !== 0 && t > 0.12 && sg * (thB + wo * tr + (sp.w - wo) * OPENT - target) > 0.8 - 0.9 * (mode.tol - 1)) { saved = true; res.saved = true; }
        if (res.ideal === undefined && saltos !== 0 && t > 0.12 && sg * (thB + wo * tr + (sp.w - wo) * OPENT - target) >= 0) res.ideal = t; // when he would have opened by himself
        const auto = i.open === undefined && (saltos === 0 ? tr < 0.2 : sg * (thB + wo * tr + (sp.w - wo) * OPENT - target) >= 0 && t > 0.12); // no open given: he opens by himself, the player only shapes or twists
        const was = open; open = live ? !!i.open || (saltos === 0 && tr < 0.13) : (i.open === undefined ? open || auto : !!i.open) || saved || (tr < 0.13); if (open && !was && res.opened === null) res.opened = t;
        if (i.twist !== undefined) { as.phiRate = TAU * i.twist; as.phiRef += as.phiRate * dt; }
      } else if (!open) {
        const wo = sp.L / I_PREP, pred = thB + wo * tr + (sp.w - wo) * OPENT; // 0.08 s: extra turn while opening
        if (saltos === 0 ? tr < 0.2 : (sg * (pred - target) >= 0 && t > 0.12) || tr < 0.13) { open = true; res.opened = t; }
      }
      // A second-flight tap can spend the remaining rise on one axial turn.
      // Leave the somersault target and the player's opening timing alone.
      if (bonusTwist && !twists && !open && c.v[1] > 0 && tr >= 0.48 && bonusTwist()) {
        phA = as.phiRef; ph1 = phA + TAU;
        tw0 = t; twT = tr * 0.68;
        twists = res.twists = 1;
      }
      // twist reference
      let twisting = false;
      if (twists && !(input && input().twist !== undefined)) {
        const k = smooth((t - tw0 - 0.05) / Math.max(0.2, twT));
        const next = phA + (ph1 - phA) * k; as.phiRate = (next - as.phiRef) / dt; as.phiRef = next;
        twisting = k < 0.93;
      }
      // opened early: stay half closed until the rotation left fits a full stretch (what a gymnast does by feel)
      let again = false;
      if (open && saltos !== 0 && tr > 0.2) {
        const short = sg * (target - (thB + sp.L / I_PREP * tr)); half = (!live || fg > 0.5) && short > (half ? 0.05 : 0.2);
        again = input && !live && mode.tol > 1 && sg * (target - (thB + sp.L / I_HALF * tr)) > 0.15; // Fun and Crazy: far too early, so he closes up again by himself
      } else half = false;
      // An early release can delay the opening. Keep straight-leg skills
      // recognisable during that wait rather than folding into a tuck.
      const pending = shape === 'pike' || shape === 'layout' ? shape : 'halfOpen';
      // In a full-in dismount, twist on a long axis during the first flip.
      // Draw the knees in as that twist finishes to speed up the second flip.
      const twistPose = fullIn ? t < T * 0.35 : twisting && shape === 'layout';
      // Keep the long reaching line visible even on an immediate twist.
      const reach = superman && t < T * (twistPose ? 0.28 : 0.62);
      const want = open ? (again ? shape : half ? pending : 'prep') :
        t < 0.07 ? 'set' : reach ? 'superman' : twistPose ? 'twist' : shape;
      if (want !== cur) { cur = want; setPose(want, { gain: want === 'prep' ? 1.3 : 1.7, blend: want === 'prep' || want === 'halfOpen' ? 0.16 : want === 'set' ? 0.08 : 0.2 }); }
      if (!open) { res.shapeTime += dt; if (t > 0.07) shapeT[shape] = (shapeT[shape] || 0) + dt; }
      t += dt; yield;
    }
    if (input && input().twist !== undefined) { res.twists = (as.phiRef - ph0) / TAU; as.phiRef = Math.PI * Math.round(as.phiRef / Math.PI); res.twistErr = st.phi - as.phiRef; }
    else { as.phiRef = ph1; res.twistErr = st.phi - ph1; }
    as.phiRate = 0; as.steer = null; fl = null; st.livePe = null;
    res.rot = (st.theta - th0) / TAU; res.err = st.theta - (th0 + TAU * saltos); res.air = t;
    // what the body really did, for naming the trick: the shape held longest, somersaults to the nearest quarter (in his own forward sense), twists to the nearest half
    res.actual = actual(); res.shape = saltos === 0 && !res.shaped ? res.shape : res.actual.shape;
    return res;
  }
  // Landing on the feet: absorb, balance, judge. Returns the landing record.
  const STEP_T = 0.12, STEP_E = 0.42;
  function* land(res = {}, { lean } = {}) {
    st.phase = 'land'; landRes = res;
    emit('touchdown', { impact: -com().v[1] });
    if (sb.bounce > 1 && !queue.length) { // sandbox: he bounces a few times before the landing counts
      let imp = -com().v[1]; const r = Math.min(0.9, 0.6 * (sb.bounce - 1));
      for (let i = 0; i < 5 && imp * r > 0.8; i++) {
        st.phase = 'bounce'; setPose('layout', { gain: 1.3, blend: 0.12 }); as.att = 'full'; as.strength = 2; as.com = 0; as.steer = null; as.thetaRef = upright(st.theta);
        yield* launch({ vy: imp * r, vz: toLane(com().v)[2] * 0.5, w: 0, fixed: true }, 0.07);
        let tb = 0; while (!(touch.feet && tb > 0.08) && tb < 6) { tb += dt; if (timeTo(groundY + LAND_H, com()) < 0.18) setPoseOnce('prep', { blend: 0.12 }); yield; }
        imp = -com().v[1]; emit('touchdown', { impact: imp, bounce: i + 1 });
      }
      st.phase = 'land';
    }
    // A feet-first overrotation can run straight into a roll. Preserve the
    // measured flight, never credit a second trick or rescue a head-first miss.
    const arcade = opts.arcadeLevel?.() > 0;
    const live = (arcade || opts.livePlay?.()) && opts.landingSteps !== false;
    // Extra room for feet-first landings. Wall, body and shin collisions
    // still interrupt the runner, even while the athlete tries to save it.
    const stepLimit = Math.min(0.4 * mode.tol, STEP_E) * (arcade ? 1.6 : 1);
    const tiltLimit = arcade ? 0.36 : 0.28;
    const forgiveness = clamp((mode.tol - 1) / 0.4, 0, 1);
    if (live && touch.feet && !touch.body && res.saltos && !curDef?.apparatus && !queue.length) {
      const pitch = (st.theta - upright(st.theta)) * face(), c = com();
      if (pitch > (arcade ? 0.66 : 0.72) && pitch < (arcade ? 1.32 : 0.91 + 0.3 * forgiveness) &&
          Math.abs(st.tilt) < (arcade ? 0.3 : 0.23) && toLane(c.v)[2] * face() > (arcade ? 0.35 : 0.55) &&
          spin(c).w * face() > 0.25) {
        ground();
        yield* rollSkill({ dir: 1, save: true });
        for (let t = 0; t < 0.35 && !touch.feet; t += dt) yield;
        const up = touch.feet && !touch.body && Math.abs(st.theta - upright(st.theta)) < 0.5;
        res.peak = pitch;
        if (up) Object.assign(res, { landing: 'large step', ded: 0.5, recovery: 'Great save', rollOut: true });
        else Object.assign(res, { landing: 'fall', ded: 1 });
        return res;
      }
    }
    // Load the knees on impact before rising to the finish.
    const load = clamp((-com().v[1] - 1.2) / 4.8, 0, 1);
    setPose({ ...POSES.land, hip: -0.68 - 0.18 * load, kn: 0.98 + 0.23 * load,
      an: -0.35 - 0.08 * load, sh: -1.35 - 0.2 * load }, { gain: 1.4, blend: 0.1 });
    st.pose = 'land'; // retain the existing landing corrections
    ground(0, 0); if (lean !== undefined) as.lean = lean;
    if (mode.cap) for (const p of list) {
      const v = p.body.linvel(), w = p.body.angvel();
      p.body.setLinvel({ x: v.x * 0.5, y: Math.max(v.y, -mode.cap), z: v.z * 0.5 }, true);
      p.body.setAngvel({ x: w.x * 0.4, y: w.y * 0.4, z: w.z * 0.4 }, true);
    }
    { const a = parts.footL.body.translation(), b = parts.footR.body.translation(); res.feetApart = Math.hypot(a.x - b.x, a.z - b.z) - 0.18; }
    res.hands = false;
    let peak = 0, t = 0, up = false, fin = false, adj = false, dir = 1, stepped = false; const watch = queue.length ? 0.3 : 0.6, lateFwd = toLane(com().v)[2] * face() > 0.3;
    while (t < watch) {
      if (touch.hands) res.hands = true;
      const k = Math.min(1, t / 0.06) * mode.assist; as.strength = k; as.com = k;
      if (t <= (opts.reboundGrace ?? 0.17) && t > 0 && !res.hands && (lateFwd ? punchNext() : reboundNext())) { res.landing = 'rebound'; res.ded = 0; res.late = t; res.peak = peak; lateRebound = lateFwd ? 'punchF' : 'rebound'; return res; } // a move queued just after touchdown still rebounds
      if (!up && t > 0.13 + (queue.length ? 0 : 0.06 * load)) { up = true; setPose('stick', { gain: 1.3, blend: 0.24 }); as.lean = null; }
      // a clean landing flows straight on up: legs straighten and the arms carry on rising to the finish
      // slightly off balance but holding it: one foot shifts a little on its own to settle (no step, no deduction)
      if (!adj && t > 0.2 && peak > 0.1 * mode.tol && peak < 0.4 * mode.tol && asymK) { adj = true; res.adjust = true; st.adjust = { side: rnd() < 0 ? -1 : 1, t: 0, T: 0.26, reach: -0.1 * dir, out: 0.07 }; }
      if (up && !fin && t > (adj ? 0.5 : 0.34) && peak < 0.3 * mode.tol && !queue.length) { fin = true; setPose('salute', { gain: 1.2, blend: 0.34 }); }
      const err = Math.abs((st.theta - as.thetaRef) * face() - as.leanNow) + Math.abs(st.tilt);
      if (t > 0.05 && err > peak) { peak = err; dir = Math.sign((st.theta - as.thetaRef) * face() - as.leanNow) || 1; }
      // Catch a steep lean earlier with a long lunge. A sideways collapse
      // or a completely missed rotation still trips the normal fall check.
      if (live && t > 0.05 && peak > 0.76 && peak < (arcade ? 1.4 : 0.94 + 0.26 * forgiveness) &&
          Math.abs(st.tilt) < tiltLimit && touch.feet && !touch.body && !res.hands) {
        stepped = true;
        res.recovery = arcade ? 'Lucky Save' : 'Recovered';
        if (arcade) res.luckySave = true;
        break;
      }
      if (t > STEP_T && peak >= stepLimit && opts.landingSteps !== false) { stepped = true; break; } // off balance: a foot goes out to catch him straight away, before the lean looks impossible
      if (peak > (arcade ? 1.4 : Math.min(mode.fall + 0.35, mode.power > 1.2 ? 1.2 : 1.05))) { res.landing = 'fall'; res.ded = 1.0; res.peak = peak; return res; }
      t += dt; yield;
    }
    res.peak = peak;
    if (peak < (arcade ? stepLimit : 0.4 * mode.tol) && !stepped) { res.landing = 'stuck'; res.ded = 0; }
    else if (!res.recovery && peak < 0.65 * mode.tol) { res.landing = 'small step'; res.ded = 0.1; }
    else { res.landing = 'large step'; res.ded = 0.3; }
    if (res.landing !== 'stuck' && opts.landingSteps !== false) yield* landingStep(dir * face(), res.landing === 'large step');
    return res;
  }
  // a visible step (or bigger lunge) out of an off-balance landing; s = +1 down the lane, -1 back up it
  function* landingStep(s, big) {
    // two quick walking steps in the direction he is falling: the first catches him, the second brings the feet together
    st.phase = 'step'; st.stumble = s; emit('step', { big, dir: s }); // st.stumble: +1 stepping forward (over-rotated), -1 back (under-rotated), 0 otherwise; the view shows its oops cues while it is set
    const scramble = big && opts.arcadeLevel?.() > 0;
    const f = s * face(), v0 = scramble ? 2.25 : big ? 1.5 : 1.0, T = scramble ? 0.82 : big ? 0.62 : 0.5;
    legsCollide(true); as.att = 'full'; as.strength = 2.2; as.com = 0; as.steer = null; as.on = 'feet'; as.thetaRef = upright(st.theta);
    // Catch the balance from the actual hip height after compression.
    as.hover = 0; as.lift = 0.25;
    const y0 = Math.max(0.78, parts.pelvis.body.translation().y - groundY), pose = { ...cmd.pose }; cmd.pose = pose; cmd.gain = 1.5; cmd.w = 6 / 0.08; st.pose = 'step';
    for (const J of joints) J.boostTo = 1;
    const arm0 = {}; for (const J of joints) if (/^(sh|ab|el)/.test(J.name)) arm0[J.name] = J.pos;
    let p = 0.52; // start with a foot just leaving the floor
    for (let t = 0; t < T; t += dt) {
      const k = t / T, v = v0 * Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 0.7 * (k < 0.87 ? 1 : 0);
      as.lean = 0.04 * f; as.drive = { vz: v * s, max: 700 }; as.liftY = y0 + (0.9 - y0) * smooth(k);
      gait(pose, p, Math.max(0.05, v), as.lean, as.liftY - 0.165, f); p += (scramble ? 2 : 1) / T * dt;
      // arms out for balance; stepping backward they circle back and up, one a little after the other
      for (const [sd, ph] of [['L', 0], ['R', 0.9]]) { const c = f < 0 ? Math.sin(TAU * 1.3 * k + ph) * (1 - k) : 0; const m = smooth(t / 0.28); pose['sh' + sd] = arm0['sh' + sd] + (-1.9 + 0.8 * c - arm0['sh' + sd]) * m; pose['ab' + sd] = arm0['ab' + sd] + (0.55 + 0.25 * Math.abs(c) - arm0['ab' + sd]) * m; pose['el' + sd] = arm0['el' + sd] + (-0.25 - 0.3 * Math.abs(c) - arm0['el' + sd]) * m; } // the arms travel there from where they were, they do not jump
      pose.spine = 0.05; pose.neck = 0;
      yield;
    }
    legsCollide(true); as.hover = 0; as.drive = null; as.lean = null;
    setPose('stick', { gain: 1.2, blend: 0.25 }); as.com = mode.assist;
    for (let t = 0; t < 0.22; t += dt) { as.lift = 1 - t / 0.22; yield; }
    as.lift = 0; st.stumble = 0;
  }
  let lateRebound = false, resultDone = false, landRes = null, fl = null, skillT0 = 0, ctxEntry = 'stand', cut = false, skipNext = 0, linkNow = false;
  function* recover(pose = 'stand', t = 0.45) {
    if (lateRebound) return;
    const k = queue.length ? 0.35 : 0.75; // straight on to the next move when there is one
    st.phase = 'recover'; ground(1.6); setPose(pose, { blend: 0.3 * (queue.length ? 0.7 : 1) });
    if (pose === 'salute' && !queue.length) { // present, then the arms come down sideways rather than chopping forward
      yield* wait(t * k * 0.7); setPose('armsOpen', { blend: 0.34 }); yield* wait(0.2); setPose('stand', { blend: 0.34 }); yield* wait(0.12);
    } else yield* wait(t * k);
  }
  function finish(def, res) {
    res.id = def.id; res.name = def.name; res.fig = def.fig; if (linkNow) res.link = true;
    // Keep scoring tied to the original skill. Neither a rescue roll nor
    // the extra steps award their own trick or recharge the meter twice.
    if (opts.arcadeLevel?.() > 0) {
      if (res.landing === 'fall') {
        res.grade = 'Crash';
        delete res.luckySave;
      } else if (res.rollOut) res.grade = 'Rollout';
      else if (res.peak != null && ['stuck','small step','large step'].includes(res.landing)) {
        res.grade = res.hands || res.recovery || res.landing !== 'stuck' ? 'Saved'
          : res.peak < 0.21 && !res.ded && Math.abs(res.twistErr || 0) < 0.35 ? 'Perfect' : 'Stuck';
      }
    }
    res.ok = res.landing !== 'fall'; st.lastResult = res; resultDone = true;
    emit('result', { result: res });
    return res;
  }
  const FALL = { still: 0.1, tmin: 0.3, v: 1.0 };
  function* goFall(reason) {
    st.ragdoll = true; st.stumble = 0; st.phase = 'fall'; emit('fall', { reason }); armsCollide(true); legsCollide(true); as.hover = 0; as.drive = null; as.hold = null; st.adjust = null; // whatever he was in the middle of (a landing step has the leg colliders off) is over
    queue.length = 0;
    setPose('limp', { gain: 0.012, blend: 0.12 });
    as.att = 'off'; as.steer = null; as.lift = 0;
    let still = 0, t = 0, down = false; const ph = rnd() * 3, fun = opts.funnyFalls !== false;
    const pose = { ...cmd.pose }; cmd.pose = pose; st.pose = 'flail';
    const arcade = opts.arcadeLevel?.() > 0;
    let drop = 0, impactAt = 0;
    while (t < 5 && (still < FALL.still || t < FALL.tmin)) {
      const c = com(); still = down && Math.hypot(...c.v) < FALL.v ? still + dt : 0;
      if (!down) drop = Math.max(drop, -c.v[1]);
      if (!down && (touch.body || touch.hands) && t > 0.05) {
        down = true;
        if (arcade) {
          impactAt = t;
          // One elastic return, capped at 32 cm. Apply the same delta-v
          // to all segments so the joints keep their angular momentum.
          const kick = clamp(drop * 0.52 - Math.max(0, c.v[1]), 0, 2.5);
          if (drop > 1.5 && kick > 0) {
            for (const p of list) p.body.applyImpulse({ x: 0, y: p.mass * kick, z: 0 }, true);
            emit('bounce', { speed: kick });
          }
        }
        emit('splat', { impact: Math.hypot(...c.v) });
      }
      // going over: arms windmill and legs pedal, each side out of step, until he hits the floor; then he flops, with one last twitch of the legs
      const k = fun ? (down ? Math.max(0, 1 - (t - impactAt) * 2.2) * (arcade ? 0.62 : 0.35) : 1) : 0;
      cmd.gain = 0.012 + 0.2 * k;
      for (const [sd, o] of [['L', 0], ['R', 2.1]]) {
        pose['sh' + sd] = -0.3 + k * (-1.3 + 1.5 * Math.sin(19 * t + ph + o)); pose['el' + sd] = -0.4 - 0.5 * k * (1 + Math.sin(23 * t + o));
        pose['ab' + sd] = 0.1 + 0.7 * k; pose['hip' + sd] = -0.2 - k * (0.5 + 0.6 * Math.sin(15 * t + ph + o + 1)); pose['kn' + sd] = 0.3 + k * (0.7 + 0.6 * Math.sin(15 * t + ph + o));
      }
      t += dt; yield;
    }
    if (opts.autoGetUp === false) { while (!st.wantUp) yield; }
    st.wantUp = false;
    yield* getUp();
  }
  // Getting up the way a person does: from the back he sits up, tucks the feet in and rocks forward onto them; from the front he
  // pushes up on the hands and draws the knees under; then both rise from a deep squat. No lift until the feet are under him.
  function* getUp() {
    st.phase = 'getup'; st.ragdoll = false;
    as.phiRef = Math.PI * Math.round(st.phi / Math.PI); as.phiRate = 0; // face the nearest way along the lane
    const d = face(), up = upright(st.theta), e0 = clamp(st.theta - up, -1.9, 1.9), prone = e0 * d > 0;
    const y0 = Math.max(0.1, parts.pelvis.body.translation().y - groundY);
    as.att = 'full'; as.thetaRef = st.theta; as.lean = 0; as.com = 0; as.steer = null; as.on = 'feet'; as.liftY = y0; as.lift = 0; as.strength = 0;
    const pace = opts.arcadeLevel?.() > 0 ? 0.55 : 1;
    const ramp = function* (T, f) { T *= pace; for (let t = 0; t < T; t += dt) { f(smooth(t / T), t); yield; } f(1, T); };
    emit('getUp', { from: prone ? 'front' : 'back' });
    if (prone) {
      // hands under the shoulders, press the chest up
      setPose({ spine: -0.15, neck: -0.35, sh: -1.35, ab: 0.25, el: -1.7, hip: -0.1, kn: 0.15, an: 0.6 }, { gain: 0.8, blend: 0.4 });
      yield* ramp(0.2, k => { as.strength = 0.8 * k; });
      setPose({ spine: -0.25, neck: -0.4, sh: -1.3, ab: 0.2, el: -0.25, hip: -0.25, kn: 0.3, an: 0.3 }, { gain: 1.2, blend: 0.5, stiff: ARMS });
      yield* ramp(GU.a, k => { as.strength = 0.8 + 1.0 * k; as.thetaRef = up + e0 * (1 - 0.22 * k); as.lift = 0.5 * k; as.liftY = y0 + (0.3 - y0) * k; });
      // knees come under, weight back onto the feet, hands still on the floor
      setPose({ spine: 0.5, neck: 0.1, sh: -1.25, ab: 0.2, el: -0.2, hip: -2.15, kn: 2.35, an: -0.5 }, { gain: 1.2, blend: 0.55 });
      const e1 = e0 * 0.78;
      yield* ramp(GU.b, k => { as.strength = 1.8 + 0.4 * k; as.thetaRef = up + e1 * (1 - k); as.lean = 1.0 * k; as.lift = 0.5 + 0.4 * k; as.liftY = 0.3 + 0.06 * k; as.com = touch.feet ? 1.2 * k : 0; });
    } else {
      // sit up, hands on the floor beside the hips, knees bending
      setPose({ spine: 0.45, neck: 0.35, sh: 0.45, ab: 0.3, el: -0.3, hip: -1.25, kn: 1.3, an: 0.1 }, { gain: 0.9, blend: 0.55 });
      yield* ramp(GU.a + 0.12, k => { as.strength = 1.8 * k; as.thetaRef = up + e0 + (-0.45 * d - e0) * k; as.lift = 0.35 * k; as.liftY = y0 + (0.14 - y0) * k; });
      // feet tuck in close, arms reach forward, rock over the feet
      setPose({ spine: 0.5, neck: 0.15, sh: -1.2, ab: 0.15, el: -0.2, hip: -2.15, kn: 2.4, an: -0.5 }, { gain: 1.2, blend: 0.5 });
      yield* ramp(GU.b, k => { as.strength = 1.8 + 0.4 * k; as.thetaRef = up - 0.45 * d * (1 - k); as.lean = 1.0 * k; as.lift = 0.35 + 0.55 * k; as.liftY = 0.14 + 0.22 * k; as.com = touch.feet ? 1.2 * k : 0; });
    }
    // rise from the squat: legs push, trunk comes up last, arms hang then settle
    setPose('crouch', { gain: 1.0, blend: 0.5 });
    yield* ramp(GU.c * 0.5, k => { as.lean = 1.0 + (0.55 - 1.0) * k; as.liftY = 0.36 + 0.3 * k; as.com = 1.4; as.lift = 0.9; });
    setPose('stand', { gain: 1, blend: 0.5 });
    yield* ramp(GU.c * 0.5, k => { as.lean = 0.55 * (1 - k); as.liftY = 0.66 + 0.31 * k; as.com = 1.6; as.lift = 0.9 * (1 - k * k); });
    as.lift = 0; as.lean = null; ground(1.6);
    emit('gotUp', {}); st.phase = 'recover';
    if (opts.funnyFalls !== false) { // shakes his head clear as he straightens (does not hold anything up: a queued move starts over it)
      const p2 = { ...cmd.pose }; cmd.pose = p2;
      for (let t = 0; t < 0.4 * pace && !queue.length; t += dt) { p2.neck = 0.3 * Math.sin(t * 34) * (1 - t / (0.4 * pace)); yield; }
      p2.neck = 0;
    }
  }
  const GU = { a: 0.33, b: 0.4, c: 0.46 }; // quick but still through every stage: about 1.5 s from the floor to standing

  // ----- skills -----
  // Each skill: { name, fig (official wording), entry: which states it can start from, run }.
  // run(def, o, ctx) is a generator; ctx.entry is 'stand' or 'rebound'; it returns 'stand' or 'rebound'.
  // 'rebound' = two-foot punch travelling backward, 'punchF' = two-foot punch travelling forward, 'hurdle' = running step onto one leg
  const nextTakes = e => queue.length && SKILLS[queue[0].id].entry.includes(e);
  // Which way a move travels: +1 forward, -1 backward, 0 on the spot. Used to keep the momentum between moves.
  const travelOf = def => def.dir ?? (def.run === saltoSkill ? (def.saltos ? (def.front || def.saltos > 0 ? 1 : -1) : 0) : 0);
  const nextDef = () => queue.length && queue[0].id ? SKILLS[queue[0].id] : null;
  // bounce out of a backward landing: the next move takes a rebound, or it goes forward (he turns in the bounce and carries on)
  const reboundNext = () => { const n = nextDef(); return !!n && !n.apparatus && (n.entry.includes('rebound') || (opts.autoLink !== false && travelOf(n) > 0)); };
  // bounce out of a forward landing: the next move takes a punch, or it goes backward (a round-off turns him)
  const punchNext = () => { const n = nextDef(); return !!n && !n.apparatus && (n.entry.includes('punchF') || n.entry.includes('hurdle') || (opts.autoLink !== false && travelOf(n) < 0)); };
  // The link between a backward move and a forward one: a low bounce with a half turn, so he faces the way he is already travelling.
  function* turnLink(q) {
    const ph0 = as.phiRef, v = toLane(com().v)[2], wasFwd = q.m > 0, vz = q.m * face() * clamp(v * q.m * face(), 1.4, 3.0);
    st.phase = 'punch'; setPose('punch', { gain: 2.4, blend: 0.05 }); ground(0.6, 0);
    yield* launch({ vy: 2.5, vz, w: 0 }, 0.08);
    emit('link', { what: 'turn' });
    st.phase = 'air'; as.att = 'full'; as.strength = 2.2; as.lean = 0; setPose('set', { gain: 1.5, blend: 0.14 });
    for (let t = 0; t < 0.7 && !(touch.feet && t > 0.16); t += dt) { as.phiRef = ph0 + Math.PI * smooth(t / 0.3); if (t > 0.22) setPoseOnce('prep', { gain: 1.4, blend: 0.16 }); yield; }
    as.phiRef = ph0 + Math.PI;
    if (wasFwd) return nextTakes('rebound') ? 'rebound' : 'stand'; // now travelling backward
    return nextTakes('punchF') ? 'punchF' : nextTakes('hurdle') ? 'hurdle' : 'stand';
  }
  const LINKS = { corner: { id: 'cornerStep', run: cornerStep, link: true }, jog: { id: 'jogBack', run: jogBack, link: true }, turn: { id: 'turnLink', name: 'Half turn', entry: ['stand', 'rebound', 'punchF', 'hurdle'], run: turnLink, link: true } };
  function* saltoSkill(def, o, ctx) {
    const back = def.saltos <= 0 && !def.front, shape = o.shape || def.shape;
    const pw = clamp(typeof o.power === 'function' ? o.power() : o.power ?? 1, 0, 1); // take-off quality from the player's timing
    const P = mode.power * (mode.lift ?? 1) * (0.84 + 0.16 * pw), d = face(), saltos = def.saltos * d, aim = ((ctx.entry === 'rebound' || ctx.entry === 'punchF' ? def.aimR : undefined) ?? def.aim ?? 0) * d;
    let vy, vz, T;
    if (ctx.entry === 'rebound' || ctx.entry === 'punchF') {
      st.phase = 'punch'; setPose('punch', { gain: 2.4, blend: 0.05 }); ground(0.6, 0);
      vy = (def.vyR ?? def.vy + (def.saltos ? 0.6 : 0.3)) * P; vz = def.vzR ?? (def.saltos ? (back ? -1.4 : 1.4) : ctx.entry === 'punchF' ? 0.9 : -0.9); T = 0.09; // a jump just carries on the way he was travelling
    } else {
      st.phase = 'set'; ground(1.6); emit('cue', { what: 'takeoff', in: 0.37 }); setPose('crouch', { blend: o.quick ? 0.16 : 0.3 }); yield* wait(Math.max(0.03, (o.quick ? 0.13 : 0.26) - (ctx.skip || 0))); // one dip, arms swinging back, straight into the drive
      vy = def.vy * P; vz = def.vz ?? (back ? -0.5 : 0.7); T = 0.11;
      st.phase = 'push'; setPose(back ? 'push' : 'pushF', { gain: 2.2, blend: 0.08 }); ground(1.0, 0); as.lean = back ? -0.15 : 0.1;
    }
    const spring = !saltos && !def.twists ? airAssist : 0;
    if (spring) {
      vy *= 1 + 0.065 * spring;
      if (!vz) vz = 0.32 * spring;
    }
    // Sample momentum at the punch. Extra height comes from launch velocity,
    // with slightly lower gravity for longer trick windows on the way down.
    const arcade = opts.arcadeLevel?.() || 0;
    const scale = (1 - 0.05 * spring) * (arcade ? 0.90 : 1);
    if (arcade) vy *= 1.115 + 0.025 * arcade;
    const need = TAU * saltos + aim - (st.theta - upright(st.theta));
    const flightG = G * (arcade ? scale : 1);
    const flightT = (vy + Math.sqrt(vy * vy + 2 * flightG * 0.16)) / flightG;
    const L = def.saltos ? planSpin({ need, T: flightT, shape, I0: poseInertia('set') }) : 0;
    yield* launch({ vy, vz: vz * d, L }, T);
    // Keep the controller's ballistic forecast and Rapier in sync. Restore gravity
    // even when reset() or a fall closes the generator in mid-air.
    const gravity = G;
    let res;
    try {
      if (scale !== 1) {
        G *= scale;
        for (const p of list) p.body.setGravityScale(scale, true);
      }
      res = yield* flight({ saltos, twists: def.twists || 0, shape, aim, input: o.input, morphable: true, spring });
    } finally {
      if (scale !== 1) {
        G = gravity;
        fl = null; st.livePe = null;
        for (const p of list) p.body.setGravityScale(1, true);
      }
    }
    res.saltos = def.saltos + (res.extra || 0);
    const turned = Math.round(((res.actual && res.actual.twists) ?? def.twists ?? 0) * 2) % 2 !== 0, backOut = back !== turned; // a half or one and a half twist leaves him facing the way he travels: that landing is a forward one
    const exit = backOut ? 'rebound' : 'punchF';
    if ((backOut ? reboundNext() : punchNext()) && res.saltos) { finish(def, { ...res, landing: 'rebound', ded: 0 }); return exit; }
    yield* land(res);
    finish(def, res);
    if (res.landing === 'fall') return 'fall';
    const link = queue.length || spring;
    yield* recover(link ? 'stand' : 'salute', link ? 0.3 : 0.6);
    return 'stand';
  }
  function* handspringBack(def, o, ctx) {
    const th0 = upright(st.theta), d = face();
    if (ctx.entry === 'stand') {
      st.phase = 'set'; ground(1.2, 0); setPose('sit', { blend: o.quick ? 0.13 : 0.24 }); yield* wait(Math.max(0.03, (o.quick ? 0.15 : 0.3) - (ctx.skip || 0)));
    }
    st.phase = 'push'; setPose('arch', { gain: 2.3, blend: 0.1 }); ground(0.5, 0); as.lean = -0.5;
    yield* launch({ vy: 2.3, vz: -3.0 * d, w: -6.6 * d }, ctx.entry === 'stand' ? 0.13 : 0.08);
    st.phase = 'air'; as.att = 'air'; as.strength = 1; as.com = 0;
    as.steer = { target: th0 - 2.85 * d, h: groundY + 0.82, k: Math.max(0.6, mode.air) };
    let t = 0; while (!(touch.hands && t > 0.08) && t < 0.7) { t += dt; yield; }
    emit('hands', {});
    st.phase = 'block'; as.steer = null; setPose('snap', { gain: 2.3, blend: 0.14 });
    yield* launch({ vy: 1.9, vz: -2.7 * d, w: -8.2 * d }, 0.1);
    st.phase = 'air'; as.steer = { target: th0 + (-TAU + 0.25) * d, h: groundY + 0.8, k: Math.max(0.6, mode.air) };
    t = 0; while (!(touch.feet && t > 0.05) && t < 0.7) { t += dt; yield; }
    const res = { saltos: -1, twists: 0, shape: 'handspring', err: (st.theta - (th0 - TAU * d)) * d };
    if (reboundNext()) { finish(def, { ...res, landing: 'rebound', ded: 0 }); return 'rebound'; }
    yield* land(res, { lean: 0.35 });
    finish(def, res);
    if (res.landing === 'fall') return 'fall';
    yield* recover(queue.length ? 'stand' : 'salute', queue.length ? 0.3 : 0.6);
    return 'stand';
  }

  // ----- supported (slow) moves: the upright torque tracks a moving reference while hands or feet carry the weight -----
  const ARMS = { el: 5, sh: 3, ab: 3 };
  const quality = (res, dev) => { res.peak = dev; if (dev < 0.2 * mode.tol) { res.landing = 'stuck'; res.ded = 0; } else if (dev < 0.45 * mode.tol) { res.landing = 'small step'; res.ded = 0.1; } else { res.landing = 'large step'; res.ded = 0.3; } return res; };
  const FH = { vy: 2.3, vz: 2.2, w: 6.0, aim: 2.85 };
  const SNAP = { vy: 1.7, vz: 1.0, w: 8, lean: 0.3 };
  function* handstandSkill(def, o, ctx) {
    const d = face(), hold = o.hold ?? def.hold ?? 1.0; let th0 = upright(st.theta);
    let t = 0, dev = 0, back = false;
    if (ctx && ctx.entry === 'rebound' && !def.press && !def.backRoll) { // coming out of a backward move: carry on backwards, flic onto the hands and stop there
      back = true;
      st.phase = 'push'; setPose('arch', { gain: 2.3, blend: 0.1 }); ground(0.5, 0); as.lean = -0.5;
      yield* launch({ vy: FH.vy, vz: -FH.vz * d, w: -FH.w * d }, 0.08);
      st.phase = 'air'; as.att = 'air'; as.strength = 1; as.com = 0;
      as.steer = { target: th0 - FH.aim * d, h: groundY + 0.82, k: Math.max(0.6, mode.air) };
      while (!(touch.hands && t > 0.08) && t < 0.7) { t += dt; yield; }
      emit('hands', {});
      st.phase = 'support'; as.steer = null; as.att = 'full'; as.thetaRef = st.theta; as.strength = 2.8; as.lean = 0; as.on = 'hands'; as.com = 1.6; as.lift = 0.5; as.liftY = 1.0;
      setPose('handstand', { gain: 1.9, blend: 0.3, stiff: ARMS });
      const a0 = st.theta; th0 -= d * TAU;
      for (t = 0; t < 0.45; t += dt) { as.thetaRef = a0 + (th0 + d * Math.PI - a0) * smooth(t / 0.38); yield; }
      as.lift = 0.4;
    } else if (def.backRoll) { // backward roll that opens out through the hands to handstand
      st.phase = 'set'; ground(1.6); setPose('squat', { blend: 0.32 }); yield* wait(0.34);
      st.phase = 'roll'; st.allowBody = true; as.com = 0; as.lean = 0; as.strength = 2.6;
      setPose({ spine: 0.75, neck: 0.7, sh: -2.9, el: -1.3, hip: -2.3, kn: 2.4, an: 0.2 }, { gain: 1.5, blend: 0.25 });
      as.drive = { vz: -1.7 * d, max: 500 };
      const T = 0.8; let up = false;
      for (; t < T; t += dt) {
        as.thetaRef = th0 - d * (0.75 + (Math.PI - 0.75) * smooth(t / T));
        if (!up && t > T * 0.45) { up = true; emit('hands', {}); setPose('handstand', { gain: 1.9, blend: 0.34, stiff: ARMS }); as.on = 'hands'; as.com = 1.6; as.liftY = 1.0; as.drive = null; }
        if (up) as.lift = 1.1 * smooth((t - T * 0.45) / (T * 0.4));
        yield;
      }
      st.allowBody = false; th0 -= d * TAU; as.thetaRef = th0 + d * Math.PI; as.lift = 0.4;
      yield* wait(0.15);
    } else if (def.press) { // straddle press: fold, hands down, hips rise over the hands, legs close
      const f0 = def.fold0 ?? 0, Tf = f0 ? 0.4 : 0.8;
      st.phase = 'set'; ground(1.8); as.lean = 0; setPose('pressFold', { gain: 1.3, blend: f0 ? 0.3 : 0.9 });
      if (f0) { as.lift = 0.9; as.liftY = 0.72; }
      for (; t < 1.6 && !(touch.hands && t > (f0 ? 0.15 : 0.5)); t += dt) { as.thetaRef = th0 + d * (f0 + (2.1 - f0) * smooth(t / Tf)); yield; }
      emit('hands', {});
      st.phase = 'press'; as.on = 'hands'; as.com = 1.6; as.strength = 2.6; as.lift = 0.9; as.liftY = parts.pelvis.body.translation().y - groundY;
      setPose('pressMid', { gain: 1.6, blend: 0.8, stiff: ARMS });
      const a0 = as.thetaRef, y0 = as.liftY, Tp = def.fold0 ? 1.05 : 1.5;
      for (t = 0; t < Tp; t += dt) {
        const k = smooth(t / Tp); as.thetaRef = a0 + (th0 + d * Math.PI - a0) * k; as.liftY = y0 + (1.0 - y0) * smooth(t / (Tp * 0.8));
        if (t > Tp * 0.5) setPoseOnce('handstand', { gain: 1.8, blend: 0.7, stiff: ARMS });
        yield;
      }
      as.lift = 0.4; yield* wait(0.25);
    } else {
      st.phase = 'set'; ground(1.6); setPose('lunge', { blend: 0.32 }); yield* wait(0.36);
      st.phase = 'kick'; as.com = 0; as.strength = 2.6; as.lean = 0; setPose('kick', { gain: 1.6, blend: 0.4, stiff: ARMS });
      for (; t < 0.65 && !(touch.hands && t > 0.26); t += dt) { as.thetaRef = th0 + d * 2.75 * smooth(t / 0.5); yield; }
      emit('hands', {});
      st.phase = 'support'; as.on = 'hands'; as.com = 1.6; as.lift = 0.4; as.liftY = 1.0;
      setPose('handstand', { gain: 1.8, blend: 0.4, stiff: ARMS });
      const a0 = as.thetaRef;
      for (t = 0; t < 0.38; t += dt) { as.thetaRef = a0 + (th0 + d * Math.PI - a0) * smooth(t / 0.32); yield; }
    }
    st.phase = 'hold';
    const bal = yield* balanceHold(hold, o, w => { as.thetaRef = th0 + d * (Math.PI + 0.22 * w); dev = Math.max(dev, Math.abs(st.theta - as.thetaRef) + Math.abs(st.tilt)); });
    as.thetaRef = th0 + d * Math.PI;
    const exit=o.floorBridge?.exit;
    const holdData={shape:'handstand',hold};
    if(o.floorBridge && bal.held<hold)holdData.shortHold=true;
    if (def.rollOut || exit==='roll') { // tuck the head and roll forward out of the handstand
      st.phase = 'roll'; st.allowBody = true; as.com = 0; as.lean = 0; as.strength = 2.3; as.lift = 0.5; as.liftY = 0.6;
      setPose('ball', { gain: 1.4, blend: 0.42 }); as.drive = { vz: 1.7 * d, max: 500 };
      const T = 0.75;
      for (t = 0; t < T; t += dt) { as.thetaRef = th0 + d * (Math.PI + (Math.PI - 0.75) * smooth(t / T)); as.lift = 0.5 * (1 - smooth(t / (T * 0.5))); if (t > T * 0.75) setPoseOnce('squat', { gain: 1.3, blend: 0.22 }); yield; }
      st.phase = 'rise'; as.on = 'feet'; as.thetaRef = th0 + d * TAU; as.lean = 0.7; as.lift = 1; as.liftY = 0.5; as.drive = { vz: 1.0 * d, max: 400 };
      setPoseOnce('squat', { gain: 1.3, blend: 0.15 });
      for (t = 0; t < 0.6 && !(touch.feet && !touch.body && t > 0.12); t += dt) yield;
      as.drive = null; st.allowBody = false; as.lean = null;
      ground(2.0); as.lift = 0.6; as.liftY = 0.55; yield* wait(0.15);
      if (queue.length) { finish(def, holdResult(holdData, bal, dev)); return yield* rollExit(1); }
      setPose('stick', { blend: 0.32 }); as.liftY = 0.9; yield* wait(0.34); as.lift = 0;
      finish(def, holdResult(holdData, bal, dev));
      yield* recover('stand', 0.35);
      return 'stand';
    }
    if ((cut || exit==='snap' || (back && !exit) || (def.backRoll && queue.length)) && !bal.lost) { // a new move was asked for: snap down off the hands onto both feet and bounce straight into it
      st.phase = 'block'; as.lift = 0; setPose('snap', { gain: 2.2, blend: 0.16, stiff: ARMS });
      yield* launch({ vy: SNAP.vy, vz: -SNAP.vz * d, w: -SNAP.w * d }, 0.08);
      st.phase = 'air'; as.att = 'air'; as.strength = 1; as.steer = { target: th0 + d * 0.2, h: groundY + 0.82, k: Math.max(0.6, mode.air) };
      for (t = 0; !(touch.feet && t > 0.05) && t < 0.7; t += dt) yield;
      const res = holdResult({ ...holdData, snapDown: true }, bal, dev);
      if (reboundNext()) { finish(def, { ...res, landing: 'rebound', ded: res.recovery ? res.ded : 0 }); return 'rebound'; }
      const q0 = { landing: res.landing, ded: res.ded };
      yield* land(res, { lean: SNAP.lean });
      if (res.landing === 'fall') delete res.recovery;
      else if (!res.recovery || q0.ded > res.ded) Object.assign(res, q0);
      finish(def, res);
      if (res.landing === 'fall') return 'fall';
      yield* recover('stand', 0.35);
      return 'stand';
    }
    // step down: one leg reaches for the floor while the hands still carry him, then he stands up over it
    st.phase = 'down'; setPose(def.backRoll ? { neck: -0.3, sh: -3.05, hip: -1.9, kn: 0.15, an: -0.2 } : 'stepDown', { gain: 1.5, blend: 0.45, stiff: ARMS }); as.lift = 0.3; as.liftY = 0.95;
    for (t = 0; t < 0.9 && !(touch.feet && t > 0.25); t += dt * (cut ? 1.6 : 1)) { as.thetaRef = th0 + d * (Math.PI - 0.75 * smooth(t / 0.55)); yield; }
    const a1 = as.thetaRef; as.on = 'feet'; as.com = 1.3; as.lift = 0.9; as.liftY = 0.9;
    setPose(def.backRoll ? 'stick' : 'lunge', { gain: 1.2, blend: 0.5 });
    for (t = 0; t < 0.6; t += dt * (cut ? 1.6 : 1)) { as.thetaRef = a1 + (th0 - a1) * smooth(t / 0.48); as.lift = 0.9 * (1 - smooth((t - 0.35) / 0.25)); yield; }
    as.lift = 0;
    const res = holdResult(holdData, bal, dev);
    finish(def, res);
    yield* recover(queue.length ? 'stand' : 'salute', queue.length ? 0.35 : 0.6);
    return 'stand';
  }
  // A held balance. The wobble (-1..1, in st.wobble) grows on its own like a stick balanced on a finger; the player
  // (o.input().balance, -1..1) or the built-in balancer pushes it back. apply(w) moves the body. Past 1 the balance is lost.
  function* balanceHold(hold, o, apply) {
    let w = 0, vw = 0, peak = 0, t = 0; const ph = st.t * 1.7;
    const live = opts.livePlay?.();
    let corrected = false;
    emit('cue', { what: 'hold', in: 0, hold });
    for (; o.floorBridge ? !o.floorBridge.exit : t < hold; t += dt) {
      const { balance: u0, steady = 0 } = o.input?.() ?? {}, player = u0 !== undefined;
      const hard = (o.wobble ?? (player ? 1 : 0.45)) * (mode.balanceLoad ?? 1) / mode.tol;
      const n = 0.6 * Math.sin(3.1 * t + ph) + 0.4 * Math.sin(7.3 * t + 2.3 * ph);
      // Keep some damping through small corrections. A full slide takes over.
      const auto = clamp(-3 * w - 1.2 * vw, -1, 1);
      const assist = player ? steady * (1 - Math.abs(u0)) : 1;
      const u = player ? clamp(u0 + assist * auto, -1, 1) : auto;
      // Push against a severe lean to brake the fall. Assistance fades
      // toward centre and never acts for a passive or wrong-way thumb.
      const counter = live && player && w * u0 < 0 && Math.abs(u0) > 0.15;
      if (counter && Math.abs(w) > 0.62) corrected = true;
      const brake = counter ? clamp((Math.abs(w) - 0.35) * 3, 0, 1) * Math.max(0, mode.tol - 1) : 0;
      vw += (2.2 * w + 1.5 * hard * n + 5 * u - vw + brake * (6 * u - 3 * vw)) * dt; w += vw * dt;
      peak = Math.max(peak, Math.abs(w)); st.wobble = clamp(w, -1, 1); apply(st.wobble);
      if (Math.abs(w) > 1 || cut) break;
      yield;
    }
    const lost = Math.abs(w) > 1; st.wobble = 0;
    return { peak: Math.min(1, peak), lost, recovered: corrected && !lost && !cut && Math.abs(w) < 0.3, held: Math.min(hold, t) };
  }
  const holdResult = (res, bal, dev) => {
    quality(res, Math.max(dev * 0.6, bal.peak * 0.4 * mode.tol)); res.wobble = bal.peak; res.held = bal.held;
    if (bal.recovered) res.recovery = 'Recovered';
    if (bal.lost) { res.landing = 'large step'; res.ded = 0.3; res.lost = true; }
    return res;
  };
  // Scale / arabesque: balance on the left leg, free leg behind. opts.hold seconds (default 2).
  function* scaleSkill(def, o) {
    const hold = o.hold ?? def.hold ?? 2, lean = POSES[def.pose].lean;
    st.phase = 'set'; ground(1.8); as.on = 'footL'; as.lean = 0; setPose('salute', { blend: 0.32 }); yield* wait(0.32);
    // The needle folds much farther than a scale. Counter-rotate the support
    // hip with the lean so the planted foot stays underneath throughout.
    const needle = def.pose === 'mv_needle';
    function leanTo(angle) {
      as.lean = angle;
      if (needle) cmd.pose.hipL = -angle;
    }
    st.phase = 'lower'; as.strength = 2.4; setPose(def.pose, { gain: 1.2, blend: needle ? 0.375 : 0.8 });
    let t = 0, dev = 0;
    for (; t < 1.0; t += dt) { leanTo(lean * smooth(t / 0.85)); yield; }
    st.phase = 'hold';
    const bal = yield* balanceHold(hold, o, w => { as.lean = lean + 0.2 * w; dev = Math.max(dev, Math.abs(st.tilt) + Math.abs(st.theta - as.thetaRef - as.leanNow)); });
    st.phase = 'rise'; setPose('salute', { gain: 1.2, blend: bal.lost || cut ? 0.35 : needle ? 0.375 : 0.7 });
    const l0 = as.lean, Tr = bal.lost || cut ? 0.45 : 0.85;
    for (t = 0; t < Tr; t += dt) { leanTo(l0 * (1 - smooth(t / (Tr * 0.85)))); yield; }
    as.lean = null; ground(1.6);
    finish(def, holdResult({ shape: def.pose, hold }, bal, dev));
    yield* recover('stand', 0.35);
    return 'stand';
  }
  // Dive roll: a flat forward jump onto the hands, then roll out to the feet.
  function* diveRollSkill(def, o, ctx) {
    const d = face(), th0 = upright(st.theta), run = ctx.entry === 'punchF';
    const pw = clamp(typeof o.power === 'function' ? o.power() : o.power ?? 0.6, 0, 1);
    if (run) { st.phase = 'punch'; setPose('punch', { gain: 2.4, blend: 0.05 }); ground(0.6, 0); }
    else {
      st.phase = 'set'; ground(1.6); emit('cue', { what: 'takeoff', in: 0.37 }); setPose('crouch', { blend: 0.2 }); yield* wait(0.26);
      st.phase = 'push'; setPose('pushF', { gain: 2.2, blend: 0.08 }); ground(1.0, 0); as.lean = 0.2;
    }
    const vy = (2.3 + 1.0 * pw) * Math.min(mode.power, 1.2) * (mode.lift ?? 1), vz = run ? 3.0 : 2.0 + 0.6 * pw;
    const T = (vy + Math.sqrt(vy * vy + 2 * G * 0.42)) / G;
    yield* launch({ vy, vz: vz * d, L: d * (def.need ?? 2.05) / T * poseInertia('dive') }, run ? 0.09 : 0.11);
    st.phase = 'flight'; as.att = 'air'; as.strength = 1; as.com = 0; as.lean = null; as.steer = null;
    setPose('dive', { gain: 1.4, blend: 0.2, stiff: ARMS });
    let t = 0, peakY = 0;
    for (; t < 1.4 && !(touch.hands && t > 0.15); t += dt) { peakY = Math.max(peakY, com().p[1]); if (touch.feet && t > 0.3) break; yield; }
    emit('hands', {});
    st.phase = 'roll'; st.allowBody = true; as.att = 'full'; as.strength = 2.2; as.com = 0; as.lean = 0; as.thetaRef = st.theta;
    setPose('ball', { gain: 1.5, blend: 0.3 });
    as.drive = { vz: 2.2 * d, max: 500 };
    const a0 = st.theta, Tr = 0.62;
    for (t = 0; t < Tr; t += dt) { as.thetaRef = a0 + (th0 + d * (TAU - 0.75) - a0) * smooth(t / Tr); if (t > Tr * 0.7) setPoseOnce('squat', { gain: 1.3, blend: 0.22 }); yield; }
    st.phase = 'rise'; as.thetaRef = th0 + d * TAU; as.lean = 0.7; as.lift = 1; as.liftY = 0.5; as.drive = { vz: 1.0 * d, max: 400 };
    setPoseOnce('squat', { gain: 1.3, blend: 0.15 });
    for (t = 0; t < 0.6 && !(touch.feet && !touch.body && t > 0.12); t += dt) yield;
    as.drive = null; st.allowBody = false; as.lean = null;
    ground(2.0); as.lift = 0.6; as.liftY = 0.55; yield* wait(0.15);
    const dev = Math.abs((st.theta - as.thetaRef) * d - 0.75) + Math.abs(st.tilt);
    const res = quality({ shape: 'dive', peakY }, dev * 0.5);
    if (queue.length) { finish(def, res); return yield* rollExit(1); }
    setPose('stick', { blend: 0.32 }); as.liftY = 0.9; yield* wait(0.34); as.lift = 0;
    finish(def, res);
    yield* recover('stand', 0.35);
    return 'stand';
  }
  // leaving a roll in the squat with a move queued: straight on; if that move goes the other way, bounce so the half turn link can face him round
  function* rollExit(dirn) {
    const n = nextDef(); if (n && !n.apparatus && opts.autoLink !== false && travelOf(n) * dirn < 0) return dirn > 0 ? 'punchF' : 'rebound';
    if (mode.tol <= 1) { setPose('stick', { blend: RX.b }); as.liftY = 0.9; yield* wait(RX.t); as.lift = 0; } // Real: up onto the legs first, the take-off needs a firm base
    else skipNext = 0.12;
    return 'stand';
  }
  const RX = { b: 0.24, t: 0.18 };
  function* endoSkill(def, o) { // forward roll up to a straddle stand, press to a moment in handstand, roll out
    yield* rollSkill({ ...def, dir: 1, quiet: true });
    return yield* handstandSkill({ ...def, press: true, rollOut: true, fold0: 1.3, hold: 0.35 }, o);
  }
  function* rollSkill(def) {
    const d = face() * def.dir, th0 = upright(st.theta);
    if (!def.save) { st.phase = 'set'; ground(1.6); setPose('squat', { blend: 0.32 }); yield* wait(0.34); }
    st.phase = 'roll'; st.allowBody = true; as.com = 0; as.lean = 0; as.strength = 2.2;
    setPose('ball', { gain: 1.5, blend: 0.25 });
    as.drive = { vz: 1.9 * d, max: 500 };
    let t = 0; const T = 0.85;
    for (; t < T; t += dt) { as.thetaRef = th0 + d * (0.75 + (TAU - 1.5) * smooth(t / T)); if (t > T * 0.72) setPoseOnce('squat', { gain: 1.3, blend: 0.22 }); yield; }
    // rise: carry the speed up onto the feet
    st.phase = 'rise'; as.thetaRef = th0 + d * TAU; as.lean = 0.7; as.lift = 1; as.liftY = 0.5; as.drive = { vz: 1.0 * d, max: 400 };
    setPose('squat', { gain: 1.3, blend: 0.15 });
    for (t = 0; t < 0.6 && !(touch.feet && !touch.body && t > 0.12); t += dt) yield;
    as.drive = null; st.allowBody = false; as.lean = null;
    ground(2.0); as.lift = 0.6; as.liftY = 0.55; yield* wait(0.15);
    const dev = Math.abs((st.theta - as.thetaRef) * face() - 0.75) + Math.abs(st.tilt);
    const res = quality({ shape: 'roll' }, dev * 0.5);
    if (queue.length && !def.quiet && !def.save) { finish(def, res); return yield* rollExit(def.dir); } // the legs push straight up into the next move
    if (def.quiet) { // straight up into a folded straddle stand, weight still helped, ready to press
      setPose('pressFold', { gain: 1.3, blend: 0.4 }); as.lift = 0.9; as.lean = 0; const a0 = as.thetaRef;
      for (t = 0; t < 0.42; t += dt) { const k = smooth(t / 0.38); as.liftY = 0.55 + 0.17 * k; as.thetaRef = a0 + face() * 1.3 * k; yield; }
      return 'stand';
    }
    setPose('stick', { blend: 0.32 }); as.liftY = 0.9; yield* wait(0.34); as.lift = 0;
    if (def.save) return;
    finish(def, res);
    yield* recover('stand', 0.35);
    return 'stand';
  }
  const setPoseOnce = (p, o) => { if (st.pose !== p) setPose(p, o); };
  // Cartwheel / round-off: a quarter turn onto the hands, wheel through side handstand, turn out.
  function* wheelSkill(def, o, ctx) {
    const d = face(), th0 = upright(st.theta), ph0 = as.phiRef, round = !!def.round;
    const fast = ctx.entry === 'hurdle';
    const fwdOut = !round && !!nextDef() && travelOf(nextDef()) > 0; // cartwheel into a forward move: turn out to face the way he is going
    if (!fast) {
      st.phase = 'set'; ground(1.6); setPose('lunge', { blend: 0.3 }); yield* wait(0.32);
    } else ground(1.6, 0);
    st.phase = 'wheel'; as.com = 0; as.lean = 0; as.strength = 2.8; as.lift = !touch.feet || (!fast && Math.abs(com().v[1]) > 0.8) ? 0.6 : 0.6 * clamp((0.9 - (parts.pelvis.body.translation().y - groundY)) / 0.08, 0, 1); // from his feet the legs and arms carry the wheel with no helper lift; arriving in the air or deep in a landing he still gets it (to do: a real dive onto the hands)
    setPose('wheel', { gain: 1.7, blend: 0.3, stiff: ARMS });
    as.drive = { vz: (fast ? 3.8 : round ? 3.0 : 2.2) * d, max: 600 };
    const T = (round ? 0.62 : 0.95) * (fast ? 0.85 : 1), end = round ? 4.1 : 5.2; let t = 0, hands = false;
    for (; t < T; t += dt) {
      const k = t / T, a = end * (0.12 * k + 0.88 * smooth(k));
      as.thetaRef = th0 + d * a;
      as.phiRef = ph0 + (a < 3.3 ? Math.PI / 2 * smooth(a / 1.5) : Math.PI / 2 * (1 + (fwdOut ? -1 : 1) * smooth((a - 3.3) / (end - 3.3))));
      as.liftY = 0.95 + 0.3 * Math.sin(Math.min(a, Math.PI * 1.4) / 2) ** 2;
      if (!hands && touch.hands) { hands = true; emit('hands', {}); }
      if (round && a > 2.6) setPoseOnce('snap', { gain: 2.2, blend: 0.16, stiff: ARMS });
      if (!round && a > 4.0) setPoseOnce('wheelIn', { gain: 1.4, blend: 0.25 });
      yield;
    }
    as.phiRef = ph0 + (fwdOut ? 0 : Math.PI); as.lift = 0; as.drive = null;
    if (round) { // snap down: leave the hands and fly to the feet, travelling backward (he now faces the start)
      st.phase = 'block';
      yield* launch({ vy: 1.7, vz: 2.9 * d, w: 8.0 * d }, 0.08);
      st.phase = 'air'; as.att = 'air'; as.strength = 1; as.steer = { target: th0 + d * (TAU - 0.2), h: groundY + 0.82, k: Math.max(0.6, mode.air) };
      for (t = 0; !(touch.feet && t > 0.05) && t < 0.7; t += dt) yield;
      const res = { shape: 'roundoff', err: (st.theta - (th0 + TAU * d)) * d };
      if (o.inner) return 'rebound'; // used inside another move (round-off entry vault): no result of its own
      if (reboundNext()) { finish(def, { ...res, landing: 'rebound', ded: 0 }); return 'rebound'; }
      yield* land(res, { lean: 0.3 });
      finish(def, res);
      if (res.landing === 'fall') return 'fall';
    } else {
      st.phase = 'land'; ground(2.2, 1.2); as.thetaRef = th0 + d * TAU; setPose('lunge', { blend: 0.3 }); yield* wait(queue.length ? 0.24 : 0.45);
      finish(def, quality({ shape: 'cartwheel' }, Math.abs(st.theta - as.thetaRef) + Math.abs(st.tilt)));
    }
    yield* recover(queue.length ? 'stand' : 'salute', queue.length ? 0.35 : 0.6);
    return 'stand';
  }

  // ----- run and hurdle -----
  const LEG_COLLIDERS = ['shinL', 'shinR', 'footL', 'footR'];
  let legsOn = true;
  let armsOn = true;
  function armsCollide(on) { if (on === armsOn) return; armsOn = on; for (const n of ['uarmL', 'uarmR', 'farmL', 'farmR']) parts[n].collider.setCollisionGroups(on ? GROUP_GYMNAST : GROUP_REACH); }
  function legsCollide(on) { if (on === legsOn) return; legsOn = on; for (const n of LEG_COLLIDERS) parts[n].collider.setCollisionGroups(on ? GROUP_GYMNAST : GROUP_REACH); }
  // leg angles that put the ankle at (z forward, y below the hip); thigh 0.40 m, shin 0.41 m
  function legIK(pose, side, z, y, pitch) {
    const l1 = 0.40, l2 = 0.41, dd = Math.min(l1 + l2 - 0.005, Math.hypot(z, y));
    const kn = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - dd * dd) / (2 * l1 * l2), -1, 1));
    const hip = -(Math.atan2(z, -y) + Math.acos(clamp((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), -1, 1))) - pitch;
    pose['hip' + side] = hip; pose['kn' + side] = kn;
    return pitch + hip + kn; // shin angle in the world
  }
  // Running gait, feet placed by IK in the hip frame. Each leg: touch down just ahead of the hip, drive back to a straight leg behind it,
  // heel flicks up toward the seat, knee drives through high, then the foot reaches down for the next step. Short flight between steps.
  const RUNB = 0.07, RUNTRACK = true, TOEL = 0.17, RUNHO = 0.16, RUNCOL = true; // TOEL: ankle to toe (m). RUNHO: hip joint below the pelvis centre in the run. RUNCOL: feet and shins collide with the floor while running
  function gait(pose, p, v, lean, hipY, dirn = 1) {
    const f = clamp(0.9 + 0.25 * v, 1.7, 2.3), sf = clamp(0.62 * f / Math.max(v, 0.5), 0.2, 0.5), D = v * sf / f;
    const aF = 0.32 * D + (legsOn ? 0 : 0.03), aB = 0.68 * D, L = 0.80, lift = clamp(0.12 + 0.075 * v, 0.14, 0.5);
    for (const [side, ph] of [['L', p], ['R', p + 0.5]]) {
      const u = ph - Math.floor(ph); let z, y, toe;
      if (u < sf) { // stance: on the floor until the leg is straight, then the heel comes up
        const k = u / sf; z = aF - (aF + aB) * k; y = -Math.min(hipY, Math.sqrt(Math.max(0.3, L * L - z * z))); toe = k > 0.6 ? 0.55 * (k - 0.6) / 0.4 : null;
      } else {
        const w = (u - sf) / (1 - sf), sw = smooth(clamp((w - 0.12) / 0.8, 0, 1));
        z = -aB + (aF + aB) * sw - 0.1 * Math.sin(Math.PI * w) * (1 - w);
        const y0 = -Math.min(hipY, Math.sqrt(Math.max(0.3, L * L - aB * aB)));
        y = y0 + (-(hipY) - y0) * w + lift * Math.sin(Math.PI * Math.pow(w, 0.75));
        toe = w < 0.7 ? 0.55 : 0.55 * (1 - (w - 0.7) / 0.3) - 0.1 * (w - 0.7) / 0.3;
      }
      if (toe > 0) y += TOEL * Math.sin(toe); // up on the toes the foot turns about the toe, not the ankle: the heel rises, the toe stays on the floor
      const shin = legIK(pose, side, z * dirn, y, lean);
      pose['an' + side] = toe ?? clamp(-shin, -0.5, 0.5);
      const sw = Math.sin(TAU * (u + 0.1)) * (v > 0.3 ? 1 : 0), amp = 0.3 + 0.11 * v;
      pose['sh' + side] = -0.1 + amp * sw; pose['el' + side] = -1.55 + 0.25 * sw; pose['ab' + side] = 0.08;
    }
    pose.spine = 0.1; pose.neck = -0.12 - 0.5 * lean;
    return { f, sf };
  }
  function runningPose() {
    as.att = 'full'; as.thetaRef = upright(st.theta); as.strength = 2.4; as.com = 0; as.steer = null; as.on = 'feet';
    as.hover = 1; as.lift = 1; as.liftY = 0.9;
    const pose = { ...cmd.pose }; cmd.pose = pose; cmd.gain = 1.5; cmd.w = 6 / RUNB; cmd.track = RUNTRACK; st.pose = 'run'; // track: the legs follow the gait exactly (a stance foot must stand still on the floor), no easing
    for (const J of joints) J.boostTo = 1;
    return pose;
  }
  // One travelling step, then close the trailing leg and pivot on the
  // balls of the feet. This link has no skill result or landing deduction.
  function* cornerStep({ targetZ, direction }) {
    const facing = face(), start = as.phiRef;
    const distance = clamp((targetZ - toLane(com().p)[2]) * -direction, 0, 1);
    const duration = distance > 0.12 ? 0.39 + distance * 0.25 : 0;
    const turn = facing === direction ? 0 : Math.PI;
    const pose = runningPose();
    st.phase = 'cornerStep';
    for (let t = 0; t < duration; t += dt) {
      const k = t / duration, swing = Math.sin(Math.PI * k);
      const reach = Math.min(distance, 0.85) * -direction * facing;
      const lead = smooth(k / 0.64), trail = smooth((k - 0.42) / 0.58);
      as.drive = { vz: -direction * distance * 6 * k * (1 - k) / duration, max: 900 };
      as.liftY = 0.95 - 0.1 * swing;
      as.lean = 0.1 * swing * Math.sign(reach);
      for (const [side, foot] of [['L', lead], ['R', trail]]) {
        const lift = 0.13 * Math.sin(Math.PI * foot);
        const shin = legIK(pose, side, reach * (foot - smooth(k)), 0.16 - as.liftY + lift, as.lean);
        pose['an' + side] = clamp(-shin + lift * 3, -0.6, 1.1);
        pose['sh' + side] = -0.1 - (side === 'L' ? 0.3 : 1.3) * swing;
        pose['ab' + side] = 0.1 + 0.65 * swing;
      }
      yield;
    }
    st.phase = 'pivot';
    as.lean = 0;
    as.drive = { vz: 0, max: 900 };
    if (turn) {
      setPose({ sh: -1.4, ab: 0.35, el: -0.65, knR: 0.55, hipR: -0.44, anR: 1, anL: 0.48 }, { blend: 0.15 });
      for (let t = 0; t < 0.53; t += dt) {
        const k = t / 0.53;
        as.phiRef = start + turn * smooth(k);
        as.liftY = 0.95 + 0.065 * Math.sin(Math.PI * k);
        yield;
      }
      as.phiRef = start + turn;
    }
    yield* recover('stand', 0.36);
    return 'stand';
  }
  // Unscored transition. Keep the body in the same world and steer back
  // towards the lane, including after a sideways landing.
  function* jogBack({ targetZ, direction, stick }) {
    const [x,,z] = toLane(com().p);
    const dz = targetZ - z, dist = Math.hypot(x, dz);
    const heading = Math.atan2(-x, dz);
    const start = as.phiRef;
    const turn = heading - start - TAU * Math.round((heading - start) / TAU);
    const pivot = Math.abs(turn) * 0.16;
    const finishYaw = start + turn;
    const inward = direction > 0 ? 0 : Math.PI;
    const align = inward - finishYaw - TAU * Math.round((inward - finishYaw) / TAU);
    const previous = cmd.pose, pose = runningPose();
    let phase = 0, speed = 0;
    for (let t = 0; t < pivot + dist / 2 + 2; t += dt) {
      const c = com(), pos = toLane(c.p);
      const left = ((targetZ - pos[2]) * dz + pos[0] * x) / dist;
      if (left < 0.15 && speed < 0.5) break;
      // Short steps through the turn, then accelerate and brake with the
      // remaining distance. Allow for the lag in the horizontal drive.
      const turning = t < pivot;
      st.phase = turning ? 'pivot' : 'jog';
      // Free running shares the return gait. Brake for a queued skill or
      // released stick, then hand the next grounded action to the normal queue.
      const pace = stick ? (queue.length ? 0 : stick()) : 1;
      if (stick && !pace && t >= pivot && (speed < .45 || queue.length)) break;
      const target = t < pivot - 0.1 ? 0 : clamp(3.2 * left, 0, 4.3 * pace);
      speed += clamp(target - speed, -12 * dt, 10 * dt);
      as.phiRef = turning ? start + turn * smooth(t / pivot) : finishYaw + align * smooth(1 - left / 1.3);
      as.drive = { vx: -speed * x / dist, vz: speed * dz / dist, max: 1100 };
      as.lean = 0.045 * speed;
      const stride = gait(pose, phase, turning ? 0.4 : speed, as.lean, as.liftY - RUNHO);
      if (t < 0.16) {
        const blend = smooth(t / 0.16);
        for (const key in previous) pose[key] = previous[key] + blend * (pose[key] - previous[key]);
      }
      phase += stride.f * dt;
      as.liftY = 0.935 - 0.012 * speed + (0.012 + 0.006 * speed) * Math.cos(2 * TAU * (phase - (stride.sf + 0.5) / 2));
      yield;
    }
    as.phiRef = finishYaw + align;
    yield* recover('stand', 0.32);
    return 'stand';
  }
  // opts: speed (m/s number, or a function read every tick), dist (metres, default 5). Ends in a hurdle if the next move wants one.
  function* runSkill(def, o) {
    const d = face(), dist = o.dist ?? def.dist ?? 5, speedOf = () => clamp(typeof o.speed === 'function' ? o.speed() : o.speed ?? 5, 0.5, 7.5) * (mode.power > 1 ? 1.15 : 1);
    const lz = () => toLane(com().p)[2] * d;
    st.phase = 'run'; legsCollide(RUNCOL && o.to === undefined); // not on a run-up to a board: the feet would clip its edge
    const pose = runningPose();
    let p = 0.1, v = toLane(com().v)[2] * d, z0 = lz(), f = 1, leanS = 0.05;
    const tick = vt => {
      const acc = clamp(vt - v, -9 * dt, 9 * dt); v += acc;
      leanS += ((0.08 + 0.035 * v + (acc > 0 ? 0.16 : acc < 0 ? -0.2 : 0)) - leanS) * Math.min(1, dt * 8); // into the run when speeding up, sit back to stop
      const lean = leanS; as.lean = lean; as.drive = { vz: v * d, max: 1100 };
      const base = 0.935 - 0.012 * Math.min(v, 6), bob = 0.012 + 0.006 * Math.min(v, 6);
      const gt = gait(pose, p, v, lean, as.liftY - RUNHO); f = gt.f; p += f * dt;
      as.liftY = base + bob * Math.cos(2 * TAU * (p - (gt.sf + 0.5) / 2)); // highest in the middle of each flight
    };
    const backNext = () => { const n = nextDef(); return !!n && opts.autoLink !== false && travelOf(n) < 0 && n.entry.includes('rebound'); }; // run into a backward move: a round-off links them
    let wantsHurdle = nextTakes('hurdle') || backNext(), wantsPunch = !wantsHurdle && nextTakes('punchF');
    const tail = wantsHurdle || wantsPunch ? 0.9 : 0.6;
    if (o.to !== undefined) { // hurdle so the feet come down at lane position o.to (e.g. the springboard)
      const nd = nextDef(), to = o.to * d - (nd && nd.roundoff ? nd.roDist ?? RO_DIST : 0); // a round-off entry vault: hurdle early so the round-off comes down on the board
      while (!cut && to - lz() > Math.max(2.5, v) * 0.36 + 0.05) { tick(speedOf()); yield; }
    } else {
      while (!cut && lz() - z0 < dist - tail) { tick(speedOf()); yield; }
      if (cut) { wantsHurdle = nextTakes('hurdle') || backNext(); wantsPunch = !wantsHurdle && nextTakes('punchF'); } // a new move cuts the run short: hurdle on the next step
      if (wantsHurdle || wantsPunch) while ((p - Math.floor(p)) > 0.06) { tick(speedOf()); yield; }
    }
    if (wantsHurdle || wantsPunch) { // hurdle: a long low skip off one leg
      st.phase = 'hurdle'; emit('cue', { what: wantsPunch ? 'punch' : 'hurdle', in: 0.34 });
      as.hover = 0; as.lift = 0; as.drive = null; as.lean = wantsPunch ? -0.05 : 0.1;
      setPose(wantsPunch ? 'hurdleP' : 'hurdleL', { gain: 1.5, blend: 0.2 });
      yield* launch({ vy: 1.9, vz: Math.max(2.5, v) * d, w: 0 }, 0.05);
      as.att = 'full';
      for (let t = 0; t < 0.6 && !(touch.feet && t > 0.2); t += dt) { if (t > 0.16) legsCollide(true); yield; }
      legsCollide(true);
      emit('touchdown', { impact: -com().v[1] });
      finish(def, { shape: 'run', speed: v, landing: 'rebound', ded: 0 });
      return wantsPunch ? 'punchF' : 'hurdle';
    }
    while (v > (cut ? 1.6 : 0.6)) { tick(0); yield; } // slow to a stop
    legsCollide(true); as.hover = 0; as.drive = null;
    for (let t = 0; t < 0.25; t += dt) { as.lift = 1 - t / 0.25; yield; }
    finish(def, { shape: 'run', speed: 0, landing: 'stuck', ded: 0 });
    yield* recover('stand', 0.35);
    return 'stand';
  }
  function* handspringFront(def, o, ctx) {
    const d = face(), th0 = upright(st.theta), fast = ctx.entry === 'hurdle';
    if (!fast) {
      st.phase = 'set'; ground(1.6); setPose('lunge', { blend: 0.3 }); yield* wait(0.32);
    } else ground(1.6, 0);
    st.phase = 'kick'; as.com = 0; as.lean = 0; as.strength = 2.8;
    setPose('kick', { gain: 1.8, blend: 0.22, stiff: ARMS });
    as.drive = { vz: (fast ? 4.0 : 3.0) * d, max: 700 };
    let t = 0; const T = fast ? 0.3 : 0.38;
    for (; t < T + 0.25 && !(touch.hands && t > 0.15); t += dt) { as.thetaRef = th0 + d * 2.75 * smooth(t / T); yield; }
    emit('hands', {});
    st.phase = 'block'; as.drive = null; setPose('arch', { gain: 2.2, blend: 0.16, stiff: ARMS });
    yield* launch({ vy: 2.5, vz: (fast ? 3.2 : 2.6) * d, w: 6.3 * d }, 0.11);
    st.phase = 'air'; as.att = 'air'; as.strength = 1;
    as.steer = { target: th0 + d * (TAU - 0.12), h: groundY + 0.9, k: Math.max(0.6, mode.air) };
    for (t = 0; !(touch.feet && t > 0.05) && t < 0.8; t += dt) { if (t > 0.1) setPoseOnce('prep', { gain: 1.4, blend: 0.18 }); yield; }
    const res = { saltos: 1, twists: 0, shape: 'handspring', err: (st.theta - (th0 + TAU * d)) * d };
    if (punchNext()) { finish(def, { ...res, landing: 'rebound', ded: 0 }); return 'punchF'; }
    yield* land(res, { lean: 0.1 });
    finish(def, res);
    if (res.landing === 'fall') return 'fall';
    yield* recover(queue.length ? 'stand' : 'salute', queue.length ? 0.3 : 0.6);
    return 'stand';
  }
  function* turnSkill(def) { // hop half turn on the spot
    const ph0 = as.phiRef;
    st.phase = 'set'; ground(1.6); setPose('crouch', { blend: 0.25, gain: 0.8 }); as.lean = 0.2; yield* wait(0.2);
    setPose('set', { gain: 1.6, blend: 0.1 });
    yield* launch({ vy: 1.5, vz: 0, w: 0 }, 0.07);
    as.att = 'full'; as.strength = 2.2; as.lean = 0;
    for (let t = 0; t < 0.6 && !(touch.feet && t > 0.15); t += dt) { as.phiRef = ph0 + Math.PI * (def.turns ?? 1) * smooth(t / 0.26); yield; }
    as.phiRef = ph0 + Math.PI * (def.turns ?? 1);
    ground(1.8); setPose('stick', { blend: 0.2 }); yield* wait(0.25);
    finish(def, { shape: 'turn', landing: 'stuck', ded: 0 });
    yield* recover('stand', 0.25);
    return 'stand';
  }

  // ----- bars: grips and swing control -----
  // A bar is { body: fixed Rapier body, p: [x, y, z] centre of the rail, half: half length }. See createBar().
  const grips = { L: null, R: null };
  const sliding = []; let grace = 0;
  function slideGrips() {
    for (let i = sliding.length - 1; i >= 0; i--) {
      const g = sliding[i]; g.t += dt; const k = smooth(g.t / g.T);
      if (g.j !== grips.L && g.j !== grips.R) { sliding.splice(i, 1); continue; }
      g.j.setAnchor1({ x: g.a0[0] + (g.a[0] - g.a0[0]) * k, y: g.a0[1] + (g.a[1] - g.a0[1]) * k, z: g.a0[2] + (g.a[2] - g.a0[2]) * k });
      if (k >= 1) sliding.splice(i, 1);
    }
  }
  function grab(side, bar) {
    if (grips[side]) return;
    const h = handPos(side), bp = bar.body.translation(), fb = parts['farm' + side].body;
    const ax = bar.dir || eX, along = clamp(dot([h[0] - bar.p[0], h[1] - bar.p[1], h[2] - bar.p[2]], ax), -bar.half, bar.half);
    const a = bar.point ? (bar.anchor || [0, 0, 0]) : [bar.p[0] + ax[0] * along - bp.x, bar.p[1] - bp.y, bar.p[2] + ax[2] * along - bp.z];
    // a point grip (pommel, mushroom) closes over a few ticks: the joint starts where the hand is and slides onto the grip, so nothing snaps
    const a0 = bar.soft !== false && bar.body.isFixed() ? [h[0] - bp.x, h[1] - bp.y, h[2] - bp.z] : a;
    const j = world.createImpulseJoint(R.JointData.spherical({ x: a0[0], y: a0[1], z: a0[2] }, { x: 0, y: -0.15, z: 0 }), bar.body, fb, true);
    j.setContactsEnabled(false);
    if (a0 !== a) sliding.push({ j, a0, a, t: 0, T: Math.max(0.07, Math.hypot(a[0] - a0[0], a[1] - a0[1], a[2] - a0[2]) / 1.6) });
    grips[side] = j; emit('grab', { side });
  }
  function release(side) { if (grips[side]) { world.removeImpulseJoint(grips[side], true); grips[side] = null; emit('release', { side }); } }
  const releaseAll = () => { release('L'); release('R'); };
  let psiRaw = 0;
  // swing state about the bar: psi = angle of the centre of mass from straight down (+ toward lane forward)
  function barState(bar) {
    const c = com(), rl = toLane([c.p[0] - bar.p[0], c.p[1] - bar.p[1], c.p[2] - bar.p[2]]);
    const Rr = Math.hypot(rl[1], rl[2]), raw = Math.atan2(rl[2], -rl[1]);
    let dd = raw - psiRaw; dd -= TAU * Math.round(dd / TAU); st.psi += dd; psiRaw = raw;
    let L = 0, I = 0;
    for (const p of list) {
      const t = p.body.translation(), v = p.body.linvel(), w = p.body.angvel();
      const r = [t.x - bar.p[0], t.y - bar.p[1], t.z - bar.p[2]], rl2 = dot(r, eX);
      L += p.mass * dot(cross(r, [v.x, v.y, v.z]), eX) + p.It * dot([w.x, w.y, w.z], eX);
      I += p.mass * (dot(r, r) - rl2 * rl2) + p.It;
    }
    const E = 0.5 * L * L / I + MASS * G * (c.p[1] - (bar.p[1] - Rr));
    return { psi: st.psi, w: -L / I, R: Rr, E, L, I, c };
  }
  // one tick of swinging: shape the body by where it is in the swing and regulate the swing energy
  function swingTick(bar, sg, Et, k = 1, tap = true) {
    if (kit.over.swingTick) return kit.over.swingTick(bar, sg, Et, k, tap);
    const b = barState(bar), TW = TAU, x = (((b.psi * sg) % TW) + TW) % TW; // 0 = bottom, pi = top, rising in front
    const big = Et > MASS * G * b.R * 1.2;
    const want = x > 5.75 || x < 0.3 ? 'hbArch' : x < 2.3 ? 'hbKick' : 'hang';
    setPoseOnce(tap && (big || Math.abs(b.w) > 1.2) ? want : 'hang', { gain: 1.6, blend: 0.2 });
    const dirn = Math.abs(b.w) > 0.25 ? Math.sign(b.w) : sg;
    let push = clamp(1.4 * (Et - b.E), -380, 380) * k;
    if (big && dirn !== sg) push = b.E > MASS * G * b.R * 1.5 ? -380 * k : Math.min(push, 0) ; // only build a giant in the wanted direction; brake a wrong-way one
    let tq = -dirn * push;
    if (Math.abs(x - Math.PI) < 0.6 && Math.abs(b.w) < 0.7) tq = -sg * 200 * k * (Et > MASS * G * b.R * 2 ? 1 : -1); // never stall balanced on top: over for a giant, back down otherwise
    torqueBoth([eX[0] * tq / 1.8, eX[1] * tq / 1.8, eX[2] * tq / 1.8]);
    return b;
  }
  // opts.kick: 0..1 (number or function read every tick) = how well the player times the kick through the bottom
  const kickOf = o => clamp(typeof o.kick === 'function' ? o.kick() : o.kick ?? 1, 0, 1);
  let kickArmed = true;
  function kickCue(b, sg) { // tells the game about half a second ahead when the next bottom of the swing comes
    const x = (((b.psi * sg) % TAU) + TAU) % TAU, fwd = b.w * sg > 0, toward = Math.abs(b.w) > 0.15 && (fwd ? x > Math.PI : x < Math.PI);
    if (!toward) { kickArmed = true; return; }
    if (!kickArmed) return;
    const rem = fwd ? TAU - x : x, N = 16; let tb = 0; // time to the bottom from the swing energy
    for (let k = 0; k < N; k++) { const a = rem * (1 - (k + 0.5) / N), ke = b.E - MASS * G * b.R * (1 - Math.cos(a)); tb += rem / N / Math.max(0.4, Math.sqrt(Math.max(0, 2 * ke / b.I))); }
    if (tb <= 0.5) { kickArmed = false; emit('cue', { what: 'kick', in: tb }); }
  }
  const giantE = b => MASS * G * b.R * 2 * 1.1;
  function hangAssist() { as.att = 'air'; as.strength = 1; as.com = 0; as.steer = null; as.lift = 0; as.drive = null; as.lean = null; }
  let hangBar = null;
  function ringBarUpdate(bar) { const a = st.rings.L.body.translation(), b = st.rings.R.body.translation(); bar.p[0] = (a.x + b.x) / 2; bar.p[1] = (a.y + b.y) / 2; bar.p[2] = (a.z + b.z) / 2; }
  // Rings: lift from a still hang to an inverted hang, hold it (wobble as for floor holds), lower again
  // Fold the legs and bend the elbows against the travelling grip. When
  // the lift stalls, unfold into the existing swing without letting go.
  function* gripPull(def, o) {
    const a=o.attempt;
    if(!a || (a.lift ?? a.q)>=.25)return true;
    st.phase='pull';
    const energy=barState(hangBar).E;
    const duration=.62+.4*(a.lift ?? a.q);
    for(let t=0;t<duration;t+=dt){
      const u=t/duration, curl=Math.sin(Math.PI*u)**2;
      swingTick(hangBar,face(),energy*(1-.42*u),.65,false);
      for(const side of ['L','R']){
        cmd.pose['hip'+side]-=curl*(a.lift!=null?1.9:1.15);
        cmd.pose['el'+side]-=curl*.66;
      }
      yield;
    }
    finish(def,{landing:'short pull',lost:true,held:0,ded:.3});
    return 'hang';
  }
  // Score a balance exactly once, then keep its loaded grips until the player
  // exits. Feed the next pose into the normal runner so it gets its own
  // skillStart/result, fall handling and balance clock. No recursive generators.
  const ringTargets = new Set(['rgSupport','rgLsit','rgStar','rgCross','rgInverted','rgPikeInverted','rgFrontLever','rgRearLever']);
  const railTargets = new Set(['pbLsit','pbHandstand','pbHealy','pbDiamidov','pbTransfer']);
  const upperTargets = new Set(['pbFrontUprise1','pbBackUprise1','pbLsit']);
  function* postHold(def, o, state, result, sustain) {
    const link = o.connection;
    finish(def,result);
    if (!link || link.disabled || result.lost || cut) return;
    const rail = state.startsWith('pb');
    link.state = state;
    link.pick = '';
    try {
      while (!link.disabled && !link.pick && !cut && !queue.length) {
        sustain();
        yield;
      }
      const id = link.pick;
      const targets = state==='pbUpper' ? upperTargets : rail ? railTargets : ringTargets;
      if (link.disabled || queue.length || cut || id === state || !targets.has(id) || !SKILLS[id]) return;
      if ((id === 'pbTransfer' || id === 'rgStar') && !(opts.arcadeLevel?.() >= 4)) return;
      const next = {connection:link, fromHold:state, input:link.input || o.input, wobble:o.wobble};
      if (rail) next.liveSupport = 1;
      else next.attempt = {q:1}; // Releasing from a stable grip needs no pump.
      queue.push({id,opts:next});
      return id;
    } finally {
      link.state = link.pick = '';
    }
  }
  function* ringInverted(def, o) {
    const bar = hangBar, sg = face(); let t = 0; st.phase = 'settle'; hangAssist();
    const pull=yield* gripPull(def,o);
    if(pull!==true)return pull;
    while (!o.attempt && t < 5) { const b = swingTick(bar, sg, 0, 0.8, false); t += dt; if (Math.abs(b.w) < 0.35 && Math.abs(Math.sin(b.psi)) < 0.12 && t > 0.2) break; yield; }
    const from = o.fromHold;
    const start = from === 'rgFrontLever' ? .5 : from === 'rgRearLever' ? 1.5 : ['rgInverted','rgPikeInverted'].includes(from) ? 1 : 0;
    const d = face(), straight = def.straight, th0 = upright(st.theta + d*Math.PI*start);
    const shape = (u, w = 0, blend) => {
      as.att = 'full'; as.strength = 2.6; as.com = 0; as.lean = 0; as.lift = 0; as.steer = null;
      as.thetaRef = th0 - d * (Math.PI * u + 0.15 * w);
      const fold = blend ?? Math.sin(Math.PI * Math.min(1, u * (straight ? 1 : 0.5)));
      cmd.pose = expandPose({ sh: -3.05 * (1 - u), ab: 0.03, el: -0.03, spine: 0.25 * fold, neck: 0.1 * fold, hip: -(straight ? 1.9 : 1.75) * fold, kn: straight ? 0 : 0.1 * fold, an: 1.2 });
      cmd.gain = 1.7; cmd.w = 6 / 0.09; st.pose = 'inverted';
      for (const J of joints) J.boostTo = ARMS[J.name.replace(/[LR]$/, '')] ?? 1;
    };
    st.phase = 'lift';
    if (start) {
      for (t = 0; t < .86; t += dt) {
        const k=smooth(t/.8);
        shape(start+(1-start)*k,0,(from==='rgPikeInverted'?1-k:0)+(straight?0:k));
        yield;
      }
    } else for (t = 0; t < 1.5; t += dt) { shape(smooth(t / 1.4)); yield; }
    st.phase = 'hold'; let dev = 0;
    const bal = yield* balanceHold(o.hold ?? def.hold ?? 2, o, w => { shape(1, w); dev = Math.max(dev, Math.abs(st.tilt)); });
    const result=holdResult({ shape: straight ? 'inverted' : 'piked inverted', hold: o.hold ?? def.hold ?? 2 }, bal, dev);
    if (o.connection) {
      const next = yield* postHold(def,o,def.id,result,()=>shape(1));
      if (['rgInverted','rgPikeInverted','rgFrontLever','rgRearLever'].includes(next))return 'hang';
    }
    st.phase = 'lower';
    for (t = 0; t < 1.4; t += dt) { shape(1 - smooth(t / 1.3)); yield; }
    setPose('hang', { gain: 1.5, blend: 0.2 }); hangAssist(); st.psi = 0; psiRaw = 0; barState(bar);
    if (!o.connection) finish(def,result);
    return 'hang';
  }
  function* barMount(def, o) {
    const bar = def.rings ? st.rings && st.rings.bar : st.bar; if (!bar) throw new Error(def.rings ? 'no rings set: call gym.useRings(rings) first' : 'no bar set: call gym.useBar(bar) first');
    if (bar.rings) ringBarUpdate(bar);
    st.phase = 'set'; ground(1.6); setPose('crouch', { blend: 0.22 }); yield* wait(0.28);
    const rise = bar.p[1] - (groundY + 2.03); // hands reach about 2.03 m standing at full stretch
    st.phase = 'push'; setPose('push', { gain: 2, blend: 0.1 }); ground(1.4, 0); as.lean = 0;
    const off = toLane([bar.p[0] - com().p[0], 0, bar.p[2] - com().p[2]])[2];
    yield* launch({ vy: Math.sqrt(2 * G * Math.max(0.1, rise + (bar.rings ? 0.05 : 0.1))) , vz: clamp(off * 2.2, -1.5, 1.5), w: 0, fixed: true }, 0.11);
    st.phase = 'air'; as.att = 'full'; as.strength = 1.5; as.com = 0; as.lean = 0; setPose('hang', { gain: 1.5, blend: 0.12 });
    const near = sd => { const h = handPos(sd); if (bar.rings) { const r = st.rings[sd].body.translation(); return Math.hypot(h[0] - r.x, h[1] - r.y, h[2] - r.z) - 0.06; } return Math.hypot(h[1] - bar.p[1], dot([h[0] - bar.p[0], 0, h[2] - bar.p[2]], fromLane([0, 0, 1]))); };
    let t = 0, got = false;
    for (; t < 1.2; t += dt) {
      const reach = bar.rings ? (com().v[1] < 0.35 ? 0.2 : 0.06) : 0.14; // rings give way, so take them at the top of the jump
      if (near('L') < reach && near('R') < reach) { grab('L', bar.rings ? st.rings.L : bar); grab('R', bar.rings ? st.rings.R : bar); got = true; break; }
      if (t > 0.2 && touch.feet) break;
      yield;
    }
    if (!got) { yield* land({}); finish(def, { shape: 'mount', landing: 'large step', ded: 0.3, missed: true }); queue.length = 0; return 'stand'; }
    hangBar = bar; hangAssist(); st.phase = 'hang'; st.psi = 0; psiRaw = 0; barState(bar);
    yield* wait(0.35);
    finish(def, { shape: 'mount', landing: 'stuck', ded: 0 });
    return 'hang';
  }
  // opts.amp: swing height in radians from straight down (default 1.2), opts.swings: half swings to do (default 5)
  function* barSwing(def, o) {
    const bar = hangBar, sg = face() * (def.dir ?? 1); hangAssist(); st.phase = 'swing';
    const amp = o.amp ?? def.amp ?? 1.2; let n = o.swings ?? def.swings ?? 5, last = 0, peak = 0;
    while (n > 0) {
      const q = kickOf(o), b0 = barState(bar), Et = MASS * G * b0.R * (1 - Math.cos(amp * (0.53 + 0.53 * q * (mode.swing ?? 1))));
      const b = swingTick(bar, sg, Et, mode.assist / 1.8); kickCue(b, sg);
      if (Math.abs(b.w) > 0.2 && Math.sign(b.w) !== last) { if (last && Math.abs(b.psi) > 0.2) { n--; peak = Math.max(peak, Math.abs(b.psi)); } last = Math.sign(b.w); } // one count per real turning point
      yield;
    }
    finish(def, { shape: 'swing', amp: peak, landing: 'rebound', ded: 0 });
    return 'hang';
  }
  // opts.n: number of giants (default 1). Builds up from a hang by itself if there is not enough swing yet.
  function* barGiant(def, o) {
    const bar = hangBar, sg = face() * (def.dir ?? 1); hangAssist(); st.phase = 'giant';
    let n = o.n ?? def.n ?? 1, top = null, t = 0, minW = 99;
    while (t < 14) {
      const b = swingTick(bar, sg, giantE(barState(bar)) * (0.94 + 0.06 * kickOf(o)), mode.assist / 1.8), x = b.psi * sg; kickCue(b, sg);
      if (top === null && b.E > giantE(b) * 0.93 && b.w * sg > 0) top = Math.ceil((x - Math.PI) / TAU) * TAU + Math.PI; // next time over the top
      if (top !== null && x > top) { minW = Math.min(minW, Math.abs(b.w)); if (x > top + (n - 1) * TAU + 0.6) break; }
      t += dt; yield;
    }
    finish(def, { shape: 'giant', n, landing: 'rebound', ded: 0, speedOverTop: minW });
    return 'hang';
  }
  // flyaway dismount: let go on the way up in front and salto to the feet
  function* barDismount(def, o) {
    const bar = hangBar, sg = face(), shape = o.shape || def.shape; hangAssist(); st.phase = 'giant';
    const relAt = def.release ?? 1.0, Is = poseInertia(shape); let t = 0, Ek = def.energy ?? 1.04, pass = 0, seen = false, short = 1, loE = 0, hiE = 0;
    // let go when the spin he carries fits the dismount: enough to finish in the shape, not more than opening out can absorb
    while (t < 20) {
      const Et = giantE(barState(bar)) * Ek;
      const b = swingTick(bar, sg, Et, mode.assist / 1.8, def.saltos > 1), x = (((b.psi * sg) % TAU) + TAU) % TAU; kickCue(b, sg); // only kick through the bottom for doubles
      if (b.w * sg > 1.5 && x > relAt && x < relAt + 0.75) {
        if (pass === 0) {
          const T = timeTo(groundY + LAND_H, b.c), Ls = Math.abs(spin(b.c).L);
          const need = Math.abs(upright(st.theta) - TAU * def.saltos * sg + (def.aim ?? -0.2) * sg - st.theta);
          const rotOpen = Ls * T / I_PREP, rotMax = Ls * (Math.max(0, T - 0.34) / Is + 0.34 / ((Is + I_PREP) / 2));
          seen = true;
          const lo = rotOpen * (0.99 + 0.22 * clamp((I_PREP - Is) / 8.7, 0, 1)); // tucked dismounts must need a real tuck, or he opens beside the bar and kicks it
          if (opts.debug) opts.debug({ x, T, need, lo, rotMax, Ek, w: b.w });
          short = need / Math.max(0.1, rotMax * 0.96);
          if (T > 0.75 && need >= lo && need <= rotMax * (Is > 8 ? 0.99 : 0.96)) break;
          if (need < lo) { pass = 1; hiE = Ek; Ek = loE ? (loE + hiE) / 2 : Ek * 0.93; if (!bar.rings && Ek > 0.84 && Ek < 1.0) Ek = 0.84; } // too much spin: ease off and go again (never park on top of the bar)
        }
      } else {
        if (seen && pass === 0 && x > relAt + 0.75 && x < 3) { loE = Ek; Ek = hiE ? (loE + hiE) / 2 : Math.min(1.35, Ek * clamp(short ** 1.5, 1.04, 1.22)); pass = 2; } // not enough: build more, in proportion to what was missing
        if (x > 3.3) { pass = 0; seen = false; }
      }
      t += dt; yield;
    }
    releaseAll(); emit('takeoff', { from: 'bar', energy: Ek, waited: t });
    const res = yield* flight({ saltos: -def.saltos * sg, twists: def.twists || 0, shape, aim: (def.aim ?? -0.2) * sg, input: o.input });
    res.saltos = -def.saltos;
    yield* land(res);
    finish(def, res);
    if (res.landing === 'fall') return 'fall';
    yield* recover('salute', 0.6);
    return 'stand';
  }

  // ----- parallel bars -----
  // In support the hands are gripped to the rails and the body follows a swinging reference about the shoulders:
  // angle th (+ = legs behind, pi = handstand), arms kept upright by matching the shoulder angle to it.
  const pb = { A: 0, phi: 0, th0: 0, th: 0 };
  function supportShape(th, hip = 0, kn = 0) {
    if (kit.over.supportShape) return kit.over.supportShape(th, hip, kn);
    pb.th = th; as.att = 'full'; as.strength = 2.8; as.com = 0; as.lift = 0; as.lean = 0; as.steer = null; as.drive = null; as.on = 'feet';
    as.thetaRef = pb.th0 + face() * th;
    const up = clamp(th, 0, 1), fr = clamp(-th, 0, 1);
    cmd.pose = expandPose({ sh: clamp(-th, -3.1, 1.15), ab: 0.04, el: -0.03, spine: 0.1 * fr - 0.12 * up * (1 - clamp((th - 2) / 1, 0, 1)), neck: -0.25 * up + 0.1 * fr, hip: hip + 0.1 * up * (1 - clamp((th - 2) / 1, 0, 1)), kn, an: 1.2 });
    cmd.gain = 1.7; cmd.w = 6 / 0.08; st.pose = 'support';
    for (const J of joints) J.boostTo = ARMS[J.name.replace(/[LR]$/, '')] ?? 1;
  }
  // one tick of support swing toward amplitude At (radians behind; the front swing is capped by the shoulders and finished with a pike)
  function supportTick(At) {
    if (kit.over.supportTick) return kit.over.supportTick(At);
    pb.A = Math.max(0, pb.A + clamp(At - pb.A, -1.3 * dt, 0.9 * dt));
    const w = 3.5 / (1 + 0.4 * Math.max(0, pb.A - 0.8)); pb.phi += w * dt;
    const sn = Math.sin(pb.phi), Af = Math.min(pb.A, 0.95);
    supportShape(sn >= 0 ? pb.A * sn : Af * sn, sn < 0 ? -(0.25 * Af + clamp((pb.A - Af) * 0.6, 0, 1.2)) * -sn : 0);
    // Wait for the rising legs to clear both rails before pushing sideways.
    const cs = Math.cos(pb.phi);
    return { sn, cs, w, canDismount: cs < 0 && pb.th < -0.935 };
  }
  const pbCue = sw => { if (sw.sn < 0 && sw.cs > 0 && !pb.cued) { pb.cued = true; emit('cue', { what: 'kick', in: (TAU - (pb.phi % TAU)) / sw.w }); } if (sw.sn > 0) pb.cued = false; };
  function* supportIdle() { st.phase = 'support'; while (!queue.length) { supportTick(0); yield; } return 'support'; }
  function* pbMount(def) {
    const B = st.pbars; if (!B) throw new Error('no parallel bars set: call gym.usePBars(bars) first');
    // Guide the hands around the rails until the grip joints take over.
    armsCollide(false);
    st.phase = 'set'; ground(1.6); setPose({ spine: 0.25, neck: 0.1, sh: 0.5, el: -0.3, hip: -1.0, kn: 1.35, an: -0.45, lean: 0.55 }, { blend: 0.22 }); yield* wait(0.28);
    st.phase = 'push'; setPose({ spine: -0.05, sh: 0.15, el: -0.2, ab: 0.04, hip: 0.1, an: 0.65 }, { gain: 2, blend: 0.1 }); ground(1.4, 0); as.lean = 0;
    const rise = B.height - (groundY + 0.80) + 0.07; // hands hang about 0.80 m up when standing
    yield* launch({ vy: Math.sqrt(2 * G * Math.max(0.1, rise)), vz: 0, w: 0, fixed: true }, 0.11);
    st.phase = 'air'; as.att = 'full'; as.strength = 1.6; as.com = 0; as.lean = 0;
    setPose({ sh: 0.05, el: -0.12, ab: 0.05, an: 1.2 }, { gain: 1.6, blend: 0.12, stiff: ARMS });
    let t = 0, got = false;
    for (; t < 1.3; t += dt) {
      const hl = handPos('L'), hr = handPos('R'), vy = com().v[1];
      if (hl[1] > B.height - 0.03 && hr[1] > B.height - 0.03 || (vy < 0.4 && hl[1] > B.height - 0.12 && t > 0.15)) { grab('L', B.L); grab('R', B.R); got = true; break; }
      if (t > 0.25 && touch.feet) break;
      yield;
    }
    armsCollide(true);
    if (!got) { yield* land({}); finish(def, { shape: 'mount', landing: 'large step', ded: 0.3, missed: true }); queue.length = 0; return 'stand'; }
    pb.th0 = upright(st.theta); pb.A = 0; pb.phi = 0; st.phase = 'support';
    for (t = 0; t < 0.45; t += dt) { supportShape(0); yield; }
    finish(def, { shape: 'mount', landing: 'stuck', ded: 0 });
    return 'support';
  }
  // opts.amp: back swing height in radians (default 1.1), opts.swings: half swings (default 4), opts.kick: 0..1 timing quality
  function* pbSwing(def, o) {
    st.phase = 'swing'; let n = o.swings ?? def.swings ?? 4, last = 0, peak = 0;
    while (n > 0) {
      const sw = supportTick((o.amp ?? def.amp ?? 1.1) * (0.53 + 0.53 * kickOf(o) * (mode.swing ?? 1))); pbCue(sw);
      const sgn = Math.sign(sw.cs); if (last && sgn !== last && pb.A > 0.3) n--; last = sgn; peak = Math.max(peak, Math.abs(pb.th));
      yield;
    }
    finish(def, { shape: 'swing', amp: peak, landing: 'rebound', ded: 0 });
    return 'support';
  }
  // swing up to handstand, hold (opts.hold, default 2 s, with the same wobble as floor holds), swing down
  // Wheel play samples the current support arc. Rising toward the right
  // end of the swing gives a longer opportunity than dropping away from it.
  function pbReadiness(id) {
    const reach = mode.normal ? 1 : mode.tol > 1 ? 1.18 : .85;
    if (id === 'pbLsit') return clamp(1 - (pb.A + pb.th) * .52 / reach, 0, 1);
    const front = /^pb(Back|Double)/.test(id);
    const sign = front ? -1 : 1;
    const lift = sign * pb.th, rising = sign * Math.cos(pb.phi);
    return clamp((lift + .42 * pb.A * rising) * reach, 0, 1);
  }
  // Drive straight into the push from the present angle. Keep the hands
  // planted just long enough to lift the feet clear of the near rail.
  function* pbPush(def, q) {
    const a = pb.th, back = def.id === 'pbDismount';
    const k = Math.min(1, q / .68);
    const target = back ? 1.55 + .4 * k : -.95;
    const duration = .18 + .11 * Math.abs(target-a);
    st.phase = 'push';
    for (let t = 0; t < duration; t += dt) {
      const u = smooth(t / (duration * .82));
      supportShape(a + (target-a)*u, back ? .05*u : -(.4 + .26*k)*u);
      yield;
    }
  }
  function* pbPress(def, o) {
    if (o.fromHold==='pbHandstand')return true;
    if (o.fromHold==='pbLsit') {
      st.phase='press';
      for(let t=0;t<1.35;t+=dt) {
        const k=smooth(t/1.3);
        supportShape(-.1+(Math.PI+.1)*k,-1.6*(1-k));
        yield;
      }
      return true;
    }
    const q = Number.isFinite(o.liveSupport) ? pbReadiness(def.id) : 1;
    st.phase = 'press';
    const a0 = pb.th, missed = q < .25;
    const target = missed ? a0 + .38 + q : Math.PI;
    const time = missed ? .22 : .5 + .26 * (1 - q);
    for (let t = 0; t < time + .05; t += dt) {
      supportShape(a0 + (target - a0) * smooth(t / time));
      yield;
    }
    if (missed) {
      // Keep the grip and swing back out of an underpowered press.
      pb.A = Math.abs(target);
      pb.phi = Math.sign(target) * Math.PI / 2;
      finish(def, { landing:'short press', lost:true, held:0, ded:.3 });
      return false;
    }
    return true;
  }
  function* pbHandstand(def, o) {
    st.phase = 'swing'; let t = 0;
    while (!Number.isFinite(o.liveSupport) && t < 9) { const sw = supportTick(2.3); pbCue(sw); t += dt; if (pb.A > 2.2 && sw.sn > 0.995) break; yield; }
    if (!(yield* pbPress(def, o))) return 'support';
    st.phase = 'hold'; let dev = 0;
    const bal = yield* balanceHold(o.hold ?? def.hold ?? 2, o, w => { supportShape(Math.PI + 0.2 * w); dev = Math.max(dev, Math.abs(st.theta - as.thetaRef) + Math.abs(st.tilt)); });
    pb.A = Math.PI; pb.phi = Math.PI / 2;
    yield* postHold(def,o,'pbHandstand',holdResult({ shape: 'handstand', hold: o.hold ?? def.hold ?? 2 }, bal, dev),()=>supportShape(Math.PI));
    return 'support';
  }
  function* pbLsit(def, o) {
    st.phase = 'swing'; let t = 0;
    while (!Number.isFinite(o.liveSupport) && pb.A > 0.12 && t < 6) { supportTick(0); t += dt; yield; }
    if (!o.fromHold && Number.isFinite(o.liveSupport)) {
      const q = pbReadiness(def.id);
      o = { ...o, wobble:(o.wobble ?? 1) * (2 - q) };
      if (q < .25) {
        // Bend the hips to brake, then swing through instead of freezing.
        const a = pb.th;
        for (; t < .32; t += dt) {
          supportShape(a - .45 * smooth(t/.32), -.9 * Math.sin(Math.PI*t/.32));
          yield;
        }
        pb.A = Math.abs(pb.th);
        pb.phi = Math.sign(pb.th) * Math.PI / 2;
        finish(def, { landing:'lost support', lost:true, held:0, ded:.3 });
        return 'support';
      }
    }
    st.phase = 'hold'; const a0 = pb.th;
    const T=o.fromHold ? 1.3 : .6;
    for (t = 0; t < T+.1; t += dt) { const k = smooth(t / T); supportShape(a0 + (-0.1 - a0) * k, -1.6 * k); yield; }
    let dev = 0;
    const bal = yield* balanceHold(o.hold ?? def.hold ?? 2, o, w => { supportShape(-0.1 + 0.1 * w, -1.6 + 0.35 * Math.abs(w)); dev = Math.max(dev, Math.abs(st.tilt)); });
    const result=holdResult({ shape: 'lsit', hold: o.hold ?? def.hold ?? 2 }, bal, dev);
    if (o.connection && (yield* postHold(def,o,def.id,result,()=>supportShape(-.1,-1.6))))return 'support';
    for (t = 0; t < 0.6; t += dt) { const k = 1 - smooth(t / 0.5); supportShape(-0.1 * k, -1.6 * k); yield; }
    pb.A = 0; pb.phi = 0;
    if (!o.connection) finish(def,result);
    return 'support';
  }
  // dismounts: off the back swing with a push to the side, or a back salto off the front swing. opts.side: +1 / -1
  function* pbDismount(def, o) {
    const d = face(), side = o.side ?? 1, shape = o.shape || def.shape || 'tuck'; let t = 0;
    st.phase = 'swing';
    const q = Number.isFinite(o.liveSupport) ? pbReadiness(def.id) : 1;
    if (q < .25) { yield; return 'fall'; }
    if (Number.isFinite(o.liveSupport)) yield* pbPush(def, q);
    const push = Math.min(1, .65 + .5*q);
    if (def.saltos) {
      while (!Number.isFinite(o.liveSupport) && t < 9) { const sw = supportTick(1.5); pbCue(sw); t += dt; if (pb.A > 1.4 && sw.canDismount) break; yield; }
      releaseAll();
      const vy = 3.4 * push * Math.min(mode.power, 1.15), T = (vy + Math.sqrt(vy * vy + 2 * G * Math.max(0.05, com().p[1] - groundY - LAND_H))) / G;
      const need = pb.th0 - d * (TAU + 0.2) - st.theta;
      yield* launch({ vy, vx: 1.25 * side, vz: 0.5 * d, L: planSpin({ need, T, shape, I0: poseInertia('layout') }) }, 0.08);
      const res = yield* flight({ saltos: -d, shape, aim: -0.2 * d, input: o.input, from: pb.th0 });
      res.saltos = -1;
      yield* land(res); finish(def, res);
      if (res.landing === 'fall') return 'fall';
    } else {
      while (!Number.isFinite(o.liveSupport) && t < 9) { const sw = supportTick(1.92); pbCue(sw); t += dt; if (pb.A > 1.82 && sw.sn > 0.985) break; yield; }
      releaseAll();
      const vy = 2.25 * push, T = (vy + Math.sqrt(vy * vy + 2 * G * Math.max(0.05, com().p[1] - groundY - LAND_H))) / G;
      yield* launch({ vy, vx: 1.35 * side, vz: 0, w: (pb.th0 - st.theta) / (T * 0.85) }, 0.08);
      st.phase = 'air'; as.att = 'full'; as.strength = 1.4; as.com = 0; as.lean = 0; as.thetaRef = st.theta;
      // Hold the top of the backswing until both legs pass the near rail.
      yield* wait(0.21);
      as.thetaRef = pb.th0;
      setPose('prep', { gain: 1.3, blend: 0.25 });
      for (t = 0; t < 1.5 && !(touch.feet && t > 0.1); t += dt) yield;
      const res = { shape: 'dismount', saltos: 0, rot: 0 };
      yield* land(res); finish(def, res);
      if (res.landing === 'fall') return 'fall';
    }
    yield* recover('salute', 0.6);
    return 'stand';
  }

  // ----- pommel: circles on the mushroom -----
  // The body line sweeps a cone around the hands without turning about its own length (front support, side, rear support, side).
  // The hand on the side the legs are passing lifts and comes back down behind them.
  function armAim(pose, side, target, bend = false) {
    const sp = parts['sl' + side].body.translation(), qc = parts.chest.body.rotation();
    let v = [target[0] - sp.x, target[1] - sp.y, target[2] - sp.z]; const n = Math.hypot(...v) || 1; v = qrot(qconj(qc), v.map(c => c / n));
    const a = Math.asin(clamp(v[0], -1, 1)) * (side === 'L' ? 1 : -1);
    // two-bone reach: when the target is nearer than a straight arm, the elbow bends so the hand still lands on it
    const l1 = 0.26, l2 = 0.29, el = bend && n < l1 + l2 - 0.004 ? -Math.acos(clamp((n * n - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1)) : -0.03;
    const back = el < -0.03 ? Math.atan2(l2 * Math.sin(-el), l1 + l2 * Math.cos(el)) : 0;
    pose['sh' + side] = clamp(Math.atan2(-v[2], -v[1]) + back, -3.1, 1.15); pose['ab' + side] = clamp(a, -0.45, 2.9); pose['el' + side] = Math.max(el, -2.2);
    return n;
  }
  function* circleSkill(def, o) {
    const M = st.mushroom; if (!M) throw new Error('no mushroom set: call gym.useMushroom(mushroom) first');
    const d = face(), th0 = upright(st.theta), n = o.n ?? def.n ?? 3, dirn = o.dir ?? 1;
    const a0 = M.horse ? M.lean : Math.acos(clamp((M.height - groundY + 0.56) / 1.38, 0.3, 0.98)), a1 = def.tilt ?? 1.33;
    const qF = qmul(laneQ, qaxis(0, 1, 0, as.phiRef)), G_ = { L: d > 0 ? M.L : M.R, R: d > 0 ? M.R : M.L }; // his left hand takes the grip on his left
    const tgt = { L: G_.L.p, R: G_.R.p }, mid = [M.p[0], M.p[1] + 0.02, M.p[2]];
    const hS = 0.58, ffH = M.horse ? (o.ff ?? 0.6) : 0, beMax = M.horse ? (o.be ?? 0.5) : 0.3; // shoulder height over the hands: lower on the wider pommels so the free hand can reach back down
    const handGap = sd => { const h = handPos(sd); return Math.hypot(h[0] - tgt[sd][0], h[1] - tgt[sd][1], h[2] - tgt[sd][2]); };
    const pose = expandPose({ neck: -0.35, an: 0.3 });
    const usePose = (gain = 1.7) => { cmd.pose = pose; cmd.gain = gain; cmd.w = 6 / 0.09; st.pose = 'circle'; for (const J of joints) J.boostTo = ARMS[J.name.replace(/[LR]$/, '')] ?? 1; };
    // 1. lean forward onto the hands (front support with the feet still on the floor)
    st.phase = 'set'; ground(2.0, 0); as.lean = 0; st.allowBody = true;
    let t = 0;
    if (M.horse) { // hands on the pommels from the floor, then jump to front support with the thighs against the horse
      armsCollide(false); // the arms swing up past the horse body to the pommels
      for (; t < 0.9; t += dt) {
        as.thetaRef = th0 + d * 0.16 * smooth(t / 0.35);
        armAim(pose, 'L', tgt.L, true); armAim(pose, 'R', tgt.R, true); pose.spine = 0; pose.kn = 0.5 * smooth(t / 0.3); pose.hip = -0.35 * smooth(t / 0.3); pose.an = -0.15; usePose(1.4);
        // lean in further if the pommels are still out of reach
        const far = Math.max(handGap('L'), handGap('R')); if (t > 0.3 && far > 0.1) as.thetaRef += d * 0.5 * dt;
        if (t > 0.32 && far < 0.1) break;
        yield;
      }
      if (handGap('L') < 0.4 && handGap('R') < 0.4) { // the grip closes softly over the remaining gap
        grab('L', G_.L); grab('R', G_.R); emit('hands', {}); emit('cue', { what: 'takeoff', in: 0 });
        const a = parts.slL.body.translation(), b = parts.slR.body.translation(), s0 = [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], s1 = [mid[0], mid[1] + hS, mid[2]], tr0 = as.thetaRef;
        while (sliding.length) { armAim(pose, 'L', tgt.L, true); armAim(pose, 'R', tgt.R, true); usePose(1.4); yield; }
        const sA = parts.slL.body.translation(), sB = parts.slR.body.translation(); s0[0] = (sA.x + sB.x) / 2; s0[1] = (sA.y + sB.y) / 2; s0[2] = (sA.z + sB.z) / 2;
        as.on = 'hands'; as.com = 0; pose.kn = 0; pose.hip = 0; pose.an = 0.3;
        for (t = 0; t < 0.5; t += dt) {
          const k = smooth(t / 0.36); as.hold = { p: s0.map((c, i) => c + (s1[i] - c) * k) }; as.thetaRef = tr0 + (th0 + d * a0 - tr0) * k;
          armAim(pose, 'L', tgt.L, true); armAim(pose, 'R', tgt.R, true); usePose(1.5); yield;
        }
      }
      armsCollide(true);
    } else for (; t < 1.4; t += dt) {
      as.thetaRef = th0 + d * a0 * smooth(t / 0.9);
      if (t > 0.45) as.hold = { p: [mid[0], mid[1] + 0.58, mid[2]], k: 0.6 * smooth((t - 0.45) / 0.3) }; // bring the shoulders in over the hands
      armAim(pose, 'L', tgt.L); armAim(pose, 'R', tgt.R); pose.spine = 0; usePose(1.4);
      if (t > 0.5 && handGap('L') < 0.12 && handGap('R') < 0.12) break;
      yield;
    }
    if (handGap('L') > 0.25 || handGap('R') > 0.25) { // too far away to reach it
      st.allowBody = false; finish(def, { shape: 'circle', circles: 0, landing: 'large step', ded: 0.3, missed: true }); yield* recover('stand', 0.6); return 'stand';
    }
    if (!M.horse) { grab('L', G_.L); grab('R', G_.R); emit('hands', {}); }
    as.hold = { p: [mid[0], mid[1] + hS, mid[2]] };
    for (t = 0; t < 0.3; t += dt) { armAim(pose, 'L', tgt.L); armAim(pose, 'R', tgt.R); usePose(1.5); yield; } // settle in front support
    // 2. circles
    st.phase = 'circle'; as.com = 0; as.strength = 3; as.lift = 0;
    let phi = Math.PI, w = 0, turns = 0, err = 0, cnt = 0, qPrev = null, cued = false, lost = 0, tc = 0, tEnd = 0;
    const w0 = TAU / (o.period ?? def.period ?? 1.05);
    while (tEnd < 0.4) {
      const q = kickOf(o), going = turns < n - 1e-6; tc += dt; if (!going) tEnd += dt;
      const k = Math.min(smooth(tc / 0.3), 1 - smooth(tEnd / 0.35));           // legs lift into the circle plane first, come back down after the last circle
      const al = a0 + (a1 - 0.35 * (1 - q) - a0) * k;
      const wt = !going || tc < 0.22 ? 0 : Math.min(w0 * (0.75 + 0.25 * q), 1.2 + 9 * (n - turns)); // slow into the last front support
      w += clamp(wt - w, -30 * dt, 12 * dt); if (going) { phi = Math.min(phi + w * dt, Math.PI + n * TAU); turns = (phi - Math.PI) / TAU; } else w = 0;
      const ph = phi * dirn, ax = [-Math.cos(ph), 0, Math.sin(ph)];
      const qr = qmul(qF, qaxis(ax[0], ax[1], ax[2], al));
      as.wRef = qPrev ? rotvec(qmul(qr, qconj(qPrev))).map(c => c / dt) : null; qPrev = qr; as.qRef = qr;
      const fw = qrot(qF, [Math.sin(ph), 0, Math.cos(ph)]), be = beMax * k; // shoulders lean away from the legs
      as.hold = { p: [mid[0] - hS * Math.sin(be) * fw[0], mid[1] + hS * Math.cos(be), mid[2] - hS * Math.sin(be) * fw[2]], ff: ffH * k };
      const sx = Math.sin(ph); // +1: legs passing his left hand
      for (const [sd, sg, other] of [['L', 1, 'R'], ['R', -1, 'L']]) {
        const over = sx * sg, leaving = Math.cos(ph) * sg * dirn < 0; // legs over this hand's side; leaving = already past it
        if (over > (M.horse && Math.cos(ph) > 0 ? (o.rel ?? 0.15) : 0.42) && !leaving && k > 0.5 && grips[sd] && grips[other]) release(sd); // lift it out of the way of the legs
        if (grips[sd]) armAim(pose, sd, tgt[sd]);
        else if (over > (M.horse ? 0.15 : 0.42) && !(leaving && over < 0.78)) { if (M.horse) armAim(pose, sd, [tgt[sd][0] + sg * d * 0.25, tgt[sd][1] + 0.62, tgt[sd][2]]); else { pose['sh' + sd] = -0.7; pose['ab' + sd] = 1.0; pose['el' + sd] = -0.2; } }
        else { armAim(pose, sd, tgt[sd]); if (handGap(sd) < (over > 0.42 ? 0.07 : M.horse ? 0.11 : 0.2)) grab(sd, G_[sd]); } // reach back down behind the legs
      }
      pose.hip = -0.12 * k; pose.spine = 0.05 * k; usePose();
      const e = rotvec(qmul(qr, qconj(parts.pelvis.body.rotation()))); err += Math.hypot(...e); cnt++; st.track = Math.hypot(...e); st.circlePhi = phi;
      lost = grips.L || grips.R ? 0 : lost + dt;
      if (lost > 0.15) { as.qRef = null; as.wRef = null; as.hold = null; st.allowBody = false; return 'fall'; } // both hands off: he comes off
      const rem = TAU - (((phi - Math.PI) % TAU) + TAU) % TAU, wE = Math.max(w, w0 * 0.75); // cue about half a second before each pass through front support
      if (rem > TAU - 1) cued = false; else if (!cued && going && rem / wE <= 0.5) { cued = true; emit('cue', { what: 'circle', in: rem / wE }); }
      yield;
    }
    // 3. feet down, push back up to stand
    as.qRef = null; as.wRef = null;
    const thE = TAU * Math.round((st.theta - d * a0) / TAU);
    st.phase = 'down'; as.thetaRef = thE + d * a0;
    for (t = 0; t < (M.horse ? 0.3 : 0.6) && !(touch.feet && t > 0.15); t += dt) {
      for (const sd of ['L', 'R']) { armAim(pose, sd, tgt[sd]); if (!grips[sd] && handGap(sd) < 0.2) grab(sd, G_[sd]); }
      usePose(1.4); yield;
    }
    releaseAll(); st.phase = 'rise'; as.hold = null; as.on = 'feet'; as.com = 0.8; as.lift = 0.8; as.liftY = 0.9;
    if (M.horse) { // push off the pommels and drop to the floor behind the horse
      st.phase = 'air'; as.lift = 0; as.com = 0; nudge({ vz: -0.9 * d, vy: 0.6, w: 0 }, 1);
      setPose('stick', { gain: 1.4, blend: 0.3 });
      for (t = 0; t < 0.7 && !(touch.feet && t > 0.05); t += dt) { as.thetaRef = thE + d * a0 * (1 - smooth(t / 0.3)); yield; }
      emit('touchdown', {}); st.allowBody = false; ground(2.0); as.lift = 0.6; as.liftY = 0.85;
      setPose('stick', { gain: 1.3, blend: 0.25 }); yield* wait(0.3); setPose('stand', { blend: 0.3 }); as.liftY = 0.95; yield* wait(0.2); as.lift = 0;
      finish(def, quality({ shape: 'circle', circles: n, track: err / Math.max(1, cnt) }, err / Math.max(1, cnt) * 0.5));
      yield* recover(queue.length ? 'stand' : 'salute', 0.5);
      return 'stand';
    }
    setPose('stick', { gain: 1.2, blend: 0.6 });
    for (t = 0; t < 0.9; t += dt) { as.thetaRef = thE + d * a0 * (1 - smooth(t / 0.75)); as.lift = 0.8 * (1 - smooth((t - 0.55) / 0.35)); yield; }
    as.lift = 0; st.allowBody = false; ground(1.6);
    finish(def, quality({ shape: 'circle', circles: n, track: err / Math.max(1, cnt) }, err / Math.max(1, cnt) * 0.5));
    yield* recover(queue.length ? 'stand' : 'salute', 0.5);
    return 'stand';
  }

  // ----- vault -----
  // Handspring-type vaults: board punch, hands on the table, block, second flight. Needs gym.useVault(createVault(...)).
  const RO_DIST = 3.7, YLEAN = 0; // RO_DIST: how far before the board the run hurdles for a round-off entry (def.roDist overrides)
  function* vaultSkill(def, o, ctx) {
    const v = st.vault; if (!v) throw new Error('no vault set: call gym.useVault(vault) first');
    const ro = !!def.roundoff;
    if (ro) {
      // Yurchenko runs end in a hurdle. The board punch comes after the
      // round-off (wheel, block and snap down), before we sample power.
      emit('cue', { what: 'punch', in: 0.8 });
      yield* wheelSkill({ id: 'roundoff', round: true }, { inner: true }, ctx);
      legsCollide(true);
    }
    const d = ro ? -face() : face(), th0 = upright(st.theta), shape = o.shape || def.shape || 'layout'; // d: the way he travels (toward the table)
    const speed = Math.max(3.5, Math.abs(toLane(com().v)[2]));
    const num = x => clamp(typeof x === 'function' ? x() : x ?? 1, 0, 1), pw = num(o.power); // board timing 0..1
    // board punch into the first flight: rise to the table while turning over onto the hands
    st.phase = 'punch'; setPose('punch', { gain: 2.4, blend: 0.05 }); ground(0.6, 0);
    st.boardHit = st.t;
    // aim the centre of mass at where it must be when the hands meet the table, body about 20 degrees above flat
    const c0 = com(), z0 = toLane(c0.p)[2] * d, vz1 = Math.min(speed, def.vz1 ?? 4.7);
    const D = (v.tableZ + 0.45 - 1.0) - z0, t1 = clamp(D / vz1, 0.16, 0.45), rise = v.tableY + 0.55 - c0.p[1];
    emit('cue', { what: 'hands', in: t1 });
    setPose(ro ? 'arch' : 'kick', { gain: 1.8, blend: 0.2, stiff: ARMS });
    yield* launch({ vy: rise / t1 + 0.5 * G * t1 - G * 0.09, vz: vz1 * d, w: ((2.1 - (ro ? (st.theta - th0) * d : Math.abs(st.theta - th0))) / Math.max(0.1, t1 - 0.05)) * d, fixed: true }, 0.09); // off a round-off he arrives leaning back from the table: that lean still has to be turned through
    st.phase = 'air'; as.att = 'air'; as.strength = 1; as.com = 0;
    as.steer = null;
    setPose('handstand', { gain: 1.8, blend: 0.2, stiff: ARMS });
    let t = 0; for (; t < 0.7 && !(touch.hands && t > 0.08); t += dt) { if (touch.feet && t > 0.25) break; yield; }
    if (!touch.hands) { return 'fall'; }
    emit('hands', {});
    // block off the table
    st.phase = 'block'; as.steer = null; groundY = v.matY;
    setPose(def.saltos > 1 ? 'arch' : 'handstand', { gain: 2.2, blend: 0.12, stiff: ARMS });
    const bl = num(o.block); // table block timing 0..1, read as the hands arrive
    const loss = ((1 - pw) * 0.2 + (1 - bl) * 0.3) * (mode.tol > 1 ? 0.5 : 0.7) * (def.saltos > 1 ? 0.5 : 1); // poor timing = a lower, shorter second flight
    const lowTable = def.saltos > 1 ? clamp((1.15 - (v.tableY - v.matY)) * 2, 0, 0.6) : 0; // a low table leaves less height for the salto: block harder
    // The approach and board-to-table arc still need to hit the hands.
    // Add the bounce after the table, weighted by both timing grades.
    const arcade = opts.arcadeLevel?.() || 0;
    const bounce = arcade ? 1 + (0.18 + 0.025 * arcade) * Math.sqrt(pw * bl) : 1;
    const vy2 = bounce * ((def.vy ?? 3.3) + lowTable + 0.16 * bl * pw) * (mode.lift ?? 1) * (0.9 + 0.1 * mode.power) * (1 - loss), T2 = (vy2 + Math.sqrt(vy2 * vy2 + 2 * G * Math.max(0.2, com().p[1] - (groundY + LAND_H)))) / G;
    const target = th0 + d * TAU * def.saltos, need = target + (def.aim ?? -0.1) * d - st.theta;
    const L = planSpin({ need, T: T2, shape, I0: poseInertia('handstand') });
    yield* launch({ vy: vy2, vz: Math.min(speed, 3.6) * d, L }, 0.09);
    const res = yield* flight({ saltos: def.saltos * d, twists: def.twists || 0, shape, aim: (def.aim ?? -0.1) * d, input: o.input, from: th0, superman: def.id === 'vaultSuperman',
      bonusTwist: arcade && !ro && shape === 'layout' && !def.twists ? o.bonusTwist : null });
    if (arcade) {
      res.distance = Math.max(0, toLane(com().p)[2] * d - v.matZ);
      res.bonusTwist = !def.twists && res.twists === 1 && Math.abs(res.twistErr) < 0.8;
    }
    res.saltos = def.saltos; res.power = pw; res.block = bl;
    yield* land(res, { lean: ro ? YLEAN : 0.15 });
    finish(def, res);
    if (res.landing === 'fall') return 'fall';
    yield* recover('salute', 0.6);
    return 'stand';
  }
  const S = (id, name, fig, extra) => ({ id, name, fig, entry: ['stand', extra && extra.front ? 'punchF' : 'rebound'], run: saltoSkill, shape: 'tuck', saltos: -1, ...extra });
  const SKILLS = Object.fromEntries([
    S('jump', 'Straight jump', 'Stretched jump', { saltos: 0, shape: 'set', vy: 3.3, vz: 0, entry: ['stand', 'rebound', 'punchF'] }),
    S('tuckJump', 'Tuck jump', 'Tucked jump', { saltos: 0, shape: 'tuck', vy: 3.5, vz: 0, entry: ['stand', 'rebound', 'punchF'] }),
    S('straddleJump', 'Straddle jump', 'Straddle pike jump', { saltos: 0, shape: 'straddle', vy: 3.6, vz: 0, entry: ['stand', 'rebound', 'punchF'] }),
    S('starJump', 'Star jump', 'Star jump', { saltos: 0, shape: 'star', vy: 3.3, vz: 0, entry: ['stand', 'rebound', 'punchF'] }),
    S('jumpFullTurn', 'Jump full turn', 'Jump with 1/1 turn', { saltos: 0, twists: 1, shape: 'layout', vy: 3.5, vz: 0, entry: ['stand'] }),
    S('backTuck', 'Back tuck', 'Salto backward tucked', { vy: 4.4, aim: -0.25 }),
    S('backPike', 'Back pike', 'Salto backward piked', { shape: 'pike', vy: 4.5, aim: -0.25 }),
    S('backLayout', 'Back layout', 'Salto backward stretched', { shape: 'layout', vy: 4.7, aim: -0.25 }),
    S('backFull', 'Back full', 'Salto backward stretched with 1/1 twist', { shape: 'layout', twists: 1, vy: 4.8, aim: -0.25, aimR: 0.02 }),
    S('backDoubleFull', 'Double full', 'Salto backward stretched with 2/1 twist', { shape: 'layout', twists: 2, vy: 5.0, aim: -0.15 }),
    S('quadBack', 'Quad back', 'Quadruple back tuck', { saltos: -4, vy: 7.6, aim: -0.25 }),
    S('tripleBackFull', 'Twisting triple', 'Triple back tuck with full twist', { saltos: -3, twists: 1, vy: 6.9, aim: -0.25 }),
    S('doubleBack', 'Double back tuck', 'Double salto backward tucked', { saltos: -2, vy: 5.6, aim: -0.25 }),
    S('frontTuck', 'Front tuck', 'Salto forward tucked', { saltos: 1, front: true, vy: 4.4, vz: 1.0, vzR: 0.8, aim: -0.12 }),
    S('frontPike', 'Front pike', 'Salto forward piked', { saltos: 1, front: true, shape: 'pike', vy: 4.6, vz: 1.0, aim: -0.06 }),
    { id: 'backHandspring', dir: -1, name: 'Back handspring', fig: 'Flic-flac', entry: ['stand', 'rebound'], run: handspringBack },
    { id: 'handstand', name: 'Handstand', fig: 'Handstand (2 s)', entry: ['stand', 'rebound'], run: handstandSkill },
    { id: 'pressHandstand', name: 'Press to handstand', fig: 'Straddle press to handstand (2 s)', entry: ['stand'], run: handstandSkill, press: true, hold: 2 },
    { id: 'scale', name: 'Scale', fig: 'Front scale (2 s)', entry: ['stand'], run: scaleSkill, pose: 'scale' },
    { id: 'arabesque', name: 'Arabesque', fig: 'Arabesque (2 s)', entry: ['stand'], run: scaleSkill, pose: 'arabesque' },
    { id: 'diveRoll', dir: 1, name: 'Dive roll', fig: 'Dive roll', entry: ['stand', 'punchF'], run: diveRollSkill },
    { id: 'backRollHandstand', dir: -1, name: 'Back roll to handstand', fig: 'Roll backward to handstand, pike down', entry: ['stand'], run: handstandSkill, backRoll: true, hold: 0.4 },
    { id: 'endoRoll', dir: 1, name: 'Endo roll', fig: 'Straddle roll forward to handstand, roll forward', entry: ['stand'], run: endoSkill },
    { id: 'forwardRoll', dir: 1, name: 'Forward roll', fig: 'Roll forward', entry: ['stand'], run: rollSkill },
    { id: 'backwardRoll', dir: -1, name: 'Backward roll', fig: 'Roll backward', entry: ['stand'], run: rollSkill },
    { id: 'cartwheel', dir: 1, name: 'Cartwheel', fig: 'Cartwheel', entry: ['stand', 'hurdle'], run: wheelSkill },
    { id: 'roundoff', dir: 1, name: 'Round-off', fig: 'Round-off', entry: ['stand', 'hurdle'], run: wheelSkill, round: true },
    { id: 'frontHandspring', dir: 1, name: 'Front handspring', fig: 'Handspring forward', entry: ['stand', 'hurdle'], run: handspringFront },
    { id: 'run', dir: 1, name: 'Run', fig: 'Run', entry: ['stand'], run: runSkill },
    { id: 'vaultSuperman', name: 'Superman', fig: 'Flying handspring', entry: ['punchF'], run: vaultSkill, apparatus: 'vault', saltos: 1, shape: 'layout', vy: 4.4 },
    { id: 'vaultHandspring', name: 'Handspring vault', fig: 'Handspring forward', entry: ['punchF'], run: vaultSkill, apparatus: 'vault', saltos: 1, shape: 'layout' },
    { id: 'vaultYurchenkoTuck', name: 'Yurchenko tuck', fig: 'Round-off, flic-flac on and salto backward tucked off', entry: ['hurdle'], run: vaultSkill, apparatus: 'vault', roundoff: true, saltos: 2, shape: 'tuck', vy: 3.9 },
    { id: 'vaultYurchenkoLayout', name: 'Yurchenko layout', fig: 'Round-off, flic-flac on and salto backward stretched off', entry: ['hurdle'], run: vaultSkill, apparatus: 'vault', roundoff: true, saltos: 2, shape: 'layout', vy: 4.6 },
    { id: 'vaultFrontTuck', name: 'Handspring front tuck', fig: 'Handspring forward and salto forward tucked', entry: ['punchF'], run: vaultSkill, apparatus: 'vault', saltos: 2, shape: 'tuck', vy: 3.9 },
    { id: 'vaultFrontPike', name: 'Handspring front pike', fig: 'Handspring forward and salto forward piked', entry: ['punchF'], run: vaultSkill, apparatus: 'vault', saltos: 2, shape: 'pike', vy: 4.3 },
    { id: 'vaultFull', name: 'Handspring full twist', fig: 'Handspring forward with 1/1 turn', entry: ['punchF'], run: vaultSkill, apparatus: 'vault', saltos: 1, twists: 1, shape: 'layout', vy: 3.6 },
    { id: 'mrCircles', name: 'Circles', fig: 'Double leg circles', entry: ['stand'], run: circleSkill, apparatus: 'mushroom', n: 3 },
    { id: 'phCircles', name: 'Circles', fig: 'Double leg circles on the pommels', entry: ['stand'], run: circleSkill, apparatus: 'horse', n: 3, tilt: 1.47 },
    { id: 'pbMount', name: 'Jump to support', fig: 'Jump to support', entry: ['stand'], run: pbMount, apparatus: 'pbars' },
    { id: 'pbSwing', name: 'Swing', fig: 'Swing in support', entry: ['support'], run: pbSwing, apparatus: 'pbars' },
    { id: 'pbLsit', name: 'L-sit', fig: 'L-sit (2 s)', entry: ['support'], run: pbLsit, apparatus: 'pbars' },
    { id: 'pbHandstand', name: 'Swing to handstand', fig: 'Swing to handstand (2 s)', entry: ['support'], run: pbHandstand, apparatus: 'pbars' },
    { id: 'pbDismount', name: 'Dismount', fig: 'Swing backward, dismount to the side', entry: ['support'], run: pbDismount, apparatus: 'pbars' },
    { id: 'pbBackSalto', name: 'Back salto dismount', fig: 'Salto backward tucked dismount', entry: ['support'], run: pbDismount, apparatus: 'pbars', saltos: 1, shape: 'tuck' },
    { id: 'rgMount', name: 'Jump to hang', fig: 'Jump to hang', entry: ['stand'], run: barMount, apparatus: 'rings', rings: true },
    { id: 'rgSwing', name: 'Swing', fig: 'Swing in hang', entry: ['hang'], run: barSwing, apparatus: 'rings', amp: 1.0, swings: 6 },
    { id: 'rgPikeInverted', name: 'Piked inverted hang', fig: 'Piked inverted hang (2 s)', entry: ['hang'], run: ringInverted, apparatus: 'rings' },
    { id: 'rgInverted', name: 'Inverted hang', fig: 'Inverted hang (2 s)', entry: ['hang'], run: ringInverted, apparatus: 'rings', straight: true },
    { id: 'rgFlyaway', name: 'Back salto dismount', fig: 'Salto backward tucked dismount', entry: ['hang'], run: barDismount, apparatus: 'rings', saltos: 1, shape: 'tuck', energy: 0.6 },
    { id: 'rgFlyawayLayout', name: 'Layout dismount', fig: 'Salto backward stretched dismount', entry: ['hang'], run: barDismount, apparatus: 'rings', saltos: 1, shape: 'layout', energy: 0.95 },
    { id: 'hbMount', name: 'Jump to hang', fig: 'Jump to hang', entry: ['stand'], run: barMount, apparatus: 'bar' },
    { id: 'hbSwing', name: 'Swing', fig: 'Long swing', entry: ['hang'], run: barSwing, apparatus: 'bar' },
    { id: 'hbGiant', name: 'Giant', fig: 'Giant swing backward', entry: ['hang'], run: barGiant, apparatus: 'bar' },
    { id: 'hbFlyaway', name: 'Flyaway tuck', fig: 'Salto backward tucked dismount', entry: ['hang'], run: barDismount, apparatus: 'bar', saltos: 1, shape: 'tuck', energy: 0.6 },
    { id: 'hbFlyawayLayout', name: 'Flyaway layout', fig: 'Salto backward stretched dismount', entry: ['hang'], run: barDismount, apparatus: 'bar', saltos: 1, shape: 'layout', energy: 0.79 },
    { id: 'hbDoubleBack', name: 'Double back dismount', fig: 'Double salto backward tucked dismount', entry: ['hang'], run: barDismount, apparatus: 'bar', saltos: 2, shape: 'tuck', energy: 1.0 },
    { id: 'hbFullTwist', name: 'Full twist dismount', fig: 'Salto backward stretched with 1/1 twist dismount', entry: ['hang'], run: barDismount, apparatus: 'bar', saltos: 1, twists: 1, shape: 'layout', energy: 0.79 },
    { id: 'halfTurn', name: 'Half turn', fig: 'Jump 1/2 turn', entry: ['stand'], run: turnSkill },
  ].map(s => [s.id, s]));
  const CORE = new Set(Object.values(SKILLS).filter(d => !d.apparatus)); // the built-in floor moves: only these run on the reduced helper lift (added library moves keep theirs)

  // ----- runner -----
  const queue = [];
  let cur = null, curDef = null, entry = 'stand';
  function* hangIdle() { st.phase = 'hang'; hangAssist(); const sg = face(); while (!queue.length) { swingTick(hangBar, sg, 0, 0.6); yield; } return 'hang'; }
  function* idle() { st.phase = 'idle'; ground(1.6); if (st.pose !== 'stand' && st.pose !== 'salute') setPose('stand', { blend: 0.35 }); while (!queue.length) yield; return 'stand'; }
  const idleFor = () => entry === 'hang' ? (kit.idles.hang || hangIdle)() : entry === 'support' ? (kit.idles.support || supportIdle)() : idle();
  function startNext() {
    st.allowBody = false;
    // A standing transition can consume the queue in this same physics step.
    // Let the host stop here without interrupting a rebound, punch or hurdle.
    if (queue.length && !queue[0].link && entry === 'stand' && opts.stopAtStand?.()) queue.length = 0;
    if (queue.length) {
      const nd = SKILLS[queue[0].id];
      if (nd && !nd.apparatus && (entry === 'rebound' || entry === 'punchF' || entry === 'hurdle')) { // keep the momentum: link moves that travel opposite ways
        const vrel = toLane(com().v)[2] * face(), m = vrel > 1.5 ? 1 : vrel < -1.5 ? -1 : entry === 'rebound' ? -1 : 1, need = travelOf(nd), auto = opts.autoLink !== false;
        if (auto && need < 0 && m > 0 && nd.entry.includes('rebound') && vrel > 2.4) { queue.unshift({ id: 'roundoff', opts: { link: true } }); entry = 'hurdle'; }
        else if (auto && need * m < 0) queue.unshift({ link: 'turn', m });
        else if (entry === 'punchF' && !nd.entry.includes('punchF') && nd.entry.includes('hurdle')) entry = 'hurdle';
        else if (m > 0 && entry === 'rebound') entry = nd.entry.includes('punchF') ? 'punchF' : 'stand';
        else if (m < 0 && entry !== 'rebound') entry = nd.entry.includes('rebound') ? 'rebound' : 'stand';
      }
      const q = queue.shift(); curDef = q.link ? LINKS[q.link] : SKILLS[q.id]; linkNow = !!(q.link || (q.opts && q.opts.link));
      if (q.link) { st.skill = curDef.id; resultDone = false; skillT0 = st.t; ctxEntry = entry; fl = null; cut = false; cur = curDef.run(q); return; }
      if (!curDef.entry.includes(entry)) {
        const on = entry === 'hang' || entry === 'support', needs = curDef.entry[0] === 'hang' || curDef.entry[0] === 'support';
        if (on || needs) { queue.length = 0; emit('skipped', { id: q.id, why: on ? 'on the bar' : 'not on the bar' }); curDef = null; st.skill = null; cur = idleFor(); return; }
        entry = 'stand';
      }
      legsCollide(true);
      st.skill = q.id; emit('skillStart', { id: q.id, name: curDef.name, entry });
      resultDone = false; skillT0 = st.t; ctxEntry = entry; fl = null; cut = false;
      cur = curDef.run(curDef, q.opts || {}, { entry, skip: skipNext }); skipNext = 0;
    } else { curDef = null; st.skill = null; cur = idleFor(); }
  }
  function swap(q, e, skip) { // drop the running move and go straight into another from the state he is in
    const def = SKILLS[q.id]; if (cur) cur.return(); queue.length = 0; if (!def.entry.includes(e)) e = 'stand';
    curDef = def; st.stumble = 0; st.skill = q.id; st.allowBody = false; st.adjust = null; legsCollide(true); as.hover = 0; as.drive = null; fl = null; lateRebound = false; resultDone = false; cut = false; linkNow = false; skillT0 = st.t; ctxEntry = e; entry = e;
    emit('skillStart', { id: q.id, name: def.name, entry: e, interrupt: true });
    cur = def.run(def, q.opts || {}, { entry: e, skip });
  }
  function fall(reason) { if (st.ragdoll) return; const act = fl ? fl.actual() : null; fl = null; releaseAll(); entry = 'stand'; if (cur) cur.return(); if (curDef && !curDef.link && !resultDone) finish(curDef, { landing: 'fall', ded: 1.0, reason, ...(act ? { actual: act, shape: act.shape } : {}) }); /* every move started gives a result, also when he comes off half way */ curDef = null; st.skill = null; cur = goFall(reason); }
  function step() {
    st.t += dt;
    readContacts(); measure();
    if (hangBar && hangBar.rings && (grips.L || grips.R)) { // the gymnast steadies the rings: a spring and damper toward where they hang at rest
      for (const sd of ['L', 'R']) { const r = st.rings[sd], b = r.body, t = b.translation(), v = b.linvel(), k = 420 * mode.assist, c = 320 * mode.assist;
        b.applyImpulse({ x: (k * (r.p[0] - t.x) - c * v.x) * dt, y: 0, z: (k * (r.p[2] - t.z) - c * v.z) * dt }, true); }
      ringBarUpdate(hangBar);
    }
    // anything but feet and hands on the floor while performing = fall
    if (grace > 0) grace--; // contacts from before a reset are stale for a tick or two
    else if (!st.ragdoll && st.phase !== 'getup' && touch.wall) fall('barrier');
    else if (!st.ragdoll && st.phase !== 'getup' && !st.allowBody && (touch.body || (touch.shins && st.phase !== 'idle' && Math.abs(st.theta - upright(st.theta)) > 0.9))) fall('body');
    if (!cur) startNext();
    const r = cur.next();
    if (r.done) {
      if (r.value === 'fall') { cur = null; fall('landing'); cur.next(); }
      else { entry = lateRebound && r.value !== 'fall' ? lateRebound : r.value || 'stand'; lateRebound = false; startNext(); cur.next(); }
    }
    driveJoints(); applyAssists(); if (kit.hooks.step) kit.hooks.step();
  }

  // ----- kit: the internals, for add-on modules (apparatus.js replaces the apparatus runners; moves.js can build new motions) -----
  const kit = {
    GROUP_REACH, R, world, dt, opts, mode, sb, parts, list, joints, st, cmd, as, touch, grips, sliding, queue, events, SKILLS, POSES, MASS, ARMS, pb, eX, laneQ,
    math: { TAU, clamp, smooth, qmul, qconj, qaxis, qrot, rotvec, dot, cross },
    expandPose, poseInertia, toLane, fromLane, emit, setPose, setPoseOnce, com, spin, timeTo, torqueBoth, nudge, wait, launch, ground, flight, land, recover, finish, quality,
    face, upright, handPos, grab, release, releaseAll, barState, swingTick, kickOf, kickCue, giantE, hangAssist, ringBarUpdate, supportShape, supportTick, armAim, armsCollide, legsCollide, slideGrips, balanceHold, holdResult, postHold, planSpin, pbCue, pbReadiness, pbPress, pbPush, gripPull, LAND_H, I_PREP,
    idles: {}, // idles.hang / idles.support: generator functions that replace the built-in waiting on the bar / in support
    over: {},  // over.supportShape / over.supportTick / over.swingTick: replace those built-in helpers (same arguments), so the built-in runners use them too
    hooks: {}, // hooks.step(): called every tick after the joints and assists, for extra forces
    get G() { return G; }, get groundY() { return groundY; }, set groundY(v) { groundY = v; },
    get hangBar() { return hangBar; }, set hangBar(v) { hangBar = v; },
    get psiRaw() { return psiRaw; }, set psiRaw(v) { psiRaw = v; },
    get kickArmed() { return kickArmed; }, set kickArmed(v) { kickArmed = v; },
    get entry() { return entry; },
  };
  const api = {
    kit, VERSION, parts, list, joints, st, events, touch, mode, SKILLS, mass: MASS,
    /** advance the controller one tick; call just before world.step() */
    step,
    /** queue one or more skills: perform('backHandspring', 'backTuck') or perform({id, opts}) */
    perform(...ids) { for (const i of ids.flat()) { const q = typeof i === 'string' ? { id: i } : i; if (!SKILLS[q.id]) throw new Error('unknown skill ' + q.id); queue.push(q); } return api; },
    clearQueue() { queue.length = 0; },
    stepToCorner(targetZ, direction) { queue.push({ link: 'corner', targetZ, direction }); },
    jogTo(targetZ, direction, stick) { queue.push({ link: 'jog', targetZ, direction, stick }); },
    /** Switch to another move right now, from wherever he is, instead of finishing the current one. item = id or {id, opts}.
     *  Wind-up: the take-off is swapped without restarting the dip. In the air: the flight changes (extra salto if the height
     *  allows, more twist, new shape). Landing or recovering: straight into the new move as a rebound, no stand. Mid-tumble
     *  (hands on the floor): it launches from the next foot contact. Returns false if it cannot be done (then queue it). */
    /** change body shape during a flight ('tuck' | 'pike' | 'layout' | 'straddle' | 'star'); true if taken. The spin speeds up or slows by real inertia. */
    shape(n) { return fl ? fl.shape(n) : false; },
    interrupt(item) {
      const q0 = typeof item === 'string' ? { id: item } : item, def = SKILLS[q0.id]; if (!def) throw new Error('unknown skill ' + q0.id);
      const q = { id: q0.id, opts: { quick: true, ...(q0.opts || {}) } };
      if (st.ragdoll || st.phase === 'fall' || st.phase === 'getup') return false;
      if (!curDef) { if (!def.entry.includes(entry)) return false; queue.length = 0; queue.push(q); return true; }
      if (curDef.apparatus || def.apparatus) return false;
      if (fl) return def.run === saltoSkill ? fl.try(def, q.opts) : false;
      const ph = st.phase;
      if (ph === 'set' || ph === 'push' || ph === 'punch') { swap(q, ctxEntry, st.t - skillT0); return true; }
      if (ph === 'land' || ph === 'recover' || ph === 'step' || ph === 'bounce') {
        if (!resultDone) {
          // Chaining out of a stumble must keep its landing deduction.
          const score = ph === 'step' && landRes?.recovery ? {} : { landing: 'rebound', ded: 0 };
          finish(curDef, { ...landRes, ...score, interrupted: true });
        }
        const vr = toLane(com().v)[2] * face();
        if (opts.autoLink !== false && travelOf(def) * vr < 0 && Math.abs(vr) > 0.6) { // still travelling the other way: bounce, turn (or round-off) and carry on
          if (cur) cur.return(); queue.length = 0; queue.push(q); entry = vr > 0 ? 'punchF' : 'rebound'; lateRebound = false; st.adjust = null; legsCollide(true); as.hover = 0; as.drive = null; as.lift = 0; startNext(); return true;
        }
        const fwd = vr > 0.3, e = fwd && def.entry.includes('punchF') ? 'punchF' : def.entry.includes('rebound') ? 'rebound' : def.entry.includes('punchF') ? 'punchF' : 'stand';
        swap(q, e, 0.2); return true;
      }
      queue.length = 0; queue.push(q); cut = true; return true; // mid-tumble: carries on to the feet (holds end, exits hurry), then goes
    },
    /** true while a flight can still be changed by interrupt() */
    get canMorph() { return !!fl; },
    /** +1 facing down the lane, -1 after a half turn */
    get facing() { return face(); },
    get busy() { return !!curDef || queue.length > 0 || st.ragdoll || st.phase === 'getup'; },
    /** drop into ragdoll now (e.g. hit by something) */
    fall, getUp() { st.wantUp = true; },
    setPose, com, spin, timeTo, poseInertia, grab, release, releaseAll, barState,
    /** tell the gymnast which bar to use for bar moves (from createBar) */
    useBar(bar) { st.bar = bar; },
    /** tell the gymnast which parallel bars to use (from createPBars) */
    usePBars(b) { st.pbars = b; },
    /** tell the gymnast which rings to use (from createRings) */
    useRings(r) { st.rings = r; },
    /** tell the gymnast which mushroom to use (from createMushroom); stand him mushroom.standBack metres behind its centre, facing it */
    useMushroom(m) { st.mushroom = m; },
    /** tell the gymnast which pommel horse to use (from createPommelHorse); stand him horse.standBack metres behind its centre, facing it */
    useHorse(h) { st.mushroom = h; },
    /** Opt in before a Floor session. The base simulation stays competition-compatible. */
    setAirAssist(intensity) {
      airAssist = opts.mode === 'realistic' || !Number.isFinite(intensity) ? 0 : clamp(intensity, 0, 1.35);
    },
    /** Sandbox for Fun and Crazy modes: multipliers, 1 = normal. Call before a run (not mid-move). gravity 0.2..2, bounce 0..3,
     *  spin 0.5..3, air 0.5..3 change the physics here. slowmo 0.25..1 and size 0.6..1.6 are returned for the caller to apply:
     *  step the simulation timeScale times as often per real second, and draw the gymnast (and apparatus) at drawScale. */
    setSandbox(v = {}) {
      const lim = { gravity: [0.2, 2], bounce: [0, 3], spin: [0.5, 3], slowmo: [0.25, 1], size: [0.6, 1.6], air: [0.5, 3] };
      for (const k in lim) sb[k] = clamp(v[k] ?? 1, lim[k][0], lim[k][1]);
      world.gravity = { x: 0, y: -world.__g0 * sb.gravity, z: 0 }; G = world.__g0 * sb.gravity;
      const r = clamp((sb.bounce - 1) * 0.3, 0, 0.6);
      for (const p of list) if (p.collider) { p.collider.setRestitution(r); p.collider.setRestitutionCombineRule(r > 0 ? R.CoefficientCombineRule.Max : R.CoefficientCombineRule.Average); }
      return { ...sb, timeScale: sb.slowmo, drawScale: sb.size };
    },
    get sandbox() { return { ...sb }; },
    /** tell the gymnast which vault to use (from createVault) */
    useVault(v) { st.vault = v; },
    setGround(y) { groundY = y; },
    /** teleport to a standing start at [x, y, z] */
    reset(pos = origin) {
      releaseAll(); if (cur) cur.return(); cur = null; curDef = null; queue.length = 0; entry = 'stand';
      groundY = opts.groundY ?? 0;
      Object.assign(st, { ragdoll: false, phase: 'idle', theta: 0, phi: 0, tilt: 0, skill: null }); thRaw = 0; phRaw = 0;
      Object.assign(as, { att: 'full', strength: 1.6, com: 1.6, thetaRef: 0, phiRef: 0, phiRate: 0, lean: null, leanNow: 0, lift: 0, liftY: 0.97, steer: null, on: 'feet', drive: null, hover: 0, qRef: null, wRef: null, hold: null });
      grace = 3; st.adjust = null; lateRebound = false; st.allowBody = false; st.wantUp = false; st.wobble = 0; st.psi = 0; psiRaw = 0; sliding.length = 0; legsCollide(true); armsCollide(true); for (const k in touch) touch[k] = false;
      for (const J of joints) { J.boost = 1; J.boostTo = 1; }
      for (const p of list) {
        const wp = fromLane(p.center);
        p.body.setTranslation({ x: wp[0] + pos[0], y: wp[1] + pos[1] + groundY, z: wp[2] + pos[2] }, true);
        p.body.setRotation(laneQ, true); p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); p.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
      for (const J of joints) { J.pos = 0; J.vel = 0; }
      setPose('stand'); cmd.gainNow = 1;
    },
  };
  return api;
}
