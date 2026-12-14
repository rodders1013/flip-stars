// Free gear book. All prices use coins earned in this save. No paid rolls or timers.
(() => {
  'use strict';
  const tiers = ['training','silver','gold','champion','legendary'];
  const rarity = ['Common','Uncommon','Rare','Epic','Legendary','Seasonal','Career'];
  const price = [100,250,480,800,1400];
  const colours = ['#4383f7','#00b790','#b348ef','#ff4861','#ffb117','#54f1e1','#ff8041','#e93ca3','#7793ff'];
  const slots = {
    top:['Leotards','Blue streak','Jade ace','Violet flash','Solar flare','Victory gold'],
    pants:['Bottoms','Seabreeze','Iris','Sprint red','Amber spark','Glacier'],
    wrist:['Wristbands','Orchid','Cherry pop','Sunstreak','Polar ice','Supernova'],
    guards:['Hand guards','Scarlet','Honeycomb','Lagoon','Comet','Dragon grip'],
    hair:['Hair styles','Golden buzz','Mint curls','Copper crop','Candy spikes','Skywave'],
    shoes:['Trainers','Sea spray','Blaze','Rose rush','Orbit','Fast lane'],
    chalk:['Chalk bags','Tangerine','Bubblegum','Moon dust','Cobalt','Emerald'],
    bag:['Gym bags','Watermelon','Periwinkle','Captain','Rainforest','Amethyst'],
    backdrop:['Backdrops','Twilight','Horizon','Treetops','Dreamscape','Sunset'],
    landing:['Landings','Blue burst','Mint sparks','Purple pop','Red rocket','Gold rush'],
    celebrate:['Celebrations','Jade shower','Cosmic spin','Fireworks','Crown toss','Ice storm']
  };
  const descriptions = {
    top:'A fresh colour for your leotard.',pants:'Wear as shorts or longs, depending on the event.',
    hair:'A new cut and colour.',wrist:'Matching bands for both wrists.',guards:'A new colour for your grips.',
    shoes:'Wear these colours on the mat.',bag:'Show off your bag in your home gym.',
    chalk:'Keep your chalk in your home gym.',backdrop:'Give your home gym a new look.',
    landing:'Light up your landings.',celebrate:'Celebrate at the end of a routine.'
  };
  const styles=['buzz','curly','short','spiky','curly'];
  const catalogue = {};
  Object.entries(slots).forEach(([slot, names],s)=>names.slice(1).forEach((name,r)=>{
    const id=slot+'-'+r;
    catalogue[id]={id,slot,name,rarity:r,color:colours[(s+r)%colours.length],style:styles[r]};
  }));
  // Append the new category after generating legacy colours, which depend on slot order.
  slots.team=['Team kits'];
  descriptions.team='Wear matching national colours on every event.';
  [
    ['gb','Great Britain','#ce163f','#152458'],['br','Brazil','#ffdf26','#008849'],
    ['jp','Japan','#fffdf8','#b9083b'],['us','USA','#152f6d','#da2343'],
    ['au','Australia','#108357','#ffcd1d'],['fr','France','#205ac9','#ffffff'],
    ['de','Germany','#23232a','#d61b26'],['it','Italy','#1172d9','#172c64'],
    ['ca','Canada','#e41d31','#ffffff'],['in','India','#ff8421','#118348'],
    ['cn','China','#e32728','#fcd340'],['za','South Africa','#00764d','#ffc953']
  ].forEach(([code,name,color,pants])=>{
    const id='team-'+code;
    catalogue[id]={id,slot:'team',name,color,pants,rarity:1};
  });
  const seasons = ['Frostbite','Blossom','Mango','Maple'].map((name,i)=>{
    const id='season-'+i;
    catalogue[id]={id,slot:'top',name,rarity:5,color:['#72dbfd','#f189bf','#ffce46','#b84814'][i]};
    return id;
  });
  // Career kit stays out of paid-with-coins and random bag pools.
  const prizes=[
    ['wrist','Club stripes','#0adddd'],
    ['shoes','Club sprint','#079ca9'],
    ['bag','Club duffel','#0cbfc2'],
    ['guards','Team grips','#6651f1'],
    ['pants','Team midnight','#211c61'],
    ['top','Team violet','#8228da'],
    ['landing','Aurora trail','#53ffad'],
    ['backdrop','Northern lights','#0e9185'],
    ['celebrate','Victory stars','#ffda61'],
    ['top','Legend gold','#d7920a']
  ].map(([slot,name,color],i)=>{
    const stage=i+1,id='career-'+stage;
    return catalogue[id]={id,slot,name,color,stage,rarity:6};
  });
  function grantStages(count){
    Journey.sync();
    let last;
    for(const it of prizes){
      if(it.stage<=count && !owned(it.id)){
        state().items.push(it.id);
        last=it;
      }
    }
    if(last)Journey.save();
    return last;
  }
  const state=()=>window.Journey.state;
  const owned=id=>state().items.includes(id);
  const painted=it=>window.Sets?.styled(it)||it;
  const worn=slot=>{
    const s=window.__shell.S;
    if(!state().equipped[slot])return;
    const active=state().outfit?.[slot];
    return (active&&catalogue[active]?[active]:Object.keys(catalogue)).find(id=>{
      const it=painted(catalogue[id]);
      return it.slot===slot && state().equipped[slot]===it.color &&
        (slot!=='team' || s.top===it.color && s.pants===it.pants) &&
        (!['top','pants','hair'].includes(slot) || s[slot]===it.color && (slot!=='hair'||s.hs===it.style));
    });
  };
  const ic=(name,n=22)=>window.icon(name,n);
  const coin=n=>ic('coin',21)+Number(n).toLocaleString('en-GB');
  const star='<path fill="#fff" stroke="none" d="M50 34l4 9 10 1-8 7 2 10-8-5-8 5 2-10-8-7 10-1z"/>';
  const drawing={
    top:'<path d="M12 21l26-11q12 19 24 0l26 11-9 21-9-6 3 44H27l3-44-9 6z"/><path d="M30 37l20 15 20-15v14L50 65 30 51z" fill="#fff" stroke="none"/>',
    pants:'<path d="M26 10h48l7 71H56L50 42l-6 39H19z"/><path d="M26 21h48M32 28l-5 45m41-45 5 45" stroke="white"/>',
    wrist:'<g transform="rotate(-20 50 46)"><rect x="10" y="16" width="37" height="49" rx="9"/><rect x="53" y="27" width="37" height="49" rx="9"/><path d="M17 29h23m-23 22h23m20-10h23M60 64h23" stroke="white"/></g>',
    guards:'<path d="M27 64q-1-31-7-42Q50 2 80 22q-8 20-7 42z" fill="#fff"/><circle cx="38" cy="28" r="5"/><circle cx="61" cy="28" r="5"/><rect x="20" y="55" width="60" height="23" rx="6"/><path d="M32 66h22" stroke="white"/>',
    shoes:'<path d="M9 66l2-34q1-9 12-2 14 9 22-10l22 23 16 6q11 2 9 17z"/><path d="M9 64h83v10H9z" fill="#fff"/><path d="M54 30l-10 8m17 0-10 8m-29-1 5 9h10" stroke="#fff"/>',
    chalk:'<path d="M26 25q6 9-3 33-8 23 27 23t27-23q-9-24-3-33z"/><ellipse cx="50" cy="25" rx="28" ry="9" fill="#fff"/><path d="M24 30q25 12 51 0l13 12-5 9" fill="none"/>'+star,
    bag:'<path d="M33 33Q35-6 54 14Q65 25 67 33" fill="none" stroke-width="6"/><rect x="5" y="32" width="90" height="46" rx="13"/><rect x="21" y="28" width="58" height="50" rx="9"/><path d="M29 40h42" stroke="white"/><g transform="translate(0 10)">'+star+'</g>',
    backdrop:'<rect x="7" y="13" width="86" height="66" rx="12"/><circle cx="68" cy="33" r="10" fill="#ffeb72"/><path d="M8 65l26-28 22 24 11-10 24 19q-1 9-10 9H18q-8 0-10-14z" fill="#fff"/>',
    landing:'<ellipse cx="50" cy="72" rx="38" ry="9"/><path d="M33 57 13 42m54 15 20-15M50 36V10M31 38 21 22m48 16 10-16"/><circle cx="50" cy="48" r="17"/>'+star,
    celebrate:'<path d="M12 82l16-54q36 4 36 36z"/><path d="M26 45q14 3 21 22M22 59l9 13" stroke="#fff"/><path d="M54 32q0-16 12-20m5 33q12-13 20-7M38 18l-4-6M79 22l5-5m-6 46 8 5" stroke-width="6"/>',
  };
  function art(id) {
    if(!catalogue[id])return '';
    const it=painted(catalogue[id]);
    const cuts=['M15 51Q20 4 58 14T86 56Q62 31 15 51Z','M14 54Q0 36 20 31Q14 14 32 15Q46 0 58 14Q80 6 82 29Q103 30 86 57Q82 46 65 51Q51 37 40 47Q21 41 14 54Z','M12 62Q2 11 51 13L86 8L74 21Q100 28 85 62L68 36L25 44Z','M14 61 4 23l22 10L24 9l21 12L52 4l12 17 22-9-4 18 14-4-9 36L67 40 47 49 31 41Z'];
    if(it.slot==='team'){
      return `<svg viewBox="0 0 100 92" aria-hidden="true" stroke="#0a2156" stroke-width="4.5" stroke-linejoin="round">
        <g transform="translate(18 39) scale(.64)" fill="${it.pants}">${drawing.pants}</g>
        <g transform="translate(18 -4) scale(.64)" fill="${it.color}">${drawing.top}</g></svg>`;
    }
    const hair=it.slot==='hair'?'<circle cx="50" cy="48" r="34" fill="#fbd1ab"/><path d="'+cuts[['buzz','curly','short','spiky'].indexOf(it.style)]+'"/><path d="M37 56v4m26-4v4"/>':'';
    return '<svg aria-hidden="true" viewBox="0 0 100 92" fill="'+it.color+'" stroke="#0a2156" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.6">'+(hair||drawing[it.slot])+(it.stage?'<g transform="translate(51 -12) scale(.6)"><circle cx="50" cy="46" r="27" fill="#ffbd25"/>'+star+'</g>':'')+'</svg>';
  }
  function equip(it,remove=false,changing=false,save=true){
    const data=state(),s=window.__shell.S,k=it.slot;
    if(!owned(it.id))return;
    data.beforeGear ||= {};
    data.outfit ||= {};
    it=painted(it);
    // Unpack a team outfit before switching either piece. Keep manual edits made since.
    if(['top','pants','team'].includes(k) && data.equipped.team){
      const prior=data.beforeGear.team;
      for(const part of ['top','pants']){
        if(prior && s[part]===prior[part].applied){
          s[part]=prior[part].value;
          if(prior[part].gear)data.equipped[part]=prior[part].gear;
        }
      }
      delete data.beforeGear.team;
      delete data.equipped.team;
    }
    if(k==='team'){
      if(!remove){
        const prev=data.beforeGear.team={};
        for(const part of ['top','pants']){
          const applied=part==='top'?it.color:it.pants;
          prev[part]={value:s[part],gear:data.equipped[part],applied};
          s[part]=applied;
          delete data.equipped[part];
        }
      }
      window.__shell.saveS();
    }
    if(['top','pants','hair'].includes(k)){
      if(!remove&&!changing&&!worn(k))data.beforeGear[k]={value:s[k],style:s.hs};
      const old=data.beforeGear[k];
      s[k]=remove&&old?old.value:it.color;
      if(k==='hair')s.hs=remove&&old?old.style:it.style;
      window.__shell.saveS();
    }
    if(remove){delete data.equipped[k];delete data.outfit[k]}
    else {data.equipped[k]=it.color;data.outfit[k]=it.id}
    if(save)Journey.save();
  }
  function applyFinish(id,i,save=true){
    const it=catalogue[id],changing=worn(it.slot)===id;
    if(Sets.use(id,i))equip(it,false,changing,save);
  }
  // Save the offer before revealing it. Closing a bag never consumes it or rerolls it.
  function offer(tier){
    const d=state();
    const saved=d.gearOffers?.[tier];
    // Buying one choice between visits keeps the other two available. Older
    // saves may contain duplicate picks or an empty offer from a smaller pool.
    const ids=Array.isArray(saved)?[...new Set(saved.filter(id=>catalogue[id]?.rarity<5&&!owned(id)))].slice(0,3):[];
    const pool=Object.values(catalogue).filter(it=>it.rarity<5&&!owned(it.id)&&!ids.includes(it.id));
    const target=tiers.indexOf(tier);
    while(ids.length<3&&pool.length){
      const best=Math.min(...pool.map(item=>Math.abs(item.rarity-target)));
      const candidates=pool.filter(it=>Math.abs(it.rarity-target)===best);
      const pick=candidates[Math.floor(Math.random()*candidates.length)];
      ids.push(pick.id);pool.splice(pool.indexOf(pick),1);
    }
    if(Array.isArray(saved)&&saved.length===ids.length&&ids.every((id,i)=>id===saved[i]))return saved;
    d.gearOffers ||= {};d.gearOffers[tier]=ids;Journey.save();
    return ids;
  }
  const box=document.createElement('dialog');
  box.id='gearBook';box.setAttribute('aria-label','Gear locker');document.body.append(box);
  let tab,slot,detail,opening,claim,scroll,shownOffer,firstBag;
  const sound=n=>{if(__shell.S.snd!==false)window.GymSound?.play(n)};
  const button=(action,text,cls='',disabled=false)=>'<button class="'+cls+'" data-act="'+action+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
  function dream(it=catalogue[state().dream?.id]){
    if(!it || it.rarity>4)return null;
    const goal=Journey.dreamStatus(it.id,it.rarity);
    if(!goal)return null;
    const task=goal.tasks.find(t=>t.progress<t.need);
    const n=task?task.need-task.progress:0;
    const next=!task?'Claim your prize':task.goal==='Different events'?'Try a new event':
      n+' more '+(task.goal==='Clean moves'?'clean ':'')+(n===1?'move':'moves');
    return {...goal,name:it.name,next};
  }
  const pinned=it=>state().dream?.id===it.id && !owned(it.id);
  const meter=g=>'<span class="gbMeter"><i style="width:'+Math.round(g.progress/g.need*100)+'%"></i></span>';
  function banner(){
    const g=dream();
    if(!g){
      const pick=dailyPick();
      if(!pick)return '';
      return button('dream',art(pick.id)+'<span><b>Today’s pick · '+pick.name+'</b><small>Pin gear and play to earn it</small></span>'+ic('next',24),'gbGoal');
    }
    return button('item:'+g.id,art(g.id)+'<span><b>'+g.name+'</b><small>'+g.next+'</small></span>'+
      (g.ready?ic('gift',32):meter(g)),'gbGoal'+(g.ready?' gbReady':''));
  }
  function refresh(){
    const g=dream();
    const dock=document.querySelector('.dock [data-hub="gear"]');
    if(dock){
      dock.classList.toggle('gbPinned',!!g);
      dock.classList.toggle('gbReady',!!g?.ready);
      dock.setAttribute('aria-label',g?'Gear · '+g.name+' · '+g.next:'Gear');
      if(g)dock.style.setProperty('--gb-progress',Math.floor(g.progress/g.need*100)+'%');
    }
    const earned=document.querySelector('#results.on #earned');
    if(earned){
      earned.querySelector('.gbResult:not(.gsEarned)')?.remove();
      if(!g)return;
      const prize=document.createElement('button');prize.className='gbResult';
      prize.innerHTML=art(g.id)+'<span>'+g.name+' · '+g.next+'</span>';
      prize.onclick=()=>open('dream');
      earned.append(prize);
    }
  }
  function tryOn(it){
    it=painted(it);
    const k=it.slot,s={...__shell.S,gear:{...state().equipped}};
    if(k==='team'){s.top=it.color;s.pants=it.pants}
    else if(k==='hair'){s.hair=it.color;s.hs=it.style}
    else if(k==='top'||k==='pants')s[k]=it.color;
    else s.gear[k]=it.color;
    const pose=claim?'victory':k==='wrist'||k==='guards'?'flex':k==='landing'?'stick':'proud';
    const athlete=window.GP?.img(s,{pose,frame:k==='hair'?'face':'full',look:'arena',w:320,h:400});
    const wear=['team','top','pants','hair','guards','wrist','shoes'].includes(k);
    if(!athlete||!wear && !['celebrate','landing'].includes(k))return art(it.id);
    return athlete+'<div class="gbBadge">'+art(it.id)+'</div>';
  }
  function mission(it,g){
    const track=g.tasks.map(t=>'<div>'+ic(t.progress===t.need?'check':'control',22)+
      '<b>'+t.goal+'</b>'+meter(t)+'<strong>'+t.progress+' / '+t.need+'</strong></div>').join('');
    if(g.ready)return button('dreamClaim',ic('gift',26)+' Claim gear','gbGo');
    const current=pinned(it);
    let action=button('pin',ic('star',26)+(dream()?'Switch goal':'Pin to earn'),'gbGo');
    let tip=dream()?'Switch any time. Progress stays saved.':'Play to earn this for free.';
    if(current){
      const feature=Journey.calendar().featured;
      const app=g.nextEvent&&!g.places.includes(feature)?feature:g.nextEvent||feature;
      const canLaunch=document.querySelector('#home.on,#arcade.on,#results.on,#events.on')&&window.Hub;
      action=canLaunch?button('play:'+app,ic('play',24)+' Play '+__shell.APP[app].n,'gbGo'):'';
      action+=button('unpin','Unpin','gbLight');
      tip=canLaunch?(app===feature?'Today · Score 3 moves here for +15 XP':'Land a move on a new apparatus'):'Play to earn this. Progress stays saved.';
    }
    return '<div class="gbTasks">'+track+'</div><div class="gbActions">'+action+'</div><p class="gbHint">'+tip+'</p>';
  }
  function notify(id,source,tier){
    if(id)document.dispatchEvent(new CustomEvent('gear-earned',{detail:{id,source,tier}}));
    document.dispatchEvent(new CustomEvent('gear-goal',{detail:dream()}));
    refresh();
  }
  function clearPin(id){
    if(state().dream?.id===id)delete state().dream;
    if(state().dreamTracks)delete state().dreamTracks[id];
  }
  const itemCard=(it,choice=false)=>{
    const have=owned(it.id),active=have&&worn(it.slot)===it.id;
    const cls='gbCard'+(it.slot==='team'?' teamKit':'')+(it.stage?' careerKit':'')+(have||choice?'':' locked')+(active?' worn':'');
    const status=choice?'Pick me':active?'Equipped':have?'Owned':pinned(it)?ic('star',18)+'Pinned':it.stage?ic('trophy',17)+'Stage '+it.stage:price[it.rarity]?coin(price[it.rarity]):ic('calendar',17)+'Season';
    return button((choice?'claim:':'item:')+it.id,'<div class="gbArt">'+art(it.id)+'</div><b>'+it.name+'</b><small>'+(choice?slots[it.slot][0]+' · ':'')+rarity[it.rarity]+'</small><span>'+status+'</span>',cls);
  };
  function render(){
    const d=state(),it=catalogue[detail],bagTypes=tiers.filter(t=>d.bags.includes(t));
    const sub=it||opening;
    const setTab=window.Sets?button('sets','Sets',tab==='sets'?'selected':''):'';
    const title=it?(claim?'All yours!':slots[it.slot][0]):opening?'Pick one':'My gear';
    const header='<header>'+button('back',ic('back',27),'gbBack')+'<h2>'+title+'</h2><b>'+coin(d.coins)+'</b></header>';
    let html='';
    if(it){
      const active=worn(it.slot)===it.id,cost=price[it.rarity];
      const season=['Jan – Mar','Apr – Jun','Jul – Sep','Oct – Dec'][seasons.indexOf(detail)];
      const buy=it.stage?'Clear Stage '+it.stage:!cost?'12 routines · '+season:'Or buy for '+coin(cost);
      const g=dream(it);
      const paid=cost&&d.coins>=cost;
      const actions=g?mission(it,g)+(!g.ready&&paid?button('buy',buy,'gbBuy'):''):
        owned(it.id)?button('equip',active?'Take off':'Equip','gbGo'):button('buy',buy,'gbGo',true);
      html='<article><div class="gbHero'+(claim?' gbWon':'')+'" style="--gb-color:'+it.color+'">'+tryOn(it)+'</div><div class="gbProfile"><small>'+
        (pinned(it)?'Dream gear':rarity[it.rarity])+' · '+slots[it.slot][0]+'</small><h2>'+it.name+'</h2>'+
        (g?'':'<p>'+descriptions[it.slot]+'</p>')+actions+
        (claim&&!firstBag&&!dream()&&dailyPick()?button('another','Pick my next prize'+ic('next',18),'gsNext'):'')+
        (firstBag?'':window.Sets?.detail(it.id)||'')+'</div></article>';
    }else if(opening){
      const ids=offer(opening);
      shownOffer=ids;
      const bonus=!firstBag&&window.Sets?.bonus();
      html='<section class="gbReveal"><div class="gbPrize"><div class="gbBurst">'+ic('bag',86)+'</div><b>'+opening+' bag</b></div>'+(ids.length?
        '<div class="gbChoice">'+ids.map(id=>itemCard(catalogue[id],true)).join('')+'</div>':
        '<h2>All bag gear collected!</h2>'+button('cash','Collect '+coin(100),'gbGo'))+
        (bonus?button('tint:'+bonus.id+','+bonus.i,'Or unlock '+bonus.label,'gsNext'):'')+'</section>';
    }else{
      html='<nav>'+button('collection','Gear '+Object.keys(catalogue).filter(owned).length+'/'+Object.keys(catalogue).length,tab==='collection'?'selected':'')+setTab+button('bags',(window.Sets?'Bags · ':'Gym bags · ')+d.bags.length,tab==='bags'?'selected':'')+'</nav>';
      if(tab==='sets')html+=Sets.list();
      else if(tab==='bags'){
        html+='<section class="gbBody"><div class="gbBags">'+bagTypes.map(t=>button('bag:'+t,ic('bag',74)+'<b>'+t[0].toUpperCase()+t.slice(1)+' ×'+d.bags.filter(v=>v===t).length+'</b><span>Open</span>','gbCard')).join('')+'</div>'+
          (!bagTypes.length?'<div class="gbEmpty">'+ic('bag',102)+'<h2>Ready for a new look?</h2><p>Finish three routines to earn a training bag.</p></div>':'<p>Open a bag and choose your reward.</p>')+'</section>';
      }else{
        html+=banner()+'<div class="gbFilter"><label>Show <select aria-label="Gear category"><option value="">All gear</option><option value="owned">Owned</option><option value="career">Career kit</option><option value="team">Team kits</option>'+
          Object.entries(slots).filter(([k])=>k!=='team').map(([k,n])=>'<option value="'+k+'">'+n[0]+'</option>').join('')+'</select></label><span>'+ic('lock',16)+'Tap to preview</span></div>';
        const matches=Object.values(catalogue).filter(it=>!slot||it.slot===slot||slot==='career'&&it.stage||slot==='owned'&&owned(it.id));
        html+='<section class="gbBody">'+(matches.length?'<div class="gbGrid">'+matches.map(it=>itemCard(it)).join('')+'</div>':'<p>Earn coins or open a bag to get gear.</p>')+'</section>';
      }
    }
    box.innerHTML='<div class="gbShell">'+header+html+'</div>';
    const select=box.querySelector('select');
    if(select)select.value=slot;
    if(box.querySelector('.gbBody'))box.querySelector('.gbBody').scrollTop=scroll;
    box.querySelector('.gbBack').setAttribute('aria-label',sub?'Back':'Close');
    if(box.open)(box.querySelector('.gbGo:not(:disabled),.gbChoice button,nav .selected')||box.querySelector('button')).focus({preventScroll:true});
  }
  function open(t='collection'){
    Journey.sync();
    tab=['bags','firstBag'].includes(t)?'bags':'collection';slot='';scroll=0;opening=detail=null;claim=false;
    firstBag=t==='firstBag' && state().bags.includes('training');
    if(firstBag){opening='training';sound('score.reveal')}
    if(t==='dream')detail=dream()?.id||dailyPick()?.id;
    render();if(!box.open)box.showModal();
  }
  function dailyPick(){
    const picks=Object.values(catalogue).filter(it=>it.rarity<5&&!owned(it.id));
    const easy=picks.filter(it=>it.rarity<=1);
    const pool=easy.length?easy:picks;
    return pool.length?pool[Journey.calendar().day%pool.length]:null;
  }
  function preview(id){
    Journey.sync();
    if(!catalogue[id])return;
    tab='collection';slot=catalogue[id].stage?'career':'';firstBag=false;scroll=0;opening=null;detail=id;claim=false;
    render();if(!box.open)box.showModal();
  }
  window.addEventListener('storage',e=>{
    if(e.key!==null&&e.key!=='gymui-journey')return;
    Journey.sync();
    refresh();
    if(!box.open)return;
    if(opening && (!state().bags.includes(opening)||!state().gearOffers?.[opening]))opening=null;
    if(!detail&&!opening)scroll=box.querySelector('.gbBody')?.scrollTop||0;
    render();
  });
  box.onchange=e=>{slot=e.target.value;scroll=0;render();box.querySelector('select').focus()};
  box.onclick=e=>{
    const btn=e.target.closest('button');if(!btn||btn.disabled)return;
    const [cmd,id]=btn.dataset.act.split(':');
    Journey.sync();
    const d=state();
    if(cmd==='back'){
      if(firstBag||!detail&&!opening){box.close();return}
      detail=opening=null;claim=false;
    }
    if(cmd==='collection'||cmd==='bags'||cmd==='sets'){tab=cmd;detail=null;claim=false;scroll=0}
    if(cmd==='another'){detail=dailyPick()?.id;claim=false;scroll=0;tab='collection'}
    if(cmd==='swatch'||cmd==='paint'){
      if(!catalogue[detail])return;
      if(cmd==='swatch'&&!Sets.swatch(detail,+id))return;
      if(cmd==='paint'&&!Sets.unlock(detail,+id))return render();
      applyFinish(detail,+id);
    }
    if(cmd==='shine'){
      const set=Sets.group(id);
      if(!set?.ids.every(owned))return render();
      for(const key of set.ids)applyFinish(key,7,false);
      Journey.save();
      detail=id;claim=false;sound('medal.fanfare');
    }
    if(cmd==='dream'){detail=dailyPick()?.id;scroll=box.querySelector('.gbBody').scrollTop}
    if(cmd==='pin'||cmd==='unpin'){
      const it=catalogue[detail];
      if(!dream(it))return render();
      if(cmd==='pin')d.dream={id:detail,tier:it.rarity};
      else if(pinned(it))delete d.dream;
      Journey.save();sound('ui.select');notify();
    }
    if(cmd==='dreamClaim'){
      if(!dream(catalogue[detail])?.ready)return render();
      d.items.push(detail);clearPin(detail);claim=true;
      Journey.save();sound('medal.fanfare');notify(detail,'dream');
    }
    if(cmd==='play'){box.close();Hub.train(id);return}
    if(cmd==='item'){claim=false;detail=id;scroll=box.querySelector('.gbBody').scrollTop}
    if(cmd==='bag'&&d.bags.includes(id)){opening=id;sound('score.reveal')}
    if(cmd==='claim'||cmd==='cash'||cmd==='tint'){
      const n=d.bags.indexOf(opening);
      const ids=d.gearOffers?.[opening];
      // A second tab can spend this bag while the choices are still on screen.
      // Never apply the old tap to the next bag, even on the all-coins screen.
      if(n<0||!ids||ids!==shownOffer||(cmd==='claim'&&owned(id))){
        opening=null;render();return;
      }
      if(cmd==='tint'){
        const bonus=window.Sets?.bonus();
        if(!bonus||id!==bonus.id+','+bonus.i||!Sets.unlock(bonus.id,bonus.i,true))return render();
        detail=bonus.id;claim=false;
      }else if(cmd==='claim'){
        if(!ids.includes(id)||!(catalogue[id]?.rarity<5))return;
        d.items.push(id);detail=id;claim=true;
      }else if(ids.length===0)d.coins+=100;
      else return;
      const tier=opening;
      d.bags.splice(n,1);delete d.gearOffers[opening];opening=null;
      if(cmd==='claim')clearPin(id);
      if(cmd==='tint')applyFinish(detail,+id.split(',')[1],false);
      Journey.save();sound('medal.fanfare');
      if(cmd==='claim')notify(id,'bag',tier);
    }
    if(cmd==='buy'){
      const cost=price[catalogue[detail].rarity];
      if(!cost||d.coins<cost||owned(detail)){render();return}
      d.coins-=cost;d.items.push(detail);clearPin(detail);claim=true;
      Journey.save();sound('score.reveal');notify(detail,'coins');
    }
    if(cmd==='equip'){
      const it=catalogue[detail],remove=worn(it.slot)===it.id;
      equip(it,remove);detail=null;claim=false;tab='collection';slot='owned';scroll=0;sound('ui.select');
      if(firstBag){box.close();return}
    }
    render();
  };
  document.addEventListener('journey-result',e=>{
    refresh();
    const shine=window.Sets?.shine();
    const id=shine?.id||worn('celebrate');
    if(!id||!(e.detail.final>0)||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    const it=painted(catalogue[id]),burst=document.createElement('div');burst.className='gbFx';
    burst.style.color=it.color;burst.setAttribute('aria-hidden','true');document.body.append(burst);
    for(let i=0;i<24;i++){
      const chip=document.createElement('i'),a=i*Math.PI/12;
      const r=(i%2?.35:.55)*innerWidth;
      chip.innerHTML=ic(shine?['diamond','star','trophy'][i%3]:it.stage?['trophy','star','medal'][i%3]:['star','diamond','fire','trophy','star'][it.rarity],20);
      burst.append(chip);
      chip.animate([{opacity:0},{transform:'translate('+Math.cos(a)*r+'px,'+Math.sin(a)*innerHeight*.4+'px) rotate('+it.rarity*120+'deg)',opacity:1,offset:.54},{transform:'translate('+Math.cos(a)*r+'px,60vh) rotate(500deg)',opacity:0}],{duration:1500,delay:i*14});
    }
    setTimeout(()=>burst.remove(),2000);
  });
  grantStages(window.Career?.cleared()||0);
  refresh();
  window.Gear={refresh,open,art,preview,dream:()=>dream(),grantStages,prize:stage=>prizes[stage-1],worn,item:id=>catalogue[id],season:i=>seasons[i]};
})();
