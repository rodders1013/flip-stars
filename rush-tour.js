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
  const bits=[1,2,4];
  const saved=()=>{
    let raw;
    try { raw=JSON.parse(localStorage.getItem(key)); } catch {}
    const badges={},records={};
    let total=0;
    for(const {id} of worlds){
      badges[id]=(Number(raw?.badges?.[id])||0)&7;
      records[id]=Math.max(0,Math.floor(Number(raw?.records?.[id]))||0);
      total+=bits.filter(b=>badges[id]&b).length;
    }
    const current=worlds.find(w=>w.id===raw?.current && total>=w.need)?.id||'gym';
    return {badges,records,total,current};
  };
  const write=data=>{
    try {localStorage.setItem(key, JSON.stringify(data));return true;} catch {return false;}
  };
  class Tour {
    static worlds=worlds;
    static saved=saved;
    static select(id){
      const data=saved();
      if(!worlds.some(w=>w.id===id && data.total>=w.need))return false;
      data.current=id;
      write(data);
      return true;
    }
    constructor(id){
      this.world=worlds.find(w=>w.id===id)||worlds[0];
      const data=saved();
      this.guest=data.total<this.world.need;
      this.before=data.badges[id];
      this.intro=!this.guest&&!data.total;
      this.goals=['Land 2 different moves',this.world.skill,'Link '+this.world.combo+' clean moves'];
      this.completed=0;
      this.sections=[];
      this.starTime=0;
      this.highlight=null;
    }
    evaluate(run){
      // Rush handles repetition, skill validity and automated moves before here.
      this.completed=(run.unique.size>=2?1:0) |
        (this.world.kit.some(s=>run.apparatus.has(s))?2:0) |
        (run.best>=this.world.combo?4:0);
    }
    goal(){
      if(this.guest)return 'Friend’s course';
      return this.goals[bits.findIndex(b=>!((this.before|this.completed)&b))] || 'All badges earned';
    }
    finish(score){
      if(this.summary)return this.summary;
      const {id}=this.world;
      const data=saved(), old=data.badges[id], unlocked=data.total;
      const fresh=this.guest?0:this.completed&~old;
      data.badges[id]|=fresh;
      data.total+=bits.filter(b=>fresh&b).length;
      const record=score>data.records[id];
      if(record)data.records[id]=score;
      const ok=!(fresh||record)||write(data);
      const next=worlds.find(w=>w.need>data.total);
      const openedWorlds=worlds.filter(w=>w.need>unlocked&&w.need<=data.total);
      const opened=openedWorlds[0];
      return this.summary={fresh,mask:data.badges[id],record,best:data.records[id],next,opened,openedWorlds,total:data.total,ok};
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
      const kit=['tramp',...this.world.route];
      if(lap){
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
        const c=20+i*15+(i===0&&!lap?0:Math.floor(rnd()*3)-1);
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
