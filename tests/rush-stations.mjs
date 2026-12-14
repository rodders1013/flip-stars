// Exercise station intent and payment independently of the render clock.
import assert from 'node:assert/strict';
globalThis.window = globalThis;
await import('../rush-stations.js');

for (const [type, kind, mount, drive, trick] of [
  ['bar', 'mount', 'hbFlowMount', 'hbSwing', 'hbTkatchev'],
  ['rings', 'mount', 'rgFlowMount', 'rgSwing', 'rgInverted'],
  ['pbars', 'pbars', 'pbRunOn', 'pbSwing', 'pbHandstand'],
  ['mush', 'mush', 'phCircles', 'phCircles', 'phFlairs']
]) {
  const queue=[], paid=[];
  const noop=()=>{};
  const gym={
    st:{}, busy:true, kit:{queue}, clearQueue(){queue.length=0},
    SKILLS:{[trick]:{name:trick}},
    useBar:noop, useRings:noop, usePBars:noop, useMushroom:noop
  };
  let stick={x:0};
  const stations=createRushStations({
    P:{},gym:()=>gym,queue(...items){gym.clearQueue();queue.push(...items)},
    motion:()=>stick,com:()=>({p:[0,0,0]}),award:id=>paid.push(id),flash:noop,
    bars:()=>[],rings:()=>[],pbars:()=>[],mush:()=>[{standBack:0,height:.4}]
  });
  const tick=()=>stations.tick(1/120);
  const start=id=>stations.event({type:'skillStart',id});
  stations.enter({kind,at:0,p:{t:type,c:0}});
  queue.length=0;
  start(mount);
  tick();
  assert.equal(queue.length,0);
  assert.ok(!stations.status().labels.some(label=>/Giant|Swing|Circle/.test(label)));
  stick.x=1;
  tick();
  assert.equal(queue[0].id,drive);
  for(let n=0;n<8;n++){
    const {id}=queue.shift();
    start(id);
    tick();
  }
  assert.deepEqual(paid,type==='bar'?[drive,'hbGiant']:[drive]);
  stick.x=0;
  tick();
  assert.equal(queue.length,0);
  stick.x=-1;
  tick();
  stations.act('button',{index:0});
  tick();
  stick.x=0;
  tick();
  assert.equal(queue.shift().id,trick);
  start(trick);
  assert.equal(paid.at(-1),trick);
  // The non-wheel input styles retain their established automatic flow.
  stick=null;
  tick();
  assert.equal(queue.shift().id,drive);
}
console.log('Passed Rush station movement, coasting, trick priority and reward caps');
