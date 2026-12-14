// One buffered skill at a time. The apparatus controllers own grips, flight,
// contacts and landings. Input changes the next skill, never the current pose.
window.createRushStations = function createRushStations(api) {
  const {gym, queue, com, input, award, flash} = api;
  const player = () => typeof api.P === 'function' ? api.P() : api.P;
  const spec = {
    bar: ['hbSwing', 'hbGiant', 'hbFlyaway'],
    rings: ['rgSwing', 'rgInverted', 'rgFlyaway'],
    pbars: ['pbSwing', 'pbHandstand', 'pbRunOff'],
    mush: ['phCircles', 'phScissors', 'phPass'],
    tramp: ['boing', 'trampFront', 'boing'],
    vault: ['vaultHandspring', 'vaultFrontTuck', 'vaultTsuk']
  };
  const labels = {
    bar: ['Swing', 'Giant', 'Fly off'],
    rings: ['Swing', 'Invert', 'Fly off'],
    pbars: ['Swing', 'Handstand', 'Jump off'],
    mush: ['Circle', 'Scissors', 'Flank off'],
    tramp: ['Bounce', 'Front flip', 'Jump off'],
    vault: ['Spring', 'Front flip', 'Tsuk']
  };
  // Only the wheel assigns momentum to the stick. Gestures, balloons and
  // older challenge codes keep their original explicit move bindings.
  const wheel = {
    bar: [['hbTkatchev','Tkatchev'],['hbKipCast','Kip']],
    rings: [['rgInverted','Invert'],['rgLsit','L-sit']],
    pbars: [['pbHandstand','Handstand'],['pbLsit','L-sit']],
    mush: [['phFlairs','Flairs'],['phScissors','Scissors']]
  };
  const allowed = {
    bar: /^hb(KipCast|Giant|Swing|Tkatchev|Flyaway|DoubleBack|FullTwist)/,
    rings: /^rg(Swing|Lsit|Cross|Inverted|PikeInverted|Flyaway|DoubleBack)/,
    pbars: /^pb(Swing|Handstand|Lsit|RunOff)$/,
    mush: /^ph(Circles|Scissors|Flairs|Pass)$/,
    tramp: /^(boing|tramp|tuckJump$)/,
    vault: /^vault/
  };
  let st, lastBed;
  function leave() {
    if (st?.originals) {
      for (const [id,base] of st.originals) st.skills[id]=base;
    }
    if (st && player()?.station === st) player().station = null;
    st = null;
  }
  function begin(p) {
    st = {p, type:p.t, phase:'approach', idle:0, power:.18, ready:false};
    player().station = st;
  }
  function queued() {
    const id=st?.buffer?.id || st?.choice?.id;
    if (!id) return '';
    if (id==='boing') return st.leaving || st.buffer?.exit ? 'Jump off' : 'Bounce';
    return gym().SKILLS[id].name;
  }
  function status(dir='') {
    if (!st || st.exiting) return null;
    const {type, power} = st;
    const buttons = labels[type].slice();
    if (type === 'bar' && power >= .9) buttons[2] = 'Double off';
    if (type === 'tramp' && power >= .8) buttons[1] = 'Double';
    if (wheel[type] && api.motion?.()) {
      buttons[0]=wheel[type][0][1];
      buttons[1]=type==='rings' && dir?'Cross':wheel[type][1][1];
      const hint = st.leaving ? 'Open to land' : st.driving ?
        (type==='bar' && st.giant ? 'Giant · Pick a trick' : 'Pick a trick') :
        type==='mush'?'Hold a side to circle':'Hold a side to swing';
      return {type,power,labels:buttons,hint};
    }
    if (dir) {
      if (type==='bar' && st.giant) buttons[1]='Release';
      if (type==='rings') { buttons[0]='L-sit'; buttons[1]='Cross'; }
      if (type==='tramp') {
        buttons[0]='Tuck jump';
        buttons[1]=power>=1?'Triple':power>=.8?'Double twist':'Twist';
      }
      if (type==='pbars') buttons[1]='L-sit';
      if (type==='mush') buttons[1]='Flairs';
      if (type==='vault') buttons[1]='Full twist';
    }
    const hint = type === 'vault' ? 'Pick your vault' :
      st.leaving ? 'Open to land' :
      type === 'bar' && st.giant ? '↑ + Giant to catch' :
      type === 'rings' ? (power < .55 ? '↑ + Swing for L-sit' : '↑ + Invert for cross') :
      type === 'tramp' ? (power >= 1 ? '↑ + Double for triple' : power < .4 ? '↑ + Bounce to tuck' : '↑ + Flip to twist') :
      type === 'mush' ? '↑ + Scissors for flairs' :
      type === 'pbars' ? '↑ + Handstand for L-sit' : 'Try a giant swing';
    return {type, power, labels:buttons, hint};
  }
  function move(id, exit=false) {
    const opts = {swings:1, n:1, hold:1.5, kick:()=>.6+.4*(st?.power ?? 1)};
    if (id === 'phPass') opts.n = .5;
    if (id === 'phScissors') opts.n = 2;
    if (/Swing$/.test(id)) opts.amp = .86 + .72*st.power;
    if (exit || st.type==='tramp') opts.input = input();
    if (st.type==='tramp') {
      // A private copy lets each jump target the middle of this bed without
      // changing takeoff speeds in the builder or the timed run.
      st.skills ??= gym().SKILLS;
      st.originals ??= new Map();
      if (!st.originals.has(id)) st.originals.set(id,st.skills[id]);
      const base=st.originals.get(id), p=st.p, power=st.power;
      if (id==='boing') opts.shape='layout';
      const bounce=(4.5+power*2.1)*(gym().mode.tol>1 ? Math.sqrt(1.18) : 1);
      const vy = id==='boing' || id==='tuckJump' ? bounce*(api.region?.()==='candy'?1.12:1) : base.vy + .38*power;
      st.skills[id] = {...base, *run(def,o,ctx) {
        const dist = p.c + (exit ? 3.1 : .95) - com().p[2];
        const vz = Math.max(-1.6, Math.min(3.5, dist * gym().kit.G / (2 * vy * gym().mode.power)));
        return yield* base.run({...base, vy, vyR:vy, vz, vzR:vz}, o, ctx);
      }};
    }
    return {id,opts};
  }
  function enter(stop) {
    if (st) return true;
    if (!['mount','vault','pbars','mush'].includes(stop.kind)) return false;
    const {p,at} = stop, z=com().p[2], g=gym();
    begin(p);
    const to = (target,speed=4.6) => ({id:'run',opts:{to:target,speed}});
    const approach = target => target-z > .4 ? [to(target)] : [];
    if (stop.kind==='mount') {
      if (p.t==='bar') g.useBar(api.bars()[p.c]); else g.useRings(api.rings()[p.c]);
      queue(...approach(at-1.15),p.t==='bar'?'hbFlowMount':'rgFlowMount');
    } else if (p.t==='vault') {
      const v = api.vaultGeo(p);
      g.useVault({tableY:v.H, tableZ:v.tableZ, tableLength:v.tableL, tableWidth:.95,
        boardZ:v.boardZ, boardY:.12, matY:.2, matZ:v.matZ0});
      st.phase='vault';
      queue(to(v.boardZ,6.2),move('vaultHandspring',true));
    } else if (p.t==='pbars') {
      g.usePBars(api.pbars()[p.c]);
      st.phase='pbars';
      queue(...approach(at),'pbRunOn');
    } else {
      const m = api.mush()[p.c];
      // Use the low trainer's real anchors as a pair of close handles.
      st.trainer = {...m,horse:false,lean:Math.atan2(m.standBack,m.height+.56)};
      g.useMushroom(st.trainer);
      st.phase='mush';
      queue(...approach(at),move('phCircles'));
    }
    return true;
  }
  function schedule(id,exit,chosen) {
    st.auto=null;
    if (chosen) st.choice={id,power:st.power};
    if (exit) st.leaving=id;
    queue(move(id,exit));
  }
  function act(kind, a={}) {
    if (!st) return false;
    if (st.exiting) return !(kind==='button' && gym().canMorph && gym().st.phase==='air');
    if (st.leaving) return true;
    const t=st.type, g=gym();
    let index=kind==='button'?a.index: kind==='go'||kind==='back'?2:
      ['flip','handstand','spin'].includes(kind)?1:0;
    let id=kind==='trick'?a.id:spec[t][index];
    if (kind==='button' && index<2 && wheel[t] && api.motion?.()) {
      id=t==='rings' && a.dir && index===1?'rgCross':wheel[t][index][0];
    } else if (kind!=='trick') {
      if (t==='bar' && index===1 && st.giant && (a.power>=.5 || a.loops>1 || kind==='handstand')) id='hbTkatchev';
      const held=a.power>=.5;
      if (t==='tramp' && index===0 && held) id='tuckJump';
      if (t==='tramp' && index===1) {
        if (held) id=st.power>=1?'trampTriple':st.power>=.8?'trampDoubleFull':'trampFull';
        else if (st.power>=.8) id='trampDoubleF';
      }
      if (t==='rings' && held && index!==2) id=index===0?'rgLsit':'rgCross';
      if (t==='pbars' && (kind==='tap' || (a.dir && index===1))) id='pbLsit';
      if (t==='mush' && a.dir && index===1) id='phFlairs';
      if (t==='vault' && a.dir && index===1) id='vaultFull';
      if (t==='bar' && index===2 && st.power>=.9) id='hbDoubleBack';
    }
    if (!allowed[t].test(id) || !g.SKILLS[id]) return true;
    st.idle=0;
    const jungle=api.region?.()==='jungle' && (t==='rings'||t==='bar');
    st.power=Math.min(1,st.power+(jungle ? .26 : .13)+.16*(a.power??.5));
    const exit = t==='vault'||(t==='tramp'?index===2:/Flyaway|DoubleBack|FullTwist|RunOff|Pass/.test(id));
    if (!st.ready && t!=='vault') st.buffer={id,exit};
    else if (t==='vault') {
      const v=g.kit.queue.find(x=>/^vault/.test(x.id));
      if (!v) return true;
      v.id=id;
      player().q=g.kit.queue.map(x=>x.id);
      st.choice={id,power:st.power};
    } else schedule(id,exit,true);
    flash(g.SKILLS[id].name);
    return true;
  }
  function event(ev) {
    if (!st) return;
    if (ev.type==='fall' || ev.type==='skipped') { leave(); return; }
    if (ev.type==='skillStart') {
      const id=ev.id;
      if (id==='run') return;
      if (!allowed[st.type].test(id) && !/FlowMount$|^pbRunOn$/.test(id)) return;

      // Reserve a single reward per movement per station. The game still
      // requires a successful physics result before paying it.
      if (st.auto===id) {
        st.auto=null;
        st.pumped=true;
        if (!st.paid.has(id)) {
          st.paid.add(id);
          award(id,st.power,st.type,false);
        }
      }
      if (st.choice?.id===id) {
        award(id,st.choice.power,st.type,id===st.leaving && st.type!=='vault');
        st.choice=null;
      }
      if (id===st.leaving || st.type==='vault') {
        st.exiting=true;
        if (st.type!=='vault') st.phase='dismount';
        return;
      }
      if (id==='hbGiant') st.giant=true;
      if (id==='hbTkatchev') st.giant=false;
      if (/FlowMount$/.test(id)) st.phase='hang';
      st.ready=true;
      if (st.buffer) {
        const {id,exit}=st.buffer;
        st.buffer=null;
        schedule(id,exit,true);
      }
    }
    // Once the low mount has taken both grips, switch to linked pommel
    // technique. The fixed anchors and contact surface remain unchanged.
    if (st.trainer && ev.type==='hands') st.trainer.horse=true;
    if (ev.type==='result') {
      const r=ev.result;
      if (r.missed || r.landing==='fall' || (st.exiting && r.id===st.leaving) || /^vault/.test(r.id)) { leave(); return; }
      if (/Swing$|Circles$|boing|Giant/.test(r.id)) st.power=Math.min(1,st.power+.13);
      if (r.id==='hbTkatchev' && r.release) flash('Caught!');
    }
  }
  function tick(dt) {
    const g=gym();
    if (!g || g.st.ragdoll || g.st.phase==='getup') { if(st)leave(); return; }
    if (!st) {
      const c=com(), air=g.st.phase==='air' && c.v[1]<0;
      if (!air && g.busy) return;
      const tile=api.trampNear(air ? player().zLand ?? c.p[2] : c.p[2]);
      const p=tile?.secondHalf ? {...tile,c:tile.c-1} : tile;
      if (!p || Math.abs(p.c-(lastBed??-100))<2) return;
      lastBed=p.c;
      begin(p);
      st.phase='bounce';
      queue(move('boing'));
      return;
    }

    if (st.exiting) {
      if (!g.busy) leave();
      return;
    }
    if (!st.ready) { if (!g.busy) leave(); return; }
    st.idle+=dt;
    if (st.leaving) return;
    const stick=wheel[st.type] && api.motion?.();
    if (stick) {
      st.driving=Math.abs(stick.x)>.32;
      if (st.driving) {
        st.idle=0;
        if (!g.kit.queue.length && !st.choice) {
          const id=st.type==='bar' && st.pumped?'hbGiant':spec[st.type][0];
          st.paid??=new Set();
          st.auto=id;
          queue(move(id));
        }
        return;
      }
      // Cancel only our own pending stroke. A trick chosen by the other
      // thumb, or any skill already in progress, must finish normally.
      if (st.auto && !st.choice && g.kit.queue[0]?.id===st.auto) {
        g.clearQueue();
        player().q=[];
        st.auto=null;
      }
      if (st.idle<7) return;
    }
    if (st.idle>=7) { schedule(spec[st.type][2],true,false); return; }
    // Queue ahead of touchdown and front support so the motor can transfer
    // directly into the next bounce or circle without standing up in between.
    if (!g.kit.queue.length && !st.choice) schedule(spec[st.type][0],false,false);
  }
  return {enter,event,tick,act,status,queued,active:()=>!!st,reset(){leave();lastBed=null;}};
};
