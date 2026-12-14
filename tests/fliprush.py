"""Exercise the real course and physics with a fixed frame clock. Serve the game on 8765."""
import shutil
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=shutil.which('chromium'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(has_touch=True, viewport={'width': 760, 'height': 390})
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.add_init_script("""const raf = requestAnimationFrame;
      window.requestAnimationFrame = cb => cb.name === 'frame' ? (window.advance = cb, 1) : raf(cb);""")
    # Expert career settings alone must not disable arcade assists.
    page.add_init_script("if(!localStorage.getItem('gymui-s')) localStorage.setItem('gymui-s',JSON.stringify({mode:'real',difficulty:'expert',freeReal:false}))")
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
    page.evaluate('__build.startEndless(42);stepGame()')
    page.tap('#slowMo')
    page.evaluate('for(let i=0;i<15;i++)stepGame()')
    assert page.locator('#slowMo').get_attribute('aria-pressed')=='true'
    assert '75%' in page.locator('#slowMo').get_attribute('aria-label')
    page.keyboard.press('q')
    assert page.locator('#slowMo').get_attribute('aria-pressed')=='false'
    # Let the first jump reach the apex, then replace the queued choice.
    # Replacing the buffered skill must never award extra takeoffs.
    page.evaluate("""() => {
      const a = __build;
      window.tapMove = (i,dir='') => { a.padAction(i,dir,true); a.padAction(i,dir,false); };
      a.startEndless(42); stepGame(); tapMove(0);
      for (let i=0; i<15; i++) stepGame();
    }""")
    assert page.evaluate("__build.gym.st.phase==='air' && __build.P.speed<.7")
    page.evaluate("tapMove(2,'down'); tapMove(1)")
    assert page.evaluate("__build.gym.kit.queue[0]?.id==='frontHandspring'")
    page.evaluate("tapMove(0,'down')")
    assert page.evaluate("__build.gym.kit.queue.length===1 && __build.gym.kit.queue[0].id==='e_tuckJump' && !__build.TR.tricks")
    page.wait_for_function("document.querySelector('.padQueue')?.textContent==='Tuck jump'")
    page.evaluate('for(let i=0; i<5; i++)stepGame()')
    assert page.evaluate('__build.P.speed>.9')
    page.evaluate('for(let i=0; i<48; i++)stepGame()')
    assert page.evaluate('__build.TR.tricks===2')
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
    # A long run can naturally exhaust Flow. Never click the hidden menu
    # after the result sheet has taken over.
    if not page.evaluate('__build.P.done'):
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
    assert page.locator('#slowMo').is_hidden()
    page.evaluate('''() => {
      __build.startEndless(42,true);
      stepGame(); tapMove(0);
      for (let i=0; i<15; i++) stepGame();
    }''')
    assert page.evaluate('Math.abs(__build.E.time - 54.2)<.001 && __build.P.speed<.7')
    for width, height in [(390, 844), (844, 390)]:
        page.set_viewport_size(dict(width=width, height=height))
        pause = page.locator('#rushOptions').bounding_box()
        score = page.locator('#score').bounding_box()
        assert pause['x'] <= 12 and pause['width'] >= 44 and pause['height'] >= 44
        assert score['x'] + score['width'] >= width - 12 and score['y'] == pause['y']
        assert not page.locator('#pAgain').is_visible()
        remaining = page.evaluate('__build.E.time')
        page.click('#rushOptions')
        page.evaluate('for(let i=0; i<30; i++) stepGame()')
        assert page.evaluate('__build.E.time') == remaining
        page.click('#rushResume')
        page.evaluate('stepGame()')
        assert page.evaluate('__build.E.time') < remaining
    page.click('#rushOptions')
    page.click('#pAgain')
    assert page.evaluate('!RushUI.open && __build.E.timed && __build.E.time===55')
    setting('finish')
    page.wait_for_selector('#doneSheet.on')
    page.evaluate('dSame.click()')
    page.evaluate('for(let i=0;i<1200 && !__build.P.done;i++)stepGame()')
    assert page.evaluate('__build.P.done && !__build.TR.score && !__build.TR.tricks && !__build.E.earnedMetres')
    page.wait_for_selector('#doneSheet.on')
    page.evaluate('dShare.click()')
    assert len(page.locator('#rsCode').text_content()) == 9
    page.click("#rsBack")
    # Tour uses its own course version, ghost key and earned destinations.
    page.evaluate('''() => {
      const a=__build;
      a.startEndless(42,false,true);
      stepGame();
    }''')
    # Follow the same two visible prompts as a first-time player.
    page.wait_for_selector('body[data-rush-guide=up]')
    page.tap('#gymPad [data-dir=up]')
    page.evaluate('stepGame()')
    page.wait_for_selector('body[data-rush-guide=round]')
    assert 'Round-off' in page.locator('#gymPad [data-pad="1"]').inner_text()
    page.tap('#gymPad [data-pad="1"]')
    page.evaluate('for(let i=0;i<130 && __build.TR.tricks<3;i++) stepGame()')
    assert page.evaluate("__build.E.tour.highlight==='Tumbling trio' && __build.TR.tricks===3")
    setting('finish')
    page.wait_for_selector('#doneSheet.on')
    assert page.locator('#rushProgress').inner_text().find('Sunny Beach unlocked') >= 0
    page.click('#dShare')
    tour_code=page.locator('#rsCode').text_content()
    assert tour_code.startswith('R2-') and len(tour_code)==12
    page.click('#rsBack')
    page.click('#rushProgress button')
    assert page.evaluate("__build.course.arena==='beach' && __build.E.tour.world.id==='beach'")
    page.click('#rushOptions')
    page.click('#rushWorlds')
    assert page.locator('#rushGrid button:disabled').count()==4
    page.click('#rushMapBack')
    page.click('[data-rush=code]')
    page.fill('#rsIn',tour_code)
    page.click('#rsGo')
    assert page.evaluate("__build.E.tour.world.id==='gym' && __build.E.seed===42 && __build.E.friend===3")
    assert page.evaluate("!!localStorage.getItem('fs-ghost-tour-42') && !!localStorage.getItem('fs-ghost-rush-42')")
    page.evaluate('for(let i=0;i<900 && !__build.P.done;i++)stepGame()')
    assert page.evaluate('__build.P.done && !__build.TR.score && RushTour.saved().total===1')
    # Earn the first beach badge, then miss the vault twice. Practice
    # starts on the right equipment and returns without banking anything.
    for attempt in range(3):
        page.evaluate('''() => {
          __build.startEndless(43,false,true);
          for(let i=0;i<8;i++)stepGame();
          tapMove(1,'up');
          for(let i=0;i<110;i++)stepGame();
        }''')
        setting('finish')
        page.wait_for_selector('#doneSheet.on')
    assert 'Practise' in page.inner_text('#rushProgress')
    profile=page.evaluate('JSON.stringify(localStorage)')
    page.tap('#rushProgress button')
    page.evaluate('for(let i=0;i<300&&!__build.stations.status();i++)stepGame()')
    assert page.evaluate('__build.E.tour.practice && __build.stations.status().type==="vault"')
    page.tap('#gymPad [data-pad="0"]')
    page.evaluate('for(let i=0;i<190&&!__build.P.done;i++)stepGame()')
    page.wait_for_selector('#doneSheet.on')
    assert 'Goal met' in page.inner_text('#rushProgress')
    assert profile==page.evaluate('JSON.stringify(localStorage)')
    page.tap('#rushProgress button')
    assert page.evaluate('!__build.E.tour.practice && __build.course.arena==="beach"')
    # Switching to Realistic Free Play removes assistance, even on Easy.
    page.evaluate("localStorage.setItem('gymui-s',JSON.stringify({mode:'fun',difficulty:'easy',freeReal:true}))")
    page.reload()
    page.wait_for_function('!!window.__build && !!window.advance')
    realistic = page.evaluate('''() => {
      const a = __build;
      let now = performance.now();
      window.__perfB = {tick: () => false, setSun: () => {}};
      a.enterPlay();
      a.padAction(0,'up',true);
      a.padAction(0,'up',false);
      for(let n=0; n<14; n++) advance(now+=50);
      return [a.gym.mode.name, a.gym.st.phase, a.P.speed];
    }''')
    assert realistic == ['Realistic','air',1], realistic
    page.click('#rushOptions')
    assert not page.locator('#rushFinish').is_visible()
    page.click('#pEdit')
    assert page.locator('#build').is_visible() and not page.evaluate('RushUI.open')
    assert not errors, errors
    print('Passed idle, long run, restart, share, ghost and clock checks', run)
    browser.close()
