// Navigation, rewards and calendar events share the original menu shell.
(() => {
  const sh=window.__shell, {$,$$,S,APP,show,saveS,sheet,esc}=sh;
  const J=Journey, d=J.state;
  const button=(i,label,info='',size=36)=>icon(i,size)+'<span>'+label+(info?'<small>'+info+'</small>':'')+'</span>';
  const fill=(id,k,v)=>$(id).innerHTML=icon(k,24)+v;
  const routes={hall:()=>Legacy.open(),career:()=>Career.openMap(),arcade:()=>show('arcade'),events:()=>show('events'),
    gear:()=>Gear.open(),bags:()=>Gear.open('bags'),gym:()=>Gym.open(),stats:()=>Mastery.open('stats'),
    skills:()=>Mastery.open(),builder:()=>location.href='build.html#builder',timed:()=>location.href='build.html#timed',endless:()=>location.href='build.html#endless',
    first:()=>lesson('floor',{kind:'first',id:'first',title:'First flip'}),
    routines:()=>pick('routines'),
    trophies:()=>show('trophies'),difficulty,lab:()=>{pick('lab');__lab.open()},party:()=>pick('party'),
    crazy:()=>pick('crazy'),cup:()=>start(J.calendar().app,'routine','weekly'),
    bonus:()=>start(J.calendar().featured,'routine'),next:()=>start(nextEvent(),S.play||'routine',sh.route())};
  const cap=s=>s[0].toUpperCase()+s.slice(1);
  function nextEvent(){const keys=Object.keys(APP);return keys[(keys.indexOf(S.app)+1)%keys.length]}
  function pick(route){
    sh.setRoute(route);
    S.play=route==='routines'?'routine':'free';
    saveS();
    if($('#pick.on'))sh.drawPick();else show('pick');
  }
  function lesson(app,plan){
    sh.setRoute('training');
    S.app=app==='hbar'?'highbar':app;S.play='free';saveS();
    sh.startLesson(plan);
  }
  function start(app,kind,route=kind==='free'?'free':'routines',daily){
    sh.setRoute(route==='race'?'free':route,daily);
    sh.race=route==='race';
    S.app=app==='hbar'?'highbar':app;S.play=kind;saveS();sh.startGame();
  }
  const diff=[
    ['easy','Easy','More time to tap. Help on landings.'],
    ['normal','Normal','Tighter timing. Full deductions.'],
    ['expert','Expert','No assists or training boosts.']
  ];
  function difficulty(){
    $('#difficulties').innerHTML=diff.map(([v,name,desc],i)=>`<button data-diff="${v}" aria-pressed="${S.difficulty===v}">${button(['training','medal','trophy'][i],name,desc)}${S.difficulty===v?icon('check',26):''}</button>`).join('');
    sheet('difficulty');
  }
  $('#difficulties').onclick=e=>{
    const b=e.target.closest('[data-diff]');if(!b)return;
    S.difficulty=b.dataset.diff;S.mode=S.difficulty==='expert'?'real':'fun';saveS();
    sheet('difficulty',false);refresh();
    if($('#options.on'))$('#diffHome').textContent='Career & routines · '+cap(S.difficulty);
    if($('#pick.on'))sh.drawPick();
    if($('#career.on'))sh.draw.career?.();
  };
  const games=[
    ['routines','Routines','Follow the cues. Earn stars.','medal'],
    ['endless','Flip Rush','Keep your combo alive','endless'],
    ['timed','Time Attack','Race the clock','time'],
    ['crazy','Crazy','Wild tricks and power-ups','crazy'],
    ['builder','Course Builder','Build and race a course','build'],
    ['party','Friends','Take turns on one device','friends']
  ];
  function arcade(){
    const choices=Object.entries(APP).map(([app,{n}])=>{
      const best=window.Records?.best(app);
      return `<button data-free="${app}">${sh.appSvg(app)}<b>${n}</b>${best?.score?`<small>${best.score.toLocaleString()} · ×${best.combo}</small>`:''}</button>`;
    }).join('');
    $('#games').innerHTML=`<section class="freeDeck" aria-label="Free Play">
      <div>${icon('play',32)}<h3>Free Play</h3><button data-controls>${icon('tap',23)}Controls</button></div>
      <p>${S.freeReal?'Realistic physics · ':''}Pick an event. Make your own combos.</p>
      <div class="freeChoices">${choices}</div></section>`+
      games.map(([key,name,tip,art])=>`<button class="gameTile" data-hub="${key}">${button(art,name,tip,50)}${icon('next',22)}</button>`).join('');
    window.Studio?.tile();
    $('#games [data-controls]').onclick=()=>GamePadUI.open();
    ClubPath.arcade();
  }
  $('#games').onclick=e=>{
    const app=e.target.closest('[data-free]')?.dataset.free;
    if(app)start(app,'free');
  };
  $('#home .arcadeAction').innerHTML=button('arcade','Arcade');
  $('#playBtn').innerHTML=button('training','Training');
  $$('button[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon,el.closest('.dock')?32:25)));
  document.addEventListener('click',e=>{
    const key=e.target.closest('button[data-hub]')?.dataset.hub;
    if(key && Object.hasOwn(routes,key))ClubPath.play(key,routes);
    const i=e.target.closest('[data-goal]')?.dataset.goal;
    if(i!=null){
      const goal=__daily.target(Number(i));
      if(goal && !goal.done)start(goal.app,goal.play,'daily',goal);
    }
  });
  let outfit='';
  ClubPath.start();
  function refresh(){
    if(!$('#home.on'))return;
    const bar=J.bar(),D=window.__daily?.cur(),done=D?.list.filter(v=>v.done).length||0;
    const newOutfit=JSON.stringify([S.top,S.pants,S.hair,S.hs,S.design,d.equipped]);
    if(outfit && newOutfit!==outfit){outfit=newOutfit;sh.drawHome();return}
    outfit=newOutfit;
    $('#xpText').textContent='Lv '+bar.level+' · '+(bar.level===50?'Max level':bar.into+' / '+bar.need+' XP');
    $('.xpTrack i').style.width=bar.percent+'%';
    fill('#wallet','coin',d.coins.toLocaleString());

    $('#gymScene').innerHTML=Gym.scene(bar.level);
    fill('#gymTag','gym','Lv '+bar.level);
    $('#bagTag').innerHTML=icon('bag',38)+'<span>'+(d.bags.length?d.bags.length+' ready':d.runs%3+'/3 routines')+'</span>';
    $('#bagTag').classList.toggle('ready',!!d.bags.length);
    const c=Career.state;
    const idx=c?Career.SEASONS.slice(0,c.season).reduce((n,x)=>n+x.comps.length,0)+c.comp:0;
    const stage=Career.STAGES.filter(t=>t.start<=idx).pop()||Career.STAGES[0];
    $('#careerGo').innerHTML=button('career',c?'Continue career':'Start career',Career.goal?.() || stage.name,50)+icon('play',40);
    ClubPath.home();
    window.Gear?.refresh?.();
    $('#questsBtn').innerHTML=button('daily','Challenges',done===3?'Daily goals complete':done+' of 3 daily goals',32)+'<i class="dots">'+D.list.map(g=>'<i class="'+(g.done?'done':'')+'"></i>').join('')+'</i>'+icon('next',21);
  }
  function hallLink(){
    const {title,fame}=Legacy.summary();
    return button('trophy','Hall of Legends',esc(title)+' · '+fame+' fame')+icon('next',24);
  }
  $('#trophies .hallLink').innerHTML=hallLink();
  function challenges(){
    J.sync();
    const {day,w,collection,quarter,app,featured,left}=J.calendar(),total=w.scores.reduce((a,b)=>a+b,0);
    const sea=Gear.season(quarter),D=__daily.cur(),deadline=J.calendar().deadline;
    fill('#evtGear','bag',d.bags.length);
    $('#eventFeed').innerHTML=`
      <article class="questCard todayCard"><h3>${icon('daily',34)}Today</h3>
      <p>${d.daily[day]?'Silver Bag earned!':'Finish all three for a Silver Bag.'}</p>
      ${D.list.map((v,i)=>`<button data-goal="${i}" ${v.done?'disabled':''}>${icon(v.done?'check':'play',26)}<span>${esc(v.c.txt)}</span>${v.done?'Done':v.prog+' / '+v.c.need}</button>`).join('')}
      <button data-hub="bonus">${icon('xp',28)}<span>${APP[featured].n}</span>+15 XP</button></article>
      <button class="hallLink" data-hub="hall">${hallLink()}</button>
      <article class="questCard cupCard"><h3>${icon('trophy',34)}${APP[app].n} Cup</h3>
      <p>Get 7 stars across your best 3 runs for a Gold Bag. ${left===1?'Last day!':left+' days left.'}</p>
      <div class="cupMarks">${[0,1,2].map(i=>'<span>'+icon('star',20)+(w.scores[i]??'–')+'</span>').join('')}</div>
      <button data-hub="cup">${icon('play',26)}${w.won?'Cup won! Play again':'Enter cup · '+total+' / 7'}</button></article>
      <article class="questCard"><h3>${icon('calendar',32)}Weekly bonus</h3><p>${w.days.length>=3?'Silver Bag earned!':'Play on any 3 days for a Silver Bag.'}</p>
      <div class="days">${['M','T','W','T','F','S','S'].map((n,i)=>'<b>'+ (w.days.some(day=>(day+3)%7===i)?icon('check',22):n)+'</b>').join('')}</div></article>
      <article class="questCard seasonCard"><div>${Gear.art(sea)}</div><h3>${esc(Gear.item(sea).name)}</h3><p>${collection.claimed?'Season reward earned!':d.items.includes(sea)?'Finish 12 routines for 100 coins.':'Finish 12 routines this season.'}</p>
      <p>${collection.claimed?'Next prize after '+deadline:'Ends '+deadline+' · Progress carries over'}</p>
      <button data-hub="${collection.claimed?'gear':'bonus'}">${collection.claimed?'View gear':collection.count+' / 12 · Play'}</button></article>`;
  }
  function result(m){
    $('#earned')?.remove();$('#resNext')?.remove();
    $('#resChange').textContent=m?.training?'Training':sh.route()==='free'?'Arcade':['daily','weekly'].includes(sh.route())?'Challenges':'Events';
    if(m && !m.training && !m.lab && !m.sandbox && !['daily','weekly','lab'].includes(sh.route())){
      const n=document.createElement('button');n.id='resNext';n.dataset.hub='next';n.className='btn';
      n.innerHTML='Next · '+APP[nextEvent()].n+icon('next',20);$('#resSide').append(n);
    }
    if(!m?.reward)return;
    const r=m.reward,b=J.bar(),bag=d.bags.length;
    const stats=Object.entries(r.stats).map(([k,n])=>cap(k)+' +'+n).join(' · ');
    const goal=r.cupWin?'Cup won!':r.cup!=null?'Weekly cup · '+r.cup+' / 7':r.seasonCoins?'Season complete! Bonus coins earned.':r.season?Gear.item(r.season).name+' unlocked!':r.mastery||stats;
    const earned=document.createElement('div');earned.id='earned';
    earned.innerHTML=`<div>${icon('xp',22)} +${r.xp} ${icon('coin',22)} +${r.coins}</div>
      <small>${r.level>r.prev?'Level up! ':''}Lv ${b.level} · ${b.level===50?'Max level':b.into+' / '+b.need+' XP'}</small>
      <i class="xpTrack"><i style="width:${b.percent}%"></i></i>
      <small>${esc(goal)}</small>
      <button data-hub="bags">${icon('bag',24)}${bag?'Open bags · '+bag:m.freestyle?'My bags':(3-d.runs%3===1?'1 routine':(3-d.runs%3)+' routines')+' to next bag'}</button>`;
    $('#results .big').append(earned);

  }
  document.addEventListener('close',e=>{
    if(!e.target.querySelector?.('.gbBack'))return;
    if($('#arcade.on'))arcade();
  if($('#school.on'))School.draw();
  if($('#events.on'))challenges();
    if($('#results.on #earned'))$('#earned button').innerHTML=icon('bag',24)+(d.bags.length?'Open bags · '+d.bags.length:'My bags');
  },true);
  sh.draw.events=challenges;
  sh.draw.arcade=arcade;
  sh.draw.school=()=>School.draw();
  window.Hub={hallLink,start,lesson,refresh,pick,result,difficulty,train:a=>start(a,'free'),gallery:()=>show('skills'),customize:()=>show('my-gymnast')};
  if($('#arcade.on'))arcade();
  if($('#school.on'))School.draw();
  if($('#events.on'))challenges();
  if($('#pick.on'))sh.drawPick();
  refresh();
  addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();if($('#events.on'))challenges()}});
})();
