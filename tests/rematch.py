"""Exercise a missed qualification, practice and resume with an unchanged scorecard."""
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
    p.click('#careerGo')
    p.click('#crStart')
    p.wait_for_function("!!__shell.E()")
    def practise(where):
        p.click(where+' .cr-drill')
        p.wait_for_selector('#play.ready')
        assert p.evaluate("lastConfig.training.fromMeet && lastConfig.training.id==='backTuck'")
        p.evaluate("""()=>dispatchEvent(new MessageEvent('message',{
           source:__shell.ensureFrame().contentWindow,origin:location.origin,
           data:{type:'gym:result',free:true,apparatus:'floor',modeKey:'arcade',
             final:0,training:{complete:true,advance:true},landed:[]}
        }))""")
        p.wait_for_selector(where+'.on')
    p.evaluate("""Career.onResult({final:0,landed:[{id:'backTuck',fall:true}],
                   topDeduction:{v:1,label:'Fall'}})""")
    saved=p.evaluate('Career.state.run')
    practise('#comp')
    assert saved==p.evaluate('Career.state.run')
    p.evaluate('Career.onResult({final:0});Career.onResult({final:0})')
    p.click('#cpGo')
    assert 'to qualify' in p.locator('#pdBody').inner_text()
    assert p.locator('.cr-moment').is_visible()
    prize=p.evaluate('Journey.state.coins')
    practise('#podium')
    assert p.evaluate('Journey.state.coins')==prize
    p.click('#pdNext')
    assert p.evaluate('Career.state.run.i===0 && Career.state.log.length===1')
    assert not errors,errors
    b.close()
server.shutdown()
print('Passed biggest deduction drill, ranking gap, milestone, resume and retry')
