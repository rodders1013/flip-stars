// The school teaches one skill, one technique or one sequence at a time.
(() => {
  const drills = {
    floor: ['backTuck','Stick the landing','Open before your feet touch down.'],
    pommel: ['mrCircles','Find the rhythm','Tap in time with each circle.'],
    rings: ['rgSupport','Steady support','Keep the rings still as you rise.'],
    vault: ['vaultHandspring','Time the push','Hit the board, then the table.'],
    pbars: ['pbLsit','Hold the L-sit','Stay centred until the hold ends.'],
    highbar: ['hbFlyaway','Time the release','Let go at the top of the swing.']
  };
  const lines = [
    ['jump-line','First link',['jump','splitJump']],
    ['air-link','Jump to flip',['backTuck','roundoff']],
    ['star-line','Jump trio',['tuckJump','starJump','straddleJump']],
    ['front-line','Going forward',['frontHandspring','frontTuck']],
    ['back-line','Classic tumble',['roundoff','backHandspring','backTuck']],
    ['layout-line','Layout finish',['splitJump','roundoff','backHandspring','backLayout']]
  ];
  const headings = {home:'Training',skill:'Skill School',combo:'Combo Training',technique:'Technique drills'};
  const shell=()=>window.__shell;
  const list=()=>document.getElementById('schoolList');
  const icon=(name,size=32)=>window.icon(name,size);
  let page='home', app='floor';

  function skill(event,id,title){
    let tip='Tap to start. Follow the rings.';
    if(event==='vault')tip='Hold to sprint. Tap at the board.';
    if(event==='pommel')tip='Tap in time with the swing.';
    if(event==='floor'){
      if(id==='handstand')tip='Hold and slide to balance.';
      else if(['jump','starJump','splitJump','roundoff','cartwheel','backHandspring','frontHandspring','forwardRoll','straddleJump','tuckJump'].includes(id))tip='Tap blue to start the move.';
      else tip='Hold to run. Tap when the ring closes.';
    }
    window.Hub.lesson(event,{kind:'skill',id,title,steps:[{id,text:tip}]});
  }
  function combo(index){
    const [id,title,moves]=lines[index];
    const steps=moves.map(id=>{
      const {name,input}=window.Signatures.command(id);
      return {id,text:name+' · '+input};
    });
    window.Hub.lesson('floor',{kind:'combo',id,title,steps});
  }
  function technique(event){
    const [id,title,text]=drills[event];
    window.Hub.lesson(event,{kind:'technique',id,title,steps:[{id,text}]});
  }
  function tile(action,art,title,description,style=''){
    return `<button class="sc-tile ${style}" ${action}>
      <span class="sc-art">${art}</span><span class="sc-copy"><b>${title}</b><small>${description}</small></span>
      ${icon('next',22)}</button>`;
  }
  const key=(event,kind,id)=>[event==='hbar'?'highbar':event,kind,id].join('/');
  const intro=key('floor','first','first');
  // Older saves have move medals but no lesson history. Check once, before
  // any new lessons, so a later Free Play session can't finish the tutorial.
  const saved=shell().store.get('lessons',null);
  const done=new Set(Array.isArray(saved)?saved:[]);
  if(saved===null){
    const known=new Set(Mastery.lessons('floor').filter(m=>m.tier!=='Start').map(m=>m.id));
    if(['jump','starJump','roundoff','backTuck'].every(id=>known.has(id)))done.add(intro);
    shell().store.set('lessons',[...done]);
  }
  function complete(event,plan){
    const prior=shell().store.get('lessons',[]);
    if(Array.isArray(prior))for(const id of prior)done.add(id);
    done.add(key(event,plan.kind,plan.id));
    shell().store.set('lessons',[...done]);
  }
  function nextLesson(launch=false){
    // Start with the guided midair link, then mix floor combos with
    // apparatus drills. Visit each apparatus before moving up a skill level.
    const combos=lines.map(([id,title],index)=>({id,title,index}));
    const guided=combos.findIndex(line=>line.id==='air-link');
    if(guided>0)combos.unshift(...combos.splice(guided,1));
    const events=Object.keys(drills);
    for(let i=0;i<Math.max(combos.length,events.length);i++){
      const line=combos[i], event=events[i];
      if(line && !done.has(key('floor','combo',line.id)))
        return launch ? combo(line.index) : tile('data-combo="'+line.index+'"',icon('endless',48),line.title,
          line.id==='air-link'?'Up next · Jump, flip, tumble':'Up next · Floor combo','sc-first');
      if(!event)continue;
      const [move,title]=drills[event];
      if(!done.has(key(event,'technique',move)))
        return launch ? technique(event) : tile('data-drill="'+event+'"',icon('technique',48),title,'Up next · '+shell().APP[event].n,'sc-first');
    }
    const skills=events.map(event=>Mastery.lessons(event));
    for(let i=0;i<Math.max(...skills.map(group=>group.length));i++){
      for(const [j,event] of events.entries()){
        const move=skills[j][i];
        if(move && move.tier==='Start' && !done.has(key(event,'skill',move.id)))
          return launch ? skill(event,move.id,move.title) : tile('data-skill="'+move.id+'" data-event="'+event+'"',icon('training',48),move.title,
            'Up next · '+shell().APP[event].n,'sc-first');
      }
    }
    if(launch)return shell().show('school',false);
    return tile('data-hub="arcade"',icon('trophy',48),'Training complete!','Try your moves in Arcade.','sc-first');
  }
  function home(){
    const replay=done.has(intro);
    const first=tile('data-hub="first" id="quickFlip"',icon('spin',48),'First flip',
      replay?'Play the tutorial again.':'Land your first back flip.',replay?'':'sc-first');
    return (replay?nextLesson():first)+
      tile('data-school="skill"',icon('training'),'Skill School','Learn one move at a time.')+
      tile('data-school="combo"',icon('endless'),'Combo Training','Link moves on Floor.')+
      tile('data-school="technique"',icon('technique'),'Technique drills','Master timing and control.')+
      tile('data-hub="skills"',icon('skills'),'Trick Book','Watch tricks and track medals.')+(replay?first:'');
  }
  function skills(){
    const tabs=Object.keys(drills).map(event=>`<button data-apparatus="${event}" aria-pressed="${app===event}">${shell().appSvg(event)}${shell().APP[event].n}</button>`).join('');
    const moves=window.Mastery.lessons(app).map(({id,title,tier})=>
      `<button class="sc-move" data-skill="${id}">${icon('play',21)}<b>${title}</b>${tier==='Start'?'':`<span aria-label="${tier}" title="${tier}">${icon(tier==='Diamond'?'diamond':'medal',20)}${tier}</span>`}</button>`).join('');
    return `<div class="sc-tabs" role="group" aria-label="Apparatus">${tabs}</div><div class="sc-moves">${moves}</div>`;
  }
  function combos(){
    return lines.map(([id,title,moves],i)=>tile(`data-combo="${i}"`,`<b>${i+1}</b>`,title,
      id==='air-link'?'Jump · Flip in the air · Tumble':moves.map(id=>window.Signatures.command(id).name).join(' · '))).join('');
  }
  function techniques(){
    return Object.entries(drills).map(([event,[,title]])=>tile(`data-drill="${event}"`,shell().appSvg(event),title,shell().APP[event].n)).join('');
  }
  function render(dest){
    page=dest;
    document.querySelector('#school h2').textContent=headings[dest];
    const content={home,skill:skills,combo:combos,technique:techniques}[dest]();
    list().innerHTML=`<div class="sc-grid sc-${dest}">${content}</div>`;
    list().scrollTop=0;
  }
  function choose(e){
    const button=e.target.closest('button');
    if(!button)return;
    const d=button.dataset;
    if(d.school)render(d.school);
    if(d.apparatus){
      app=d.apparatus;
      render('skill');
      list().querySelector('[aria-pressed=true]').focus({preventScroll:true});
    }
    if(d.skill)skill(d.event||app,d.skill,button.querySelector('b').textContent);
    if(d.combo)combo(Number(d.combo));
    if(d.drill)technique(d.drill);
  }
  function draw(){
    list().onclick=choose;
    render('home');
  }
  function back(){
    if(page==='home')return false;
    const prev=page;
    render('home');
    list().querySelector(`[data-school="${prev}"]`).focus();
    return true;
  }
  window.School={draw,back,skill,complete,advance:()=>nextLesson(true)};
})();
