import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx={};
ctx.window=ctx;
for(const file of ['swing-recognition.js','finish-wheel.js']){
  vm.runInNewContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),ctx);
}
for(const fps of [24,60,120]){
  const clock=new ctx.FinishClock();
  clock.start();
  for(let i=0;i<fps;i++)assert.equal(clock.advance(1/fps),.25);
  clock.stop();
  clock.start();
  assert.equal(clock.remaining,0);
  for(let i=0;i<fps;i++)clock.advance(1/fps);
  assert.equal(clock.advance(1/fps),1);
  for(let i=0;i<fps*4;i++)clock.advance(1/fps);
  clock.start();
  assert.equal(clock.remaining,2);
  for(let i=0;i<fps*3;i++)clock.advance(1/fps);
  assert.equal(clock.remaining,0);
}
const top=(app,args)=>ctx.finishChoices(app,args)[0].id;
assert.equal(top('floor',{speed:2}),'doubleBack');
assert.equal(top('floor',{speed:0}),'backLayout');
assert.equal(top('vault',{speed:.85}),'vaultRoche');
assert.equal(top('vault',{speed:0}),'vaultFrontTuck');
for(const dir of [-1,1]){
  const swing={x:dir,w:dir*3,E:1};
  assert.equal(top('hbar',{swing}),'hbFullIn');
  assert.equal(top('hbar',{swing:{...swing,E:.6}}),'hbDoubleBack');
  assert.equal(top('hbar',{swing:{...swing,w:-dir*3}}),'hbDoubleBack');
  assert.ok(ctx.finishReadiness('rgFullIn',swing,'normal')<.62);
  assert.ok(ctx.finishReadiness('rgFullIn',{...swing,x:dir*1.4},'normal')>.62);
}
console.log('Passed Finish timing, cooldown, approach speed and reverse swing checks');
