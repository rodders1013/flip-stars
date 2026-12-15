// Same full-speed tuck and gravity. Change only the tick at which we open.
import assert from 'node:assert/strict';
import R from '../vendor/rapier.mjs';
import {createWorld,createGymnast} from '../gymnast.js';

await R.init();
function jump(release, live=true, arcade=false){
  const world=createWorld(R);
  try {
    // Isolate the new landing physics. Both runs get the same launch and spin.
    let t=0;
    const gym=createGymnast(R,world,{mode:'arcade',livePlay:()=>live,arcadeLevel:()=>arcade && t>3 ? 1 : 0});
    const phases=new Set();
    gym.perform({id:'frontTuck',opts:{input:()=>({live:true,open:t++>=release})}});
    for(let i=0;i<600 && !gym.st.lastResult;i++){
      gym.step();
      world.step();
      phases.add(gym.st.phase);
    }
    const result=gym.st.lastResult;
    assert.equal(result.id,'frontTuck');
    if(result.recovery){
      assert.ok(result.ok && result.ded>=.3);
      assert.ok(phases.has(result.rollOut?'roll':'step'));
    }
    if(arcade && !result.ok){
      for(let i=0;i<500 && !gym.events.some(e=>e.type==='gotUp');i++){
        gym.step();
        world.step();
      }
      const events=type=>gym.events.filter(e=>e.type===type);
      assert.equal(events('bounce').length,1);
      assert.ok(events('bounce')[0].speed<=2.5);
      assert.equal(events('gotUp').length,1);
      assert.ok(events('gotUp')[0].t-events('getUp')[0].t<.9);
      assert.ok(gym.com().p[1]>.83);
    }
    assert.equal(gym.events.filter(e=>e.type==='result').length,1);
    if(!arcade)assert.equal(result.grade,undefined);
    return result;
  } finally {world.free();}
}
assert.equal(jump(25).landing,'fall');
assert.equal(jump(60,false).landing,'fall');
assert.equal(jump(60).recovery,'Recovered');
assert.equal(jump(100).landing,'stuck');
assert.equal(jump(120,false).recovery,undefined);
assert.equal(jump(120).rollOut,true);
const rescued=jump(60,true,true);
assert.equal(rescued.grade,'Saved');
assert.equal(rescued.luckySave,true);
for(const [release,grade] of [[25,'Crash'],[100,'Stuck'],[105,'Perfect'],[120,'Rollout']]){
  assert.equal(jump(release,true,true).grade,grade);
}
console.log('Passed live ragdoll, stumble, stick, roll-out and scripted landing checks.');
