// Flip Stars apparatus motion: force and body wave on pommel, rings, parallel bars and high bar.
// Add-on for gymnast.js: call installApparatus(gym) once after createGymnast(). No imports: everything comes from gym.kit.
// Owned by the apparatus-motion thread. gymnast.js keeps its own (older) runners as a fallback when this is not installed.
export const APPARATUS_VERSION = '0.2.10';
// Sizes every move is tested at (test/grips.mjs with SIZES / WIDTH / PGAP), in metres. Heights are above the surface he stands on
// (the mat top), as passed to createBar / createRings / createPBars / createMushroom / createPommelHorse.
export const APPARATUS_LIMITS = { bar: { height: [2.1, 2.8] }, rings: { height: [2.19, 3.0], width: [0.4, 0.6] }, pbars: { height: [1.3, 2.0], width: [0.4, 0.6] },
  mushroom: { height: [0.2, 0.6] }, horse: { height: [0.8, 1.15], pommelGap: [0.43, 0.64] } };
export function installApparatus(gym, cfg = {}) {
  const K = gym.kit; if (!K) { console.warn('apparatus.js: this gymnast.js has no gym.kit'); return gym; }
  const { dt, mode, parts, joints, st, cmd, as, touch, grips, sliding, queue, SKILLS, MASS, ARMS, pb, eX, laneQ } = K;
  const { TAU, clamp, smooth, qmul, qconj, qaxis, qrot, rotvec, cross } = K.math;
  const { expandPose, toLane, emit, setPose, com, spin, torqueBoth, nudge, wait, launch, ground, flight, land, recover, finish, quality,
    face, upright, handPos, grab, release, releaseAll, barState, kickOf, hangAssist, armAim, armsCollide, legsCollide } = K;
  const JN = Object.fromEntries(joints.map(J => [J.name, J]));
  const fam = n => n.replace(/[LR]$/, '');
  const stiffen = map => { for (const J of joints) J.boostTo = map[fam(J.name)] ?? 1; };
  const norm = v => { const n = Math.hypot(...v) || 1; return v.map(c => c / n); };

  let carry = null; // set when one pommel element hands straight over to the next: { w, sciss }
  const flowNext = M => { const nd = queue.length && queue[0].id ? SKILLS[queue[0].id] : null; return !!nd && nd.run === circleSkill && cfg.flow !== false && (nd.id==='phPress' || nd.id==='phHelicopter' || (nd.apparatus === 'horse') === !!M.horse); };
  function* circleSkill(def, o, ctx) {
    const G = K.G, M = st.mushroom; if (!M) throw new Error('no mushroom set: call gym.useMushroom(mushroom) first');
    const pass = !!(o.pass ?? def.pass); // course move: half a circle round the side and off the far side, facing the way he was going
    const d = face(), th0 = upright(st.theta), dirn = o.dir ?? 1;
    let n = o.n ?? def.n ?? 3;
    const level = K.opts.arcadeLevel?.() || 0;
    const helicopter = def.id==='phHelicopter';
    const press = helicopter || def.id==='phPress';
    const lift = helicopter ? .32 : level ? .07+.014*level : 0;
    const a0 = M.horse ? M.lean : Math.acos(clamp((M.height - K.groundY + 0.56) / 1.38, 0.3, 0.98)), a1 = (def.tilt ?? 1.33) + lift;
    const qF = qmul(laneQ, qaxis(0, 1, 0, as.phiRef)), G_ = { L: d > 0 ? M.L : M.R, R: d > 0 ? M.R : M.L }; // his left hand takes the grip on his left
    const tgt = { L: G_.L.p, R: G_.R.p }, mid = [M.p[0], M.p[1] + 0.02, M.p[2]];
    const hS = 0.58, ffH = M.horse ? (o.ff ?? 0.6) : 0, beMax = M.horse ? (o.be ?? 0.5) : 0.3; // shoulder height over the hands: lower on the wider pommels so the free hand can reach back down
    const handGap = sd => { const h = handPos(sd); return Math.hypot(h[0] - tgt[sd][0], h[1] - tgt[sd][1], h[2] - tgt[sd][2]); };
    const pose = expandPose({ neck: -0.35, an: 0.3 });
    const usePose = (gain = 1.7) => { cmd.pose = pose; cmd.gain = gain; cmd.w = 6 / 0.09; st.pose = 'circle'; for (const J of joints) J.boostTo = ARMS[J.name.replace(/[LR]$/, '')] ?? 1; };
    const flow = !!(ctx && ctx.entry === 'circle' && carry && (grips.L || grips.R)), from = flow ? carry : null; carry = null;
    if (!M.horse && !flow) { // standing too far away or too close to reach (e.g. after the last set of circles): a small hop into place
      const pz = () => { const p = parts.pelvis.body.translation(); return Math.hypot(p.x - M.p[0], p.z - M.p[2]); };
      const far = pz() - (M.standBack ?? 0.92);
      if (Math.abs(far) > 0.05 && Math.abs(far) < 0.9) { // (in or back)
        st.phase = 'step'; ground(1.6); setPose({ sh: 0.3, el: -0.3, hip: -0.35, kn: 0.6, an: -0.25, lean: 0.12 }, { blend: 0.14 }); yield* wait(0.16);
        setPose({ sh: -0.3, el: -0.2, an: 0.5 }, { gain: 1.6, blend: 0.08 }); as.com = 0;
        yield* launch({ vy: 1.1 + 0.5 * Math.min(1, Math.abs(far) / 0.6), vz: clamp(far / 0.3, -2.2, 2.2) * d, w: 0, fixed: true }, 0.08);
        st.phase = 'air'; for (let tt = 0; tt < 0.5 && !(touch.feet && tt > 0.06); tt += dt) yield;
        ground(2.0); setPose('stand', { blend: 0.2 }); yield* wait(0.25);
      }
    }
    // 1. lean forward onto the hands (front support with the feet still on the floor)
    st.phase = 'set'; if (!flow) ground(2.0, 0); as.lean = 0; st.allowBody = true;
    let t = 0;
    if (flow) { as.on = 'hands'; as.com = 0; as.lift = 0; } // already up on his hands from the element before: straight on
    else if (M.horse) { // hands on the pommels from the floor, then jump to front support with the thighs against the horse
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
      as.thetaRef = th0 + d * a0 * smooth(t / (pass ? 0.5 : 0.9));
      if (t > (pass ? 0.2 : 0.45)) as.hold = { p: [mid[0], mid[1] + 0.58, mid[2]], k: 0.6 * smooth((t - (pass ? 0.2 : 0.45)) / 0.3) }; // bring the shoulders in over the hands
      armAim(pose, 'L', tgt.L); armAim(pose, 'R', tgt.R); pose.spine = 0; usePose(1.4);
      if (t > (pass ? 0.3 : 0.5) && handGap('L') < 0.12 && handGap('R') < 0.12) break;
      yield;
    }
    if (!flow && (handGap('L') > 0.25 || handGap('R') > 0.25)) { // too far away to reach it
      st.allowBody = false; finish(def, { shape: 'circle', circles: 0, landing: 'large step', ded: 0.3, missed: true }); yield* recover('stand', 0.6); return 'stand';
    }
    if (!M.horse && !flow) { grab('L', G_.L); grab('R', G_.R); emit('hands', {}); }
    if (!flow) as.hold = { p: [mid[0], mid[1] + hS, mid[2]] };
    for (t = 0; t < (pass ? 0.1 : 0.3) && !flow; t += dt) { armAim(pose, 'L', tgt.L); armAim(pose, 'R', tgt.R); usePose(1.5); yield; } // settle in front support
    // 2. circles. The shoulders are placed by the arms and the trunk is steered round the cone; everything below the
    // waist is thrown: soft hips, the legs trail the hips (hip lead), hang a little under gravity (pike in front, side
    // bend at the sides, slight arch behind), each hand push speeds the circle up and it coasts in between.
    st.phase = 'circle'; as.com = 0; as.strength = cfg.circleTrunk ?? 2.2; as.lift = 0;
    let phi = Math.PI, w = 0, turns = 0, err = 0, cnt = 0, qPrev = null, cued = false, lost = 0, tc = 0, tEnd = 0;
    const rolling = !!from && !from.sciss && from.w > 0; if (rolling) { w = from.w; tc = 1; } // circles into circles or flairs: the swing never stops
    // A live leg change starts at the current angle. Count complete flairs
    // from the next front support so a partial turn never earns credit.
    if (from?.phi != null) {
      const completed = (from.phi - Math.PI) / TAU;
      turns = completed - Math.ceil(completed - 1e-6);
      phi = Math.PI + turns * TAU;
      tc = from.tc;
    }
    let onward = false; // the next element is another one on the hands: no feet down in between
    const w0 = TAU * (helicopter ? 1.28 : level ? 1.05+.016*level : 1) / (o.period ?? def.period ?? 1.0), habLim = JN.habL.lim.slice();
    const setHab = lo => { for (const n of ['habL', 'habR']) { JN[n].lim[0] = lo; JN[n].j.setLimits(lo, JN[n].lim[1]); } };
    setHab(-0.6); // both legs may swing to one side together
    const SOFT = { el: 5, sh: 3, ab: 3, hip: cfg.circleHip ?? 0.8, hab: cfg.circleHip ?? 0.8, spine: 0.7, neck: 0.6 };
    const lagA = cfg.circleLag ?? 0.26, sagA = cfg.circleSag ?? 0.15, armT = { L: 0, R: 0 }, hipShare = cfg.circleShare ?? 0.75;
    const dropMax = clamp(a1 - (Math.acos(clamp((M.height - K.groundY + 0.36) / 1.4, 0, 1)) + 0.14), 0.04, 0.35); // on a low mushroom poor timing may not put the feet on the floor
    const coneQ = (p, a) => qmul(qF, qaxis(-Math.cos(p), 0, Math.sin(p), a));
    const strad = (o.legs ?? def.legs) === 'straddle' ? (cfg.flairStraddle ?? 0.66) + lift*.65 : 0, RO = strad ? 0.3 : 0.42; // flairs: the same circle with the legs wide apart, so each hand lifts a little sooner
    const sciss = M.horse && !!(o.scissors ?? def.scissors); let pelG = null;
    try {
    if (sciss) {
      // Scissors: the body swings from side to side over the horse like a pendulum hung from the shoulders, one leg in front of
      // the horse and one behind; at the top of each side swing the hand on that side lifts and the legs change places.
      const B = cfg.scB ?? 1.45, om = TAU / (o.period ?? def.period ?? 1.9), S = cfg.scSplit ?? 0.8, Te = 0.6, sdir = from?.phi != null ? Math.sign(Math.sin(from.phi * dirn)) || 1 : cfg.scSign ?? 1;
      const q0 = coneQ(Math.PI, a0), sideQ = be => qmul(qF, qaxis(0, 0, 1, be * sdir));
      const nl = (qa, qb, u) => { const dp = qa.x * qb.x + qa.y * qb.y + qa.z * qb.z + qa.w * qb.w, f = dp < 0 ? -1 : 1, q = { x: qa.x + (f * qb.x - qa.x) * u, y: qa.y + (f * qb.y - qa.y) * u, z: qa.z + (f * qb.z - qa.z) * u, w: qa.w + (f * qb.w - qa.w) * u }, m = Math.hypot(q.x, q.y, q.z, q.w); return { x: q.x / m, y: q.y / m, z: q.z / m, w: q.w / m }; };
      pelG = parts.pelvis.collider.collisionGroups();
      as.strength = cfg.scTrunk ?? 3; // lifting the whole body up each side takes more of the guide than circling does
      const qIn = flow ? parts.pelvis.body.rotation() : q0, hold = flowNext(M) ? 0.1 : cfg.scSettle ?? 0.4, total = Te + n * Math.PI / om + Te + hold; let ts = 0; st.track = 0; // ends with a moment in front support, both hands on, before the feet come down
      let nextSwitch=1;
      while (ts < total) {
        ts += dt * clamp(1.5 - 2 * (st.track || 0), cfg.scWait ?? 0.3, 1); const q = kickOf(o); // the swing waits for the body when it lags (changing hands at the bottom), instead of dragging it along
        const th = clamp((ts - Te) * om, 0, n * Math.PI), kk = Math.round(th / Math.PI), dth = th - kk * Math.PI;
        // Match the rhythm cue for circles, once per leg switch.
        const untilSwitch=(nextSwitch*Math.PI-th)/om;
        if(nextSwitch<=n && untilSwitch<=.45){
          emit('cue',{what:'circle',in:untilSwitch});
          nextSwitch++;
        }
        const amp = B * (0.82 + 0.18 * q), be = amp * Math.cos(th), bn = be / amp;      // poor timing: a lower swing
        const kin = smooth(ts / Te), kout = smooth((ts - (total - Te - hold)) / Te);
        const free = kout <= 0; // between the first and the last top the legs pass either side of the horse body by the shape of the swing, not by bumping along it
        legsCollide(!free); parts.pelvis.collider.setCollisionGroups(free ? K.GROUP_REACH : pelG);
        let qr = sideQ(be); if (kin < 1) qr = nl(qIn, qr, kin); if (kout > 0) qr = nl(qr, q0, kout);
        // legs: together on the way in and out, split in between, changing places through each top
        const sgn = k => (k % 2 ? -1 : 1);
        let sp = dth > 0.5 ? sgn(kk) : dth < -0.5 ? sgn(kk - 1) : kk === 0 ? smooth(dth / 0.5) : sgn(kk - 1) * Math.cos(Math.PI * (dth + 0.5));
        if (kk === n) sp = dth < -0.5 ? sgn(n - 1) : sgn(n - 1) * (1 - smooth((dth + 0.5) / 0.5));
        if (ts < Te) sp = 0;
        as.wRef = qPrev ? rotvec(qmul(qr, qconj(qPrev))).map(c => c / dt) : null; qPrev = qr; as.qRef = qr;
        const lg = qrot(qr, [0, -1, 0]), lh = Math.hypot(lg[0], lg[2]) || 1, off = 0.2 * smooth(Math.abs(bn)) * (1 - kout) * kin; // shoulders go over the supporting hand
        as.hold = { p: [mid[0] - lg[0] / lh * off, mid[1] + hS + 0.03 * Math.abs(bn), mid[2] - lg[2] / lh * off], ff: ffH };
        const leftUp = lg[0] * (tgt.L[0] - mid[0]) + lg[2] * (tgt.L[2] - mid[2]) > 0; // which hand the legs are over
        for (const [sd, sg] of [['L', 1], ['R', -1]]) {
          const mine = (sd === 'L') === leftUp, up = mine ? Math.abs(bn) * kin * (1 - kout) : 0, rising = mine && (kin < 1 || be * -Math.sin(th) > 0);
          const other = sd === 'L' ? 'R' : 'L';
          if (kout > 0.3) { if (!grips[sd]) { armAim(pose, sd, tgt[sd], true); if (handGap(sd) < 0.4) grab(sd, G_[sd]); } else armAim(pose, sd, tgt[sd]); }
          else if (grips[sd]) { armAim(pose, sd, tgt[sd]); if (up > (cfg.scRel ?? 0.15) && rising && grips[other]) release(sd); }
          else if (up > (cfg.scRel ?? 0.15) + 0.05) armAim(pose, sd, [tgt[sd][0] + sg * d * 0.25, tgt[sd][1] + 0.55, tgt[sd][2]]);
          else { armAim(pose, sd, tgt[sd], true); if (handGap(sd) < (up < 0.2 ? 0.5 : 0.3)) grab(sd, G_[sd]); }
          pose['hip' + sd] = clamp(-0.05 - sg * S * sp, -1.2, 1.0); pose['hab' + sd] = 0.04;
        }
        pose.spine = 0; pose.neck = -0.3; usePose(); stiffen({ ...SOFT, el: cfg.scEl ?? 2.5 });
        const e = rotvec(qmul(qr, qconj(parts.pelvis.body.rotation()))); err += Math.hypot(...e); cnt++; st.track = Math.hypot(...e); st.circlePhi = Math.PI + th * 2;
        lost = grips.L || grips.R ? 0 : lost + dt;
        if (lost > 0.15) { as.qRef = null; as.wRef = null; as.hold = null; st.allowBody = false; return 'fall'; }
        if (Math.abs(dth) < om * dt * 0.6 && kk > 0 && kk <= n && !cued) { cued = true; emit('scissor', { n: kk }); } else if (Math.abs(dth) > 0.3) cued = false;
        yield;
      }
    }
    while (!sciss && tEnd < 0.4) {
      // Switch in the next physics step, keeping the actual grip and
      // momentum. Opening on one arm costs more speed than on two.
      if (o.stopCircles && queue[0]?.opts?.liveLegs && flowNext(M)) {
        carry = { phi, tc, w: w * (1 - .3 * Math.abs(Math.sin(phi))) };
        n = Math.floor(turns);
        onward = true;
        break;
      }
      // Finish the current revolution in front support when the player
      // lets go. Fixed routines keep their original count.
      if (o.stopCircles?.()) n = Math.min(n, Math.max(1, Math.ceil(turns)));
      const q = pass ? Math.max(kickOf(o), 0.5) : kickOf(o), going = turns < n - 1e-6; tc += dt; if (!going) tEnd += dt; // a course pass always gets round: poor timing only makes it lower
      // Finish whole repetitions before changing patterns. A direct
      // flair-to-flair connection keeps the real angular velocity.
      if(!going && !press && tEnd===dt)o.nextLeg?.();
      const nd = flowNext(M) ? SKILLS[queue[0].id] : null, roll = !!nd && !(queue[0].opts?.scissors ?? nd.scissors) && (queue[0].opts?.dir ?? 1) === dirn; // circles or flairs next: keep swinging
      if (!going && roll) { onward = true; carry = { w, sciss: false }; break; }
      if (!going && pass && !sciss) break;
      const k = Math.min(smooth(tc / 0.3), 1 - smooth(tEnd / 0.35));           // legs lift into the circle plane first, come back down after the last circle
      const support = 1 - 2 * ((mode.swing ?? 1) - 1); // trained swing recovers leg height on an imperfect circle
      const al = a0 + (a1 - (M.horse ? cfg.horseDrop ?? 0.1 : dropMax) * (1 - q) * support - a0) * k; // poor timing lowers the legs, but on the horse never so far that they catch the leather
      const surge = 1 + 0.16 * Math.cos(2 * (phi - Math.PI) - 1.0) * k;        // quicker as each hand pushes off, coasting over the front and back
      const wt = !going || tc < 0.22 ? 0 : Math.min(w0 * (0.75 + 0.25 * q * (mode.swing ?? 1)) * surge, roll ? 99 : pass ? 3.5 + 9 * (n - turns) : 1.2 + 9 * (n - turns)); // slow into the last front support
      w += clamp(wt - w, -30 * dt, 12 * dt); if (going) { phi = Math.min(phi + w * dt, Math.PI + n * TAU); turns = (phi - Math.PI) / TAU; } else w = 0;
      const ph = phi * dirn;
      const qc = coneQ(ph, al); // where the legs point
      // legs relative to the trunk: behind the hips along the way they travel, and hanging a little
      const bd = qrot(qc, [0, -1, 0]), bd2 = qrot(coneQ(ph + 0.02 * dirn, al), [0, -1, 0]);
      const tv = norm([bd2[0] - bd[0], bd2[1] - bd[1], bd2[2] - bd[2]]), gd = -bd[1], gp = [bd[0] * gd, -1 + bd[1] * gd, bd[2] * gd]; // travel direction, 'down' across the body
      const wk = clamp(w / w0, 0, 1.2), lg = lagA * wk * k * (0.6 + 0.4 * q), sg_ = sagA * k * (1.1 - 0.2 * q);
      const dw = [gp[0] * sg_ - tv[0] * lg, gp[1] * sg_ - tv[1] * lg, gp[2] * sg_ - tv[2] * lg];
      // the bend is shared: mostly the hips move the other way (up in front, ahead of the feet), the feet stay near their circle
      const rv = cross(bd, dw).map(c => -c * hipShare), ra = Math.hypot(...rv);
      const qr = ra > 1e-6 ? qmul(qaxis(rv[0] / ra, rv[1] / ra, rv[2] / ra, ra), qc) : qc;
      const dv = qrot(qconj(qr), dw); // in the trunk's frame: z = to his front, x = to his left
      as.wRef = qPrev ? rotvec(qmul(qr, qconj(qPrev))).map(c => c / dt) : null; qPrev = qr; as.qRef = qr;
      const fw = qrot(qF, [Math.sin(ph), 0, Math.cos(ph)]), be = beMax * k; // shoulders lean away from the legs
      const bob = 0.046 * k * Math.cos(2 * (phi - Math.PI));                   // the shoulders ride up over the front and back, sink as the weight goes onto one arm
      as.hold = { p: [mid[0] - hS * Math.sin(be) * fw[0], mid[1] + hS * Math.cos(be) + bob, mid[2] - hS * Math.sin(be) * fw[2]], ff: ffH * k };
      const sx = Math.sin(ph); // +1: legs passing his left hand
      for (const [sd, sg, other] of [['L', 1, 'R'], ['R', -1, 'L']]) {
        const over = sx * sg, leaving = Math.cos(ph) * sg * dirn < 0; // legs over this hand's side; leaving = already past it
        if (over > (M.horse && Math.cos(ph) > 0 ? (o.rel ?? 0.15) : RO) && !leaving && k > 0.5 && grips[sd] && grips[other]) release(sd); // lift it out of the way of the legs
        if (grips[sd]) { armAim(pose, sd, tgt[sd]); armT[sd] = 0; }
        else if (over > (M.horse ? 0.15 : RO) && !(leaving && over < 0.78)) {
          armT[sd] += dt; const up = smooth(armT[sd] / 0.12); // the free hand only lifts as far as the legs need, elbow soft, close to the body
          if (M.horse) armAim(pose, sd, [tgt[sd][0] + sg * d * 0.25, tgt[sd][1] + 0.62, tgt[sd][2]]);
          else armAim(pose, sd, [tgt[sd][0] + sg * d * 0.16 * up - fw[0] * 0.1, tgt[sd][1] + 0.46 * up, tgt[sd][2] - fw[2] * 0.1], true);
        }
        else { const reach = armAim(pose, sd, tgt[sd], true); (st.reach ??= {})[sd] = [reach, handGap(sd), over]; if (handGap(sd) < (n - turns < 0.3 && !roll ? 0.3 : over > 0.42 ? 0.07 : over < 0 ? 0.5 : over < 0.2 ? 0.32 : M.horse ? cfg.horseCatch ?? 0.16 : 0.2)) grab(sd, G_[sd]); } // the later it gets, the further the grip closes by itself (never a whole circle on one arm); (coming into the last front support the hand goes straight down) // reach back down behind the legs
        const lead = sg * (strad ? 0.1 : 0.035) * k; // the legs are never glued together: one a touch ahead
        pose['hip' + sd] = clamp(-0.06 * k - dv[2] - lead * Math.cos(ph) - strad * (cfg.flairLift ?? 1) * Math.cos(ph) * k, -1.2, 0.6); // flairs: legs carried higher in front (piked) and behind (arched), where they cross the horse
        pose['hab' + sd] = clamp(sg * dv[0] + 0.02 + strad * k * (1 - (cfg.flairLow ?? 1) * Math.max(0, (cfg.flairSign ?? -1) * sg * Math.sin(ph))) - lead * sg * Math.sin(ph) * 0.5, -0.55, strad ? 1.1 : 0.7); // straddled: at the sides the legs are one above the other, and the lower one stays in so it clears the horse
      }
      pose.anL = pose.anR = 0.3 + 0.88 * k;
      pose.knL = pose.knR = 0;
      pose.spine = clamp(0.04 * k - 0.45 * dv[2], -0.3, 0.4); pose.neck = -0.35 + 0.25 * dv[2];
      usePose(); stiffen(SOFT);
      const e = rotvec(qmul(qr, qconj(parts.pelvis.body.rotation()))); err += Math.hypot(...e); cnt++; st.track = Math.hypot(...e); st.circlePhi = phi;
      lost = grips.L || grips.R ? 0 : lost + dt;
      if (lost > 0.15) { as.qRef = null; as.wRef = null; as.hold = null; st.allowBody = false; return 'fall'; } // both hands off: he comes off
      const rem = TAU - (((phi - Math.PI) % TAU) + TAU) % TAU, wE = Math.max(w, w0 * 0.75); // cue about half a second before each pass through front support
      if (rem > TAU - 1) cued = false; else if (!cued && going && rem / wE <= 0.5) { cued = true; emit('cue', { what: 'circle', in: rem / wE }); }
      yield;
    }
    } finally { setHab(habLim[0]); legsCollide(true); if (pelG !== null) parts.pelvis.collider.setCollisionGroups(pelG); }
    // A late pick can arrive during the final slowdown when the
    // player wasn't driving through the end of the last rotation.
    if(!press && !queue.length)o.nextLeg?.();
    if (!onward && flowNext(M)) { onward = true; carry = { w: 0, sciss }; } // stopped in front support with another element to come
    if (onward) { // hand over on the hands: the next element carries on from here
      finish(def, quality(sciss ? { shape: 'scissor', scissors: n, circles: 0, track: err / Math.max(1, cnt) } : { shape: 'circle', circles: n, track: err / Math.max(1, cnt) }, err / Math.max(1, cnt) * 0.5));
      return 'circle';
    }
    pose.hipL = pose.hipR = 0; pose.habL = pose.habR = 0; pose.spine = 0; pose.neck = -0.35; as.strength = 3;
    if (pass && !sciss && Math.cos(phi) > 0.5) { // in rear support with the legs out in front: push off the hands and land beyond it, on the move
      as.qRef = null; as.wRef = null; as.hold = null; releaseAll(); st.phase = 'air'; as.on = 'feet'; as.com = 0; as.lift = 0; as.att = 'full'; as.strength = 2;
      const cy = com().p[1] - K.groundY, vy = clamp(Math.sqrt(2 * G * Math.max(0.05, 1.05 - cy)), 0.8, 3.4), T = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * G * (cy - 0.95)))) / G;
      const thT = th0 + TAU * Math.round((st.theta - th0) / TAU); as.thetaRef = thT;
      setPose('stick', { gain: 1.5, blend: 0.22 });
      yield* launch({ vy, vz: (o.vz ?? 1.9) * d, w: (thT - st.theta) / (T * 0.8), fixed: true }, 0.1);
      for (t = 0; t < 1.2 && !(touch.feet && t > 0.08); t += dt) yield;
      emit('touchdown', {}); st.allowBody = false; ground(2.0);
      setPose(queue.length ? 'stand' : 'stick', { gain: 1.3, blend: 0.2 }); yield* wait(queue.length ? 0.12 : 0.3);
      finish(def, quality({ shape: 'circle', circles: n, pass: true, track: err / Math.max(1, cnt) }, err / Math.max(1, cnt) * 0.5));
      if (!queue.length) yield* recover('salute', 0.5);
      return 'stand';
    }
    // Close a circle or the last helicopter into a straddled press. Both hands must
    // be planted before the hips can rise over the shoulders.
    if(press && !(grips.L && grips.R)){
      st.allowBody=false; as.hold=as.qRef=as.wRef=null;
      return 'fall';
    }
    if(press){
      st.phase='handstand';
      as.wRef=null;
      as.hold={p:[mid[0],mid[1]+hS,mid[2]],k:1.1,ff:.65};
      let elapsed=0;
      for(t=0;t<1.55;){
        const rise=smooth(t/.6), lower=smooth((t-.9)/.65), u=rise-lower;
        as.qRef=coneQ(Math.PI,a0+(Math.PI-a0)*u);
        const split=.92*Math.sin(Math.PI*u);
        pose.habL=pose.habR=split;
        for(const sd of ['L','R'])armAim(pose,sd,tgt[sd],true);
        usePose(1.8);
        if(t<.9 && t+dt>=.9 && o.holdPress?.(elapsed))elapsed+=dt;
        else t+=dt;
        yield;
      }
      o.nextLeg?.();
      if(flowNext(M)){
        carry={w:0};
        finish(def,quality({shape:'handstand',circles:n,held:elapsed+.3},err/Math.max(1,cnt)*.5));
        return 'circle';
      }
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
      st.phase = 'air'; as.lift = 0; as.com = 0; nudge({ vz: -1.15 * d, vy: 0.6, w: 0 }, 1);
      setPose('stick', { gain: 1.4, blend: 0.3 });
      for (t = 0; t < 0.7 && !(touch.feet && t > 0.05); t += dt) { as.thetaRef = thE + d * a0 * (1 - smooth(t / 0.3)); yield; }
      emit('touchdown', {}); st.allowBody = false; ground(2.0); as.lift = 0.6; as.liftY = 0.85;
      setPose('stick', { gain: 1.3, blend: 0.25 }); yield* wait(0.3); setPose('stand', { blend: 0.3 }); as.liftY = 0.95; yield* wait(0.2); as.lift = 0;
      finish(def, quality(sciss ? { shape: 'scissor', scissors: n, circles: 0, track: err / Math.max(1, cnt) } : { shape: 'circle', circles: n, track: err / Math.max(1, cnt) }, err / Math.max(1, cnt) * 0.5));
      yield* recover(queue.length ? 'stand' : 'salute', 0.5);
      return 'stand';
    }
    setPose('stick', { gain: 1.2, blend: 0.6 });
    for (t = 0; t < 0.9; t += dt) { as.thetaRef = thE + d * a0 * (1 - smooth(t / 0.75)); as.lift = 0.8 * (1 - smooth((t - 0.55) / 0.35)); yield; }
    as.lift = 0; st.allowBody = false; ground(1.6);
    finish(def, quality(sciss ? { shape: 'scissor', scissors: n, circles: 0, track: err / Math.max(1, cnt) } : { shape: 'circle', circles: n, track: err / Math.max(1, cnt) }, err / Math.max(1, cnt) * 0.5));
    yield* recover(queue.length ? 'stand' : 'salute', 0.5);
    return 'stand';
  }


  // ----- parallel bars: support swing with a whip through the body -----
  // Same reference swing as before, but the body is no longer one line: the feet trail the hips through the bottom (arch going
  // forward, hollow going back), the shoulders counter-lean over the hands, the arms give under the load at the bottom and
  // push tall at each end, and the legs are a touch apart in time.
  const sw = { th: 0, v: 0, a: 0, t: -1 };
  K.over.supportShape = (th, hip = 0, kn = 0) => {
    const fresh = st.t - sw.t > 3 * dt; sw.t = st.t;
    const v0 = fresh ? 0 : (th - sw.th) / dt; sw.th = th;
    const vPrev = sw.v; sw.v = fresh ? 0 : sw.v + (v0 - sw.v) * Math.min(1, dt * 30); sw.a = fresh ? 0 : sw.a + ((sw.v - vPrev) / dt - sw.a) * Math.min(1, dt * 20);
    pb.th = th; as.att = 'full'; as.strength = 2.8; as.com = 0; as.lift = 0; as.lean = 0; as.steer = null; as.drive = null; as.on = 'feet';
    const up = clamp(th, 0, 1), fr = clamp(-th, 0, 1), top = clamp((th - 2) / 1, 0, 1);
    const vn = clamp(sw.v / 3.2, -1.2, 1.2), low = 1 - clamp(Math.abs(th) / 2.2, 0, 1);          // speed (+ = legs going back), 1 near the bottom of the swing
    const whip = (cfg.pbWhip ?? 0.34) * vn * (0.35 + 0.65 * low) * (1 - top);                        // + = hollow (feet trail while going back), - = arch
    const drive = (cfg.pbDrive ?? 0.2) * clamp(sw.a / 9, -1, 1) * (1 - low) * (1 - top);           // at the ends the heels (back) or toes (front) lead the turn-round
    const bend = whip - drive;                                                                     // + = hips flexed
    const lean = (cfg.pbLean ?? 0.51) * Math.sin(clamp(th, -1.2, 1.57)) * (1 - top);                  // shoulders ahead of the hands when the legs are behind
    const give = 0.14 * vn * vn * low;                                                             // elbows and shoulders sink under the load at the bottom
    as.thetaRef = pb.th0 + face() * (th - 0.35 * bend);
    const p = expandPose({ sh: clamp(-th + lean + 0.35 * bend, -3.1, 1.15), ab: 0.04, el: -0.03 - give,
      spine: 0.1 * fr - 0.12 * up * (1 - top) + 0.45 * bend, neck: -0.25 * up + 0.1 * fr - 0.3 * bend,
      hip: hip + 0.1 * up * (1 - top) - 0.8 * bend, kn: kn + 0.045 * Math.max(0, bend) * low, an: 1.2 });
    const split = 0.05 * vn * (1 - top); p.hipL -= split; p.hipR += split;                         // one leg a touch ahead: never glued together
    cmd.pose = p; cmd.gain = 1.7; cmd.w = 6 / 0.08; st.pose = 'support';
    stiffen({ ...ARMS, el: 3.2, hip: 0.8, spine: 0.8 });
  };

  // ----- high bar and rings: one continuous wave instead of three fixed shapes -----
  // The shape follows where he is in the swing: a stretch and arch as he drops behind the bar, the kick (hollow, shoulders closing)
  // as he passes under it, opening out long again on the way up. How much depends on how big the swing is, and the feet arrive
  // a touch after the hips whichever way he is travelling.
  const bump = u => { u = Math.abs(u); return u >= 1 ? 0 : Math.cos(u * Math.PI / 2) ** 2; };
  let swAmp = 0;
  K.over.swingTick = (bar, sg, Et, k = 1, tap = true, winding = 1) => {
    const G = K.G, b = barState(bar), x = (((b.psi * sg) % TAU) + TAU) % TAU; // 0 = bottom, pi = top, rising in front
    const big = Et > MASS * G * b.R * 1.2;
    const xw = x > Math.PI ? x - TAU : x; // signed angle from the bottom
    // parked = nearly still away from the bottom: he is about to drop back, so no push at all, never hold him up there against gravity
    const dirn = Math.abs(b.w) > 0.25 ? Math.sign(b.w) : sg, parked = Math.abs(b.w) <= 0.25 && Math.abs(xw) > 0.15 && Math.abs(xw) < 2.5;
    const size = clamp(Math.sqrt(Math.max(0, b.E) / (MASS * G * b.R * 1.4)), 0, 1);       // 0 still hang .. 1 swing to horizontal or more
    swAmp += ((tap ? Math.max(size, big ? 0.7 : 0) : 0) - swAmp) * Math.min(1, dt * 5);
    const xi = (x > Math.PI ? x - TAU : x) - 0.22 * dirn * sg * clamp(Math.abs(b.w) / 4, 0, 1); // the feet come through late
    const arch = swAmp * bump((xi + 0.42) / 0.62), kick = swAmp * (bump((xi - 1.05) / 1.35) + (big ? 0.15 : 0.4) * bump((xi + 1.75) / 0.85)); // also a little hollow at the top of the back swing
    const rings = !!bar.rings, split = 0.04 * swAmp * Math.sin(xi);
    const p = expandPose({ neck: -0.1 - 0.18 * arch + 0.22 * kick, sh: -3.05 - 0.05 * arch + (rings ? 0.33 : 0.49) * kick, ab: rings ? 0.02 + 0.1 * kick : 0,
      spine: -0.41 * arch + 0.36 * kick, hip: 0.41 * arch - 0.63 * kick, kn: 0.035 * arch, an: 1.2 });
    p.hipL += split; p.hipR -= split;
    cmd.pose = p; cmd.gain = 1.6; cmd.w = 6 / 0.1; st.pose = 'swing'; stiffen({});
    let push = clamp(1.4 * (Et - b.E), -380, 380) * k;
    // Extra torque on the player's pump, never on a coast or a reversal.
    if (st.phase==='liveSwing' && tap && push>0) {
      const level = K.opts.arcadeLevel?.() || 0;
      if(level)push *= 1.17+.026*level;
    }
    // Brake on the climb and let gravity reverse the gymnast. Scripted
    // routines keep the original winding, even after a Free Play reversal.
    if (big && dirn !== sg*winding) push = b.E > MASS * G * b.R * 1.5 && xw * b.w * sg > 0 ? -380 * k : Math.min(push, 0);
    let tq = parked ? 0 : -dirn * push;
    if (Math.abs(x - Math.PI) < 0.6 && Math.abs(b.w) < 0.7) tq = -sg * winding * 200 * k * (Et > MASS * G * b.R * 2 ? 1 : -1); // never stall balanced on top: over for a giant, back down otherwise
    torqueBoth([eX[0] * tq / 1.8, eX[1] * tq / 1.8, eX[2] * tq / 1.8]);
    return b;
  };

  const { giantE, kickCue, timeTo, poseInertia, LAND_H, I_PREP } = K;
  const swingTick = (...a) => K.over.swingTick(...a);
  function* barDismount(def, o) {
    const groundY = K.groundY, bar = K.hangBar, sg = face(); hangAssist(); st.phase = 'giant';
    let anyway = false, shape = o.shape || def.shape, saltos = def.saltos, twists = def.twists || 0, Is = poseInertia(shape), top = Is > 8 ? 0.99 : 0.96, down = false;
    const relAt = def.release ?? 1.0, away = bar.rings ? -9 : cfg.relAway ?? 1.3; // on the bar he must still be travelling away from it, or he flies straight up into it
    const cap = bar.rings ? 1.9 : 1.6, tMin = () => anyway ? 0 : (0.53 + 0.22 * saltos + (saltos > 1 ? 0.1 * twists : twists > 1 ? 0.11 * twists : 0)) * (mode.air >= 1 ? 0.9 : 1); // air time the dismount needs
    let t = 0, Ek = def.energy ?? 1.04, pass = 0, seen = false, over = 0, under = 0, short = 0, tries = 0, lastDir = 0, damp = 1, late = false, lates = 0, vz0 = 0, prevE = 0, builtE = 0;
    // When the swing cannot give the dismount he set out to do (not enough spin or height even at full swing, typically after
    // poor timing or on low rings), he does the nearest one that fits instead of throwing it and falling: first without the
    // twist, then tighter (layout, pike, tuck), then one somersault fewer. The result says what he really did.
    const easier = () => {
      if (twists > 0) twists = Math.max(0, twists - 1); else if (shape === 'layout') shape = 'pike'; else if (shape === 'pike') shape = 'tuck'; else if (saltos > 1) saltos--; else return false;
      Is = poseInertia(shape); top = Is > 8 ? 0.99 : 0.96; down = true; tries = 0; damp = 1; lastDir = 0; builtE = 0; emit('downgrade', { saltos, twists, shape }); return true;
    };
    // Let go when the spin he carries fits the dismount: enough to finish in the shape, not more than opening out can absorb.
    // The spin on offer falls as he rises, so a swing with too much is ridden a little higher before letting go. If nothing on
    // this swing fits, he builds or eases the swing by what was missing and goes round again.
    // A live choice commits now. Only prescribed routines build to a target.
    if(o.attempt)Ek=o.attempt.energy;
    while (!o.attempt && t < 20) {
      const Et = giantE(barState(bar)) * Ek;
      const b = swingTick(bar, sg, Et, mode.assist / 1.8, def.saltos > 1), x = (((b.psi * sg) % TAU) + TAU) % TAU; kickCue(b, sg); // only kick through the bottom for doubles
      if (b.w * sg > 1.5 && x > relAt && x < relAt + 0.75) {
        if (pass === 0) {
          const T = timeTo(groundY + LAND_H, b.c), Ls = Math.abs(spin(b.c).L);
          const need = Math.abs(upright(st.theta) - TAU * saltos * sg + (def.aim ?? -0.2) * sg - st.theta);
          const rotOpen = Ls * T / I_PREP, rotMax = Ls * (Math.max(0, T - 0.34) / Is + 0.34 / ((Is + I_PREP) / 2));
          const tw2 = twists > 0 && saltos > 1, loF = 0.99 + 0.22 * clamp((I_PREP - Is) / 8.7, 0, 1);
          const lo = rotOpen * (tw2 ? Math.min(loF, 1.08) : loF); // tucked dismounts must need a real tuck, or he opens beside the bar and kicks it (a twisting double is stretched for the twist anyway)
          if (K.opts.debug) K.opts.debug({ x, T, need, lo, rotMax, Ek, w: b.w, vz: toLane(b.c.v)[2] * sg, built: b.E / Et });
          const vz = toLane(b.c.v)[2] * sg; if (!seen) vz0 = vz;
          const usable = vz > Math.min(away, Math.max(0.7, 0.9 * vz0)); // a weak tap never reaches the usual speed away from the bar: then the start of the window is as good as it gets
          const eps = Math.min(0.3, 0.03 * Math.max(0, tries - 3)); // each swing that does not fit makes him less fussy, so he never swings for ever
          const low = T < tMin() * (1 - eps);
          if (usable || !seen) { over = need < lo * (1 - eps) ? lo / need : 0; const hi = tw2 ? Math.min(rotMax * top, rotOpen * loF * (mode.air < 1 ? 1.2 : 1.5)) : rotMax * top; // a twisting double only works with nearly all the spin it needs (tucking harder over-rotates it)
            under = need > hi * (1 + eps) ? need / hi : 0; short = low ? (tMin() / T) ** 1.5 : 0; } // judge the swing by the part he could let go in
          if (!seen) { late = !bar.rings && b.E < 0.97 * Et && b.E > 1.03 * prevE && lates < 3; prevE = b.E; } // the swing is still growing: whatever is missing is not the plan's fault
          seen = true;
          if (!low && !over && !under && usable && !late) break; // not off a half-built swing: it is low and short of time
        }
      } else {
        if (seen && pass === 0 && (x > relAt + 0.75 && x < 3 || b.w * sg < 0)) { // past the window, or the swing has turned back before its end (rings)
          if (late) { lates++; pass = 2; t += dt; yield; continue; } // the swing was still growing: no verdict on the plan yet
          const dirNow = over ? -1 : 1; if (lastDir && dirNow !== lastDir) damp *= 0.5; lastDir = dirNow; tries++; // overshot the other way: take half the step next time
          if (over && short && easier()) { /* too much spin and still too low: this bar cannot give that dismount at any swing */ }
          else if (over) { // still too much at the end of the window: ease off (a bar swing never parks on top: either clearly over or clearly not)
            let e = Ek * clamp(over ** (-1.2 * damp), 0.85, 1 - 0.03 * damp);
            if (!bar.rings && e > 0.84 && e < 1.0) e = Ek > 1.0 ? 1.0 : 0.84;
            Ek = e;
          } else if ((under || short) && (Ek >= cap - 1e-6 || builtE && prevE < 1.04 * builtE)) { if (!easier()) anyway = true; } // the swing has no more to give: do the easier dismount, or the simplest one as it comes
          else { builtE = prevE; Ek = Math.min(cap, Ek * clamp(Math.max(under, short, 1) ** (1.2 * damp), 1 + 0.04 * damp, 1.25)); }
          pass = 2;
        }
        if (x > 3.3) { pass = 0; seen = false; }
      }
      t += dt; yield;
    }
    releaseAll(); emit('takeoff', { from: 'bar', energy: Ek, waited: t });
    // The double-twisting dismount rises off both rings. Redirect the
    // push toward the mat only on a timed release and keep the real carry.
    if(def.id==='rgStarDoubleFull' && o.attempt?.q>.25){
      const {q,dir}=o.attempt, c=com(), v=toLane(c.v), vy=v[1]+1.15;
      const T=(vy+Math.sqrt(vy*vy+2*K.G*Math.max(.05,c.p[1]-groundY-LAND_H)))/K.G;
      const need=upright(st.theta)-st.theta-sg*dir*TAU*saltos;
      const L=K.planSpin({need,T,shape,I0:poseInertia('layout')});
      nudge({vx:v[0],vy,vz:v[2],L},clamp((q-.25)/.35,0,1));
    }
    const fullIn = saltos === 2 && twists === 1 && shape === 'tuck';
    const res = yield* flight({ saltos: -saltos * sg * (o.attempt?.dir??1), twists, shape, fullIn, aim: (def.aim ?? -0.2) * sg, input: o.input });
    res.saltos = -saltos; if (down) { res.twists = twists; res.shape = shape; res.downgraded = true; }
    yield* land(res);
    finish(def, res);
    if (res.landing === 'fall') return 'fall';
    yield* recover('salute', 0.6);
    return 'stand';
  }


  // flairs: circles with the legs straddled (ids for moves.js to build on: base 'mrFlairs' / 'phFlairs', or legs: 'straddle' on any circle def)
  if (SKILLS.mrCircles && !SKILLS.mrFlairs) SKILLS.mrFlairs = { ...SKILLS.mrCircles, id: 'mrFlairs', name: 'Flairs', fig: 'Flairs (straddled circles) on the mushroom', legs: 'straddle', n: 3 };
  if (SKILLS.phCircles && !SKILLS.phFlairs) SKILLS.phFlairs = { ...SKILLS.phCircles, id: 'phFlairs', name: 'Flairs', fig: 'Thomas flairs on the pommels', legs: 'straddle', n: 3 };
  if (SKILLS.phCircles && !SKILLS.phScissors) SKILLS.phScissors = { ...SKILLS.phCircles, id: 'phScissors', name: 'Scissors', fig: 'Scissor forward', scissors: true, n: 2 };
  if(SKILLS.phCircles)SKILLS.phPress={...SKILLS.phCircles,id:'phPress',name:'Press to handstand',fig:'Circle to handstand',n:1};
  // ----- p-bars for courses: on at one end straight out of a run, off the far end into a run (Endless / Build) -----
  // pbRunOn: jumps forward between the rails to support (opts.fromEnd: how far the hands land before the far end, default 0.75 m;
  // the jump carries at most 1.7 m, so short rails of about 2 m look best). The run's speed goes into the first forward swing.
  function* pbRunOn(def, o) {
    const B = st.pbars; if (!B) throw new Error('no parallel bars set: call gym.usePBars(bars) first');
    const d = face(), half = B.L.half, sC = (toLane(com().p)[2] - toLane(B.p)[2]) * d, v0 = toLane(com().v)[2] * d;
    const sT = clamp(half - (o.fromEnd ?? 0.75), Math.min(-half + 0.25, half - 0.3), sC + 1.7);
    // Guide the hands around the rails until the grip joints take over.
    K.armsCollide(false);
    st.phase = 'push'; setPose({ spine: -0.05, sh: 0.15, el: -0.2, ab: 0.04, hip: 0.1, an: 0.65 }, { gain: 2, blend: 0.08 }); ground(1.4, 0); as.lean = 0;
    const rise = B.height - (K.groundY + 0.80) + 0.09, vy = Math.sqrt(2 * K.G * Math.max(0.1, rise)), T = vy / K.G;
    const vz = clamp((sT - sC) / (T * 0.95 + 0.05), -1, 3.6);
    yield* launch({ vy, vz: vz * d, w: 0, fixed: true }, 0.1);
    st.phase = 'air'; as.att = 'full'; as.strength = 1.6; as.com = 0; as.lean = 0;
    setPose({ sh: 0.05, el: -0.12, ab: 0.05, an: 1.2 }, { gain: 1.6, blend: 0.12, stiff: ARMS });
    let t = 0, got = false;
    for (; t < 1.3; t += dt) {
      const hl = handPos('L'), hr = handPos('R'), cv = com().v[1];
      const there = (toLane(hl)[2] - toLane(B.p)[2]) * d > sT - 0.12; // far enough along the rails
      if (hl[1] > B.height - 0.03 && hr[1] > B.height - 0.03 && there || (cv < 0.4 && hl[1] > B.height - 0.12 && t > 0.15)) { grab('L', B.L); grab('R', B.R); got = true; break; }
      if (t > 0.25 && touch.feet) break;
      yield;
    }
    K.armsCollide(true);
    if (!got) { yield* land({}); finish(def, { shape: 'mount', landing: 'large step', ded: 0.3, missed: true }); queue.length = 0; return 'stand'; }
    pb.th0 = upright(st.theta); pb.A = clamp(0.3 * Math.max(vz, v0), 0.25, 0.9); pb.phi = Math.PI; st.phase = 'support'; // the legs swing through to the front first
    finish(def, { shape: 'mount', landing: 'stuck', ded: 0 });
    return 'support';
  }
  // pbRunOff: one swing back, then lets go on the forward swing and flies off the end feet first, landing on the move (no salute when something is queued)
  function* pbRunOff(def, o) {
    const d = face(); let t = 0, back = false; st.phase = 'swing';
    while (t < 6) { const sw = K.supportTick(o.amp ?? 1.1); K.pbCue(sw); t += dt; if (sw.sn > 0.7) back = true; if (back && sw.cs < 0 && sw.sn < -(o.relAt ?? 0.55)) break; yield; }
    releaseAll();
    const vy = o.vy ?? 2.0, T = (vy + Math.sqrt(vy * vy + 2 * K.G * Math.max(0.05, com().p[1] - K.groundY - K.LAND_H))) / K.G;
    yield* launch({ vy, vx: 0, vz: (o.vz ?? 2.6) * d, w: (pb.th0 - st.theta) / (T * 0.8) }, 0.08);
    st.phase = 'air'; as.att = 'full'; as.strength = 1.4; as.com = 0; as.lean = 0; as.thetaRef = pb.th0;
    setPose('prep', { gain: 1.3, blend: 0.25 });
    for (t = 0; t < 1.5 && !(touch.feet && t > 0.1); t += dt) yield;
    const res = { shape: 'dismount', saltos: 0, rot: 0 };
    yield* land(res); finish(def, res);
    if (res.landing === 'fall') return 'fall';
    if (!queue.length) yield* recover('salute', 0.6);
    return 'stand';
  }
  // Uprises: a swing in support that sinks onto bent arms through the bottom (the under-swing) and rises back to straight arms
  // at the end of it. Front uprise: sinks coming down from the back swing, rises at the front. Back uprise: the other way, and the
  // rise carries the back swing higher. opts.dip 0..1 how deep (default 1).
  // The upper arms carry the shoulders while the legs continue to swing.
  // Lowering is an unscored stance, even after a long wait between pushes.
  function upperDip(k){
    cmd.pose.elL = cmd.pose.elR = -.03 - (cfg.upDip ?? 1.9) * k;
    cmd.pose.shL += .55*k;
    cmd.pose.shR += .55*k;
  }
  function* pbUpper(def,o) {
    const load = k => {
      K.supportTick(.48+.32*Math.min(1,Math.abs(o.connection?.axis?.x||0)));
      upperDip(k);
    };
    st.phase='dip';
    for(let t=0;t<.58;t+=dt){load(smooth(t/.55));yield;}
    st.phase='upper';
    const next=yield* K.postHold(def,o,def.id,{link:true,shape:'upper arms'},()=>load(1));
    if(!next || next==='pbLsit'){
      st.phase='rise';
      for(let t=0;t<.5;t+=dt){load(1-smooth(t/.48));yield;}
    }
    return 'support';
  }
  if(SKILLS.pbSwing)SKILLS.pbUpper={id:'pbUpper',name:'Upper arms',fig:'Upper arm support',entry:['support'],run:pbUpper,apparatus:'pbars'};
  function* pbUprise(def, o) {
    const back = !!def.back, dipMax = (o.dip ?? def.dip ?? 1) * (cfg.upDip ?? 1.9); let t = 0, stage = 0, dip = 0, peak = 0; st.phase = 'swing';
    const amp = o.amp ?? def.amp ?? 1.0;
    if(o.fromHold==='pbUpper'){
      // Carry the actual angle into the selected uprise. Lift only as the
      // legs sweep toward that side, so neither leg nor grip reverses.
      st.phase='rise';
      let rise=0;
      for(;t<2.8;t+=dt){
        const sw=K.supportTick(amp);
        const side=(back?1:-1)*sw.sn;
        if(rise>0 || (side>-.3 && (back?sw.cs>0:sw.cs<0)))rise+=dt;
        upperDip(1-smooth(rise/.46));
        if(rise>=.46)break;
        yield;
      }
      finish(def, K.quality({shape:'uprise',dip:1},Math.abs(st.tilt)));
      return 'support';
    }
    if (Number.isFinite(o.liveSupport)) {
      const q = K.pbReadiness(def.id);
      // Start dipping immediately. A shallow swing stalls on bent arms.
      for (; t < 1.22; t += dt) {
        const sw = K.supportTick(q < .25 ? 0 : amp);
        const k = Math.sin(Math.PI * t / 1.22);
        cmd.pose.elL = cmd.pose.elR = -.03 - dipMax * k;
        cmd.pose.shL += .55 * k; cmd.pose.shR += .55 * k;
        peak = Math.max(peak, (back ? sw.sn : -sw.sn) * pb.A);
        yield;
      }
      const lost = peak < .35;
      finish(def, { shape:'uprise', landing:lost ? 'low swing' : 'stuck', lost, ded:lost ? .3 : 0 });
      return 'support';
    }
    while (t < 12) {
      const sw = K.supportTick(stage === 2 && back ? amp + 0.35 : amp); K.pbCue(sw); t += dt;
      const atEnd = back ? sw.sn < -0.8 : sw.sn > 0.8, coming = back ? sw.cs > 0 : sw.cs < 0; // the end of the swing he sinks from, and travelling toward the other end
      if (stage === 0 && pb.A > 0.75 * Math.min(amp, 0.95) && atEnd) stage = 1;
      let want = 0;
      if (stage === 1) { // down through the bottom on bent arms, up again by the far end
        const u = back ? sw.sn : -sw.sn; // -1 at the end he started from, +1 at the end he rises to
        want = coming || u < -0.5 ? clamp(1 - Math.max(0, u) / 0.75, 0, 1) * smooth((u + 1) / 0.5) : 0;
        if (coming && u > 0.8) stage = 2;
        if (!coming && u > 0) stage = 2;
      }
      dip += clamp(want - dip, -3.2 * dt, 3.2 * dt); peak = Math.max(peak, dip);
      if (dip > 0.01) { const el = -0.03 - dipMax * dip; cmd.pose.elL = Math.min(cmd.pose.elL, el); cmd.pose.elR = Math.min(cmd.pose.elR, el); cmd.pose.shL += 0.55 * dip; cmd.pose.shR += 0.55 * dip; for (const J of joints) if (fam(J.name) === 'el' || fam(J.name) === 'sh') J.boostTo = 2.2; }
      if (stage === 2 && dip < 0.03 && (back ? sw.sn > 0.9 : sw.sn < -0.6)) break;
      yield;
    }
    finish(def, { shape: 'uprise', landing: 'stuck', ded: peak < 0.5 ? 0.3 : 0, dip: peak });
    return 'support';
  }
  if (SKILLS.pbSwing && !SKILLS.pbFrontUprise) SKILLS.pbFrontUprise = { id: 'pbFrontUprise', name: 'Front uprise', fig: 'Front uprise to support', entry: ['support'], run: pbUprise, apparatus: 'pbars' };
  if (SKILLS.pbSwing && !SKILLS.pbBackUprise) SKILLS.pbBackUprise = { id: 'pbBackUprise', name: 'Back uprise', fig: 'Back uprise to support', entry: ['support'], run: pbUprise, apparatus: 'pbars', back: true };
  if (SKILLS.pbMount && !SKILLS.pbRunOn) SKILLS.pbRunOn = { id: 'pbRunOn', name: 'Run on', fig: 'Jump forward to support', entry: ['stand', 'punchF', 'hurdle', 'rebound'], run: pbRunOn, apparatus: 'pbars' };
  if (SKILLS.pbDismount && !SKILLS.pbRunOff) SKILLS.pbRunOff = { id: 'pbRunOff', name: 'Swing off the end', fig: 'Swing forward, dismount forward off the end', entry: ['support'], run: pbRunOff, apparatus: 'pbars' };
  if (SKILLS.mrCircles && !SKILLS.mrPass) SKILLS.mrPass = { ...SKILLS.mrCircles, id: 'mrPass', name: 'Flank over', fig: 'Half circle and off the far side', pass: true, n: 0.5 };
  if (SKILLS.phCircles && !SKILLS.phPass) SKILLS.phPass = { ...SKILLS.phCircles, id: 'phPass', name: 'Flank over', fig: 'Half circle and off the far side', pass: true, n: 0.5 };
  const swapRun = (ids, run) => { for (const id in SKILLS) if (ids.includes(SKILLS[id].run && SKILLS[id].run.name)) SKILLS[id].run = run; };
  swapRun(['circleSkill'], circleSkill); swapRun(['barDismount'], barDismount);
  for (const id in SKILLS) if (SKILLS[id].run === circleSkill && !SKILLS[id].entry.includes('circle')) SKILLS[id].entry = [...SKILLS[id].entry, 'circle'];
  gym.apparatusVersion = APPARATUS_VERSION;
  return gym;
}
