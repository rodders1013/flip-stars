// Flip Rush controls live alongside the course editor's HUD, which owns the score.
(() => {
  const byId = id => document.getElementById(id);
  const clamp = value => Math.max(0, Math.min(1, Number(value) || 0));
  const put = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  const icon = (name, size) => window.icon(name, size);
  const choices = [
    ['buttons','arcade','Buttons'], ['pop','balloon','Balloons'], ['swipe','tap','Swipes'],
    ['flow','endless','Flow'], ['time','time','Time Attack']
  ];
  // Side-on key poses. The dark silhouette stays readable on each button colour.
  const poses = {
    jump: [19,10,'M18 16 9 6M19 16 28 5M18 23 10 28 4 26M18 23 26 26 34 21','M18 16 18 23','M6 35h24'],
    tuck: [22,9,'M15 14 22 21 29 20M13 22 24 18 28 27M13 22 21 24 23 31','M15 14Q8 16 13 22'],
    flip: [11,16,'M16 12 20 20 13 23M24 15 21 25 12 26M24 15 27 23 19 29','M16 12Q21 8 24 15','M4 11Q13 -2 28 6L33 12M27 11l6 1-1-6'],
    twist: [19,6,'M18 13 10 18 16 19M19 13 26 15 20 18M18 22 17 34M18 22 21 34','M18 13 18 22','M8 15C-3 24 39 28 32 15M6 21l2-6-6 1'],
    open: [22,8,'M19 14 10 6M19 14 32 11M15 22 7 33M15 22 13 35','M19 14 15 22'],
    spring: [27,20,'M22 20 27 32M22 20 17 32M16 14 4 9M16 14 9 3','M22 20Q20 14 16 14','M13 35h20'],
    swing: [13,16,'M12 20 8 5M12 20 19 5M20 26 34 20M20 26 33 25','M12 20Q13 28 20 26','M4 4h19'],
    handstand: [23,26,'M17 22 10 34M17 22 24 34M17 14 14 3M17 14 20 3','M17 22 17 14','M4 36h26'],
    scissors: [18,6,'M18 13 9 25M18 13 27 25M18 20 4 14M18 20 35 24','M18 13 18 20','M6 28h23M11 29v6m13-6v6'],
    circle: [12,10,'M14 16 8 28M14 16 20 27M20 19 34 14M20 19 34 20','M14 16 20 19','M5 30Q13 23 22 30M6 34h15'],
    fly: [25,9,'M20 15 19 4M20 15 34 15M14 21 4 29M14 21 7 34','M20 15 14 21','M3 19l6-5M10 9l3-3']
  };
  const poseSVG = ([x,y,limbs,torso,trail]) => `<svg aria-hidden="true" focusable="false" viewBox="0 0 38 38" width="38" height="38" fill="none" stroke="#112857" stroke-linecap="round" stroke-linejoin="round">
    ${trail ? `<path d="${trail}" stroke-width="2.5" opacity=".72"/>` : ''}
    <path d="${limbs}" stroke-width="3.6"/><path d="${torso}" stroke-width="7.5"/>
    <path d="${torso}" stroke="#fff" stroke-width="3"/>
    <circle cx="${x}" cy="${y}" r="4.1" fill="#ffbf8e" stroke-width="2.2"/>
    <path d="M${x-4} ${y}q3 0 5-2l3 1q-3-7-8 1Z" fill="#112857"/></svg>`;
  const art = label => {
    if (/invert|handstand/i.test(label)) return 'handstand';
    if (/scissors|split/i.test(label)) return 'scissors';
    if (/swing|hang|grab|catch/i.test(label)) return 'swing';
    if (/fly|launch|release|off/i.test(label)) return 'fly';
    if (/spring|tsukahara/i.test(label)) return 'spring';
    if (/flip|roll|double|giant/i.test(label)) return 'flip';
    if (/twist|turn|spin/i.test(label)) return 'twist';
    if (/circle|flair/i.test(label)) return 'circle';
    if (/tuck/i.test(label)) return 'tuck';
    if (/open|layout/i.test(label)) return 'open';
    return 'jump';
  };
  let ui, actions, held, frame, mode, timed, visible = false;
  const charge = () => clamp((performance.now() - held.at) / 650);
  function paintCharge() {
    const k = charge();
    held.button.style.setProperty('--charge', k);
    if (k < 1) frame = requestAnimationFrame(paintCharge);
    else held.button.classList.add('full');
  }
  function finish(run) {
    if (!held) return;
    const { button, index } = held, value = charge();
    held = null;
    cancelAnimationFrame(frame);
    button.classList.remove('charging', 'full');
    button.style.removeProperty('--charge');
    if (run && visible && mode === 'buttons' && !ui.panel.open) actions.action(index, value);
  }
  function press(index, input) {
    if (held || !visible || mode !== 'buttons' || ui.panel.open) return;
    const button = ui.buttons[index];
    held = { index, input, button, at: performance.now() };
    button.classList.add('charging');
    paintCharge();
  }
  function wire(button, i) {
    button.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      press(i, e.pointerId);
    });
    for (const event of ['pointerup','pointercancel','lostpointercapture']) {
      button.addEventListener(event, e => {
        if (held?.input === e.pointerId) finish(event === 'pointerup');
      });
    }
    button.addEventListener('contextmenu', e => e.preventDefault());
    // Voice controls and screen readers can send a click with no pointer events.
    button.addEventListener('click', e => {
      if (!e.detail && !held && visible && mode === 'buttons' && !ui.panel.open) actions.action(i, 0);
    });
  }
  function keyboard(e) {
    if (!visible || mode !== 'buttons' || ui.panel.open || e.metaKey || e.altKey || e.ctrlKey) return;
    const i = /^[123]$/.test(e.key) ? Number(e.key)-1 :
      (e.key === ' ' || e.key === 'Enter') ? ui.buttons.indexOf(e.target) : -1;
    if (i < 0) return;
    e.preventDefault();
    if (!e.repeat) press(i, e.code || e.key);
  }
  function init(callbacks) {
    actions = callbacks;
    if (ui) return;
    const hud = byId('play');
    const choice = ([id, pic, label]) => `<button type="button" data-rush="${id}">${icon(pic,28)}${label}</button>`;
    byId('pAgain').insertAdjacentHTML('beforebegin',
      `<button id="rushOptions" type="button" aria-haspopup="dialog" aria-controls="rushPanel">${icon('settings',24)}Controls</button>`);
    byId('pTime').insertAdjacentHTML('beforebegin', '<span id="rushDistance" class="pill"></span>');
    byId('score').insertAdjacentHTML('beforeend', `
      <div id="rushCombo" aria-label="Combo multiplier">${icon('fire',22)}<strong></strong></div>
      <div id="rushFlow">
        <div><b>Flow</b><span></span></div>
        <div role="meter" aria-label="Flow" aria-valuemin="0" aria-valuemax="100"><i></i></div>
      </div>`);
    hud.insertAdjacentHTML('beforeend', `
      <section id="rushDeck" aria-label="Tricks">
        <div id="rushHint"><b>Next</b><span></span>
          <i id="rushPower" role="meter" aria-label="Momentum" aria-valuemin="0" aria-valuemax="100" hidden>${icon('power',17)}<em></em></i>
        </div>
        <div id="rushMoves">${[1,2,3].map(key => `
          <button type="button" aria-keyshortcuts="${key}" aria-describedby="rushGuide">
            <span></span><b></b><i></i>
          </button>`).join('')}</div>
        <span id="rushGuide">Tap for a trick. Hold for power, then release.</span>
      </section>`);
    document.body.insertAdjacentHTML('beforeend', `
      <dialog id="rushPanel" aria-labelledby="rushTitle">
        <h2 id="rushTitle">Flip Rush</h2>
        <fieldset><legend>Controls</legend>${choices.slice(0,3).map(choice).join('')}</fieldset>
        <p id="rushHelp"></p>
        <fieldset><legend>Run type</legend>${choices.slice(3).map(choice).join('')}</fieldset>
        <p id="rushType"></p>
        <div><button data-rush="code" type="button">${icon('lock',22)} Enter code</button>
          <button id="rushFinish" type="button" data-rush="finish">Finish run</button>
          <button id="rushResume" type="button" autofocus>Resume</button></div>
      </dialog>`);
    ui = {
      panel:byId('rushPanel'), options:byId('rushOptions'), moves:byId('rushMoves'),
      buttons:[...byId('rushMoves').children], hint:byId('rushHint').querySelector('span'), power:byId('rushPower'),
      distance:byId('rushDistance'), mult:byId('rushCombo').lastElementChild,
      flow:byId('rushFlow').lastElementChild, streak:byId('rushFlow').querySelector('span')
    };
    ui.buttons.forEach(wire);
    window.addEventListener('keydown',keyboard);
    window.addEventListener('keyup', e => { if (held?.input === (e.code || e.key)) finish(true); });
    window.addEventListener('blur', () => finish(false));
    ui.options.onclick = () => { finish(false); ui.panel.showModal(); };
    byId('rushResume').onclick = () => ui.panel.close();
    ui.panel.onclick = e => {
      const choice = e.target.closest('[data-rush]')?.dataset.rush;
      if (!choice) return;
      ui.panel.close();
      if (choice !== mode && choice !== (timed?'time':'flow')) actions.settings(choice);
    };
  }
  function update(state) {
    if (!ui) return;
    const active = !!state.visible;
    if (visible !== active) {
      visible = active;
      document.body.classList.toggle('rushActive', visible);
      if (!visible) { finish(false); ui.panel.close(); }
    }
    if (!active) return;
    const control = state.mode || 'buttons', clock = !!state.timed;
    if (control !== mode || clock !== timed) {
      finish(false);
      mode = control; timed = clock;
      document.body.dataset.rushMode = mode;
      document.body.classList.toggle('rushTimed', timed);
      for (const b of ui.panel.querySelectorAll('[data-rush]:not([data-rush=code])')) {
        b.setAttribute('aria-pressed', b.dataset.rush === mode || b.dataset.rush === (timed?'time':'flow'));
      }
      put(byId('rushHelp'), {
        buttons:'Tap a move. Hold for power, then release.' + (matchMedia('(pointer: fine)').matches ? ' Keys 1, 2, 3 work too.' : ''),
        pop:'Tap a balloon to perform its trick.',
        swipe:'Swipe up to jump. Circle to flip. Swipe right to leave equipment.'
      }[mode]);
      put(byId('rushType'), timed ? 'Land tricks to earn metres. Changing run type starts a new run.' :
        'Mix moves for Flow. Stick 5 in a row for 3,000 bonus points! Time Attack starts a new run.');
    }
    put(ui.distance, Math.floor(Number(state.metres)||0)+' m');
    const flow = Math.round(clamp(state.flow/100)*100);
    if (!timed && ui.flow.getAttribute('aria-valuenow') !== String(flow)) {
      ui.flow.setAttribute('aria-valuenow',flow);
      byId('rushFlow').classList.toggle('low', flow <= 20);
      ui.flow.style.setProperty('--flow', flow/100);
    }
    const mult = Math.min(10,Math.max(1,state.mult||1));
    put(ui.mult,'×'+mult);
    put(ui.streak, (state.combo||0)+' combo');
    const heat = mult >= 8 ? 'hot' : mult >= 4 ? 'warm' : 'cool';
    if (document.body.dataset.rushHeat !== heat) document.body.dataset.rushHeat = heat;
    if (mode !== 'buttons') return;
    const next = state.hint === 'Land a trick for Flow' ? 'Mix moves for Flow' : state.hint || 'Hold for power';
    put(ui.hint, next);
    put(ui.hint.previousElementSibling, /[0-9] m$/.test(next) ? 'Next' : 'Tip');
    const power = Math.round(clamp(state.power)*100);
    if (ui.power.getAttribute('aria-valuenow') !== String(power)) {
      ui.power.hidden = !power;
      ui.power.setAttribute('aria-valuenow',power);
      ui.power.style.setProperty('--momentum', power/100);
    }
    ui.buttons.forEach((button,i) => {
      const label = state.labels?.[i] || ['Jump','Flip','Twist'][i];
      if (button.children[1].textContent !== label) {
        button.querySelector('b').textContent = label;
        button.firstElementChild.innerHTML = poseSVG(poses[art(label)]);
      }
    });
  }
  window.RushUI = { init, update, get charging() { return !!held && charge()<1; }, get open() { return !!ui?.panel.open; } };
})();
