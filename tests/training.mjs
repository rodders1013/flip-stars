// Exercise the game's actual setup code independently of rendering and saved profiles.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html = readFileSync(new URL('../floor.html',import.meta.url),'utf8');
const extract = re => {
  const match = html.match(re);
  assert.ok(match, String(re));
  return match[0];
};
const configure = vm.runInNewContext([
  extract(/^const MODES = \{[\s\S]*?^\};/m),
  extract(/^const BEAT_WIN = .*$/m),
  extract(/^function playerSetup\([\s\S]*?^\}/m),
  'playerSetup'
].join('\n'));
const profile = n => ({stats:Object.fromEntries(
  ['strength','power','swing','technique','control','flexibility'].map(k=>[k,n])
)});
const fresh = configure('arcade', false, false, {});
const expert = configure('realistic', false, false, {});
for (const normal of [false,true]) {
  const run = (n, competition = false) => configure('arcade',normal,competition,profile(n));
  const start = run(0), mid = run(100), end = run(500);
  assert.equal(start.settings.eHalf,!normal);
  assert.equal(start.settings.name,normal?'Normal':'Easy');
  assert.deepEqual(run(-10),start);
  assert.deepEqual(run(900),end);
  assert.deepEqual(run(500,true),run(0,true));
  for (const k of ['lift','swing','forgive','assist','tol']) {
    assert.ok(start.physics[k] < mid.physics[k] && mid.physics[k] < end.physics[k],k);
  }
  assert.ok(start.physics.balanceLoad > end.physics.balanceLoad);
  assert.ok(start.timing.every((t,i)=>t<end.timing[i]));
  if(normal) {
    assert.ok(end.timing.every((t,i)=>t<fresh.timing[i] && t>expert.timing[i]));
    assert.ok(expert.settings.assist<start.settings.assist && end.settings.assist<fresh.settings.assist);
  }
}
assert.deepEqual(configure('arcade',false,false,{}),fresh);
assert.deepEqual(configure('realistic',true,false,profile(500)),expert);
assert.equal(expert.settings.name,'Expert');
assert.deepEqual(configure('crazy',false,false,profile(500)),configure('crazy',false,false,{}));
console.log('Passed training caps, fresh profiles, timing, competition parity and Expert isolation.');

// Each attribute should improve exactly its intended part of execution.
for(const normal of [false,true]) {
  const blank=configure('arcade',normal,false,profile(0));
  for(const [stat,effects] of Object.entries({
    power:['lift'],strength:['balanceLoad'],swing:['swing'],control:['assist','tol'],
    flexibility:['forgive'],technique:[]
  })) {
    const trained=configure('arcade',normal,false,{stats:{[stat]:500}});
    const changed=Object.keys(trained.physics).filter(k=>trained.physics[k]!==blank.physics[k]);
    assert.deepEqual(changed,effects);
    assert.equal(trained.timing.some((v,i)=>v!==blank.timing[i]),stat==='technique');
    assert.equal(trained.settings.eHalf,blank.settings.eHalf);
    assert.deepEqual(configure('arcade',normal,true,{stats:{[stat]:500}}),
      configure('arcade',normal,true,{}));
  }
}
console.log('Passed independent attribute checks in Easy and Normal.');
