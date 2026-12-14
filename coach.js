// First Flip and the other lessons share the same visual cues.
(() => {
  const steps = [
    { id:'jump', pad:0, text:'Tap Jump' },
    { id:'starJump', pad:0, dir:'up', text:'Tap Up, then Jump' },
    { id:'roundoff', pad:1, text:'Tap Tumble' },
    { id:'backTuck', pad:2, text:'Tap Flip' }
  ];
  const hand = `<svg aria-hidden="true" viewBox="0 0 48 56">
    <circle cx="14" cy="11" r="9" fill="#ffdc39" stroke="white" stroke-width="3"/>
    <path fill="#fff" stroke="#132755" stroke-width="2.8" stroke-linejoin="round"
      d="M10 31V11a4 4 0 0 1 8 0v12a4 4 0 0 1 8 0v2a4 4 0 0 1 8 1v2a4 4 0 0 1 8 1v7q0 8-6 14H17L3 34q-3-7 4-6Z"/>
  </svg>`;
  let index, ghost, target, waiting, held, instruction;
  function clearCue(){
    target?.classList.remove('coachTarget');
    target=null;
    ghost?.remove();
    ghost=null;
  }
  function reset(){
    clearCue();
    index=-1;
    waiting=0;
    held=false;
    instruction='';
  }
  function start(){reset();index=0}
  function point(step){
    if(!step){clearCue();return}
    const button=step.button || document.querySelector('#gymPad [data-pad="'+step.pad+'"]');
    const dir=!step.button && !step.direct && document.querySelector('#gymPad [data-dir="'+(step.dir||'')+'"]');
    const next=dir && !dir.classList.contains('picked') ? dir : button;
    if(!next || next.disabled){clearCue();return}
    if(next===target && ghost?.isConnected)return target;
    clearCue();
    target=next;
    target.classList.add('coachTarget');
    ghost=document.createElement('span');
    ghost.id='coachHand';
    ghost.setAttribute('aria-hidden','true');
    ghost.innerHTML=hand;
    target.prepend(ghost);
    return target;
  }
  // The same path draws the direction arrow and moves the fingertip.
  const gestures={
    jump:['Swipe up','M56 83 L56 19'],
    starJump:['Swipe up-right','M29 79 L82 24'],
    splitJump:['Swipe up-left','M82 79 L29 24'],
    tuckJump:['Swipe down-left','M82 24 L29 79'],
    straddleJump:['Swipe down-right','M29 24 L82 79'],
    handstand:['Swipe down','M56 19 L56 83'],
    roundoff:['Swipe right','M20 54 L89 54'],
    backHandspring:['Swipe left','M89 54 L20 54'],
    frontHandspring:['Swipe right, then up','M20 80 H81 V22'],
    flip:['Draw a circle','M53 21 A32 32 0 1 0 69 24'],
    backTuck:['Circle anticlockwise','M53 21 A32 32 0 1 0 69 24'],
    frontTuck:['Circle clockwise','M59 21 A32 32 0 1 1 43 24'],
    backPike:['Circle anticlockwise, then down','M30 49 A28 28 0 1 0 28 40 L28 98'],
    backLayout:['Circle anticlockwise, then up','M82 62 A28 28 0 1 0 84 71 L84 14'],
    tap:['Tap anywhere'], hold:['Touch and hold'], release:['Lift your finger'],
    left:['Slide left','M89 54 L20 54'], right:['Slide right','M20 54 L89 54']
  };
  function gestureArt(id){
    const path=gestures[id]?.[1];
    const trace=path?`<defs><marker id="coachArrow" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto"><path d="M0 0L3.8 2L0 4L1 2Z" fill="#ffde47"/></marker></defs>
      <path d="${path}" stroke="#ffde47" fill="none" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" marker-end="url(#coachArrow)"/>`:
      '<circle cx="56" cy="54" r="16" stroke="#ffde47" stroke-width="4" fill="#ffe15633"/>';
    const animate=path && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const position=path?path.match(/^M[\d ]+/)[0].slice(1):'56 54';
    const motion=animate?`<animateMotion path="${path}" dur="${path.includes('A')?2.2:1.6}s" keyTimes="0;.12;.82;1" keyPoints="0;0;1;1" calcMode="linear" repeatCount="indefinite"/>`:'';
    return `<svg viewBox="0 0 112 112">${trace}
      <g transform="translate(${animate?'0 0':position})">${motion}
        <g class="finger"><g transform="scale(.78) translate(-14 -11)">${hand.replace('<svg ','<svg width="48" height="56" ')}</g></g>
      </g></svg>`;
  }
  function gesture(id){
    const cue=gestures[id];
    if(!cue){clearCue();return ''}
    const [text]=cue;
    if(ghost?.isConnected && ghost.dataset.gesture===id)return text;
    clearCue();
    ghost=document.createElement('div');
    ghost.id='coachGesture';
    ghost.dataset.gesture=id;
    ghost.setAttribute('aria-hidden','true');
    ghost.innerHTML=gestureArt(id);
    document.body.append(ghost);
    return text;
  }
  function input(i,dir,down){
    if(steps[index]?.pad!==i)return;
    held=down;
    if(down){clearCue();waiting=performance.now()+1400}
  }
  function land(id,success){
    if(steps[index]?.id!==id)return;
    held=false;
    waiting=0;
    if(!success)return;
    clearCue();
    instruction='';
    if(++index===steps.length)window.Training?.firstComplete();
  }
  function hint(){
    const step=steps[index];
    if(!step)return index===steps.length?'You did it! Tap Next':'';
    const lead=(index+1)+'/'+steps.length+' · ';
    const inFlight=performance.now()<waiting || held && !window.floorPad?.idle();
    if(window.GamePadUI?.prefs().mode==='gestures'){
      if(inFlight && instruction)return instruction;
      instruction=lead+gesture(step.id==='backTuck'?'flip':step.id);
      return instruction;
    }
    if(!inFlight)point(step);
    if(inFlight && instruction)return instruction;
    const text=target?.dataset.dir===''?'Tap the centre':step.dir && target?.dataset.pad?'Tap Star jump':step.text;
    instruction=lead+text;
    return instruction;
  }
  window.PadCoach={start,reset,land,hint,input,point,gesture,gestureArt,gestureLabel:id=>gestures[id]?.[0]};
})();
