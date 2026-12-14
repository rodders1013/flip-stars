/* Career progression from Under 8 to All-time Legend. */
(() => {
const SH = window.__shell;
if (!SH) return;
const { $, $$, S, store, show, sheet, toast, esc, star, appSvg, APP } = SH;

/* ---------- the career ladder ---------- */
// Only Career uses the rules and apparatus keys. Some seasons share a rulebook.
const CLUB3 = ['floor', 'vault', 'rings'];
const ALL6 = ['floor', 'pommel', 'rings', 'vault', 'pbars', 'highbar'];   // Olympic order
const SEASONS = [
  { n: 'Under 8', age: 'sw2', kit: 'u8', short: 'U8',
    unlock: 'Set routines', guide: 'Learn on the floor strip and low parallel bars.',
    comps: [['Club competition', 'club', CLUB3], ['South West Level 1', 'region', ALL6], ['Level 1 Final', 'final', ALL6]] },
  { n: 'Under 10', age: 'sw2', kit: 'sw2', short: 'U10',
    unlock: 'Higher parallel bars', guide: 'The bars rise to 1.70 m. Practise flairs on the mushroom.',
    comps: [['Club competition', 'club', CLUB3], ['South West Setworks', 'region', ALL6], ['National Setworks Final', 'final', ALL6]] },
  { n: 'Under 12', age: 'u12', kit: 'u12', short: 'U12',
    unlock: 'Full pommel horse', guide: 'Choose your passes on a full floor. Try a handspring full on the 1.20 m vault.',
    comps: [['South West Championships', 'region', ALL6], ['English Championships', 'nat', ALL6], ['British Championships', 'nat', ALL6]] },
  { n: 'Under 14', age: 'u14', kit: 'u14', short: 'U14',
    unlock: 'Double back on floor', guide: 'Try a twisting flyaway on high bar. Vault rises to 1.25 m.',
    comps: [['South West Championships', 'region', ALL6], ['British Championships', 'nat', ALL6], ['Junior International', 'intl', ALL6]] },
  { n: 'Under 16', age: 'junior', kit: 'junior', short: 'U16',
    unlock: 'Double full on floor', guide: 'Take on junior routines and the 1.35 m vault.',
    comps: [['English Championships', 'nat', ALL6], ['British Championships', 'nat', ALL6], ['Junior European Championships', 'intl', ALL6]] },
  { n: 'Under 18', age: 'junior', kit: 'junior', short: 'U18',
    unlock: 'Junior World Championships', guide: 'Keep junior rules and face the top international field.',
    comps: [['British Championships', 'nat', ALL6], ['Junior European Championships', 'intl', ALL6], ['Junior World Championships', 'world', ALL6]] },
  { n: 'Senior', age: 'senior', kit: 'senior', short: 'SEN',
    unlock: 'Triple full on floor', guide: 'Use senior scoring and try the Healy on parallel bars.',
    comps: [['British Championships', 'nat', ALL6], ['European Championships', 'intl', ALL6], ['World Championships', 'world', ALL6]] },
  { n: 'Champions League', age: 'senior', kit: 'senior', short: 'CL',
    unlock: 'Champions League Final', guide: 'Qualify through the World Cup. Win gold in the final.',
    comps: [['British Championships', 'nat', ALL6], ['World Cup', 'world', ALL6], ['Champions League Final', 'olympic', ALL6]] },
  { n: 'All-time Legend', age:'senior', kit:'senior', short:'PRO',
    unlock: 'Legends Final', guide: 'Beat seven champions for the title. Then defend it.',
    comps: [['Legends Final', 'league', ALL6]] },
];
const NCOMP = SEASONS.reduce((a, s) => a + s.comps.length, 0);
const QUAL = 4;          // top 4 go through to the next competition of the season
const FIELD = 7;         // rivals in each competition

/* How hard the field is: share of the "par" score (what a good player gets) the winner reaches.
   Par per apparatus/rules/mode comes from bot runs of the real game (career thread calibration). */
const PAR = {
  arcade: { sw2: 9.9, u12: 11.5, u14: 11.5, junior: 12, senior: 12.5 },
  realistic: { sw2: 9.8, u12: 11, u14: 11, junior: 11.5, senior: 12 },
};
// bot runs of the 13:21 build, 2026-12-13 (calib.mjs): PAR_APP[mode][age][app]
const PAR_APP = {"arcade":{"sw2":{"floor":9.95,"vault":10.0,"pommel":10.4,"rings":10.53,"pbars":10.7,"highbar":10.2},"u12":{"floor":12.12,"vault":13.25,"pommel":10.37,"rings":10.7,"pbars":10.75,"highbar":10.17},"u14":{"floor":12.35,"vault":13.65,"pommel":10.4,"rings":10.7,"pbars":10.75,"highbar":10.37},"junior":{"floor":11.88,"vault":13.55,"pommel":10.4,"rings":10.67,"pbars":10.75,"highbar":10.4},"senior":{"floor":11.85,"vault":13.6,"pommel":10.4,"rings":10.63,"pbars":10.68,"highbar":10.33}},"realistic":{"sw2":{"floor":9.9,"vault":9.7,"pommel":10.1,"rings":9.37,"pbars":10.67,"highbar":9.9},"u12":{"floor":9.47,"vault":12.87,"pommel":10.3,"rings":10.7,"pbars":9.6,"highbar":10.2},"u14":{"floor":10.2,"vault":13.4,"pommel":10.1,"rings":10.47,"pbars":9.7,"highbar":10.27},"junior":{"floor":11.37,"vault":13.7,"pommel":10.1,"rings":10.23,"pbars":9.67,"highbar":10.3},"senior":{"floor":10.5,"vault":13.4,"pommel":10.03,"rings":10.7,"pbars":9.63,"highbar":10.3}}};
const par = (mode, age, app) => PAR_APP[mode]?.[age]?.[app] ?? PAR[mode]?.[age] ?? 10;
/* What a player gets WITHOUT skill: the better of a lazy run (only start taps) and random mashing, from career-input.mjs.
   Rivals sit between this floor and par, so lazy or random play finishes last and only good timing wins. */
// measured 2026-12-14 01:15 on the input-driven build (lazy and mash mostly 0-1; Setworks floor mash 5-7; vault lazy about 4 from U12 up)
const LOW_APP = { arcade: { sw2: { floor: 3.4 } }, realistic: { sw2: { floor: 3.2 } } };   // 01:24 build: Setworks floor mash 3.35 / 3.2
const low = (mode, age, app) => Math.min(par(mode, age, app) * 0.9, LOW_APP[mode]?.[age]?.[app] ?? (app === 'vault' && age !== 'sw2' ? 4 : 1));

const CRAZY_T = [12, 16, 20, 24];   // Crazy challenge scores (bot gets 23-28 on floor, 2026-12-13)
/* ---------- names (made up, never real gymnasts) ---------- */
const UK = ['Sam', 'Oliver', 'Leo', 'Harry', 'Noah', 'Jack', 'Theo', 'Finley', 'Alfie', 'Ollie', 'Max', 'Isaac', 'Ethan', 'Jacob', 'Archie', 'Reuben', 'Kai', 'Toby', 'Rory', 'Joe'];
const TOWNS = ['Exeter', 'Plymouth', 'Truro', 'Bristol', 'Bath', 'Taunton', 'Torquay', 'Swindon', 'Barnstaple', 'Yeovil', 'Newquay', 'Bodmin'];
const UKX = ['Leeds', 'Liverpool', 'Glasgow', 'Cardiff', 'Belfast', 'London', 'Manchester', 'Norwich', 'Sheffield', 'Aberdeen', 'Swansea', 'Derby'];
const WORLD = [['Kenta', 'JPN'], ['Zhang', 'CHN'], ['Luca', 'ITA'], ['Mateo', 'ESP'], ['Lukas', 'GER'], ['Ilia', 'UKR'], ['Diego', 'BRA'], ['Jake', 'USA'], ['Hugo', 'FRA'], ['Arthur', 'NED'], ['Minho', 'KOR'], ['Oskar', 'SUI'], ['Noel', 'HUN'], ['Elias', 'TUR'], ['Yuto', 'JPN'], ['Wei', 'CHN'], ['Sam', 'CAN'], ['Tom', 'AUS']];
const EURO = WORLD.filter(w => !['JPN', 'CHN', 'BRA', 'USA', 'KOR', 'CAN', 'AUS'].includes(w[1]));


/* ---------- state ---------- */
const blank = () => ({ v: 2, mode: S.mode === 'real' ? 'real' : 'fun', season: 0, comp: 0, tries: 0, run: null, medals: { g: 0, s: 0, b: 0 }, log: [], won: false, landed: {}, stars: {}, crazy: 0 });
let C = store.get('career', null);
// Previously, U12 asked for a Tsukahara, which first opens at U14.
// Credit that goal for players who already reached it. Never award a
// fictitious landing or count a pre-season record towards a future goal.
if(C && (C.v ?? 1) < 2){
  const reached = C.backTo?.season ?? C.season;
  for(const key of Object.keys(C.landed || {})){
    if(reached>=2 && /^(vault\|)?tsukahara/i.test(key))C.legacyU12Vault=true;
    C.landed[key]={through:reached};
  }
  C.v=2;
  store.set('career',C);
}
window.Journey?.creditHistory(C?.log||[]);
const meetKey=(m=C)=>m.season+'-'+m.comp;
const repeatGold=()=>!window.Rivals?.active() && !!(C?.run && Journey.state.meetClaims[meetKey()]?.gold);
const save = () => store.set('career', C);
const season = () => SEASONS[C.season];
const compDef = () => season().comps[C.comp];
const compNo = () => SEASONS.slice(0, C.season).reduce((a, s) => a + s.comps.length, 0) + C.comp;
// Rematches and goal practice use the selected meet's pace, even after a retry.
const meetProgress = () => Math.min(1, Math.max(0, compNo() / (NCOMP - 1)));
const setCareerRun = options => SH.setRun({...options, airProgress:meetProgress()});
const gmode = () => (C.mode === 'real' ? 'realistic' : 'arcade');

/* seeded random, so a competition's field is the same if you leave and come back */
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Scale rival scores, never the player's timing windows or the judges' deductions.
// Keep the meet's difficulty even when the player changes Options between events.
const meetDifficulty = () => C?.run
  ? C.run.difficulty || (C.mode === 'real' ? 'expert' : 'easy')
  : S.difficulty || (S.mode === 'real' ? 'expert' : 'normal');
function makeField(difficulty) {
  const sd = season(), [, tier, apps] = compDef();
  const stage = stageAt(compNo());
  const RIVAL = stage.rival;
  const r = rng(compNo() * 7919 + C.tries * 104729 + 17);
  const pick = (arr) => arr.splice(Math.floor(r() * arr.length), 1)[0];
  let names;
  if (tier === 'club') { const p = UK.filter(n => n !== RIVAL); names = Array.from({ length: FIELD - 1 }, () => [pick(p), 'Club']); }
  else if (tier === 'region') { const p = UK.filter(n => n !== RIVAL), t = TOWNS.slice(); names = Array.from({ length: FIELD - 1 }, () => [pick(p), pick(t)]); }
  else if (tier === 'nat' || tier === 'final') { const p = UK.filter(n => n !== RIVAL), t = UKX.slice(); names = Array.from({ length: FIELD - 1 }, () => [pick(p), pick(t)]); }
  else { const p = (tier === 'intl' ? EURO : WORLD).filter(w=>w[0]!==RIVAL); names = Array.from({ length: FIELD - 1 }, () => pick(p)); }
  names.splice(Math.floor(r() * 3), 0, [RIVAL, tier === 'club' ? 'Club' : tier === 'region' || tier === 'nat' || tier === 'final' ? 'Your club' : WORLD.find(w=>w[0]===RIVAL)?.[1] || 'GBR']);
  // Start with a forgiving top-four cut. Rivals bunch closer together as
  // the player climbs. A failed meet gives a little help on the next try.
  const progress = meetProgress();
  const retry = 0.05 * Math.min(C.tries, 4);
  const lead = Math.max(0.30, 0.49 + 0.46 * progress - (difficulty === 'easy' ? 0.09 : 0) - retry);
  const spread = 0.09 - 0.04 * progress;
  return names.map(([n, from], i) => {
    const strength = lead * (1 - spread * i);
    const scores = {};
    for (const a of apps) {
      const p = par(gmode(), sd.age, a), lo = low(gmode(), sd.age, a);
      const speciality = n === RIVAL && a === stage.skill ? 0.06 : 0;
      const form = Math.min(1, strength * (1 + (r() - 0.5) * 0.03 + speciality));
      scores[a] = Math.round((lo + (p - lo) * form) * 1000) / 1000;
    }
    return { n, from, rival: n === RIVAL, scores };
  });
}

function startComp() {
  const difficulty = meetDifficulty();
  C.mode = difficulty === 'expert' ? 'real' : 'fun';
  S.mode = C.mode;
  const [, , apps] = compDef();
  C.run = { difficulty, apps: apps.slice(), i: 0, mine: {}, field: makeField(difficulty), last: null };
  save();
}

/* standings over the apparatus done so far */
function table(run, all) {
  const done = all ? run.apps : run.apps.filter(a => run.mine[a] != null);
  const sum = sc => Math.round(done.reduce((t, a) => t + (sc[a] || 0), 0) * 1000) / 1000;
  const rows = run.field.map(f => ({ n: f.n, from: f.from, rival: f.rival, t: sum(f.scores) }));
  rows.push({ n: S.name || 'You', from: 'You', me: true, t: sum(run.mine) });
  rows.sort((a, b) => b.t - a.t || (a.me ? -1 : b.me ? 1 : 0));
  return rows;
}
const place = (rows) => rows.findIndex(r => r.me) + 1;
const nth = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
const fmt = (v,sd=season()) => (sd.age === 'sw2' ? v.toFixed(2) : v.toFixed(3));

/* ---------- drawings ---------- */
const MEDAL = { 1: ['#ffd23f', '#d99a00', 'Gold'], 2: ['#dfe5f2', '#9aa6bf', 'Silver'], 3: ['#f0a868', '#b5662b', 'Bronze'] };
const medal = (p, sz = 64) => { const m = MEDAL[p]; if (!m) return ''; return `<svg viewBox="0 0 64 64" width="${sz}" height="${sz}" aria-hidden="true"><path d="M20 2l12 22L44 2" fill="none" stroke="#e63946" stroke-width="7"/><circle cx="32" cy="40" r="20" fill="${m[0]}" stroke="${m[1]}" stroke-width="4"/><text x="32" y="48" text-anchor="middle" font-size="22" font-weight="700" fill="${m[1]}" font-family="Fredoka,sans-serif">${p}</text></svg>`; };


/* ---------- screens ---------- */
const scr = (id, label, inner) => { if ($('#' + id)) return; const s = document.createElement('section'); s.className = 'scr'; s.id = id; s.setAttribute('aria-label', label); s.innerHTML = inner; $('#app').append(s); };
const backBtn = '<button class="back" aria-label="Back"><svg viewBox="0 0 30 30"><path d="M18 6l-9 9 9 9" stroke="#0d1b3d" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
$('#career').innerHTML = `<div class="top">${backBtn}<h2>Career</h2><span class="chip cr-mchip" id="crMChip"></span><span class="chip cr-age" id="crAge"></span></div>
  <div class="body cr-body" id="crBody"></div>
  <div class="bar"><span class="chip" id="crNext"></span><button class="btn cr-gbtn" id="crGoalsBtn"></button><button class="go" id="crStart">Go!</button></div>`;
scr('comp', 'Competition', `<div class="top">${backBtn}<h2 id="cpTitle">Competition</h2><span class="chip cr-place" id="cpPlace"></span></div>
  <div class="body cr-body"><div class="cp-apps" id="cpApps"></div><div class="cp-last" id="cpLast"></div></div>
  <div class="bar"><button class="btn" id="cpTable">Scores</button><button class="go" id="cpGo">Go!</button></div>`);
scr('podium', 'Competition result', `<div class="top"><h2 id="pdTitle">Finished!</h2></div>
  <div class="body cr-body pd-body" id="pdBody"></div>
  <div class="bar" id="pdBar"></div>`);
// standings sheet and season news
const sh = (id, inner) => { const d = document.createElement('div'); d.className = 'sheet'; d.id = id; d.innerHTML = `<div>${inner}</div>`; document.body.append(d); d.addEventListener('click', e => { if (e.target === d) sheet(id, false); }); };
sh('crTable', `<h3 id="tbTitle">Scores</h3><div class="cr-rows" id="tbRows"></div><button class="go" data-close-cr>OK</button>`);
sh('crNews', `<div class="cr-news-top"><span class="cr-cake" aria-hidden="true"></span><h3 id="nwTitle">Level up!</h3></div><div id="nwBody" class="cr-news"></div><button class="go" id="nwGo">Let's go!</button>`);
$$('[data-close-cr]').forEach(b => b.onclick = () => b.closest('.sheet').classList.remove('on'));
$$('#career .back,#comp .back').forEach(b => b.onclick = () => { SH.setHist([]); show(b.closest('#comp') ? 'career' : 'home', false); });

// Keep the original (season, competition) coordinates for every saved meet.
const STAGES = [
  [0, 'First Day', 'Max', 'floor', '#fbc491','#713320','#ec5741'],
  [1, 'Club Championships', 'Leo', 'vault', '#99553e','#291e31','#1c79e6'],
  [3, 'Local Invitational', 'Theo', 'rings', '#ffcb9b','#de8425','#6140ca'],
  [6, 'Regional Championships', 'Kai', 'pommel', '#b86e49','#312735','#00af93'],
  [8, 'National Championships', 'Rory', 'floor', '#ffcb9b','#a93a23','#d31553'],
  [11, 'International Cup', 'Luca', 'pbars', '#d68458','#281a29','#5a4ee4'],
  [14, 'Continental Championships', 'Lukas', 'highbar', '#ffd5ab','#f4ae45','#1784b8'],
  [17, 'World Championships', 'Kenta', 'pommel', '#eba77e','#161932','#db3425'],
  [21, 'Champions League', 'Diego', 'vault', '#86422c','#241832','#00ba83'],
  [24, 'All-time Legend', 'Max', 'floor', '#fbc491','#713320','#ffb117']
].map(([start,name,rival,skill,skin,hair,kit],i) => ({id:i+1,start,name,rival,skill,skin,hair,kit}));
const styles = [
  'Fast tumbler','Big air','Still as stone','Circle specialist','Twist master',
  'Precise swings','Fearless releases','Perfect rhythm','Explosive take-off','Defending champion'
];
function portrait(stage) {
  const {skin,hair,kit,id}=stage;
  const cut=['M14 31Q9 4 33 10L52 5 48 15Q57 17 50 34L43 22 31 28 35 20Z',
    'M13 31Q3 21 12 16Q7 7 20 9Q28 -1 36 7Q51 1 51 14Q61 20 50 32L46 23Q35 27 31 21Q21 27 17 23Z',
    'M13 33Q5 10 30 7Q58 6 51 34L46 26 42 18 19 22Z'];
  return `<svg class="cr-face" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="22" fill="${kit}"/><path fill="white" d="M6 64Q32 34 58 64Z"/><rect x="13" y="10" width="38" height="44" rx="19" fill="${skin}"/><path fill="${hair}" d="${cut[(id-1)%3]}"/><path d="M24 32v3m16-3v3m-13 8q6 4 11-1" fill="none" stroke="#1b1936" stroke-width="3" stroke-linecap="round"/></svg>`;
}
const meets = SEASONS.flatMap((s,season) => s.comps.map(([name,tier,apps],comp) => ({season,comp,name,tier,apps})));
const stageAt = n => STAGES.filter(s => s.start <= n).pop();
const bagTier = tier => ['olympic','league','world'].includes(tier) ? 'legendary' : 'gold';
const current = () => C ? compNo() : 0;
function cleared(){
  const saved=C?.backTo || C;
  if(!saved)return 0;
  if(saved.won)return STAGES.length;
  return stageAt(meets.findIndex(m=>m.season===saved.season && m.comp===saved.comp)).id-1;
}
// Give one target on the final apparatus. A qualifier only needs fourth place.
function target(run){
  if(run.i!==run.apps.length-1)return '';
  const rows=table(run,true), rivals=rows.filter(r=>!r.me);
  const mine=rows.find(r=>r.me).t;
  const qualifying=!C.backTo && C.comp<season().comps.length-1;
  const cutoff=rivals[QUAL-1].t;
  const needPlace=qualifying && mine<cutoff;
  const gap=(needPlace ? cutoff : rivals[0].t)-mine;
  if(gap<=0)return 'Finish for gold';
  const units=season().age==='sw2'?100:1000;
  // The player places first on a tie. Round up to the next displayed unit.
  return fmt(Math.ceil(gap*units-1e-7)/units)+(needPlace?' to qualify':' for gold');
}
function goal(){
  const stage=stageAt(current()),run=C?.run;
  if(run){
    const next=run.apps[run.i];
    return next? APP[next].n+' · '+(target(run)||'Event '+(run.i+1)+' of '+run.apps.length) : 'See your results';
  }
  if(C?.won)return 'Defend your title';
  if(['olympic','league'].includes(meets[current()].tier))return 'Win gold to take the title';
  return 'Stage '+stage.id+' · '+(meets[current()].comp===2?'Finish the meet':'Finish in the top four');
}
const ico = (name,size=22) => window.icon?.(name,size) || '';
let selected = null;

function migrateChampion() {
  // A gold medal in the former final now opens the new league.
  if (C?.won && C.season === 7) {
    Object.assign(C, {season:8,comp:0,tries:0,won:false,run:null});
    save();
  }
}
function recordVs(n) {
  const bouts = (C?.log || []).filter(l => l.opponent === n);
  const wins = bouts.filter(l => l.beat).length;
  if(!bouts.length)return 'First match';
  const gap=bouts.at(-1).gap;
  const last=Number.isFinite(gap)?' · Last '+(gap===0?'tie':(gap>0?'+':'')+gap.toFixed(2)):'';
  return 'You '+wins+'–'+(bouts.length-wins)+' '+n+last;
}
function drawCareer() {
  SH.setRoute?.('career');
  migrateChampion();
  const n = current(), stage = stageAt(n);
  if (!selected) selected = stage.id;
  const view = STAGES[selected-1];
  const rival = C?.run && selected === stage.id ? C.run.field.find(f=>f.rival)?.n || stage.rival : view.rival;
  const max = STAGES[selected]?.start || meets.length;
  const done = !!C?.won;
  const prize=window.Gear?.prize(view.id);
  const preview = selected !== stage.id;
  const lockedStage = selected > stage.id;
  const nextMeet = meets[preview ? view.start : n];
  const group = SEASONS[nextMeet.season];
  const reached = C?.backTo?.season ?? C?.season ?? 0;
  const unlockIndex = lockedStage ? nextMeet.season : nextMeet.season+1;
  const upcoming = unlockIndex > reached ? SEASONS[unlockIndex] : null;
  const targetText = lockedStage ? 'Finish Stage '+(view.id-1)+' to unlock' :
    preview ? (C?.run ? 'Finish this meet to replay' : 'Choose a rematch') : C?.backTo ? 'Rematch · Go for gold' :
    done ? 'All-time Legend' : nextMeet.tier === 'olympic' || nextMeet.tier === 'league' ? 'Win gold' :
    nextMeet.comp === SEASONS[nextMeet.season].comps.length-1 ? 'Finish the season' : 'Place in the top four';
  $('#crAge').textContent = cleared() + ' / ' + STAGES.length;
  const level = {easy:'Easy',normal:'Normal',expert:'Expert'}[meetDifficulty()];
  $('#crMChip').innerHTML = (C?.run ? ico('lock',17) : '') + level;
  $('#crMChip').setAttribute('aria-label', C?.run ? level + ' · Locked for this meet' : level + ' · Change in Options');
  $('#crNext').textContent = C?.run ? C.run.i + ' / ' + C.run.apps.length + ' events' : done ? 'Champion' : seasonName(n);
  $('#crStart').textContent = preview ? 'My stage' : C?.run ? 'Resume' : done ? 'Defend title' : !C ? 'Start' : C.tries ? 'Try again' : 'Compete';
  $('#crGoalsBtn').hidden = !C;
  if (C) drawGoalsBtn();
  const route = STAGES.map(s => {
    const locked = s.id > stage.id, clear = s.id < stage.id || done;
    const cls = locked ? 'locked' : clear ? 'clear' : 'active';
    return `<button type="button" class="cr-node ${cls}" data-stage="${s.id}" aria-label="Stage ${s.id} · ${esc(s.name)}" aria-pressed="${s.id===selected}" ${locked||clear?'':'aria-current="step"'}>
      <span class="cr-pin">${ico(locked?'lock':clear?'check':s.id===STAGES.length?'trophy':'play',20) || s.id}</span>
      <span><small>Stage ${s.id}</small><b>${esc(s.name)}</b></span></button>`;
  }).join('');
  const panel = meets.slice(view.start,max).map((m,i) => {
    const k = view.start+i;
    const best = (C?.log || []).filter(l=>l.s===m.season && l.c===m.comp).sort((a,b)=>a.p-b.p)[0];
    const title = k>n ? 'Locked' : k===n && C?.run ? 'Resume' : best ? nth(best.p) : 'Play';
    const locked = k>n || (k!==n && !!C?.run);
    const paid=Journey.state.meetClaims[meetKey(m)]?.gold;
    return `<button class="cr-meet" data-meet="${k}" ${locked?'disabled':''}>
       <span><b>${esc(m.name)}</b><small>${seasonName(k)} · ${m.apps.length} events${paid?' · Gold bag claimed':''}</small></span>
       ${best?.p<=3 ? medal(best.p,32) : ''}<span>${title}</span></button>`;
  }).join('');
  const finalWins=C?.log.filter(l=>l.p===1 && l.c===SEASONS[l.s]?.comps.length-1)||[];
  const crowns=new Set(finalWins.map(l=>l.s)).size;
  const defences=Math.max(0,finalWins.filter(l=>l.s===SEASONS.length-1).length-1);
  const prevScroll = $('#crRoute')?.scrollTop;
  $('#crBody').innerHTML = `<nav id="crRoute" aria-label="Career stages">${route}</nav>
    <section class="cr-panel"><div class="cr-banner"><div><small>Stage ${view.id}${view.name===group.n?'':' · '+esc(group.n)}</small><h3>${esc(view.name)}</h3></div>${ico('trophy',58)}</div>
    ${upcoming ? `<button class="cr-unlocks" id="crUnlocks">${ico('lock',21)}<span><small>Unlock at ${esc(upcoming.n)}</small><b>${esc(upcoming.unlock)}</b></span>${ico('next',20)}</button>` : ''}
    <button id="crScout" class="cr-rival">${portrait(view)}<div><b>${esc(rival)} · ${styles[view.id-1]}</b><span>${APP[view.skill].n} · ${esc(recordVs(rival))}</span></div><strong>${lockedStage?'Scout':'Duel'} ${ico('next',18)}</strong></button>
    ${prize?`<button id="crLoot" class="cr-loot">${Gear.art(prize.id)}<span>${esc(prize.name)}<small>${cleared()>=view.id?'Unlocked':'Clear Stage '+view.id+' to unlock'}</small></span>${ico('next')}</button>`:''}
    <div class="cr-meets">${panel}</div>
    <div class="cr-preview">
      <div class="cr-eventstrip">${nextMeet.apps.map(a=>`<span>${appSvg(a)}<small>${esc(APP[a].n)}</small></span>`).join('')}</div>
      <b>${targetText}</b>
    </div>
    ${C?.backTo && !preview ? '<button class="btn" id="crStopReplay">Leave rematch</button>':''}
    <div class="cr-crowns">${ico('trophy',23)} Finals won · ${crowns} / ${SEASONS.length}${C?.won?' · Defences '+defences:''}</div>
    ${medalRow()}</section>`;
  $('#crScout').onclick=()=>window.Rivals?.open(view.id);
  if(upcoming)$('#crUnlocks').onclick=()=>news(unlockIndex,true);
  if(prize)$('#crLoot').onclick=()=>Gear.preview(prize.id);
  $$('#crRoute [data-stage]').forEach(btn => btn.onclick = () => {
    selected = +btn.dataset.stage;
    drawCareer();
    $('#crRoute [aria-pressed=true]').focus({preventScroll:true});
  });
  $$('.cr-meet').forEach(btn => btn.onclick = () => playMeet(+btn.dataset.meet));
  if ($('#crStopReplay')) $('#crStopReplay').onclick = () => {
    restoreLadder(); selected = null; save(); drawCareer();
  };
  const list = $('#crRoute'), target = $('#crRoute [aria-pressed=true]');
  list.scrollTop = prevScroll || 0;
  if (list.scrollWidth > list.clientWidth) list.scrollLeft = target.offsetLeft - (list.clientWidth-target.offsetWidth)/2;
  if (target.offsetTop < list.scrollTop || target.offsetTop+target.offsetHeight > list.scrollTop+list.clientHeight)
    list.scrollTop = target.offsetTop - (list.clientHeight-target.offsetHeight)/2;
}
const seasonName = n => SEASONS[meets[n].season].n;
function restoreLadder() {
  Object.assign(C,C.backTo);
  delete C.backTo;
  C.run = null;
}
function playMeet(k) {
  if (!C) C = blank();
  if (k > current() || (k !== current() && C.run)) return;
  if (k < current()) {
    C.backTo = {season:C.season,comp:C.comp,tries:C.tries,won:C.won};
    Object.assign(C,{season:meets[k].season,comp:meets[k].comp,tries:0,won:false});
  }
  if (!C.run) startComp();
  selected = null;
  show('comp');
}
function drawGoalsBtn() {
  const b = $('#crGoalsBtn');
  checkStars(true);
  const si = C.season, n = goalCount(si);
  b.innerHTML = `${ico('star',18)} Goals ${n}/4`;
  b.classList.toggle('all', !!C.stars?.[si]);
}
function medalRow() {
  const m = C ? C.medals : { g: 0, s: 0, b: 0 };
  if (!m.g && !m.s && !m.b) return '';
  return `<div class="cr-medals">${[[1, m.g], [2, m.s], [3, m.b]].map(([p, n]) => `<span>${medal(p, 34)}<b>${n}</b></span>`).join('')}</div>`;
}
$('#crGoalsBtn').onclick = () => openGoals();
$('#crStart').onclick = () => {
  if (selected !== stageAt(current()).id) { selected = null; drawCareer(); return; }
  playMeet(current());
};

/* season start news */
function news(si,preview=false) {
  const sd = SEASONS[si];
  $('#nwTitle').textContent = preview ? 'Coming up' : si > 6 ? 'League unlocked!' : 'You graduated!';
  $('.cr-cake').innerHTML = ico(preview?'lock':'medal',46);
  $('#nwBody').innerHTML = `<div class="cr-newage"><span class="chip">${esc(sd.n)}</span></div>
    <h4>${esc(sd.unlock)}</h4><p>${esc(sd.guide)}</p>
    <div class="cr-newsk"><b>Season goals</b>${GOALS[si].skills.map(k=>`<div>${appSvg(k.app)}${esc(k.n)}</div>`).join('')}</div>`;
  $('#nwGo').textContent = preview ? 'Back to map' : 'Let’s go!';
  sheet('crNews');
  $('#nwGo').focus({preventScroll:true});
}
$('#nwGo').onclick = () => { sheet('crNews', false); };

/* competition screen */
function drawComp() {
  const run = C.run; if (!run) { show('career', false); return; }
  $('#cpTitle').textContent = compDef()[0];
  const opponent = run.field.find(f=>f.rival);
  $('#cpApps').innerHTML = run.apps.map((a, i) => {
    const v = run.mine[a];
    return `<div class="cp-app${v != null ? ' done' : i === run.i ? ' now' : ''}">${appSvg(a)}<b>${APP[a].n}</b><span>${v != null ? fmt(v) : i === run.i ? 'Next' : ''}</span></div>`;
  }).join('');
  const rows = table(run), p = place(rows), started = run.i > 0;
  $('#cpPlace').style.display = started ? '' : 'none';
  $('#cpPlace').textContent = started ? `You're ${nth(p)}` : '';
  const l = run.last;
  if (l) {
    const pp = par(gmode(), season().age, l.a), n = Math.max(0, Math.min(5, Math.round(5 * l.v / pp - 0.4)));
    $('#cpLast').innerHTML = `<div class="cp-pop"><span class="lbl">${APP[l.a].n}</span><b>${fmt(l.v)}</b>${l.reward ? `<span class="cr-prize">+${l.reward.xp} XP · +${l.reward.coins} coins</span>` : ''}<div class="stars">${[1, 2, 3, 4, 5].map(i => star(i <= n)).join('')}</div></div>`;
  } else {
    const rule = C.backTo ? 'Go for a new best!' : ['olympic','league'].includes(compDef()[1]) ? 'Win gold to take the title!' : C.comp === season().comps.length-1 ? 'Finish to move up!' : 'Top four qualify!';
    $('#cpLast').innerHTML = `<div class="cp-pop cp-hint"><b>${rule}</b><span>${repeatGold()?'Rematch · Half XP and coins':'All '+run.apps.length+' scores count.'}</span></div>`;
  }
  if (opponent) {
    const next = run.apps[run.i];
    const diff = rows[place(rows)-1].t - rows.find(r=>r.rival).t;
    const gap = Math.abs(diff)<.0005 ? 'Tied' : 'You’re '+fmt(Math.abs(diff))+(diff>0?' ahead':' behind');
    $('#cpLast .cp-pop').insertAdjacentHTML('beforeend',`<div class="cr-duel">${portrait(stageAt(current()))}<b>${esc(opponent.n)}</b> · ${started?gap:esc(recordVs(opponent.n))}${next?`<small>${APP[next].n} · ${target(run)||'Beat '+fmt(opponent.scores[next])}</small>`:''}</div>`);
  }
  if(l?.focus)practiceButton($('#cpLast .cp-pop'),l.focus,'comp');
  $('#cpGo').innerHTML = run.i < run.apps.length ? `Go! <small>${APP[run.apps[run.i]].n}</small>` : 'Results';
}
$('#cpGo').onclick = () => {
  const run = C?.run; if (!run) return;
  if (run.i >= run.apps.length) { finishComp(); return; }
  S.mode = C.mode;
  const a = run.apps[run.i], sd = season();
  setCareerRun({ app: a, difficulty:meetDifficulty(), mode: gmode(), age: sd.age, appLevel: sd.kit, career: true, banner: `${compDef()[0]} · ${run.i + 1} of ${run.apps.length}` });
  SH.startGame();
};
$('#cpTable').onclick = () => { showTable(table(C.run), compDef()[0]); };
function showTable(rows, title) {
  $('#tbTitle').textContent = title;
  $('#tbRows').innerHTML = rows.map((r, i) => `<div class="${r.me ? 'me' : r.rival ? 'is-rival' : ''}"><i>${i + 1}</i><span class="nm">${esc(r.n)}<small>${r.rival ? 'Rival · ' : ''}${esc(r.from)}</small></span><b>${fmt(r.t)}</b></div>`).join('');
  sheet('crTable');
}

/* a routine finished in the game */
const processed=new WeakSet();
// A training detour keeps the posted score, field and next event untouched.
let drillReturn=null;
function practiceButton(container,focus,screen){
  if(!focus || !Object.hasOwn(APP,focus.app))return;
  const b=document.createElement('button');
  b.className='cr-drill';
  const move=Mastery.lessons(focus.app).find(m=>m.id===focus.move);
  const title=move?.title || APP[focus.app].n;
  b.innerHTML=ico('training',22)+'<span>Practise '+esc(title)+'</span>';
  b.onclick=()=>{
    drillReturn={screen,b};
    if(move)Hub.lesson(focus.app,{kind:'skill',id:move.id,title:move.title,fromMeet:true});
    else School.technique(focus.app,true);
  };
  container.append(b);
}
function backFromDrill(){
  const screen=drillReturn?.screen || (C?.run?'comp':'career');
  SH.setRoute('routines');
  SH.setHist(screen==='career'?['home']:['home','career']);
  show(screen,false);
  drillReturn?.b.focus({preventScroll:true});
  drillReturn=null;
}
function onResult(m) {
  if(!m || typeof m!=='object' || processed.has(m))return false;
  processed.add(m);
  if(window.Rivals?.finish(m))return true;
  if (practice) { endPractice(); return true; }
  const run = C && C.run; if (!run || run.i >= run.apps.length) return false;
  const a = run.apps[run.i];
  if(m.apparatus && (m.apparatus==='hbar'?'highbar':m.apparatus)!==a)return false;
  run.mine[a] = Math.round((+m.final || 0) * 1000) / 1000;
  run.last = { a, v: run.mine[a], reward:m.reward && {xp:+m.reward.xp || 0, coins:+m.reward.coins || 0} };
  const fault=m.topDeduction;
  const loss=m.invalid ? 10 : Number(fault?.v)||0;
  if(loss>0){
    const miss=m.landed?.find(move=>move.fall || move.success===false);
    run.last.focus={app:a,loss,move:miss?.id};
    if(loss>(run.focus?.loss||0))run.focus=run.last.focus;
  }
  run.i++;
  save();
  SH.setRun(null);
  drawComp(); show('comp', false);
  SH.setHist(['home', 'career']);
  return true;
}
function onQuit() { if(window.Rivals?.finish())return; if (practice) { endPractice(); return; }
  SH.setRun(null); drawComp(); SH.setHist(['home', 'career']); show(C && C.run ? 'comp' : 'career', false); }

/* competition over */
function finishComp() {
  const run = C.run, rows = table(run, true), p = place(rows), sd = season(), [name, tier] = compDef();
  const lastOfSeason = C.comp === sd.comps.length - 1, olympic = tier === 'olympic';
  const league = tier === 'league', replay = !!C.backTo;
  const through = (olympic || league) ? p === 1 : lastOfSeason || p <= QUAL;
  const stage = stageAt(current());
  const tierReward = bagTier(tier);
  C.log.push({ s: C.season, c: C.comp, p, t: Math.round(rows[p - 1].t * 1000) / 1000 });
  if (p === 1) C.medals.g++; else if (p === 2) C.medals.s++; else if (p === 3) C.medals.b++;
  const rival = rows.find(r => r.rival);
  const beatRival = rows.indexOf(rival) > p - 1;
  const key=meetKey();
  Object.assign(C.log[C.log.length-1], {opponent:rival?.n,beat:beatRival});
  let msg, next;
  if (replay) {
    msg = p === 1 ? 'Gold on the rematch!' : 'Rematch complete!';
    restoreLadder();
  }
  else if (league) {
    msg = p === 1 ? (C.won ? 'Title defended!' : 'All-time Legend!') : 'Try again for the title.';
    if (p === 1) { C.won = true; C.tries = 0; } else C.tries++;
    C.run = null;
  }
  else if (olympic && p === 1) { msg = 'League gold! Legends Final unlocked.'; C.season++; C.comp = 0; C.tries = 0; C.run = null; next = 'season'; }
  else if (olympic) { msg = p <= 3 ? `A ${MEDAL[p][2].toLowerCase()} medal! Go again for gold?` : 'So close! Go for gold again.'; C.tries++; C.run = null; }
  else if (!through) { msg = `Aim for the top ${QUAL}. Try again!`; C.tries++; C.run = null; }
  else if (lastOfSeason) { msg = C.season + 1 < SEASONS.length ? `Season complete! Next up · ${SEASONS[C.season + 1].n}` : ''; C.season++; C.comp = 0; C.tries = 0; C.run = null; next = 'season'; }
  else { msg = `Through to the ${sd.comps[C.comp + 1][0]}!`; C.comp++; C.tries = 0; C.run = null; next = 'comp'; }
  const unlocked = !replay && stageAt(current()).id !== stage.id;
  if (unlocked && !olympic && next !== 'season') msg = stageAt(current()).name + ' unlocked!';
  save();
  const {gold,rival:firstBeat}=Journey.win(stage.id,p===1?tierReward:null,key,beatRival);
  const prize=window.Gear?.grantStages(cleared());
  $('#pdTitle').textContent = name;
  const top = rows.slice(0, 5); if (p > 5) top[4]=rows[p-1];
  $('#pdBody').innerHTML = `<div class="pd-main${p === 1 ? ' gold' : ''}">${p === 1 ? `<div class="cr-confetti" aria-hidden="true">${Array.from({length:24},(_,i)=>`<i style="left:${(i*41)%100}%;animation-delay:-${(i*0.37)%2.6}s"></i>`).join('')}</div>` : ''}
      <div class="pd-place">${p <= 3 ? medal(p, 96) : `<span class="pd-num">${nth(p)}</span>`}<b>${p <= 3 ? MEDAL[p][2] + '!' : nth(p) + ' place'}</b><span class="pd-tot">${fmt(rows[p - 1].t,sd)}</span></div>
      <div class="pd-msg"><b>${esc(msg)}</b>${gold?`<span class="cr-prize-bag">${ico('bag',24)} ${tierReward==='gold'?'Gold bag':'Legendary bag'}</span>`:''}${rival && !rival.me ? `<span>${beatRival ? `Beat ${esc(rival.n)}!${firstBeat?' +50 coins':''}` : `${esc(rival.n)} beat you this time.`}</span>` : ''}</div></div>
    <div class="cr-rows pd-rows">${top.map(r => `<div class="${r.me ? 'me' : r.rival ? 'is-rival' : ''}"><i>${rows.indexOf(r) + 1}</i><span class="nm">${esc(r.n)}<small>${r.rival ? 'Rival · ' : ''}${esc(r.from)}</small></span><b>${fmt(r.t,sd)}</b></div>`).join('')}</div>`;
  const milestones=[];
  if(C.log.length===1)milestones.push('First meet');
  if(p===1 && C.medals.g===1)milestones.push('First gold');
  else if(p<=3 && C.medals.g+C.medals.s+C.medals.b===1)milestones.push('First podium');
  if(firstBeat && !C.log.slice(0,-1).some(l=>l.opponent===rival.n && l.beat))milestones.push('First win over '+rival.n);
  if(next==='season')milestones.push('Graduated · '+sd.n);
  if(['nat','intl','world','olympic','league'].includes(tier) && !C.log.slice(0,-1).some(entry=>SEASONS[entry.s]?.comps[entry.c]?.[1]===tier))
    milestones.push(({nat:'National debut',intl:'International debut',world:'World debut',olympic:'League debut',league:'Legends debut'})[tier]);
  const entry=C.log.at(-1);
  if(lastOfSeason && p===1){
    if(league){
      const defences=C.log.filter(l=>l.s===entry.s && l.p===1).length-1;
      if(defences)milestones.push('Title defence '+defences);
    }
    if(!C.log.slice(0,-1).some(l=>l.s===entry.s && l.c===entry.c && l.p===1))
      milestones.push(sd.n+' champion');
  }
  entry.moments=milestones;
  entry.gap=Math.round((rows[p-1].t-rival.t)*1000)/1000;
  save();
  if(milestones.length){
    const el=document.createElement('div');
    el.className='cr-moment';el.textContent=milestones.join(' · ');
    $('.pd-main').prepend(el);
  }
  if(p>1){
    const target=!through && !olympic && !league ? QUAL : p>3 ? 3 : 1;
    const gap=rows[target-1].t-rows[p-1].t;
    const note=document.createElement('span');
    note.textContent=(sd.age==='sw2'? (Math.ceil(gap*100-1e-7)/100).toFixed(2):fmt(gap,sd))+
      (target===QUAL?' to qualify':target===3?' to bronze':' to gold');
    $('.pd-msg').append(note);
  }
  if(lastOfSeason && !league && !olympic && p!==1){
    const note=document.createElement('span');
    note.textContent='Replay the final for a champion title.';
    $('.pd-msg').append(note);
  }
  practiceButton($('.pd-main'),run.focus,'podium');
  if(prize){
    $('.pd-main').insertAdjacentHTML('beforeend',`<button class="cr-loot" id="pdPrize">${Gear.art(prize.id)}<span>${esc(prize.name)}<small>Unlocked · Try it on</small></span>${ico('next')}</button>`);
    $('#pdPrize').onclick=()=>Gear.preview(prize.id);
  }
  $('#pdBar').innerHTML = C.won || replay || unlocked ? `<button class="btn" id="pdHome">Home</button><button class="go" id="pdNext">Career map</button>`
    : next ? `<button class="btn" id="pdHome">Home</button><button class="go" id="pdNext">Next</button>`
    : `<button class="btn" id="pdHome">Home</button><button class="go" id="pdNext">Try again</button>`;
  if(next==='season')$('#pdNext').textContent = season().n;
  $('#pdHome').onclick = () => { SH.setHist([]); show('home', false); };
  $('#pdNext').onclick = () => {
    if (next === 'season') { SH.setHist(['home']); show('career', false); news(C.season); return; }
    if (C.won || replay || unlocked) { SH.setHist(['home']); show('career', false); return; }
    startComp(); drawComp(); SH.setHist(['home', 'career']); show('comp', false);
  };
  SH.setHist(['home', 'career']); show('podium', false);
}

// grown-up reset also clears the career
$('#yesReset')?.addEventListener('click', () => { C = null; selected = null; try { localStorage.removeItem('gymui-career'); } catch (e) {} });

/* ---------- season goals (round 2): a medal, 2 new skills, 1 Crazy or Flip Rush challenge ----------
   Skills count when the game posts gym:landed clean (any mode, Career, practice or free play; never Lab or party).
   Flip Rush reads the Build page's best combo. Crazy uses the best Crazy score in any apparatus. */
const SKILL = (n, app, re) => ({ n, app, re });
const GOALS = [
  { skills: [SKILL('Kip to support', 'highbar', /kip to (front )?support/i), SKILL('Muscle-up to support', 'rings', /muscle-up|^kip to support$/i)], bonus: ['endless', 3, 50] },
  { skills: [SKILL('L-sit on rings', 'rings', /l-sit/i), SKILL('Flairs on the mushroom', 'pommel', /flair/i)], bonus: ['crazy', CRAZY_T[0]] },
  { skills: [SKILL('Handspring full', 'vault', /^handspring (?:with )?(?:1\/1|full)(?: twist)?$/i), SKILL('Scissors', 'pommel', /scissor/i)], bonus: ['endless', 5, 150] },
  { skills: [SKILL('Back lever', 'rings', /back lever/i), SKILL('3 flairs on the horse', 'pommel', /(3|5) flairs/i)], bonus: ['crazy', CRAZY_T[1]] },
  { skills: [SKILL('Kip, cast to handstand', 'highbar', /kip, cast/i), SKILL('Tsukahara piked', 'vault', /tsukahara (piked|layout|full)/i)], bonus: ['endless', 7, 300] },
  { skills: [SKILL('Tkatchev', 'highbar', /tkatchev/i), SKILL('Front lever', 'rings', /front lever/i)], bonus: ['crazy', CRAZY_T[2]] },
  { skills: [SKILL('Iron cross', 'rings', /cross/i), SKILL('Tsukahara layout', 'vault', /tsukahara (layout|full)/i)], bonus: ['endless', 9, 500] },
  { skills: [SKILL('5 flairs on the horse', 'pommel', /5 flairs/i), SKILL('Tsukahara full', 'vault', /tsukahara full/i)], bonus: ['crazy', CRAZY_T[3]] },
  { skills: [SKILL('Full twist', 'floor', /^(full twist|back full)$/i), SKILL('Iron cross', 'rings', /iron cross/i)], bonus: ['endless', 12, 600] },
];
const savedBest = key => { try { return +localStorage.getItem(key) || 0; } catch (e) { return 0; } };
const crazyBest = () => { let b = (C && C.crazy) || 0; const B = store.get('best', {}); for (const a in B) b = Math.max(b, +B[a]?.crazy || 0); return b; };
// Preserve previously earned goals. New clean landings count only for seasons
// already reached, so practising an advanced move can't finish future goals.
const landedOk = (si,{app,re}) => Object.keys(C.landed || {}).some(k => {
  if (C.landed[k].through < si) return false;
  const i = k.indexOf('|');
  // Bare legacy kips were high-bar goals. Rings share that judging label.
  if(i<0)return !(app==='rings' && k==='kip to support') && re.test(k);
  return k.slice(0,i) === app && re.test(k.slice(i+1));
});
function goals(si = C.season) {
  const g = GOALS[si], sd = SEASONS[si];
  const med = C.log.some(l => l.s === si && l.p <= 3);
  const list = [{ k: 'medal', n: `Win a medal in ${sd.n}`, done: med }];
  for (const sk of g.skills) {
    const legacy = si===2 && sk.app==='vault' && C.legacyU12Vault;
    list.push({ k:'skill', n:legacy?'Land Tsukahara':`Land ${sk.n}`, app:sk.app, done:legacy || landedOk(si,sk), sk });
  }
  const [kind, v, legacy] = g.bonus;
  if (kind === 'endless') {
    const b = savedBest('fs-rush-combo');
    const earned = C.stars?.[si] || Journey.state.legacyDistance >= legacy;
    list.push({ k:'endless', n:`Link ${v} tricks in Flip Rush`, done:!!earned || b>=v, prog:`Best combo · ${b}` });
  }
  else { const b = crazyBest(); list.push({ k: 'crazy', n: `Score ${v} in Crazy`, done: b >= v, prog: b ? `Best ${b.toFixed(1)}` : '' }); }
  return list;
}
const goalCount = (si) => goals(si).filter(g => g.done).length;
function checkStars(silent) {
  if (!C) return;
  C.stars = C.stars || {};
  for (let si = 0; si <= Math.min(C.season, SEASONS.length - 1); si++) {
    if (!C.stars[si] && goals(si).every(g => g.done)) { C.stars[si] = 1; save(); if (!silent) toast(`Season star for ${SEASONS[si].n}!`); }
  }
}
const ICON = {
  medal: () => medal(1, 40),
  endless: () => `<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><path d="M20 20c-3-4-5.5-6-8.5-6a6 6 0 0 0 0 12c3 0 5.5-2 8.5-6s5.5-6 8.5-6a6 6 0 0 1 0 12c-3 0-5.5-2-8.5-6z" fill="none" stroke="#38d39f" stroke-width="4"/></svg>`,
  crazy: () => `<svg viewBox="0 0 44 44" width="40" height="40" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="#ff4fb8"/><path d="M25 6L12 25h9l-3 13 14-20h-9z" fill="#fff"/></svg>`,
};
sh('crGoals', `<h3 id="glTitle">Season goals</h3><div class="cr-goals" id="glRows"></div><button class="go" data-close-cr>OK</button>`);
$$('#crGoals [data-close-cr]').forEach(b => b.onclick = () => b.closest('.sheet').classList.remove('on'));
function openGoals() {
  checkStars(true);
  const si = C.season, list = goals(si);
  $('#glTitle').textContent = `${SEASONS[si].n} goals`;
  $('#glRows').innerHTML = list.map((g, i) => `<div class="cr-goal${g.done ? ' done' : ''}"><span class="gi">${g.k === 'skill' ? appSvg(g.app) : ICON[g.k]()}</span>
    <span class="gt"><b>${esc(g.n)}</b>${g.prog && !g.done ? `<small>${esc(g.prog)}</small>` : g.k === 'skill' && !g.done ? `<small>${APP[g.app].n} · Meet or practice</small>` : ''}</span>
    ${g.done ? '<span class="gd" aria-label="Done">Done</span>' : g.k === 'medal' ? '' : `<button class="btn gtry" data-i="${i}">${g.k === 'endless' ? 'Play' : 'Try'}</button>`}</div>`).join('')
    + `<p class="lbl cr-goalnote">${C.stars?.[si] ? 'Season star earned!' : 'Complete all 4 for a season star'}</p>`;
  $$('#glRows .gtry').forEach(b => b.onclick = () => tryGoal(list[+b.dataset.i]));
  sheet('crGoals');
}
let practice = false;
function tryGoal(g) {
  sheet('crGoals', false);
  if (g.k === 'endless') { location.href = 'build.html#endless'; return; }
  const sd = season();
  practice = true;
  if (g.k === 'crazy') setCareerRun({ app: 'floor', mode: 'crazy', age: sd.age, appLevel: sd.kit, play: 'routine', practice: true, banner: 'Crazy challenge' });
  else setCareerRun({ app: g.app, mode: meetDifficulty()==='expert'?'realistic':'arcade', difficulty:meetDifficulty(), age: sd.age, appLevel: sd.kit, play: 'free', practice: true, banner: `Practice · ${g.sk.n}` });
  SH.startGame();
}
function endPractice() { practice = false; SH.setRun(null); SH.setHist(['home']); show('career', false); setTimeout(() => { checkStars(); drawCareer(); }, 50); }
// every landed move and Crazy score, from the game frame
addEventListener('message', ev => {
  const m = ev.data; if (!C || !m || typeof m !== 'object' || ev.origin !== location.origin) return;
  if (m.sandbox || window.__party?.on?.() || SH.isLab?.()) return;
  if (m.type === 'gym:landed' && m.clean && m.name) {
    const name = String(m.name).toLowerCase();
    const app = m.apparatus === 'hbar' ? 'highbar' : m.apparatus;
    const k = app + '|' + name;
    const through = C.backTo?.season ?? C.season;
    const prior = (C.landed ||= {})[k];
    if (!prior || prior.through < through) {
      const g = goals().find(x => !x.done && x.k === 'skill' && x.app === app && x.sk.re.test(name));
      C.landed[k] = {through}; save();
      if (g) toast(`Goal done · ${g.sk.n}!`);
    }
  } else if (m.type === 'gym:result' && m.modeKey === 'crazy') {
    const v = +m.final || 0; if (v > (C.crazy || 0)) { C.crazy = v; save(); }
  }
});

SH.draw.career = () => { selected = null; drawCareer(); };
SH.draw.comp = drawComp;
// test hook: rival scores per apparatus for any competition (career thread input test)
function fieldFor(si, ci, mode) {
  const keep = C; C = { ...blank(), season: si, comp: ci, mode: mode === 'realistic' || mode === 'real' || mode === 'expert' ? 'real' : 'fun' };
  try { return { apps: compDef()[2], age: season().age, kit: season().kit, name: compDef()[0], field: makeField(C.mode==='real'?'expert':mode==='easy'?'easy':'normal') }; } finally { C = keep; }
}
window.Career = { portrait, styles, recordVs, backFromDrill, STAGES, cleared, goal, repeatGold, openMap: () => { selected=null; show('career'); }, _par: par, _low: low, fieldFor, onResult, onQuit, active: () => !!(C && C.run), get state() { return C; }, SEASONS, setPar: (m, a, app, v) => { ((PAR_APP[m] ||= {})[a] ||= {})[app] = v; } };
migrateChampion();
if ($('#career').classList.contains('on')) drawCareer();
})();
