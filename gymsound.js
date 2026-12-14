/*
  GymSound: sound effects and music for the gymnastics game.
  Every sound here is generated in code with the Web Audio API, so there are no audio
  files to download and no licence to follow. It is our own work and free to use.

  Use:
    GymSound.unlock()            // call from the first tap (iOS needs this)
    GymSound.play('landing.stick')
    GymSound.ambience(true)      // arena crowd loop on/off
    GymSound.music('menu')       // 'menu' | 'compete' | 'crazy' | null to stop
    GymSound.setVolume('music', 0.5)  // 'master' | 'sfx' | 'music' | 'crowd'
*/
(function (root) {
  'use strict';
  let ctx = null, master, sfx, music, crowd, revIn, noiseBuf, silentEl = null, outComp = null, recDest = null;
  const vols = { master: 0.9, sfx: 1, music: 0.55, crowd: 0.8 };
  const listeners = [];

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];
  const mtof = m => 440 * 2 ** ((m - 69) / 12);

  function gainNode(v, dest) { const g = ctx.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; }

  function makeIRChunked(sec, decay, done) {
    const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    const ch = [b.getChannelData(0), b.getChannelData(1)], STEP = 12000; let i = 0;
    const work = () => {
      const end = Math.min(n, i + STEP);
      for (; i < end; i++) { const e = (1 - i / n) ** decay; ch[0][i] = (Math.random() * 2 - 1) * e; ch[1][i] = (Math.random() * 2 - 1) * e; }
      if (i < n) setTimeout(work, 0); else done(b);
    };
    setTimeout(work, 30);
  }

  function init() {
    if (ctx) return ctx;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    comp.connect(ctx.destination);
    outComp = comp;
    master = gainNode(vols.master, comp);
    // Arena reverb: a short synthetic hall that every bus sends a little into.
    // QA thread: build the reverb tail in small chunks after the first tap, so unlocking sound
    // doesn't freeze a frame (it cost ~45 ms in one go; ~180 ms on an old iPad).
    const conv = ctx.createConvolver(); makeIRChunked(2.4, 3, b => { conv.buffer = b; });
    revIn = gainNode(0.22, conv); conv.connect(master);
    sfx = gainNode(vols.sfx, master); sfx.connect(gainNode(0.6, revIn));
    music = gainNode(vols.music, master);
    crowd = gainNode(vols.crowd, master); crowd.connect(revIn);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ctx.onstatechange = () => listeners.forEach(f => f(ctx.state));
    return ctx;
  }

  // A tiny silent WAV, looped in an <audio> element. On iPhones this moves Web Audio
  // from the ringer channel to the media channel, so sound plays with the silent switch on.
  function silentWavURI() {
    const n = 800, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
    const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    w(36, 'data'); v.setUint32(40, n, true);
    for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
    let s = ''; new Uint8Array(buf).forEach(b => s += String.fromCharCode(b));
    return 'data:audio/wav;base64,' + btoa(s);
  }

  // Call from a tap/click handler. Safe to call many times.
  function unlock() {
    if (!init()) return Promise.resolve('unsupported');
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    if (!navigator.audioSession && !silentEl && /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document) {
      silentEl = document.createElement('audio');
      silentEl.setAttribute('x-webkit-airplay', 'deny');
      silentEl.preload = 'auto'; silentEl.loop = true; silentEl.src = silentWavURI();
    }
    if (silentEl && silentEl.paused) silentEl.play().catch(() => {});
    // Playing one silent sample inside the gesture is what older iOS versions need.
    const b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050); b.connect(ctx.destination); b.start(0);
    return ctx.resume().then(() => ctx.state).catch(() => ctx.state);
  }

  // Re-arm unlock on every gesture: iOS can suspend audio after a call, Siri or app switch.
  ['pointerdown', 'touchend', 'keydown'].forEach(ev =>
    root.addEventListener(ev, () => { if (!ctx || ctx.state !== 'running') unlock(); }, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { ctx.suspend(); if (silentEl) silentEl.pause(); }
    else { ctx.resume().catch(() => {}); if (silentEl) silentEl.play().catch(() => {}); }
  });

  // ---------- building blocks ----------
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + Math.max(a, 0.001));
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a, 0.001) + d);
  }
  function route(node, dest, pan) {
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; node.connect(p); p.connect(dest); }
    else node.connect(dest);
  }
  function noise(t, dur, o = {}) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
    const g = ctx.createGain(); env(g, t, o.a || 0.002, o.peak || 0.5, dur);
    s.connect(f); f.connect(g); route(g, o.dest || sfx, o.pan);
    s.start(t, Math.random() * 1.5); s.stop(t + (o.a || 0) + dur + 0.1);
    return { s, f, g };
  }
  function tone(t, dur, o = {}) {
    const osc = ctx.createOscillator(); osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f || 440, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || dur));
    if (o.detune) osc.detune.value = o.detune;
    const g = ctx.createGain(); env(g, t, o.a || 0.003, o.peak || 0.3, dur);
    let n = osc;
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = o.lq || 0.7; osc.connect(f); n = f; }
    n.connect(g); route(g, o.dest || sfx, o.pan);
    osc.start(t); osc.stop(t + (o.a || 0) + dur + 0.1);
    return { osc, g };
  }
  function thump(t, f, peak, dur = 0.25, dest) {
    tone(t, dur, { f, f2: f * 0.5, peak, dest });
    noise(t, dur * 0.6, { type: 'lowpass', f: 500, f2: 120, peak: peak * 0.5, dest });
  }
  function slap(t, f = 1500, peak = 0.6, pan) {
    noise(t, 0.04, { f, q: 1.2, peak, pan });
    noise(t + 0.012, 0.03, { f: f * 1.3, q: 1.5, peak: peak * 0.6, pan });
  }
  function fmBell(t, f, dur, peak, dest) {
    const c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    c.frequency.value = f; m.frequency.value = f * 3.5;
    mg.gain.setValueAtTime(f * 2.5, t); mg.gain.exponentialRampToValueAtTime(1, t + dur);
    m.connect(mg); mg.connect(c.frequency); c.connect(g); env(g, t, 0.002, peak, dur); g.connect(dest || sfx);
    c.start(t); m.start(t); c.stop(t + dur + 0.1); m.stop(t + dur + 0.1);
  }
  function whoosh(t, dur, f1, f2, peak, pan) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.2;
    f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.5);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); route(g, sfx, pan); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // ---------- crowd ----------
  function applause(t, dur = 3, density = 32, peak = 0.35) {
    const n = Math.floor(dur * density);
    // QA thread: make the clap nodes in 0.4 s batches just ahead of time, not all ~120 at once (frame spike)
    const claps = [];
    for (let i = 0; i < n; i++) { const x = Math.random() ** 1.6; claps.push([t + x * dur, x]); }       // claps thin out towards the end
    claps.sort((a, b) => a[0] - b[0]);
    let k = 0; const quit = Date.now() + (dur + 6) * 1000;
    const batch = () => {
      if (Date.now() > quit) return;
      const until = ctx.currentTime + 0.6;
      for (; k < claps.length && claps[k][0] < until; k++) { const [tt, x] = claps[k]; noise(Math.max(tt, ctx.currentTime), rnd(0.03, 0.07), { f: rnd(900, 2600), q: rnd(0.8, 2), peak: peak * rnd(0.3, 1) * (1 - x * 0.7), dest: crowd, pan: rnd(-0.8, 0.8) }); }
      if (k < claps.length) setTimeout(batch, 400);
    };
    batch();
  }
  function voices(t, dur, o = {}) {
    // A crowd "wooo" or "ohhh": many detuned voices through vowel formants.
    const out = gainNode(1, crowd);
    const vowel = o.vowel || [750, 1150, 2600];
    const bank = vowel.map((f, i) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 3 + i; b.connect(out); return b; });
    const n = o.n || 18;
    for (let i = 0; i < n; i++) {
      const st = t + rnd(0, o.spread || 0.4), base = rnd(o.lo || 170, o.hi || 420);
      const osc = ctx.createOscillator(); osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(base, st);
      osc.frequency.linearRampToValueAtTime(base * (o.bend || 1.12), st + dur * 0.35);
      osc.frequency.linearRampToValueAtTime(base * (o.end || 0.9), st + dur);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = rnd(4.5, 7); lg.gain.value = base * 0.02;
      lfo.connect(lg); lg.connect(osc.frequency);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime((o.peak || 0.05) * rnd(0.4, 1), st + rnd(0.15, 0.5));
      g.gain.setValueAtTime((o.peak || 0.05) * 0.8, st + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
      osc.connect(g); bank.forEach(b => g.connect(b));
      osc.start(st); lfo.start(st); osc.stop(st + dur + 0.1); lfo.stop(st + dur + 0.1);
    }
    noise(t, dur, { f: vowel[1] * 1.5, q: 0.7, a: 0.3, peak: (o.peak || 0.05) * 0.6, dest: crowd });
    setTimeout(() => out.disconnect(), (dur + 1.5) * 1000);
  }
  function whistle(t) {
    const f = rnd(2200, 3000);
    tone(t, 0.5, { f, f2: f * 1.18, glide: 0.18, peak: 0.04, dest: crowd, pan: rnd(-0.7, 0.7) });
  }
  function cheer(t, power = 1) {
    voices(t, 2.8 + power, { n: 14 + 10 * power, peak: 0.035 + 0.03 * power });
    applause(t + 0.2, 3 + power * 1.5, 24 + power * 20, 0.25 + power * 0.15);
    for (let i = 0; i < 1 + power * 3; i++) whistle(t + rnd(0.3, 2));
  }

  let amb = null, crowdBuf = null;
  // Use a real recording for the arena crowd loop instead of the simulated one.
  function loadCrowd(arrayBuffer) {
    if (!init()) return Promise.reject(new Error('no web audio'));
    return new Promise((res, rej) => ctx.decodeAudioData(arrayBuffer, res, rej)).then(b => {
      crowdBuf = b; if (amb) { ambience(false); setTimeout(() => ambience(true), 50); } return b.duration;
    });
  }
  function ambience(on) {
    if (!init()) return;
    if (on && !amb) {
      const out = gainNode(0.0001, crowd); out.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.5);
      const srcs = [];
      if (crowdBuf) {
        const s = ctx.createBufferSource(); s.buffer = crowdBuf; s.loop = true; s.connect(out); s.start(0, Math.random() * crowdBuf.duration);
        amb = { out, srcs: [s], timer: 0, talkTimer: 0 }; return;
      }
      const layer = (type, f, q, level, rate) => {
        const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
        const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
        const g = gainNode(level, out);
        const lfo = ctx.createOscillator(), lg = gainNode(level * 0.5); lfo.frequency.value = rate;
        lfo.connect(lg); lg.connect(g.gain);
        s.connect(fl); fl.connect(g); s.start(0, Math.random() * 2); lfo.start();
        srcs.push(s, lfo);
      };
      layer('lowpass', 380, 0.7, 0.025, 0.07);  // faint room rumble only
      // Babble: many simulated people talking. Each talker is a voice (pitch) shaped by
      // two mouth resonances that jump between vowels syllable by syllable.
      const VOW = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870], [660, 1720], [490, 1350]];
      const talkers = [];
      for (let i = 0; i < 16; i++) {
        const male = Math.random() < 0.6, f0 = male ? rnd(95, 150) : rnd(180, 260);
        const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = f0;
        const g = ctx.createGain(); g.gain.value = 0.0001;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = rnd(1800, 3200); // further away = duller
        const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter();
        f1.type = f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 7;
        const f2g = gainNode(0.5);
        osc.connect(f1); osc.connect(f2); f2.connect(f2g); f1.connect(g); f2g.connect(g); g.connect(lp);
        route(lp, out, rnd(-0.9, 0.9));
        osc.start(); srcs.push(osc);
        talkers.push({ osc, g, f1, f2, f0, lvl: rnd(0.015, 0.05), next: ctx.currentTime + rnd(0, 1) });
      }
      const talk = () => {
        const horizon = ctx.currentTime + 0.4;
        talkers.forEach(k => {
          while (k.next < horizon) {
            const t = k.next;
            if (Math.random() < 0.18) { k.next += rnd(0.2, 1.2); continue; }     // pause between phrases
            const d = rnd(0.09, 0.24), v = pick(VOW), sc = rnd(0.9, 1.1);
            k.f1.frequency.setTargetAtTime(v[0] * sc, t, 0.02);
            k.f2.frequency.setTargetAtTime(v[1] * sc, t, 0.02);
            k.osc.frequency.setTargetAtTime(k.f0 * rnd(0.85, 1.25), t, 0.05);  // speech intonation
            k.g.gain.setTargetAtTime(k.lvl * rnd(0.5, 1), t, 0.015);
            k.g.gain.setTargetAtTime(0.0001, t + d * 0.7, 0.03);
            k.next = t + d + rnd(0.01, 0.06);
          }
        });
      };
      talk();
      const talkTimer = setInterval(talk, 120);
      const timer = setInterval(() => {         // random life: a far clap, a shout, a whistle
        const t = ctx.currentTime + 0.05, r = Math.random();
        if (r < 0.35) applause(t, rnd(0.4, 1.2), 10, 0.08);
        else if (r < 0.5) voices(t, 0.8, { n: 2, peak: 0.025, spread: 0.1 });
        else if (r < 0.58) whistle(t);
      }, 900);
      amb = { out, srcs, timer, talkTimer };
    } else if (!on && amb) {
      const a = amb; amb = null; clearInterval(a.timer); clearInterval(a.talkTimer);
      a.out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
      setTimeout(() => { a.srcs.forEach(s => { try { s.stop(); } catch (e) {} }); a.out.disconnect(); }, 2500);
    }
  }

  // ---------- sound effects ----------
  const SFX = {
    // landings
    'landing.stick': (t, {impact = 6}) => {
      const load = Math.min(1, 0.22 + impact / 8);
      thump(t, 100 - 26 * load, load);
      noise(t, 0.16, { type: 'lowpass', f: 1100, f2: 250, peak: 0.42 * load });
      slap(t + 0.005, 2800, 0.3 * load);
    },
    'landing.step': (t, {big}) => {
      const level = big ? 0.62 : 0.34;
      thump(t + 0.1, 89, level, 0.14);
      slap(t + 0.1, 2400, 0.32 * level, -0.14);
      thump(t + 0.34, 96, level * 0.56, 0.12);
      slap(t + 0.34, 2300, 0.22 * level, 0.14);
    },
    'landing.fall': t => { thump(t, 55, 1, 0.45); noise(t, 0.6, { type: 'lowpass', f: 400, f2: 90, peak: 0.6 }); thump(t + 0.16, 62, 0.7, 0.3); noise(t + 0.3, 0.6, { f: 500, f2: 250, q: 0.8, peak: 0.15 }); voices(t + 0.2, 1.6, { vowel: [450, 800, 2400], bend: 1.0, end: 0.75, lo: 130, hi: 260, n: 14, peak: 0.04 }); },
    // floor
    'floor.run': t => { for (let i = 0; i < 7; i++) { const tt = t + i * (0.24 - i * 0.015); thump(tt, 90, 0.35 + i * 0.05, 0.12); slap(tt, 2400, 0.12); } },
    'floor.tumble': (t, {speed = 4}) => {
      const load = Math.min(1, 0.32 + Math.abs(speed) / 10);
      thump(t, 79, 0.68 * load, 0.17);
      slap(t, 1800, 0.3 * load);
    },
    'floor.plant': t => { slap(t, 1650, 0.28); thump(t, 124, 0.24, 0.11); },
    'floor.twist': t => whoosh(t, 0.55, 400, 2200, 0.35, 0),
    // vault
    'vault.sprint': t => { for (let i = 0; i < 10; i++) { const tt = t + i * (0.2 - i * 0.008); thump(tt, 95, 0.25 + i * 0.04, 0.1); } },
    'vault.board': t => {
      tone(t, 0.05, { type: 'triangle', f: 950, f2: 700, peak: 0.5 }); noise(t, 0.03, { f: 2200, peak: 0.5 }); thump(t, 60, 0.7);
      const b = tone(t + 0.01, 0.55, { f: 165, f2: 115, peak: 0.45 });
      const l = ctx.createOscillator(), lg = gainNode(12); l.frequency.value = 17; l.connect(lg); lg.connect(b.osc.frequency); l.start(t); l.stop(t + 0.7);
    },
    'vault.hands': t => { slap(t, 1300, 0.75); tone(t, 0.14, { f: 150, f2: 90, peak: 0.5 }); slap(t + 0.03, 1500, 0.5); },
    // high bar / bars
    'highbar.swing': t => whoosh(t, 0.75, 280, 1700, 0.4, rnd(-0.3, 0.3)),
    'highbar.giant': t => { whoosh(t, 1.1, 250, 2000, 0.45, -0.3); tone(t + 0.55, 0.5, { f: 205, f2: 200, peak: 0.12 }); tone(t + 0.55, 0.45, { f: 412, peak: 0.05 }); },
    'highbar.regrip': t => { slap(t, 1900, 0.55); tone(t, 0.6, { f: 232, f2: 228, peak: 0.18 }); tone(t, 0.4, { f: 611, peak: 0.05 }); },
    'pbars.knock': t => { slap(t, 1400, 0.5); tone(t, 0.14, { f: 520, f2: 470, peak: 0.35 }); tone(t, 0.06, { f: 1320, peak: 0.12 }); thump(t, 110, 0.25, 0.1); },
    // rings
    'rings.jingle': t => {
      for (let i = 0; i < 12; i++) { const tt = t + rnd(0, 0.3), f = pick([2950, 3720, 4410, 5630, 6870]) * rnd(0.97, 1.03); tone(tt, rnd(0.04, 0.09), { f, peak: rnd(0.03, 0.08), pan: rnd(-0.4, 0.4) }); }
      noise(t, 0.35, { f: 700, q: 8, peak: 0.08, a: 0.05 });
    },
    'rings.strain': t => { noise(t, 0.9, { f: 520, f2: 640, q: 10, peak: 0.12, a: 0.2 }); tone(t, 0.9, { type: 'sawtooth', f: 62, f2: 66, lp: 300, peak: 0.08, a: 0.2 }); },
    // pommel horse
    'pommel.grip': (t, {side}) => {
      const pan = side === 'L' ? -0.26 : 0.26;
      slap(t, 1100, 0.29, pan);
      tone(t, 0.08, { f: 138, f2: 110, peak: 0.18, pan });
    },
    'pommel.circles': t => { for (let i = 0; i < 6; i++) { const tt = t + i * 0.27, p = i % 2 ? 0.35 : -0.35; slap(tt, 1050, 0.45, p); tone(tt, 0.08, { f: 125, peak: 0.25, pan: p }); } },
    // chalk and judges
    'chalk.clap': t => { noise(t, 0.7, { type: 'lowpass', f: 2600, f2: 700, peak: 0.22, a: 0.02 }); slap(t + 0.05, 1600, 0.5); slap(t + 0.35, 1700, 0.45); },
    'judge.ready': t => { tone(t, 0.12, { type: 'square', f: 880, lp: 3000, peak: 0.1 }); tone(t + 0.6, 0.35, { type: 'square', f: 1320, lp: 3000, peak: 0.1 }); },
    // scores
    'score.tick': t => { for (let i = 0; i < 14; i++) tone(t + i * 0.045, 0.025, { type: 'square', f: 1100 + i * 35, lp: 4000, peak: 0.05 }); },
    'score.reveal': t => { fmBell(t, 392, 2.2, 0.25); [72, 76, 79, 84].forEach((m, i) => fmBell(t + 0.12 + i * 0.09, mtof(m), 1.2, 0.08)); },
    'score.deduction': t => { tone(t, 0.14, { type: 'triangle', f: 330, peak: 0.25 }); tone(t + 0.16, 0.35, { type: 'triangle', f: 247, f2: 233, peak: 0.25 }); },
    'score.personalBest': t => { fanfare(t); cheer(t + 0.3, 1); },
    // The clean combo climbs a pentatonic scale, resolving at five.
    'crowd.combo': (t, {level = 0, stuck = false}) => {
      const step = Math.min(5, Math.max(0, level));
      applause(t + 0.04, 0.62 + step * 0.13, 9 + step * 3, 0.15 + step * 0.02);
      if (step && (stuck || step > 1)) fmBell(t, mtof([0, 72, 74, 76, 79, 84][step]), 0.42, 0.085);
      if (step === 5) fmBell(t + 0.095, mtof(91), 0.65, 0.055);
    },
    // crowd one-shots
    'crowd.cheer': t => cheer(t, 1),
    'crowd.roar': t => cheer(t, 2),
    'crowd.applause': t => applause(t, 3.5, 34, 0.4),
    'crowd.ooh': t => voices(t, 1.6, { vowel: [450, 800, 2400], bend: 1.0, end: 0.75, lo: 130, hi: 260, n: 16, peak: 0.045 }),
    'crowd.gasp': t => { noise(t, 0.35, { f: 1800, q: 0.6, a: 0.08, peak: 0.25, dest: crowd }); voices(t, 0.6, { vowel: [600, 1000, 2500], bend: 1.2, end: 1.1, n: 10, peak: 0.03, spread: 0.1 }); },
    // crazy mode
    'crazy.powerup': t => { tone(t, 0.6, { type: 'sawtooth', f: 180, f2: 1500, lp: 2500, peak: 0.15 }); for (let i = 0; i < 10; i++) tone(t + 0.3 + i * 0.03, 0.12, { f: rnd(2000, 5000), peak: 0.04 }); },
    'crazy.boost': t => { noise(t, 0.8, { f: 300, f2: 3500, q: 3, a: 0.05, peak: 0.4 }); [64, 67, 71, 76, 79, 83].forEach((m, i) => tone(t + i * 0.06, 0.1, { type: 'square', f: mtof(m), lp: 3500, peak: 0.07 })); },
    'crazy.mega': t => { whoosh(t, 0.6, 300, 3500, 0.5, 0); tone(t + 0.45, 1, { f: 90, f2: 28, peak: 1 }); noise(t + 0.45, 1.2, { type: 'lowpass', f: 1500, f2: 80, peak: 0.8 }); cheer(t + 0.7, 2); },
    'crazy.slowmo': t => { tone(t, 1.2, { type: 'sawtooth', f: 420, f2: 70, lp: 900, peak: 0.15 }); noise(t, 1.2, { type: 'lowpass', f: 2000, f2: 200, peak: 0.15 }); },
    // menu
    'ui.tap': t => tone(t, 0.05, { f: 880, f2: 1250, peak: 0.15 }),
    'ui.back': t => tone(t, 0.07, { f: 700, f2: 480, peak: 0.15 }),
    'ui.select': t => { tone(t, 0.07, { type: 'triangle', f: mtof(76), peak: 0.15 }); tone(t + 0.08, 0.14, { type: 'triangle', f: mtof(83), peak: 0.15 }); },
    'medal.fanfare': t => fanfare(t),
  };

  // ---------- music ----------
  function brass(t, f, dur, peak, dest) {
    const out = ctx.createGain(); env(out, t, 0.04, peak, dur); out.connect(dest);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2;
    lp.frequency.setValueAtTime(500, t); lp.frequency.exponentialRampToValueAtTime(3200, t + 0.06); lp.frequency.exponentialRampToValueAtTime(1400, t + dur);
    lp.connect(out);
    [-8, 0, 8].forEach(d => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + dur + 0.1); });
  }
  function fanfare(t, dest) {
    dest = dest || music;
    [[67, 0, 0.14], [72, 0.15, 0.14], [76, 0.3, 0.14], [79, 0.45, 0.4], [76, 0.9, 0.14], [79, 1.05, 0.14], [84, 1.2, 1.4]]
      .forEach(([m, d, l]) => brass(t + d, mtof(m), l, 0.09, dest));
    [48, 55, 64].forEach(m => brass(t + 1.2, mtof(m), 1.5, 0.05, dest));
    for (let i = 0; i < 10; i++) tone(t + 0.9 + i * 0.03, 0.08, { f: 95, f2: 80, peak: 0.15 + i * 0.02, dest });
    noise(t + 1.2, 1.8, { type: 'highpass', f: 5000, peak: 0.12, dest });
  }
  const kick = (t, d, p = 0.8) => tone(t, 0.25, { f: 150, f2: 42, glide: 0.12, peak: p, dest: d });
  const snare = (t, d, p = 0.3) => { noise(t, 0.14, { f: 1900, q: 0.8, peak: p, dest: d }); tone(t, 0.07, { type: 'triangle', f: 210, peak: p * 0.6, dest: d }); };
  const hat = (t, d, p = 0.08, l = 0.03) => noise(t, l, { type: 'highpass', f: 7500, peak: p, dest: d });
  const bass = (t, m, l, d, p = 0.22) => tone(t, l, { type: 'sawtooth', f: mtof(m), lp: 420, lq: 3, peak: p, dest: d });
  const lead = (t, m, l, d, p = 0.07) => tone(t, l, { type: 'square', f: mtof(m), lp: 2600, peak: p, dest: d });
  const pluck = (t, m, l, d, p = 0.08) => tone(t, l, { type: 'triangle', f: mtof(m), peak: p, dest: d });
  const pad = (t, ms, l, d, p = 0.025) => ms.forEach(m => [-9, 9].forEach(dt => tone(t, l, { type: 'sawtooth', f: mtof(m), detune: dt, lp: 1100, a: 0.35, peak: p, dest: d })));

  const _ = null;
  const SONGS = {
    // Bright warm-up theme for menus. C, G, Am, F.
    menu: {
      bpm: 118, steps: 128,
      chords: [[60, 64, 67], [59, 62, 67], [57, 60, 64], [57, 60, 65]], roots: [36, 43, 45, 41],
      mel: [72, _, 76, _, 79, _, 76, _, 74, _, 72, _, 74, _, 76, _, 74, _, 71, _, 67, _, 71, _, 74, _, _, _, 79, _, _, _,
        76, _, 72, _, 69, _, 72, _, 76, _, 77, _, 76, _, 72, _, 77, _, 76, _, 74, _, 72, _, 74, _, _, _, _, _, _, _],
      step(s, t, spb, d) {
        const bar = (s >> 4) % 4, i = s % 16, sec = s >= 64;
        if (i % 8 === 0 || (i === 10 && bar % 2)) kick(t, d);
        if (i === 4 || i === 12) snare(t, d);
        if (i % 2 === 0) hat(t, d, i % 4 === 2 ? 0.09 : 0.05);
        if (i % 4 === 0 || i % 4 === 3) bass(t, this.roots[bar] + (i % 8 === 6 ? 12 : 0), spb * 1.6, d);
        if (i === 0) pad(t, this.chords[bar], spb * 15, d);
        if (!sec) { const m = this.mel[s % 64]; if (m) lead(t, m, spb * 1.8, d); }
        else { const c = this.chords[bar]; pluck(t, c[i % 3] + 12 + (i % 6 > 2 ? 12 : 0), spb * 0.9, d); }
      },
    },
    // Quiet, tense bed for while the judges watch. Am, F, Dm, E.
    compete: {
      bpm: 92, steps: 64,
      chords: [[57, 60, 64], [57, 60, 65], [57, 62, 65], [56, 59, 64]], roots: [33, 41, 38, 40],
      step(s, t, spb, d) {
        const bar = (s >> 4) % 4, i = s % 16;
        if (i === 0 || i === 8) kick(t, d, 0.5);
        if (i === 12) noise(t, 0.04, { f: 3000, q: 3, peak: 0.12, dest: d });
        hat(t, d, i % 4 === 2 ? 0.05 : 0.025);
        if (i % 2 === 0) bass(t, this.roots[bar], spb * 1.2, d, 0.16);
        if (i === 0) pad(t, this.chords[bar], spb * 16, d, 0.02);
        if (i === 0 && bar % 2 === 0) fmBell(t, mtof(this.chords[bar][2] + 24), 1.5, 0.03, d);
      },
    },
    // Fast chiptune for crazy mode. Em, C, G, D.
    crazy: {
      bpm: 150, steps: 64,
      chords: [[64, 67, 71], [60, 64, 67], [62, 67, 71], [62, 66, 69]], roots: [40, 36, 43, 38],
      step(s, t, spb, d) {
        const bar = (s >> 4) % 4, i = s % 16, c = this.chords[bar];
        if (i % 4 === 0) kick(t, d, 0.7);
        if (i === 4 || i === 12) snare(t, d, 0.25);
        if (i % 2) hat(t, d, 0.06);
        if (i % 2 === 0) bass(t, this.roots[bar] + (i % 4 === 2 ? 12 : 0), spb * 0.9, d, 0.2);
        lead(t, c[i % 3] + 12 + ((i >> 2) % 2) * 12, spb * 0.7, d, 0.045);
      },
    },
  };
  let song = null;
  function musicPlay(name) {
    if (!init()) return;
    if (song) { const s = song; song = null; clearInterval(s.timer); s.bus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25); setTimeout(() => s.bus.disconnect(), 2000); }
    if (!name || !SONGS[name]) return;
    const def = SONGS[name], spb = 60 / def.bpm / 4, bus = gainNode(1, music);
    let step = 0, next = ctx.currentTime + 0.08;
    const tick = () => { while (next < ctx.currentTime + 0.2) { def.step(step % def.steps, next, spb, bus); step++; next += spb; } };
    tick();
    song = { name, bus, timer: setInterval(tick, 40) };
  }

  function play(name, opts) {
    if (!init()) return;
    const f = SFX[name]; if (!f) return console.warn('GymSound: no sound', name);
    f(ctx.currentTime + 0.01, opts || {});
  }
  function setVolume(bus, v) {
    vols[bus] = v; if (!ctx) return;
    const n = { master, sfx, music, crowd }[bus]; if (n) n.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
  }

  // ---------- extensions: other files can add their own sounds and songs ----------
  // GymSound.define('name', (t, opts, K) => { K.tone(t, 0.1, { f: 880 }); })  K = the building blocks below.
  const KIT = {
    get ctx() { return ctx; }, get sfx() { return sfx; }, get music() { return music; }, get crowd() { return crowd; },
    tone, noise, thump, slap, fmBell, whoosh, applause, voices, cheer, whistle, fanfare, brass,
    kick, snare, hat, bass, lead, pluck, pad, mtof, rnd, pick, gainNode,
  };
  function define(name, fn) { SFX[name] = (t, o) => fn(t, o, KIT); }
  function defineSong(name, def) { SONGS[name] = def; }

  root.GymSound = {
    unlock, play, ambience, loadCrowd, music: musicPlay, setVolume, define, defineSong, kit: KIT,
    get state() { return ctx ? ctx.state : 'not started'; },
    get playing() { return { music: song && song.name, ambience: !!amb }; },
    onState(f) { listeners.push(f); },
    names: Object.keys(SFX), songs: Object.keys(SONGS),
    // polish thread: everything you hear, as a MediaStream (for saving replay videos with sound)
    stream() { if (!init()) return null; if (!recDest) { recDest = ctx.createMediaStreamDestination(); outComp.connect(recDest); } return recDest.stream; },
  };
})(window);
