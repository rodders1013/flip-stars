// Free Play controls. A physical transition always outranks a family request.
// Stable families use fixed slots. Neutral recommendations follow completed skills.
window.LinkedWheel=(()=>{
  const families={
    hbar:{
      up:['Releases','hbKovacs','hbGienger','hbTkatchev'],
      down:['Circles','hbStalder','hbEndo','hbPirouette'],
      left:['Technique','hbGripChange','hbPullover','hbKip'],
      right:['Power','hbTkatchev','hbKipCast','hbKovacs']
    },
    rings:{
      up:['Strength','rgCross','rgSupport','rgLsit'],
      down:['Holds','rgPikeInverted','rgRearLever','rgInverted'],
      left:['Levers','rgFrontLever','rgRearLever','rgLsit'],
      right:['Power','rgInverted','rgSupport','rgCross']
    },
    pbars:{
      up:['Turns','pbHealy','pbDiamidov','pbHandstand'],
      down:['Holds','pbUpper','pbLsit','pbHandstand'],
      left:['Technique','pbBackUprise1','pbLsit','pbFrontUprise1'],
      right:['Power','pbHandstand','pbLsit','pbHealy']
    },
    pommel:{
      up:['Flairs','phFlairs5','phFlairs3','phPress'],
      down:['Scissors','phScissors4','phScissors2','phPress'],
      left:['Transitions','phPress','phScissors2','phFlairs3'],
      right:['Power','phPress','phFlairs3','phScissors2']
    }
  };
  const labels={
    hbCastHS:'Handstand',hbCast:'Cast',hbBackHip:'Back hip',hbFrontHip:'Front hip',hbPullover:'Pullover',
    hbKipCast:'Kip',hbKip:'Kip cast',hbGripChange:'Regrip',hbOneArm:'One arm',hbTriple:'Triple catch',
    rgSupport:'Muscle-up',rgInverted:'Invert',rgPikeInverted:'Pike',rgFrontLever:'Front lever',rgRearLever:'Back lever',
    rgCross:'Iron cross',rgLsit:'L-sit',rgStar:'Star cross',
    pbUpper:'Upper arms',pbHandstandLong:'Long hold',pbBackUprise1:'Back rise',pbFrontUprise1:'Front rise',pbTransfer:'Air transfer',pbLsit:'L-sit',
    phPress:'Handstand',phScissors4:'4 scissors',phScissors2:'Scissors',phFlairs3:'3 flairs',mrFlairs3:'3 flairs',
    phFlairs5:'5 flairs',phHelicopter:'Helicopter'
  };
  const elevated=(app,level)=>level<4?null:({
    hbar:level===5?'hbTriple':'hbOneArm',pbars:'pbTransfer',rings:'rgStar',pommel:'phHelicopter'
  })[app];
  function held(app,state,dir,level){
    if(state==='support')return ['Front support','hbCastHS',dir==='left'||dir==='up'?'hbFrontHip':'hbBackHip','hbCast'];
    if(state==='handstand')return ['Handstand','hbPirouette','hbStalder','hbEndo'];
    if(state==='pbUpper')return ['Upper arms','pbFrontUprise1','pbBackUprise1','pbLsit'];
    const rail=app==='pbars';
    const options=rail?['pbHandstand','pbLsit','pbHealy','pbDiamidov']:['rgSupport','rgInverted','rgCross','rgLsit','rgFrontLever','rgRearLever','rgPikeInverted'];
    const power=elevated(app,level);
    const side=!rail && dir==='left'?['rgFrontLever','rgRearLever','rgPikeInverted']:
      !rail && dir==='right'?['rgCross','rgSupport','rgLsit']:families[app][dir]?.slice(1);
    const choices=[...(side||[]),...options];
    const ids=[...new Set(choices)].filter(id=>id!==state && options.includes(id)).slice(0,3);
    if(power && power!==state && (!dir||dir==='right'))ids[2]=power;
    return [labels[state]||'Handstand',...ids];
  }
  function recommend(app,tier,last,legs){
    if(app==='hbar'){
      if(last==='hbTkatchev')return ['Recatch','hbKovacs','hbGripChange','hbGienger'];
      if(last==='hbGienger'||last==='hbKovacs'||last==='hbTriple')return ['Recatch','hbTkatchev','hbKipCast','hbGripChange'];
      if(last==='hbPirouette'||last==='hbStalder')return ['Circle out','hbEndo','hbKipCast','hbTkatchev'];
      if(tier===2)return ['Giant','hbTkatchev','hbPirouette','hbGienger'];
      if(tier===1)return ['Swing','hbStalder','hbKipCast','hbKip'];
      return ['Hang','hbKipCast','hbPullover','hbGripChange'];
    }
    if(app==='rings'){
      if(tier)return ['Swing','rgInverted','rgSupport','rgPikeInverted'];
      return ['Hang','rgCross','rgSupport','rgFrontLever'];
    }
    if(app==='pbars')return tier?['Swing','pbDiamidov','pbBackUprise1','pbHealy']:['Support','pbHandstand','pbLsit','pbFrontUprise1'];
    if(legs==='flairs')return ['Flairs','phPress','phScissors4','phScissors2'];
    if(legs==='scissors')return ['Scissors','phPress','phFlairs3','phFlairs5'];
    if(legs==='handstand')return ['Handstand','phFlairs5','phFlairs3','phScissors2'];
    return ['Circles','phFlairs5','phFlairs3','phScissors2'];
  }
  function slots(app,{dir='',tier=0,state,last,level,legs,mush}){
    if(state)return held(app,state,dir,level);
    const power=elevated(app,level);
    if(app==='pommel' && mush)return ['Mushroom','phPress','mrFlairs3',power];
    const row=families[app][dir]?.slice()||recommend(app,tier,last,legs);
    if(dir==='right' && app==='hbar'){
      if(tier<2)row[3]=tier?'hbGienger':'hbKip';
      if(tier===0)row[1]='hbPullover';
      if(tier===2 && last==='hbTkatchev')row[1]='hbGienger';
    }
    if(power && (!dir||dir==='right')){
      row[3]=power;
      if(app==='hbar' && level===5 && dir==='right')row[1]='hbOneArm';
    }
    if(!dir && last && row.includes(last)){
      const alternatives=Object.values(families[app]).flatMap(line=>line.slice(1));
      row[row.indexOf(last)]=alternatives.find(id=>!row.includes(id))||last;
    }
    return row;
  }

  class Selector {
    family=''; axis=''; age=0; tier=0; pending=0; dwell=0;
    step(dt,axis,power,locked){
      if(axis!==this.axis){this.axis=axis;this.age=0}
      this.age+=dt;
      // Hysteresis keeps the menu stable through the top and bottom of a swing.
      const next=power>.89?2:power<.14?0:this.tier===2 && power>.67?2:power>.31?1:Math.min(1,this.tier);
      if(this.pending!==next){this.pending=next;this.dwell=0}
      this.dwell+=dt;
      if(locked)return;
      if(this.age>=(axis ? .3 : 1))this.family=axis;
      if(this.dwell>=(next>this.tier ? .5 : 1.15))this.tier=next;
    }
  }
  return {slots,labels,Selector};
})();

// The entry direction may still be held to drive the approach. Only an
// intentional change *after* opening Finish requests a different set.
window.familyFinish=(app,dir,ctx,base,valid)=>{
  const item=(id,label,big=false)=>({id,label,big});
  if(app==='pommel' && ctx.mush)return [item('phPress','Handstand'),item('mrFlairs3','3 flairs'),
    ctx.level>=4?item('phHelicopter','Helicopter',true):null,item('stop','Step off')];
  if(app==='vault')return vaultFinishes(dir,ctx)||base;
  if(!dir)return base;
  const prefix=app==='rings'?'rg':'hb';
  const catalog={
    floor:{
      up:['doubleBack','backPike','backDoubleFull','backTuck'],
      down:['backLayout','frontPike','frontTuck','backTuck'],
      left:['backDoubleFull','backLayout','backFull','backTuck'],
      right:['frontPike','frontTuck','backFull','backTuck']
    },
    pommel:{
      up:['phPress','phFlairs3','phFlairs5','stop'],
      down:['phScissors4','phScissors2','phPress','stop'],
      left:['phFlairs3','phPress','phScissors2','stop'],
      right:['phFlairs5','phScissors4','phPress','stop']
    },
    pbars:{
      up:['pbDoubleBack','pbDoublePike','pbBackLayout','pbDismount'],
      down:['pbBackLayout','pbBackPike','pbBackSalto','pbDismount'],
      left:['pbBackPike','pbBackSalto','pbDoubleBack','pbDismount'],
      right:['pbDoublePike','pbDoubleBack','pbBackLayout','pbDismount']
    }
  };
  const list=catalog[app]?.[dir]||({
    up:['DoubleBack','DoublePike','DoubleLayout','Flyaway'],
    down:['FlyawayLayout','FlyawayPike','FlyawayHalf','Flyaway'],
    left:['DoubleFull','FlyawayHalf','FullTwist','Flyaway'],
    right:['FullIn','DoubleLayout','DoubleBack','Flyaway']
  })[dir].map(name=>prefix+name);
  const names={DoubleBack:'Double',DoublePike:'Dbl pike',DoubleLayout:'Dbl layout',FullIn:'Full-in',
    Flyaway:'Tuck',FlyawayPike:'Pike',FlyawayHalf:'Half twist',FullTwist:'Full twist',DoubleFull:'Dbl twist',
    FlyawayLayout:'Layout',Dismount:'Step off',BackSalto:'Back tuck',BackPike:'Pike',BackLayout:'Layout',
    backDoubleFull:'Dbl twist',backFull:'Full twist',backTuck:'Tuck',frontTuck:'Front tuck',frontPike:'Front pike',
    doubleBack:'Double',backPike:'Pike',backLayout:'Layout',stop:'Step off'};
  const row=list.map(id=>item(id,LinkedWheel.labels[id]||names[id.replace(/^(hb|rg|pb)/,'')],/Double|double|FullIn/.test(id)));
  if(dir==='right' && base[0]?.super)row[0]=base[0];
  return row.every(o=>o.label && valid(o.id))?row:base;
};
