"""Play all six routines, Free Play and airtime training, or pass vault, free or air."""
import math
import os
from pathlib import Path
import shutil
import sys
import time

from playwright.sync_api import TimeoutError as PlaywrightTimeout, sync_playwright

base = os.environ.get('GAME_URL', 'http://127.0.0.1:8765')
out = Path(os.environ.get('OUT', '/tmp/fliptest'))
out.mkdir(parents=True, exist_ok=True)
choices = {
    'floor': ('Back tuck', 'Front tuck', 'Back pike', 'Double back'),
    'pommel': 'Circles, 3 flairs', 'rings': 'Muscle-up, L-sit',
    'vault': 'Tsukahara tucked', 'pbars': 'L-sit, handstand', 'highbar': 'Kip and flyaway',
}

# Read the visible controls. Use the ring animation to anticipate the next beat.
controls = """() => {
    const ring = document.querySelector('#approach');
    return [
        document.querySelector('#mainTxt').textContent,
        document.querySelector('#hint').innerText,
        ring.style.opacity==='1' ? parseFloat(ring.style.transform.slice(6)) : null,
        !document.querySelector('#wob').hidden,
        document.querySelector('#flash.show')?.textContent,
        !document.querySelector('#pick').hidden
    ];
}"""


def shot(app, n):
    p.screenshot(path=out / f'{app}-{n}.jpg', quality=90, timeout=10000)


def play(app):
    print('start', app, time.strftime('%T'))
    if p.url.endswith('#results'):
        p.click('#resChange')
    else:
        p.click('.arcadeAction')
        p.click('[data-hub=routines]')
    p.click(f'#apps [data-a="{app}"]')
    assert p.locator('#playKind').is_hidden()
    if app == 'floor':
        assert p.locator('[data-plan="open"]').get_attribute('aria-pressed') == 'true'
    p.evaluate('window.lastRoutine = null')
    p.click('#goBtn')
    p.wait_for_selector('#play.ready')
    frame = p.locator('#frameBox iframe').element_handle().content_frame()
    pad = frame.locator('#main').bounding_box()
    x, y = pad['x'] + pad['width']/2, pad['y'] + pad['height']/2
    p.mouse.click(x, y, delay=35)
    # Open Floor offers a choice on every pass. Other events use one routine card.
    picks = list(choices[app]) if app == 'floor' else [choices[app]]
    cards = frame.locator('#pick button[data-i]:visible')

    down, shots, last, last_snap = False, 0, None, 0
    for i in range(650):
        if p.url.endswith('#results'):
            break
        action, hint, scale, wobble, feedback, picking = frame.evaluate(controls)
        if picking:
            assert picks, 'Unexpected move picker'
            if down:
                p.mouse.up()
                down = False
            title = picks.pop(0)
            cards.filter(has_text=title).first.click(timeout=15000)
            print('Selected', title)
            continue
        if last != (action, hint, feedback):
            last = (action, hint, feedback)
            print(i, *last)
        # Keep running until the timing ring appears, then press again for the punch.
        if down and not wobble and (action not in ('FASTER', 'HOLD', 'PUNCH', 'TABLE', 'LET GO')
                                    or (scale and action in ('FASTER', 'PUNCH', 'TABLE'))):
            p.mouse.up()
            down = False
        if action == 'LET GO' and down:
            if app in ('vault', 'floor'):
                try:
                    frame.wait_for_function(
                        "()=>document.querySelector('#timingCue:not([hidden])')?.textContent==='OPEN'",
                        timeout=4000, polling=15)
                except PlaywrightTimeout:
                    print('Missed the release window')
            else:
                p.wait_for_timeout(425)
            p.mouse.up()
            down = False
        elif not down and action == 'HOLD':
            p.mouse.move(x, y)
            p.mouse.down()
            down = True
        elif not down and scale and scale < 1.38:
            if action in ('PUNCH', 'TABLE'):
                p.mouse.move(x, y)
                p.mouse.down()
                down = True
            else:
                p.mouse.click(x, y, delay=30)
        elif not down and action == 'TAP' and not scale and 'ring closes' not in hint.lower():
            p.mouse.click(x, y, delay=30)
        if time.monotonic() - last_snap > 1.9 and (not scale or scale > 1.9) and shots < 16:
            shot(app, shots)
            last_snap = time.monotonic()
            shots += 1
        p.wait_for_timeout(70)
    if down:
        p.mouse.up()
    p.wait_for_selector('#results.on', timeout=6500)
    result = p.evaluate('window.lastRoutine')
    assert not picks, ('Missing routine choices', picks)
    expected = 'hbar' if app == 'highbar' else app
    assert result and result['apparatus'] == expected and not result.get('free'), result
    assert math.isfinite(result['final']) and result['final'] >= 0, result
    p.wait_for_timeout(1900)
    shot(app, 'score')
    print('RESULT', app, p.locator('#results').inner_text(), time.strftime('%T'))


def free_play():
    p.goto(base, wait_until='domcontentloaded')
    p.click('.arcadeAction')
    p.evaluate('window.lastLanding=null')
    p.click('[data-free=floor]')
    p.wait_for_selector('#play.ready')
    frame = p.frame_locator('#frameBox iframe')
    frame.locator('#gymPad [data-pad="0"]').click()
    p.wait_for_function("window.lastLanding?.success",timeout=45000)
    frame.locator('#menuBtn').click()
    p.click('#finishSession')
    p.wait_for_selector('#results.on', timeout=15000)
    result = p.evaluate('window.lastRoutine')
    assert result['free'] and result['points'] > 0, result
    assert p.locator('#earned').is_visible()
    assert result['freestyle']['score'] == result['points']
    p.click('#resChange')
    assert p.locator('#arcade.on [data-free=floor] small').is_visible()
    print('RESULT Free play', result['points'], 'points')


def air_lesson():
    # The wheel path remains available even if optional Free Play hints are off.
    p.evaluate('''localStorage.setItem('fs-pad-v1',JSON.stringify({
        mode:'buttons', hints:false, landing:false
    }))''')
    p.goto(base, wait_until='domcontentloaded')
    p.click('#playBtn')
    p.click('#quickFlip')
    p.wait_for_selector('#play.ready')
    frame = p.frame_locator('#frameBox iframe')
    def tap(i):
        frame.locator(f'#gymPad [data-pad="{i}"]').click()
    def cue(text):
        frame.locator('#lessonInfo').filter(has_text=text).wait_for()
    def layout():
        assert not frame.locator('#tray').is_visible()
        assert not frame.locator('#main').is_visible()
        assert not frame.locator('#lessonFinish').is_visible()
        return [frame.locator(sel).bounding_box() for sel in
                ['#lessonSlow','#lessonRetry','.padMoves','.padStick']]
    cue('1/4')
    positions = layout()
    slow, restart, moves, stick = positions
    assert all(box and box['height'] >= 44 for box in positions)
    assert stick['x'] + stick['width'] < slow['x']
    assert restart['x'] + restart['width'] < moves['x']
    tap(0)
    cue('2/4')
    frame.locator('[data-dir="up"]').click()
    cue('Tap Star jump')
    tap(0)
    cue('3/4')
    tap(1)
    cue('4/4')
    tap(2)
    frame.locator('#lessonFinish').filter(has_text='Next').click()
    cue('Jump to flip')
    assert layout() == positions
    cue('Tap Jump')
    tap(0)
    cue('Take your time')
    # Wait well beyond a normal flight to test the indefinite decision point.
    p.wait_for_timeout(3500)
    cue('Take your time')
    tap(2)
    cue('Tap Tumble')
    tap(1)
    cue('Combo landed')
    frame.locator('#lessonAgain').wait_for()
    assert not frame.locator('#lessonRetry').is_visible()
    assert not frame.locator('.padMoves').is_visible()
    frame.locator('#lessonFinish').filter(has_text='Next lesson').click()
    cue('Stick the landing')
    cue('Push right to run')
    assert layout() == positions
    assert frame.locator('#gymPad [data-pad]:enabled').count() == 0
    assert p.evaluate("JSON.parse(localStorage.getItem('fs-pad-v1')).mode") == 'buttons'
    result = p.evaluate('window.lastRoutine')
    assert result['training']['complete'] and not result.get('freestyle'), result
    assert [move['id'] for move in result['landed']] == ['backTuck','roundoff'], result
    print('Passed guided Jump to flip and Tumble after a long pause')


errors = []
with sync_playwright() as w:
    b = w.chromium.launch(executable_path=shutil.which('chromium'), args=['--enable-unsafe-swiftshader'])
    p = b.new_page(viewport={'width':800,'height':600}, device_scale_factor=.65)
    p.set_default_timeout(75000)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.add_init_script("""if (window === top) addEventListener('message', e => {
        if (e.data?.type === 'gym:landed') window.lastLanding = e.data;
        if (e.data?.type === 'gym:result') window.lastRoutine = e.data;
    });""")
    p.goto(base, wait_until='domcontentloaded')
    shot('home', 0)
    for app in sys.argv[1:] or choices:
        if app in ('free','air'):
            continue
        try:
            play(app)
        except Exception as e:
            print('FAIL', app, e)
            errors.append(f'{app}: {e}')
            p.mouse.up()
            shot(app, 'err')
            p.goto(base)
    if not sys.argv[1:] or 'free' in sys.argv[1:]:
        free_play()
    if not sys.argv[1:] or 'air' in sys.argv[1:]:
        air_lesson()
    b.close()
    assert not errors, errors
