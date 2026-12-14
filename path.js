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
  function invitation(){
    const path=state(), d=Journey.state;
    if(!path || path.skip)return;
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
    skip.hidden=!next || state().returning || state().skip;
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
  window.ClubPath={start,home,complete};
})();
