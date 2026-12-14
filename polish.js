/* polish thread: menu sounds + music, score reveal and celebrations, instant replay button, save backup,
   game preloading. Loaded after the main shell script. Talks to the shell only through window.__shell and the DOM,
   so the menus and career threads can keep editing index.html freely. Needs gymsound.js (window.GymSound). */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const SH = () => window.__shell || {};
  const SND = window.GymSound;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const soundOn = () => { try { return (JSON.parse(localStorage.getItem('gymui-s') || '{}').snd) !== false; } catch (e) { return true; } };
  const play = (n, o) => { try { if (soundOn() && SND) SND.play(n, o); } catch (e) {} };
  const cur = () => ($('.scr.on') || {}).id;

  /* ---------- sound: unlock, buttons, music ---------- */
  let unlocked = false;
  const unlock = () => { if (unlocked || !SND) return; unlocked = true; try { SND.unlock(); SND.setVolume('music', 0.32); } catch (e) {} syncMusic(); };
  addEventListener('pointerdown', unlock, { capture: true, passive: true });
  addEventListener('keydown', unlock, { capture: true });
  // one sound per button press: big yellow = select, back = back, everything else = tap
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.id === 'hold' || b.closest('#rplBtn')) return;
    if (b.id === 'tgSnd') { setTimeout(() => { syncMusic(); if (soundOn()) play('ui.select'); }, 0); return; }
    play(b.classList.contains('go') ? 'ui.select' : b.classList.contains('back') || b.hasAttribute('data-back') || b.hasAttribute('data-close') ? 'ui.back' : 'ui.tap');
  }, true);
  let musicOn = null;
  function syncMusic() {
    if (!SND || !unlocked) return;
    const want = soundOn() && !document.hidden && cur() !== 'play' && !celebrating ? 'menu' : null;
    if (want === musicOn) return;
    musicOn = want; try { SND.music(want); } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { syncMusic(); try { if (document.hidden) SH().E?.()?.pause?.(); } catch (e) {} });

  /* ---------- results: count-up, stars, new best, confetti ---------- */
  let fresh = false, celebrating = false, celebT = [], raf = 0;
  addEventListener('message', ev => {
    const m = ev.data; if (!m || typeof m !== 'object') return;
    if (m.type === 'gym:result') fresh = true;
    if (m.type === 'gym:replayEnd') { const s = SH(); if (s.show) s.show('results', false); }
  });
  function clearCeleb() { celebT.forEach(clearTimeout); celebT = []; cancelAnimationFrame(raf); celebrating = false; $('#results')?.classList.remove('celebrating'); }
  function finishNow() {
    clearCeleb();
    const tot = $('#resTot'); if (tot && tot.dataset.v) tot.textContent = tot.dataset.v;
    $$('#resStars svg').forEach(s => s.classList.add('in'));
    const nb = $('#resNew'); if (nb && nb.dataset.show === '1') { nb.style.display = 'inline-block'; nb.classList.add('in'); }
    syncMusic();
  }
  function celebrate() {
    clearCeleb();
    const tot = $('#resTot'), nb = $('#resNew'), stars = $$('#resStars svg');
    if (!tot) return;
    const txt = tot.textContent.trim(), v = parseFloat(txt) || 0, dp = (txt.split('.')[1] || '').length;
    tot.dataset.v = txt;
    nb.dataset.show = nb.style.display !== 'none' ? '1' : '0';
    const isNew = nb.dataset.show === '1';
    const nStars = $$('#resStars svg[data-earned="true"]').length;
    addReplayButton();
    if (reduce.matches) { finishNow(); play('score.reveal'); if (isNew) play('medal.fanfare'); else play('crowd.applause'); return; }
    celebrating = true; syncMusic();
    $('#results').classList.add('celebrating');
    nb.classList.remove('in');
    stars.forEach(s => s.classList.remove('in'));
    const dur = 1100, t0 = performance.now();
    play('score.tick');
    const stepN = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); tot.textContent = (v * e).toFixed(dp); if (k < 1) raf = requestAnimationFrame(stepN); };
    raf = requestAnimationFrame(stepN);
    celebT.push(setTimeout(() => {
      tot.textContent = txt; tot.classList.remove('pop'); void tot.offsetWidth; tot.classList.add('pop');
      play('score.reveal');
      stars.forEach((s, i) => celebT.push(setTimeout(() => s.classList.add('in'), 120 * i)));
    }, dur));
    const after = dur + 120 * stars.length + 150;
    celebT.push(setTimeout(() => {
      if (isNew) { nb.style.display = 'inline-block'; nb.classList.add('in'); play('medal.fanfare'); play('crowd.cheer'); confetti(170); }
      else if (nStars === 3) { play('crowd.cheer'); confetti(70); }
      else play('crowd.applause');
    }, after));
    celebT.push(setTimeout(() => { celebrating = false; $('#results').classList.remove('celebrating'); syncMusic(); }, after + (isNew ? 3200 : 2200)));
  }
  // a tap on the score card skips straight to the end (buttons always work, nothing blocks them)
  document.addEventListener('pointerdown', e => { if (celebrating && e.target.closest('#results .big, #results .card, #resTot')) finishNow(); }, true);

  function confetti(n) {
    const c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c);
    const W = c.width = innerWidth * Math.min(2, devicePixelRatio || 1), H = c.height = innerHeight * Math.min(2, devicePixelRatio || 1);
    const g = c.getContext('2d'), cols = ['#ffd23f', '#ff5a5f', '#38d39f', '#2f7de1', '#ff4fb8', '#ffffff'];
    const P = Array.from({ length: n }, () => ({ x: W * (0.2 + Math.random() * 0.6), y: H * 0.45, vx: (Math.random() - 0.5) * W * 0.9, vy: -H * (0.6 + Math.random() * 0.7), r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, s: (6 + Math.random() * 8) * (W / innerWidth), c: cols[(Math.random() * cols.length) | 0] }));
    let last = performance.now(), life = 0;
    const tick = t => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t; life += dt;
      g.clearRect(0, 0, W, H);
      for (const p of P) { p.vy += H * 1.4 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.globalAlpha = Math.max(0, Math.min(1, 3.2 - life)); g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
      if (life < 3.2) requestAnimationFrame(tick); else c.remove();
    };
    requestAnimationFrame(tick);
  }

  /* ---------- instant replay button on the results screen ---------- */
  function addReplayButton() {
    const side = $('#resSide'); if (!side || $('#rplBtn')) return;
    const e = SH().E?.(); if (!e || typeof e.replay !== 'function') return;
    const b = document.createElement('button'); b.className = 'btn'; b.id = 'rplBtn';
    b.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#e63946"/><path d="M9.5 7.5v9l7-4.5z" fill="#fff"/></svg>Watch replay';
    b.onclick = () => {
      const s = SH(), g = s.E?.(); if (!g) return;
      clearCeleb(); play('ui.select');
      s.show('play', false); $('#play').classList.add('ready');
      let ok = false; try { ok = g.replay(); } catch (err) {}
      if (!ok) { s.show('results', false); s.toast?.('No replay this time'); }
    };
    side.prepend(b);
  }

  /* ---------- watch screens: music, celebration ---------- */
  let lastScr = cur();
  new MutationObserver(() => {
    const now = cur(); if (now === lastScr) return;
    const prev = lastScr; lastScr = now;
    if (prev === 'results') clearCeleb();
    if (now === 'play') fresh = false;
    if (now === 'results') requestAnimationFrame(() => { addReplayButton(); if (fresh) { fresh = false; celebrate(); } else finishNow(); });
    if (now === 'pick' || now === 'home') preload();
    syncMusic();
  }).observe(document.getElementById('app'), { subtree: true, attributes: true, attributeFilter: ['class'] });

  /* ---------- load the game in the background so GO is instant ---------- */
  let preT = 0;
  function preload() {
    clearTimeout(preT);
    preT = setTimeout(() => { try { SH().ensureFrame?.(); } catch (e) {} }, cur() === 'pick' ? 50 : 1500);
  }

  /* ---------- save: keep it safe, backup and restore for grown-ups ---------- */
  try { navigator.storage?.persist?.(); } catch (e) {}
  const KEYS = k => /^(gymui-|floor-|fs-(?:rush-(?:combo|links|control|best)|endless-best|trick-best)$)/.test(k);
  function dump() { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (KEYS(k)) o[k] = localStorage.getItem(k); } return { game: 'flip-stars', v: 1, at: new Date().toISOString(), data: o }; }
  try { if (!localStorage.getItem('gymui-v')) localStorage.setItem('gymui-v', '1'); } catch (e) {}
  function addBackup() {
    const g = $('#grown'); if (!g || $('#bkRow')) return;
    const row = document.createElement('div'); row.className = 'row'; row.id = 'bkRow';
    row.innerHTML = '<button class="btn" id="bkSave">Save a backup</button><button class="btn" id="bkLoad">Load a backup</button><input type="file" id="bkFile" accept=".json,application/json" hidden>';
    g.appendChild(row);
    $('#bkSave').onclick = async () => {
      const txt = JSON.stringify(dump(), null, 1), name = 'flip-stars-save-' + new Date().toISOString().slice(0, 10) + '.json';
      const file = new File([txt], name, { type: 'application/json' });
      try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Flip Stars save' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    };
    $('#bkLoad').onclick = () => $('#bkFile').click();
    $('#bkFile').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        const o = JSON.parse(await f.text());
        if (!o || o.game !== 'flip-stars' || typeof o.data !== 'object') throw new Error('not a save');
        for (const [k, v] of Object.entries(o.data)) if (KEYS(k) && typeof v === 'string') localStorage.setItem(k, v);
        SH().toast?.('Backup loaded'); setTimeout(() => location.reload(), 700);
      } catch (err) { SH().toast?.('That file is not a game backup'); }
    };
  }
  addBackup();

  /* ---------- small things ---------- */
  // stop the page bouncing and the long-press menu on iPad
  document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
  document.addEventListener('gesturestart', e => e.preventDefault());
  if (cur() === 'pick' || cur() === 'home') preload();
})();
