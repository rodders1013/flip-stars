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

/* controls thread: Free Play tricks lessons (swipe/circle, tuck/pike/layout, balloons, Crazy button, left-handed). A few seconds each. */
const TRICKS = [
  { k: 'swipe', t: 'Swipe and draw', s: 'In Free Play, swipe up to jump. Draw a circle to flip. Two circles = a double!' },
  { k: 'air', t: 'Shapes in the air', s: 'While he flips: hold your finger down to tuck, slide up to pike, let go to stretch into a layout.' },
  { k: 'balloon', t: 'Pop a balloon', s: 'Or pick Balloons: tap one and he does that trick. Gold ones are the coolest!' },
  { k: 'crazy', t: 'The Crazy button', s: 'In Crazy mode, clean moves fill the ⚡. When it glows, tap it for a crazy trick!' },
  { k: 'lefty', t: 'Left-handed?', s: 'Turn this on to put the big button on the left. It is in Options too.' },
];
STEPS['tricks-y'] = STEPS['tricks-o'] = TRICKS;
const FIG = {
  layout: '<circle cx="50" cy="18" r="8"/><path d="M50 28V62M50 62L47 94M50 62L53 94M50 34L28 8M50 34L72 8"/>',
  pike: '<circle cx="26" cy="44" r="9"/><path d="M34 50L58 66M58 66L84 30M58 66L90 36M40 54L76 34"/>',
  tuck: '<circle cx="34" cy="30" r="9"/><path d="M42 40L56 66M56 66L72 40L80 64M44 44L70 52"/>',
};
const figSvg = (sh, cls = '') => `<svg class="tfig ${cls}" viewBox="0 0 100 100" aria-hidden="true"><g>${FIG[sh]}</g></svg>`;
const TAPP = { n: 'Tricks', svg: '<span class="tstar">⭐</span>' };
/* end controls thread */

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
  $('#tutApp').innerHTML = appK === 'tricks' ? TAPP.svg + `<b>${TAPP.n}</b>` : SH.appSvg(appK) + `<b>${SH.APP[appK].n}</b>`; /* controls thread: tricks header */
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

  /* controls thread: Free Play tricks widgets */
  swipe(el) {
    el.innerHTML = `<div class="tzone" id="tzone">${figSvg('layout')}<span class="tchip" id="tchip">Swipe ⬆ or draw ⟳ here</span></div>`;
    const z = $('#tzone'), fig = z.querySelector('.tfig'); let pts = null, turn = 0, fired = '', jumped = false, flipped = false;
    const play = (cls, name) => { fig.classList.remove('jump', 'spin', 'spin2'); void fig.getBoundingClientRect(); fig.classList.add(cls); $('#tchip').textContent = name; $('#tchip').classList.add('on'); };
    z.onpointerdown = e => { e.preventDefault(); z.setPointerCapture?.(e.pointerId); pts = [[e.clientX, e.clientY]]; turn = 0; fired = ''; };
    z.onpointermove = e => { if (!pts) return; const p = [e.clientX, e.clientY], q = pts[pts.length - 1];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 8) return; pts.push(p);
      if (pts.length > 2) { const a = pts[pts.length - 3], b = pts[pts.length - 2]; let d = Math.atan2(p[1] - b[1], p[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); d = (d + 3 * Math.PI) % (2 * Math.PI) - Math.PI; turn += d; }
      const o = pts[0], dy = o[1] - p[1];
      if (Math.abs(turn) > 8.5 && fired !== 'double') { fired = 'double'; flipped = true; play('spin2', '🔄🔄 Double back!'); }
      else if (Math.abs(turn) > 2.6 && !fired) { fired = 'flip'; flipped = true; play('spin', '🔄 Back flip!'); }
      else if (!fired && dy > 70 && Math.abs(turn) < 0.5 && Math.abs(p[0] - o[0]) < dy * 0.6) { fired = 'jump'; jumped = true; play('jump', '⬆ Jump!'); }
      if (fired && fired !== 'jump') win(fired === 'double' ? 'Double back! Two circles = two flips.' : jumped ? 'Jump and flip: you have got it!' : 'Flip! Now try a swipe up, or two circles.');
      else if (fired === 'jump') { if (flipped) win('Jump and flip: you have got it!'); else miss('Jump! Now draw a circle to flip.'); } };
    z.onpointerup = z.onpointercancel = () => { pts = null; };
  },
  air(el) {
    el.innerHTML = `<div class="tzone" id="tzone">${figSvg('layout', 'turn')}<span class="tchip" id="tchip">Press and hold here</span><div class="tshapes"><i data-s="tuck">Tuck</i><i data-s="pike">Pike</i><i data-s="layout">Layout</i></div></div>`;
    const z = $('#tzone'), seen = {}; let sy = null, cur = 'layout';
    const set = sh => { if (sh === cur) return; cur = sh; z.querySelector('.tfig g').innerHTML = FIG[sh]; $('#tchip').textContent = { tuck: '✊ Tuck!', pike: '⬆ Pike!', layout: '✋ Layout!' }[sh]; $('#tchip').classList.add('on');
      seen[sh] = true; z.querySelector(`[data-s="${sh}"]`).classList.add('ok');
      if (seen.tuck && seen.pike && seen.layout) win('Tuck, pike, layout: all three!');
      else miss(sh === 'tuck' ? 'Tucked! Now slide up to pike.' : sh === 'pike' ? 'Pike! Now let go for a layout.' : seen.pike ? 'Layout!' : 'Layout! Hold again, then slide up to pike.'); };
    z.onpointerdown = e => { e.preventDefault(); z.setPointerCapture?.(e.pointerId); sy = e.clientY; set('tuck'); };
    z.onpointermove = e => { if (sy === null) return; const dy = sy - e.clientY; if (dy > 40) set('pike'); else if (dy < -40) set('tuck'); };
    z.onpointerup = z.onpointercancel = () => { if (sy === null) return; sy = null; set('layout'); };
  },
  balloon(el) {
    el.innerHTML = `<div class="tzone tsky" id="tzone">${figSvg('layout')}<span class="tchip" id="tchip">Tap a balloon!</span></div>`;
    const z = $('#tzone'), fig = z.querySelector('.tfig'), COL = ['#ff8a3d', '#3d9bff', '#ffd23f'];
    const WAVES = [[['Star jump', 0], ['Back tuck', 1], ['Double back', 2]], [['Cartwheel', 0], ['Front pike', 1], ['Full-in', 2]]];
    let w = 0, tm, pops = 0;
    const wave = () => { z.querySelectorAll('.tbln').forEach(b => b.remove());
      const set = WAVES[w++ % WAVES.length].slice().sort(() => Math.random() - 0.5);
      set.forEach(([n, t], j) => { const b = document.createElement('button'); b.className = 'tbln' + (t === 2 ? ' gold' : ''); b.style.left = (18 + j * 32) + '%'; b.style.setProperty('--c', COL[t]); b.style.animationDelay = (j * 0.25) + 's';
        b.innerHTML = `<b>${n}</b>`; b.onpointerdown = e => { e.preventDefault(); pops++;
          z.querySelectorAll('.tbln').forEach(x => x.classList.add(x === b ? 'pop' : 'gone'));
          fig.classList.remove('spin', 'spin2', 'jump'); void fig.getBoundingClientRect(); fig.classList.add(t === 2 ? 'spin2' : t === 1 ? 'spin' : 'jump');
          $('#tchip').textContent = (t === 2 ? '🥇 ' : '🎈 ') + n + '!'; $('#tchip').classList.add('on');
          win(t === 2 ? 'Gold balloon: big points!' : 'Pop! Gold balloons are worth the most.');
          clearTimeout(tm); tm = setTimeout(wave, 1300); };
        z.append(b); });
      clearTimeout(tm); tm = setTimeout(wave, 5200); };
    wave();
    return () => clearTimeout(tm);
  },
  crazy(el) {
    el.innerHTML = `<div class="tzone tneon" id="tzone">${figSvg('layout')}<span class="tchip" id="tchip">Clean moves fill it…</span><button class="tcz" id="tcz" style="--m:0"><i>⚡</i><b>CRAZY</b></button></div>`;
    const z = $('#tzone'), fig = z.querySelector('.tfig'), btn = $('#tcz'); let m = 0, tm, used = false;
    const NAMES = ['Rocket Salto!', 'Tornado Twister!', 'Comet Triple!', 'Moon Bounce!'];
    const fill = () => { if (m >= 4) return; m++; btn.style.setProperty('--m', m * 25); fig.classList.remove('jump'); void fig.getBoundingClientRect(); fig.classList.add('jump');
      $('#tchip').textContent = m < 4 ? `Clean landing! ⚡ ${m}/4` : '⚡ CRAZY READY! Tap it!'; $('#tchip').classList.add('on');
      if (m >= 4) btn.classList.add('full'); else tm = setTimeout(fill, 650); };
    tm = setTimeout(fill, 500);
    btn.onpointerdown = e => { e.preventDefault();
      if (m < 4) { miss('Not yet! Wait for it to glow.'); return; }
      fig.classList.remove('jump', 'spin2', 'rocket'); void fig.getBoundingClientRect(); fig.classList.add('rocket');
      $('#tchip').textContent = '⚡ ' + NAMES[(used ? 1 + Math.floor(Math.random() * 3) : 0)]; used = true;
      m = 0; btn.classList.remove('full'); btn.style.setProperty('--m', 0); win('Crazy trick! Only in Crazy mode.');
      clearTimeout(tm); tm = setTimeout(fill, 1400); };
    return () => clearTimeout(tm);
  },
  lefty(el) {
    const on = () => !!SH.S.lefty;
    el.innerHTML = `<div class="tphone" id="tphone"><i class="tpb"></i><i class="tph">HOLD</i></div><button class="tg tleft" role="switch" id="tleft">Left-handed<span class="sw2"></span></button>`;
    const draw = () => { $('#tleft').setAttribute('aria-checked', on()); $('#tphone').classList.toggle('lefty', on()); };
    draw();
    $('#tleft').onclick = () => { SH.S.lefty = !on(); try { SH.saveS(); } catch {} draw(); const o = document.getElementById('tgLefty'); if (o) o.setAttribute('aria-checked', on());
      win(on() ? 'Big button on the left now.' : 'Big button back on the right.'); };
  },
  /* end controls thread */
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
  sh.innerHTML = `<div><h3>How to play</h3><span class="lbl">Pick one to learn its buttons</span><div class="howApps"><button class="opt howTricks" data-a="tricks"><span class="tstar">⭐</span>Free Play tricks</button>${Object.keys(SH.APP).map(k => `<button class="opt" data-a="${k}">${SH.appSvg(k)}${SH.APP[k].n}</button>`).join('')}</div><button class="btn" data-close>Close</button></div>`;
  document.body.append(sh);
  sh.addEventListener('click', e => { if (e.target === sh) sh.classList.remove('on'); });
  sh.querySelector('[data-close]').onclick = () => sh.classList.remove('on');
  sh.querySelectorAll('[data-a]').forEach(x => x.onclick = () => { sh.classList.remove('on'); TUT.show(x.dataset.a, levelAge(), null); });
  b.onclick = () => sh.classList.add('on');
  const lt = document.getElementById('learnTile'); if (lt) lt.onclick = () => sh.classList.add('on');
}
function levelAge() { return SH.S.level; }
})();
