// The path highlights related moves. Any successful move earns credit, in any order.
(() => {
  const paths = {
    floor: [
      ['Forward roll'], ['Handstand', 'Cartwheel'], ['Round-off'], ['Back flick'],
      ['Back tuck'], ['Back pike', 'Back layout'], ['Full twist'], ['Double twist']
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
  const canonical = {
    floor: {
      'back handspring':'Back flick', 'back flip':'Back tuck', 'back full':'Full twist',
      'back double full':'Double twist', 'double full':'Double twist', 'roundoff':'Round-off',
      'back flick jump':'Back flick'
    },
    pommel: {'circles':'Double leg circle','double leg circles':'Double leg circle','flairs':'Flair','scissor forward':'Scissors'},
    rings: {'muscle up to support':'Kip to support','pike inverted':'Pike inverted hang'},
    pbars: {'jump off':'Dismount','side dismount':'Dismount'},
    highbar: {
      'full twist flyaway':'Full twisting flyaway', 'full twist dismount':'Full twisting flyaway',
      'double back':'Double back tuck flyaway', 'double back dismount':'Double back tuck flyaway'
    }
  };
  const ids = {
    floor:{backHandspring:'Back flick', backFull:'Full twist', backDoubleFull:'Double twist', backLayout:'Back layout', backTuck:'Back tuck', backPike:'Back pike'},
    pommel:{mrCircles:'Double leg circle', phCircles:'Double leg circle',phCircles5:'Double leg circle',phScissors2:'Scissors',phScissors4:'Scissors',mrFlairs3:'Flair',phFlairs3:'Flair',phFlairs5:'Flair'},
    pbars:{pbDismount:'Dismount',pbHandstand:'Swing to handstand',pbBackSalto:'Back salto dismount'},
    rings:{rgSupport:'Kip to support',rgPikeInverted:'Pike inverted hang'},
    vault:{vaultHandspring:'Handspring',vaultHalf:'Handspring half turn',vaultFull:'Handspring full'},
    highbar:{hbKipCast:'Kip to support'}
  };
  const norm = s => s.toLowerCase().replace(/\([^)]*\)/g,'').replace(/[-, ]+/g,' ').trim();
  function moveName(app,move) {
    const label=String(move.name||'').trim();
    const n=norm(label);
    if (!n || ['drop off','no score','salute','finish','swing','swings'].includes(n)) return '';
    const byName=paths[app].flat().find(s=>norm(s)===n);
    if (byName) return byName;
    const alias=canonical[app]?.[n];
    if(typeof alias==='string')return alias;
    // A downgraded dismount carries the original id. Prefer its scored name.
    const byId=ids[app]?.[move.id];
    return typeof byId==='string'?byId:label;
  }
  const key = (app,name) => app+'|'+norm(name);
  const book = () => j().state.mastery ||= {};
  const get = (app,name) => book()[key(app,name)];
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
    if(!book()[reward] && paths[app].flat().every(name=>rank(get(app,name))>0)){
      book()[reward]=true;
      j().state.bags.push('training');
      return shell().APP[app].n+' path complete!';
    }
    return msg;
  }

  let view, tab, event='floor', selected, opener;
  const root=()=>view.querySelector('.ms-body');
  const gameLabel=app=>shell().APP[app].n;
  function close(){
    if(!view)return;
    view.close();
    view.remove();
    view=null;
    opener?.focus?.({preventScroll:true});
  }
  function open(page='skills'){
    if(view)close();
    opener=document.activeElement;
    tab=page==='stats'?'stats':'skills';
    event=Object.hasOwn(paths,shell().S.app)?shell().S.app:'floor';
    selected=null;
    view=document.createElement('dialog');
    view.id='mastery';
    view.setAttribute('aria-label','My gymnast');
    view.innerHTML=`<div class="ms-shell">
      <header><button data-action="close" aria-label="Back">${art('back',26)}</button>
      <h2>My gymnast</h2><strong>Lv. ${j().level()}</strong></header>
      <nav><button data-action="stats">Abilities</button><button data-action="skills">Skill paths</button><button data-action="customize">My look</button></nav>
      <div class="ms-body"></div><footer></footer></div>`;
    document.body.append(view);
    view.oncancel=e=>{e.preventDefault();close()};
    view.onclick=click;
    view.showModal();
    render();
  }
  function click(e){
    const b=e.target.closest('button');
    if(!b)return;
    const action=b.dataset.action;
    if(action==='close')return close();
    if(action==='gallery'||action==='customize'||action==='train'){
      close();
      if(action==='train')return window.Hub.train(event);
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
    if(tab==='stats'){
      root().innerHTML=`<h3>${esc(shell().S.name)}’s training</h3>
        <div class="ms-attributes">${Object.entries(stats).map(([k,[text,where]])=>{
          const pts=Math.min(500,Math.max(0,j().state.stats[k]||0));
          return `<div class="ms-stat">${art(k,40)}<div><b>${k}<span>${pts} / 500</span></b>
          <progress max="500" value="${pts}"></progress><small>${text}</small><small>Train on ${where}</small></div></div>`;
        }).join('')}</div><p>Boosts work in Easy and Normal outside competitions.</p>`;
    }else{
      const tree=paths[event], all=tree.flat();
      const won=all.filter(n=>rank(get(event,n))).length;
      const extra=Object.entries(book()).filter(([k])=>k.startsWith(event+'|')).map(([,v])=>v.name).filter(n=>!all.includes(n));
      const next=all.find(n=>!rank(get(event,n)));
      selected ||= next || all.find(n=>rank(get(event,n))<4) || all[0];
      root().innerHTML=`<div class="ms-events">${Object.keys(paths).map(k=>`<button data-app="${k}" aria-pressed="${event===k}">${shell().appSvg(k)}${gameLabel(k)}</button>`).join('')}</div>
      <div class="ms-goal">${art(won===all.length?'check':'bag',27)} <span>${won===all.length?'Training Bag earned!':'Bronze on each path move'}</span><b>${won} / ${all.length}</b></div>
      <div class="ms-track">${tree.map(row=>`<div class="ms-branch">${row.map(n=>node(n,next)).join('')}</div>`).join('')}</div>
      ${extra.length?`<h3>More moves</h3><div class="ms-extra">${extra.map(n=>node(n)).join('')}</div>`:''}`;
    }
    root().scrollTop=0;
    footer();
  }
  function node(n,next){
    const t=rank(get(event,n));
    return `<button data-move="${esc(n)}" aria-pressed="${selected===n}" class="ms-node ms-tier${t}">
       <span>${art(t===4?'diamond':t?'medal':n===next?'play':'star',21)}</span>
       <div>${esc(n)}<small>${t?labels[t]:n===next?'Up next':'Try it'}</small></div></button>`;
  }
  function footer(){
    const foot=view.querySelector('footer');
    if(tab==='stats'){
      foot.innerHTML=`<button class="ms-primary" data-action="skills">${art('skills')} Pick a skill</button>`;
      return;
    }
    const item=get(event,selected), t=rank(item);
    const tip=['Land it for Bronze',`${item?.clean||0} / 3 clean for Silver`,`${item?.clean||0} / 10 clean for Gold`,'Go clean in competition for Diamond','Diamond earned!'][t];
    foot.innerHTML=`<div aria-live="polite" class="ms-tip"><b>${esc(selected)}</b><span>${tip}</span></div>
    <button data-action="gallery">Guide</button><button class="ms-primary" data-action="train">Train ${gameLabel(event)}</button>`;
  }
  window.Mastery={open,close,record};
})();
