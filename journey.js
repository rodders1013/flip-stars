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
    bags:[],items:[],equipped:{},freestyle:{},wins:{},meetClaims:{},mastery:{},tours:{},weeks:{},seasons:{},daily:{}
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
      // Keep future and limited-edition IDs even if this build lacks their art.
      state.items=[...new Set((Array.isArray(state.items)?state.items:[]).filter(id=>typeof id==='string' && id.trim()))];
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
    // Carry unfinished routines across one season boundary. Previous snapshots stay intact.
    if(!collection.claimed && collection.carry==null){
      const old=state.seasons[(d.getFullYear()-Number(!quarter))+'-'+((quarter+3)%4)];
      collection.carry=old && !old.claimed ? Math.min(11,Math.max(0,Number(old.count)||0)) : 0;
      collection.count=Math.min(11,collection.count+collection.carry);
    }
    const deadline=new Date(Date.UTC(d.getFullYear(),quarter*3+3,0)).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
    return {day,week,w,collection,quarter,season,deadline,app:names[week%6],featured:names[day%6],left:7-(day+3)%7};
  }
  // One prize per meet, even across career resets. Old logs already paid these.
  function creditHistory(log){
    sync();
    let changed=false;
    for(const row of log){
      const key=row.s+'-'+row.c;
      if(row.p!==1 && !row.beat)continue;
      const claim=state.meetClaims[key]??={};
      if(row.p===1 && !claim.gold){claim.gold=true;changed=true;}
      if(row.beat && !claim.rival){claim.rival=true;changed=true;}
    }
    if(changed)save();
  }
  function win(stage,tier,key='stage-'+stage,beat=false){
    sync();
    const claim=state.meetClaims[key]??={};
    const gold=!!tier && !claim.gold, rival=beat && !claim.rival;
    if(tier)state.wins[stage]=(state.wins[stage]||0)+1;
    if(gold){
      claim.gold=true;
      state.bags.push(tier);
      state.coins+=tier==='legendary'?150:65;
    }
    if(rival){claim.rival=true;state.coins+=50;}
    if(tier || rival)save();
    return {gold,rival};
  }
  function claimDaily(day){
    const goals=window.__daily?.cur().list;
    if(state.daily[day] || !goals?.length || !goals.every(x=>x.done))return false;
    state.daily[day]=true;
    state.bags.push('silver');
    return true;
  }
  function dailyBonus(){
    sync();
    if(!claimDaily(calendar().day))return false;
    save();
    return true;
  }
  const count=(v,limit)=>Number.isFinite(v)?Math.max(0,Math.min(limit,Math.floor(v))):0;
  // A trick earns 1 XP, plus 1 for a clean landing. Three tricks open run bonuses.
  function trickPay(n,score,d){
    const clean=count(d.clean,n);
    if(n<3)return {xp:n+clean,coins:0};
    const variety=Math.max(0,count(d.unique,Math.min(n,8))-1);
    const milestones=count(d.checkpoints,4)*2+count(d.challenges,3)*4+(d.personalBest===true?5:0);
    const xp=Math.min(80,Math.min(n,30)+Math.min(20,clean)+variety*2+milestones);
    const coins=Math.min(40,Math.floor(n/3)+Math.floor(clean/3)+variety+Math.floor(milestones/2)+count(score/2000,4));
    return {xp,coins};
  }
  // Cosmetic goals travel with the profile, including the separate Rush page.
  // A switch parks the old tally. No deadline, spend or new currency.
  const targets=[[3,0,0],[6,2,0],[12,4,2],[24,8,3],[40,12,4]];
  function dreamStatus(id=state.dream?.id,tier=state.dream?.tier){
    if(!/^[a-z]+-(?:[0-4]|[a-z]{2})$/.test(id)||!Number.isInteger(tier)||!targets[tier]||state.items.includes(id))return null;
    const track=state.dreamTracks?.[id]||{};
    const places=Array.isArray(track.places)?track.places:[];
    const tasks=targets[tier].map((need,i)=>({
      goal:['Land moves','Clean moves','Different events'][i],
      progress:count([track.moves,track.clean,places.length][i],need),need
    })).filter(t=>t.need);
    const progress=tasks.reduce((v,t)=>v+t.progress,0), need=tasks.reduce((v,t)=>v+t.need,0);
    const nextEvent=tasks[2] && tasks[2].progress<tasks[2].need && names.find(name=>!places.includes(name));
    return {id,tasks,progress,need,ready:progress===need,nextEvent,places};
  }
  function creditDream(app,moves,clean,lesson){
    const goal=dreamStatus();
    if(!moves||!goal||goal.ready)return;
    const track=(state.dreamTracks||={})[goal.id]||={};
    if(lesson){
      // A lesson can only help once per prize, even with unlimited retries.
      const key=app+'-'+lesson.kind+'-'+lesson.id;
      if((track.lessons||=[]).includes(key))return;
      track.lessons.push(key);
    }
    track.moves=count(track.moves,40)+moves;
    track.clean=count(track.clean,12)+count(clean,moves);
    if(!goal.places.includes(app))track.places=goal.places.concat(app);
    return dreamStatus();
  }
  function attend(){
    const {w,day}=calendar();
    if(w.days.includes(day))return;
    w.days.push(day);
    if(w.days.length===3)state.bags.push('silver');
  }
  function remember(app,mode,m){
    const log=state.playLog||=[];
    log.push({app,mode,day:calendar().day,score:m?.points||0,
      step:m?.landed?.find(t=>t.success && !t.clean && !t.fall)?.name});
    if(log.length>16)log.splice(0,log.length-16);
  }
  const lessons=new WeakSet();
  function recordMedals(m,competition){
    const venues=window.Venues;
    const before=venues?.medals(state);
    const summary=window.Mastery?.record(m,competition)||'';
    if(venues){
      const total=venues.medals(state);
      const newVenue=venues.list.filter(v=>v.need>before && v.need<=total).at(-1);
      if(newVenue){
        m.newVenue=newVenue.name;
        return newVenue.name+' unlocked!';
      }
    }
    return summary;
  }
  function record(m,options={}){
    sync();
    if(!m || m.invalid || m.practiceOnly || m.reward || m.lab || m.sandbox || options.party)return;
    const app=m.apparatus==='hbar'?'highbar':m.apparatus;
    if(!names.includes(app))return;
    const counted=(Array.isArray(m.landed)?m.landed:[]).filter(l=>l?.success && !l.fall && l.scored!==false);
    const good=counted.filter(l=>l.clean).length;
    if(m.training){
      if(lessons.has(m))return;
      lessons.add(m);
      const prev=level();
      m.lessonXP=0;
      m.lessonMastery=recordMedals(m,false);
      if(m.training.complete){
        creditDream(app,counted.length,good,m.training);
        state.xp+=m.lessonXP;
        if(level()>prev)state.bags.push('training');
        attend();
        remember(app,'training',m);
        window.Legacy?.record(m,options);
      }
      save();
      return;
    }
    const {day,w,collection,quarter,featured,app:cup}=calendar();
    const prev=level(), bagsBefore=state.bags.length;
    const stars=m.free?0:window.__shell.resStarsN(m);
    const landed=Array.isArray(m.landed)?m.landed.filter(l=>l&&!l.fall&&l.success!==false):[];
    const clean=landed.filter(l=>l.clean && l.scored!==false).length;
    const moves=count(m.scoredMoves??(m.points>0?Math.max(1,landed.length):0),60);
    if(m.free && !moves){
      // Unscored practice can still teach a skill.
      if(landed.length){window.Mastery?.record(m,false);save();}
      return;
    }
    if(!m.free && m.final!=null && !(m.final>0))return;
    const freestyle=m.freestyle && !options.competition ? window.Records?.award(m,app,day,landed) : undefined;
    if(m.freestyle && !freestyle)return;
    const repeat=options.competition && !options.weekly && window.Career?.repeatGold?.();
    const boost=app===featured && (!m.free || moves>=3);
    const merit=m.free?Math.min(3,Math.floor((m.bestCombo||1)/2)):stars;
    const pay=m.free?trickPay(moves,m.points,{clean,unique:m.differentMoves,
      personalBest:freestyle?.newScore || freestyle?.newCombo,
      challenges:freestyle ? Number(freestyle.credited)+freestyle.discoveries.length : 0}):
      {xp:25+merit*10+Math.min(10,clean*2),coins:10+merit*7+(m.mine?10:0)};
    if(repeat){pay.xp=Math.floor(pay.xp/2);pay.coins=Math.floor(pay.coins/2);}
    const reward=m.reward={xp:pay.xp+(boost?15:0),coins:pay.coins,stats:{},bags:[],mastery:'',prev,boost};
    if(freestyle)reward.freestyle=freestyle;
    creditDream(app,m.free?Math.min(moves,counted.length):counted.length,good);
    state.xp+=reward.xp;state.coins+=reward.coins;
    if(!m.free || moves>=3)pairs[app].forEach((k,i)=>{
      const v=Math.min(500-state.stats[k],i?1:2+Number(merit>=2));
      if(v>0){reward.stats[k]=v;state.stats[k]+=v;}
    });
    const bag = t=>state.bags.push(t);
    if(!m.free && ++state.runs%3===0)bag('training');
    attend();
    if(options.weekly && !m.free && app===cup && !w.won){
      w.scores.push(stars);
      w.scores.sort((a,b)=>b-a);
      w.scores.length=Math.min(w.scores.length,3);
      reward.cup=w.scores.reduce((a,b)=>a+b,0);
      if(w.scores.length===3 && reward.cup>=7){w.won=true;bag('gold');reward.cupWin=true;}
    }
    claimDaily(day);
    if(!m.free && !collection.claimed && ++collection.count>=12){
      const id=window.Gear?.season(quarter);
      if(id){
        if(!state.items.includes(id)){state.items.push(id);reward.season=id;}
        else {state.coins+=100;reward.coins+=100;reward.seasonCoins=100;}
        collection.claimed=true;
      }
    }
    if(options.tour && !state.tours[options.tour]){
      state.tours[options.tour]=true;bag('champion');
    }
    reward.mastery=recordMedals(m,!!options.competition);
    remember(app,options.weekly?'cup':options.competition?'career':m.free?'free':'routine',m);
    window.Worlds?.record(m,options);
    window.Rivals?.record(m,options);
    window.Sets?.record(m,options);
    window.Legacy?.record(m,options);
    if(m.newDiamond && !state.diamond){
      state.diamond=true;
      reward.mastery='Diamond · Crystal trail unlocked!';
    }
    reward.level=level();
    if(reward.level>prev)bag('training');
    reward.bags=state.bags.slice(bagsBefore);
    save();
    return reward;
  }
  // Build and Flip Rush run on their own page with the same storage.
  function course(tricks,score,details={}){
    const moves=count(tricks,60);
    if(!moves)return '';
    sync();
    const {xp,coins}=trickPay(moves,score,details);
    const dream=creditDream('rush',moves,details.clean);
    const prev=level();
    state.xp+=xp;state.coins+=coins;
    if(prev<level())state.bags.push('training');
    attend();
    remember('rush','rush');
    window.Legacy?.course(moves,score,details);
    save();
    const caption=dream?' · '+(dream.ready?'Gear ready!':'Gear '+dream.progress+'/'+dream.need):'';
    return ' · +'+xp+' XP'+(coins?' · +'+coins+(coins===1?' coin':' coins'):'')+caption;
  }
  window.Journey={state,sync,record,save,win,creditHistory,dailyBonus,level,bar,calendar,course,dreamStatus};
})();
