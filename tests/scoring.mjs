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
const env = {modeKey:'arcade',mode:{eHalf:true},updateScore(){},setPower(){},prompt(){},nextStep(){},runDelay(){}};
const addDed=html.match(/^const addDed = .*$/m)[0];
const straightBacks=html.match(/^const straightBacks = .*$/m)[0];
vm.runInNewContext([addDed,straightBacks,...['eScore','endPass2','scoreVault','vaultReason','cleanCall','canOpen','releaseWindow','releaseProgress','openAtApex'].map(fn)].join('\n'),env);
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
for (const salto of ['vaultFrontTuckHalf','vaultRocheHalf']) {
  env.G.pass2={salto};
  assert.equal(env.canOpen(-1.7),true);
}
let vy = 1;
env.GY={com:()=>({v:[0,vy,0]})};
for (const pass of [{layoutVault:true}, {salto:'backLayout'}]) {
  env.G.pass2=pass;
  vy=1;
  assert.equal(env.canOpen(-.6),false);
  vy=-1;
  assert.equal(env.canOpen(null),false);
  assert.equal(env.canOpen(0.1),true);
  vy=-3;
  assert.equal(env.canOpen(0.1),false);
}
console.log('Passed: clean routines, missed beats, spam, credit, invalid vault and release timing');

// The engine emits both result and fall for the same missed grip, in either order.
const events = {APP_HOLDS:new Set(), prompt(){}, sfx(){}, apResult(id){events.falls.push(id)}};
vm.runInNewContext(['app2Event','cancelPendingKick'].map(fn).join('\n'),events);
const result = {type:'result',result:{id:'hbSwing',landing:'fall'}};
const fall = {type:'fall'};
for (const order of [[result,fall],[fall,result]]) {
  events.falls=[];
  events.G={pass2:{cur:'hbSwing',salto:'hbFlyaway'}};
  for(const event of order) events.app2Event(event);
  assert.deepEqual(events.falls,['hbSwing']);
}

// The dismount takes over the controls, so a future kick cannot steal HOLD.
events.G={time:1,pass2:{salto:'pbDismount',kicks:4}};
events.beat={at:1.5,done:false};
events.app2Event({type:'skillStart',id:'pbDismount'});
assert.equal(events.beat,null);
assert.equal(events.G.pass2.kicks,3);
assert.equal(events.G.pass2.inSalto,true);

// Callbacks are scoped to the current attempt. A paused or restarted run
// cannot advance its old salute, open a picker or post an extra result.
const clock={paused:false,G:{time:0}};
vm.runInNewContext(['runDelay','advanceDelays'].map(fn).join('\n'),clock);
let transitions=0;
clock.runDelay(()=>{transitions++;clock.runDelay(()=>transitions++,200)},600);
clock.G.time=0.6;
clock.paused=true;
clock.advanceDelays();
assert.equal(transitions,0);
clock.paused=false;
clock.advanceDelays();
assert.equal(transitions,1);
clock.G={time:1};
clock.advanceDelays();
assert.equal(transitions,1);

// Extra presses on a menu or during the salute are harmless. Active swing
// spam is recorded, and a fresh press while paused cannot queue a beat.
const pad={slowMo:{hide(){this.hidden=true}},GamePadUI:{reset(){this.cleared=true}},GZ:{steady:{pointer:1}},floorPad:{action(...args){this.args=args}},eventPad:{reset(){this.cleared=true}},paused:false,G:{phase:'salute',v2:true,time:0},GY:{st:{}},beat:null,
  input:{main:false},pressQ:[],dragX:1,slideAny:{},dragStart:15,
  $(){return {classList:{toggle(){}}}}};
vm.runInNewContext([html.match(/^function liveLegitPress.*$/m)[0],
  ...['beatPress','press','resetInput','pauseRun'].map(fn)].join('\n'),pad);
pad.beatPress();
assert.equal(pad.G.spamN,undefined);
pad.G.phase='swing';
pad.beatPress();
assert.equal(pad.G.spamN,1);
pad.press('main',true);
assert.equal(pad.pressQ.length,1);
pad.pauseRun();
assert.equal(pad.slowMo.hidden,true);
assert.equal(pad.eventPad.cleared,true);
assert.equal(pad.GamePadUI.cleared,true);
assert.equal(pad.GZ.steady,null);
assert.deepEqual(pad.floorPad.args,[3,'',false]);
pad.press('main',true);
assert.equal(pad.input.main,false);
assert.equal(pad.pressQ.length,0);
assert.equal(pad.dragX,0);
console.log('Passed fall, hold transition, pause, restart and input isolation checks.');

// Board power is sampled at the end of the hurdle. An on-time tap may
// arrive a frame after contact. Both rings must still resolve independently.
const vault = {G:{time:0},rules:{setworks:true},VAULT_LIB:[{move:'vaultHandspring'}],
  modeKey:'arcade',DT:1/120,input:{main:true},AP:{v:{boardZ:-2}},beat:null,
  vaultRec:()=>({family:'hs'}),prompt(label){vault.action=label},sfx(){},setPower(){},
  GY:{SKILLS:{vaultHandspring:{shape:'layout'}},st:{phase:'run'},perform(run,m){vault.opts=m.opts}},
  setBeat(delay,cb){vault.beat={delay,cb}},liveTakeoffFail:q=>q<.3};
vm.runInNewContext(['v2VaultReady','vaultEvent'].map(fn).join('\n'),vault);
vault.v2VaultReady(vault.VAULT_LIB[0]);
vault.G.onPress();
for(let i=0;i<120;i++) vault.G.passTick();
vault.GY.st.phase='hurdle';
vault.input.main=false;
for(let i=0;i<30;i++) vault.G.passTick();
assert.equal(vault.G.pass2.speedK,1);
vault.vaultEvent({type:'cue',what:'punch',in:.34});
assert.ok(vault.beat.delay<.26);
assert.equal(vault.opts.power(),1);
const board=vault.beat;
vault.vaultEvent({type:'skillStart',id:'vaultHandspring'});
vault.vaultEvent({type:'cue',what:'hands',in:.41});
assert.equal(vault.beat,board);
board.cb(.8);
assert.equal(vault.opts.power(),1);
assert.notEqual(vault.beat,board);
vault.vaultEvent({type:'hands'});
vault.vaultEvent({type:'takeoff'});
assert.equal(vault.action,'TABLE');
vault.beat.cb(0);
assert.equal(vault.G.pass2.noBlock,true);
console.log('Passed handspring board and table timing checks.');

// Exercise the same result message the menus receive.
const shell = {G:{}, selection:{}, EMBED:false, sandboxOn:()=>false};
vm.runInNewContext(html.slice(html.indexOf('const post = (m)'),html.indexOf('// sandbox (Fun')),shell);
for (const [qs,spamN,practiceOnly] of [[[0,0],0,true],[[.15,.15],50,true],[[1,1],40,true],[[0,.5],1,false]]) {
  shell.G = {qs,spamN};
  shell.m = {type:'gym:result',final:3.15,dedsV:[]};
  vm.runInNewContext('post(m)',shell);
  assert.equal(shell.m.practiceOnly,practiceOnly);
}
console.log('Passed unattended, spam and beginner reward checks');
