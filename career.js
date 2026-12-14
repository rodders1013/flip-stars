/* Career mode (career thread): U8 to Olympic gold.
   Loaded after the shell script in game/index.html. Uses window.__shell (exposed by the shell).
   State lives in localStorage "gymui-career" via the shell's store helper. */
(() => {
const SH = window.__shell;
if (!SH) return;
const { $, $$, S, store, show, sheet, toast, esc, star, appSvg, gym, APP } = SH;

/* ---------- the career ladder ---------- */
// lvl = shell level key, age = game rules id, kit = apparatus.js LEVELS id (apparatus locked to the age group)
const CLUB3 = ['floor', 'vault', 'rings'];
const ALL6 = ['floor', 'pommel', 'rings', 'vault', 'pbars', 'highbar'];   // Olympic order
const SEASONS = [
  { n: 'Under 8', lvl: 'l1', age: 'sw2', kit: 'u8', short: 'U8',
    news: ['Your first season!', 'Set routines, judged from 10.', 'Smaller rings and bars for little gymnasts.'],
    comps: [['Club competition', 'club', CLUB3], ['South West Level 1', 'region', ALL6], ['Level 1 Final', 'final', ALL6]] },
  { n: 'Under 10', lvl: 'l2', age: 'sw2', kit: 'sw2', short: 'U10',
    news: ['Level 2 set routines.', 'Rings and bars go up a bit.', 'Pommel on the floor mushroom.'],
    comps: [['Club competition', 'club', CLUB3], ['South West Setworks', 'region', ALL6], ['National Setworks Final', 'final', ALL6]] },
  { n: 'Under 12', lvl: 'u12', age: 'u12', kit: 'u12', short: 'U12',
    news: ['Now you make up your own routines!', 'Harder skills score more.', 'New: the real pommel horse.'],
    comps: [['South West Championships', 'region', ALL6], ['English Championships', 'nat', ALL6], ['British Championships', 'nat', ALL6]] },
  { n: 'Under 14', lvl: 'u14', age: 'u14', kit: 'u14', short: 'U14',
    news: ['Under 14 rules.', 'Vault table goes up to 1.25 m.', 'Bigger skills, bigger scores.'],
    comps: [['South West Championships', 'region', ALL6], ['British Championships', 'nat', ALL6], ['Junior International', 'intl', ALL6]] },
  { n: 'Under 16', lvl: 'u16', age: 'junior', kit: 'junior', short: 'U16',
    news: ['Junior rules, like the big competitions.', 'Full size apparatus now.', 'You need every kind of skill.'],
    comps: [['English Championships', 'nat', ALL6], ['British Championships', 'nat', ALL6], ['Junior European Championships', 'intl', ALL6]] },
  { n: 'Under 18', lvl: 'u18', age: 'junior', kit: 'junior', short: 'U18',
    news: ['Last junior year.', 'The best juniors in the world are waiting.', 'Win here and you go senior!'],
    comps: [['British Championships', 'nat', ALL6], ['Junior European Championships', 'intl', ALL6], ['Junior World Championships', 'world', ALL6]] },
  { n: 'Senior', lvl: 'sen', age: 'senior', kit: 'senior', short: 'SEN',
    news: ['You are a senior!', 'Full FIG rules, like the Olympics.', 'Vault 1.35 m. No more help.'],
    comps: [['British Championships', 'nat', ALL6], ['European Championships', 'intl', ALL6], ['World Championships', 'world', ALL6]] },
  { n: 'Olympic year', lvl: 'sen', age: 'senior', kit: 'senior', short: 'OLY',
    news: ['This is it: the Olympic year!', 'Qualify, then go for gold.', 'The whole world is watching.'],
    comps: [['British Championships', 'nat', ALL6], ['World Cup', 'world', ALL6], ['Olympic Games', 'olympic', ALL6]] },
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
const RIVAL = 'Max';     // the rival who turns up every season

/* ---------- state ---------- */
const blank = () => ({ v: 1, mode: S.mode === 'real' ? 'real' : 'fun', season: 0, comp: 0, tries: 0, run: null, medals: { g: 0, s: 0, b: 0 }, log: [], won: false, seenNews: -1, landed: {}, stars: {}, crazy: 0 });
let C = store.get('career', null);
const save = () => store.set('career', C);
const season = () => SEASONS[C.season];
const compDef = () => season().comps[C.comp];
const compNo = () => SEASONS.slice(0, C.season).reduce((a, s) => a + s.comps.length, 0) + C.comp;
const gmode = () => (C.mode === 'real' ? 'realistic' : 'arcade');

/* seeded random, so a competition's field is the same if you leave and come back */
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function makeField() {
  const sd = season(), [, tier, apps] = compDef();
  const r = rng(compNo() * 7919 + C.tries * 104729 + 17);
  const pick = (arr) => arr.splice(Math.floor(r() * arr.length), 1)[0];
  let names;
  if (tier === 'club') { const p = UK.filter(n => n !== RIVAL).slice(); names = Array.from({ length: FIELD - 1 }, () => [pick(p), 'Club']); }
  else if (tier === 'region') { const p = UK.filter(n => n !== RIVAL).slice(), t = TOWNS.slice(); names = Array.from({ length: FIELD - 1 }, () => [pick(p), pick(t)]); }
  else if (tier === 'nat' || tier === 'final') { const p = UK.filter(n => n !== RIVAL).slice(), t = UKX.slice(); names = Array.from({ length: FIELD - 1 }, () => [pick(p), pick(t)]); }
  else { const p = (tier === 'intl' ? EURO : WORLD).slice(); names = Array.from({ length: FIELD - 1 }, () => pick(p)); }
  names.splice(Math.floor(r() * 3), 0, [RIVAL, tier === 'club' ? 'Club' : tier === 'region' || tier === 'nat' || tier === 'final' ? 'Your club' : 'GBR']);
  // strength: the winner reaches lead x par; the field spreads below; kinder after each failed try
  const k = compNo() / (NCOMP - 1);
  const lead = Math.max(0.3, 0.55 + 0.4 * k - 0.05 * Math.min(C.tries, 4));   // winner's share of the way from no-skill to par
  return names.map(([n, from], i) => {
    const str = lead * (1 - 0.09 * i - 0.02 * r());
    const scores = {};
    for (const a of apps) { const p = par(gmode(), sd.age, a), lo = low(gmode(), sd.age, a); scores[a] = Math.max(0, Math.round((lo + (p - lo) * Math.min(1, str * (1 + (r() - 0.5) * 0.1))) * 1000) / 1000); }
    return { n, from, rival: n === RIVAL, scores };
  });
}

function startComp() {
  const [, , apps] = compDef();
  C.run = { apps: apps.slice(), i: 0, mine: {}, field: makeField(), last: null };
  save();
}

/* standings over the apparatus done so far */
function table(run, all) {
  const done = all ? run.apps : run.apps.filter(a => run.mine[a] != null);
  const sum = (sc) => done.reduce((t, a) => t + (sc[a] || 0), 0);
  const rows = run.field.map(f => ({ n: f.n, from: f.from, rival: f.rival, t: sum(f.scores) }));
  rows.push({ n: S.name || 'You', from: 'You', me: true, t: sum(run.mine) });
  rows.sort((a, b) => b.t - a.t || (a.me ? -1 : 1));
  return rows;
}
const place = (rows) => rows.findIndex(r => r.me) + 1;
const nth = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
const fmt = (v) => (season().age === 'sw2' ? v.toFixed(2) : v.toFixed(3));

/* ---------- drawings ---------- */
const MEDAL = { 1: ['#ffd23f', '#d99a00', 'Gold'], 2: ['#dfe5f2', '#9aa6bf', 'Silver'], 3: ['#f0a868', '#b5662b', 'Bronze'] };
const medal = (p, sz = 64) => { const m = MEDAL[p]; if (!m) return ''; return `<svg viewBox="0 0 64 64" width="${sz}" height="${sz}" aria-hidden="true"><path d="M20 2l12 22L44 2" fill="none" stroke="#e63946" stroke-width="7"/><circle cx="32" cy="40" r="20" fill="${m[0]}" stroke="${m[1]}" stroke-width="4"/><text x="32" y="48" text-anchor="middle" font-size="22" font-weight="700" fill="${m[1]}" font-family="Fredoka,sans-serif">${p}</text></svg>`; };
const cup = `<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true"><path d="M12 6h16v8a8 8 0 0 1-16 0zM20 22v6M13 34h14M15 28h10" stroke="#d99a00" stroke-width="3.5" fill="#ffd23f" stroke-linecap="round"/></svg>`;
const ring5 = `<svg viewBox="0 0 64 30" width="64" height="30" aria-hidden="true" fill="none" stroke-width="3"><circle cx="12" cy="11" r="8" stroke="#2f7de1"/><circle cx="32" cy="11" r="8" stroke="#111"/><circle cx="52" cy="11" r="8" stroke="#e63946"/><circle cx="22" cy="19" r="8" stroke="#ffd23f"/><circle cx="42" cy="19" r="8" stroke="#38d39f"/></svg>`;

/* ---------- screens ---------- */
const scr = (id, label, inner) => { if ($('#' + id)) return; const s = document.createElement('section'); s.className = 'scr'; s.id = id; s.setAttribute('aria-label', label); s.innerHTML = inner; $('#app').append(s); };
const backBtn = '<button class="back" aria-label="Back"><svg viewBox="0 0 30 30"><path d="M18 6l-9 9 9 9" stroke="#0d1b3d" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
$('#career').innerHTML = `<div class="top">${backBtn}<h2>Career</h2><button class="chip cr-mchip" id="crMChip"></button><span class="chip cr-age" id="crAge"></span></div>
  <div class="body cr-body" id="crBody"></div>
  <div class="bar"><span class="chip" id="crNext"></span><button class="btn cr-gbtn" id="crGoalsBtn"></button><button class="go" id="careerGo">GO!</button></div>`;
scr('comp', 'Competition', `<div class="top">${backBtn}<h2 id="cpTitle">Competition</h2><span class="chip cr-place" id="cpPlace"></span></div>
  <div class="body cr-body"><div class="cp-apps" id="cpApps"></div><div class="cp-last" id="cpLast"></div></div>
  <div class="bar"><button class="btn" id="cpTable">Scores</button><button class="go" id="cpGo">GO!</button></div>`);
scr('podium', 'Competition result', `<div class="top"><h2 id="pdTitle">Finished!</h2></div>
  <div class="body cr-body pd-body" id="pdBody"></div>
  <div class="bar" id="pdBar"></div>`);
// standings sheet and birthday sheet
const sh = (id, inner) => { const d = document.createElement('div'); d.className = 'sheet'; d.id = id; d.innerHTML = `<div>${inner}</div>`; document.body.append(d); d.addEventListener('click', e => { if (e.target === d) sheet(id, false); }); };
sh('crTable', `<h3 id="tbTitle">Scores</h3><div class="cr-rows" id="tbRows"></div><button class="go" data-close-cr>OK</button>`);
sh('crNews', `<div class="cr-news-top"><span class="cr-cake" aria-hidden="true">🎂</span><h3 id="nwTitle">Happy birthday!</h3></div><div id="nwBody" class="cr-news"></div><button class="go" id="nwGo">Let's go!</button>`);
$$('[data-close-cr]').forEach(b => b.onclick = () => b.closest('.sheet').classList.remove('on'));
$$('#career .back,#comp .back').forEach(b => b.onclick = () => { SH.setHist([]); show(b.closest('#comp') ? 'career' : 'home', false); });

function seasonsStrip() {
  const at = C ? C.season : 0;
  return `<div class="cr-ladder" aria-label="Seasons">${SEASONS.map((s, i) => `<div class="cr-step${i < at ? ' done' : i === at ? ' now' : ''}${i === SEASONS.length - 1 ? ' oly' : ''}"><span>${i < at ? '✓' : i === SEASONS.length - 1 ? ring5 : s.short}</span><small>${s.n}</small>${C && C.stars?.[i] ? '<em class="cr-star" aria-label="Season star">⭐</em>' : ''}</div>`).join('')}</div>`;
}

function drawCareer() {
  if (!C) {
    $('#crAge').style.display = 'none'; $('#crMChip').style.display = 'none';
    $('#crBody').innerHTML = `<div class="cr-intro"><div class="cr-hero">${gym(S, 'arena')}</div>
      <div class="cr-introtxt"><b>From Under 8 to Olympic gold!</b><span>Compete every season. Win to go through. Each birthday brings new rules and bigger apparatus.</span>
      <div class="cr-mode" id="crMode"></div></div></div>${seasonsStrip()}`;
    $('#crNext').textContent = 'Start in Under 8'; $('#crGoalsBtn').style.display = 'none';
    $('#careerGo').textContent = 'START';
    drawMode();
    return;
  }
  const sd = season();
  $('#crAge').style.display = ''; $('#crMChip').style.display = C.won ? 'none' : '';
  $('#crAge').textContent = sd.n;
  if (C.won) {
    $('#crBody').innerHTML = `<div class="cr-champ">${ring5}<b>Olympic champion!</b><span>${esc(S.name)} won Olympic gold.</span>${medalRow()}</div>${seasonsStrip()}`;
    $('#crNext').textContent = 'You did it!'; drawGoalsBtn();
    $('#careerGo').textContent = 'NEW CAREER';
    return;
  }
  const cs = sd.comps.map(([n, tier, apps], i) => `<div class="cr-comp${i < C.comp ? ' done' : i === C.comp ? ' now' : ''}${tier === 'olympic' ? ' oly' : ''}">
      <span class="cr-dot">${i < C.comp ? (C.log.find(l => l.s === C.season && l.c === i)?.p <= 3 ? medal(C.log.find(l => l.s === C.season && l.c === i).p, 44) : '✓') : tier === 'olympic' ? ring5 : i + 1}</span>
      <b>${esc(n)}</b><small>${apps.length} apparatus</small></div>`).join('');
  $('#crBody').innerHTML = `<div class="cr-season"><div class="cr-comps">${cs}</div>${medalRow()}</div>${seasonsStrip()}`;
  const run = C.run;
  $('#crNext').textContent = run ? `${run.i} of ${run.apps.length} done` : (C.tries ? 'Have another go' : `${compDef()[2].length} apparatus`);
  $('#careerGo').textContent = run ? 'KEEP GOING' : 'GO!';
  drawMode(); drawGoalsBtn();
  requestAnimationFrame(() => { $('#crBody .cr-step.now')?.scrollIntoView({ inline: 'center', block: 'nearest' }); });
}
function drawGoalsBtn() {
  const b = $('#crGoalsBtn'); b.style.display = '';
  checkStars(true);
  const si = C.season, n = goalCount(si);
  b.innerHTML = `${C.stars?.[si] ? '⭐' : '☆'} Goals ${n}/4`;
  b.classList.toggle('all', !!C.stars?.[si]);
}
function medalRow() {
  const m = C ? C.medals : { g: 0, s: 0, b: 0 };
  if (!m.g && !m.s && !m.b) return '';
  return `<div class="cr-medals">${[[1, m.g], [2, m.s], [3, m.b]].map(([p, n]) => `<span>${medal(p, 34)}<b>${n}</b></span>`).join('')}</div>`;
}
$('#crMChip').onclick = () => {
  if (C.run) { toast('Finish this competition first'); return; }
  C.mode = C.mode === 'real' ? 'fun' : 'real'; save(); drawCareer(); toast(C.mode === 'real' ? 'Real: harder, like a real competition' : 'Fun: easier controls');
};
function drawMode() {
  const mc = $('#crMChip'); if (C) mc.innerHTML = `${C.mode === 'real' ? 'Real' : 'Fun'} <span aria-hidden="true">⇄</span>`;
  const box = $('#crMode'); if (!box) return;
  const mode = C ? C.mode : (S.mode === 'real' ? 'real' : 'fun');
  const locked = C && C.run;
  box.innerHTML = [['fun', 'Fun', 'Easier'], ['real', 'Real', 'Harder']].map(([k, n, d]) => `<button class="cr-mb${mode === k ? ' sel' : ''}" data-k="${k}"${locked ? ' disabled' : ''}><b>${n}</b><small>${d}</small></button>`).join('');
  $$('#crMode .cr-mb').forEach(b => b.onclick = () => {
    if (!C) { S.mode = b.dataset.k; SH.saveS(); drawCareer(); return; }
    if (C.run) { toast('Finish this competition first'); return; }
    C.mode = b.dataset.k; save(); drawCareer();
  });
}

$('#crGoalsBtn').onclick = () => openGoals();
$('#careerGo').onclick = () => {
  if (!C || C.won) { C = blank(); save(); news(true); return; }
  if (C.seenNews !== C.season) { news(); return; }
  if (!C.run) startComp();
  drawComp(); show('comp');
};

/* season start news */
function news(first) {
  const sd = season();
  $('#nwTitle').textContent = first ? 'Your career starts!' : C.season === SEASONS.length - 1 ? 'Olympic year!' : 'Happy birthday!';
  $('.cr-cake').textContent = first ? '🤸' : C.season === SEASONS.length - 1 ? '🏅' : '🎂';
  $('#nwBody').innerHTML = `<div class="cr-newage"><span class="chip">${esc(sd.n)}</span></div><ul>${sd.news.map(t => `<li>${esc(t)}</li>`).join('')}</ul><div class="cr-newsk"><b>New skills to learn:</b> ${GOALS[C.season].skills.map(k => esc(k.n)).join(' and ')}</div>`;
  sheet('crNews');
}
$('#nwGo').onclick = () => { C.seenNews = C.season; save(); sheet('crNews', false); drawCareer(); };

/* competition screen */
function drawComp() {
  const run = C.run; if (!run) { show('career', false); return; }
  $('#cpTitle').textContent = compDef()[0];
  $('#cpApps').innerHTML = run.apps.map((a, i) => {
    const v = run.mine[a];
    return `<div class="cp-app${v != null ? ' done' : i === run.i ? ' now' : ''}">${appSvg(a)}<b>${APP[a].n}</b><span>${v != null ? fmt(v) : i === run.i ? 'Next' : ''}</span></div>`;
  }).join('');
  const rows = table(run), p = place(rows), started = run.i > 0;
  $('#cpPlace').style.display = started ? '' : 'none';
  $('#cpPlace').textContent = started ? `You're ${nth(p)}` : '';
  const l = run.last;
  if (l) {
    const pp = par(gmode(), season().age, l.a), n = Math.max(1, Math.min(5, Math.round(5 * l.v / pp - 0.4)));
    $('#cpLast').innerHTML = `<div class="cp-pop"><span class="lbl">${APP[l.a].n}</span><b>${fmt(l.v)}</b><div class="stars">${[1, 2, 3, 4, 5].map(i => star(i <= n)).join('')}</div></div>`;
  } else {
    $('#cpLast').innerHTML = `<div class="cp-pop cp-hint"><b>${run.apps.length} apparatus.</b><span>Your scores add up. Finish in the top ${QUAL} to go through${C.comp === season().comps.length - 1 ? ', or win a medal' : ''}!</span></div>`;
  }
  $('#cpGo').innerHTML = run.i < run.apps.length ? `GO! <small>${APP[run.apps[run.i]].n}</small>` : 'RESULTS';
}
$('#cpGo').onclick = () => {
  const run = C.run;
  if (run.i >= run.apps.length) { finishComp(); return; }
  const a = run.apps[run.i], sd = season();
  SH.setRun({ app: a, mode: gmode(), age: sd.age, appLevel: sd.kit, career: true, banner: `${compDef()[0]} · ${run.i + 1} of ${run.apps.length}` });
  SH.startGame();
};
$('#cpTable').onclick = () => { showTable(table(C.run), compDef()[0]); };
function showTable(rows, title) {
  $('#tbTitle').textContent = title;
  $('#tbRows').innerHTML = rows.map((r, i) => `<div class="${r.me ? 'me' : ''}"><i>${i + 1}</i><span class="nm">${esc(r.n)}<small>${esc(r.from)}</small></span><b>${fmt(r.t)}</b></div>`).join('');
  sheet('crTable');
}

/* a routine finished in the game */
function onResult(m) {
  if (practice) { endPractice(); return true; }
  const run = C && C.run; if (!run) return false;
  const a = run.apps[run.i];
  run.mine[a] = Math.round((+m.final || 0) * 1000) / 1000;
  run.last = { a, v: run.mine[a] };
  run.i++;
  save();
  SH.setRun(null);
  drawComp(); show('comp', false);
  SH.setHist(['home', 'career']);
  return true;
}
function onQuit() { if (practice) { endPractice(); return; }
  SH.setRun(null); drawComp(); SH.setHist(['home', 'career']); show(C && C.run ? 'comp' : 'career', false); }

/* competition over */
function finishComp() {
  const run = C.run, rows = table(run, true), p = place(rows), sd = season(), [name, tier] = compDef();
  const lastOfSeason = C.comp === sd.comps.length - 1, olympic = tier === 'olympic';
  const through = olympic ? p === 1 : lastOfSeason || p <= QUAL;
  C.log.push({ s: C.season, c: C.comp, p, t: Math.round(rows[p - 1].t * 1000) / 1000 });
  if (p === 1) C.medals.g++; else if (p === 2) C.medals.s++; else if (p === 3) C.medals.b++;
  const rival = rows.find(r => r.rival);
  const beatRival = rows.indexOf(rival) > p - 1;
  let msg, next;
  if (olympic && p === 1) { msg = 'OLYMPIC CHAMPION!'; C.won = true; C.run = null; }
  else if (olympic) { msg = p <= 3 ? `An Olympic ${MEDAL[p][2].toLowerCase()} medal! Go again for gold?` : 'So close! Have another go for gold.'; C.tries++; C.run = null; }
  else if (!through) { msg = `You needed top ${QUAL} to go through. Have another go!`; C.tries++; C.run = null; }
  else if (lastOfSeason) { msg = C.season + 1 < SEASONS.length ? `Season done! Next: ${SEASONS[C.season + 1].n}.` : ''; C.season++; C.comp = 0; C.tries = 0; C.run = null; next = 'season'; }
  else { msg = `Through to the ${sd.comps[C.comp + 1][0]}!`; C.comp++; C.tries = 0; C.run = null; next = 'comp'; }
  save();
  $('#pdTitle').textContent = name;
  const top = rows.slice(0, 5); if (p > 5) top.push(rows[p - 1]);
  $('#pdBody').innerHTML = `<div class="pd-main${C.won ? ' gold' : ''}">${C.won ? `<div class="cr-confetti" aria-hidden="true">${Array.from({length:24},(_,i)=>`<i style="left:${(i*41)%100}%;animation-delay:-${(i*0.37)%2.6}s"></i>`).join('')}</div>` : ''}
      <div class="pd-place">${p <= 3 ? medal(p, 96) : `<span class="pd-num">${nth(p)}</span>`}<b>${p <= 3 ? MEDAL[p][2] + '!' : nth(p) + ' place'}</b><span class="pd-tot">${fmt(rows[p - 1].t)}</span></div>
      <div class="pd-msg">${C.won ? ring5 : ''}<b>${esc(msg)}</b>${rival && !rival.me ? `<span>${beatRival ? `You beat your rival ${RIVAL}!` : `${RIVAL} beat you this time.`}</span>` : ''}</div></div>
    <div class="cr-rows pd-rows">${top.map(r => `<div class="${r.me ? 'me' : ''}"><i>${rows.indexOf(r) + 1}</i><span class="nm">${esc(r.n)}<small>${esc(r.from)}</small></span><b>${fmt(r.t)}</b></div>`).join('')}</div>`;
  $('#pdBar').innerHTML = C.won ? `<button class="btn" id="pdHome">Home</button><button class="go" id="pdNext">YAY!</button>`
    : next ? `<button class="btn" id="pdHome">Home</button><button class="go" id="pdNext">NEXT</button>`
    : `<button class="btn" id="pdHome">Home</button><button class="go" id="pdNext">TRY AGAIN</button>`;
  $('#pdHome').onclick = () => { SH.setHist([]); show('home', false); };
  $('#pdNext').onclick = () => {
    if (C.won) { SH.setHist(['home']); show('career', false); return; }
    if (next === 'season') { SH.setHist(['home']); show('career', false); news(); return; }
    startComp(); drawComp(); SH.setHist(['home', 'career']); show('comp', false);
  };
  SH.setHist(['home', 'career']); show('podium', false);
}

// grown-up reset also clears the career
$('#yesReset')?.addEventListener('click', () => { C = null; try { localStorage.removeItem('gymui-career'); } catch (e) {} });

/* ---------- season goals (round 2): a medal, 2 new skills, 1 Crazy or Endless challenge ----------
   Skills count when the game posts gym:landed clean (any mode, Career, practice or free play; never Lab or party).
   Endless reads the Build page's best (localStorage fs-endless-best). Crazy uses the best Crazy score in any apparatus. */
const SKILL = (n, app, re) => ({ n, app, re });
const GOALS = [
  { skills: [SKILL('Kip to support', 'highbar', /kip to (front )?support/i), SKILL('Muscle-up to support', 'rings', /muscle-up/i)], bonus: ['endless', 50] },
  { skills: [SKILL('L-sit on rings', 'rings', /l-sit/i), SKILL('Flairs on the mushroom', 'pommel', /flair/i)], bonus: ['crazy', CRAZY_T[0]] },
  { skills: [SKILL('Tsukahara', 'vault', /tsukahara/i), SKILL('Scissors', 'pommel', /scissor/i)], bonus: ['endless', 150] },
  { skills: [SKILL('Back lever', 'rings', /back lever/i), SKILL('3 flairs on the horse', 'pommel', /(3|5) flairs/i)], bonus: ['crazy', CRAZY_T[1]] },
  { skills: [SKILL('Kip, cast to handstand', 'highbar', /kip, cast/i), SKILL('Tsukahara piked', 'vault', /tsukahara (piked|layout|full)/i)], bonus: ['endless', 300] },
  { skills: [SKILL('Tkatchev', 'highbar', /tkatchev/i), SKILL('Front lever', 'rings', /front lever/i)], bonus: ['crazy', CRAZY_T[2]] },
  { skills: [SKILL('Iron cross', 'rings', /cross/i), SKILL('Tsukahara layout', 'vault', /tsukahara (layout|full)/i)], bonus: ['endless', 500] },
  { skills: [SKILL('5 flairs on the horse', 'pommel', /5 flairs/i), SKILL('Tsukahara full', 'vault', /tsukahara full/i)], bonus: ['crazy', CRAZY_T[3]] },
];
const endlessBest = () => { try { return +localStorage.getItem('fs-endless-best') || 0; } catch (e) { return 0; } };
const crazyBest = () => { let b = (C && C.crazy) || 0; const B = store.get('best', {}); for (const a in B) b = Math.max(b, +B[a]?.crazy || 0); return b; };
const landedOk = (re) => C && Object.keys(C.landed || {}).some(n => re.test(n));
function goals(si = C.season) {
  const g = GOALS[si], sd = SEASONS[si];
  const med = C.log.find(l => l.s === si && l.p <= 3);
  const list = [{ k: 'medal', n: `Win a medal in ${sd.n}`, done: !!med, med: med && med.p }];
  for (const sk of g.skills) list.push({ k: 'skill', n: `Land a ${sk.n}`, app: sk.app, done: landedOk(sk.re), sk });
  const [kind, v] = g.bonus;
  if (kind === 'endless') { const b = endlessBest(); list.push({ k: 'endless', n: `Run ${v} m in Endless`, done: b >= v, prog: `Best ${Math.floor(b)} m` }); }
  else { const b = crazyBest(); list.push({ k: 'crazy', n: `Score ${v} in Crazy mode`, done: b >= v, prog: b ? `Best ${b.toFixed(1)}` : '' }); }
  return list;
}
const goalCount = (si) => goals(si).filter(g => g.done).length;
function checkStars(silent) {
  if (!C) return;
  C.stars = C.stars || {};
  for (let si = 0; si <= Math.min(C.season, SEASONS.length - 1); si++) {
    if (!C.stars[si] && goals(si).every(g => g.done)) { C.stars[si] = 1; save(); if (!silent) toast(`Season star for ${SEASONS[si].n}! ⭐`); }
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
  $('#glTitle').textContent = `${SEASONS[si].n} goals ${'⭐'.repeat(C.stars?.[si] ? 1 : 0)}`;
  $('#glRows').innerHTML = list.map((g, i) => `<div class="cr-goal${g.done ? ' done' : ''}"><span class="gi">${g.k === 'skill' ? appSvg(g.app) : ICON[g.k]()}</span>
    <span class="gt"><b>${esc(g.n)}</b>${g.prog && !g.done ? `<small>${esc(g.prog)}</small>` : g.k === 'skill' && !g.done ? `<small>${APP[g.app].n} · in a competition or practice</small>` : ''}</span>
    ${g.done ? '<span class="gd" aria-label="Done">✓</span>' : g.k === 'medal' ? '' : `<button class="btn gtry" data-i="${i}">${g.k === 'endless' ? 'Play' : 'Try'}</button>`}</div>`).join('')
    + `<p class="lbl cr-goalnote">${C.stars?.[si] ? 'All done! You got the season star.' : 'Finish all 4 to win the season star ⭐'}</p>`;
  $$('#glRows .gtry').forEach(b => b.onclick = () => tryGoal(list[+b.dataset.i]));
  sheet('crGoals');
}
let practice = false;
function tryGoal(g) {
  sheet('crGoals', false);
  if (g.k === 'endless') { location.href = 'build.html#endless'; return; }
  const sd = season();
  practice = true;
  if (g.k === 'crazy') SH.setRun({ app: 'floor', mode: 'crazy', age: sd.age, appLevel: sd.kit, play: 'routine', practice: true, banner: 'Crazy challenge' });
  else SH.setRun({ app: g.app, mode: 'arcade', age: sd.age, appLevel: sd.kit, play: 'free', practice: true, banner: `Practice: ${g.sk.n}` });
  SH.startGame();
}
function endPractice() { practice = false; SH.setRun(null); SH.setHist(['home']); show('career', false); setTimeout(() => { checkStars(); drawCareer(); }, 50); }
// every landed move and Crazy score, from the game frame
addEventListener('message', ev => {
  const m = ev.data; if (!C || !m || typeof m !== 'object' || ev.origin !== location.origin) return;
  if (m.sandbox || window.__party?.on?.() || SH.isLab?.()) return;
  if (m.type === 'gym:landed' && m.clean && m.name) {
    const k = String(m.name).toLowerCase();
    if (!(C.landed ||= {})[k]) {
      C.landed[k] = 1; save();
      const g = goals().find(x => x.k === 'skill' && x.sk.re.test(k));
      if (g) toast(`Goal done: ${g.sk.n}! ✓`);
    }
  } else if (m.type === 'gym:result' && m.modeKey === 'crazy') {
    const v = +m.final || 0; if (v > (C.crazy || 0)) { C.crazy = v; save(); }
  }
});

SH.draw.career = drawCareer;
SH.draw.comp = drawComp;
// test hook: rival scores per apparatus for any competition (career thread input test)
function fieldFor(si, ci, mode) {
  const keep = C; C = { ...blank(), season: si, comp: ci, mode: mode === 'realistic' || mode === 'real' ? 'real' : 'fun' };
  try { return { apps: compDef()[2], age: season().age, kit: season().kit, name: compDef()[0], field: makeField() }; } finally { C = keep; }
}
window.Career = { _par: par, _low: low, fieldFor, onResult, onQuit, active: () => !!(C && C.run), get state() { return C; }, SEASONS, setPar: (m, a, app, v) => { ((PAR_APP[m] ||= {})[a] ||= {})[app] = v; } };
if ($('#career').classList.contains('on')) drawCareer();
})();
