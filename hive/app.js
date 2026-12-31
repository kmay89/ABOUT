/* app.js — the hands. Taps in, pictures and sound out, and the hive in between.

   sim.js is the game and gfx.js is what it looks like; this file is the bit
   that makes it feel like something. It turns a finger into the one verb the
   game has, and it turns everything the sim says happened into a spark, a
   note and, where it is new, a line in the field notes.

   Three things it is careful about:

   Every tap answers. A tap on a flower, the hive or a hornet does the thing;
   a tap on bare grass still makes a ripple. Nothing a finger can do here is
   met with silence.

   Nobody is told what they can be shown. The first minute is a hand pointing
   at one flower. Words arrive four at a time, once each, and stop.

   Nothing is lost by looking away. The world stops while any sheet is up or
   the tab is hidden, the day does not start until its first flower is
   tapped, and the hive is saved at every dawn.                             */
(function () {
"use strict";
const Sim = self.HiveSim, D = self.HiveData, C = Sim.CFG;
const $ = function (id) { return document.getElementById(id); };
const KEY = "hive-mind.v1";

/* ---------- what is kept between visits ---------- */
const store = (function () {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { d = {}; }
  const calm = !!(self.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  d.set = Object.assign({ sound: true, music: true, haptic: true, calm: calm, gentle: false }, d.set || {});
  d.notes = d.notes || {}; d.cellar = d.cellar || []; d.best = d.best || { years: 0, jars: 0 }; d.tut = d.tut || {};
  /* stars are kept across every hive: they are what a keeper is, not what a hive was */
  d.stars = d.stars || 0; d.queen = D.QUEENS[d.queen] ? d.queen : "meadow"; d.best.yearJars = d.best.yearJars || 0;
  return d;
})();
function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode: play on without it */ } }

const canvas = $("meadow");
const gfx = self.HiveGfx.create(canvas);
const snd = self.HiveSound.create();
snd.setOn(store.set.sound); snd.setMusic(store.set.music);
gfx.G.calm = store.set.calm;
document.body.classList.toggle("calm", !!store.set.calm);     /* the page's own small movements stop with the meadow's */

let s = null, demo = null;
let mode = "title", paused = false, hidden = false;
let W = 0, H = 0, play = { x: 0, y: 0, w: 1, h: 1 };
let nightAmt = 0, winterAmt = 0, last = 0, mixT = 0, snap = true;
/* ?speed=4 runs the world fast. It is for tools/hive-open-check.js and for
   looking at winter without waiting for it; nothing in the game sets it. */
const SPEED = Math.max(0.25, Math.min(12, +(new URLSearchParams(location.search).get("speed")) || 1));
/* The front door keeps your hours. Open it early and the light is low and
   there is mist on the grass; open it in the evening and the sun is going
   down gold; open it after dark and the bees are home, the comb is the only
   warm thing in the picture and there are crickets. ?hour=22 is for looking
   at it at another time of day than the one it is. */
const HOUR = new URLSearchParams(location.search).get("hour");
function hourLight() {
  const d = new Date(), h = HOUR !== null && HOUR !== "" && !isNaN(+HOUR) ? +HOUR : d.getHours() + d.getMinutes() / 60;
  if (h >= 21.5 || h < 4.5) return { dayU: 0.5, night: 0.92 };
  if (h < 8) return { dayU: 0.02 + 0.18 * (h - 4.5) / 3.5, night: Math.max(0, 0.92 * (1 - (h - 4.5) / 1.2)) };
  if (h < 17.5) return { dayU: 0.2 + 0.46 * (h - 8) / 9.5, night: 0 };
  if (h < 20) return { dayU: 0.68 + 0.32 * (h - 17.5) / 2.5, night: 0 };
  return { dayU: 1, night: 0.92 * (h - 20) / 1.5 };
}
let doorLight = hourLight(), doorT = 0;
let flowerTaps = 0, layT = 0, enterT = 0, idleT = 0, thinT = 0, goalHintT = 0, streakHintT = 0, wishHintT = 0, pendingSheet = null, focusIx = -1;
let lostAt = 0, slowT = 0, honeyShown = 0;

/* ---------- keeping it smooth ----------
   The meadow is drawn at one of three levels: all of it; the same with a
   softer canvas and thinner weather; and the game with the weather nearly
   gone. It starts at the best this device has managed before and steps down
   when most frames in a second and a half run long.

   A step down has to earn its keep. Some phones hold every page to thirty
   frames a second to save the battery, and no amount of drawing less will
   change that, so if the step made no difference it is taken back and the
   question is not asked again. ?q=0..2 pins a level, for looking at one. */
const QPIN = new URLSearchParams(location.search).get("q");
let quality = QPIN !== null ? Math.max(0, Math.min(2, +QPIN || 0)) : Math.min(2, (store.q === undefined ? 2 : store.q) + 1);
const gov = { n: 0, slow: 0, sum: 0, warm: 0, before: 0, locked: QPIN !== null };
function govern(ms) {
  if (gov.locked || paused || ms > 250) return;
  if (gov.warm < 90) { gov.warm++; return; }            /* sprites are being painted: not a fair second */
  gov.n++; gov.sum += ms; if (ms > 24) gov.slow++;
  if (gov.n < 90) return;
  const avg = gov.sum / gov.n, slow = gov.slow > 54;
  gov.n = gov.slow = gov.sum = 0;
  if (gov.before) {
    /* the last step down: did it buy anything? */
    if (avg > gov.before * 0.87) { quality++; gov.locked = true; store.q = quality; save(); fit(); return; }
    gov.before = 0; store.q = quality; save();
  }
  if (slow && quality > 0) { gov.before = avg; quality--; gov.warm = 0; fit(); }
}
const shown = {};

/* ---------- small helpers ---------- */
function icon(name) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
function buzz(p) { if (store.set.haptic && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { /* not allowed here */ } } }
function say(t) { $("live").textContent = t; }
function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
function rankOf(n) {
  let i = 0;
  while (i + 1 < D.RANKS.length && n >= D.RANKS[i + 1][0]) i++;
  return { name: D.RANKS[i][1], next: D.RANKS[i + 1] ? D.RANKS[i + 1][0] : 0, nextName: D.RANKS[i + 1] ? D.RANKS[i + 1][1] : "" };
}
function queensOpen(n) { return Object.keys(D.QUEENS).filter(function (k) { return D.QUEENS[k].stars <= n; }); }
/* the next thing stars will bring, and how far off it is: the reason to keep another hive */
function nextQueen(n) {
  let best = null;
  for (const k of Object.keys(D.QUEENS)) if (D.QUEENS[k].stars > n && (!best || D.QUEENS[k].stars < best.stars)) best = D.QUEENS[k];
  return best ? { name: best.name, stars: best.stars, more: best.stars - n } : null;
}
function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
const STAR = '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.2 6L12 16.7 6.5 19.6l1.2-6L3.2 9.4l6.1-.8z"/>';
/* a jar of honey: glass, a ridged lid, honey that is darker where it is
   deep, the line where it stops, a paper label and the light on the glass */
function jarSvg(col) {
  return '<svg viewBox="0 0 38 46" aria-hidden="true"><rect class="lid" x="9" y="2" width="20" height="7" rx="2"/>' +
    '<path class="ridge" d="M12.5 4.3h13M12.5 6.7h13"/>' +
    '<path class="glass" d="M8 9h22c3 2 4 5 4 8v20a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V17c0-3 1-6 4-8z"/>' +
    '<path d="M5.5 19h27v18a4 4 0 0 1-4 4H9.5a4 4 0 0 1-4-4z" fill="' + col + '"/>' +
    '<path class="deep" d="M5.5 30h27v7a4 4 0 0 1-4 4H9.5a4 4 0 0 1-4-4z"/>' +
    '<path class="top" d="M5.5 19h27v2.1h-27z"/>' +
    '<rect class="label" x="12.5" y="26.5" width="13" height="9" rx="1.6"/>' +
    '<path class="hex" d="M19 28.2l2.4 1.4v2.8L19 33.8l-2.4-1.4v-2.8z"/>' +
    '<rect class="shine" x="7.4" y="13" width="2.5" height="23" rx="1.25"/><rect class="shine s2" x="29.4" y="14.5" width="1.5" height="8" rx=".75"/></svg>';
}
/* pictures for the page, painted by the meadow's own hand and kept */
const pics = {};
function pic(kind, id, px) {
  const k = kind + ":" + id + ":" + px;
  if (!pics[k]) { try { pics[k] = gfx.portrait(kind, id, px); } catch (e) { pics[k] = ""; } }
  return pics[k];
}
/* ---------- the label ----------
   Honey a hive could spare is jarred, and a jar has a label. This draws it:
   the flower most of the honey came from, by the hand that painted the
   meadow; what it is called; the year; whose hive it was. It is a picture
   to keep or to send to somebody, and it is made here, on this device.
   Nothing goes anywhere unless the person holding it chooses to share it. */
function drawLabel(lot) {
  const LW = 1080, LH = 1350, c = document.createElement("canvas"); c.width = LW; c.height = LH;
  const g = c.getContext("2d"), F = "ui-rounded, 'SF Pro Rounded', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const named = !!(lot.sp && D.SPECIES[lot.sp]), col = named ? D.SPECIES[lot.sp].honey : "#f0b93a", mid = LW / 2;
  const hexAt = function (x, y, r) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); };
  const box = function (x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  /* letters set wide, the way a label's small print is */
  const spaced = function (text, y, font, fill, gap) {
    g.font = font; g.fillStyle = fill; g.textAlign = "left"; g.textBaseline = "middle";
    let w = -gap; for (const ch of text) w += g.measureText(ch).width + gap;
    let x = mid - w / 2; for (const ch of text) { g.fillText(ch, x, y); x += g.measureText(ch).width + gap; }
  };
  /* paper, lighter in the middle, with comb faintly printed all over it */
  const pg = g.createRadialGradient(mid, LH * 0.4, 80, mid, LH / 2, LH * 0.78);
  pg.addColorStop(0, "#fffbee"); pg.addColorStop(1, "#f1dfae");
  g.fillStyle = pg; g.fillRect(0, 0, LW, LH);
  g.strokeStyle = "rgba(168,116,26,.11)"; g.lineWidth = 3;
  for (let row = -1; row < 21; row++) for (let q = -1; q < 15; q++) { hexAt(q * 46 * 1.732 + (row % 2 ? 46 * 0.866 : 0), row * 69, 46); g.stroke(); }
  g.strokeStyle = "#7a4c12"; g.lineWidth = 10; box(40, 40, LW - 80, LH - 80, 46); g.stroke();
  g.strokeStyle = "#c99a3a"; g.lineWidth = 4; box(62, 62, LW - 124, LH - 124, 32); g.stroke();
  spaced("HIVE MIND", 152, "800 38px " + F, "#8a5a1c", 12);
  /* the flower, on a pool of the honey it made */
  const cy = 468, hg = g.createRadialGradient(mid, cy, 30, mid, cy, 340);
  hg.addColorStop(0, col + "ee"); hg.addColorStop(0.55, col + "66"); hg.addColorStop(1, col + "00");
  g.fillStyle = hg; g.beginPath(); g.arc(mid, cy, 340, 0, Math.PI * 2); g.fill();
  const flower = function (sp, x, y, px) { try { g.drawImage(gfx.picture("flower", sp, px / 2), x - px / 2, y - px / 2, px, px); } catch (e) { /* no picture: the words still say it */ } };
  if (named) flower(lot.sp, mid, cy, 540);
  else {
    /* wildflower honey is three of them: what was most in it, and its neighbours */
    const all = Object.keys(D.SPECIES), at = Math.max(0, all.indexOf(lot.w));
    flower(all[(at + 2) % all.length], mid - 190, cy + 40, 330); flower(all[(at + 4) % all.length], mid + 190, cy + 40, 330); flower(all[at], mid, cy - 20, 420);
  }
  /* what it is called, as large as the label has room for */
  const name = lot.name.replace(/\b[a-z]/g, function (ch) { return ch.toUpperCase(); });
  let size = 108; g.font = "900 " + size + "px " + F;
  while (g.measureText(name).width > LW - 220 && size > 56) { size -= 4; g.font = "900 " + size + "px " + F; }
  let y = 838;
  if (lot.pure) {
    g.font = "800 34px " + F; const pw = 190;
    g.fillStyle = "#ffc23a"; box(mid - pw / 2, 766, pw, 58, 29); g.fill(); g.strokeStyle = "#a86a08"; g.lineWidth = 3; g.stroke();
    spaced("PURE", 796, "800 32px " + F, "#4a2c04", 9);
    y = 896;
  }
  g.font = "900 " + size + "px " + F; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#3a2206"; g.fillText(name, mid, y);
  g.font = "700 46px " + F; g.fillStyle = "#7a5a2a"; g.fillText("Year " + lot.y + "  ·  " + plural(lot.n, "jar"), mid, y + 92);
  /* the stars that year earned, if it is a year that was kept since stars were */
  if (lot.st !== undefined) {
    for (let i = 0; i < 3; i++) {
      const x = mid + (i - 1) * 96, sy0 = y + 190;
      g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 17 : 38; g[k ? "lineTo" : "moveTo"](x + Math.cos(a) * r, sy0 + Math.sin(a) * r); } g.closePath();
      g.lineJoin = "round"; g.lineWidth = 5; g.strokeStyle = "#a86a08";
      if (i < lot.st) { g.fillStyle = "#ffc23a"; g.fill(); } else { g.fillStyle = "rgba(168,106,8,.1)"; g.fill(); }
      g.stroke();
    }
  }
  /* whose hive */
  const q = lot.q && D.QUEENS[lot.q];
  if (q) {
    g.font = "700 40px " + F; const txt = "From the hive of " + q.name, tw = g.measureText(txt).width, x0 = mid - (tw + 104) / 2, qy = 1168;
    g.fillStyle = "#ffe9a8"; g.beginPath(); g.arc(x0 + 44, qy, 44, 0, Math.PI * 2); g.fill();
    g.strokeStyle = q.look ? q.look.mark : "#c99a3a"; g.lineWidth = 6; g.stroke();
    try { g.drawImage(gfx.picture("queen", lot.q, 44), x0, qy - 44, 88, 88); } catch (e) { /* her name is enough */ }
    g.fillStyle = "#5a4020"; g.textAlign = "left"; g.fillText(txt, x0 + 104, qy + 2);
  }
  spaced("KMAY89.COM / HIVE", 1262, "700 26px " + F, "#a07a3a", 7);
  return c;
}
let labelBlob = null, labelName = "hive-mind-honey.png";
function openLabel(lot) {
  const c = drawLabel(lot);
  labelName = "hive-mind-" + (lot.pure ? "pure-" : "") + lot.name.toLowerCase().replace(/[^a-z]+/g, "-") + "-year-" + lot.y + ".png";
  $("labelImg").src = c.toDataURL("image/png");
  $("labelImg").alt = "A honey label: " + (lot.pure ? "pure " : "") + lot.name.toLowerCase() + ", year " + lot.y + ", " + plural(lot.n, "jar") + ".";
  labelBlob = null; c.toBlob(function (b) { labelBlob = b; }, "image/png");
  snd.play("sheet"); $("labelView").classList.remove("hide");
}
function closeLabel() {
  $("labelView").classList.add("hide");
  /* it sits over another sheet, which is still open and still holding the game */
  if (!document.querySelector(".ov:not(.hide)") && mode === "play") { paused = false; last = 0; }
}
$("labelClose").addEventListener("click", closeLabel);
$("labelSave").addEventListener("click", function () {
  if (!labelBlob) return;
  let file = null;
  try { file = new File([labelBlob], labelName, { type: "image/png" }); } catch (e) { file = null; }
  /* a phone offers its own sheet: photos, messages, whatever it has. Anything else gets a download. */
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: "Hive Mind" }).catch(function () { /* they changed their mind */ }); return; }
  const a = document.createElement("a"), url = URL.createObjectURL(labelBlob);
  a.href = url; a.download = labelName; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
});

/* which small picture goes with which field note */
const NOTE_ICON = { deliver: "drop", cell: "honey", grow: "cradle", ring: "honey", lay: "crown", hatch: "egg", recruit: "dance", dusk: "dawn", hornetIn: "hornet", hornetDown: "shield",
  rain: "rain", refresh: "flower", idle: "bee", winter: "snow", huddle: "snow", thaw: "sun", jar: "jar", pure: "flower", streak: "flower", flow: "drop", wasp: "hornet", escaped: "eye" };

/* ---------- fitting the meadow to the screen ---------- */
function fit() {
  W = innerWidth; H = innerHeight;
  gfx.G.q = quality;
  gfx.resize(W, H, Math.min([1, 1.5, 2][quality], self.devicePixelRatio || 1));
  /* the strip, and under it the line the day's wish sits on */
  const hud = $("hud"), top = hud.classList.contains("hide") ? 20 : hud.getBoundingClientRect().bottom + 40;
  play = { x: 0, y: top, w: W, h: Math.max(120, H - top - 22) };
  if (s) Sim.setAspect(s, play.w / play.h);
  if (demo) Sim.setAspect(demo, play.w / play.h);
  snap = true;
}
function camFor(st, dt) {
  const base = Math.min(play.w / st.view.w, play.h / st.view.h);
  let scale = base, cx = play.x + play.w / 2, cy = play.y + play.h / 2;
  if (mode === "title") {
    /* the front door: the hive is the picture. Tall screens put it between
       the name and the button; wide ones put it beside them. */
    if (W > H * 1.15) { cx = W * 0.7; cy = H * 0.5; scale = base * 1.25; } else { cy = H * 0.5; scale = base * 1.5; }
  }
  if (winterAmt > 0.001) {
    /* in winter there is only the cluster, so come in close */
    const close = Math.max(base, Math.min(play.w, play.h) / (Sim.hiveR(st) * 4.4));
    scale = base + (close - base) * winterAmt;
  }
  const cam = gfx.G.cam, k = snap ? 1 : 1 - Math.exp(-dt * 2.4);
  cam.scale += (scale - cam.scale) * k; cam.cx += (cx - cam.cx) * k; cam.cy += (cy - cam.cy) * k;
  snap = false;
}

/* ---------- field notes ----------
   Filed the first time a thing is seen. While the meadow is busy a note is
   only its title, passing by: the reading is for night, or for whoever taps
   it. Knowledge on tap, never a wall between a player and the bees.        */
const noteQueue = [], freshNotes = [];
let noteT = 0;
function fileNote(on) {
  for (const n of D.NOTES) {
    if (n.on !== on || store.notes[n.id]) continue;
    store.notes[n.id] = 1; noteQueue.push(n); freshNotes.push(n.id); save();
  }
}
function stepNotes(dt) {
  const el = $("note");
  if (noteT > 0) {
    noteT -= dt;
    if (noteT <= 0 || paused || mode !== "play") { el.classList.add("off"); noteT = Math.min(noteT, 0); }
    return;
  }
  if (noteT > -0.7) { noteT -= dt; return; }
  if (!noteQueue.length || paused || mode !== "play" || !s || s.hornets.length || !s.started || (s.phase !== "day" && s.phase !== "winter")) return;
  /* the first minute of a first game belongs to the hand, not to reading */
  if (!store.tut.queen && s.year === 1 && s.day === 0 && s.clock < 26) return;
  const n = noteQueue.shift();
  el.querySelector(".ti").textContent = n.title;
  el.querySelector(".bd").textContent = n.text;
  el.classList.remove("off", "open");
  noteT = 3.2;
  snd.play("note");
}
$("note").addEventListener("click", function () {
  if (this.classList.contains("open")) { noteT = 0.01; return; }
  this.classList.add("open"); noteT = 9;
});

/* ---------- words that pass through ---------- */
let bannerT = 0;
function banner(big, sub, secs) {
  const el = $("banner");
  el.querySelector(".bn").textContent = big; el.querySelector(".sub").textContent = sub || "";
  el.classList.add("on"); bannerT = secs || 2.2;
}

/* ---------- what the sim says happened, made into something you feel ---------- */
function cellOfHoney(st) {
  const k = Math.max(0, Math.min(st.cells - 1, Math.floor((st.honey - 0.01) / C.CELL)));
  return Sim.honeyCellIndex(k);
}
function onEvent(st, e, quiet) {
  const x = e.x === undefined ? 0 : gfx.sx(e.x), y = e.y === undefined ? 0 : gfx.sy(e.y);
  /* a sound comes from where the thing that made it is, left to right */
  const pan = e.x === undefined ? 0 : Math.max(-1, Math.min(1, (x / Math.max(1, W)) * 2 - 1)) * 0.8;
  const play1 = function (name, arg) { if (!quiet) snd.play(name, arg, pan); };
  const hx = gfx.sx(0), hy = gfx.sy(0), hr = gfx.G.hiveR * gfx.G.cam.scale;
  switch (e.type) {
    case "bloom":
      gfx.ring(x, y, "#ffffff", 4, 26, 0.5, 2.5); play1("bloom");
      if (!quiet) { fileNote("sp:" + e.sp); if (e.first) say(D.SPECIES[e.sp].name + " is in flower."); }
      break;
    case "flowerOn":
      gfx.bounce(e.id); gfx.ring(x, y, "#ffe07a", 10, 44, 0.45, 4);
      gfx.burst(x, y, "#fff3b8", 9, 120, { life: 0.5, r: 2.4 });
      play1("flowerOn"); if (!quiet) buzz(12);
      break;
    case "flowerOff":
      gfx.bounce(e.id); gfx.ring(x, y, "#ffffff", 34, 12, 0.3, 2.5); play1("flowerOff"); if (!quiet) buzz(8);
      break;
    case "recruit":
      gfx.ring(x, y, "#fff3b8", 6, 30, 0.6, 2); gfx.ring(x, y, "#fff3b8", 6, 46, 0.9, 1.5);
      gfx.waggle(e.x, e.y);
      play1("recruit"); if (!quiet) fileNote("recruit");
      break;
    case "deliver": {
      const col = D.SPECIES[e.sp] ? D.SPECIES[e.sp].honey : "#ffd45e", i = cellOfHoney(st);
      gfx.drop(i, col); play1("deliver", e);
      if (!quiet && e.bonus > 0) {
        gfx.G.streakPop = 1;
        if (e.firstStreak) { fileNote("streak"); if (!store.tut.streak) { store.tut.streak = 1; streakHintT = 8; save(); } }
      }
      if (e.cell) {
        const p = Sim.cellXY(i);
        gfx.popCell(i); gfx.burst(gfx.sx(p.x), gfx.sy(p.y), "#fff3b8", 6, 70, { life: 0.5, kind: "star", r: 2.6 });
        play1("cell"); if (!quiet) fileNote("cell");
      }
      if (!quiet) { fileNote("deliver"); bump("mHoney"); }
      break;
    }
    case "grow": {
      const p = Sim.cellXY(e.cell);
      gfx.popCell(e.cell); gfx.burst(gfx.sx(p.x), gfx.sy(p.y), "#f3deb0", 5, 50, { life: 0.5, r: 2 });
      if (!quiet) fileNote("grow");
      break;
    }
    case "ring":
      gfx.ring(gfx.sx(0), gfx.sy(0), "#ffe07a", gfx.G.hiveR * gfx.G.cam.scale * 0.4, gfx.G.hiveR * gfx.G.cam.scale * 1.7, 0.9, 6);
      play1("ring"); gfx.ringWave(e.ring);
      if (!quiet) { gfx.punch(0.035); gfx.rays(hx, hy, "#ffe07a", hr * 2.6, 1); gfx.float(hx, hy - hr - 10, "A new ring of comb!", "#fff3b8", 18); fileNote("ring"); buzz([14, 40, 14]); }
      break;
    case "lay": {
      const p = Sim.cellXY(e.slot);
      gfx.popCell(e.slot); gfx.burst(gfx.sx(p.x), gfx.sy(p.y), "#ffffff", 7, 60, { life: 0.45, r: 2 });
      play1("lay");
      if (!quiet) { buzz(14); fileNote("lay"); layT = 0; if (!store.tut.queen) { store.tut.queen = 1; goalHintT = 7; save(); setTimeout(flash, 500); } }
      break;
    }
    case "hatch": {
      const p = Sim.cellXY(e.slot), hx = gfx.sx(p.x), hy = gfx.sy(p.y);
      gfx.popCell(e.slot);
      gfx.burst(hx, hy, "#ffe07a", 14, 150, { life: 0.7, kind: "star", r: 3 });
      gfx.ring(hx, hy, "#ffffff", 4, 34, 0.5, 3);
      for (let i = 0; i < e.n; i++) { const b = st.bees[st.bees.length - 1 - i]; if (b) gfx.born(b.id); }
      play1("hatch"); gfx.rays(hx, hy, "#fff3b8", 46, 0.6);
      if (!quiet) { gfx.punch(0.012); gfx.float(hx, hy - 16, e.n > 1 ? "Twins!" : "A new bee!", "#fff6d8", 17); buzz([10, 30, 20]); fileNote("hatch"); bump("mBees"); say("A bee hatched. " + plural(st.bees.length, "bee") + "."); }
      break;
    }
    case "noHoney":
      if (e.reroll) break;
      play1("no"); if (!quiet) { gfx.float(gfx.sx(0), gfx.sy(0) - 26, "An egg costs " + e.cost + " honey", "#ffd9c9", 15); gfx.G.shake = 0.35; }
      break;
    case "streakLost":
      /* said only when it was a streak worth the name, and not over and over:
         somebody working every flower at once breaks one every few seconds */
      if (quiet || e.n < 7 || performance.now() - lostAt < 5000) break;
      lostAt = performance.now();
      snd.play("streakLost"); gfx.G.streakPop = 0;
      gfx.float(gfx.sx(0), gfx.sy(0) - gfx.G.hiveR * gfx.G.cam.scale * 1.2 - 26, "Streak broken", "#ffd9c9", 15);
      break;
    case "dew":
      gfx.drop(cellOfHoney(st), "#d9e88a"); if (!quiet) bump("mHoney");
      break;
    case "wish":
      if (quiet) break;
      snd.play("wish"); buzz([14, 40, 14, 40, 30]); wishHintT = 0;
      /* gold comes down from where the wish was written */
      for (let i = 0; i < 5; i++) gfx.petals(W * (0.2 + 0.15 * i), play.y - 20, ["#ffe07a", "#fff3b8", "#ffc23a", "#ffffff"], 5);
      gfx.rays(hx, hy, "#ffe07a", hr * 2.6, 0.9); gfx.punch(0.02);
      say("The day's wish is granted. A gold lesson tonight.");
      break;
    case "flow":
      if (quiet || !e.on) break;
      snd.play("flow"); banner("The flow is on", "Every load is bigger while it lasts.", 2.6); fileNote("flow"); buzz([10, 30, 10, 30, 10]); gfx.flash("#ffd45e", 0.22); gfx.punch(0.02);
      break;
    case "raid":
      if (quiet) break;
      snd.play("raid"); banner("A raid", "She came back with her sisters.", 2.8); buzz([60, 50, 60]); gfx.flash("#ff3a20", 0.16); gfx.G.shake = 0.7;
      break;
    case "rob":
      gfx.burst(x, y, "#ffd45e", 6, 90, { life: 0.5, r: 2.6, g: 160 }); play1("rob");
      if (!quiet) { gfx.float(x, y - 18, "−" + Math.round(e.amt) + " honey", "#ffb3a0", 14); bump("mHoney"); }
      break;
    case "hornetGone":
      if (quiet || !e.back) break;
      snd.play("no"); banner("She got away", "Tomorrow she brings her sisters.", 3); fileNote("escaped");
      break;
    case "nurseryFull":
      play1("no"); if (!quiet) gfx.float(gfx.sx(0), gfx.sy(0) - 26, "The nursery is full", "#ffd9c9", 15);
      break;
    case "dry":
      gfx.burst(x, y, D.SPECIES[e.sp].look.c1, 10, 110, { life: 0.8, r: 3, g: 120 }); play1("dry");
      break;
    case "wilt":
      if (e.on || e.left > 0) play1("wilt");
      break;
    case "hornetWarn":
      play1(e.kind === "wasp" ? "waspWarn" : "hornetWarn");
      if (!quiet) { buzz([40, 60, 40]); say(e.kind === "wasp" ? "A wasp is coming for the honey." : "A hornet is coming."); }
      break;
    case "hornetIn": if (!quiet) fileNote(e.kind === "wasp" ? "wasp" : "hornetIn"); break;
    case "snatch":
      gfx.burst(x, y, "#ff7a5c", 10, 130, { life: 0.5 }); gfx.G.shake = 1; play1("snatch"); if (!quiet) gfx.flash("#ff3a20", 0.14);
      if (!quiet) { gfx.float(x, y - 20, "She took a bee", "#ffb3a0", 15); buzz(60); bump("mBees"); }
      break;
    case "ballCall":
      gfx.ring(x, y, "#fff3b8", 60, 14, 0.4, 4); play1("ballCall");
      if (!quiet && !e.auto) {
        buzz(16);
        const hh = st.hornets.find(function (q) { return q.id === e.id; }), key = hh && hh.kind === "wasp" ? "wasp" : "hornet";
        if (!store.tut[key]) { store.tut[key] = 1; save(); }
      }
      break;
    case "hornetDown":
      gfx.burst(x, y, "#ffb04a", 26, 220, { life: 0.9, kind: "star", r: 3.4 }); gfx.ring(x, y, "#ffffff", 8, 70, 0.6, 5);
      gfx.G.shake = 0.6; play1("hornetDown"); gfx.rays(x, y, "#ffb04a", 110, 0.8);
      /* the world holds its breath for a moment: it is the one fight in the game */
      if (!quiet) { gfx.punch(0.045); gfx.flash("#ffd27a", 0.16); slowT = 0.14; }
      if (!quiet) { gfx.float(x, y - 22, e.kind === "wasp" ? "Seen off!" : "Too hot for her!", "#fff3b8", 18); buzz([20, 40, 30]); fileNote("hornetDown"); }
      break;
    case "lost": break;
    case "rain": play1("rain"); if (!quiet) { fileNote("rain"); say("Rain is crossing the meadow."); } break;
    case "refresh":
      gfx.ring(x, y, "#bfe0ff", 8, 40, 0.7, 3); gfx.burst(x, y, "#e6f4ff", 8, 80, { life: 0.6, kind: "star" });
      play1("refresh"); if (!quiet) fileNote("refresh");
      break;
    case "idle": if (!quiet) fileNote("idle"); break;
    case "goalBees":
      if (!quiet) { snd.play("goal"); banner("Enough bees", "The cluster will hold its heat."); flash(); gfx.rays(hx, hy, "#b6f08a", hr * 3, 1.1); gfx.punch(0.03); }
      break;
    case "goalHoney":
      if (!quiet) { snd.play("goal"); banner("Enough honey", "Anything more is yours to keep."); flash(); buzz([20, 50, 20, 50, 40]); gfx.rays(hx, hy, "#ffe07a", hr * 3.4, 1.2); gfx.punch(0.04); gfx.flash("#ffe07a", 0.18); gfx.petals(hx, hy - hr, ["#ffe07a", "#fff3b8", "#ffc23a"], 22); }
      break;
    case "dusk":
      play1("dusk"); if (!quiet) { fileNote("dusk"); say("Dusk. The bees are coming home."); }
      break;
    case "night": if (!quiet) pendingSheet = { t: 1.1, open: function () { openNight(e); } }; break;
    case "dawn":
      if (quiet) break;
      snd.setSeason(e.season); snd.play("dawn");
      store.run = Sim.serialize(st);
      if (e.day === 4) { store.rewind = store.run; store.rewindYear = st.year; }
      save();
      if (store.tut.flower || e.year > 1 || e.day > 0) banner(cap(e.season), "Year " + e.year + " · day " + (e.day + 1) + " of " + C.SEASONS.length, 2.4);
      if (e.wish && !store.tut.wish) wishHintT = 9;
      say(e.season + ", day " + (e.day + 1) + ".");
      break;
    case "learned": if (!quiet && e.gold) { snd.play("gold"); gfx.rays(hx, hy, "#ffe07a", hr * 2.4, 0.9); } break;
    case "winter":
      if (quiet) break;
      snd.setSeason("winter"); banner("Winter", "Hold together."); fileNote("winter");
      say("Winter. The cluster needs " + e.need + " honey and has " + Math.floor(e.honey) + ".");
      break;
    case "gustComing": break;
    case "gust": gfx.G.gust = 1; play1("gust"); if (!quiet) { buzz(30); gfx.G.shake = 0.35; } break;
    case "huddleHit":
      gfx.G.warm = 1; gfx.G.squeeze = 1; snd.play("huddle"); gfx.punch(0.03); gfx.rays(hx, hy, "#ffd27a", hr * 2.4, 0.8);
      gfx.ring(gfx.sx(0), gfx.sy(0), "#ffd27a", gfx.G.hiveR * gfx.G.cam.scale * 1.3, gfx.G.hiveR * gfx.G.cam.scale * 0.5, 0.5, 6);
      gfx.float(gfx.sx(0), gfx.sy(0) - gfx.G.hiveR * gfx.G.cam.scale - 14, "Warm! Saved " + Math.round(e.save) + " honey", "#fff3b8", 18);
      buzz([18, 30, 18]); fileNote("huddle"); store.tut.gust = 1;
      break;
    case "huddleMiss":
      snd.play("huddleMiss"); gfx.float(gfx.sx(0), gfx.sy(0) - gfx.G.hiveR * gfx.G.cam.scale - 14, "Brr", "#d9ecff", 17);
      break;
    case "shiver": gfx.G.squeeze = 0.45; snd.play("shiver"); break;
    case "jar":
      snd.play("jar"); gfx.float(gfx.sx(0), gfx.sy(0) - gfx.G.hiveR * gfx.G.cam.scale - 14, "The comb is full: a jar!", "#fff3b8", 17);
      break;
    case "dead":
      snd.play("dead"); store.run = null; save();
      pendingSheet = { t: 2.4, open: function () { openLost(e); } };
      break;
    case "yearEnd":
      snd.setSeason("spring"); snd.play("spring"); banner("Spring", "The hive lived.", 2.6); fileNote("thaw");
      gfx.flash("#ffffff", 0.3); gfx.rays(hx, hy, "#fff3b8", hr * 3.4, 1.4);
      for (let i = 0; i < 6; i++) gfx.petals(W * (0.1 + 0.16 * i), -10, ["#ffd6e6", "#ffffff", "#ffc4dd", "#fff3b8"], 6);
      pendingSheet = { t: 3, open: function () { openYearEnd(e); } };
      break;
    case "newYear": break;
  }
}
function bump(id) {
  const el = $(id), now = performance.now();
  if (now - (el._b || 0) < 140) return;
  el._b = now; el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
}
function flash() { const g = $("goal"); g.classList.add("flash"); setTimeout(function () { g.classList.remove("flash"); }, 1800); }

/* ---------- the strip along the top ---------- */
function setText(el, key, v) { if (shown[key] !== v) { shown[key] = v; el.textContent = v; } }
function hud() {
  if (!s) return;
  const g = Sim.goals(s), bees = s.bees.length, honey = Math.floor(s.honey);
  const mB = $("mBees"), mH = $("mHoney");
  setText(mB.querySelector("b"), "bees", String(bees)); setText(mB.querySelector("i"), "beesOf", "/" + g.bees);
  honeyShown += (honey - honeyShown) * 0.22;
  if (Math.abs(honey - honeyShown) < 0.6) honeyShown = honey;
  setText(mH.querySelector("b"), "honey", String(Math.round(honeyShown))); setText(mH.querySelector("i"), "honeyOf", "/" + (s.phase === "winter" && s.w ? Math.ceil(s.w.left) : g.need));
  const fb = Math.min(1, bees / g.bees), fh = Math.min(1, s.honey / Math.max(1, g.need));
  if (shown.fb !== fb) { shown.fb = fb; mB.querySelector(".bar span").style.width = (fb * 100) + "%"; mB.classList.toggle("done", fb >= 1); }
  if (shown.fh !== fh) { shown.fh = fh; mH.querySelector(".bar span").style.width = (fh * 100) + "%"; mH.classList.toggle("done", fh >= 1); }
  const winter = s.phase === "winter" || s.phase === "dead", nightNow = s.phase === "night" || s.phase === "dusk";
  const season = winter ? "Winter" : s.phase === "thaw" ? "Spring" : C.SEASONS[s.day].charAt(0).toUpperCase() + C.SEASONS[s.day].slice(1);
  setText($("clockSeason"), "season", season);
  const u = winter && s.w ? s.w.t / C.WINTER : s.phase === "day" ? s.clock / Sim.dayLen(s) : s.phase === "thaw" ? 0 : 1;
  const off = Math.round(100 - 100 * Math.max(0, Math.min(1, u)));
  if (shown.arc !== off) { shown.arc = off; $("clockArc").style.strokeDashoffset = off; }
  const cls = winter ? "chip winter" : nightNow ? "chip night" : "chip";
  if (shown.clockCls !== cls) { shown.clockCls = cls; $("clock").className = cls; }
  /* the day's wish: one line, and how far along it is */
  const w = (s.phase === "day" || s.phase === "dusk") ? s.wish : null, got = w ? Math.min(w.n, Sim.wishGot(s)) : 0;
  const failed = !!w && w.kind === "safe" && !w.done && s.today.lost > 0;
  const wKey = w ? w.kind + "|" + w.n + "|" + w.done + "|" + got + "|" + failed : "";
  if (shown.wish !== wKey) {
    const el = $("wish"), was = shown.wish;
    shown.wish = wKey;
    if (!w) el.classList.add("off");
    else {
      const def = D.WISHES[w.kind];
      $("wishIc").setAttribute("href", "#i-" + (w.done ? "star" : def.icon));
      $("wishTx").textContent = w.done ? "Granted: a gold lesson tonight" : failed ? "A bee was lost today" : def.text.replace("{n}", w.n);
      $("wishN").textContent = (w.done || failed || w.kind === "safe") ? "" : got + "/" + w.n;
      el.querySelector(".bar span").style.width = (w.kind === "safe" ? 0 : 100 * got / w.n) + "%";
      el.classList.toggle("done", w.done); el.classList.toggle("fail", failed); el.classList.remove("off");
      void was;
    }
  }
  const pipKey = s.day + "|" + s.phase;
  if (shown.pips !== pipKey) {
    shown.pips = pipKey;
    let h = "";
    for (let i = 0; i < C.SEASONS.length; i++) h += '<i class="' + (winter || i < s.day ? "done" : i === s.day ? "now" : "") + '"></i>';
    $("clockPips").innerHTML = h;
  }
}

/* ---------- the hand that points, and the four words under the strip ---------- */
function hints(dt) {
  const hand = $("hand"), hint = $("hint");
  let text = "", at = null;
  layT += dt; goalHintT = Math.max(0, goalHintT - dt); streakHintT = Math.max(0, streakHintT - dt); enterT += dt;
  /* nothing points at anything until the front door has finished opening */
  if (mode === "play" && !paused && s && enterT > 0.9) {
    const g = Sim.goals(s), cost = Sim.eggCost(s);
    const canLay = (s.phase === "day") && s.honey >= cost && s.brood.length < C.NURSERY;
    const under = s.bees.length + s.brood.length < g.bees;
    gfx.G.queenPulse = canLay ? (under ? 1 : 0.3) : 0;
    gfx.G.egg = { show: s.phase === "day" || s.phase === "dusk", cost: cost, can: canLay };
    if (s.phase === "winter" && s.w) {
      for (const gu of s.w.gusts) if (gu.hit === null && s.w.t > gu.t - 1.1) { if (!store.tut.gust) text = "Tap when the wind lands"; break; }
    } else if (s.phase === "day") {
      const h = s.hornets.find(function (q) { return (q.st === "in" || q.st === "hunt") && !q.called; });
      const firstFlower = !s.started && s.flowers[0];
      if (h && h.kind === "wasp" && (!store.tut.wasp || h.took > 0)) { at = h; text = "Tap the wasp! She is after the honey"; }
      else if (h && h.kind !== "wasp" && (!store.tut.hornet || h.took > 0)) { at = h; text = "Tap the hornet!"; }
      else if (firstFlower && !store.tut.flower) { at = firstFlower; text = "Tap the flower"; }
      else if (firstFlower) { at = firstFlower; }
      else if (canLay && under && !store.tut.queen) { at = { x: 0, y: 0 }; text = "Tap the hive for a new bee"; }
      else if (!store.tut.flower && flowerTaps < 4) {
        const f = s.flowers.find(function (q) { return !q.on && q.st === "open"; });
        if (f) { at = f; text = "Tap flowers to send bees"; }
      } else if (goalHintT > 0) text = "Winter needs bees and honey";
      else if (streakHintT > 0) text = "One kind of flower in a row: bigger loads";
      else if (wishHintT > 0 && s.started && s.wish && !s.wish.done) {
        text = "The hive has a wish. Grant it for gold";
        wishHintT -= dt; if (wishHintT <= 0) { store.tut.wish = 1; save(); }
      }
      else if (canLay && under && layT > 16 && s.year === 1 && s.day < 4) { at = { x: 0, y: 0 }; }
      else if (s.year === 1 && s.started) {
        /* two things a first-year player cannot see for themselves yet: bees
           sitting at home with a flower nobody has tapped, and so many
           flowers tapped that none of them gets worked properly */
        const c = Sim.counts(s);
        let seats = 0, onN = 0;
        for (const f of s.flowers) if (f.on && f.st === "open") { seats += Math.min(f.seats, f.n); onN++; }
        const free = s.flowers.find(function (q) { return !q.on && q.st === "open" && !q.wet; });
        idleT = (s.idle >= 3 && free) ? idleT + dt : 0;
        thinT = (onN >= 3 && seats > s.bees.length * 2.2) ? thinT + dt : 0;
        if (idleT > 4 && s.day < 3) at = free;
        else if (thinT > 5 && !store.tut.thin) { text = "More flowers than bees? Tap one to drop it"; if (thinT > 11) { store.tut.thin = 1; save(); } }
        void c;
      }
    }
  } else { gfx.G.queenPulse = 0; if (gfx.G.egg) gfx.G.egg.show = false; }
  if (at) {
    hand.style.transform = "translate(" + gfx.sx(at.x).toFixed(1) + "px," + gfx.sy(at.y).toFixed(1) + "px)";
    hand.classList.remove("off");
  } else hand.classList.add("off");
  if (text) { if (shown.hint !== text) { shown.hint = text; hint.textContent = text; } hint.classList.remove("off"); }
  else hint.classList.add("off");
}

/* ---------- taps ---------- */
function targets() {
  const out = [{ kind: "hive", x: 0, y: 0, r: Sim.hiveR(s) }];
  for (const h of s.hornets) if (h.st !== "dead" && h.st !== "flee") out.push({ kind: "hornet", id: h.id, x: h.x, y: h.y, r: 0.06, wasp: h.kind === "wasp" });
  const fl = s.flowers.filter(function (f) { return f.st !== "wilt"; }).sort(function (a, b) { return Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x); });
  for (const f of fl) out.push({ kind: "flower", id: f.id, x: f.x, y: f.y, r: gfx.flowerRadius(f), f: f });
  return out;
}
let lastFlower = 0, lastFlowerT = 0;
function act(t) {
  if (t.kind === "hive") { Sim.tapQueen(s); return; }
  if (t.kind === "hornet") { Sim.tapHornet(s, t.id); return; }
  if (t.kind === "flower") {
    /* a flower is a switch, and an excited finger taps twice: the second of
       two quick taps on the same flower is the same tap */
    const now = performance.now();
    if (t.id === lastFlower && now - lastFlowerT < 420) return;
    lastFlower = t.id; lastFlowerT = now;
    if (Sim.tapFlower(s, t.id)) { flowerTaps++; if (flowerTaps >= 4 && !store.tut.flower) { store.tut.flower = 1; save(); } }
    else {
      /* closed for the night: it still answers */
      gfx.ring(gfx.sx(t.x), gfx.sy(t.y), "rgba(255,255,255,.7)", 6, 22, 0.35, 2); snd.play("miss");
    }
  }
}
function tapAt(px, py) {
  snd.boot();
  if (mode !== "play" || paused || !s) return;
  focusIx = -1; gfx.G.focus = null;
  if (s.phase === "winter") { Sim.huddle(s); return; }
  if (s.phase !== "day" && s.phase !== "dusk") return;
  const best = under(px, py);
  if (best) act(best);
  else { gfx.ring(px, py, "rgba(255,255,255,.8)", 4, 24, 0.4, 2); snd.play("tap"); }
}
/* what a tap at this point would land on, if anything */
function under(px, py) {
  const sc = gfx.G.cam.scale, wx = (px - gfx.G.cam.cx) / sc, wy = (py - gfx.G.cam.cy) / sc, finger = 30 / sc;
  /* the thing that is hunting your bees gets first claim on a tap */
  let best = null, bd = 1e9;
  for (const t of targets()) {
    const d = Math.hypot(t.x - wx, t.y - wy);
    const reach = t.kind === "hive" ? t.r * 1.12 : Math.max(t.r + 0.02, finger) * (t.kind === "hornet" ? 1.5 : 1);
    if (d > reach) continue;
    const score = d / reach - (t.kind === "hornet" ? 2 : 0);
    if (score < bd) { bd = score; best = t; }
  }
  return best;
}
canvas.addEventListener("pointerdown", function (e) { e.preventDefault(); canvas.focus({ preventScroll: true }); gfx.G.hover = null; tapAt(e.clientX, e.clientY); });
/* a mouse can say what it is about to do before it does it: whatever is
   under it lifts a little and the pointer becomes a hand. A finger cannot
   hover, so none of this is for touch. */
let hoverAt = null;
canvas.addEventListener("pointermove", function (e) { hoverAt = e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : null; });
canvas.addEventListener("pointerleave", function () { hoverAt = null; });
function hover() {
  const can = hoverAt && mode === "play" && !paused && s && (s.phase === "day" || s.phase === "dusk");
  const t = can ? under(hoverAt.x, hoverAt.y) : null;
  gfx.G.hover = t;
  const cur = t || (hoverAt && mode === "play" && !paused && s && s.phase === "winter") ? "pointer" : "";
  if (canvas.style.cursor !== cur) canvas.style.cursor = cur;
}
canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

document.addEventListener("pointerdown", function (e) {
  const b = e.target.closest && e.target.closest("button");
  if (!b || b.disabled) return;
  snd.boot(); snd.play("press"); buzz(6);
  /* a ring of light from where it was pressed */
  const r = b.getBoundingClientRect();
  b.style.setProperty("--px", (e.clientX - r.left) + "px"); b.style.setProperty("--py", (e.clientY - r.top) + "px");
  b.classList.remove("rip"); void b.offsetWidth; b.classList.add("rip");
});

/* a keyboard is a finger too */
function describe(t) {
  if (t.kind === "hive") return "The hive. " + plural(s.bees.length, "bee") + ", " + Math.floor(s.honey) + " honey. An egg costs " + Sim.eggCost(s) + ".";
  if (t.kind === "hornet") return t.wasp ? "A wasp, after the honey." : "A hornet.";
  const f = t.f;
  return D.SPECIES[f.sp].name + ", " + (f.on ? "being worked" : "not worked") + ", " + plural(f.n, "visit") + " left.";
}
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") { if (!$("menu").classList.contains("hide")) closeMenu(); else if (mode === "play" && !paused) openMenu("how"); return; }
  if (mode !== "play" || paused || !s || document.activeElement !== canvas) return;
  if (s.phase === "winter") { if (e.key === " " || e.key === "Enter") { e.preventDefault(); snd.boot(); Sim.huddle(s); } return; }
  if (s.phase !== "day") return;
  const list = targets(), step = (e.key === "ArrowRight" || e.key === "ArrowDown" || (e.key === "Tab" && !e.shiftKey)) ? 1
    : (e.key === "ArrowLeft" || e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey)) ? -1 : 0;
  if (step) {
    if (e.key === "Tab" && ((step > 0 && focusIx >= list.length - 1) || (step < 0 && focusIx <= 0))) { focusIx = -1; gfx.G.focus = null; return; }
    e.preventDefault();
    focusIx = (focusIx + step + list.length) % list.length;
    say(describe(list[focusIx]));
  } else if (e.key === " " || e.key === "Enter") {
    e.preventDefault(); snd.boot();
    if (focusIx >= 0 && list[focusIx]) act(list[focusIx]);
  } else if (e.key === "q" || e.key === "Q") { snd.boot(); Sim.tapQueen(s); }
});
function keepFocus() {
  if (focusIx < 0 || !s || mode !== "play") { gfx.G.focus = null; return; }
  const list = targets();
  if (focusIx >= list.length) focusIx = list.length - 1;
  gfx.G.focus = list[focusIx];
}

/* ---------- sheets ---------- */
function openSheet(id) { paused = true; snd.play("sheet"); $(id).classList.remove("hide"); const b = $(id).querySelector(".big.primary, .card"); if (b) setTimeout(function () { b.focus({ preventScroll: true }); }, 60); }
function closeSheet(id) { $(id).classList.add("hide"); paused = false; last = 0; }

function chip(ic, text, cls) { return '<span class="' + (cls || "") + '">' + icon(ic) + text + "</span>"; }
let nightPick = null, nightEvent = null;
function buildCards(offers) {
  const box = $("nightCards"), go = $("nightGo");
  box.innerHTML = ""; nightPick = null;
  go.disabled = true; go.textContent = "Choose one";
  box.setAttribute("role", "radiogroup");
  /* the gold one first: on a small phone the fourth card is under the fold,
     and the thing you earned should not be the thing you have to scroll for */
  const order = offers.filter(function (k) { return D.CARDS[k].gold; }).concat(offers.filter(function (k) { return !D.CARDS[k].gold; }));
  for (const id of order) {
    const c = D.CARDS[id], lvl = Sim.lv(s, id), b = document.createElement("button");
    b.className = "card" + (c.gold ? " gold" : ""); b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false");
    let pips = "";
    if (c.max > 1) for (let i = 0; i < c.max; i++) pips += '<i class="' + (i <= lvl ? "on" : "") + '"></i>';
    b.innerHTML = '<span class="art">' + icon(c.icon) + "</span><b>" + c.name + '</b><span class="fx">' + c.text + '</span><span class="lv">' + pips + '</span><span class="fact">' + c.fact + "</span>";
    b.addEventListener("click", function () {
      if (nightPick === id) { go.click(); return; }
      nightPick = id; snd.boot(); snd.play("card"); buzz(8);
      for (const o of box.children) o.setAttribute("aria-checked", o === b ? "true" : "false");
      go.disabled = false; go.textContent = "Learn " + c.name.toLowerCase();
    });
    box.appendChild(b);
  }
}
function syncAgain() {
  const again = $("nightAgain"), e = nightEvent;
  /* three others, for honey. Not on the very first night: one new thing at a time */
  const can = e && s.offers && s.offers.length && !(s.year === 1 && s.day === 0);
  again.classList.toggle("hide", !can);
  if (!can) return;
  const cost = Sim.rerollCost(s);
  again.innerHTML = icon("honey") + "Three others · " + cost + " honey";
  again.disabled = s.honey < cost;
}
function openNight(e) {
  nightEvent = e;
  $("nightTitle").textContent = e.last ? "The last night of autumn" : "Night";
  let t = chip("honey", "+" + Math.round(e.today.honey));
  if (e.today.hatched) t += chip("bee", "+" + e.today.hatched);
  if (e.today.lost) t += chip("bee", "−" + e.today.lost, "bad");
  if (e.today.robbed) t += chip("honey", "−" + Math.round(e.today.robbed) + " robbed", "bad");
  /* where the hive stands against winter, every night, in one chip */
  const gl = Sim.goals(s);
  t += chip("snow", Math.floor(s.honey) + " of " + gl.need, "ice");
  /* the one comparison worth making is with yourself */
  if (e.today.honey > (s.bestDay || 0) && s.bestDay) t += '<span class="star">Best day yet</span>';
  s.bestDay = Math.max(s.bestDay || 0, e.today.honey);
  $("nightTally").innerHTML = t;
  const go = $("nightGo"), granted = !!(e.wish && e.wish.done) && e.offers.some(function (k) { return D.CARDS[k].gold; });
  if (!e.offers.length) {
    $("nightCards").innerHTML = "";
    $("nightLead").textContent = "The hive knows all it can learn this year.";
    go.disabled = false; go.textContent = e.last ? "Into winter" : "Sleep";
  } else {
    const shortBy = Math.ceil(gl.need - s.honey);
    const one = granted ? "The wish was granted, so one of these is gold. Choose one." : "The hive learns one thing. Choose.";
    $("nightLead").textContent = !e.last ? one
      : shortBy > 0 ? "Winter comes in the morning, and the comb is " + shortBy + " honey short. Hold tight when the wind comes. One last thing to learn."
      : "Winter comes in the morning, and the hive is ready. One last thing to learn.";
    buildCards(e.offers);
  }
  syncAgain();
  /* what the morning brings, so the choice can answer it */
  const nx = $("nightNext"), n = e.next;
  nx.classList.toggle("hide", !n);
  if (n) {
    let f = '<span class="lbl">Tomorrow</span>';
    const sn = C.SEASONS[n.day];
    if (sn !== e.season) f += "<span>" + cap(sn) + " begins</span>";
    if (n.raid >= 0) f += chip("hornet", "A raid of " + n.raidN, "warn");
    if (n.hornets.length) f += chip("hornet", n.hornets.length === 1 ? "A hornet" : n.hornets.length + " hornets");
    if (n.wasps.length) f += chip("hornet", n.wasps.length === 1 ? "A wasp" : n.wasps.length + " wasps");
    if (n.clouds.length) f += chip("rain", "Rain");
    if (n.flow >= 0) f += chip("drop", "The flow");
    if (!n.hornets.length && !n.wasps.length && !n.clouds.length && n.flow < 0 && n.raid < 0) f += "<span>A quiet day</span>";
    nx.innerHTML = f;
  }
  const nn = $("nightNotes");
  nn.classList.toggle("hide", !freshNotes.length);
  nn.innerHTML = icon("book") + plural(freshNotes.length, "new field note");
  noteQueue.length = 0;
  openSheet("night");
}
$("nightNotes").addEventListener("click", function () { openMenu("notes"); });
$("nightAgain").addEventListener("click", function () {
  snd.boot();
  if (!Sim.reroll(s)) return;
  s.events.length = 0;
  snd.play("reroll"); buzz(10); shown.honey = null;
  buildCards(s.offers); syncAgain(); hud();
});
$("nightGo").addEventListener("click", function () {
  snd.boot(); snd.play("learn"); buzz([12, 30, 12]);
  closeSheet("night");
  freshNotes.length = 0;
  Sim.pickCard(s, nightPick);
});

let keepSel = [], yearLot = null;
$("yeLabel").addEventListener("click", function () { if (yearLot) openLabel(yearLot); });
function openYearEnd(e) {
  const named = e.label.share >= 0.4 && !!D.SPECIES[e.label.sp];
  const col = named ? D.SPECIES[e.label.sp].honey : "#f0b93a";
  /* three stars: one for spring, two more for what the hive could spare */
  let st = "";
  for (let i = 0; i < 3; i++) st += '<svg viewBox="0 0 24 24"' + (i < e.stars ? ' class="on" style="animation-delay:' + (0.25 + i * 0.28) + 's"' : "") + ">" + STAR + "</svg>";
  $("yeStars").innerHTML = st;
  for (let i = 0; i < e.stars; i++) setTimeout(function () { snd.play("star", i); buzz(12); }, 250 + i * 280);
  $("yeNext").textContent = e.stars >= 3 ? "Three stars. Nothing more a year can give." : e.stars === 2 ? "A third star at " + plural(e.t3, "jar") + "." : "A second star at " + plural(e.t2, "jar") + ", a third at " + e.t3 + ".";
  /* A year is banked once. Leaving on this sheet and coming back replays the
     last day of autumn, and that must not pay its stars and jars twice. */
  const bank = store.banked || {}, fresh = !(bank.run === s.rs0 && bank.year >= e.year);
  store.banked = { run: s.rs0, year: Math.max(e.year, bank.run === s.rs0 ? bank.year : 0) };
  /* what the stars have earned, across every hive */
  const before = store.stars, after = before + (fresh ? e.stars : 0), news = [];
  const r0 = rankOf(before), r1 = rankOf(after);
  if (r1.name !== r0.name) news.push("You are a " + r1.name.toLowerCase() + " now.");
  let came = "";
  for (const k of queensOpen(after)) if (queensOpen(before).indexOf(k) < 0) { news.push(D.QUEENS[k].name + " will lead your next hive, if you ask her."); came = k; }
  if (e.jars > store.best.yearJars && store.best.yearJars > 0) news.push("Most honey you have ever had to spare in one year.");
  store.stars = after; store.best.yearJars = Math.max(store.best.yearJars, e.jars);
  const nq = nextQueen(after);
  if (!news.length && nq && nq.more <= 6) news.push(plural(nq.more, "more star") + " and " + nq.name + " comes.");
  $("yeNews").classList.toggle("hide", !news.length);
  $("yeNews").textContent = news.join(" ");
  /* a queen who has just come is shown, not only named */
  if (came && pic("queen", came, 44)) {
    const im = document.createElement("img"); im.alt = ""; im.src = pic("queen", came, 44); im.className = "face";
    im.style.setProperty("--mark", D.QUEENS[came].look.mark);
    $("yeNews").insertBefore(im, $("yeNews").firstChild); $("yeNews").classList.add("queen");
  } else $("yeNews").classList.remove("queen");
  let h = "";
  for (let i = 0; i < Math.min(10, e.jars); i++) h += '<span class="jar' + (e.label.pure ? " pure" : "") + '" style="animation-delay:' + (1.05 + i * 0.09) + 's">' + jarSvg(col) + "</span>";
  if (e.jars > 10) h += '<span class="more">+' + (e.jars - 10) + "</span>";
  $("yeJars").innerHTML = h;
  /* each jar lands with its own clink */
  for (let i = 0; i < Math.min(10, e.jars); i++) setTimeout(function () { snd.play("jar"); buzz(8); }, 1100 + i * 90);
  $("yeOver").textContent = "Spring · year " + (e.year + 1);
  $("yeTitle").textContent = e.thin ? "The hive came through, thin." : "The hive lived.";
  const kind = (e.label.pure ? "pure " : "") + e.label.name.toLowerCase();
  $("yeLine").textContent = (e.jars ? plural(e.jars, "jar") + " of " + kind + " to spare. " : "No honey to spare, but every bee you need. ") +
    plural(e.bees, "bee") + " came through, and held together through " + e.huddles + " of " + e.gusts + " winds.";
  if (e.jars && fresh) {
    store.cellar.push({ y: e.year, sp: named ? e.label.sp : "", w: named ? undefined : e.label.sp, name: e.label.name, pure: e.label.pure, n: e.jars, st: e.stars, q: s.queen });
    fileNote("jar"); if (e.label.pure) fileNote("pure");
  }
  store.best.years = Math.max(store.best.years, e.year);
  store.best.jars = Math.max(store.best.jars, s.stats.jars);
  save();
  /* honey to spare has a label, and this is where it is first seen */
  yearLot = e.jars ? { y: e.year, sp: named ? e.label.sp : "", w: e.label.sp, name: e.label.name, pure: e.label.pure, n: e.jars, st: e.stars, q: s.queen } : null;
  $("yeLabel").classList.toggle("hide", !yearLot);
  const owned = Object.keys(s.cards), keep = Sim.keepCount(s), box = $("yeKeeps"), go = $("yeGo");
  keepSel = owned.length <= keep ? owned.slice() : [];
  $("yeKeep").classList.toggle("hide", owned.length <= keep);
  box.innerHTML = "";
  const sync = function () {
    const needN = Math.min(keep, owned.length);
    go.disabled = keepSel.length !== needN;
    go.textContent = go.disabled ? "Choose " + (needN - keepSel.length) + " more" : "Year " + (e.year + 1);
  };
  if (owned.length > keep) {
    $("yeKeepLead").textContent = "The bees who learned all this are gone. The hive remembers " + (["", "one", "two", "three", "four"][keep] || keep) + " things. Choose them.";
    for (const id of owned) {
      const c = D.CARDS[id], b = document.createElement("button");
      b.className = "keep"; b.setAttribute("aria-pressed", "false");
      b.innerHTML = icon(c.gold ? "star" : c.icon) + c.name + (s.cards[id] > 1 ? " ×" + s.cards[id] : "");
      b.addEventListener("click", function () {
        const at = keepSel.indexOf(id);
        if (at >= 0) keepSel.splice(at, 1); else if (keepSel.length < keep) keepSel.push(id); else return;
        b.setAttribute("aria-pressed", at >= 0 ? "false" : "true"); snd.play("card"); sync();
      });
      box.appendChild(b);
    }
  }
  sync();
  openSheet("yearEnd");
}
$("yeGo").addEventListener("click", function () {
  closeSheet("yearEnd");
  Sim.nextYear(s, keepSel);
  flowerTaps = 9;
  const y = Sim.yearRow(s), g = Sim.goals(s);
  $("ysOver").textContent = "Year " + s.year;
  $("ysTitle").textContent = y.name;
  $("ysBlurb").textContent = y.blurb;
  $("ysGoals").innerHTML = chip("snow", "Winter needs", "ice") + chip("bee", g.bees) + chip("honey", g.honey);
  openSheet("yearStart");
});
$("ysGo").addEventListener("click", function () { snd.boot(); closeSheet("yearStart"); });

function openLost(e) {
  const g = Sim.goals(s);
  $("lostWhy").textContent = e.cause === "cluster"
    ? "There was honey, but the cluster was too small to keep itself warm on it."
    : "Winter needed " + e.short + " more honey than the comb held.";
  $("lostTip").textContent = s.bees.length < g.bees
    ? "Tap the hive more in spring. A bee raised early pays for herself many times by autumn."
    : "Summer is when the flowers are richest. Keep every bee busy then, and stop raising bees by autumn.";
  $("lostStats").textContent = e.year > 1 ? "It lived through " + plural(e.year - 1, "winter") + ", filled " + plural(s.stats.jars, "jar") + " and earned " + plural(s.stats.stars, "star") + ". The stars are yours to keep." + (nextQueen(store.stars) ? " " + plural(nextQueen(store.stars).more, "more") + " and " + nextQueen(store.stars).name + " comes." : "") : "A first winter is the hardest one.";
  const can = !!store.rewind && store.rewindYear === s.year && store.rewindUsed !== s.year + ":" + s.rs0;
  $("lostRewind").classList.toggle("hide", !can);
  $("lostNew").classList.toggle("primary", !can);
  openSheet("lost");
}
$("lostRewind").addEventListener("click", function () {
  const back = Sim.deserialize(store.rewind);
  if (!back) return;
  s = back; s.started = false; store.rewindUsed = s.year + ":" + s.rs0; store.rewind = null; store.run = Sim.serialize(s); save();
  closeSheet("lost"); snd.setSeason("autumn"); fit();
  banner("Autumn, again", "Two days to make it right.");
});
$("lostNew").addEventListener("click", function () { closeSheet("lost"); startNew(); });

/* the menu: the same sheet is the pause screen, the rules, the notes and the cellar */
function showTab(name) {
  for (const b of $("menuTabs").children) b.classList.toggle("on", b.dataset.tab === name);
  for (const t of ["how", "notes", "cellar", "set"]) $("tab-" + t).classList.toggle("hide", t !== name);
  if (name === "notes") {
    const have = D.NOTES.filter(function (n) { return store.notes[n.id]; }).length;
    $("notesLead").innerHTML = "<b>" + have + "</b> of " + D.NOTES.length + ' found. Each is filed the first time you see it happen.<span class="prog"><i style="width:' + Math.round(100 * have / D.NOTES.length) + '%"></i></span>';
    /* the ones found since last night come first, so night is when they are read */
    const order = D.NOTES.slice().sort(function (a, b) { return (freshNotes.indexOf(b.id) >= 0) - (freshNotes.indexOf(a.id) >= 0); });
    $("notesList").innerHTML = order.map(function (n) {
      if (!store.notes[n.id]) return '<div class="fn locked"><span class="em">?</span><span class="tx"><b>Not seen yet</b>Something the hive has still to do.</span></div>';
      /* a flower's note is illustrated with the flower; the rest with what they are about */
      const src = n.species ? pic("flower", n.species, 44) : "";
      const em = src ? '<span class="em pic"><img alt="" src="' + src + '"></span>' : '<span class="em">' + icon(NOTE_ICON[n.on] || "book") + "</span>";
      return '<div class="fn">' + em + '<span class="tx"><b>' + n.title + (freshNotes.indexOf(n.id) >= 0 ? '<span class="new">new</span>' : "") + "</b>" + n.text + "</span></div>";
    }).join("");
    freshNotes.length = 0;
  } else if (name === "cellar") {
    const total = store.cellar.reduce(function (a, c) { return a + c.n; }, 0);
    $("cellarLead").textContent = total ? plural(total, "jar") + ", from every hive you have kept. Honey a hive has to spare in spring is jarred and kept here." : "Empty for now. Honey a hive has to spare in spring is jarred and kept here.";
    /* a shelf to a harvest, newest on top, and every jar on it stood where it can be counted */
    $("cellarShelf").innerHTML = store.cellar.slice().reverse().map(function (c, at) {
      const col = c.sp && D.SPECIES[c.sp] ? D.SPECIES[c.sp].honey : "#f0b93a", show = Math.min(c.n, 7);
      let jars = "";
      for (let i = 0; i < show; i++) jars += '<span class="jar' + (c.pure ? " pure" : "") + '" style="--h:' + col + '66; animation-delay:' + (0.12 + at * 0.07 + i * 0.035) + 's">' + jarSvg(col) + "</span>";
      if (c.n > show) jars += '<span class="more">+' + (c.n - show) + "</span>";
      const ix = store.cellar.length - 1 - at;
      return '<div class="lot' + (c.pure ? " pure" : "") + '"><div class="row">' + jars + '</div><div class="plank"></div><div class="tag"><span><b>' + cap((c.pure ? "pure " : "") + c.name.toLowerCase()) + "</b>" + plural(c.n, "jar") + " · year " + c.y + '</span><button class="pill mini" data-lot="' + ix + '" aria-label="See the label for this honey">' + icon("jar") + "Label</button></div></div>";
    }).join("");
  }
}
$("cellarShelf").addEventListener("click", function (e) {
  const b = e.target.closest && e.target.closest("[data-lot]");
  if (b && store.cellar[+b.dataset.lot]) openLabel(store.cellar[+b.dataset.lot]);
});
function syncSets() {
  $("sSound").setAttribute("aria-pressed", String(store.set.sound)); $("sMusic").setAttribute("aria-pressed", String(store.set.music));
  $("sHaptic").setAttribute("aria-pressed", String(store.set.haptic)); $("sCalm").setAttribute("aria-pressed", String(store.set.calm));
  $("sGentle").setAttribute("aria-pressed", String(store.set.gentle)); $("tGentle").setAttribute("aria-pressed", String(store.set.gentle));
}
function openMenu(tab) {
  $("menuTitle").textContent = mode === "title" ? "Hive Mind" : "Paused";
  $("menuResume").textContent = mode === "title" ? "Close" : "Back to the hive";
  $("sNew").classList.toggle("hide", mode === "title");
  $("sNew").textContent = "Start a new hive";
  showTab(tab || "how"); syncSets(); openSheet("menu");
}
function closeMenu() {
  closeSheet("menu");
  /* the menu can be opened over night's sheet; the world stays stopped under that */
  for (const id of ["night", "yearEnd", "yearStart", "lost", "queens"]) if (!$(id).classList.contains("hide")) paused = true;
}
$("btnMenu").addEventListener("click", function () { snd.boot(); openMenu("how"); });
$("menuClose").addEventListener("click", closeMenu);
$("menuResume").addEventListener("click", closeMenu);
$("menuTabs").addEventListener("click", function (e) { const b = e.target.closest("button"); if (b) showTab(b.dataset.tab); });
$("goal").addEventListener("click", function () {
  if (!s) return;
  const g = Sim.goals(s);
  banner("Before winter", g.bees + " bees and " + g.need + " honey" + (g.short ? " (less with a full cluster)" : ""), 3);
});
$("wish").addEventListener("click", function () {
  if (!s || !s.wish) return;
  banner(s.wish.done ? "Wish granted" : "Today's wish", s.wish.done ? "A gold lesson is on offer tonight." : "Grant it and a gold lesson is on offer tonight.", 3);
});
$("clock").addEventListener("click", function () {
  if (!s) return;
  banner("Year " + s.year, Sim.yearRow(s).name + " · day " + (s.day + 1) + " of " + C.SEASONS.length, 2.6);
});
function toggle(id, key, after) {
  $(id).addEventListener("click", function () { store.set[key] = !store.set[key]; save(); syncSets(); if (after) after(store.set[key]); });
}
toggle("sSound", "sound", function (v) { snd.boot(); snd.setOn(v); });
toggle("sMusic", "music", function (v) { snd.setMusic(v); });
toggle("sHaptic", "haptic", function (v) { if (v) buzz(20); });
toggle("sCalm", "calm", function (v) { gfx.G.calm = v; document.body.classList.toggle("calm", !!v); });
toggle("sGentle", "gentle");
toggle("tGentle", "gentle");
$("sNew").addEventListener("click", function () {
  /* a hive is not thrown away on one tap */
  if (this.textContent.indexOf("Sure") < 0) { this.textContent = "Sure? Tap again to leave this hive"; return; }
  closeMenu(); startNew();
});
$("tHow").addEventListener("click", function () { snd.boot(); openMenu("how"); });

/* ---------- starting, and coming back ---------- */
function enter() {
  mode = "play"; paused = false;
  $("title").classList.add("gone"); $("hud").classList.remove("hide");
  for (const k in shown) delete shown[k];
  fit(); snap = false;
  nightAmt = 0; winterAmt = 0; flowerTaps = store.tut.flower ? 9 : 0; layT = 0; enterT = 0; focusIx = -1; honeyShown = s.honey;
  snd.setSeason(Sim.season(s));
  canvas.focus({ preventScroll: true });
}
function beginNew(queen) {
  s = Sim.create({ gentle: store.set.gentle, queen: queen, aspect: play.w / play.h });
  s.rs0 = s.rs;
  store.rewind = null; store.rewindUsed = null; store.queen = s.queen; save();
  enter();
  if (s.queen !== "meadow") banner(D.QUEENS[s.queen].name, D.QUEENS[s.queen].line, 3.2);
}
/* a keeper with stars has more than one queen to ask. A new keeper is not
   asked anything: the first hive starts on the first tap. */
let queenPick = "meadow";
function startNew() {
  const open = queensOpen(store.stars);
  if (open.length < 2) { beginNew("meadow"); return; }
  queenPick = open.indexOf(store.queen) >= 0 ? store.queen : "meadow";
  const box = $("queenCards");
  box.innerHTML = ""; box.setAttribute("role", "radiogroup");
  let nextLocked = true;
  for (const k of Object.keys(D.QUEENS)) {
    const q = D.QUEENS[k], isOpen = open.indexOf(k) >= 0;
    /* the next queen to come is shown, so there is something to keep hives for */
    if (!isOpen && !nextLocked) continue;
    const b = document.createElement("button");
    b.className = "qcard" + (isOpen ? "" : " locked"); b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(k === queenPick));
    const face = pic("queen", k, 48);
    b.style.setProperty("--mark", q.look ? q.look.mark : "#ffc94a");
    b.innerHTML = '<span class="art">' + (face ? '<img alt="" src="' + face + '">' : icon(isOpen ? "crown" : "star")) + "</span><b>" + q.name + '</b><span class="ln">' + (isOpen ? q.line : "Comes at " + q.stars + " stars. You have " + store.stars + ".") + "</span>";
    if (isOpen) b.addEventListener("click", function () {
      queenPick = k; snd.boot(); snd.play("card"); buzz(8);
      for (const o of box.children) o.setAttribute("aria-checked", o === b ? "true" : "false");
    });
    else { b.disabled = true; nextLocked = false; }
    box.appendChild(b);
  }
  openSheet("queens");
}
$("queenGo").addEventListener("click", function () { snd.boot(); closeSheet("queens"); beginNew(queenPick); });
function resume() {
  const back = store.run ? Sim.deserialize(store.run) : null;
  if (!back) { startNew(); return; }
  s = back;
  /* a day that was saved at dawn starts again at dawn, and waits for you */
  s.started = false; s.clock = 0; s.flowers = [];
  enter();
  banner(cap(Sim.season(s)), "Year " + s.year + " · day " + (s.day + 1) + " of " + C.SEASONS.length);
}
function syncTitle() {
  const has = !!(store.run && Sim.deserialize(store.run));
  $("goPlay").textContent = has ? "Continue" : "Play";
  $("goNew").classList.toggle("hide", !has);
  $("goNew").textContent = "New hive";
  const b = store.best, r = rankOf(store.stars);
  const nq = nextQueen(store.stars);
  $("titleRank").innerHTML = store.stars ? "<b>" + r.name + "</b> · " + plural(store.stars, "star") + (nq ? " · " + nq.name + " at " + nq.stars : r.next ? " · " + r.nextName + " at " + r.next : "") : "";
  $("titleBest").textContent = b.years ? "Your best hive saw " + plural(b.years, "spring") + " and filled " + plural(b.jars, "jar") + "." : "";
  syncSets();
}
$("goPlay").addEventListener("click", function () { snd.boot(); buzz(15); if (store.run) resume(); else startNew(); });
$("goNew").addEventListener("click", function () {
  if (this.textContent.indexOf("Sure") < 0) { this.textContent = "Sure? Tap again"; return; }
  snd.boot(); store.run = null; save(); startNew();
});

/* behind the front door the meadow is already alive: a hive playing itself */
function makeDemo() {
  demo = Sim.create({ seed: 4242 + Math.floor(Math.random() * 99), aspect: play.w / play.h });
  for (let i = 0; i < 9; i++) demo.bees.push(Object.assign({}, demo.bees[0], { id: demo.nextId++, t: Math.random() }));
  demo.peak = 12; demo.honey = 34; demo.cells = 9; demo.started = true; demo.clock = 6;
  Sim.setAspect(demo, play.w / play.h);
  demo.events.length = 0;
}
function runDemo(dt) {
  if (!demo || demo.phase !== "day") makeDemo();
  doorT -= dt; if (doorT <= 0) { doorT = 20; doorLight = hourLight(); }
  /* bees do not fly in the dark: after nightfall the ones on the door are home */
  const dark = doorLight.night > 0.5;
  for (const f of demo.flowers) if (f.st === "open" && f.age > 0.7 && f.on === dark) Sim.tapFlower(demo, f.id);
  if (dark) demo.clock = Math.min(demo.clock, 20);        /* and the night on the door does not end in a dusk of its own */
  Sim.step(demo, dt);
  for (const e of demo.events) onEvent(demo, e, true);
  demo.events.length = 0;
}

/* ---------- the loop ---------- */
function frame(ts) {
  requestAnimationFrame(frame);
  if (hidden) { last = 0; return; }
  const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
  if (last) govern(ts - last);
  last = ts;
  const st = mode === "title" ? demo : s;
  hover();
  if (mode === "title") runDemo(dt);
  else if (!paused) {
    slowT = Math.max(0, slowT - dt);
    Sim.step(s, dt * SPEED * (slowT > 0 ? 0.18 : 1));
    if (s.events.length) { const ev = s.events; s.events = []; for (const e of ev) onEvent(s, e, false); }
    if (pendingSheet) { pendingSheet.t -= dt; if (pendingSheet.t <= 0) { const p = pendingSheet; pendingSheet = null; p.open(); } }
  }
  const cur = mode === "title" ? demo : s;
  const winter = cur.phase === "winter" || cur.phase === "dead";
  const nightTo = mode === "title" ? doorLight.night : cur.phase === "night" ? 1 : cur.phase === "dusk" ? Math.min(0.9, cur.pt / 3.5) : 0;
  nightAmt += (nightTo - nightAmt) * (1 - Math.exp(-dt * (nightTo > nightAmt ? 3 : 1.4)));
  winterAmt += ((winter ? 1 : 0) - winterAmt) * (1 - Math.exp(-dt * 1.3));
  camFor(cur, dt);
  keepFocus();
  const g = Sim.goals(cur);
  gfx.draw(cur, dt, {
    season: winter ? "winter" : cur.phase === "thaw" ? "spring" : C.SEASONS[cur.day],
    dayU: mode === "title" ? doorLight.dayU : cur.phase === "day" ? (cur.started ? cur.clock / Sim.dayLen(cur) : 0.2) : cur.phase === "dusk" ? 1 : 0.5,
    night: nightAmt, winter: winterAmt, flow: cur.flowT > 0 ? 1 : 0,
    streak: (mode === "play" && (cur.phase === "day" || cur.phase === "dusk") && Sim.streakBonus(cur) > 0) ? { sp: cur.streak.sp, bonus: Sim.streakBonus(cur), cap: Sim.streakCap(cur) } : null,
    goalFrac: mode === "title" ? -1 : winter && cur.w ? 1 - cur.w.left / Math.max(1, cur.w.need) : cur.honey / Math.max(1, g.need)
  });
  if (mode === "play") { hud(); }
  hints(dt); stepNotes(dt);
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $("banner").classList.remove("on"); }
  mixT -= dt;
  if (mixT <= 0) {
    mixT = 0.25;
    let flying = 0;
    for (const b of cur.bees) if (b.st !== "home") flying++;
    let threat = 0;
    if (mode === "play") for (const h of cur.hornets) if (h.st !== "dead" && h.st !== "flee") threat += h.kind === "wasp" ? 0.4 : h.st === "warn" ? 0.5 : 1;
    snd.mix({ flying: mode === "title" ? flying * 0.4 : flying, night: nightAmt, rain: cur.clouds.length ? 1 : 0, winter: winterAmt, gust: gfx.G.gust, hornet: threat, flow: cur.flowT > 0 ? 1 : 0 });
  }
  void st;
}

document.addEventListener("visibilitychange", function () {
  hidden = document.hidden;
  if (hidden) snd.suspend(); else snd.resume();
});
addEventListener("resize", fit);
addEventListener("orientationchange", function () { setTimeout(fit, 250); });

(function () {
  const h = document.querySelector("#title h1"), text = h.textContent;
  h.setAttribute("aria-label", text); h.textContent = "";
  let i = 0;
  for (const word of text.split(" ")) {
    const w = document.createElement("span"); w.className = "word"; w.setAttribute("aria-hidden", "true");
    for (const ch of word) { const l = document.createElement("span"); l.className = "ltr"; l.style.setProperty("--i", i++); l.textContent = ch; w.appendChild(l); }
    h.appendChild(w); h.appendChild(document.createTextNode(" "));
  }
})();
fit(); makeDemo(); syncTitle();
requestAnimationFrame(frame);

/* a door for tools/hive-open-check.js, and for the curious */
self.__hive = function () { return { s: s, demo: demo, mode: mode, paused: paused, store: store, gfx: gfx, Sim: Sim, quality: quality }; };

if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && location.hostname !== "localhost") {
  addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () { /* offline play is a bonus */ }); });
}
})();
