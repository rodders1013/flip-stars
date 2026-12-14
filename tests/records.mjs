import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const storage = new Map();
function load(){
  const window = {__shell:{APP:{pommel:{n:"Pommel"}}}};
  const env = vm.createContext({window,localStorage:{
    getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)
  }});
  for(const name of ['journey','mastery','records']) {
    vm.runInContext(readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8'),env);
  }
  return window;
}
const {Journey, Records} = load();
const events = {
  floor:['Cartwheel','Round-off','Back tuck'],
  pommel:['Scissors','Flair','Double leg circle'],
  rings:['L-sit','Flyaway tuck','Inverted hang'],
  vault:['Handspring','Handspring half turn','Tsukahara tucked'],
  pbars:['L-sit','Dismount','Swing to handstand'],
  hbar:['Kip to support','Flyaway tuck','Flyaway layout']
};
function session(app, score=1200, combo=3){
  return {apparatus:app,points:score,final:score,free:true,bestCombo:combo,
    scoredMoves:3,differentMoves:3,landed:events[app].map(name=>({name,success:true,clean:true,scored:true})),
    freestyle:{score,combo,challenge:'Two different moves',completed:true,secrets:['Secret','Secret']}};
}
for(const app of Object.keys(events)) {
  const key = app==='hbar' ? 'highbar' : app;
  const first = session(app);
  const reward = Journey.record(first);
  assert.ok(reward.coins>0 && reward.xp>0 && reward.freestyle.newScore && reward.freestyle.newCombo);
  assert.ok(Object.keys(Journey.state.mastery).some(k=>k.startsWith(key+'|')));
  assert.equal(reward.freestyle.discoveries.length,1);
  assert.equal(Journey.record(first),undefined);
  const next = Journey.record(session(app,1500,2));
  assert.ok(next.freestyle.newScore && !next.freestyle.newCombo && !next.freestyle.credited);
  assert.equal(next.freestyle.discoveries.length,0);
  assert.equal(Records.best(key).score,1500);
  assert.equal(Records.best(app).combo,3);
  assert.equal(Journey.state.freestyle[key].challenges,1);
}
assert.equal(Journey.state.bags.filter(t=>t==='silver').length,6);
assert.equal(Journey.state.freestyleStamps,0);
const before = Journey.state.xp;
for(const flags of [{training:{kind:'skill'}},{lab:true},{sandbox:true},{invalid:true},{practiceOnly:true}]) {
  assert.equal(Journey.record({...session('floor',2500),...flags}),undefined);
}
const spam = session('floor',99999);
spam.landed.forEach(m=>m.scored=false);
assert.equal(Journey.record(spam),undefined);
assert.equal(Journey.state.xp,before);
assert.equal(load().Records.best('floor').score,1500);
assert.equal(load().Records.best('highbar').combo,3);
console.log('Passed six-event Free Play rewards, mastery, personal bests, repeated goals, lesson isolation and reload');
