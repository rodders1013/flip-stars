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
    byId('pTime').insertAdjacentHTML('beforebegin', '<span id="rushDistance" class="pill"></span>');
    byId('score').insertAdjacentHTML('beforeend', `
      <div id="rushCombo" aria-label="Combo multiplier">${icon('fire',22)}<strong></strong></div>
      <div id="rushFlow">
        <div><b>Flow</b><span></span></div>
        <div role="meter" aria-label="Flow" aria-valuemin="0" aria-valuemax="100"><i></i></div>
      </div>`);
    document.body.insertAdjacentHTML('beforeend', `
      <dialog id="rushPanel" aria-labelledby="rushTitle">
        <h2 id="rushTitle">Paused</h2>
        <button id="rushResume" type="button" autofocus>Resume</button>
        <div>
          <button id="pAgain" type="button" data-rush="restart">${icon('spin',22)} Restart</button>
          <button id="rushFinish" type="button" data-rush="finish">Finish run</button>
          <button id="pEdit" type="button" data-rush="exit">${icon('build',22)} Edit</button>
        </div>
        <button type="button" data-rush="controls">${icon('settings',24)} Controls</button>
        <p id="rushHelp"></p>
        <fieldset><legend>Run type</legend>${choices.map(choice).join('')}</fieldset>
        <p id="rushType"></p>
        <button data-rush="code" type="button">${icon('lock',22)} Enter code</button>
      </dialog>`);
    byId('play').querySelector('.grow').innerHTML=`<div id="rushZone"><span></span><div><strong></strong><small></small></div></div>`;
    byId('rushPanel').querySelector('[data-rush=code]').insertAdjacentHTML('beforebegin',
      `<button type="button" id="rushWorlds">${icon('map',22)} Worlds</button>`);
    byId('dInfo').insertAdjacentHTML('afterend','<div id="rushProgress"></div>');
    document.body.insertAdjacentHTML('beforeend',`<dialog id="rushMap" aria-labelledby="rushMapTitle">
      <header><button type="button" id="rushMapBack" aria-label="Back">${icon('back',26)}</button>
        <h2 id="rushMapTitle">Flip Rush</h2><b></b></header>
      <div id="rushGrid"></div><p></p></dialog>`);
    ui = {
      panel:byId('rushPanel'), options:byId('rushOptions'), map:byId('rushMap'),
      zone:byId('rushZone'), zoneTitle:byId('rushZone').querySelector('strong'),
      zoneInfo:byId('rushZone').querySelector('small'),
      distance:byId('rushDistance'), mult:byId('rushCombo').lastElementChild,
      flow:byId('rushFlow').lastElementChild, streak:byId('rushFlow').querySelector('span')
    };
    byId('rushMapBack').onclick=()=>ui.map.close();
    byId('rushWorlds').onclick=showWorlds;
    ui.options.onclick = () => {
      actions.reset();
      ui.panel.showModal();
    };
    byId('rushResume').onclick = () => ui.panel.close();
    ui.panel.onclick = e => {
      const choice = e.target.closest('[data-rush]')?.dataset.rush;
      if (!choice) return;
      ui.panel.close();
      if (choice === 'restart' || choice === 'exit') return;
      if (choice !== mode && choice !== (timed?'time':'flow')) actions.settings(choice);
    };
  }
  const arena=id=>actions.arenas.find(a=>a.id===id);
  const badges=mask=>[1,2,4].map(b=>icon(mask&b?'medal':'empty',22)).join('');
  function choose(id){
    ui.map.close(); ui.panel.close();
    actions.chooseWorld(id);
  }
  function showWorlds(){
    const data=RushTour.saved();
    put(ui.map.querySelector('header b'),data.total+' / 18');
    const grid=byId('rushGrid');
    grid.replaceChildren();
    for(const {id,need} of RushTour.worlds){
      const a=arena(id), unlocked=data.total>=need;
      const button=document.createElement('button');
      button.disabled=!unlocked;
      button.type='button';
      button.dataset.world=id;
      button.setAttribute('aria-label',a.name+' · '+(unlocked?'Start a new run':need+(need===1?' badge':' badges')+' to unlock'));
      button.innerHTML=`<span>${icon(a.icon,36)}</span><strong>${a.name}</strong>
        <small>${unlocked?badges(data.badges[id]):icon('lock',17)+' '+need+(need===1?' badge':' badges')}</small>`;
      if(unlocked)button.onclick=()=>choose(id);
      if(unlocked&&data.records[id]){
        const best=document.createElement('small');
        best.textContent='Best '+data.records[id].toLocaleString();
        button.append(best);
      }
      grid.append(button);
    }
    put(ui.map.querySelector('p'),ui.panel.open ? 'Pick a world to restart. Finish first to save this run.' : 'Pick a world to start a new run.');
    ui.map.showModal();
  }
  function result(tour,prize){
    const {id}=tour.world, a=arena(id);
    const multiple=prize.openedWorlds.length>1;
    const play=prize.opened&&!multiple;
    const title=multiple?'2 worlds unlocked!':play?arena(prize.opened.id).name+' unlocked!':a.name;
    let note=tour.goal();
    if(!prize.ok)note='Storage full. Badges could not be saved.';
    else if(multiple)note=prize.openedWorlds.map(w=>arena(w.id).name).join(' · ');
    else if(play)note=prize.total+' of 18 badges';
    else if(tour.guest)note='Earn '+tour.world.need+(tour.world.need===1?' badge':' badges')+' to unlock';
    else if(prize.total===18)note='Tour champion · 18 badges';
    else if(prize.mask===7&&prize.next)note='Visit another world for more badges';
    const card=byId('rushProgress');
    card.classList.toggle('unlocked',!!prize.opened);
    card.innerHTML=`<div><strong>${title}</strong><span>${badges(prize.mask)}</span></div>
      <small>${note}</small><button type="button"></button>`;
    const go=card.querySelector('button');
    go.innerHTML=play?icon(prize.opened.id,24)+' Play':icon('map',22)+' Worlds';
    go.onclick=play?()=>choose(prize.opened.id):showWorlds;
  }
  function zone(tour,m,intro){
    const section=tour.section(m);
    const show=tour.starTime>0;
    const pic=show?'trophy':m<14?tour.world.id:section.icon;
    if(pic!==ui.pic){ ui.pic=pic;ui.zone.firstElementChild.innerHTML=icon(pic,26); }
    ui.zone.classList.toggle('highlight',show);
    const area=m<14?arena(tour.world.id).name:section.title;
    put(ui.zoneTitle,show?tour.highlight:intro&&mode==='buttons'?'Tumbling trio':area);
    put(ui.zoneInfo,show?'Showstopper':tour.goal());
  }
  function update(state) {
    if (!ui) return;
    const active = !!state.visible;
    if (visible !== active) {
      visible = active;
      document.body.classList.toggle('rushActive', visible);
      if (!visible){ui.panel.close();ui.guide='';delete document.body.dataset.rushGuide;}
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
    if(state.tour)zone(state.tour,state.metres,state.guide || state.trio);
    const guide=state.guide && control==='buttons' ? GamePadUI.direction()==='up'?'round':'up' : '';
    if(guide!==ui.guide){ui.guide=guide;document.body.dataset.rushGuide=guide;}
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
  window.RushUI = { init, update, result, get open() { return !!(ui?.panel.open || ui?.map.open); } };
})();
