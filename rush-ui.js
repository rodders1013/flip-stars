// Flip Rush controls live alongside the course editor's HUD, which owns the score.
(() => {
  const byId = id => document.getElementById(id);
  const clamp = value => Math.max(0, Math.min(1, Number(value) || 0));
  const put = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  const icon = (name, size) => window.icon(name, size);
  const choices = [['flow','endless','Flow'], ['time','time','Time Attack']];
  let ui, actions, mode, timed, visible = false;
  function init(callbacks) {
    actions = callbacks;
    if (ui) return;

    const choice = ([id, pic, label]) => `<button type="button" data-rush="${id}">${icon(pic,28)}${label}</button>`;
    byId('pAgain').insertAdjacentHTML('beforebegin',
      `<button id="rushOptions" aria-label="Controls and run menu" type="button" aria-haspopup="dialog" aria-controls="rushPanel">${icon('settings',24)}<span>Menu</span></button>`);
    byId('pTime').insertAdjacentHTML('beforebegin', '<span id="rushDistance" class="pill"></span>');
    byId('score').insertAdjacentHTML('beforeend', `
      <div id="rushCombo" aria-label="Combo multiplier">${icon('fire',22)}<strong></strong></div>
      <div id="rushFlow">
        <div><b>Flow</b><span></span></div>
        <div role="meter" aria-label="Flow" aria-valuemin="0" aria-valuemax="100"><i></i></div>
      </div>`);
    document.body.insertAdjacentHTML('beforeend', `
      <dialog id="rushPanel" aria-labelledby="rushTitle">
        <h2 id="rushTitle">Flip Rush</h2>
        <button type="button" data-rush="controls">${icon('settings',24)} Controls</button>
        <p id="rushHelp"></p>
        <fieldset><legend>Run type</legend>${choices.map(choice).join('')}</fieldset>
        <p id="rushType"></p>
        <div><button data-rush="code" type="button">${icon('lock',22)} Enter code</button>
          <button id="rushFinish" type="button" data-rush="finish">Finish run</button>
          <button id="rushResume" type="button" autofocus>Resume</button></div>
      </dialog>`);
    ui = {
      panel:byId('rushPanel'), options:byId('rushOptions'),
      distance:byId('rushDistance'), mult:byId('rushCombo').lastElementChild,
      flow:byId('rushFlow').lastElementChild, streak:byId('rushFlow').querySelector('span')
    };
    ui.options.onclick = () => {
      actions.reset();
      if (visible) ui.panel.showModal();
      else GamePadUI.open();
    };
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
      if (!visible) ui.panel.close();
    }
    if (!active) return;
    const control = state.mode || 'buttons', clock = !!state.timed;
    if (control !== mode || clock !== timed) {
      mode = control; timed = clock;
      document.body.dataset.rushMode = mode;
      document.body.classList.toggle('rushTimed', timed);
      for (const b of ui.panel.querySelectorAll('fieldset [data-rush]')) {
        b.setAttribute('aria-pressed', b.dataset.rush === mode || b.dataset.rush === (timed?'time':'flow'));
      }
      put(byId('rushHelp'), {
        buttons:'Wheel · Slide to a move. Arrows change your choices.',
        balloons:'Balloons · Tap a trick before it floats away.',
        gestures:'Gestures · Swipe up to jump. Circle to flip. Swipe right to dismount.'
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
  }
  window.RushUI = { init, update, get open() { return !!ui?.panel.open; } };
})();
