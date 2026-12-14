// Daily goals and gallery cards. A clean repeat can teach a skill without paying extra points.
(() => {
  const SH = () => window.__shell;
  const st = (k, d) => SH().store.get(k, d), put = (k, v) => SH().store.set(k, v);
  const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // game names -> gallery names where they differ
  const ALIAS = { 'back handspring': 'back flick', 'backhandspring': 'back flick', 'back flick': 'back flick', 'roundoff': 'round off',
    'back full': 'full twist', 'double back tuck': 'double back', 'straight jump': 'straight jump', 'handstand 2 s': 'handstand' };
  const key = n => { const k = norm(n); return ALIAS[k] || k; };
  const APPK = { hbar: 'highbar' }; // game id -> shell key
  const appOf = a => APPK[a] || a;

  /* ---------- move cards ---------- */
  const cards = () => st('cards', {});
  function land(app, name, clean, scored=true) {
    if (!name || clean !== true || !Object.hasOwn(NAMES, appOf(app))) return null;
    daily.onLand(appOf(app), name);
    if(!scored)return null;
    const C = cards(), k = appOf(app) + '|' + key(name);
    const c = C[k] || { n: 0, name: String(name), app: appOf(app) };
    c.n++; C[k] = c; put('cards', C);
    if (c.n === 3) SH().toast(`Gallery card: ${c.name}!`);
    return c;
  }
  // Three distinct goals rotate with the local calendar.
  const NAMES = { floor: 'Floor', vault: 'Vault', pommel: 'Pommel', rings: 'Rings', pbars: 'P‑bars', highbar: 'High bar' };
  const LVL = [
    { k: 'easy', n: 'Easy', land: ['Cartwheel', 'Forward roll', 'Handstand', 'Tuck jump'], combo: 2, stars: 0 },
    { k: 'medium', n: 'Medium', land: ['Back tuck', 'Back flick', 'Round-off'], combo: 3, stars: 2 },
    { k: 'hard', n: 'Hard', land: ['Front tuck', 'Back pike', 'Back layout'], combo: 4, stars: 3 },
  ];
  const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const dayNum = n => Math.floor(Date.UTC((n / 10000) | 0, ((n / 100) | 0) % 100 - 1, n % 100) / 864e5);
  function hash(n) { let h = n * 2654435761 >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return h ^ (h >>> 13); }
  const plural = w => /[sxh]$/.test(w) ? w + 'es' : w + 's';
  // Choose once per local day. A pin can steer a routine toward a new
  // apparatus, and clean attempts put the next medal within reach.
  function pick(n, li, previous) {
    const L = LVL[li], h = hash(n * 7 + li + 1), apps = Object.keys(NAMES);
    const kinds = L.stars ? ['stars', 'land', 'combo'] : ['any', 'land', 'combo'];
    const day=dayNum(n);
    const k = kinds[(day + li) % 3];
    const pin=window.Journey?.dreamStatus?.();
    const app = apps.includes(pin?.nextEvent)?pin.nextEvent:apps[(h >>> 4) % apps.length]; // the three levels always get three different kinds
    if (k === 'stars') return { k, app, need: L.stars, txt: `Get ${L.stars} stars on ${NAMES[app]}`, play: 'routine' };
    if (k === 'any') return { k, app, need: 1, txt: `Finish a routine on ${NAMES[app]}`, play: 'routine' };
    if (k === 'land') {
      const mastery=Object.entries(window.Journey?.state.mastery || {}).filter(([id])=>id.startsWith('floor|'));
      const last=previous?.find?.(x=>x?.c?.k==='land')?.c.name;
      const close=L.land.filter(name=>name!==last && mastery.some(([,m])=>
        key(m?.name)===key(name) && [1,2,7,8,9].includes(m?.clean)));
      const choices=close.length?close:L.land.filter(name=>name!==last);
      const nm=choices[(h >>> 8) % choices.length]; return { k, app: 'floor', name: nm, need: 3, txt: `Land 3 clean ${plural(nm.toLowerCase())}`, play: 'free' }; }
    // Rotate the challenge independently of its difficulty. A full cycle takes 15 days.
    const best=window.Journey?.state.freestyle?.floor;
    const theme=day%5;
    if(theme===1){
      const need=li+2;
      return {k:'variety',app:'floor',need,txt:'Land '+need+' different Floor moves',play:'free'};
    }
    if(theme===2){
      const need=li+1;
      return {k:'neat',app:'floor',need,txt:'Stick '+need+' Floor '+(need===1?'move':'moves'),play:'free'};
    }
    if(theme===3 || (theme===4 && best?.score)){
      const chase=theme===4;
      const need=chase?Math.min(2400,best.score+1):[200,500,900][li];
      return {k:'score',app:'floor',need,txt:chase && need>best.score?'Beat your '+best.score+' on Floor':'Score '+need+' on Floor',play:'free'};
    }
    return { k: 'combo', app: 'floor', need: L.combo, txt: `Get a ×${L.combo} combo in Free Play`, play: 'free' };
  }
  function cur() {
    const n = today(); let D = st('daily', {}) || {};
    // Never treat an empty or partial saved list as a clean sweep.
    if (D.date !== n || !Array.isArray(D.list) || D.list.length !== LVL.length ||
        !LVL.every((l,i) => D.list[i]?.lvl === l.k && D.list[i].c?.need > 0)) {
      D = { date: n, list: LVL.map((L, i) => ({ lvl: L.k, c: pick(n, i, D.list), prog: 0, done: false })), streak: D.streak || 0, last: D.last || 0 };
      put('daily', D);
    }
    for(const {c} of D.list)if(c.k==='land' && c.name)c.txt='Land 3 clean '+plural(c.name.toLowerCase());
    return D;
  }
  // Read progress from the saved day on launch, retry and each landing.
  // Retain progress when an older build used the word “Score”.
  function target(index,date=today()) {
    const d=cur(), entry=d.list[index];
    if(!entry || d.date!==date)return null;
    return {...entry.c,index,date,prog:entry.prog,done:entry.done};
  }
  const nDone = D => D.list.filter(x => x.done).length;
  function progress(D, x, v) {
    if (x.done) return;
    x.prog = Math.max(x.prog, Math.min(x.c.need, v));
    if (x.prog >= x.c.need) {
      x.done = true; x.just = true;
      if (D.last < D.date) { D.streak = (D.last && dayNum(D.date) - dayNum(D.last) === 1 ? D.streak : 0) + 1; D.last = D.date; }
      if (!document.querySelector('#results.on') && SH().route?.()!=='daily') SH().toast(`${LVL.find(l => l.k === x.lvl).n} challenge done!`);
    }
    put('daily', D);
  }
  const daily = {
    onLand(app, name) {
      const D = cur();
      const goal = D.list.find(x => !x.done && x.c.k === 'land' && app === x.c.app && key(name) === key(x.c.name));
      if (!goal) return;
      progress(D, goal, goal.prog + 1);
      // The last clean landing counts even if the player leaves before results.
      if (goal.done && nDone(D) === LVL.length && window.Journey?.dailyBonus()) SH().toast('Daily goals complete! Silver Bag earned.');
    },
    onResult(r) {
      if (!r || r.invalid || r.lab || r.sandbox || r.reward || !Object.hasOwn(NAMES, appOf(r.apparatus))) return;
      const score = r.free ? r.points : r.final;
      if (!Number.isFinite(score) || score <= 0) return;
      const D = cur(), app = appOf(r.apparatus);
      for (const x of D.list) {
        if (x.done) continue; const c = x.c;
        if (c.k === 'stars' && app === c.app && !r.free) progress(D, x, SH().resStarsN(r));
        else if (c.k === 'combo' && r.free && Number.isInteger(r.bestCombo) && r.bestCombo <= Math.min(5, r.scoredMoves ?? 5)) progress(D, x, r.bestCombo);
        else if (r.free && c.app===app && ['neat','score','variety'].includes(c.k)){
          const hits=(r.landed||[]).filter(l=>l.success && !l.fall && l.scored);
          if(hits.length)progress(D,x,c.k==='score'?r.points:c.k==='neat'?hits.filter(l=>l.clean).length:new Set(hits.map(l=>l.name)).size);
        }
        else if (c.k === 'any' && app === c.app && !r.free) progress(D, x, 1);
      }
    },
  };

  /* ---------- results: a progress line ---------- */
  function res(r) {
    if (!r) return;
    const side = document.getElementById('resSide'); if (!side || r.lab || r.sandbox || r.invalid) return;
    const D = cur(), esc = SH().esc, just = D.list.filter(x => x.just);
    if(r.daily){
      const goal=r.daily, done=goal.done;
      const message=done?'Challenge complete!':goal.prog+' / '+goal.need;
      const text=done&&nDone(D)===3?'All three done · Silver Bag earned!':goal.txt;
      side.insertAdjacentHTML('afterbegin','<div class="info dailyRes'+(done?' done':'')+'"><span><b>'+esc(message)+'</b><br>'+esc(text)+'</span></div>');
      if(just.length){just.forEach(x=>delete x.just);put('daily',D)}
      return;
    }
    if (just.length) {
      just.forEach(x => delete x.just); put('daily', D);
      const nm = just.map(x => LVL.find(l => l.k === x.lvl).n).join(' and ');
      side.insertAdjacentHTML('afterbegin', `<div class="info dailyRes done"><span><b>${nm} challenge done!</b> ${nDone(D) === 3 ? 'Clean sweep! ' : ''}${D.streak > 1 ? `${window.icon('fire',18)} ${D.streak} days in a row.` : ''}</span></div>`);
      return;
    }
    const x = D.list.find(x => !x.done && x.c.need > 1 && x.prog > 0);
    if (x) side.insertAdjacentHTML('beforeend', `<div class="info dailyRes"><span><b>${LVL.find(l => l.k === x.lvl).n} challenge:</b> ${x.prog} of ${x.c.need}. ${esc(x.c.txt)}.</span></div>`);
  }

  /* ---------- skills gallery: card progress ---------- */
  function skills(app) {
    const C = cards(), grid = document.getElementById('skGrid'); if (!grid) return;
    let gold = 0; const seen = new Set();
    for (const b of grid.querySelectorAll('.sk')) {
      const nm = b.querySelector('b')?.textContent || '', c = C[app + '|' + key(nm)]; seen.add(app + '|' + key(nm));
      paint(b, c ? c.n : 0); if (c && c.n >= 3) gold++;
    }
    // moves he landed that the gallery doesn't list yet
    for (const [k, c] of Object.entries(C)) {
      if (c.app !== app || seen.has(k)) continue;
      const b = document.createElement('button'); b.className = 'sk mine';
      b.innerHTML = `<span class="tag" style="background:#d6e6ff">Your move</span><b>${SH().esc(c.name)}</b>`;
      b.onclick = () => SH().toast(c.n >= 3 ? `${c.name}: card complete!` : `${c.name}: land it ${3 - c.n} more time${3 - c.n > 1 ? 's' : ''} for your card`);
      paint(b, c.n); if (c.n >= 3) gold++; grid.append(b);
    }
    const cnt = document.getElementById('skCount'); if (cnt && gold) cnt.textContent += ` · ${gold} collected`;
  }
  function paint(b, n) {
    b.classList.toggle('gold', n >= 3); b.querySelector('.cardP')?.remove();
    if (n <= 0) return;
    b.insertAdjacentHTML('beforeend', n >= 3 ? '<span class="cardP g">COLLECTED</span>' : `<span class="cardP">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`);
  }

  window.__daily = { res, skills, cur, target, land, process: daily.onResult };
})();
