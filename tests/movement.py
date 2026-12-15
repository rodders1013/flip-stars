"""Verify two-thumb play in Free Play. Run alongside tests/controls.py."""
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import threading
from playwright.sync_api import sync_playwright

# Step only physics ourselves. Chromium delivers real multi-touch input and
# still paints the two pads at its ordinary animation frame cadence.
HOOK = """window.__game = {embed, async advance(n){
    for(let i=0;i<n && !paused;i++)tick();
    await new Promise(requestAnimationFrame);
    if(!paused)slowMo.advance(0,1);
    const p=G.pass2;
    return {paid:(G.landed||[]).filter(m=>m.scored).map(m=>m.id),
            motion:p?.motionLabel, phase:G.phase, pose:GY.st.phase, skill:GY.st.skill, kicks:p?.elKicks,
            speed:p?.speedK, board:p?.boardGraded, queue:queuedMove(),
            power:p?.motion?.power,live:GY.liveSwing?.()?.power, points:embed.points(), axis:GamePadUI.motion().x,
            labels:[...document.querySelectorAll('[data-pad]')].map(b=>b.dataset.move)};
}};"""
html = Path('floor.html').read_text().replace('window.__game = { embed };', HOOK)
html = html.replace('requestAnimationFrame(frame);', '')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def game_url():
    if os.getenv('GAME_URL'):
        yield os.environ['GAME_URL'].rstrip('/')
        return
    with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield f'http://127.0.0.1:{server.server_port}'
        finally:
            server.shutdown()


with game_url() as url, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(service_workers='block', has_touch=True,
                            viewport={'width': 390, 'height': 844})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/floor.html*', lambda r: r.fulfill(content_type='text/html', body=html))
    page.goto(url+'/floor.html#embed')
    page.wait_for_function('() => !!window.__game')
    session = page.context.new_cdp_session(page)

    def touch(*points):
        session.send('Input.dispatchTouchEvent', {
            'type': 'touchStart' if points else 'touchEnd', 'touchPoints': list(points)})

    def target(selector, finger):
        r = page.locator(selector).bounding_box()
        return dict(x=r['x']+r['width']/2, y=r['y']+r['height']/2, id=finger)

    def step(n):
        return page.evaluate('n=>__game.advance(n)', n)

    for app in ('floor', 'vault', 'hbar', 'rings', 'pbars', 'pommel'):
        page.evaluate("""apparatus=>__game.embed.start({apparatus, mode:'arcade',
                      difficulty:'easy', play:'free', sound:false, freestyle:true})""", app)
        initial = step(450)
        meter=page.locator('#slowMo')
        assert meter.is_visible() and '100%' in meter.get_attribute('aria-label')
        meter.tap()
        assert meter.get_attribute('aria-pressed')=='true'
        page.evaluate('__game.embed.pause()')
        assert meter.is_hidden()
        page.evaluate('__game.embed.resume()')
        step(0)
        assert meter.get_attribute('aria-pressed')=='false'
        assert initial['axis'] == 0, initial
        if app == 'vault':
            touch(target('[data-pad="0"]', 2))
            touch()
            step(10)
        stick = target('[data-dir=right]', 1)
        touch(stick)
        # Starting a mount must leave the choice screen on this tick, with
        # no intermediate blackout while the player holds the stick.
        if app in ('hbar','rings','pbars','pommel'):
            start = step(1)
            assert start['phase']=='swing' and not page.locator('#fade').count(), (app,start)
        moving = step(110 if app == 'vault' else 180 if app == 'floor' else 400)
        assert moving['axis'] > .5 and 'Kick' not in moving['labels'], (app, moving)
        if app == 'floor':
            assert moving['pose'] == 'jog' and moving['labels'] == ['Jump','Front spring','Front tuck','Finish'], moving
        elif app == 'vault':
            assert moving['speed'] > .8 and moving['labels'][0] == 'Board', moving
        elif app in ('hbar', 'rings'):
            # A held direction should build a big swing within ten seconds
            # without paying unlimited points or shuffling on each turn.
            assert moving['pose'] == 'liveSwing' and moving['live'] > .2, moving
            high = step(800)
            assert high['live'] > .8 and high['labels'][3]=='Finish', high
            if app=='hbar':
                assert high['labels']==['Tkatchev','Kip','Kovacs','Finish'],high
            moving=high
            assert high['points'] > 0, high
            assert step(800)['points'] == step(500)['points']
        elif app == 'pbars':
            assert moving['pose'] == 'support' and moving['power'] > .35, moving
            assert 0 < step(500)['points'] == step(500)['points']
        else:
            assert moving['pose'] == 'circle' and moving['kicks'] >= 1, moving
        assert moving['labels'][3]=='Finish', moving
        second=target('[data-pad="3"]',2);touch(stick,second)
        session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[second]})
        changed=step(2)
        assert changed['axis']>.5 and 'Finish' not in changed['labels'] and all(changed['labels']), changed
        second=target('.padPuck',2);touch(stick,second)
        session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[second]})
        assert step(2)['labels']==moving['labels'], moving
        if app == 'vault': step(66)
        slot = 1 if app in ('hbar', 'rings', 'pbars', 'pommel') else 0
        touch(stick, target(f'[data-pad="{slot}"]', 2))
        result = step(95 if app == 'floor' else 6)
        if app == 'vault':
            assert result['board'] and 'Table' in result['labels'], result
        elif app == 'pommel':
            assert not result['queue'] and result['skill'] in ('phFlairs3','mrFlairs3'), result
            assert result['pose']=='circle', result
            finish=step(900)
            assert result['skill'] in finish['paid'], finish
        else:
            expected = dict(floor='jump', hbar='hbKipCast', rings='rgSupport', pbars='pbLsit')
            assert result['skill'] == expected[app], result
        assert result['axis'] > .5, result
        page.evaluate('__game.embed.restart()')
        state = step(450)
        assert state['axis'] == 0 and state['phase'] == initial['phase'], (app, state)
        touch()
        if app=='pommel':
            touch(stick)
            before=step(455)
            if before['labels'][2]:
                touch(stick, target('[data-pad="2"]', 2))
                changed=step(6)
                assert changed['skill']=='phScissors2' and not changed['queue'], changed
                finish=step(900)
                assert 'phScissors2' in finish['paid'], finish
                page.evaluate('__game.embed.restart()')
                touch()
                step(450)
                touch(stick)
            circles=step(3600)
            assert circles['paid']==['mrCircles','phCircles5'], circles
            touch()
        if app=='hbar':
            touch(stick)
            forward=step(1500)
            assert forward['paid']==['hbSwing','hbGiant','hbGiant'], forward
            # A change on the stick must not replace a target under the other thumb.
            centre=target('.padPuck',2)
            touch(stick,centre)
            session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[target('[data-dir=up]',1),centre]})
            assert step(60)['labels']==forward['labels']
            session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[centre]})
            assert step(3)['labels']==['Kovacs','Gienger','Tkatchev','Finish']
            def slide(point):
                session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[point]})
            slide(target('[data-dir=down]',1))
            page.wait_for_function('GamePadUI.motion().y > .9')
            step(66)
            slide(target('[data-dir=left]',1))
            page.wait_for_function('GamePadUI.motion().x < -.9')
            reverse=step(2300)
            assert 'Reverse giant' in (reverse['motion'] or ''), reverse
            assert reverse['points']==forward['points'], reverse
            touch()
        print('Passed simultaneous movement, trick and restart on', app)
    page.evaluate('__game.embed.start({apparatus:"hbar",mode:"arcade",play:"free",competition:true})')
    step(1)
    assert meter.is_hidden()
    assert not errors, errors
    browser.close()
