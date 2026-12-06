/* faces-check.js — is every coach drawn, in frame, and alive?

   cast-check.js asks whether the coach across the board is somebody.
   This asks what they look like and how they move (avatar.js), on the
   page that shows all eight side by side (tools/cast-preview.html).

   In node, the arithmetic underneath:
     - every body has a smooth outline and a face that sits on it; every
       plant has arms of a kind the drawing knows;
     - every spring of a pose has somewhere to rest, settles (it is
       damped enough, and not so much that it creeps), and stays sane
       when a frame comes late;
   In a browser:
     - all eight are drawn: a real picture of sensible size, the
       plant's own colour in it, nothing off the edge of its canvas —
       at rest, at the top of its happiest hop, and through its habit;
     - a small one (the size it is beside its name) is a picture too;
     - every mood is a different pose: delighted has its hands up and
       its mouth open, beaten hangs its head and half shuts its eyes,
       shocked stretches, thinking raises one hand;
     - nothing snaps: a pose arrives over several frames, overshoots,
       and what grows on top follows the body rather than moving with it;
     - each has its own habit, and comes back from it to where it was;
     - arriving, it comes up out of its pot;
     - awake and left alone its eyes wander; asleep it is exactly at
       rest and draws nothing;
     - with reduced motion a pose is simply there, and nothing loops.

   Run: node chess/tools/faces-check.js                                    */
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");

const ROOT = path.join(__dirname, "..", "..");
let failed = 0;
const ok = (what, cond, detail) => {
  if (cond) console.log("ok    " + what);
  else { failed++; console.log("FAIL  " + what + (detail ? "  → " + detail : "")); }
};

/* ---------------- node: the arithmetic ---------------- */
global.self = global;
const Cast = require("../cast.js");
const Avatar = require("../avatar.js");

(function () {
  const ids = Cast.ids(), bodies = Avatar.BODIES;
  ok("eight coaches, each with a body of its own and a top of its own",
     ids.length === 8 && new Set(ids.map((id) => Cast.get(id).look.body)).size === 8 && new Set(ids.map((id) => Cast.get(id).look.top)).size === 8);
  let bad = null;
  Object.keys(bodies).forEach((k) => {
    const b = bodies[k];
    if (!b.line || b.line.length < b.prof.length) bad = bad || k + ": no outline";
    if (b.line.some((p) => !(p[0] > 0) || !isFinite(p[1]))) bad = bad || k + ": an outline that is not a shape";
    const ys = b.line.map((p) => p[1]);
    if (Math.min.apply(null, ys) > -0.48 || Math.max.apply(null, ys) < 0.1) bad = bad || k + ": does not stand in its pot";
    if (!(b.fr > 0.2 && b.fr < 0.5)) bad = bad || k + ": the face is not on the body (" + b.fr + ")";
    if (!(b.fy > Math.min.apply(null, ys) + 0.15 && b.fy < Math.max.apply(null, ys) - 0.1)) bad = bad || k + ": the face is off the end of it";
    if (Math.abs(Avatar.radiusAt(b.line, b.fy) * (b.ribs ? 1 + b.amp : 1) - b.fr) > 1e-9) bad = bad || k + ": the face is not where the outline is";
  });
  ok("every body has a smooth outline, stands in its pot, and has its face on it", !bad, bad);
  ok("a smoothed outline keeps both its ends and gains points between",
     (() => { const p = [[0.1, 0], [0.4, 0.3], [0.2, 0.8]], s = Avatar.smooth(p, 4); return s.length === 9 && s[0][1] === 0 && s[8][1] === 0.8 && s[8][0] === 0.2; })());
  ok("how wide an outline is at a height is read off it, and off its end beyond it",
     Math.abs(Avatar.radiusAt([[0.2, 0], [0.4, 1]], 0.5) - 0.3) < 1e-9 && Avatar.radiusAt([[0.2, 0], [0.4, 1]], 9) === 0.4);
  const KINDS = ["leaf", "nub", "twig", "cactus"];
  const noArms = ids.filter((id) => KINDS.indexOf(Cast.get(id).look.arms || Avatar.ARMS[Cast.get(id).look.top]) < 0);
  ok("every coach has arms of a kind the drawing knows", noArms.length === 0, noArms.join(", "));
  ok("every coach's eyes have a colour of their own", new Set(ids.map((id) => Cast.get(id).look.iris)).size === 8 && ids.every((id) => /^#[0-9a-f]{6}$/i.test(Cast.get(id).look.iris)));
  const g = Avatar.lathe([[0.1, 0], [0.3, 0.5], [0.1, 1]], 8), lf = Avatar.leaf({ w: 0.3, cup: 0.3, curl: 0.2 });
  ok("a turned shape and a leaf each carry where on them every point is, for the paint to go by",
     g.uv.length / 2 === g.pos.length / 3 && lf.uv.length / 2 === lf.pos.length / 3 && g.uv.every((v) => v >= 0 && v <= 1) && lf.uv.every((v) => v >= 0 && v <= 1) &&
     Math.max.apply(null, g.idx) < g.pos.length / 3 && lf.pos.every(isFinite) && lf.nrm.every(isFinite));
  const hs = []; for (let i = 0; i < 200; i++) hs.push(Avatar.hash(i * 1.37));
  ok("the dice a spark is thrown with are the same dice every time, and fair enough",
     hs.every((h) => h >= 0 && h < 1) && Avatar.hash(3.3) === Avatar.hash(3.3) && Math.abs(hs.reduce((a, b) => a + b, 0) / 200 - 0.5) < 0.1);
})();

/* the springs */
(function () {
  const SP = Avatar.SPRINGS, REST = Avatar.REST, names = Object.keys(SP);
  ok("every spring has somewhere to rest, and everything at rest is on a spring", names.length >= 20 && names.every((k) => typeof REST[k] === "number") && Object.keys(REST).every((k) => SP[k]));
  const zeta = (k) => SP[k][1] / (2 * Math.sqrt(SP[k][0]));
  const loose = names.filter((k) => zeta(k) < 0.25), stuck = names.filter((k) => zeta(k) > 1.3);
  ok("every spring is damped enough to settle, and none so much that it creeps", loose.length === 0 && stuck.length === 0,
     "loose: " + loose.join(",") + " stuck: " + stuck.join(","));
  ok("what follows the body is the loosest thing on it: a top is allowed to swing where a mouth is not",
     zeta("topZ") < zeta("lz") && zeta("topX") < zeta("lx") && zeta("topZ") < 0.45 && zeta("open") > 0.5 && zeta("lid") > 0.6);
  /* a step, at sixty frames a second and on a slow machine (two half-steps of a twentieth) */
  const run = (k, h, steps) => {
    let x = 0, v = 0, peak = 0, late = 0;
    for (let i = 0; i < steps; i++) {
      const a = SP[k][0] * (1 - x) - SP[k][1] * v;
      v += a * h; x += v * h;
      peak = Math.max(peak, x);
      if (i * h > 1.6) late = Math.max(late, Math.abs(1 - x), Math.abs(v) * 0.05);
    }
    return { x, peak, late, ok: isFinite(x) && isFinite(v) };
  };
  let wild = null, slow = null;
  names.forEach((k) => {
    const fast = run(k, 1 / 60, 180), lag = run(k, 0.025, 120);
    if (!fast.ok || !lag.ok || Math.abs(lag.x) > 3 || lag.peak > 2.2) wild = wild || k;
    if (k !== "alive" && fast.late > 0.03) slow = slow || k + " (" + fast.late.toFixed(3) + ")";
  });
  ok("no spring runs away, even when frames come a twentieth of a second apart", !wild, wild);
  ok("every pose has arrived, and stopped, inside a second and a half", !slow, slow);
  const bouncy = names.filter((k) => run(k, 1 / 60, 180).peak > 1.02);
  ok("most of them go a little past and come back: that is what makes it look alive", bouncy.length >= 12, bouncy.length + " of " + names.length);
  ok("waking and settling is the slowest thing it does, so nothing pops when it goes to sleep", Math.sqrt(SP.alive[0]) < 5 && run("alive", 1 / 60, 150).late < 0.05);
})();

/* ---------------- a browser ---------------- */
const CHROME = ["/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome"].filter((p) => fs.existsSync(p))[0] || null;
let pw = null;
try { pw = require("playwright-core"); } catch (e) { pw = null; }
if (!CHROME || !pw) {
  console.log(!CHROME ? "no chromium on this machine — skipping the browser half." : "playwright-core is not installed — skipping the browser half.\n  npm i --no-save playwright-core");
  console.log(failed ? `\n${failed} FAILURE(S)` : "\nthe faces add up (nobody looked at them)");
  process.exit(failed ? 1 : 0);
}
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

/* what a canvas holds, measured in the page: how much of it is painted,
   whether paint touches its top or its sides, and whether a colour is in it */
const MEASURE = `(A, near) => {
  A.dirty = true; A.frame();
  const src = A.canvas, c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
  const x = c.getContext("2d"); x.drawImage(src, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height;
  let on = 0, top = 0, side = 0, hit = 0, minY = h, maxY = 0;
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
    const o = (y * w + i) * 4, a = d[o + 3];
    if (a < 200) continue;
    on++;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (y < 2) top++;
    if (i < 2 || i >= w - 2) side++;
    if (near && Math.abs(d[o] - near[0]) + Math.abs(d[o + 1] - near[1]) + Math.abs(d[o + 2] - near[2]) < 150) hit++;
  }
  return { cover: on / (w * h), top: top, side: side, hit: hit / Math.max(1, on), tall: (maxY - minY) / h, w: w, h: h };
}`;

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await pw.chromium.launch({ executablePath: CHROME, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const errs = [];
  const ids = Cast.ids();
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  try {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 } });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errs.push(e.message));
    page.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) errs.push(m.text()); });
    await page.goto(base + "/chess/tools/cast-preview.html?size=220");
    await page.waitForFunction(() => window.__cast && Object.keys(window.__cast.faces).length === 8, null, { timeout: 60000 });
    await page.waitForTimeout(900);
    const measure = (id, near) => page.evaluate(([f, i, n]) => eval("(" + f + ")")(window.__cast.faces[i], n), [MEASURE, id, near || null]);
    const state = (id) => page.evaluate((i) => window.__cast.faces[i].state(), id);
    const each = async (fn) => { const out = {}; for (const id of ids) out[id] = await fn(id); return out; };
    const settle = (ms) => page.waitForTimeout(ms);

    /* ---- all eight are drawn ---- */
    const made = await page.evaluate(() => Object.keys(window.__cast.faces).filter((k) => !!window.__cast.faces[k]));
    ok("all eight faces are made (WebGL)", made.length === 8, made.join(","));
    await page.evaluate(() => window.__cast.all((A) => { A.mood("idle", 1); A.lookAt(0, 0); }));
    await settle(900);
    const rest = await each((id) => measure(id, hex(Cast.get(id).look.col)));
    const thin = ids.filter((id) => !(rest[id].cover > 0.10 && rest[id].cover < 0.55 && rest[id].tall > 0.6));
    ok("each is a real picture: a good part of its canvas, most of its height", thin.length === 0, thin.map((id) => id + " " + rest[id].cover.toFixed(2) + "/" + rest[id].tall.toFixed(2)).join(", "));
    const pale = ids.filter((id) => rest[id].hit < 0.04);
    ok("…with the plant's own colour in it", pale.length === 0, pale.map((id) => id + " " + rest[id].hit.toFixed(3)).join(", "));
    const cut = ids.filter((id) => rest[id].top > 0 || rest[id].side > 0);
    ok("…and nothing off the edge of the canvas", cut.length === 0, cut.join(", "));
    const parts = await each(async (id) => (await state(id)).draws);
    ok("each is built of many parts: eyes, lids, a mouth, arms, what grows on top, a pot and its shadow", ids.every((id) => parts[id] >= 34), JSON.stringify(parts));

    /* ---- every mood is a different pose ---- */
    const poseOf = async (mood, ms) => {
      await page.evaluate((m) => window.__cast.all((A) => A.mood(m, 0)), mood);
      await settle(ms || 700);
      return each(async (id) => (await state(id)).pose);
    };
    const REST = Avatar.REST;
    const win = await poseOf("win", 800);
    ok("delighted, every one has its hands up and its mouth open in a smile",
       ids.every((id) => win[id].armL > REST.armL + 1.3 && win[id].armR > REST.armR + 1.3 && win[id].open > 0.3 && win[id].curve > 0.8), JSON.stringify(win.acorn));
    const winPic = await each((id) => measure(id));
    const winCut = ids.filter((id) => winPic[id].side > 0);
    ok("…and still inside its canvas with them up", winCut.length === 0, winCut.join(", "));
    const lose = await poseOf("lose", 900);
    ok("beaten, it hangs its head, half shuts its eyes, and its mouth turns down",
       ids.every((id) => lose[id].lx > 0.15 && lose[id].lid < 0.75 && lose[id].curve < -0.4 && lose[id].armL < REST.armL), JSON.stringify(lose.acorn));
    const shock = await poseOf("shocked", 500);
    ok("shocked, it stretches and its mouth falls open", ids.every((id) => shock[id].sq > 1.08 && shock[id].open > 0.7 && shock[id].armL > REST.armL + 1), JSON.stringify(shock.acorn));
    const think = await poseOf("think", 800);
    ok("thinking, it leans, and one hand comes up", ids.every((id) => think[id].lz > 0.08 && think[id].armR > REST.armR + 0.7 && think[id].armL < REST.armL + 0.3), JSON.stringify(think.acorn));
    const moodPics = {};
    for (const m of ["gleeful", "happy", "sad", "surprised"]) { await poseOf(m, 500); moodPics[m] = await each((id) => measure(id)); }
    const moodCut = Object.keys(moodPics).filter((m) => ids.some((id) => moodPics[m][id].side > 0 || moodPics[m][id].cover < 0.1));
    ok("glee, happiness, sorrow and surprise are each a whole picture inside the canvas too", moodCut.length === 0, moodCut.join(", "));

    /* ---- nothing snaps ---- */
    await page.evaluate(() => window.__cast.all((A) => A.mood("idle", 1)));
    await settle(1200);
    const arc = await page.evaluate(async () => {
      const A = window.__cast.faces.club, out = [];
      A.mood("win", 0);
      for (let i = 0; i < 40; i++) { await new Promise((r) => requestAnimationFrame(r)); out.push(A.state().pose.armL); }
      return out;
    });
    const first = arc[1] - arc[0], peak = Math.max.apply(null, arc), rises = arc.filter((v, i) => i > 0 && v > arc[i - 1] + 0.01).length;
    ok("a pose arrives over several frames rather than all at once", rises >= 4 && Math.abs(first) < 1.2, "first step " + first.toFixed(2) + ", " + rises + " rising frames");
    ok("…and goes a little past where it is going", peak > Avatar.REST.armL + 2.25 + 0.02, peak.toFixed(3));
    /* the top follows */
    await page.evaluate(() => window.__cast.all((A) => A.mood("idle", 1)));
    await settle(1000);
    const lag = await page.evaluate(async () => {
      const A = window.__cast.faces.club, out = [];
      A.quirk("sway", 1500);
      for (let i = 0; i < 70; i++) { await new Promise((r) => requestAnimationFrame(r)); const p = A.state().pose; out.push([p.lz, p.topZ]); }
      return out;
    });
    const maxTop = Math.max.apply(null, lag.map((p) => Math.abs(p[1]))), maxLean = Math.max.apply(null, lag.map((p) => Math.abs(p[0])));
    ok("what grows on top follows the body rather than moving with it", maxLean > 0.15 && maxTop > 0.01, "lean " + maxLean.toFixed(3) + ", top " + maxTop.toFixed(3));

    /* ---- each its own habit, and back again ---- */
    await settle(1800);
    const habits = await page.evaluate(() => { const o = {}; window.__cast.all((A, id) => { o[id] = A.quirk(); }); return o; });
    ok("each has a habit of its own", new Set(Object.values(habits)).size === 8 && ids.every((id) => habits[id] === Cast.get(id).quirk), JSON.stringify(habits));
    await settle(450);
    const mid = await each(async (id) => ({ st: await state(id), pic: await measure(id) }));
    ok("…doing it now, and all of it inside the canvas", ids.every((id) => mid[id].st.quirk === habits[id] && mid[id].pic.side === 0 && mid[id].pic.top === 0),
       ids.filter((id) => mid[id].pic.side || mid[id].pic.top).join(", "));
    const movedBy = ids.filter((id) => { const p = mid[id].st.pose; return Math.abs(p.hop) + Math.abs(p.lx) + Math.abs(p.lz) + Math.abs(p.spin) + Math.abs(p.armL - REST.armL) + Math.abs(p.armR - REST.armR) > 0.04; });
    ok("…which moves it", movedBy.length === 8, ids.filter((id) => movedBy.indexOf(id) < 0).join(", "));

    /* ---- asleep it is exactly at rest ---- */
    await page.evaluate(() => window.__cast.all((A) => { A.mood("idle", 1); A.base("calm"); A.sleep(); }));
    const slept = await page.waitForFunction(() => Object.values(window.__cast.faces).every((A) => A.state().sleeping), null, { timeout: 15000 }).then(() => true, () => false);
    ok("left alone, every one of them goes to sleep", slept);
    const atRest = await each(async (id) => (await state(id)).pose);
    const off = ids.filter((id) => Math.abs(atRest[id].hop) > 0.01 || Math.abs(atRest[id].sq - 1) > 0.01 || Math.abs(atRest[id].armL - REST.armL) > 0.03 ||
      Math.abs(atRest[id].lz) > 0.01 || Math.abs(atRest[id].topZ) > 0.01 || Math.abs(atRest[id].pop - 1) > 0.01 || Math.abs(atRest[id].spin % (Math.PI * 2)) > 0.02);
    ok("…exactly where it started: no hop, no lean, hands down, what is on top still", off.length === 0, off.map((id) => id + JSON.stringify(atRest[id])).join(" "));
    const d0 = await each(async (id) => (await state(id)).drawn);
    await settle(700);
    const d1 = await each(async (id) => (await state(id)).drawn);
    ok("…and draws nothing while it sleeps (a blink aside)", ids.every((id) => d1[id] - d0[id] <= 12), JSON.stringify(ids.map((id) => d1[id] - d0[id])));

    /* ---- arriving ---- */
    const pop = await page.evaluate(async () => {
      const A = window.__cast.faces.acorn, out = [];
      A.enter();
      for (let i = 0; i < 70; i++) { await new Promise((r) => requestAnimationFrame(r)); const p = A.state().pose; out.push([p.pop, p.armL]); }
      return out;
    });
    const lowest = Math.min.apply(null, pop.slice(0, 4).map((p) => p[0])), highest = Math.max.apply(null, pop.map((p) => p[0]));
    ok("arriving, it comes up out of its pot, past its full height, and back", lowest < 0.6 && highest > 1.02 && Math.abs(pop[pop.length - 1][0] - 1) < 0.08,
       lowest.toFixed(2) + " → " + highest.toFixed(2) + " → " + pop[pop.length - 1][0].toFixed(2));
    ok("…with its hands in the air", Math.max.apply(null, pop.map((p) => p[1])) > REST.armL + 1.5);

    /* ---- awake and left alone, its eyes wander ---- */
    await settle(1500);
    const wander = await page.evaluate(async () => {
      const A = window.__cast.faces.sprout;
      A.lookAt(0, 0);
      A.wake(12000);
      const seen = new Set();
      const t0 = performance.now();
      while (performance.now() - t0 < 9000 && seen.size < 3) { await new Promise((r) => setTimeout(r, 120)); A.dirty = true; A.frame(); seen.add(A.canvas.toDataURL().length); }
      return { looks: A.state().look, pictures: seen.size };
    });
    ok("awake and left alone, it does not hold one picture: it breathes, and its eyes go for a wander", wander.pictures >= 3, JSON.stringify(wander));

    /* ---- small ---- */
    await page.goto(base + "/chess/tools/cast-preview.html?size=60");
    await page.waitForFunction(() => window.__cast && Object.keys(window.__cast.faces).length === 8, null, { timeout: 60000 });
    await settle(900);
    const small = await each((id) => measure(id, hex(Cast.get(id).look.col)));
    const lost = ids.filter((id) => !(small[id].cover > 0.10 && small[id].hit > 0.03 && small[id].side === 0));
    ok("at the size it is beside its name each is still a picture, in its own colour, in frame", lost.length === 0, lost.join(", "));
    await ctx.close();

    /* ---- stills, for the ladder ---- */
    const ctx3 = await browser.newContext({ viewport: { width: 600, height: 400 } });
    const p3 = await ctx3.newPage();
    p3.on("pageerror", (e) => errs.push("stills: " + e.message));
    await p3.goto(base + "/chess/tools/cast-preview.html?size=60");
    await p3.waitForFunction(() => window.__cast, null, { timeout: 60000 });
    const stills = await p3.evaluate(() => Cast.ids().map((id) => { const a = Avatar.portrait(id, 112), b = Avatar.portrait(id, 112); return { id: id, ok: /^data:image\/png/.test(a || ""), same: a === b, len: (a || "").length }; }));
    ok("a still of each can be had for the ladder, the same still every time, and no two alike",
       stills.every((s) => s.ok && s.same && s.len > 2000) && new Set(stills.map((s) => s.len)).size >= 7, JSON.stringify(stills.map((s) => s.len)));
    await ctx3.close();

    /* ---- reduced motion ---- */
    const ctx2 = await browser.newContext({ viewport: { width: 1100, height: 760 }, reducedMotion: "reduce" });
    const p2 = await ctx2.newPage();
    p2.on("pageerror", (e) => errs.push("reduced: " + e.message));
    await p2.goto(base + "/chess/tools/cast-preview.html?size=160");
    await p2.waitForFunction(() => window.__cast && Object.keys(window.__cast.faces).length === 8, null, { timeout: 60000 });
    await p2.waitForTimeout(500);
    const red = await p2.evaluate(async () => {
      const A = window.__cast.faces.cactus;
      A.mood("win", 0); A.frame();
      const now = A.state().pose;
      A.quirk(); A.enter();
      await new Promise((r) => setTimeout(r, 500));
      const d0 = A.state().drawn;
      await new Promise((r) => setTimeout(r, 700));
      return { now: now, later: A.state().pose, drawn: A.state().drawn - d0, sleeping: A.state().sleeping };
    });
    ok("with reduced motion a pose is simply there: hands up on the very next frame", red.now.armL > Avatar.REST.armL + 2 && red.now.hop === 0, JSON.stringify(red.now));
    ok("…nothing hops, spins or comes up out of the pot, and nothing loops", red.later.hop === 0 && red.later.spin === 0 && red.later.pop === 1 && red.drawn <= 12 && red.sleeping, JSON.stringify(red));
    await ctx2.close();

    ok("nothing shouted at the console", errs.length === 0, errs.slice(0, 3).join(" | "));
  } catch (e) {
    ok("the check itself fell over", false, String(e && e.stack || e).split("\n").slice(0, 4).join(" "));
  }
  await browser.close();
  server.close();
  console.log(failed ? `\n${failed} FAILURE(S)` : "\nevery coach is drawn, in frame, and alive");
  process.exit(failed ? 1 : 0);
})();
