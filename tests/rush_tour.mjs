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
data.clear();
const cleanSweep=new RushTour('gym');
const bigRun=new FlipRush();
for(const id of ['roundoff','backHandspring','backTuck'])bigRun.land(id,true);
bigRun.land('trampFront',true,{station:'tramp'});
cleanSweep.evaluate(bigRun);
assert.deepEqual(cleanSweep.finish(5000).openedWorlds.map(w=>w.id),['beach','jungle']);
assert.equal(RushTour.saved().total,3);
console.log('Passed Tour generation, badge requirements, replay protection and all world unlocks.');

// Existing 18-badge profiles can go straight to the specialist trials.
const key='gymui-rush-tour';
const badges=Object.fromEntries(RushTour.worlds.map(w=>[w.id,7]));
localStorage.setItem(key, JSON.stringify({badges,current:'candy',records:{gym:50000}}));
assert.equal(RushTour.saved().total,18);
assert.equal(RushTour.saved().records.gym,50000);
assert.equal(RushTour.wear('snow'),false);
for(const w of RushTour.worlds){
  const trial=new RushTour(w.id);
  assert.equal(trial.goal(),w.trial);
  const moves=new FlipRush();
  for(let i=0;i<5;i++)moves.land('floor'+i,true);
  for(const station of ['tramp','rings','bar']){
    for(const id of ['first','second']){
      moves.land(station+id,true,{station});
      trial.evaluate(moves,50000,9,id,station);
    }
  }
  const unlocked=trial.finish(50000);
  assert.ok(unlocked.step && !unlocked.won);
  assert.equal(trial.finish(50000),unlocked);
  const practice=new RushTour(w.id,true);
  practice.evaluate(moves,50000);
  assert.ok(practice.finish(50000).passed);
  assert.equal(RushTour.saved().quests[w.id],1);
  const tie=new RushTour(w.id);
  tie.evaluate(moves,w.target);
  assert.equal(tie.finish(w.target).won,false);
  const spam=new RushTour(w.id);
  spam.evaluate(runWithOneSkill(),50000);
  assert.equal(spam.finish(50000).help,true);
  const win=new RushTour(w.id);
  win.evaluate(moves,w.target+100);
  assert.equal(win.finish(w.target+100).won,true);
  assert.equal(RushTour.saved().trail,w.id);
  const replay=new RushTour(w.id);
  replay.evaluate(moves,w.target+200);
  assert.equal(replay.finish(w.target+200).won,false);
}
function runWithOneSkill(){
  const run=new FlipRush();
  for(let i=0;i<20;i++)run.land('jump',true);
  return run;
}
assert.equal(RushTour.wear('gym'),true);
assert.equal(RushTour.saved().trail,'gym');
assert.equal(RushTour.wear(undefined),true);
assert.equal(RushTour.saved().trail,undefined);
console.log('Passed all six trials, finals, practice isolation, legacy progress and star styles.');
