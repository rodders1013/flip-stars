// Club purchases decorate the gym or offer lessons. Competition physics never change.
(() => {
  const colours = [
    ['Ocean','#1676d9','#29e2d7'],['Sunrise','#e74745','#ffc03c'],
    ['Plum','#743dd6','#ff70be'],['Forest','#087b70','#8de152']
  ];
  const lines = [
    ['Sky parade',['starJump','splitJump','tuckJump']],
    ['Meteor',['roundoff','backTuck','backPike']],
    ['Firefly',['straddleJump','frontHandspring','frontTuck']]
  ];
  const circuit = [
    ['rings','rgSupport','Muscle-up'],['pbars','pbLsit','L-sit'],
    ['highbar','hbGiant','Giant'],['pommel','mrCircles','Circles'],
    ['vault','vaultHandspring','Handspring'],['floor','handstand','Handstand']
  ];
  const projects = [
    ['flags','star','Club colours',35,'Pick a team colour for the stage and pennants.'],
    ['pit','spin','Tumble lab',125,'Build a foam lane. Learn three special combos.'],
    ['shelf','trophy','Gold cabinet',240,'Give your wins a gold frame and a medal rail.'],
    ['rig','strength','Training circuit',420,'Fit a rings rig. Take on all six events.'],
    ['lights','fire','Show lights',700,'Light up the stage in your club colours.'],
    ['seats','friends','Fan stand',950,'Add supporters to your home crowd.']
  ];
  const data=()=>Journey.state.club || {};
  const max=k=>k==='seats'?12:1;
  const count=(k,d=data())=>Number.isInteger(d[k])?Math.max(0,Math.min(max(k),d[k])):0;
  const built=()=>projects.reduce((n,[k])=>n+count(k),0);
  const lessonDone=key=>window.__shell.store.get('lessons',[]).includes(key);
  const movesDone=()=>lines.map((_,i)=>lessonDone('floor/combo/club-'+i));
  const eventsDone=()=>circuit.map(([app,id])=>lessonDone(app+'/skill/'+id));
  const palette=d=>Number.isInteger(d.colour)&&colours[d.colour] || colours[0];
  function plan(key){
    const [id,art,name,base,tip]=projects.find(p=>p[0]===key);
    const rank=count(key), price=base+rank*260;
    const done=rank===max(key);
    const info=id==='seats'? (done?'Full house!':rank?'Grow your crowd to '+(rank+1)*100+' fans.':tip) :tip;
    return {id,art,name,price,rank,done,info};
  }
  function trophies(){
    const cups=[];
    if(count('pit')&&movesDone().every(Boolean))cups.push('Tumble champion');
    if(count('rig')&&eventsDone().every(Boolean))cups.push('All six events');
    if(count('seats')===max('seats'))cups.push('Full house');
    return cups;
  }
  function honours(){
    const career=window.__shell.store.get('career',null);
    const medals=career?.medals || {};
    const cups=Object.values(Journey.state.weeks||{}).filter(w=>w?.won).length;
    const rush=Object.values(window.__shell.store.get('rush-tour',{})?.quests||{}).filter(n=>n===2).length;
    const events=[...trophies(),...(window.Worlds?.trophies?.()||[]),...(window.Legacy?.trophies?.()||[]).filter(name=>!name.startsWith('Weekly cup'))];
    return {medals,cups,rush,events,total:cups+rush+events.length};
  }
  function suggest(){
    const target=projects.find(([id])=>data().target===id&&!plan(id).done)
      || projects.find(([id])=>!plan(id).done&&Journey.state.coins>=plan(id).price);
    if(!target)return;
    const {name,price,id}=plan(target[0]), left=price-Journey.state.coins;
    return {art:'gym',title:left>0?'Save for '+name:'Build '+name,tip:left>0?left+' coins to go':price+' coins · My gym',run:()=>open(id)};
  }

  function open(initial){
    if(document.getElementById('clubShop'))return;
    Journey.sync();
    const el=document.createElement('dialog');
    el.id='clubShop';
    el.setAttribute('aria-labelledby','clubTitle');
    const icon=window.icon, esc=window.__shell.esc;
    const btn=(id,text,cls='')=>'<button class="'+cls+'" type="button" data-club="'+id+'">'+text+'</button>';
    const coin=n=>icon('coin',22)+n.toLocaleString();
    const start=projects.some(([id])=>id===initial)?initial:data().target;
    let selected=projects.some(([id])=>id===start)?start:projects.find(([id])=>!plan(id).done)?.[0] || 'flags';
    let tab='build', notice='';
    function cabinet(){
      const {medals,cups,rush,events}=honours();
      const crests=window.Rivals?.trophies?.();
      const tile=(art,name,n='')=>'<div>'+icon(art,30)+'<span>'+esc(name)+'</span><b>'+n+'</b></div>';
      return '<section class="clubPrizes"><h3>My medals</h3><div class="clubPodium">'+
        ['Gold','Silver','Bronze'].map((s,i)=>'<span><i></i>'+s+' '+(Number(medals['gsb'[i]])||0)+'</span>').join('')+'</div>'+
        tile('trophy','Weekly cups',cups)+tile('endless','Rush cups',rush)+
        events.map(n=>tile('medal',n)).join('')+
        (crests?'<div class="clubCrests">'+crests+'</div>':'')+
        (window.Rivals?.open?btn('rivals','Meet rivals','clubGo'):'')+
        (window.Legacy?.open?btn('legacy','Hall of Legends','clubGo'):'')+
        (!events.length?'<p>Win a weekly cup or complete a club circuit to fill your cabinet.</p>':'')+'</section>';
    }
    function detail(p){
      if(!p.done){
        if(p.id==='seats'&&notice)return btn('select:seats','See next stand','clubGo');
        const left=p.price-Journey.state.coins;
        if(left<=0)return btn('buy:'+p.id+':'+p.rank,'Build '+coin(p.price),'clubGo');
        return btn('pin',data().target===p.id?'Pinned · '+left+' coins left':'Save for this · '+left+' more','clubSave')+
          (data().target===p.id?btn('earn','Play for coins','clubGo'):'');
      }
      if(p.id==='flags')return '<div class="clubSwatches">'+colours.map(([name,a,b],i)=>
        '<button data-club="paint:'+i+'" style="--a:'+a+';--b:'+b+'" aria-pressed="'+(palette(data())===colours[i])+'"><i></i>'+name+'</button>').join('')+'</div>';
      if(p.id==='shelf')return btn('cabinet','View trophies','clubGo');
      if(p.id==='pit'||p.id==='rig'){
        const pit=p.id==='pit', progress=pit?movesDone():eventsDone();
        const list=pit?lines.map(([name])=>name):circuit.map(([app,,name])=>window.__shell.APP[app].n+' · '+name);
        return '<div class="clubLessons">'+list.map((name,i)=>btn('lesson:'+i,icon(progress[i]?'check':'play',24)+name)).join('')+'</div>';
      }
      return '<p>'+icon('check',24)+' Built</p>';
    }
    function render(){
      const p=plan(selected);
      const preview={...data(),[p.id]:p.done||notice?p.rank:p.rank+1};
      const menu=projects.map(([id])=>{
        const item=plan(id);
        return '<button data-club="select:'+id+'" aria-pressed="'+(id===selected)+'">'+icon(item.art,29)+'<span>'+item.name+
          (item.rank&&id==='seats'?' · '+100*item.rank:'')+'</span><b>'+(data().target===id?'Saved':item.done?icon('check',24):coin(item.price))+'</b></button>';
      }).join('');
      el.innerHTML='<header><button data-club="exit" aria-label="Back">'+icon('back',24)+'</button><h2 id="clubTitle">My gym</h2><strong>'+coin(Journey.state.coins)+'</strong></header>'+
        '<nav>'+btn('build','Build',tab==='build'?'chosen':'')+btn('cabinet','Trophies',tab==='cabinet'?'chosen':'')+btn('levels','Levels')+btn('venues','Venues')+'</nav>'+
        (tab==='cabinet'?cabinet():'<main><section class="clubFocus"><div class="clubArt">'+Gym.scene(undefined,true,preview)+
        '<b>'+(p.done||notice?'My gym':'Preview')+'</b></div><h3>'+p.name+'</h3><p role="status">'+(notice||p.info)+'</p>'+
        detail(p)+'</section><section class="clubList">'+menu+'</section></main>');
      el.scrollTop=0;
    }
    function save(next,cost=0){
      const d=Journey.state, old=d.club;
      d.club=next;d.coins-=cost;
      Journey.save();
      let ok=false;
      try{ok=localStorage.getItem('gymui-journey')===JSON.stringify(d)}catch{}
      if(!ok){
        d.coins+=cost;d.club=old;
        window.Hub?.refresh();
        notice='Could not save. Your coins are safe.';
      }
      return ok;
    }
    el.onclick=e=>{
      if(e.target===el){el.close();return}
      const btn=e.target.closest('[data-club]');
      if(!btn)return;
      const [action,key,rank]=btn.dataset.club.split(':');
      Journey.sync();
      notice='';
      const p=plan(selected), next={...data()};
      if(action==='exit')return el.close();
      if(action==='levels'){el.close();return Gym.levels()}
      if(action==='venues'){el.close();return ClubPath.venues()}
      if(action==='legacy'){el.close();return Legacy.open()}
      if(action==='rivals'){el.close();return Rivals.open()}
      if(action==='earn'){el.close();return Hub.train(Journey.calendar().featured)}
      if(action==='build'||action==='cabinet')tab=action;
      if(action==='select')selected=key;
      if(action==='pin'){
        if(next.target===selected)delete next.target;
        else next.target=selected;
        save(next);
      }
      if(action==='paint'&&p.id==='flags'&&p.done&&colours[+key]){
        next.colour=+key;save(next);
      }
      if(action==='buy'&&!p.done&&p.id===key&&p.rank===+rank&&Journey.state.coins>=p.price){
        next[key]=p.rank+1;
        if(next.target===key)delete next.target;
        if(save(next,p.price)){
          window.GymSound?.play('medal.fanfare');
          notice='Built! '+(key==='seats'?100*next[key]+' fans in the stands.':p.info);
        }
      }
      if(action==='lesson'&&p.done){
        const i=Number(key);
        if(p.id==='pit'){
          const [title,moves]=lines[i];
          const steps=moves.map(id=>{const {button:pad,dir}=Signatures.command(id);return {id,pad,dir}});
          el.close();return Hub.lesson('floor',{kind:'combo',id:'club-'+i,title,steps});
        }
        if(p.id==='rig'){
          const [app,id,title]=circuit[i];
          el.close();return Hub.lesson(app,{kind:'skill',id,title});
        }
      }
      render();
    };
    function sync(e){
      if(e.key===null||e.key==='gymui-journey'){Journey.sync();notice='';render()}
    }
    window.addEventListener('storage',sync);
    el.onclose=()=>{window.removeEventListener('storage',sync);el.remove()};
    document.body.append(el);
    render();el.showModal();
  }
  window.Club={open,suggest,trophies,honours,built,palette};
})();
