// Routine Studio uses the existing wheel and gesture command set. Shared codes
// contain only an ordered list of moves, a challenge score and a check digit.
(() => {
  'use strict';
  const key='gymui-studio';
  const sh=window.__shell;
  const {esc}=sh;
  const ids=['jump','splitJump','straddleJump','starJump','tuckJump',
    'roundoff','backHandspring','frontHandspring','backTuck','frontTuck','backLayout','backPike','handstand'];
  const command=id=>Signatures.command(id);
  const name=id=>command(id).name;
  const valid=line=>Array.isArray(line) && line.length>=2 && line.length<=5 &&
    line.every(id=>ids.includes(id)) && new Set(line).size===line.length;
  const title=s=>String(s||'').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,22)||'Club classic';
  const scoreOK=(n,len)=>Number.isInteger(n) && (n===0 || n>=60*len && n<=100*len && (n-60*len)%40===0);
  const check=s=>[...s].reduce((n,c)=>(n*7+c.charCodeAt(0))%31,13).toString(32).toUpperCase();
  function encode(line,score=0) {
    if (!valid(line) || !scoreOK(score,line.length)) return '';
    const letters=line.map(id=>String.fromCharCode(65+ids.indexOf(id))).join('');
    const part='F1-'+letters+'-'+score;
    return part+'-'+check(part);
  }
  function decode(raw) {
    const s=String(raw).trim().toUpperCase();
    const m=/^F1-([A-M]{2,5})-(0|[1-5][0-9]{2})-([0-9A-V])$/.exec(s);
    if (!m || check(s.slice(0,-2))!==m[3]) return;
    const line=[...m[1]].map(c=>ids[c.charCodeAt(0)-65]);
    if(valid(line) && scoreOK(+m[2],line.length))return {name:'Friend’s routine',line,target:+m[2]};
  }
  function library() {
    let raw;
    try { raw=JSON.parse(localStorage.getItem(key)); } catch {}
    if(!Array.isArray(raw))return [];
    return raw.filter(x=>valid(x?.line)).slice(0,6).map(({name,line,target,best})=>{
      const item={name:title(name),line};
      if (scoreOK(target,line.length))item.target=target;
      if (best?.score && scoreOK(best.score,line.length) && Number.isInteger(best.ms) && best.ms>0)
        item.best={score:best.score,ms:best.ms,clip:typeof best.clip==='string'&&best.clip.length<=100000?best.clip:''};
      return item;
    });
  }
  function write(rows) {
    try { localStorage.setItem(key,JSON.stringify(rows)); return true; }
    catch { return false; }
  }
  const same=(a,b)=>a?.join(',')===b?.join(',');
  function earned() {
    const learnt=Mastery.lessons('floor').filter(m=>m.tier!=='Start').map(m=>m.id);
    return ids.filter(id=>learnt.includes(id));
  }
  const dialog=document.createElement('dialog');
  dialog.id='routineStudio';
  dialog.setAttribute('aria-labelledby','studioTitle');
  document.body.appendChild(dialog);
  const $=s=>dialog.querySelector(s);
  const button=(action,art,label,style='')=>
    '<button type="button" class="'+style+'" data-studio="'+action+'">'+(art?icon(art,22):'')+label+'</button>';
  let draft,last,editing,watching=false,ghost=true;
  const linked=(line)=>line.map(id=>esc(name(id))).join(' · ');
  const fresh=()=>({name:'My routine',line:[]});
  const metadata=r=>(r.best?'Best '+r.best.score+' · ':'')+r.line.length+' moves';
  function tile() {
    const games=document.getElementById('games');
    if (!games || games.querySelector('[data-studio="open"]'))return;
    const n=earned().length;
    const tile=document.createElement('button');
    tile.type='button';
    tile.dataset.studio='open';
    tile.innerHTML=icon(n>=2?'spin':'lock',29)+'<span>Routine Studio<small>'+
      (n<2?'Land two Floor moves · '+n+'/2':'Build your own Floor routine')+'</small></span>'+icon('next',22);
    tile.onclick=open;
    games.append(tile);
  }
  function draw(heading,content,footer,back='back') {
    dialog.innerHTML='<header>'+button(back,'next','<span>Back</span>','studioBack')+
      '<h2 id="studioTitle">'+heading+'</h2></header><div class="studioBody">'+content+
      '</div><footer>'+footer+'</footer>';
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function preview(id) {
    const slot=$('.studioView');
    if(!slot || !id)return;
    if(window.GP)GP.live(slot,sh.S,{look:'arena',anim:'skill',skill:{id,name:name(id),app:'floor'},restart:true});
    else slot.innerHTML=sh.gym(sh.S,'arena');
  }
  function open() {
    Journey.sync();
    const skills=earned(),rows=library();
    if (skills.length<2) {
      const line=skills.length?[skills[0],skills[0]==='roundoff'?'jump':'roundoff']:['jump','roundoff'];
      draw('Routine Studio',
        '<article class="studioIntro"><div class="studioView"></div><div><small>FLOOR · '+skills.length+' / 2</small><h3>'+(skills.length?'One more move':'Land two moves')+'</h3>'+
        '<p>Build a routine from your own tricks. Beat your best or challenge a friend.</p>'+
        '<b>'+linked(line)+'</b></div></article>',
        button('unlock','play',skills.length?'Link these moves':'Learn both','studioGold'),'close');
      draft={name:'First line',line};
      preview(line.at(-1));
      return;
    }
    const recent=Signatures.read().last;
    const idea=valid(recent) && recent.every(x=>skills.includes(x))?recent:
      ['roundoff','backHandspring','backTuck',...skills].filter((x,i,a)=>skills.includes(x)&&a.indexOf(x)===i).slice(0,3);
    if (!rows.length) {
      draft={name:'Club classic',line:idea};
      edit();
      return;
    }
    const cards=rows.map((r,i)=>'<article class="studioCard"><button data-studio="view" data-index="'+i+'">'+
      '<span><b>'+esc(r.name)+'</b><small>'+linked(r.line)+'</small></span>'+
      '<strong>'+(r.best?icon('trophy',21)+r.best.score:metadata(r))+'</strong>'+icon('next',18)+'</button></article>').join('');
    draw('My routines','<div class="studioRows">'+cards+'</div>'+
      (rows.length===6?'<p>Six saved. Remove one to make space.</p>':''),
      button('import','share','Enter code')+(rows.length<6?button('new','build','New routine','studioGold'):''),'close');
  }
  function edit(saved=false) {
    editing=saved?draft.line.slice():null;
    const skills=earned(),rows=library();
    draw('Build a routine',
      '<div class="studioGrid"><div class="studioHero">'+
      '<div class="studioView"></div><label>Routine name<input id="studioName" maxlength="22" autocomplete="off" value="'+esc(draft.name)+'"></label>'+
      '<div class="studioLine"></div></div><div class="studioPick"><h3>Choose 2 to 5 moves</h3><p>Tap in order. Tap again to remove.</p>'+
      '<div class="studioMoves">'+skills.map(id=>'<button type="button" data-move="'+id+'"><i></i>'+esc(name(id))+'</button>').join('')+'</div>'+
      '<p class="studioHelp">Land more Floor moves to add them here.</p></div></div>',
      button('import','share','Enter code')+button('save','check','Save routine','studioGold'),library().length?'back':'close');
    $('.studioMoves').onclick=e=>{
      const id=e.target.closest('[data-move]')?.dataset.move;
      if (!id)return;
      if(draft.line.includes(id)) draft.line=draft.line.filter(v=>v!==id);
      else if(draft.line.length<5) draft.line.push(id);
      update(id);
    };
    function update(active) {
      for(const el of dialog.querySelectorAll('[data-move]')) {
        const i=draft.line.indexOf(el.dataset.move);
        el.setAttribute('aria-pressed',i>=0);
        el.querySelector('i').textContent=i>=0?i+1:'+';
        el.disabled=i<0 && draft.line.length>=5;
      }
      $('.studioLine').textContent=draft.line.length?draft.line.map(name).join(' · '):'Pick your first move';
      const saveButton=$('[data-studio=save]');
      const changed=!same(editing,draft.line);
      const duplicate=changed && rows.some(row=>same(row.line,draft.line));
      const full=changed && !duplicate && rows.length>=6;
      saveButton.disabled=!valid(draft.line)||full;
      saveButton.lastChild.textContent=duplicate?'Open saved':editing && changed?'Save copy':'Save routine';
      $('.studioHelp').textContent=full?'Remove a routine to make room.':duplicate?'You’ve already saved this line.':
        editing && changed?'Your original routine stays saved.':
        skills.length===ids.length?'All 13 moves landed!':'Land more Floor moves with the wheel or gestures.';
      preview(active);
    }
    update(draft.line.at(-1)||skills[0]);
  }
  function save() {
    if(!valid(draft.line) || !draft.line.every(id=>earned().includes(id)))return;
    const input=$('#studioName');
    const rows=library(), old=rows.find(r=>same(r.line,draft.line));
    if (old && !same(editing,draft.line)){draft=old;return view()}
    if (rows.length>=6 && !old)return error('Six routines saved. Remove one first.');
    draft={...old,line:draft.line,name:title(input?.value || old?.name || draft.name)};
    if(!write([draft,...rows.filter(r=>r!==old)]))return error('Storage full. Free some space to save.');
    view();
  }
  function error(text) {
    let note=$('[role=alert]');
    if(!note){note=document.createElement('p');note.setAttribute('role','alert');$('footer').before(note)}
    note.textContent=text;
  }
  function view() {
    const skills=earned(),ready=draft.line.every(id=>skills.includes(id));
    const saved=library().some(r=>same(r.line,draft.line));
    const best=draft.best;
    const wins=draft.target?'<p>Friend’s score · '+draft.target+'</p>':'';
    const actions=saved?button('edit','build','Edit')+button('share','share','Code')+button('delete','erase','Remove'):'';
    const challenge=best?'<p>Your best · '+best.score+' pts · '+(best.ms/1000).toFixed(1)+'s</p>':'';
    draw(esc(draft.name),'<div class="studioGrid"><div class="studioHero"><div class="studioView"></div>'+
      '<small>FLOOR · '+draft.line.length+' MOVES</small>'+challenge+wins+
      (best?.clip && !matchMedia('(prefers-reduced-motion:reduce)').matches?
        '<label class="studioGhost"><input type="checkbox" '+(ghost?'checked':'')+'> Show my best ghost</label>':'')+
      '</div><div><ol class="studioSteps">'+draft.line.map((id,i)=>'<li><button data-studio="preview" data-index="'+i+'">'+
      '<i>'+(i+1)+'</i><span>'+esc(name(id))+'</span>'+icon(skills.includes(id)?'play':'lock',19)+'</button></li>').join('')+'</ol>'+
      '<div class="studioTools">'+actions+'</div>'+
      (ready?'<p>100 for clean · 60 for a step</p>':'<p>Learn the locked moves to perform.</p>')+'</div></div>',
      button('learn','training','Learn')+(ready?button('perform','play','Perform','studioGold'):''));
    const cb=$('.studioGhost input');
    if(cb)cb.onchange=()=>{ghost=cb.checked};
    select(0);
  }
  function select(i) {
    for(const b of dialog.querySelectorAll('.studioSteps button'))b.setAttribute('aria-pressed',+b.dataset.index===i);
    preview(draft.line[i]);
  }
  function launch(action) {
    if(!valid(draft.line))return;
    if(action==='perform' && !draft.line.every(id=>earned().includes(id)))return;
    const steps=draft.line.map(id=>({id,pad:command(id).button,dir:command(id).dir}));
    dialog.close();
    Hub.lesson('floor',{kind:'combo',id:'studio',title:draft.name,steps,
      studio:{action,best:draft.best,ghost,challenge:draft.target||0}});
  }
  function back() {
    sh.setRoute('free');
    sh.setHist(['home']);
    sh.show('arcade',false);
    open();
  }
  function finish(m,plan) {
    const {action,challenge}=plan.studio;
    const line=plan.steps.map(s=>s.id);
    const run=m.performance;
    const moves=(m.landed||[]).slice(-line.length);
    const validRun=valid(line) && m.training.complete && run?.steps?.length===line.length &&
      line.every((id,i)=>run.steps[i].id===id && moves[i]?.id===id && moves[i].success && !moves[i].fall);
    if (!validRun) { Journey.record(m); back(); return; }
    const clean=moves.filter(s=>s.clean).length;
    const score=60*line.length+40*clean, ms=run.steps.at(-1).ms;
    const race=action==='perform';
    if (race && moves.every(move=>move.scored)) {
      // Credit only the completed manual line. Extra attempts and previews
      // cannot increase the score or trigger a daily, stamp or record.
      const result={apparatus:'floor',free:true,landed:moves,points:score,final:score,
        differentMoves:line.length,scoredMoves:line.length};
      Journey.record(result);
      m.reward=result.reward;
    } else Journey.record(m);
    const rows=library(),old=rows.find(r=>same(r.line,line));
    const pb=old?.best;
    const better=race && (!pb || score>pb.score || score===pb.score && ms<pb.ms);
    draft={line,name:old?.name||title(plan.title),target:challenge||old?.target||0,best:pb};
    if (better) draft.best={score,ms,clip:run.clip};
    const stored=(rows.length<6 || old) && write([draft,...rows.filter(r=>r!==old)]);
    last={run,score,clean,ms,better,race,stored,xp:m.reward?.xp||0};
    sh.setRoute('free'); sh.setHist(['home']); sh.show('arcade',false);
    results();
  }
  function results() {
    const {score,clean,ms,better,race,stored,xp}=last;
    const challenge=draft.target;
    const target=challenge && race ? '<p>'+ (score>challenge?'You beat the challenge!':score===challenge?'You matched your friend!':'Friend’s score · '+challenge)+'</p>':'';
    draw(esc(draft.name),'<div class="studioGrid"><div class="studioHero studioWon">'+icon(race?'trophy':'medal',60)+
      '<h3>'+(race?(better?'New best!':'Routine landed!'):'Ready to perform!')+'</h3><strong>'+(race?score+' pts':clean+' clean')+'</strong>'+
      '<p>'+(race?clean+' / '+draft.line.length+' clean · '+(ms/1000).toFixed(1)+'s':'Follow the moves on your own.')+'</p>'+target+
      (xp?'<p>+'+xp+' XP</p>':'')+'</div><div><h3>Watch a highlight</h3><ol class="studioSteps">'+
      last.run.steps.map((s,i)=>'<li><button data-studio="clip" data-index="'+i+'">'+icon('play',18)+'<span>'+esc(name(s.id))+'</span><b>'+(s.clean?'Clean':'Step')+'</b></button></li>').join('')+
      '</ol><div class="studioTools">'+button('watch','camera','Full replay')+button('share','share','Code')+'</div></div></div>'+
      (!stored?'<p role="alert">Run unsaved. Free up a routine slot or storage.</p>':''),
      button('back','skills','Routines')+button('perform','play',race?'Beat my best':'Perform','studioGold'));
  }
  function replay(index) {
    const steps=last.run.steps;
    const first=steps[index]||steps[0], final=steps[index]||steps.at(-1);
    dialog.close();watching=true;
    sh.show('play',false);
    document.getElementById('play').classList.add('ready');
    if(!sh.E()?.replay({start:Math.max(0,first.start-3),end:final.end+5})) {
      returnFromReplay();
      error('That clip has expired.');
    }
  }
  function returnFromReplay() {
    if(!watching)return false;
    watching=false;
    sh.show('arcade',false);
    results();
    return true;
  }
  function codes(send) {
    const value=send?encode(draft.line,draft.best?.score||0):'';
    const back=send?($('[data-studio=watch]')?'results':'return'):'back';
    draw(send?'Challenge a friend':'Enter a code','<div class="studioCode">'+icon('friends',66)+
      '<h3>'+(send?'Share the moves':'Play a friend’s routine')+'</h3><p>'+
      (send?'The code includes the moves and best score. Your name stays private.':'Paste a Floor routine code here.')+
      '</p><input id="studioCode" aria-label="Routine code" maxlength="20" autocomplete="off" spellcheck="false" autocapitalize="characters" '+
      (send?'readonly':'')+' value="'+value+'" placeholder="F1-…"></div>',
      send?button('copy','copy','Copy code','studioGold'):button('load','play','Open routine','studioGold'),
      back);
    $('#studioCode').onclick=e=>e.target.select();
  }
  dialog.onclick=async e=>{
    const btn=e.target.closest('[data-studio]');
    if(!btn)return;
    const action=btn.dataset.studio, i=+btn.dataset.index;
    switch(action){
      case 'close':return dialog.close();
      case 'back':return open();
      case 'new':draft=fresh();return edit();
      case 'view':draft=library()[i];if(draft)view();else open();return;
      case 'preview':return select(i);
      case 'save':return save();
      case 'edit':return edit(true);
      case 'learn':case 'perform':case 'unlock':return launch(action);
      case 'watch':case 'clip':return replay(i);
      case 'delete':return draw('Remove routine?','<h3>'+esc(draft.name)+'</h3><p>Your personal best for this routine will also be removed.</p>',
        button('return','next','Keep')+button('remove','erase','Remove'));
      case 'remove':
        if(!write(library().filter(r=>!same(r.line,draft.line))))return error('Could not remove your routine.');
        return open();
      case 'import':return codes(false);
      case 'share':return codes(true);
      case 'return':return view();
      case 'results':return results();
      case 'copy':{
        const code=$('#studioCode');
        code.select();
        try{await navigator.clipboard.writeText(code.value);btn.textContent='Copied!'}
        catch{error('Select the code and tap Copy.')}
        return;
      }
      case 'load':{
        const imported=decode($('#studioCode').value);
        if(!imported)return error('Check the code and try again.');
        const old=library().find(r=>same(r.line,imported.line));
        if(!old && library().length===6)return error('Remove a saved routine to make space.');
        draft={...old,...imported,name:old?.name||imported.name};
        return view();
      }
    }
  };
  document.getElementById('yesReset')?.addEventListener('click',()=>{
    const rows=library();
    if(rows.some(r=>r.best))write(rows.map(({best,...item})=>item));
  });
  window.Studio={open,tile,finish,back,returnFromReplay,encode,decode};
  if(document.querySelector('#arcade.on'))tile();
})();
