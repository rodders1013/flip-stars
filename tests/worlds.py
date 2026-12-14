"""Exercise the cup map and score settlement. The frame returns scripted scores."""
from http.server import ThreadingHTTPServer
import shutil
import threading
from playwright.sync_api import sync_playwright
from all_moves import Quiet
import os

with ThreadingHTTPServer(('127.0.0.1',0),Quiet) as server,sync_playwright() as w:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=os.getenv('GAME_URL',f'http://127.0.0.1:{server.server_port}/')
    b=w.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    p=b.new_page(has_touch=True,is_mobile=True,viewport={'width':390,'height':844},service_workers='block',reduced_motion='reduce')
    p.set_default_timeout(30000)
    p.add_init_script('WebGL2RenderingContext.prototype.drawElements=function(){}')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('**/floor.html*',lambda r:r.fulfill(content_type='text/html',body="""<body><script>
        window.__game={embed:{start(c){parent.cfgTest=c},pause(){}}};
        parent.postMessage({type:'gym:ready'},'*');</script></body>"""))
    p.goto(url,wait_until='domcontentloaded')
    p.evaluate("""()=>{
      Journey.state.mastery=Object.fromEntries(Array.from({length:148},(_,i)=>[i,{won:1}]));
      Journey.state.path.skip=true;
      Journey.save();
      Hub.refresh()
    }""")
    p.tap('#venueTag')
    p.tap('[data-venue=bay]')
    p.tap('#venueTag')
    p.tap('[data-venue=bay]')
    p.wait_for_selector('#worldCup[open]')
    if os.getenv('SHOTS'):p.screenshot(path='/tmp/wcstart.jpg')
    p.tap('[data-stop="0"]')
    p.wait_for_function('window.cfgTest?.world.id==="bay"')
    p.evaluate("""()=>dispatchEvent(new MessageEvent('message',{source:__shell.ensureFrame().contentWindow,
      origin:location.origin,data:{type:'gym:result',modeKey:cfgTest.mode,apparatus:'floor',free:true,points:300,final:300,
      scoredMoves:2,bestCombo:1,landed:['Straight jump','Round-off'].map(name=>({name,scored:true,success:true})),
      freestyle:{score:300,combo:1}}}))""")
    p.wait_for_selector('#results.on .venueStep')
    assert p.evaluate("Journey.state.exhibitions.bay.won===1")
    p.tap('.venueStep')
    p.wait_for_selector('#worldCup[open]')
    if os.getenv('SHOTS'):p.screenshot(path='/tmp/wcnext.jpg')
    p.evaluate("document.querySelector('#worldCup').close()")
    # Check every score gate, including out-of-order launches and replay payments.
    for id in ['bay','peak','orbit','city','grand','legends']:
        p.evaluate("""id=>{
          const d=Journey.state;
          d.path.venue=id;Journey.save();
          const count=id==='grand'?6:4;
          for(let i=d.exhibitions[id]?.won||0;i<count;i++){
            const ticket={id,i},last=i===count-1;
            const app={bay:['floor','vault','floor','rings'],peak:['pbars','floor','vault','pommel'],orbit:['floor','highbar','floor','floor'],city:['rings','highbar','pbars','vault'],grand:['pommel','pbars','rings','vault','floor','highbar'],legends:['floor','rings','highbar','pbars']}[id][i];
            const move={bay:'backTuck',peak:'vaultHandspring',orbit:'backLayout',city:'pbLsit',grand:'rgCross',legends:'hbFlyawayPike'}[id];
            const m={world:ticket,modeKey:id==='orbit'&&!i?'crazy':'arcade',apparatus:app,free:!last,final:10,bestCombo:4,landed:[move,'b','c','d'].map(id=>({name:id,id,success:true,clean:true,scored:true}))};
            Worlds.record({...m,invalid:true});
            Worlds.record({...m,final:last?6:0});
            Worlds.record({...m,world:{id,i:i+1}});
            if((d.exhibitions[id]?.won||0)!==i)throw Error('Untimely credit');
            const before=d.bags.length;
            Worlds.record(m);
            Worlds.record({...m});
            if(d.exhibitions[id].won!==i+1||d.bags.length!==before+Number(last))throw Error('Gate '+i);
          }
          Journey.save()
        }""",id)
    p.set_viewport_size({'width':568,'height':320})
    p.evaluate("Worlds.open('legends')")
    p.wait_for_selector('#wcWear')
    if os.getenv('SHOTS'):p.screenshot(path='/tmp/wcwon.jpg')
    p.tap('#wcWear')
    p.reload(wait_until='domcontentloaded')
    assert p.evaluate("Worlds.trophies().length===6 && __shell.S.top==='#131827'")
    assert not errors,errors
    b.close()
    server.shutdown()
    print('Passed venue launch, six cups, invalid scores, duplicate rewards, kit and reload')
