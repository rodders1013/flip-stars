"""Exercise the real course and physics with a fixed frame clock. Serve the game on 8765."""
import shutil
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=shutil.which('chromium'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 760, 'height': 390})
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.add_init_script("""const raf = requestAnimationFrame;
      window.requestAnimationFrame = cb => cb.name === 'frame' ? (window.advance = cb, 1) : raf(cb);""")
    page.goto('http://127.0.0.1:8765/build.html')
    page.wait_for_function('!!window.__build && !!window.advance')
    page.evaluate("""() => {
      const game = __build;
      let now = performance.now();
      performance.now = () => now;
      window.__perfB = {tick: () => false, setSun: () => {}};
      window.stepGame = () => advance(now += 50);
      game.startEndless(42);
      for (let i = 0; i < 900 && !game.P.done; i++) stepGame();
    }""")
    assert page.evaluate('__build.P.done && !__build.TR.score && !__build.TR.tricks')
    # This seed exercises a grip after the previous rings have left the physics world.
    run = page.evaluate("""() => {
      const a = __build, stations = new Set();
      a.startEndless(42);
      let last, turn = 0, move = 0;
      for (let i=1; i<=3600 && !a.P.done; i++) {
        stepGame();
        const type = a.stations.status()?.type;
        if (type !== last) { last = type; turn = 0; }
        if (type) stations.add(type);
        if (i % 32 === 10) {
          const index = type ? (turn++ >= 2 ? 2 : turn % 2) : [0,2,1][move++ % 3];
          a.padAction(index,'',true);
          a.padAction(index,'',false);
        }
      }
      return [a.E.dist,a.TR.tricks,a.E.run.best,[...stations],a.course.pieces.length];
    }""")
    distance, tricks, best, stations, pieces = run
    assert distance > 150 and tricks > 25 and best >= 5 and 'rings' in stations and pieces < 40, run
    def setting(key):
        page.evaluate("""key => {
          rushOptions.click();
          document.querySelector('[data-rush="'+key+'"]').click();
        }""", key)
    setting('finish')
    page.wait_for_selector('#doneSheet.on')
    page.evaluate('dShare.click()')
    code = page.locator('#rsCode').text_content()
    assert code.startswith('R-')
    page.evaluate('rsBack.click(); dSame.click(); stepGame()')
    assert page.evaluate('__build.E.seed===42 && !__build.TR.score && !__build.P.done')
    setting('code')
    page.evaluate('code=>{rsIn.value=code; rsGo.click(); stepGame()}', code)
    assert page.evaluate('__build.E.friend') == best
    setting('time')
    page.evaluate('stepGame()')
    assert page.evaluate('__build.E.timed && __build.E.time < 55')
    page.evaluate('for(let i=0;i<1200 && !__build.P.done;i++)stepGame()')
    assert page.evaluate('__build.P.done && !__build.TR.score && !__build.TR.tricks && !__build.E.earnedMetres')
    page.wait_for_selector('#doneSheet.on')
    page.evaluate('dShare.click()')
    assert len(page.locator('#rsCode').text_content()) == 9
    assert not errors, errors
    print('Passed idle, long run, restart, share, ghost and clock checks', run)
    browser.close()
