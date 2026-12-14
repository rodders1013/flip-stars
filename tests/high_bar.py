"""Choose each connected High Bar skill on the Free Play wheel, then link a kip."""
import shutil
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from all_moves import Quiet


HOOK = """window.__game = {test(id, label) {
  let x=1;
  GamePadUI.motion=()=>({x,y:0});
  embed.start({apparatus:'hbar', mode:'arcade', difficulty:'normal', play:'free', sound:false});
  const tap=i=>{eventPad.action(i,'',true);eventPad.action(i,'',false)};
  function locate(name) {
    for(let i=0;i<5;i++){
      const names=eventPad.labels();
      const index=names.indexOf(name);
      if(index>=0)return index;
      if(names[3]!=='Switch')break;
      tap(3);
    }
    throw Error('Missing '+name+' on wheel: '+eventPad.labels());
  }
  let button, selected=false, linked=false, handsOff=0, oneHand=0;
  const phases=new Set();
  let start,turn=0,rotation=0,split=0;
  for(let i=0;i<30/DT;i++){
    tick();
    if(GY.st.ragdoll)break;
    if(selected && !linked){
      const {theta,phi,phase}=GY.st;
      phases.add(phase);
      start??={theta,phi};
      turn=Math.max(turn,Math.abs(phi-start.phi));
      rotation=theta-start.theta;
      if(phase==='circle'){
        const a=GY.parts.footL.body.translation(), b=GY.parts.footR.body.translation();
        split=Math.max(split, Math.abs(a.x-b.x));
      }
      const hands=Number(!!GY.kit.grips.L)+Number(!!GY.kit.grips.R);
      if(!hands)handsOff++;
      if(hands===1)oneHand++;
    }
    if(GY.st.phase!=='liveSwing')continue;
    const s=GY.liveSwing();
    x=s.dir;
    if(!selected){
      if(button==null){
        const tray=document.getElementById('tray');
        const pick=text=>[...tray.querySelectorAll('button')].find(b=>b.textContent===text);
        pick('More').click();
        if(!pick(label) || tray.querySelectorAll('.dis').length!==1)throw Error('Incorrect quick picks for '+label);
        pick('Dismounts').click();
        if(tray.querySelectorAll('.dis').length!==13)throw Error('Missing dismount');
        pick('Back').click();
        pick('Close').click();
        button=locate(label);
      }
      if(!G.landed?.some(m=>m.id==='hbGiant') || s.w<=0)continue;
      if(eventPad.risk(button)!=='green')continue;
      if(['hbKovacs','hbGienger'].includes(id) && s.x<2.06)continue;
      if(['hbStalder','hbEndo','hbPirouette'].includes(id) && (s.E<.95 || s.x<2.7))continue;
      if(id==='hbGripChange' && Math.abs(s.x)>.04)continue;
      tap(button);
      selected=true;
    }else if(!linked){
      if(!G.landed?.some(m=>m.id===id && m.success))continue;
      const kip=locate('Kip');
      if(eventPad.risk(kip)!=='green')continue;
      tap(kip);
      linked=true;
    }else if(G.landed?.some(m=>m.id==='hbKipCast' && m.success)){
      return {handsOff,oneHand,turn,rotation,split,phases:[...phases],scored:G.landed.filter(m=>m.scored).map(m=>m.id)};
    }
  }
  return {selected,linked,phases:[...phases],results:G.landed};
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
        for name in ('Kovacs', 'Gienger', 'Stalder', 'Endo', 'Pirouette', 'GripChange'):
            move = 'hb'+name
            label = 'Regrip' if name == 'GripChange' else name
            result = page.evaluate('args=>__game.test(...args)', [move, label])
            print(move, result)
            assert move in result.get('scored', []) and 'hbKipCast' in result['scored'], result
            if name in ('Kovacs', 'Gienger'):
                assert result['handsOff'] > 24
                if name == 'Gienger':
                    assert 2.6 < result['turn'] < 3.8
                else:
                    assert result['turn'] < .5 and abs(result['rotation']) > 8
            else:
                assert result['handsOff'] == 0
                if name in ('Pirouette', 'GripChange'):
                    assert result['oneHand'] > 0
                    assert result['turn'] > 5.5 if name == 'Pirouette' else result['turn'] < .5
                else:
                    assert result['split'] > 1
                    direction = -1 if name == 'Stalder' else 1
                    assert direction * result['rotation'] > 5
        browser.close()


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(f'http://127.0.0.1:{server.server_port}/')
        finally:
            server.shutdown()
