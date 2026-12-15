import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const slots=new Map();
const localStorage={
  getItem:key=>slots.get(key)??null,
  setItem:(key,value)=>slots.set(key,value)
};
let reset;
function launch(){
  const game={localStorage,__shell:{$:id=>id==='#yesReset'?{addEventListener:(_,cb)=>reset=cb}:null,draw:{}},
    addEventListener(){}};
  game.window=game;
  vm.runInNewContext(readFileSync(new URL('../arcade-records.js',import.meta.url),'utf8'),game);
  return game.ArcadeRecords;
}

const book=launch();
assert.equal(book.count(),0);
assert.equal(book.record({height:NaN,combo:-5,rotations:'2',dismount:Infinity,foo:3}).improved.length,0);
assert.equal(slots.size,0);
assert.equal(book.record({height:1.6,combo:1,rotations:1}).gained,2);
assert.equal(book.record({height:1.2,combo:1}).improved.length,0);
assert.equal(launch().read().height,1.6);
assert.equal(launch().record({airtime:2,combo:5,recovery:100,streak:12,dismount:3000,rotations:3,height:4}).gained,19);
assert.equal(book.count(),21);
reset();
assert.equal(book.count(),21);
assert.equal(book.read().combo,0);
assert.equal(book.record({combo:5}).gained,0);
assert.equal(book.read().combo,5);
slots.set('gymui-arcade-records','broken');
assert.equal(launch().count(),0);
assert.equal(book.record({recovery:25}).gained,1);

assert.equal(book.record({airtime:1.3-1e-14}).gained,2);
console.log('Passed record persistence, medal boundaries, reset and damaged saves');
