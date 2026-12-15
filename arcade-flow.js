// One meter per run. Only scored moves feed it. Simulation time excludes pauses.
window.ArcadeFlow=class {
  static names=['','Ready','Flow','Flying','Superstar','Unstoppable'];
  level=1;
  history=[];
  streak=0;
  decay=0;
  best=null;
  peak=0;
  air=0;
  start=0;
  begin(frame){
    this.start=frame;
    this.air=this.peak=0;
  }
  sample(time,dt,state,y){
    if(state.phase==='air'){
      this.peak=Math.max(this.peak,y);
      this.air+=dt;
    }
    if(this.level>1 && time>=this.decay && state.phase!=='air'){
      this.level--;
      this.streak=0;
      this.decay=time+5;
      this.history.shift();
      return true;
    }
    return false;
  }
  land(move,time,points,combo,frame,result,exit){
    if(move.fall){
      this.level=1;
      this.streak=0;
      this.history=[];
      return;
    }
    if(!move.success || !move.scored || move.repeat)return;
    const key=move.id||move.name;
    const grade=result?.grade;
    const recovery=result?.luckySave?100:grade==='Saved'?50:grade==='Rollout'?25:0;
    if(!this.history.includes(key) && !recovery){
      this.level=Math.min(5,this.level+1);
      this.streak++;
      this.decay=time+14;
    }
    if(grade==='Rollout'){
      this.level=Math.max(1,this.level-1);
      this.streak=0;
    }
    this.history.push(key);
    if(this.history.length>2)this.history.shift();
    const flight=!move.automatic && this.air>.08;
    const turns=flight?Math.floor(Math.abs(result?.actual?.saltos??result?.saltos??0)+.12):0;
    const stats={combo,streak:this.streak,recovery,dismount:exit?points:0,
      height:flight?this.peak:0,airtime:flight?this.air:0,rotations:turns};
    const worth=points+turns*70+recovery+(exit?50:0);
    if(!move.automatic && (!this.best || worth>this.best.worth)){
      this.best={worth,start:Math.max(0,this.start-5,frame-82),end:frame+8,name:move.name};
    }
    return stats;
  }
};
