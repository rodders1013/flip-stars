// Flip Stars move library: extra skills on top of the physics module (gymnast.js), owned by the skill-library thread.
// installMoves(gym, POSES) adds every move below to gym.SKILLS, reusing the physics module's own runners with new
// parameters, so all moves get the same launch, flight, landing, judging events and player hooks as the built-in ones.
// Tuned for physics 0.18.1+ (gyroscopic twist fix). The physics thread owns gymnast.js; this file never changes it. New poses are prefixed mv_ so they cannot collide.
//
// MOVES is the catalogue for menus, routines and the Skills gallery:
//   { id, app: 'floor'|'vault'|'pommel'|'rings'|'pbars'|'hbar', name (common), fig (Code wording), v (FIG letter, or vault
//     value), g (element group), min (youngest age group: 'sw2'|'u12'|'u14'|'junior'|'senior'), dis (dismount),
//     named (who it is named after), how (plain words for kids), gesture (Free Play hint), lib (skills.js id it credits) }
// wip: true = not passing every mode yet; installed only with { wip: true }.
// Values are working values from the FIG MAG Code of Points 2025-2028 element tables as far as we could verify them;
// floor and vault saltos are valued by judge.js from the result itself (saltos, shape, twists), so a value here is display only.
export const MOVES_VERSION = '1.11.1';

export const MOVE_POSES = {
  mv_split:   { sh: -2.6, ab: 0.75, el: -0.1, hipL: -2.46, knL: 0, hipR: 0.6, knR: 0, an: 1.2, spine: -0.4 },
  mv_wolf:    { spine: 0.35, neck: 0.15, sh: -2.34, ab: 0.1, hipL: -1.99, knL: 2.34, hipR: -2.16, knR: 0.02, an: 1.2 },
  mv_pikeJump:{ spine: 0.42, neck: 0.12, sh: -2.61, ab: 0.06, hip: -2.37, kn: 0, an: 1.2 },
  mv_sissone: { sh: -2.4, ab: 1.0, hipL: -0.9, hipR: 0.55, an: 1.2, spine: -0.15, neck: -0.2 },
  mv_ring:    { spine: -0.58, neck: -0.56, sh: -3.1, ab: 0.36, hipL: -2.36, knL: 0, hipR: 0.6, knR: 2.04, an: 1.2 },
  mv_needle:  { neck: -0.4, spine: -0.18, sh: -2.25, ab: 0.2, hipL: -2.42, hipR: 0.6, kn: 0, anL: 0, anR: 1.1, lean: 2.42 },
  mv_yscale:  { neck: -0.2, spine: -0.15, sh: -2.6, ab: 1.6, hipL: -0.1, habR: 1.5, anL: 0, anR: 1.0, lean: 0.1 },
  mv_aerial:  { spine: 0.3, neck: 0.15, sh: -1.3, ab: 1.2, el: -0.4, hip: -0.5, hab: 0.95, kn: 0.05, an: 1.2 },
  mv_vsit:    { spine: 0.45, neck: 0.2, sh: -0.9, hip: -2.2, an: 1.2 },
};

const S = (id, app, extra) => ({ id, app, ...extra });
// base: id of the built-in skill whose runner (and defaults) this move uses
export const MOVES = [
  // ---------- floor: jumps (good for Setworks and connecting passes) ----------
  S('pikeJump', 'floor', { base: 'tuckJump', shape: 'mv_pikeJump', vy: 3.6, name: 'Pike jump', fig: 'Piked jump', v: '', g: 1, min: 'sw2', how: 'Jump straight up, lift both straight legs in front and reach for your toes.', gesture: 'swipe up' }),
  S('splitJump', 'floor', { base: 'tuckJump', shape: 'mv_split', vy: 3.5, name: 'Split leap', fig: 'Split jump', v: '', g: 1, min: 'sw2', how: 'Jump and kick one leg forward and one back into the splits in the air.', gesture: 'swipe up' }),
  S('wolfJump', 'floor', { base: 'tuckJump', shape: 'mv_wolf', vy: 3.5, name: 'Wolf jump', fig: 'Wolf jump', v: '', g: 1, min: 'sw2', how: 'One knee tucked, the other leg straight out in front.', gesture: 'swipe up' }),
  S('sissone', 'floor', { base: 'tuckJump', shape: 'mv_sissone', vy: 3.3, name: 'Sissone', fig: 'Sissone (split jump from two feet)', v: '', g: 1, min: 'sw2', how: 'Take off from two feet and split the legs forward and back, landing on one.', gesture: 'swipe up' }),
  S('ringJump', 'floor', { base: 'tuckJump', shape: 'mv_ring', vy: 3.5, name: 'Ring jump', fig: 'Ring jump', v: '', g: 1, min: 'u12', how: 'A split jump with the back foot bent up toward your head, like a ring.', gesture: 'swipe up' }),
  S('jumpHalfTurn', 'floor', { base: 'jumpFullTurn', twists: 0.5, vy: 3.3, name: 'Jump half turn', fig: 'Stretched jump with 1/2 turn', v: '', g: 1, min: 'sw2', how: 'A straight jump that turns half way round, so you land facing the other way.', gesture: 'swipe up' }),
  S('jumpDoubleTurn', 'floor', { base: 'jumpFullTurn', twists: 2, vy: 4.1, name: 'Jump double turn', fig: 'Stretched jump with 2/1 turn', v: '', g: 1, min: 'u14', how: 'A straight jump that spins two full turns before you land.', gesture: 'swipe up' }),
  // ---------- floor: backward saltos ----------
  S('whip', 'floor', { base: 'backLayout', vy: 3.7, vyR: 3.9, vzR: -2.1, aim: -0.3, name: 'Whip back', fig: 'Tempo salto backward (whip)', v: 'A', g: 3, min: 'u12', how: 'A low, fast back flip with no hands, used to build speed in a tumble.', gesture: 'circle' }),
  S('backHalf', 'floor', { base: 'backLayout', twists: 0.5, vy: 4.7, name: 'Back half', fig: 'Salto backward stretched with 1/2 twist', v: 'A', g: 3, min: 'u12', how: 'A straight back flip turning half way round, so you land facing forward.', gesture: 'circle + slide' }),
  S('back1_5', 'floor', { base: 'backFull', twists: 1.5, vy: 4.9, aim: -0.35, name: 'Back 1½', fig: 'Salto backward stretched with 3/2 twist', v: 'B', g: 4, min: 'u14', how: 'A straight back flip with one and a half twists. Often followed by a front flip.', gesture: 'circle + slide' }),
  S('back2_5', 'floor', { base: 'backDoubleFull', twists: 2.5, vy: 5.4, vyR: 5.6, aim: 0, name: 'Back 2½', fig: 'Salto backward stretched with 5/2 twist', v: 'C', g: 4, min: 'junior', how: 'Two and a half twists in one straight back flip.', gesture: 'circle + slide' }),
  S('tripleFull', 'floor', { base: 'backDoubleFull', twists: 3, vy: 5.4, aim: 0.2, name: 'Triple full', fig: 'Salto backward stretched with 3/1 twist', v: 'D', g: 4, min: 'senior', how: 'Three full twists in one straight back flip. Very fast spinning!', gesture: 'circle + slide' }),
  S('doublePike', 'floor', { base: 'doubleBack', shape: 'pike', vy: 5.8, name: 'Double back pike', fig: 'Double salto backward piked', v: 'C', g: 3, min: 'u14', how: 'Two back flips with straight legs, folded at the hips.', gesture: '2 circles' }),
  S('doubleLayout', 'floor', { base: 'doubleBack', shape: 'layout', vy: 6.1, name: 'Double layout', fig: 'Double salto backward stretched', v: 'D', g: 3, min: 'junior', how: 'Two back flips with the body completely straight. Needs huge height.', gesture: '2 circles' }),
  S('fullIn', 'floor', { base: 'doubleBack', twists: 1, vy: 5.4, aim: 0.5, name: 'Full-in', fig: 'Double salto backward tucked with 1/1 twist', v: 'D', g: 3, min: 'junior', how: 'A double back tuck with a full twist in the first flip.', gesture: '2 circles + slide' }),
  S('fullInPike', 'floor', { base: 'doubleBack', shape: 'pike', twists: 1, vy: 6.0, aim: 0.5, name: 'Full-in pike', fig: 'Double salto backward piked with 1/1 twist', v: 'E', g: 3, min: 'senior', how: 'A double back pike with a full twist on the first flip.', gesture: '2 circles + slide' }),
  S('doubleDouble', 'floor', { aimR: 0.8, aim: 0.5, base: 'doubleBack', twists: 2, vy: 6.2, name: 'Double-double', fig: 'Double salto backward tucked with 2/1 twist', v: 'E', g: 3, min: 'senior', how: 'Two back flips and two full twists at the same time.', gesture: '2 circles + slide' }),
  // ---------- floor: forward saltos ----------
  S('frontLayout', 'floor', { base: 'frontPike', shape: 'layout', vy: 4.8, name: 'Front layout', fig: 'Salto forward stretched', v: 'A', g: 2, min: 'u12', how: 'A front flip with your body straight the whole way round.', gesture: 'circle forward' }),
  S('barani', 'floor', { aim: -0.3, base: 'frontTuck', twists: 0.5, vy: 4.5, name: 'Barani', fig: 'Salto forward tucked with 1/2 twist', v: 'A', g: 2, min: 'u12', how: 'A front flip with a half twist, so you land facing back. Trampolinists love it.', gesture: 'circle forward + slide' }),
  S('frontFull', 'floor', { base: 'frontPike', shape: 'layout', twists: 1, vy: 4.9, name: 'Front full', fig: 'Salto forward stretched with 1/1 twist', v: 'A', g: 4, min: 'u14', how: 'A straight front flip with one full twist.', gesture: 'circle forward + slide' }),
  S('rudi', 'floor', { base: 'frontPike', shape: 'layout', twists: 1.5, vy: 5.1, name: 'Rudi', fig: 'Salto forward stretched with 3/2 twist', v: 'C', g: 4, min: 'junior', how: 'A front flip with one and a half twists.', gesture: 'circle forward + slide' }),
  S('frontDoubleFull', 'floor', { base: 'frontPike', shape: 'layout', twists: 2, vy: 5.3, name: 'Front double full', fig: 'Salto forward stretched with 2/1 twist', v: 'D', g: 4, min: 'senior', how: 'A straight front flip with two full twists.', gesture: 'circle forward + slide' }),
  S('doubleFront', 'floor', { base: 'frontTuck', saltos: 2, vy: 5.7, vz: 1.1, name: 'Double front', fig: 'Double salto forward tucked', v: 'D', g: 2, min: 'junior', how: 'Two front flips tucked tight before you land.', gesture: '2 circles forward' }),
  S('doubleFrontPike', 'floor', { base: 'frontPike', saltos: 2, vy: 6.0, vz: 1.1, name: 'Double front pike', fig: 'Double salto forward piked', v: 'E', g: 2, min: 'senior', how: 'Two front flips folded in a pike.', gesture: '2 circles forward' }),
  S('tuckJumpFull', 'floor', { base: 'jumpFullTurn', shape: 'tuck', twists: 1, vy: 3.9, name: 'Tuck jump full turn', fig: 'Tucked jump with 1/1 turn', v: '', g: 1, min: 'u12', how: 'A tuck jump that spins a full turn while you are tucked.', gesture: 'swipe up' }),
  S('frontHalfLayout', 'floor', { base: 'frontPike', shape: 'layout', twists: 0.5, vy: 4.8, name: 'Front layout half', fig: 'Salto forward stretched with 1/2 twist', v: 'A', g: 2, min: 'u12', how: 'A straight front flip with a half twist, landing facing back.', gesture: 'circle forward + slide' }),
  S('backFullTuck', 'floor', { base: 'backTuck', twists: 1, vy: 4.7, aim: 0.2, name: 'Back tuck full', fig: 'Salto backward tucked with 1/1 twist', v: 'A', g: 4, min: 'u14', how: 'A tucked back flip with a full twist.', gesture: 'circle + slide' }),
  S('doubleFrontHalf', 'floor', { aim: -0.5, base: 'frontTuck', saltos: 2, twists: 0.5, vy: 5.6, vz: 1.1, name: 'Double front half-out', fig: 'Double salto forward tucked with 1/2 twist', v: 'E', g: 2, min: 'senior', how: 'Two tucked front flips with a half twist at the end.', gesture: '2 circles forward + slide' }),
  S('tripleBack', 'floor', { base: 'doubleBack', saltos: -3, vy: 7.0, name: 'Triple back (Liukin)', fig: 'Triple salto backward tucked', v: 'F', named: 'Valeri Liukin (URS)', g: 3, min: 'senior', how: 'Three back flips in one jump. Only the very best gymnasts can do it.', gesture: '3 circles' }),
  // ---------- floor: balance and strength ----------
  S('frontWalkover', 'floor', { make: 'walkover', base: 'handstand', wdir: 1, dir: 1, name: 'Front walkover', fig: 'Walkover forward', v: '', g: 1, min: 'sw2', how: 'Kick through a handstand, let one leg reach over to the floor and stand up.', gesture: 'swipe down' }),
  S('backWalkover', 'floor', { make: 'walkover', base: 'handstand', wdir: -1, dir: -1, name: 'Back walkover', fig: 'Walkover backward', v: '', g: 1, min: 'sw2', how: 'Bend back into a bridge, kick your legs over one at a time and stand up.', gesture: 'swipe down' }),
  S('bridgeKickover', 'floor', { make: 'walkover', base: 'handstand', wdir: -1, bridge: 1.5, dir: -1, name: 'Bridge kickover', fig: 'Bridge (1.5 s), kick over backward', v: '', g: 1, min: 'sw2', how: 'Bend back into a bridge, hold it, then kick your legs over to stand.', gesture: 'swipe down' }),
  S('frontSplits', 'floor', { make: 'floorSit', base: 'scale', sit: 'split', hold: 2, name: 'Front splits', fig: 'Front split (2 s)', v: '', g: 1, min: 'sw2', how: 'Slide one leg forward and one back until you sit flat in the splits.', gesture: 'swipe down' }),
  S('straddleSplits', 'floor', { make: 'floorSit', base: 'scale', sit: 'straddle', hold: 2, name: 'Straddle splits', fig: 'Straddle split (2 s)', v: '', g: 1, min: 'sw2', how: 'Open your legs wide to the sides and sit down in a straddle split.', gesture: 'swipe down' }),
  S('headstand', 'floor', { make: 'headstand', base: 'handstand', hold: 2, name: 'Headstand', fig: 'Headstand (2 s)', v: '', g: 1, min: 'sw2', how: 'Make a triangle with your hands and head on the floor, then lift your legs up straight.', gesture: 'swipe down' }),
  S('aerial', 'floor', { make: 'aerial', base: 'cartwheel', vy: 3.6, dir: 1, name: 'Aerial cartwheel', fig: 'Aerial cartwheel (no hands)', v: 'A', g: 2, min: 'u12', how: 'A cartwheel in the air without putting your hands down.', gesture: 'swipe sideways' }),
  S('needleScale', 'floor', { base: 'arabesque', pose: 'mv_needle', name: 'Needle scale', fig: 'Needle scale (2 s)', v: '', g: 1, min: 'sw2', how: 'Fold forward with your hands near the floor and one leg pointing straight up.', gesture: 'swipe down' }),
  S('yScale', 'floor', { base: 'arabesque', pose: 'mv_yscale', name: 'Y scale', fig: 'Side scale (2 s)', v: '', g: 1, min: 'sw2', how: 'Stand on one leg and lift the other high out to the side.', gesture: 'swipe down' }),
  S('handstandLong', 'floor', { base: 'handstand', hold: 2, name: 'Handstand hold', fig: 'Handstand (2 s)', v: '', g: 1, min: 'sw2', how: 'Kick up and hold a straight handstand for two seconds.', gesture: 'swipe down' }),
  S('handstandRoll', 'floor', { dir: 1, base: 'handstand', hold: 0.8, rollOut: true, name: 'Handstand forward roll', fig: 'Handstand, roll forward', v: '', g: 1, min: 'sw2', how: 'Kick to handstand, then tuck your head and roll out to stand.', gesture: 'swipe down' }),
  S('pressRoll', 'floor', { dir: 1, base: 'pressHandstand', hold: 1, rollOut: true, name: 'Press and roll', fig: 'Straddle press to handstand, roll forward', v: 'A', g: 1, min: 'u12', how: 'Press up slowly to handstand, then roll out forward.', gesture: 'swipe down' }),

  // ---------- vault (values on the FIG vault scale; judge.js values them from the result) ----------
  S('vaultFrontLayout', 'vault', { base: 'vaultFrontPike', shape: 'layout', vy: 4.5, name: 'Handspring front layout', fig: 'Handspring forward and salto forward stretched', v: '4.0', min: 'u14', how: 'Handspring off the table, then a straight front flip to land.' }),
  S('vaultFrontTuckHalf', 'vault', { base: 'vaultFrontTuck', twists: 0.5, vy: 3.8, name: 'Handspring front tuck ½', fig: 'Handspring forward and salto forward tucked with 1/2 twist', v: '3.6', min: 'u14', how: 'Handspring, a tucked front flip, and a half twist to land facing the table.' }),
  S('vaultFrontPikeHalf', 'vault', { wip: true, base: 'vaultFrontPike', twists: 0.5, vy: 4.4, name: 'Handspring front pike ½', fig: 'Handspring forward and salto forward piked with 1/2 twist', v: '4.0', min: 'junior', how: 'Handspring, a piked front flip with a half twist.' }),
  S('vaultFrontFull', 'vault', { base: 'vaultFrontPike', shape: 'layout', twists: 1, vy: 4.6, name: 'Handspring front full', fig: 'Handspring forward and salto forward stretched with 1/1 twist', v: '4.4', min: 'junior', how: 'Handspring, then a straight front flip with a full twist.' }),
  S('vaultHalf', 'vault', { base: 'vaultFull', twists: 0.5, vy: 3.5, name: 'Handspring half turn', fig: 'Handspring forward with 1/2 turn', v: '2.2', min: 'sw2', how: 'A handspring over the table with a half turn, landing facing it.' }),
  S('vaultRoche', 'vault', { base: 'vaultFrontTuck', saltos: 3, vy: 5.0, name: 'Roche', fig: 'Handspring forward and double salto forward tucked', v: '5.2', named: 'Jorge Roche (CUB)', min: 'senior', how: 'Handspring, then two tucked front flips before landing.' }),

  S('vaultFrontTuckFull', 'vault', { aim: -0.3, base: 'vaultFrontTuck', twists: 1, vy: 4.1, name: 'Handspring front tuck full', fig: 'Handspring forward and salto forward tucked with 1/1 twist', v: '4.0', min: 'junior', how: 'Handspring, then a tucked front flip with a full twist.' }),
  S('vaultFrontLayoutHalf', 'vault', { base: 'vaultFrontPike', shape: 'layout', twists: 0.5, vy: 4.5, name: 'Handspring front layout ½', fig: 'Handspring forward and salto forward stretched with 1/2 twist', v: '4.2', min: 'junior', how: 'Handspring, then a straight front flip with a half twist.' }),
  S('vaultPike', 'vault', { base: 'vaultFrontPike', saltos: 1, shape: 'pike', vy: 3.6, name: 'Handspring piked', fig: 'Handspring forward, piked second flight', v: '2.0', min: 'sw2', how: 'A handspring over the table, folding to a pike before landing.' }),
  S('vaultDoubleFrontPike', 'vault', { base: 'vaultFrontPike', saltos: 3, vy: 5.4, name: 'Handspring double front pike', fig: 'Handspring forward and double salto forward piked', v: '5.6', min: 'senior', how: 'A handspring onto the table and two piked front flips off it.' }),
  S('vaultRocheHalf', 'vault', { base: 'vaultFrontTuck', saltos: 3, twists: 0.5, vy: 5.2, name: 'Double front ½ tucked', fig: 'Handspring forward and double salto forward tucked with 1/2 twist', v: '5.6', min: 'senior', how: 'Two tucked front flips off the table, turning half way on the second one.' }),
  S('vaultDragulescu', 'vault', { wip: true, base: 'vaultFrontPike', saltos: 3, twists: 0.5, vy: 5.5, name: 'Dragulescu', fig: 'Handspring forward and double salto forward piked with 1/2 twist', v: '6.0', named: 'Marian Drăgulescu (ROU)', min: 'senior', how: 'Two piked front flips off the table, turning half way on the second one.' }),
  S('vaultYurchenkoPike', 'vault', { base: 'vaultYurchenkoTuck', family: 'yur', shape: 'pike', vy: 4.2, name: 'Yurchenko piked', fig: 'Round-off onto the board, back handspring onto the table, salto backward piked', v: '3.0', named: 'Natalia Yurchenko (URS)', min: 'u14', how: 'A round-off onto the board, back handspring onto the table, then a piked back flip.' }),
  S('vaultYurchenkoFull', 'vault', { base: 'vaultYurchenkoLayout', family: 'yur', twists: 1, vy: 4.7, name: 'Yurchenko full', fig: 'Round-off, back handspring onto the table, salto backward stretched with 1/1 twist', v: '4.0', named: 'Natalia Yurchenko (URS)', min: 'junior', how: 'A Yurchenko layout with a full twist.' }),
  S('vaultYurchenko1_5', 'vault', { base: 'vaultYurchenkoLayout', family: 'yur', twists: 1.5, vy: 4.8, name: 'Yurchenko 1½', fig: 'Round-off, back handspring onto the table, salto backward stretched with 3/2 twist', v: '4.4', min: 'senior', how: 'A Yurchenko layout with one and a half twists, landing facing away.' }),
  S('vaultYurchenkoDouble', 'vault', { base: 'vaultYurchenkoLayout', family: 'yur', twists: 2, vy: 4.9, name: 'Yurchenko double full', fig: 'Round-off, back handspring onto the table, salto backward stretched with 2/1 twist', v: '4.8', min: 'senior', how: 'A Yurchenko layout with two full twists.' }),
  S('vaultTsuk', 'vault', { make: 'tsuk', base: 'vaultFrontTuck', inner: 'vaultFrontTuck', family: 'tsuk', name: 'Tsukahara tucked', fig: 'Round-off onto the table, salto backward tucked', v: '3.2', named: 'Mitsuo Tsukahara (JPN)', min: 'u14', how: 'Turn half way onto the table like a round-off, then push off into a tucked back flip.' }),
  S('vaultTsukPike', 'vault', { make: 'tsuk', base: 'vaultFrontPike', inner: 'vaultFrontPike', family: 'tsuk', name: 'Tsukahara piked', fig: 'Round-off onto the table, salto backward piked', v: '3.6', named: 'Mitsuo Tsukahara (JPN)', min: 'u14', how: 'A Tsukahara with a piked back flip off the table.' }),
  S('vaultTsukLayout', 'vault', { make: 'tsuk', base: 'vaultFrontPike', inner: 'vaultFrontPike', family: 'tsuk', shape: 'layout', vy: 4.5, name: 'Tsukahara layout', fig: 'Round-off onto the table, salto backward stretched', v: '4.0', named: 'Mitsuo Tsukahara (JPN)', min: 'junior', how: 'A Tsukahara with a straight back flip off the table.' }),
  S('vaultKasamatsu', 'vault', { make: 'tsuk', base: 'vaultFrontPike', inner: 'vaultFrontPike', family: 'tsuk', on: 0.5, shape: 'layout', twists: 1, vy: 4.7, name: 'Kasamatsu', fig: 'Handspring forward with 1/4 turn on, 3/4 turn off, salto backward stretched with 1/1 twist', v: '4.8', named: 'Shigeru Kasamatsu (JPN)', min: 'senior', how: 'A quarter turn onto the table, push round the rest of the way, then a straight back flip with a full twist.' }),
  S('vaultTsukFull', 'vault', { make: 'tsuk', base: 'vaultFrontPike', inner: 'vaultFrontPike', family: 'tsuk', shape: 'layout', twists: 1, vy: 4.6, name: 'Tsukahara full', fig: 'Round-off onto the table, salto backward stretched with 1/1 twist', v: '4.4', min: 'senior', how: 'A layout Tsukahara with a full twist before landing.' }),
  // ---------- rings dismounts ----------
  S('rgFrontLever', 'rings', { make: 'ringHold', base: 'rgInverted', u: 0.5, hold: 2, holdName: 'front lever', name: 'Front lever', fig: 'Front lever (2 s)', v: 'A', g: 2, min: 'u14', lib: 'frontLever', how: 'From a still hang, lift your straight body up until it is flat, face up, and hold it.' }),
  S('rgRearLever', 'rings', { make: 'ringHold', base: 'rgInverted', u: 1.5, hold: 2, holdName: 'back lever', name: 'Back lever', fig: 'Back lever (2 s)', v: 'A', g: 2, min: 'u12', lib: 'backLever', how: 'Turn upside down, then lower your straight body until it is flat, face down, and hold it.' }),
  S('rgSupport', 'rings', { make: 'ringSupport', base: 'rgInverted', sup: 'support', hold: 2, holdName: 'support', name: 'Muscle-up to support', fig: 'Kip to support, support (2 s)', v: 'A', g: 1, min: 'sw2', lib: 'kip', how: 'Pull up hard, bend your arms, push down to straight arms above the rings and hold still.' }),
  S('rgLsit', 'rings', { make: 'ringSupport', base: 'rgInverted', sup: 'lsit', hold: 2, holdName: 'L-sit', name: 'L-sit', fig: 'L-sit (2 s)', v: 'A', g: 2, min: 'sw2', lib: 'lsit', how: 'Up into support, then lift your straight legs level in front and hold.' }),
  S('rgCross', 'rings', { make: 'ringSupport', base: 'rgInverted', sup: 'cross', hold: 2, holdName: 'iron cross', name: 'Iron cross', fig: 'Cross (2 s)', v: 'B', g: 2, min: 'junior', lib: 'cross', how: 'From support, lower slowly with straight arms out to the sides and hold the cross.' }),
  S('rgFlyawayPike', 'rings', { base: 'rgFlyaway', shape: 'pike', energy: 0.8, name: 'Pike flyaway', fig: 'Salto backward piked dismount', v: 'A', g: 4, dis: true, min: 'u12', lib: 'rgFlyPike', how: 'Swing, let go at the front, one piked back flip, land.' }),
  S('rgFullTwist', 'rings', { needs: 'apparatus', base: 'rgFlyawayLayout', twists: 1, name: 'Full twist flyaway', fig: 'Salto backward stretched with 1/1 twist dismount', v: 'B', g: 4, dis: true, min: 'u14', lib: 'rgFlyFull', how: 'A straight flyaway with a full twist.' }),
  S('rgDoubleBack', 'rings', { base: 'rgFlyaway', saltos: 2, energy: 1.0, name: 'Double back', fig: 'Double salto backward tucked dismount', v: 'B', g: 4, dis: true, min: 'u14', lib: 'disTuck', how: 'Swing, let go, two back flips tucked, land.' }),
  S('rgDoublePike', 'rings', { base: 'rgFlyaway', saltos: 2, shape: 'pike', energy: 1.1, name: 'Double back pike', fig: 'Double salto backward piked dismount', v: 'C', g: 4, dis: true, min: 'junior', lib: 'disPike', how: 'Two back flips piked.' }),
  S('rgDoubleLayout', 'rings', { needs: 'apparatus', base: 'rgFlyawayLayout', saltos: 2, energy: 1.25, name: 'Double layout', fig: 'Double salto backward stretched dismount', v: 'D', g: 4, dis: true, min: 'senior', lib: 'disLayout', how: 'Two back flips stretched.' }),
  S('rgFullIn', 'rings', { needs: 'apparatus', base: 'rgFlyaway', saltos: 2, twists: 1, energy: 0.91, name: 'Full-in', fig: 'Double salto backward tucked with 1/1 twist dismount', v: 'D', g: 4, dis: true, min: 'senior', lib: 'disFullIn', how: 'A double back tucked with a full twist on the first flip.' }),

  S('rgFlyawayHalf', 'rings', { needs: 'apparatus', base: 'rgFlyawayLayout', twists: 0.5, name: 'Half twist flyaway', fig: 'Salto backward stretched with 1/2 twist dismount', v: 'A', g: 4, dis: true, min: 'u12', lib: 'rgFlyHalf', how: 'A layout flyaway turning half way.' }),
  S('rgDoubleFull', 'rings', { needs: 'apparatus', base: 'rgFlyawayLayout', twists: 2, energy: 0.95, name: 'Double full flyaway', fig: 'Salto backward stretched with 2/1 twist dismount', v: 'C', g: 4, dis: true, min: 'junior', lib: 'rgFlyDoubleFull', how: 'A layout flyaway with two full twists.' }),
  // ---------- high bar ----------
  S('hbStalder', 'hbar', { make: 'barCircle', base: 'hbGiant', dir: 1, name: 'Stalder', fig: 'Stalder backward to handstand', v: 'B', g: 3, min: 'u14', lib: 'stalder', how: 'Build a big swing. Fold wide under the bar and open to handstand.' }),
  S('hbEndo', 'hbar', { make: 'barCircle', base: 'hbGiant', dir: -1, name: 'Endo', fig: 'Endo forward to handstand', v: 'B', g: 3, min: 'u14', lib: 'endo', how: 'Build a big swing. Circle forward with wide legs and press up to handstand.' }),
  S('hbKip', 'hbar', { make: 'barKip', base: 'hbSwing', cast: 'hs', name: 'Kip, cast to handstand', fig: 'Kip to support, cast to handstand', v: 'A', g: 1, min: 'u12', lib: 'hbKipHs', how: 'Bring your ankles to the bar, pull up into support, kick back up to handstand and swing round.' }),
  S('hbPirouette', 'hbar', { make: 'barTurn', base: 'hbGiant', turn: 1, name: 'Pirouette', fig: 'Giant swing to handstand with 1/1 turn', v: 'C', g: 1, min: 'u14', lib: 'hbPirouette', how: 'Swing to the top. Turn on one hand and catch the bar again.' }),
  S('hbGripChange', 'hbar', { make: 'barTurn', base: 'hbSwing', name: 'Grip change', fig: 'Change grip one hand at a time', v: 'A', g: 1, min: 'u12', lib: 'hbGripChange', how: 'Swing gently. Shift your hands one at a time to widen or narrow your grip.' }),
  S('hbKipCast', 'hbar', { make: 'barKip', base: 'hbSwing', cast: 'swing', name: 'Kip to support', fig: 'Kip to front support, cast', v: 'A', g: 1, min: 'sw2', lib: 'hbKip', how: 'Bring your ankles to the bar, pull up into support, push the bar away a little, then lower back down.' }),
  S('hbTkatchev', 'hbar', { make: 'barRelease', base: 'hbGiant', shape: 'straddle', name: 'Tkatchev', fig: 'Reverse hecht straddled over the bar to hang', v: 'C', g: 2, min: 'junior', lib: 'tkatchev', named: 'Alexander Tkatchev (URS)', how: 'Giant round, let go as you rise in front, fly backward over the bar with legs wide, and catch.' }),
  S('hbKovacs', 'hbar', { make: 'barRelease', family: 'salto', base: 'hbGiant', shape: 'tuck', tf: .98, catchAt: 1.4, name: 'Kovacs', fig: 'Double salto backward tucked over the bar to hang', v: 'D', g: 2, min: 'senior', lib: 'kovacs', named: 'Péter Kovács (HUN)', how: 'Release on the rise. Tuck tight over the bar and reach back for the catch.' }),
  S('hbGienger', 'hbar', { make: 'barRelease', family: 'salto', base: 'hbGiant', shape: 'pike', twists: .5, tf: .87, catchAt: -1.25, name: 'Gienger', fig: 'Salto backward piked with half turn to hang', v: 'C', g: 2, min: 'junior', lib: 'gienger', named: 'Eberhard Gienger (FRG)', how: 'Release on the rise. Fold, turn halfway and catch facing the other way.' }),
  S('hbFlyawayPike', 'hbar', { base: 'hbFlyaway', shape: 'pike', energy: 0.6, name: 'Flyaway pike', fig: 'Salto backward piked dismount', v: 'A', g: 4, dis: true, min: 'u12', lib: 'flyPike', how: 'Let go at the front of the swing, one piked back flip, land.' }),
  S('hbDoubleFull', 'hbar', { base: 'hbFullTwist', twists: 2, energy: 0.9, name: 'Double full flyaway', fig: 'Salto backward stretched with 2/1 twist dismount', v: 'C', g: 4, dis: true, min: 'junior', lib: 'flyDoubleFull', how: 'A layout flyaway with two full twists.' }),
  S('hbDoublePike', 'hbar', { base: 'hbDoubleBack', shape: 'pike', energy: 1.1, name: 'Double back pike', fig: 'Double salto backward piked dismount', v: 'C', g: 4, dis: true, min: 'junior', lib: 'disPike', how: 'Two piked back flips from giants.' }),
  S('hbDoubleLayout', 'hbar', { needs: 'apparatus', base: 'hbDoubleBack', shape: 'layout', energy: 1.2, name: 'Double layout', fig: 'Double salto backward stretched dismount', v: 'C', g: 4, dis: true, min: 'senior', lib: 'disLayout', how: 'Let go at the bottom of the swing, two stretched back flips, land.' }),
  S('hbFullIn', 'hbar', { needs: 'apparatus', base: 'hbDoubleBack', twists: 1, energy: 0.91, name: 'Full-in', fig: 'Double salto backward tucked with 1/1 twist dismount', v: 'D', g: 4, dis: true, min: 'senior', lib: 'disFullInTuck', how: 'A double back tuck with a full twist on the first flip.' }),
  S('hbFullInLayout', 'hbar', { needs: 'apparatus', base: 'hbDoubleBack', shape: 'layout', twists: 1, energy: 1.25, name: 'Full-in layout', fig: 'Double salto backward stretched with 1/1 twist dismount', v: 'D', g: 4, dis: true, min: 'senior', lib: 'disFullIn', how: 'A double layout with a full twist on the first flip.' }),
  S('hbDoubleDouble', 'hbar', { needs: 'apparatus', base: 'hbDoubleBack', shape: 'layout', twists: 2, energy: 1.3, name: 'Double-double layout', fig: 'Double salto backward stretched with 2/1 twist dismount', v: 'E', g: 4, dis: true, min: 'senior', lib: 'disDoubleDouble', how: 'Two stretched back flips with two full twists.' }),

  S('hbFlyawayHalf', 'hbar', { base: 'hbFlyawayLayout', twists: 0.5, name: 'Half twist flyaway', fig: 'Salto backward stretched with 1/2 twist dismount', v: 'A', g: 4, dis: true, min: 'u12', lib: 'flyHalf', how: 'A layout flyaway turning half way to land facing the bar.' }),
  S('hbFull1_5', 'hbar', { base: 'hbFullTwist', twists: 1.5, energy: 0.85, name: '1½ twist flyaway', fig: 'Salto backward stretched with 3/2 twist dismount', v: 'B', g: 4, dis: true, min: 'u14', lib: 'fly1_5', how: 'A layout flyaway with one and a half twists.' }),
  // ---------- parallel bars ----------
  S('pbDiamidov', 'pbars', { make: 'pbTurn', base: 'pbHandstand', turn: 1, hold: 1, name: 'Diamidov', fig: 'Swing forward to handstand with 1/1 turn on one arm', v: 'C', g: 1, min: 'junior', lib: 'diamidov', named: 'Sergei Diamidov (URS)', how: 'Swing up to handstand, let go with one hand and spin all the way round on the other arm.' }),
  S('pbHealy', 'pbars', { make: 'pbTurn', base: 'pbHandstand', turn: 1, healy: true, turnT: 1.0, name: 'Healy', fig: 'From handstand swing forward with 1/1 turn on one arm to support', v: 'D', g: 1, min: 'senior', lib: 'healy', named: 'Tim Healy (USA)', how: 'From handstand, swing down forward while spinning all the way round on one arm.' }),
  S('pbDoubleBack', 'pbars', { make: 'pbSalto', base: 'pbBackSalto', saltos: 2, shape: 'tuck', vy: 4.6, more: 0.7, name: 'Double back dismount', fig: 'Double salto backward tucked dismount', v: 'B', g: 4, dis: true, min: 'u14', lib: 'disTuck', how: 'Swing forward high and do two tucked back flips off the side.' }),
  S('pbDoublePike', 'pbars', { make: 'pbSalto', base: 'pbBackSalto', saltos: 2, shape: 'pike', vy: 5.0, more: 1.35, name: 'Double pike dismount', fig: 'Double salto backward piked dismount', v: 'C', g: 4, dis: true, min: 'junior', lib: 'disPike', how: 'Swing forward high and do two piked back flips off the side.' }),
  S('pbFrontUprise1', 'pbars', { needs: 'apparatus', base: 'pbFrontUprise', name: 'Front uprise', fig: 'Front uprise to support', v: 'A', g: 2, min: 'u12', lib: 'frontUprise', how: 'Drop to your upper arms, swing forward and push back up into support.' }),
  S('pbBackUprise1', 'pbars', { needs: 'apparatus', base: 'pbBackUprise', name: 'Back uprise', fig: 'Back uprise to support', v: 'A', g: 2, min: 'u12', lib: 'backUprise', how: 'Drop to your upper arms, swing back and push up into support.' }),
  S('pbBackPike', 'pbars', { make: 'pbSalto', base: 'pbBackSalto', saltos: 1, shape: 'pike', amp: 1.5, vy: 3.4, more: 1.1, name: 'Back pike dismount', fig: 'Salto backward piked dismount', v: 'A', g: 4, dis: true, min: 'u12', lib: 'pbPikeDis', how: 'Swing forward and flip backward off the bars in a pike.' }),
  S('pbBackLayout', 'pbars', { base: 'pbBackSalto', shape: 'layout', name: 'Back layout dismount', fig: 'Salto backward stretched dismount', v: 'A', g: 4, dis: true, min: 'u14', lib: 'pbLayoutDis', how: 'Swing forward and do a straight back flip off the bars.' }),
  S('pbHandstandLong', 'pbars', { base: 'pbHandstand', hold: 3, name: 'Handstand (3 s)', fig: 'Swing to handstand (3 s)', v: 'A', g: 1, min: 'sw2', lib: 'swingHs', how: 'Swing up to a handstand on the bars and hold it still.' }),

  // ---------- pommel ----------
  S('mrFlairs3', 'pommel', { needs: 'apparatus', base: 'mrFlairs', n: 3, name: 'Flairs on the mushroom', fig: 'Flairs (3) on the mushroom', v: 'B', g: 2, min: 'sw2', lib: 'flair', how: 'Circles with your legs wide apart and high, three in a row.' }),
  S('phFlairs3', 'pommel', { needs: 'apparatus', base: 'phFlairs', n: 3, name: '3 flairs', fig: 'Thomas flairs (3)', v: 'B', g: 2, min: 'u12', lib: 'flair', named: 'Kurt Thomas (USA)', how: 'Circles with your legs wide apart and high, three in a row.' }),
  S('phFlairs5', 'pommel', { needs: 'apparatus', base: 'phFlairs', n: 5, name: '5 flairs', fig: 'Thomas flairs (5)', v: 'B', g: 2, min: 'u14', lib: 'flair', named: 'Kurt Thomas (USA)', how: 'Five big straddled circles in a row.' }),
  S('phScissors2', 'pommel', { needs: 'apparatus', base: 'phScissors', n: 2, name: 'Scissors', fig: 'Scissors forward (2)', v: 'A', g: 1, min: 'sw2', lib: 'scissorF', how: 'Swing your legs from side to side and switch them over the horse, one forward, one back.' }),
  S('phScissors4', 'pommel', { needs: 'apparatus', base: 'phScissors', n: 4, name: '4 scissors', fig: 'Scissors (4)', v: 'A', g: 1, min: 'u12', lib: 'scissorF', how: 'Four scissors in a row, keeping your hips high.' }),
  S('phCircles5', 'pommel', { base: 'phCircles', n: 5, name: '5 circles', fig: 'Double leg circles (5)', v: 'A', g: 2, min: 'sw2', lib: 'circle', how: 'Five double leg circles in a row.' }),
];

// Library entries (skills.js shape) for apparatus moves the game's library does not have yet.
export const LIB_EXTRA = {
  rings: [
    { id: 'frontLever', name: 'Front lever (2 s)', g: 2, v: 'A', hold: 2, how: 'From a still hang, lift your straight body up until it is flat, face up, and hold it.' },
    { id: 'backLever', name: 'Back lever (2 s)', g: 2, v: 'A', hold: 2, how: 'Turn upside down, then lower your straight body until it is flat, face down, and hold it.' },
    { id: 'rgFlyHalf', name: 'Half twist flyaway', g: 4, v: 'A', dis: true, how: 'A layout flyaway turning half way.' },
    { id: 'rgFlyDoubleFull', name: 'Double full flyaway', g: 4, v: 'C', dis: true, how: 'A layout flyaway with two full twists.' },
    { id: 'rgFlyPike', name: 'Flyaway pike', g: 4, v: 'A', dis: true, how: 'Swing, let go at the front, one piked back flip, land.' },
    { id: 'rgFlyFull', name: 'Full twist flyaway', g: 4, v: 'B', dis: true, how: 'A straight flyaway with a full twist.' },
  ],
  hbar: [
    { id: 'hbKip', name: 'Kip to support', g: 1, v: 'A', how: 'Bring your ankles to the bar, pull up into support, push the bar away a little, then lower back down.' },
    ...MOVES.filter(m => m.make === 'barTurn').map(({lib:id,name,g,v,how}) => ({id,name,g,v,how})),
    { id: 'hbKipHs', name: 'Kip, cast to handstand', g: 1, v: 'A', how: 'Bring your ankles to the bar, pull up into support, kick back up to handstand and swing round.' },
    { id: 'flyHalf', name: 'Half twist flyaway', g: 4, v: 'A', dis: true, how: 'A layout flyaway turning half way to land facing the bar.' },
    { id: 'fly1_5', name: '1½ twist flyaway', g: 4, v: 'B', dis: true, how: 'A layout flyaway with one and a half twists.' },
    { id: 'flyPike', name: 'Flyaway pike', g: 4, v: 'A', dis: true, how: 'Let go at the front of the swing, one piked back flip, land.' },
    { id: 'flyDoubleFull', name: 'Double full flyaway', g: 4, v: 'C', dis: true, how: 'A layout flyaway with two full twists.' },
    { id: 'disPike', name: 'Double back pike flyaway', g: 4, v: 'C', dis: true, how: 'Two piked back flips from giants.' },
    { id: 'disFullInTuck', name: 'Full-in tuck flyaway', g: 4, v: 'D', dis: true, how: 'A double back tuck with a full twist on the first flip.' },
  ],
  pbars: [
    { id: 'frontUprise', name: 'Front uprise', g: 2, v: 'A', how: 'Drop to your upper arms, swing forward and push back up into support.' },
    { id: 'backUprise', name: 'Back uprise', g: 2, v: 'A', how: 'Drop to your upper arms, swing back and push up into support.' },
    { id: 'pbPikeDis', name: 'Back pike dismount', g: 4, v: 'A', dis: true, how: 'Swing forward and flip backward off the bars in a pike.' },
    { id: 'pbLayoutDis', name: 'Back layout dismount', g: 4, v: 'A', dis: true, how: 'Swing forward and do a straight back flip off the bars.' },
  ],
};

// ---------- brand-new motions, built on gym.kit (physics 0.19+) ----------
// Each MAKERS entry: (K) => generator(def, o, ctx), K = gym.kit. They return the exit state like built-in runners.
export const MAKERS = {
  oneArm: K => function* oneArm(def,o) {
    const {st,dt,hangBar:bar,hangAssist,face,math:{TAU},barState,swingTick,
      giantE,release,grab,finish,cmd,handPos,toLane}=K;
    const a=o.attempt, sg=face()*(a?.dir??1);
    hangAssist(); st.phase='giant';
    if(!a || a.q<.32 || a.energy<.8){
      finish(def,{landing:'short pull',lost:true,held:0,ded:.3});
      return 'hang';
    }
    const start=barState(bar).psi;
    release('R');
    for(let t=0;t<3.2;t+=dt){
      const b=swingTick(bar,sg,giantE(barState(bar))*1.06,1.15);
      const arc=(b.psi-start)*sg;
      const spread=Math.sin(Math.PI*Math.max(0,Math.min(1,arc/TAU)))**2;
      cmd.pose.abR+=spread*1.1;
      cmd.pose.shR+=spread*1.4;
      if(arc>=TAU){
        const h=toLane(handPos('R').map((v,i)=>v-bar.p[i]));
        if(Math.hypot(h[1],h[2])<.29){
          grab('R',bar); K.emit('catch',{});
          finish(def,K.quality({shape:'one arm',turns:1},0));
          return 'hang';
        }
      }
      yield;
    }
    K.releaseAll();
    return 'fall';
  },
  transfer: K => function* transfer(def,o) {
    const {st,dt,supportShape,handPos,releaseAll,grab,finish,pb,as,face,math:{smooth}}=K;
    if(!(yield* K.pbPress(def,o)))return 'support';
    const B=st.pbars;
    for(let t=0;t<.35;t+=dt){supportShape(Math.PI);yield;}
    // Launch in handstand, straddle, then catch farther along both rails.
    releaseAll(); st.phase='air'; K.emit('takeoff',{from:'pbars',release:true});
    const T=.68, vz=.9*face();
    K.nudge({vy:K.G*T/2,vz,w:0},1);
    for(let t=0;t<T+.25;t+=dt){
      supportShape(Math.PI);
      as.hold=null; as.lift=0;
      const spread=.92*Math.sin(Math.PI*Math.min(1,t/T))**2;
      K.cmd.pose.habL=K.cmd.pose.habR=spread;
      if(t>.5){
        const close=side=>{
          const p=handPos(side), rail=B[side], r=K.toLane(p.map((v,i)=>v-rail.p[i]));
          return Math.hypot(r[0],r[1])<.24 && Math.abs(r[2])<rail.half;
        };
        if(close('L') && close('R')){
          grab('L',B.L); grab('R',B.R); K.emit('catch',{}); st.phase='support';
          for(let u=0;u<.55;u+=dt){supportShape(Math.PI-.98*smooth(u/.55));yield;}
          pb.A=Math.PI-.98;pb.phi=Math.PI/2;
          finish(def,K.quality({shape:'transfer',release:true},0));
          return 'support';
        }
      }
      yield;
    }
    return 'fall';
  },
  // Opposite windings around two fixed grips. Drive the fold from the
  // measured orbit so the entry, pace and opening follow the moving body.
  barCircle: K => function* barCircle(def, o) {
    const { st, cmd, dt, hangAssist, finish, barState, swingTick, giantE, face,
      kickOf, kickCue, expandPose, math: { TAU, smooth, clamp } } = K;
    const bar = K.hangBar, d = face() * def.dir;
    hangAssist();
    const pull = yield* K.gripPull(def, o);
    if (pull !== true) return pull;
    const live = o.attempt, q = live?.q ?? 1;
    st.phase = 'circle';
    let start = null, wide = 0;
    for (let t = 0; t < (live ? 3.8 : 10); t += dt) {
      const b = barState(bar), a = b.psi * d;
      const x = a - TAU * Math.round(a / TAU);
      const target = giantE(b) * (.95 + .08 * (live ? q : kickOf(o)));
      swingTick(bar, d, target, K.mode.assist / 1.8, false);
      if (start === null) {
        if (b.w * d > 0 && x < -.7 && (live || b.E > .78 * target)) start = a;
        else {
          if (live) {
            // Press through the shoulders to reverse at handstand for a
            // forward circle out of a backward giant (or vice versa).
            const speed = Math.sqrt(4 + 2 * K.G * (1 + Math.cos(x)) / Math.max(.5, b.R));
            const gain = Math.min(8, (14 + 10*q) / Math.max(.1, Math.abs(speed - d*b.w)));
            K.nudge({vy: b.R*speed*Math.sin(x), vz: d*b.R*speed*Math.cos(x), w: -d*speed}, dt*gain);
          } else kickCue(b, d);
          yield;
          continue;
        }
      }
      const fold = smooth(clamp((2.7 - Math.abs(x)) / 1.55, 0, 1));
      wide = Math.max(wide, fold);
      cmd.pose = expandPose({ sh: -3.05 + 1.17 * fold, neck: -.1 + .27 * fold,
        spine: .39 * fold, hip: -2.25 * fold, hab: .94 * fold, an: 1.2 });
      cmd.gain = 1.9;
      st.pose = def.id;
      if (a - start > Math.PI && x < -2.9 && wide > .9) {
        finish(def, { shape: 'straddle', landing: 'rebound', ded: q < .6 ? .3 : 0 });
        return 'hang';
      }
      yield;
    }
    finish(def, { shape: 'straddle', landing: 'short circle', lost: true, ded: .3 });
    return 'hang';
  },
  // Tsukahara vault: the built-in vault runner, with a half turn onto the table in the first flight, so the second flight is a back salto
  // (the same world rotation as a handspring front salto) and he lands facing the table.
  tsuk: K => function* tsuk(def, o, ctx) {
    const { as, st, math: { smooth } } = K, dt = K.dt, ph0 = as.phiRef;
    const it = K.SKILLS[def.inner].run(def, o, ctx), on = def.on ?? 0.6;
    let t = 0, tb = 0, stage = 0; // 0 board, 1 first flight (most of the turn, side-on to the table like a round-off), 2 block (rest of the half turn), 3 done
    while (true) {
      const r = it.next(); if (r.done) return r.value;
      if (stage < 2 && st.phase === 'air') { stage = 1; t += dt; as.phiRef = ph0 + Math.PI * on * smooth(t / 0.24); }
      else if (stage >= 1 && stage < 3 && st.phase !== 'air') { stage = 2; tb += dt; as.phiRef = ph0 + Math.PI * (on + (1 - on) * smooth(tb / 0.08)); if (tb >= 0.08) stage = 3; }
      else if (stage === 2) stage = 3;
      st.allowBody = stage === 1 || stage === 2; // the upper arm may brush the table while turning onto it
      yield;
    }
  },
  // Headstand: crouch, head and hands down in a triangle, tuck the legs up, extend, hold, come back down.
  headstand: K => function* headstand(def, o) {
    const { as, st, setPose, wait, ground, finish, quality, recover, face, upright, ARMS, math: { smooth } } = K, dt = K.dt;
    const d = face(), th0 = upright(st.theta), PI = Math.PI;
    st.phase = 'set'; ground(1.6); setPose('squat', { blend: 0.35 }); yield* wait(0.4);
    st.phase = 'place'; st.allowBody = true; as.com = 0; as.lean = 0; as.strength = 2.4; as.lift = 0;
    setPose({ spine: 0.6, neck: 0.4, sh: -1.6, el: -1.7, ab: 0.45, hip: -2.4, kn: 2.4, an: 0.3 }, { gain: 1.2, blend: 0.5, stiff: ARMS });
    let t = 0;
    for (; t < 0.7; t += dt) { as.thetaRef = th0 + d * 2.0 * smooth(t / 0.65); yield; }
    st.phase = 'up'; as.on = 'hands'; as.com = 1.4; as.lift = 0.6; as.liftY = 0.75;
    setPose({ spine: 0.2, neck: 0.25, sh: -1.6, el: -1.7, ab: 0.45, hip: -2.2, kn: 2.3, an: 1.0 }, { gain: 1.2, blend: 0.4, stiff: ARMS });
    for (t = 0; t < 0.6; t += dt) { as.thetaRef = th0 + d * (2.0 + (PI - 2.0) * smooth(t / 0.5)); yield; }
    setPose({ spine: 0, neck: 0.2, sh: -1.6, el: -1.7, ab: 0.45, hip: 0, kn: 0, an: 1.2 }, { gain: 1.1, blend: 0.7, stiff: ARMS });
    as.liftY = 0.85; for (t = 0; t < 0.8; t += dt) yield;
    st.phase = 'hold'; const hold = o.hold ?? def.hold ?? 2; let dev = 0;
    for (t = 0; t < hold; t += dt) { dev = Math.max(dev, Math.abs(st.theta - as.thetaRef) + Math.abs(st.tilt)); yield; }
    st.phase = 'down'; setPose({ spine: 0.4, neck: 0.3, sh: -1.6, el: -1.7, ab: 0.45, hip: -2.3, kn: 2.3, an: 0.4 }, { gain: 1.1, blend: 0.6, stiff: ARMS }); as.liftY = 0.7;
    for (t = 0; t < 0.6; t += dt) yield;
    for (t = 0; t < 0.7; t += dt) { as.thetaRef = th0 + d * (PI - (PI - 0.9) * smooth(t / 0.6)); as.lift = 0.6 * (1 - smooth(t / 0.6)); yield; }
    st.phase = 'rise'; as.on = 'feet'; as.com = 1.4; as.lift = 0.9; as.liftY = 0.5; setPose('squat', { gain: 1.2, blend: 0.3 });
    for (t = 0; t < 0.6; t += dt) { as.thetaRef = th0 + d * 0.9 * (1 - smooth(t / 0.5)); yield; }
    st.allowBody = false; as.liftY = 0.9; setPose('stick', { blend: 0.35 }); yield* wait(0.35); as.lift = 0;
    finish(def, quality({ shape: 'headstand', hold }, dev * 0.5));
    yield* recover('stand', 0.4);
    return 'stand';
  },
  // Rings lever holds from a still hang: def.u = how far round he turns (0.5 front lever face up, 1 inverted, 1.5 back lever face down).
  // The back lever goes through a piked inverted hang first and comes back the same way. Arms stay straight; the shoulder angle follows the turn.
  ringHold: K => function* ringHold(def, o) {
    const { as, st, cmd, joints, ARMS, expandPose, swingTick, balanceHold, holdResult, setPose, hangAssist, barState, finish, face, upright, math: { smooth } } = K, dt = K.dt;
    const bar = K.hangBar, sg = face(); let t = 0; st.phase = 'settle'; hangAssist();
    const pull=yield* K.gripPull(def,o);
    if(pull!==true)return pull;
    while (!o.attempt && t < 5) { const b = swingTick(bar, sg, 0, 0.8, false); t += dt; if (Math.abs(b.w) < 0.35 && Math.abs(Math.sin(b.psi)) < 0.12 && t > 0.2) break; yield; }
    const U = def.u, PI = Math.PI, d = face(), from = o.fromHold;
    const start = from==='rgFrontLever' ? .5:from==='rgRearLever'?1.5:['rgInverted','rgPikeInverted'].includes(from)?1:0;
    const th0 = upright(st.theta + d*PI*start);
    const shape = (u, fold, w = 0) => {
      as.att = 'full'; as.strength = 2.8; as.com = 0; as.lean = 0; as.lift = 0; as.steer = null;
      as.thetaRef = th0 - d * (PI * u + 0.12 * w);
      cmd.pose = expandPose({ sh: -3.05 * (1 - u), ab: 0.03, el: -0.03, spine: 0.25 * fold, neck: 0.1 * fold - 0.1 * (1 - fold), hip: -1.75 * fold, kn: 0.1 * fold, an: 1.2 });
      cmd.gain = 1.7; cmd.w = 6 / 0.09; st.pose = 'lever';
      for (const J of joints) J.boostTo = ARMS[J.name.replace(/[LR]$/, '')] ?? 1;
    };
    const fold1 = u => U > 1 ? Math.sin(PI * Math.min(1, u * 0.5)) * (u < 1 ? 1 : Math.max(0, 1 - (u - 1) * 4)) : 0; // pike on the way up to inverted only
    const path = U > 1 ? [[0, 1, 1.4], [1, U, 1.1]] : [[0, U, 1.3]];
    st.phase = 'lift';
    if(start){
      const T=.52+Math.abs(U-start);
      for(t=0;t<T;t+=dt){
        const k=smooth(t/(T*.95));
        shape(start+(U-start)*k,from==='rgPikeInverted'?1-k:0);
        yield;
      }
    }else for (const [a, b, T] of path) for (t = 0; t < T; t += dt) { const u = a + (b - a) * smooth(t / (T * 0.92)); shape(u, fold1(u)); yield; }
    st.phase = 'hold'; let dev = 0;
    const bal = yield* balanceHold(o.hold ?? def.hold ?? 2, o, w => { shape(U, 0, w); dev = Math.max(dev, Math.abs(st.tilt)); });
    const result=holdResult({ shape: def.holdName || 'lever', hold: o.hold ?? def.hold ?? 2 }, bal, dev);
    if(o.connection){
      const next=yield* K.postHold(def,o,def.id,result,()=>shape(U,0));
      if(['rgInverted','rgPikeInverted','rgFrontLever','rgRearLever'].includes(next))return 'hang';
    }
    st.phase = 'lower';
    for (const [b, a, T] of [...path].reverse()) for (t = 0; t < T; t += dt) { const u = a + (b - a) * smooth(t / (T * 0.92)); shape(u, fold1(u)); yield; }
    setPose('hang', { gain: 1.5, blend: 0.2 }); hangAssist(); st.psi = 0; K.psiRaw = 0; barState(bar);
    if (!o.connection) finish(def,result);
    return 'hang';
  },
  // Rings support elements from a still hang: pull up through bent arms to support (a muscle-up style kip), then def.sup = 'support' | 'lsit' | 'cross',
  // hold, and lower back to the hang the same way. The shoulders are carried by as.hold toward a point over the rings, which move with him.
  ringSupport: K => function* ringSupport(def, o) {
    const { as, st, cmd, joints, ARMS, expandPose, swingTick, balanceHold, holdResult, setPose, hangAssist, barState, ringBarUpdate, finish, face, upright, math: { smooth } } = K, dt = K.dt;
    const bar = K.hangBar, sg = face(); let t = 0; st.phase = 'settle'; hangAssist();
    const pull=yield* K.gripPull(def,o);
    if(pull!==true)return pull;
    while (!o.attempt && t < 5) { const b = swingTick(bar, sg, 0, 0.8, false); t += dt; if (Math.abs(b.w) < 0.35 && Math.abs(Math.sin(b.psi)) < 0.12 && t > 0.2) break; yield; }
    const th0 = upright(st.theta), d = face(), sup = def.sup || 'support';
    const sh0 = () => { const a = K.parts.slL.body.translation(), b = K.parts.slR.body.translation(); return [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]; };
    const P = { hang: { sh: -3.05, el: -0.03, hip: 0, an: 1.2, up: null }, pull: { sh: -0.35, el: -2.3, hip: -0.45, kn: 0.15, spine: 0.15, neck: 0.1, an: 1.2, up: 0.12 },
      support: { sh: 0.08, el: -0.03, ab: 0.06, hip: 0, an: 1.2, up: 0.56 }, lsit: { sh: 0.12, el: -0.03, ab: 0.06, hip: -1.62, kn: 0, an: 1.2, spine: 0.1, up: 0.56 },
      cross: { sh: 0, ab: 1.5, el: -0.03, hip: 0, an: 1.2, up: 0.03 } };
    const level = K.opts.arcadeLevel?.() || 0;
    if(def.id==='rgStar')Object.assign(P.cross,{hab:1.08,hip:-.25,neck:.22});
    else if(level)P.cross.neck=.14;
    let cur = { ...P.hang }, hy0 = null;
    const apply = (a, b, k, w = 0) => {
      ringBarUpdate(bar); const m = bar.p; cur = {};
      for (const key of ['sh', 'el', 'ab', 'hip', 'hab', 'kn', 'an', 'spine', 'neck']) cur[key] = (a[key] ?? 0) + ((b[key] ?? 0) - (a[key] ?? 0)) * k;
      as.att = 'full'; as.strength = 2.8; as.com = 0; as.lean = 0; as.lift = 0; as.steer = null; as.thetaRef = th0 + d * 0.06 * w;
      const ua = a.up ?? hy0, ub = b.up ?? hy0, up = ua + (ub - ua) * k;
      as.hold = { p: [m[0], m[1] + up, m[2]], k: 1.2, ff: 0.9 };
      cmd.pose = expandPose(cur); cmd.gain = 1.6; cmd.w = 6 / 0.09; st.pose = 'support';
      for (const J of joints) J.boostTo = ARMS[J.name.replace(/[LR]$/, '')] ?? 1;
    };
    ringBarUpdate(bar); hy0 = sh0()[1] - bar.p[1];
    const go = function* (a, b, T) {
      if(level)T *= .89-.026*level;
      for (let t = 0; t < T; t += dt) { apply(a, b, smooth(t / (T * 0.9))); yield; }
    };
    const supports=['rgSupport','rgCross','rgLsit','rgStar'];
    if(supports.includes(o.fromHold)){
      // The run began below the rings. Reusing that height keeps the
      // eventual descent going all the way to hang after several holds.
      hy0=o.connection.hangOffset;
    } else {
      if(o.connection)o.connection.hangOffset=hy0;
      st.phase = 'pull'; yield* go(P.hang, P.pull, 0.9);
      st.phase = 'press'; yield* go(P.pull, P.support, 0.7);
    }
    if (sup !== 'support') { st.phase = 'set'; yield* go(P.support, P[sup], sup === 'cross' ? 1.4 : 0.6); }
    st.phase = 'hold'; let dev = 0;
    const bal = yield* balanceHold(o.hold ?? def.hold ?? 2, o, w => { apply(P[sup], P[sup], 1, w); dev = Math.max(dev, Math.abs(st.tilt)); });
    const result=holdResult({ shape: def.holdName || sup, hold: o.hold ?? def.hold ?? 2 }, bal, dev);
    const next=o.connection && (yield* K.postHold(def,o,def.id,result,()=>apply(P[sup],P[sup],1)));
    if (sup !== 'support') { st.phase = 'back'; yield* go(P[sup], P.support, sup === 'cross' ? 1.2 : 0.5); }
    if(supports.includes(next))return 'hang';
    st.phase = 'lower'; yield* go(P.support, P.pull, 0.8); yield* go(P.pull, P.hang, 0.8);
    as.hold = null; setPose('hang', { gain: 1.5, blend: 0.2 }); hangAssist(); st.psi = 0; K.psiRaw = 0; barState(bar);
    if (!o.connection) finish(def,result);
    return 'hang';
  },
  // A Tkatchev and Kovacs cross the bar. The Gienger turns back to catch on the takeoff side.
  barRelease: K => function* barRelease(def, o) {
    const { as, st, cmd, joints, ARMS, expandPose, swingTick, giantE, barState, kickCue, hangAssist, grab, releaseAll, emit, finish, quality, face, handPos, com, spin, nudge, toLane, math: { smooth, TAU } } = K, dt = K.dt, G = K.G;
    const live=o.attempt;
    const bar = K.hangBar, sg = face()*(live?.dir??1); hangAssist(); st.phase = 'giant';
    const level = K.opts.arcadeLevel?.() || 0;
    const relAt = def.relAt ?? 2.05, Tf = (def.tf ?? 0.62)*(level ? 1.08+.015*level : 1)*(live ? .84+.16*live.energy : 1), Rc = def.rc ?? 0.86, psiC = Math.PI + (def.catchAt ?? 0.8);
    let t = 0, tops = 0, lastX = 0, prevTh = st.theta, b;
    while (!live && t < 16) { // at least one full giant, then let go at relAt on the way up in front
      b = swingTick(bar, sg, giantE(barState(bar)) * 1.02, K.mode.assist / 1.8); kickCue(b, sg);
      const x = (((b.psi * sg) % TAU) + TAU) % TAU;
      if (lastX > 4 && x < 1) tops++;
      if (tops >= 1 && b.w * sg > 1.8 && x >= relAt && x < relAt + 0.4) break;
      lastX = x; prevTh = st.theta; t += dt; yield;
    }
    // Take the real spin and position on transfer. No extra winding lap.
    if(live)b=barState(bar);
    const salto = def.family === 'salto', phi0 = as.phiRef, c0 = com();
    const thRate = (st.theta - prevTh) / dt;
    const kw = live || salto || Math.abs(thRate) <= .3 ? 1 : spin(c0).w / thRate;
    const psi0 = b.psi, th0 = st.theta, dPsi = (psiC - ((((psi0 * sg) % TAU) + TAU) % TAU)) * sg; // psi still to go, signed
    const P0 = toLane([c0.p[0] - bar.p[0], c0.p[1] - bar.p[1], c0.p[2] - bar.p[2]]);
    const Pc = [P0[0], -Rc * Math.cos(psiC), Rc * Math.sin(psiC) * sg]; // lane offsets from the bar
    const vAt = (P, tl) => [(Pc[1] - P[1]) / tl + 0.5 * G * tl, (Pc[2] - P[2]) / tl];
    // The body turns one extra revolution relative to its orbit around the bar.
    const thC = salto ? -sg * psiC + TAU * (Math.round((th0 - dPsi + sg * psiC) / TAU) - sg*(def.id==='hbTriple'?2:1)) : th0 - dPsi;
    releaseAll(); emit('takeoff', { from: 'bar', release: true }); st.phase = 'air'; st.allowBody = true;
    const ph = (u) => { // straddle / pike with the arms reaching for the bar
      if (salto) {
        const close = smooth(u/.22) * (1-smooth((u-.52)/.24));
        const turn = def.twists ? smooth((u-.24)/.47) : 0;
        const next = phi0 + TAU*(def.twists || 0)*turn;
        as.phiRate = (next-as.phiRef)/dt;
        as.phiRef = next;
        cmd.pose = expandPose({ sh: -3.12+2.2*close, ab: .06, el: -.04-.95*close, spine: .38*close, neck: .17*close,
          hip: -2.15*close, kn: def.shape==='tuck' ? 2.32*close : 0, an: 1.2 });
      } else {
        const k = smooth(u);
        cmd.pose = expandPose({ sh: -3.0 + 0.4 * Math.sin(Math.PI * Math.min(1, u)), el: -0.05, ab: 0.15, spine: 0.15 * k, neck: 0.3 * k, hip: -1.35 * Math.sin(Math.PI * Math.min(1, u * 0.85)), hab: def.shape === 'pike' ? 0 : 1.2 * Math.sin(Math.PI * Math.min(1, u * 0.85)), kn: 0, an: 1.2 });
      }
      cmd.gain = 1.8; cmd.w = 6 / 0.08; st.pose = 'release';
      for (const J of joints) J.boostTo = ARMS[J.name.replace(/[LR]$/, '')] ?? 1;
    };
    as.att = 'air'; as.strength = 1.4; as.com = 0; as.lift = 0; as.lean = null; as.steer = null;
    // The shoulders can redirect a strong swing. A mistimed push carries
    // the gymnast past the bar or drops them short of the catch.
    const push=live ? Math.min(1,live.q*(1.3+.46*live.ease)) : 1;
    const reach=live ? .18+.06*live.ease : .2;
    { const v = vAt(P0, Tf); nudge({ vx: 0, vy: v[0], vz: v[1], w: kw * (thC - th0) / Tf }, push); }
    const near = sd => { const h = handPos(sd), r = toLane([h[0] - bar.p[0], h[1] - bar.p[1], h[2] - bar.p[2]]); return Math.hypot(r[1], r[2]); };
    let got = false, saved = false, cleared = !live; t = 0;
    for (; t < Tf + 0.35; t += dt) {
      ph(t / Tf);
      const c = com(), P = toLane([c.p[0] - bar.p[0], c.p[1] - bar.p[1], c.p[2] - bar.p[2]]), tl = Tf - t;
      if (tl > 0.06) { const v = vAt(P, tl), th = st.theta; nudge({ vx: 0, vy: v[0], vz: v[1], w: kw * (thC - th) / tl }, (salto ? .18 : .08) * K.mode.assist * push**3); }
      // A close brush with the underside of the bar isn't a release trick.
      if(P[1]>.22 && (def.twists ? P[2]*sg>0 : P[2]*sg<0))cleared=true;
      const rotated = !salto || (Math.abs(thC-st.theta)<.8 && Math.abs(st.phi-as.phiRef)<.4);
      if (cleared && rotated && t > Tf * (salto ? .8 : .6)) {
        const l = near('L'), r = near('R');
        if(Math.max(l,r)<reach){got=true;break;}
        // A grazed catch can load the nearest hand and swing the other back
        // to the bar. The second grip still has to close before the drop.
        if(level && live && live.q>=.36 && Math.min(l,r)<reach && Math.max(l,r)<.38){
          const hand = l<r?'L':'R', other = l<r?'R':'L';
          grab(hand,bar); hangAssist(); st.phase='regrip';
          for(let a=0;a<.32;a+=dt){
            swingTick(bar,sg,barState(bar).E,.65,false);
            yield;
            if(a>.065 && near(other)<reach){saved=got=true;break;}
          }
          if(!got)releaseAll();
          break;
        }
      }
      yield;
    }
    if (!live && !salto && !got && near('L') < 0.45 && near('R') < 0.45) got = true; // the grip closes softly over a small gap
    if (!got) { st.allowBody = false; finish(def, { shape: 'release', landing: 'fall', ded: 1, missed: true, ok: false }); return 'fall'; }
    grab('L', bar); grab('R', bar); emit('catch', {}); st.allowBody = false;
    hangAssist(); st.phase = 'giant'; barState(bar);
    const res = quality({ shape: def.shape || 'straddle', release: true }, Math.max(near('L'), near('R')) * 0.5);
    if(saved){res.grade='Saved';res.recovery='One-hand save';res.ded=Math.max(.1,res.ded);}
    else if(live && live.q<.62){res.recovery='Wild catch';res.ded=Math.max(.1,res.ded);}
    for (t = 0; t < (live?0:1.0); t += dt) { const bb = swingTick(bar, sg, giantE(barState(bar)), K.mode.assist / 1.8); kickCue(bb, sg); yield; }
    finish(def, res);
    return 'hang';
  },
  // Transfer load through the planted hand. The other hand closes only
  // within reach of the rail, before any second transfer can start.
  barTurn: K => function* barTurn(def, o) {
    const {st, as, dt, cmd, hangAssist, setPose, handPos, release, grab, finish,
      quality, barState, swingTick, giantE, kickCue, face, toLane, ARMS, math:{smooth, TAU}} = K;
    const bar = K.hangBar, live = o.attempt, sg = face() * (live?.dir ?? 1);
    hangAssist();
    if (!def.turn && live) {
      const pull = yield* K.gripPull(def, o);
      if (pull !== true) return pull;
    }
    const turn = def.turn && (!live || live.q >= .32);
    if (turn && !live) {
      st.phase = 'giant';
      for (let t = 0; t < 12; t += dt) {
        const b = swingTick(bar, sg, giantE(barState(bar)), K.mode.assist / 1.8);
        kickCue(b, sg);
        if (b.w * sg > 1 && Math.cos(b.psi) < -.84 && Math.sin(b.psi)*sg > 0) break;
        yield;
      }
    }
    const top = Math.PI + TAU*Math.round((st.theta-Math.PI)/TAU), start = st.theta;
    const ph = as.phiRef;
    // Lead with the outside hand when drifting away from the rail centre.
    const left = handPos('L')[0], right = handPos('R')[0];
    const wide = Math.abs(left - right) < .55;
    const sequence = (left+right-2*bar.p[0])*face() > 0 ? ['L','R'] : ['R','L'];
    if (!turn) as.strength = 1.8; // stabilise the torso while only one hand is loaded
    let error = 0;
    setPose('hang', {gain:1.8, blend:.13, stiff:ARMS});
    if (turn) {
      st.phase = 'handstand';
      as.att = 'full'; as.strength = 2.8; as.lean = 0;
      as.hold = {p:[bar.p[0],bar.p[1]+.6,bar.p[2]], k:1.35, ff:.9};
      for (let t = 0; t < .34; t += dt) {
        as.thetaRef = start + (top-start)*smooth(t/.3);
        yield;
      }
    }
    try {
      for (const hand of turn ? ['R'] : sequence) {
        st.phase = turn ? 'turn' : 'regrip';
        const T = turn ? 1.04 : .35;
        release(hand);
        for (let t = 0; t < T; t += dt) {
          const u = t/T, lift = Math.sin(Math.PI*u)**2;
          if (turn) as.phiRef = ph + TAU*sg*smooth(u);
          cmd.pose['sh'+hand] = -3.05 + lift*(turn ? .42 : .22);
          cmd.pose['ab'+hand] = lift*(turn ? 1.1 : .54) + (!turn && wide ? .21*smooth(u) : 0);
          cmd.pose['el'+hand] = lift*(turn ? -.18 : -.78);
          barState(bar);
          yield;
        }
        if (turn) as.phiRef = ph + sg*TAU;
        const gap = () => {
          const h = handPos(hand), p = toLane(h.map((v,i) => v-bar.p[i]));
          return Math.hypot(p[1],p[2],Math.max(0,Math.abs(p[0])-bar.half));
        };
        for (let t = 0; t < .28 && gap() > .1; t += dt) yield;
        error = Math.max(error, gap());
        if (error > .26) return 'fall';
        grab(hand,bar);
        yield* K.wait(.14);
      }
    } finally {
      as.hold = null;
      hangAssist();
    }
    if (turn) {
      error = Math.max(error, Math.abs(st.phi-ph-sg*TAU), Math.abs(st.theta-top));
      if (error > .68) return 'fall';
      st.phase = 'giant';
      for (let t = 0; t < .4; t += dt) {
        swingTick(bar, sg, giantE(barState(bar)), K.mode.assist / 1.8);
        yield;
      }
    }
    if (def.turn && !turn) finish(def,{shape:'grip change',landing:'short turn',shortTurn:true,ded:.3});
    else {
      const res = quality({shape:turn ? 'pirouette' : 'grip change', turns:turn ? 1 : 0},error);
      if (live && live.q < .62) {
        res.recovery = turn ? 'Late turn' : 'Loose grip';
        res.ded = Math.max(res.ded, live.q < .25 ? .3 : .1);
      }
      finish(def,res);
    }
    return 'hang';
  },
  // High bar kip: from the hang, ankles to the bar, pull up into front support, then def.cast: 'hs' casts to handstand and swings down
  // into giants, 'swing' casts to horizontal and drops back into a swing. Shoulders carried by as.hold over the bar.
  barKip: K => function* barKip(def, o) {
    const { as, st, cmd, joints, ARMS, expandPose, swingTick, giantE, barState, hangAssist, finish, quality, face, upright, com, nudge, toLane, legsCollide, math: { smooth, TAU } } = K, dt = K.dt;
    const bar = K.hangBar, sg = face(); let t = 0; st.phase = 'settle'; hangAssist();
    const live=o.attempt;
    const pull=yield* K.gripPull(def,o);
    if(pull!==true)return pull;
    while (!o.attempt && t < 5) { const b = swingTick(bar, sg, 0, 0.8, false); t += dt; if (Math.abs(b.w) < 0.4 && Math.abs(Math.sin(b.psi)) < 0.15 && t > 0.2) break; yield; }
    let th0 = upright(st.theta); const d = face(), PI = Math.PI, B = bar.p;
    const fz = z => { const v = K.fromLane([0, 0, z * d]); return v; };
    let A = { th: 0, sh: -3.05, hip: 0, kn: 0, up: null, fwd: 0, spine: 0 }, hy0 = null;
    const sh0 = () => { const a = K.parts.slL.body.translation(), b = K.parts.slR.body.translation(); return [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]; };
    const apply = (a, b, k) => {
      const c = {}; for (const key in b) c[key] = (a[key] ?? 0) + (b[key] - (a[key] ?? 0)) * k;
      as.att = 'full'; as.strength = 2.8; as.com = 0; as.lean = 0; as.lift = 0; as.steer = null; as.thetaRef = th0 + d * c.th;
      if (b.up !== null && b.up !== undefined) { const ua = a.up ?? hy0, f = fz(c.fwd); as.hold = { p: [B[0] + f[0], B[1] + ua + (b.up - ua) * k, B[2] + f[2]], k: 1.3, ff: 0.9 }; }
      cmd.pose = expandPose({ sh: c.sh, el: -0.03, ab: 0.06, spine: c.spine, neck: 0.1, hip: c.hip, kn: c.kn, an: 1.2 }); cmd.gain = 1.7; cmd.w = 6 / 0.09; st.pose = 'kip';
      for (const J of joints) J.boostTo = ARMS[J.name.replace(/[LR]$/, '')] ?? 1;
      return c;
    };
    const go = function* (b, T) { const a = A; for (let t = 0; t < T; t += dt) { apply(a, b, smooth(t / (T * 0.9))); yield; } A = { ...a, ...b }; };
    hy0 = sh0()[1] - B[1]; st.allowBody = true;
    // Start from the actual body angle and use the incoming swing to
    // accelerate the fold. A strained lift takes longer to reach support.
    if(live){
      A.th=(st.theta-th0)*d;
      hy0=-.58; // lower back to arm length even from a high entry
    }
    const tempo=live ? 1.25-.25*live.lift-.29*live.cast : 1;
    // Connected Free Play keeps both grips and the current shoulder target.
    // A completed element is credited once, irrespective of how long we wait.
    const connection=o.connection;
    const support={th:.2,sh:.3,hip:-.15,kn:0,spine:.05,up:.5,fwd:.1};
    const atTop={th:PI,sh:-3.05,hip:0,kn:0,spine:0,up:.62,fwd:0};
    // Expose only the next physical exit. The same pick is consumed at
    // the crossover, so an early touch cannot start a second routine.
    const approach=pose=>{if(connection)connection.approach=pose};
    let full=def.cast==='hs' && (!live || live.cast>=.65);
    function* castUp(speed=null){
      st.phase='cast';
      if(speed===null)yield* go({th:1.2,sh:-.9,hip:-.2,spine:0,up:.5,fwd:.12},.5);
      approach('handstand');
      const target={...atTop,sh:-3,up:.6};
      if(speed===null)yield* go(target,.8);
      else{
        // Preserve angular velocity at the crossover, then ease to vertical.
        // Late presses need a longer drive from lower down. Let the
        // downswing brake naturally without dipping below front support.
        const duration=.8+.45*Math.max(0,1-A.th/1.2);
        const slope=Math.max(speed*duration,-3*(A.th-support.th))/(PI-A.th);
        for(let v=0;v<1;v+=dt/duration){
          apply(A,target,smooth(v)+slope*v*(1-v)**2);
          yield;
        }
        A=target;
      }
      st.phase='handstand';
      if(!connection?.pick)yield* go(atTop,.35);
    }
    function* cast(){
      st.phase='cast';
      approach('support');
      const peak={...support,th:1.42,sh:-1.1,hip:0,spine:0,up:.55,fwd:.14};
      // Round the apex so the player can extend on the way up or just
      // past horizontal. Carry the actual pose into the vertical drive.
      for(let u=0;u<1;u+=dt/1.32){
        const height=Math.sin(Math.PI*u)**2;
        A=apply(support,peak,height);
        yield;
        if(connection.pick==='hbCastHS' && u>=.34){
          connection.pick=null;
          st.skill='hbCastHS';
          full=true;
          yield* castUp((peak.th-support.th)*PI*Math.sin(2*PI*u)/1.32);
          return;
        }
      }
      A=support;
    }
    function* hipCircle(sign,pullover=false){
      st.phase=pullover?'pullover':'hipCircle';
      // Rotate the shoulder target and body together around the fixed bar.
      // Leave the hip folded on the downswing and extend through support.
      const T=pullover?1.45:1.32;
      const from=pullover?-PI:0;
      for(let u=0;u<1;u+=dt/T){
        if(u>.5)approach('support');
        const angle=from+(sign*TAU-from)*smooth(u);
        const fold=Math.sin(u*PI)**2;
        const pose={...support,th:.2+angle,up:.5*Math.cos(angle)-.1*Math.sin(angle),
          fwd:.1*Math.cos(angle)+.5*Math.sin(angle),hip:-.15-(pullover ? .65*(1-smooth(u)):.68*fold),kn:-.04*fold};
        apply(pose,pose,1);
        yield;
      }
      th0+=sign*TAU*d;
      A=support;
      if(!connection?.pick)yield* go(support,.23);
    }
    if(def.id==='hbPullover'){
      legsCollide(false);
      st.phase='pull';
      yield* go({th:-1.35,sh:-1.35,hip:-2.1,kn:0,spine:.15,up:-.35,fwd:-.32},.55);
      yield* go({...support,th:-PI+.2,up:-.5,fwd:-.1,hip:-.8},.55);
      yield* hipCircle(-1,true);
    }else{
      st.phase='pike';
      yield* go({th:-.55,sh:-2.7,hip:-2.5,kn:0,spine:.2,up:null,fwd:0},.8*tempo);
      legsCollide(false);
      st.phase='kip';
      if(!full)approach('support');
      yield* go({th:.15,sh:.25,hip:-.35,kn:0,spine:.05,up:.48,fwd:.08},.75*tempo);
      st.phase='support';
      yield* go(support,connection?.pick ? .09 : .4);
    }
    legsCollide(true);
    const res=quality({shape:def.id==='hbPullover'?'pullover':'kip'},Math.abs(st.tilt)*.5);
    if(live && !full && def.cast==='hs')res.shortCast=true;
    if(full)yield* castUp();
    if(connection){
      finish(def,res);
      try {
        while(true){
          connection.approach=null;
          st.phase=connection.state=full?'handstand':'support';
          // Don't turn a held pump into an immediate overbalance. A short
          // family selection is safe. Release to centre, or countersteer.
          let armed=false;
          connection.lean=0;
          while(!connection.pick){
            if(!K.grips.L || !K.grips.R || Math.abs(st.tilt)>.7)return 'fall';
            if(full){
              const x=connection.axis?.x || 0;
              if(Math.abs(x)<.25)armed=true;
              if(armed){
                const force=Math.abs(x)>.35 ? x*.54 : -connection.lean*2.8;
                connection.lean+=force*dt;
                as.thetaRef=th0+d*(PI-connection.lean*.61);
                if(Math.abs(st.theta-th0-d*PI)>.59){
                  connection.pick='hbGiantExit';
                  break;
                }
              }
            }
            barState(bar);
            yield;
          }
          const id=connection.pick;
          connection.pick=connection.state=null;
          if(full){
            if(['hbPirouette','hbStalder','hbEndo'].includes(id)){
              // The next physics runner takes over at the actual top angle.
              as.hold=null;
              st.allowBody=false;
              hangAssist();
              K.queue.unshift({id,opts:{attempt:{q:1,dir:1}}});
              return 'hang';
            }
            break;
          }
          if(!['hbCast','hbCastHS','hbBackHip','hbFrontHip'].includes(id))break;
          let next=K.SKILLS[id];
          st.skill=id;
          K.emit('skillStart',{id,name:next.name,entry:'support'});
          if(id==='hbCastHS'){
            yield* castUp();
            full=true;
          }else if(id==='hbCast'){
            yield* cast();
            if(full)next=K.SKILLS.hbCastHS;
          }else{
            yield* hipCircle(id==='hbBackHip'?-1:1);
          }
          const miss=Math.abs(st.theta-(th0+(full?PI:.2)*d));
          if(miss>.75 || Math.abs(st.tilt)>.65){
            finish(next,{landing:'fall',ded:1});
            return 'fall';
          }
          finish(next,quality({shape:next.name},miss*.5+Math.abs(st.tilt)*.5));
        }
      }finally{
        connection.approach=connection.pick=connection.state=null;
        connection.lean=0;
      }
    }
    if(full){
      as.hold = null; hangAssist(); st.allowBody = false;
      const c = com(), rl = toLane([c.p[0] - B[0], c.p[1] - B[1], c.p[2] - B[2]]); K.psiRaw = Math.atan2(rl[2], -rl[1]); st.psi = K.psiRaw + TAU * Math.round((PI * sg - K.psiRaw) / TAU);
      nudge({ vx: 0, vy: 0, vz: -0.5 * sg, w: 0 }, 0.3);
      st.phase = 'giant'; for (t = 0; t < (live ? .35 : 1.6); t += dt) { swingTick(bar, sg, giantE(barState(bar)), K.mode.assist / 1.8); yield; }
    } else {
      if(!connection){
        const height=!live ? .75 : .52+live.cast*(res.shortCast?2.45:.63);
        st.phase = 'cast'; yield* go({ th: height, sh: -.45-(height-.75)*.86, hip: 0, spine: 0, up: 0.5, fwd: 0.12 }, 0.5); // a small cast, back to the bar
        yield* go({ th: 0.2, sh: 0.3, hip: -0.15, up: 0.5, fwd: 0.1 }, 0.5);
      }
      st.phase = 'lower'; legsCollide(false);
      yield* go({ th: -0.5, sh: -2.6, hip: -2.3, kn: 0, spine: 0.2, up: hy0 + 0.25, fwd: 0 }, live ? .62 : .9);
      legsCollide(true);
      // Open forward into the arc. The held hips and shoulders supply the
      // initial height, so the incoming swing runner can use the real energy.
      const angle=connection ? .55 : 0;
      yield* go({th:-angle,sh:-3.05,hip:0,kn:0,spine:0,up:hy0*Math.cos(angle),fwd:-hy0*Math.sin(angle)}, live ? .42 : .7);
      as.hold = null; hangAssist(); st.allowBody = false; K.psiRaw = 0; st.psi = 0; barState(bar);
      for (t = 0; !live && t < 0.6; t += dt) { swingTick(bar, sg, 0, 0.8, false); yield; }
    }
    if(!connection)finish(def,res);
    return 'hang';
  },
  // Parallel bars pirouette in handstand (Diamidov = def.turn 1, full turn): swing up to handstand, let go with one hand, turn round the
  // supporting arm, put the hand back on its rail, hold, swing down.
  pbTurn: K => function* pbTurn(def, o) {
    const { as, st, cmd, pb, supportTick, supportShape, pbCue, balanceHold, holdResult, finish, quality, release, grab, handPos, emit, armsCollide, math: { smooth, TAU } } = K, dt = K.dt, PI = Math.PI;
    const B = st.pbars; st.phase = 'swing'; let t = 0;
    while (!Number.isFinite(o.liveSupport) && t < 9) { const sw = supportTick(2.3); pbCue(sw); t += dt; if (pb.A > 2.2 && sw.sn > 0.995) break; yield; }
    if (!(yield* K.pbPress(def, o))) return 'support';
    for (t = 0; t < 0.3; t += dt) { supportShape(PI); yield; }
    const free = def.hand || 'R', ph0 = as.phiRef, turn = TAU * (def.turn ?? 1), T = def.turnT ?? 1.1;
    st.phase = 'turn'; armsCollide(false); release(free); emit('cue', { what: 'turn', in: 0 });
    let dev = 0;
    for (t = 0; t < T; t += dt) {
      const k = smooth(t / T), out = Math.sin(PI * Math.min(1, t / T)); supportShape(def.healy ? PI - (PI - (def.healyTo ?? 2.2)) * k : PI);
      if (def.healy) { const sp = handPos(free === 'R' ? 'L' : 'R'); as.hold = { p: [sp[0] + (free === 'R' ? -1 : 1) * 0.08, B.height + 0.52, sp[2]], k: 1.2, ff: 0.7 }; }
      as.phiRef = ph0 + turn * k * (def.dir ?? 1);
      cmd.pose['ab' + free] = 0.04 + 1.1 * out; cmd.pose['sh' + free] = -3.05 + 0.5 * out;
      dev = Math.max(dev, Math.abs(st.tilt));
      yield;
    }
    as.phiRef = ph0 + turn * (def.dir ?? 1);
    const rail = free === 'L' ? B.L : B.R;
    for (t = 0; t < 0.5; t += dt) { supportShape(def.healy ? (def.healyTo ?? 2.2) : PI); const h = handPos(free); if (Math.abs(h[1] - B.height) < 0.12 || t > 0.3) break; yield; }
    grab(free, rail); armsCollide(true); emit('catch', {});
    as.hold = null;
    if (def.healy) { pb.A = def.healyTo ?? 2.2; pb.phi = PI / 2 + 0.6; finish(def, quality({ shape: 'healy', turns: def.turn ?? 1 }, dev * 0.6)); return 'support'; }
    st.phase = 'hold';
    const bal = yield* balanceHold(o.hold ?? def.hold ?? 1, o, w => { supportShape(PI + 0.2 * w); dev = Math.max(dev, Math.abs(st.tilt)); });
    pb.A = PI; pb.phi = PI / 2;
    yield* K.postHold(def,o,'pbHandstand',holdResult({ shape: 'pirouette', turns: def.turn ?? 1, hold: o.hold ?? def.hold ?? 1 }, bal, dev),()=>supportShape(PI));
    return 'support';
  },
  // Parallel bars salto dismount off the front swing to the side, any number of saltos (built-in pbDismount does one).
  pbSalto: K => function* pbSalto(def, o) {
    const { st, pb, supportTick, pbCue, releaseAll, launch, flight, land, finish, recover, com, face, planSpin, poseInertia, math: { TAU } } = K, dt = K.dt, G = K.G;
    const d = face(), side = o.side ?? 1, shape = o.shape || def.shape || 'tuck', n = def.saltos || 2; let t = 0;
    st.phase = 'swing';
    while (!Number.isFinite(o.liveSupport) && t < 9) { const sw = supportTick(def.amp ?? 1.6); pbCue(sw); t += dt; if (pb.A > (def.amp ?? 1.6) - 0.1 && sw.canDismount) break; yield; }
    const q = Number.isFinite(o.liveSupport) ? K.pbReadiness(def.id) : 1;
    if (q < .25) { yield; return 'fall'; }
    if (Number.isFinite(o.liveSupport)) yield* K.pbPush(def, q);
    releaseAll();
    const level = K.opts.arcadeLevel?.() || 0;
    const vy = (level ? 1.05+.018*level : 1) * Math.min(1, .65 + .5*q) * (def.vy ?? 4.6) * Math.min(Math.max(K.mode.power, 1), 1.15), T = (vy + Math.sqrt(vy * vy + 2 * G * Math.max(0.05, com().p[1] - K.groundY - K.LAND_H))) / G;
    const need = pb.th0 - d * (TAU * n + 0.2 + (def.more ?? 0)) - st.theta;
    yield* launch({ vy, vx: (def.vx ?? 0.95) * side, vz: 0.5 * d, L: planSpin({ need, T, shape, I0: poseInertia('layout') }) }, 0.08);
    const res = yield* flight({ saltos: -d * n, twists: def.twists || 0, shape, aim: (def.aim ?? -0.2) * d, input: o.input, from: pb.th0 });
    res.saltos = -n;
    yield* land(res); finish(def, res);
    if (res.landing === 'fall') return 'fall';
    yield* recover('salute', 0.6);
    return 'stand';
  },
  // Floor holds sitting on the floor: front splits ('split') or straddle sit ('straddle'). Lower slowly, hold, come back up.
  floorSit: K => function* floorSit(def, o) {
    const { as, st, setPose, wait, ground, finish, quality, recover, upright, math: { smooth } } = K, dt = K.dt;
    const th0 = upright(st.theta), sp = def.sit === 'split';
    const low = sp ? { spine: -0.6, neck: -0.25, sh: -2.6, ab: 0.9, el: -0.15, hipL: -2.4, knL: 0, anL: 1.2, hipR: 0.6, knR: 0, anR: 1.2 }
      : { spine: 0.15, neck: 0, sh: -1.6, ab: 1.3, el: -0.1, hip: -1.45, hab: 1.35, kn: 0, an: 1.2 };
    st.phase = 'set'; ground(1.8); as.lean = 0; setPose(sp ? 'lunge' : { sh: -1.6, ab: 1.2, kn: 0.2, an: -0.15 }, { blend: 0.3 }); yield* wait(sp ? 0.35 : 0.25);
    st.phase = 'lower'; st.allowBody = true; as.strength = 2.2; as.com = sp ? 1.0 : 0; as.lift = sp ? 1.0 : 0; as.liftY = 0.85;
    setPose(low, { gain: 0.9, blend: 1.1 });
    let t = 0;
    const x0 = K.toLane(K.com().p)[0];
    for (; t < 1.3; t += dt) {
      as.liftY = 0.85 - (sp ? 0.62 : 0.55) * smooth(t / 1.2); as.thetaRef = th0;
      if (sp) as.lean = 0.93 * smooth(t / 0.8);
      if (!sp) { const c = K.com(), lp = K.toLane(c.p), lv = K.toLane(c.v, true); K.nudge({ vx: (x0 - lp[0]) * 4, vy: lv[1], vz: lv[2], w: K.spin(c).w }, 0.15); } // keep the straddle centred
      yield;
    }
    st.phase = 'hold'; const hold = o.hold ?? def.hold ?? 2;
    for (t = 0; t < hold; t += dt) yield;
    st.phase = 'rise'; setPose(sp ? 'lunge' : { sh: -1.6, ab: 1.2, hab: 0.5, kn: 0.25, an: -0.2 }, { gain: 1.0, blend: 0.9 });
    const y0 = as.liftY;
    for (t = 0; t < 1.1; t += dt) { if (sp) as.lean = 0.93 * (1 - smooth(t / 0.7)); as.liftY = y0 + (0.95 - y0) * smooth(t / 1.0); yield; }
    st.allowBody = false; as.lift = 0; as.com = 1.6;
    finish(def, quality({ shape: def.sit, hold }, Math.abs(st.tilt) + Math.abs(st.theta - th0) * 0.5));
    yield* recover('stand', 0.4);
    return 'stand';
  },
  // Aerial cartwheel: a cartwheel with no hands. Turn sideways in the step, kick the legs over in a straddle, land on one foot then the other.
  aerial: K => function* aerial(def, o, ctx) {
    const { as, st, setPose, wait, ground, launch, flight, land, finish, recover, face, poseInertia, math: { smooth, TAU } } = K, dt = K.dt;
    const d = face(), ph0 = as.phiRef;
    st.phase = 'set'; ground(1.6); setPose('lunge', { blend: 0.25 });
    const Tt = ctx.entry === 'hurdle' ? 0.2 : 0.36;
    for (let t = 0; t < Tt; t += dt) { as.phiRef = ph0 + Math.PI / 2 * smooth(t / Tt); yield; } // turn sideways in the lunge
    st.phase = 'push'; ground(1.4, 0); as.lean = 0.2; setPose({ spine: 0.35, neck: 0.1, sh: -1.4, ab: 0.9, el: -0.3, hipL: -0.6, knL: 0.3, hipR: 0.4, an: 0.6 }, { gain: 2.0, blend: 0.1 });
    yield* wait(0.08);
    const vy = (def.vy ?? 3.6) * Math.min(K.mode.power, 1.2), T = (vy + Math.sqrt(vy * vy + 2 * K.G * 0.1)) / K.G;
    const L = d * (TAU - 0.15) / T * poseInertia('mv_aerial') * 1.5;
    yield* launch({ vy, vz: 1.2 * d, L }, 0.1);
    const res = yield* flight({ saltos: d, shape: 'mv_aerial', aim: 0.05 * d, input: o.input });
    as.phiRef = ph0 + Math.PI / 2; res.saltos = 1; res.shape = 'aerial';
    yield* land(res);
    for (let t = 0; t < 0.3; t += dt) { as.phiRef = ph0 + Math.PI / 2 * (1 + smooth(t / 0.3)); yield; }
    finish(def, res);
    if (res.landing === 'fall') return 'fall';
    yield* recover(K.queue.length ? 'stand' : 'salute', 0.5);
    return 'stand';
  },
  // Walkover: dir +1 = front (kick through handstand, lead leg reaches over, stand up), -1 = back (bend back to the hands, legs over).
  walkover: K => function* walkover(def, o) {
    const { as, st, touch, setPose, wait, ground, emit, finish, quality, recover, face, upright, ARMS, math: { smooth, TAU } } = K, dt = K.dt;
    const d = face(), th0 = upright(st.theta), fw = def.wdir > 0, PI = Math.PI;
    const split = { neck: -0.6, sh: -3.1, ab: 0.15, el: -0.05, spine: -0.9, hipR: 1.25, knR: 0.05, anR: 0.9, hipL: -1.0, knL: 0.05, anL: 1.2 };
    let t = 0;
    if (fw) {
      st.phase = 'set'; ground(1.6); setPose('lunge', { blend: 0.3 }); yield* wait(0.32);
      st.phase = 'kick'; as.com = 0; as.strength = 2.6; as.lean = 0; setPose('stepDown', { gain: 1.6, blend: 0.8, stiff: ARMS });
      for (; t < 1.15 && !(touch.hands && t > 0.26); t += dt) { as.thetaRef = th0 + d * 2.75 * smooth(t / 0.85); yield; }
    } else {
      st.phase = 'set'; ground(1.8); as.lean = 0; setPose({ neck: -0.3, sh: -3.0, ab: 0.15, spine: -0.2, hip: 0.1, kn: 0.1, an: -0.1 }, { blend: 0.3 }); yield* wait(0.3);
      st.phase = 'bend'; as.strength = 2.4; as.lift = 0.9; as.liftY = 0.95; st.allowBody = false;
      as.com = 1.6; as.on = 'feet';
      setPose({ neck: -0.8, sh: -3.1, ab: 0.2, spine: -0.95, hip: 0.6, kn: def.bridge ? 1.4 : 0.75, an: -0.45, lean: -0.2 }, { gain: 1.1, blend: 0.9 });
      for (; t < 1.9 && !(touch.hands && t > 0.6); t += dt) { const k = smooth(t / 1.5); as.thetaRef = th0 - d * 1.75 * k; as.liftY = 0.95 - 0.25 * k; yield; }
      as.com = 0;
    }
    emit('hands', {});
    if (!fw && def.bridge) { // rock back onto both feet so the hands and feet share the bridge hold
      st.phase = 'hold'; as.on = 'feet'; as.com = 0; as.lift = 0.9; as.liftY = 0.82; const c0 = as.thetaRef;
      for (t = 0; t < def.bridge; t += dt) { as.thetaRef = c0 + d * 0.15 * smooth(t / 0.6); yield; }
    }
    st.phase = 'over'; as.on = 'hands'; as.com = 1.6; as.lift = 1.1; as.liftY = 1.0; as.strength = 2.6;
    setPose(split, { gain: 1.6, blend: fw ? 0.8 : 0.45, stiff: ARMS });
    if (!fw) { // push up through the hands to a split handstand first
      const c0 = as.thetaRef;
      for (t = 0; t < 0.75; t += dt) { as.thetaRef = c0 + (th0 - d * PI - c0) * smooth(t / 0.65); as.lift = 1.1 * smooth(t / 0.4); as.liftY = 1.0; yield; }
    }
    const a0 = as.thetaRef, a1 = th0 + d * (fw ? PI + 1.65 : -(PI + 1.35));
    // Keep the leading leg reaching down until it can take the weight.
    if (fw) as.lift = 0;
    else setPose('stepDown', { gain: 1.6, blend: 0.6, stiff: ARMS });
    const To = fw ? 1.1 : 0.9;
    for (t = 0; t < To + 0.25 && !(touch.feet && t > 0.4); t += dt) { const k = smooth(t / To); as.thetaRef = a0 + (a1 - a0) * k; as.liftY = 1.0 - 0.35 * k; yield; }
    st.phase = 'rise'; as.on = 'feet'; as.com = 1.3; as.lift = 1.0; as.liftY = 0.85;
    setPose('lunge', { gain: 1.2, blend: 0.9 });
    const b0 = as.thetaRef, b1 = th0 + d * (fw ? TAU : -TAU);
    for (t = 0; t < 0.93; t += dt) { as.thetaRef = b0 + (b1 - b0) * smooth(t / 0.75); as.lift = 0.4 * (1 - smooth((t - 0.4) / 0.3)); yield; }
    as.lift = 0;
    const res = quality({ shape: 'walkover' }, Math.abs(st.theta - b1) + Math.abs(st.tilt));
    finish(def, res);
    yield* recover(K.queue.length ? 'stand' : 'salute', 0.5);
    return 'stand';
  },
};

// Floor passes and series that chain cleanly in every mode (moves.mjs-tested), for pass cards and Free Play suggestions.
// min = youngest age group; the run-up is left to the game.
export const FLOOR_COMBOS = [
  { name: 'Round-off, 2 flicks, full twist', ids: ['roundoff', 'backHandspring', 'backHandspring', 'backFull'], min: 'u12' },
  { name: 'Round-off, whip, flick, double back', ids: ['roundoff', 'whip', 'backHandspring', 'doubleBack'], min: 'u14' },
  { name: 'Round-off, flick, double layout', ids: ['roundoff', 'backHandspring', 'doubleLayout'], min: 'junior' },
  { name: 'Round-off, 2 whips, flick, triple full', ids: ['roundoff', 'whip', 'whip', 'backHandspring', 'tripleFull'], min: 'senior' },
  { name: 'Round-off, flick, layout, layout', ids: ['roundoff', 'backHandspring', 'backLayout', 'backLayout'], min: 'u12' },
  { name: 'Round-off, flick, 1½ twist, punch front', ids: ['roundoff', 'backHandspring', 'back1_5', 'frontTuck'], min: 'u14' },
  { name: 'Round-off, flick, ½ twist, punch front', ids: ['roundoff', 'backHandspring', 'backHalf', 'frontTuck'], min: 'u12' },
  { name: 'Round-off, flick, 1½ twist, front layout', ids: ['roundoff', 'backHandspring', 'back1_5', 'frontLayout'], min: 'junior' },
  { name: 'Handspring, front tuck, front tuck', ids: ['frontHandspring', 'frontTuck', 'frontTuck'], min: 'sw2' },
  { name: 'Handspring, front tuck, front layout', ids: ['frontHandspring', 'frontTuck', 'frontLayout'], min: 'u12' },
  { name: 'Handspring, front layout, front full', ids: ['frontHandspring', 'frontLayout', 'frontFull'], min: 'u14' },
  { name: 'Handspring, barani', ids: ['frontHandspring', 'barani'], min: 'u12' },
  { name: 'Handspring, rudi', ids: ['frontHandspring', 'rudi'], min: 'junior' },
  { name: 'Leaps: split, sissone, ring', ids: ['splitJump', 'sissone', 'ringJump'], min: 'sw2' },
  { name: 'Front walkover, back walkover', ids: ['frontWalkover', 'backWalkover'], min: 'sw2' },
  { name: 'Aerial, front walkover', ids: ['aerial', 'frontWalkover'], min: 'u12' },
];

const COPY = ['dir', 'aimR', 'wdir', 'make', 'bridge', 'sit', 'inner', 'family', 'name', 'fig', 'shape', 'saltos', 'twists', 'vy', 'vz', 'vyR', 'vzR', 'aim', 'energy', 'hold', 'rollOut', 'pose', 'n', 'u', 'holdName', 'pre', 'sup', 'relAt', 'tf', 'rc', 'catchAt', 'flip', 'cast', 'legs', 'turn', 'turnT', 'hand', 'amp', 'healy', 'more', 'on', 'healyTo'];
/** Add every move to this gymnast. Call installApparatus(gym) (physics/apparatus.js) first, or moves marked needs: 'apparatus' are left out. POSES: the POSES export of gymnast.js (new mv_ poses are added to it once). */
export function installMoves(gym, POSES, { wip = false } = {}) {
  if (POSES) for (const k in MOVE_POSES) if (!POSES[k]) POSES[k] = MOVE_POSES[k];
  const added = [];
  for (const m of MOVES) {
    const base = gym.SKILLS[m.base];
    if (!base || gym.SKILLS[m.id] || (m.wip && !wip)) continue;
    if (m.needs === 'apparatus' && !gym.apparatusVersion) continue; // needs physics/apparatus.js installed first
    const def = { ...base, id: m.id, moveLib: true };
    if (m.make) { if (!gym.kit || !MAKERS[m.make]) continue; def.run = MAKERS[m.make](gym.kit); }
    for (const k of COPY) if (m[k] !== undefined) def[k] = m[k];
    gym.SKILLS[m.id] = def; added.push(m.id);
  }
  // Free Play variants reuse the apparatus contacts and remain outside the
  // ranked move list, routine generator and Career medal catalogue.
  for(const [id,base,name,extra] of [
    ['hbPullover','hbKipCast','Pullover',{}],
    ['hbCastHS','hbKipCast','Cast to handstand',{}],
    ['hbBackHip','hbKipCast','Back hip circle',{}],
    ['hbFrontHip','hbKipCast','Front hip circle',{}],
    ['hbCast','hbKipCast','Cast',{}],
    ['hbOneArm','hbPirouette','One-arm giant',{run:MAKERS.oneArm(gym.kit)}],
    ['hbTriple','hbKovacs','Triple catch',{tf:1.16}],
    ['phHelicopter','phFlairs5','Helicopter',{}],
    ['rgStar','rgCross','Star cross',{}],
    ['rgStarDoubleFull','rgFullIn','Double full',{twists:2,shape:'layout'}],
    ['pbTransfer','pbHealy','Air transfer',{run:MAKERS.transfer(gym.kit)}],
    ['pbDoubleFull','pbDoubleBack','Double full',{twists:2,vy:5.3,more:0}]
  ]){
    if(gym.SKILLS[base] && !gym.SKILLS[id])gym.SKILLS[id]={...gym.SKILLS[base],id,name,fig:name,...extra};
  }
  return added;
}
export const movesFor = (app, age) => {
  const order = ['sw2', 'u12', 'u14', 'junior', 'senior'], ai = age ? order.indexOf(age) : 99;
  return MOVES.filter(m => m.app === app && !m.wip && (ai < 0 || order.indexOf(m.min || 'sw2') <= ai));
};
