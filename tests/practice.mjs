// Exercise the same scoring code used by Free Play, without a rendering loop.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=source('floor.html');
const part=(start,end)=>{
  const a=html.indexOf(start),b=html.indexOf(end,a+1);
  assert.ok(a!==-1 && b>a,start);
  return html.slice(a,b);
};
const env={TRICK:null,slowMo:{hits:[],land(clean){this.hits.push(clean)}},StudioRun:{performing:false},APP:'floor', G:{}, BL:{on:true}, flash(){}, updateScore(){}, post(){}, window:{
  Journey:{state:{mastery:{},bags:[]},save(){}}
}};
vm.runInNewContext([
  html.match(/^const letterVal = .*$/m)[0],
  part('function cleanCall(', 'function freeHud('),
  part('const BL_PTS = ', 'const GZ_SALTO_ANY'),
  part('function landedPost(', 'function showCall('),
  source('mastery.js')
].join('\n'),env);
const {Mastery,Journey}=env.window;
const applause=[];
env.Training={active:false};
env.sfx=(name,o)=>{if(name==="crowd.combo")applause.push(o.level)};
function start(){
  env.G={free:true,steps:[{kind:'free'}],i:0,fp:{points:0,best:0,combo:0,log:[]}};
  return env.G.fp;
}
const stuck={kind:'ok',landing:'Stuck',ded:0};
function move(name,r=stuck,label){
  const rec={name,letter:'A'}, verdict=env.freePoints(rec,r,label);
  env.landedPost(rec,verdict);
  return verdict;
}
const f=start();
for(let i=0;i<10;i++){
  env.BL.want={name:'Back tuck',tier:1};
  const verdict=move('Back tuck');
  env.gestureBonus({name:'Back tuck'},{saltos:1,shape:'tuck'});
  assert.equal(verdict.scored,i<2);
  assert.equal(verdict.repeat,i>0);
  assert.equal(verdict.clean,true);
  assert.equal(f.log.at(-1).pts,[700,350][i]||0);
}
assert.equal(f.combo,1);
assert.equal(f.points,1050);
assert.equal(f.scoredMoves,2);
assert.deepEqual(env.slowMo.hits,[true]);
assert.deepEqual(applause,[1,0]);
assert.equal(f.different.size,1);
const drill={apparatus:'floor',free:true,landed:env.G.landed};
assert.equal(Mastery.record(drill,true),'Gold · Back tuck');
assert.equal(Mastery.record(drill,true),'');
assert.equal(Journey.state.mastery['floor|back tuck'].clean,10);
for(const name of ['Back pike','Back tuck','Back pike','Back tuck'])move(name);
assert.equal(f.best,2);
for(const name of ['Handstand','Back layout','Full twist','Double pike'])move(name);
assert.equal(f.combo,5);
assert.equal(f.best,5);
assert.equal(f.different.size,6);
assert.equal(move('Double twist',{kind:'ok',landing:'Step',ded:0.1}).clean,false);
assert.equal(f.combo,0);
assert.equal(env.slowMo.hits.at(-1),false);
const refills=env.slowMo.hits.length;
assert.equal(move('Back layout',{kind:'ok',landing:'Fall'}).success,false);
assert.equal(move('Handstand',null,'Lost balance').success,false);
assert.equal(move('Drop off',null,'Kick first').success,false);
env.G.qs=[0,.15];
assert.equal(move('Cartwheel').success,false);
assert.equal(env.slowMo.hits.length,refills);
env.G.qs.push(1);
env.G.spamN=8;
assert.equal(move('Cartwheel').success,false);
env.G.qs.push(.8);
assert.equal(move('Cartwheel').clean,true);
env.APP='vault';
env.G.vault={void:true};
assert.equal(move('Handspring').success,false);
assert.equal(Mastery.rush('e_backPike'),'Bronze · Back pike');
assert.equal(Mastery.rush('backPike',false),'');
assert.equal(Journey.state.mastery['floor|back pike'].clean,0);
for(let i=1;i<=10;i++){
  const rank=Mastery.rush('backPike',true);
  assert.equal(rank,i===3?'Silver · Back pike':i===10?'Gold · Back pike':'');
}
const meet=clean=>Mastery.record({apparatus:'floor',landed:[{name:'Back pike',clean,success:true}]},true);
assert.equal(meet(false),'');
assert.equal(meet(true),'Diamond · Back pike');
// Actual shapes override the skill the player had initially selected.
assert.equal(Mastery.record({apparatus:'hbar',landed:[{id:'hbDoubleBack',name:'Flyaway tucked',clean:true}]}),'Bronze · Flyaway tuck');
assert.equal(Mastery.record({apparatus:'floor',landed:[{id:'doubleBack',name:'Double layout',clean:true}]}),'Bronze · Double layout');
console.log('Passed Free Play repeats, gesture bonuses, timing, invalid attempts, actual shapes and mastery ranks');

// One continuous hold cannot print giants indefinitely. Direction and form
// do not create separate medals or bypass the movement limit.
env.APP='hbar';
env.TRICK=null;
const giant=(form,linked=1,reverse=false)=>env.awardMotion({id:'hbGiant',form,clean:form>=.78,linked,reverse});
const flight=start();
env.G.pass2={live:true};
giant(1);
giant(1,2);
assert.deepEqual(Array.from(flight.log,r=>r.pts),[100,50]);
for(let i=3;i<=100;i++)giant(1,i,true);
assert.equal(flight.points,150);
assert.equal(env.G.landed.length,2);
assert.equal(env.G.landed[0].id,'hbGiant');
assert.equal(env.G.landed[0].automatic,true);
move('Kip');
giant(.3,1,true);
assert.ok(flight.log.at(-1).pts<50);
assert.equal(env.G.landed.at(-1).clean,false);
assert.equal(env.G.landed.at(-1).reverse,true);
console.log('Passed form deductions, repeat cap and renewed credit after a trick');
