// Read a real arc around the stick. A jump straight across its centre is
// not a half-turn. Count either winding, with a short grace on finger lift.
window.HorseMotion = class {
  constructor(difficulty){
    this.expert=difficulty==='expert';
    this.easy=difficulty==='easy' || difficulty==='crazy';
    this.buffer=this.expert ? .1:this.easy ? .4:.25;
    this.held=false;
    this.arc=0;
    this.lastTurn=this.lastHeld=this.hit=-Infinity;
    this.quality=0;
  }
  sample(t,{x,y}){
    const held=Math.hypot(x,y)>.32;
    const fresh=held && !this.held;
    if(held){
      const a=Math.atan2(y,x);
      if(fresh){
        this.start=t;
        if(t-this.lastHeld>this.buffer)this.arc=0;
      }else{
        const d=Math.atan2(Math.sin(a-this.angle),Math.cos(a-this.angle));
        if(Math.abs(d)<1.9 && Math.abs(d)>.001){
          this.arc=Math.max(-7,Math.min(7,this.arc+d));
          this.lastTurn=t;
        }
      }
      this.lastHeld=t;
      this.angle=a;
      this.x=x;
    }
    this.held=held;
    if(t-this.lastTurn>.25+this.buffer)this.arc=0;
    return fresh;
  }
  grade(t){
    if(t-this.lastHeld>this.buffer)return;
    const fraction=Math.abs(this.arc)/(2*Math.PI);
    const q=fraction>=.72?1:fraction>=.42 ? .85:fraction>=.22 ? .6:
      !this.expert && this.lastHeld-this.start>=.12 ? .65:0;
    if(!q)return;
    this.arc=0;
    this.hit=t;
    this.quality=q;
    return {q,label:q===1?'PERFECT':q>=.8?'GOOD':'STEADY',cls:q>=.8?'good':'ok'};
  }
  guide(t,phi){
    const dir=['right','down','left','up'][Math.round(phi*2/Math.PI)&3];
    const pulse=Math.max(0,1-(t-this.hit)/.35);
    const power=Math.max(this.held && !this.expert ? .65:0,Math.min(1,Math.abs(this.arc)/4.5));
    return {dir,power,pulse,quality:this.quality};
  }
};

// Pair each rhythm grade with the corresponding physical revolution. The
// grade may arrive on either side of the hand transfer. Neither alone counts.
window.CircleSeries = class {
  constructor(){
    this.completed=0;
    this.streak=0;
    this.grades=[];
    this.form=1;
    this.paid=0;
  }
  advance(phi){
    const turns=Math.floor((phi-Math.PI)/(2*Math.PI)+1e-6);
    if(!(turns>this.completed) || this.completed>=this.grades.length)return;
    const q=this.grades[this.completed++];
    if(q<.3){this.streak=0;this.form=1;return;}
    this.streak++;
    this.form=Math.min(this.form,q);
    if(this.streak<=this.paid || (this.streak!==1 && this.streak!==5))return;
    this.paid=this.streak;
    return {id:this.streak===1?'mrCircles':'phCircles5',
      name:this.streak===1?'Double leg circle':'5 circles',
      clean:this.form>=.65,form:this.form,linked:this.streak};
  }
};
