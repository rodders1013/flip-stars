// Snapshot before Journey reads the athlete. Keep restore points out of exports.
(() => {
  'use strict';
  const previous = 'flipstars.previous.v2';
  const owned = key => /^(?:gymui-[\w-]+|floor-[\w:-]+|fs-(?:build-v1|pad-v1|free-ctl|ghosts|ghost-[\w-]+|rush-(?:combo|links|control|best)|endless-best|trick-best))$/.test(key);
  const read = () => Object.fromEntries(Object.keys(localStorage).filter(owned).sort().map(k=>[k,localStorage.getItem(k)]));
  const snapshot = data => ({game:'flip-stars',v:2,at:new Date().toISOString(),data});
  const object = x => !!x && typeof x==='object' && !Array.isArray(x);
  function check(ok){if(!ok)throw Error('Invalid Flip Stars save')}
  function validate(save){
    check(save?.game==='flip-stars' && [1,2].includes(save.v) && object(save.data));
    const entries=Object.entries(save.data);
    check(entries.length && entries.length<=512);
    for(const [k,raw] of entries){
      check(owned(k) && typeof raw==='string');
      if(k==='fs-free-ctl' || k==='fs-rush-control')continue;
      const x=JSON.parse(raw,(key,val)=>{
        check(!['__proto__','constructor','prototype'].includes(key));
        if(typeof val==='number')check(Number.isFinite(val));
        return val;
      });
      if(k==='gymui-journey'){
        check(object(x) && Number.isFinite(x.xp) && x.xp>=0 && Number.isFinite(x.coins) && x.coins>=0);
        for(const key of ['bags','items'])if(key in x)check(Array.isArray(x[key]) && x[key].every(v=>typeof v==='string'));
        for(const key of ['stats','mastery','weeks','daily','freestyle','equipped','wins','meetClaims','tours','seasons'])
          if(key in x)check(object(x[key]));
      }
      if(k==='gymui-career')check(object(x) && Number.isInteger(x.season) && x.season>=0 && x.season<9 &&
        Number.isInteger(x.comp) && x.comp>=0 && x.comp<(x.season===8?1:3) && Array.isArray(x.log));
      if(k==='gymui-s')check(object(x) && (x.name===undefined || typeof x.name==='string'));
      if(k==='gymui-lessons')check(Array.isArray(x) && x.every(v=>typeof v==='string'));
    }
    return save;
  }
  async function checksum(data){
    const text=JSON.stringify(Object.entries(data).sort(([a],[b])=>a<b?-1:a>b?1:0));
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
  }
  function replace(data){
    for(const key of Object.keys(localStorage))if(owned(key) && !(key in data))localStorage.removeItem(key);
    for(const [key,value] of Object.entries(data))localStorage.setItem(key,value);
  }
  function restore(save){
    validate(save);
    const old=read();
    const next=save.v===1?{...old,...save.data}:save.data;
    // Reserve space before replacing anything. A quota error must leave the current athlete playable.
    localStorage.setItem(previous,JSON.stringify(snapshot(old)));
    try{replace(next)}catch(e){replace(old);throw e}
  }
  function last(){
    const copy=JSON.parse(localStorage.getItem(previous));
    return copy && validate(copy);
  }
  let recovered=false;
  try{
    const now=read();
    if(Object.keys(now).length){
      try{validate(snapshot(now))}
      catch{
        const copy=last();
        if(copy){
          for(const [key,raw] of Object.entries(now)){
            try{validate(snapshot({[key]:raw}))}
            catch{if(copy.data[key]){localStorage.setItem(key,copy.data[key]);recovered=true}}
          }
        }
      }
    }
  }catch{}
  // Refresh on leaving the page, never in the middle of an attempt or after an import.
  let restoring=false;
  addEventListener('pagehide',()=>{
    if(restoring || recovered)return;
    try{
      const data=read();
      const point=last();
      // Keep an undo window after imports and resets, then rotate on a later visit.
      if(data['gymui-journey'] && (!point || Date.now()-Date.parse(point.at)>86400000))
        localStorage.setItem(previous,JSON.stringify(validate(snapshot(data))));
    }catch{}
  });
  function mount(){
    const el=document.getElementById('grown'), toast=message=>window.__shell.toast(message);
    const row=document.createElement('div');
    row.id='bkRow';row.className='row';
    row.innerHTML='<button class="btn" id="bkSave">Save a backup</button><button class="btn" id="bkLoad">Load a backup</button><button class="btn" id="bkUndo" hidden>Restore previous save</button><input type="file" id="bkFile" accept=".json,application/json" hidden>';
    el.appendChild(row);
    const button=id=>document.getElementById(id);
    try{
      const point=last();
      if(point){
        button('bkUndo').hidden=false;
        button('bkUndo').onclick=()=>apply(last());
      }
    }catch{}
    if(!recovered){
      try{
        const data=read();
        if(!localStorage.getItem(previous) && data['gymui-journey'] && JSON.parse(data['gymui-journey']).xp>0)
          localStorage.setItem(previous,JSON.stringify(validate(snapshot(data))));
      }catch{}
    }
    if(recovered)toast('Recovered progress from your previous save.');
    function apply(save){
      const name=JSON.parse(save.data['gymui-s']||'{}').name || 'Gymnast';
      const xp=JSON.parse(save.data['gymui-journey']||'{}').xp;
      const date=new Date(save.at);
      if(!confirm('Load '+name+(xp!=null?' · '+xp+' XP':'')+(isNaN(date)?'':' · '+date.toLocaleString())+'? Your current progress will be kept as the previous save.'))return;
      try{restore(save);restoring=true;location.reload()}
      catch{toast('Could not load. Check storage space.')}
    }
    button('yesReset').addEventListener('click',()=>{
      try{
        localStorage.setItem(previous,JSON.stringify(validate(snapshot(read()))));
        button('bkUndo').hidden=false;
        button('bkUndo').onclick=()=>apply(last());
      }catch{}
    },true);
    button('bkSave').onclick=async()=>{
      try{
        const save=validate(snapshot(read()));
        save.checksum=await checksum(save.data);
        const name='flip-stars-'+save.at.slice(0,10)+'.json';
        const file=new File([JSON.stringify(save)],name,{type:'application/json'});
        try{
          if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'Flip Stars save'});return}
        }catch(e){if(e.name==='AbortError')return}
        const a=document.createElement('a');
        a.href=URL.createObjectURL(file);a.download=name;document.body.append(a);a.click();
        setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},30000);
      }catch{toast('Could not save. Check your game data.')}
    };
    button('bkLoad').onclick=()=>button('bkFile').click();
    button('bkFile').onchange=async e=>{
      const f=e.target.files[0];e.target.value='';if(!f)return;
      try{
        check(f.size<=16*1024*1024);
        const save=validate(JSON.parse(await f.text()));
        if(save.v===2)check(save.checksum===await checksum(save.data));
        apply(save);
      }catch{toast('Backup damaged or unsupported. Progress unchanged.')}
    };
  }
  document.addEventListener('DOMContentLoaded',mount);
})();
