// Tour badges are milestones, not currency. Each can be earned once per world.
// A friend can always load a course, even before they unlock its world.
(function(root){
  const key='gymui-rush-tour';
  const worlds=[
    {id:'gym',need:0,combo:4,skill:'Clean trick on the trampoline',kit:['tramp'],route:['rings','vault','pbars','mush']},
    {id:'beach',need:1,combo:5,skill:'Clean vault',kit:['vault'],route:['tramp','vault','bar','tramp']},
    {id:'jungle',need:3,combo:6,skill:'Clean trick on rings',kit:['rings'],route:['rings','bar','mush','rings']},
    {id:'snow',need:5,combo:7,skill:'Clean trick on pommel',kit:['mush'],route:['vault','mush','vault','pbars']},
    {id:'candy',need:8,combo:8,skill:'Clean trick on P-bars',kit:['pbars'],route:['pbars','tramp','rings','vault']},
    {id:'space',need:11,combo:10,skill:'Clean trick on high bar',kit:['bar'],route:['bar','tramp','pbars','bar']}
  ];
  // One specialist trial and a scored final beyond each world's three badges.
  // A cup changes the appearance of the collectible stars, never their value.
  const series=[
    ['Club Gym','Milo',10000,'Land 5 different moves','Ruby',0xff4766,'Mix up your tricks','Bounce'],
    ['Sunny Beach','Kai',16000,'Two trampoline skills','Lagoon',0x25e4ff,'Bounces refill more Flow','Spring'],
    ['Jungle Ruins','Nico',22000,'Two skills on rings','Jade',0x52ff79,'Charge swings faster','Swing'],
    ['Snowy Peaks','Sven',26000,'Collect 9 stars','Ice',0xc6f9ff,'Stars refill Flow','Circle'],
    ['Candy Land','Pip',33000,'Three different stations','Berry',0xff64df,'Extra spring on beds','Swing'],
    ['Space Station','Ari',40000,'Two high bar skills','Nova',0xc887ff,'More time to shape flips','Swing']
  ];
  worlds.forEach((w,i)=>{
    const [name,rival,target,trial,prize,color,perk,tip]=series[i];
    Object.assign(w,{name,rival,target,trial,prize,color,perk,tip});
  });
  const bits=[1,2,4];
  const saved=()=>{
    let raw;
    try { raw=JSON.parse(localStorage.getItem(key)); } catch {}
    const badges={},records={},quests={},misses={};
    let total=0;
    for(const {id} of worlds){
      badges[id]=(Number(raw?.badges?.[id])||0)&7;
      quests[id]=badges[id]===7 && [1,2].includes(raw?.quests?.[id]) ? raw.quests[id] : 0;
      misses[id]=Math.max(0,Math.min(2,Number(raw?.misses?.[id])|0));
      records[id]=Math.max(0,Math.floor(Number(raw?.records?.[id]))||0);
      total+=bits.filter(b=>badges[id]&b).length;
    }
    const current=worlds.find(w=>w.id===raw?.current && total>=w.need)?.id||'gym';
    const trail=worlds.find(w=>w.id===raw?.trail && quests[w.id]===2)?.id;
    return {badges,records,total,current,quests,misses,trail};
  };
  const write=data=>{
    try {localStorage.setItem(key, JSON.stringify(data));return true;} catch {return false;}
  };
  class Tour {
    static worlds=worlds;
    static saved=saved;
    static suggest(){
      const data=saved();
      if(!data.total)return;
      const tour=new Tour(data.current);
      return {title:'Rush · '+tour.world.name,tip:tour.goal()};
    }
    static wear(id){
      const data=saved();
      if(id && data.quests[id]!==2)return false;
      data.trail=id;
      return write(data);
    }
    static select(id){
      const data=saved();
      if(!worlds.some(w=>w.id===id && data.total>=w.need))return false;
      data.current=id;
      write(data);
      return true;
    }
    constructor(id,practice=false){
      this.world=worlds.find(w=>w.id===id)||worlds[0];
      const data=saved();
      this.guest=data.total<this.world.need;
      this.before=data.badges[id];
      this.stage=data.quests[id]||0;
      this.practice=practice;
      this.drill=practice && (this.before&1) && !(this.before&2);
      this.trail=worlds.find(w=>w.id===data.trail);
      this.special=new Set();
      this.pending=bits.findIndex(b=>!(this.before&b));
      this.trialMet=false;
      this.score=0;
      this.count=0;
      this.intro=!this.guest&&!data.total;
      this.goals=['Land 2 different moves',this.world.skill,'Link '+this.world.combo+' clean moves'];
      this.completed=0;
      this.sections=[];
      this.starTime=0;
      this.highlight=null;
    }
    evaluate(run,score=0,stars=0,skill,station){
      this.score=score;
      const {id,kit}=this.world;
      const special=id==='beach'?'tramp':kit[0];
      if(skill && station===special)this.special.add(skill);
      this.count=id==='gym'?run.unique.size:id==='snow'?stars:
        id==='candy'?run.apparatus.size:this.special.size;
      this.trialMet ||= this.count>=(id==='gym'?5:id==='snow'?9:id==='candy'?3:2);
      // Rush handles repetition, skill validity and automated moves before here.
      this.completed=(run.unique.size>=2?1:0) |
        (this.world.kit.some(s=>run.apparatus.has(s))?2:0) |
        (run.best>=this.world.combo?4:0);
    }
    goal(){
      if(this.guest)return 'Friend’s course';
      if(this.practice && this.success())return 'Ready for a real run!';
      if(this.drill)return 'Try '+this.world.tip+' on approach';
      if(this.before!==7)return this.goals[bits.findIndex(b=>!((this.before|this.completed)&b))] || 'Final trial unlocked!';
      if(this.stage===0)return this.trialMet?'Final unlocked!':this.world.trial+(this.count?' · '+this.count:'');
      if(this.stage===2)return 'Cup won · Beat your best';
      if(this.success())return 'Rival beaten!';
      if(this.score>this.world.target)return 'Land a different move';
      return 'Beat '+this.world.rival+' · '+this.world.target.toLocaleString();
    }
    success(){
      if(this.before!==7)return !!(this.completed&bits[this.pending]);
      return this.stage===0?this.trialMet:this.score>this.world.target && (this.completed&1)!==0;
    }
    finish(score){
      if(this.summary)return this.summary;
      const {id}=this.world;
      const data=saved(), old=data.badges[id], unlocked=data.total;
      this.score=score;
      if(this.practice)return this.summary={practice:true,passed:this.success()};
      const fresh=this.guest?0:this.completed&~old;
      const step=!this.guest && this.before===7 && this.stage===data.quests[id] &&
        this.stage<2 && this.success();
      const won=step && this.stage===1;
      if(step)data.quests[id]++;
      if(won)data.trail=id;
      if(!this.guest && (step||fresh))data.misses[id]=0;
      else if(!this.guest && score>0 && this.stage<2)data.misses[id]=Math.min(2,data.misses[id]+1);
      data.badges[id]|=fresh;
      data.total+=bits.filter(b=>fresh&b).length;
      const record=score>data.records[id];
      if(record)data.records[id]=score;
      const ok=!(fresh||record||step||score>0)||write(data);
      const next=worlds.find(w=>w.need>data.total);
      const openedWorlds=worlds.filter(w=>w.need>unlocked&&w.need<=data.total);
      const opened=openedWorlds[0];
      return this.summary={step,won,help:!this.guest && data.misses[id]>=2 && this.stage<2,fresh,mask:data.badges[id],record,best:data.records[id],next,opened,openedWorlds,total:data.total,ok};
    }
    // Each 100 m stretch gives floor, trampoline, swing, vault and precision
    // space to breathe. Each world has a distinct order, then seeded variations.
    generate(at,rnd,put,star){
      const start=at-4, lap=start/100;
      const trail=(pos,n,y,h,step=1.5)=>{
        for(let i=0;i<n;i++)star(start+pos+i*step, y+h*Math.sin(Math.PI*i/(n-1)));
      };
      const section=(z,title,icon)=>this.sections.push({z:start+z,title,icon});
      section(0,lap?'Tumble strip':'Warm-up','training');
      trail(4,3,1.35,.55);
      trail(10,4,1.4,.7);
      const kit=this.drill?Array(5).fill(this.world.kit[0]):['tramp',...this.world.route];
      if(lap && !this.drill){
        for(let i=kit.length-1;i>0;i--){
          const j=Math.floor(rnd()*(i+1));
          [kit[i],kit[j]]=[kit[j],kit[i]];
        }
        if(lap%2===0)kit[2]='steps';
      }
      const zones={
        tramp:['Bounce zone','up'],bar:['High swing','spin'],rings:['Ring swing','power'],
        vault:['Vault run','next'],pbars:['Parallel bars','training'],mush:['Pommel spin','spin'],
        steps:['Precision steps','medal']
      };
      kit.forEach((type,i)=>{
        const c=(this.drill?12:20)+i*15+(i===0&&!lap?0:Math.floor(rnd()*3)-1);
        const pos=start+c;
        section(c-6,...zones[type]);
        if(type==='tramp'){
          put({t:type,c:pos,doubleBed:true});put({t:type,c:pos+1,secondHalf:true});
          trail(c+.5,3,2.3,.95,1.1);
        }else if(type==='steps'){
          [1,2,1].forEach((h,j)=>put({t:'block',c:pos+j,h}));
          trail(c+.5,3,1.8,.8,1);
        }else{
          put({t:type,c:pos});
          star(pos-2,1.45);
          star(pos+(type==='pbars'?4:2),type==='mush'?1.75:2.4);
          star(pos+5,1.95);
        }
      });
      section(87,'Showstopper','trophy');
      trail(89,4,1.5,.95);
      trail(96,3,1.4,.65);
      return at+100;
    }
    section(metres){
      while(this.sections.length>1&&this.sections[1].z<=metres)this.sections.shift();
      return this.sections[0];
    }
  }
  root.RushTour=Tour;
})(globalThis);
