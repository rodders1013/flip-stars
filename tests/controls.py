"""Exercise the shared wheel directly, including return, cancellation and handedness."""
import shutil
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
    page=browser.new_page(has_touch=True, viewport={'width':390,'height':844})
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.route('http://wheel.test/',lambda r:r.fulfill(content_type='text/html',body='<body></body>'))
    page.goto('http://wheel.test/')
    page.add_style_tag(path='controls.css')
    for src in ['icons.js','controls.js']:
        page.add_script_tag(path=src)
    page.evaluate("""()=>{
      window.events=[];
      GamePadUI.mount({active:()=>true,balancing:()=>window.testingBalance,labels:d=>window.testingBalance?['','','','Balance']:[d==='up'?'Star jump':'Jump','Tumble','Flip','Hold'],
        action:(i,d,down)=>events.push([i,d,down])});
    }""")
    def events():
        return page.evaluate('events.splice(0)')
    wheel=page.locator('#gymPad .padMoves')
    for w,h in [(320,568),(390,844),(667,375),(844,390),(1024,768)]:
        page.set_viewport_size({'width':w,'height':h})
        for size in [85,115]:
            page.evaluate('size=>GamePadUI.set({size})',size)
            r=wheel.bounding_box()
            assert r['width']==r['height'] and r['x']+r['width']<=w
            stick=page.locator('.padStick').bounding_box()
            assert stick['width']==r['width'] and stick['x']+stick['width']<r['x']
            x,y,s=r['x']+r['width']/2,r['y']+r['height']/2,r['width']
            page.touchscreen.tap(x,y)
            assert events()==[]
            for i,(dx,dy) in enumerate([(0,-1),(-1,0),(1,0),(0,1)]):
                page.mouse.move(x,y)
                page.mouse.down()
                page.mouse.move(x+dx*s*.36,y+dy*s*.36,steps=3)
                page.mouse.move(x+dy*s*.38,y-dx*s*.38,steps=3)
                assert events()==[[i,'',True]]
                page.mouse.move(x,y)
                page.mouse.up()
                assert events()==[[i,'',False]]
    page.tap('[data-dir=up]')
    assert page.inner_text('[data-pad="0"]')=='Star jump'
    page.tap('[data-pad="0"]')
    assert events()==[[0,'up',True],[0,'up',False]]
    assert page.inner_text('[data-pad="0"]')=='Jump'
    page.keyboard.down('ArrowLeft')
    page.keyboard.press('3')
    page.keyboard.up('ArrowLeft')
    assert events()==[[2,'left',True],[2,'left',False]]
    page.evaluate('window.testingBalance=true')
    page.wait_for_selector('.balancing')
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+s*.25,y)
    assert page.evaluate('GamePadUI.balance()')>.6
    page.mouse.move(x-s*.25,y)
    assert page.evaluate('GamePadUI.balance()')<-.6
    page.mouse.up()
    assert events()==[[3,'',True],[3,'',False]]
    assert page.evaluate('GamePadUI.balance()')==0
    page.evaluate("GamePadUI.open()")
    page.check('input[name=lefty]')
    page.click('[value=save]')
    wheel.wait_for(state="visible")
    assert wheel.bounding_box()['x']<page.locator('.padStick').bounding_box()['x']
    # First Flip should wait for successful landings and an explicit Done.
    page.add_style_tag(path='coach.css')
    page.add_script_tag(path='coach.js')
    page.clock.install()
    page.evaluate("""()=>{
      document.body.insertAdjacentHTML('beforeend','<div id="tray"></div><div id="landingGuide" hidden></div>');
      PadCoach.start();
    }""")
    first=page.evaluate('PadCoach.hint()')
    assert '1/4' in first
    page.evaluate("PadCoach.input(0,'',true)")
    assert page.evaluate('PadCoach.hint()')==first
    page.evaluate("PadCoach.input(0,'',false);PadCoach.land('jump',false)")
    assert page.evaluate('PadCoach.hint()')==first
    page.evaluate("""()=>{
      document.querySelector('.padTip').textContent=PadCoach.hint();
      document.querySelector('#landingGuide').hidden=false;
    }""")
    assert page.evaluate("getComputedStyle(document.querySelector('.padTip')).visibility=='visible'")
    for move in ['jump','starJump','roundoff','backTuck']:
        page.evaluate('id=>PadCoach.land(id,true)',move)
    page.clock.fast_forward(30000)
    assert 'You did it' in page.evaluate('PadCoach.hint()')
    page.click('#coachSkip')
    assert not page.evaluate('PadCoach.hint()')
    assert not errors,errors
    print('Passed neutral centre, four slides, direct tap, direction latch, keyboard, layouts and hand switch')
    browser.close()
