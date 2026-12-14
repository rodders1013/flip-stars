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

// Snapshot at thumb-down. The wheel and the physics read the same opportunity.
// x is measured from the bottom of the swing, w is angular speed in rad/s.
window.swingAttempt=function(id,s,level){
  const ease=level==='easy'?1:level==='expert'?0:.5;
  const x=s.x*(s.w<0?-1:1), speed=Math.abs(s.w);
  const width=.76+.56*ease;
  let q;
  if(id==='hbKip' || id==='hbKipCast'){
    // Rising legs help the lift. A quiet hang still allows a strength kip,
    // but a full cast needs speed left over once the hips reach the bar.
    const offset=Math.max(0,Math.abs(x)-.42)-Math.min(.54,Math.max(0,x)*.46);
    const lift=Math.max(0,Math.min(1,1-offset/(1.21+.54*ease)));
    const cast=lift*Math.min(1,speed/(4.8-1.6*ease));
    return {lift,cast,q:id==='hbKip'?Math.min(lift,.26+.56*cast):lift,ease};
  }
  if(id==='hbGripChange'){
    q=1-Math.abs(x)/(.9+.55*ease);
  }else if(id==='hbPirouette'||id==='hbStalder'||id==='hbEndo'){
    // The top of a giant wraps from +pi to -pi. Circles can start
    // a little further into the descent than a handstand turn.
    const descent=x<0 && id!=='hbPirouette';
    const reach=(descent?2.1:1.4)+.65*ease;
    q=Math.min(1-Math.max(0,Math.PI-Math.abs(x)-.38)/reach,(s.E-.42)/.64);
  }else if(id==='hbTkatchev'||id==='hbKovacs'||id==='hbGienger'){
    // Release on the rise. A high but stationary swing has too little lift.
    q=Math.min(1-Math.abs(x-2.08)/width,(speed-1.05+.32*ease)/1.35,
      (s.E-.43+.1*ease)/.46);
  }else if(/Flyaway|Twist|Double|Full|Layout|PikeOff/.test(id)){
    const need=/Double|FullIn/.test(id)?.86:.48;
    q=Math.min(1-Math.abs(x-1.1)/(.58+.38*ease),speed/2.4,s.E/need);
  }else{
    // A quiet hang gives the best leverage. At speed the pull has to
    // arrest both the travelling body and the offset of the shoulders.
    q=1-(Math.abs(s.x)*.46+speed*.11)/width;
  }
  return {q:Math.max(0,Math.min(1,q)),ease,x,speed,energy:s.E,dir:s.w<0?-1:1};
};
