import assert from 'node:assert/strict';
import '../rush.js';

const run = new FlipRush();
run.tick(25,false);
assert.equal(run.flow,0);
const game = new FlipRush();
game.tick(10,false);
game.land('roundoff',false);
game.land('backHandspring',false);
assert.equal(game.land('backTuck',true).bonus,1500); // trio + three different moves
assert.equal(game.mult,2);
game.land('hbGiant',false);
game.land('hbGiant',false);
assert.equal(game.land('hbDoubleBack',true).bonus,4000);
assert.equal(game.mult,3);
game.land('frontTuck',true);
game.land('frontTuck',true);
assert.ok(game.land('frontTuck',true).repeat);
assert.equal(game.chain.length,0);
for(let i=0;i<25;i++) game.land('skill'+i,true);
assert.equal(game.mult,10);
assert.ok(game.discovered.includes('Feet of gold'));
assert.ok(game.discovered.includes('All-rounder'));
game.fall();
assert.equal(game.mult,1);
assert.equal(game.best,25);

const repeated = new FlipRush();
for (const [points,flow] of [[1,1],[.75,.7],[.4,.3],[.15,0],[.05,0]]) {
  repeated.flow=10;
  assert.equal(repeated.land('jump',false).points,points);
  assert.ok(Math.abs(repeated.flow-10-13*flow)<1e-8);
}
repeated.fall();
assert.equal(repeated.land('jump',true).points,.05);
for (let i=0;i<8;i++) repeated.land('different'+i,false);
assert.equal(repeated.land('jump',false).points,1);

const loop = new FlipRush();
for (let i=0;i<100;i++){
  loop.tick(1,true);
  loop.land(i%2?'flip':'bounce',true,{station:'tramp'});
}
assert.equal(loop.flow,0);
assert.equal(loop.best,4);
assert.equal(loop.land('flip',true,{station:'floor'}).points,1);

const circuit = new FlipRush();
for(const station of ['bar','rings','vault','tramp','pbars','mush']){
  circuit.land(station,true,{station});
}
assert.ok(circuit.discovered.includes('Full circuit'));
assert.ok(circuit.discovered.includes('Three stations'));
circuit.land('step',false,{clean:false});
assert.equal(circuit.chain.length,0);
assert.equal(circuit.clean,6);
const limited = new FlipRush();
for(let i=0;i<26;i++)limited.land('move'+(i%6),false);
assert.equal(limited.mult,5);
limited.land('new1',false);
assert.equal(limited.mult,8);
console.log('Passed Flow, freshness, variety, multiplier gates, apparatus and links');

import '../timed-credit.js';
const credit = new TimedCredit();
const start = id => credit.event({type:'skillStart',id});
for (const id of ['boing','hbFlyaway','rgFlyaway','vaultHandspring','mrPass','pbRunOff']) {
  start(id);
  assert.equal(credit.take({id}), false);
}
credit.plan('hbGiant','bar');
for (const id of ['run','hbFlowMount','hbGiant']) {
  start(id);
  assert.equal(credit.take({id}), id==='hbGiant');
  assert.equal(credit.take({id}), false);
}
credit.plan('frontTuck','floor');
const queued = {type:'skillStart',id:'e_frontTuck'};
credit.plan('frontPike','floor',[queued]);
credit.event(queued);
assert.ok(credit.take({id:queued.id}));
start('e_frontPike');
assert.ok(credit.take({id:'e_frontPike'}));
credit.plan('boing','tramp');
credit.event({type:'fall'});
start('boing');
assert.equal(credit.take({id:'boing'}), false);
console.log('Passed automatic, queued, interrupted and duplicate Time Attack credit checks');
