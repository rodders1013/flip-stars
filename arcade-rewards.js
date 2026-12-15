// Arcade outfits and scenery overlay the player's normal kit for one run.
// Ownership follows the stamps. Only the player's opt-outs need storage.
(() => {
  'use strict';
  const items = [
    {id:'chalk',at:1,name:'Comet chalk',icon:'spin',description:'Mint chalk trails'},
    {id:'burst',at:7,name:'Nova burst',icon:'star',description:'Gold rings and stars on landing'},
    {id:'suit',at:11,name:'Solar suit',icon:'power',description:'Coral lightning outfit'},
    {id:'kit',at:15,name:'Tidal kit',icon:'swing',description:'Teal mats and gold equipment'},
    {id:'arena',at:18,name:'Eclipse Arena',icon:'space',description:'Compete under a solar eclipse'}
  ];
  const key='gymui-arcade-rewards';
  function hidden(){
    try {
      const ids=JSON.parse(localStorage.getItem(key));
      if(Array.isArray(ids))return new Set(ids);
    } catch {}
    return new Set();
  }
  function on(item){
    return item.at<=ArcadeRecords.count() && !hidden().has(item.id);
  }
  function toggle(item){
    if(item.at>ArcadeRecords.count())return false;
    const off=hidden();
    if(!off.delete(item.id))off.add(item.id);
    try { localStorage.setItem(key,JSON.stringify([...off])); }
    catch { return on(item); }
    return !off.has(item.id);
  }
  function gear(base){
    const off=hidden(), count=ArcadeRecords.count();
    const active=Object.fromEntries(items.map(({id,at})=>[id,at<=count && !off.has(id)]));
    const result={...base};
    if(active.chalk)result.arcadeChalk='#7dffeb';
    if(active.burst)Object.assign(result,{arcadeBurst:true,landing:'#ffcd36'});
    if(active.suit){
      result.arcadeSuit={top:0xff4931,shorts:0x331269,sock:0xfff4c6};
      result.wrist='#ffcf3b';
    }
    if(active.kit)result.arcadeKit=true;
    if(active.arena)result.arcadeArena=true;
    return result;
  }
  const eclipse={
    id:'eclipse',name:'Eclipse Arena',sky:['#080931','#40216b','#fa765e'],
    carpet:0x412a99,border:0xffbf35,surround:0x241346,
    stands:[0x361659,0x581a78,0x992245,0xc56353],
    board:['#70217e','#152368','#a91d55','#38125b']
  };
  function venue(gear,selected){
    const v=gear?.arcadeArena?eclipse:selected;
    return gear?.arcadeKit?{...v,carpet:0x097b84,border:0xffbf35,line:0xfff4c6,strip:0x53ffdc}:v;
  }
  function equipment(gear,set){
    if(!gear?.arcadeKit)return;
    const palette={mat:0x097b84,matSupp:0x164363,runway:0x12738b,body:0x00afae,
      pad:0xffb326,board:0x29dbc4,mark:0xfff4c6,metal:0xe08a27,wood:0xffd779,
      steel:0xffce61,strap:0x066978,pommel:0xffdf96};
    for(const [name,color] of Object.entries(palette))set(name,color);
  }
  window.ArcadeRewards={items,on,toggle,gear,venue,equipment};
})();
