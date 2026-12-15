"""Exercise the Vault wheel from selection to the two contacts and landing."""
from http.server import ThreadingHTTPServer
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright
from all_moves import Quiet


HOOK = """window.__game={go(family,slot,finish){
  let axis='';
  GamePadUI.motion=()=>({x:axis==='left'?-1:axis==='right'?1:0,
                         y:axis==='up'?-1:axis==='down'?1:0,value:axis});
  embed.start({apparatus:'vault',mode:'arcade',difficulty:'normal',play:'free',
               sound:false,freestyle:true});
  const hit=(i,down)=>finale.action(i,'',down);
  const tap=i=>{hit(i,true);hit(i,false)};
  let selected=false, changed=false, held=false, phases=[], option;
  for(let i=0;i<10/DT;i++){
    tick();
    const labels=finale.labels('');
    if(G.landed?.length)return {phases,move:G.landed[0],option};
    if(!selected && G.phase==='choose'){
      if(G.time>.1)axis=family;
      if(G.time>.6){
        option=labels[slot];
        tap(slot);
        selected=true;
        axis='right';
      }
      continue;
    }
    const p=G.pass2;
    const links=vaultLinks({family:axis,G,GY,playPad});
    if(!p?.live || !links)continue;
    if(links.name!==phases.at(-1))phases.push(links.name);
    if(!changed && finish!==null && p.speedK>.72 && GY.st.phase==='run'){
      if(labels[3]!=='Finish')throw Error('Missing sprint finish: '+labels);
      tap(3);
      option=finale.labels('')[finish];
      tap(finish);
      changed=true;
    }
    if(beat && !beat.done && G.time>=beat.at-.01){
      if(!p.boardGraded){
        if(labels[0]!=='Board')throw Error('Missing Board: '+labels);
        tap(0);
      }else if(!held){
        if(labels[2]!=='Table')throw Error('Missing Table: '+labels);
        hit(2,true);
        held=true;
      }
    }
    if(held && p.tookOff && input.main && canOpen(GY.st.livePe)){
      hit(2,false);
      held=false;
    }
  }
  return {phases,option,phase:G.phase};
}};"""

# The two round-off families must stay compatible with their entry even when
# the player holds right for speed. A handspring can still choose its finish.
CASES = [
    ('up', 0, None, 'FrontLayout'), ('down', 1, None, 'FrontPike'),
    ('left', 1, None, 'TsukPike'), ('right', 1, None, 'YurchenkoPike'),
    ('left', 1, 0, 'Kasamatsu'), ('right', 0, 2, 'YurchenkoFull'),
    ('up', 0, 3, 'Handspring')
]

html = Path('floor.html').read_text().replace('window.__game = { embed };', HOOK)
html = html.replace('requestAnimationFrame(frame);', '')
with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(service_workers='block')
    page.route('**/floor.html*', lambda r:r.fulfill(content_type='text/html', body=html))
    page.goto(f'http://127.0.0.1:{server.server_port}/floor.html#embed')
    page.wait_for_function('!!window.__game')
    for family, slot, finish, skill in CASES:
        result = page.evaluate('a=>__game.go(...a)', [family,slot,finish])
        assert result.get('move', {}).get('id') == 'vault'+skill, (family,skill,result)
        assert result['move']['success'], result
        assert result['phases'][-3:] == ['Table','Flight','Landing'], result
        print(family, skill, result['phases'])
    browser.close()
    server.shutdown()
