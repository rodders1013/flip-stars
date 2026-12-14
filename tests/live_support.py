"""Fixed-clock parallel bars timing tests, through the real wheel."""
import shutil
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from all_moves import Quiet


HOOK = """window.__game = {test(id, slot, dir, good) {
  let x = 1;
  GamePadUI.motion = () => ({x, y:0});
  embed.start({apparatus:'pbars', mode:'arcade',difficulty:'normal',play:'free',sound:false});
  let q, phase;
  for(let i=0;i<10/DT;i++){
    tick();
    if(GY.st.phase!=='support' || GY.busy || !G.pass2?.padCards)continue;
    q=GY.kit.pbReadiness(id);
    if(good ? q<.72 : q>.1)continue;
    eventPad.action(slot,dir,true);
    x=0;
    if(slot!==2)eventPad.action(slot,dir,false);
    for(let j=0;j<6/DT;j++){
      tick();
      if(G.pass2?.holding && !input.main)eventPad.action(3,'',true);
      if(slot===2 && input.main && canOpen(GY.st.livePe))eventPad.action(slot,dir,false);
      if(j===4)phase=GY.st.phase;
      const move=G.landed?.find(m=>m.id===id);
      if(move && j>=4)return {q,phase,success:move.success,fall:move.fall};
    }
    return {q,phase,log:G.landed};
  }
  return {q};
}};"""

def run(url):
    html = Path('floor.html').read_text().replace('window.__game = { embed };', HOOK)
    html = html.replace('requestAnimationFrame(frame);', '')
    with sync_playwright() as w:
        browser = w.chromium.launch(executable_path=shutil.which('chromium'),
                                    args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(service_workers='block')
        page.route('**/floor.html*', lambda route: route.fulfill(content_type='text/html', body=html))
        page.goto(url+'floor.html#embed')
        page.wait_for_function('!!window.__game')
        page.add_script_tag(path='mastery.js')
        errors = []
        page.on('pageerror', lambda e: errors.append(e))
        for skill, slot, direction in [
            ('pbHandstandLong', 1, 'down'), ('pbDiamidov', 0, 'down'),
            ('pbBackPike', 2, 'left'), ('pbBackLayout', 2, 'right'),
            ('pbHandstand', 0, ''), ('pbLsit', 1, ''), ('pbHealy', 0, 'up'),
            ('pbFrontUprise1', 0, 'right'), ('pbBackUprise1', 0, 'left'),
            ('pbDismount', 2, ''), ('pbBackSalto', 2, 'down'), ('pbDoubleBack', 2, 'up')
        ]:
            for good in (True, False):
                result = page.evaluate('args=>__game.test(...args)', [skill, slot, direction, good])
                print(skill, good, result)
                assert not errors, errors
                assert result.get('success') is good, result
                assert result['fall'] == (slot == 2 and not good), result
                if good and slot == 2:
                    assert result['phase'] == 'push', result
        browser.close()


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(f'http://127.0.0.1:{server.server_port}/')
        finally:
            server.shutdown()
