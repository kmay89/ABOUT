/* sound.js — the meadow, by ear. No files: every sound is made as it plays.

   The rule is that the game should be a pleasure to listen to with your
   eyes shut. Every load of nectar a bee brings home is a plucked note, and
   the notes climb a five-note scale while they keep coming, so a hive that
   is working well plays itself a tune and a hive that is not goes quiet.
   That is the score, in the old sense of the word.

   Under it there is a place and a little music:

     the room   one reverb everything is sent to, so a pluck by the hive and
                a chirp at the edge of the meadow are in the same air
     left and   a sound is placed where the thing that made it is on screen
     right
     the beds   the hum of bees, wind, rain, crickets, a hornet's drone:
                always there, only louder or quieter
     birds      by day, in the warm half of the year, now and then
     music      a slow tune that writes itself in the key of the season, out
                of the same five notes the nectar plays, so the two can
                never clash. It thins at night and nearly stops in winter.

   Nothing here starts until the first tap: a browser will not let a page
   make a sound before somebody has touched it, and it is right not to.     */
(function (root) {
"use strict";

/* a major pentatonic, two octaves: there is no wrong note in it */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const ROOT = { spring: 261.63, summer: 293.66, autumn: 220, winter: 196 };
/* each season's music: how fast, which notes, and four chords to walk round.
   A chord is a root (semitones above the season's own) and whether it is minor. */
const MUSIC = {
  spring: { bpm: 84, scale: [0, 2, 4, 7, 9], chords: [[0, 0], [9, 1], [5, 0], [7, 0]], dens: 0.5 },
  summer: { bpm: 96, scale: [0, 2, 4, 7, 9], chords: [[0, 0], [7, 0], [9, 1], [5, 0]], dens: 0.62 },
  autumn: { bpm: 72, scale: [0, 3, 5, 7, 10], chords: [[0, 1], [8, 0], [3, 0], [10, 0]], dens: 0.4 },
  winter: { bpm: 54, scale: [0, 3, 7, 10], chords: [[0, 1], [5, 1], [0, 1], [7, 1]], dens: 0.22 }
};

function create() {
  let ac = null, master = null, wet = null, on = true, music = true;
  let streak = 0, lastDeliver = 0, season = "spring";
  let hum = null, pad = null, rain = null, wind = null, crickets = null, drone = null;
  let step = 0, nextStep = 0, walk = 2, birdAt = 0, scene = { night: 0, winter: 0, flying: 0, flow: 0 };
  const A = {};

  function boot() {
    if (ac) { if (ac.state === "suspended") ac.resume(); return; }
    const Ctx = root.AudioContext || root.webkitAudioContext;
    if (!Ctx) return;
    try { ac = new Ctx(); } catch (e) { ac = null; return; }
    /* everything goes through one compressor, so a ring of comb, a hornet
       going down and a streak landing in the same half second are loud
       together without being ugly, and then the whole thing is turned up:
       measured, a quiet load of nectar is about a tenth of full scale and
       the busiest moment in the game stays under it */
    const comp = ac.createDynamicsCompressor(), post = ac.createGain();
    comp.threshold.value = -20; comp.knee.value = 14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.22;
    post.gain.value = 1.1;
    master = ac.createGain(); master.gain.value = on ? 0.9 : 0;
    master.connect(comp); comp.connect(post); post.connect(ac.destination);
    /* the room: two seconds of noise dying away is, to an ear, a place */
    try {
      const len = Math.floor(ac.sampleRate * 2.1), ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch); let lp = 0;
        for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.4 * t); d[i] = lp * Math.pow(1 - t, 2.6) * (i < 400 ? i / 400 : 1); }
      }
      const conv = ac.createConvolver(); conv.buffer = ir;
      wet = ac.createGain(); wet.gain.value = 0.5;
      wet.connect(conv); conv.connect(master);
    } catch (e) { wet = null; }
    beds();
    nextStep = ac.currentTime + 0.6; birdAt = ac.currentTime + 3;
  }
  function now() { return ac.currentTime; }
  function note(semi) { return ROOT[season] * Math.pow(2, semi / 12); }
  /* where a sound goes: mostly straight out, some of it into the room, and to one side */
  function out(node, pan, send) {
    let last = node;
    if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); node.connect(p); last = p; }
    last.connect(master);
    if (wet && send) { const g = ac.createGain(); g.gain.value = send; last.connect(g); g.connect(wet); }
  }

  /* one voice: an oscillator through its own envelope */
  function tone(freq, o) {
    if (!ac || !on) return;
    o = o || {};
    const t = now() + (o.at || 0), osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || "sine"; osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.dur || 0.2));
    const vol = o.vol === undefined ? 0.12 : o.vol, dur = o.dur || 0.2, att = o.att || 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + att + dur);
    osc.connect(g); out(g, o.pan, o.wet === undefined ? 0.25 : o.wet);
    osc.start(t); osc.stop(t + att + dur + 0.05);
  }
  /* a pluck: a bright start and a soft body, like a thumb piano */
  function pluck(freq, vol, at, pan, send) {
    const w = send === undefined ? 0.4 : send;
    tone(freq, { type: "triangle", vol: vol, dur: 0.55, at: at, pan: pan, wet: w });
    tone(freq * 2, { type: "sine", vol: vol * 0.35, dur: 0.18, at: at, pan: pan, wet: w });
    tone(freq * 3.01, { type: "sine", vol: vol * 0.12, dur: 0.07, at: at, pan: pan, wet: 0 });
  }
  /* a bell: partials that are not quite in tune with each other, ringing on */
  function bell(freq, vol, at, pan) {
    [[1, 1, 1.5], [2.76, 0.45, 0.9], [5.4, 0.2, 0.45], [8.93, 0.08, 0.2]].forEach(function (p) {
      tone(freq * p[0], { type: "sine", vol: vol * p[1], dur: p[2], at: at, pan: pan, wet: 0.6 });
    });
  }
  function noise(o) {
    if (!ac || !on) return null;
    const len = Math.ceil(ac.sampleRate * (o.dur || 0.3)), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = now() + (o.at || 0);
    const type = o.type || "bandpass", freq = o.freq || 1200, q = o.q || 1, nyq = ac.sampleRate / 2;
    src.buffer = buf; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + (o.dur || 0.3));
    /* a filter throws most of the noise away, and a narrow one nearly all of
       it, so how loud is asked for is how loud comes out, not how loud went in */
    const kept = Math.max(0.0015, Math.min(1, type === "lowpass" ? freq / nyq : type === "highpass" ? 1 - freq / nyq : freq / q / nyq));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime((o.vol || 0.1) * 0.69 / Math.sqrt(kept), t + (o.att || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + (o.dur || 0.3));
    src.connect(f); f.connect(g); out(g, o.pan, o.wet === undefined ? 0.2 : o.wet);
    src.start(t);
    return src;
  }

  /* the beds: things that are always there and only change how loud they are */
  function loopNoise(type, freq, q) {
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.value = 0; src.connect(f); f.connect(g); g.connect(master); src.start();
    return { g: g, f: f };
  }
  function beds() {
    /* the hum of the hive: two saws a few cycles apart, kept behind everything */
    const g = ac.createGain(), f = ac.createBiquadFilter();
    g.gain.value = 0; f.type = "lowpass"; f.frequency.value = 520;
    for (const hz of [226, 231.5]) { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz; o.connect(f); o.start(); }
    f.connect(g); g.connect(master);
    hum = { g: g, f: f };
    /* a held chord under the day, slow enough not to be noticed arriving */
    const pg = ac.createGain(), pf = ac.createBiquadFilter(); pg.gain.value = 0; pf.type = "lowpass"; pf.frequency.value = 900;
    pf.connect(pg); pg.connect(master); if (wet) { const s = ac.createGain(); s.gain.value = 0.6; pg.connect(s); s.connect(wet); }
    const voices = [];
    for (let i = 0; i < 3; i++) {
      const o = ac.createOscillator(), o2 = ac.createOscillator(), og = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = "sine"; o2.type = "triangle"; o2.detune.value = 7; og.gain.value = 0.3;
      lfo.frequency.value = 0.07 + i * 0.045; lg.gain.value = 0.16;
      lfo.connect(lg); lg.connect(og.gain); o.connect(og); o2.connect(og); og.connect(pf); o.start(); o2.start(); lfo.start();
      voices.push([o, o2]);
    }
    pad = { g: pg, v: voices };
    rain = loopNoise("highpass", 2600, 0.4);
    wind = loopNoise("bandpass", 420, 0.7);
    crickets = loopNoise("bandpass", 4300, 14);
    /* crickets chirp: the band is opened and shut a few times a second */
    const cl = ac.createOscillator(), cg = ac.createGain();
    cl.type = "square"; cl.frequency.value = 5.5; cg.gain.value = 0;
    cl.connect(cg); cg.connect(crickets.g.gain); cl.start();
    crickets.depth = cg;
    /* a hornet, somewhere: two low saws beating against each other */
    const dg = ac.createGain(), df = ac.createBiquadFilter(), tl = ac.createOscillator(), tg = ac.createGain();
    dg.gain.value = 0; df.type = "lowpass"; df.frequency.value = 340;
    for (const hz of [86, 91.5]) { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz; o.connect(df); o.start(); }
    tl.type = "sine"; tl.frequency.value = 11; tg.gain.value = 0; tl.connect(tg); tg.connect(dg.gain); tl.start();
    df.connect(dg); dg.connect(master);
    drone = { g: dg, trem: tg };
    setSeason(season);
  }
  function ramp(param, v, secs) {
    if (!ac) return;
    param.cancelScheduledValues(now());
    param.setTargetAtTime(v, now(), secs / 3);
  }
  function chordNow() { const M = MUSIC[season]; return M.chords[Math.floor(step / 16) % 4]; }
  function padTo(ch, secs) {
    if (!pad) return;
    const third = ch[1] ? 3 : 4, tones = [ch[0] - 12, ch[0] - 5, ch[0] + third];
    pad.v.forEach(function (pair, i) { pair.forEach(function (o) { ramp(o.frequency, note(tones[i]), secs); }); });
  }
  function setSeason(sn) {
    if (!MUSIC[sn]) return;
    season = sn;
    if (pad) padTo(chordNow(), 2.5);
  }
  /* the tune: an eighth-note at a time, a walk up and down the notes of
     whatever chord the season has got to. Nothing is written down. */
  function sequence() {
    const M = MUSIC[season], dur = 60 / M.bpm / 2;
    let guard = 0;
    while (nextStep < now() + 0.35 && guard++ < 8) {
      const at = nextStep - now(), bar = step % 16, ch = chordNow();
      if (bar === 0) padTo(ch, 1.6);
      if (music && on) {
        const quiet = 1 - 0.55 * scene.night, third = ch[1] ? 3 : 4;
        const ladder = [ch[0], ch[0] + third, ch[0] + 7, ch[0] + 12, ch[0] + 12 + third, ch[0] + 19, ch[0] + 24];
        /* the bar has a shape (one, the and of two, four) and the rest is chance */
        const strong = bar === 0 || bar === 3 || bar === 6 || bar === 8 || bar === 11 || bar === 14;
        const p = (strong ? 0.85 : 0.22) * (M.dens + 0.3 * Math.min(1, scene.flying / 14) + 0.35 * scene.flow) * quiet;
        if (bar === 0 || bar === 8) tone(note(ch[0] - 24), { type: "sine", vol: 0.05 * quiet, dur: 1.4, att: 0.03, at: at, wet: 0.2 });
        if (Math.random() < p) {
          walk = Math.max(0, Math.min(ladder.length - 1, walk + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
          const up = scene.flow ? 12 : scene.night > 0.5 ? -12 : 0;
          pluck(note(ladder[walk] + up), (0.03 + 0.018 * Math.random()) * quiet, at, (Math.random() - 0.5) * 0.9, 0.6);
          /* now and then the note is answered an octave up, a beat late */
          if (Math.random() < 0.14 * quiet) tone(note(ladder[walk] + 12 + up), { vol: 0.016, dur: 0.5, at: at + dur, pan: (Math.random() - 0.5), wet: 0.7 });
        }
      }
      step++; nextStep += dur * (step % 2 ? 1.08 : 0.92);       /* a little swing */
    }
    if (nextStep < now() - 1) nextStep = now() + 0.1;           /* the tab was asleep: start again from here */
  }
  /* a bird: a few quick bent notes, from somewhere off to one side */
  function bird() {
    const kind = Math.floor(Math.random() * 3), pan = (Math.random() - 0.5) * 1.6, n = 2 + Math.floor(Math.random() * 4), f0 = 2200 + Math.random() * 1600;
    for (let i = 0; i < n; i++) {
      const at = i * (0.09 + 0.05 * kind);
      if (kind === 0) tone(f0, { vol: 0.02, dur: 0.07, at: at, to: f0 * 1.35, pan: pan, wet: 0.7 });
      else if (kind === 1) tone(f0 * 1.3, { vol: 0.018, dur: 0.1, at: at, to: f0 * 0.85, pan: pan, wet: 0.7 });
      else { tone(f0, { vol: 0.016, dur: 0.045, at: at, to: f0 * 1.2, pan: pan, wet: 0.7 }); tone(f0 * 1.2, { vol: 0.016, dur: 0.045, at: at + 0.05, to: f0, pan: pan, wet: 0.7 }); }
    }
  }
  /* called a few times a second with what the scene is like right now */
  function mixTo(o) {
    if (!ac) return;
    scene.night = o.night || 0; scene.winter = o.winter || 0; scene.flying = o.flying || 0; scene.flow = o.flow || 0;
    const m = music && on ? 1 : 0;
    ramp(hum.g.gain, on ? 0.007 + 0.022 * Math.min(1, o.flying / 30) : 0, 0.6);
    ramp(pad.g.gain, 0.028 * m * (o.night ? 0.7 : 1), 1.5);
    ramp(rain.g.gain, on ? 0.032 * o.rain : 0, 0.8);
    ramp(wind.g.gain, on ? 0.022 + 0.045 * o.winter + 0.22 * o.gust : 0, 0.4);
    ramp(wind.f.frequency, 380 + 500 * o.gust, 0.3);
    /* the chirp is the band going from shut to open, so what moves it has to
       sit on a level as big as itself: on its own it only turns the sound
       upside down, which an ear cannot tell from leaving it alone */
    const ck = on ? 0.07 * o.night * (o.winter ? 0 : 1) : 0;
    ramp(crickets.depth.gain, ck, 1.2); ramp(crickets.g.gain, ck, 1.2);
    ramp(drone.g.gain, on ? 0.028 * Math.min(1, o.hornet || 0) : 0, 0.5);
    ramp(drone.trem.gain, on ? 0.016 * Math.min(1, o.hornet || 0) : 0, 0.5);
    sequence();
    /* birds, by day, when it is warm enough to sing */
    if (on && now() > birdAt) {
      birdAt = now() + 3 + Math.random() * 8;
      if (o.night < 0.2 && o.winter < 0.2 && !o.rain && Math.random() < (season === "autumn" ? 0.35 : 0.8)) bird();
    }
  }

  /* ---------- the sounds, by what happened ----------
     each is called with whatever the event carries and where on the screen
     it was, from -1 at the left edge to 1 at the right                     */
  A.tap = function (a, p) { tone(520, { type: "sine", vol: 0.07, dur: 0.07, to: 380, pan: p }); noise({ freq: 2400, q: 1.5, vol: 0.02, dur: 0.05, pan: p }); };
  A.miss = function (a, p) { tone(180, { type: "sine", vol: 0.05, dur: 0.09, to: 140, pan: p }); };
  A.press = function () { tone(660, { vol: 0.045, dur: 0.05, to: 520, wet: 0.1 }); };
  A.sheet = function () { noise({ type: "lowpass", freq: 500, to: 1800, vol: 0.02, dur: 0.22, att: 0.08 }); };
  A.bloom = function (a, p) { tone(note(12), { vol: 0.05, dur: 0.25, to: note(19), att: 0.02, pan: p, wet: 0.5 }); noise({ freq: 3000, q: 2, vol: 0.02, dur: 0.12, pan: p }); tone(note(24), { vol: 0.02, dur: 0.3, at: 0.12, pan: p, wet: 0.7 }); };
  A.flowerOn = function (a, p) { pluck(note(7), 0.1, 0, p); pluck(note(12), 0.1, 0.07, p); tone(note(19), { vol: 0.03, dur: 0.4, at: 0.14, pan: p, wet: 0.7 }); };
  A.flowerOff = function (a, p) { pluck(note(7), 0.07, 0, p); pluck(note(2), 0.07, 0.07, p); };
  A.deliver = function (e) {
    if (!ac) return;
    const amt = e && e.amt || 1, t = now();
    /* the drop itself, landing in the cell */
    tone(1300, { vol: 0.025, dur: 0.05, to: 700, wet: 0.3 });
    if (e && e.bonus > 0) {
      /* a streak is a staircase: every load of the same flower is the next
         note up, and the top of the scale is where the bonus stops growing */
      const up = Math.min(SCALE.length - 1, Math.round(e.bonus / 0.04));
      pluck(note(SCALE[up]), 0.085 + 0.015 * Math.min(2, amt));
      tone(note(SCALE[up] + 12), { vol: 0.03, dur: 0.14, at: 0.02, wet: 0.6 });
      lastDeliver = t; streak = up;
      return;
    }
    /* keep coming and the tune climbs; pause and it starts again from the bottom */
    streak = t - lastDeliver < 1.6 ? streak + 1 : 0;
    lastDeliver = t;
    const i = streak % (SCALE.length * 2 - 2), up = i < SCALE.length ? i : SCALE.length * 2 - 2 - i;
    pluck(note(SCALE[up]), 0.075 + 0.02 * Math.min(2, amt));
  };
  A.streakLost = function () { tone(note(9), { type: "triangle", vol: 0.08, dur: 0.16, to: note(2) }); tone(note(2), { type: "triangle", vol: 0.06, dur: 0.25, at: 0.14, to: note(-5) }); };
  A.cell = function () { bell(note(24), 0.05); };
  A.ring = function () { [0, 4, 7, 12, 16, 19, 24].forEach(function (n, i) { pluck(note(n + 12), 0.09, i * 0.06, (i - 3) / 4); }); bell(note(36), 0.05, 0.42); };
  A.lay = function (a, p) { tone(330, { vol: 0.1, dur: 0.12, to: 220, pan: p }); tone(660, { vol: 0.05, dur: 0.1, at: 0.08, pan: p }); };
  A.hatch = function (a, p) { pluck(note(12), 0.13, 0, p); pluck(note(16), 0.13, 0.09, p); pluck(note(19), 0.13, 0.18, p); noise({ freq: 240, q: 6, vol: 0.05, dur: 0.3, at: 0.1, pan: p }); tone(900, { vol: 0.03, dur: 0.08, at: 0.3, to: 1500, pan: p }); };
  A.no = function () { tone(196, { type: "triangle", vol: 0.08, dur: 0.1 }); tone(175, { type: "triangle", vol: 0.08, dur: 0.14, at: 0.1 }); };
  A.dry = function (a, p) { tone(note(9), { vol: 0.04, dur: 0.3, to: note(4), pan: p, wet: 0.5 }); noise({ freq: 5000, q: 1, vol: 0.012, dur: 0.25, pan: p }); };
  A.wilt = function (a, p) { tone(note(4), { vol: 0.045, dur: 0.4, to: note(-3), pan: p, wet: 0.5 }); };
  A.recruit = function (a, p) { for (let i = 0; i < 5; i++) noise({ freq: 320, q: 9, vol: 0.05, dur: 0.035, at: i * 0.045, pan: p, wet: 0.1 }); tone(note(14), { type: "triangle", vol: 0.05, dur: 0.08, at: 0.24, pan: p }); tone(note(16), { type: "triangle", vol: 0.05, dur: 0.1, at: 0.33, pan: p }); };
  A.hornetWarn = function (a, p) { for (let i = 0; i < 3; i++) tone(92, { type: "sawtooth", vol: 0.1, dur: 0.22, at: i * 0.3, to: 80, pan: p, wet: 0.4 }); };
  A.snatch = function (a, p) { tone(240, { type: "sawtooth", vol: 0.13, dur: 0.16, to: 90, pan: p }); noise({ freq: 900, vol: 0.08, dur: 0.14, pan: p }); };
  A.ballCall = function (a, p) { for (let i = 0; i < 5; i++) tone(300 + i * 45, { type: "square", vol: 0.045, dur: 0.05, at: i * 0.045, pan: p }); };
  A.hornetDown = function (a, p) { noise({ type: "lowpass", freq: 300, vol: 0.13, dur: 0.32, pan: p, wet: 0.5 }); tone(70, { vol: 0.2, dur: 0.3, to: 40, pan: p }); [0, 7, 12, 19].forEach(function (n, i) { pluck(note(n), 0.13, 0.12 + i * 0.08, p); }); };
  A.rain = function () { noise({ type: "lowpass", freq: 180, vol: 0.06, dur: 1.4, att: 0.3, wet: 0.6 }); };
  A.refresh = function (a, p) { [16, 19, 24].forEach(function (n, i) { tone(note(n), { vol: 0.05, dur: 0.3, at: i * 0.06, pan: p, wet: 0.7 }); }); };
  A.dusk = function () { [12, 9, 7, 4, 0].forEach(function (n, i) { pluck(note(n), 0.09, i * 0.22, 0.4 - i * 0.2, 0.7); }); };
  A.dawn = function () { [0, 4, 7, 12].forEach(function (n, i) { pluck(note(n), 0.09, i * 0.16, -0.4 + i * 0.25, 0.7); }); bird(); };
  A.learn = function () { [0, 7, 12, 16, 19].forEach(function (n, i) { pluck(note(n), 0.09, i * 0.06, (i - 2) / 5); }); };
  A.card = function () { tone(700, { vol: 0.05, dur: 0.06, to: 900 }); noise({ freq: 3200, q: 1, vol: 0.015, dur: 0.06 }); };
  A.goal = function () { [7, 12, 16, 19, 24].forEach(function (n, i) { pluck(note(n), 0.12, i * 0.09); }); bell(note(31), 0.06, 0.45); };
  A.gust = function () { noise({ freq: 300, to: 900, q: 1.2, vol: 0.06, dur: 1.3, att: 0.5, wet: 0.5 }); };
  A.huddle = function () { [-12, -5, 0, 4].forEach(function (n) { tone(note(n), { type: "triangle", vol: 0.05, dur: 0.9, att: 0.03, wet: 0.5 }); }); tone(60, { vol: 0.12, dur: 0.18, to: 42 }); };
  A.huddleMiss = function () { tone(110, { type: "sine", vol: 0.1, dur: 0.35, to: 80 }); };
  A.shiver = function () { noise({ freq: 220, q: 5, vol: 0.05, dur: 0.15 }); };
  A.dead = function () { [7, 4, 0, -5].forEach(function (n, i) { tone(note(n - 12), { type: "sine", vol: 0.1, dur: 1.4, at: i * 0.5, att: 0.1, wet: 0.7 }); }); };
  A.spring = function () { [0, 4, 7, 12, 16, 19, 24].forEach(function (n, i) { pluck(note(n), 0.12, i * 0.11, (i - 3) / 5, 0.7); }); bird(); };
  A.jar = function () { bell(1500, 0.05); };
  A.note = function () { tone(note(19), { vol: 0.05, dur: 0.18, wet: 0.5 }); tone(note(24), { vol: 0.05, dur: 0.26, at: 0.1, wet: 0.5 }); };
  A.wish = function () { [0, 4, 7, 12, 16, 19, 24].forEach(function (n, i) { pluck(note(n), 0.12, i * 0.06, (i - 3) / 5); }); bell(note(31), 0.07, 0.42); };
  A.flow = function () { for (let i = 0; i < 10; i++) pluck(note(SCALE[i]), 0.09, i * 0.05, (i - 5) / 6); noise({ type: "highpass", freq: 3000, vol: 0.04, dur: 1.2, att: 0.5, wet: 0.6 }); };
  A.raid = function () { for (let i = 0; i < 5; i++) tone(104 - i * 4, { type: "sawtooth", vol: 0.11, dur: 0.2, at: i * 0.22, to: 78, wet: 0.4 }); };
  A.waspWarn = function (a, p) { for (let i = 0; i < 4; i++) tone(170, { type: "sawtooth", vol: 0.06, dur: 0.1, at: i * 0.14, to: 150, pan: p }); };
  A.rob = function (a, p) { tone(520, { type: "square", vol: 0.05, dur: 0.07, to: 260, pan: p }); tone(390, { type: "square", vol: 0.04, dur: 0.09, at: 0.07, to: 200, pan: p }); };
  A.gold = function () { [12, 16, 19, 24, 28, 31].forEach(function (n, i) { bell(note(n), 0.035, i * 0.05, (i - 2.5) / 4); }); };
  A.star = function (i) { const n = [12, 16, 19][i || 0] || 12; bell(note(n), 0.07, 0, [-0.4, 0, 0.4][i || 0]); pluck(note(n), 0.07); };
  A.reroll = function () { for (let i = 0; i < 3; i++) noise({ freq: 1800 + i * 500, q: 3, vol: 0.05, dur: 0.07, at: i * 0.06 }); };

  return {
    boot: boot, play: function (name, arg, pan) { if (A[name]) A[name](arg, pan); },
    setSeason: setSeason, mix: mixTo,
    setOn: function (v) { on = !!v; if (master) ramp(master.gain, on ? 0.9 : 0, 0.1); },
    setMusic: function (v) { music = !!v; },
    suspend: function () { if (ac && ac.state === "running") ac.suspend(); },
    resume: function () { if (ac && ac.state === "suspended") ac.resume(); }
  };
}

root.HiveSound = { create: create };
})(typeof self !== "undefined" ? self : this);
