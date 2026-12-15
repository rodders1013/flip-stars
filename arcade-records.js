// Same book in the shell and the Free Play frame. Only the shell draws it.
(() => {
  'use strict';
  const key='gymui-arcade-records';
  const tracks=[
    ['height','Peak height','balloon',[1.6,2.4,3.2],' m'],
    ['combo','Combo','power',[2,3,5],' moves'],
    ['rotations','Flips in one jump','spin',[1,2,3],''],
    ['dismount','Best finish','finish',[100,750,3000],' pts'],
    ['recovery','Biggest save','strength',[25,50,100],''],
    ['airtime','Time in the air','time',[.9,1.3,1.7],' s'],
    ['streak','Momentum streak','fire',[3,6,12],' moves']
  ];
  const total=tracks.length*3;
  const safe=n=>Number.isFinite(n) && n>0?n:0;
  // Allow for accumulated physics timestep error at exact medal boundaries.
  const tier=(value,goals)=>goals.filter(goal=>value+1e-9>=goal).length;
  const count=book=>Object.values(book.stamps).reduce((sum,n)=>sum+n,0);
  function load(){
    let saved;
    try{saved=JSON.parse(localStorage.getItem(key))}catch{}
    const best={},stamps={};
    for(const [id,,,goals] of tracks){
      best[id]=safe(saved?.best?.[id]);
      stamps[id]=Math.max(tier(best[id],goals),Math.min(3,Math.floor(safe(saved?.stamps?.[id]))));
    }
    return {best,stamps};
  }
  function write(book){
    try{localStorage.setItem(key,JSON.stringify(book));return true}
    catch{window.__shell?.toast('Could not save records');return false}
  }
  function record(stats){
    const book=load(),before=count(book),improved=[];
    for(const [id,,,goals] of tracks){
      const value=safe(stats?.[id]);
      if(value<=book.best[id])continue;
      book.best[id]=value;
      book.stamps[id]=Math.max(book.stamps[id],tier(value,goals));
      improved.push(id);
    }
    if(improved.length && !write(book))return {improved:[],count:before,gained:0};
    return {improved,count:count(book),gained:count(book)-before};
  }
  window.ArcadeRecords={record,read:()=>load().best,count:()=>count(load())};

  if(!window.__shell)return;
  const {$,draw,esc}=window.__shell;
  $('#yesReset').addEventListener('click',()=>write({...load(),best:{}}));
  const format=(id,n,unit)=>{
    if(!n)return '—';
    if(id==='recovery')return n>=100?'Lucky save':n>=50?'Saved':'Rollout';
    if(id==='combo')return '×'+n;
    if(id==='streak' && n===1)return '1 move';
    return (unit===' s' || unit===' m'?Math.floor((n+1e-9)*100)/100:n)+unit;
  };
  function render(selected){
    const {items,on}=window.ArcadeRewards;
    const book=load(),earned=count(book);
    const next=items.find(item=>item.at>earned);
    const chosen=selected || next || items.at(-1);
    const locked=earned<chosen.at;
    const path=items.map((item,i)=>`<button data-reward="${i}" aria-pressed="${chosen===item}" aria-label="${esc(item.name)} at ${item.at} medals"
      class="${item.at<=earned?'won':''}">${icon(item.icon,30)}<span>${icon(item.at<=earned?'medal':'lock',15)}${item.at}</span></button>`).join('');
    $('#recordPrizes').innerHTML=`
      <div class="arHeading"><h3>Medal rewards</h3><b>${icon('medal',24)} ${earned} / ${total}</b></div>
      <div class="arPath">${path}</div>
      <div class="arDetail" aria-live="polite">
        <div><b>${esc(chosen.name)}</b><small>${esc(chosen.description)}</small></div>
        ${locked?`<strong>${chosen.at-earned} more</strong>`:
          `<button id="arToggle" aria-label="Use ${esc(chosen.name)}" aria-pressed="${on(chosen)}">${on(chosen)?'On':'Off'}</button>`}
      </div>`;
    $('#recordPrizes').onclick=e=>{
      const btn=e.target.closest('button');
      if(!btn)return;
      if(btn.id==='arToggle'){
        window.ArcadeRewards.toggle(chosen);
        render(chosen);
        $('#arToggle').focus({preventScroll:true});
      }else{
        render(items[btn.dataset.reward]);
        $('#recordPrizes [aria-pressed=true]').focus({preventScroll:true});
      }
    };
    $('#recordStats').innerHTML=tracks.map(([id,label,art,goals,unit])=>{
      const n=book.stamps[id];
      const medals=goals.map((_,i)=>`<span class="${i<n?'earned':''}">${icon('medal',22)}</span>`).join('');
      return `<div class="arRow">${icon(art,30)}
        <div>${label}<small>${n===3?'All medals earned':'Next · '+format(id,goals[n],unit)}</small></div>
        <strong>${format(id,book.best[id],unit)}</strong>
        <div class="arMarks" role="img" aria-label="${n} of 3 medals">${medals}</div></div>`;
    }).join('');
  }
  // Drawn after a run or replay. The run has already banked the medals.
  let preview;
  window.ArcadeRecords.awards=run=>{
    if(!Number.isInteger(run.stamps) || run.stamps<1)return;
    const earned=count(load()),items=window.ArcadeRewards.items;
    const prizes=items.filter(item=>item.at<=earned && item.at>earned-run.stamps);
    const next=items.find(item=>item.at>earned);
    const title=prizes.length?prizes.map(item=>item.name).join(' + ')+' unlocked!':
      next?next.at-earned+' more for '+next.name:'All rewards unlocked';
    const link=document.createElement('button');
    link.className='recordLine';
    link.innerHTML=icon('medal',28)+'<span><b>+'+run.stamps+' record medal'+(run.stamps===1?'':'s')+
      '</b><small>'+esc(title)+'</small></span>'+icon('next',20);
    link.onclick=()=>{
      preview=prizes.at(-1);
      window.__shell.show('arcade-records');
    };
    $('#resSide .recordBest').after(link);
  };
  draw['arcade-records']=()=>{
    render(preview);
    preview=null;
    $('#arcade-records .body').scrollTop=0;
  };
  addEventListener('DOMContentLoaded',()=>{if($('#arcade-records.on'))render()});
  addEventListener('storage',e=>{
    if($('#arcade-records.on') && (!e.key || e.key===key || e.key==='gymui-arcade-rewards'))render();
  });
})();
