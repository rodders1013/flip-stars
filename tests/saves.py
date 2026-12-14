"""Run with the local server on 8765. Isolated browser storage and downloads."""
import json
import shutil
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    p=browser.new_page(service_workers='block',viewport={'width':390,'height':844})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.goto('http://127.0.0.1:8765/',wait_until='domcontentloaded')
    p.evaluate("""()=>{
      Journey.state.xp=555; Journey.save();
      localStorage.setItem('fs-pad-v1',JSON.stringify({lefty:true,mode:'buttons'}));
      localStorage.setItem('unrelated','private')
    }""")
    with p.expect_download(timeout=7000) as dl:
        p.evaluate("document.getElementById('bkSave').click()")
    file=dl.value.path()
    data=json.loads(file.read_text())
    assert 'unrelated' not in data['data'] and 'fs-pad-v1' in data['data']
    p.evaluate("Journey.state.xp=999; Journey.save()")
    bad=json.loads(file.read_text())
    bad['data']['gymui-journey']=bad['data']['gymui-journey'].replace('555','333')
    p.set_input_files('#bkFile',{'name':'broken.json','mimeType':'application/json','buffer':json.dumps(bad).encode()})
    p.wait_for_selector('text=Backup damaged or unsupported. Progress unchanged.', timeout=5000)
    assert p.evaluate("Journey.state.xp===999")
    with p.expect_navigation(wait_until='domcontentloaded'):
        p.set_input_files('#bkFile',file)
    assert p.evaluate("Journey.state.xp===555 && localStorage.unrelated==='private'")
    with p.expect_navigation(wait_until='domcontentloaded'):
        p.evaluate("document.getElementById('bkUndo').click()")
    assert p.evaluate("Journey.state.xp===999")
    p.evaluate("localStorage.setItem('gymui-journey','{')")
    p.reload(wait_until='domcontentloaded')
    assert p.evaluate("Journey.state.xp===555")
    assert not errors,errors
    print('Passed download, integrity, restore, undo, corruption recovery and storage isolation')
    browser.close()
