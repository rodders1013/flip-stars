// Choices are sampled once. Release quality is always checked again on input.
// Slots run up, left, right, down, matching the shared thumb wheel.
window.finishChoices=function(app,{swing,quality=0,speed=0,combo=0,mush=false}={}){
  const choice=(id,label,big=false)=>({id,label,big});
  if(app==='floor'){
    const fast=speed>1.6 || combo>=2;
    return [fast?choice('doubleBack','Double',true):choice('backLayout','Layout'),
      choice('backPike','Pike'),choice('backFull','Full twist',true),choice('backTuck','Tuck')];
  }
  if(app==='vault'){
    return [speed>.72?choice('vaultRoche','Roche',true):choice('vaultFrontTuck','Front tuck'),
      choice('vaultFrontPike','Pike'),choice('vaultFull','Full twist'),choice('vaultHandspring','Straight')];
  }
  if(app==='pommel'){
    return [choice(mush?'mrFlairs3':'phFlairs5',mush?'3 flairs':'5 flairs',true),
      choice('phScissors2','Scissors'),choice('phScissors4','4 scissors',true),choice('stop','Step off')];
  }
  if(app==='pbars'){
    return [quality>=.8?choice('pbDoublePike','Dbl pike',true):choice('pbDoubleBack','Double',true),
      choice('pbBackPike','Pike'),choice('pbBackSalto','Back tuck'),choice('pbDismount','Step off')];
  }
  const prefix=app==='hbar'?'hb':'rg';
  // Include the approach to the window. Never wait for a later swing.
  const {x,w,E}=swing, rising=x*Math.sign(w);
  const strong=E>=.94 && Math.abs(w)>2.45 && rising>-.62 && rising<1.56;
  return [strong?choice(prefix+'FullIn','Full-in',true):choice(prefix+'DoubleBack','Double',true),
    choice(prefix+'FlyawayPike','Pike'),choice(prefix+'FullTwist','Full twist',true),
    choice(prefix+'Flyaway','Tuck')];
};

// Rings move with the shoulders. Rotations with a twist or a second
// salto need more lift than the single flyaway on the same swing.
window.finishReadiness=function(id,s,level){
  const {q,x,speed}=swingAttempt(id,s,level);
  if(!/^rg(Double|Full)/.test(id))return q;
  const width=level==='easy' ? .39 : level==='expert' ? .21 : .28;
  return Math.max(0,Math.min(1-Math.abs(x-1.405)/width,speed/2.6,(s.E-.65)/.4));
};

// Wall-clock seconds, independent of physics rate and the player's Slow-mo charge.
window.FinishClock=class {
  constructor(){this.cooldown=this.remaining=this.blend=0}
  start(){
    if(this.cooldown>0)return;
    this.remaining=2;
    this.cooldown=6;
  }
  stop(){
    if(this.remaining>0)this.blend=.22;
    this.remaining=0;
  }
  advance(dt){
    this.cooldown=Math.max(0,this.cooldown-dt);
    if(this.remaining>0){
      this.remaining-=dt;
      if(this.remaining<=0){this.remaining=0;this.blend=.22;}
      return .25;
    }
    this.blend=Math.max(0,this.blend-dt);
    const t=this.blend/.22;
    return 1-.75*t*t*(3-2*t);
  }
};
