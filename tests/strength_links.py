"""Stay on the same grips through graded ring and rail holds in Free Play."""
from http.server import ThreadingHTTPServer
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright
from all_moves import Quiet


HOOK = """window.__game = {line(app,moves,miss=false){
 let dir='right';
 GamePadUI.motion=()=>({value:dir,x:dir==='left'?-1:dir==='right'?1:0,y:dir==='down'?1:dir==='up'?-1:0});
 function tap(id){
   const label=LinkedWheel.labels[id]||G.pass2.padCards[id].label;
   const names=finale.labels('');
   const i=names.indexOf(label);
   if(i<0)return false;
   finale.action(i,'',true);finale.action(i,'',false);
   return true;
 }
 embed.start({apparatus:app,mode:'arcade',difficulty:'normal',play:'free',sound:false,freestyle:true});
 let started=false, idle=0, index=0, loose=0, grips=0, phases=[];
 const seen=[];
 for(let i=0;i<50/DT;i++){
   tick();
   const p=G.pass2, c=p?.connection;
   if(GY.st.ragdoll)break;
   if(!started){
     if(!p?.padCards || (app==='rings'?GY.st.phase!=='liveSwing':GY.st.phase!=='support'||GY.busy))continue;
     if(moves[0]==='pbUpper')dir='down';
     if(moves[0]==='pbLsit')dir='';
     if(app==='pbars' && moves[0]!=='pbUpper' && GY.kit.pbReadiness(moves[0])<.56)continue;
     if(!tap(moves[0]))continue;
     dir='';
     started=true;
     continue;
   }
   const {L,R}=GY.kit.grips;
   if(!L && !R)loose++;
   if(!L || !R)grips++;
   if(GY.st.phase!==phases.at(-1))phases.push(GY.st.phase);
   if(!miss && !!p.holding!==input.main){finale.labels('');finale.action(3,'',!!p.holding)}
   if(miss && G.landed?.length)index=moves.length;
   if(c?.state){
     if(index>=moves.length)continue;
     if(!idle){
       seen.push(c.state);
       const next=moves[index+1];
       dir=({rgLsit:'right',rgRearLever:'left',rgFrontLever:'left',rgPikeInverted:'left',pbDiamidov:'up'})[next]||'';
     }
     if(++idle>=120){
       const next=moves[++index];
       if(!next)dir='down';
       else if(!tap(next)){
         throw Error('No '+next+' after '+c.state+' in '+finale.labels(''));
       }
       if(next && app!=='rings')dir='';
       if(next?.endsWith('Uprise1'))index++;
       idle=0;
     }
   }else if(index===moves.length && (app==='rings'?GY.st.phase==='liveSwing':GY.st.phase==='support'&&!GY.busy)){
     return {seen,loose,grips,phases,passed:true,landed:G.landed?.filter(m=>!m.automatic).map(m=>[m.id,m.success])};
   }
 }
 return {seen,loose,grips,phases,landed:G.landed,phase:GY.st.phase};
}};"""

def run(url):
    html = Path('floor.html').read_text().replace('window.__game = { embed };', HOOK)
    html = html.replace('requestAnimationFrame(frame);', '')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                     args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(service_workers='block')
        page.route('**/floor.html*', lambda r:r.fulfill(content_type='text/html', body=html))
        page.goto(url+'floor.html#embed')
        page.wait_for_function('!!window.__game')
        for app, moves in [
            ('rings',['rgSupport','rgLsit','rgCross','rgSupport']),
            ('rings',['rgInverted','rgPikeInverted','rgRearLever','rgFrontLever','rgSupport']),
            ('pbars',['pbHandstand','pbLsit','pbHandstand','pbDiamidov']),
            ('pbars',['pbLsit','pbHandstand','pbLsit']),
            ('pbars',['pbUpper','pbFrontUprise1']),
            ('pbars',['pbUpper','pbBackUprise1']),
            ('pbars',['pbUpper','pbLsit']),
        ]:
            result = page.evaluate('args=>__game.line(...args)', [app,moves])
            print(app, result)
            assert result.get('passed') and not result['loose'], result
            assert result['landed']==[[m,True] for m in moves if m!='pbUpper']
            assert len(result['seen'])==len([m for m in moves if not m.endswith('Uprise1')])
            if app=='rings':
                assert not result['grips']
            if moves[0]=='rgSupport':
                assert result['phases'].count('pull')==1
        for app,move in [('pbars','pbHandstand'),('rings','rgSupport')]:
            miss = page.evaluate('args=>__game.line(...args)', [app,[move],True])
            assert miss['passed'] and not miss['seen'] and miss['landed']==[[move,False]], miss
        browser.close()


if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),Quiet) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            run(f'http://127.0.0.1:{server.server_port}/')
        finally:
            server.shutdown()
