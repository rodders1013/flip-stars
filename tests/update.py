"""Install, upgrade from an older cache, then start the upgraded game offline."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import json
import os
import re
import shutil
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright
from all_moves import Quiet


with TemporaryDirectory() as directory, sync_playwright() as pw:
    root = Path(directory)
    worker = Path('sw.js').read_text()
    version = re.search("const VERSION = '([^']+)'", worker)[1]
    assets = json.loads(re.search(r'const ASSETS = (.*);', worker)[1])
    for asset in assets:
        if asset in ('./', 'index.html'):
            continue
        dest = root / asset
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.symlink_to(Path(asset).resolve())
    (root/'sw.js').write_text(worker.replace(version,'prior'))
    index = Path('index.html').read_text()
    (root/'index.html').write_text(index+'<i id="older"></i>')
    server = ThreadingHTTPServer(('127.0.0.1',0), partial(Quiet,directory=directory))
    Thread(target=server.serve_forever,daemon=True).start()
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':375,'height':667})
    page.set_default_timeout(60000)
    page.add_init_script('WebGL2RenderingContext.prototype.drawElements = function(){}')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/index.html#home')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    page.evaluate('Journey.state.xp=763; Journey.save()')
    page.click('.arcadeAction')
    # Change the worker timestamp as well as its contents for the HEAD check.
    (root/'index.html').write_text(index)
    (root/'sw.js').write_text(worker)
    os.utime(root/'sw.js',(1700000000,1700000000))
    page.evaluate("dispatchEvent(new Event('online'))")
    page.wait_for_function("async key=>(await caches.keys()).includes(key) && !(await caches.keys()).includes('flipstars-prior')",arg='flipstars-'+version)
    assert page.locator('#older').count()==1
    assert page.is_visible('#arcade')
    page.click('#arcade .back')
    page.wait_for_function("document.querySelector('#home.on') && !document.querySelector('#older')")
    assert page.evaluate('Journey.state.xp')==763
    page.context.set_offline(True)
    page.reload()
    page.wait_for_selector('#home.on')
    assert page.evaluate('Journey.state.xp')==763
    assert page.evaluate("async assets=>(await Promise.all(assets.map(async a=>(await fetch(a)).ok))).every(Boolean)", assets)
    assert not errors,errors
    browser.close()
    server.shutdown()
    print('Passed deferred upgrade, retained progress and offline restart with all cached assets')
