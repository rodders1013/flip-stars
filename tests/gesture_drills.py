"""Run with the local server used by tests/play.py. Use real pointer events
for a guided exercise on every apparatus and a two-finger vault run.
"""
import os
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright


# Stop the simulation clock at each cue, preserving actual input and grading.
hook = """window.__game = {embed,
  start(app,id){
    embed.start({apparatus:app,mode:'arcade',difficulty:'easy',play:'free',
      training:{kind:'technique',id,title:id},sound:false});
  },
  next(){
    for(let i=0;i<3600&&!paused&&!G.retry;i++){
      const cue = $('mainTxt').textContent;
      if(!pressQ.length){
        if(G.onPress||G.onTap)return 'start';
        if(beat&&!beat.done&&G.time+DT>=beat.at)return 'ring';
        if(cue==='LET GO'&&input.main&&canOpen(GY.st.livePe))return 'open';
        if(cue==='HOLD'&&!input.main)return 'hold';
        if(APP!=='vault'&&input.main&&!['LET GO','HOLD','FASTER','TABLE','PUNCH'].includes(cue))return 'open';
      }
      tick();
    }
    return Training.result().complete ? 'done' : 'failed';
  },
  cue(){
    Training.draw(G,GY.st,beat,canOpen(GY.st.livePe),liveHeld());
    return document.getElementById('coachGesture')?.dataset.gesture;
  },
  held:()=>input.main, steer:()=>dragX
};"""
html = Path('floor.html').read_text().replace('window.__game = { embed };', hook)
html = html.replace('requestAnimationFrame(frame);', '')
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=shutil.which('chromium'),
                                args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':390, 'height':844},
                            has_touch=True, service_workers='block')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/floor.html*', lambda r: r.fulfill(content_type='text/html', body=html))
    page.goto(os.environ.get('GAME_URL', 'http://127.0.0.1:8765')+'/floor.html#embed')
    page.wait_for_function('() => !!window.__game', timeout=90000)
    page.evaluate("GamePadUI.set({mode:'gestures'})")
    page.mouse.move(120, 630)
    for app, move in [('floor','backTuck'), ('pommel','mrCircles'), ('rings','rgSupport'),
                      ('pbars','pbLsit'), ('hbar','hbFlyaway'), ('vault','vaultHandspring')]:
        page.evaluate('args=>__game.start(...args)', [app,move])
        page.wait_for_timeout(80)
        assert not page.locator('#gymPad').is_visible()
        for _ in range(30):
            action = page.evaluate('__game.next()')
            held = page.evaluate('__game.held()')
            cue = page.evaluate('__game.cue()')
            if action in ('start', 'hold'):
                expected = 'hold' if action=='hold' or app in ('floor','vault') else 'tap'
                assert cue==expected, (app, action, cue)
            elif action=='ring':
                assert cue=='tap', (app, action, cue)
            elif action=='open' and app in ('vault','floor'):
                assert cue=='release', (app, action, cue)
            if action=='done':
                page.mouse.up()
                print('Passed', app, move)
                break
            if action=='open':
                page.mouse.up()
            elif action=='ring' and held and app=='vault':
                page.touchscreen.tap(290, 605)
                assert page.evaluate('__game.held()'), 'timing tap released the sprint'
            else:
                assert action in ('start','hold','ring'), (app, move, action)
                if held:
                    page.mouse.up()
                page.mouse.down()
                assert page.evaluate('__game.held()')
                if app=='pbars':
                    page.mouse.move(165, 630)
                    assert page.evaluate('__game.steer()') > 0
                    page.mouse.move(120, 630)
        else:
            raise AssertionError((app, move, 'did not finish'))
    assert not errors, errors
    browser.close()
