"""Earn the top Arcade finish from a fresh start using real physics ticks."""
from http.server import ThreadingHTTPServer
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright
from all_moves import Quiet


HOOK = """window.__game={play(app, slot){
  const vault=app==='vault';
  GamePadUI.motion=()=>({x:vault?1:0,y:0});
  embed.start({apparatus:app,mode:'arcade',difficulty:'normal',
               play:'free',sound:false,freestyle:true});
  const tap=(i,d='')=>{finale.action(i,d,true);finale.action(i,d,false)};
  const floorLine=[[0,''],[0,'up'],[2,''],[2,'down']];
  const vaultLine=['vaultHandspring','vaultFull','vaultFrontLayout','vaultHalf'];
  const levels=[arcadeLevel()];
  let picked=false;
  for(let i=0;i<40/DT;i++){
    tick();
    const n=G.landed?.length||0;
    if(n===levels.length)levels.push(arcadeLevel());
    if(n===5)break;
    if(!vault){
      if(!floorPad.idle() || GY.st.phase!=='idle')continue;
      if(n<4)tap(...floorLine[n]);
      else if(!picked){tap(3);tap(slot);picked=true}
      continue;
    }
    if(G.phase==='choose'){
      picked=n<4;
      if(picked)G.padCards[vaultLine[n]].go();
      else tap(0);
    }
    const p=G.pass2;
    if(!picked && p?.speedK>.85 && finale.labels('')[3]==='Finish'){
      tap(3);tap(slot);picked=true;
    }
    if(beat && !beat.done && G.time>=beat.at-.01){
      if(!p.boardGraded)tap(0);
      else finale.action(2,'',true);
    }
    if(finale.labels('')[0]==='Twist')tap(0);
    if(p?.tookOff && input.main && canOpen(GY.st.livePe))finale.action(2,'',false);
  }
  const {actual,bonusTwist,distance}=G.physical||{};
  return {levels,actual,bonusTwist,distance,landed:G.landed?.filter(m=>m.success).map(m=>m.id)};
}};"""


def run(url):
    html = Path('floor.html').read_text().replace('window.__game = { embed };', HOOK)
    html = html.replace('requestAnimationFrame(frame);', '')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                     args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(service_workers='block')
        page.route('**/floor.html*', lambda r: r.fulfill(content_type='text/html', body=html))
        page.goto(url+'/floor.html#embed')
        page.wait_for_function('!!window.__game')
        for app, slot, move, rotations, twists in (
            ('floor', 0, 'quadBack', 4, 0),
            ('floor', 2, 'tripleBackFull', 3, 1),
            ('vault', 0, 'vaultSuperman', 1, 1),
        ):
            result = page.evaluate('a=>__game.play(...a)', [app, slot])
            assert result['levels'] == [1, 2, 3, 4, 5, 5], result
            assert len(result['landed']) == 5 and result['landed'][-1] == move, result
            assert abs(result['actual']['saltos']) == rotations, result
            assert result['actual']['twists'] == twists, result
            if app == 'vault':
                assert result['bonusTwist'] and result['distance'] > 1, result
            print(move, result)
        browser.close()


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(f'http://127.0.0.1:{server.server_port}')
        finally:
            server.shutdown()
