import assert from 'node:assert/strict';
import '../rush.js';
import '../rush-tour.js';
const data=new Map();
globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
assert.equal(RushTour.saved().total,0);
assert.equal(RushTour.select('space'),false);
const demo=new RushTour('space'), empty=new FlipRush();
demo.evaluate(empty);
assert.equal(demo.finish(0).total,0);
const run=new FlipRush();
for(let i=0;i<25;i++)run.land('tuckJump',true);
const first=new RushTour('gym');
first.evaluate(run);
assert.equal(first.completed,0);
run.land('roundoff',true);
first.evaluate(run);
assert.equal(first.finish(100).opened.id,'beach');
assert.equal(first.finish(100).total,1);
assert.equal(RushTour.saved().total,1);
const replay=new RushTour('gym');
replay.evaluate(run);
assert.equal(replay.finish(50).fresh,0);
assert.equal(RushTour.saved().records.gym,100);
assert.equal(RushTour.select('beach'),true);
assert.equal(RushTour.saved().current,'beach');
for(const world of RushTour.worlds){
  assert.equal(RushTour.select(world.id),true);
  const route=new RushTour(world.id), moves=new FlipRush();
  for(let i=0;i<10;i++)moves.land('move'+i,true);
  moves.land('special',true,{station:world.kit[0]});
  route.evaluate(moves);
  assert.equal(route.finish(2000).mask,7);
  let at=4;
  const kit=[], stars=[];
  for(let i=0;i<20;i++){
    at=route.generate(at,()=>.5,o=>kit.push(o),(z,y)=>stars.push({z,y}));
    assert.equal(at,(i+1)*100+4);
    assert.equal(route.section(i*100+92).title,'Showstopper');
    assert.ok(route.sections.length<2);
  }
  assert.ok(kit.some(o=>o.t===world.kit[0]));
  assert.equal(kit[0].c,20);
  assert.ok(kit.every((o,i)=>!i||o.c>kit[i-1].c));
  assert.ok(stars.every(s=>s.y>1&&s.z>0));
}
assert.equal(RushTour.saved().total,18);
console.log('Passed Tour generation, badge requirements, replay protection and all world unlocks.');
