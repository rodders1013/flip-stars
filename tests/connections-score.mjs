import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const env={};
env.window=env;
vm.runInNewContext(src('connections-score.js'),env);
const skill=id=>({id,success:true,clean:true,scored:true});
function attempt(app,pass={live:true}){
  const state={};
  return (id,t,result,props)=>env.connectionBonus(state,app,t,pass,{...skill(id),...props},result);
}
let land=attempt('floor');
const flip={saltos:-1},rebound={landing:'rebound'};
assert.equal(land('roundoff',1),0);
assert.equal(land('backTuck',3,flip),0);
assert.equal(land('roundoff',5,rebound),0);
assert.equal(land('backTuck',7,flip),100);
land('roundoff',9,rebound);
assert.equal(land('backTuck',11,flip),0);
land('roundoff',12,rebound);
assert.equal(land('doubleBack',15,{saltos:-2}),200);
land('handstand',20,rebound);
assert.equal(land('backHandspring',21),100);
const vault={boardGraded:true,tableGraded:true,bq:1,tq:1,speedK:1,salto:'vaultSuperman'};
land=attempt('vault',vault);
for(const k of ['boardGraded','tableGraded','tq','bq','speedK']){
  const v=vault[k];
  vault[k]=0;
  assert.equal(land(vault.salto,4),0);
  vault[k]=v;
}
assert.equal(land(vault.salto,5,{bonusTwist:true}),200);
assert.equal(land(vault.salto,9,{bonusTwist:true}),0);
for(const [app,start,finish] of [
  ['rings','rgSupport','rgCross'],['hbar','hbKipCast','hbCastHS'],
  ['pbars','pbLsit','pbHandstand'],['pommel','phScissors2','phFlairs5']
]){
  land=attempt(app);
  assert.equal(land(start,1),0);
  assert.equal(land(finish,5),100);
  assert.equal(land(start,8),100);
  assert.equal(land(finish,12),0);
  for(const props of [{fall:true},{success:false},{repeat:true},{scored:false},{clean:false},{recovery:'Saved'}]){
    land=attempt(app);
    land(start,1);
    assert.equal(land(finish,5,null,props),0);
    assert.equal(land(start,8),0);
  }
  land=attempt(app);
  land(start,1);
  assert.equal(land(finish,30),0);
}
const links={},first={live:true};
env.connectionBonus(links,'hbar',1,first,skill('hbKipCast'));
assert.equal(env.connectionBonus(links,'hbar',4,{live:true},skill('hbCastHS')),0);
land=attempt('hbar');
for(let i=0;i<4;i++)assert.equal(land('hbGiant',i,null,{automatic:true}),0);
assert.equal(land('hbKovacs',5),200);
assert.equal(land('hbFlyaway',7,{downgraded:true}),0);

// A link increments the one ledger entry and one score without a fake move.
const html=src('floor.html');
const start=html.indexOf('function landedPost(');
vm.runInNewContext(html.slice(start,html.indexOf('function showCall(',start)),env);
const game={time:1,links:{},pass2:first,fp:{points:500,log:[]}};
const posts=[];
Object.assign(env,{G:game,APP:'hbar',TRICK:null,StudioRun:{},GY:{st:{}},updateScore(){},
  slowMo:{land(){}},$(){return {dataset:{}}},flash(){},post:message=>posts.push(message)});
for(const id of ['hbKipCast','hbCastHS']){
  game.fp.log.push({pts:250,how:''});
  env.landedPost({name:id},skill(id));
  game.time+=2;
}
assert.equal(game.fp.points,600);
assert.equal(game.fp.log[1].pts,350);
assert.equal(posts.length,2);
assert.equal(posts[1].connection,100);
console.log('Passed six-event connections, broken links, repeated pairs and single-score accounting');
