// In-game lessons. Progress comes from judged landings, never from tapping a control.
(() => {
  const el=id=>document.getElementById(id);
  const bar=document.createElement('div');
  bar.id='lessonBar';
  bar.hidden=true;
  bar.innerHTML=`<div id="lessonInfo"><b></b><span aria-live="polite"></span></div>
    <div id="lessonActions">
      <button id="lessonSlow" aria-label="Slow motion" aria-pressed="false">${icon('time',21)}<span>Slow</span></button>
      <button id="lessonRetry"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3"/></svg>Restart</button>
    </div>
    <div id="lessonComplete" hidden>
      <strong role="status">${icon('trophy',27)}Lesson complete!</strong>
      <button id="lessonPrize" hidden></button>
      <button id="lessonAgain">Try again</button>
      <button id="lessonFinish">Next lesson</button>
    </div>`;
  el('top').append(bar);
  const panel=el('lessonComplete');
  let revealAt;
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
    panel.hidden=true;
    offerBag(null);
    panel.querySelector('strong').lastChild.textContent='Lesson complete!';
    index=0;hit=false;feedback='';lastGrade='';
    bar.classList.remove('nailed');
    window.StudioRun?.start(lesson);
    PadCoach.reset();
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
    el('lessonAgain').onclick=el('lessonRetry').onclick=retry;
    finish=end;
    write(el('lessonFinish'),lesson.studio?'See results':lesson.fromMeet?'Back to meet':'Next lesson');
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
    if(!completed && !lesson.studio)parent.postMessage({type:'gym:lessonComplete',apparatus:app,kind:lesson.kind,id:lesson.id},location.origin);
    hit=completed=true;
    revealAt=performance.now()+400;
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
    if(['hbKovacs','hbGienger','hbTkatchev'].includes(move.id)){feedback='Caught the bar!';return}
    if(move.id==='hbGripChange'){feedback='Grip changed!';return}
    if(move.id==='hbPirouette'){feedback='Turn complete!';return}
    if(move.id==='hbStalder'||move.id==='hbEndo'){feedback='Full circle!';return}
    if(move.id==='hbGiant'){feedback='All the way around!';return}
    if(/Swing$/.test(move.id)){feedback='Great swing!';return}
    feedback=combo?'Combo landed!':app==='pommel'?'In rhythm!':hold?'Steady hold!':move.clean?'Clean landing!':'You did it!';
  }
  function correction(g){
    const p=g.pass2;
    if(p?.balk)return 'Keep holding until the board';
    if(p?.noBoard)return 'Tap when the board ring closes';
    if(p?.noBlock)return 'Press on the table ring, then hold';
    if(g.releaseTip)return g.releaseTip;
    if(p?.noCommit)return 'Hold through take-off';
    if(window.GamePadUI?.prefs().mode!=='gestures' && !p?.inSalto && !p?.holdT){
      if(app==='pommel')return 'Keep circling the stick';
      if(p?.app2)return 'Rock the stick with the glow';
    }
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
  function tip(g,body,beat,open,held,manual){
    const p=g.pass2;
    if(hit){PadCoach.point();return feedback||'You did it!'}
    if(lesson.kind==='first')return PadCoach.hint();
    const gestures=window.GamePadUI?.prefs().mode==='gestures';
    if(lesson.kind==='combo'){
      if(body.ragdoll){PadCoach.point();return 'Back up in a moment'}
      if(lesson.id==='air-link'){
        if(floorPad.queued() || body.skill==='roundoff' && !floorPad.idle()){
          PadCoach.point();return 'Watch your combo';
        }
        if(gestures){
          if(index || floorPad.flipped())return PadCoach.gesture('roundoff');
          if(floorPad.air())return PadCoach.gesture('flip')+' · Take your time';
          return (feedback?feedback+' · ':'')+PadCoach.gesture('jump');
        }
        if(index || floorPad.flipped()){PadCoach.point({pad:1});return 'Tap Tumble'}
        if(floorPad.air()){PadCoach.point({pad:2});return 'Tap Flip · Take your time'}
        PadCoach.point({pad:0});
        return (feedback?feedback+' · ':'')+'Tap Jump';
      }
      const next=lesson.steps[index];
      if(lesson.studio && floorPad.balancing()){
        if(gestures)PadCoach.gesture('hold');else PadCoach.point({pad:3,direct:true});
        return gestures?'Hold and slide to balance':'Hold centre to balance';
      }
      if(lesson.studio && StudioRun.performing){PadCoach.point();return StudioRun.tip(index,feedback)}
      if(!floorPad.idle()){PadCoach.point();return 'Watch the landing'}
      if(gestures)return (feedback?feedback+' · ':'')+PadCoach.gesture(next.id);
      const target=PadCoach.point(next);
      const direction=target?.dataset.dir;
      const label=direction===undefined?target?.dataset.move:direction?direction[0].toUpperCase()+direction.slice(1):'Centre';
      return (feedback?feedback+' · ':'')+(label?'Tap '+label:'Get ready');
    }
    const starting=g.onPress || g.onTap;
    const hold=el('mainTxt').textContent==='HOLD';
    const ring=beat && !beat.done && beat.at-g.time<=beat.lead;
    const balance=p?.holding || g.hold2?.on;
    if(!gestures){
      const lefty=window.GamePadUI?.prefs().lefty;
      const stick=lefty?'Right stick':'Left stick';
      const arrow=dir=>PadCoach.point({button:document.querySelector('#gymPad [data-dir="'+dir+'"]')});
      const {x,y}=window.GamePadUI?.motion?.()||{x:0,y:0};
      if(app==='floor' && g.runSide && ring && el('mainTxt').textContent==='PUNCH'){
        PadCoach.point({pad:3,direct:true});
        return el('approach').classList.contains('hot')?'Hold Punch now!':'Hold Punch on the ring';
      }
      if(app==='floor' && g.runSide && (starting || g.phase==='run' && !ring && !p?.inSalto && !p?.tookOff)){
        const dir=g.runSide<0?'left':'right';
        if(x*g.runSide<.3){arrow(dir);return stick+' · Push '+dir+' to run'}
        PadCoach.point();return 'Keep running · Watch the ring';
      }
      if(app==='vault' && (starting || g.phase==='run' && !ring && !p?.boardGraded)){
        if(x<.3){arrow('right');return stick+' · Push right to run'}
        PadCoach.point();return 'Keep running · Watch the board';
      }
      if(['pommel','pbars','rings','hbar'].includes(app) && !balance && !p?.inSalto &&
          !g.retry && !body.ragdoll && (starting || g.phase==='swing')){
        if(starting && lesson.id==='hbGiant'){arrow('right');return stick+' · Swing all the way around'}
        if(starting){arrow('right');return stick+(app==='pommel'?' · Push to start':' · Push to swing')}
        PadCoach.point();
        if(app==='pommel')return manual?'Circle the stick with the glow':Math.hypot(x,y)>.3?'Keep circling the stick':'Circle the stick or hold a side';
        if(lesson.id==='hbGiant')return manual?'Follow the arrows on the stick':'Hold either side through the giant';
        if(p?.elKicks>0 && p.choice?.dis)return 'Get ready to hold for the flip';
        if(manual)return 'Follow the arrows on the stick';
        return p?.elKicks>0?'Higher! Follow the glow':'Hold or rock side to side';
      }
    }
    if(gestures){
      if(g.retry || body.ragdoll || g.phase==='after'){
        PadCoach.point();return correction(g);
      }
      if(starting){
        if(!hold)return PadCoach.gesture('tap')+' to start';
        return PadCoach.gesture('hold')+(g.phase==='waitPress'?' to balance':' to run');
      }
      if(balance){
        const x=body.wobble||0;
        if(!held)return PadCoach.gesture('hold')+' to balance';
        if(Math.abs(x)<.32){PadCoach.gesture('hold');return 'Hold steady'}
        return PadCoach.gesture(x>0?'left':'right')+' a little';
      }
      if(ring){
        const hot=el('approach').classList.contains('hot');
        const keep=app==='vault' && p.boardGraded && !held;
        PadCoach.gesture(keep?'hold':'tap');
        const action=held?(navigator.maxTouchPoints>1?'Tap with another finger':'Press again'):keep?'Touch and hold':'Tap';
        return action+(hot?' now!':' on green');
      }
      if(p?.tookOff){
        if(open && held){PadCoach.gesture('release');return 'Lift your finger now!'}
        if(held){PadCoach.gesture('hold');return 'Hold until the bar turns green'}
        PadCoach.point();return 'Watch the landing';
      }
      if(p?.inSalto || g.phase==='run' || g.phase==='hold'){
        PadCoach.gesture('hold');
        return g.phase==='run'?'Keep holding to run':g.phase==='hold'?'Hold through the lift':'Hold to spin';
      }
      PadCoach.point();
    }
    let pad=null;
    if(starting)pad=hold?3:0;
    else if(balance && !held)pad=3;
    else if(ring)pad=app==='vault' && p.boardGraded && !held?3:0;
    if(!gestures)PadCoach.point(pad===null?null:{pad,direct:true});
    if(g.retry || body.ragdoll || g.phase==='after')return correction(g);
    if(starting){
      if(hold)return g.phase==='waitPress'?'Press Hold to balance':'Press Hold to run';
      return 'Tap Start';
    }
    if(g.phase==='prep')return 'Get ready';
    if(balance){
      const x=body.wobble||0;
      return Math.abs(x)<.32?'Hold the centre':x>0?'Slide left a little':'Slide right a little';
    }
    if(ring){
      const tap=app==='vault'&&p.boardGraded&&!held?'Press and hold':'Tap';
      return el('approach').classList.contains('hot')?tap+' now!':tap+' when the ring closes';
    }
    if(p?.tookOff)return open?'Release now!':held?'Hold until the bar turns green':'Open out for the landing';
    if(app==='pommel')return gestures?'Follow the rhythm · One tap per ring':'Circle the stick';
    if(app==='vault')return p.boardGraded?'Press again at the table':'Hold for speed · Tap at the board';
    if(p?.inSalto)return 'Hold to spin';
    if(g.phase==='run')return 'Hold for speed · Tap each ring';
    if(g.phase==='hold')return 'Keep holding through the lift';
    if(p?.choice?.dis)return gestures?'Tap on the swing · Hold to dismount':'Swing with the stick · Hold to dismount';
    if(app==='rings'||app==='pbars')return 'Get ready to hold and balance';
    if(app==='hbar')return gestures?'Tap at the bottom of each swing':'Follow the stick arrows';
    return 'Watch the landing';
  }
  function draw(g,body,beat,open,held,manual){
    if(!lesson || g.phase==='end')return;
    // Give the gymnast a beat to finish the landing before swapping out the wheels.
    if(hit && panel.hidden && !body.ragdoll && performance.now()>=revealAt)panel.hidden=false;
    lastGrade=g.grades?.at(-1)||'';
    const count=lesson.kind==='combo'?Math.min(index+1,lesson.steps.length)+' / '+lesson.steps.length+' · ':'';
    write(title,count+(lesson.id==='hbSwing'?'Build your swing':lesson.title||'First flip'));
    write(line,tip(g,body,beat,open,held,manual));
  }
  function offerBag(open){
    const button=el('lessonPrize');
    button.hidden=!open;
    button.onclick=open;
    if(open) button.innerHTML=icon('bag',25)+'First flip! Open bag';
  }
  window.Training={
    offerBag,
    get active(){return !!lesson},
    get finished(){return !panel.hidden || !!(lesson?.studio && hit)},
    end(){advance=false;finish()},
    get kind(){return lesson?.kind},
    get airLink(){return lesson?.id==='air-link'},
    get scale(){return slow?0.5:1},
    get drill(){return lesson && ['skill','technique'].includes(lesson.kind)?lesson.id:null},
    showXP(xp,venue){
      const prize=el('lessonPrize');
      if(!prize.hidden)prize.lastChild.textContent='Open bag · +'+xp+' XP';
      panel.querySelector('strong').lastChild.textContent=(venue?venue+' unlocked!':'Landed!')+(xp?' +'+xp+' XP':'');
    },
    firstComplete(){if(lesson?.kind==='first')success()},
    start,draw,land,waitForFlip,
    attempt(){attempts++;reset()},
    result:()=>({id:lesson.id,kind:lesson.kind,title:lesson.title,complete:completed,advance,attempts})
  };
})();
