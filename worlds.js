// Venue cups. Every stop uses an existing judged session. Replays can improve a
// record but cannot pay twice or qualify a different stop in the same chapter.
(() => {
  'use strict';
  const clean=(app,need=1)=>({app,need,kind:'clean',goal:'Land '+need+' clean '+(need===1?'move':'moves'),test:h=>h.filter(m=>m.clean).length>=need});
  const variety=(app,n)=>({app,need:n,kind:'different',goal:'Land '+n+' different moves',test:h=>new Set(h.map(m=>m.name)).size>=n});
  const combo=(n,crazy=false)=>({app:'floor',kind:'combo',need:n,crazy,goal:(crazy?'Crazy · ':'')+'Link ×'+n,test:(h,m)=>h.length>=n && m.bestCombo>=n});
  const signature=(app,id,title)=>({app,id,title,kind:'signature',need:1,goal:'Land '+title,test:h=>h.some(m=>m.id===id)});
  function cup(name,rival,kit,top,pants,steps,app,target){
    return {name,rival,kit,top,pants,steps:[...steps,{app,target,goal:'Beat '+rival+' · '+target.toFixed(1),test:(h,m)=>m.final>target}]};
  }
  const cups={
    bay:cup('Beach Invitational','Kai','Breakers','#ff556d','#123baa',[
      variety('floor',2),clean('vault'),signature('floor','backTuck','Back tuck')],'rings',6),
    peak:cup('Glacier Trophy','Luka','Aurora','#35ffbe','#241654',[
      clean('pbars'),clean('floor',2),signature('vault','vaultHandspring','Handspring')],'pommel',6.5),
    orbit:cup('Zero G Show','Zane','Eclipse','#381b9c','#fc659d',[
      combo(2,true),variety('highbar',2),signature('floor','backLayout','Back layout')],'floor',7),
    city:cup('City Lights Cup','Eli','Skyline','#ffc021','#151958',[
      variety('rings',2),clean('highbar'),signature('pbars','pbLsit','L-sit')],'vault',7.5),
    grand:cup('All-around Open','Rafa','Royal','#7e0f40','#ead47f',[
      clean('pommel'),variety('pbars',3),signature('rings','rgCross','Iron cross'),clean('vault'),combo(3)],'highbar',8),
    legends:cup('Legends Challenge','Ace','Immortal','#131827','#ffd544',[
      combo(4),clean('rings',2),signature('highbar','hbFlyawayPike','Flyaway pike')],'pbars',8.5)
  };
  const world=id=>Venues.list.find(v=>v.id===id);
  const eligible=id=>Object.hasOwn(cups,id)&&Venues.medals(Journey.state)>=world(id).need;
  const won=id=>Journey.state.exhibitions?.[id]?.won || 0;
  const complete=id=>won(id)>=cups[id].steps.length;
  const label=id=>eligible(id)?complete(id)?'Cup won':won(id)+' / '+cups[id].steps.length+' won':'';
  const trophies=()=>Object.keys(cups).filter(complete).map(id=>cups[id].name);
  const mode=s=>s.target?'Routine':s.crazy?'Crazy':'Free Play';
  const venue=()=>Venues.current(Journey.state).id;
  let pending;
  function launch(id,i){
    Journey.sync();
    if(!eligible(id)||i>won(id))return;
    const s=cups[id].steps[i];
    Journey.state.path.venue=id;
    Journey.save();
    pending={id,i};
    Hub.start(s.app,s.target?'routine':'free',s.target?'routines':s.crazy?'crazy':'free');
  }
  function configure(c,route){
    const ticket=pending;
    pending=null;
    if(!ticket||c.career||c.training||c.sandbox||c.competition)return;
    const {id,i}=ticket,s=cups[id].steps[i];
    if(route!==(s.target?'routines':s.crazy?'crazy':'free') || (c.apparatus==='hbar'?'highbar':c.apparatus)!==s.app)return;
    c.world=ticket;
    c.banner=s.goal;
    if(!s.target)c.cupGoal={kind:s.kind,need:s.need,id:s.id,label:s.goal};
    if(s.id)c.trick={id:s.id,loop:true};
  }
  function record(m,options={}){
    if(!m.world||m.training||m.lab||m.sandbox||m.invalid||m.practiceOnly||options.competition||options.party)return;
    const {id,i}=m.world;
    if(!eligible(id)||id!==venue()||!Number.isInteger(i)||i<0||i>won(id))return;
    const def=cups[id],s=def.steps[i];
    if(!s || s.app!==(m.apparatus==='hbar'?'highbar':m.apparatus) || !!s.target===!!m.free || !!s.crazy!==(m.modeKey==='crazy'))return;
    const hits=(m.landed||[]).filter(l=>l.success && l.scored!==false && !l.fall);
    if(!Number.isFinite(m.final)||m.final<=0||!s.test(hits,m))return;
    const data=Journey.state.exhibitions||={};
    const tally=data[id]||={won:0,best:0};
    if(s.target)tally.best=Math.max(tally.best,m.final);
    m.worldPass=true;
    if(i!==tally.won)return;
    tally.won++;
    if(s.target){
      Journey.state.bags.push('gold');
      m.worldTrophy=true;
    }
  }
  function result(m){
    if(!m?.world)return;
    const {id,i}=m.world,def=cups[id],button=document.getElementById('resNext');
    if(!button||!def?.steps[i])return;
    const next=m.worldPass?i+1:i;
    const msg=m.worldTrophy?def.kit+' kit + Gold Bag!':m.worldPass?'Event won!':def.steps[i].goal;
    button.removeAttribute('data-hub');
    button.innerHTML=icon(m.worldPass?'trophy':'medal',24)+'<span>'+msg+'<small>'+(!m.worldPass?'Cup · Try again':next<def.steps.length?'Next · '+__shell.APP[def.steps[next].app].n:'See trophy')+'</small></span>'+icon('next',20);
    button.classList.add('venueStep');
    button.onclick=()=>open(id);
    document.getElementById('resSide').prepend(button);
    if(m.worldTrophy)__shell.toast(def.name+' won!');
  }
  function suggest(){
    const id=venue();
    if(!eligible(id)||complete(id))return;
    const def=cups[id],s=def.steps[won(id)];
    return {title:def.name,tip:__shell.APP[s.app].n+' · '+s.goal,art:'trophy',run:()=>open(id)};
  }
  function wear(def){
    const sh=window.__shell;
    Object.assign(sh.S,{top:def.top,pants:def.pants});
    sh.saveS();Hub.refresh();sh.toast(def.kit+' kit on!');
  }
  function open(id=venue()){
    Journey.sync();
    if(!eligible(id))return ClubPath.venues();
    const def=cups[id],count=won(id),champ=complete(id),v=world(id);
    const panel=document.createElement('dialog');
    panel.id='worldCup';panel.setAttribute('aria-label',def.name);
    const vIndex=Object.keys(cups).indexOf(id);
    const avatar=__shell.gym({skin:['#ce8857','#f4bc86','#824831','#ab6429','#562f26','#ffcbab'][vIndex],
      hair:['#271934','#fae379','#180f0c','#7a3b26','#180e13','#76493f'][vIndex],
      hs:['spiky','short','curly','buzz','spiky','short'][vIndex],top:def.top,pants:def.pants,design:'classic'});
    panel.innerHTML='<div class="wcHero" style="background-image:linear-gradient(90deg,#06153cee 0%,#071d5470 75%),url('+Venues.postcard(v)+')">'+
      '<button aria-label="Back">'+icon('back',24)+'</button><div class="wcRival">'+avatar+'</div>'+
      '<small>'+v.name+'</small><h2>'+def.name+'</h2><b>'+(champ?'Cup won! · Best '+Journey.state.exhibitions[id].best.toFixed(2):'Final against '+def.rival)+'</b></div>'+
      '<div class="wcSteps">'+def.steps.map((s,i)=>{
        const ready=i===count,done=i<count;
        return '<button data-stop="'+i+'" class="'+(done?'wcDone':'')+'" '+(!done&&!ready?'disabled':'')+'>'+
          '<strong>'+(done?icon('check',22):i+1)+'</strong><span><small>'+__shell.APP[s.app].n+' · '+mode(s)+'</small>'+s.goal+'</span>'+
          (ready?icon('play',30):done?icon('play',20):icon('lock',22))+'</button>'+
          (s.id&&ready?'<button id="wcPractice">'+icon('training',20)+'Practise '+s.title+'</button>':'');
      }).join('')+'</div>'+
      '<div class="wcKit">'+icon('trophy',30)+'<span>'+def.kit+' kit'+(champ?' unlocked':' + Gold Bag')+'</span>'+
      (champ?'<button id="wcWear">Wear kit</button>':'')+'</div>';
    panel.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      panel.close();
      if(b.dataset.stop!=null)launch(id,Number(b.dataset.stop));
      if(b.id==='wcWear'&&complete(id))wear(def);
      if(b.id==='wcPractice'){
        const s=def.steps[count];
        School.skill(s.app,s.id,s.title);
      }
    };
    panel.onclose=()=>panel.remove();
    document.body.append(panel);panel.showModal();
    panel.querySelector('[data-stop="'+count+'"]')?.scrollIntoView({block:'nearest'});
  }
  window.Worlds={configure,record,result,suggest,trophies,open,label};
})();
