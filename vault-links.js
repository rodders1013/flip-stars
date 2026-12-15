// Choose an entry before the approach. After the first stride, the runway
// length, board contact and table turn are already part of the physics.
(() => {
  const entries={
    up:['Height','FrontLayout','FrontFull','Roche'],
    down:['Technique','Half','FrontPike','Pike'],
    left:['Tsukahara','Tsuk','TsukPike','TsukLayout'],
    right:['Yurchenko','YurchenkoTuck','YurchenkoPike','YurchenkoLayout']
  };
  const names={
    Pike:'Piked',Half:'Half turn',
    FrontTuck:'Front tuck',FrontPike:'Front pike',FrontLayout:'Layout',FrontFull:'Front full',
    FrontTuckHalf:'Tuck ½',FrontTuckFull:'Tuck full',FrontLayoutHalf:'Layout ½',
    DoubleFrontPike:'Dbl pike',Roche:'Roche',RocheHalf:'Roche ½',
    Tsuk:'Tuck',TsukPike:'Pike',TsukLayout:'Layout',TsukFull:'Full twist',Kasamatsu:'Kasamatsu',
    YurchenkoTuck:'Tuck',YurchenkoPike:'Pike',YurchenkoLayout:'Layout',YurchenkoFull:'Full twist',
    Yurchenko1_5:'1½ twists',YurchenkoDouble:'Dbl twist'
  };
  const labelsFor=([name,...skills])=>({name,skills,labels:[...skills.map(id=>names[id]),'Finish']});
  const families=Object.fromEntries(Object.entries(entries).map(([dir,line])=>[dir,labelsFor(line)]));
  const entry=id=>/^vaultYurchenko/.test(id)?'right':/^vault(Tsuk|Kasamatsu)/.test(id)?'left':'';
  window.vaultLinks=({family,G,GY,playPad})=>{
    if(G.phase==='choose'){
      const group=families[family];
      if(!group)return null;
      const {name,skills,labels}=group;
      return {name,labels:labels.slice(),action(i,down){
        if(down && G.phase==='choose' && skills[i])G.padCards['vault'+skills[i]].go();
      }};
    }
    const p=G.pass2;
    if(G.phase!=='run' || !p?.live || GY.st.ragdoll)return null;
    const phase=GY.st.phase;
    const labels=playPad.labels('').slice();
    const onRun=phase==='run';
    const landed=p.judged || (p.tookOff && phase!=='air' && phase!=='block');
    // Keep the Board and Table buttons under the same fingers through
    // the hurdle. The shape is already selected by the time the hands block.
    if(onRun && !p.boardGraded)labels[3]='Finish';
    if(landed)labels.fill('');
    if(!landed && p.inSalto){
      const shape=GY.SKILLS[p.salto]?.shape;
      const hold=shape==='layout'?'Straight':shape==='pike'?'Pike':'Tuck';
      if(labels[2]==='Tuck')labels[2]=p.tookOff?'Release':hold;
      if(labels[3]==='Tuck')labels[3]=hold;
    }
    const name=landed?'Landing':onRun?families[entry(p.salto)]?.name||'Sprint':
      p.tookOff?'Flight':p.boardGraded?'Table':phase==='hurdle'?'Hurdle':'Board';
    return {name,labels,action(i,down){
      if(!down || (G.pass2===p && p.live && !landed))playPad.action(i,'',down);
    }};
  };

  // Lateral pushes already control the sprint. Keep the same entry when
  // opening Finish on the runway, including the round-off before Yurchenkos.
  function finishDirection(family,G){
    const running=G.phase==='run';
    const locked=running?entry(G.pass2.salto):'';
    return locked || (running && (family==='right'||family==='left')?'':family);
  }
  window.vaultFinishName=(family,G)=>families[finishDirection(family,G)]?.name||'Finish';
  window.vaultFinishes=(family,{G})=>{
    const dir=finishDirection(family,G);
    let picks;
    if(dir==='left')picks=['Kasamatsu','TsukPike','TsukFull','Tsuk'];
    else if(dir==='right')picks=['YurchenkoDouble','Yurchenko1_5','YurchenkoFull','YurchenkoTuck'];
    else if(dir==='up')picks=['DoubleFrontPike','FrontLayout','RocheHalf','FrontTuck'];
    else if(dir==='down')picks=['FrontTuckFull','FrontTuckHalf','FrontLayoutHalf','Half'];
    else return null; // standard handspring wheel, including the earned Superman
    return picks.map(key=>({id:'vault'+key,label:names[key],big:/Double|Roche|Kasamatsu|1_5/.test(key)}));
  };
})();
