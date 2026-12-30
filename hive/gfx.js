/* gfx.js — the meadow, the comb and every bee, painted from above.

   sim.js knows where things are. This file is what they look like, and it
   owns nothing that matters: delete every particle and wobble in here and
   the game plays exactly the same. That is the rule that keeps the polish
   honest. A bee on screen is where the sim says she is, give or take a
   wingbeat.

   One canvas, drawn back to front each frame:

     ground     painted once per season into an off-screen sheet
     wind       light crossing the grass, and the blades that lean with it
     shadows    thrown by a sun that crosses the sky, long at dawn and dusk
     bee-lines  a dotted trail from the hive to each flower it is working
     flowers    two cached layers per kind, so one can open inside the other
     the comb   wax, honey rising in each cell, the nursery, the queen
     bees       sprites turned to face where they are going
     weather    rain and what it leaves, leaves, snow, the light of the hour

   Everything is in meadow units until the last moment; `cam` turns them
   into pixels, so the view can pull back as the hive grows without a single
   number in the game changing.

   Nothing here is an image file. Every sprite is drawn by the code below
   into a sheet the first time it is needed, at the size the camera wants,
   and stamped from there.                                                  */
(function (root) {
"use strict";
const Sim = root.HiveSim, D = root.HiveData;
const TAU = Math.PI * 2;
const C = Sim.CFG;
const FONT = "ui-rounded, 'SF Pro Rounded', system-ui, sans-serif";

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function ease(t) { return t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t); }
function backOut(t) { t = clamp(t, 0, 1) - 1; return 1 + t * t * (2.7 * t + 1.7); }
/* a hash that is the same every time, for things that must not flicker */
function hash(n) { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); }
function rgbOf(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
/* two colours, mixed, and given back the way they came (#rrggbb) so a mix can be mixed again */
function mix(a, b, t) {
  const pa = rgbOf(a), pb = rgbOf(b);
  const n = (Math.round(lerp(pa[0], pb[0], t)) << 16) | (Math.round(lerp(pa[1], pb[1], t)) << 8) | Math.round(lerp(pa[2], pb[2], t));
  return "#" + ("000000" + n.toString(16)).slice(-6);
}
function rgba(hex, a) { const p = rgbOf(hex); return "rgba(" + p[0] + "," + p[1] + "," + p[2] + "," + a + ")"; }
function sheet(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

const SEASON = {
  spring: { a: "#a8d876", b: "#6fb055", light: "#c6ea90", dark: "#559a46", blade: ["#4f9442", "#7cc05c", "#3f8338"], specks: ["#ffffff", "#ffe36e", "#ffc4dd"], shadow: "26,46,16", mote: "#fff7dc", flurry: ["#ffd6e6", "#ffffff", "#ffc4dd"] },
  summer: { a: "#bfd86a", b: "#86ad48", light: "#e1e77e", dark: "#6a973c", blade: ["#679639", "#a3c254", "#557f32"], specks: ["#ffffff", "#ffd84d", "#c9b0ff"], shadow: "36,46,10", mote: "#fff1a8", flurry: ["#fff6c8", "#ffffff", "#ffe9a0"] },
  autumn: { a: "#d9b666", b: "#a98342", light: "#edd186", dark: "#8f6a37", blade: ["#94733a", "#c79c4a", "#7c5c2c"], specks: ["#e2703a", "#c9502e", "#f0b040"], shadow: "50,30,8", mote: "#ffe2a8", flurry: ["#e2703a", "#f0b040", "#c9502e", "#9c3a22"] },
  winter: { a: "#f3f7fd", b: "#cdd9ea", light: "#ffffff", dark: "#aebfd8", blade: ["#b4c4da", "#d2dcec", "#9fb2cc"], specks: ["#ffffff", "#e3ecf7", "#ffffff"], shadow: "40,60,104", mote: "#ffffff", flurry: ["#ffffff", "#eaf2ff"] }
};

function create(canvas) {
  const ctx = canvas.getContext("2d");
  const G = {
    W: 0, H: 0, dpr: 1, t: 0, calm: false,
    /* how much picture this device can afford: 2 is all of it, 0 is the game
       with the weather thinned out. app.js steps it down if frames run long. */
    q: 2,
    cam: { cx: 0, cy: 0, scale: 400 },
    ground: {}, groundFrom: null, groundTo: "spring", groundMix: 1, canopy: null, frostSheet: null,
    sprites: { scale: 0, flowers: {} }, glows: {},
    bees: {}, flowers: {}, cellFill: [], cellPop: {}, cellBorn: {},
    parts: [], rings: [], floats: [], rays: [], ambient: [], flies: [], flutter: [], blades: [], splashes: [],
    egg: null, focus: null, dance: null, waves: [],
    shake: 0, punch: 0, flashA: 0, flashCol: "#ffffff", hiveR: 0, queenPulse: 0, warm: 0, gust: 0, squeeze: 0,
    sun: { x: 0, y: 1, a: 0.2 }, rainbow: 0, hadClouds: false, flurry: 0, bird: null, birdT: 12, sheen: 0
  };

  function resize(w, h, dpr) {
    G.W = w; G.H = h; G.dpr = dpr;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    G.ground = {}; G.canopy = null; G.frostSheet = null; G.mist = null; G.vignette = null;
    G.sprites.scale = 0;
    G.ambient.length = 0; G.flies.length = 0; G.blades.length = 0;
  }
  function sx(x) { return G.cam.cx + x * G.cam.scale; }
  function sy(y) { return G.cam.cy + y * G.cam.scale; }
  /* the wind, as one number at a place: grass, petals, leaves and snow all ask it */
  function wind(x, y) {
    const w = Math.sin(G.t * 0.9 + x * 0.006 + y * 0.004) * 0.6 + Math.sin(G.t * 2.3 + x * 0.013) * 0.4;
    return w * (G.calm ? 0.25 : 1) * (1 + G.gust * 2.5);
  }

  /* a soft light, kept as a sprite: every sparkle, firefly and halo is this */
  function glow(col) {
    if (G.glows[col]) return G.glows[col];
    const c = sheet(64, 64), g = c.getContext("2d"), rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, rgba(col, 1)); rg.addColorStop(0.3, rgba(col, 0.5)); rg.addColorStop(1, rgba(col, 0));
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    return (G.glows[col] = c);
  }
  function light(x, y, r, col, a) { ctx.globalAlpha = a; ctx.drawImage(glow(col), x - r, y - r, r * 2, r * 2); }

  /* ================= the ground ================= */
  function groundSheet(season) {
    if (G.ground[season]) return G.ground[season];
    const P = SEASON[season], k = 0.8, w = G.W * k, h = G.H * k;
    const c = sheet(w, h), g = c.getContext("2d");
    const base = g.createLinearGradient(0, 0, w * 0.3, h);
    base.addColorStop(0, P.a); base.addColorStop(1, P.b);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const seed = { spring: 1, summer: 2, autumn: 3, winter: 4 }[season] * 1000;
    /* soft patches of lighter and darker grass, so it is a field and not a colour */
    for (let i = 0; i < 80; i++) {
      const x = hash(seed + i) * w, y = hash(seed + i + 0.5) * h, r = (0.05 + 0.2 * hash(seed + i + 0.25)) * Math.max(w, h);
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, i % 2 ? P.light : P.dark); rg.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = 0.3; g.fillStyle = rg;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    /* long soft bands, the way a field lies in ridges when you look down on it */
    g.save(); g.rotate(-0.42);
    for (let i = 0; i < 16; i++) {
      const y = (i / 16) * (h + w) * 1.1 - w * 0.4, bh = 16 + 40 * hash(seed + i * 9.1);
      const bg = g.createLinearGradient(0, y, 0, y + bh);
      bg.addColorStop(0, "rgba(255,255,255,0)"); bg.addColorStop(0.5, i % 2 ? rgba(P.light, 0.16) : rgba(P.dark, 0.13)); bg.addColorStop(1, "rgba(255,255,255,0)");
      g.globalAlpha = 1; g.fillStyle = bg; g.fillRect(-w, y, w * 3, bh);
    }
    g.restore();
    g.globalAlpha = 1;
    /* blades: short strokes, leaning the same way the wind does */
    const n = Math.round(w * h / 120);
    g.lineCap = "round";
    for (let i = 0; i < n; i++) {
      const x = hash(seed + i * 1.7) * w, y = hash(seed + i * 2.3) * h, l = 2.5 + 5 * hash(seed + i * 3.1);
      g.strokeStyle = P.blade[i % 3]; g.globalAlpha = 0.26 + 0.32 * hash(seed + i * 0.9);
      g.lineWidth = 0.9;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * 0.2, y - l * 0.6, x + l * 0.55, y - l); g.stroke();
    }
    /* tufts: a few longer blades from one root, with a shadow under them */
    for (let i = 0; i < n / 60; i++) {
      const x = hash(seed + i * 11.3) * w, y = hash(seed + i * 13.7) * h, l = 6 + 8 * hash(seed + i * 4.1);
      g.globalAlpha = 0.18; g.fillStyle = P.dark;
      g.beginPath(); g.ellipse(x + 1, y + 1.5, l * 0.6, l * 0.28, 0, 0, TAU); g.fill();
      g.lineWidth = 1.3;
      for (let b = 0; b < 6; b++) {
        const a = -Math.PI / 2 + (b - 2.5) * 0.3 + (hash(seed + i + b) - 0.5) * 0.3, bl = l * (0.6 + 0.4 * hash(seed + i * 3 + b));
        g.globalAlpha = 0.5 + 0.3 * hash(seed + b + i); g.strokeStyle = P.blade[(b + i) % 3];
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * bl * 0.5, y + Math.sin(a) * bl * 0.6, x + Math.cos(a) * bl + 1.5, y + Math.sin(a) * bl); g.stroke();
      }
    }
    /* and the small things in it, each season its own */
    for (let i = 0; i < n / 22; i++) {
      const x = hash(seed + i * 5.3) * w, y = hash(seed + i * 7.1) * h, r = 1 + 1.7 * hash(seed + i * 1.3), kind = hash(seed + i * 2.9);
      g.globalAlpha = 0.55 + 0.4 * hash(seed + i);
      if (season === "autumn") {
        /* fallen leaves, each with the shadow that says it is lying on something */
        g.save(); g.translate(x, y); g.rotate(hash(i) * TAU);
        g.fillStyle = "rgba(40,20,0,.25)"; g.beginPath(); g.ellipse(0.8, 1, r * 2.1, r * 1, 0, 0, TAU); g.fill();
        g.fillStyle = P.specks[i % 3]; g.beginPath(); g.ellipse(0, 0, r * 2.1, r * 1, 0, 0, TAU); g.fill();
        g.strokeStyle = "rgba(90,40,10,.4)"; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-r * 1.8, 0); g.lineTo(r * 1.8, 0); g.stroke();
        g.restore();
      } else if (season === "winter") {
        g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x, y, r * 0.9, 0, TAU); g.fill();
      } else if (kind < 0.45) {
        /* a daisy: five white dots round a yellow one */
        g.fillStyle = P.specks[i % 3];
        for (let p = 0; p < 5; p++) { const a = p * TAU / 5 + i; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, r * 0.62, 0, TAU); g.fill(); }
        g.fillStyle = "#f0b93a"; g.beginPath(); g.arc(x, y, r * 0.5, 0, TAU); g.fill();
      } else if (kind < 0.75) {
        /* a clover leaf: three round leaflets */
        g.fillStyle = P.blade[1]; g.globalAlpha *= 0.8;
        for (let p = 0; p < 3; p++) { const a = p * TAU / 3 + i; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.95, 0, TAU); g.fill(); }
      } else { g.fillStyle = P.specks[i % 3]; g.beginPath(); g.arc(x, y, r * 0.8, 0, TAU); g.fill(); }
    }
    /* a few stones, half sunk */
    for (let i = 0; i < Math.max(4, n / 900); i++) {
      const x = hash(seed + i * 31.7) * w, y = hash(seed + i * 17.3) * h, r = 2.5 + 4 * hash(seed + i * 6.1);
      g.globalAlpha = 0.3; g.fillStyle = "rgba(20,25,10,1)"; g.beginPath(); g.ellipse(x + 1.2, y + 1.6, r * 1.15, r * 0.8, 0, 0, TAU); g.fill();
      g.globalAlpha = 0.85; g.fillStyle = season === "winter" ? "#c4cedd" : "#a9a394"; g.beginPath(); g.ellipse(x, y, r, r * 0.72, 0.4, 0, TAU); g.fill();
      g.globalAlpha = 0.5; g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.25, r * 0.4, r * 0.2, 0.4, 0, TAU); g.fill();
    }
    if (season === "winter") {
      /* drifts: blue in their hollows */
      for (let i = 0; i < 26; i++) {
        const x = hash(seed + i * 3.9) * w, y = hash(seed + i * 8.3) * h, r = 30 + 70 * hash(seed + i * 1.9);
        const rg = g.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r);
        rg.addColorStop(0, "rgba(255,255,255,.85)"); rg.addColorStop(0.7, "rgba(214,226,243,.35)"); rg.addColorStop(1, "rgba(150,175,215,0)");
        g.globalAlpha = 0.7; g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    g.globalAlpha = 1;
    G.ground[season] = c;
    return c;
  }
  function setSeason(season) {
    if (season === G.groundTo) return;
    G.groundFrom = G.groundTo; G.groundTo = season; G.groundMix = 0;
    G.ambient.length = 0; G.blades.length = 0;
    /* a season arrives on the wind: petals, seed, leaves or snow, once across */
    G.flurry = 1;
  }
  function drawGround(dt) {
    G.groundMix = Math.min(1, G.groundMix + dt / 2.4);
    ctx.globalAlpha = 1;
    if (G.groundFrom && G.groundMix < 1) {
      ctx.drawImage(groundSheet(G.groundFrom), 0, 0, G.W, G.H);
      ctx.globalAlpha = ease(G.groundMix);
    }
    ctx.drawImage(groundSheet(G.groundTo), 0, 0, G.W, G.H);
    ctx.globalAlpha = 1;
  }
  /* light moving over the grass, the way wind shows on a field from a hill */
  function drawWind(view) {
    if (G.calm || G.q < 1 || view.night > 0.6 || view.winter > 0.5) return;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    ctx.transform(1, 0, -0.45, 1, G.H * 0.225, 0);
    const span = G.W + G.H;
    for (let i = 0; i < 3; i++) {
      const u = ((G.t * 0.045 + i / 3) % 1), x = -G.H * 0.5 + u * span * 1.3, bw = 70 + 50 * i;
      const bg = ctx.createLinearGradient(x, 0, x + bw, 0);
      bg.addColorStop(0, "rgba(255,255,220,0)"); bg.addColorStop(0.5, "rgba(255,255,220," + 0.075 * (1 - view.night) * Math.sin(u * Math.PI) + ")"); bg.addColorStop(1, "rgba(255,255,220,0)");
      ctx.fillStyle = bg; ctx.fillRect(x, -10, bw, G.H + 20);
    }
    ctx.restore();
  }
  /* blades that stand up out of the picture and lean when the wind crosses them */
  function drawBlades(view) {
    const P = SEASON[view.season], want = G.calm ? 0 : Math.round(Math.min(190, G.W * G.H / 4200) * [0.35, 0.65, 1][G.q]);
    if (G.blades.length !== want) {
      G.blades.length = 0;
      for (let i = 0; i < want; i++) G.blades.push({ x: hash(i * 3.1 + 7) * G.W, y: hash(i * 5.7 + 3) * G.H, l: 7 + 9 * hash(i * 9.3), c: i % 3, a: 0.55 + 0.4 * hash(i * 1.3) });
    }
    const hx = sx(0), hy = sy(0), keep = G.hiveR * G.cam.scale * 1.25;
    ctx.lineCap = "round"; ctx.lineWidth = 1.5;
    for (const b of G.blades) {
      if (Math.hypot(b.x - hx, b.y - hy) < keep) continue;
      const w = wind(b.x, b.y) * b.l * 0.42;
      ctx.globalAlpha = b.a * (view.winter > 0.5 ? 0.45 : 1); ctx.strokeStyle = P.blade[b.c];
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.quadraticCurveTo(b.x + w * 0.3, b.y - b.l * 0.6, b.x + w + 2, b.y - b.l); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  /* the shade of trees that are just out of the picture: it says there is a world past the edge */
  function drawCanopy(view) {
    if (!G.canopy) {
      const c = sheet(256, 256), g = c.getContext("2d");
      for (let i = 0; i < 70; i++) {
        const a = hash(i * 2.1) * TAU, rr = Math.sqrt(hash(i * 4.7)) * 100, x = 128 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr, r = 12 + 26 * hash(i * 7.9);
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, "rgba(0,0,0,.5)"); rg.addColorStop(0.6, "rgba(0,0,0,.28)"); rg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      G.canopy = c;
    }
    const a = 0.3 * (1 - view.night * 0.7) * (1 - view.winter * 0.6);
    if (a < 0.02 || G.q < 1) return;
    const s = Math.max(G.W, G.H) * 0.78, sw = G.calm ? 0 : Math.sin(G.t * 0.5) * 7, sw2 = G.calm ? 0 : Math.cos(G.t * 0.37) * 6;
    ctx.globalAlpha = a;
    ctx.drawImage(G.canopy, -s * 0.52 + sw + G.sun.x * 0.6, -s * 0.5 + sw2, s, s);
    ctx.drawImage(G.canopy, G.W - s * 0.45 - sw + G.sun.x * 0.6, G.H - s * 0.48 + sw2, s, s);
    ctx.globalAlpha = 1;
  }

  /* ================= sprites ================= */
  function petal(g, len, wid) {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.3, -wid, len * 0.85, -wid * 0.8, len, 0);
    g.bezierCurveTo(len * 0.85, wid * 0.8, len * 0.3, wid, 0, 0);
    g.closePath();
  }
  /* a petal with some body to it: shaded from the base, edged, and creased */
  function petalFull(g, len, wid, c1, c2) {
    const gr = g.createLinearGradient(0, 0, len, 0);
    gr.addColorStop(0, c2); gr.addColorStop(0.55, c1); gr.addColorStop(1, mix(c1, "#ffffff", 0.3));
    petal(g, len, wid); g.fillStyle = gr; g.fill();
    g.strokeStyle = rgba(c2, 0.55); g.lineWidth = Math.max(0.6, len * 0.022); g.stroke();
    g.strokeStyle = "rgba(255,255,255,.3)"; g.lineWidth = Math.max(0.5, len * 0.018);
    g.beginPath(); g.moveTo(len * 0.18, 0); g.lineTo(len * 0.8, 0); g.stroke();
  }
  function leaf(g, len, wid, col) {
    const gr = g.createLinearGradient(0, -wid, 0, wid);
    gr.addColorStop(0, mix(col, "#ffffff", 0.18)); gr.addColorStop(1, mix(col, "#000000", 0.2));
    petal(g, len, wid); g.fillStyle = gr; g.fill();
    g.strokeStyle = "rgba(24,60,20,.5)"; g.lineWidth = Math.max(0.6, len * 0.035);
    g.beginPath(); g.moveTo(len * 0.08, 0); g.lineTo(len * 0.92, 0); g.stroke();
    g.lineWidth = Math.max(0.4, len * 0.016);
    for (let i = 1; i < 4; i++) { const x = len * (0.2 + i * 0.17); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + len * 0.1, -wid * 0.55); g.moveTo(x, 0); g.lineTo(x + len * 0.1, wid * 0.55); g.stroke(); }
  }
  /* A flower is two sheets: what lies underneath (leaves, outer petals) and
     what stands in the middle of it. Drawn one after the other they are a
     flower; drawn at different sizes they are a flower opening.            */
  function paintFlower(sp, giant, px) {
    /* px is for a portrait: paint her at exactly this size, whatever the camera is doing */
    const L = D.SPECIES[sp].look, R = px || L.r * G.cam.scale * (giant ? 1.5 : 1) * G.dpr;
    const size = R * 3, back = sheet(size, size), front = sheet(size, size);
    const g = back.getContext("2d"), f = front.getContext("2d");
    g.translate(size / 2, size / 2); f.translate(size / 2, size / 2);
    const seed = sp.length * 13 + sp.charCodeAt(0);
    const nl = L.shape === "umbel" ? 4 : 3;
    for (let i = 0; i < nl; i++) {
      g.save(); g.rotate(i * TAU / nl + hash(seed + i) * 0.9);
      leaf(g, R * 1.4, R * 0.36, i % 2 ? "#4f8a3c" : "#5f9a45");
      g.restore();
    }
    const dot = function (c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
    /* the dip in the middle of a flower: it is what makes it a cup and not a badge */
    const well = function (c, r) { const rg = c.createRadialGradient(0, 0, 0, 0, 0, r); rg.addColorStop(0, "rgba(40,10,40,.3)"); rg.addColorStop(1, "rgba(40,10,40,0)"); c.fillStyle = rg; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); };
    if (L.shape === "cup") {
      for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * TAU / 3 + 0.3); petalFull(g, R, R * 0.44, L.c1, L.c2); g.restore(); }
      well(g, R * 0.5);
      for (let i = 0; i < 3; i++) { f.save(); f.rotate(i * TAU / 3 + TAU / 6 + 0.3); petalFull(f, R * 0.84, R * 0.36, mix(L.c1, "#ffffff", 0.15), L.c2); f.restore(); }
      well(f, R * 0.32);
      for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.9; dot(f, Math.cos(a) * R * 0.14, Math.sin(a) * R * 0.14, R * 0.085, L.core); dot(f, Math.cos(a) * R * 0.13, Math.sin(a) * R * 0.13 - R * 0.02, R * 0.03, "#fff3c0"); }
    } else if (L.shape === "puff") {
      for (let i = 0; i < L.petals; i++) { g.save(); g.rotate(i * TAU / L.petals + 2); petal(g, R, R * 0.085); g.fillStyle = L.c1; g.fill(); g.strokeStyle = rgba(L.c2, 0.5); g.lineWidth = R * 0.012; g.stroke(); g.restore(); }
      well(g, R * 0.6);
      for (let i = 0; i < 16; i++) { f.save(); f.rotate(i * TAU / 16 + 1.44); petal(f, R * 0.72, R * 0.085); f.fillStyle = mix(L.c1, L.c2, 0.45); f.fill(); f.restore(); }
      for (let i = 0; i < 10; i++) { f.save(); f.rotate(i * TAU / 10 + 0.92); petal(f, R * 0.46, R * 0.085); f.fillStyle = L.c2; f.fill(); f.restore(); }
      dot(f, 0, 0, R * 0.16, L.core); dot(f, -R * 0.04, -R * 0.04, R * 0.06, "rgba(255,240,170,.7)");
    } else if (L.shape === "round") {
      for (let i = 0; i < L.petals; i++) {
        const a = i * TAU / L.petals - 0.4, x = Math.cos(a) * R * 0.5, y = Math.sin(a) * R * 0.5;
        const rg = g.createRadialGradient(x * 0.3, y * 0.3, R * 0.04, x, y, R * 0.54);
        rg.addColorStop(0, mix(L.c1, L.c2, 0.25)); rg.addColorStop(0.45, L.c1); rg.addColorStop(0.82, L.c1); rg.addColorStop(1, L.c2);
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, R * 0.5, 0, TAU); g.fill();
        g.strokeStyle = rgba(L.c2, 0.5); g.lineWidth = R * 0.018; g.stroke();
        g.strokeStyle = "rgba(255,150,180,.35)"; g.lineWidth = R * 0.014; g.beginPath(); g.moveTo(x * 0.25, y * 0.25); g.lineTo(x * 1.6, y * 1.6); g.stroke();
      }
      well(g, R * 0.34);
      for (let i = 0; i < 11; i++) { const a = i * TAU / 11, rr = R * (i % 2 ? 0.2 : 0.14); f.strokeStyle = "rgba(240,200,90,.9)"; f.lineWidth = R * 0.018; f.beginPath(); f.moveTo(0, 0); f.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); f.stroke(); dot(f, Math.cos(a) * rr, Math.sin(a) * rr, R * 0.042, i % 2 ? L.core : "#fff3b0"); }
      dot(f, 0, 0, R * 0.07, "#d9b23a");
    } else if (L.shape === "ball") {
      /* a clover head: a soft ball of florets, palest at the tips */
      const bg = g.createRadialGradient(-R * 0.15, -R * 0.15, R * 0.1, 0, 0, R * 0.84);
      bg.addColorStop(0, mix(L.c2, "#ffffff", 0.3)); bg.addColorStop(1, mix(L.c2, "#000000", 0.12));
      g.fillStyle = bg; g.beginPath(); g.arc(0, 0, R * 0.82, 0, TAU); g.fill();
      for (let ring = 3; ring >= 0; ring--) {
        const n = [1, 6, 11, 16][ring], rr = ring * R * 0.26, c = ring > 1 ? g : f;
        for (let i = 0; i < n; i++) {
          const a = i * TAU / n + ring * 0.6;
          c.save(); c.translate(Math.cos(a) * rr, Math.sin(a) * rr); c.rotate(a);
          petal(c, R * 0.3, R * 0.1); c.fillStyle = ring > 1 ? L.c1 : mix(L.c1, L.c2, 0.45); c.fill();
          c.strokeStyle = "rgba(190,110,150,.4)"; c.lineWidth = R * 0.018; c.stroke();
          c.restore();
        }
      }
    } else if (L.shape === "spike") {
      for (let i = 0; i < L.petals; i++) {
        const c = i % 2 ? f : g;
        c.save(); c.rotate(i * TAU / L.petals + hash(seed + i * 3) * 0.3);
        c.strokeStyle = "#6d8a5a"; c.lineWidth = R * 0.05; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 0); c.lineTo(R * 0.5, 0); c.stroke();
        for (let k = 0; k < 6; k++) {
          const u = k / 5, x = R * (0.4 + 0.6 * u), ry = R * (0.13 - 0.07 * u);
          c.fillStyle = k % 2 ? L.c1 : L.c2; c.beginPath(); c.ellipse(x, 0, R * 0.1, ry, 0, 0, TAU); c.fill();
          c.fillStyle = "rgba(255,255,255,.28)"; c.beginPath(); c.ellipse(x - R * 0.02, -ry * 0.35, R * 0.05, ry * 0.35, 0, 0, TAU); c.fill();
        }
        c.restore();
      }
      dot(f, 0, 0, R * 0.12, L.core);
    } else if (L.shape === "ray") {
      for (let i = 0; i < L.petals; i++) { g.save(); g.rotate(i * TAU / L.petals); petalFull(g, R, R * 0.16, L.c1, L.c2); g.restore(); }
      for (let i = 0; i < L.petals; i++) { f.save(); f.rotate((i + 0.5) * TAU / L.petals); petalFull(f, R * 0.88, R * 0.14, mix(L.c1, "#ffffff", 0.12), mix(L.c1, L.c2, 0.6)); f.restore(); }
      const cr = R * (sp === "sunflower" ? 0.46 : 0.3);
      const rg = f.createRadialGradient(-cr * 0.25, -cr * 0.25, cr * 0.1, 0, 0, cr);
      rg.addColorStop(0, mix(L.core, "#ffffff", 0.18)); rg.addColorStop(0.5, L.core); rg.addColorStop(1, mix(L.core, "#000000", 0.35));
      f.fillStyle = rg; f.beginPath(); f.arc(0, 0, cr, 0, TAU); f.fill();
      /* seeds in the spiral a real one grows them in */
      for (let i = 1; i < 40; i++) { const a = i * 2.39996, rr = cr * 0.93 * Math.sqrt(i / 40); dot(f, Math.cos(a) * rr, Math.sin(a) * rr, cr * 0.05, sp === "sunflower" ? "rgba(255,200,90,.55)" : "rgba(150,90,0,.45)"); }
      f.strokeStyle = sp === "sunflower" ? "rgba(255,190,60,.6)" : "rgba(255,255,255,.5)"; f.lineWidth = cr * 0.07; f.beginPath(); f.arc(0, 0, cr * 0.96, 0, TAU); f.stroke();
    } else if (L.shape === "plume") {
      for (let i = 0; i < 5; i++) {
        const c = i % 2 ? f : g;
        c.save(); c.rotate(i * TAU / 5 + 0.2);
        for (let k = 0; k < L.petals; k++) {
          const u = k / (L.petals - 1), a = u * 0.9, rr = R * (0.12 + 0.88 * u), pr = R * (0.15 - 0.08 * u);
          dot(c, Math.cos(a) * rr, Math.sin(a) * rr, pr, k % 2 ? L.c1 : L.c2);
          dot(c, Math.cos(a) * rr - pr * 0.3, Math.sin(a) * rr - pr * 0.3, pr * 0.4, "rgba(255,250,200,.45)");
        }
        c.restore();
      }
      dot(f, 0, 0, R * 0.13, L.core);
    } else { /* umbel */
      for (let i = 0; i <= L.petals; i++) {
        const c = i === L.petals ? f : g;
        const a = i * TAU / L.petals, rr = i === L.petals ? 0 : R * 0.6, x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        const rg = c.createRadialGradient(x - R * 0.08, y - R * 0.08, R * 0.02, x, y, R * 0.3);
        rg.addColorStop(0, mix(L.c1, "#ffffff", 0.3)); rg.addColorStop(0.5, L.c1); rg.addColorStop(1, L.c2);
        c.fillStyle = rg; c.beginPath(); c.arc(x, y, R * 0.29, 0, TAU); c.fill();
        for (let k = 0; k < 5; k++) { const b = k * TAU / 5 + i; dot(c, x + Math.cos(b) * R * 0.15, y + Math.sin(b) * R * 0.15, R * 0.035, L.core); }
      }
    }
    return { back: back, front: front, R: R / G.dpr, size: size / G.dpr };
  }
  function flowerSprite(sp, giant) {
    const key = sp + (giant ? "+" : "");
    if (!G.sprites.flowers[key]) G.sprites.flowers[key] = paintFlower(sp, giant);
    return G.sprites.flowers[key];
  }
  /* a bee, nose to the right. wing 0 and 1 are two beats in the air; -1 is walking */
  function paintBee(len, kind, wing, look) {
    const L = len * G.dpr, S = L * 2.5, c = sheet(S, S), g = c.getContext("2d");
    g.translate(S / 2, S / 2);
    const wasp = kind === "wasp", hornet = kind === "hornet" || wasp, queen = kind === "queen";
    const body = wasp ? "#ffe02a" : hornet ? "#f2a01c" : queen ? (look && look.body) || "#f2b030" : "#f8bd3c";
    const dark = wasp ? "#14100a" : hornet ? "#2a1408" : "#3a2410";
    const ab = queen ? 0.52 : wasp ? 0.4 : 0.36, aw = queen ? 0.19 : wasp ? 0.15 : 0.21, th = hornet ? 0.2 : 0.185;
    const circle = function (x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    g.lineCap = "round";
    if (wing < 0) {
      /* six legs, when she is on her feet */
      g.strokeStyle = dark; g.lineWidth = Math.max(1, L * 0.036);
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
        const bx = L * (0.2 - i * 0.13);
        g.beginPath(); g.moveTo(bx, side * L * 0.1); g.quadraticCurveTo(bx + L * (0.07 - i * 0.06), side * L * 0.25, bx + L * (0.12 - i * 0.12), side * L * 0.32); g.stroke();
      }
    } else {
      /* wings in the air are a blur: three ghosts of the one wing */
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
        g.save(); g.rotate(side * ((wing ? 1.2 : 0.62) + (k - 1) * 0.24)); g.globalAlpha = k === 1 ? 0.55 : 0.22;
        const wg = g.createLinearGradient(-L * 0.76, 0, L * 0.1, 0);
        wg.addColorStop(0, hornet ? "rgba(255,214,176,.95)" : "rgba(255,255,255,.98)"); wg.addColorStop(1, hornet ? "rgba(220,150,110,.5)" : "rgba(196,224,255,.6)");
        g.fillStyle = wg; g.beginPath(); g.ellipse(-L * 0.3, 0, L * 0.47, L * 0.17, 0, 0, TAU); g.fill();
        if (k === 1) { g.strokeStyle = hornet ? "rgba(110,50,20,.4)" : "rgba(110,135,170,.45)"; g.lineWidth = L * 0.02; g.stroke(); }
        g.restore();
      }
      g.globalAlpha = 1;
    }
    /* a dark edge first, so she reads against grass, petals and comb alike */
    g.fillStyle = "rgba(34,20,6,.92)";
    g.beginPath(); g.ellipse(-L * ab * 0.75, 0, L * ab + L * 0.035, L * aw + L * 0.035, 0, 0, TAU); g.fill();
    circle(L * 0.12, 0, L * th + L * 0.03); circle(L * 0.36, 0, L * 0.13 + L * 0.03);
    /* abdomen: round, banded, and a little shiny */
    g.save();
    g.beginPath(); g.ellipse(-L * ab * 0.75, 0, L * ab, L * aw, 0, 0, TAU); g.clip();
    const ag = g.createLinearGradient(0, -L * aw, 0, L * aw);
    ag.addColorStop(0, mix(body, "#ffffff", 0.3)); ag.addColorStop(0.5, body); ag.addColorStop(1, mix(body, "#000000", 0.28));
    g.fillStyle = ag; g.fillRect(-L * 1.3, -L, L * 2.6, L * 2);
    g.fillStyle = dark;
    const stripes = queen ? 5 : wasp ? 4 : 3;
    for (let i = 0; i < stripes; i++) { g.beginPath(); g.ellipse(-L * ab * 1.55 + i * L * (ab * 1.45 / stripes) + L * 0.07, 0, L * (hornet ? 0.055 : 0.048), L * aw * 1.15, 0, 0, TAU); g.fill(); }
    g.fillStyle = "rgba(255,255,255,.24)"; g.beginPath(); g.ellipse(-L * ab * 0.75, -L * aw * 0.48, L * ab * 0.7, L * aw * 0.26, 0, 0, TAU); g.fill();
    g.restore();
    /* thorax: the fuzzy part */
    const tg = g.createRadialGradient(L * 0.08, -L * 0.06, 0, L * 0.12, 0, L * th);
    tg.addColorStop(0, wasp ? "#3a3020" : hornet ? "#a0501e" : "#96642c"); tg.addColorStop(1, wasp ? "#14100a" : hornet ? "#55220e" : "#3f2710");
    g.fillStyle = tg; circle(L * 0.12, 0, L * th);
    if (!hornet) { g.fillStyle = "rgba(255,224,160,.4)"; for (let i = 0; i < 11; i++) { const a = i * TAU / 11 + 0.3; circle(L * 0.12 + Math.cos(a) * L * th * 0.84, Math.sin(a) * L * th * 0.84, L * 0.022); } }
    /* head, eyes, feelers */
    g.fillStyle = wasp ? "#ffe02a" : hornet ? "#f2a01c" : "#2e1c0b"; circle(L * 0.36, 0, L * 0.13);
    for (const side of [-1, 1]) {
      g.fillStyle = hornet ? "#3a0d06" : "#120a04"; g.beginPath(); g.ellipse(L * 0.4, side * L * 0.075, L * 0.05, L * 0.066, side * 0.5, 0, TAU); g.fill();
      g.fillStyle = hornet ? "rgba(255,90,60,.95)" : "rgba(255,255,255,.8)"; circle(L * 0.425, side * L * 0.058, L * 0.017);
      g.strokeStyle = dark; g.lineWidth = Math.max(1, L * 0.028);
      g.beginPath(); g.moveTo(L * 0.45, side * L * 0.04); g.quadraticCurveTo(L * 0.56, side * L * 0.06, L * 0.6, side * L * 0.16); g.stroke();
    }
    if (wing < 0) {
      /* wings folded down her back */
      for (const side of [-1, 1]) {
        g.save(); g.rotate(side * 0.2); g.globalAlpha = 0.5;
        g.fillStyle = hornet ? "rgba(255,220,190,.9)" : "rgba(236,246,255,.92)"; g.beginPath(); g.ellipse(-L * 0.2, side * L * 0.035, L * (queen ? 0.3 : 0.36), L * 0.095, 0, 0, TAU); g.fill();
        g.strokeStyle = "rgba(90,110,140,.5)"; g.lineWidth = L * 0.014; g.stroke();
        g.restore();
      }
      g.globalAlpha = 1;
    }
    /* the queen is the one with a dot of paint on her, the way a keeper marks her */
    if (queen) { g.fillStyle = (look && look.mark) || "#7fd0ff"; circle(L * 0.12, 0, L * 0.078); g.fillStyle = "rgba(255,255,255,.75)"; circle(L * 0.1, -L * 0.025, L * 0.026); }
    return c;
  }
  /* comb cells, as sprites: empty wax, nine levels of honey, and a capped one */
  function paintCell(hexPx, kind, level) {
    const r = hexPx * 0.93 * G.dpr, S = Math.ceil(r * 2.3) + 2, c = sheet(S, S), g = c.getContext("2d");
    g.translate(S / 2, S / 2);
    const hex = function (rr) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = TAU / 6 * i - Math.PI / 2; g.lineTo(rr * Math.cos(a), rr * Math.sin(a)); } g.closePath(); };
    const edge = function (i0, i1, col, w) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); for (let i = i0; i <= i1; i++) { const a = TAU / 6 * i - Math.PI / 2; g.lineTo(r * 0.94 * Math.cos(a), r * 0.94 * Math.sin(a)); } g.stroke(); };
    hex(r);
    if (kind === "nurse") {
      const ng = g.createRadialGradient(-r * 0.2, -r * 0.2, 0, 0, 0, r); ng.addColorStop(0, "#fff3d2"); ng.addColorStop(1, "#e8cd96");
      g.fillStyle = ng; g.fill();
    } else {
      /* looking down a cell: dark at the bottom of it */
      const dg = g.createRadialGradient(r * 0.12, r * 0.16, 0, 0, 0, r); dg.addColorStop(0, "#2a1806"); dg.addColorStop(0.75, "#4a2f10"); dg.addColorStop(1, "#6a471a");
      g.fillStyle = dg; g.fill();
    }
    if (kind === "honey" && level > 0) {
      const f = level / 8, pr = r * (0.34 + 0.6 * Math.sqrt(f));
      g.save(); hex(r * 0.96); g.clip();
      hex(pr);
      const hg = g.createLinearGradient(-pr, -pr, pr, pr); hg.addColorStop(0, "#ffe07a"); hg.addColorStop(0.5, "#ffc031"); hg.addColorStop(1, "#e0860a");
      g.fillStyle = hg; g.fill();
      /* the lip the honey makes against the wax, and the light on it */
      g.strokeStyle = "rgba(255,238,170,.75)"; g.lineWidth = Math.max(1, r * 0.07); hex(pr * 0.94); g.stroke();
      g.fillStyle = "rgba(255,255,255,.62)"; g.beginPath(); g.ellipse(-pr * 0.3, -pr * 0.34, pr * 0.24, pr * 0.11, -0.6, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,255,255,.3)"; g.beginPath(); g.arc(pr * 0.3, pr * 0.3, pr * 0.07, 0, TAU); g.fill();
      g.restore();
    }
    if (kind === "cap") {
      /* capped: a lid of new wax, pale and a little uneven */
      hex(r * 0.97);
      const cg = g.createLinearGradient(-r, -r, r, r); cg.addColorStop(0, "#fff0b8"); cg.addColorStop(0.5, "#ffd76e"); cg.addColorStop(1, "#eeaa2c");
      g.fillStyle = cg; g.fill();
      g.save(); hex(r * 0.9); g.clip();
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,.2)" : "rgba(200,130,20,.16)"; g.beginPath(); g.arc((hash(i * 3.3) - 0.5) * r * 1.4, (hash(i * 7.1) - 0.5) * r * 1.4, r * (0.1 + 0.12 * hash(i)), 0, TAU); g.fill(); }
      g.restore();
      g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.ellipse(-r * 0.28, -r * 0.34, r * 0.24, r * 0.1, -0.6, 0, TAU); g.fill();
    }
    /* the wall: lit on the side the light comes from, dark on the other */
    hex(r * 0.94); g.strokeStyle = kind === "nurse" ? "rgba(206,156,74,.9)" : "rgba(226,170,70,.75)"; g.lineWidth = Math.max(1, r * 0.11); g.stroke();
    edge(4, 6, "rgba(255,236,170,.75)", Math.max(0.8, r * 0.06));
    edge(1, 3, "rgba(80,44,8,.5)", Math.max(0.8, r * 0.06));
    return c;
  }
  function queenLook() { const q = D.QUEENS[G.queenId]; return q ? q.look : null; }
  function sprites() {
    const sc = G.cam.scale;
    if (Math.abs(sc - G.sprites.scale) / (G.sprites.scale || 1) < 0.06) {
      /* the same size, but a different queen has moved in */
      if (G.sprites.queenFor !== G.queenId && G.sprites.len) {
        G.sprites.queen = paintBee(Math.min(G.sprites.len * 1.45, C.HEX * sc * 2.05), "queen", -1, queenLook()); G.sprites.queenFor = G.queenId;
      }
      return;
    }
    G.sprites.scale = sc;
    G.sprites.flowers = {};
    const len = clamp(0.047 * sc, 12, 30), hex = C.HEX * sc;
    G.sprites.len = len;
    G.sprites.bee = [paintBee(len, "bee", 0), paintBee(len, "bee", 1)];
    /* on the comb a bee is one cell long, so a dozen of them are a crowd and not a heap */
    G.sprites.walkLen = Math.min(len * 0.8, hex * 1.25);
    G.sprites.walk = paintBee(G.sprites.walkLen, "bee", -1);
    G.sprites.queen = paintBee(Math.min(len * 1.45, hex * 2.05), "queen", -1, queenLook()); G.sprites.queenFor = G.queenId;
    G.sprites.hornet = [paintBee(len * 2.3, "hornet", 0), paintBee(len * 2.3, "hornet", 1)];
    G.sprites.wasp = [paintBee(len * 1.5, "wasp", 0), paintBee(len * 1.5, "wasp", 1)];
    G.sprites.cell = { wax: paintCell(hex, "wax", 0), cap: paintCell(hex, "cap", 0), nurse: paintCell(hex, "nurse", 0), honey: [] };
    for (let i = 1; i <= 8; i++) G.sprites.cell.honey[i] = paintCell(hex, "honey", i);
  }
  function stamp(img, x, y, a, k) {
    const w = img.width / G.dpr * (k || 1), h = img.height / G.dpr * (k || 1);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
  }

  /* ================= the small things that fly off when something happens ================= */
  function room() { return G.parts.length < (G.calm ? 90 : [130, 260, 460][G.q]); }
  function burst(x, y, col, n, speed, opt) {
    opt = opt || {};
    if (G.calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n && room(); i++) {
      const a = Math.random() * TAU, v = speed * (0.4 + 0.8 * Math.random());
      G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (opt.up || 0), g: opt.g || 0, life: 0, max: (opt.life || 0.7) * (0.6 + 0.6 * Math.random()), col: col, r: (opt.r || 2.4) * (0.6 + 0.8 * Math.random()), kind: opt.kind || "dot", rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 9 });
    }
  }
  /* petals, shed: they turn as they fall and the wind takes them */
  function petals(x, y, cols, n) {
    if (G.calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n && room(); i++) {
      const a = Math.random() * TAU, v = 30 + 70 * Math.random();
      G.parts.push({ kind: "petal", x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, g: 26, life: 0, max: 1.3 + Math.random() * 1.1, col: cols[i % cols.length], r: 3.2 + Math.random() * 2.6, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 7 });
    }
  }
  function ring(x, y, col, r0, r1, life, width) { G.rings.push({ x: x, y: y, col: col, r0: r0, r1: r1, life: 0, max: life || 0.5, w: width || 3 }); }
  function float(x, y, text, col, size) { G.floats.push({ x: x, y: y, text: text, col: col || "#fff6d8", life: 0, max: 1.6, size: size || 17, tilt: (Math.random() - 0.5) * 0.12 }); }
  /* a burst of light in spokes, for the moments that deserve one */
  function rays(x, y, col, r, life) { if (!G.calm) G.rays.push({ x: x, y: y, col: col || "#fff3b8", r: r || 60, life: 0, max: life || 0.8, rot: Math.random() * TAU }); }
  function punch(k) { if (!G.calm) G.punch = Math.max(G.punch, k || 0.03); }
  function flash(col, a) { if (!G.calm) { G.flashCol = col || "#ffffff"; G.flashA = Math.max(G.flashA, a || 0.2); } }
  /* a drop of honey going from the door to the cell it lands in */
  function drop(toCell, col) {
    const p = Sim.cellXY(toCell);
    G.parts.push({ kind: "drop", x: sx(0), y: sy(0), tx: sx(p.x), ty: sy(p.y), life: 0, max: 0.34, col: col, r: 3.2 });
    G.cellPop[toCell] = Math.max(G.cellPop[toCell] || 0, 0.45);
  }
  function drawFx(dt) {
    for (let i = G.rings.length - 1; i >= 0; i--) {
      const r = G.rings[i]; r.life += dt;
      const u = r.life / r.max;
      if (u >= 1) { G.rings.splice(i, 1); continue; }
      ctx.globalAlpha = (1 - u) * 0.9; ctx.strokeStyle = r.col; ctx.lineWidth = r.w * (1 - u * 0.6);
      ctx.beginPath(); ctx.arc(r.x, r.y, lerp(r.r0, r.r1, 1 - (1 - u) * (1 - u)), 0, TAU); ctx.stroke();
    }
    for (let i = G.parts.length - 1; i >= 0; i--) {
      const p = G.parts[i]; p.life += dt;
      const u = p.life / p.max;
      if (u >= 1) { G.parts.splice(i, 1); continue; }
      if (p.kind === "drop") {
        const e = ease(u), x = lerp(p.x, p.tx, e), y = lerp(p.y, p.ty, e) - Math.sin(u * Math.PI) * 9;
        ctx.globalCompositeOperation = "lighter"; light(x, y, p.r * 3.2, "#ffd45e", 0.5); ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1; ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(x, y, p.r, 0, TAU); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.arc(x - 1, y - 1, p.r * 0.36, 0, TAU); ctx.fill();
        continue;
      }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt;
      if (p.kind === "petal" || p.kind === "leaf") {
        p.x += wind(p.x, p.y) * 26 * dt; p.rot += p.vr * dt;
        ctx.globalAlpha = (1 - u * u) * 0.95; ctx.fillStyle = p.col;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(p.life * 4 + p.rot)));
        ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.5, p.r * 0.8, 0, 0, TAU); ctx.fill(); ctx.restore();
      } else if (p.kind === "glow") {
        ctx.globalCompositeOperation = "lighter"; light(p.x, p.y, p.r * (1.6 - u * 0.6), p.col, (1 - u) * 0.9); ctx.globalCompositeOperation = "source-over";
      } else if (p.kind === "star") {
        ctx.globalCompositeOperation = "lighter"; light(p.x, p.y, p.r * 2.6, p.col, (1 - u) * 0.55); ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1 - u * u; ctx.fillStyle = "#ffffff";
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + p.life * 4);
        ctx.beginPath();
        for (let k = 0; k < 8; k++) { const rr = k % 2 ? p.r * 0.34 : p.r * 1.25, a = k * TAU / 8; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        ctx.closePath(); ctx.fill(); ctx.restore();
      } else if (p.kind === "steam") {
        ctx.globalAlpha = (1 - u) * 0.28; ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + u * 2.2), 0, TAU); ctx.fill();
      } else { ctx.globalAlpha = 1 - u * u; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - u * 0.5), 0, TAU); ctx.fill(); }
    }
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let i = G.floats.length - 1; i >= 0; i--) {
      const f = G.floats[i]; f.life += dt;
      const u = f.life / f.max;
      if (u >= 1) { G.floats.splice(i, 1); continue; }
      const k = backOut(Math.min(1, u * 5));
      ctx.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1;
      ctx.font = "800 " + Math.round(f.size * k) + "px " + FONT;
      ctx.save(); ctx.translate(f.x, f.y - 36 * ease(u)); ctx.rotate(f.tilt * (1 - u));
      ctx.lineWidth = 4.5; ctx.strokeStyle = "rgba(40,22,4,.78)"; ctx.lineJoin = "round";
      ctx.strokeText(f.text, 0, 0); ctx.fillStyle = f.col; ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  function drawRays(dt) {
    if (!G.rays.length) return;
    ctx.globalCompositeOperation = "lighter";
    for (let i = G.rays.length - 1; i >= 0; i--) {
      const r = G.rays[i]; r.life += dt;
      const u = r.life / r.max;
      if (u >= 1) { G.rays.splice(i, 1); continue; }
      const rad = r.r * (0.3 + 0.9 * (1 - (1 - u) * (1 - u))), a = (1 - u) * 0.5;
      ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot + u * 0.6);
      ctx.fillStyle = rgba(r.col, a);
      for (let k = 0; k < 10; k++) { ctx.rotate(TAU / 10); ctx.beginPath(); ctx.moveTo(rad * 0.18, 0); ctx.lineTo(rad, -rad * 0.07); ctx.lineTo(rad, rad * 0.07); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      light(r.x, r.y, rad * 0.7, r.col, a);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }

  /* ================= the comb ================= */
  function hexPath(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = TAU / 6 * i - Math.PI / 2; ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); }
    ctx.closePath();
  }
  function pill(x, y, w, h) { ctx.beginPath(); ctx.arc(x + h / 2, y + h / 2, h / 2, Math.PI / 2, Math.PI * 1.5); ctx.arc(x + w - h / 2, y + h / 2, h / 2, -Math.PI / 2, Math.PI / 2); ctx.closePath(); }
  /* a ring of comb finished: light goes round it, a cell at a time */
  function ringWave(ringNo) {
    let n = 0;
    for (let i = 0; i < Sim.SPIRAL.length; i++) if (Sim.SPIRAL[i].ring === ringNo) { G.cellBorn["w" + i] = G.t + n * 0.035; n++; }
    G.waves.push({ ring: ringNo, t: G.t, n: n });
  }
  function drawHive(s, dt, view) {
    const sc = G.cam.scale, cx = sx(0), cy = sy(0), goalFrac = view.goalFrac;
    const targetR = Sim.hiveR(s);
    G.hiveR = G.hiveR ? lerp(G.hiveR, targetR, Math.min(1, dt * 3)) : targetR;
    const R = G.hiveR * sc, hex = C.HEX * sc, SH = SEASON[view.season].shadow;
    /* the shadow the whole hollow throws, away from the sun */
    ctx.fillStyle = "rgba(" + SH + "," + (0.26 * G.sun.a / 0.22) + ")";
    ctx.beginPath(); ctx.ellipse(cx + G.sun.x * 0.7 + R * 0.02, cy + G.sun.y * 0.7 + R * 0.04, R * 1.2, R * 1.18, 0, 0, TAU); ctx.fill();
    /* the hollow it lives in: a ring of bark and a warm dark inside */
    let gr = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.17);
    gr.addColorStop(0, "#4e3116"); gr.addColorStop(0.35, "#8c5f2f"); gr.addColorStop(0.75, "#70481f"); gr.addColorStop(1, "#4c3016");
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, R * 1.17, 0, TAU); ctx.fill();
    /* bark: short strokes round the rim, the same ones every frame */
    ctx.lineCap = "round";
    for (let i = 0; i < 34; i++) {
      const a = hash(i * 3.7) * TAU, rr = R * (1.02 + 0.13 * hash(i * 5.1)), l = 0.08 + 0.2 * hash(i * 2.3);
      ctx.strokeStyle = i % 3 ? "rgba(40,22,8,.4)" : "rgba(196,150,90,.35)"; ctx.lineWidth = Math.max(1, R * 0.012);
      ctx.beginPath(); ctx.arc(cx, cy, rr, a, a + l); ctx.stroke();
    }
    /* moss, where it is damp */
    if (view.winter < 0.5) for (let i = 0; i < 4; i++) {
      const a = 2.2 + i * 0.5 + hash(i) * 0.3, mx = cx + Math.cos(a) * R * 1.1, my = cy + Math.sin(a) * R * 1.1;
      light(mx, my, R * (0.1 + 0.05 * hash(i * 9)), "#6aa84a", 0.55);
    }
    ctx.globalAlpha = 1;
    /* the rim, lit on the sun's side */
    const sa = Math.atan2(-G.sun.y, -G.sun.x);
    ctx.strokeStyle = "rgba(255,226,170,.38)"; ctx.lineWidth = Math.max(1.5, R * 0.03);
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.15, sa - 0.9, sa + 0.9); ctx.stroke();
    gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    gr.addColorStop(0, "#3d2609"); gr.addColorStop(1, "#1e1108");
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    /* and the rim's own shadow, falling into the hollow */
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
    ctx.strokeStyle = "rgba(0,0,0,.36)"; ctx.lineWidth = R * 0.16;
    ctx.beginPath(); ctx.arc(cx + G.sun.x * 0.9, cy + G.sun.y * 0.9, R * 1.04, 0, TAU); ctx.stroke();
    ctx.restore();
    /* round the rim, how near the comb is to what winter will ask: frost
       where it is short, gold where it is not. The whole year in one ring. */
    if (goalFrac >= 0) {
      const rr = R * 1.085, lw = Math.max(3, R * 0.06);
      G.goalShown = lerp(G.goalShown || 0, clamp(goalFrac, 0, 1), Math.min(1, dt * 4));
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(20,10,0,.35)"; ctx.lineWidth = lw * 1.25; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke();
      ctx.lineWidth = lw * 0.5; ctx.strokeStyle = "rgba(210,235,255,.45)"; ctx.setLineDash([0.01, lw * 1.7]);
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      if (G.goalShown > 0.004) {
        const done = goalFrac >= 1, end = -Math.PI / 2 + TAU * G.goalShown;
        ctx.lineWidth = lw; ctx.strokeStyle = done ? "#b6f08a" : "#ffcf4a";
        ctx.beginPath(); ctx.arc(cx, cy, rr, -Math.PI / 2, end); ctx.stroke();
        ctx.lineWidth = lw * 0.3; ctx.strokeStyle = "rgba(255,255,255,.55)";
        ctx.beginPath(); ctx.arc(cx, cy, rr - lw * 0.18, -Math.PI / 2, end); ctx.stroke();
        /* a bright bead where the ring has got to */
        ctx.globalCompositeOperation = "lighter";
        if (done) light(cx, cy, R * 1.5, "#b6f08a", 0.1 + 0.06 * Math.sin(G.t * 3));
        else light(cx + Math.cos(end) * rr, cy + Math.sin(end) * rr, lw * (2.2 + 0.5 * Math.sin(G.t * 5)), "#fff0b0", 0.9);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
    }

    const full = s.honey / C.CELL, built = s.cells, CS = G.sprites.cell;
    const cellAt = function (img, x, y, k) { const w = img.width / G.dpr * k; ctx.drawImage(img, x - w / 2, y - w / 2, w, w); };
    /* honey cells, out from the nursery in a spiral */
    for (let k = 0; k < built; k++) {
      const i = Sim.honeyCellIndex(k), p = Sim.cellXY(i), x = sx(p.x), y = sy(p.y);
      const want = clamp(full - k, 0, 1);
      const have = G.cellFill[k] === undefined ? want : G.cellFill[k];
      const fill = G.cellFill[k] = lerp(have, want, Math.min(1, dt * 9));
      const pop = G.cellPop[i] ? (G.cellPop[i] = Math.max(0, G.cellPop[i] - dt * 3)) : 0;
      /* a cell that has just been built comes up out of nothing */
      if (G.cellBorn[i] === undefined) G.cellBorn[i] = G.cellSeen ? G.t : -9;
      const born = clamp((G.t - G.cellBorn[i]) / 0.35, 0, 1), wv = G.cellBorn["w" + i], wave = wv !== undefined ? clamp(1 - Math.abs(G.t - wv - 0.12) / 0.22, 0, 1) : 0;
      const sck = backOut(born) * (1 + 0.16 * pop + 0.2 * wave);
      const lvl = Math.round(fill * 8);
      cellAt(fill > 0.97 ? CS.cap : lvl > 0 ? CS.honey[lvl] : CS.wax, x, y, sck);
      if (pop > 0.05 || wave > 0.05) { ctx.globalCompositeOperation = "lighter"; light(x, y, hex * (1.5 + wave), "#ffe07a", Math.max(pop * 0.55, wave * 0.8)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
    }
    G.cellSeen = true;
    /* the nursery: six cells round the queen */
    const used = {};
    for (const e of s.brood) used[e.slot] = e;
    const r = hex * 0.93;
    for (let i = 1; i <= 6; i++) {
      const p = Sim.cellXY(i), x = sx(p.x), y = sy(p.y), e = used[i];
      const pop = G.cellPop[i] ? (G.cellPop[i] = Math.max(0, G.cellPop[i] - dt * 2.5)) : 0;
      const rr = r * (1 + 0.22 * pop);
      cellAt(CS.nurse, x, y, 1 + 0.22 * pop);
      if (e) {
        const u = e.t / e.dur;
        if (u < 0.3) {
          /* an egg: a grain of rice, stood on end */
          ctx.fillStyle = "rgba(120,80,20,.25)"; ctx.beginPath(); ctx.ellipse(x + rr * 0.06, y + rr * 0.1, rr * 0.13, rr * 0.3, 0.5, 0, TAU); ctx.fill();
          ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(x, y, rr * 0.12, rr * 0.3, 0.5, 0, TAU); ctx.fill();
        } else if (u < 0.65) {
          /* a larva is a white comma that fills its cell */
          const g2 = (u - 0.3) / 0.35, a0 = 0.6 + G.t * 0.8, breathe = 1 + 0.06 * Math.sin(G.t * 5 + i);
          ctx.lineCap = "round";
          ctx.strokeStyle = "rgba(170,130,60,.35)"; ctx.lineWidth = rr * (0.3 + 0.2 * g2) * breathe;
          ctx.beginPath(); ctx.arc(x + rr * 0.04, y + rr * 0.06, rr * (0.22 + 0.16 * g2), a0, a0 + 4.4); ctx.stroke();
          ctx.strokeStyle = "#fffaf0"; ctx.lineWidth = rr * (0.24 + 0.2 * g2) * breathe;
          ctx.beginPath(); ctx.arc(x, y, rr * (0.22 + 0.16 * g2), a0, a0 + 4.4); ctx.stroke();
          ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = rr * 0.06;
          ctx.beginPath(); ctx.arc(x, y, rr * (0.26 + 0.18 * g2), a0 + 0.5, a0 + 2.2); ctx.stroke();
        } else {
          hexPath(x, y, rr * 0.9);
          const cg = ctx.createRadialGradient(x - rr * 0.25, y - rr * 0.25, 0, x, y, rr);
          cg.addColorStop(0, "#f1d49c"); cg.addColorStop(1, "#c1914f");
          ctx.fillStyle = cg; ctx.fill();
          /* the last moments: she chews her way round the lid, and it shakes */
          if (u > 0.88) {
            const k2 = (u - 0.88) / 0.12, jx = (Math.random() - 0.5) * 1.6 * k2;
            ctx.strokeStyle = "rgba(60,30,5,.7)"; ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.arc(x + jx, y, rr * 0.32, 0, TAU * k2); ctx.stroke();
          }
        }
      }
    }
    /* and the queen's own cell, lit: she is the one cell that is somebody */
    cellAt(CS.nurse, cx, cy, 1.04);
    ctx.globalCompositeOperation = "lighter"; light(cx, cy, hex * 2.1, "#ffd98a", 0.34 + 0.08 * Math.sin(G.t * 2)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    if (G.queenPulse > 0) {
      const pu = 0.5 + 0.5 * Math.sin(G.t * 5);
      ctx.globalAlpha = G.queenPulse * (0.35 + 0.4 * pu);
      ctx.strokeStyle = "#fff3b8"; ctx.lineWidth = 2.5 + 2 * pu;
      ctx.beginPath(); ctx.arc(cx, cy, hex * (1.25 + 0.2 * pu), 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    /* light crossing the honey, now and then: it is wet, and it shows */
    G.sheen -= dt;
    if (G.sheen < -1.1) G.sheen = 3.5 + Math.random() * 3;
    if (G.sheen < 0 && !G.calm && view.night < 0.5) {
      const u = -G.sheen / 1.1, bx = cx - R * 1.4 + u * R * 2.8;
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * 0.98, 0, TAU); ctx.clip();
      ctx.globalCompositeOperation = "lighter";
      const bg = ctx.createLinearGradient(bx - R * 0.35, 0, bx + R * 0.35, 0);
      bg.addColorStop(0, "rgba(255,244,200,0)"); bg.addColorStop(0.5, "rgba(255,244,200," + 0.22 * Math.sin(u * Math.PI) + ")"); bg.addColorStop(1, "rgba(255,244,200,0)");
      ctx.transform(1, 0, -0.5, 1, 0, 0);
      ctx.fillStyle = bg; ctx.fillRect(cx - R * 3, cy - R * 2, R * 6, R * 4);
      ctx.restore(); ctx.globalCompositeOperation = "source-over";
    }
    stamp(G.sprites.queen, cx, cy, Math.sin(G.t * 0.5) * 1.2 + 0.4, 1 + 0.06 * Math.sin(G.t * 3));
    /* snow lies on the side of the rim the weather came from */
    if (view.winter > 0.05) {
      ctx.globalAlpha = view.winter * 0.92; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = R * 0.1; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.strokeStyle = "rgba(190,210,240,.7)"; ctx.lineWidth = R * 0.025;
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.065, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  /* the two small signs that hang on the rim: a streak above, the price of an egg below */
  function drawSigns(view) {
    const cx = sx(0), cy = sy(0), R = G.hiveR * G.cam.scale, streak = view.streak;
    G.streakPop = Math.max(0, (G.streakPop || 0) - G.dt * 4);
    G.streakIn = lerp(G.streakIn || 0, streak ? 1 : 0, Math.min(1, G.dt * 8));
    if (streak) G.streakLast = streak;
    if (G.streakIn > 0.02 && G.streakLast) {
      const sk = G.streakLast, txt = "+" + Math.round(sk.bonus * 100) + "%", full = sk.bonus >= sk.cap - 0.001;
      const k = G.streakIn * (1 + 0.22 * G.streakPop);
      ctx.font = "800 " + Math.round(14 * k) + "px " + FONT;
      const tw = ctx.measureText(txt).width, h = 24 * k, w = tw + 36 * k, bx = cx - w / 2, yy = cy - R * 1.17 - h + 10;
      if (full || G.streakPop > 0.1) { ctx.globalCompositeOperation = "lighter"; light(cx, yy + h / 2, w * (0.7 + 0.3 * G.streakPop), "#ffd45e", full ? 0.5 + 0.2 * Math.sin(G.t * 6) : 0.5 * G.streakPop); ctx.globalCompositeOperation = "source-over"; }
      ctx.globalAlpha = G.streakIn;
      ctx.fillStyle = "rgba(40,22,4,.3)"; pill(bx + 1, yy + 2.5, w, h); ctx.fill();
      const pg = ctx.createLinearGradient(0, yy, 0, yy + h); pg.addColorStop(0, full ? "#ffe680" : "#fff8dc"); pg.addColorStop(1, full ? "#ffc23a" : "#ffe9a8");
      ctx.fillStyle = pg; pill(bx, yy, w, h); ctx.fill();
      ctx.strokeStyle = "#e8950f"; ctx.lineWidth = full ? 2.5 : 1.5; ctx.stroke();
      if (D.SPECIES[sk.sp]) { const fs = flowerSprite(sk.sp, false), d = 21 * k; ctx.drawImage(fs.back, bx + 3 * k, yy + h / 2 - d / 2, d, d); ctx.drawImage(fs.front, bx + 3 * k, yy + h / 2 - d / 2, d, d); }
      ctx.fillStyle = "#3a2104"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(txt, bx + 27 * k, yy + h / 2 + 0.5);
      ctx.globalAlpha = 1;
    }
    /* what an egg costs, on the rim: lit when the hive can pay for one */
    if (G.egg && G.egg.show) {
      G.eggLit = lerp(G.eggLit || 0, G.egg.can ? 1 : 0, Math.min(1, G.dt * 6));
      const lit = G.eggLit, by = cy + R * 1.17 - 12, txt = String(G.egg.cost), hop = lit * Math.max(0, Math.sin(G.t * 4)) * 3;
      ctx.font = "800 13px " + FONT;
      const tw = ctx.measureText(txt).width, w = tw + 38, h = 22, bx = cx - w / 2, yy = by - hop;
      ctx.globalAlpha = 0.6 + 0.4 * lit;
      ctx.fillStyle = "rgba(40,22,4,.3)"; pill(bx + 1, yy + 2.5, w, h); ctx.fill();
      ctx.fillStyle = lit > 0.5 ? "#fff3c8" : "rgba(42,26,8,.86)";
      pill(bx, yy, w, h); ctx.fill();
      ctx.strokeStyle = lit > 0.5 ? "#e8950f" : "rgba(255,222,150,.3)"; ctx.lineWidth = 1.5; ctx.stroke();
      const ink = lit > 0.5 ? "#3a2104" : "#e3cfa0";
      /* an egg, then the honey it takes. The egg is solid and egg-shaped:
         an outlined oval beside a number reads as a nought */
      const ex = bx + 11, ey = yy + h / 2;
      ctx.fillStyle = lit > 0.5 ? "#ffffff" : "#f3e6c6";
      ctx.beginPath(); ctx.moveTo(ex, ey - 6); ctx.bezierCurveTo(ex + 5.4, ey - 5, ex + 5.6, ey + 6, ex, ey + 6); ctx.bezierCurveTo(ex - 5.6, ey + 6, ex - 5.4, ey - 5, ex, ey - 6); ctx.fill();
      ctx.strokeStyle = lit > 0.5 ? "rgba(120,70,0,.55)" : "rgba(0,0,0,.25)"; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = ink; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(txt, bx + 21, yy + h / 2 + 0.5);
      hexPath(bx + w - 9, yy + h / 2, 4.6); ctx.fillStyle = "#f5a81c"; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  /* ================= bees ================= */
  function beeLook(b) {
    let v = G.bees[b.id];
    if (!v) {
      /* she starts somewhere on the comb, not in a heap on the queen */
      const p = Sim.cellXY(1 + Math.floor(Math.random() * 12));
      v = G.bees[b.id] = { ph: Math.random() * TAU, x: p.x, y: p.y, to: 0, w: Math.random() * 2, a: Math.random() * TAU, born: 0, seen: 0, st: b.st, tr: 0 };
    }
    v.seen = G.t;
    return v;
  }
  /* One bee has found a flower and is telling the rest: a run with a waggle
     in it, pointing the way, then back round to do it again. The others
     turn to watch. It is the one thing in a hive that looks like speech.   */
  function waggle(x, y) {
    if (G.calm) return;
    G.dance = { ang: Math.atan2(y, x), t: 0, max: 2.7, id: 0 };
  }
  function danceSpot(d) {
    const P = 0.9, p = (d.t % P) / P, lap = Math.floor(d.t / P), L = C.HEX * 2.1;
    const dx = Math.cos(d.ang), dy = Math.sin(d.ang), nx = -dy, ny = dx, cy0 = -C.HEX * 0.2;
    if (p < 0.42) {
      const u = p / 0.42, wob = Math.sin(d.t * 95) * C.HEX * 0.16;
      return { x: dx * L * (u - 0.5) + nx * wob, y: cy0 + dy * L * (u - 0.5) + ny * wob, a: d.ang + Math.sin(d.t * 95) * 0.4, run: true };
    }
    const th = (p - 0.42) / 0.58 * Math.PI, side = lap % 2 ? 1 : -1;
    return { x: dx * L * 0.5 * Math.cos(th) + nx * side * L * 0.42 * Math.sin(th), y: cy0 + dy * L * 0.5 * Math.cos(th) + ny * side * L * 0.42 * Math.sin(th), a: d.ang + Math.PI * (1 - (p - 0.42) / 0.58) * side + Math.PI, run: false };
  }
  function homeSpot(s, v, dt, winter, n, ix) {
    /* at home a bee walks the comb, a cell at a time; in winter she joins the ball */
    if (winter) {
      const k = Math.floor(v.ph * 1000) % Math.max(1, n), a = k * 2.39996 + G.t * 0.12, rr = C.HEX * (0.5 + 0.62 * Math.sqrt(k)) * (1 - 0.16 * G.squeeze);
      const tx = Math.cos(a) * rr, ty = Math.sin(a) * rr;
      v.x = lerp(v.x, tx, Math.min(1, dt * 2)); v.y = lerp(v.y, ty, Math.min(1, dt * 2));
      v.a = a + Math.PI / 2 + Math.sin(G.t * 9 + v.ph) * 0.2;
      return;
    }
    /* the first few at home are the queen's court: a ring round her, facing in */
    if (ix < 5 && n > 7) {
      const a = ix * TAU / 5 + G.t * 0.22, rr = C.HEX * 1.46, tx = Math.cos(a) * rr, ty = Math.sin(a) * rr;
      v.x = lerp(v.x, tx, Math.min(1, dt * 2.5)); v.y = lerp(v.y, ty, Math.min(1, dt * 2.5));
      v.a = a + Math.PI + Math.sin(G.t * 3 + v.ph) * 0.15; v.court = true;
      return;
    }
    v.court = false;
    v.w -= dt;
    if (v.w <= 0) { v.w = 0.8 + Math.random() * 2.4; v.to = Math.floor(Math.random() * (7 + s.cells)); }
    const p = Sim.cellXY(v.to);
    const dx = p.x - v.x, dy = p.y - v.y, d = Math.hypot(dx, dy);
    if (d > 0.002) { const st = Math.min(d, 0.05 * dt); v.x += dx / d * st; v.y += dy / d * st; v.a = Math.atan2(dy, dx); }
    else if (G.dance) v.a = lerp(v.a, Math.atan2(-C.HEX * 0.2 - v.y, -v.x), Math.min(1, dt * 3));     /* watching the dancer */
  }
  function drawBees(s, dt, shadows, view) {
    const winter = s.phase === "winter" || s.phase === "thaw" || s.phase === "dead";
    const frame = Math.floor(G.t * 28) & 1, len = G.sprites.len;
    let homeIx = 0, dancer = null;
    if (G.dance && !shadows) { G.dance.t += dt; if (G.dance.t > G.dance.max) G.dance = null; }
    for (let i = 0; i < s.bees.length; i++) {
      const b = s.bees[i], v = beeLook(b);
      let x, y, a, img, k = 1, lift = 1;
      if (!shadows) {
        v.born = Math.max(0, v.born - dt * 1.6);
        /* what she has just done, noticed here so the picture can answer it */
        if (v.st !== b.st) {
          const f = (b.st === "work" || v.st === "work") ? s.flowers.find(function (q) { return q.id === b.f; }) : null;
          if (f && G.flowers[f.id]) {
            G.flowers[f.id].dip = 1;
            if (v.st === "work" && b.carry > 0 && room()) burst(sx(f.x), sy(f.y), "#fff1a8", 5, 46, { life: 0.6, r: 1.6, kind: "glow" });
          }
          v.st = b.st;
        }
      }
      if (b.st === "home") {
        if (!shadows) {
          if (G.dance && !winter && homeIx === 5 && !dancer) { dancer = v; const p = danceSpot(G.dance); v.x = lerp(v.x, p.x, Math.min(1, dt * 14)); v.y = lerp(v.y, p.y, Math.min(1, dt * 14)); v.a = p.a; v.run = p.run; }
          else homeSpot(s, v, dt, winter, s.bees.length, homeIx);
        }
        homeIx++;
        if (shadows) continue;
        x = sx(v.x); y = sy(v.y); a = v.a; img = G.sprites.walk;
        if (winter) { x += Math.sin(G.t * 31 + v.ph * 9) * 0.6 * (1 + G.gust); }
        if (v === dancer && v.run) {
          /* the waggle itself: you can nearly hear it */
          ctx.strokeStyle = "rgba(255,243,184,.8)"; ctx.lineWidth = 1.4; ctx.lineCap = "round";
          for (let q = 1; q <= 2; q++) { ctx.beginPath(); ctx.arc(x - Math.cos(G.dance.ang) * q * 5, y - Math.sin(G.dance.ang) * q * 5, 4 + q * 2.5, G.dance.ang + Math.PI - 0.7, G.dance.ang + Math.PI + 0.7); ctx.stroke(); }
        }
      } else if (b.st === "work") {
        const f = s.flowers.find(function (q) { return q.id === b.f; });
        const fr = f ? flowerRadius(f) : 0.04, ang = v.ph + G.t * 0.7;
        x = sx(b.x + Math.cos(ang) * fr * 0.55); y = sy(b.y + Math.sin(ang) * fr * 0.55);
        a = ang + Math.PI + Math.sin(G.t * 6 + v.ph) * 0.3; img = G.sprites.walk;
        v.x = 0; v.y = 0;
        if (shadows) continue;
      } else if (b.st === "ball") {
        const ang = v.ph + G.t * 3;
        x = sx(b.x) + Math.cos(ang) * len * 0.8 + (Math.random() - 0.5) * 2; y = sy(b.y) + Math.sin(ang) * len * 0.8 + (Math.random() - 0.5) * 2;
        a = ang + Math.PI; img = G.sprites.bee[frame];
        if (shadows) continue;
      } else {
        /* in the air: where the sim says, with a wingbeat's worth of wander */
        const wob = Math.sin(G.t * 5.2 + v.ph) * 0.011, nx = -Math.sin(b.a), ny = Math.cos(b.a);
        x = sx(b.x + nx * wob); y = sy(b.y + ny * wob);
        a = b.a + Math.cos(G.t * 5.2 + v.ph) * 0.22; img = G.sprites.bee[frame];
        /* over the comb she is taking off or coming in to land: lower, so
           smaller, and her shadow closes up under her */
        lift = clamp(Math.hypot(b.x, b.y) / Math.max(0.03, G.hiveR * 0.95), 0, 1);
        k = (0.72 + 0.28 * lift) * (1 + 0.035 * Math.sin(G.t * 3.1 + v.ph * 3));
        v.x = b.x * 0.55; v.y = b.y * 0.55;
        if (shadows) {
          ctx.beginPath(); ctx.ellipse(x + G.sun.x * lift, y + G.sun.y * lift, len * 0.42 * k, len * 0.24 * k, a, 0, TAU); ctx.fill();
          continue;
        }
        if (b.carry > 0) {
          /* her load, glowing the colour of the honey it will make, and the dust she leaves */
          const col = D.SPECIES[b.sp] ? D.SPECIES[b.sp].honey : "#ffd45e";
          const bx = x - Math.cos(a) * len * 0.34, by = y - Math.sin(a) * len * 0.34, rr = len * (0.17 + 0.05 * Math.min(3, b.carry));
          ctx.globalCompositeOperation = "lighter"; light(bx, by, rr * 3.4, "#ffe07a", 0.55); ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 1; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(bx, by, rr, 0, TAU); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.arc(bx - rr * 0.3, by - rr * 0.3, rr * 0.36, 0, TAU); ctx.fill();
          v.tr -= dt;
          if (v.tr <= 0 && !G.calm && room()) { v.tr = 0.09; G.parts.push({ kind: "glow", x: bx, y: by, vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.5) * 8, g: 0, life: 0, max: 0.55, col: "#ffe07a", r: 2.6 }); }
        }
      }
      if (v.born > 0) k *= 1 + 0.9 * v.born;
      stamp(img, x, y, a, k);
    }
  }
  function forget() {
    for (const id in G.bees) if (G.t - G.bees[id].seen > 2) delete G.bees[id];
    for (const id in G.flowers) if (G.t - G.flowers[id].seen > 1.5) delete G.flowers[id];
  }

  /* ================= flowers ================= */
  function flowerLook(f) {
    let v = G.flowers[f.id];
    if (!v) v = G.flowers[f.id] = { open: 0, bounce: 0, on: 0, seen: 0, dip: 0, st: f.st, shed: false };
    v.seen = G.t;
    return v;
  }
  function flowerRadius(f) { return D.SPECIES[f.sp].look.r * (f.giant ? 1.5 : 1); }
  function drawFlowerShadows(s) {
    const sc = G.cam.scale;
    for (const f of s.flowers) {
      const v = flowerLook(f), R = flowerRadius(f) * sc * v.open;
      if (R < 1) continue;
      ctx.beginPath(); ctx.ellipse(sx(f.x) + G.sun.x * 0.9, sy(f.y) + G.sun.y * 0.9 + R * 0.06, R * 1.04, R * 0.92, 0, 0, TAU); ctx.fill();
    }
  }
  function drawLines(s) {
    const R = G.hiveR * G.cam.scale * 1.12;
    ctx.lineCap = "round";
    for (const f of s.flowers) {
      const v = flowerLook(f);
      if (v.on < 0.02 || f.st === "wilt") continue;
      const x0 = sx(0), y0 = sy(0), x1 = sx(f.x), y1 = sy(f.y), d = Math.hypot(x1 - x0, y1 - y0);
      if (d < R + 8) continue;
      const ux = (x1 - x0) / d, uy = (y1 - y0) / d, end = d - flowerRadius(f) * G.cam.scale - 4;
      ctx.globalAlpha = v.on * (f.scouted ? 0.7 : 0.34);
      ctx.strokeStyle = "#fff3c0"; ctx.lineWidth = 2.6;
      ctx.setLineDash([1, 9]); ctx.lineDashOffset = G.calm ? 0 : -G.t * 26;
      ctx.beginPath(); ctx.moveTo(x0 + ux * R, y0 + uy * R); ctx.lineTo(x0 + ux * end, y0 + uy * end); ctx.stroke();
      /* and a bead of light running out along it: the word going round */
      if (f.scouted && !G.calm) {
        ctx.setLineDash([]); ctx.globalCompositeOperation = "lighter";
        for (let j = 0; j < 2; j++) { const u = (G.t * 0.55 + j * 0.5 + f.a) % 1, at = R + (end - R) * u; light(x0 + ux * at, y0 + uy * at, 7, "#fff3b8", v.on * 0.75 * Math.sin(u * Math.PI)); }
        ctx.globalCompositeOperation = "source-over";
      }
    }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  function drawFlowers(s, dt, view) {
    for (const f of s.flowers) {
      const v = flowerLook(f), spr = flowerSprite(f.sp, f.giant), x = sx(f.x), y = sy(f.y), L = D.SPECIES[f.sp].look;
      const closed = f.st === "wilt" || f.wet;
      if (f.st === "bud") v.open = Math.min(1, v.open + dt / C.BUD);
      else v.open = lerp(v.open, f.st === "wilt" ? 0 : 1, Math.min(1, dt * (f.st === "wilt" ? 4 : 7)));
      v.shut = lerp(v.shut || 0, closed ? 1 : 0, Math.min(1, dt * 5));
      v.bounce = Math.max(0, v.bounce - dt * 3.2);
      v.dip = Math.max(0, v.dip - dt * 4);
      v.on = lerp(v.on, f.on ? 1 : 0, Math.min(1, dt * 8));
      /* petals come off when it is over */
      if (f.st === "wilt" && !v.shed) { v.shed = true; if (v.open > 0.4) petals(x, y, [L.c1, L.c2, L.c1], f.giant ? 12 : 7); }
      const o = v.open;
      /* what lies under opens first, and what stands in the middle follows it out */
      let kb = f.st === "bud" ? backOut(Math.min(1, o * 1.35)) : o, kf = f.st === "bud" ? backOut(clamp((o - 0.28) / 0.72, 0, 1)) : o;
      kf *= 1 - 0.5 * v.shut; kb *= 1 - 0.14 * v.shut;
      const jig = 1 + 0.22 * Math.sin(v.bounce * Math.PI) * v.bounce - 0.07 * Math.sin(v.dip * Math.PI);
      const breathe = G.calm ? 1 : 1 + 0.018 * Math.sin(G.t * 1.7 + f.a * 5);
      const R = spr.R * kb * jig;
      if (kb < 0.02) continue;
      /* a flower the hive is working has a soft halo under it */
      if (v.on > 0.02) {
        ctx.globalCompositeOperation = "lighter"; light(x, y, R * (2.3 + 0.12 * Math.sin(G.t * 3 + f.a)), "#ffe9a0", 0.5 * v.on); ctx.globalCompositeOperation = "source-over";
      }
      const sway = wind(x, y) * 0.085;
      ctx.globalAlpha = f.st === "wilt" ? clamp(o * 1.4, 0, 1) : 1 - 0.15 * v.shut;
      ctx.save(); ctx.translate(x, y); ctx.rotate(f.a + sway);
      let w = spr.size * kb * jig;
      ctx.drawImage(spr.back, -w / 2, -w / 2, w, w);
      ctx.rotate(sway * 0.8); w = spr.size * kf * jig * breathe;
      if (kf > 0.02) ctx.drawImage(spr.front, -w / 2, -w / 2, w, w);
      ctx.restore();
      ctx.globalAlpha = 1;
      if (f.st === "wilt") continue;
      /* a glint, now and then, on one with plenty in it */
      if (!G.calm && f.st === "open" && f.n / f.n0 > 0.45 && !f.wet) {
        const tw = Math.sin(G.t * 2.1 + f.a * 11);
        if (tw > 0.9) { const ga = f.a * 7 + Math.floor(G.t * 0.33 + f.a), gx = x + Math.cos(ga) * R * 0.5, gy = y + Math.sin(ga) * R * 0.5, k = (tw - 0.9) * 10;
          ctx.globalCompositeOperation = "lighter"; light(gx, gy, 9 * k, "#ffffff", 0.9 * k);
          ctx.globalAlpha = k; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(gx - 6 * k, gy); ctx.lineTo(gx + 6 * k, gy); ctx.moveTo(gx, gy - 6 * k); ctx.lineTo(gx, gy + 6 * k); ctx.stroke();
          ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
      }
      /* what is left in it, as a ring: the one number a flower has */
      const rr = R + 6, frac = clamp(f.n / f.n0, 0, 1), left = f.life - f.age;
      v.frac = v.frac === undefined ? frac : lerp(v.frac, frac, Math.min(1, dt * 10));
      const going = f.st === "open" && !f.held && left < 6 && f.n > 0;
      ctx.lineCap = "round";
      ctx.lineWidth = 5; ctx.strokeStyle = "rgba(30,20,5,.2)"; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
      ctx.globalAlpha = going ? 0.45 + 0.55 * Math.abs(Math.sin(G.t * 6)) : 1;
      ctx.lineWidth = 3.4; ctx.strokeStyle = f.wet ? "#bfe0ff" : f.on ? "#ffdc6a" : "#fff7dc";
      ctx.beginPath(); ctx.arc(x, y, rr, -Math.PI / 2, -Math.PI / 2 + TAU * v.frac); ctx.stroke();
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,255,255,.6)";
      ctx.beginPath(); ctx.arc(x, y, rr - 0.9, -Math.PI / 2, -Math.PI / 2 + TAU * v.frac); ctx.stroke();
      ctx.globalAlpha = 1;
      if (v.on > 0.02) {
        ctx.globalAlpha = v.on * 0.9; ctx.strokeStyle = "#fff3b8"; ctx.lineWidth = 2;
        ctx.setLineDash([5, 7]); ctx.lineDashOffset = G.calm ? 0 : G.t * 14;
        ctx.beginPath(); ctx.arc(x, y, rr + 6, 0, TAU); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
      if (f.wet) {
        /* beads of rain on it */
        for (let i = 0; i < 4; i++) { const a = i * 1.7 + f.a, dx = x + Math.cos(a) * R * 0.5, dy = y + Math.sin(a) * R * 0.5;
          ctx.fillStyle = "rgba(214,238,255,.9)"; ctx.beginPath(); ctx.arc(dx, dy, 2.2, 0, TAU); ctx.fill();
          ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(dx - 0.7, dy - 0.7, 0.8, 0, TAU); ctx.fill(); }
      }
    }
  }

  /* ================= hornets and rain ================= */
  function drawHornets(s, shadows) {
    const frame = Math.floor(G.t * 22) & 1;
    for (const h of s.hornets) {
      const wasp = h.kind === "wasp", len = G.sprites.len * (wasp ? 1.5 : 2.3), spr = wasp ? G.sprites.wasp : G.sprites.hornet;
      let x = sx(h.x), y = sy(h.y);
      if (shadows) {
        if (h.st !== "dead") { ctx.beginPath(); ctx.ellipse(x + G.sun.x * 1.3, y + G.sun.y * 1.3, len * 0.42, len * 0.24, h.a, 0, TAU); ctx.fill(); }
        continue;
      }
      if (h.st === "dead") { ctx.globalAlpha = clamp(h.t / 0.8, 0, 1); stamp(spr[0], x, y, h.a + (0.8 - h.t) * 6, clamp(h.t / 0.8, 0, 1)); ctx.globalAlpha = 1; continue; }
      const danger = 0.5 + 0.5 * Math.sin(G.t * 9);
      /* she is the one thing in the meadow that is the wrong colour */
      ctx.globalCompositeOperation = "lighter"; light(x, y, len * (1.25 + 0.15 * danger), "#ff4630", 0.34 + 0.2 * danger); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = "rgba(255,70,50," + (0.35 + 0.4 * danger) + ")"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, len * (0.75 + 0.08 * danger), 0, TAU); ctx.stroke();
      if (h.heat > 0.01) {
        ctx.strokeStyle = "#fff3b8"; ctx.lineWidth = 4.5; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(x, y, len * 0.75, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(h.heat, 0, 1)); ctx.stroke();
        ctx.globalCompositeOperation = "lighter"; light(x, y, len * (0.9 + 0.5 * h.heat), "#ff963c", 0.75 * h.heat); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
        /* heat coming off the ball */
        if (h.ball && !G.calm && Math.random() < 0.35 && room()) G.parts.push({ kind: "steam", x: x + (Math.random() - 0.5) * len * 0.7, y: y, vx: (Math.random() - 0.5) * 14, vy: -26 - Math.random() * 20, g: 0, life: 0, max: 0.7, col: "#fff0d0", r: 3 + Math.random() * 3 });
      }
      if (h.ball) { x += (Math.random() - 0.5) * 3; y += (Math.random() - 0.5) * 3; }
      stamp(spr[frame], x, y, h.a + (h.st === "warn" ? Math.sin(G.t * 7) * 0.25 : 0), 1 + 0.03 * Math.sin(G.t * 8));
      if (h.st === "warn") {
        /* at the edge, before she comes in: time to see her */
        ctx.font = "900 22px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const ix = clamp(x, 26, G.W - 26), iy = clamp(y, 100, G.H - 40) - len * 0.9 - 6 * danger;
        ctx.fillStyle = "#ff5a3c"; ctx.beginPath(); ctx.arc(ix, iy, 14 + 2 * danger, 0, TAU); ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.fillText("!", ix, iy + 1);
      }
    }
  }
  function drawClouds(s, dt) {
    const sc = G.cam.scale;
    for (const c of s.clouds) {
      const x = sx(c.x), y = sy(c.y), R = c.r * sc;
      const sg = ctx.createRadialGradient(x, y, R * 0.2, x, y, R * 1.05);
      sg.addColorStop(0, "rgba(34,54,86,.36)"); sg.addColorStop(0.8, "rgba(34,54,86,.27)"); sg.addColorStop(1, "rgba(34,54,86,0)");
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, y, R * 1.05, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(220,238,255,.6)"; ctx.lineWidth = 1.4; ctx.lineCap = "round";
      ctx.beginPath();
      const n = G.calm ? 16 : 52;
      for (let i = 0; i < n; i++) {
        const a = hash(i * 3.3 + c.id) * TAU, rr = Math.sqrt(hash(i * 7.7 + c.id)) * R * 0.95, ph = (G.t * 1.9 + hash(i + c.id)) % 1;
        const px = x + Math.cos(a) * rr - ph * 6, py = y + Math.sin(a) * rr + ph * 16 - 8;
        ctx.moveTo(px, py); ctx.lineTo(px - 2.2, py + 7);
      }
      ctx.stroke();
      /* and where each drop lands, a ring that opens and is gone */
      if (!G.calm && G.splashes.length < 40 && Math.random() < 0.6) { const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * R * 0.92; G.splashes.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr, t: 0 }); }
    }
    ctx.strokeStyle = "#e6f3ff"; ctx.lineWidth = 1;
    for (let i = G.splashes.length - 1; i >= 0; i--) {
      const p = G.splashes[i]; p.t += dt;
      const u = p.t / 0.4;
      if (u >= 1) { G.splashes.splice(i, 1); continue; }
      ctx.globalAlpha = (1 - u) * 0.6; ctx.beginPath(); ctx.ellipse(p.x, p.y, 2 + u * 7, 1 + u * 3.4, 0, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    /* a shower that has just gone over leaves a rainbow, for a little while */
    if (G.hadClouds && !s.clouds.length && s.phase === "day") G.rainbow = 1;
    G.hadClouds = s.clouds.length > 0;
  }
  function drawCloudTops(s) {
    /* seen from above a cloud would hide what is under it, and what is under
       it is the game. So it is a few soft puffs you can see straight through. */
    const sc = G.cam.scale;
    for (const c of s.clouds) {
      const R = c.r * sc;
      for (let i = 0; i < 7; i++) {
        const a = i * TAU / 7 + c.id, rr = i ? R * 0.52 : 0, pr = R * (i ? 0.5 : 0.62);
        const x = sx(c.x) + Math.cos(a) * rr - R * 0.08 - G.sun.x * 1.2, y = sy(c.y) + Math.sin(a) * rr * 0.62 - R * 0.22 - G.sun.y * 1.2;
        light(x, y, pr * 1.15, "#f2f7ff", 0.4);
      }
    }
    ctx.globalAlpha = 1;
  }
  function drawRainbow(dt) {
    if (G.rainbow <= 0) return;
    G.rainbow = Math.max(0, G.rainbow - dt / 7);
    const a = Math.sin(Math.min(1, G.rainbow * 1.4) * Math.PI) * 0.2, cx = G.W * 0.5, cy = G.H * 1.25, R = Math.max(G.W, G.H) * 0.95;
    const cols = ["#ff5a5a", "#ffa040", "#ffe14a", "#6fdc6f", "#58b8ff", "#8f7cff"];
    ctx.globalCompositeOperation = "lighter"; ctx.lineWidth = 9;
    for (let i = 0; i < cols.length; i++) { ctx.globalAlpha = a; ctx.strokeStyle = cols[i]; ctx.beginPath(); ctx.arc(cx, cy, R - i * 9, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }

  /* ================= the air: pollen, leaves, snow, fireflies ================= */
  function drawAmbient(view, dt) {
    const season = view.season, night = view.night, P = SEASON[season];
    const want = G.calm ? 8 : Math.round((season === "winter" ? 110 : season === "autumn" ? 26 : 34) * [0.4, 0.7, 1][G.q]);
    while (G.ambient.length < want) G.ambient.push({ x: Math.random() * G.W, y: Math.random() * G.H, ph: Math.random() * TAU, v: 0.5 + Math.random(), r: 1 + Math.random() * 1.8, z: Math.random() });
    if (G.ambient.length > want) G.ambient.length = want;
    /* a season comes in on the wind, once */
    if (G.flurry > 0) {
      G.flurry = Math.max(0, G.flurry - dt / 2.6);
      if (!G.calm) for (let i = 0; i < 2 && room(); i++) G.parts.push({ kind: season === "winter" ? "glow" : "petal", x: -10, y: Math.random() * G.H, vx: 240 + Math.random() * 220, vy: (Math.random() - 0.4) * 70, g: 14, life: 0, max: 2.2 + Math.random(), col: P.flurry[Math.floor(Math.random() * P.flurry.length)], r: 3 + Math.random() * 3, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 8 });
    }
    for (const p of G.ambient) {
      const w = wind(p.x, p.y);
      if (season === "winter") {
        /* snow, near and far: the near flakes are bigger, faster and softer */
        const near = p.z > 0.82, k = near ? 2.6 : 1;
        p.y += (22 + 30 * p.v) * k * dt; p.x += (w * 16 + G.gust * 280) * k * dt;
        if (near) light(p.x, p.y, p.r * 5, "#ffffff", 0.32);
        else { ctx.globalAlpha = 0.5 + 0.4 * p.z; ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
      } else if (season === "autumn") {
        /* a leaf coming down, turning, and under it the shadow that says how high it still is */
        p.y += (14 + 14 * p.v) * dt; p.x += (Math.sin(G.t * 1.1 + p.ph) * 22 + w * 20) * dt;
        const flip = 0.35 + 0.65 * Math.abs(Math.sin(G.t * 1.6 * p.v + p.ph)), hgt = 6 + 14 * p.z;
        ctx.globalAlpha = 0.16; ctx.fillStyle = "rgb(" + P.shadow + ")";
        ctx.beginPath(); ctx.ellipse(p.x + G.sun.x * 0.5 + hgt * 0.4, p.y + hgt, p.r * 2.4, p.r * 1.1 * flip, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.9; ctx.fillStyle = ["#d96a2c", "#e8a030", "#b8442a", "#c98a2a"][Math.floor(p.ph * 4) % 4];
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(G.t * p.v + p.ph); ctx.scale(1, flip);
        ctx.beginPath(); ctx.moveTo(-p.r * 2.8, 0); ctx.quadraticCurveTo(0, -p.r * 1.7, p.r * 2.8, 0); ctx.quadraticCurveTo(0, p.r * 1.7, -p.r * 2.8, 0); ctx.fill();
        ctx.strokeStyle = "rgba(90,40,10,.45)"; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-p.r * 2.4, 0); ctx.lineTo(p.r * 2.4, 0); ctx.stroke();
        ctx.restore();
      } else {
        /* pollen in the light */
        p.y -= (4 + 5 * p.v) * dt; p.x += (Math.sin(G.t * 0.6 + p.ph) * 8 + w * 10) * dt;
        ctx.globalCompositeOperation = "lighter";
        light(p.x, p.y, p.r * (2.6 + p.z * 2), P.mote, (0.22 + 0.2 * Math.sin(G.t * 2 + p.ph)) * (1 - night * 0.8));
        ctx.globalCompositeOperation = "source-over";
      }
      if (p.y > G.H + 12) { p.y = -10; p.x = Math.random() * G.W; }
      if (p.y < -12) { p.y = G.H + 10; p.x = Math.random() * G.W; }
      if (p.x > G.W + 12) p.x = -10;
      if (p.x < -12) p.x = G.W + 10;
    }
    ctx.globalAlpha = 1;
    /* a butterfly or two, in the warm half of the year: nothing to do with
       the game, which is the point of them */
    if ((season === "spring" || season === "summer") && night < 0.3 && !G.calm) {
      while (G.flutter.length < 2) G.flutter.push({ x: Math.random() * G.W, y: Math.random() * G.H, a: Math.random() * TAU, ph: Math.random() * TAU, col: ["#ffffff", "#ffe07a", "#ffb3d1", "#bcd7ff", "#ffa64d"][Math.floor(Math.random() * 5)] });
      for (const b of G.flutter) {
        b.a += Math.sin(G.t * 0.9 + b.ph) * 1.6 * dt;
        b.x += Math.cos(b.a) * 26 * dt; b.y += Math.sin(b.a) * 26 * dt + Math.sin(G.t * 7 + b.ph) * 14 * dt;
        if (b.x < -20) b.x = G.W + 20; if (b.x > G.W + 20) b.x = -20;
        if (b.y < -20) b.y = G.H + 20; if (b.y > G.H + 20) b.y = -20;
        const flap = Math.abs(Math.sin(G.t * 11 + b.ph));
        ctx.fillStyle = "rgba(" + P.shadow + ",.16)"; ctx.beginPath(); ctx.ellipse(b.x + G.sun.x * 0.7, b.y + G.sun.y * 0.7 + 4, 6 * flap + 1, 3, b.a, 0, TAU); ctx.fill();
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a + Math.PI / 2);
        ctx.globalAlpha = 0.95 * (1 - night * 3);
        for (const side of [-1, 1]) {
          ctx.save(); ctx.scale(side * (0.25 + 0.75 * flap), 1);
          ctx.fillStyle = b.col; ctx.beginPath(); ctx.ellipse(4.5, -2.5, 5.2, 4.3, 0.5, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(3.6, 3.4, 3.7, 3.1, -0.4, 0, TAU); ctx.fill();
          ctx.fillStyle = "rgba(60,30,10,.35)"; ctx.beginPath(); ctx.arc(6, -3, 1.4, 0, TAU); ctx.fill();
          ctx.strokeStyle = "rgba(60,30,10,.4)"; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.ellipse(4.5, -2.5, 5.2, 4.3, 0.5, 0, TAU); ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = "#3a2a18"; ctx.beginPath(); ctx.ellipse(0, 0, 1.1, 4.8, 0, 0, TAU); ctx.fill();
        ctx.restore(); ctx.globalAlpha = 1;
      }
    }
    /* now and then the shadow of a bird goes over, quickly */
    if (!G.calm && season !== "winter" && night < 0.2) {
      G.birdT -= dt;
      if (G.birdT <= 0 && !G.bird) { G.bird = { x: -60, y: G.H * (0.15 + 0.7 * Math.random()), vy: (Math.random() - 0.5) * 60 }; G.birdT = 18 + Math.random() * 22; }
      if (G.bird) {
        const b = G.bird; b.x += 520 * dt; b.y += b.vy * dt;
        const flap = Math.sin(G.t * 9) * 5;
        ctx.globalAlpha = 0.13; ctx.fillStyle = "rgb(" + P.shadow + ")";
        ctx.beginPath(); ctx.moveTo(b.x + 16, b.y); ctx.quadraticCurveTo(b.x, b.y - 4, b.x - 10, b.y - 24 - flap); ctx.quadraticCurveTo(b.x - 4, b.y - 4, b.x - 14, b.y); ctx.quadraticCurveTo(b.x - 4, b.y + 4, b.x - 10, b.y + 24 + flap); ctx.quadraticCurveTo(b.x, b.y + 4, b.x + 16, b.y); ctx.fill();
        ctx.globalAlpha = 1;
        if (b.x > G.W + 80) G.bird = null;
      }
    }
    if (night > 0.05 && season !== "winter") {
      while (G.flies.length < (G.calm ? 5 : 16)) G.flies.push({ x: Math.random() * G.W, y: Math.random() * G.H, ph: Math.random() * TAU, v: 0.4 + Math.random() });
      ctx.globalCompositeOperation = "lighter";
      for (const p of G.flies) {
        p.x += Math.cos(G.t * 0.4 * p.v + p.ph) * 14 * dt; p.y += Math.sin(G.t * 0.5 * p.v + p.ph * 2) * 14 * dt;
        const a = Math.max(0, Math.sin(G.t * 1.6 * p.v + p.ph)) * night;
        light(p.x, p.y, 13, "#e6ff8c", 0.9 * a); light(p.x, p.y, 3, "#ffffff", a);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    }
  }
  /* the first of the morning: mist lying on the grass, and dew in it */
  function drawMorning(view) {
    const m = view.winter > 0.3 ? 0 : clamp(1 - view.dayU / 0.2, 0, 1) * (1 - view.night);
    if (m < 0.02) return;
    /* mist: painted once, small, and laid over the grass twice at two speeds.
       It used to be six lights each as big as the screen, and it was a third
       of the cost of the whole picture for something nobody looks at twice. */
    if (G.q > 0) {
      if (!G.mist) {
        const c = sheet(160, 160), g = c.getContext("2d");
        for (let i = 0; i < 9; i++) {
          const x = hash(i * 4.1) * 160, y = hash(i * 9.7) * 160, r = 34 + 40 * hash(i * 2.2);
          /* drawn at both ends so the sheet can slide past its own edge without a seam */
          for (const ox of [-160, 0, 160]) {
            const rg = g.createRadialGradient(x + ox, y, 0, x + ox, y, r);
            rg.addColorStop(0, "rgba(255,255,255,.5)"); rg.addColorStop(0.45, "rgba(255,255,255,.2)"); rg.addColorStop(1, "rgba(255,255,255,0)");
            g.fillStyle = rg; g.fillRect(x + ox - r, y - r, r * 2, r * 2);
          }
        }
        G.mist = c;
      }
      const big = Math.max(G.W, G.H) * 1.25;
      for (let i = 0; i < 2; i++) {
        const off = ((G.calm ? 0.3 : G.t * (0.006 + 0.005 * i)) + i * 0.47) % 1;
        ctx.globalAlpha = (i ? 0.4 : 0.55) * m;
        ctx.drawImage(G.mist, -off * big, -big * 0.1 * i, big, big);
        ctx.drawImage(G.mist, (1 - off) * big, -big * 0.1 * i, big, big);
      }
      ctx.globalAlpha = 1;
    }
    if (!G.calm && G.q > 0) {
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 26; i++) {
        const tw = Math.sin(G.t * 2.4 + i * 1.9);
        if (tw < 0.55) continue;
        light(hash(i * 6.3) * G.W, hash(i * 3.9) * G.H, 5 + 4 * tw, "#ffffff", (tw - 0.55) * 1.7 * m);
      }
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.globalAlpha = 1;
  }

  /* the light of the hour: one wash over everything, and the comb's own glow at night */
  function drawLight(view) {
    const u = view.dayU, night = view.night, winter = view.winter;
    let col = null, a = 0, side = 1;
    if (u < 0.16) { col = [255, 190, 150]; a = 0.32 * (1 - u / 0.16); side = 1; }
    else if (u > 0.68) { col = [255, 170, 92]; a = 0.36 * ease((u - 0.68) / 0.32); side = -1; }
    if (col && night < 1) {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "rgba(" + col[0] + "," + col[1] + "," + col[2] + "," + (a * (1 - night)) + ")";
      ctx.fillRect(0, 0, G.W, G.H);
      /* and the low sun itself, coming in from its side in shafts */
      ctx.globalCompositeOperation = "lighter";
      const k = a * (1 - night) * (1 - winter);
      const sg = ctx.createLinearGradient(side > 0 ? G.W : 0, 0, side > 0 ? G.W * 0.25 : G.W * 0.75, G.H * 0.4);
      sg.addColorStop(0, "rgba(255,214,150," + 0.42 * k + ")"); sg.addColorStop(1, "rgba(255,214,150,0)");
      ctx.fillStyle = sg; ctx.fillRect(0, 0, G.W, G.H);
      if (!G.calm && G.q > 1) {
        ctx.save(); ctx.translate(side > 0 ? G.W : 0, -G.H * 0.1); ctx.rotate(side > 0 ? 2.5 : 0.64);
        for (let i = 0; i < 4; i++) {
          const y = (i - 1.5) * G.H * 0.16 + Math.sin(G.t * 0.25 + i * 2) * 14, bh = G.H * (0.035 + 0.02 * hash(i));
          const bg = ctx.createLinearGradient(0, y, 0, y + bh);
          bg.addColorStop(0, "rgba(255,232,180,0)"); bg.addColorStop(0.5, "rgba(255,232,180," + 0.3 * k + ")"); bg.addColorStop(1, "rgba(255,232,180,0)");
          ctx.fillStyle = bg; ctx.fillRect(0, y, (G.W + G.H) * 1.4, bh);
        }
        ctx.restore();
      }
    }
    if (night > 0.01) {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "rgba(34,44,100," + (0.8 * night) + ")";
      ctx.fillRect(0, 0, G.W, G.H);
      /* moonlight, from one corner */
      ctx.globalCompositeOperation = "lighter";
      light(G.W * 0.86, G.H * 0.1, Math.max(G.W, G.H) * 0.7, "#8fa8ff", 0.16 * night * (1 - winter));
      ctx.globalAlpha = 1;
    }
    if (winter > 0.01) {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "rgba(118,148,204," + (0.42 * winter) + ")";
      ctx.fillRect(0, 0, G.W, G.H);
    }
    ctx.globalCompositeOperation = "lighter";
    const glowK = Math.max(night, winter * (0.7 + 0.5 * G.warm));
    if (glowK > 0.01) {
      const x = sx(0), y = sy(0), R = G.hiveR * G.cam.scale * (2.9 + 0.22 * Math.sin(G.t * 1.7));
      light(x, y, R, "#ffb04a", 0.62 * glowK); light(x, y, R * 0.55, "#ffd98a", 0.4 * glowK);
      ctx.globalAlpha = 1;
    }
    /* a nectar flow: for a few seconds the light itself is honey */
    G.flowAmt = lerp(G.flowAmt || 0, G.flowOn ? 1 : 0, 0.06);
    if (G.flowAmt > 0.01) {
      const pulse = G.calm ? 0.5 : 0.5 + 0.5 * Math.sin(G.t * 4);
      const fg = ctx.createRadialGradient(G.W / 2, G.H / 2, Math.min(G.W, G.H) * 0.2, G.W / 2, G.H / 2, Math.max(G.W, G.H) * 0.75);
      fg.addColorStop(0, "rgba(255,200,60,0)"); fg.addColorStop(1, "rgba(255,190,50," + (0.22 + 0.1 * pulse) * G.flowAmt + ")");
      ctx.globalAlpha = 1; ctx.fillStyle = fg; ctx.fillRect(0, 0, G.W, G.H);
      if (!G.calm && Math.random() < 0.6 * G.flowAmt && room()) G.parts.push({ x: Math.random() * G.W, y: G.H + 6, vx: (Math.random() - 0.5) * 30, vy: -90 - Math.random() * 100, g: 0, life: 0, max: 1.7, col: "#ffe07a", r: 2 + Math.random() * 2.2, kind: "star", rot: 0, vr: 0 });
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    /* frost, growing in from the edges of the picture */
    if (winter > 0.02) {
      if (!G.frostSheet) {
        const k = 0.5, w = G.W * k, h = G.H * k, c = sheet(w, h), g = c.getContext("2d");
        const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.72);
        vg.addColorStop(0, "rgba(255,255,255,0)"); vg.addColorStop(1, "rgba(236,246,255,.9)");
        g.fillStyle = vg; g.fillRect(0, 0, w, h);
        /* crystals: little six-armed stars, thick at the corners */
        g.strokeStyle = "rgba(255,255,255,.75)"; g.lineCap = "round";
        for (let i = 0; i < 150; i++) {
          const e = Math.floor(hash(i * 2.7) * 4), t = hash(i * 5.3), d = hash(i * 9.1) * hash(i * 1.7) * Math.min(w, h) * 0.3;
          const x = e === 0 ? t * w : e === 1 ? w - d : e === 2 ? t * w : d, y = e === 0 ? d : e === 1 ? t * h : e === 2 ? h - d : t * h, r = 3 + 9 * hash(i * 3.1);
          g.lineWidth = 0.8; g.beginPath();
          for (let q = 0; q < 6; q++) { const a = q * TAU / 6 + i; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); g.lineTo(x + Math.cos(a + 0.6) * r * 0.8, y + Math.sin(a + 0.6) * r * 0.8); }
          g.stroke();
        }
        G.frostSheet = c;
      }
      ctx.globalAlpha = winter * (0.75 + 0.2 * G.gust); ctx.drawImage(G.frostSheet, 0, 0, G.W, G.H); ctx.globalAlpha = 1;
    }
    /* the edges of the picture, a little darker, so the middle is where you look */
    if (!G.vignette) {
      const k = 0.25, w = G.W * k, h = G.H * k, c = sheet(w, h), g = c.getContext("2d");
      const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.78);
      vg.addColorStop(0, "rgba(20,12,0,0)"); vg.addColorStop(1, "rgba(20,12,0,.32)");
      g.fillStyle = vg; g.fillRect(0, 0, w, h);
      G.vignette = c;
    }
    ctx.drawImage(G.vignette, 0, 0, G.W, G.H);
  }

  /* the wind, coming: a ring that closes on the cluster. Tap when it lands. */
  function drawGust(s) {
    if (s.phase !== "winter" || !s.w) return;
    const x = sx(0), y = sy(0), R = G.hiveR * G.cam.scale * 1.2;
    for (const g of s.w.gusts) {
      const until = g.t - s.w.t;
      if (g.hit !== null || until > 1.1 || until < -C.GUST) continue;
      if (until > 0) {
        const u = 1 - until / 1.1, rr = lerp(Math.max(G.W, G.H) * 0.55, R, ease(u));
        ctx.globalAlpha = 0.25 + 0.6 * u; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3 + 2 * u;
        ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.12 * u; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(x, y, rr + 10, 0, TAU); ctx.stroke();
      } else {
        const pu = 0.5 + 0.5 * Math.sin(G.t * 12);
        ctx.globalAlpha = 0.6 + 0.4 * pu; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x, y, R * (1 + 0.05 * pu), 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = "lighter"; light(x, y, R * 1.7, "#cfe4ff", 0.3 * pu); ctx.globalCompositeOperation = "source-over";
      }
    }
    ctx.globalAlpha = 1;
    /* the cluster's breath, when it shivers */
    if (G.warm > 0.3 && !G.calm && Math.random() < 0.5 && room()) G.parts.push({ kind: "steam", x: x + (Math.random() - 0.5) * R * 0.8, y: y - R * 0.2, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 30, g: 0, life: 0, max: 1.1, col: "#ffffff", r: 5 + Math.random() * 5 });
  }
  function drawFocus() {
    /* under a mouse: a soft ring, so the thing says it can be pressed */
    G.hoverIn = lerp(G.hoverIn || 0, G.hover ? 1 : 0, Math.min(1, G.dt * 14));
    if (G.hover) G.hoverLast = G.hover;
    if (G.hoverIn > 0.03 && G.hoverLast && G.hoverLast !== G.focus) {
      const h = G.hoverLast, hx = sx(h.x), hy = sy(h.y), hr = h.r * G.cam.scale + 5 + 3 * G.hoverIn;
      ctx.globalAlpha = 0.55 * G.hoverIn; ctx.strokeStyle = "#fffbe6"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (!G.focus) return;
    const x = sx(G.focus.x), y = sy(G.focus.y), r = G.focus.r * G.cam.scale + 12;
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -G.t * 20;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r + 3, 0, TAU); ctx.stroke();
  }

  /* ================= one frame ================= */
  function draw(s, dt, view) {
    G.t += dt; G.dt = dt;
    G.queenId = s.queen || "meadow";
    sprites();
    setSeason(view.season);
    G.flowOn = !!view.flow;
    G.gust = Math.max(0, G.gust - dt * 0.9);
    G.warm = Math.max(0, G.warm - dt * 0.7);
    G.squeeze = Math.max(0, G.squeeze - dt * 0.8);
    G.shake = Math.max(0, G.shake - dt * 5);
    G.punch = Math.max(0, G.punch - dt * 0.16 - G.punch * dt * 5);
    /* where the sun is: low in the east at dawn, overhead at noon, low in the
       west at dusk. Shadows fall away from it, and are long when it is low. */
    const su = Math.cos(Math.PI * clamp(view.dayU, 0, 1)), base = G.cam.scale * 0.016;
    const len = base * (0.75 + 1.9 * Math.pow(Math.abs(su), 1.6));
    const tx = -su * len, ty = base * 0.75 + len * 0.22;
    G.sun.x = lerp(G.sun.x, lerp(tx, base * 0.5, view.night), Math.min(1, dt * 3));
    G.sun.y = lerp(G.sun.y, lerp(ty, base * 0.9, view.night), Math.min(1, dt * 3));
    G.sun.a = 0.24 - 0.07 * Math.abs(su) - 0.08 * view.night;
    const SH = SEASON[view.season].shadow;

    ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    ctx.save();
    if (G.shake > 0 && !G.calm) ctx.translate((Math.random() - 0.5) * 7 * G.shake, (Math.random() - 0.5) * 7 * G.shake);
    if (G.punch > 0.0005) { const cx = sx(0), cy = sy(0); ctx.translate(cx, cy); ctx.scale(1 + G.punch, 1 + G.punch); ctx.translate(-cx, -cy); }
    drawGround(dt);
    drawWind(view);
    drawBlades(view);
    drawCanopy(view);

    ctx.fillStyle = "rgba(" + SH + "," + G.sun.a + ")";
    drawFlowerShadows(s);
    drawLines(s);
    drawFlowers(s, dt, view);
    drawClouds(s, dt);
    drawHive(s, dt, view);
    ctx.fillStyle = "rgba(" + SH + "," + (G.sun.a + 0.04) + ")";
    drawBees(s, dt, true, view);
    drawHornets(s, true);
    drawBees(s, dt, false, view);
    drawSigns(view);
    drawHornets(s, false);
    drawCloudTops(s);
    drawAmbient(view, dt);
    drawMorning(view);
    drawLight(view);
    drawRainbow(dt);
    drawGust(s);
    drawRays(dt);
    drawFx(dt);
    if (G.flashA > 0.003) {
      ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = rgba(G.flashCol, G.flashA); ctx.fillRect(0, 0, G.W, G.H); ctx.globalCompositeOperation = "source-over";
      G.flashA = Math.max(0, G.flashA - dt * 1.4 - G.flashA * dt * 4);
    }
    drawFocus();
    ctx.restore();
    forget();
  }

  /* A picture of a queen or a flower for the page to use, painted by the
     same hand as the ones in the meadow and at whatever size is asked, so
     the field notes, the queens and a jar's label are illustrated with the
     things themselves. The sheet is twice px across, for sharp screens. */
  function picture(kind, id, px) {
    const S = Math.round(px * 2), c = sheet(S, S), g = c.getContext("2d");
    if (kind === "queen") {
      const q = D.QUEENS[id], img = paintBee(S / 2.5 / G.dpr * 1.62, "queen", -1, q && q.look);
      g.translate(S / 2, S / 2); g.rotate(-0.9); g.drawImage(img, -img.width / 2, -img.height / 2);
    } else if (D.SPECIES[id]) {
      /* a flower's sheet has room round it for its leaves: come in past that */
      const d = S * 1.36, fs = paintFlower(id, false, d / 3), o = (S - d) / 2;
      g.drawImage(fs.back, o, o, d, d); g.drawImage(fs.front, o, o, d, d);
    }
    return c;
  }

  return {
    G: G, resize: resize, draw: draw, sx: sx, sy: sy,
    burst: burst, ring: ring, float: float, drop: drop, rays: rays, petals: petals, punch: punch, flash: flash,
    waggle: waggle, ringWave: ringWave,
    popCell: function (i) { G.cellPop[i] = 1; },
    bounce: function (id) { if (G.flowers[id]) G.flowers[id].bounce = 1; },
    flowerRadius: flowerRadius,
    picture: picture,
    portrait: function (kind, id, px) { return picture(kind, id, px).toDataURL("image/png"); },
    born: function (id) { if (G.bees[id]) G.bees[id].born = 1; }
  };
}

root.HiveGfx = { create: create };
})(typeof self !== "undefined" ? self : this);
