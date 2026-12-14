// Same full-speed tuck and gravity. Change only the tick at which we open.
import assert from 'node:assert/strict';
import R from '../vendor/rapier.mjs';
import {createWorld,createGymnast} from '../gymnast.js';

await R.init();
function jump(release, live=true){
  const world=createWorld(R);
  try {
    const gym=createGymnast(R,world,{mode:'arcade',livePlay:()=>live});
    let t=0;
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
    return result;
  } finally {world.free();}
}
assert.equal(jump(25).landing,'fall');
assert.equal(jump(60,false).landing,'fall');
assert.equal(jump(60).recovery,'Recovered');
assert.equal(jump(100).landing,'stuck');
assert.equal(jump(120,false).recovery,undefined);
assert.equal(jump(120).rollOut,true);
console.log('Passed live ragdoll, stumble, stick, roll-out and scripted landing checks.');
