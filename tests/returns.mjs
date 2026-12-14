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

const days=new Map();
Object.assign(window.__shell,{store:{get:(k,d)=>days.get(k)??d,set:(k,v)=>days.set(k,v)},toast(){}});
window.Journey.state.freestyle={floor:{score:400}};
vm.runInNewContext(readFileSync('daily.js','utf8'),{window,document:{querySelector:()=>null},
  Date:class extends Date{constructor(...args){super(...(args.length?args:[date+'T12:00:00']))}}});
const themes=new Set();
for(let n=10;n<25;n++){
  date='2027-01-'+n;
  const D=window.__daily.cur();
  const x=D.list.find(x=>['combo','score','neat','variety'].includes(x.c.k));
  themes.add(x.lvl+'-'+(x.c.need===401?'best':x.c.k));
  const r={apparatus:'floor',free:true,points:1500,bestCombo:5,scoredMoves:5,
    landed:['Jump','Star','Roll','Tuck','Pike'].map(name=>({name,success:true,clean:true,scored:true}))};
  window.__daily.process({...r,invalid:true});
  assert.equal(x.done,false);
  window.__daily.process(r);
  assert.equal(window.__daily.cur().list.find(y=>y.lvl===x.lvl).done,true);
}
assert.equal(themes.size,15);
console.log('Passed 15-day challenge rotation with invalid and scored results');
