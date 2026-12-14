"""Play a Daily Challenge through the phone UI. Run python tests/play_guide.py."""
from http.server import ThreadingHTTPServer
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright

from all_moves import Quiet


server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 390, 'height': 844},
                            is_mobile=True, has_touch=True, service_workers='block')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Skip GPU draws while running the real input, clock, physics and shell.
    source = Path('floor.html').read_text().replace('renderer.render(scene, camera);', '')
    page.route('**/floor.html*', lambda r: r.fulfill(content_type='text/html', body=source))
    page.goto(f'http://127.0.0.1:{server.server_port}')
    page.evaluate("""()=>{
      const day=__daily.cur();
      day.list[1].c={k:'land',app:'floor',name:'Back tuck',need:3,play:'free'};
      __shell.store.set('daily',day);
    }""")
    page.tap('#questsBtn')
    page.tap('[data-goal="1"]')
    page.wait_for_selector('#play.ready')
    frame = page.locator('#frameBox iframe').element_handle().content_frame()
    assert frame.locator('#arcadeGoal').is_disabled()
    frame.evaluate("GamePadUI.set({mode:'gestures'})")
    frame.wait_for_selector('#coachGesture[data-gesture="backTuck"]')
    assert 'anticlockwise' in frame.inner_text('#hint')
    frame.evaluate("GamePadUI.set({mode:'buttons',hints:false})")
    frame.wait_for_selector('#coachGesture, #coachHand', state='detached')
    frame.evaluate("GamePadUI.set({hints:true})")
    for i in range(1, 4):
        frame.wait_for_selector('[data-pad="2"] #coachHand')
        frame.tap('[data-pad="2"]')
        page.wait_for_function("i=>__daily.target(1).prog===i", arg=i)
        if i == 2:
            points = frame.evaluate('__game.embed.points()')
            assert points > 0
    assert frame.evaluate('__game.embed.points()') == points
    assert 'Done' in frame.inner_text('#arcadeGoal')
    frame.tap('#menuBtn')
    page.wait_for_selector('#finishSession')
    assert page.locator('#quit').is_hidden()
    assert str(points) in page.inner_text('#finishSession')
    page.tap('#finishSession')
    page.wait_for_selector('#results.on')
    assert 'Challenge complete!' in page.inner_text('#results')
    page.tap('#resChange')
    page.wait_for_url('**/#events')
    assert not errors, errors
    browser.close()
server.shutdown()
print('Passed Daily hints, input switching, three clean reps, one scoring exit and return')
