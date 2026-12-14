"""Run from the game root with the same local server as tests/play.py."""
import os
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright


HOOK = """function startFloor(){
  embed.start({apparatus:'floor',mode:'arcade',difficulty:'easy',play:'free',sound:false});
  for(let i=0;i<550;i++){
    if(G.onTap || G.onPress){press('main',true);press('main',false)}
    tick();
  }
  fo=0;
}
window.__game = {embed, impact(go, strip) {
  startFloor();
  if(strip) setLine({...rules,floor:'strip'});
  fs=go;
  fo=go*(strip ? 21 : 10);
  GY.reset([0,1.2,0]);
  GY.fall('test');
  for(const {body} of GY.kit.list) body.setLinvel({x:0,y:0,z:16},true);
  const yaw=lineYaw()+(fs<0?Math.PI:0);
  const normal=strip ? [go*Math.cos(yaw),go*Math.sin(yaw)] : [-go*Math.sin(yaw),go*Math.cos(yaw)];
  const limit=strip ? 24 : 9.4;
  let peak=0, hit=false, rebound=0;
  for(let i=0;i<85;i++){
    physicsStep();
    for(const {body,collider} of GY.kit.list){
      if(!collider) continue;
      const p=body.translation();
      peak=Math.max(peak, Math.abs(fo)*(strip?1:Math.SQRT1_2)+normal[0]*p.x+normal[1]*p.z);
    }
    hit ||= GY.kit.touch.wall;
    const v=GY.com().v;
    if(hit) rebound=Math.min(rebound,normal[0]*v[0]+normal[1]*v[2]);
  }
  if(!hit || peak>limit+.025 || rebound>-.5) throw Error(JSON.stringify({go,strip,peak,rebound,hit}));
  paused=true;
  return {peak,rebound};
}, boundary(go, follow, strip) {
  embed.start({apparatus:'floor', mode:'arcade', difficulty:'easy', play:'free', sound:false});
  for (let i=0; i<550; i++) {
    if (G.onTap || G.onPress) { press('main',false); press('main',true); }
    tick();
  }
  const check = (ok, reason) => { if (!ok) throw Error(reason); };
  if (strip) {
    rules = {...rules, floor:'strip'};
    setLine(rules);
  }
  // Put the start just inside the marking and tumble towards the edge.
  fs=go;
  fo=go*(line.len-.3);
  check(beyondMarking(strip ? 1.1 : .8, 0), 'missed a sideways exit');
  // Two springs need room to clear the marking without reaching the stands.
  if (follow==='right' && !strip) fo=go*(line.len-4.8);
  const near = follow==='near' || follow==='close';
  if (near) fo=go*(line.len-(follow==='near'?4.45:3.65));
  const side = follow==='side', inward = follow==='inward';
  if (side || inward) {
    fo = side ? go * 2 : go * (line.len + 1);
    fs = -go;
    GY.reset([side ? 1.8 : 0, 0, 0]);
  } else check(floorPad.action(1,'right',true), 'first spring refused');
  const origin=fo, direction=fs;
  let step=0, pivot=0, jog=0, last=GY.com().p;
  let crossed=false, returning=false, hit=false;
  for (let i=0; i<1500; i++) {
    tick();
    if (follow==='crash' && (i%6===0 || GY.kit.touch.wall)) {
      render(.05);
      check(Math.abs(camera.position.z)<BOARD_Z*env.scale.x, 'camera behind crowd boards');
    }
    hit ||= GY.kit.touch.wall;
    // An authored rebound already in progress must reach a safe exit.
    if (i===8 && (follow==='right' || follow==='crash')) GY.perform({id:'frontHandspring',opts:{quick:true}});
    if (i===8 && follow==='down') check(floorPad.action(1,follow,true), 'input refused');
    if (i===30 && follow==='down') check(!floorPad.queued(),'stale input after 150ms');
    if (floorBlocked()) {
      crossed=true;
      check(!floorPad.ready(), 'ready outside');
      if (!GY.canMorph) {
        check(!floorPad.action(0,'',true), 'jump accepted outside');
        gzAct('jump');
        blDo(['Jump',['jump'],1]);
      }
    }
    const pos=GY.com().p;
    if (GZ.returning || returning) {
      check(fo===origin && fs===direction && Math.hypot(pos[0]-last[0],pos[2]-last[2])<.09, 'teleported');
      check(!$('fade').classList.contains('on'), 'unexpected fade');
      if (GY.st.phase==='cornerStep') {
        check(!pivot, 'stepped after turning');
        step++;
      }
      if (near) check(!outsideFloor(pos), 'step went over the line');
      if (GY.st.phase==='pivot') pivot++;
      if (GY.st.phase==='jog') jog++;
    }
    last=pos;
    if (GZ.returning) {
      check(!GY.st.skill || GY.st.skill===(near?'cornerStep':'jogBack'), 'interrupted a move');
      returning=true;
    } else if (returning) break;
  }
  const gap = line.len - Math.abs(uOf(last[2]));
  if (!side) check(gap>0 && gap<0.75, 'wrong corner distance '+gap);
  if (follow==='crash') {
    check(hit && jog>25 && returning && !GZ.returning, 'barrier did not interrupt and recover');
    check(G.landed?.length===2 && G.landed[0].success && G.landed[1].fall, 'credited through the boards');
    check(!outsideFloor(GY.com().p) && floorPad.idle(), 'stuck after impact');
    paused=true;
    return;
  }
  check(!hit,'unexpected impact');
  if (near) {
    check(!jog && pivot>30, 'missing half-turn');
    check(follow==='near' ? step>40 : step===0, 'wrong step length');
  } else check(jog>25 && (inward ? pivot<5 : pivot>10), 'missing or unnecessary turn or jog');
  const expected = side || inward ? 0 : follow==='right' ? 2 : 1;
  check(crossed && returning && !GZ.returning, 'no completed return');
  check((G.landed?.length||0)===expected && (G.landed||[]).every(x=>x.id==='frontHandspring' && x.success),
        'wrong combo or lost credit '+JSON.stringify(G.landed));
  check(!outsideFloor(GY.com().p) && fs*GY.facing===-go && floorPad.idle(), 'bad restart');
  check(floorPad.action(0,'',true), 'controls stuck');
  for (let i=0; i<500; i++) tick();
  check(G.landed.length===expected+1 && G.landed.at(-1).id==='jump', 'stale queue');
  paused=true;
}, flight(late){
  startFloor();
  floorPad.action(0,'',true);
  let tried=false;
  for(let i=0;i<650;i++){
    tick();
    if(!tried && floorPad.air() && (!late || GY.com().v[1]<-1.5)){
      floorPad.action(2,'',true);
      if(floorPad.queued()) throw Error('Flip deferred until next jump');
      tried=true;
    }
  }
  const landed=G.landed;
  if(!tried || landed.length!==1 || (late?landed[0].id==='backTuck':landed[0].id!=='backTuck'))
    throw Error('Wrong flight '+JSON.stringify(landed));
  paused=true;
}, link(){
  startFloor();
  floorPad.action(1,'right',true);
  let linked=false;
  for(let i=0;i<850;i++){
    tick();
    if(!linked && GY.st.phase==='air' && GY.com().v[1]<0 && GY.timeTo(.93)<.1){
      if(!floorPad.action(1,'right',true)) throw Error('Input refused near touchdown');
      linked=true;
    }
  }
  if(!linked || G.landed.length!==2 || !G.landed.every(x=>x.id==='frontHandspring' && x.success))
    throw Error('Missed link '+JSON.stringify(G.landed));
  paused=true;
}, approach(app,side,corner){
  const original=GamePadUI.motion;
  let x=0;
  GamePadUI.motion=()=>({x,y:0});
  const run=n=>{for(let i=0;i<n;i++)tick()};
  try {
    embed.start({apparatus:app,mode:'arcade',difficulty:'easy',play:'free',sound:false});
    for(let i=0;i<550;i++){
      if(G.onTap || G.onPress){press('main',true);press('main',false)}
      tick();
    }
    if(app==='vault'){
      eventPad.action(0,'',true);eventPad.action(0,'',false);
      x=1;
      run(120);
      if(G.phase!=='run' || G.pass2.speedK<.99 || input.main)throw Error('Sprint failed or pressed tuck');
      for(let i=0;i<1600 && G.pass2?.live;i++){
        if(beat&&!beat.done&&G.time+DT>=beat.at){
          if(G.pass2.boardGraded)eventPad.action(2,'',true);
          else {eventPad.action(0,'',true);eventPad.action(0,'',false)}
        }
        if(G.pass2.tookOff && input.main && canOpen(GY.st.livePe))eventPad.action(2,'',false);
        tick();
      }
      if(!G.vault?.landed || G.vault.void)throw Error('Vault failed');
      return;
    }
    x=side;
    run(corner?1100:160);
    const pos=uOf(GY.com().p[2])*side;
    if(pos<1 || G.landed?.length)throw Error('Running failed or awarded points');
    if(corner){
      if(pos<line.len-.9 || fs*GY.facing!==-side || !floorPad.idle())throw Error('Missed turn');
    }else{
      if(!approachGuide()?.running || !floorPad.action(0,'',true))throw Error('No jump from jog');
      x=0;
      run(550);
      if(G.landed?.length!==1 || !G.landed[0].success)throw Error('Jump missed');
    }
  } finally {GamePadUI.motion=original;paused=true}
}};"""

html = Path('floor.html').read_text().replace('window.__game = { embed };', HOOK)
html = html.replace('requestAnimationFrame(frame);', '')
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=shutil.which('chromium'),
                                args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(service_workers='block')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/floor.html*', lambda r: r.fulfill(content_type='text/html', body=html))
    page.goto(os.environ.get('GAME_URL', 'http://127.0.0.1:8765')+'/floor.html#embed')
    page.wait_for_function('() => !!window.__game', timeout=90000)
    for strip in (False, True):
        for go in (1,-1):
            print('Impact', go, strip, page.evaluate('args=>__game.impact(...args)', [go,strip]))
    for late in (False, True):
        page.evaluate('late=>__game.flight(late)', late)
        print('Passed flight timing, late', late)
    page.evaluate('()=>__game.link()')
    print('Passed timed link')
    for case in [(1, '', False), (-1, 'down', False), (1, 'right', False), (1, 'crash', False), (-1, 'right', True),
                 (1, 'near', False), (-1, 'near', True), (1, 'close', False),
                 (1, 'side', True), (-1, 'inward', False)]:
        page.evaluate('args=>__game.boundary(...args)', case)
        print('Passed', case)
    for case in [('floor',1,True), ('floor',-1,True), ('floor',1,False), ('floor',-1,False), ('vault',1,False)]:
        page.evaluate('args=>__game.approach(...args)', case)
        print('Passed approach', case)
    assert not errors, errors
    browser.close()
