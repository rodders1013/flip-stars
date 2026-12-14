// The audit must cover each medal target once, on the correct apparatus.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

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
assert.equal(expected.length,148);
assert.deepEqual(actual.sort(),expected.sort());
console.log('Passed coverage of all 148 medal targets across six apparatus.');
