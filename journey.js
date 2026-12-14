// One local athlete across Career, Training and Arcade. No spend timers or paid items.
(() => {
  const key = 'gymui-journey';
  const names = ['floor','pommel','rings','vault','pbars','highbar'];
  const pairs = {
    floor:['flexibility','technique'], pommel:['control','swing'], rings:['strength','control'],
    vault:['power','technique'], pbars:['strength','flexibility'], highbar:['swing','power']
  };
  const defaults = () => ({
    xp:0,coins:0,runs:0,stats:{strength:0,power:0,swing:0,technique:0,control:0,flexibility:0},
    bags:[],items:[],equipped:{},wins:{},mastery:{},tours:{},weeks:{},seasons:{},daily:{}
  });
  // Rush and the main menu can be open together. Read the latest snapshot before
  // awarding progress, keeping the state object used by the menu and gear locker.
  const state=defaults();
  let snapshot=null;
  function sync(){
    try {
      const raw=localStorage.getItem(key);
      if(raw===snapshot)return false;
      const data=JSON.parse(raw)||{};
      const fresh=defaults();
      Object.assign(fresh.stats,data.stats);
      for(const k of Object.keys(state))delete state[k];
      Object.assign(state,fresh,data,{stats:fresh.stats});
      snapshot=raw;
      return true;
    }catch{return false}
  }
  sync();
  window.addEventListener?.('storage',event=>{
    if((event.key===key || event.key===null) && sync())window.Hub?.refresh();
  });
  function save(){
    try {
      const raw=JSON.stringify(state);
      localStorage.setItem(key,raw);
      snapshot=raw;
    }
    catch { window.__shell?.toast('Storage full. Progress may not save.'); }
    window.Hub?.refresh();
  }
  // Snapshot pre-Flip Rush distance once. New distance records cannot count as combos.
  if(state.legacyDistance==null){
    try { state.legacyDistance=Number(localStorage.getItem('fs-endless-best'))||0; }
    catch { state.legacyDistance=0; }
    save();
  }
  // First promotion after two or three routines. Later levels take longer.
  const threshold = l => (l-1)*(100+10*(l-2));
  function level() {
    let l=1;
    while(l<50 && state.xp>=threshold(l+1))l++;
    return l;
  }
  function bar(){
    const l=level(), into=state.xp-threshold(l), need=threshold(l+1)-threshold(l);
    return {level:l,into,need,percent:l===50?100:100*into/need};
  }
  // Calendar keys use local dates and UTC arithmetic so daylight saving never skips a day.
  function calendar(d=new Date()){
    const day=Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
    const week=Math.floor((day+3)/7), quarter=Math.floor(d.getMonth()/3);
    const season=d.getFullYear()+'-'+quarter;
    const w=state.weeks[week]??={days:[],scores:[],won:false};
    const collection=state.seasons[season]??={count:0,claimed:false};
    return {day,week,w,collection,quarter,season,app:names[week%6],featured:names[day%6],left:7-(day+3)%7};
  }
  function rivalBonus(){
    state.coins+=50;
    save();
  }
  function win(stage,tier){
    state.wins[stage]=(state.wins[stage]||0)+1;
    state.bags.push(tier);
    state.coins+=tier==='legendary'?150:65;
    save();
  }
  function record(m,options={}){
    sync();
    if(!m || m.invalid || m.reward || m.lab || m.sandbox || options.party)return;
    const app=m.apparatus==='hbar'?'highbar':m.apparatus;
    if(!names.includes(app))return;
    const {day,w,collection,quarter,featured,app:cup}=calendar();
    const prev=level(), bagsBefore=state.bags.length;
    const stars=m.free?0:window.__shell.resStarsN(m);
    const active=!m.free || m.points>0 || m.landed?.length;
    if(!active)return;
    const boost=app===featured, clean=(m.landed||[]).filter(l=>l.clean).length;
    const merit=m.free?Math.min(3,Math.floor((m.bestCombo||1)/2)):stars;
    const reward=m.reward={xp:25+merit*10+Math.min(10,clean*2)+(boost?15:0),
      coins:10+merit*7+(m.mine?10:0),stats:{},bags:[],mastery:'',prev,boost};
    state.xp+=reward.xp;state.coins+=reward.coins;
    pairs[app].forEach((k,i)=>{
      const v=Math.min(500-state.stats[k],i?1:2+Number(merit>=2));
      if(v>0){reward.stats[k]=v;state.stats[k]+=v;}
    });
    const bag = t=>state.bags.push(t);
    if(!m.free && ++state.runs%3===0)bag('training');
    if(!w.days.includes(day)){
      w.days.push(day);
      if(w.days.length===3)bag('silver');
    }
    if(options.weekly && !m.free && app===cup && !w.won){
      w.scores.push(stars);
      w.scores.sort((a,b)=>b-a);
      w.scores.length=Math.min(w.scores.length,3);
      reward.cup=w.scores.reduce((a,b)=>a+b,0);
      if(w.scores.length===3 && reward.cup>=7){w.won=true;bag('gold');reward.cupWin=true;}
    }
    if(window.__daily?.cur().list.every(x=>x.done) && !state.daily[day]){
      state.daily[day]=true;bag('silver');
    }
    if(!m.free && !collection.claimed && ++collection.count>=12){
      const id=window.Gear?.season(quarter);
      if(id){
        if(!state.items.includes(id))state.items.push(id);
        else {state.coins+=100;reward.coins+=100;}
        collection.claimed=true;reward.season=id;
      }
    }
    if(options.tour && !state.tours[options.tour]){
      state.tours[options.tour]=true;bag('champion');
    }
    reward.mastery=window.Mastery?.record(m,!!options.competition)||'';
    reward.level=level();
    if(reward.level>prev)bag('training');
    reward.bags=state.bags.slice(bagsBefore);
    save();
    return reward;
  }
  // Build and Flip Rush run on their own page with the same storage.
  function course(tricks,score){
    if(!tricks)return '';
    sync();
    const xp=20+Math.min(40,tricks*3),coins=8+Math.min(22,Math.floor(score/100));
    const prev=level();
    state.xp+=xp;state.coins+=coins;
    if(prev<level())state.bags.push('training');
    const {day,w}=calendar();
    if(!w.days.includes(day)){w.days.push(day);if(w.days.length===3)state.bags.push('silver');}
    save();
    return ' · +'+xp+' XP · +'+coins+' coins';
  }
  window.Journey={state,sync,record,save,win,rivalBonus,level,bar,calendar,course};
})();
