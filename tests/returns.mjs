import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
let date='2026-12-28';
const store=new Map(), window={__shell:{resStarsN:()=>2}};
function load(){
  const env=vm.createContext({window,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
    Date:class extends Date{constructor(...args){super(...(args.length?args:[date+'T12:00:00']))}}});
  for(const f of ['journey','mastery'])vm.runInContext(readFileSync(f+'.js','utf8'),env);
  return window.Journey;
}
let j=load();
const lesson=(clean=true)=>({training:{kind:'skill',id:'jump',complete:true},apparatus:'floor',
  landed:[{name:'Straight jump',id:'jump',success:true,clean}]});
const first=lesson(false);
j.record(first);j.record(first);
assert.equal(j.state.xp,5);
j.record(lesson());assert.equal(j.state.xp,10);
date='2026-12-29'; j=load();j.record(lesson());
date='2026-12-30'; j.record(lesson());
assert.equal(j.state.xp,20);
assert.equal(j.calendar().w.days.length,3);
assert.equal(j.state.bags.join(),'silver');
for(let n=0;n<16;n++)j.record(lesson());
assert.equal(j.state.xp,45);
assert.equal(j.state.bags.join(),'silver');
for(let i=0;i<7;i++)j.record({apparatus:'floor',final:8});
date='2027-01-02';j=load();
assert.equal(j.calendar().collection.count,7);
j.record({apparatus:'floor',final:8});
assert.equal(load().calendar().collection.count,8);
console.log('Passed first medal, clean, silver, gold, weekly attendance and seasonal carry-over');
