"""Run with python tests/progress.py from the game root. Uses temporary browser storage."""
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import shutil
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%d/'%server.server_port
errors=[]
with sync_playwright() as w:
    b=w.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce',service_workers='block')
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if 'Shader Error' in m.text else None)
    # Use the production result handler with a stand-in game frame. The six-event
    # test exercises the actual renderer separately.
    p.route("**/floor.html*", lambda route: route.fulfill(content_type="text/html", body="""<body><script>window.__game={embed:{start(c){parent.lastConfig=c},pause(){}}};parent.postMessage({type:"gym:ready"},"*");</script></body>"""))
    p.goto(url,wait_until='domcontentloaded')
    # A former Level 1 player keeps the best result per event, not a sum
    # of stars from overlapping cards. The old selector no longer affects play.
    p.evaluate('''()=>{
        localStorage.setItem('gymui-s',JSON.stringify({level:'l1',name:'Jo'}));
        localStorage.setItem('gymui-allAround',JSON.stringify({
          'l1-normal':{rings:2,floor:1},'sen-normal':{rings:1,floor:3},'u14-normal':{vault:3}
        }));
    }''')
    p.reload(wait_until='domcontentloaded')
    assert p.evaluate("starCount('normal')===8 && starCount()===0 && __shell.S.name==='Jo' && !('level' in __shell.S)")
    assert p.locator('#ageChip,#age,[data-go=age]').count()==0
    p.evaluate('__shell.ensureFrame()')
    p.wait_for_function('!!__shell.E()')
    # The shell must keep lab physics, lessons and record attempts isolated.
    p.click('.arcadeAction')
    assert p.locator('#arcade [data-free]').count()==6
    assert p.locator('[data-hub=lab]').count()==1
    p.click('#arcade [data-hub=lab]')
    p.click('#labSheet [data-p="1"]')
    p.click('#labDone')
    p.click('#goBtn')
    assert p.evaluate("!('age' in lastConfig) && !lastConfig.career")
    assert p.evaluate('lastConfig.sandbox.gravity<1 && !lastConfig.freestyle')
    def quit_game():
        p.wait_for_selector("#play.ready")
        p.evaluate('pauseGame()')
        p.click('#quit')
    quit_game()
    p.click('#pick .back')
    p.click('[data-free=rings]')
    assert p.evaluate('lastConfig.freestyle && lastConfig.apparatus==="rings" && lastConfig.difficulty==="normal" && !lastConfig.sandbox')
    quit_game()
    p.click('#arcade .back')
    p.click('#playBtn')
    assert p.locator('#quickFlip.sc-first').is_visible()
    p.click('#school [data-style=gestures]')
    assert 'Swipe up' in p.locator('#quickFlip').inner_text()
    p.reload()
    p.wait_for_selector('#school [data-style=gestures][aria-pressed=true]')
    p.click('#school [data-style=buttons]')
    assert 'wheel' in p.locator('#quickFlip').inner_text()
    p.click('#quickFlip')
    quit_game()
    assert p.locator('#quickFlip.sc-first').is_visible()
    def complete_banner():
        p.click('.sc-first')
        p.wait_for_selector('#play.ready')
        p.evaluate('''() => dispatchEvent(new MessageEvent('message',{
          data:{type:'gym:lessonComplete',apparatus:lastConfig.apparatus,...lastConfig.training},
          source:__shell.ensureFrame().contentWindow,origin:location.origin
        }))''')
        quit_game()
    complete_banner()
    p.reload(wait_until='domcontentloaded')
    assert p.locator('.sc-first b').inner_text()=='Jump to flip'
    assert p.locator('#quickFlip:not(.sc-first)').is_visible()
    complete_banner()
    assert p.locator('.sc-first b').inner_text()=='Stick the landing'
    p.click('[data-school=combo]')
    p.click('[data-combo="0"]')
    assert p.evaluate('lastConfig.training.kind==="combo" && lastConfig.difficulty==="easy" && !lastConfig.freestyle')
    quit_game()
    p.click('#school .back')
    p.click('.arcadeAction')
    p.click('[data-hub=routines]')
    assert p.locator('#playKind').is_hidden()
    p.click('#apps [data-a=floor]')
    p.click('[data-plan=set]')
    p.click('#goBtn')
    assert p.evaluate("lastConfig.setRoutine && !lastConfig.career")
    quit_game()
    p.click('[data-plan=open]')
    p.click('#goBtn')
    assert p.evaluate("!lastConfig.setRoutine && !('age' in lastConfig) && !lastConfig.appLevel")
    quit_game()
    p.click('#apps [data-a=pommel]')
    p.click('#sizeBtn')
    assert p.locator('#twOpts .sel').inner_text()=='Horse'
    p.click('#twOpts [data-i="0"]')
    p.click('#twDone')
    p.click('#goBtn')
    assert p.evaluate("lastConfig.size==='small' && !('age' in lastConfig)")
    quit_game()
    def result(app,score,**kw):
        r=dict(apparatus=app,modeKey='arcade',final=score,d=.5,e=score-.5,**kw)
        p.evaluate("""m => {
            __shell.show('pick',false);
            __shell.S.app=m.apparatus==='hbar'?'highbar':m.apparatus;
            __shell.S.play=m.free?'free':'routine';
            __shell.startGame();
            const source = __shell.ensureFrame().contentWindow;
            const send=()=>dispatchEvent(new MessageEvent('message', {
                data: {...m, type:'gym:result'}, source, origin:location.origin
            }));
            send();
            const runs=Journey.state.runs, looks=__shell.store.get('look',{}).runs;
            send();
            if(Journey.state.runs!==runs || __shell.store.get('look',{}).runs!==looks)
                throw Error('Duplicate result counted twice');
        }""", r)
        return p.locator('#resSide').inner_text()
    assert 'Find your rhythm' in result('floor',3.15,practiceOnly=True)
    assert p.evaluate('Journey.state.xp===0 && Journey.state.runs===0 && starCount()===0')
    assert 'sprint' in result('vault',0,invalid='Run stopped')
    assert p.evaluate('starCount()')==0
    assert 'bottom' in result('pbars',8.2,dedsV=[{'label':'Missed every beat','v':2}])
    assert p.evaluate('starCount()')==2
    result('pbars',6)
    assert p.evaluate('starCount()')==2
    result('rings',10,lab=True)
    result('pommel',10,free=True)
    assert p.evaluate('starCount()')==2
    for a in ['floor','vault','pommel','rings','pbars','hbar']:
        result(a,10)
    assert p.evaluate("starCount()===18 && __designs.unlocked().includes('champion')")
    assert p.locator('#earned').is_visible() and p.locator('#resNext').is_visible()
    assert p.evaluate("Journey.state.runs===8 && Journey.state.bags.filter(b=>b==='champion').length===1")
    p.click('#tourResult')
    assert p.locator('#tourNext').inner_text()=='Wear Champion'
    p.click('#tourNext')
    p.reload(wait_until='domcontentloaded')
    assert p.evaluate("__shell.S.design==='champion' && starCount()===18 && starCount('normal')===8")
    p.click('.arcadeAction')
    p.click('[data-hub=routines]')
    p.click('#pickDiff');p.click('[data-diff=expert]')
    assert p.evaluate('starCount()')==0
    p.click('#pickDiff');p.click('[data-diff=easy]')
    assert p.evaluate('starCount()')==18
    for width,height in [(320,568),(390,844),(667,375),(1024,768)]:
        p.set_viewport_size(dict(width=width,height=height))
        result('vault',0,invalid='Missed the board')
        assert p.evaluate("""()=>Array.from(document.querySelectorAll('#results .bar button')).every(el=>{
          const b=el.getBoundingClientRect();return b.top>0 && b.bottom<=innerHeight+1 && b.left>=0 && b.right<=innerWidth+1
        })""")
    # Resume a meet across a reload and verify that one win grants one bag.
    p.click('#resHome')
    p.click('#careerGo')
    p.click('#crUnlocks')
    assert 'Under 10' in p.locator('#nwBody').inner_text()
    p.click('#nwGo')
    p.click('#crStart')
    p.click('#cpGo')
    p.wait_for_selector("#play.ready")
    assert p.evaluate("lastConfig.career && lastConfig.age==='sw2' && lastConfig.appLevel==='u8' && !lastConfig.size")
    p.evaluate("Career.onResult({final:20})")
    p.reload(wait_until='domcontentloaded')
    p.click('#careerGo')
    p.click('#crStart')
    assert p.evaluate('Career.state.run.i===1')
    p.evaluate("Career.onResult({final:20}); Career.onResult({final:20})")
    before = p.evaluate('Journey.state.bags.length')
    p.click('#cpGo')
    assert p.evaluate('Journey.state.wins[1]===1 && Career.state.comp===1')
    assert p.evaluate('Journey.state.bags.length') == before + 1
    assert not errors, errors
    b.close()
server.shutdown()
print('Passed: tips, stars, career, modes, unlock, reload, phone and tablet controls')
