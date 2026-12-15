// Shared action pad. A direction can be held or tapped once before a skill.
(() => {
  const key='fs-pad-v1', modes=['buttons','gestures','balloons'];
  const defaults={mode:'buttons',lefty:false,size:100,opacity:95,grip:true,landing:true,hints:true,haptics:false};
  function read(){
    try {
      const old=localStorage.getItem('fs-rush-control');
      const mode=({pop:'balloons',swipe:'gestures',buttons:'buttons'})[old] || localStorage.getItem('fs-free-ctl');
      return {...defaults,mode:modes.includes(mode)?mode:'buttons',lefty:!!JSON.parse(localStorage.getItem('gymui-s'))?.lefty,...JSON.parse(localStorage.getItem(key))};
    } catch {return {...defaults}}
  }
  let prefs=read(), ui, api, dialog, dir='', latched='', visible=false;
  const held=new Map(), arrows=new Map(), strokes=new Map();
  const isOpen=()=>!!dialog?.open;
  function apply(value){
    const changed=value.mode!==prefs.mode;
    if(changed) reset();
    prefs=value;
    if(ui){
      ui.classList.toggle('southpaw',prefs.lefty);
      document.body.classList.toggle('lefty',prefs.lefty);
      document.body.style.setProperty('--pad-scale',prefs.size/100);
      ui.style.setProperty('--pad-opacity',prefs.opacity/100);
    }
    window.dispatchEvent(new CustomEvent('padprefs',{detail:prefs}));
  }
  function set(values){
    const value={...prefs,...values};
    if(!modes.includes(value.mode))value.mode='buttons';
    try {
      localStorage.setItem(key,JSON.stringify(value));
      if('lefty' in values){
        const s=JSON.parse(localStorage.getItem('gymui-s'))||{};
        localStorage.setItem('gymui-s',JSON.stringify({...s,lefty:value.lefty}));
      }
    } catch {}
    apply(value);
  }
  addEventListener('storage',e=>{if(e.key===key)apply(read())});
  function open(){
    if(!dialog){
      dialog=document.createElement('dialog');
      dialog.id='padOptions';
      dialog.setAttribute('aria-labelledby','padTitle');
      dialog.innerHTML='<form method="dialog"><header><h2 id="padTitle">Controls</h2><button value="cancel">Cancel</button></header>'+
        '<fieldset><legend>Play style</legend>'+modes.map((v,i)=>'<label><input type="radio" name="mode" value="'+v+'"><span>'+['Wheel','Gestures','Balloons'][i]+'</span></label>').join('')+'</fieldset><p id="padHelp"></p>'+
        [['lefty','Actions on the left'],['grip','Help me grip'],['landing','Help me land'],['hints','Show move tips'],['haptics','Vibrate on perfect timing']].map(([name,title])=>'<label>'+title+'<input type="checkbox" name="'+name+'"></label>').join('')+
        '<p>Assists apply in supported practice modes. Competition rules stay the same.</p>'+
        '<label>Control size<input name="size" type="range" min="85" max="115" step="5"><output></output></label>'+
        '<label>Opacity<input name="opacity" type="range" min="50" max="100" step="5"><output></output></label>'+
        '<details><summary>Keyboard &amp; controller</summary><p>Move with arrows or WASD. Press 1, 2, 3 and Space for the four wheel actions. On a standard gamepad use the left stick or D-pad, A, X, B and the right trigger.</p></details>'+
        '<footer><button type="reset">Reset</button><button value="save">Done</button></footer></form>';
      document.body.append(dialog);
      const f=dialog.querySelector('form');
      function refresh(){
        for(const el of f.querySelectorAll('input[type=range]'))el.nextElementSibling.value=el.value+'%';
        dialog.querySelector('p').textContent=({
          buttons:'Move with the left stick. Hold a direction in Free Play for more tricks. Tap or slide on the right wheel. Down opens Finish. Tap the centre to cancel. More lists every trick. In Free Play, watch the rim. Solid green is good, amber dashes are risky and red dots mean a long shot.',
          gestures:'Swipe up to jump. Draw a circle to flip.',
          balloons:'Tap a balloon to perform its move.'
        })[f.elements.mode.value] + ' Tap Slow-mo to buy time. Tap again to stop. Tricks refill it.';
      }
      dialog.fill=v=>{
        for(const k in defaults){
          const el=f.elements[k];
          if(el.type==='checkbox')el.checked=v[k];else el.value=v[k];
        }
        refresh();
      };
      f.oninput=refresh;
      f.onreset=e=>{e.preventDefault();dialog.fill(defaults)};
      f.onsubmit=e=>{
        if(e.submitter?.value!=='save')return;
        const next={};
        for(const k in defaults){
          const el=f.elements[k];
          next[k]=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value;
        }
        set(next);
      };
      dialog.addEventListener('close',()=>api?.closed?.());
    }
    if(isOpen())return;
    reset();dialog.fill(prefs);dialog.showModal();
  }
  let keys=[],edges=[],directions=[],tip,queue,pad,puck,wheel,balance=0;
  function reset(){
    held.clear();arrows.clear();strokes.clear();latched=dir='';
    balance=0;
    wheel?.style.removeProperty('--offset');
    puck?.removeAttribute('style');
    keys.forEach(k=>k.classList.remove('pressed'));
    api?.reset?.();
  }
  const neutral={x:0,y:0};
  function motion(){
    return visible && !isOpen() ? Array.from(arrows.values()).at(-1) || neutral : neutral;
  }
  function choose(){
    const current=motion();
    dir=current.value===undefined ? latched : api.moving?.(current.value)?'':current.value;
    paint();
  }
  function aim(id,value,x,y){
    const prior=arrows.get(id);
    x??=value==='left'?-1:value==='right'?1:0;
    y??=value==='up'?-1:value==='down'?1:0;
    if(prior?.value===value){prior.x=x;prior.y=y;return;}
    latched='';
    arrows.set(id,{value,x,y,used:!!prior?.used || !!prior?.value,start:prior?.start??performance.now()});
    choose();
  }
  function unAim(id,tap=false){
    const a=arrows.get(id);
    if(!a)return;
    const quick=performance.now()-a.start<170;
    latched=tap&&!a.used&&(!api.moving?.(a.value) || quick && api.flick?.())?a.value:'';
    arrows.delete(id);choose();
  }
  function hit(id,i){
    if(!visible||!api.active()||isOpen()||held.has(id)||keys[i].disabled||[...held.values()].some(h=>h.i===i))return;
    const d=dir;
    held.set(id,{i,d});
    keys[i].classList.add('pressed');
    for(const a of arrows.values())a.used=true;
    latched='';
    api.action(i,d,true);
    choose();
  }
  function lift(id){
    const h=held.get(id);
    if(!h)return;
    held.delete(id);keys[h.i].classList.remove('pressed');
    api.action(h.i,h.d,false);
  }
  const dkeys={ArrowUp:'up',KeyW:'up',ArrowLeft:'left',KeyA:'left',ArrowDown:'down',KeyS:'down',ArrowRight:'right',KeyD:'right'};
  const akeys={Digit1:0,Digit2:1,Digit3:2,Digit4:3,Space:3};
  function keyEvent(e){
    if(!visible||isOpen()||e.metaKey||e.altKey||e.ctrlKey||e.target.closest?.('input,textarea,select,dialog,[contenteditable]'))return;
    const id=e.code, down=e.type==='keydown';
    if(id==='Escape' && api.finishing?.()){api.cancel();e.stopImmediatePropagation();paint();return}
    if(!(id in dkeys || id in akeys))return;
    if(id==='Space' && e.target.closest?.('button') && !ui.contains(e.target))return;
    e.stopImmediatePropagation();e.preventDefault();
    if(e.repeat)return;
    if(id in dkeys)down?aim(id,dkeys[id]):unAim(id,!!api.moving?.(dkeys[id]));
    else down?hit(id,akeys[id]):lift(id);
  }
  let connected=false;
  function releaseController(){
    unAim('stick');
    for(let i=0;i<4;i++)lift('pad'+i);
  }
  function poll(){
    const g=Array.from(navigator.getGamepads?.() || []).find(p=>p?.mapping==='standard');
    if(!g || g.mapping!=='standard'){connected=false;releaseController();return}
    const b=i=>g.buttons[i]?.pressed;
    const [x,y]=g.axes;
    const d=b(12)?'up':b(13)?'down':b(14)?'left':b(15)?'right':
      Math.max(Math.abs(x),Math.abs(y))<.5?'':Math.abs(x)>Math.abs(y)?x<0?'left':'right':y<0?'up':'down';
    if(d)aim('stick',d);else unAim('stick');
    if(b(1) && api.finishing?.())api.cancel();
    [0,2,1,7].forEach((n,i)=>b(n)?hit('pad'+i,i):lift('pad'+i));
  }
  // Side-on key poses. The dark silhouette stays readable on each button colour.
  const poses = {
    jump: [19,10,'M18 16 9 6M19 16 28 5M18 23 10 28 4 26M18 23 26 26 34 21','M18 16 18 23','M6 35h24'],
    tuck: [22,9,'M15 14 22 21 29 20M13 22 24 18 28 27M13 22 21 24 23 31','M15 14Q8 16 13 22'],
    flip: [11,16,'M16 12 20 20 13 23M24 15 21 25 12 26M24 15 27 23 19 29','M16 12Q21 8 24 15','M4 11Q13 -2 28 6L33 12M27 11l6 1-1-6'],
    twist: [19,6,'M18 13 10 18 16 19M19 13 26 15 20 18M18 22 17 34M18 22 21 34','M18 13 18 22','M8 15C-3 24 39 28 32 15M6 21l2-6-6 1'],
    open: [22,8,'M19 14 10 6M19 14 32 11M15 22 7 33M15 22 13 35','M19 14 15 22'],
    spring: [27,20,'M22 20 27 32M22 20 17 32M16 14 4 9M16 14 9 3','M22 20Q20 14 16 14','M13 35h20'],
    swing: [13,16,'M12 20 8 5M12 20 19 5M20 26 34 20M20 26 33 25','M12 20Q13 28 20 26','M4 4h19'],
    handstand: [23,26,'M17 22 10 34M17 22 24 34M17 14 14 3M17 14 20 3','M17 22 17 14','M4 36h26'],
    scissors: [18,6,'M18 13 9 25M18 13 27 25M18 20 4 14M18 20 35 24','M18 13 18 20','M6 28h23M11 29v6m13-6v6'],
    circle: [12,10,'M14 16 8 28M14 16 20 27M20 19 34 14M20 19 34 20','M14 16 20 19','M5 30Q13 23 22 30M6 34h15'],
    fly: [25,9,'M20 15 19 4M20 15 34 15M14 21 4 29M14 21 7 34','M20 15 14 21','M3 19l6-5M10 9l3-3']
  };
  const poseSVG = ([x,y,limbs,torso,trail]) => `<svg aria-hidden="true" focusable="false" viewBox="0 0 38 38" width="38" height="38" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
    ${trail ? `<path d="${trail}" stroke-width="2.5" opacity=".72"/>` : ''}
    <path d="${limbs}" stroke-width="3.6"/><path d="${torso}" stroke-width="7.5"/>
    <path d="${torso}" stroke="#fff" stroke-width="3"/>
    <circle cx="${x}" cy="${y}" r="4.1" fill="#ffbf8e" stroke-width="2.2"/>
    <path d="M${x-4} ${y}q3 0 5-2l3 1q-3-7-8 1Z" fill="#112857"/></svg>`;
  const art = label => {
    if (/invert|handstand/i.test(label)) return 'handstand';
    if (/scissors|split/i.test(label)) return 'scissors';
    if (/swing|hang|grab|catch/i.test(label)) return 'swing';
    if (/fly|launch|release| off|tkatchev/i.test(label)) return 'fly';
    if (/spring|tsukahara|tumble|round-off/i.test(label)) return 'spring';
    if (/flip|roll|double|dbl|full-in|roche|giant|kovacs/i.test(label)) return 'flip';
    if (/twist|turn|spin|pirouette|gienger/i.test(label)) return 'twist';
    if (/circle|flair|stalder|endo/i.test(label)) return 'circle';
    if (/tuck/i.test(label)) return 'tuck';
    if (/open|layout/i.test(label)) return 'open';
    return 'jump';
  };

  let lastPulse=false;
  function light(){
    const guide=api.guide?.();
    const release=!!(prefs.hints && guide?.release);
    if(wheel.classList.contains('releaseReady')!==release)wheel.classList.toggle('releaseReady',release);
    const direction=prefs.hints && guide?.dir || '';
    if(pad.dataset.glow!==direction)pad.dataset.glow=direction;
    const power=Math.max(0,Math.min(100,Math.round((guide?.power||0)*100)));
    if(power!==lastPower){pad.style.setProperty('--power',power+'%');lastPower=power;}
    const pulse=guide?.pulse>0;
    if(pulse!==lastPulse){
      pad.classList.toggle('pumped',pulse);
      if(pulse && guide.quality>=.99 && prefs.haptics)navigator.vibrate?.(18);
      lastPulse=pulse;
    }
  }
  let lastPower=-1;
  function paint(){
    if(!visible)return;
    light();
    const names=api.labels(dir);
    const choosing=!!api.finishing?.();
    wheel.classList.toggle('choosingFinish',choosing);
    if(choosing)wheel.style.setProperty('--finishArc',Math.ceil(api.remaining()*180)+'deg');
    wheel.classList.toggle('linked',!!api.linked?.());
    const locked=api.locked?.();
    const next=api.queued?.() || '';
    if(queue.textContent!==next)queue.textContent=next;
    const slow=!!api.slow?.();
    if(wheel.classList.contains('slow')!==slow)wheel.classList.toggle('slow',slow);
    const balancing=!!api.balancing?.();
    if(wheel.classList.contains('balancing')!==balancing){
      // A hold can start on the lower sector and become a balance mid-press.
      // Keep the same finger down as the centre becomes the balance surface.
      if(balancing){
        for(const [id,stroke] of strokes)if(held.get(id)?.i===3)stroke.balance=true;
      }
      wheel.classList.toggle('balancing',balancing);
      balance=0;
    }
    keys.forEach((btn,i)=>{
      const label=names[i]||'';
      btn.classList.toggle('goldTrick',!!api.special?.(i));
      if(btn.dataset.move!==label){
        btn.dataset.move=label;
        btn.dataset.long=String(label.length>7);
        btn.querySelector('strong').textContent=label;
        const icon=label==='Finish'?window.icon('finish',26):/hold|grip|balance|tap|start|salute|kick|board|table|sprint/i.test(label) ? window.icon('tap',26) : poseSVG(poses[art(label)]);
        btn.querySelector(':scope > svg').outerHTML=icon;
      }
      const disabled=!label || locked==='all' || (!!locked && i!==3);
      if(btn.disabled!==disabled)btn.disabled=disabled;
      // A hint only. Even a very risky attempt stays playable.
      const risk=!disabled && !balancing && prefs.hints && api.risk?.(i,label) || '';
      const edge=edges[i];
      if(edge.dataset.risk!==risk){
        edge.dataset.risk=risk;
        if(risk)btn.setAttribute('aria-description',risk==='green'?'Good timing':risk==='amber'?'Risky':'Long shot');
        else btn.removeAttribute('aria-description');
      }
    });
    for(const b of directions){
      const on=b.dataset.dir===(motion().value??dir);
      if(b.classList.contains('picked')!==on){b.classList.toggle('picked',on);b.setAttribute('aria-pressed',on);}
    }
    const family=api.family?.()||'';
    if(tip.dataset.family!==family)tip.dataset.family=family;
    const text=prefs.hints?api.hint?.()||'':'';
    if(text!==tip.textContent)tip.textContent=text;
  }
  function padFrame(){
    requestAnimationFrame(padFrame);
    const active=!isOpen()&&!!api.active();
    if(visible!==active){
      visible=active;
      ui.hidden=!active;
      document.body.classList.toggle('pad-active',active);
      if(!visible)reset();
    }
    if(!visible)return;
    if(connected && document.hasFocus())poll();
    paint();
  }
  // Neutral centre with a smaller return threshold. Crossing a second
  // sector on the way back never fires it until the thumb is re-centred.
  const wheelArt='<svg class="padRing" aria-hidden="true" viewBox="0 0 200 200">'+
    [0,-90,90,180].map((angle,i)=>'<path class="sector'+i+'" transform="rotate('+angle+' 100 100)" d="M32 30 A97.6 97.6 0 0 1 168 30 L119 79 A28 28 0 0 0 81 79 Z"/>').join('')+
    [0,-90,90,180].map(angle=>'<g transform="rotate('+angle+' 100 100)" class="padEdge" data-risk=""><path d="M49 16 A98 98 0 0 1 151 16"/><path d="M49 16 A98 98 0 0 1 151 16"/></g>').join('')+
    '</svg><i class="padPuck" aria-hidden="true"></i>';
  function slide(e){
    const stroke=strokes.get(e.pointerId);
    if(!stroke)return;
    const {x,y,size}=stroke;
    const dx=(e.clientX-x)/size,dy=(e.clientY-y)/size;
    if(stroke.balance){
      if(!wheel.classList.contains('balancing'))return;
      balance=Math.max(-1,Math.min(1,dx*3));
      wheel.style.setProperty('--offset',(50+balance*21)+'%');
      if(!stroke.locked){stroke.locked=true;hit(e.pointerId,3)}
      return;
    }
    const distance=Math.hypot(dx,dy);
    const shift=Math.min(1,.095/(distance||1));
    puck.style.transform='translate('+dx*shift*size+'px,'+dy*shift*size+'px)';
    if(stroke.locked){
      if(distance<.105){lift(e.pointerId);stroke.locked=false}
      return;
    }
    if(distance<.16)return;
    stroke.cancel=false;
    const i=Math.abs(dx)>Math.abs(dy)?dx<0?1:2:dy<0?0:3;
    stroke.locked=true;
    hit(e.pointerId,i);
  }
  function endSlide(e){
    const stroke=strokes.get(e.pointerId);
    if(!strokes.delete(e.pointerId))return;
    if(stroke.cancel && e.type==='pointerup'){api.cancel();paint()}
    lift(e.pointerId);
    if(!strokes.size){
      balance=0;
      wheel.style.removeProperty('--offset');
      puck.removeAttribute('style');
    }
  }
  function mount(config){
    api=config;
    if(ui)return;
    ui=document.createElement('div');ui.id='gymPad';ui.hidden=true;
    ui.innerHTML='<div class="padStick" role="group" aria-label="Direction">'+
      ['left','up','right','down'].map((v,i)=>'<button data-dir="'+v+'" aria-label="'+v+'"><svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate('+90*(i-1)+'deg)"><path d="M4 15L12 7L20 15" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>').join('')+
      '<button data-dir="" aria-label="Centre"></button></div><div class="padTip"></div><div class="padQueue" role="status" aria-label="Next move"></div><div class="padMoves" role="group" aria-label="Slide from the centre or tap a move">'+wheelArt+
      [0,1,2,3].map(i=>'<button data-pad="'+i+'">'+window.icon('tap',26)+'<strong></strong></button>').join('')+'</div>';
    document.body.append(ui);
    edges=[...ui.querySelectorAll('.padEdge')];
    keys=[...ui.querySelectorAll('[data-pad]')];
    directions=[...ui.querySelectorAll('[data-dir]')];
    queue=ui.querySelector('.padQueue');
    tip=ui.querySelector('.padTip');pad=ui.querySelector('.padStick');
    const capture=e=>{e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId)};
    function steer(e){
      const r=pad.getBoundingClientRect(),x=e.clientX-r.x-r.width/2,y=e.clientY-r.y-r.height/2;
      const radius=Math.hypot(x,y);
      if(radius<r.width*.13)return aim(e.pointerId,'');
      const d=Math.abs(x)>Math.abs(y)?x<0?'left':'right':y<0?'up':'down';
      const scale=Math.max(radius,r.width*.32);
      aim(e.pointerId,d,x/scale,y/scale);
    }
    pad.onpointerdown=e=>{
      if(e.button!==0)return;
      capture(e);
      steer(e);
    };
    pad.onpointermove=e=>{if(arrows.has(e.pointerId))steer(e)};
    pad.onpointerup=e=>unAim(e.pointerId,true);
    pad.onlostpointercapture=pad.onpointercancel=e=>unAim(e.pointerId);
    for(const b of directions)b.onclick=e=>{if(!e.detail){latched=b.dataset.dir;choose()}};
    wheel=ui.querySelector('.padMoves');
    puck=wheel.querySelector('.padPuck');
    wheel.onpointerdown=e=>{
      if(e.button!==0 || !visible)return;
      capture(e);
      const r=wheel.getBoundingClientRect();
      strokes.set(e.pointerId,{x:r.x+r.width/2,y:r.y+r.height/2,size:r.width,cancel:!!api.finishing?.(),locked:false,balance:wheel.classList.contains('balancing')});
      slide(e);
    };
    wheel.onpointermove=slide;
    wheel.onlostpointercapture=wheel.onpointercancel=wheel.onpointerup=endSlide;
    keys.forEach((b,i)=>{
      b.onclick=e=>{if(!e.detail){hit('click',i);lift('click')}};
    });
    ui.oncontextmenu=e=>e.preventDefault();
    addEventListener('keydown',keyEvent,true);addEventListener('keyup',keyEvent,true);
    addEventListener('blur',reset);
    if(navigator.getGamepads){
      try { connected=Array.from(navigator.getGamepads()).some(Boolean); } catch {}
      addEventListener('gamepadconnected',()=>{connected=true});
    }
    apply(prefs);padFrame();
  }
  window.GamePadUI={mount,motion,aiming:()=>strokes.size>0 || held.size>0,balance:()=>balance,direction:()=>dir,prefs:()=>prefs,open,isOpen,set,reset};
})();
