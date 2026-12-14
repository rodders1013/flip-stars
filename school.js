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
  function home(){
    return tile('data-hub="first" id="quickFlip"',icon('spin',48),'First flip','Land your first back flip.','sc-first')+
      tile('data-school="skill"',icon('training'),'Skill School','Learn one move at a time.')+
      tile('data-school="combo"',icon('endless'),'Combo Training','Link moves on Floor.')+
      tile('data-school="technique"',icon('technique'),'Technique drills','Master timing and control.')+
      tile('data-hub="skills"',icon('skills'),'Trick Book','Watch tricks and track medals.');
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
    if(d.skill)skill(app,d.skill,button.querySelector('b').textContent);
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
  window.School={draw,back,skill};
})();
