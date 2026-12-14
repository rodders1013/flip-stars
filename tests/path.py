"""Run python tests/path.py from the game root. All saves use temporary browser storage."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import shutil
import threading
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
threading.Thread(target=server.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/' % server.server_port
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce', service_workers='block')
    page.set_default_timeout(20000)
    page.route('**/portrait.js*', lambda r: r.fulfill(content_type='text/javascript', body="""
        export function createPortraits(){return {picture(){},live(){},stopLive(){},spin(){}}}
    """))
    page.on('pageerror', lambda e: errors.append(str(e)))
    # The real wheel lesson is exercised by play.py air. Here isolate the shell,
    # so we can repeat deliveries and reject unrelated lesson completions.
    page.route('**/floor.html*', lambda r: r.fulfill(content_type='text/html', body="""<body><script>
        window.__game={embed:{start(c){parent.config=c},pause(){}}};
        parent.postMessage({type:'gym:ready'},'*');
    </script></body>"""))
    page.goto(url, wait_until='domcontentloaded')
    assert 'First flip' in page.inner_text('#pathGo')
    page.click('.arcadeAction')
    assert page.locator('[data-free]').count() == 6
    assert page.locator('.pathLocked i svg:visible').count() == 2
    page.click('[data-hub=crazy]')
    page.click('.clubTry')
    page.click('#pick .back')
    assert page.locator('.pathLocked').count() == 2
    page.click('[data-hub=crazy]')
    page.click('.clubGo')
    page.wait_for_selector('#play.ready')
    assert page.evaluate("config.training.kind==='first'")

    def complete(apparatus):
        page.evaluate("""app => dispatchEvent(new MessageEvent('message',{
            data:{type:'gym:lessonComplete',apparatus:app,...config.training},
            source:__shell.ensureFrame().contentWindow,origin:location.origin
        }))""", apparatus)

    complete('vault')
    assert not page.evaluate('Journey.state.bags.length')
    complete('floor')
    complete('floor')
    assert page.evaluate("Journey.state.bags.join()==='training'")
    page.goto(url+'index.html#home', wait_until='domcontentloaded')
    assert 'Open your bag' in page.inner_text('#pathGo')
    page.click('#pathGo')
    page.locator('.gbChoice button').first.click()
    page.click('[data-act=equip]')
    assert page.evaluate('Journey.state.path.opened && !Journey.state.bags.length')
    assert 'Jump to flip' in page.inner_text('#pathGo')
    page.click('.arcadeAction')
    assert page.locator('[data-hub=crazy] .newMode').is_visible()
    assert page.locator('[data-hub=timed].pathLocked').count()
    page.evaluate("localStorage.setItem('fs-rush-best','1')")
    page.reload(wait_until='domcontentloaded')
    assert not page.locator('.pathLocked').count()
    page.click('#arcade .back')
    page.click('#pathSkip')
    page.evaluate("""()=>{
      const roll={id:'forwardRoll',name:'Forward roll',success:true,clean:true};
      const jump={id:'jump',name:'Straight jump',success:true,clean:true};
      const star={id:'starJump',name:'Star jump',success:true,clean:true};
      const result={apparatus:'floor',training:{complete:true}};
      Journey.record({...result,landed:[roll,roll,roll,jump,{...star,fall:true}]});
      Journey.record({...result,landed:[star],sandbox:true});
    }""")
    assert '2/3' in page.inner_text('#venueTag')
    page.click('#venueTag')
    assert '1 more medal' in page.inner_text('[data-venue=bay]')
    page.click('[data-venue=bay]')
    page.wait_for_selector('#play.ready')
    assert page.evaluate("config.training.kind==='skill' && config.training.id==='starJump'")
    page.evaluate("""()=>Journey.record({apparatus:'floor',training:{complete:true},
      landed:[{id:'starJump',name:'Star jump',success:true,clean:true}]})""")
    page.goto(url, wait_until='domcontentloaded')
    page.click('#venueTag.fresh')
    page.click('[data-venue=bay]')
    page.reload(wait_until='domcontentloaded')
    assert 'Sunset Bay' in page.inner_text('#venueTag')
    assert page.evaluate("Venues.current(Journey.state).id==='bay'")
    assert page.evaluate("Venues.current({mastery:{},path:{venue:'city'}}).id==='club'")
    # A pinned goal should direct players to an eligible apparatus.
    page.evaluate("Gear.open()")
    page.locator('.gbCard.locked[data-act^="item:top-"]').first.click()
    page.click('[data-act=pin]')
    page.evaluate("document.querySelector('.gbBack').closest('dialog').close()")
    assert 'Play ' in page.inner_text('#pathGo')
    page.click('#pathGo')
    page.wait_for_selector('#play.ready')
    assert page.evaluate("config.freestyle && __shell.S.app===Journey.calendar().featured")
    # Saves predating the new journey keep Career, every Arcade mode and existing loot.
    page.evaluate("""()=>{
      localStorage.clear();
      localStorage.setItem('gymui-journey', JSON.stringify({coins:42,bags:['gold']}));
    }""")
    page.goto(url, wait_until='domcontentloaded')
    assert page.evaluate("Journey.state.coins===42 && Journey.state.bags.join()==='gold'")
    assert page.is_visible('#careerGo.heroAction')
    page.click('.arcadeAction')
    assert page.locator('[data-free]').count() == 6
    assert not page.locator('.pathLocked').count()
    assert not errors, errors
    browser.close()
server.shutdown()
print('Passed: intro, first bag, earned modes, venue medals, save migration')
