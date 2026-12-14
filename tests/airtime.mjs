import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const {AirTime:clock}=vm.runInNewContext(readFileSync(new URL('../airtime.js',import.meta.url),'utf8')+'\nwindow',{window:{}});
const floor={phase:'air'};
const normal={mode:'arcade'};
function pace({body=floor,g={},beat,held=false,swing,choose=false,queued=false,frames=40,fps=60}={}){
  let rate;
  for(let i=0;i<frames;i++)rate=clock.advance(1/fps,g,body,beat,held,swing,choose,queued);
  return rate;
}
for(const fps of [30,60,120]){
  assert.equal(clock.start(normal),1);
  const first=pace({choose:true,fps,frames:1});
  assert.ok(first>.58 && first<1);
  assert.equal(pace({choose:true,fps}),.58);
  assert.equal(pace({choose:true,queued:true,fps,frames:fps}),1);
}
assert.equal(pace(),.85);
assert.equal(pace({body:{phase:'run'}}),1);
assert.equal(pace({body:{phase:'hold',wobble:.42},held:true}),.68);
assert.equal(pace({body:{phase:'liveSwing'},swing:{w:1.8,release:true}}),.7);
assert.equal(pace({body:{phase:'air',livePe:-1},held:true}),.58);
assert.ok(Math.abs(pace({body:{phase:'liveSwing'},swing:{w:4,catchPace:.46}})-.46)<1e-6);
assert.equal(pace({body:{phase:'liveSwing'},swing:{w:4,catchPace:.46},queued:true}),1);
const ring={body:{phase:'circle'},g:{time:3,qs:[.8,1]},beat:{at:3.25,lead:.4}};
assert.equal(pace(ring),1);
ring.g.qs.push(0);
assert.equal(pace(ring),.58);
clock.start({...normal,training:true});
assert.ok(Math.abs(pace({choose:true})-.44)<1e-6);
let previous=0;
for(let i=0;i<=24;i++){
  clock.start({...normal,career:true,progress:i/24});
  const rate=pace({choose:true});
  assert.ok(rate>previous && rate<=1);
  previous=rate;
}
assert.ok(clock.start({mode:'crazy'})>1);
for(const cfg of [{mode:'realistic'},{...normal,lab:true}]){
  assert.equal(clock.start(cfg),0);
  assert.equal(clock.enabled(),false);
  assert.equal(pace({choose:true}),1);
  assert.equal(pace(ring),1);
}
console.log('Passed airtime pacing, responsive inputs, rhythm recovery, Career taper and unassisted modes');
