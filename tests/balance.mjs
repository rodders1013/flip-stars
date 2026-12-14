// Run the game's fixed-step hold across different entry phases and thumb positions.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = (name,re) => readFileSync(new URL('../'+name,import.meta.url),'utf8').match(re)[0];
const steady = vm.runInNewContext('('+source('floor.html',/^function steadyHold\([\s\S]*?^\}/m)+')');
const dt = 1/120;
const state = {opts:{}, st:{}, mode:{}, dt, cut:false, emit(){}, clamp:(v,a,b)=>Math.min(b,Math.max(a,v))};
const hold = vm.runInNewContext('('+source('gymnast.js',/^  function\* balanceHold\([\s\S]*?^  \}/m)+')',state);
function run(input){
  const steps=hold(2,{input},()=>{});
  let step;
  do {step=steps.next()} while(!step.done);
  return step.value;
}
for(const easy of [true,false]){
  state.mode.tol=easy?1.4:1.18;
  for(let i=0;i<24;i++){
    state.st.t=i*.47;
    for(const side of [-1,1]){
      const steer=side*(easy ? .36 : .21);
      assert.equal(steady(steer,easy).balance,0);
      assert.ok(run(()=>steady(side*.45,easy)).peak<.35);
      let t=0;
      assert.ok(run(()=>steady((t+=dt)<.3?side*.8:0,easy)).peak<.6);
      assert.ok(run(()=>steady(side,easy)).lost);
    }
    assert.ok(run(()=>({balance:1.5*state.st.wobble+.35*(Math.sign(state.st.wobble)||1)})).lost);
  }
}
state.opts.livePlay=()=>true;
state.mode.tol=1.4;
state.st.t=0;
function correct(after) {
  let t=0;
  return run(()=>({balance:(t+=dt)<after ? 1 : -Math.sign(state.st.wobble),steady:1}));
}
assert.equal(correct(.2).recovered,false);
assert.equal(correct(.4).recovered,true);
assert.equal(correct(.65).lost,true);
assert.equal(correct(.49).lost,false);
state.mode.tol=1;
assert.equal(correct(.49).lost,true);
console.log('Passed balance corrections, countersteer saves, full slides and unattended holds.');
