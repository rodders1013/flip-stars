import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const env={window:{}};
vm.runInNewContext(readFileSync(new URL('../swing-recognition.js',import.meta.url),'utf8'),env);
const {SwingRecognition}=env.window;
const circle=2*Math.PI;
function track(app='hbar'){
  const detector=new SwingRecognition(app);
  const moves=[];
  let a=0;
  detector.sample(0,false);
  function travel(to,drive=true,bend=0){
    const segment=angle=>({body:{rotation:()=>({x:Math.sin(angle/2),y:0,z:0,w:Math.cos(angle/2)})}});
    const straight=segment(0);
    const parts={pelvis:straight,thighL:straight,thighR:straight,shinL:straight,shinR:segment(bend)};
    const from=a;
    for(let i=1;i<=180;i++){
      a=from+(to-from)*i/180;
      const move=detector.sample(Math.atan2(Math.sin(a),Math.cos(a)),drive&&i===1,parts);
      if(move)moves.push(move);
    }
  }
  return {detector,moves,travel};
}
{
  const {moves,travel}=track();
  travel(circle,false);
  assert.equal(moves.length,0);
  for(let n=0;n<8;n++){
    travel(circle+3.1);
    travel(circle-3.1);
  }
  assert.deepEqual(moves.map(m=>m.id),['hbSwing']);
}
{
  const {moves,travel}=track();
  travel(circle-.02);
  assert.equal(moves.length,1);
  travel(circle+.01);
  assert.equal(moves[1].id,'hbGiant');
  assert.ok(moves[1].clean);
  travel(2*circle+.03,true,.6);
  assert.equal(moves[2].linked,2);
  assert.equal(moves[2].clean,false);
  assert.ok(moves[1].form>moves[2].form);
  travel(3*circle+.05,false);
  assert.equal(moves.length,3,'coasting cannot farm giants');
  travel(2*circle);
  assert.ok(moves[3].reverse);
  assert.equal(moves[3].linked,1);
}
{
  const {moves,travel,detector}=track();
  travel(.7);
  detector.sample(-2,true);
  travel(-1);
  assert.equal(moves.length,0,'discontinuities cannot be a giant');
  const down={x:0,y:1};
  detector.steer(down,.2);
  assert.equal(detector.direction,1);
  detector.steer(down,.2);
  detector.steer(down,3);
  assert.equal(detector.direction,-1);
  detector.steer({x:1,y:0},.1);
  detector.steer(down,.4);
  assert.equal(detector.direction,1);
}
{
  const {moves,travel}=track('rings');
  travel(2*circle);
  assert.deepEqual(moves.map(m=>m.id),['rgSwing']);
}
{
  const {moves,travel}=track('pbars');
  travel(.9);
  assert.equal(moves.length,0);
  travel(-.9);
  travel(.9);
  assert.deepEqual(moves.map(m=>m.id),['pbSwing']);
}
console.log('Passed driven swings, full and reverse giants, form, coasting and winding changes');
