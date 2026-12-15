"""Pommel connections retain physical grips without landing between moves."""
from http.server import ThreadingHTTPServer
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright
from all_moves import Quiet

hook="""window.__game={run(dir,mush){
  let x=dir,y=0;
  GamePadUI.motion=()=>({x,y});
  embed.start({apparatus:'pommel',mode:'arcade',difficulty:'normal',play:'free',freestyle:true,sound:false,size:mush?'small':'full'});
  const steps=[], states=[];
  let hold=0, loose=0, mounted=false, resumed=0;
  for(let i=0;i<4800;i++){
    tick();
    const p=G.pass2, s=GY.st;
    if(!p?.changeLegs)continue;
    const phase=s.phase;
    if(states.at(-1)!==phase)states.push(phase);
    if(s.ragdoll || phase==='fall')break;
    if(phase==='circle' && !mounted && G.time>4){
      mounted=true;
      const start=mush?'mrFlairs3':'phFlairs3';
      if(p.changeLegs(start))steps.push(start);
    }
    if(mounted && !resumed && !mush && !GY.kit.grips.L && !GY.kit.grips.R)loose++;
    if(mush && steps.length===1 && p.cur==='mrFlairs3' && p.elKicks>=1){
      if(p.changeLegs('phScissors4'))throw Error('Scissors without pommels');
      if(p.changeLegs('phPress',true))steps.push('phPress');
    }
    if(steps.length===1 && p.cur==='phFlairs3' && p.elKicks>=1){
      if(p.changeLegs('phScissors2'))steps.push('phScissors2');
      if(p.changeLegs('phScissors4'))throw Error('Stacked moves');
    }
    if(steps.length===2 && p.cur==='phScissors2' && p.elKicks>=1){
      if(p.changeLegs('phPress'))steps.push('phPress');
    }
    if(phase==='handstand'){
      hold++;
      x=0;y=hold<220?-1:0;
      if(hold===300 && p.changeLegs('phFlairs5'))steps.push('phFlairs5');
      if(hold>300){x=dir;y=0}
    }
    if(steps.length===4 && p.circles && phase==='circle'){
      if(++resumed>170)p.finishCircles=true;
    }
    if(mounted && G.phase==='choose')break;
  }
  return {steps,states,loose,hold,resumed,phase:G.phase,landed:G.landed?.map(m=>[m.id,m.success,m.scored])};
}};"""
html=Path('floor.html').read_text().replace('window.__game = { embed };',hook).replace('requestAnimationFrame(frame);','')
with ThreadingHTTPServer(('127.0.0.1',0),Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(service_workers='block')
    page.route('**/floor.html*',lambda r:r.fulfill(body=html,content_type='text/html'))
    page.goto(f'http://127.0.0.1:{server.server_port}/floor.html#embed')
    page.wait_for_function('!!window.__game')
    for direction in (1,-1):
        result=page.evaluate('dir=>__game.run(dir,false)',direction)
        print(direction,result)
        assert len(result['steps'])==4 and result['loose']==0 and result['hold']>300
        assert result['phase']=='choose' and result['resumed']>170
        assert [mid for mid,ok,paid in result['landed'] if ok and paid and mid in result['steps']]==result['steps']
    result=page.evaluate('__game.run(1,true)')
    print('mushroom',result)
    assert result['phase']=='choose' and result['hold']>175 and not result['resumed']
    assert result['landed'][-1]==['phPress',True,True]
    browser.close()
    server.shutdown()
