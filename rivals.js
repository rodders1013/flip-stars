// A duel plays a single Career routine. The ladder and its seeded field stay intact.
(() => {
  const sh=window.__shell, {APP,S,esc}=sh;
  const cast=Career.STAGES;
  const voices=[
    ['My best pass ends in a tuck. Can you stick yours?','Red comet'],
    ['Watch the board. I save my power for the block.','Sky racer'],
    ['A still hold wins this one.','Royal lock'],
    ['Keep the circles coming. I never slow down.','Jade orbit'],
    ['Twist with me, then land on the line.','Ruby flare'],
    ['My arms stay straight all the way up.','Indigo rise'],
    ['I fly high. Can you time the release?','Ocean flight'],
    ['One smooth circle after another. Your turn.','Fire wheel'],
    ['One vault. Make every step count.','Green flash'],
    ['Remember our first meet? One last pass.','Gold comet']
  ];
  const shorts=['#172d64','#101d51','#29144f','#12454a','#40142b','#17184f','#14316c','#421235','#082e32','#37226c'];
  const state=()=>Journey.state.rivals||{};
  const profile=id=>state().duels?.[id]||{};
  const bestStage=()=>Math.min(cast.length,Career.cleared()+1);
  const reached=id=>id<=bestStage()||profile(id).wins>0;
  const dialog=document.createElement('dialog');
  dialog.id='duel';
  dialog.setAttribute('aria-labelledby','duelName');
  document.body.append(dialog);
  let live,selected;
  // The final Max rematch deliberately has a new crest and a senior target.
  function crest(s,size=46){
    return '<svg role="img" aria-label="'+voices[s.id-1][1]+'" width="'+size+'" height="'+size+'" viewBox="0 0 64 72">'+
      '<path d="M3 10L32 2 61 10V37Q60 57 32 70 4 57 3 37Z" fill="'+shorts[s.id-1]+'" stroke="#ffdb63" stroke-width="3"/>'+
      '<path d="M8 14L32 8 56 14V35L8 25Z" fill="'+s.kit+'"/>'+
      '<path d="M32 11 38 24 53 26 42 36 45 51 32 44 19 51 22 36 11 26 26 24Z" fill="#fff4b5"/>'+
      '<text x="32" y="39" font-weight="900" font-size="18" text-anchor="middle" fill="#14245a">'+s.rival[0]+'</text></svg>';
  }
  function trophies(){return cast.filter(s=>profile(s.id).wins).map(s=>crest(s,48)).join('')}
  function setup(s){
    const stage=Career.SEASONS.flatMap(sd=>sd.comps.map(()=>sd))[s.start];
    const difficulty=S.difficulty||'easy',mode=difficulty==='expert'?'realistic':'arcade';
    const p=profile(s.id),tier=Math.min(3,p.wins||0);
    const par=Career._par(mode,stage.age,s.skill),base=Career._low(mode,stage.age,s.skill);
    const factor=Math.min(.965,.48+.04*(s.id-1)+tier*.08+(difficulty==='easy'?-.08:difficulty==='expert'?.03:0));
    const target=Math.round((base+(par-base)*factor)*100)/100;
    return {s,app:s.skill,difficulty,mode,stage,target};
  }
  const fmt=v=>Number(v).toFixed(2);
  const tally=(n,word)=>Number(n)+' '+word+(n===1?'':word==='loss'?'es':'s');
  function open(id=bestStage(),result=null){
    Journey.sync();
    const s=cast.find(s=>s.id===id)||cast[bestStage()-1];
    selected=s;
    const p=profile(s.id),{target,stage}=setup(s);
    const unlocked=reached(s.id),owned=!!p.wins;
    const [line,title]=voices[s.id-1];
    const last=p.recent?.at(-1);
    const worn=S.top===s.kit && S.pants===shorts[s.id-1];
    const summary=result ? result.win ? (result.first?'Crest won!':'You won!') : result.tie?'Draw!':s.rival+' wins' : s.rival;
    const meet=Career.state?.log.filter(m=>m.opponent===s.rival).at(-1);
    const memory=meet && Number.isFinite(meet.gap) && meet.gap!==0 ?
      (meet.gap>0?'You beat me by ':'I beat you by ')+fmt(Math.abs(meet.gap))+'. Let’s try one event.' : line;
    const quote=result ? result.win ? (result.first?'You earned my colours. Wear them with pride!':'You got me again. Best of three?') :
      result.tie?'Level scores. Win the next one!':'Try again. Beat my '+fmt(result.target)+' on '+APP[s.skill].n+'.' :
      last?.win ? 'Can you beat me again?' : last && !last.tie ? 'You were '+fmt(last.target-last.mine)+' behind. Another round?' : last ? 'Can we break the tie?' : memory;
    const strip=cast.map(t=>'<button data-scout="'+t.id+'" aria-label="'+t.rival+' stage '+t.id+'" aria-pressed="'+(s===t)+'">'+
      Career.portrait(t)+(profile(t.id).wins?icon('medal',20):!reached(t.id)?icon('lock',20):'')+'</button>').join('');
    const history=(p.recent||[]).slice().reverse().map(x=>
      '<span class="dvPast">'+(x.win?'Won':x.tie?'Drew':'Lost')+' · '+fmt(x.mine)+' / '+fmt(x.target)+'</span>').join('');
    dialog.innerHTML='<div class="dvShell"><header><button data-exit aria-label="Back">'+icon('back',23)+'</button>'+
      '<b>Rivals</b><span>'+cast.filter(t=>profile(t.id).wins).length+' / 10 crests</span></header>'+
      '<nav aria-label="Choose a rival">'+strip+'</nav>'+
      '<section><article><div class="dvHero">'+Career.portrait(s)+'<div><small>Stage '+s.id+' · '+stage.n+'</small>'+
      '<h2 id="duelName">'+summary+'</h2><strong>'+APP[s.skill].n+' · '+Career.styles[s.id-1]+'</strong></div></div>'+
      '<p>'+s.rival+' &nbsp; “'+quote+'”</p>'+
      (result?'<div class="dvScore">You '+fmt(result.mine)+' &nbsp; / &nbsp; '+s.rival+' '+fmt(result.target)+(result.pay?'<small>+'+result.pay.xp+' XP · +'+result.pay.coins+' coins</small>':'')+'</div>':'')+
      '<div class="dvKit">'+crest(s)+'<div><b>'+title+'</b><small>'+(owned?'Crest and colours won':'Win the crest and colours')+'</small></div>'+
      (owned?'<button data-wear '+(worn?'disabled':'')+'>'+(worn?'Wearing':'Wear')+'</button>':'')+'</div></article>'+
      '<aside><h3>Meet record</h3><div>'+esc(Career.recordVs(s.rival))+'</div><h3>Head to head</h3>'+
      (last?'<b>'+tally(p.wins,'win')+' · '+tally(p.losses,'loss')+(p.ties?' · '+tally(p.ties,'draw'):'')+'</b>'+history:'One event. Beat '+s.rival+' without changing your meet.')+
      '</aside></section>'+
      '<footer><button data-duel '+(!unlocked?'disabled':'')+'>'+icon(unlocked?'play':'lock',26)+
      (!unlocked?'Reach Stage '+s.id:(last?'Rematch':'Take on '+s.rival)+' · Beat '+fmt(target))+'</button></footer></div>';
    if(!dialog.open)dialog.showModal();
    const btn=dialog.querySelector('[aria-pressed="true"]');
    btn.focus({preventScroll:true});
    btn.parentElement.scrollLeft=btn.offsetLeft-(btn.parentElement.clientWidth-btn.offsetWidth)/2;
  }
  dialog.onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    Journey.sync();
    if(btn.hasAttribute('data-exit'))return dialog.close();
    if(btn.dataset.scout)return open(+btn.dataset.scout);
    if(btn.hasAttribute('data-wear')&&profile(selected.id).wins){
      S.top=selected.kit;S.pants=shorts[selected.id-1];sh.saveS();open(selected.id);
      if(document.querySelector('#home.on'))sh.drawHome();
      return;
    }
    if(!btn.hasAttribute('data-duel')||!reached(selected.id)||live)return;
    dialog.close();
    live=setup(selected);
    const {s,app,stage,difficulty,mode,target}=live;
    sh.setRoute('career');
    sh.setRun({app,mode,difficulty,age:stage.age,appLevel:stage.kit,career:true,airProgress:s.start/24,
      banner:s.rival+' · Beat '+fmt(target)});
    sh.startGame();
  };
  function record(m,options){
    if(!live||live.result||!options?.competition||options.weekly||m.training||m.free||m.invalid||
      !Number.isFinite(m.final)||m.final<=0||live.app!==(m.apparatus==='hbar'?'highbar':m.apparatus))return;
    const {s,target}=live;
    const data=Journey.state.rivals||={};
    const p=(data.duels||={})[s.id]||={wins:0,losses:0,ties:0,recent:[]};
    const mine=Math.round(m.final*100)/100;
    const result=live.result={mine,target,win:mine>target,tie:mine===target,first:!p.wins};
    p[result.win?'wins':result.tie?'ties':'losses']++;
    p.recent.push(result);
    if(p.recent.length>3)p.recent.shift();
    data.last=s.id;
  }
  function finish(m){
    if(!live)return false;
    const {s,result}=live;live=null;
    sh.setRun(null);sh.setHist(['home']);sh.show('career',false);
    open(s.id,result && {...result,pay:m?.reward});
    if(m&&!result)dialog.querySelector('p').textContent='No score. Finish the routine to challenge '+s.rival+'.';
    return true;
  }
  function suggest(){
    const s=cast[state().last-1],last=s&&profile(s.id).recent?.at(-1);
    if(!s||!last||last.win||Career.active()||!reached(s.id))return;
    return {art:'medal',title:'Rematch '+s.rival,tip:APP[s.skill].n+' · Beat '+fmt(setup(s).target),run:()=>open(s.id)};
  }
  window.Rivals={open,suggest,record,finish,trophies,active:()=>!!live};
})();
