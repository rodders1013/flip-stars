// In-game lessons. Progress comes from judged landings, never from tapping a control.
(() => {
  const el=id=>document.getElementById(id);
  const bar=document.createElement('div');
  bar.id='lessonBar';
  bar.hidden=true;
  bar.innerHTML=`<div id="lessonInfo"><b></b><span aria-live="polite"></span></div>
    <button id="lessonSlow" aria-label="Slow motion" aria-pressed="false">${icon('time',21)}<span>Slow</span></button>
    <button id="lessonRetry"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3"/></svg>Retry</button>
    <button id="lessonFinish">${icon('check',21)}End</button>`;
  el('top').append(bar);
  const title=bar.querySelector('b'), line=bar.querySelector('#lessonInfo span');
  const write=(node,s)=>{if(node.textContent!==s)node.textContent=s};
  const alias=id=>({phCircles:'mrCircles',phFlairs3:'mrFlairs3'})[id]||id;
  let lesson, advance, finish, app, slow, index, completed, hit, feedback, attempts, lastGrade;
  function speed(value){
    slow=value;
    el('lessonSlow').setAttribute('aria-pressed',String(value));
    el('lessonSlow').querySelector('span').textContent=value?'0.5×':'Slow';
  }
  function reset(){
    advance=false;
    el('lessonFinish').lastChild.textContent='End';
    index=0;hit=false;feedback='';lastGrade='';
    bar.classList.remove('nailed');
    delete document.body.dataset.airCue;
  }
  function start(plan,event,retry,end){
    lesson=['skill','technique','combo','first'].includes(plan?.kind)?plan:null;
    app=event;
    bar.hidden=!lesson;
    document.body.dataset.lesson=lesson?.kind||'';
    speed(false);
    attempts=0;completed=false;
    reset();
    if(!lesson)return;
    el('lessonRetry').onclick=()=>{reset();retry()};
    finish=end;
    el('lessonFinish').onclick=finishLesson;
    write(title,lesson.title||'First flip');
    write(line,'');
  }
  el('lessonSlow').onclick=()=>speed(!slow);
  function finishLesson(){
    advance=hit;
    finish();
  }
  function success(){
    if(!completed)parent.postMessage({type:'gym:lessonComplete',apparatus:app,kind:lesson.kind,id:lesson.id},location.origin);
    hit=completed=true;
    el('lessonFinish').lastChild.textContent='Next';
    bar.classList.add('nailed');
  }
  function land(move,started){
    if(!lesson||lesson.kind==='first'||hit)return;
    const combo=lesson.kind==='combo';
    const steps=lesson.steps||[];
    const target=steps[index]?.id||lesson.id;
    if(!combo && alias(move.id)!==alias(target))return;
    if(!move.success||move.fall){
      index=0;
      feedback=combo?'Try the first move again':'';
      return;
    }
    if(combo){
      if(lesson.id==='air-link' && move.id==='backTuck' && started!=='jump'){
        index=0;feedback='Jump first';return;
      }
      if(move.id===target)index++;
      else index=move.id===steps[0]?.id?1:0;
      feedback=index?'':'Start again';
      if(index<steps.length)return;
    }
    success();
    const hold=/^(handstand|rg(Support|Cross|Inverted|PikeInverted|Lsit)|pb(Lsit|Handstand))$/.test(move.id);
    feedback=combo?'Combo landed!':app==='pommel'?'In rhythm!':hold?'Steady hold!':move.clean?'Clean landing!':'You did it!';
  }
  function correction(g){
    const p=g.pass2;
    if(p?.balk)return 'Keep holding until the board';
    if(p?.noBoard)return 'Tap when the board ring closes';
    if(p?.noBlock)return 'Press on the table ring, then hold';
    if(g.releaseTip)return g.releaseTip;
    if(p?.noCommit)return 'Hold through take-off';
    if(lastGrade==='EARLY'||lastGrade==='TOO EARLY')return 'Wait for the ring to shrink';
    if(lastGrade==='LATE'||lastGrade==='TOO LATE')return 'Tap a little sooner';
    if(lastGrade==='MISS')return 'Try Slow and tap on green';
    if(app==='pommel')return 'One tap for each circle';
    if(g.hold2||p?.holdT)return 'Hold and slide towards the middle';
    return 'Try again at half speed';
  }
  // This lesson waits at the top of the jump. The next choice resumes
  // physics immediately. No timer, automatic flip or credit for waiting.
  function waitForFlip(){
    return lesson?.id==='air-link' && !hit && !index && floorPad.air() &&
      !floorPad.decided() && !floorPad.queued();
  }
  function tip(g,body,beat,open,held){
    const p=g.pass2;
    if(lesson.kind==='first'){
      const guide=el('coachSkip');

      return hit?'Lesson complete!':guide?'Follow the move guide':'Try a flip or tap Retry';
    }
    if(hit)return feedback+'  ·  Retry or Next';
    if(lesson.kind==='combo'){
      if(body.ragdoll)return 'Back up in a moment';
      if(lesson.id==='air-link'){
        if(floorPad.queued() || body.skill==='roundoff' && !floorPad.idle())return 'Watch your combo';
        if(index || floorPad.flipped())return 'Tap Tumble to link the next move';
        if(floorPad.air())return 'Tap Flip · Take your time';
        return (feedback?feedback+' · ':'')+'Tap Jump';
      }
      const next=lesson.steps?.[index];
      if(next && /Tuck|Layout/.test(next.id) && !GamePadUI.prefs().landing){
        if(held)return open?'Release now!':'Hold until green';
        return next.text.replace('Flip','Hold Flip');
      }
      return (feedback?feedback+' · ':'')+(next?.text||'Choose your next move');
    }
    if(g.retry || body.ragdoll || g.phase==='after')return correction(g);
    if(g.phase==='ready'||g.phase==='prep'||g.phase==='waitPress'){
      return lesson.steps?.[0]?.text || (app==='vault'?'Hold to sprint':'Tap to begin');
    }
    if(p?.holding||g.hold2?.on){
      const x=body.wobble||0;
      return Math.abs(x)<.32?'Hold steady for two seconds':x>0?'Slide left a little':'Slide right a little';
    }
    if(beat&&!beat.done && beat.at-g.time<=beat.lead){
      const tap=app==='vault'&&p.boardGraded?'Press and hold':'Tap';
      return el('approach').classList.contains('hot')?tap+' now!':tap+' when the ring closes';
    }
    if(p?.tookOff)return open?'Release now!':held?'Hold until the bar turns green':'Open out for the landing';
    if(app==='pommel')return 'Follow the rhythm · One tap per ring';
    if(app==='vault')return p.boardGraded?'Press again at the table':'Hold for speed · Tap at the board';
    if(p?.inSalto)return 'Hold to tuck';
    if(g.phase==='run')return 'Hold for speed · Tap each ring';
    if(g.phase==='hold')return 'Keep holding through the lift';
    if(p?.choice?.dis)return 'Tap on the swing · Hold to dismount';
    if(app==='rings'||app==='pbars')return 'Get ready to hold and balance';
    if(app==='hbar')return 'Tap at the bottom of each swing';
    return 'Watch the landing';
  }
  function draw(g,body,beat,open,held){
    if(!lesson || g.phase==='end')return;
    lastGrade=g.grades?.at(-1)||'';
    const count=lesson.kind==='combo'?Math.min(index+1,lesson.steps.length)+' / '+lesson.steps.length+' · ':'';
    write(title,count+(lesson.title||'First flip'));
    write(line,tip(g,body,beat,open,held));
    if(lesson.id==='air-link'){
      const cue=hit||floorPad.queued()||body.skill==='roundoff'&&!floorPad.idle()?''
        :index||floorPad.flipped()?'tumble':floorPad.air()?'flip':'jump';
      if(document.body.dataset.airCue!==cue)document.body.dataset.airCue=cue;
    }
  }
  window.Training={
    get active(){return !!lesson},
    get kind(){return lesson?.kind},
    get scale(){return slow?0.5:1},
    get drill(){return lesson && ['skill','technique'].includes(lesson.kind)?lesson.steps?.[0]?.id||lesson.id:null},
    next(){if(hit)finishLesson()},
    firstComplete(){if(lesson?.kind==='first')success()},
    start,draw,land,waitForFlip,
    attempt(){attempts++;reset()},
    result:()=>({id:lesson.id,kind:lesson.kind,title:lesson.title,complete:completed,advance,attempts})
  };
})();
