// The path highlights related moves. Any successful move earns credit, in any order.
(() => {
  const paths = {
    floor: [
      ['Forward roll'], ['Handstand', 'Cartwheel'], ['Round-off'], ['Back flick'],
      ['Back tuck', 'Back pike', 'Double pike'], ['Back layout', 'Full twist', 'Double twist'], ['Double back', 'Triple back']
    ],
    pommel: [['Double leg circle'], ['Flair', 'Scissors']],
    rings: [['Flyaway tuck'], ['Pike inverted hang', 'Kip to support'], ['L-sit', 'Inverted hang'], ['Flyaway layout']],
    vault: [['Handspring'], ['Handspring half turn', 'Handspring full'], ['Tsukahara tucked', 'Yurchenko tucked'], ['Tsukahara piked', 'Yurchenko piked']],
    pbars: [['L-sit'], ['Swing to handstand', 'Dismount'], ['Back salto dismount'], ['Back pike dismount', 'Back layout dismount']],
    highbar: [['Flyaway tuck'], ['Kip to support', 'Flyaway layout'], ['Flyaway pike', 'Full twisting flyaway'], ['Double back tuck flyaway']]
  };
  const labels = ['Start', 'Bronze', 'Silver', 'Gold', 'Diamond'];
  const stats = {
    strength: ['Hold steady', 'Rings & P-bars'],
    power: ['Spring higher', 'Vault & High bar'],
    control: ['Steady your landings', 'Pommel & Rings'],
    swing: ['Swing faster', 'High bar & Pommel'],
    flexibility: ['Adjust in the air', 'Floor & P-bars'],
    technique: ['Widen the beat window', 'Floor & Vault']
  };
  const shell = () => window.__shell;
  const j = () => window.Journey;
  const esc = value => shell().esc(value);
  const art = (name, size=24) => window.icon(name, size);
  const rank = entry => !entry?.won ? 0 : entry.clean >= 10 ? (entry.diamond ? 4 : 3) : entry.clean >= 3 ? 2 : 1;
  // Live releases and downgraded dismounts use the judged shape.
  const flyaways={'flyaway tucked':'Flyaway tuck','flyaway piked':'Flyaway pike','flyaway stretched':'Flyaway layout'};
  const canonical = {
    floor: {
      'back handspring':'Back flick', 'back flip':'Back tuck', 'back full':'Full twist',
      'back double full':'Double twist', 'double full':'Double twist', 'roundoff':'Round-off',
      'back flick jump':'Back flick', 'double back tuck':'Double back', 'double back pike':'Double pike',
      'liukin':'Triple back', 'triple back tuck':'Triple back'
    },
    pommel: {'circles':'Double leg circle','double leg circles':'Double leg circle','flairs':'Flair','scissor forward':'Scissors'},
    rings: {...flyaways,'muscle up to support':'Kip to support','pike inverted':'Pike inverted hang'},
    pbars: {'jump off':'Dismount','side dismount':'Dismount'},
    highbar: {
      ...flyaways,'double back tucked':'Double back tuck flyaway',
      'full twist flyaway':'Full twisting flyaway', 'full twist dismount':'Full twisting flyaway',
      'double back':'Double back tuck flyaway', 'double back dismount':'Double back tuck flyaway'
    }
  };
  // Recommendations only. Medal paths above stay stable as the library grows.
  const levels=['Beginner','Intermediate','Advanced','Elite'];
  const library={
    floor:[
      {jump:'Straight jump',starJump:'Star jump',tuckJump:'Tuck jump',straddleJump:'Straddle jump',forwardRoll:'Forward roll',
       backwardRoll:'Backward roll',cartwheel:'Cartwheel',headstand:'Headstand',scale:'Scale',arabesque:'Arabesque',
       jumpHalfTurn:'Jump half turn'},
      {handstand:'Handstand',roundoff:'Round-off',splitJump:'Split leap',frontSplits:'Front splits',straddleSplits:'Straddle splits',
       frontWalkover:'Front walkover',backWalkover:'Back walkover',bridgeKickover:'Bridge kickover',jumpFullTurn:'Full turn jump',
       pikeJump:'Pike jump',wolfJump:'Wolf jump',sissone:'Sissone',diveRoll:'Dive roll',frontHandspring:'Front handspring',
       backHandspring:'Back flick',backTuck:'Back tuck',frontTuck:'Front tuck'},
      {handstandLong:'Handstand hold',pressHandstand:'Press handstand',endoRoll:'Endo roll',handstandRoll:'Handstand forward roll',
       pressRoll:'Press and roll',needleScale:'Needle scale',yScale:'Y scale',ringJump:'Ring jump',tuckJumpFull:'Tuck jump full turn',
       jumpDoubleTurn:'Double turn jump',aerial:'Aerial cartwheel',whip:'Whip back',backPike:'Back pike',
       frontPike:'Front pike',backLayout:'Back layout',frontLayout:'Front layout',backHalf:'Back half',
       frontHalfLayout:'Front layout half',barani:'Barani',backFull:'Full twist',backFullTuck:'Back tuck full',
       frontFull:'Front full',back1_5:'Back 1½',rudi:'Rudi',doubleBack:'Double back'},
      {backDoubleFull:'Double twist',frontDoubleFull:'Front double full',back2_5:'Back 2½',tripleFull:'Triple full',
       doublePike:'Double pike',doubleLayout:'Double layout',doubleFront:'Double front',doubleFrontPike:'Double front pike',
       doubleFrontHalf:'Double front half-out',fullIn:'Full-in',fullInPike:'Full-in pike',doubleDouble:'Double-double',
       tripleBack:'Triple back'},
    ],
    pommel:[
      {mrCircles:'Double leg circle',phCircles5:'5 circles'},
      {phScissors2:'Scissors',mrFlairs3:'Flair'},
      {phScissors4:'4 scissors',phFlairs3:'3 flairs'},
      {phFlairs5:'5 flairs'},
    ],
    rings:[
      {rgSwing:'Big swing',rgPikeInverted:'Pike inverted hang'},
      {rgSupport:'Kip to support',rgLsit:'L-sit',rgInverted:'Inverted hang',rgFlyaway:'Flyaway tuck'},
      {rgRearLever:'Back lever',rgFrontLever:'Front lever',rgFlyawayPike:'Flyaway pike',rgFlyawayLayout:'Flyaway layout',
       rgFlyawayHalf:'Half twist flyaway',rgFullTwist:'Full twist flyaway'},
      {rgCross:'Iron cross',rgDoubleBack:'Double back dismount',rgDoublePike:'Double back pike',rgDoubleLayout:'Double layout',
       rgFullIn:'Full-in',rgDoubleFull:'Double full flyaway'},
    ],
    vault:[
      {vaultHandspring:'Handspring',vaultPike:'Piked handspring'},
      {vaultHalf:'Handspring half turn',vaultFull:'Handspring full',vaultFrontTuck:'Front tuck vault',
       vaultFrontPike:'Front pike vault',vaultYurchenkoTuck:'Yurchenko tucked'},
      {vaultYurchenkoPike:'Yurchenko piked',vaultYurchenkoLayout:'Yurchenko layout',vaultFrontLayout:'Layout vault',
       vaultFrontTuckHalf:'Handspring front tuck ½',vaultFrontTuckFull:'Tuck full vault',vaultTsuk:'Tsukahara tucked',
       vaultTsukPike:'Tsukahara piked',vaultTsukLayout:'Tsukahara layout'},
      {vaultFrontFull:'Handspring front full',vaultFrontLayoutHalf:'Handspring front layout ½',vaultYurchenkoFull:'Yurchenko full',
       vaultYurchenko1_5:'Yurchenko 1½',vaultYurchenkoDouble:'Yurchenko double full',vaultTsukFull:'Tsukahara full',
       vaultKasamatsu:'Kasamatsu',vaultRoche:'Double front vault',vaultRocheHalf:'Double front ½ tucked',
       vaultDoubleFrontPike:'Handspring double front pike'},
    ],
    pbars:[
      {pbSwing:'Parallel bar swing',pbLsit:'L-sit'},
      {pbDismount:'Dismount',pbFrontUprise1:'Front uprise',pbBackUprise1:'Back uprise',pbHandstand:'Swing to handstand'},
      {pbHandstandLong:'Handstand (3 s)',pbBackSalto:'Back salto dismount',pbBackPike:'Back pike dismount',
       pbBackLayout:'Back layout dismount'},
      {pbDoubleBack:'Double back dismount',pbDoublePike:'Double pike dismount',pbDiamidov:'Diamidov',
       pbHealy:'Healy'},
    ],
    highbar:[
      {hbSwing:'High bar swing',hbKipCast:'Kip to support'},
      {hbGripChange:'Grip change',hbGiant:'Giant swing',hbFlyaway:'Flyaway tuck',hbKip:'Kip, cast to handstand'},
      {hbStalder:'Stalder',hbEndo:'Endo',hbPirouette:'Pirouette',
       hbFlyawayPike:'Flyaway pike',hbFlyawayLayout:'Flyaway layout',hbFlyawayHalf:'Half twist flyaway',
       hbFullTwist:'Full twisting flyaway',hbFull1_5:'1½ twist flyaway'},
      {hbTkatchev:'Tkatchev',hbGienger:'Gienger',hbKovacs:'Kovacs',hbDoubleBack:'Double back tuck flyaway',hbDoubleFull:'Double full flyaway',
       hbDoublePike:'Double back pike',hbDoubleLayout:'Double layout',hbFullIn:'Full-in',hbFullInLayout:'Full-in layout',
       hbDoubleDouble:'Double-double layout'},
    ],
  };
  const ids=Object.fromEntries(Object.entries(library).map(([app,rows])=>[app,Object.assign({},...rows)]));
  // Equivalent IDs reported by the horse and Flip Rush.
  Object.assign(ids.pommel,{phCircles:ids.pommel.mrCircles,phScissors:ids.pommel.phScissors2});
  const rushOnly={
    pommel:{mrPass:'Pommel pass',phPass:'Flank off'},
    pbars:{pbRunOff:'Run off'},
    floor:{boing:'Big bounce',trampFront:'Super front flip',trampPike:'Super pike',trampLayout:'Super layout',
      trampFull:'Super twister',trampDoubleFull:'Super double twist',trampDoubleF:'Super double front',
      trampTriple:'Triple front',trampBack:'Super back flip',trampDouble:'Super double back'}
  };
  function rush(id, clean=false) {
    j().sync?.();
    let best='', changed=false;
    for (const part of String(id).split('+')) {
      const k=part.replace(/^e_/,'');
      const app=Object.keys(ids).find(a=>Object.hasOwn(ids[a],k)||Object.hasOwn(rushOnly[a]||{},k));
      if(!app)continue;
      const name=ids[app][k]||rushOnly[app][k];
      best=record({apparatus:app,free:true,landed:[{id:k,name,success:true,clean:clean===true}]})||best;
      changed=true;
    }
    if(changed)j().save();
    return best;
  }
  function rushLinks(){
    try {
      const names=JSON.parse(localStorage.getItem('fs-rush-links'));
      if(Array.isArray(names)&&names.length)return '<h3>Flip Rush links</h3><div class="ms-links">'+names.map(n=>'<span>'+art('star',18)+esc(String(n))+'</span>').join('')+'</div>';
    }catch{}
    return '';
  }
  const norm = s => s.toLowerCase().replace(/\([^)]*\)/g,'').replace(/[-, ]+/g,' ').trim();
  // The judges group some distinct lessons under the same scoring name.
  // Match both fields so a downgraded landing still earns its actual shape.
  const judgedNames = {
    whip:'back layout', backFullTuck:'back full', barani:'front half',
    frontHalfLayout:'front half', rudi:'front 1½', doubleDouble:'double double tuck',
    doubleFront:'double front tuck', doubleFrontHalf:'double front tuck 1/2 twist',
    pbDoubleBack:'double back tuck dismount', rgDoubleBack:'double back tuck dismount',
    pbHandstandLong:'swing to handstand', vaultPike:'handspring'
  };
  function moveName(app,move) {
    const label=String(move.name||'').trim();
    const n=norm(label);
    if(judgedNames[move.id]===n && ids[app][move.id])return ids[app][move.id];
    if(/Swing$/.test(move.id) && ids[app][move.id])return ids[app][move.id];
    if (!n || ['drop off','no score','salute','finish','swing','swings'].includes(n)) return '';
    const byName=paths[app].flat().find(s=>norm(s)===n);
    if (byName) return byName;
    const alias=canonical[app]?.[n];
    if(typeof alias==='string')return alias;
    // A downgraded or reshaped skill can carry the original id.
    if(app==='floor' && /^(back |front |double |triple |quad )/.test(n))return label;
    const byId=/^(hb|rg|pb).*?(Flyaway|DoubleBack|BackSalto|BackLayout|BackPike|FullTwist)/.test(move.id)?null:ids[app]?.[move.id];
    return typeof byId==='string'?byId:label;
  }
  const key = (app,name) => app+'|'+norm(name);
  const book = () => j().state.mastery ||= {};
  let pending;
  const get = (app,name) => pending?.[key(app,name)] || book()[key(app,name)];
  const recorded=new WeakSet();
  function record(m, competition=false){
    if (!m || m.invalid || m.lab || m.sandbox || !Array.isArray(m.landed) || recorded.has(m)) return '';
    const app=m.apparatus==='hbar'?'highbar':m.apparatus;
    if (!Object.hasOwn(paths,app))return '';
    recorded.add(m);
    let top=0, msg='';
    for (const move of m.landed) {
      if (!move || move.fall || move.success===false || !(move.clean || move.success))continue;
      const name=moveName(app,move);
      if (!name)continue;
      const item=book()[key(app,name)] ||= {name,won:0,clean:0};
      const before=rank(item);
      item.won++;
      if (move.clean){
        item.clean++;
        if(competition && !m.free && item.clean>=10)item.diamond=true;
      }
      const tier=rank(item);
      // Rank crossings are irreversible. A retry can improve form but never repays a tier.
      if(m.training?.complete){
        const gain=(before===0?5:0)+(move.clean && item.clean===1?5:0)+
          (before<2 && tier>=2?10:0)+(before<3 && tier>=3?25:0);
        m.lessonXP=(m.lessonXP||0)+gain;
      }
      if(before<4 && tier===4)m.newDiamond=true;
      if(tier>before && tier>top){top=tier; msg=labels[top]+' · '+name}
    }
    const reward='bag:'+app;
    if(!book()[reward] && paths[app].flat().every(name=>rank(book()[key(app,name)])>0)){
      book()[reward]=true;
      j().state.bags.push('training');
      return (shell()?.APP[app].n||'Skill')+' path complete!';
    }
    return msg;
  }

  let view, tab, event='floor', selected, opener, inPlay=false, watching=false, scroll=0;
  const skillId=(app=event,name=selected)=>Object.keys(ids[app]).find(id=>ids[app][id]===name);
  function guideId(app,label){
    const id=skillId(app,moveName(app,{name:label}));
    if(id)return id;
    if(app==='vault'&&label==='Tsukahara')return 'vaultTsuk';
    if(app==='vault'&&label==='Yurchenko')return 'vaultYurchenkoTuck';
  }
  function tryMove(app,label){
    const id=guideId(app,label);
    if(id)shell().practise(app,id,false);
    else window.Hub.train(app);
  }
  function preview(landed){
    pending={};
    for(const move of landed){
      if(move.fall||move.success===false||!(move.success||move.clean))continue;
      const name=moveName(event,move);
      if(!name)continue;
      const k=key(event,name);
      const item=pending[k] ||= {name,won:0,clean:0,...book()[k]};
      item.won++;if(move.clean)item.clean++;
    }
  }
  let length=5;
  const sig=()=>window.Signatures;
  function inputBadge(id,gesture){
    if(gesture)return `<span class="ms-command ms-stroke" aria-hidden="true">${PadCoach.gestureArt(id)}${gesture}</span>`;
    const c=sig()?.command(id);
    if(!c)return '';
    if(!c.dir || !c.input.includes(' + '))return '<span class="ms-command">'+esc(c.input)+'</span>';
    const dir=c.dir==='left'?'back':c.dir==='right'?'next':c.dir;
    return `<span class="ms-command">${art(dir,23)}${esc(c.input)}</span>`;
  }
  function comboLine(line){
    return '<ol>'+line.map(id=>'<li>'+sig().command(id).name+'</li>').join('')+'</ol>';
  }
  function combos(){
    const {combos,last,active}=sig().read();
    const count=Math.min(last.length,length);
    const candidate=last.slice(-count);
    const exists=combos.some(line=>line.join()===candidate.join());
    const range=last.length>2?'<div class="ms-range">Last '+last.slice(1).map((_,i)=>
      `<button data-count="${i+2}" aria-pressed="${count===i+2}">${i+2}</button>`).join('')+' moves</div>':'';
    const recent=last.length?`<section><b>Last combo</b>${range}${comboLine(candidate)}
      <button data-action="save" class="ms-save" ${exists?'disabled':''}>${exists?'Saved':'Save to shortcut'}</button></section>`:'';
    const rows=combos.map((line,i)=>`<section><b>Signature ${i+1}</b>${comboLine(line)}
      <button data-assign="${i}" aria-pressed="${i===active}">${i===active?'On shortcut':'Use shortcut'}</button>
      <button data-remove="${i}">Remove</button></section>`).join('');
    root().innerHTML=`<div class="ms-combos"><h3>Signature combos</h3>
      <p>Land 2–5 moves in a row on Floor. Save your favourites here.</p>
      ${recent}${rows}</div>`;
  }
  function watch(){
    if(watching){window.GP?.stopLive();watching=false;render();root().scrollTop=scroll;return}
    scroll=root().scrollTop;
    watching=true;
    root().innerHTML='<div class="ms-watch"><div class="demo"></div><button data-action="slow" aria-pressed="false">Slow motion</button><button data-action="spin">Turn around</button></div>';
    const demo=view.querySelector('.demo');
    if(window.GP)GP.live(demo,shell().S,{look:'arena',anim:'skill',skill:{id:skillId(),name:selected,app:event},restart:true});
    else demo.innerHTML=shell().gym(shell().S,'arena');
    footer();
  }
  const root=()=>view.querySelector('.ms-body');
  const gameLabel=app=>shell().APP[app].n;
  function close(resume=true){
    if(!view)return;
    if(watching)window.GP?.stopLive();
    watching=false;
    pending=null;
    if(inPlay && resume)shell().E()?.resume();
    inPlay=false;
    view.close();
    view.remove();
    view=null;
    if(resume && window.GP && document.querySelector('#home.on') && !document.querySelector('#homeGym canvas'))shell().drawHome();
    opener?.focus?.({preventScroll:true});
  }
  function open(page='skills',session=null){
    if(view)close();
    j().sync?.();
    opener=document.activeElement;
    tab=page==='stats'?'stats':'skills';
    event=Object.hasOwn(paths,shell().S.app)?shell().S.app:'floor';
    inPlay=!!session;
    length=5;
    if(inPlay)preview(session.landed);
    const pin=sig()?.read().pin;
    selected=ids[event][session?.id]||ids[event][pin]||null;
    const comboTab=sig()?'<button data-action="combos">Combos</button>':'';
    view=document.createElement('dialog');
    view.id='mastery';
    view.setAttribute('aria-label','Trick Book');
    view.innerHTML=`<div class="ms-shell">
      <header><button data-action="close" aria-label="Back">${art('back',26)}</button>
      <h2>Trick Book</h2><strong>Lv. ${j().level()}</strong></header>
      ${inPlay?(event==='floor'&&comboTab?'<nav><button data-action="skills">Skill paths</button>'+comboTab+'</nav>':''):
        '<nav><button data-action="stats">Abilities</button><button data-action="skills">Skills</button>'+comboTab+'<button data-action="gallery">Guide</button></nav>'}
      <div class="ms-body"></div><footer></footer></div>`;
    document.body.append(view);
    view.oncancel=e=>{e.preventDefault();watching?watch():close()};
    view.onclick=click;
    view.showModal();
    render();
  }
  function click(e){
    const b=e.target.closest('button');
    if(!b)return;
    const action=b.dataset.action;
    if(action==='close')return watching?watch():close();
    if(action==='watch')return watch();
    if(action==='pin'){
      sig().pin(skillId());
      footer();
      return;
    }
    if(action==='floor'){
      if(window.GamePadUI?.prefs().mode!=='buttons')window.GamePadUI?.set({mode:'buttons'});
      if(inPlay)return close();
      close(false);
      return window.Hub.train('floor');
    }
    if(b.dataset.remove && !b.dataset.confirm){
      b.dataset.confirm='yes';b.textContent='Remove?';return;
    }
    if(action==='save'||b.dataset.assign||b.dataset.remove||b.dataset.count){
      if(action==='save')sig().save(Math.min(length,sig().read().last.length));
      else if(b.dataset.assign)sig().assign(+b.dataset.assign);
      else if(b.dataset.remove)sig().remove(+b.dataset.remove);
      else length=+b.dataset.count;
      combos();footer();return;
    }
    if(action==='spin')return window.GP?.spin();
    if(action==='slow')return b.setAttribute('aria-pressed',view.querySelector('.demo').classList.toggle('slow'));
    if(action==='drill'||action==='try'){
      const play=inPlay, id=skillId(), loop=action==='drill';
      close(false);
      if(loop && !play && window.School)return window.School.skill(event,id,selected);
      return play?shell().E().practise(id,loop):shell().practise(event,id,loop);
    }
    if(watching){window.GP?.stopLive();watching=false}
    if(action==='gallery'||action==='customize'){
      close();
      return window.Hub[action]();
    }
    if(action){tab=action;render();return}
    if(b.dataset.app){event=b.dataset.app;selected=null;render();return}
    if(b.dataset.move){
      selected=b.dataset.move;
      for(const el of view.querySelectorAll('[data-move]'))el.setAttribute('aria-pressed',String(el===b));
      footer();
    }
  }
  function render(){
    for(const b of view.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.action===tab));
    if(tab==='combos')combos();
    else if(tab==='stats'){
      root().innerHTML=`<h3>${esc(shell().S.name)}’s training</h3>
        <div class="ms-attributes">${Object.entries(stats).map(([k,[text,where]])=>{
          const pts=Math.min(500,Math.max(0,j().state.stats[k]||0));
          return `<div class="ms-stat">${art(k,40)}<div><b>${k}<span>${pts} / 500</span></b>
          <progress max="500" value="${pts}"></progress><small>${text}</small><small>Train on ${where}</small></div></div>`;
        }).join('')}</div><p>Boosts work in Easy and Normal outside competitions.</p>`;
    }else{
      const tree=paths[event], all=tree.flat();
      const won=all.filter(n=>rank(get(event,n))).length;
      const padMoves=event==='floor'&&sig()?sig().ids.map(id=>ids.floor[id]).filter(n=>n&&!all.includes(n)):[];
      const earned=Object.entries({...book(),...pending}).filter(([k])=>k.startsWith(event+'|')).map(([,v])=>v.name);
      const extra=[...new Set([...Object.values(ids[event]),...earned])].filter(n=>!all.includes(n)&&!padMoves.includes(n));
      const next=all.find(n=>!rank(get(event,n)));
      selected ||= next || all.find(n=>rank(get(event,n))<4) || all[0];
      const branch=(row,sideways=false)=>`<div class="ms-branch ${sideways?'ms-path':''}">${row.map(n=>node(n,next)).join('')}</div>`;
      const base=event==='floor'?tree.slice(0,4):tree;
      root().innerHTML=`<div class="ms-events" ${inPlay?'hidden':''}>${Object.keys(paths).map(k=>`<button data-app="${k}" aria-pressed="${event===k}">${shell().appSvg(k)}${gameLabel(k)}</button>`).join('')}</div>
      <div class="ms-goal">${art(won===all.length?'check':'bag',27)} <span>${won===all.length?'Training Bag earned!':'Bronze on each path move'}</span><b>${won} / ${all.length}</b></div>
      <div class="ms-track">${base.map(row=>branch(row)).join('')}</div>
      ${event==='floor'?'<h3>Backflips</h3>'+tree.slice(4).map(row=>branch(row,true)).join(''):''}
      ${padMoves.length?`<h3>More button moves</h3><div class="ms-extra">${padMoves.map(n=>node(n)).join('')}</div>`:''}
      ${extra.length?`<h3>More moves</h3><div class="ms-extra">${extra.map(n=>node(n)).join('')}</div>`:''}${rushLinks()}`;
    }
    root().scrollTop=0;
    footer();
  }
  function node(n,next){
    const item=get(event,n), t=rank(item);
    const status=t>=3?labels[t]+' · Mastered':t?labels[t]+' · '+item.clean+'/10':n===next?'Up next':'Try it';
    return `<button data-move="${esc(n)}" aria-pressed="${selected===n}" class="ms-node ms-tier${t}">
       <span>${art(t===4?'diamond':t?'medal':n===next?'play':'star',21)}</span>
       <div>${esc(n)}<small>${status}</small></div></button>`;
  }
  function footer(){
    const foot=view.querySelector('footer');
    if(tab==='stats'){
      foot.innerHTML=`<button data-action="customize">My look</button><button class="ms-primary" data-action="skills">${art('skills')} Pick a skill</button>`;
      return;
    }
    if(tab==='combos'){
      const enabled=window.GamePadUI?.prefs().mode==='buttons';
      foot.innerHTML=`<div class="ms-tip"><b>${enabled?'Combo shortcut':'Use Wheel on Floor'}</b><span>Replay for practice only.</span></div>
        <button class="ms-primary" data-action="floor">${!enabled?'Use the wheel':inPlay?'Back to play':'Floor Free Play'}</button>`;
      return;
    }
    const id=skillId(),command=sig()?.command(id),pinned=command&&sig().read().pin===id;
    const prefs=window.GamePadUI?.prefs();
    const gesture=prefs?.mode==='gestures' && event==='floor' && window.PadCoach?.gestureLabel(id);
    const pinLabel=pinned?(prefs?.mode!=='buttons'?'Pinned · Wheel only':prefs.hints?'Unpin':'Pinned · Tips off'):prefs?.mode==='gestures'?'Pin for wheel':'Pin';
    const input=command?`<button class="ms-pin" data-action="pin" aria-pressed="${pinned}" aria-label="${pinned?'Unpin':'Pin'} ${esc(selected)} · ${gesture||command.input}">
      ${inputBadge(id,gesture)}<small>${pinLabel}</small></button>`:'';
    const item=get(event,selected), t=rank(item);
    const tip=['Land it for Bronze',`${item?.clean||0} / 3 clean for Silver`,`${item?.clean||0} / 10 clean for Gold`,'Go clean in competition for Diamond','Diamond earned!'][t];
    foot.innerHTML=`<div aria-live="polite" class="ms-tip"><b>${esc(selected)}</b><span>${tip}</span></div>
    ${input}<button data-action="watch">${watching?'Back':'Watch'}</button>
    ${id?'<button data-action="drill" title="Repeat this move">Practise</button><button class="ms-primary" data-action="try">Try now</button>':'<small>Bonus move</small>'}`;
  }
  window.addEventListener?.('storage',e=>{
    if(!view || watching || !['gymui-journey','fs-rush-links','gymui-signatures'].includes(e.key))return;
    const y=root().scrollTop;
    render();
    root().scrollTop=y;
  });
  function lessons(app){
    return library[app].flatMap((row,level)=>Object.entries(row).map(([id,title])=>({
      id,title,level:levels[level],tier:labels[rank(get(app,title))]
    })));
  }
  window.Mastery={levels,open,close,record,rush,tryMove,guideId,lessons};
})();
