import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx={};
ctx.window=ctx;
vm.runInNewContext(readFileSync(new URL('../slowmo.js',import.meta.url),'utf8'),ctx);
const m=new ctx.SlowMeter();
for(const fps of [24,60,120]){
  m.reset();m.toggle();
  let sim=0;
  for(let i=0;i<fps*3;i++){
    m.land(true);
    sim+=m.advance(1/fps,.7)/fps;
  }
  assert.ok(Math.abs(sim-1)<1e-6);
  assert.equal(m.active,false);
  assert.equal(m.charge,0);
  m.toggle();
  assert.equal(m.active,false);
  for(let i=0;i<fps*12;i++)m.advance(1/fps,1);
  assert.ok(Math.abs(m.charge-.5)<1e-6);
  m.land(false);m.land(true);
  assert.ok(Math.abs(m.charge-.8)<1e-6);
  m.toggle();
  assert.equal(m.advance(.05,.25),.25);
  m.toggle();
  assert.ok(!m.active && m.charge>.75);
  m.advance(24,1);
  assert.equal(m.charge,1);
}
console.log('Passed slow-mo spend, recharge, toggle, frame rate and assist checks');
