// Five different slots per set. Every standard piece belongs to one set.
// Save the finish separately so equipment colours still work on older screens.
(() => {
  'use strict';
  const slots=['top','pants','wrist','guards','hair','shoes','chalk','bag','backdrop','landing','celebrate'];
  const names=['Sky Team','Jungle King','Neon Acrobat','Solar Champion','Golden Legend','Arctic Storm','Coral Coast','Moonlight','Firebird','Night Flight','Superstar'];
  const colors=['#51e4ff','#48f496','#d773ff','#ff7044','#ffda31','#b3ecff','#ff829b','#9b9bff','#ff424c','#4d96ff','#ee79db'];
  const sets=names.map((name,i)=>({name,color:colors[i],ids:Array.from({length:5},(_,j)=>slots[(i+11-j)%11]+'-'+j)}));
  const group=id=>sets.find(s=>s.ids.includes(id));
  const data=()=>Journey.state;
  const have=id=>data().items.includes(id);
  const count=s=>s.ids.filter(have).length;
  const finishes=[
    {name:'Original'},
    {name:'Mint',color:'#41edcb',need:6},
    {name:'Ruby',color:'#ed2054',need:24},
    {name:'Sunrise',color:'#ff962e',need:60},
    {name:'Midnight',color:'#252457',cost:300},
    {name:'Fuchsia',color:'#fc38c0',cost:500},
    {name:'Pearl',color:'#f7f4e9',cost:800},
    {name:'Team shine'}
  ];
  const state=id=>data().styles?.[id]||{};
  const progress=id=>Number.isInteger(state(id).points)?Math.max(0,Math.min(60,state(id).points)):0;
  const unlocked=(id,i)=>i===0|| (i===7?count(group(id))===5:
    finishes[i].cost?state(id).owned?.includes(i):progress(id)>=finishes[i].need);
  const color=(id,i)=>!i?Gear.item(id).color:i===7?group(id).color:finishes[i].color;
  function styled(item){
    const i=state(item.id).active;
    return Number.isInteger(i)&&i&&finishes[i]&&group(item.id)&&have(item.id)&&unlocked(item.id,i)?
      {...item,color:color(item.id,i)}:item;
  }
  function writable(id){
    return ((data().styles||={})[id]||={});
  }
  function record(m,options={}){
    if(!m?.reward||m.invalid||m.lab||m.sandbox||m.practiceOnly||m.training||options.party)return;
    const hits=Math.min(3,(m.landed||[]).filter(x=>x.success&&!x.fall&&x.scored!==false).length);
    if(!hits)return;
    for(const slot of slots){
      const id=Gear.worn(slot);
      if(!id||!group(id)||!have(id))continue;
      const st=writable(id),before=progress(id);
      st.points=Math.min(60,before+hits);
      const newStyle=finishes.find(f=>before<f.need&&st.points>=f.need);
      if(newStyle&&!m.reward.newFinish)m.reward.newFinish={id,name:newStyle.name};
    }
  }
  function unlock(id,i,bag=false){
    const cost=finishes[i]?.cost;
    if(!cost||!have(id)||!group(id)||unlocked(id,i)||(!bag&&data().coins<cost))return false;
    if(!bag)data().coins-=cost;
    (writable(id).owned||=[]).push(i);
    return true;
  }
  function use(id,i){
    if(!group(id)||!have(id)||!finishes[i]||!unlocked(id,i))return false;
    writable(id).active=i;
    return true;
  }
  const next=s=>s.ids.find(id=>!have(id));
  const unfinished=()=>sets.filter(next).sort((a,b)=>count(b)-count(a))[0];
  function suggest(){
    const s=unfinished();
    if(!s||count(s)<2||Gear.dream())return;
    return {title:s.name,tip:count(s)+' / 5 · Pick the next piece',art:'gear',run:()=>Gear.preview(next(s))};
  }
  function list(){
    const cards=sets.map(s=>{
      const n=count(s);
      return '<div class="gsRow" style="--accent:'+s.color+'"><h3>'+s.name+'<b>'+n+'/5</b></h3><div>'+
        s.ids.map(id=>'<button data-act="item:'+id+'" aria-label="'+Gear.item(id).name+(have(id)?', owned':', collect')+'">'+
          Gear.art(id)+icon(have(id)?'check':'lock',18)+'</button>').join('')+
        '</div>'+(n===5?'<button class="gsCTA" data-act="shine:'+s.ids[0]+'">'+icon('star',21)+' Wear team shine</button>':
        '<button class="gsCTA" data-act="item:'+next(s)+'">Find '+Gear.item(next(s)).name+icon('next',20)+'</button>')+'</div>';
    }).join('');
    return '<section class="gbBody"><p class="gsHint">Collect all five. Wear the set for a victory shower.</p><div class="gsList">'+cards+'</div></section>';
  }
  function detail(id){
    const s=group(id);
    if(!s||!have(id))return '';
    const n=count(s),points=progress(id),nextStyle=finishes.find(f=>f.need>points);
    const active=state(id).active||0;
    return '<div class="gsDetail"><button data-act="sets" class="gsSet" style="--accent:'+s.color+'">'+
      icon(n===5?'star':'gear',20)+s.name+' · '+(n===5?'Team shine unlocked':n+'/5')+icon('next',18)+'</button>'+
      '<div class="gsSwatches">'+finishes.map((f,i)=>i===7&&n<5?'':'<button aria-label="'+f.name+
        '" aria-pressed="'+(active===i)+'" style="--paint:'+color(id,i)+'" data-act="swatch:'+i+'">'+
        (active===i?icon('check',19):unlocked(id,i)?'':icon('lock',16))+'</button>').join('')+
      '</div><div class="gsPrice" aria-live="polite">'+(nextStyle?points+'/'+nextStyle.need+' scored landings for '+nextStyle.name:'All landing colours earned')+'</div></div>';
  }
  function swatch(id,i){
    if(!group(id)||!have(id)||!finishes[i])return;
    const f=finishes[i],el=document.querySelector('.gsPrice');
    if(unlocked(id,i))return true;
    el.textContent='';
    if(f.cost){
      const buy=document.createElement('button');
      buy.dataset.act='paint:'+i;
      buy.disabled=data().coins<f.cost;
      buy.innerHTML='Unlock '+f.name+' · '+icon('coin',18)+f.cost;
      el.append(buy);
    }else el.textContent=(f.need-progress(id))+' more landings for '+f.name;
  }
  function shine(){
    // A full matching kit gets its own victory shower on results.
    if(!data().styles)return;
    for(const s of sets){
      if(s.ids.every(id=>state(id).active===7&&Gear.worn(Gear.item(id).slot)===id))return {id:s.ids[0]};
    }
  }
  function bonus(){
    // Once the locker starts filling, trade a bag for a permanent colour.
    if(data().items.length<12)return;
    const worn=new Set(slots.map(s=>Gear.worn(s)));
    let best;
    for(const id of data().items){
      if(!group(id))continue;
      const i=finishes.findIndex((f,i)=>f.cost&&!unlocked(id,i));
      if(i<0)continue;
      const rank=progress(id)+(worn.has(id)?100:0);
      if(!best||best.rank<rank)best={rank,id,i,label:finishes[i].name+' · '+Gear.item(id).name};
    }
    return best;
  }
  document.addEventListener('journey-result',e=>{
    const win=e.detail.reward?.newFinish,earned=document.querySelector('#earned');
    if(!win||!earned)return;
    const btn=document.createElement('button');
    btn.className='gbResult gsEarned';btn.innerHTML=Gear.art(win.id)+'<span>'+win.name+' unlocked · '+Gear.item(win.id).name+'</span>';
    btn.onclick=()=>Gear.preview(win.id);earned.append(btn);
  });
  window.Sets={record,suggest,list,detail,swatch,unlock,use,styled,bonus,group,shine};
})();
