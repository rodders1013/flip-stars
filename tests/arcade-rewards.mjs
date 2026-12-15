import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const storage=new Map();
const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
function reload(){
  const ctx={localStorage};
  ctx.window=ctx;
  for(const file of ['arcade-records.js','arcade-rewards.js'])
    vm.runInNewContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),ctx);
  return ctx;
}
const {ArcadeRecords:book,ArcadeRewards:rewards}=reload();
const base=Object.freeze({landing:'#cc0055',wrist:'#3355ff'});
const selected=Object.freeze({id:'city',name:'Victory City'});
assert.deepEqual({...rewards.gear(base)},base);
for(const item of rewards.items)assert.equal(rewards.toggle(item),false);
book.record({rotations:1});
assert.equal(rewards.gear(base).arcadeChalk,'#7dffeb');
assert.equal(rewards.gear(base).landing,base.landing);
book.record({height:5,combo:20,rotations:4,dismount:1000,recovery:100,airtime:3,streak:20});
const all=reload().ArcadeRewards.gear(base);
assert.ok(all.arcadeBurst && all.arcadeSuit && all.arcadeKit);
assert.notEqual(all.landing,base.landing);
assert.equal(rewards.venue(all,selected).id,'eclipse');
const colors={};
rewards.equipment(all,(k,c)=>colors[k]=c);
assert.equal(colors.mat,rewards.venue(all,selected).carpet);
for(const item of rewards.items)assert.equal(rewards.toggle(item),false);
const restored=reload().ArcadeRewards.gear(base);
assert.deepEqual({...restored},base);
assert.equal(rewards.venue(restored,selected),selected);
rewards.equipment(restored,()=>assert.fail('Unexpected material change'));
assert.equal(rewards.toggle(rewards.items[0]),true);
assert.ok(reload().ArcadeRewards.gear(base).arcadeChalk);
console.log('Passed record reward gates, gear overrides, kit and venue restoration, reload');
