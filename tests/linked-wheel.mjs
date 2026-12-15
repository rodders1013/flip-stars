import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const env={};
env.window=env;
vm.runInNewContext(readFileSync(new URL('../linked-wheel.js',import.meta.url),'utf8'),env);
const {Selector,slots}=env.LinkedWheel;
const stick=new Selector();
stick.step(.29,'left',1,false);
assert.equal(stick.family,'');
stick.step(.02,'left',1,false);
assert.equal(stick.family,'left');
assert.equal(stick.tier,0);
stick.step(.6,'up',1,true);
assert.equal(stick.family,'left');
assert.equal(stick.tier,0);
stick.step(.01,'up',1,false);
assert.equal(stick.family,'up');
assert.equal(stick.tier,2);
stick.step(.98,'',0,false);
assert.equal(stick.family,'up');
stick.step(.03,'',0,false);
assert.equal(stick.family,'');
assert.equal(stick.tier,2);
stick.step(.16,'',0,false);
assert.equal(stick.tier,0);

const poses={
  hbar:['support','handstand'],
  rings:['rgSupport','rgInverted','rgCross','rgFrontLever','rgLsit','rgPikeInverted','rgRearLever','rgStar'],
  pbars:['pbHandstand','pbUpper','pbLsit'],
  pommel:[]
};
for(const [app,states] of Object.entries(poses)){
  for(const dir of ['','up','down','left','right']){
    for(const state of ['',...states])for(const level of [0,4,5])for(const tier of [0,1,2]){
      const [name,...ids]=slots(app,{state,dir,level,tier});
      assert(name && ids.every(Boolean) && !ids.includes(state));
      assert.equal(new Set(ids).size,3,ids.join(','));
    }
    const base=[{id:'default'}];
    const finish=env.familyFinish(app,dir,{},base,()=>true);
    if(!dir)assert.equal(finish,base);
    else {
      assert.equal(new Set(finish.map(o=>o.id)).size,4);
      assert.equal(env.familyFinish(app,dir,{},base,()=>false),base);
    }
  }
}
assert.equal(slots('hbar',{state:'support',dir:'left'})[2],'hbFrontHip');
assert.equal(slots('hbar',{last:'hbTkatchev'})[0],'Recatch');
assert.equal(slots('hbar',{level:5,dir:'right'})[3],'hbTriple');
console.log('Wheel timing, support positions and finish families passed');
