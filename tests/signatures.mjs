// Validate the Trick Book against the actual button layout and move callbacks.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const body=src('floor.html').split('const floorControls =')[1];
const moves=vm.runInNewContext('('+body.match(/const moves = (\{[\s\S]*?\});/)[1]+')');
const state=new Map(),localStorage={getItem:k=>state.get(k),setItem:(k,v)=>state.set(k,v)};
function open(){
  const calls=[];
  const window={addEventListener(){},floorPad:{
    ready:()=>true,idle:()=>true,
    action(i,d,down){
      assert.ok(window.Signatures.playing());
      assert.ok(down);
      calls.push(moves[d][i]);
      return true;
    }
  }};
  vm.runInNewContext(src('signatures.js'),{window,localStorage,document:{getElementById:()=>null}});
  return {api:window.Signatures,pad:window.floorPad,calls};
}
const {api,pad,calls}=open();
for(const id of new Set(Object.values(moves).flat())){
  const c=api.command(id);
  assert.equal(moves[c.dir][c.button],id);
}
for(const [id,app,cue] of [
  ['hbGiant','hbar','Swing all the way around'],['hbSwing','highbar','Rock the stick'],
  ['rgSwing','rings','Rock the stick'],['pbSwing','pbars','Rock the stick'],
  ['mrCircles','pommel','Circle the stick'],['phCircles5','pommel','Keep circling the stick'],
  ['hbTkatchev','highbar','Tkatchev']
]){
  const c=api.command(id);
  assert.equal(c.dir,'');
  assert.equal(c.button,null);
  api.pin(id);
  assert.equal(open().api.hint(app),'Pinned · '+cue);
}
// A pin must keep pointing to the right move as the player cycles pages.
const html=src('floor.html');
const high=vm.runInNewContext('('+html.match(/const barIDs=(\{[\s\S]*?\});/)[1]+')').hbar;
const pages=vm.runInNewContext(html.match(/const pages=(\[.*?\]);/)[1]);
for(const id of new Set(Object.values(high).flat())){
  if(api.read().pin===id)api.pin(id);
  api.pin(id);
  for(let page=0;page<pages.length;page++){
    const cue=api.hint('hbar',page);
    const taps=Number(cue.match(/Switch ×(\d+)/)?.[1] || 0);
    assert.ok(high[pages[(page+taps)%pages.length]].includes(id),id+' '+page+' '+cue);
    assert.ok(cue.endsWith(api.command(id).name));
  }
}
api.pin('backPike');
assert.equal(api.hint(),'Back pike · Down + Flip');
assert.equal(api.hint('vault'),'');
api.pin('vaultTsuk');
assert.equal(api.hint('vault'),'Pinned · Left + Tsuk tuck');
assert.equal(open().api.hint('vault'),api.hint('vault'));
api.pin('vaultTsuk');
assert.equal(api.hint('vault'),'');
api.land('jump',true);
api.land('roundoff',false);
api.land('backPike',true);
api.save(2);
assert.equal(api.play(),false);
api.land('handstand',true);
api.land('splitJump',true);
api.save(3);
api.save(3);
assert.equal(api.read().combos.length,1);
pad.idle=()=>false;
assert.equal(api.play(),false);
pad.idle=()=>true;
assert.ok(api.play());
assert.equal(api.play(),false);
api.land('backPike',true);
api.land('handstand',true);
api.land('splitJump',true);
assert.deepEqual(calls,['backPike','handstand','splitJump']);
assert.equal(api.playing(),false);
api.land('jump',true);
assert.equal(api.read().last.join(),'backPike,handstand,splitJump');
api.save(2);
assert.ok(api.play());
api.land('handstand',false);
assert.equal(api.playing(),false);
assert.equal(calls.length,4);
api.assign(0);
assert.ok(api.play());
api.reset();
assert.equal(api.playing(),false);
api.remove(0);
assert.equal(api.play(),false);
assert.equal(api.read().combos.length,1);
console.log('Passed button directions, pins, manual signatures, playback, falls and reset');
