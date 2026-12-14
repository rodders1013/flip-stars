// Real seconds of slow motion. The fixed physics step and judging windows
// stay unchanged. Only the amount of simulation time added per frame varies.
window.SlowMeter=class SlowMeter {
  static duration=3;
  constructor(){this.reset();}
  reset(){this.charge=1;this.active=false;}
  toggle(){
    this.active=!this.active && this.charge>=.2;
  }
  land(clean){
    if(!this.active)this.charge=Math.min(1,this.charge+(clean ? .2 : .1));
  }
  advance(dt,pace){
    if(!this.active){
      this.charge=Math.min(1,this.charge+dt/24);
      return pace;
    }
    const spent=Math.min(dt,this.charge*SlowMeter.duration);
    this.charge=Math.max(0,this.charge-spent/SlowMeter.duration);
    if(this.charge<1e-8){this.charge=0;this.active=false;}
    // Don't multiply the beginner, Crazy and manual slowdown effects.
    return dt ? pace-(pace-Math.min(1/3,pace))*spent/dt : pace;
  }
};
window.createSlowMo=function(canUse){
  const meter=new SlowMeter();
  const button=document.createElement('button');
  button.id='slowMo';
  button.type='button';
  button.hidden=true;
  button.setAttribute('aria-keyshortcuts','Q');
  button.title='Tap to slow time. Tap again to stop. Land tricks to recharge.';
  button.innerHTML=window.icon('time',23)+'<strong>Slow-mo</strong><span><i></i></span>';
  document.body.append(button);
  const fill=button.querySelector('i'), label=button.querySelector('strong');
  let enabled=false,prev=-1,wasOn;
  function draw(){
    const pct=Math.round(meter.charge*100), on=meter.active;
    const low=!on && meter.charge<.2;
    const state=low?'low':on?'on':'ready';
    if(prev===pct && wasOn===state)return;
    prev=pct;wasOn=state;
    button.dataset.state=state;
    button.setAttribute('aria-pressed',String(on));
    button.setAttribute('aria-disabled',String(low));
    button.setAttribute('aria-label','Slow motion, '+pct+'% charged'+(low?', recharging':''));
    fill.style.transform='scaleX('+meter.charge+')';
    const text=on?'Resume':low?'Filling':'Slow-mo';
    if(label.textContent!==text)label.textContent=text;
  }
  function toggle(){
    if(!enabled || button.hidden || !canUse())return;
    meter.toggle();
    draw();
  }
  button.onpointerdown=e=>{
    if(e.button!==0)return;
    e.stopPropagation();e.preventDefault();
    toggle();
  };
  button.onclick=e=>{if(e.detail===0)toggle();};
  addEventListener('keydown',e=>{
    if(e.code!=='KeyQ'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||
       e.target.closest?.('input,textarea,select,dialog,[contenteditable]'))return;
    toggle();
  });
  function hide(){button.hidden=true;meter.active=false;}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();});
  return {
    start(allow,retry=false){
      hide();enabled=allow;
      if(!retry)meter.reset();
    },
    hide,
    land(clean){if(enabled)meter.land(clean);},
    advance(dt,pace){
      if(!enabled)return pace;
      if(!canUse()){hide();return pace;}
      if(button.hidden)button.hidden=false;
      const rate=meter.advance(dt,pace);
      draw();
      return rate;
    }
  };
};
