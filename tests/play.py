from playwright.sync_api import sync_playwright
import time,sys,os,shutil
base=os.environ.get('GAME_URL','http://127.0.0.1:8765')
out=os.environ.get('OUT','/tmp/fliptest')
os.makedirs(out, exist_ok=True)
choices={'floor':None,'pommel':2,'rings':2,'vault':4,'pbars':1,'highbar':1}
errors=[]
def shot(app,n):
 p.screenshot(path=f'{out}/{app}-{n}.jpg',quality=90,timeout=10000)
def start(app):
 print('start',app,time.strftime('%T'))
 if p.url.endswith('#results'):p.click('#resChange')
 else:p.click('#playBtn')
 p.click('#apps [data-a='+app+']')
 p.click('#playKind [data-p=routine]')
 p.click('#goBtn')
 p.wait_for_selector('#play.ready')
 f=p.frames[-1]
 f.wait_for_selector('#main')
 d=f.locator('#main').bounding_box()
 x=d['x']+d['width']/2;y=d['y']+d['height']/2
 p.mouse.click(x,y,delay=35)
 if choices[app]!=None:
  button=f.locator('button[data-i="%s"]:visible'%choices[app]).first
  button.wait_for(timeout=10000)
  print('choice',button.inner_text())
  button.click()
 down=False;shots=0;last='';lastsnap=0
 for i in range(650):
  if '#results' in p.url:break
  a,h,scale,wobble,fb=f.evaluate("""()=>{let e=document.querySelector('#approach');return [document.querySelector('#mainTxt').textContent,document.querySelector('#hint').innerText,e.style.opacity==='1'?parseFloat(e.style.transform.slice(6)):null,!document.querySelector('#wob').hidden,document.querySelector('#flash.show')?.textContent]}""")
  if last!=(a,h,fb):print(i,a,h,fb);last=(a,h,fb)
  if down and not wobble and a not in ['FASTER','HOLD','TABLE','LET GO']:
   p.mouse.up();down=False
  if a=='LET GO' and down:
   if app=="vault":
    try:f.wait_for_function("()=>document.querySelector('#timingCue:not([hidden])')?.textContent==='OPEN'",timeout=4000,polling=15)
    except Exception:pass
   else:p.wait_for_timeout(425)
   p.mouse.up();down=False
  elif a=='HOLD' and not down:
   p.mouse.move(x,y);p.mouse.down();down=True
  elif scale and scale<1.38 and not down:
   if a=='TABLE':p.mouse.move(x,y);p.mouse.down();down=True
   else:p.mouse.click(x,y,delay=30)
  elif a=='TAP' and not scale and not any(z in h.lower() for z in ['ring closes','ring shrinks','each circle','on the beat','ring turns']) and not down:p.mouse.click(x,y,delay=30)
  if time.monotonic()-lastsnap>1.9 and (not scale or scale>1.9) and shots<16:
   shot(app,shots);lastsnap=time.monotonic();shots+=1
  p.wait_for_timeout(70)
 if down:p.mouse.up()
 p.wait_for_selector('#results.on',timeout=6500)
 p.wait_for_timeout(1900)
 shot(app,'score')
 print('RESULT',app,p.locator('body').inner_text(),time.strftime('%T'))
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':800,'height':600},device_scale_factor=.65)
 p.set_default_timeout(75000)
 p.on('pageerror',lambda e:(errors.append(str(e)),print('ERR',e)))
 p.add_init_script("if(window===top)localStorage.setItem('gymui-ff','true')")
 p.goto(base,wait_until='domcontentloaded')
 shot('home',0)
 for app in sys.argv[1:] or list(choices):
  try:start(app)
  except Exception as e:
   print('FAIL',app,e);errors.append(app);shot(app,'err');p.goto(base)
 b.close()
 assert not errors,errors
