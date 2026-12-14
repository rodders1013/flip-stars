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

// Physical turns and timed inputs must agree. A late grade still counts,
// but resting at the same angle cannot pay twice.
const phi=n=>Math.PI+2*Math.PI*n;
const set=new window.CircleSeries();
set.grades.push(.65);
assert.equal(set.advance(phi(.99)),undefined);
assert.equal(set.advance(phi(1)).id,'mrCircles');
assert.equal(set.advance(phi(1)),undefined);
assert.equal(set.advance(phi(2)),undefined);
set.grades.push(.85,0,1,1,.6,1,1);
for(let i=2;i<8;i++)assert.equal(set.advance(phi(i)),undefined);
assert.equal(set.streak,4);
const five=set.advance(phi(8));
assert.equal(five.id,'phCircles5');
assert.equal(five.form,.6);
assert.equal(five.clean,false);
for(let i=9;i<=20;i++){
  set.grades.push(i===10?0:1);
  assert.equal(set.advance(phi(i)),undefined);
}
console.log('Passed completed pommel circles, missed beats and one-time milestones.');
