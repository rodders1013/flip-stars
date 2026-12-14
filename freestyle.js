// Arcade goals observe judged moves. They never change a score or start a skill.
(() => {
  const recipes = {
    floor: [
      ['Spring loaded', /^roundoff$/, /^backHandspring$/, /^back(Tuck|Layout|Pike)$/],
      ['Sky high', /^(jump|starJump|splitJump|straddleJump|tuckJump)$/, /^roundoff$/, /^backTuck$/],
      ['Fast forward', /^frontHandspring$/, /^front(Tuck|Pike)$/]
    ],
    pommel: [
      ['Orbit', /Circles$/, /Flairs/],
      ['Crosscut', /Scissors/, /Circles$/]
    ],
    rings: [
      ['Still air', /^rg(Support|Inverted|PikeInverted)$/, /^rg(Flyaway|Live|DoubleBack)/],
      ['Iron will', /^rg(Support|Inverted|PikeInverted)$/, /^rg(FrontLever|RearLever|Cross|Lsit)$/]
    ],
    vault: [
      ['New heights', /^vaultHandspring$/, /^vault(Full|Half|Front)/],
      ['Switch lanes', /^vault(Handspring|Full|Half|Front)/, /^vault(Tsuk|Yurchenko)/]
    ],
    pbars: [
      ['Rise and shine', /^pbLsit$/, /^pbHandstand/],
      ['Stick the exit', /^pb(Handstand|Lsit|Healy|Diamidov)/, /^pb(Dismount|Back|Double)/]
    ],
    hbar: [
      ['Launch pad', /^hb(Kip|Giant)/, /^hb(Flyaway|Double|Full|Live)/],
      ['High voltage', /^hbKip/, /^hb(Giant|Tkatchev)/]
    ]
  };
  const goals = [
    {label:'Two different moves', target:2, read:f=>f.different?.size || 0},
    {label:'Build a ×2 combo', target:2, read:f=>f.best},
    {label:'One clean move', target:1, read:f=>Number(f.best>0)},
  ];
  const chip = document.createElement('button');
  chip.id = 'arcadeGoal';
  chip.type = 'button';
  chip.hidden = true;
  chip.setAttribute('aria-live', 'polite');
  document.getElementById('top').after(chip);
  const label = document.createElement('span');
  const count = document.createElement('b');
  const swap = document.createElement('span');
  swap.setAttribute('aria-hidden','true');
  chip.append(swap, label, count);
  let current, fp, noticeTimer, daily;

  // An exhibition goal replaces the optional stamp goal, including in Crazy.
  let exhibition=null;
  function cup(spec,hits=[],best){
    if(!spec&&!exhibition)return;
    exhibition=spec;
    if(!spec){attach(fp);return}
    const valid=hits.filter(m=>m.success&&!m.fall&&m.scored!==false);
    const progress=spec.kind==='different'?new Set(valid.map(m=>m.name)).size:
      spec.kind==='clean'?valid.filter(m=>m.clean).length:
      spec.kind==='combo'?Math.min(best,valid.length):Number(valid.some(m=>m.id===spec.id));
    const done=progress>=spec.need;
    chip.hidden=false;
    swap.hidden=true;
    chip.disabled=true;
    chip.title='';
    label.textContent=done?'Cup goal hit':spec.label;
    count.textContent=done?'Pause to finish':progress+'/'+spec.need;
    chip.classList.toggle('won',done);
    chip.setAttribute('aria-label',label.textContent+' '+count.textContent);
  }
  function paint() {
    if(exhibition)return;
    if (!current) return;
    if(daily){
      const combo=daily.k==='combo';
      const progress=combo?fp.best:daily.k==='score'?fp.points:daily.k==='variety'?fp.different?.size||0:
        daily.k==='neat'?fp.log.filter(l=>l.pts && l.clean).length:daily.prog;
      const done=daily.done||progress>=daily.need;
      swap.hidden=true;
      label.textContent=combo?'Build a ×'+daily.need+' combo':daily.txt;
      count.textContent=done?'Done':progress+'/'+daily.need;
      chip.classList.toggle('won',done);
      chip.disabled=true;
      chip.title='';
      chip.setAttribute('aria-label',label.textContent+' '+count.textContent);
      return;
    }
    const goal = goals[current.index];
    const canPick = !fp.scoredMoves;
    const records = current.records || !goal;
    const done = goal && goal.read(fp) >= goal.target;
    swap.hidden = !canPick;
    if (canPick && !swap.firstChild) swap.innerHTML = window.icon('spin',16);
    const values = current.notice || (!goal && canPick ? ['No goal','Off'] : records
      ? ['Best ' + Math.max(fp.points,current.score), '×' + Math.max(fp.best,current.combo)]
      : [goal.label, done ? 'Done' : goal.read(fp) + '/' + goal.target]);
    label.textContent = values[0];
    count.textContent = values[1];
    chip.classList.toggle('won', !!current.notice || !!done && !records);
    chip.disabled = !canPick && !goal;
    chip.title = canPick ? 'Tap to change goal or play without one' : !goal ? 'Best score and combo' : records ? 'Show goal' : 'Show best score and combo';
    chip.setAttribute('aria-label', values.join(' ') + '. ' + chip.title);
  }
  chip.onclick = () => {
    if (!current) return;
    if (!fp.scoredMoves) current.index = (current.index + 1) % (goals.length + 1);
    else current.records = !current.records;
    current.notice = null;
    paint();
  };
  function attach(f) {
    clearTimeout(noticeTimer);
    fp = f;
    current = fp?.arcade;
    chip.hidden = !current && !exhibition;
    if (current) { current.notice = null; paint(); }
  }
  function start(f, app, previous = {}, target=null) {
    daily=target;
    if (f) {
      const combo = Number(previous?.combo) || 0;
      // Offer an unstamped goal first, using the athlete save's local calendar.
      const now = new Date();
      const today = Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()) / 86400000);
      const claimed = previous?.goals?.day === today && Array.isArray(previous.goals.claimed)
        ? previous.goals.claimed : [];
      const order = combo >= 2 ? [1,0,2] : [0,1,2];
      const index = order.find(i=>!claimed.includes(goals[i].label)) ?? order[0];
      f.arcade = {app, combo, score:Number(previous?.score)||0,
        known:new Set(Array.isArray(previous?.secrets) ? previous.secrets : []),
        index, recent:[], discoveries:[]};
    }
    attach(f);
  }
  function notice(title, badge) {
    current.notice = [title,badge];
    paint();
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => {
      if (current) { current.notice = null; paint(); }
    }, 2400);
  }
  // A landed partial sequence can suggest the next input without playing it.
  function suggest(recent){
    if(current.app!=='floor' || !goals[current.index])return;
    // Prefer the longest match, so jump + round-off leads to Sky high.
    for(let n=recent.length;n>0;n--){
      for(const [name,...sequence] of recipes.floor){
        if(n<sequence.length && !current.known.has(name) && recent.slice(-n).every((id,i)=>sequence[i].test(id)))
          return Signatures.ids.find(id=>sequence[n].test(id));
      }
    }
  }
  function land(move) {
    if (!current) return;
    // A setup swing between Kip and Giant must not break High voltage.
    // The fifth circle extends the first, as a linked giant extends a giant.
    if(move.automatic && move.success &&
       (/Swing$/.test(move.id) || move.id==='phCircles5' || move.repeat))return;
    const recent = current.recent;
    current.suggestion=null;
    if (!move.scored || move.repeat || !move.success) { recent.length = 0; return; }
    recent.push(move.id);
    if (recent.length > 3) recent.shift();
    for (const [name, ...sequence] of recipes[current.app] || []) {
      if (current.known.has(name) || recent.length < sequence.length) continue;
      const offset = recent.length - sequence.length;
      if (!sequence.every((pattern,i)=>pattern.test(recent[offset+i]))) continue;
      current.known.add(name);
      current.discoveries.push(name);
      notice(name,'Secret!');
      return;
    }
    current.suggestion=suggest(recent);
  }
  function update(f) {
    if (!current || f !== fp) return;
    if (current.score && fp.points > current.score && !current.beatScore) {
      current.beatScore = true;
      if (!current.notice) notice('New best',fp.points);
    }
    if (current.combo && fp.best > current.combo && !current.beatCombo) {
      current.beatCombo = true;
      if (!current.notice) notice('Best combo','×'+fp.best);
    }
    paint();
  }
  function result() {
    if (!current) return;
    const goal = daily || exhibition ? null : goals[current.index];
    return {score:fp.points, combo:fp.best, challenge:goal?.label || '',
      completed:!!goal && goal.read(fp) >= goal.target, secrets:current.discoveries.slice()};
  }
  window.Freestyle = {cup,start, attach, update, land, result, goal(target){daily=target;paint()}};
})();
