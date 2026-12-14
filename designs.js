/* Leotard designs to unlock (gymnast look thread).
   Progress lives in localStorage "gymui-look" via the shell's store. Designs are painted by gymnast-view.js (setDesign).
   Shows in My gymnast > Leotard. A new design pops a toast on the results screen. */
(function () {
  const sh = window.__shell; if (!sh) return;
  const { S, store } = sh;
  const D = [
    ['classic', 'Classic', 0, ''], ['plain', 'Plain', 0, ''],
    ['sash', 'Sash', 1, 'Finish a routine'], ['stripes', 'Stripes', 2, 'Finish 5 routines'],
    ['star', 'Star', 3, 'Earn 4 stars total'], ['lightning', 'Lightning', 4, 'Do a Crazy run'],
    ['flames', 'Flames', 5, 'Earn 5 stars total'], ['gold', 'Gold', 6, 'Win gold in Career'],
    ['champion', 'Champion', 7, 'Earn all 18 stars'],
  ];
  const prog = () => {
    const p = Object.assign({ runs: 0, stars: 0, crazy: 0 }, store.get('look', {}));
    // credit from before this existed: any saved best counts as a finished routine
    const best = store.get('best', {}); const nb = Object.values(best).reduce((n, a) => n + Object.keys(a || {}).length, 0);
    if (p.runs < nb) p.runs = nb;
    if (Object.values(best).some(a => a && Object.keys(a).some(k => /crazy/.test(k)))) p.crazy = Math.max(p.crazy, 1);
    const car = store.get('career', null); p.gold = car && car.medals ? car.medals.g || 0 : 0;
    p.champ = Object.values(store.get('allAround', {})).some(c => Object.keys(sh.APP).every(k => c[k] === 3));
    return p;
  };
  const open = (rule, p) => rule === 0 || (rule === 7 && p.champ) || (rule === 1 && p.runs >= 1) || (rule === 2 && p.runs >= 5) || (rule === 3 && p.stars >= 4) || (rule === 4 && p.crazy >= 1) || (rule === 5 && p.stars >= 5) || (rule === 6 && p.gold >= 1);
  const unlocked = () => { const p = prog(); return D.filter(d => open(d[2], p)).map(d => d[0]); };
  if (S.design && !unlocked().includes(S.design)) S.design = 'classic';

  // count results as they come in from the game
  addEventListener('message', e => {
    const m = e.data; if (!m || m.type !== 'gym:result' || m.training || m.sandbox || m.lab || m.practiceOnly || m.invalid || !(m.final>0)) return;
    const before = unlocked(), p = Object.assign({ runs: 0, stars: 0, crazy: 0 }, store.get('look', {}));
    p.runs++;
    if (m.modeKey === 'crazy') p.crazy++;
    if (!m.free && !m.invalid) p.stars = (p.stars || 0) + sh.resStarsN(m);
    store.set('look', p);
    const fresh = unlocked().filter(id => !before.includes(id));
    if (fresh.length) setTimeout(() => { const d = D.find(x => x[0] === fresh[0]); sh.toast(`New leotard: ${d[1]}! Find it in My gymnast.`); }, 2200);
  });

  const css = document.createElement('style');
  css.textContent = `.sw .dz-grid{grid-column:1/-1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;width:100%}
.sw button.dz{aspect-ratio:auto;transform:none;box-shadow:0 4px 0 rgba(0,0,0,.25);min-width:0;position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px 8px;border-radius:18px;border:3px solid transparent;background:rgba(255,255,255,.12);color:#fff;font:600 15px/1.1 Fredoka,system-ui,sans-serif}
.sw button.dz.sel{border-color:#ffd23f;background:rgba(255,255,255,.22);transform:none}
.dz .pic{width:100%;height:76px;display:grid;place-items:center}.dz .pic img.gp{height:76px}
.dz.lock .pic img{filter:grayscale(1) brightness(.75);opacity:.55}
.dz .lk{position:absolute;top:28px;left:50%;transform:translateX(-50%);width:34px;height:34px}
.dz small{font-weight:500;font-size:12px;opacity:.85;text-align:center}
@media (min-width:700px) and (min-height:600px){.dz .pic,.dz .pic img.gp{height:100px}}`;
  document.head.appendChild(css);
  const lockSvg = '<svg class="lk" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3" fill="#ffd23f" stroke="#0d1b3d" stroke-width="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#0d1b3d" stroke-width="2.5" fill="none"/></svg>';
  function draw(box) {
    const have = unlocked(), cur = S.design || 'classic';
    box.innerHTML = `<div class="dz-grid">${D.map(([id, name, , how]) => {
      const ok = have.includes(id), pic = window.GP ? GP.img({ ...S, design: id }, { frame: 'torso', pose: 'stand', w: 160, h: 180, look: 'arena' }) : '';
      return ok ? `<button class="dz${cur === id ? ' sel' : ''}" data-v="${id}" aria-label="${name} leotard"><span class="pic">${pic}</span>${name}</button>`
        : `<button class="dz lock" data-lock="${id}" aria-label="${name} leotard, locked: ${how}"><span class="pic">${pic}</span>${lockSvg}<small>${how}</small></button>`;
    }).join('')}</div>`;
    box.querySelectorAll('[data-lock]').forEach(b => b.onclick = () => { const d = D.find(x => x[0] === b.dataset.lock); sh.toast(`${d[3]} to get the ${d[1]} leotard.`); });
  }
  window.__designs = { draw, unlocked, list: D };
})();
