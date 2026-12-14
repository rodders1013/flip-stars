// Optional practice tutorial in Settings.
(() => {
const SH = window.__shell;
if (!SH) return;
const { $, store } = SH;
const done = store.get('tut', {});
/* step kinds: tap (any tap), beat (tap when the ring is gold), hold (hold, let go in the green), drag (keep the dot in the middle), pick (choose a card) */
const S_SALUTE = { k: 'tap', t: 'Say hello!', s: 'Tap to salute the judges.' };
const S_BEAT = (what) => ({ k: 'beat', t: 'Tap when the ring closes', s: `Tap on green to ${what}.` });
const S_BAL = { k: 'drag', t: 'Stay steady', s: 'Hold and slide left or right. Keep the dot in the middle.' };
const S_PICK = (what, cards) => ({ k: 'pick', t: 'Pick your move', s: `Pick your ${what}. More stars, more points!`, cards });
const S_LAND = { k: 'hold', t: 'Stick the landing', s: 'Hold to tuck. Let go on OPEN.' };
const FLIPS = [['Back tuck', 1], ['Back pike', 2], ['Full twist', 3]], VAULTS = [['Handspring', 1], ['Handspring full', 2], ['Front tuck', 3]], ROUTINES = [['Easy routine', 1], ['Medium routine', 2], ['Hard routine', 3]];
// Routines use one guide per apparatus. Career handles its own progression.
const STEPS = {
  floor: [S_SALUTE, S_PICK('next flip', FLIPS), { ...S_BEAT('punch'), s: 'Hold to run. Tap on green to spring off the floor.' }, S_LAND, S_BAL],
  vault: [S_PICK('vault', VAULTS), { ...S_BEAT('jump'), s: 'Hold to sprint. Tap on green at the board, then again at the table.' }, S_LAND],
  pommel: [S_PICK('routine', ROUTINES), { k:'motion',t:'Keep circling',s:'Circle the movement stick. On Easy or Normal, holding a side helps too.' }],
};
for (const a of ['rings', 'pbars', 'highbar']) STEPS[a] = [S_PICK('routine', ROUTINES), { k:'motion',t:'Build your swing',s:'Rock the stick with the glow. On Easy or Normal, hold a side for help.' }, S_BAL, S_LAND];

/* controls thread: Free Play tricks lessons (swipe/circle, tuck/pike/layout, balloons, Crazy button, left-handed). A few seconds each. */
const TRICKS = [
  { k: 'swipe', t: 'Swipe and draw', s: 'With Gestures on, swipe up to jump. Draw a circle to flip.' },
  { k: 'air', t: 'Shapes in the air', s: 'With Gestures on, hold to tuck. Slide up to pike. Let go for a layout.' },
  { k: 'balloon', t: 'Pop a balloon', s: 'With Balloons on, tap a trick. Go for gold!' },
  { k: 'crazy', t: 'The Crazy button', s: 'In Crazy mode, clean moves fill the meter. When it glows, tap it for a crazy trick!' },
  { k: 'lefty', t: 'Left-handed?', s: 'Move the action buttons to the left. Switch sides in Controls.' },
];
STEPS.tricks = TRICKS;
const FIG = {
  layout: '<circle cx="50" cy="18" r="8"/><path d="M50 28V62M50 62L47 94M50 62L53 94M50 34L28 8M50 34L72 8"/>',
  pike: '<circle cx="26" cy="44" r="9"/><path d="M34 50L58 66M58 66L84 30M58 66L90 36M40 54L76 34"/>',
  tuck: '<circle cx="34" cy="30" r="9"/><path d="M42 40L56 66M56 66L72 40L80 64M44 44L70 52"/>',
};
const figSvg = (sh, cls = '') => `<svg class="tfig ${cls}" viewBox="0 0 100 100" aria-hidden="true"><g>${FIG[sh]}</g></svg>`;
const TAPP = { n: 'Tricks', svg: `<span class="tstar">${window.icon('star',30)}</span>` };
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
  let st = steps[i];
  if(st.k==='motion' && window.GamePadUI?.prefs().mode==='gestures')
    st={...S_BEAT('swing'),s:appK==='pommel'?'Tap on green to spin.':'Tap on green to swing higher.'};
  if(st.k==='beat' && appK==='floor' && window.GamePadUI?.prefs().mode==='buttons')
    st={...st,s:'Push the stick along the runway. Tap on green to spring up.'};
  if(st.k==='beat' && appK==='vault' && window.GamePadUI?.prefs().mode!=='gestures')
    st={...st,s:'Push the stick right to sprint. Tap Board, then hold Table.'};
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
  motion(el) {
    const circle=appK==='pommel', directions=circle?['right','down','left','up']:['right','left','right'];
    el.innerHTML='<div class="tMotion" role="group" aria-label="Movement stick">'+
      ['left','up','right','down'].map((dir,j)=>'<button aria-label="'+dir+'" data-side="'+dir+'" style="--turn:'+((j-2)*90)+'deg">'+window.icon('next',28)+'</button>').join('')+'</div>';
    const stick=el.firstChild, buttons=Array.from(stick.children);
    let step=0, pointer;
    const mark=()=>buttons.forEach(b=>b.classList.toggle('lit',b.dataset.side===directions[step]));
    const push=side=>{
      if(side!==directions[step])return;
      step++;
      mark();
      if(step===directions.length)win(circle?'Keep circling. Each turn counts!':
        appK==='highbar'?'A full turn is a giant! Hold down to reverse.':'Your swing counts. Try a trick on the wheel.');
      else miss('Keep going · '+step+' / '+directions.length);
    };
    mark();
    buttons.forEach(b=>b.onclick=e=>{if(e.detail===0)push(b.dataset.side)});
    const slide=e=>{
      if(pointer!==e.pointerId)return;
      const r=stick.getBoundingClientRect(), x=e.clientX-r.left-r.width/2, y=e.clientY-r.top-r.height/2;
      if(Math.hypot(x,y)<r.width*.15)return;
      push(Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up');
    };
    stick.onpointerdown=e=>{
      e.preventDefault();
      pointer=e.pointerId;
      stick.setPointerCapture(pointer);
      slide(e);
    };
    stick.onpointermove=slide;
    stick.onpointercancel=stick.onpointerup=()=>{pointer=null};
  },
  beat(el) {
    el.innerHTML = `<div class="tring" id="tring"></div>` + PAD('TAP');
    const P = 1700; let t0 = performance.now(), raf, hits = 0;
    const loop = now => { const f = ((now - t0) % P) / P; const r = $('#tring'); if (!r) return; r.style.transform = `scale(${2.2 - 1.2 * f})`; r.classList.toggle('hot', f > 0.74); const text=$('#tpad span'),label=f>0.74?'NOW':'TAP'; if(text && text.textContent!==label)text.textContent=label; raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    $('#tpad').onpointerdown = e => { e.preventDefault(); const f = ((performance.now() - t0) % P) / P;
      if (f > 0.74 && f < 1) { hits++; win(hits > 1 ? `Perfect again! ${hits} in a row` : 'Perfect timing!'); } else { hits = 0; miss(f < 0.74 ? 'Too early. Wait for green!' : 'A bit late. Try again!'); } };
    return () => cancelAnimationFrame(raf);
  },
  hold(el) {
    el.innerHTML = `<div class="tbar"><i class="zone"></i><i class="fill" id="tfill"></i></div>` + PAD('HOLD');
    let t = 0, raf, holding = false, started;
    const text = el.querySelector('#tpad span');
    const loop = now => {
      if (holding) {
        // Keep the green release window just as long on a 120 Hz screen.
        t = Math.max(0, Math.min(1.05, (now - started) / 1800));
        $('#tfill').style.width = Math.min(100, t * 100) + '%';
        const cue = t >= 0.6 && t <= 0.85 ? 'OPEN' : 'HOLD';
        if (text.textContent !== cue) text.textContent = cue;
        if (t >= 1.05) { holding = false; miss('Too late! Let go on OPEN.'); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const pad = $('#tpad');
    pad.onpointerdown = e => { e.preventDefault(); pad.setPointerCapture?.(e.pointerId); holding = true; started = performance.now(); t = 0; $('#tutFb').textContent = 'Tucking…'; };
    pad.onpointerup = pad.onpointercancel = () => { if (!holding) return; holding = false; text.textContent = 'HOLD';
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
    el.innerHTML = `<div class="tpicks">${(steps[i].cards || FLIPS).map(([n, d]) => `<button class="tpick" data-n="${n}"><b>${n}</b><span>${window.icon('star',15).repeat(d)}</span></button>`).join('')}</div>`;
    el.querySelectorAll('.tpick').forEach(b => b.onclick = () => { el.querySelectorAll('.tpick').forEach(x => x.classList.toggle('sel', x === b)); win(`Nice pick: ${b.dataset.n}!`); });
  },

  /* controls thread: Free Play tricks widgets */
  swipe(el) {
    el.innerHTML = `<div class="tzone" id="tzone">${figSvg('layout')}<span class="tchip" id="tchip">Swipe up or draw a circle</span></div>`;
    const z = $('#tzone'), fig = z.querySelector('.tfig'); let pts = null, turn = 0, fired = '', jumped = false, flipped = false;
    const play = (cls, name) => { fig.classList.remove('jump', 'spin', 'spin2'); void fig.getBoundingClientRect(); fig.classList.add(cls); $('#tchip').textContent = name; $('#tchip').classList.add('on'); };
    z.onpointerdown = e => { e.preventDefault(); z.setPointerCapture?.(e.pointerId); pts = [[e.clientX, e.clientY]]; turn = 0; fired = ''; };
    z.onpointermove = e => { if (!pts) return; const p = [e.clientX, e.clientY], q = pts[pts.length - 1];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 8) return; pts.push(p);
      if (pts.length > 2) { const a = pts[pts.length - 3], b = pts[pts.length - 2]; let d = Math.atan2(p[1] - b[1], p[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); d = (d + 3 * Math.PI) % (2 * Math.PI) - Math.PI; turn += d; }
      const o = pts[0], dy = o[1] - p[1];
      if (Math.abs(turn) > 8.5 && fired !== 'double') { fired = 'double'; flipped = true; play('spin2', 'Double back!'); }
      else if (Math.abs(turn) > 2.6 && !fired) { fired = 'flip'; flipped = true; play('spin', 'Back flip!'); }
      else if (!fired && dy > 70 && Math.abs(turn) < 0.5 && Math.abs(p[0] - o[0]) < dy * 0.6) { fired = 'jump'; jumped = true; play('jump', 'Jump!'); }
      if (fired && fired !== 'jump') win(fired === 'double' ? 'Double back! Two circles = two flips.' : jumped ? 'Jump and flip: you have got it!' : 'Flip! Now try a swipe up, or two circles.');
      else if (fired === 'jump') { if (flipped) win('Jump and flip: you have got it!'); else miss('Jump! Now draw a circle to flip.'); } };
    z.onpointerup = z.onpointercancel = () => { pts = null; };
  },
  air(el) {
    el.innerHTML = `<div class="tzone" id="tzone">${figSvg('layout', 'turn')}<span class="tchip" id="tchip">Press and hold here</span><div class="tshapes"><i data-s="tuck">Tuck</i><i data-s="pike">Pike</i><i data-s="layout">Layout</i></div></div>`;
    const z = $('#tzone'), seen = {}; let sy = null, cur = 'layout';
    const set = sh => { if (sh === cur) return; cur = sh; z.querySelector('.tfig g').innerHTML = FIG[sh]; $('#tchip').textContent = { tuck: 'Tuck!', pike: 'Pike!', layout: 'Layout!' }[sh]; $('#tchip').classList.add('on');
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
    let w = 0, tm;
    const wave = () => { z.querySelectorAll('.tbln').forEach(b => b.remove());
      const set = WAVES[w++ % WAVES.length].slice().sort(() => Math.random() - 0.5);
      set.forEach(([n, t], j) => { const b = document.createElement('button'); b.className = 'tbln' + (t === 2 ? ' gold' : ''); b.style.left = (18 + j * 32) + '%'; b.style.setProperty('--c', COL[t]); b.style.animationDelay = (j * 0.25) + 's';
        b.innerHTML = `<b>${n}</b>`; b.onpointerdown = e => { e.preventDefault();
          z.querySelectorAll('.tbln').forEach(x => x.classList.add(x === b ? 'pop' : 'gone'));
          fig.classList.remove('spin', 'spin2', 'jump'); void fig.getBoundingClientRect(); fig.classList.add(t === 2 ? 'spin2' : t === 1 ? 'spin' : 'jump');
          $('#tchip').textContent = (t === 2 ? 'Gold! ' : '') + n + '!'; $('#tchip').classList.add('on');
          win(t === 2 ? 'Gold balloon: big points!' : 'Pop! Gold balloons are worth the most.');
          clearTimeout(tm); tm = setTimeout(wave, 1300); };
        z.append(b); });
      clearTimeout(tm); tm = setTimeout(wave, 5200); };
    wave();
    return () => clearTimeout(tm);
  },
  crazy(el) {
    el.innerHTML = `<div class="tzone tneon" id="tzone">${figSvg('layout')}<span class="tchip" id="tchip">Clean moves fill it…</span><button class="tcz" id="tcz" style="--m:0"><i>${window.icon('power',30)}</i><b>CRAZY</b></button></div>`;
    const z = $('#tzone'), fig = z.querySelector('.tfig'), btn = $('#tcz'); let m = 0, tm, used = false;
    const NAMES = ['Rocket Salto!', 'Tornado Twister!', 'Comet Triple!', 'Moon Bounce!'];
    const fill = () => { if (m >= 4) return; m++; btn.style.setProperty('--m', m * 25); fig.classList.remove('jump'); void fig.getBoundingClientRect(); fig.classList.add('jump');
      $('#tchip').textContent = m < 4 ? `Clean landing! ${m}/4` : 'CRAZY READY! Tap it!'; $('#tchip').classList.add('on');
      if (m >= 4) btn.classList.add('full'); else tm = setTimeout(fill, 650); };
    tm = setTimeout(fill, 500);
    btn.onpointerdown = e => { e.preventDefault();
      if (m < 4) { miss('Not yet! Wait for it to glow.'); return; }
      fig.classList.remove('jump', 'spin2', 'rocket'); void fig.getBoundingClientRect(); fig.classList.add('rocket');
      $('#tchip').textContent = '' + NAMES[(used ? 1 + Math.floor(Math.random() * 3) : 0)]; used = true;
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
      win(on() ? 'Actions on the left.' : 'Actions on the right.'); };
  },
  /* end controls thread */
};

function close(finished) {
  cleanup?.(); cleanup = null; css.hidden = true;
  done[appK] = true; store.set('tut', done);
  const cb = onEnd; onEnd = null;
  if (cb) cb(finished);
}
$('#tutNext').onclick = () => { if (i < steps.length - 1) { i++; render(); } else close(true); };
$('#tutSkip').onclick = () => close(false);

// Either previous guide counts for returning players.
const TUT = window.__tut = {
  need: app => !(done[app] || done[app + '-y'] || done[app + '-o']),
  show(app, then) {
    appK = Object.hasOwn(STEPS, app) ? app : 'floor'; steps = STEPS[appK]; i = 0; onEnd = then || null;
    css.hidden = false; render(); $('#tutNext').focus();
  },
};

/* Options: How to play, pick an apparatus */
const grp = document.querySelector('#options .grp:has(#tgFull)') || document.querySelector('#options .grp');
if (grp) {
  const b = document.createElement('button'); b.className = 'btn'; b.id = 'howBtn'; b.textContent = 'How to play'; grp.append(b);
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'howSheet';
  sh.innerHTML = `<div><h3>How to play</h3><button id="tutFirst" class="opt" data-hub="first">${window.icon("play",28)}Play First flip</button><span class="lbl">More ways to practise</span><div class="howApps"><button class="opt howTricks" data-a="tricks"><span class="tstar">${window.icon('star',32)}</span>Swipes, Balloons &amp; more</button>${Object.keys(SH.APP).map(k => `<button class="opt" data-a="${k}">${SH.appSvg(k)}${SH.APP[k].n}</button>`).join('')}</div><button class="btn" data-close>Close</button></div>`;
  document.body.append(sh);
  sh.addEventListener('click', e => { if (e.target === sh) sh.classList.remove('on'); });
  sh.querySelector('#tutFirst').onclick = () => sh.classList.remove('on');
  sh.querySelector('[data-close]').onclick = () => sh.classList.remove('on');
  sh.querySelectorAll('[data-a]').forEach(x => x.onclick = () => { sh.classList.remove('on'); TUT.show(x.dataset.a); });
  b.onclick = () => sh.classList.add('on');
  const lt = document.getElementById('learnTile'); if (lt) lt.onclick = () => sh.classList.add('on');
}
})();
