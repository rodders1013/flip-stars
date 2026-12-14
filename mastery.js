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
  // The same IDs launch the physics moves in Free Play and score Flip Rush tricks.
  const ids = {
    floor:{
      jump:'Straight jump',starJump:'Star jump',forwardRoll:'Forward roll', handstand:'Handstand', cartwheel:'Cartwheel', roundoff:'Round-off',
      backHandspring:'Back flick', backFull:'Full twist', backDoubleFull:'Double twist', backLayout:'Back layout',
      backTuck:'Back tuck', backPike:'Back pike', doublePike:'Double pike', doubleBack:'Double back', tripleBack:'Triple back',
      frontTuck:'Front tuck',frontPike:'Front pike',frontLayout:'Front layout',frontFull:'Front full',frontDoubleFull:'Front double full',
      doubleFront:'Double front',frontHandspring:'Front handspring',tuckJump:'Tuck jump',straddleJump:'Straddle jump',
      splitJump:'Split leap',pikeJump:'Pike jump',wolfJump:'Wolf jump',sissone:'Sissone',ringJump:'Ring jump',
      tuckJumpFull:'Tuck jump full turn',jumpDoubleTurn:'Double turn jump'
    },
    pommel:{mrCircles:'Double leg circle',phCircles:'Double leg circle',phCircles5:'Double leg circle',phScissors2:'Scissors',phScissors:'Scissors',phScissors4:'Scissors',mrFlairs3:'Flair',phFlairs3:'Flair',phFlairs5:'Flair'},
    pbars:{pbSwing:'Parallel bar swing',pbLsit:'L-sit',pbDismount:'Dismount',pbHandstand:'Swing to handstand',pbBackSalto:'Back salto dismount',pbBackPike:'Back pike dismount',pbBackLayout:'Back layout dismount'},
    rings:{rgCross:'Iron cross',rgSwing:'Big swing',rgSupport:'Kip to support',rgPikeInverted:'Pike inverted hang',rgFlyaway:'Flyaway tuck',rgFlyawayLayout:'Flyaway layout',rgFlyawayPike:'Flyaway pike',rgLsit:'L-sit',rgInverted:'Inverted hang',rgDoubleBack:'Double back dismount'},
    vault:{vaultHandspring:'Handspring',vaultHalf:'Handspring half turn',vaultFull:'Handspring full',vaultTsuk:'Tsukahara tucked',vaultTsukPike:'Tsukahara piked',vaultYurchenkoTuck:'Yurchenko tucked',vaultYurchenkoPike:'Yurchenko piked',vaultFrontTuck:'Front tuck vault',vaultFrontLayout:'Layout vault',vaultFrontTuckFull:'Tuck full vault',vaultRoche:'Double front vault'},
    highbar:{hbSwing:'High bar swing',hbTkatchev:'Tkatchev',hbKipCast:'Kip to support',hbFlyaway:'Flyaway tuck',hbFlyawayLayout:'Flyaway layout',hbFlyawayPike:'Flyaway pike',hbFullTwist:'Full twisting flyaway',hbDoubleBack:'Double back tuck flyaway',hbGiant:'Giant swing'}
  };
  const rushOnly={
    pommel:{mrPass:'Pommel pass',phPass:'Flank off'},
    pbars:{pbRunOff:'Run off'},vault:{vaultPike:'Piked handspring'},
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
  function moveName(app,move) {
    const label=String(move.name||'').trim();
    const n=norm(label);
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
  function tryMove(app,label){
    const id=skillId(app,moveName(app,{name:label}));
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
  function inputBadge(id){
    const c=sig()?.command(id);
    if(!c)return '';
    const dir=c.dir==='left'?'back':c.dir==='right'?'next':c.dir;
    return `<span class="ms-command">${dir?art(dir,23)+c.input.split(' + ')[0]+' + ':''}${c.key}</span>`;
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
      <p>Land 2–5 moves in a row with the floor buttons. Save your favourites here.</p>
      ${recent}${rows}</div>`;
  }
  function watch(){
    if(watching){window.GP?.stopLive();watching=false;render();root().scrollTop=scroll;return}
    scroll=root().scrollTop;
    watching=true;
    root().innerHTML='<div class="ms-watch"><div class="demo"></div><button data-action="slow" aria-pressed="false">Slow motion</button><button data-action="spin">Turn around</button></div>';
    const demo=view.querySelector('.demo');
    if(window.GP)GP.live(demo,shell().S,{look:'arena',anim:'skill',skill:{name:selected,app:event},restart:true});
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
      const extra=Object.entries({...book(),...pending}).filter(([k])=>k.startsWith(event+'|')).map(([,v])=>v.name).filter(n=>!all.includes(n)&&!padMoves.includes(n));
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
        <button class="ms-primary" data-action="floor">${!enabled?'Play with buttons':inPlay?'Back to play':'Floor Free Play'}</button>`;
      return;
    }
    const id=skillId(),command=sig()?.command(id),pinned=command&&sig().read().pin===id;
    const prefs=window.GamePadUI?.prefs();
    const pinLabel=pinned?(prefs?.mode!=='buttons'?'Pinned · Wheel only':prefs.hints?'Unpin':'Pinned · Tips off'):'Pin';
    const input=command?`<button class="ms-pin" data-action="pin" aria-pressed="${pinned}" aria-label="${pinned?'Unpin':'Pin'} ${esc(selected)} · ${command.input}">
      ${inputBadge(id)}<small>${pinLabel}</small></button>`:'';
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
    const moves=paths[app].flat();
    if(app==='floor')moves.unshift('Straight jump','Star jump','Split leap','Front tuck');
    return moves.map(title=>({id:skillId(app,title),title,tier:labels[rank(get(app,title))]}));
  }
  window.Mastery={open,close,record,rush,tryMove,lessons};
})();
