// Before the save loader creates defaults, recognise profiles from earlier editions.
// A fresh player can skip these invitations without losing lessons or prizes.
(() => {
  'use strict';
  let returning=false;
  try {
    returning=Object.keys(localStorage).some(k=>k.startsWith('gymui-') || k.startsWith('fs-rush-'));
  } catch {}
  const $=id=>document.getElementById(id);
  function state(){
    // A second tab may restore a save from before the club path existed.
    const path=Journey.state.path;
    if(!path || typeof path!=='object' || Array.isArray(path))
      return Journey.state.path={returning:true};
    return path;
  }
  const intro='floor/first/first', link='floor/combo/air-link';
  function history(){
    const entries=window.__shell.store.get('lessons',[]);
    return new Set(Array.isArray(entries)?entries:[]);
  }
  function start(){
    if(!Journey.state.path){
      Journey.state.path={returning};
      Journey.save();
    }
  }
  function firstBag(){
    Journey.sync();
    Gear.open(Journey.state.bags.includes('training')?'firstBag':'bags');
  }
  function complete(event,plan){
    if(event!=='floor' || plan.kind!=='first' || plan.id!=='first')return;
    Journey.sync();
    const path=state();
    if(path.bag)return;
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
    if(path.returning || path.skip || !Object.hasOwn(modes,key))return;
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
      const path=state();
      if(!tile || path.skip || path.returning || path.played?.[key])continue;
      tile.classList.add('pathBadge');
      if(mode)tile.querySelector('small').textContent=mode.tip;
      tile.insertAdjacentHTML('beforeend',mode?'<i>'+icon('lock',22)+'</i>':'<i class="newMode">New</i>');
      tile.classList.toggle('pathLocked',!!mode);
    }
  }
  function play(key,routes){
    const mode=gate(key);
    if(!mode){
      const path=state();
      if(Object.hasOwn(modes,key) && !path.returning && !path.skip && !path.played?.[key]){
        path.played={...path.played,[key]:true};
        Journey.save();
      }
      return routes[key]();
    }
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
    if(top.need>(state().seen||0)){
      state().seen=top.need;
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
        const chapter=window.Worlds?.label(v.id);
        const action=selected?(chapter?'Play cup':'Selected'):left>0?'Learn a move':'Use venue';
        return '<button data-venue="'+v.id+'" aria-pressed="'+selected+'">'+
          '<div class="venueArt">'+(v.sky?'<img alt="" src="'+Venues.postcard(v)+'">':Gym.scene(undefined,false))+'</div>'+
          '<span><b>'+name+'</b><small>'+(left>0?icon('lock',18)+left+(left===1?' more medal':' more medals'):icon('check',20)+(chapter||'Unlocked'))+'</small></span>'+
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
      if(choice===current && window.Worlds?.label(choice.id))return Worlds.open(choice.id);
      state().venue=choice.id;
      Journey.save();
      window.__shell.toast(choice.name+' selected');
      window.Hub?.refresh();
    };
    panel.onclose=()=>panel.remove();
    document.body.append(panel);
    panel.showModal();
    if(top.need>12)panel.querySelector('[data-venue="'+top.id+'"]').scrollIntoView({block:'nearest'});
  }
  const action=(art,title,tip,run,intro=false)=>({art,title,tip,run,intro});
  function invitation(){
    const path=state(), d=Journey.state, dream=Gear.dream();
    if(dream?.ready)return action('gift','Prize ready','Collect '+dream.name,()=>Gear.open('dream'));
    if(!path.skip && path.bag && !path.opened && d.bags.includes('training'))
      return action('bag','Open your bag','Pick your first prize',firstBag,!path.returning);
    if(Career.active())return;
    if(!Career.state && !path.skip && !path.returning){
      const won=history();
      if(!won.has(intro))return action('spin','First flip','Learn 4 moves. Win a bag.',
        ()=>Hub.lesson('floor',{kind:'first',id:'first',title:'First flip'}),true);
      if(!won.has(link))return action('endless','Jump to flip','Link your first combo',()=>School.advance(),true);
      const venue=topVenue(Venues.medals(d));
      if(venue.need>(path.seen || 0) && !dream && !path.seen)
        return action('gym',venue.name,'New venue unlocked!',venues,true);
      if(!d.freestyle?.floor?.score)return action('play','Show your moves','Try Floor in Free Play',()=>Hub.train('floor'),true);
      if(!path.prizeShown && !dream)return action('gear','Pick a prize','Choose gear to play for',()=>{
        state().prizeShown=true;
        Journey.save();
        Gear.open('dream');
      },true);
    }
    if(dream){
      const featured=Journey.calendar().featured;
      const app=dream.nextEvent && dream.places.includes(featured)?dream.nextEvent:featured;
      return action('gear','Play '+window.__shell.APP[app].n,dream.name+' · '+dream.next,()=>Hub.train(app));
    }
  }
  function personal(){
    if(Career.active())return [];
    const d=Journey.state,log=Array.isArray(d.playLog)?d.playLog:[];
    let last=log.at(-1);
    // Infer an interest for established players whose save predates activity history.
    if(!last){
      if(Career.state)return [];
      const fav=Object.keys(__shell.APP).filter(a=>d.freestyle?.[a]?.score)
        .sort((a,b)=>d.freestyle[b].score-d.freestyle[a].score)[0];
      if(d.coins>=500 && window.Club?.suggest())last={mode:'build'};
      else if(Venues.medals(d)>20)last={mode:'training'};
      else if(fav)last={mode:'free',app:fav};
      else if(window.RushTour?.suggest?.())last={mode:'rush'};
      else if(Venues.medals(d))last={mode:'training'};
      else return [];
    }
    const {day}=Journey.calendar(),app=last.app, label=__shell.APP[app]?.n;
    const n=Venues.medals(d),venue=Venues.list.find(v=>v.need>n);
    const skill=venue ? action('medal',venue.name,(venue.need-n===1?'1 more move':(venue.need-n)+' more moves')+' · Training',learn)
      :action('trophy','Hall of Legends','Chase the crown',()=>Legacy.open());
    const earned=topVenue(n);
    const unlock=earned.need>(state().seen||0) && action('gym',earned.name,'New venue · Visit now',venues);
    const floor=d.freestyle?.[app];
    const play=label && floor?.score ? action('play',label+' · Beat '+floor.score.toLocaleString(),
      last.step?'Stick your '+last.step.toLowerCase():'Best combo ×'+floor.combo+' · Free Play',()=>Hub.train(app)):null;
    const rush=window.RushTour?.suggest?.();
    const race=rush && action('endless',rush.title,rush.tip,()=>location.href='build.html#endless');
    const club=window.Club?.suggest(),cup=window.Worlds?.suggest(),sets=window.Sets?.suggest();
    const career=Career.state && action('career','Continue career',Career.goal(),()=>Career.openMap());
    const primary=last.mode==='build'?club:last.mode==='rush'?race:last.mode==='training'?(n>=75 && cup || skill):last.mode==='career'?career:play;
    // Keep an active meet or pin stable. Otherwise alternate a familiar challenge
    // with a fresh destination. A completed festival leg must not own Home all month.
    const rival=window.Rivals?.suggest(),hall=Legacy.suggest();
    const tasks=[...new Set([rival,unlock,hall,cup,club,sets,skill,race,career,play].filter(Boolean))];
    const main=last.mode==='training' && unlock ? unlock : primary;
    const others=tasks.filter(x=>x!==main);
    const side=others[Math.floor(day/2)%others.length];
    const freshClaim=last.day===day && log.length<5;
    const featured=day%2===0 || freshClaim || !log.length ? main : side;
    const priority=rival && last.mode==='career' && last.day===day ? rival :
      d.club?.target && club && day%3===0 ? club : featured;
    return [...new Set([priority,main,...tasks].filter(Boolean))];
  }
  let offset=0,identity='';
  function home(){
    const invite=invitation(), list=invite?[invite]:personal();
    const key=list.map(x=>x.title).join('|');
    if(identity!==key){identity=key;offset=0}
    const next=list.length?list[offset%list.length]:null,hero=$('pathGo'),career=$('careerGo'),row=$('playBtn').parentElement;
    let tile=$('pathTile');
    if(!tile){
      tile=document.createElement('div');tile.id='pathTile';hero.before(tile);tile.append(hero);
      const shuffle=document.createElement('button');shuffle.id='pathOther';
      shuffle.setAttribute('aria-label','Show another goal');
      shuffle.innerHTML='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6"><path d="M20 10a8.3 8.3 0 0 0-14-4L4 8m0-5v5h5M4 14a8.3 8.3 0 0 0 14 4l2-2m0 5v-5h-5"/></svg>';
      shuffle.onclick=()=>{offset++;home()};
      tile.append(shuffle);
      hero.setAttribute('aria-live','polite');
    }
    tile.hidden=!next;
    $('pathOther').hidden=list.length<2;
    const skip=$('pathSkip');
    skip.hidden=!next?.intro;
    venueTag(!skip.hidden);
    skip.onclick=()=>{
      state().skip=true;
      Journey.save();
    };
    hero.hidden=!next;
    row.classList.toggle('three',!!next);
    career.classList.toggle('heroAction',!next);
    if(!next){
      if(career.parentElement===row)tile.after(career);
      return;
    }
    if(career.parentElement!==row)row.prepend(career);
    career.innerHTML=icon('career',32)+'<span>Career</span>';
    const {art,title,tip,run}=next;
    const {esc}=window.__shell;
    hero.innerHTML=icon(art,46)+'<span>'+esc(title)+'<small>'+esc(tip)+'</small></span>'+icon('play',36);
    hero.onclick=run;
  }
  window.ClubPath={start,home,complete,play,arcade,venues};
})();
