// The school teaches one skill, one technique or one sequence at a time.
(() => {
  const drills = {
    floor: ['backTuck','Stick the landing'],
    pommel: ['mrCircles','Find the rhythm'],
    rings: ['rgSupport','Steady support'],
    vault: ['vaultHandspring','Time the push'],
    pbars: ['pbLsit','Hold the L-sit'],
    highbar: ['hbFlyaway','Time the release']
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
  const gestures=()=>GamePadUI.prefs().mode==='gestures';
  function controls(){
    const swipe=gestures();
    return `<div class="sc-controls" role="group" aria-label="Training controls">
      <button data-style="buttons" aria-pressed="${!swipe}">
        <svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12"/><circle cx="14" cy="14" r="4"/><path d="M14 2v4m0 16v4M2 14h4m16 0h4"/></svg>
        Control wheel
      </button>
      <button data-style="gestures" aria-pressed="${swipe}">
        <svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="5" cy="21" r="3"/><path d="M9 19C16 16 10 4 25 7m-5-5 5 5-5 5"/></svg>
        Gestures
      </button>
    </div>`;
  }

  function skill(event,id,title){
    window.Hub.lesson(event,{kind:'skill',id,title});
  }
  function combo(index){
    const [id,title,moves]=lines[index];
    const steps=moves.map(id=>{
      const {button,dir}=window.Signatures.command(id);
      return {id,pad:button,dir};
    });
    window.Hub.lesson('floor',{kind:'combo',id,title,steps});
  }
  function technique(event,fromMeet=false){
    const [id,title]=drills[event];
    window.Hub.lesson(event,{kind:'technique',id,title,fromMeet});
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
    ClubPath.complete(event,plan);
  }
  function unfinished(event,move){
    return move.tier==='Start' && !done.has(key(event,'skill',move.id));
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
          line.id==='air-link'?(gestures()?'Up next · Swipe up, circle, swipe right':'Up next · Jump, flip, tumble'):'Up next · Floor combo','sc-first');
      if(!event)continue;
      // Learn to generate momentum before attempting a release.
      if(event==='highbar'){
        const swing=Mastery.lessons(event).find(m=>['hbSwing','hbGiant'].includes(m.id) && unfinished(event,m));
        if(swing){
          const title=swing.id==='hbSwing'?'Build your swing':'Giant swing';
          return launch ? skill(event,swing.id,title) : tile('data-skill="'+swing.id+'" data-event="highbar"',icon('swing',48),title,'Up next · High bar','sc-first');
        }
      }
      const [move,title]=drills[event];
      if(!done.has(key(event,'technique',move)))
        return launch ? technique(event) : tile('data-drill="'+event+'"',icon('technique',48),title,'Up next · '+shell().APP[event].n,'sc-first');
    }
    const skills=events.map(event=>Mastery.lessons(event));
    for(const level of Mastery.levels){
      const rows=skills.map(moves=>moves.filter(move=>move.level===level));
      for(let i=0;i<Math.max(...rows.map(row=>row.length));i++){
        for(const [j,event] of events.entries()){
          const move=rows[j][i];
          if(move && unfinished(event,move))
            return launch ? skill(event,move.id,move.title) : tile('data-skill="'+move.id+'" data-event="'+event+'"',icon('training',48),move.title,
              'Up next · '+shell().APP[event].n+' · '+level,'sc-first');
        }
      }
    }
    if(launch)return shell().show('school',false);
    return tile('data-hub="arcade"',icon('trophy',48),'Training complete!','Try your moves in Arcade.','sc-first');
  }
  function home(){
    const replay=done.has(intro);
    const first=tile('data-hub="first" id="quickFlip"',icon('spin',48),'First flip',
      gestures()?'Swipe up to jump. Circle to flip.':GamePadUI.prefs().lefty?'Right to move · Left wheel for tricks':'Left to move · Right wheel for tricks',replay?'':'sc-first');
    return (replay?nextLesson():first)+
      tile('data-school="skill"',icon('training'),'Skill School','Pick any move, from Beginner to Elite.')+
      tile('data-school="combo"',icon('endless'),'Combo Training',gestures()?'Link swipes and circles on Floor.':'Link moves on Floor.')+
      tile('data-school="technique"',icon('technique'),'Technique drills','Master timing and control.')+
      tile('data-hub="skills"',icon('skills'),'Trick Book','Watch tricks and track medals.')+(replay?first:'');
  }
  function skills(){
    const tabs=Object.keys(drills).map(event=>`<button data-apparatus="${event}" aria-pressed="${app===event}">${shell().appSvg(event)}${shell().APP[event].n}</button>`).join('');
    const moves=Mastery.lessons(app);
    const suggested=moves.find(move=>unfinished(app,move));
    const links=Mastery.levels.map(level=>`<button data-jump="${level}">${level}</button>`).join('');
    const groups=Mastery.levels.map(level=>{
      const row=moves.filter(move=>move.level===level);
      const total=row.filter(move=>!unfinished(app,move)).length;
      const cards=row.map(move=>{
        const {id,tier}=move;
        const title=id==='hbSwing'?'Build your swing':move.title;
        const badge=tier!=='Start'?icon(tier==='Diamond'?'diamond':'medal',20)+tier:
          move===suggested?'Up next':unfinished(app,move)?'':icon('check',20)+'Done';
        return `<button class="sc-move" data-skill="${id}">${icon('play',21)}<b>${title}</b><span>${badge}</span></button>`;
      }).join('');
      return `<section><h3 tabindex="-1" id="sc-${level}">${level}<small>${total} / ${row.length}</small></h3><div class="sc-moves">${cards}</div></section>`;
    }).join('');
    return `<div class="sc-tabs" role="group" aria-label="Apparatus">${tabs}</div>
      <nav class="sc-links" aria-label="Jump to skills">${links}</nav>${groups}`;
  }
  function combos(){
    return lines.map(([id,title,moves],i)=>tile(`data-combo="${i}"`,`<b>${i+1}</b>`,title,
      id==='air-link'?(gestures()?'Swipe up · Circle in the air · Swipe right':'Jump · Flip in the air · Tumble'):moves.map(id=>window.Signatures.command(id).name).join(' · '))).join('');
  }
  function techniques(){
    return Object.entries(drills).map(([event,[,title]])=>tile(`data-drill="${event}"`,shell().appSvg(event),title,shell().APP[event].n)).join('');
  }
  function render(dest){
    page=dest;
    document.querySelector('#school h2').textContent=headings[dest];
    const content={home,skill:skills,combo:combos,technique:techniques}[dest]();
    list().innerHTML=`${controls()}<div class="sc-grid sc-${dest}">${content}</div>`;
    list().scrollTop=0;
  }
  function choose(e){
    const button=e.target.closest('button');
    if(!button)return;
    const d=button.dataset;
    if(d.style)GamePadUI.set({mode:d.style});
    if(d.school)render(d.school);
    if(d.jump){
      const section=document.getElementById('sc-'+d.jump);
      section.focus({preventScroll:true});
      section.scrollIntoView({block:'start'});
    }
    if(d.apparatus){
      app=d.apparatus;
      render('skill');
      list().querySelector('[data-apparatus][aria-pressed=true]').focus({preventScroll:true});
    }
    if(d.skill)skill(d.event||app,d.skill,button.querySelector('b').textContent);
    if(d.combo)combo(Number(d.combo));
    if(d.drill)technique(d.drill);
  }
  // The settings dialog and Free Play can also change the saved style.
  window.addEventListener('padprefs',()=>{
    if(!document.querySelector('#school.on'))return;
    const mode=gestures()?'gestures':'buttons';
    if(list().querySelector(`[data-style="${mode}"][aria-pressed=true]`))return;
    const focus=list().contains(document.activeElement) && document.activeElement.dataset.style;
    const y=list().scrollTop;
    render(page);
    list().scrollTop=y;
    if(focus)list().querySelector(`[data-style="${mode}"]`).focus({preventScroll:true});
  });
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
  window.School={draw,back,skill,technique,complete,advance:()=>nextLesson(true)};
})();
