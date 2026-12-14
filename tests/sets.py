"""Check set rewards, item mastery and bag choices on isolated local profiles."""
import shutil
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page(viewport={'width': 375, 'height': 667}, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('http://gear.test/**', lambda r: r.fulfill(content_type='text/html', body='<body></body>'))
    page.goto('http://gear.test/')
    page.evaluate("""window.__shell={S:{snd:false,top:'#111111'},toast(){},saveS(){}}""")
    for source in ['icons','journey','gear','sets']:
        page.add_script_tag(path=source+'.js')
    for style in ['gear','sets']:
        page.add_style_tag(path=style+'.css')

    def tap(action):
        page.locator(f'[data-act="{action}"]').first.click(timeout=4500)

    page.evaluate("""()=>{
      const d=Journey.state;
      d.coins=750;
      d.items=['top-0'];
      Journey.save();
      Gear.open();
    }""")
    tap('sets')
    assert page.locator('.gsRow').count()==11
    assert page.locator('.gsRow>div [data-act^="item:"]').count()==55
    tap('item:top-0')
    tap('equip')
    page.evaluate("""()=>{
      const hit={success:true,scored:true};
      const m={reward:{},landed:[hit,hit,hit,hit,{...hit,scored:false}]};
      for(const key of ['invalid','practiceOnly','training','lab','sandbox'])Sets.record({...m,[key]:true});
      Sets.record(m,{party:true});
      if(Journey.state.styles)throw Error('unearned style');
      Sets.record(m);
      if(m.reward.newFinish)throw Error('early unlock');
      Sets.record({...m,reward:{}});
      Journey.save(); Gear.open();
    }""")
    tap('item:top-0')
    tap('swatch:1')
    assert page.evaluate("Journey.state.styles['top-0'].points===6 && __shell.S.top==='#41edcb'")
    tap('swatch:4')
    tap('paint:4')
    assert page.evaluate("Journey.state.coins===450 && Gear.worn('top')==='top-0'")
    tap('swatch:5')
    assert page.locator('[data-act="paint:5"]').is_disabled()
    tap('equip')
    assert page.evaluate("__shell.S.top==='#111111'")
    page.evaluate("""()=>{
      const d=Journey.state;
      d.items=Array.from(new Set(['top-0','top-1','top-2'].flatMap(id=>Sets.group(id).ids)));
      d.bags=['training'];Journey.save();Gear.open();
    }""")
    tap('sets')
    tap('shine:top-0')
    assert page.evaluate("Sets.shine()?.id==='top-0' && Journey.state.coins===450")
    page.evaluate("Gear.open('bags')")
    tap('bag:training')
    page.locator('[data-act^="tint:"]').click()
    assert page.evaluate("!Journey.state.bags.length && Journey.state.coins===450")
    assert not errors, errors
    browser.close()
print('Passed gear sets, scoring limits, earned colours, outfits, prices and bag trades')
