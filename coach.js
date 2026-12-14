// First Flip uses the same tap targets as the rest of Training.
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
    const button=document.querySelector('#gymPad [data-pad="'+step.pad+'"]');
    const dir=!step.direct && document.querySelector('#gymPad [data-dir="'+(step.dir||'')+'"]');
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
    if(!inFlight)point(step);
    if(inFlight && instruction)return instruction;
    const text=target?.dataset.dir===''?'Tap the centre':step.dir && target?.dataset.pad?'Tap Star jump':step.text;
    instruction=lead+text;
    return instruction;
  }
  window.PadCoach={start,reset,land,hint,input,point};
})();
