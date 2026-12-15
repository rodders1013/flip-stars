// Choices are sampled once. Release quality is always checked again on input.
// Slots run up, left, right, down, matching the shared thumb wheel.
function standardFinish(app,{swing,quality=0,speed=0,combo=0,mush=false}={}){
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

window.finishChoices=function(app,context={}){
  const picks=standardFinish(app,context);
  const {level=1,speed=0,combo=0,quality=0,swing}=context;
  if(level<4)return picks;
  const gold=(i,id,label)=>{picks[i]={id,label,big:true,super:true}};
  if(app==='floor' && (speed>1.6 || combo>=2)){
    gold(2,'tripleBackFull','Twist triple');
    if(level===5)gold(0,'quadBack','Quad');
  }
  if(app==='vault' && speed>.72)gold(0,'vaultSuperman','Superman');
  if(app==='pommel')gold(0,'phHelicopter','Helicopter');
  if(level===5 && app==='pbars' && quality>=.75)gold(0,'pbDoubleFull','Dbl full');
  if(level===5 && app==='rings' && swing.E>.9)gold(0,'rgStarDoubleFull','Dbl full');
  if(level===5 && app==='hbar' && swing.E>.95)gold(0,'hbDoubleDouble','Dbl double');
  return picks;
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
