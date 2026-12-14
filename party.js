/* menus thread: Pass the iPad (research plan wave 3). 2 to 4 players take turns on one device with the apparatus, mode and
   Routine/Free play picked on the pick screen, then see a podium. Party runs never save bests, never use the Lab, and
   never count for cards or the daily challenge. Hooks in index.html: cfg() (kit colour, no sandbox), the gym:result /
   gym:menu listener and #quit (marked "menus thread: party"). */
(() => {
  const SH = () => window.__shell;
  const COLS = ['#e63946', '#2f6bff', '#38d39f', '#ff9f1c'];
  const P = { on: false, players: [], turn: 0, scores: [], last: null };
  const st = (k, d) => SH().store.get(k, d);
  const esc = s => SH().esc(s);

  /* ---------- the pick-screen button ---------- */
  function addBtn() {
    const lab = document.getElementById('labBtn'); if (!lab || document.getElementById('partyBtn')) return;
    const b = document.createElement('button'); b.id = 'partyBtn'; b.setAttribute('aria-label', 'Play with friends: take turns');
    b.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="3.2" fill="currentColor"/><circle cx="16.5" cy="9" r="2.6" fill="currentColor"/><path d="M2.5 20c0-3.5 2.5-6 5.5-6s5.5 2.5 5.5 6zM13 20c.3-2.6 1.6-4.8 3.5-4.8 2.3 0 4 2.1 4 4.8z" fill="currentColor"/></svg><span>Friends</span>';
    b.onclick = openSetup; lab.insertAdjacentElement('beforebegin', b);
  }

  /* ---------- setup sheet: how many players + names ---------- */
  let n = 2, names = null;
  function openSetup() {
    const S = SH().S; names = names || st('party', null) || [S.name, 'Player 2', 'Player 3', 'Player 4']; names[0] = names[0] || S.name;
    let sh = document.getElementById('partySheet');
    if (!sh) { sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'partySheet'; document.body.append(sh); }
    const draw = () => {
      sh.innerHTML = `<div class="pbox"><h3>Who’s playing?</h3>
        <div class="pn" role="group" aria-label="How many players">${[2, 3, 4].map(k => `<button data-n="${k}" class="${k === n ? 'sel' : ''}">${k}<small>players</small></button>`).join('')}</div>
        <div class="pl">${names.slice(0, n).map((nm, i) => `<label><span class="dot" style="background:${COLS[i]}">${i + 1}</span><input maxlength="12" data-i="${i}" value="${esc(nm)}" aria-label="Player ${i + 1} name"></label>`).join('')}</div>
        <div class="row" style="justify-content:space-between"><button class="btn" id="pCancel">Back</button><button class="go" id="pStart">Start!</button></div></div>`;
      sh.querySelectorAll('.pn button').forEach(b => b.onclick = () => { n = +b.dataset.n; draw(); });
      sh.querySelectorAll('.pl input').forEach(inp => inp.oninput = () => { names[+inp.dataset.i] = inp.value; });
      sh.querySelector('#pCancel').onclick = () => SH().sheet('partySheet', false);
      sh.querySelector('#pStart').onclick = start;
    };
    draw(); SH().sheet('partySheet');
  }
  function start() {
    const ps = names.slice(0, n).map((nm, i) => ({ name: (nm || '').trim() || `Player ${i + 1}`, col: COLS[i] }));
    SH().store.set('party', names.map((x, i) => (x || '').trim() || (i ? `Player ${i + 1}` : SH().S.name)));
    SH().sheet('partySheet', false);
    Object.assign(P, { on: true, players: ps, turn: 0, scores: ps.map(() => null), last: null, wait: true });
    SH().show('party');
  }

  /* ---------- turn screen + podium (one section, two looks) ---------- */
  function section() {
    let s = document.getElementById('party');
    if (!s) { s = document.createElement('section'); s.className = 'scr'; s.id = 'party'; s.setAttribute('aria-label', 'Take turns'); document.getElementById('play').insertAdjacentElement('afterend', s); }
    return s;
  }
  const fmt = v => v == null ? '–' : (SH().S.play === 'free' ? String(Math.round(v)) : (+v).toFixed(3));
  function drawParty() {
    const s = section();
    if (!P.on) { SH().show('home', false); return; }
    if (P.turn >= P.players.length) return podium(s);
    const p = P.players[P.turn], L = P.last;
    s.innerHTML = `<div class="top"><button class="back" aria-label="Stop the party"></button><h2>Game on!</h2></div>
      <div class="pturn">
        ${L ? `<div class="plast"><b style="color:${L.col}">${esc(L.name)}</b> scored <b>${fmt(L.v)}</b></div>` : ''}
        <div class="pme" style="--c:${p.col}"><span class="pav">${P.turn + 1}</span><div><small>Up next</small><b>${esc(p.name)}</b></div></div>
        <div class="pboard">${P.players.map((q, i) => `<span class="${i === P.turn ? 'now' : ''}"><i style="background:${q.col}"></i>${esc(q.name)} <b>${fmt(P.scores[i])}</b></span>`).join('')}</div>
      </div>
      <div class="bar"><span class="chip">${esc(document.getElementById('pickSum')?.textContent || '')}</span><button class="go" id="pGo">${esc(p.name)}, GO!</button></div>`;
    s.querySelector('.back').innerHTML = document.querySelector('#pick .back')?.innerHTML || '‹';
    s.querySelector('.back').onclick = stop;
    s.querySelector('#pGo').onclick = () => { SH().setRun?.(null); SH().startGame(); SH().setHist?.(['home', 'pick', 'party']); };
  }
  function podium(s) {
    const order = P.players.map((p, i) => ({ ...p, v: P.scores[i] ?? 0 })).sort((a, b) => b.v - a.v);
    // places with ties: equal scores share a place
    order.forEach((p, i) => { p.place = i && p.v === order[i - 1].v ? order[i - 1].place : i + 1; });
    const blk = (p, h) => p ? `<div class="pod p${p.place}" style="--c:${p.col}"><span class="pav">${p.place}</span><b>${esc(p.name)}</b><span class="pv">${fmt(p.v)}</span><div class="ped" style="height:${h}px">${p.place}</div></div>` : '<div class="pod empty"></div>';
    s.innerHTML = `<div class="top"><h2>${order[1].place===1?'It’s a tie!':esc(order[0].name)+' wins!'}</h2></div>
      <div class="podium">${blk(order[1], 90)}${blk(order[0], 140)}${blk(order[2], 60)}</div>
      ${order[3] ? `<div class="pfourth"><i style="background:${order[3].col}"></i>${order[3].place}. ${esc(order[3].name)} <b>${fmt(order[3].v)}</b></div>` : ''}
      <div class="bar"><button class="btn" id="pHome">Home</button><button class="btn" id="pNew">New players</button><button class="go" id="pAgain">Rematch!</button></div>`;
    s.querySelector('#pHome').onclick = () => { P.on = false; SH().setHist?.(['home']); SH().show('home', false); };
    s.querySelector('#pNew').onclick = () => { P.on = false; SH().show('pick', false); openSetup(); };
    s.querySelector('#pAgain').onclick = () => { Object.assign(P, { turn: 0, scores: P.players.map(() => null), last: null }); drawParty(); };
    try { window.__polish?.confetti?.(); } catch (e) {}
  }
  function stop() { P.on = false; SH().setHist?.(['home']); SH().show('pick', false); }

  /* ---------- called by the shell's game listener ---------- */
  function onResult(m) {
    if(!P.on || P.turn >= P.players.length || !document.querySelector('#play.on'))return;
    const v = +(m.free ? (m.points ?? m.final) : m.final) || 0, p = P.players[P.turn];
    P.scores[P.turn] = v; P.last = { name: p.name, col: p.col, v }; P.turn++;
    SH().show('party', false);
  }
  function onQuit() { SH().show('party', false); } // back to the same player's turn screen

  SH() && (SH().draw.party = drawParty);
  window.__party = { on: () => P.on, cur: () => P.on && P.turn < P.players.length ? P.players[P.turn] : null, onResult, onQuit, stop, openSetup, P };
  const boot = () => { if (!SH() || !document.getElementById('play')) return setTimeout(boot, 50); section(); SH().draw.party = drawParty; addBtn(); };
  boot();
})();
