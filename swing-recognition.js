// One tracker per uninterrupted grip. Sample the signed angle of the loaded
// swing, never the target energy or animation label.
window.SwingRecognition=class SwingRecognition {
  static bend(a,b){
    const dot=Math.abs(a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w);
    return 2*Math.acos(Math.min(1,dot));
  }
  constructor(app){
    this.app=app;
    this.direction=1;
    this.down=0;
    this.linked=0;
    this.min=this.max=this.turn=0;
    this.form=1;
  }
  steer({x,y},dt){
    // A sustained down stroke brakes and changes the requested direction.
    // Passing through down while rocking must not toggle it.
    if(y>.72 && Math.abs(x)<.36){
      this.down+=dt;
      if(this.down>=.35 && !this.latched){
        this.direction*=-1;
        this.latched=true;
      }
    }else{
      this.down=0;
      if(y<.35)this.latched=false;
    }
  }
  sample(angle,pump,parts){
    const tau=2*Math.PI;
    if(!Number.isFinite(angle))return;
    const diff=angle-(this.last??angle);
    this.last=angle;
    const delta=diff-tau*Math.round(diff/tau);
    // A reset/teleport breaks the arc, as does a new mount.
    if(Math.abs(delta)>.5){
      this.min=this.max=this.turn=this.linked=0;
      this.form=1;
      this.driven=false;
      return;
    }
    if(pump)this.driven=true;
    if(!this.driven && !this.swing)return;
    this.turn+=delta;
    this.min=Math.min(this.min,this.turn);
    this.max=Math.max(this.max,this.turn);
    // A real rollback breaks a link even if the gymnast never drops below
    // the previous starting point. Ignore tiny changes near the apex.
    if(this.winding===1 && this.max-this.turn>.3 ||
       this.winding===-1 && this.turn-this.min>.3)this.linked=0;
    const height=Math.abs(angle);
    if(!this.swing && (this.app==='pbars'?this.min<-.58 && this.max>.58:height>=Math.PI/2)){
      this.swing=true;
      const id={pbars:'pbSwing',rings:'rgSwing',hbar:'hbSwing'}[this.app];
      return {id,name:this.app==='pbars'?'Support swing':'Big swing',form:1,clean:true,linked:0,reverse:false};
    }
    if(this.app!=='hbar')return;
    // Compare actual segment rotations near handstand, away from the hollow
    // and arch phases. Sample every six ticks to limit physics bridge calls.
    if(parts && height>2.65 && !(this.countdown>0)){
      const p=parts.pelvis.body.rotation();
      for(const leg of ['L','R']){
        const thigh=parts['thigh'+leg].body.rotation(),shin=parts['shin'+leg].body.rotation();
        const bend=SwingRecognition.bend;
        this.form=Math.min(this.form,Math.max(0,1-bend(thigh,shin)*.8-bend(p,thigh)*.45));
      }
      this.countdown=6;
    }
    if(this.countdown)this.countdown--;
    const dir=this.turn-this.min>=tau-1e-8?1:this.max-this.turn>=tau-1e-8?-1:0;
    if(!dir)return;
    const form=this.form;
    this.form=1;
    this.min=this.max=this.turn=0;
    if(!this.driven){
      this.linked=0;
      return;
    }
    this.driven=false;
    this.linked=this.winding===dir?this.linked+1:1;
    this.winding=dir;
    return {id:'hbGiant',name:dir<0?'Reverse giant':this.linked>1?'Linked giant':'Giant',
      form,clean:form>=.78,linked:this.linked,reverse:dir<0};
  }
};
