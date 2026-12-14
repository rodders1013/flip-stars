// Before the save loader creates defaults, recognise profiles from earlier editions.
// A fresh player can skip these invitations without losing lessons or prizes.
(() => {
  'use strict';
  let returning=false;
  try {
    returning=Object.keys(localStorage).some(k=>k.startsWith('gymui-') || k.startsWith('fs-rush-'));
  } catch {}
  const $=id=>document.getElementById(id);
  const state=()=>Journey.state.path;
  const intro='floor/first/first', link='floor/combo/air-link';
  const history=()=>new Set(window.__shell.store.get('lessons',[]));
  function start(){
    if(!state()){
      Journey.state.path={returning};
      Journey.save();
    }
  }
  function firstBag(){
    Journey.sync();
    Gear.open(Gear.dream && Journey.state.bags.includes('training')?'firstBag':'bags');
  }
  function complete(event,plan){
    if(event!=='floor' || plan.kind!=='first' || plan.id!=='first')return;
    Journey.sync();
    const path=state();
    if(!path || path.bag)return;
    path.bag=true;
    Journey.state.bags.push('training');
    Journey.save();
    const game=window.__shell.ensureFrame().contentWindow;
    game.Training?.offerBag(firstBag);
  }
  document.addEventListener('gear-earned',e=>{
    if(e.detail?.source!=='bag' || e.detail.tier!=='training')return;
    const path=state();
    if(!path?.bag || path.opened)return;
    path.opened=true;
    Journey.save();
    if(window.__shell.E())window.__shell.ensureFrame().contentWindow.Training?.offerBag(null);
  });
  // Direct course links, challenges and existing players keep their original access.
  // New profiles can preview either mode without changing their medal record.
  const modes={
    crazy:{art:'crazy',title:'Crazy',tip:'Finish First flip',action:'Play First flip',target:'first'},
    timed:{art:'time',title:'Time Attack',tip:'Score in Flip Rush',action:'Play Flip Rush',target:'endless'}
  };
  function gate(key){
    const path=state();
    if(!path || path.returning || path.skip || !Object.hasOwn(modes,key))return;
    if(key==='crazy' && (history().has(intro) || Venues.medals(Journey.state)>=2))return;
    if(key==='timed'){
      if(history().size>=2)return;
      try{ if(Number(localStorage.getItem('fs-rush-best'))>0)return; }catch{}
    }
    return modes[key];
  }
  function arcade(){
    for(const key of Object.keys(modes)){
      const tile=document.querySelector('#games [data-hub="'+key+'"]');
      const mode=gate(key);
      if(!tile || !mode)continue;
      tile.classList.add('pathLocked');
      tile.querySelector('small').textContent=mode.tip;
      tile.insertAdjacentHTML('beforeend', '<i>'+icon('lock',22)+'</i>');
    }
  }
  function play(key,routes){
    const mode=gate(key);
    if(!mode)return routes[key]();
    const panel=document.createElement('dialog');
    panel.id='clubInvite';
    panel.setAttribute('aria-labelledby','clubActivity');
    const isRush=key==='timed';
    panel.innerHTML='<button class="clubBack" aria-label="Back">'+icon('back',26)+'</button>'+
      '<div class="clubIcon">'+icon(mode.art,66)+'</div><h2 id="clubActivity">'+mode.title+'</h2>'+
      '<p>'+ (isRush?'Score in Flip Rush or finish two lessons to unlock.':'Finish First flip or earn two move medals to unlock.')+'</p>'+
      '<button class="clubGo">'+icon('play',27)+mode.action+'</button><button class="clubTry">Try '+mode.title+' now</button>';
    panel.querySelector('.clubBack').onclick=()=>panel.close();
    panel.querySelector('.clubGo').onclick=()=>{panel.close();routes[mode.target]()};
    panel.querySelector('.clubTry').onclick=()=>{panel.close();routes[key]()};
    panel.onclose=()=>panel.remove();
    document.body.append(panel);
    panel.showModal();
  }
  function topVenue(count){
    return Venues.list.filter(v=>count>=v.need).at(-1);
  }
  function venueTag(skipVisible){
    const tag=$('venueTag'), d=Journey.state;
    const count=Venues.medals(d), next=Venues.list.find(v=>count<v.need);
    const active=Venues.current(d), unlocked=topVenue(count);
    const fresh=unlocked.need>(d.path?.seen || 0);
    tag.hidden=skipVisible;
    if(skipVisible)return;
    tag.classList.toggle('fresh',fresh);
    tag.innerHTML=icon(fresh?'gift':'gym',23)+(fresh?'New venue!':active.need?active.name:next?'Venues · '+count+'/'+next.need:'Venues');
    tag.onclick=()=>venues();
  }
  function learn(){
    const sh=window.__shell;
    if(!history().has(intro) && !Venues.medals(Journey.state))return Hub.lesson('floor',{kind:'first',id:'first',title:'First flip'});
    // A new medal is a new skill. Avoid suggesting one the player already knows.
    for(const level of Mastery.levels){
      for(const event of Object.keys(sh.APP)){
        const move=Mastery.lessons(event).find(m=>m.level===level && m.tier==='Start');
        if(move)return School.skill(event,move.id,move.title);
      }
    }
    sh.show('school');
  }
  function venues(){
    if($('venueMap'))return;
    Journey.sync();
    const d=Journey.state, count=Venues.medals(d), top=topVenue(count);
    if(top.need>(d.path.seen||0)){
      d.path.seen=top.need;
      Journey.save();
    }
    const current=Venues.current(d);
    const panel=document.createElement('dialog');
    panel.id='venueMap';
    panel.setAttribute('aria-labelledby','venueTitle');
    panel.innerHTML='<header><button aria-label="Back">'+icon('back',24)+'</button>'+
      '<h2 id="venueTitle">Venues</h2><b>'+icon('medal',25)+count+'</b></header>'+
      '<p>Earn a medal for each new move you land.</p>'+
      '<div class="venueGrid">'+Venues.list.map(v=>{
        const left=v.need-count, name=v.name, selected=v===current;
        const action=selected?'Selected':left>0?'Learn a move':'Use venue';
        return '<button data-venue="'+v.id+'" aria-pressed="'+selected+'">'+
          '<div class="venueArt">'+(v.sky?'<img alt="" src="'+Venues.postcard(v)+'">':Gym.scene(undefined,false))+'</div>'+
          '<span><b>'+name+'</b><small>'+(left>0?icon('lock',18)+left+(left===1?' more medal':' more medals'):icon('check',20)+'Unlocked')+'</small></span>'+
          '<strong>'+action+'</strong></button>';
      }).join('')+'</div>';
    panel.querySelector('header button').onclick=()=>panel.close();
    panel.querySelector('.venueGrid').onclick=e=>{
      const button=e.target.closest('button[data-venue]');
      if(!button)return;
      const choice=Venues.list.find(v=>v.id===button.dataset.venue);
      panel.close();
      Journey.sync();
      if(choice.need>Venues.medals(Journey.state))return learn();
      state().venue=choice.id;
      Journey.save();
      window.__shell.toast(choice.name+' selected');
    };
    panel.onclose=()=>panel.remove();
    document.body.append(panel);
    panel.showModal();
    if(top.need>12)panel.querySelector('[data-venue="'+top.id+'"]').scrollIntoView({block:'nearest'});
  }
  function invitation(){
    const path=state(), d=Journey.state;
    if(!path)return;
    if(Gear.dream?.()?.ready) return ['gift','Prize ready','Collect your dream gear',()=>Gear.open('dream')];
    if(path.skip)return;
    if(path.bag && !path.opened && d.bags.includes('training'))
      return ['bag','Open your bag','Pick your first prize',firstBag];
    if(path.returning || Career.state)return;
    const won=history();
    if(!won.has(intro))return ['spin','First flip','Learn 4 moves. Win a bag.',()=>Hub.lesson('floor',{kind:'first',id:'first',title:'First flip'})];
    if(!won.has(link))return ['endless','Jump to flip','Link your first combo',()=>School.advance()];
    if(!d.freestyle?.floor?.score)return ['play','Show your moves','Try Floor in Free Play',()=>Hub.train('floor')];
  }
  function home(){
    const next=invitation(), hero=$('pathGo'), career=$('careerGo'), row=$('playBtn').parentElement;
    const skip=$('pathSkip');
    skip.hidden=!next || state().returning || state().skip || next[0]==='gift';
    venueTag(!skip.hidden);
    skip.onclick=()=>{
      state().skip=true;
      Journey.save();
    };
    hero.hidden=!next;
    row.classList.toggle('three',!!next);
    career.classList.toggle('heroAction',!next);
    if(!next){
      if(career.parentElement===row)hero.after(career);
      return;
    }
    if(career.parentElement!==row)row.prepend(career);
    career.innerHTML=icon('career',32)+'<span>Career</span>';
    const [art,title,tip,run]=next;
    hero.innerHTML=icon(art,46)+'<span>'+title+'<small>'+tip+'</small></span>'+icon('play',36);
    hero.onclick=run;
  }
  window.ClubPath={start,home,complete,play,arcade,venues};
})();
