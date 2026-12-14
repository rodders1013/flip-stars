"""Run python tests/gesture_combos.py with Playwright and Chromium from the game root."""
from http.server import ThreadingHTTPServer
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright

from all_moves import Quiet


# Advance production physics on demand. The tests send touch paths to the
# rendered canvas, not move IDs to the controller.
HOOK = """window.__game = {embed, play(plan) {
  embed.start({apparatus:'floor', mode:'arcade', difficulty:'easy', play:'free',
               training:plan, sound:false});
  // Trace the exact path shown to the player. A demo that teaches a
  // different stroke from the recognizer must fail the lesson test.
  const strokes=[];
  function gesture(id) {
    const cue = id==='backTuck' && ['first','air-link'].includes(plan.id) ? 'flip' : id;
    const demo = $('coachGesture');
    const trace = demo?.querySelector('path[marker-end]');
    if (demo?.dataset.gesture!==cue || !trace?.getClientRects().length ||
        !demo.querySelector('animateMotion')) throw Error('Missing demo for '+cue);
    const transform = trace.getScreenCTM();
    const points = Array.from({length:49},(_,i)=>{
      const sample=trace.getPointAtLength(trace.getTotalLength()*i/48);
      return sample.matrixTransform(transform);
    });
    strokes.push(points);
    traceStroke(points);
  }
  function traceStroke(points) {
    const send=(type,{x,y})=>renderer.domElement.dispatchEvent(new PointerEvent(type,{
      bubbles:true,cancelable:true,pointerId:7,pointerType:'touch',isPrimary:true,
      clientX:x, clientY:y, buttons:type==='pointerup'?0:1
    }));
    send('pointerdown',points[0]);
    points.slice(1).forEach(pt=>send('pointermove',pt));
    send('pointerup',points.at(-1));
  }
  const wait=until=>{
    for(let i=0;i<12/DT && !paused;i++){
      if(G.onTap || G.onPress){press('main',false);press('main',true)}
      tick();
      Training.draw(G,GY.st,beat,canOpen(GY.st.livePe),liveHeld());
      if(until())return;
    }
    throw Error(plan.id+' timed out at '+G.phase+' '+$('lessonInfo').innerText+' '+JSON.stringify(G.landed));
  };
  const expected=plan.kind==='first'?['jump','starJump','roundoff','backTuck']:plan.steps.map(m=>m.id);
  const cues=[];
  const ready=()=>G.phase==='freeLive' && floorPad.idle() && !GY.busy;
  wait(ready);
  for(const [i,id] of expected.entries()){
    if(plan.id==='air-link' && !i) {
      gesture('jump');
      wait(()=>Training.waitForFlip() && playSpeed(1/60)===0);
    }
    cues.push($('lessonInfo').innerText);
    gesture(id);
    wait(()=>G.landed?.length>i && ready());
  }
  const result={expected,cues,actual:G.landed.map(x=>x.id),ok:Training.result().complete};
  // Practice strokes must still work after leaving Training.
  embed.start({apparatus:'floor', mode:'arcade', difficulty:'easy', play:'free', sound:false});
  wait(ready);
  for (const [i,id] of expected.entries()) {
    if (plan.id==='air-link' && !i) {
      traceStroke(strokes.shift());
      wait(()=>floorPad.air());
    }
    traceStroke(strokes.shift());
    wait(()=>G.landed?.length>i && ready());
    if (G.landed[i].id!==id || !G.landed[i].success) throw Error('Free Play '+id+' '+JSON.stringify(G.landed));
  }
  paused=true;
  return result;
}};"""


def run(base):
    errors = []
    html = Path('floor.html').read_text().replace('window.__game = { embed };', HOOK)
    html = html.replace('requestAnimationFrame(frame);', '')
    with sync_playwright() as w:
        browser = w.chromium.launch(executable_path=shutil.which('chromium'),
                                    args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width':390, 'height':844}, service_workers='block')
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base+'index.html#school')
        page.click('#school [data-style=gestures]')
        # Capture the actual plans sent by the menu, including their sequence order.
        plans = page.evaluate("""()=>{
            const out=[];
            __shell.startLesson=plan=>out.push(plan);
            document.querySelector('#quickFlip').click();
            document.querySelector('[data-school=combo]').click();
            for (const button of document.querySelectorAll('#school [data-combo]'))button.click();
            return out;
        }""")
        assert len(plans) == 7 and plans[0]['kind'] == 'first', plans
        page.route('**/floor.html*', lambda r: r.fulfill(content_type='text/html', body=html))
        page.goto(base+'floor.html#embed')
        page.wait_for_function('() => !!window.__game', timeout=90000)
        assert page.evaluate('GamePadUI.prefs().mode') == 'gestures'
        plans.append({"id":"studio", "kind":"combo", "studio":{"action":"learn"},
                      "steps":[{"id":"backPike","pad":2,"dir":"down"},{"id":"jump","pad":0,"dir":""}]})
        for plan in plans:
            result = page.evaluate('plan=>__game.play(plan)', plan)
            print(plan['id'], result)
            assert result['actual'] == result['expected'] and result['ok'], result
        browser.close()
    assert not errors, errors


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(f'http://127.0.0.1:{server.server_port}/')
        finally:
            server.shutdown()
