/*
  Flip Stars: sound effects and music for Build and Endless (build.html).
  Load after gymsound.js. It needs no calls from the page: it watches window.__build
  (the gymnast's events, P and E) and the play HUD, and plays sounds for what happens.
  All sounds are made in code with Web Audio (our own work, no licence needed).
  Respects the game's sound setting (gymui-s.snd === false means silent).
*/
(function () {
  'use strict';
  const GS = window.GymSound;
  if (!GS || !GS.define) { console.warn('buildsound: gymsound.js (with define) must load first'); return; }

  // ---------- the sound setting ----------
  let on = true;
  const readSetting = () => { try { on = (JSON.parse(localStorage.getItem('gymui-s') || '{}').snd) !== false; } catch (e) { on = true; } };
  readSetting();
  addEventListener('storage', e => { if (!e.key || e.key === 'gymui-s') { readSetting(); if (!on) GS.music(null); else want = null; } });
  const play = (n, o) => { if (on) GS.play(n, o); };
  GS.setVolume('music', 0.42);

  // ---------- sounds ----------
  const PENTA = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
  const D = GS.define;
  D('bs.jump', (t, o, K) => { K.tone(t, 0.13, { type: 'triangle', f: 300, f2: 720, peak: 0.16 }); K.whoosh(t, 0.3, 500, 1800, 0.16, 0); });
  D('bs.flip', (t, o, K) => {
    const n = Math.max(1, Math.min(3, o.n || 1));
    for (let i = 0; i < n; i++) K.whoosh(t + i * 0.26, 0.42, 450 + i * 120, 2600 + i * 500, 0.32, i % 2 ? 0.25 : -0.25);
    K.tone(t, 0.22 + n * 0.08, { type: 'triangle', f: 420, f2: 900 + n * 250, peak: 0.07 });
  });
  D('bs.more', (t, o, K) => { [84, 88, 91, 96, 100].forEach((m, i) => K.tone(t + i * 0.045, 0.16, { f: K.mtof(m), peak: 0.08 })); K.whoosh(t, 0.4, 900, 4000, 0.18, 0); });
  D('bs.land', (t, o, K) => { const p = Math.min(1, 0.35 + (o.impact || 3) / 10); K.thump(t, 80, 0.75 * p, 0.22); K.slap(t, 2400, 0.22 * p); });
  D('bs.stick', (t, o, K) => { K.fmBell(t + 0.02, K.mtof(88), 0.7, 0.1); K.fmBell(t + 0.11, K.mtof(95), 0.9, 0.1); K.tone(t + 0.11, 0.5, { f: K.mtof(107), peak: 0.03 }); });
  D('bs.fall', (t, o, K) => {
    K.tone(t, 0.5, { f: 1300, f2: 260, peak: 0.09, glide: 0.5 });                              // slide whistle down
    K.thump(t + 0.42, 60, 0.9, 0.35); K.noise(t + 0.42, 0.4, { type: 'lowpass', f: 500, f2: 100, peak: 0.4 });
    K.tone(t + 0.45, 0.25, { type: 'square', f: 190, f2: 95, lp: 700, peak: 0.12 });            // bonk
    K.voices(t + 0.5, 1.4, { vowel: [450, 800, 2400], bend: 1.0, end: 0.75, lo: 130, hi: 260, n: 10, peak: 0.03 });
  });
  D('bs.up', (t, o, K) => { K.tone(t, 0.07, { type: 'triangle', f: K.mtof(72), peak: 0.12 }); K.tone(t + 0.09, 0.12, { type: 'triangle', f: K.mtof(79), peak: 0.12 }); });
  D('bs.boing', (t, o, K) => {
    const c = K.ctx, osc = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(110, t); osc.frequency.exponentialRampToValueAtTime(460, t + 0.12); osc.frequency.exponentialRampToValueAtTime(330, t + 0.5);
    lfo.frequency.value = 17; lg.gain.setValueAtTime(70, t); lg.gain.exponentialRampToValueAtTime(2, t + 0.5);
    lfo.connect(lg); lg.connect(osc.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    osc.connect(g); g.connect(K.sfx); osc.start(t); lfo.start(t); osc.stop(t + 0.6); lfo.stop(t + 0.6);
    K.thump(t, 70, 0.45, 0.15);
  });
  D('bs.grab', (t, o, K) => { K.slap(t, 1900, 0.5); K.tone(t, 0.5, { f: 232, f2: 228, peak: 0.14 }); K.tone(t, 0.3, { f: 611, peak: 0.04 }); });
  D('bs.ringsgrab', (t, o, K) => { K.slap(t, 1700, 0.45); [2637, 3136, 2349].forEach((f, i) => K.tone(t + i * 0.05, 0.3, { f, peak: 0.03 })); });
  D('bs.swing', (t, o, K) => K.whoosh(t, 0.8, 260, 1700, 0.3, K.rnd(-0.3, 0.3)));
  D('bs.release', (t, o, K) => K.whoosh(t, 0.35, 700, 3000, 0.22, 0));
  D('bs.hands', (t, o, K) => { K.slap(t, 1300, 0.55); K.tone(t, 0.12, { f: 150, f2: 90, peak: 0.35 }); });
  D('bs.step', (t, o, K) => { K.thump(t, 95, 0.25, 0.1); K.slap(t, 2400, 0.1); });
  D('bs.star', (t, o, K) => {
    const m = PENTA[Math.min(PENTA.length - 1, o.i || 0)] + 7;
    K.fmBell(t, K.mtof(m), 0.55, 0.1); K.tone(t, 0.35, { f: K.mtof(m + 12), peak: 0.05 });
    K.tone(t + 0.07, 0.3, { f: K.mtof(m + 19), peak: 0.03 });
    for (let i = 0; i < 4; i++) K.tone(t + 0.04 + i * 0.035, 0.06, { f: K.rnd(3500, 6000), peak: 0.012 });
  });
  D('bs.gate', (t, o, K) => {
    K.whoosh(t, 0.5, 400, 3000, 0.3, 0);
    [72, 76, 79, 84, 88].forEach((m, i) => K.tone(t + 0.05 + i * 0.06, 0.14, { type: 'square', f: K.mtof(m), lp: 3500, peak: 0.05 }));
    K.fmBell(t + 0.35, K.mtof(96), 1.0, 0.1);
  });
  D('bs.points', (t, o, K) => {
    const n = o.n || 0, k = n >= 2000 ? 3 : n >= 800 ? 2 : 1;
    for (let i = 0; i < k; i++) K.tone(t + i * 0.07, 0.12, { type: 'triangle', f: K.mtof([84, 88, 91][i]), peak: 0.1 });
    if (n >= 2400) K.cheer(t + 0.1, 1);
  });
  D('bs.multi', (t, o, K) => {
    const b = 67 + Math.min(4, (o.x || 2) - 2) * 2;
    [0, 4, 7, 12].forEach((d, i) => K.tone(t + i * 0.055, 0.12, { type: 'square', f: K.mtof(b + d), lp: 3000, peak: 0.05 }));
    K.tone(t, 0.35, { type: 'sawtooth', f: 200, f2: 1200, lp: 2000, peak: 0.04 });
  });
  D('bs.rushCrowd', (t, { level }, K) => {
    K.applause(t, 0.8 + level * 0.2, 16 + level * 4, 0.14 + level * 0.04);
    if (level >= 2) K.voices(t, 1.25, { n: 5 + level * 2, spread: 0.18, peak: 0.018 + level * 0.007 });
    if (level >= 4) K.whistle(t + 0.18);
  });
  D('bs.tick', (t, o, K) => { const hi = o.last; K.tone(t, 0.05, { type: 'triangle', f: hi ? 2100 : 1500, peak: 0.16 }); K.noise(t, 0.02, { f: 3000, q: 2, peak: 0.12 }); });
  D('bs.timeup', (t, o, K) => { K.brass(t, K.mtof(72), 0.16, 0.1, K.sfx); K.brass(t + 0.2, K.mtof(79), 0.6, 0.1, K.sfx); K.brass(t + 0.2, K.mtof(67), 0.6, 0.06, K.sfx); });
  D('bs.newbest', (t, o, K) => {
    [72, 76, 79, 84, 88].forEach((m, i) => K.tone(t + i * 0.07, 0.18, { type: 'square', f: K.mtof(m), lp: 3200, peak: 0.06 }));
    K.fmBell(t + 0.38, K.mtof(96), 1.3, 0.12); K.cheer(t + 0.2, 1);
  });
  D('bs.trophy', (t, o, K) => { K.fanfare(t, K.sfx); K.cheer(t + 0.6, 2); });
  D('bs.end', (t, o, K) => {
    [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79]].forEach((ch, i) => ch.forEach(m => K.tone(t + i * 0.18, i === 3 ? 0.9 : 0.16, { type: 'triangle', f: K.mtof(m), peak: 0.06 })));
    K.applause(t + 0.4, 2.5, 26, 0.3);
  });
  D('bs.finish', (t, o, K) => { K.fanfare(t, K.sfx); if (o.all) K.cheer(t + 0.5, 2); else K.applause(t + 0.6, 3, 30, 0.35); });
  D('bs.pop', (t, o, K) => { K.noise(t, 0.06, { type: 'highpass', f: 1800, peak: 0.6 }); K.tone(t, 0.09, { f: 900, f2: 260, peak: 0.2 }); K.tone(t + 0.03, 0.12, { type: 'triangle', f: K.mtof(o.gold ? 96 : 88), peak: 0.07 }); });
  D('bs.bloop', (t, o, K) => K.tone(t, 0.1, { f: 380, f2: 820, peak: 0.05 }));
  D('bs.nope', (t, o, K) => { K.tone(t, 0.08, { type: 'triangle', f: 330, peak: 0.1 }); K.tone(t + 0.11, 0.12, { type: 'triangle', f: 247, peak: 0.1 }); });
  D('bs.place', (t, o, K) => { K.thump(t, 170, 0.35, 0.1); K.slap(t, 1600, 0.3); K.tone(t, 0.06, { type: 'triangle', f: K.mtof(79), peak: 0.06 }); });
  D('bs.erase', (t, o, K) => { K.tone(t, 0.14, { f: 700, f2: 200, peak: 0.12 }); K.noise(t, 0.1, { f: 2500, f2: 600, q: 1, peak: 0.15 }); });
  D('bs.move', (t, o, K) => K.tone(t, 0.025, { type: 'triangle', f: 1300, peak: 0.04 }));
  D('bs.go', (t, o, K) => { [67, 72, 76, 79].forEach((m, i) => K.tone(t + i * 0.07, 0.14, { type: 'triangle', f: K.mtof(m), peak: 0.1 })); K.whoosh(t + 0.2, 0.4, 500, 2500, 0.2, 0); });

  // ---------- music ----------
  const _ = null;
  GS.defineSong('bs.play', { // Build: bright and bouncy. C, G, Am, F.
    bpm: 124, steps: 128,
    chords: [[60, 64, 67], [59, 62, 67], [57, 60, 64], [57, 60, 65]], roots: [36, 43, 45, 41],
    mel: [79, _, 76, _, 79, _, 81, 79, 76, _, 74, _, 72, _, _, _, 74, _, 76, _, 79, _, 74, _, 71, _, 74, _, 79, _, _, _,
      76, _, 72, _, 76, _, 79, 76, 72, _, 69, _, 72, _, _, _, 77, _, 76, _, 74, _, 72, _, 74, _, 76, _, 72, _, _, _],
    step(s, t, spb, d) {
      const K = GS.kit, bar = (s >> 4) % 4, i = s % 16;
      if (i % 4 === 0) K.kick(t, d, 0.55);
      if (i === 4 || i === 12) K.snare(t, d, 0.18);
      if (i % 2 === 1) K.hat(t, d, 0.04);
      if (i % 4 === 0 || i % 4 === 3) K.bass(t, this.roots[bar] + (i === 8 ? 12 : 0), spb * 1.5, d, 0.16);
      if (i % 2 === 0) K.pluck(t, this.chords[bar][(i >> 1) % 3] + 12, spb * 1.2, d, 0.035);
      const m = s >= 64 ? this.mel[s % 64] : (s % 32 < 16 ? null : this.mel[s % 32]);
      if (m) K.lead(t, m, spb * 1.6, d, 0.035);
    },
  });
  // Layer the Rush arrangement on the current beat. A broken chain drops
  // the extra instruments out without restarting the song.
  let energy = 0, checkpoint = 0, cheerAfter = 0, spotlight = 0;
  function rushMusic(B) {
    const mult = B.E.run?.mult || 1;
    const level = mult >= 10 ? 5 : mult >= 8 ? 4 : mult >= 5 ? 3 : mult >= 3 ? 2 : mult >= 2 ? 1 : 0;
    const section = Math.floor(B.E.dist / 100);
    const highlight = B.E.tour?.starTime || 0;
    const showstopper = highlight > spotlight;
    spotlight = highlight;
    if ((showstopper || section > checkpoint || level > energy) && now() > cheerAfter) {
      play('bs.rushCrowd', { level: section > checkpoint || showstopper ? 4 : level });
      cheerAfter = now() + 2.5;
    }
    energy = level;
    checkpoint = section;
  }
  GS.defineSong('bs.endless', { // Endless: faster and driving. F, G, Em, Am then F, G, C, C.
    bpm: 138, steps: 256,
    chords: [[65, 69, 72], [67, 71, 74], [64, 67, 71], [69, 72, 76], [65, 69, 72], [67, 71, 74], [64, 67, 72], [64, 67, 72]],
    roots: [41, 43, 40, 45, 41, 43, 36, 36],
    step(s, t, spb, d) {
      const K = GS.kit, bar = (s >> 4) % 8, i = s % 16, c = this.chords[bar];
      if (i % 4 === 0) K.kick(t, d, 0.6);
      if (i === 4 || i === 12) K.snare(t, d, 0.22);
      if (i % 2 === 1) K.hat(t, d, 0.05); else K.hat(t, d, 0.025);
      if (i % 2 === 0) K.bass(t, this.roots[bar] + (i % 4 === 2 ? 12 : 0), spb * 0.9, d, 0.17);
      K.pluck(t, c[[0, 1, 2, 1][i % 4]] + 12 + (i >= 8 ? 12 : 0), spb * 0.8, d, 0.03);
      if (energy >= 1 && i === 14) K.kick(t, d, 0.38);
      if (energy >= 2 && i % 4 === 2) K.hat(t, d, 0.07, 0.11);
      if (energy >= 3 && (i === 3 || i === 11)) K.brass(t, K.mtof(c[i === 3 ? 0 : 1]), spb * 1.3, 0.034, d);
      if (energy >= 4 && (i === 13 || i === 15)) K.snare(t, d, i === 13 ? 0.07 : 0.13);
      if (energy >= 5 && (i === 2 || i === 8)) K.pluck(t, c[2] + 24, spb * 2, d, 0.065);
      if ((s >= 128 || energy >= 2) && (i === 0 || i === 6 || i === 10)) K.lead(t, c[i === 0 ? 2 : i === 6 ? 1 : 0] + 12, spb * (i === 10 ? 5 : 2.5), d, 0.03);
    },
  });
  GS.defineSong('bs.build', { // Building: calm and quiet.
    bpm: 96, steps: 64,
    chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]], roots: [36, 33, 29, 31],
    step(s, t, spb, d) {
      const K = GS.kit, bar = (s >> 4) % 4, i = s % 16, c = this.chords[bar];
      if (i === 0) K.bass(t, this.roots[bar] + 12, spb * 12, d, 0.08);
      if (i % 2 === 0) K.pluck(t, c[[0, 2, 1, 3, 2, 1, 3, 2][(i >> 1) % 8]] + 12, spb * 2.5, d, 0.03);
      if (i === 0 || i === 10) K.kick(t, d, 0.18);
      if (i === 8) K.hat(t, d, 0.025, 0.05);
    },
  });

  // ---------- watching the game ----------
  const $ = id => document.getElementById(id);
  let gym = null, evs = null, curId = '', cur = '', want = null, lastStarT = -9, starRun = 0;
  let wasPlaying = false, wasDone = false, endless = false, nStars = 0, nGates = 0, lastTick = 99, bestAt = 0, bestRung = false, lastSig = '', lastCourse = null, moveT = 0;
  const now = () => performance.now() / 1000;
  const station = () => { try { const st = window.__build.P.station; return st && st.p && st.p.t; } catch (e) { return null; } };
  const SALTO = /salto|front|back|tuck|pike|layout|double|triple|full|twist|flyaway|tramp|flip|somersault|barani|rudi/i;
  const saltos = id => /triple/i.test(id) ? 3 : /double/i.test(id) ? 2 : 1;

  function onEv(ev) {
    if (!on || !document.body.classList.contains('playing')) return;
    const id = ev.id || '';
    switch (ev.type) {
      case 'skillStart':
        curId = id;
        if (/^boing$|^tramp/.test(id)) { cur = 'boing'; play('bs.boing'); }
        else if (/Giant|Swing/.test(id)) play('bs.swing');
        else if (/Mount$/.test(id) || id === 'run' || /stand|idle/i.test(id)) cur = '';
        else cur = id;
        break;
      case 'takeoff':
        if (ev.from === 'bar') { play('bs.release'); if (SALTO.test(curId)) play('bs.flip', { n: saltos(curId) }); }
        else if (cur === 'boing') { if (SALTO.test(curId) && !/^boing$/.test(curId)) play('bs.flip', { n: saltos(curId) }); }
        else if (SALTO.test(cur) && !/handspring|roundoff/i.test(cur)) play('bs.flip', { n: saltos(cur) });
        else play('bs.jump');
        break;
      case 'morph': play('bs.more'); break;
      case 'touchdown': if (!ev.bounce && cur !== 'boing') play('bs.land', { impact: ev.impact }); break;
      case 'result': { const r = ev.result || {}; if (r.landing === 'stuck') play('bs.stick'); cur = ''; break; }
      case 'step': play('bs.step'); break;
      case 'fall': play('bs.fall'); break;
      case 'gotUp': play('bs.up'); break;
      case 'grab': if (ev.side !== 'R') play(station() === 'rings' ? 'bs.ringsgrab' : 'bs.grab'); break;
      case 'hands': if (station() === 'vault') play('bs.hands'); break;
    }
  }
  function hookGym(g) {
    gym = g; evs = g && g.events;
    if (!evs || evs.__bs) return;
    const push = evs.push;
    evs.push = function (...a) { for (const e of a) { try { onEv(e); } catch (err) { console.warn(err); } } return push.apply(this, a); };
    evs.__bs = true;
  }

  function setMusic(name) { if (!on) name = null; if (want === name) return; want = name; GS.music(name); }

  function tick() {
    requestAnimationFrame(tick);
    const B = window.__build; if (!B) return;
    let g; try { g = B.gym; } catch (e) { g = null; }
    const newGym = g && g !== gym;
    if (g && (newGym || g.events !== evs)) hookGym(g);
    const body = document.body, playing = body.classList.contains('playing'), P = B.P, E = B.E;
    endless = body.classList.contains('endless');
    if (playing && (!wasPlaying || newGym)) { // includes a retry without leaving play
      energy = checkpoint = cheerAfter = spotlight = 0;
      nStars = P.got.size; nGates = E ? E.gates.filter(x => x.hit).length : 0; lastTick = 99; starRun = 0; wasDone = false;
      bestAt = endless && E ? E.best : 0; bestRung = false;
      play('bs.go');
    }
    if (!playing && wasPlaying) wasDone = false;
    wasPlaying = playing;
    if (on && playing && endless && E && !E.timed && !P.done) rushMusic(B);
    else energy = 0;
    if (!on || window.RushUI?.open || $('runSheet')?.classList.contains('on')) { setMusic(null); return; }
    if (!playing) {
      // building: place / remove / move sounds
      const c = B.course; if (c !== lastCourse) { lastCourse = c; lastSig = ''; }
      if (c && c.pieces) {
        const n1 = c.pieces.length + c.stars.length, full = JSON.stringify([c.pieces, c.stars]);
        if (lastSig && full !== lastSig.full) {
          if (n1 > lastSig.n) play('bs.place'); else if (n1 < lastSig.n) play('bs.erase');
          else if (now() - moveT > 0.07) { moveT = now(); play('bs.move'); } // dragged, or a block made taller
        }
        lastSig = { n: n1, full };
      }
      setMusic(document.querySelector('#doneSheet.on') ? null : (endless || /^#(endless|e-)/.test(location.hash) ? null : 'bs.build'));
      return;
    }
    lastSig = '';
    const done = !!P.done;
    setMusic(done ? null : endless ? 'bs.endless' : 'bs.play');
    // stars
    if (P.got.size > nStars) {
      const t = now(); starRun = t - lastStarT < 2.2 ? starRun + 1 : 0; lastStarT = t;
      play('bs.star', { i: starRun }); nStars = P.got.size;
    } else if (P.got.size < nStars) nStars = P.got.size;
    if (endless && E && !done) {
      const ng = E.gates.filter(x => x.hit).length; if (ng > nGates) play('bs.gate'); nGates = ng;
      const s = Math.ceil(E.time);
      if (s <= 5 && s >= 1 && s < lastTick) play('bs.tick', { last: s === 1 });
      lastTick = s > 5 ? 99 : Math.min(lastTick, s);
      if (E.timed && !bestRung && bestAt >= 15 && E.earnedMetres > bestAt) { bestRung = true; play('bs.newbest'); }
    }
    if (done && !wasDone) {
      wasDone = true;
      if (endless) {
        if (E.timed) play('bs.timeup');
        setTimeout(() => { if (!P.done || B.gym !== g) return; const tro = $('dStars')?.querySelector('[data-fs-icon="trophy"]'); play(tro ? 'bs.trophy' : 'bs.end'); }, 900);
      } else {
        const all = ($('dTitle') || {}).textContent === 'All the stars!';
        play('bs.finish', { all });
      }
    }
  }
  requestAnimationFrame(tick);

  // points, multiplier, refused swipes, balloons, buttons
  function watch(id, fn, opts) { const el = $(id); if (el) new MutationObserver(() => fn(el)).observe(el, opts || { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] }); }
  function setupDom() {
    let lastPts = '', lastX = 1;
    watch('pts', el => {
      if (!el.classList.contains('up')) return;
      const txt = el.textContent; if (txt === lastPts && el.__bsSeen === el.className) return; lastPts = txt; el.__bsSeen = el.className;
      if (/ Star(?: \+2 s)?$| Gate$/.test(txt)) return; // star and gate have their own sounds
      const n = +(txt.match(/[\d,]+/) || ['0'])[0].replace(/,/g, '');
      play('bs.points', { n });
    }, { attributes: true, attributeFilter: ['class'] });
    watch('mult', el => { const x = +(el.textContent.replace(/\D/g, '')) || 1; if (x > lastX) play('bs.multi', { x }); lastX = x; });
    watch('gzFlash', el => { if (/\bbad\b/.test(el.className) && /\bgo\b/.test(el.className) && !(window.__build && window.__build.P.done)) play('bs.nope'); }, { attributes: true, attributeFilter: ['class'] });
    watch('balloons', el => { if (el.childElementCount && document.body.classList.contains('playing')) play('bs.bloop'); }, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupDom); else setupDom();
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('#balloons > *');
    if (b && !b.classList.contains('out') && !b.classList.contains('popped')) play('bs.pop', { gold: !!b.querySelector('[data-gold]') });
  }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button');
    if (!b) return;
    if (/back|home|close|no/i.test((b.getAttribute('aria-label') || '') + b.id)) play('ui.back'); else play('ui.tap');
  }, true);
})();
