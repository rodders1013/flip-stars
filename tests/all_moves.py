"""Exercise every Trick Book lesson. Run from the game root with Playwright.

python tests/all_moves.py [floor ... | moveId ...] [--poses /tmp/poses]
"""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# Replace only the animation clock. Drive the same buttons, beats, physics,
# scoring and completion checks as a player following the Training cues.
HOOK = """window.__game = {embed, test(app, id, capture) {
  embed.start({apparatus:app, mode:'arcade', difficulty:'easy', play:'free',
    training:{kind:'skill', id, title:id}, sound:false});
  const frames = [], click = () => { press('main',false); press('main',true); };
  let seen = false, maxFootSpan = 0;
  const pike = id==='hbFlyawayPike', fullIn = id==='hbFullIn' || id==='rgFullIn';
  let foldedFrames = 0;
  // Compare segment rotations, independent of the direction of the somersault.
  function bend(parent, child) {
    const a = GY.parts[parent].body.rotation(), b = GY.parts[child].body.rotation();
    const dot = Math.abs(a.x*b.x + a.y*b.y + a.z*b.z + a.w*b.w);
    return 2 * Math.acos(Math.min(1, dot)) * 180 / Math.PI;
  }
  for (let i=0; i<30/DT && !paused && !G.retry; i++) {
    const cue = $('mainTxt').textContent;
    if (G.onPress || G.onTap) click();
    else if (beat && !beat.done && G.time+DT >= beat.at) click();
    else if (cue==='LET GO' && canOpen(GY.st.livePe)) press('main',false);
    else if (cue==='HOLD' && !input.main) press('main',true);
    else if (!['LET GO','HOLD','FASTER','TABLE','PUNCH'].includes(cue)) press('main',false);
    tick();
    seen ||= GY.st.skill === id;
    if (i%4) continue;
    if ((id==='jumpDoubleTurn' || id==='splitJump') && GY.st.phase==='air') {
      const a=GY.parts.footL.body.translation(), b=GY.parts.footR.body.translation();
      maxFootSpan=Math.max(maxFootSpan,Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z));
    }
    if ((pike || fullIn) && GY.st.skill===id && GY.st.phase==='air') {
      const folded = ['L','R'].every(side => {
        const hip = bend('pelvis', 'thigh'+side), knee = bend('thigh'+side, 'shin'+side);
        return hip>100 && (pike ? knee<15 : knee>100);
      });
      // A full-in finishes the twist before the second flip's deep tuck.
      if (folded && (pike || Math.abs(GY.st.phi-2*Math.PI)<0.5)) foldedFrames++;
    }
    const parts = {};
    for (const [name,{body}] of Object.entries(GY.parts)) {
      const v=body.translation(), q=body.rotation();
      if (app==='floor' && v.y<0.13 && /^(foot|farm)/.test(name) && beyondMarking(v.x,v.z))
        throw Error(id+' planted '+name+' outside the carpet at '+i);
      if (app==='pbars' && GY.st.skill===id && GY.st.phase==='air' && /^(foot|shin|thigh)/.test(name)) {
        const bar=GY.st.pbars;
        const side=Math.abs(v.x-bar.p[0])-bar.width/2;
        if (Math.abs(v.z-bar.p[2])<bar.length/2 && Math.hypot(side,v.y-bar.height)<0.09)
          throw Error(id+' crossed rail with '+name+' at '+i);
      }
      const pose=[v.x,v.y,v.z,q.x,q.y,q.z,q.w];
      if (!pose.every(Number.isFinite)) throw Error(id+' invalid '+name+' at '+i);
      if (capture) parts[name]=pose.map(x=>Math.round(x*1e5)/1e5);
    }
    if (capture) frames.push({phase:GY.st.phase, skill:GY.st.skill, time:i*DT, parts});
  }
  paused=true;
  // A credited landing can still hide a failed shape in the air.
  if (id==='jumpDoubleTurn' && maxFootSpan>0.3) throw Error('Legs separated in the double turn');
  if (id==='splitJump' && maxFootSpan<1.65) throw Error('Split leap never reached extension');
  if ((pike || fullIn) && foldedFrames<3) throw Error(id+' did not hold the dismount shape');
  const target=G.landed.find(x=>x.id===id);
  // Check the saved medal independently of earlier exercises and setup moves.
  Journey.state.mastery = {};
  const event = app==='hbar' ? 'highbar' : app;
  if (target) Mastery.record({apparatus:app, landed:[target]});
  const lesson = Mastery.lessons(event).find(m=>m.id===id);
  const credited = lesson.tier === 'Bronze';
  const ok=!!(credited && seen && Training.result().complete && target?.success && target.scored &&
    !G.landed.some(x=>x.fall));
  return JSON.stringify({app,id,ok,seen,credited,landed:G.landed,deds:G.deds,phase:G.phase,qs:G.qs,frames});
}};"""


def run(args, url):
    errors = []
    total = passed = clean = 0
    html = Path('floor.html').read_text().replace('window.__game = { embed };', HOOK)
    html = html.replace('requestAnimationFrame(frame);', '')
    with sync_playwright() as w:
        browser = w.chromium.launch(executable_path=shutil.which('chromium'),
                                    args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width':400, 'height':400}, service_workers='block')
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/floor.html*', lambda r: r.fulfill(content_type='text/html', body=html))
        page.goto(url+'floor.html#embed')
        page.wait_for_function('() => !!window.__game', timeout=90000)
        page.add_script_tag(path='journey.js')
        page.add_script_tag(path='mastery.js')
        for app in ('floor', 'pommel', 'rings', 'vault', 'pbars', 'hbar'):
            ids = page.evaluate('app=>Mastery.lessons(app).map(m=>m.id)',
                                'highbar' if app == 'hbar' else app)
            assert ids and len(ids) == len(set(ids)), app
            for move in ids:
                if args.only and app not in args.only and move not in args.only:
                    continue
                total += 1
                raw = page.evaluate('args=>__game.test(...args)', [app, move, bool(args.poses)])
                result = json.loads(raw)
                if args.poses:
                    (args.poses / (move+'.json')).write_text(raw)
                if result['ok']:
                    passed += 1
                    clean += next(x['clean'] for x in result['landed'] if x['id']==move)
                    print(app, move, 'ok')
                else:
                    result.pop('frames')
                    print(app, move, 'FAIL', result)
        browser.close()
    print(f'{passed}/{total} passed, {clean} clean')
    if errors or not total or total != passed:
        raise SystemExit(errors or 'Check failed moves above')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('only', nargs='*')
    parser.add_argument('--poses', type=Path, help='Save animation samples at 30 fps')
    args = parser.parse_args()
    if args.poses:
        args.poses.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), Quiet) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(args, f'http://127.0.0.1:{server.server_port}/')
        finally:
            server.shutdown()
