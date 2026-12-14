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
      if(ui.tour)put(byId('rushType'),ui.tour.practice?'Practice · No points saved':ui.tour.world.perk+' · '+ui.tour.goal());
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
    for(const {id,need,prize,rival,perk} of RushTour.worlds){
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
      if(unlocked){
        const detail=document.createElement('small');
        const label=data.quests[id]===2?prize+' stars':data.quests[id]===1?'Final · '+rival:
          data.badges[id]===7?'Trial open':perk;
        detail.textContent=label;
        button.append(detail);
        button.setAttribute('aria-label',a.name+' · '+label);
      }
      grid.append(button);
    }
    put(ui.map.querySelector('p'),ui.panel.open ? 'Pick a world to restart. Finish first to save this run.' : 'Pick a world to start a new run.');
    byId('rushStyles')?.remove();
    const prizes=RushTour.worlds.filter(w=>data.quests[w.id]===2);
    if(prizes.length){
      const row=document.createElement('div');
      row.id='rushStyles';
      row.textContent='Star style';
      for(const w of [{id:undefined,prize:'Gold',color:0xffcf38},...prizes]){
        const b=document.createElement('button');
        b.type='button';b.setAttribute('aria-label',w.prize+' stars');
        b.setAttribute('aria-pressed',data.trail===w.id);
        b.innerHTML=icon('star',24);
        b.style.color='#'+w.color.toString(16).padStart(6,'0');
        b.onclick=()=>{
          if(!RushTour.wear(w.id))return;
          for(const el of row.querySelectorAll('button'))el.setAttribute('aria-pressed',el===b);
          put(ui.map.querySelector('p'),w.prize+' stars · Next run');
        };
        row.append(b);
      }
      grid.after(row);
    }
    ui.map.showModal();
  }
  function result(tour,prize){
    const {id}=tour.world, a=arena(id);
    const multiple=prize.openedWorlds?.length>1;
    const play=prize.opened&&!multiple;
    const {rival,trial,target,prize:style}=tour.world;
    let title=a.name,note=tour.goal(),label='Worlds',pic='map',action=showWorlds;
    if(prize.practice){
      title=prize.passed?'Goal met!':'Try it on the course';
      note=tour.drill?tour.world.skill:tour.goals[tour.pending]||a.name;
      label='Run';pic='play';action=()=>choose(id);
    } else if(!prize.ok)note='Storage full. Progress could not be saved.';
    else if(prize.won){
      title=rival+' beaten!';
      note=style+' stars unlocked · Choose in Worlds';
      pic='trophy';
    } else if(prize.step){
      title='Final · '+rival;
      note='Beat '+target.toLocaleString()+' with 2 moves for '+style+' stars';
      action=()=>choose(id);label='Race';pic='play';
    } else if(multiple){
      title='2 worlds unlocked!';
      note=prize.openedWorlds.map(w=>arena(w.id).name).join(' · ');
    } else if(play){
      title=arena(prize.opened.id).name+' unlocked!';
      note=prize.total+' of 18 badges';
      action=()=>choose(prize.opened.id);label='Play';pic=prize.opened.id;
    } else if(tour.guest)note='Earn '+tour.world.need+(tour.world.need===1?' badge':' badges')+' to unlock';
    else if(prize.help){
      title='Try a practice run';
      label='Practise';pic='training';action=()=>actions.chooseWorld(id,true);
    } else if(prize.mask===7 && !tour.stage){
      title='Final trial';note=trial;
    } else if(tour.stage===1)note='Beat '+rival+' · '+target.toLocaleString()+' points';
    else if(tour.stage===2)note=style+' stars earned · Best '+prize.best.toLocaleString();
    const card=byId('rushProgress');
    card.classList.toggle('unlocked',!!(prize.opened||prize.step||prize.help||prize.practice));
    card.innerHTML='<div><strong></strong><span></span></div><small></small><button type="button"></button>';
    put(card.querySelector('strong'),title);
    card.querySelector('span').innerHTML=prize.practice?'':prize.won?icon('trophy',24):badges(prize.mask);
    put(card.querySelector('small'),note);
    const go=card.querySelector('button');
    go.innerHTML=icon(pic,22)+' '+label;
    go.onclick=action;
  }
  function zone(tour,m,intro){
    const section=tour.section(m);
    const show=tour.starTime>0;
    const pic=show?'trophy':m<14?tour.world.id:section.icon;
    if(pic!==ui.pic){ ui.pic=pic;ui.zone.firstElementChild.innerHTML=icon(pic,26); }
    ui.zone.classList.toggle('highlight',show);
    const area=m<14?arena(tour.world.id).name:section.title;
    const racing=tour.stage===1 && !show;
    const progress=racing?Math.min(100,Math.floor(tour.score*100/tour.world.target)):-1;
    if(ui.progress!==progress){
      ui.zone.classList.toggle('raceMeter',racing);
      ui.zone.style.setProperty('--race',progress+'%');
      ui.progress=progress;
    }
    const title=tour.practice?'Practice':racing?'Final · '+tour.world.rival:
      tour.before===7 && !tour.stage?'Final trial':intro&&mode==='buttons'?'Tumbling trio':area;
    put(ui.zoneTitle,show?tour.highlight:title);
    const delta=tour.world.target-tour.score;
    const line=racing && !tour.practice && delta>=0 ?
      (delta===0?'Level! Take the lead':delta.toLocaleString()+' points behind') : tour.goal();
    put(ui.zoneInfo,show?'Showstopper':line);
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
    ui.tour=state.tour;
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
