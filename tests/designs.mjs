// Run with node tests/designs.mjs. Use the same save-before-message order as the shell.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../designs.js', import.meta.url), 'utf8');
const events = ['floor','pommel','rings','vault','pbars','highbar'];
const APP = Object.fromEntries(events.map(a => [a, {}]));

function boot(data = {}) {
  let message, beforeReset;
  const notices = [];
  const store = {
    get: (k,d) => structuredClone(data[k] ?? d),
    set: (k,v) => { data[k] = structuredClone(v); }
  };
  const window = {__shell:{APP, S:data.s || {}, store, resStarsN:m=>m.stars, toast:t=>notices.push(t)}};
  const document = {
    createElement:()=>({}), head:{appendChild(){}},
    getElementById:id => id === 'yesReset' && {
      addEventListener(type,fn,capture){ if (type === 'click' && capture) beforeReset = fn; }
    }
  };
  vm.runInNewContext(source, {
    window, document, setTimeout:fn=>fn(),
    addEventListener(type,fn){ if (type === 'message') message = fn; }
  });
  function result(opts = {}) {
    const m = {type:'gym:result',apparatus:'floor',modeKey:'arcade',final:9,stars:2,...opts};
    if (m.final > 0 && !m.training && !m.sandbox && !m.lab && !m.invalid && !m.practiceOnly) {
      const best = (data.best ??= {})[m.apparatus] ??= {};
      const key = (m.free?'free-':'') + m.modeKey;
      best[key] = Math.max(best[key] || 0, m.final);
      if (!m.free) {
        const card = (data.allAround ??= {})['open-'+key] ??= {};
        card[m.apparatus] = Math.max(card[m.apparatus] || 0, m.stars);
      }
    }
    message({data:m});
  }
  function reset() {
    beforeReset?.();
    delete data.career;
    delete data.best;
  }
  return {result, reset, notices, unlocked:()=>[...window.__designs.unlocked()]};
}

const save = {};
let player = boot(save);
for (const flag of ['training','lab','sandbox','practiceOnly','invalid']) player.result({[flag]:true, modeKey:'crazy'});
player.result({final:0});
for (const apparatus of events) player.result({free:true,apparatus});
assert.deepEqual(player.unlocked(), ['classic','plain']);
player = boot(save);
assert.deepEqual(player.unlocked(), ['classic','plain']);
player.result({free:true,modeKey:'crazy'});
assert.deepEqual(player.unlocked(), ['classic','plain','lightning']);
player = boot(save);
assert.deepEqual(player.unlocked(), ['classic','plain','lightning']);
player.result();
assert.equal(save.look.runs,1);
assert.equal(save.look.stars,2);
assert.ok(player.unlocked().includes('sash'));
assert.match(player.notices[0], /Sash/);
player.result();
assert.ok(player.unlocked().includes('star'));
assert.ok(!player.unlocked().includes('flames'));
player.result({stars:1});
assert.ok(player.unlocked().includes('flames'));
player.result();
player = boot(save);
assert.ok(!player.unlocked().includes('stripes'));
player.result();
assert.equal(save.look.runs,5);
assert.ok(boot(save).unlocked().includes('stripes'));

// Profile predating the design counters. Repeated loads cannot inflate totals.
const legacy = {best:{floor:{arcade:8,realistic:7,'free-normal':1200},vault:{arcade:9,normal:8}}};
player = boot(legacy);
assert.equal(legacy.look.runs,4);
assert.ok(!player.unlocked().includes('stripes'));
boot(legacy).result();
assert.equal(legacy.look.runs,5);
assert.ok(boot(legacy).unlocked().includes('stripes'));
const equipped = {s:{design:'stripes'},look:{runs:5},journey:{runs:1}};
assert.ok(boot(equipped).unlocked().includes('stripes'));
assert.equal(equipped.s.design,'stripes');

const medals = {allAround:{'open-normal':{floor:3,rings:2}}};
player = boot(medals);
assert.deepEqual(player.unlocked(), ['classic','plain','sash','star','flames']);
for (const apparatus of events) player.result({apparatus,stars:3});
assert.ok(player.unlocked().includes('champion'));
medals.career = {medals:{g:1}};
assert.ok(player.unlocked().includes('gold'));
player.reset();
assert.ok(player.unlocked().includes('gold'));
assert.ok(boot(medals).unlocked().includes('gold'));
assert.ok(boot({journey:{meetClaims:{'0-0':{gold:true}}}}).unlocked().includes('gold'));
console.log('Passed routine-only designs, Crazy, stars, older profiles and Career gold after reset');
