"""Run with python tests/progress.py from the game root. Uses temporary browser storage."""
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%d/'%server.server_port
errors=[]
with sync_playwright() as w:
    import shutil
    b=w.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce',service_workers='block')
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if 'Shader Error' in m.text else None)
    # Expose the real result handler in this isolated test response only.
    test=Path('index.html').read_text().replace('window.__shell={',"""window.fixture=m=>{lastRes=m;bankStars(m);Journey.record(m);show('results',false)};window.__shell={""")
    p.route(url,lambda route:route.fulfill(content_type='text/html',body=test))
    p.add_init_script("if(window===top)localStorage.setItem('gymui-ff','true')")
    p.goto(url,wait_until='domcontentloaded')
    def result(app,score,**kw):
        r=dict(apparatus=app,modeKey='arcade',final=score,d=.5,e=score-.5,**kw)
        p.evaluate("m=>{show('pick',false);fixture(m)}",r)
        return p.locator('#resSide').inner_text()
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
    assert p.evaluate('Journey.state.runs===8 && Journey.state.bags.length>=3')
    p.click('#tourResult')
    assert p.locator('#tourNext').inner_text()=='Wear Champion'
    p.click('#tourNext')
    p.reload(wait_until='domcontentloaded')
    assert p.evaluate("__shell.S.design==='champion' && starCount()===18")
    p.click('#playBtn')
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
    p.wait_for_timeout(1200)
    assert not errors, errors
    b.close()
server.shutdown()
print('Passed: tips, stars, replay, modes, unlock, reload, phone and tablet controls')
