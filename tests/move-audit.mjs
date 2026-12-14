// The audit must cover each medal target once, on the correct apparatus.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import clips from '../preview-clips.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const window={Journey:{state:{}}};
vm.runInNewContext(read('mastery.js'),{window});
const names={floor:'Floor',pommel:'Pommel Horse',rings:'Rings',vault:'Vault',pbars:'Parallel Bars',highbar:'High Bar'};
const recognised=new Set(['mrCircles','phCircles5','rgSwing','pbSwing','hbSwing','hbGiant']);
const expected=[];
for(const [app,name] of Object.entries(names)){
  const moves=window.Mastery.lessons(app);
  for(const {id,title} of moves)expected.push([name+' ('+moves.length+')',id,title,recognised.has(id)]);
}
const actual=[];
let section;
for(const line of read('docs/move-audit.md').split('\n')){
  if(line.startsWith('## '))section=line.slice(3);
  if(!line.startsWith('| ') || !line.includes('`'))continue;
  const [,title,id,kind,input]=line.split('|').map(x=>x.trim());
  assert.ok(['Selected','Selected release','Recognised'].includes(kind) && input,line);
  actual.push([section,id.slice(1,-1),title,kind==='Recognised']);
}
assert.equal(expected.length,154);
assert.deepEqual(actual.sort(),expected.sort());
// Each medal has a watchable demo, with no stale entries from removed lessons.
assert.deepEqual(Object.keys(clips).sort(),expected.map(([,id])=>id).sort());
for(const [id,clip] of Object.entries(clips)){
  const bytes=Buffer.from(clip,'base64');
  assert.ok(bytes.length>=54 && bytes.length%27===0,id+' has a truncated replay');
}
console.log('Passed coverage of all 154 medal targets across six apparatus.');
