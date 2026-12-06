/* hive-check.js — dev-only. Hive Mind, played by people who are not there.

   The game this one replaces had a problem nobody could see by playing it:
   its own simulation said a player who set one dial and walked away outlived
   a player who paid attention. Nothing on screen was wrong. The game was
   simply solved, and a solved game is not a game.

   So this one is measured from the first commit. sim.js has no screen in it,
   which means node can sit seven kinds of player down at it and play each of
   them through a few dozen hives:

     idle      never touches it
     hoarder   works the flowers, never raises a bee
     breeder   raises a bee every time there is honey for one, all year
     toddler   five seconds behind everything, never answers a hornet
     newcomer  slow, taps every flower it sees, raises bees until the goal
     keeper    quick, chooses its flowers, grows early and banks late
     master    a keeper who also keeps to one kind of flower while it pays

   and the contract is about the spread between them, not about any one:

     - doing nothing loses, and so does each of the two lazy extremes
     - the first winter forgives: even the toddler usually sees spring
     - but it does not stay free: the second year finds the toddler out
     - a keeper nearly always lives, and brings home more honey doing it
     - the thing the game never makes anybody learn (a streak) is worth learning
     - the day's wish is a wish: care grants more of them, nobody grants them all
     - nobody keeps a hive for ever: the years go on getting harder until
       even a keeper loses one, a long way out
     - and the gentle game never loses the hive at all

   If a change to the numbers makes attention stop mattering, this goes red.

   Run: node tools/hive-check.js              the contract
        node tools/hive-check.js --table      every player, every year
        node tools/hive-check.js --trace=keeper [--seed=7]   one game, day by day */
"use strict";
const path = require("path");
const Sim = require(path.join(__dirname, "..", "hive", "sim.js"));
const Data = require(path.join(__dirname, "..", "hive", "data.js"));

const args = {};
for (const a of process.argv.slice(2)) { const m = a.match(/^--([^=]+)(?:=(.*))?$/); if (m) args[m[1]] = m[2] === undefined ? true : m[2]; }

const DT = 0.05;

/* how good a flower looks to somebody who is paying attention */
function worth(s, f) {
  const S = Data.SPECIES[f.sp], d = Math.hypot(f.x, f.y);
  const trip = 2 * d / Sim.CFG.BEE_SPEED + Sim.CFG.WORK + Sim.CFG.DWELL;
  return S.value / trip;
}

const PLAYERS = {
  idle: { react: 1e9, flowers: "none", hatch: "never", hornet: 1e9, huddle: 0, cards: "random" },
  hoarder: { react: 1.5, flowers: "all", hatch: "never", hornet: 3, huddle: 0.6, cards: "random" },
  breeder: { react: 1.5, flowers: "all", hatch: "always", hornet: 3, huddle: 0.6, cards: "random" },
  newcomer: { react: 2.6, flowers: "all", hatch: "goal", hornet: 4.5, huddle: 0.5, cards: "random", think: 4 },
  toddler: { react: 5, flowers: "all", hatch: "goal", hornet: 1e9, huddle: 0, cards: "random", think: 8 },
  keeper: { react: 0.7, flowers: "choose", hatch: "plan", hornet: 1.2, huddle: 0.95, cards: "smart", think: 1 },
  /* a keeper who has also learned the one thing the game never makes anybody
     learn: keep to one kind of flower while there are bees for it */
  master: { react: 0.7, flowers: "streak", hatch: "plan", hornet: 1.0, huddle: 0.95, cards: "smart", think: 1 }
};

const WISHLOG = {};
function play(kind, seed, years, opts) {
  opts = opts || {};
  const P = PLAYERS[kind];
  const s = Sim.create({ seed: seed, aspect: opts.aspect || 0.5, gentle: !!opts.gentle });
  const seenAt = {};          /* when this player first noticed each flower or hornet */
  let clockAll = 0, thinkT = 0, dice = seed * 7919 + 13, wishes = 0, raids = 0;
  const roll = () => { dice = (dice * 1103515245 + 12345) & 0x7fffffff; return dice / 0x7fffffff; };
  const log = [];
  const out = { kind: kind, seed: seed, years: 0, dead: null, perYear: [] };
  let guard = 0;

  while (out.years < years && guard++ < 4e6) {
    Sim.step(s, DT); clockAll += DT;
    for (const e of s.events) {
      if (e.type === "night") {
        if (e.wish) { const w = WISHLOG[kind] = WISHLOG[kind] || {}; const k = w[e.wish.kind] = w[e.wish.kind] || [0, 0]; k[0]++; if (e.wish.done) k[1]++; }
        if (opts.trace) log.push(`  y${s.year} d${s.day + 1} ${e.season.padEnd(6)} honey ${s.honey.toFixed(0).padStart(4)}  bees ${String(s.bees.length).padStart(3)}  +${e.today.honey.toFixed(0)} today, ${e.today.hatched} hatched, ${e.today.lost} lost  need ${Sim.goals(s).need}`);
        let pick = e.offers[0];
        if (P.cards === "random") pick = e.offers[Math.floor(roll() * e.offers.length)];
        else {
          const order = ["tongue", "wings", "memory", "bloom", "dance", "jelly", "giant", "scouts", "nurses", "guards", "early", "twins", "propolis", "winterbees"];
          const late = e.season === "autumn" ? ["propolis", "winterbees", "fatbees"] : [];
          const gold = e.offers.filter((k) => Data.CARDS[k].gold && late.indexOf(k) < 0 && !(e.season === "autumn" && k !== "shimmer"));
          pick = gold[0] || e.offers.slice().sort((a, b) => (late.indexOf(b) - late.indexOf(a)) || (order.indexOf(a) - order.indexOf(b)))[0];
        }
        Sim.pickCard(s, pick);
      } else if (e.type === "gust") {
        if (roll() < P.huddle) s._huddleAt = s.w.t + 0.3;
      } else if (e.type === "wish") {
        wishes++;
      } else if (e.type === "raid") {
        raids++;
      } else if (e.type === "yearEnd") {
        out.years++;
        out.perYear.push({ year: e.year, jars: e.jars, bees: e.bees, thin: e.thin, stars: e.stars, wishes: wishes, raids: raids, lost: s.stats.lost });
        wishes = 0; raids = 0;
        if (opts.trace) log.push(`  ── spring. ${"★".repeat(e.stars)} ${e.jars} jars of ${e.label.name} (two stars at ${e.t2}, three at ${e.t3}), ${e.bees} bees came through, ${out.perYear[out.perYear.length - 1].wishes} wishes granted`);
        if (out.years < years) {
          /* what to remember: a keeper keeps what pays all year, the others whatever */
          const owned = Object.keys(s.cards);
          const pref = ["tongue", "wings", "memory", "bloom", "dance", "giant", "jelly", "scouts"];
          const keep = P.cards === "smart" ? owned.slice().sort((a, b) => (s.cards[b] - s.cards[a]) || (pref.indexOf(a) - pref.indexOf(b))) : owned.slice().sort(() => roll() - 0.5);
          Sim.nextYear(s, keep.slice(0, Sim.keepCount(s)));
        }
      } else if (e.type === "dead") {
        out.dead = { year: e.year, short: e.short, cause: e.cause };
        if (opts.trace) log.push(`  ── the hive went quiet in year ${e.year}: ${e.short} honey short (${e.cause})`);
      } else if (e.type === "winter" && opts.trace) {
        log.push(`  winter: needs ${e.need}, has ${e.honey.toFixed(0)}, ${e.bees} bees${e.short ? " (" + e.short + " short of a cluster)" : ""}`);
      }
    }
    s.events.length = 0;
    if (out.dead) break;
    if (s.phase === "winter" && s._huddleAt && s.w.t >= s._huddleAt) { s._huddleAt = 0; Sim.huddle(s); }
    if (s.phase !== "day") continue;

    /* flowers */
    /* which one flower to keep to, if any: the kind with the most room, as long
       as it has room for nearly every bee. Otherwise spread out like a keeper. */
    let streakKind = "";
    if (P.flowers === "streak") {
      const seats = {};
      for (const f of s.flowers) if (f.st === "open" && !f.wet && clockAll - (seenAt[f.id] === undefined ? clockAll : seenAt[f.id]) >= P.react) seats[f.sp] = (seats[f.sp] || 0) + Math.min(f.seats, f.n) * Data.SPECIES[f.sp].value;
      let best = "", bestV = 0;
      for (const k in seats) { const v = seats[k] * (k === s.streak.sp ? 1.6 : 1); if (v > bestV) { bestV = v; best = k; } }
      let room = 0;
      for (const f of s.flowers) if (f.sp === best && f.st === "open" && !f.wet) room += Math.min(f.seats, f.n);
      if (best && room >= s.bees.length * 0.7) streakKind = best;
      /* and leave the others alone */
      if (streakKind) for (const f of s.flowers) if (f.on && f.sp !== streakKind && f.st === "open") Sim.tapFlower(s, f.id);
    }
    if (P.flowers !== "none") {
      const c = Sim.counts(s);
      for (const f of s.flowers) {
        if (seenAt[f.id] === undefined) seenAt[f.id] = clockAll;
        if (f.on || f.st === "wilt" || clockAll - seenAt[f.id] < P.react) continue;
        if (P.flowers === "all") Sim.tapFlower(s, f.id);
        else if (P.flowers === "streak" && streakKind) { if (f.sp === streakKind) Sim.tapFlower(s, f.id); }
        else {
          /* a keeper asks whether there are bees for it, and drops the worst
             flower for a much better one */
          let seats = 0, worst = null;
          for (const g of s.flowers) if (g.on && g.st === "open") { seats += Math.min(g.seats, g.n); if (!worst || worth(s, g) < worth(s, worst)) worst = g; }
          if (seats < s.bees.length * 1.15) Sim.tapFlower(s, f.id);
          else if (worst && worth(s, f) > worth(s, worst) * 1.5) { Sim.tapFlower(s, worst.id); Sim.tapFlower(s, f.id); }
        }
      }
      void c;
    }
    /* hornets */
    for (const h of s.hornets) {
      if (seenAt["h" + h.id] === undefined) seenAt["h" + h.id] = clockAll;
      if (h.st !== "warn" && !h.called && clockAll - seenAt["h" + h.id] - Sim.CFG.HORNET_WARN > P.hornet) Sim.tapHornet(s, h.id);
    }
    /* the queen */
    thinkT -= DT;
    if (thinkT <= 0 && P.hatch !== "never") {
      thinkT = P.think || 1.5;
      const g = Sim.goals(s), have = s.bees.length + s.brood.length, cost = Sim.eggCost(s);
      let wantBee = false;
      if (P.hatch === "always") wantBee = true;
      else if (P.hatch === "goal") wantBee = have < g.bees;
      else {
        /* grow while there is a summer left to pay it back, then bank */
        const sn = Sim.CFG.SEASONS[s.day];
        const cap = sn === "autumn" ? g.bees : Math.round(g.bees * 1.5) + 4;
        wantBee = have < cap && (have < g.bees || s.honey > cost * 2);
      }
      if (wantBee && s.honey >= cost) { Sim.tapQueen(s); if (P.hatch !== "goal") thinkT = 0.3; }
    }
  }
  if (opts.trace) console.log(log.join("\n"));
  return out;
}

function run(kind, n, years, opts) {
  const res = [];
  for (let i = 0; i < n; i++) res.push(play(kind, 1000 + i * 37, years, opts));
  const row = { kind: kind, n: n };
  for (let y = 1; y <= years; y++) {
    row["y" + y] = res.filter((r) => r.years >= y).length;
    const jars = res.filter((r) => r.perYear[y - 1]).map((r) => r.perYear[y - 1].jars);
    row["jars" + y] = jars.length ? jars.reduce((a, b) => a + b, 0) / jars.length : 0;
  }
  for (const k of ["stars", "wishes", "raids"]) {
    const v = res.filter((r) => r.perYear[0]).map((r) => r.perYear[0][k]);
    row[k + "1"] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
    const v2 = res.filter((r) => r.perYear[1]).map((r) => r.perYear[1][k]);
    row[k + "2"] = v2.length ? v2.reduce((a, b) => a + b, 0) / v2.length : 0;
  }
  row.causes = {};
  for (const r of res) if (r.dead) row.causes[r.dead.cause] = (row.causes[r.dead.cause] || 0) + 1;
  return row;
}

if (args.trace) {
  const kind = args.trace === true ? "keeper" : args.trace;
  console.log(`\n${kind}, seed ${args.seed || 1000}`);
  play(kind, +(args.seed || 1000), +(args.years || 3), { trace: true, gentle: !!args.gentle });
  process.exit(0);
}

const N = +(args.n || 30), YEARS = +(args.years || 4);
const table = {};
const ONLY = args.only ? String(args.only).split(",") : null;
for (const k of Object.keys(PLAYERS)) if (!ONLY || ONLY.indexOf(k) >= 0) table[k] = run(k, N, YEARS);
const gentle = ONLY ? { y1: 0, y2: 0 } : run("newcomer", N, 2, { gentle: true });
const wide = ONLY ? { y1: 0, y2: 0, n: 1 } : run("keeper", Math.min(N, 20), 2, { aspect: 1.7 });

/* the long view: a dozen keepers, a dozen years each */
const long = ONLY ? { y6: 0, y12: 0, n: 1 } : run("keeper", 12, 12);
const pct = (v) => String(Math.round(100 * v / N)).padStart(3) + "%";
console.log(`\n──  ${N} hives each, ${YEARS} years\n`);
console.log("  player     " + Array.from({ length: YEARS }, (_, i) => `year ${i + 1}`.padEnd(13)).join(""));
for (const k of Object.keys(table)) {
  const r = table[k];
  console.log("  " + k.padEnd(10) + " " + Array.from({ length: YEARS }, (_, i) => (pct(r["y" + (i + 1)]) + " " + r["jars" + (i + 1)].toFixed(1).padStart(4) + "j").padEnd(13)).join("") +
    (Object.keys(r.causes).length ? "  lost to: " + JSON.stringify(r.causes) : ""));
}
console.log("\n  first year, then second:  stars      wishes granted   raids");
for (const k of Object.keys(table)) { const r = table[k]; if (!r.y1) continue;
  console.log("  " + k.padEnd(24) + r.stars1.toFixed(1) + " " + r.stars2.toFixed(1) + "      " + r.wishes1.toFixed(1) + " " + r.wishes2.toFixed(1) + "          " + r.raids1.toFixed(1) + " " + r.raids2.toFixed(1)); }
if (args.wishes) for (const k of Object.keys(WISHLOG)) console.log("  wishes, " + k.padEnd(9) + Object.keys(WISHLOG[k]).map((w) => w + " " + WISHLOG[k][w][1] + "/" + WISHLOG[k][w][0]).join("   "));
console.log("  " + "gentle".padEnd(10) + " " + pct(gentle.y1).padEnd(13) + pct(gentle.y2));
if (!ONLY) console.log("  " + "keeper, twelve years: " + Array.from({ length: 12 }, (_, i) => Math.round(100 * long["y" + (i + 1)] / long.n) + "%").join(" "));
console.log("  " + "landscape".padEnd(10) + " " + (String(Math.round(100 * wide.y1 / wide.n)).padStart(3) + "%").padEnd(13) + String(Math.round(100 * wide.y2 / wide.n)).padStart(3) + "%");
if (args.table) process.exit(0);

let fails = 0;
function ok(what, cond, detail) {
  if (cond) console.log("  ✓ " + what);
  else { fails++; console.log("  ✗ " + what + (detail ? " — " + detail : "")); }
}
console.log("\n──  attention has to matter");
const T = table;
ok("a hive nobody attends to does not see spring", T.idle.y1 === 0, T.idle.y1 + "/" + N);
ok("never raising a bee loses the first winter", T.hoarder.y1 <= N * 0.1, T.hoarder.y1 + "/" + N);
ok("raising a bee with every drop of honey loses it too", T.breeder.y1 <= N * 0.1, T.breeder.y1 + "/" + N);
console.log("\n──  the first winter forgives, and the second does not");
ok("somebody five seconds behind everything usually sees the first spring", T.toddler.y1 >= N * 0.5, T.toddler.y1 + "/" + N);
ok("but not usually the second", T.toddler.y2 <= N * 0.6, T.toddler.y2 + "/" + N);
ok("a newcomer who follows the screen sees the first spring", T.newcomer.y1 >= N * 0.9, T.newcomer.y1 + "/" + N);
ok("and finds the fourth year harder than the first", T.newcomer.y4 < T.newcomer.y1, T.newcomer.y4 + " after " + T.newcomer.y1);
console.log("\n──  care is worth something");
ok("a keeper nearly always sees the first spring", T.keeper.y1 >= N * 0.97, T.keeper.y1 + "/" + N);
ok("and brings home more honey than a newcomer does", T.keeper.jars1 >= T.newcomer.jars1 + 2, T.keeper.jars1.toFixed(1) + " jars against " + T.newcomer.jars1.toFixed(1));
ok("a keeper can keep a hive for four years", T.keeper.y4 >= N * 0.8, T.keeper.y4 + "/" + N);
console.log("\n──  there is always something more to be good at");
ok("keeping to one kind of flower brings home more than not", T.master.jars1 > T.keeper.jars1, T.master.jars1.toFixed(1) + " jars against " + T.keeper.jars1.toFixed(1));
ok("a newcomer grants some of the year's wishes without trying", T.newcomer.wishes1 >= 1.5, T.newcomer.wishes1.toFixed(1) + " of 5");
ok("care grants more of them", T.keeper.wishes1 > T.toddler.wishes1, T.keeper.wishes1.toFixed(1) + " against " + T.toddler.wishes1.toFixed(1));
ok("and nobody grants them all", T.master.wishes1 <= 4.5 && T.keeper.wishes1 <= 4.5, T.keeper.wishes1.toFixed(1) + " and " + T.master.wishes1.toFixed(1) + " of 5");
ok("a keeper earns nearly three stars a year, a newcomer nearly two", T.keeper.stars1 >= 2.5 && T.newcomer.stars1 <= 2.4 && T.newcomer.stars1 >= 1.3, T.keeper.stars1.toFixed(1) + " and " + T.newcomer.stars1.toFixed(1));
ok("a keeper is still keeping hives in the sixth year", long.y6 >= long.n * 0.85, long.y6 + "/" + long.n);
ok("but nobody keeps one for ever", long.y12 <= long.n * 0.9, long.y12 + "/" + long.n + " reach the twelfth");
console.log("\n──  and for everybody");
ok("the gentle game does not lose the hive", gentle.y2 === N, gentle.y2 + "/" + N);
ok("a wide screen is the same game", wide.y1 >= wide.n * 0.9, wide.y1 + "/" + wide.n);

console.log(fails ? "\n" + fails + " failed\n" : "\nall good\n");
process.exit(fails ? 1 : 0);
