import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
let time=0,idle=false,hide
const window={innerWidth:390,devicePixelRatio:2}
const ctx={window,location:{hash:''},document:{hidden:false,addEventListener:(_,cb)=>hide=cb},performance:{now:()=>time}}
vm.runInNewContext(fs.readFileSync('perf.js','utf8'),ctx)
const perf=window.FSPerf({setPixelRatio(){}},{idle:()=>idle})
for(let i=0;i<100;i++){time+=16;perf.tick(.016)}
time+=380;perf.tick(.1)
assert.equal(perf.timing().worst,380)
assert.equal(perf.timing().p95,16)
idle=true
let frames=0
for(let i=0;i<60;i++){time+=1000/60;frames+=Number(perf.tick(1/60))}
assert.equal(frames,8)
idle=false
time+=5000;hide()
assert.ok(perf.tick(.1))
assert.equal(perf.timing().hitches,1)
console.log('Passed idle redraw, real hitch and resume checks')
