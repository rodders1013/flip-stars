"""Run from the game root with Python Playwright and Chromium."""
from http.server import ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
from all_moves import Quiet
import shutil

with ThreadingHTTPServer(('127.0.0.1',0),Quiet) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='reduce',service_workers='block')
    p.set_default_timeout(45000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('**/floor.html*',lambda r:r.fulfill(content_type='text/html',body="""<body><script>
      window.__game={embed:{start(c){parent.config=c},pause(){}}};
      parent.postMessage({type:'gym:ready'},'*');
    </script></body>"""))
    p.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='domcontentloaded')
    p.tap('#careerGo')
    p.tap('#crStart')
    p.tap('#comp .back')
    previous=p.evaluate('Career.state.run')
    p.tap('#crScout')
    p.tap('[data-scout="2"]')
    assert p.is_disabled('[data-duel]')
    p.tap('[data-scout="1"]')
    def play(score):
        p.tap('[data-duel]')
        p.wait_for_selector('#play.ready')
        assert p.evaluate('config.career && config.competition && config.apparatus==="floor"')
        p.evaluate("""final=>dispatchEvent(new MessageEvent('message',{source:__shell.ensureFrame().contentWindow,origin:location.origin,
              data:{type:'gym:result',apparatus:'floor',final,modeKey:config.mode,landed:[],setworks:true}}))""",score)
        p.wait_for_selector('#duel[open]')
        assert previous==p.evaluate('Career.state.run')
    play(0)
    assert not p.evaluate('!!Journey.state.rivals?.duels?.[1]')
    play(2)
    assert p.evaluate('Journey.state.rivals.duels[1].losses===1')
    p.set_viewport_size(dict(width=568,height=320))
    play(9.9)
    assert p.evaluate('Journey.state.rivals.duels[1].wins===1')
    assert 'Crest won' in p.inner_text('#duel')
    assert p.locator('[data-duel]').bounding_box()['y']<315
    p.tap('[data-wear]')
    assert p.evaluate('__shell.S.top===Career.STAGES[0].kit')
    p.reload()
    p.evaluate('Rivals.open(1)')
    assert p.is_disabled('[data-wear]')
    assert '1 win · 1 loss' in p.inner_text('#duel')
    assert p.evaluate('!!Rivals.trophies()')
    assert not errors,errors
    b.close()
print('Passed duel isolation, invalid run, rematch, unlock, kit and save recovery')
