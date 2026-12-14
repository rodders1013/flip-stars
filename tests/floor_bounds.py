"""Run from the game root with the same local server as tests/play.py."""
import os
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright


HOOK = """window.__game = {embed, boundary(go, follow, strip) {
  embed.start({apparatus:'floor', mode:'arcade', difficulty:'easy', play:'free', sound:false});
  for (let i=0; i<550; i++) {
    if (G.onTap || G.onPress) { press('main',false); press('main',true); }
    tick();
  }
  const check = (ok, reason) => { if (!ok) throw Error(reason); };
  if (strip) {
    rules = {...rules, floor:'strip'};
    setLine(rules);
  }
  // Put the start just inside the marking and tumble towards the edge.
  fs=go;
  fo=go*(line.len-.3);
  check(beyondMarking(strip ? 1.1 : .8, 0), 'missed a sideways exit');
  check(floorPad.action(1,'right',true), 'first spring refused');
  let crossed=false, returning=false;
  for (let i=0; i<1000; i++) {
    tick();
    if (i===8 && follow) check(floorPad.action(1,follow,true), 'queue refused too early');
    if (floorBlocked()) {
      crossed=true;
      check(!floorPad.ready(), 'ready outside');
      if (!GY.canMorph) {
        check(!floorPad.action(0,'',true), 'jump accepted outside');
        gzAct('jump');
        blDo(['Jump',['jump'],1]);
      }
    }
    if (GZ.returning) {
      check(!GY.busy, 'interrupted a move');
      returning=true;
    } else if (returning) break;
  }
  const expected = follow==='right' ? 2 : 1;
  check(crossed && returning && !GZ.returning, 'no completed return');
  check(G.landed?.length===expected && G.landed.every(x=>x.id==='frontHandspring' && x.success),
        'wrong combo or lost credit '+JSON.stringify(G.landed));
  check(!outsideFloor(GY.com().p) && fs===-go && floorPad.idle(), 'bad restart');
  check(floorPad.action(0,'',true), 'controls stuck');
  for (let i=0; i<500; i++) tick();
  check(G.landed.length===expected+1 && G.landed.at(-1).id==='jump', 'stale queue');
  paused=true;
}};"""

html = Path('floor.html').read_text().replace('window.__game = { embed };', HOOK)
html = html.replace('requestAnimationFrame(frame);', '')
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=shutil.which('chromium'),
                                args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(service_workers='block')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/floor.html*', lambda r: r.fulfill(content_type='text/html', body=html))
    page.goto(os.environ.get('GAME_URL', 'http://127.0.0.1:8765')+'/floor.html#embed')
    page.wait_for_function('() => !!window.__game', timeout=90000)
    for case in [(1, '', False), (-1, 'down', False), (1, 'right', False), (-1, 'right', True)]:
        page.evaluate('args=>__game.boundary(...args)', case)
        print('Passed', case)
    assert not errors, errors
    browser.close()
