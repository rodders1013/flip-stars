"""Exercise the four apparatus with super moves, including real catches and release timing."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import shutil, threading
from http.server import ThreadingHTTPServer
from all_moves import Quiet
hook="""window.__game={go(app,id,level,angle){
 let x=1;
 GamePadUI.motion=()=>({x,y:0});
 embed.start({apparatus:app,mode:'arcade',difficulty:'normal',play:'free',sound:false,freestyle:true});
 G.flow.level=level; G.flow.decay=100;
 let shot,selected,phases={},rotation,one=0,none=0,at;
 for(let i=0;i<2500;i++){
  tick();
  const s=GY.liveSwing?.(),p=G.pass2;
  if(s)x=s.dir;
  if(!selected && finale.labels('')[3]==='Finish'){
   if(s && id!=='rgStar' && (s.w<0 || s.E<.95 || s.x<angle))continue;
   if(app==='pbars' && GY.kit.pbReadiness(id)<.8)continue;
   if(app==='pommel' && (G.time<5 || Math.abs(Math.sin(GY.st.circlePhi))>.45))continue;
   selected=true; at=i;rotation=GY.st.theta; shot=[s?.x,s?.E];
   G.flow.level=level;
   const tap=i=>{finale.action(i,'',true);finale.action(i,'',false)};
   if(app==='pommel' || id.endsWith('DoubleFull') || id==='hbDoubleDouble'){
     tap(3);
     shot.push(finale.labels('')[0]);tap(0);
   }else{
     shot.push(finale.labels('')[2]);tap(2);
   }
   if(app!=='pommel')x=0;
  }
  if(selected){
    if(p?.holding && !input.main)finale.action(3,'',true);
    const hands=Number(!!GY.kit.grips.L)+Number(!!GY.kit.grips.R);
    if(hands===1)one++;
    if(!hands)none++;
    phases[GY.st.phase]=(phases[GY.st.phase]||0)+1;
    if(G.landed?.some(m=>m.id===id) || i-at>1500 || GY.st.ragdoll)break;
  }
 }
 return {shot,phases,one,none,theta:GY.st.theta-rotation,landed:G.landed?.slice(-1).map(m=>[m.id,m.success,m.clean])};
}};"""
html=Path('floor.html').read_text().replace('window.__game = { embed };',hook).replace('requestAnimationFrame(frame);','')
with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server, sync_playwright() as pw:
 threading.Thread(target=server.serve_forever, daemon=True).start()
 browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
 page=browser.new_page(service_workers='block')
 page.route('**/floor.html*',lambda r:r.fulfill(content_type='text/html',body=html))
 page.goto(f'http://127.0.0.1:{server.server_port}/floor.html#embed')
 page.wait_for_function('!!window.__game')
 for app,move,angle in [
     ('hbar','hbTriple',2.06), ('hbar','hbOneArm',2.83),
     ('pbars','pbTransfer',0), ('pbars','pbDoubleFull',0),
     ('rings','rgStar',0), ('pommel','phHelicopter',0),
     ('rings','rgStarDoubleFull',1.37), ('hbar','hbDoubleDouble',1.08)
 ]:
     level = 4 if move == 'hbOneArm' else 5
     result = page.evaluate('a=>__game.go(...a)', [app,move,level,angle])
     assert result['landed'] and result['landed'][0][:2] == [move, True], (move,result)
     if move == 'hbTriple':
         assert result['none'] > 100 and abs(result['theta']) > 4*3.14, result
     if move == 'hbOneArm':
         assert result['one'] > 90 and result['none'] == 0 and abs(result['theta']) > 6, result
     if move == 'pbTransfer':
         assert result['none'] > 40 and result['phases']['support'] > 30, result
     if move == 'phHelicopter':
         assert result['phases']['handstand'] > 100 and result['one'] > 100, result
     if move == 'rgStar':
         assert result['phases']['hold'] > 180 and result['none'] == 0, result
     print('Passed', move, result['shot'])
 browser.close()
 server.shutdown()
