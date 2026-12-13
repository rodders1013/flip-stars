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
    if (c.n === 3) SH().toast(`Gold card: ${c.name}!`);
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

  /* ---------- daily challenge ---------- */
  const NAMES = { floor: 'Floor', vault: 'Vault', pommel: 'Pommel', rings: 'Rings', pbars: 'P‑bars', highbar: 'High bar' };
  const LAND = [['floor', 'Back tuck'], ['floor', 'Back flick'], ['floor', 'Cartwheel'], ['floor', 'Round-off'], ['floor', 'Front tuck'], ['floor', 'Handstand']];
  const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const dayNum = n => Math.floor(Date.UTC((n / 10000) | 0, ((n / 100) | 0) % 100 - 1, n % 100) / 864e5);
  function hash(n) { let h = n * 2654435761 >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return h ^ (h >>> 13); }
  function pick(n) {
    const h = hash(n), apps = Object.keys(NAMES), canLand = st('landedOK', false);
    const kinds = canLand ? ['stars', 'land', 'combo', 'stars', 'land', 'any'] : ['stars', 'combo', 'stars', 'any'];
    const k = kinds[h % kinds.length], app = apps[(h >>> 4) % apps.length];
    if (k === 'stars') { const need = (h >>> 8) % 3 ? 2 : 3; return { k, app, need, txt: `Get ${need} stars on ${NAMES[app]}`, play: 'routine' }; }
    if (k === 'land') { const [a, nm] = LAND[(h >>> 8) % LAND.length]; return { k, app: a, name: nm, need: 3, txt: `Land 3 ${nm.toLowerCase()}s`, play: 'free' }; }
    if (k === 'combo') return { k, app: 'floor', need: 3, txt: 'Get a ×3 combo in Free play', play: 'free' };
    return { k: 'any', app, need: 1, txt: `Finish a routine on ${NAMES[app]}`, play: 'routine' };
  }
  function cur() {
    const n = today(); let D = st('daily', {});
    if (D.date !== n) { D = { date: n, c: pick(n), prog: 0, done: false, streak: D.streak || 0, last: D.last || 0 }; put('daily', D); }
    return D;
  }
  function progress(D, v) {
    if (D.done) return;
    D.prog = Math.max(D.prog, Math.min(D.c.need, v));
    if (D.prog >= D.c.need) {
      D.done = true; D.streak = (D.last && dayNum(D.date) - dayNum(D.last) === 1 ? D.streak : 0) + 1; D.last = D.date; D.justDone = true;
      SH().toast("Today's challenge done!");
    }
    put('daily', D);
  }
  const resStars = r => r.free ? ((+r.bestCombo || 1) >= 4 ? 3 : (+r.bestCombo || 1) >= 2 ? 2 : 1) : (SH().resStarsN ? SH().resStarsN(r) : 1);
  const daily = {
    onLand(app, name) {
      put('landedOK', true);
      const D = cur(); if (D.done || D.c.k !== 'land' || app !== D.c.app || key(name) !== key(D.c.name)) return;
      progress(D, D.prog + 1);
    },
    onResult(r) {
      const D = cur(); if (D.done) return; const c = D.c, app = appOf(r.apparatus);
      if (c.k === 'stars' && app === c.app && !r.free) progress(D, resStars(r) >= c.need ? c.need : D.prog);
      else if (c.k === 'combo' && r.free) progress(D, +r.bestCombo || 0);
      else if (c.k === 'any' && app === c.app && !r.free) progress(D, 1);
    },
  };

  /* ---------- home: the challenge pill ---------- */
  function home() {
    const side = document.querySelector('#home .side'), play = document.getElementById('playBtn'); if (!side || !play) return;
    let b = document.getElementById('dailyBtn');
    if (!st('ff', false) && !Object.keys(st('best', {})).length) { b?.remove(); return; } // brand-new player: PLAY only, first flip first
    if (!b) { b = document.createElement('button'); b.id = 'dailyBtn'; b.className = 'daily'; play.insertAdjacentElement('afterend', b); b.onclick = go; }
    const D = cur(), c = D.c, esc = SH().esc;
    const pr = c.need > 1 && !D.done ? `<span class="dp">${D.prog}/${c.need}</span>` : '';
    b.classList.toggle('done', D.done);
    b.innerHTML = D.done
      ? `<span class="di">✓</span><span class="dt"><small>Today's challenge</small>Done! ${D.streak > 1 ? `🔥 ${D.streak} days in a row` : 'Come back tomorrow'}</span>`
      : `<span class="di">★</span><span class="dt"><small>Today's challenge</small>${esc(c.txt)}</span>${pr}<span class="dg">▶</span>`;
    b.setAttribute('aria-label', "Today's challenge: " + c.txt + (D.done ? ', done' : ''));
  }
  function go() {
    const D = cur(), S = SH().S; if (D.done) { SH().toast('Done for today. New challenge tomorrow!'); return; }
    S.app = D.c.app; S.play = D.c.play; if (D.c.k === 'land' || D.c.k === 'combo') { if (S.mode === 'real') S.mode = 'fun'; }
    SH().saveS(); SH().setRun?.(null); SH().startGame();
  }

  /* ---------- results: a progress line ---------- */
  function res(r) {
    if (!r) return; process(r);
    const side = document.getElementById('resSide'); if (!side) return;
    const D = cur(); if (r.lab || r.sandbox) return;
    if (D.justDone) { D.justDone = false; put('daily', D); side.insertAdjacentHTML('afterbegin', `<div class="info dailyRes done"><span><b>Today's challenge done!</b> ${D.streak > 1 ? `🔥 ${D.streak} days in a row.` : 'New one tomorrow.'}</span></div>`); return; }
    if (!D.done && D.c.need > 1 && D.prog > 0) side.insertAdjacentHTML('beforeend', `<div class="info dailyRes"><span><b>Today's challenge:</b> ${D.prog} of ${D.c.need}. ${SH().esc(D.c.txt)}.</span></div>`);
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
      b.onclick = () => SH().toast(c.n >= 3 ? `${c.name}: gold card!` : `${c.name}: land it ${3 - c.n} more time${3 - c.n > 1 ? 's' : ''} for gold`);
      paint(b, c.n); if (c.n >= 3) gold++; grid.append(b);
    }
    const cnt = document.getElementById('skCount'); if (cnt && gold) cnt.textContent += ` · ${gold} gold`;
  }
  function paint(b, n) {
    b.classList.toggle('gold', n >= 3); b.querySelector('.cardP')?.remove();
    if (n <= 0) return;
    b.insertAdjacentHTML('beforeend', n >= 3 ? '<span class="cardP g">GOLD</span>' : `<span class="cardP">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`);
  }

  window.__daily = { ready: true, home, res, skills, cur, cards, land, process };
  const boot = () => { if (SH()) { if (document.getElementById('home')?.classList.contains('on')) home(); } else setTimeout(boot, 50); };
  boot();
})();
