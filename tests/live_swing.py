"""Run High Bar and Rings through the actual pad and physics with a fixed clock."""
import shutil
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from all_moves import Quiet


HOOK = """window.__game = {test(app, difficulty, style) {
  const expert = difficulty==='expert';
  let x = style==='idle' ? 0 : 1;
  GamePadUI.motion = () => ({x, y:0});
  embed.start({apparatus:app, mode:expert?'realistic':'arcade',
    difficulty, play:'free', sound:false});
  if(style==='giant'){
    const tips=[],wheel=new Set();
    let bubbles=0, ready=0, borders=0;
    for(let i=0;i<20/DT;i++){
      if(i===Math.round(15/DT)) {
        eventPad.action(0,'',true);
        eventPad.action(0,'',false);
      }
      tick();
      if(G.phase!=='swing')continue;
      if(expert)x=eventPad.guide()?.dir==='left'?-1:1;
      const text=eventPad.hint();
      if(text!==tips.at(-1))tips.push(text);
      wheel.add(eventPad.labels().join('/'));
      if(eventPad.guide()?.release)ready++;
      if(document.body.classList.contains('kicknow'))borders++;
      if(beat && !beat.done){
        drawCue();
        if(!timingCue.hidden)bubbles++;
      }
    }
    return {tips,wheels:wheel.size,bubbles,ready,borders,
      landed:G.landed.some(l=>l.id==='hbGiant' && l.success)};
  }
  let top=0, pumps=0, mounted=false;
  for(let i=0;i<13/DT && !G.landed?.length;i++){
    if(GY.st.phase==='liveSwing'){
      mounted=true;
      const s=GY.liveSwing();
      if(style==='rhythm')x=s.dir;
      if(s.pulse===1)pumps++;
      if(!top && Math.abs(s.x)>3)top=i*DT;
      if(top && s.release && s.x>(expert && app==='hbar' ? .9 : 1.1)){
        eventPad.action(2,'',true);
        if(!expert)eventPad.action(2,'',false);
        x=0;
      }
    }
    if(expert && canOpen(GY.st.livePe))eventPad.action(2,'',false);
    tick();
  }
  return {top,pumps,mounted,landed:!!G.landed?.[0]?.success};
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
        for app in ('hbar','rings'):
            def test(difficulty, style):
                result = page.evaluate('args=>__game.test(...args)', [app,difficulty,style])
                print(app, difficulty, style, result)
                return result

            if app=='hbar':
                for difficulty in ('easy','normal','expert'):
                    giant=test(difficulty,'giant')
                    assert giant['landed'] and giant['ready']>0
                    assert giant['bubbles']==giant['borders']==0 and giant['wheels']==1
                    assert len(giant['tips'])<=4 and any('Giant' in s for s in giant['tips'])
            assert test('normal', 'idle')['pumps'] == 0
            manual = test('expert', 'hold')
            assert manual['mounted'] and not manual['top']
            for difficulty in ('easy', 'normal', 'expert'):
                style = 'rhythm' if difficulty == 'expert' else 'hold'
                result = test(difficulty, style)
                assert 0 < result['top'] < 10 and result['landed']
                if difficulty == 'normal':
                    rhythm = test(difficulty, 'rhythm')
                    assert 0 < rhythm['top'] < result['top'] and rhythm['landed']
        browser.close()


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(f'http://127.0.0.1:{server.server_port}/')
        finally:
            server.shutdown()
