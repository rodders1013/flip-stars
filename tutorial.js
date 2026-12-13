/* menus thread: kid tutorial. Short, skippable, with practice taps.
   Separate from play (Chris): opened only from Options > How to play (the home Learn tile became Endless, 18:2x), never before a game. Talks to the shell only through window.__shell. */
(() => {
const SH = window.__shell;
if (!SH) return;
const { $, store } = SH;
const done = store.get('tut', {});
const young = age => !age || age === 'sw2' || /^l[1-6]$/.test(age);
const key = (app, age) => app + (young(age) ? '-y' : '-o');

/* step kinds: tap (any tap), beat (tap when the ring is gold), hold (hold, let go in the green), drag (keep the dot in the middle), pick (choose a card) */
const S_SALUTE = { k: 'tap', t: 'Say hello!', s: 'Tap the big blue button to salute the judges.' };
const S_BEAT = (what) => ({ k: 'beat', t: 'Tap when the ring closes', s: `A ring shrinks onto the blue button. Tap when it closes and turns gold to ${what}.` });
const S_BAL = { k: 'drag', t: 'Stay steady', s: 'On a hold, keep your finger on the button and slide it left or right to keep the dot in the middle.' };
const S_PICK = (what, cards) => ({ k: 'pick', t: 'Pick your move', s: `Choose a card to pick your ${what}. More stars score more!`, cards });
const S_LAND = (first) => ({ k: 'hold', t: 'Hold, then let go', s: `${first}Keep your finger down to tuck tight. Let go in the green to open out and land.` });
const FLIPS = [['Back tuck', 1], ['Back pike', 2], ['Full twist', 3]], VAULTS = [['Handspring', 1], ['Handspring full', 2], ['Front tuck', 3]], ROUTINES = [['Easy routine', 1], ['Medium routine', 2], ['Hard routine', 3]];
const STEPS = {
  'floor-y': [S_SALUTE, S_BEAT('punch into each move'), S_BAL],
  'floor-o': [S_PICK('next flip', FLIPS), { ...S_BEAT('punch off the floor'), s: 'Hold the button to run. A ring shrinks onto it: tap when it closes and turns gold to punch off the floor.' }, S_LAND('After the punch, '), S_BAL],
  'vault-y': [{ ...S_BEAT('hit the board, then the table'), s: 'Hold the button to sprint. Then tap when each ring closes and turns gold: first the BOARD, then the TABLE.' }],
  'vault-o': [S_PICK('vault', VAULTS), { ...S_BEAT('hit the board, then the table'), s: 'Hold the button to sprint. Then tap when each ring closes and turns gold: first the BOARD, then the TABLE.' }, S_LAND('In the air, ')],
  'pommel-y': [S_PICK('routine', ROUTINES), { ...S_BEAT('kick'), s: 'Tap to start. Every circle has a KICK ring: tap when it closes and turns gold to keep your legs swinging round.' }],
};
STEPS['pommel-o'] = STEPS['pommel-y'];
for (const a of ['rings', 'pbars', 'highbar']) STEPS[a + '-y'] = STEPS[a + '-o'] = [S_PICK('routine', ROUTINES), { ...S_BEAT('kick'), s: 'Tap to jump up. On every swing a KICK ring shrinks onto the button: tap when it closes and turns gold.' }, S_BAL, S_LAND('For the dismount, ')];

const css = document.createElement('div');
css.id = 'tut'; css.hidden = true;
css.innerHTML = `<div class="tcard">
  <div class="thead"><span id="tutApp"></span><span id="tutDots"></span><button class="btn tskip" id="tutSkip">Skip</button></div>
  <div class="tbody"><div class="ttext"><h3 id="tutT"></h3><p id="tutS"></p><p class="tfb" id="tutFb" aria-live="polite"></p></div><div class="tplay" id="tutPlay"></div></div>
  <div class="tfoot"><button class="go" id="tutNext">Next</button></div></div>`;
document.body.append(css);

let steps = [], i = 0, onEnd = null, cleanup = null, appK = 'floor';
function render() {
  cleanup?.(); cleanup = null;
  const st = steps[i];
  $('#tutApp').innerHTML = SH.appSvg(appK) + `<b>${SH.APP[appK].n}</b>`;
  $('#tutDots').innerHTML = steps.map((_, j) => `<i class="${j === i ? 'on' : j < i ? 'ok' : ''}"></i>`).join('');
  $('#tutT').textContent = st.t; $('#tutS').textContent = st.s; $('#tutFb').textContent = '';
  $('#tutNext').textContent = i === steps.length - 1 ? (onEnd ? "Let's go!" : 'Done') : 'Next';
  $('#tutNext').classList.remove('glow');
  cleanup = (WIDGET[st.k] || WIDGET.tap)($('#tutPlay'));
}
const win = (msg) => { $('#tutFb').textContent = msg; $('#tutFb').className = 'tfb good'; $('#tutNext').classList.add('glow'); try { window.GymSound?.play('ui.select'); } catch {} };
const miss = (msg) => { $('#tutFb').textContent = msg; $('#tutFb').className = 'tfb'; };
const PAD = (label) => `<button class="tpad" id="tpad"><span>${label}</span></button>`;

const WIDGET = {
  tap(el) { el.innerHTML = PAD('TAP'); $('#tpad').onpointerdown = e => { e.preventDefault(); win('Great! The judges wave back.'); }; },
  beat(el) {
    el.innerHTML = `<div class="tring" id="tring"></div>` + PAD('TAP');
    const P = 1700; let t0 = performance.now(), raf, hits = 0;
    const loop = now => { const f = ((now - t0) % P) / P; const r = $('#tring'); if (!r) return; r.style.transform = `scale(${2.2 - 1.2 * f})`; r.classList.toggle('hot', f > 0.78 && f < 0.98); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    $('#tpad').onpointerdown = e => { e.preventDefault(); const f = ((performance.now() - t0) % P) / P;
      if (f > 0.74 && f < 1) { hits++; win(hits > 1 ? `Perfect again! ${hits} in a row` : 'Perfect timing!'); } else { hits = 0; miss(f < 0.74 ? 'Too early. Wait for gold!' : 'A bit late. Try again!'); } };
    return () => cancelAnimationFrame(raf);
  },
  hold(el) {
    el.innerHTML = `<div class="tbar"><i class="zone"></i><i class="fill" id="tfill"></i></div>` + PAD('HOLD');
    let t = 0, raf, holding = false;
    const loop = () => { if (holding) { t = Math.min(1.05, t + 0.012); $('#tfill').style.width = Math.min(100, t * 100) + '%'; if (t >= 1.05) { holding = false; miss('Too long! Let go in the green.'); } } raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    const pad = $('#tpad');
    pad.onpointerdown = e => { e.preventDefault(); pad.setPointerCapture?.(e.pointerId); holding = true; t = 0; $('#tutFb').textContent = 'Tucking…'; };
    pad.onpointerup = pad.onpointercancel = () => { if (!holding) return; holding = false;
      if (t >= 0.6 && t <= 0.85) win('Stuck the landing!'); else miss(t < 0.6 ? 'Let go a little later.' : 'Let go a little sooner.'); };
    return () => cancelAnimationFrame(raf);
  },
  drag(el) {
    el.innerHTML = `<div class="tbal"><i class="mid"></i><i class="dot" id="tdot"></i></div>` + PAD('HOLD &amp; SLIDE');
    let x = 0, v = 0, finger = 0, down = false, sx = 0, ok = 0, raf, last = performance.now(), wonIt = false;
    const loop = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now;
      v += (Math.sin(now / 520) * 1.6 + x * 1.2) * dt; v += finger * -3.2 * dt; v *= 0.96; x = Math.max(-1, Math.min(1, x + v * dt * 2));
      const d = $('#tdot'); if (!d) return; d.style.left = (50 + x * 45) + '%';
      if (down && Math.abs(x) < 0.3) { ok += dt; if (ok > 2 && !wonIt) { wonIt = true; win('Rock steady!'); } } else ok = Math.max(0, ok - dt);
      raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    const pad = $('#tpad');
    pad.onpointerdown = e => { e.preventDefault(); pad.setPointerCapture?.(e.pointerId); down = true; sx = e.clientX; finger = 0; if (!wonIt) $('#tutFb').textContent = 'Keep the dot in the middle…'; };
    pad.onpointermove = e => { if (down) finger = Math.max(-1, Math.min(1, (e.clientX - sx) / 70)); };
    pad.onpointerup = pad.onpointercancel = () => { down = false; finger = 0; };
    return () => cancelAnimationFrame(raf);
  },
  pick(el) {
    el.innerHTML = `<div class="tpicks">${(steps[i].cards || FLIPS).map(([n, d]) => `<button class="tpick" data-n="${n}"><b>${n}</b><span>${'★'.repeat(d)}</span></button>`).join('')}</div>`;
    el.querySelectorAll('.tpick').forEach(b => b.onclick = () => { el.querySelectorAll('.tpick').forEach(x => x.classList.toggle('sel', x === b)); win(`Nice pick: ${b.dataset.n}!`); });
  },
};

function close(finished) {
  cleanup?.(); cleanup = null; css.hidden = true;
  done[key(appK, curAge)] = true; store.set('tut', done);
  const cb = onEnd; onEnd = null;
  if (cb) cb(finished);
}
let curAge = '';
$('#tutNext').onclick = () => { if (i < steps.length - 1) { i++; render(); } else close(true); };
$('#tutSkip').onclick = () => close(false);

/* public: show(app, age, then) */
const TUT = window.__tut = {
  need: (app, age) => !done[key(app, age)],
  show(app, age, then) {
    appK = app; curAge = age; steps = STEPS[key(app, age)] || STEPS['floor-y']; i = 0; onEnd = then || null;
    css.hidden = false; render(); $('#tutNext').focus();
  },
};

/* Options: How to play, pick an apparatus */
const grp = document.querySelector('#options .grp:has(#tgFull)') || document.querySelector('#options .grp');
if (grp) {
  const b = document.createElement('button'); b.className = 'btn'; b.id = 'howBtn'; b.textContent = 'How to play'; grp.append(b);
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'howSheet';
  sh.innerHTML = `<div><h3>How to play</h3><span class="lbl">Pick one to learn its buttons</span><div class="howApps">${Object.keys(SH.APP).map(k => `<button class="opt" data-a="${k}">${SH.appSvg(k)}${SH.APP[k].n}</button>`).join('')}</div><button class="btn" data-close>Close</button></div>`;
  document.body.append(sh);
  sh.addEventListener('click', e => { if (e.target === sh) sh.classList.remove('on'); });
  sh.querySelector('[data-close]').onclick = () => sh.classList.remove('on');
  sh.querySelectorAll('[data-a]').forEach(x => x.onclick = () => { sh.classList.remove('on'); TUT.show(x.dataset.a, levelAge(), null); });
  b.onclick = () => sh.classList.add('on');
  const lt = document.getElementById('learnTile'); if (lt) lt.onclick = () => sh.classList.add('on');
}
function levelAge() { return SH.S.level; }
})();
