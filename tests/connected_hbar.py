"""Continuous high-bar work through the Free Play controls, at fixed physics ticks."""
import shutil
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from all_moves import Quiet

HOOK = """window.__game = {run(entry, sequence){
  let stick = {value:'right',x:1,y:0};
  GamePadUI.motion = () => stick;
  embed.start({apparatus:'hbar',mode:'arcade',difficulty:'normal',
    play:'free',freestyle:true,sound:false});
  const neutral = {value:'',x:0,y:0};
  const wait = (test,limit=650) => {
    for(let i=0;i<limit;i++) {
      tick();
      if(GY.st.ragdoll)throw Error('Unexpected fall '+GY.st.skill);
      if(test())return;
    }
    throw Error('Stalled in '+[GY.st.skill,GY.st.phase,finale.labels('')]);
  };
  const swing = () => GY.st.phase==='liveSwing';
  wait(swing);
  stick=neutral;
  const P=G.pass2, hands={...GY.kit.grips};
  const check = () => {
    for(const hand of ['L','R']){
      if(!hands[hand] || hands[hand]!==GY.kit.grips[hand])throw Error('Lost grip '+hand);
    }
  };
  const label=entry==='hbPullover'?'Pullover':'Kip';
  wait(()=>finale.labels('').includes(label));
  const entrySlot=finale.labels('').indexOf(label);
  finale.action(entrySlot,'',true);
  finale.action(entrySlot,'',false);
  const poses=[];
  for(const action of sequence){
    wait(()=>P.connection.state);
    const state=P.connection.state, scores=G.landed.length;
    const before=GY.st.theta;
    for(let i=0;i<135;i++){
      tick(); check();
      if(P.connection.state!==state || G.landed.length!==scores)throw Error('Unstable hold');
    }
    poses.push([state,...finale.labels('')]);
    if(action==='up'){
      stick={value:'up',x:0,y:-1};
    }else if(action==='drop' || action==='lean'){
      stick=action==='drop'?{value:'down',x:0,y:1}:{value:'left',x:-1,y:0};
    }else{
      if(action==='front'){
        stick={value:'left',x:-1,y:0};
        for(let i=0;i<52;i++)tick();
        poses.push(['left',...finale.labels('')]);
      }
      const slot={back:1,front:1,cast:2,extend:0,turn:0,stalder:1,endo:2,finish:3}[action];
      finale.action(slot,'',true);
      finale.action(slot,'',false);
    }
    wait(()=>!P.connection.state);
    stick=neutral;
    if(action==='back' || action==='front'){
      wait(()=>P.connection.state==='support');
      const turns=(GY.st.theta-before)*(action==='front'?1:-1);
      if(Math.abs(turns-2*Math.PI)>.4)throw Error('Short hip circle '+turns);
    }
  }
  wait(swing);
  if(sequence.includes('finish'))wait(()=>finale.finishing());
  if(!sequence.includes('turn'))check();
  return {poses, moves:G.landed.filter(m=>m.success && !m.automatic).map(m=>m.id)};
}};"""


def run():
    html = Path('floor.html').read_text().replace('window.__game = { embed };', HOOK)
    html = html.replace('requestAnimationFrame(frame);', '')
    with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                     args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(service_workers='block')
        page.route('**/floor.html*', lambda r: r.fulfill(content_type='text/html', body=html))
        page.goto(f'http://127.0.0.1:{server.server_port}/floor.html#embed')
        page.wait_for_function('!!window.__game')
        for entry, path, expected in [
            ('hbKipCast', ['cast','back','front','extend','turn'],
             ['hbCast','hbBackHip','hbFrontHip','hbCastHS','hbPirouette']),
            ('hbPullover', ['drop'], []),
            ('hbKipCast', ['finish'], []),
            ('hbKipCast', ['up','finish'], ['hbCastHS']),
            ('hbKipCast', ['extend','stalder'], ['hbCastHS','hbStalder']),
            ('hbKipCast', ['extend','endo'], ['hbCastHS','hbEndo']),
            ('hbKipCast', ['extend','drop'], ['hbCastHS']),
            ('hbKipCast', ['extend','lean'], ['hbCastHS']),
        ]:
            result = page.evaluate('a=>__game.run(...a)', [entry,path])
            assert result['moves'] == [entry,*expected], result
            print('Passed', entry, *path)
        browser.close()
        server.shutdown()


if __name__ == '__main__':
    run()
