/* menus thread: Daily challenge + gold move cards (research plan wave 2).
   - Move cards: each clean landing of a move counts; 3 clean lands = a GOLD card in the Skills gallery.
     Fed by the game's gym:landed {apparatus,id,name,clean,fall,sandbox?} posts, or by gym:result.landed[] as a fallback.
   - Daily challenge: one simple goal a day (same for everyone on that date), shown on the home screen. One tap plays it.
     Done = a tick, confetti-free toast and a days-in-a-row streak. Lab (sandbox) runs never count. */
(() => {
  const SH = () => window.__shell;
  const st = (k, d) => SH().store.get(k, d), put = (k, v) => SH().store.set(k, v);
  const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // game names -> gallery names where they differ
  const ALIAS = { 'back handspring': 'back flick', 'backhandspring': 'back flick', 'back flick': 'back flick', 'roundoff': 'round off',
    'back full': 'full twist', 'double back tuck': 'double back', 'straight jump': 'straight jump', 'handstand 2 s': 'handstand' };
  const key = n => { const k = norm(n); return ALIAS[k] || k; };
  const APPK = { hbar: 'highbar' }; // game id -> shell key
  const appOf = a => APPK[a] || a || 'floor';

  /* ---------- move cards ---------- */
  const cards = () => st('cards', {});
  function land(app, name, clean) {
    if (!name || !clean) return null;
    const C = cards(), k = appOf(app) + '|' + key(name);
    const c = C[k] || { n: 0, name: String(name), app: appOf(app) };
    c.n++; C[k] = c; put('cards', C);
    if (c.n === 3) SH().toast(`Gallery card: ${c.name}!`);
    daily.onLand(appOf(app), name);
    return c;
  }
  let liveLands = 0;
  const frameWin = () => document.querySelector('#frameBox iframe')?.contentWindow;
  addEventListener('message', ev => {
    const m = ev.data; if (!m || typeof m !== 'object' || ev.source !== frameWin()) return;
    if (m.type === 'gym:landed') { if (m.sandbox || labOn() || window.__party?.on()) return; liveLands++; land(m.apparatus, m.name, m.clean !== false && !m.fall); }
    else if (m.type === 'gym:result') process(m);
  });
  const labOn = () => { try { return !!SH().isLab?.(); } catch (e) { return false; } };

  function process(r) {
    if (!r || r._daily) return; r._daily = true;
    if (r.lab || r.sandbox || window.__party?.on()) { liveLands = 0; return; } // party turns don't count
    if (!liveLands && Array.isArray(r.landed)) for (const l of r.landed) land(r.apparatus, l.name, l.clean !== false);
    liveLands = 0;
    daily.onResult(r);
  }

  /* ---------- daily challenges: ${k} of 3 done (research doc, NoomiClone section) ---------- */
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
  function pick(n, li) {
    const L = LVL[li], h = hash(n * 7 + li + 1), apps = Object.keys(NAMES);
    const kinds = L.stars ? ['stars', 'land', 'combo'] : ['any', 'land', 'combo'];
    const k = kinds[((hash(n) >>> 0) + li) % 3], app = apps[(h >>> 4) % apps.length]; // the three levels always get three different kinds
    if (k === 'stars') return { k, app, need: L.stars, txt: `Get ${L.stars} stars on ${NAMES[app]}`, play: 'routine' };
    if (k === 'any') return { k, app, need: 1, txt: `Finish a routine on ${NAMES[app]}`, play: 'routine' };
    if (k === 'land') { const nm = L.land[(h >>> 8) % L.land.length]; return { k, app: 'floor', name: nm, need: 3, txt: `Land 3 ${plural(nm.toLowerCase())}`, play: 'free' }; }
    return { k: 'combo', app: 'floor', need: L.combo, txt: `Get a ×${L.combo} combo in Free play`, play: 'free' };
  }
  function cur() {
    const n = today(); let D = st('daily', {});
    if (D.date !== n || !Array.isArray(D.list)) {
      D = { date: n, list: LVL.map((L, i) => ({ lvl: L.k, c: pick(n, i), prog: 0, done: false })), streak: D.streak || 0, last: D.last || 0 };
      put('daily', D);
    }
    return D;
  }
  const nDone = D => D.list.filter(x => x.done).length;
  function progress(D, x, v) {
    if (x.done) return;
    x.prog = Math.max(x.prog, Math.min(x.c.need, v));
    if (x.prog >= x.c.need) {
      x.done = true; x.just = true;
      if (D.last !== D.date) { D.streak = (D.last && dayNum(D.date) - dayNum(D.last) === 1 ? D.streak : 0) + 1; D.last = D.date; }
      if (!document.querySelector('#results.on')) SH().toast(`${LVL.find(l => l.k === x.lvl).n} challenge done!`);
    }
    put('daily', D);
  }
  const resStars = r => r.free ? ((+r.bestCombo || 1) >= 4 ? 3 : (+r.bestCombo || 1) >= 2 ? 2 : 1) : (SH().resStarsN ? SH().resStarsN(r) : 1);
  const daily = {
    onLand(app, name) {
      const D = cur();
      for (const x of D.list) if (!x.done && x.c.k === 'land' && app === x.c.app && key(name) === key(x.c.name)) progress(D, x, x.prog + 1);
    },
    onResult(r) {
      const D = cur(), app = appOf(r.apparatus);
      for (const x of D.list) {
        if (x.done) continue; const c = x.c;
        if (c.k === 'stars' && app === c.app && !r.free) progress(D, x, resStars(r) >= c.need ? c.need : x.prog);
        else if (c.k === 'combo' && r.free) progress(D, x, +r.bestCombo || 0);
        else if (c.k === 'any' && app === c.app && !r.free && !r.invalid) progress(D, x, 1);
      }
    },
  };

  /* ---------- home: one pill, opens the three challenges ---------- */
  const COL = { easy: '#38d39f', medium: '#ffd23f', hard: '#ff5a6a' };
  function home() {
    const side = document.querySelector('#home .side'), play = document.getElementById('playBtn'); if (!side || !play) return;
    let b = document.getElementById('dailyBtn');
    if (!st('ff', false) && !Object.keys(st('best', {})).length) { b?.remove(); return; } // brand-new player: PLAY only, first flip first
    if (!b) { b = document.createElement('button'); b.id = 'dailyBtn'; b.className = 'daily'; play.insertAdjacentElement('afterend', b); b.onclick = openSheet; }
    const D = cur(), k = nDone(D), all = k === 3;
    const dots = D.list.map(x => `<i class="${x.done ? 'on' : ''}" style="--c:${COL[x.lvl]}"></i>`).join('');
    b.classList.toggle('done', all);
    b.innerHTML = `<span class="di">${all ? window.icon('check',23) : window.icon('star',23)}</span><span class="dt"><small>Today's challenges</small>${all ? `All done! ${D.streak > 1 ? `${window.icon('fire',18)} ${D.streak} days in a row` : 'More tomorrow!'}` : `${k} of 3 done`}</span><span class="dd">${dots}</span><span class="dg">${window.icon('play',18)}</span>`;
    b.setAttribute('aria-label', `Today's challenges: ${k} of 3 done`);
  }
  function openSheet() {
    let sh = document.getElementById('dailySheet');
    if (!sh) { sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'dailySheet'; document.body.append(sh); sh.onclick = e => { if (e.target === sh) SH().sheet('dailySheet', false); }; }
    const D = cur(), esc = SH().esc;
    sh.innerHTML = `<div class="dbox"><h3>Today's challenges</h3>${D.list.map((x, i) => `<button class="dch ${x.lvl}${x.done ? ' done' : ''}" data-i="${i}" style="--c:${COL[x.lvl]}"><span class="dl">${LVL[i].n}</span><span class="dt">${esc(x.c.txt)}</span><span class="dp">${x.done ? window.icon('check',20) : x.c.need > 1 ? `${x.prog}/${x.c.need}` : window.icon('play',18)}</span></button>`).join('')}
      ${D.streak > 1 ? `<p class="lbl" style="text-align:center">${window.icon('fire',18)} ${D.streak} days in a row</p>` : ''}<button class="btn" id="dClose">Back</button></div>`;
    sh.querySelectorAll('.dch').forEach(b => b.onclick = () => go(+b.dataset.i));
    sh.querySelector('#dClose').onclick = () => SH().sheet('dailySheet', false);
    SH().sheet('dailySheet');
  }
  function go(i) {
    const x = cur().list[i], S = SH().S; if (x.done) { SH().toast('Already won! Pick another.'); return; }
    SH().sheet('dailySheet', false);
    S.app = x.c.app; S.play = x.c.play; if ((x.c.k === 'land' || x.c.k === 'combo') && S.mode === 'real') S.mode = 'fun';
    SH().saveS(); SH().setRun?.(null); SH().startGame();
  }

  /* ---------- results: a progress line ---------- */
  function res(r) {
    if (!r) return; process(r);
    const side = document.getElementById('resSide'); if (!side || r.lab || r.sandbox) return;
    const D = cur(), esc = SH().esc, just = D.list.filter(x => x.just);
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

  window.__daily = { ready: true, home, go, openSheet, res, skills, cur, cards, land, process };
  const boot = () => { if (SH()) { if (document.getElementById('home')?.classList.contains('on')) home(); } else setTimeout(boot, 50); };
  boot();
})();
