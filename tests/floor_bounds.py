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
  const near = follow==='near' || follow==='close';
  if (near) fo=go*(line.len-(follow==='near'?4.45:3.65));
  const side = follow==='side', inward = follow==='inward';
  if (side || inward) {
    fo = side ? go * 2 : go * (line.len + 1);
    fs = -go;
    GY.reset([side ? 1.8 : 0, 0, 0]);
  } else check(floorPad.action(1,'right',true), 'first spring refused');
  const origin=fo, direction=fs;
  let step=0, pivot=0, jog=0, last=GY.com().p;
  let crossed=false, returning=false;
  for (let i=0; i<1500; i++) {
    tick();
    if (i===8 && !side && !inward && !near && follow) check(floorPad.action(1,follow,true), 'queue refused too early');
    if (floorBlocked()) {
      crossed=true;
      check(!floorPad.ready(), 'ready outside');
      if (!GY.canMorph) {
        check(!floorPad.action(0,'',true), 'jump accepted outside');
        gzAct('jump');
        blDo(['Jump',['jump'],1]);
      }
    }
    const pos=GY.com().p;
    if (GZ.returning || returning) {
      check(fo===origin && fs===direction && Math.hypot(pos[0]-last[0],pos[2]-last[2])<.09, 'teleported');
      check(!$('fade').classList.contains('on'), 'unexpected fade');
      if (GY.st.phase==='cornerStep') {
        check(!pivot, 'stepped after turning');
        step++;
      }
      if (near) check(!outsideFloor(pos), 'step went over the line');
      if (GY.st.phase==='pivot') pivot++;
      if (GY.st.phase==='jog') jog++;
    }
    last=pos;
    if (GZ.returning) {
      check(!GY.st.skill || GY.st.skill===(near?'cornerStep':'jogBack'), 'interrupted a move');
      returning=true;
    } else if (returning) break;
  }
  const gap = line.len - Math.abs(uOf(last[2]));
  if (!side) check(gap>0 && gap<0.75, 'wrong corner distance '+gap);
  if (near) {
    check(!jog && pivot>30, 'missing half-turn');
    check(follow==='near' ? step>40 : step===0, 'wrong step length');
  } else check(jog>25 && (inward ? pivot<5 : pivot>10), 'missing or unnecessary turn or jog');
  const expected = side || inward ? 0 : follow==='right' ? 2 : 1;
  check(crossed && returning && !GZ.returning, 'no completed return');
  check((G.landed?.length||0)===expected && (G.landed||[]).every(x=>x.id==='frontHandspring' && x.success),
        'wrong combo or lost credit '+JSON.stringify(G.landed));
  check(!outsideFloor(GY.com().p) && fs*GY.facing===-go && floorPad.idle(), 'bad restart');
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
    for case in [(1, '', False), (-1, 'down', False), (1, 'right', False), (-1, 'right', True),
                 (1, 'near', False), (-1, 'near', True), (1, 'close', False),
                 (1, 'side', True), (-1, 'inward', False)]:
        page.evaluate('args=>__game.boundary(...args)', case)
        print('Passed', case)
    assert not errors, errors
    browser.close()
