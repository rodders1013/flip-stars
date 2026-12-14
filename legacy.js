// The Hall is shared with Flip Rush. Progress belongs to this athlete and
// settles with the source run. No separate wallet or competitive bonuses.
(() => {
  'use strict';
  const apps=['floor','pommel','rings','vault','pbars','highbar'];
  const names=['Floor','Pommel','Rings','Vault','P-bars','High bar'];
  const rivals=['Ari','Jin','Oscar','Sam','Eli','Noah','Ben'];
  const festivals=['Ice lights','Spring bloom','Summer surf','Harvest moon'];
  const crests=['snow','jungle','beach','fire'];
  const titles=['Local club','Crowd favourite','Rising club','National stars','World elite','Legendary club'];
  const milestones=[0,20,70,160,330,650];
  const club=()=>window.Journey.state;
  const count=d=>Object.keys(d||{}).length;
  const medalCount=()=>Object.values(club().mastery).filter(m=>m?.won>0).length;
  function summary(){
    const d=club(),s=d.legacy||{},medals=medalCount(),cups=Object.values(d.weeks).filter(w=>w.won).length;
    const seasons=count(s.shields),defences=count(s.defended),crowns=s.crowns||0;
    const mastery=Object.values(d.mastery).reduce((sum,m)=>sum+(m?.clean>=10?3:m?.clean>=3?1:0),0);
    const fame=medals*2+mastery+cups*5+seasons*10+defences*5+crowns*25+(s.spotlights||0)*2+(s.rush||0);
    const rank=milestones.filter(n=>n<=fame).length;
    return {medals,fame,rank,title:titles[rank-1],next:milestones[rank],cups,seasons,defences,crowns};
  }
  function trophies(){
    const {cups,seasons,defences,crowns}=summary();
    return [[crowns,'All-around crown'],[seasons,'Festival shield'],[defences,'Title defence'],[cups,'Weekly cup']]
      .filter(([n])=>n).map(([n,title])=>title+' ×'+n);
  }
  function calendar(){
    const {day,week,w,quarter,app,left}=Journey.calendar();
    const date=new Date(day*86400000),y=date.getUTCFullYear(),m=date.getUTCMonth();
    const month=y*12+m,s=club().legacy||{},rival=rivals[week%rivals.length];
    const last=new Date(Date.UTC(y,m+1,0)).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
    const start=(month*5+quarter)%apps.length;
    const goals=[0,1,2].map(i=>{
      const index=(start+2*i)%apps.length;
      return {app:apps[index],name:names[index],done:!!s.rounds?.[month]?.[i],
        target:['Land one clean move','Earn 2 routine stars','Earn 3 routine stars'][i]};
    });
    return {week,w,left,app,month,last,goals,festival:festivals[quarter],rival,
      defended:!!s.defended?.[week],shield:!!s.shields?.[month]};
  }
  function crownGoal(){
    const n=club().legacy?.crowns||0;
    return [12,30,75,110,148][n]||148;
  }
  function record(m,options={}){
    if(!m || m.invalid || m.training || m.lab || m.sandbox || m.practiceOnly || options.party || !(m.final>0))return;
    const app=m.apparatus==='hbar'?'highbar':m.apparatus;
    if(!apps.includes(app))return;
    const clean=m.landed?.some(l=>l.success && l.clean && !l.fall && l.scored!==false);
    const stars=m.free||m.modeKey==='crazy'?0:window.__shell.resStarsN(m);
    const s=club().legacy||={},c=calendar(),news=[];
    const index=c.goals.findIndex(g=>g.app===app);
    if(index>=0 && !c.goals[index].done && [clean,stars>=2,stars===3][index]){
      const rounds=(s.rounds||={})[c.month]||={};
      rounds[index]=true;
      s.spotlights=(s.spotlights||0)+1;
      if(count(rounds)===3){
        (s.shields||={})[c.month]=true;
        news.push(c.festival+' shield won!');
      }else news.push(c.festival+' · '+count(rounds)+' / 3');
    }
    // A clinching performance cannot also defend the title.
    if(options.weekly && c.app===app && c.w.won && !m.reward?.cupWin && !c.defended){
      if(stars===3){
        (s.defended||={})[c.week]=true;
        news.push('Title defended against '+c.rival+'!');
      }else news.push('Beat '+c.rival+' with 3 stars');
    }
    if(stars===3 && clean && !s.events?.[app]){
      (s.events||={})[app]=true;
      news.push('Crown run · '+count(s.events)+' / 6');
    }
    if(news.length)m.hallNews=news;
  }
  function course(moves,score,details={}){
    if(!(moves>=3 && score>0 && details.clean>=1 && details.unique>=2))return;
    const s=club().legacy||={},day=Journey.calendar().day;
    if(day>(s.lastRush||0)){s.rush=(s.rush||0)+1;s.lastRush=day;}
  }
  function launch(app,mode){
    const sh=window.__shell;
    if(mode==='free')return Hub.train(app);
    sh.setRoute(mode);
    sh.S.app=app;
    sh.S.play='routine';
    sh.saveS();
    sh.startGame();
  }
  function suggest(){
    const c=calendar(),s=summary();
    if(count(club().legacy?.events)===6 && s.medals>=crownGoal())
      return {title:'Claim your crown',tip:'All six events complete',art:'trophy',run:open};
    if(c.w.won && !c.defended)return {title:'Defend your cup',tip:'Beat '+c.rival+' · 3 stars on '+names[apps.indexOf(c.app)],art:'trophy',run:()=>launch(c.app,'weekly')};
    const next=c.goals.find(g=>!g.done);
    if(next && c.goals.some(g=>g.done))return {title:c.festival+' · '+next.name,tip:next.target,art:'medal',run:open};
  }
  function claim(){
    Journey.sync();
    const s=club().legacy;
    if(count(s?.events)!==6 || medalCount()<crownGoal())return false;
    s.crowns=(s.crowns||0)+1;
    s.events={};
    Journey.save();
    return true;
  }
  const mark=(on)=>icon(on?'check':'play',24);
  // An earned shield is a dated keepsake, even after the calendar turns.
  function gallery(){
    const ledgers=club().legacy?.shields||{};
    const labels=Object.keys(ledgers).filter(key=>/^\d{4,5}$/.test(key)).sort((a,b)=>b-a);
    if(!labels.length)return '';
    return '<div class="lhGallery" aria-label="Shield collection">'+labels.map(key=>{
      const quarter=Math.floor((key%12)/3);
      const date=new Date(Date.UTC(Math.floor(key/12),key%12,1)).toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
      return `<div><span class="lhShield lhQ${quarter}">${icon(crests[quarter],34)}</span><b>${festivals[quarter]}</b><small>${date}</small></div>`;
    }).join('')+'</div>';
  }
  function render(won=false){
    const c=calendar(),s=summary(),events=club().legacy?.events||{},earned=count(events);
    const need=crownGoal(),ready=earned===6 && s.medals>=need;
    const progress=s.next?100*(s.fame-milestones[s.rank-1])/(s.next-milestones[s.rank-1]):100;
    const panel=document.getElementById('legacyHall');
    const cupApp=names[apps.indexOf(c.app)];
    const score=c.w.scores.reduce((a,v)=>a+v,0);
    panel.innerHTML=`<header><button aria-label="Back" data-close>${icon('back',27)}</button><h2 id="lhTitle">Hall of Legends</h2></header>
      <div class="lhScroll">
      <section class="lhHero"><div class="lhShield">${icon(s.crowns?'trophy':'medal',58)}</div>
        <div><small>CLUB REPUTATION</small><h3>${s.title}</h3>
        <p>${s.fame} fame${s.next?' · '+(s.next-s.fame)+' to '+titles[s.rank]:' · Top rank'}</p>
        <i><i style="width:${progress}%"></i></i></div></section>
      <div class="lhStats">${[[s.cups,'Cups'],[s.defences,'Defences'],[s.seasons,'Shields'],[s.crowns,'Crowns']].map(([n,t])=>`<div><b>${n}</b>${t}</div>`).join('')}</div>
      ${won?`<p class="lhWin" role="status">${icon('trophy',30)} Crown ${s.crowns} won! +25 fame</p>`:''}
      <div class="lhGrid">
      <section><h3>${icon('trophy',33)} ${c.defended?'Title defended':c.w.won?'Defend your title':cupApp+' Cup'}</h3>
        <p>${c.defended?'You beat '+c.rival+'! +5 fame':c.w.won?c.rival+' scored 2 stars. Get 3 on '+cupApp+' to keep the title.':'Get 7 stars in your best 3 runs. Then beat '+c.rival+' to defend the cup.'}</p>
        <small>${c.left===1?'Last day':c.left+' days left'} · New rival every Monday</small>
        ${c.defended?'':`<button data-cup>${icon('play',22)} ${c.w.won?'Face '+c.rival:'Enter cup · '+score+' / 7'}</button>`}</section>
      <section class="lhEvent"><h3>${icon(crests[Math.floor(c.month%12/3)],32)} ${c.festival}</h3>
        <p>${c.shield?'Shield won! +10 fame':'Win all three events by '+c.last+' for a shield.'}</p>
        ${c.goals.map((g,i)=>`<button data-event="${i}" ${g.done?'disabled':''}><span>${g.name}<small>${g.target}</small></span>${mark(g.done)}</button>`).join('')}
        <small>Keep 2 fame per win. New events next month.</small></section>
      <section class="lhCrown"><h3>${icon('medal',32)} All-around crown ${s.crowns+1}</h3>
        <p>Get 3 stars with a clean move in each routine.</p>
        <div class="lhApps">${apps.map((a,i)=>`<button data-app="${i}" ${events[a]?'disabled':''}>${events[a]?mark(true):__shell.appSvg(a)}${names[i]}</button>`).join('')}</div>
        <p>${earned} / 6 events · ${Math.min(need,s.medals)} / ${need} skill medals</p>
        ${ready?`<button data-claim>Claim crown · +25 fame</button>`:s.medals<need?'<button data-learn>Learn new moves</button>':''}
        <small>Keep your progress. Each crown starts a new six-event tour.</small></section></div>
      ${gallery()}
      <p class="lhFoot">Build fame with skill medals, cups and clean landings. Link different tricks in Rush for a daily point.</p>
      </div>`;
    panel.querySelector('.lhScroll').scrollTop=0;
  }
  function open(){
    Journey.sync();
    let hall=document.getElementById('legacyHall');
    if(!hall){
      hall=document.createElement('dialog');
      hall.id='legacyHall';
      hall.setAttribute('aria-labelledby','lhTitle');
      document.body.append(hall);
      hall.onclick=e=>{
        const b=e.target.closest('button');if(!b)return;
        const a=b.dataset;
        if('claim' in a){render(claim());return;}
        hall.close();
        if('learn' in a)Mastery.open();
        if('cup' in a)launch(calendar().app,'weekly');
        if('event' in a)launch(calendar().goals[a.event].app,a.event==='0'?'free':'routines');
        if('app' in a)launch(apps[a.app],'routines');
      };
    }
    render();
    hall.showModal();
  }
  document.addEventListener('journey-result',e=>{
    const note=e.detail?.hallNews;
    const results=document.querySelector('#results.on #resSide');
    if(!results || !note?.length)return;
    const b=document.createElement('button');
    b.className='btn lhNote';
    b.textContent=note[0];
    b.onclick=open;
    results.append(b);
  });
  window.Legacy={open,record,course,suggest,summary,trophies};
})();
