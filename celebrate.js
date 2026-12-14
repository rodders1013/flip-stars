/* polish thread: big moment celebrations, shared by the menus shell (index.html) and Build / Endless (build.html).
   window.FSCelebrate({ kind: 'gold' | 'record' | 'best', title, sub }) shows a stamp card + confetti + fanfare for ~2.6 s.
   It never blocks a tap (pointer-events: none) and turns into a quiet card with reduced motion.
   Watchers (no edits needed in other threads' code):
   - shell: a toast starting "Gold card:" (daily.js) becomes a gold card celebration
   - build.html: passing your Endless best mid-run shows a "New record!" banner; at Time! a new distance or points
     record gets the big card. */
(() => {
  'use strict';
  if (window.FSCelebrate) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const soundOn = () => { try { return (JSON.parse(localStorage.getItem('gymui-s') || '{}').snd) !== false; } catch (e) { return true; } };
  const play = n => { try { if (soundOn() && window.GymSound) GymSound.play(n); } catch (e) {} };
  const css = document.createElement('style');
  css.textContent = `.fsc{position:fixed;inset:0;z-index:9999;pointer-events:none;display:grid;place-items:center}
.fsc .card{background:#fff;color:#0d1b3d;border-radius:32px;padding:22px 34px 24px;text-align:center;box-shadow:0 10px 0 #c99a00,0 24px 60px rgba(0,0,0,.45);border:6px solid #ffd23f;max-width:min(86vw,440px);animation:fscIn .5s cubic-bezier(.3,1.7,.5,1) both}
.fsc.out .card{animation:fscOut .35s ease-in both}
.fsc .ic{width:96px;height:96px;margin:-70px auto 4px;filter:drop-shadow(0 6px 0 rgba(0,0,0,.18))}
.fsc h2{margin:0;font:700 clamp(30px,7vw,46px)/1.05 Fredoka,'Barlow Condensed',system-ui,sans-serif}
.fsc p{margin:8px 0 0;font:600 clamp(18px,4.4vw,24px)/1.2 Fredoka,'Barlow Condensed',system-ui,sans-serif;color:#1747c9}
.fsc.gold .card{background:linear-gradient(160deg,#fff6c9,#ffd23f);border-color:#fff}
.fsc.banner{place-items:start center;padding-top:calc(env(safe-area-inset-top) + 74px)}
.fsc.banner .card{padding:10px 24px;border-width:4px;box-shadow:0 6px 0 #c99a00}
.fsc.banner .ic{display:none}.fsc.banner h2{font-size:28px}.fsc.banner p{display:none}
.fsc canvas{position:fixed;inset:0;width:100vw;height:100vh}
@keyframes fscIn{from{transform:scale(.3) rotate(-8deg);opacity:0}}
@keyframes fscOut{to{transform:scale(.8);opacity:0}}
@media(prefers-reduced-motion:reduce){.fsc .card,.fsc.out .card{animation:none}}`;
  document.head.appendChild(css);
  const ICON = {
    gold: '<svg class="ic" viewBox="0 0 100 100"><rect x="22" y="8" width="56" height="78" rx="10" fill="#ffd23f" stroke="#c99a00" stroke-width="5" transform="rotate(-8 50 47)"/><path d="M50 26l7 14 15 2-11 10 3 15-14-7-14 7 3-15-11-10 15-2z" fill="#fff" stroke="#c99a00" stroke-width="3" stroke-linejoin="round" transform="rotate(-8 50 47)"/></svg>',
    record: '<svg class="ic" viewBox="0 0 100 100"><path d="M30 14h40v22c0 14-9 24-20 24S30 50 30 36z" fill="#ffd23f" stroke="#c99a00" stroke-width="5" stroke-linejoin="round"/><path d="M30 22H16c0 14 6 20 16 22M70 22h14c0 14-6 20-16 22" fill="none" stroke="#c99a00" stroke-width="5"/><path d="M50 60v14M34 86h32l-4-12H38z" fill="#ffd23f" stroke="#c99a00" stroke-width="5" stroke-linejoin="round"/></svg>',
  };
  ICON.best = ICON.record;
  let cur = null;
  function confetti(host, n) {
    if (reduce.matches) return;
    const c = document.createElement('canvas'); host.appendChild(c);
    const d = Math.min(2, devicePixelRatio || 1), W = c.width = innerWidth * d, H = c.height = innerHeight * d;
    const g = c.getContext('2d'), cols = ['#ffd23f', '#ff5a5f', '#38d39f', '#2f7de1', '#ff4fb8', '#ffffff'];
    const P = Array.from({ length: n }, (_, i) => ({ x: i % 2 ? W * 0.05 : W * 0.95, y: H * 0.75, vx: (i % 2 ? 1 : -1) * W * (0.25 + Math.random() * 0.55), vy: -H * (0.9 + Math.random() * 0.7), r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, s: (6 + Math.random() * 8) * d, c: cols[(Math.random() * cols.length) | 0] }));
    let last = performance.now(), life = 0;
    const tick = t => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t; life += dt;
      g.clearRect(0, 0, W, H);
      for (const p of P) { p.vy += H * 1.3 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.globalAlpha = Math.max(0, Math.min(1, 3 - life)); g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
      if (life < 3 && c.isConnected) requestAnimationFrame(tick); else c.remove();
    };
    requestAnimationFrame(tick);
  }
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.FSCelebrate = function ({ kind = 'record', title = 'New record!', sub = '', banner = false, quiet = false } = {}) {
    if (cur) { cur.remove(); cur = null; }
    const el = document.createElement('div'); el.className = 'fsc ' + kind + (banner ? ' banner' : '');
    el.innerHTML = `<div class="card">${ICON[kind] || ''}<h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;
    document.body.appendChild(el); cur = el;
    confetti(el, banner ? 60 : 160);
    if (!quiet) { if (banner) play('crowd.cheer'); else { play('medal.fanfare'); play('crowd.cheer'); } }
    const hold = banner ? 1700 : 2600;
    setTimeout(() => el.classList.add('out'), hold);
    setTimeout(() => { el.remove(); if (cur === el) cur = null; }, hold + 400);
  };

  /* ---------- shell: gold cards ---------- */
  const toast = document.getElementById('toast');
  if (toast) {
    let lastGold = '';
    new MutationObserver(() => {
      const t = toast.textContent || '', m = /^Gold card:\s*(.+?)!?$/.exec(t.trim());
      if (m && toast.classList.contains('on') && t !== lastGold) { lastGold = t; toast.classList.remove('on'); FSCelebrate({ kind: 'gold', title: 'Gold card!', sub: m[1] }); setTimeout(() => { lastGold = ''; }, 3000); }
    }).observe(toast, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  // Keep a short history in world space so the chalk drifts behind the wrists
  // even when the tracking camera holds the gymnast in the centre of the view.
  let chalk = null;
  function startChalk(B) {
    if (chalk || reduce.matches || B.E.timed || !B.TR?.combo || !window.__cam) return;
    const { camera, V } = window.__cam, gymnast = B.gym;
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    if (!ctx || !gymnast?.kit?.handPos) return;
    chalk = canvas;
    canvas.id = 'rushChalk';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.pointerEvents = 'none';
    document.getElementById('play').before(canvas);
    const pos = new V(), trails = [[], []];
    let last = 0;
    function tick(t) {
      if (B.gym !== gymnast || !B.TR.combo || B.E.timed || B.P.done || reduce.matches ||
          !document.body.classList.contains('endless') || !document.body.classList.contains('playing')) {
        canvas.remove(); chalk = null; return;
      }
      requestAnimationFrame(tick);
      if (window.RushUI?.open || t - last < 23) return;
      last = t;
      const power = Math.min(1, Math.max(B.TR.combo / 25, ((B.E.run?.mult || 1) - 1) / 9));
      const scale = Math.min(1.5, devicePixelRatio, 1280 / Math.max(innerWidth, innerHeight));
      const W = Math.round(innerWidth * scale), H = Math.round(innerHeight * scale);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      ctx.clearRect(0, 0, W, H);
      const size = Math.max(1.6, Math.min(W, H) * 0.006);
      trails.forEach((path, i) => {
        if (!gymnast.st.ragdoll) path.push({ hand:gymnast.kit.handPos(i ? 'R' : 'L'), t });
        while (path.length && t - path[0].t > 160 + power * 200) path.shift();
        let x, y;
        for (const p of path) {
          const age = (t - p.t) / (160 + power * 200);
          pos.fromArray(p.hand).project(camera);
          const nx = (pos.x + 1) * W / 2, ny = (1 - pos.y) * H / 2;
          if (x !== undefined && Math.hypot(nx - x, ny - y) < size * 42) {
            const alpha = (1 - age) * (0.23 + 0.64 * power);
            ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny);
            ctx.strokeStyle = power > 0.74 ? '#ffcb38' : '#7cefff';
            ctx.globalAlpha = alpha * 0.38; ctx.lineWidth = size * (1.4 + 2 * power); ctx.stroke();
            ctx.strokeStyle = '#fff'; ctx.globalAlpha = alpha; ctx.lineWidth = size * (1 - age * 0.8); ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(nx + Math.cos(p.t) * size * age * 5, ny - age * size * 5, size * 0.46, 0, Math.PI * 2);
            ctx.fill();
          }
          x = nx; y = ny;
        }
      });
    }
    requestAnimationFrame(tick);
  }

  /* ---------- Build / Endless: records ---------- */
  let lastGym = null, startBest = 0, startTrick = 0, banner = false, doneSeen = false;
  const num = k => { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } };
  function watchBuild() {
    const B = window.__build; if (!B) return;
    const endless = document.body.classList.contains('endless'), playing = document.body.classList.contains('playing');
    let P, E; try { P = B.P; E = B.E; } catch (e) { return; }
    if (playing && B.gym !== lastGym) { startBest = E ? E.best : 0; startTrick = num(E.timed ? 'fs-trick-best' : 'fs-rush-best'); banner = false; doneSeen = false; }
    lastGym = playing ? B.gym : null;
    if (!endless || !E || !P) return;
    if (playing && !P.done) startChalk(B);
    if (playing && !P.done && E.timed && !banner && startBest >= 15 && E.earnedMetres > startBest) { banner = true; FSCelebrate({ kind: 'record', title: 'New record!', banner: true, quiet: true }); }
    if (P.done && !doneSeen) {
      doneSeen = true;
      const m = Math.floor(E.earnedMetres), pts = num(E.timed ? 'fs-trick-best' : 'fs-rush-best');
      const far = E.timed && m > startBest && startBest > 0, trick = pts > startTrick && startTrick > 0;
      if (far || trick) setTimeout(() => P.done && FSCelebrate({ kind: 'record', title: 'New record!', quiet: true, sub: far && trick ? `${m} m and ${pts.toLocaleString()} points` : far ? `You went ${m} m!` : `${pts.toLocaleString()} points!` }), 1250);
    }
  }
  if (/build\.html/.test(location.pathname) || document.getElementById('doneSheet')) setInterval(watchBuild, 200);
})();
