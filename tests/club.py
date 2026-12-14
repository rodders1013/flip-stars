"""Exercise club projects, persistence and stale offers on phone screens."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading, shutil
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

with ThreadingHTTPServer(('127.0.0.1',0),Quiet) as server,sync_playwright() as w:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    b=w.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    c=b.new_context(viewport={'width':390,'height':844},has_touch=True,reduced_motion='reduce',service_workers='block')
    p=c.new_page();errors=[]
    p.set_default_timeout(8000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("WebGL2RenderingContext.prototype.drawElements=function(){}")
    p.route('**/floor.html*',lambda r:r.fulfill(content_type='text/html',body="""<body><script>
        window.__game={embed:{start(c){parent.config=c},pause(){}}};
        parent.postMessage({type:'gym:ready'},'*')</script></body>"""))
    u='http://127.0.0.1:%d/'%server.server_port
    p.goto(u,wait_until='domcontentloaded')
    def tap(key):p.tap('[data-club="'+key+'"]')
    p.tap('[data-hub=gym]')
    tap('pin')
    assert p.evaluate('Journey.state.club.target==="flags" && !Journey.state.coins')
    tap('exit')
    p.evaluate("Journey.state.coins=40000;Journey.save()")
    p.tap('[data-hub=gym]')
    for x,y in [(390,844),(320,568),(844,390),(568,320)]:
        p.set_viewport_size(dict(width=x,height=y))
        assert p.evaluate('clubShop.scrollWidth===clubShop.clientWidth')
    tap('buy:flags:0')
    tap('paint:2')
    assert p.evaluate('Journey.state.club.colour===2 && Journey.state.coins===39965')
    tap('select:seats')
    p.evaluate("""()=>{const button=document.querySelector('[data-club="buy:seats:0"]');
       const fresh=JSON.parse(localStorage['gymui-journey']);
       fresh.club.seats=1;fresh.coins-=950;
       localStorage['gymui-journey']=JSON.stringify(fresh);button.click()}""")
    assert p.evaluate('Journey.state.coins===39015 && Journey.state.club.seats===1')
    for i in range(1,12):
        tap('select:seats')
        tap('buy:seats:'+str(i))
    for name in ['pit','rig','lights','shelf']:
        tap('select:'+name);tap('buy:'+name+':0')
    assert p.evaluate("Club.built()===17 && Club.trophies().includes('Full house')")
    tap('cabinet')
    assert 'Full house' in p.inner_text('#clubShop')
    p.reload(wait_until='domcontentloaded')
    assert p.evaluate('Club.built()===17 && Journey.state.club.colour===2')
    p.tap('[data-hub=gym]');tap('select:pit')
    p.set_viewport_size(dict(width=390,height=844))
    tap('lesson:1')
    p.wait_for_function('window.config?.training?.id==="club-1"')
    assert p.evaluate("config.training.steps.map(s=>s.id).join(',')==='roundoff,backTuck,backPike'")
    assert not errors,errors
    b.close()
print('Passed all 17 club upgrades, persistence, touch, combo launch and stale price check')
