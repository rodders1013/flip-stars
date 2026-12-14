"""Run python tests/locker.py from the game root. No network or real player saves."""
import shutil
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    context = browser.new_context(reduced_motion='reduce')
    context.route('http://locker.test/**', lambda route: route.fulfill(content_type='text/html', body='<body></body>'))
    errors = []

    def player():
        p = context.new_page()
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.goto('http://locker.test/')
        p.evaluate("""window.__shell={
          S:{snd:false},saveS(){},toast(){},resStarsN:r=>r.stars,
          store:{get:(k,d)=>JSON.parse(localStorage.getItem(k))??d,
                 set:(k,v)=>localStorage.setItem(k,JSON.stringify(v))}
        }""")
        for file in ['icons.js', 'journey.js', 'daily.js', 'gear.js']:
            p.add_script_tag(path=file)
        return p

    a = player()
    # Use a combo day to isolate validation of the three original goal types.
    a.evaluate("""()=>{
      const day=__daily.cur();
      day.list.find(x=>!['land','any','stars'].includes(x.c.k)).c={k:'combo',app:'floor',need:3,play:'free'};
      __shell.store.set('daily',day);
      const goals=day.list.map(x=>x.c);
      const other=goals.find(c=>c.k==='stars'||c.k==='any');
      const routine={apparatus:other.app,stars:3,final:10};
      const combo={apparatus:'floor',points:400,free:true,bestCombo:5};
      for(const r of [routine,combo])for(const flag of ['invalid','lab','sandbox'])__daily.process({...r,[flag]:true});
      __daily.process({...combo,points:0});
      __daily.process({...combo,scoredMoves:1});
      __daily.process({...routine,final:0});
      if(__daily.cur().list.some(x=>x.done))throw Error('Invalid result counted');
      __daily.process(routine);__daily.process(combo);
      const land=goals.find(c=>c.k==='land');
      __daily.land('floor',land.name,false);
      __daily.land('rings',land.name,true);
      for(let i=0;i<2;i++)__daily.land('floor',land.name,true);
      if(Journey.dailyBonus())throw Error('Paid early');
      // A third clean repeat counts for the daily even when it earns zero.
      const before=localStorage.getItem('cards');
      __daily.land('floor',land.name,true,false);
      const idx=goals.indexOf(land), selected=__daily.target(idx);
      if(!selected.done || selected.prog!==3 || __daily.target(idx,selected.date-1))throw Error('Stale daily');
      if(localStorage.getItem('cards')!==before)throw Error('Repeat paid a card');
    }""")
    assert a.evaluate("Journey.state.bags.join()==='silver' && !Journey.dailyBonus()")
    a.close()
    a, b = player(), player()
    assert not a.evaluate('Journey.dailyBonus()')
    # A stale offer from a smaller collection cannot turn a new bag into cash.
    a.evaluate("""()=>{
      Object.assign(Journey.state,{coins:1000,gearOffers:{silver:[]}});
      Journey.save();Gear.open('bags');
    }""")

    def click(p, action):
        p.locator('[data-act="'+action+'"]').click(timeout=3000)

    # A player can set one goal, switch it and resume without paying or losing progress.
    a.evaluate("Gear.open()")
    click(a, 'item:top-0')
    click(a, 'pin')
    assert a.evaluate("Gear.dream().need===3 && !Gear.dream().ready")
    a.evaluate("""()=>{
      const hit={success:true,clean:true,scored:true};
      const free={apparatus:'floor',free:true,points:150,scoredMoves:1,landed:[hit]};
      for(const skip of ['invalid','lab','sandbox','practiceOnly'])Journey.record({...free,[skip]:true});
      Journey.record({...free,training:{complete:false}});
      Journey.record({...free,landed:[{...hit,scored:false}]});
      if(Gear.dream().progress)throw Error('Invalid gear credit');
      Journey.record(free);Journey.record(free);
      if(Gear.dream().progress!==1)throw Error('Double credit');
    }""")
    click(a, 'back')
    click(a, 'item:top-3')
    click(a, 'pin')
    a.evaluate("Journey.course(3,750,{clean:2})")
    assert a.evaluate("Gear.dream().tasks.map(t=>t.progress).join()==='3,2,1'")
    click(a, 'back')
    click(a, 'item:top-0')
    click(a, 'pin')
    assert a.evaluate("Gear.dream().progress===1")
    a.evaluate("""()=>{
      const landed=[{success:true,clean:true,scored:true}];
      for(let i=0;i<2;i++)Journey.record({apparatus:'floor',landed,training:{kind:'skill',id:'jump',complete:true}});
      if(Gear.dream().progress!==2)throw Error('Lesson credit');
      Journey.record({apparatus:'rings',landed,final:10,stars:1},{competition:true});
      // Isolate the remaining locker checks from earned coins.
      Journey.state.coins=1000;Journey.save();Gear.open('dream');
    }""")
    assert a.evaluate('Gear.dream().ready')
    b.evaluate("Gear.open('dream')")
    click(a,'dreamClaim')
    b.wait_for_function("!document.querySelector('[data-act=dreamClaim]')",timeout=3000)
    assert a.evaluate("!Gear.dream() && Journey.state.items.join()==='top-0' && Journey.state.coins===1000")
    click(a,'equip')
    assert a.evaluate("Gear.worn('top')==='top-0'")
    a.evaluate("Gear.open('bags')")
    click(a, 'bag:silver')
    picks = a.evaluate('Journey.state.gearOffers.silver')
    assert len(set(picks)) == 3
    click(a, 'back')
    click(a, 'collection')
    click(a, 'item:'+picks[0])
    click(a, 'buy')
    assert a.evaluate("Journey.state.coins===750")
    click(a, 'back')
    click(a, 'bags')
    click(a, 'bag:silver')
    fresh = a.evaluate('Journey.state.gearOffers.silver')
    assert fresh[:2] == picks[1:] and picks[0] not in fresh
    b.evaluate("Gear.open('bags')")
    click(b, 'bag:silver')
    click(a, 'claim:'+fresh[0])
    b.wait_for_function("!document.querySelector('.gbChoice')",timeout=3000)
    assert b.evaluate("Journey.state.items.length===3 && !Journey.state.bags.length")
    # Career kit never drops again, even across tabs and reloads.
    assert a.evaluate('Gear.grantStages(3).stage') == 3
    assert not b.evaluate('Gear.grantStages(3)')
    assert b.evaluate('new Set(Journey.state.items).size===6')
    # Fill the bag pool, then verify exactly one payout for the last bag.
    a.evaluate("""()=>{
      Journey.sync(); Gear.open();
      Journey.state.items=[...document.querySelectorAll('[data-act^="item:"]')].map(b=>b.dataset.act.slice(5));
      Journey.state.bags=['gold']; Journey.save(); Gear.open('bags');
    }""")
    click(a, 'bag:gold')
    click(a, 'cash')
    assert a.evaluate('Journey.state.coins===850 && !Journey.state.bags.length')
    assert not errors, errors
    browser.close()
print('Passed dream gear, daily goals, one-time rewards, stale offers, cross-tab claims and completed collections')
