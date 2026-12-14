// Test the release's actual scoring functions, including the live Fun penalty rules.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const html = readFileSync(new URL('../floor.html',import.meta.url),'utf8');
const fn = name => {
  const start = html.indexOf('function '+name+'(');
  assert.ok(start>=0,name);
  return html.slice(start,html.indexOf('\n}',start)+2);
};
const env = {modeKey:'arcade',mode:{eHalf:true},updateScore(){},setPower(){},prompt(){},nextStep(){},setTimeout(){}};
const addDed=html.match(/^const addDed = .*$/m)[0];
vm.runInNewContext([addDed,...['eScore','endPass2','scoreVault','vaultReason','cleanCall','canOpen','releaseWindow'].map(fn)].join('\n'),env);
for (let seed=1;seed<500;seed++) {
  assert.equal(env.eScore([],false,seed).e,10);
  assert.equal(env.eScore([{v:0.1}],true,seed).e,9.95);
}
function penalty(misses,extra,earned,mode='arcade'){
  env.modeKey=mode;
  env.mode.eHalf=mode==='arcade';
  env.G={pass2:{app2:true,kicks:8,kickMiss:misses,judged:true},spamN:extra,
    elements:[{kind:'element',credited:earned}],deds:[]};
  env.endPass2();
  assert.ok(env.G.deds.length<=1);
  return env.G.deds.reduce((sum,d)=>sum+d.v*(env.mode.eHalf?.5:1),0);
}
assert.equal(penalty(8,0,true),2);
assert.equal(penalty(6,0,true),1);
assert.equal(penalty(8,0,false),9);
assert.equal(penalty(8,12,true),9);
assert.equal(penalty(8,0,true,'realistic'),9);
assert.equal(penalty(8,0,true,'crazy'),0);
assert.equal(penalty(1,0,true),.05);
assert.equal(penalty(0,0,true),0);
assert.equal(env.cleanCall('Nice!'),true);
assert.equal(env.cleanCall('Missed'),false);
for (const setworks of [true,false]) {
  assert.equal(env.scoreVault({setworks},{vault:{void:true,landed:false},half:true,deds:[{v:10}]}).final,0);
}
env.G.pass2={balk:true};
assert.equal(env.vaultReason(),'Run stopped');
assert.equal(env.canOpen(-1.6),false);
env.G.pass2={roVault:true};
assert.equal(env.canOpen(-1.6),true);
console.log('Passed: clean routines, missed beats, spam, credit, invalid vault and release timing');
