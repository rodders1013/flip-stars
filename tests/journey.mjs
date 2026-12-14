import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import vm from 'node:vm';
const files=readdirSync('.').filter(n=>/\.(html|css|js)$/.test(n));
for(const f of files){
  assert.doesNotMatch(readFileSync(f,'utf8'),/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u20E3]|\\u[dD]8[3cC]|&#x1[fF]/u,f);
}
let day=14, done=false;
const save=new Map();
const window={__daily:{cur:()=>({list:[{done}]})},__shell:{resStarsN:m=>m.stars,toast(){}},Gear:{season:q=>'season-'+q}};
function boot(){
  vm.runInNewContext(readFileSync('journey.js','utf8'),{window,
    localStorage:{getItem:k=>save.get(k),setItem:(k,v)=>save.set(k,v)},
    Date:class extends Date {constructor(){super(2026,11,day,12)}}});
  return window.Journey;
}
const j=boot(),s=j.state,apparatus=j.calendar().app;
const run=(stars=3)=>j.record({apparatus,stars},{weekly:true});
for(const m of [{invalid:'No vault'},{lab:true},{sandbox:true},{free:true}])j.record({apparatus,...m});
j.record({apparatus},{party:true});
assert.equal(s.xp,0);
const m={apparatus,stars:3};
j.record(m,{weekly:true});j.record(m,{weekly:true});
assert.equal(s.runs,1);
assert.equal(j.level(),1);
run(1);assert.equal(j.level(),1+(s.xp>=100));
run(2);assert.equal(j.calendar().w.won,false);
assert.ok(run().cupWin);run();
const count=x=>s.bags.filter(t=>t===x).length;
assert.equal(count('gold'),1);
done=true;run();run();assert.equal(count('silver'),1);
day++;done=false;run();day++;run();run();
assert.equal(count('silver'),2);
for(let i=0;i<3;i++)run();
assert.equal(s.items.length,1);
j.win(12,'legendary');
assert.equal(count('legendary'),1);
day+=7;assert.equal(j.calendar().w.scores.length,0);
const coins=s.coins;
const before=s.xp;
for(let i=0;i<26;i++)j.course(1,500,{clean:1,unique:1,personalBest:true});
assert.equal(s.xp-before,52);
assert.equal(s.coins,coins);
j.course(3,200);assert.ok(s.coins>coins);
assert.equal(boot().state.xp,s.xp);
for(let i=0;i<800;i++)run();
assert.equal(j.level(),50);
assert.equal(Math.max(...Object.values(s.stats)),500);
assert.equal(s.items.length,1);
console.log('Passed icons, weekly cup, bag rewards, season, save, level and stat limits');
