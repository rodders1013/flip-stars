/* menus thread: Lab (sandbox physics) for Fun and Crazy modes. Never used in Real or Career.
   Values are multipliers, 1 = normal. Sent to the game as cfg.sandbox. Talks to the shell via window.__shell. */
(() => {
const SH = window.__shell;
if (!SH) return;
const { $, store } = SH;
const KNOBS = [
  { k: 'gravity', n: 'Gravity', min: 0.2, max: 2, lo: 'Floaty', hi: 'Heavy' },
  { k: 'air', n: 'Jump power', min: 0.5, max: 3, lo: 'Small', hi: 'Huge' },
  { k: 'spin', n: 'Spin speed', min: 0.5, max: 3, lo: 'Slow', hi: 'Fast' },
  { k: 'bounce', n: 'Bounce', min: 0, max: 3, lo: 'None', hi: 'Boing' },
  { k: 'size', n: 'Body size', min: 0.6, max: 1.6, lo: 'Tiny', hi: 'Giant' },
  { k: 'slowmo', n: 'Game speed', min: 0.25, max: 1, lo: 'Slow-mo', hi: 'Normal' },
];
const NORMAL = Object.fromEntries(KNOBS.map(x => [x.k, 1]));
const PRESETS = [
  ['Normal', {}], ['Moon', { gravity: 0.3, air: 1.6 }], ['Bouncy', { bounce: 2.5 }],
  ['Spinny', { spin: 2.5, air: 1.4 }], ['Slow-mo', { slowmo: 0.4 }], ['Giant', { size: 1.5 }],
];
let V = Object.assign({}, NORMAL, store.get('lab', {}));
const save = () => store.set('lab', V);
const isOn = () => KNOBS.some(x => Math.abs(V[x.k] - 1) > 0.01);

const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'labSheet';
sh.innerHTML = `<div class="lab"><h3>Lab</h3><span class="lbl">Try new physics. Scores stay off the board.</span><button class="btn" id="labTricks">Crazy tricks off</button>
  <div class="labPre">${PRESETS.map(([n], i) => `<button class="opt" data-p="${i}">${n}</button>`).join('')}</div>
  <button class="btn labMore" id="labMore">More controls</button>
  <div class="labKnobs">${KNOBS.map(x => `<label class="knob"><span class="kn">${x.n}<b id="lv-${x.k}"></b></span>
    <span class="kr"><small>${x.lo}</small><input type="range" id="lab-${x.k}" min="${x.min}" max="${x.max}" step="0.05"><small>${x.hi}</small></span></label>`).join('')}</div>
  <div class="row labFoot"><button class="btn" id="labReset">Back to normal</button><button class="go" id="labDone">Done</button></div></div>`;
document.body.append(sh);
sh.addEventListener('click', e => { if (e.target === sh) close(); });

$('#labTricks').onclick = () => {
  SH.S.mode = SH.S.mode === 'crazy' ? 'fun' : 'crazy';
  paint();
};
function paint() {
  $('#labTricks').textContent = 'Crazy tricks ' + (SH.S.mode === 'crazy' ? 'on' : 'off');
  $('#labTricks').setAttribute('aria-pressed', SH.S.mode === 'crazy');
  for (const x of KNOBS) { const i = $('#lab-' + x.k); i.value = V[x.k]; $('#lv-' + x.k).textContent = '×' + (+V[x.k]).toFixed(V[x.k] < 1 ? 2 : 1); }
  sh.querySelectorAll('[data-p]').forEach(b => { const p = { ...NORMAL, ...PRESETS[+b.dataset.p][1] }; b.classList.toggle('sel', KNOBS.every(x => Math.abs(p[x.k] - V[x.k]) < 0.01)); });
  const lb = $('#labBtn'); if (lb) { lb.classList.toggle('on', isOn()); lb.querySelector('span').textContent = isOn() ? 'Lab on' : 'Lab'; }
}
for (const x of KNOBS) $('#lab-' + x.k).addEventListener('input', e => { V[x.k] = +e.target.value; save(); paint(); });
sh.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { V = { ...NORMAL, ...PRESETS[+b.dataset.p][1] }; save(); paint(); });
$('#labReset').onclick = () => { SH.S.mode='fun'; V = { ...NORMAL }; save(); paint(); };
function close() { sh.classList.remove('on'); }
$('#labDone').onclick = close;
$('#labMore').onclick = () => sh.classList.toggle('more'); /* phones: sliders folded away (QA #7) */

window.__lab = {
  ready: true, /* the game applies cfg.sandbox (floor.html 14:44) */
  open() { paint(); sh.classList.add('on'); },
  active: () => isOn(),
  values: () => ({ ...V }),
  paint,
};
paint();
})();
