// Shared by the Trick Book and the floor frame. Only completed, manual button
// moves can enter a signature. Playback goes through the same physics controls.
(() => {
  const storageKey='gymui-signatures';
  const controls={
    jump:[0,'','Straight jump'],splitJump:[0,'left','Split leap'],straddleJump:[0,'right','Straddle jump'],
    starJump:[0,'up','Star jump'],tuckJump:[0,'down','Tuck jump'],
    roundoff:[1,'','Round-off'],backHandspring:[1,'left','Back flick'],frontHandspring:[1,'right','Front handspring'],
    backTuck:[2,'','Back tuck'],frontTuck:[2,'right','Front tuck'],backLayout:[2,'up','Back layout'],backPike:[2,'down','Back pike'],
    handstand:[1,'down','Handstand']
  };
  // On equipment the pad labels change as the gymnast mounts or takes off.
  // Movement skills can be pinned like tricks. Their cue describes what
  // to do with the stick and never refers to an action wheel sector.
  const motion={
    hbSwing:['highbar','High bar swing','Rock the stick'],
    hbGiant:['highbar','Giant','Swing all the way around'],
    rgSwing:['rings','Big swing','Rock the stick'],
    pbSwing:['pbars','Support swing','Rock the stick'],
    mrCircles:['pommel','Circle','Circle the stick'],
    phCircles5:['pommel','5 circles','Keep circling the stick']
  };
  const events={
    floor:{doubleBack:['','Flip, then Flip in air'],doublePike:['down','Flip, then Flip in air'],backFull:['','Flip, then Left + Flip']},
    pommel:{mrFlairs3:['','3 flairs'],phFlairs3:['','3 flairs'],phFlairs5:['','5 flairs'],phScissors2:['','Scissors'],phScissors4:['','4 scissors']},
    rings:{rgSupport:['','Muscle-up'],rgFlyaway:['','Fly off'],rgInverted:['','Invert'],rgCross:['up','Iron cross'],
      rgDoubleBack:['up','Double'],rgFlyawayPike:['left','Pike'],rgFlyawayLayout:['right','Layout'],
      rgPikeInverted:['down','Pike'],rgLsit:['down','L-sit']},
    highbar:{hbKovacs:['up','Kovacs'],hbKip:['up','Kip cast'],hbGienger:['left','Gienger'],
      hbGripChange:['left','Regrip'],hbStalder:['right','Stalder'],hbEndo:['right','Endo'],hbPirouette:['down','Pirouette'],
      hbKipCast:['','Kip'],hbFlyaway:['','Fly off'],hbDoubleBack:['up','Double'],
      hbFullTwist:['left','Full twist'],hbTkatchev:['','Tkatchev'],hbFlyawayLayout:['right','Layout'],hbFlyawayPike:['down','Pike']},
    pbars:{pbLsit:['','L-sit'],pbDismount:['','Jump off'],pbHandstand:['','Handstand'],pbBackPike:['left','Pike'],
      pbBackLayout:['right','Layout'],pbBackSalto:['down','Back tuck']},
    vault:{vaultHandspring:['','Handspring'],vaultFull:['','Full twist'],vaultFrontTuck:['','Front tuck'],vaultRoche:['up','Roche'],
      vaultTsuk:['left','Tsuk tuck'],vaultTsukPike:['left','Tsuk piked'],vaultYurchenkoTuck:['right','Yur tuck'],
      vaultYurchenkoPike:['right','Yur piked'],vaultHalf:['down','Half turn'],vaultFrontLayout:['up','Layout']}
  };
  const known=id=>Object.hasOwn(controls,id);
  const valid=line=>Array.isArray(line)&&line.length>=2&&line.length<=5&&line.every(known);
  const actionNames=['Jump','Tumble','Flip'];
  const pages=['','up','left','right','down'];
  function command(id,current=0){
    if(Object.hasOwn(motion,id)){
      const [app,name,input]=motion[id];
      return {app,name,input,key:input,dir:'',button:null};
    }
    const app=known(id)?'floor':Object.keys(events).find(k=>Object.hasOwn(events[k],id));
    if(!app)return;
    const [button,dir,name]=known(id)?controls[id]:[null,...events[app][id]];
    const key=actionNames[button]||name;
    if(app==='highbar'){
      // Regrip appears twice. Count from the live wheel to the next matching label.
      const next=d=>(pages.indexOf(d)-current+pages.length)%pages.length;
      const taps=id==='hbGripChange'?Math.min(next(dir),next('down')):next(dir);
      return {name,app,button,dir,key,input:taps?'Switch ×'+taps+' · '+key:key};
    }
    if(['rings','pbars'].includes(app) && dir)
      return {name,app,button,dir,key,input:'More · '+key};
    return {name,app,button,dir,key,input:dir?dir[0].toUpperCase()+dir.slice(1)+' + '+key:key};
  }
  function read(){
    let raw;
    try{raw=JSON.parse(localStorage.getItem(storageKey))}catch{}
    const combos=Array.isArray(raw?.combos)?raw.combos.filter(valid):[];
    return {
      pin:command(raw?.pin)?raw.pin:null,
      last:valid(raw?.last)?raw.last:[],
      combos,
      active:Number.isInteger(raw?.active)&&combos[raw.active]?raw.active:-1
    };
  }
  let data=read(), streak=[], playback=null, mounted=false;
  function store(){
    try{localStorage.setItem(storageKey,JSON.stringify(data))}
    catch{window.__shell?.toast('Storage full. Combo changes may not save.')}
    if(mounted)mount();
  }
  function pin(id){
    data=read();
    data.pin=command(id)&&id!==data.pin?id:null;
    store();
  }
  function save(length){
    data=read();
    if(!Number.isInteger(length)||length<2||length>data.last.length)return;
    const line=data.last.slice(-length);
    const index=data.combos.findIndex(c=>c.join()===line.join());
    data.active=index<0?data.combos.push(line)-1:index;
    store();
  }
  function assign(index){
    data=read();
    data.active=Number.isInteger(index)&&data.combos[index]&&index!==data.active?index:-1;
    store();
  }
  function remove(index){
    data=read();
    if(!Number.isInteger(index)||!data.combos[index])return;
    data.combos.splice(index,1);
    if(data.active===index)data.active=-1;
    else if(data.active>index)data.active--;
    store();
  }
  function hint(app='floor',page=0){
    if(playback)return 'Demo · '+command(playback.line[playback.index]).name;
    const c=command(data.pin,page);
    if(!c||c.app!==(app==='hbar'?'highbar':app))return '';
    return known(data.pin)?c.name+' · '+c.input:'Pinned · '+c.input;
  }
  function reset(){
    playback=null;
    streak=[];
    mounted=false;
    document.getElementById('signatureShortcut')?.remove();
  }
  function advance(){
    const {line,index}=playback;
    const c=command(line[index]);
    if(!window.floorPad?.ready() || !window.floorPad.action(c.button,c.dir,true)){
      playback=null;
      return false;
    }
    return true;
  }
  function play(){
    const pad=window.floorPad, line=data.combos[data.active];
    if(!line||playback||!pad||!(pad.idle?.()??pad.ready()))return false;
    streak=[];
    playback={line,index:0};
    return advance();
  }
  function land(id,success){
    if(playback){
      const {line,index}=playback;
      if(!success||id!==line[index]||index+1===line.length)playback=null;
      else {
        playback.index++;
        advance();
      }
      return;
    }
    if(!success||!known(id)){streak=[];return}
    streak=streak.slice(-4).concat(id);
    if(streak.length<2)return;
    data=read();
    data.last=streak;
    store();
  }
  function mount(){
    const tray=document.getElementById('tray');
    if(!tray)return;
    mounted=true;
    const old=document.getElementById('signatureShortcut');
    const line=data.combos[data.active];
    if(!line || window.GamePadUI?.prefs().mode!=='buttons'){old?.remove();return}
    const b=old||document.createElement('button');
    b.id='signatureShortcut';
    b.type='button';
    b.className='hold';
    b.textContent='Combo';
    b.setAttribute('aria-label','Play signature · '+line.map(id=>command(id).name).join(', '));
    b.onclick=e=>{
      e.stopPropagation();
      if(!play() && !playback){
        b.textContent='Land first';
        setTimeout(()=>{b.textContent='Combo'},1000);
      }
    };
    if(!old)tray.insertBefore(b,tray.querySelector('.end'));
  }
  window.addEventListener('storage',e=>{
    if(e.key===storageKey||e.key===null){
      data=read();
      if(mounted)mount();
    }
  });
  window.Signatures={command,ids:Object.keys(controls),read,pin,save,assign,remove,hint,land,mount,play,playing:()=>!!playback,reset};
})();
