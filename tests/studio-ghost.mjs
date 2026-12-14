// Check the actual compact recording and 3D playback without a GPU.
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
globalThis.window = globalThis;
globalThis.matchMedia = () => ({matches:false});
globalThis.document = {
  body:{classList:{toggle(){}}},
  getElementById:()=>({querySelector:()=>({lastChild:{}})})
};
await import('../studio-run.js');
const run=window.StudioRun;
const scene=new THREE.Scene(), rig=new THREE.Group(), camera=new THREE.Camera();
const body={translation:()=>({x:0,y:1,z:0}),rotation:()=>({x:0,y:0,z:0,w:1})};
const gymnast={parts:new Proxy({},{get:()=>({body})})};
const plan=clip=>({steps:[{id:'jump'},{id:'roundoff'}],
  studio:{action:'perform',ghost:true,best:{clip}}});
const draw=(time,replay=false)=>run.render(time,rig,gymnast,THREE,scene,()=>[],camera,replay);
const land=(id,time)=>run.land({id,success:true,clean:true},time,30*time);

run.start(plan());
run.move(0,0);
for(let i=0;i<20;i++)draw(i/10);
land('jump',2);
// Leave a long gap before picking the next move. This fills the old 30s
// buffer and forces the new recorder to thin out earlier frames.
for(let i=2;i<205;i+=.5)draw(i);
run.move(205,6150);
rig.position.x=3;
for(let i=2050;i<2070;i++)draw(i/10);
land('roundoff',207);
const {clip,score}=run.result();
assert.equal(score,200);
assert.ok(clip.length>0 && clip.length<100000);
run.start(plan(clip));
run.move(0,0);
draw(206);
const ghost=scene.getObjectByName('Personal best');
assert.ok(ghost.visible && ghost.position.x>3);
assert.equal(run.score(),0);
assert.equal(run.result(),undefined);
for(const invalid of ['corrupt','2.AA==',clip+'!']){
  run.start(plan(invalid));
  run.move(0,0);
  draw(.5);
  assert.equal(ghost.visible,false);
}
run.start(null);
run.soloStart(true);
run.soloInput(0);
for(let i=0;i<500;i++)draw(i*.1);
const solo=run.soloClip();
assert.ok(solo.length>0 && solo.length<48000);
run.soloStart(true,solo);
run.soloInput(1);
draw(1.5);
assert.ok(ghost.visible && !run.active && !run.performing);
draw(2,true);
assert.equal(ghost.visible,false);
run.soloStart(false);
globalThis.matchMedia = () => ({matches:true});
run.start(plan(clip));
run.move(0,0);
draw(.5);
assert.equal(ghost.visible,false);
console.log('Passed long personal-best playback, storage cap, reduced motion and invalid clips.');
