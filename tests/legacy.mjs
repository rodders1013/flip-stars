// Exercise the hall through the real Journey hooks and a replaceable local calendar.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
let day=14;
const store=new Map();
const ctx={localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
  document:{addEventListener(){}},__shell:{resStarsN:m=>m.stars},Date:class extends Date{
    constructor(...args){if(args.length)super(...args);else super(2026,11,day,12)}
  }};
ctx.window=ctx;
const load=name=>vm.runInNewContext(readFileSync(name,'utf8'),ctx);
load('journey.js');
load('legacy.js');
const {Journey:j,Legacy:hall}=ctx;
const apps=['floor','pommel','rings','vault','pbars','highbar'];
const go=(apparatus,stars=3,extra={},opts={})=>{
  const m={apparatus,final:10,stars,landed:[{success:true,scored:true,clean:true}],...extra};
  j.record(m,opts);
  return m;
};
const app=j.calendar().app;
for(const m of [{lab:true},{invalid:true},{sandbox:true},{training:{complete:true}},{practiceOnly:true}])go(app,3,m);
assert.equal(hall.summary().fame,0);
const cup=()=>go(app,3,{}, {weekly:true,competition:true});
cup();cup();
assert.ok(cup().reward.cupWin);
assert.equal(hall.summary().cups,1);
assert.equal(hall.summary().defences,0);
go(app,2,{}, {weekly:true});
assert.equal(hall.summary().defences,0);
assert.equal(hall.suggest().title,'Defend your cup');
cup();cup();
assert.equal(hall.summary().defences,1);
for(const name of apps)go(name,3,{landed:[{success:true,scored:false,clean:true}]});
assert.equal(Object.keys(j.state.legacy.events).length,1);
for(const name of apps)go(name);
assert.equal(hall.summary().seasons,1);
assert.equal(hall.suggest(),undefined);
assert.equal(hall.trophies().length,3);
const fame=hall.summary().fame;
j.course(5,900,{unique:1,clean:5});
assert.equal(hall.summary().fame,fame);
for(let i=0;i<2;i++)j.course(5,900,{unique:3,clean:4});
assert.equal(hall.summary().fame,fame+1);
day=35;
for(const name of apps)go(name);
assert.equal(hall.summary().seasons,2);
assert.equal(hall.summary().defences,1);
j.state.mastery=Object.fromEntries(Array.from({length:12},(_,i)=>[i,{won:1,clean:1}]));
j.save();
load('journey.js');
assert.equal(hall.suggest().title,'Claim your crown');
assert.equal(hall.summary().medals,12);
console.log('Passed weekly title defence, festival rollover, daily Rush fame and persisted crown eligibility');
