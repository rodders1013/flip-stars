"""Run from the project root with Playwright and Chromium."""
from http.server import ThreadingHTTPServer
import shutil
import threading

from playwright.sync_api import sync_playwright

from all_moves import Quiet


def run(base):
    errors = []
    with sync_playwright() as w:
        browser = w.chromium.launch(executable_path=shutil.which('chromium'),
                                    args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True,
                                has_touch=True, service_workers='block')
        page.set_default_timeout(90000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script("""if (window===top) {
          window.landings=[];
          addEventListener('message',e=>{
            if(e.data.type==='gym:landed')landings.push(e.data.id);
          });
        }""")
        # Keep all inputs, simulation, replay and shadow meshes. Skip the
        # GPU draw call so the clock can run on CPU-only test machines.
        def load_game(route):
            html = route.fetch().text()
            marker = "renderer.render(scene, camera);"
            assert marker in html
            route.fulfill(content_type="text/html", body=html.replace(marker,
                "if(scene.getObjectByName('Personal best')?.visible)window.sawGhost=true;"))

        page.route('**/floor.html*', load_game)
        page.goto(base)

        def press(action):
            page.tap(f'[data-studio="{action}"]')

        def saved():
            return page.evaluate("JSON.parse(localStorage.getItem('gymui-studio'))")

        page.tap('.arcadeAction')
        press('open')
        assert 'Land two moves' in page.inner_text('#routineStudio')
        press('unlock')
        page.wait_for_selector('#play.ready')
        frame = page.locator('#frameBox iframe').element_handle().content_frame()

        def play_line(start):
            page.wait_for_selector('#play.ready')
            frame.wait_for_selector('#lessonInfo')
            frame.wait_for_function('floorPad.idle()')
            assert frame.is_visible('#lessonSlow') == (start == 0)
            for i, skill in enumerate(['jump', 'roundoff']):
                frame.tap(f'[data-pad="{i}"]')
                page.wait_for_function('i=>landings.length>i', arg=start+i)
                assert page.evaluate('landings.at(-1)') == skill
                if not i:
                    frame.wait_for_function('floorPad.idle()')
            frame.wait_for_selector('#lessonFinish')
            assert frame.inner_text('#lessonFinish') == 'See results'
            frame.tap('#lessonFinish')
            page.wait_for_selector('#routineStudio[open]')

        play_line(0)
        assert saved()[0]['line'] == ['jump', 'roundoff'] and 'best' not in saved()[0]
        press('perform')
        play_line(2)
        best = saved()[0]['best']
        assert best['score'] in [120, 160, 200] and best['clip']
        page.tap('[data-studio="clip"][data-index="1"]')
        frame.wait_for_selector('#rpl .bar .done')
        page.wait_for_selector('#routineStudio[open]')
        assert saved()[0]['best'] == best
        press('perform')
        play_line(4)
        assert saved()[0]['best']['score'] >= best['score']
        assert frame.evaluate('!!window.sawGhost')
        press('back')
        press('new')
        assert page.is_disabled('[data-studio=save]')
        page.tap('[data-move=roundoff]')
        page.tap('[data-move=jump]')
        page.fill('#studioName', '<b>My team</b>')
        press('save')
        assert page.inner_text('#studioTitle') == '<b>My team</b>'
        press('share')
        code = page.input_value('#studioCode')
        assert code.startswith('F1-FA-0-') and 'team' not in code
        press('return')
        press('back')
        press('import')
        page.fill('#studioCode', code.replace('FA', 'AA'))
        press('load')
        assert page.is_visible('#routineStudio [role=alert]')
        page.fill('#studioCode', code.lower())
        press('load')
        assert page.inner_text('#studioTitle') == '<b>My team</b>'
        assert len(saved()) == 2
        press('edit')
        page.tap('[data-move=roundoff]')
        page.tap('[data-move=roundoff]')
        assert page.inner_text('[data-studio=save]') == 'Open saved'
        press('save')
        assert page.inner_text('#studioTitle') == 'First line'
        press('back')
        press('import')
        challenge = page.evaluate("Studio.encode(['backPike', 'jump'], 160)")
        page.fill('#studioCode', challenge)
        press('load')
        assert 'Friend’s score · 160' in page.inner_text('#routineStudio')
        assert page.is_visible('[data-studio=learn]') and not page.is_visible('[data-studio=perform]')
        assert len(saved()) == 2
        browser.close()
    assert not errors, errors


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(f'http://127.0.0.1:{server.server_port}/')
        finally:
            server.shutdown()
