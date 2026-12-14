"""Run Live swings through the actual pad and physics with a fixed clock."""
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
  if(style==='line'){
    const tap=i=>{eventPad.action(i,'',true);eventPad.action(i,'',false)};
    let caught=false,selected=false,released=false;
    for(let i=0;i<30/DT;i++){
      if(GY.st.phase==='liveSwing'){
        const s=GY.liveSwing();
        x=s.dir;
        if(!selected && (G.landed||[]).filter(m=>m.id==='hbGiant').length>=2){
          selected=true;
          tap(0);
        }
        const after=(G.landed||[]).findIndex(m=>m.id==='hbTkatchev' && m.success);
        if(after!==-1 && G.landed.slice(after+1).some(m=>m.id==='hbGiant'))caught=true;
        if(caught && s.release && s.x>1.1){
          released=true;
          tap(2);
          x=0;
        }
      }
      tick();
      if(released && G.landed.at(-1)?.id==='hbLive')break;
    }
    return (G.landed||[]).map(m=>[m.id,m.success,m.scored]);
  }
  if(style==='giant'){
    const tips=[],wheel=new Set();
    let capped, bubbles=0, ready=0, borders=0;
    for(let i=0;i<20/DT;i++){
      tick();
      if(i===Math.round(15/DT))capped=G.fp.points;
      if(G.phase!=='swing')continue;
      if(expert)x=eventPad.guide()?.dir==='left'?-1:1;
      const text=eventPad.hint().replace(/ ×[0-9]+/,'');
      if(text!==tips.at(-1))tips.push(text);
      wheel.add(eventPad.labels().join('/'));
      if(eventPad.guide()?.release)ready++;
      if(document.body.classList.contains('kicknow'))borders++;
      if(beat && !beat.done){
        drawCue();
        if(!timingCue.hidden)bubbles++;
      }
    }
    // Feed the same result to the move book used by the main menu.
    window.Journey={state:{mastery:{},bags:[]}};
    Mastery.record({apparatus:app,free:true,landed:G.landed});
    return {tips,wheel:[...wheel],bubbles,ready,borders,capped,points:G.fp.points,
      medals:Object.keys(Journey.state.mastery),paid:(G.landed||[]).filter(l=>l.scored).map(l=>l.id)};
  }
  let top=0, pumps=0, mounted=false;
  const dismounted=()=>G.landed?.find(m=>m.id==='hbLive'||m.id==='rgLive');
  for(let i=0;i<13/DT && !dismounted();i++){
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
  return {top,pumps,mounted,landed:!!dismounted()?.success};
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
        for app in ('hbar','rings','pbars'):
            def test(difficulty, style):
                result = page.evaluate('args=>__game.test(...args)', [app,difficulty,style])
                print(app, difficulty, style, result)
                return result

            if app=='hbar':
                line=test('easy','line')
                ids=[m[0] for m in line if m[1] and m[2]]
                assert ids==['hbSwing','hbGiant','hbGiant','hbTkatchev','hbSwing','hbGiant','hbLive'],line
            for difficulty in ('easy','normal','expert') if app=='hbar' else ('normal',):
                giant=test(difficulty,'giant')
                assert giant['bubbles']==giant['borders']==0 and len(giant['wheel'])==1
                assert len(giant['tips'])<=4
                assert 0 < giant['capped']==giant['points']
                if app=='hbar':
                    assert giant['ready']>0 and giant['wheel'][0].startswith('Tkatchev/')
                    assert giant['paid']==['hbSwing','hbGiant','hbGiant']
                    assert 'highbar|giant swing' in giant['medals']
                else:
                    assert giant['paid']==['pbSwing' if app=='pbars' else 'rgSwing']
            if app=='pbars':
                continue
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
