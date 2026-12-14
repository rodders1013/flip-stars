// Change the wall time between fixed physics steps, never the judges' clock.
// One instance per game frame, reset for each attempt and lesson retry.
(() => {
  let strength=0, speed=1, lesson=false;
  function start({mode,training=false,lab=false,career=false,progress=0}){
    speed=1;
    lesson=training;
    const stage=Number.isFinite(progress)?Math.max(0,Math.min(1,progress)):0;
    strength=lab||mode==='realistic'?0:career?1-.85*stage:1;
    return strength*(mode==='crazy'?1.35:1);
  }
  function target(g,body,beat,held,swing,choosing,committed){
    if(body.ragdoll||g.retry||g.phase==='after')return 1;
    const p=g.pass2;
    const choose=lesson ? .44 : .58;
    // Keep an even rhythm once a player has found the beat. Reoffer help
    // immediately after a miss. Don't slow the entire run-up to the vault.
    if(beat&&!beat.done && beat.at-g.time<=Math.min(beat.lead,.38)){
      const q=g.qs;
      if(!lesson && q?.length>=2 && q.at(-1)>=.8 && q.at(-2)>=.8)return 1;
      return choose;
    }
    if(body.phase==='air'){
      // Dismounts need a moment to take grip, then a deliberate release.
      if((p?.app2 && p.tookOff && p.inSalto && !p.flyPress) ||
         (held && body.livePe!=null))return choose;
      if(committed)return 1;
      if(choosing)return choose;
      return .85;
    }
    if(body.phase==='liveSwing' && swing){
      if(committed||p?.salto)return 1;
      if(swing.catchPace)return swing.catchPace;
      // Give space around a kick or release, not at the stationary apex.
      if(Math.abs(swing.w)>1 && (swing.sweet||swing.release))return lesson ? .55 : .7;
    }
    if(body.phase==='hold'||p?.holding||g.sw?.holding){
      if(!held || Math.abs(body.wobble||0)>.3)return lesson ? .5 : .68;
      if(!committed && p?.holding && p.holdT<.35)return .85;
    }
    return 1;
  }
  function advance(dt,g,body,beat,held,swing,choosing,committed){
    if(!strength||!g||!body||g.phase==='end')return speed=1;
    const goal=1-strength*(1-target(g,body,beat,held,swing,choosing,committed));
    // Ease in quickly enough to catch short contacts, then ease out on landing.
    const tau=goal<speed ? .047 : .078;
    speed+=(goal-speed)*(1-Math.exp(-dt/tau));
    if(Math.abs(speed-goal)<.002)speed=goal;
    return speed;
  }
  window.AirTime={start,advance,enabled:()=>strength>0,slow:()=>speed<.79};
})();
