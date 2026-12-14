// Arcade records share the athlete save. Each play session is settled once,
// by Journey.record; reopening a result or a replay only redraws the card.
(() => {
  'use strict';
  const eventKey = app => app === 'hbar' ? 'highbar' : app;
  function best(app) {
    const saved = window.Journey.state.freestyle?.[eventKey(app)];
    return {score:saved?.score || 0, combo:saved?.combo || 0};
  }
  function award(m, app, day, landed) {
    const f = m.freestyle;
    if (!f || !m.free || m.training || m.career || m.competition || m.first) return;
    const scoring = landed.filter(move => move.scored && move.success);
    const distinct = new Set(scoring.map(move => move.name)).size;
    if (!scoring.length || !Number.isSafeInteger(f.score) || f.score <= 0 ||
        f.score !== m.points || f.score !== m.final || !Number.isInteger(f.combo) ||
        f.combo < 0 || f.combo > Math.min(5, distinct)) return;
    const state = window.Journey.state;
    const rec = state.freestyle[app] ||= {score:0,combo:0,secrets:[],challenges:0};
    const newScore = f.score > rec.score, newCombo = f.combo > rec.combo;
    rec.score = Math.max(f.score,rec.score);
    rec.combo = Math.max(f.combo,rec.combo);
    const discoveries = [];
    if (distinct >= 2 && Array.isArray(f.secrets)) {
      for (const name of f.secrets) {
        if (typeof name !== 'string' || !name || rec.secrets.includes(name)) continue;
        rec.secrets.push(name);
        discoveries.push(name);
      }
    }
    const silver = discoveries.length > 0 && rec.secrets.length === discoveries.length;
    if (silver) state.bags.push('silver');
    // One stamp per goal per apparatus each day. Replaying the shortest
    // challenge still earns normal trick XP, but cannot generate unlimited bags.
    const completed = f.completed === true && (
      (f.challenge === 'Two different moves' && distinct >= 2) ||
      (f.challenge === 'Build a ×2 combo' && f.combo >= 2) ||
      (f.challenge === 'One clean move' && f.combo >= 1)
    );
    if (!rec.goals || rec.goals.day < day) rec.goals = {day,claimed:[]};
    const credited = completed && rec.goals.day === day && !rec.goals.claimed.includes(f.challenge);
    if (credited) {
      rec.goals.claimed.push(f.challenge);
      rec.challenges++;
      state.freestyleStamps = ((state.freestyleStamps || 0) + 1) % 3;
      if (!state.freestyleStamps) state.bags.push('training');
    }
    return {newScore,newCombo,discoveries,silver,completed,credited,stamps:state.freestyleStamps || 0};
  }

  const slot=app=>'gymui-shadow-'+eventKey(app);
  function shadow(app,mode){
    try{
      const record=JSON.parse(localStorage.getItem(slot(app)));
      if(record?.score===best(app).score && record.mode===mode && typeof record.clip==='string')return record.clip;
    }catch{}
  }
  function remember(m){
    if(!m.reward?.freestyle || !m.shadow || m.shadow.length>48000 || best(m.apparatus).score!==m.points)return;
    try{localStorage.setItem(slot(m.apparatus),JSON.stringify({score:m.points,mode:m.modeKey,clip:m.shadow}))}catch{}
  }
  function result(m) {
    const { $, esc, star } = window.__shell;
    const { icon } = window;
    const info = m.reward?.freestyle;
    const {score,combo} = best(m.apparatus);
    const session = m.freestyle, chain = info ? session.combo : 0;
    $('#resNew').style.display = info?.newScore || info?.newCombo ? 'inline-block' : 'none';
    $('#resTot').textContent = info ? session.score : 0;
    const stars = info ? (chain >= 4 ? 3 : chain >= 2 ? 2 : 1) : 0;
    $('#resStars').innerHTML = [1,2,3].map(i=>star(i<=stars)).join('');
    $('#resDE').innerHTML = '<span>Points</span><span>Combo ×' + chain + '</span>';
    const metric = (label,value,fresh) => '<div><small>'+label+'</small><b>'+value+'</b>' +
      (fresh ? '<strong>New!</strong>' : '') + '</div>';
    const line = (symbol, title, text) => '<div class="recordLine">'+icon(symbol,28)+'<div><b>'+title+'</b><small>'+text+'</small></div></div>';
    let html = '<div class="recordSheet"><div class="recordBest">' +
      metric('Best score',score.toLocaleString(),info?.newScore) + metric('Best combo','×'+combo,info?.newCombo) + '</div>';
    if (session.challenge) {
      const prize = !info?.completed ? 'Try again' : !info.credited ? 'Done · Already stamped today' :
        info.stamps ? 'Done · '+info.stamps+' / 3 stamps for a bag' : 'Done · Training Bag earned!';
      html += line(info?.completed?'check':'control',esc(session.challenge),prize);
    } else if (!info) html += line('control','Give it a go','Land a move to set a score.');
    const secrets = window.Journey.state.freestyle[eventKey(m.apparatus)]?.secrets || [];
    if (secrets.length) {
      const title = info?.discoveries.length ? 'Secret unlocked!' : 'Secrets found';
      html += line('diamond',title,esc(secrets.join(' · '))+(info?.silver?' · Silver Bag earned!':''));
    } else html += line('gift','Find a secret','Link different moves for a Silver Bag.');
    $('#resSide').innerHTML = html + '</div>';
    if(!m.daily && !m.world && !matchMedia('(prefers-reduced-motion: reduce)').matches && shadow(m.apparatus,m.modeKey)){
      const race=document.createElement('button');
      race.className='btn';race.id='raceBest';
      race.innerHTML=icon('play',23)+'Race my best · '+score.toLocaleString();
      race.onclick=()=>Hub.start(eventKey(m.apparatus),'free','race');
      $('#resSide .recordBest').after(race);
    }
  }
  function lesson(m) {
    const { $, esc } = window.__shell;
    const {kind,title,complete} = m.training;
    $('#resTitle').textContent = complete ? 'Lesson complete!' : 'Training';
    $('#resNew').style.display = 'none';
    $('#resStars').innerHTML = window.icon(complete?'medal':'training',62);
    $('#resTot').textContent = '';
    $('#resDE').innerHTML = '<span>'+esc(title || 'First flip')+'</span>';
    const hints = {combo:'Link the moves in order.',skill:'Try the move again and stick the landing.',
      technique:'Follow the timing cues.',first:'Try your first flip again.'};
    $('#resSide').innerHTML = '<div class="info tip"><span><b>' +
      esc(m.lessonMastery || (complete?'Nice work!':'Keep practising')) + (m.lessonXP?' · +'+m.lessonXP+' XP':'') + '</b><br>' +
      (complete?'Pick another lesson or play again.':hints[kind] || 'Follow the move tips.') + '</span></div>';
  }
  // Reset scores preserves already earned items, secrets and challenge claims.
  if (typeof document !== 'undefined') document.getElementById('yesReset')?.addEventListener('click',()=>{
    const J=window.Journey;
    J.sync();
    for (const [app,rec] of Object.entries(J.state.freestyle)){
      rec.score=rec.combo=0;
      try{localStorage.removeItem(slot(app))}catch{}
    }
    J.save();
  });
  window.Records = {shadow,remember,best, award, result, lesson};
})();
