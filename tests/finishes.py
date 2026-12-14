"""Land all four Finish wheel choices on each apparatus."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import shutil
from all_moves import Quiet
from http.server import ThreadingHTTPServer
import threading

# Fixed physics ticks, using the same action handlers as the visible wheel.
hook="""window.__game={go(app,slot){
 let x=1;
 GamePadUI.motion=()=>({x,y:0});
 embed.start({apparatus:app,mode:'arcade',difficulty:'normal',play:'free',sound:false,freestyle:true});
 const tap=i=>{finale.action(i,'',true);finale.action(i,'',false)};
 let out,started;
 for(let i=0;i<2200;i++){
  tick();
  const s=GY.liveSwing?.();
  if(s)x=s.dir;
  if(!out && app==='vault' && G.phase==='choose')tap(0);
  if(!out && finale.labels('')[3]==='Finish'){
   if(s && (s.w<0 || s.E<.95 || s.x<(app==='rings'?1.37:1.08)))continue;
   if(app==='pbars' && GY.kit.pbReadiness(slot===3?'pbDismount':'pbDoublePike')<.8)continue;
   if(app==='floor' && G.time<3)continue;
   if(app==='pommel' && (G.time<5 || Math.abs(Math.sin(GY.st.circlePhi))>.45))continue;
   if(app==='vault' && G.pass2.speedK<.82)continue;
   tap(3);
   let names=finale.labels('');
   out=[names[slot],finale.risk(slot,names[slot]),s?.x,s?.E];
   started=i;
   if(finale.pace(.1,1)!==.25)throw Error('No decision time');
   tap(slot);
   if(finale.finishing())throw Error('Choice did not commit');
   if(app!=='vault' && app!=='pommel')x=0;
  }
  if(out && app==='vault'){
   const p=G.pass2;
   if(beat && !beat.done && G.time>=beat.at-.01){
    if(!p.boardGraded)tap(0);
    else finale.action(2,'',true);
   }
   if(p.tookOff && input.main && canOpen(GY.st.livePe))finale.action(2,'',false);
  }
  if(out && (i-started>1250 || G.phase==='choose' || GY.st.ragdoll))break;
 }
 return {out,landed:G.landed?.filter(m=>m.success).map(m=>m.id)};
}};"""
html=Path('floor.html').read_text().replace('window.__game = { embed };',hook).replace('requestAnimationFrame(frame);','')
expected = {
    'hbar': ['hbFullIn','hbFlyawayPike','hbFullTwist','hbFlyaway'],
    'rings': ['rgFullIn','rgFlyawayPike','rgFullTwist','rgFlyaway'],
    'pbars': ['pbDoublePike','pbBackPike','pbBackSalto','pbDismount'],
    'vault': ['vaultRoche','vaultFrontPike','vaultFull','vaultHandspring'],
    'pommel': ['phFlairs5','phScissors2','phScissors4','mrCircles'],
    'floor': ['backLayout','backPike','backFull','backTuck'],
}

with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(service_workers='block')
    page.route('**/floor.html*',lambda r:r.fulfill(content_type='text/html', body=html))
    page.goto(f'http://127.0.0.1:{server.server_port}/floor.html#embed')
    page.wait_for_function('!!window.__game')
    for app, moves in expected.items():
        for slot, move in enumerate(moves):
            result = page.evaluate('a=>__game.go(...a)',[app,slot])
            assert result['out'] and move in result['landed'], (app,slot,result)
            print(app, move, result['out'][:2])
    browser.close()
    server.shutdown()
