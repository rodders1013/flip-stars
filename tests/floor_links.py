"""Play connected tumbling and handstand exits through the live Free Play bindings."""
from http.server import ThreadingHTTPServer
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright
from all_moves import Quiet

HOOK="""window.__game={go(start,slot,delay){
  embed.start({apparatus:'floor',mode:'arcade',difficulty:'normal',play:'free',sound:false,freestyle:true});
  const pick=(family,i)=>{
    const menu=floorPad.connected(family);
    if(!menu)throw Error('Missing '+family+' wheel during '+GY.st.phase);
    if(!menu.action(i,true))throw Error('Failed '+menu.labels[i]+' during '+GY.st.phase);
    menu.action(i,false);
  };
  for(let i=0;i<10;i++)tick();
  if(start==='roundoff' || start==='pass')floorPad.action(1,'',true);
  else if(start==='frontHandspring')pick('right',1);
  else pick('down',start==='handstand'?1:0);
  let held=0,choice,phases=[],results=[];
  for(let i=0;i<14/DT;i++){
    tick();
    const phase=GY.st.phase;
    if(phases.at(-1)!==phase)phases.push(phase);
    if(results.at(-1)!==GY.st.lastResult && GY.st.lastResult)results.push(GY.st.lastResult);
    const menu=floorPad.connected('');
    if(!choice && menu && ((phase==='hold' && ++held>=delay) || phase==='block' && GY.st.skill===start)){
      choice=menu.labels[slot];
      pick('',slot);
    }
    if(start==='pass' && phase==='block' && menu){
      if(GY.st.skill==='roundoff' && !choice){
        choice=menu.labels[1]; pick('',1);
      }else if(GY.st.skill==='backHandspring' && choice==='Back spring'){
        choice=menu.labels[2]; pick('',2);
      }
    }
    if(floorPad.idle() && phase==='idle')break;
  }
  return {held,choice,phases,results:results.map(m=>[m.id,m.landing,m.held]),landed:G.landed?.map(m=>[m.id,m.success])||[]};
}};"""
html=Path('floor.html').read_text().replace('window.__game = { embed };',HOOK).replace('requestAnimationFrame(frame);','')

with ThreadingHTTPServer(('127.0.0.1',0),Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(service_workers='block')
    page.route('**/floor.html*',lambda r:r.fulfill(content_type='text/html',body=html))
    page.goto(f'http://127.0.0.1:{server.server_port}/floor.html#embed')
    page.wait_for_function('!!window.__game')
    for start,slot,delay,expected in [
        ('handstand',0,360,['handstand']),
        ('handstand',1,360,['handstand','backHandspring']),
        ('handstand',2,360,['handstand','backTuck']),
        ('handstand',3,360,['handstand']),
        ('handstand',0,25,[]),
        ('pressHandstand',2,270,['pressHandstand','backTuck']),
        ('roundoff',2,0,['roundoff','backTuck']),
        ('frontHandspring',2,0,['frontHandspring','frontTuck']),
        ('pass',2,0,['roundoff','backHandspring','backTuck']),
    ]:
        result=page.evaluate('a=>__game.go(...a)',[start,slot,delay])
        assert result['choice'] and result['phases'][-1]=='idle', result
        assert result['landed']==[[move, True] for move in expected], result
        assert all(r[1]=='rebound' for r in result['results'][:-1]), result
        if delay:
            assert result['held']==delay, result
        if start=='handstand' and slot in (0,3):
            assert ('roll' if slot==0 else 'down') in result['phases'], result
        print(start,result['choice'],result['landed'])
    browser.close()
    server.shutdown()
