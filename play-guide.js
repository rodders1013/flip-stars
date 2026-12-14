// Optional play cues use the same wheel sectors and traced paths as Training.
// The guide only displays advice. All moves still need the player's input.
(() => {
  const ids = new Map(Signatures.ids.map(id=>[Signatures.command(id).name,id]));
  // These can be landed cleanly from rest, unlike many tumbling links.
  const combo = ['jump','backTuck','frontTuck','backLayout','backPike'];
  const names = new Map(combo.map(id=>[id,Signatures.command(id).name]));
  const isDone = (goal,f)=>goal.done || (goal.k==='combo'?f.best:goal.k==='score'?f.points:
    goal.k==='variety'?f.different?.size:goal.k==='neat'?f.log.filter(l=>l.pts && l.clean).length:0)>=goal.need;
  function target(goal,f){
    if(!goal || isDone(goal,f))return;
    if(goal.k==='combo')return combo.find(id=>!f.chain?.includes(names.get(id)));
    if(['neat','score','variety'].includes(goal.k)){
      const fresh=combo.find(id=>!f.different?.has(names.get(id)));
      return fresh || combo[f.log.length%combo.length];
    }
    return ids.get(goal.name);
  }
  function instruction(id,gesture){
    if(gesture)return PadCoach.gestureLabel(id);
    const command=Signatures.command(id);
    if(!command)return;
    const selected=GamePadUI.direction();
    if(selected !== command.dir)return command.dir?command.input:'Tap centre · '+command.key;
    return 'Tap '+floorPad.labels(selected)[command.button];
  }
  function text(goal,f,gesture,link){
    if(goal && isDone(goal,f))return 'Done · Pause to finish';
    const id=target(goal,f) || f.arcade?.suggestion;
    if(!id)return goal?'Pause · Trick Book':'';
    if(goal?.name==='Round-off'){
      if(link)return gesture?'Circle anticlockwise now':'Tap Flip now';
      return gesture?'Swipe right, then circle back':'Tap Tumble, then Flip';
    }
    const hint=instruction(id,gesture);
    if(!hint)return '';
    return goal?hint:'Secret · '+hint;
  }
  function point(id,gesture){
    if(gesture)return PadCoach.gesture(id);
    const command=Signatures.command(id);
    PadCoach.point(command && {pad:command.button,dir:command.dir});
  }
  function floor(goal,f,gesture,link,tip){
    if(gesture && !goal && !f.arcade?.suggestion)return PadCoach.gesture(tip==='tumble'?'roundoff':tip);
    if(!goal && Signatures.hint())return PadCoach.point();
    const id=link?'backTuck':target(goal,f) || (!goal && f.arcade?.suggestion);
    if(id)return point(id,gesture);
    if(!goal && !f.log.length && !GamePadUI.direction())return point('jump',gesture);
    PadCoach.point();
  }
  window.PlayGuide={text,floor};
})();
