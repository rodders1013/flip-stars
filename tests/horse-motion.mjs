import assert from 'node:assert/strict';
globalThis.window={};
await import('../horse-motion.js');
const {HorseMotion}=window;
const hold={x:1,y:0},rest={x:0,y:0};
for(const level of ['easy','normal','expert']){
  const stick=new HorseMotion(level);
  assert.equal(stick.sample(0,hold),true);
  assert.equal(stick.sample(.2,hold),false);
  assert.equal(stick.grade(.2)?.q,level==='expert'?undefined:.65);
  stick.sample(.21,rest);
  assert.equal(stick.grade(.7),undefined);
  for(const side of [1,-1]){
    for(let i=0;i<=20;i++){
      const a=side*Math.PI*i/10;
      stick.sample((side===1?1:3)+i/20,{x:Math.cos(a),y:Math.sin(a)});
    }
    const t=side===1?2:4;
    assert.equal(stick.grade(t).q,1);
    assert.equal(stick.guide(t,Math.PI).pulse,1);
    stick.sample(t+.1,rest);
  }
}
const expert=new HorseMotion('expert');
for(let i=0;i<30;i++)expert.sample(i/30,{x:i%2?-1:1,y:0});
assert.equal(expert.grade(1),undefined);
console.log('Passed pommel holds, release, both circle directions and missed rhythm.');
