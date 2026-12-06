/* The Chess Room — a face across the board.
   Each coach on the ladder is a little plant in a pot with a face, drawn
   here in its own small WebGL canvas next to its name: an acorn in its
   cap, a sprout with two leaves, a clover, a fern, a stem of bamboo in a
   headband, a cactus with a flower and a frown, a pine in tiers, and an
   old oak in spectacles. What each one looks like is data (cast.js,
   `look`); this file knows how to build those shapes and how they move.

   How they are made to look:
   - turned shapes with smooth profiles, each painted in two tones from
     its foot to its crown, with a pattern where the plant has one (the
     scales on an acorn's cap, a cactus's ribs, the veins of a leaf, the
     grain of bark);
   - lit like a vinyl toy in a window: a warm key, shadows that go cool
     rather than black, a bright rim from behind so the silhouette lifts
     off whatever it stands in front of, a soft sheen, and a little
     darkness where the plant meets its pot;
   - eyes with an iris, a pupil that opens and closes with what it
     feels, two catchlights, and real lids that come down over them;
     brows; a mouth that smiles in a line and opens with a tongue in it;
   - two arms, in whatever that plant has for arms (leaves, twigs, a
     cactus's own, an acorn's two small hands), and a shadow on the
     ground under the pot.

   How they are made to move:
   - nothing snaps. What a face is asked to do is a pose; the pose is
     chased by springs, so it arrives a touch late, goes a touch too far
     and settles, and two things asked for at once blend;
   - what grows on top follows the body rather than moving with it: a
     cap flops, leaves trail, a pine's tiers whip one after another;
   - a hop squashes as it lands and stretches as it leaves;
   - awake, it is never quite still: it breathes, its eyes wander and
     come back, something twitches now and then;
   - each has its own way of doing each thing: its habit (a bounce, a
     wave, a twirl, a sway, a bow, a tap, a tick, a nod), and what its
     hands and its top do when it is pleased or put out;
   - and a feeling is seen round it as well as on it: sparks when it is
     delighted, a tear when it has lost, marks of surprise, the dots of
     a thought.

   It costs very little and sleeps when it can. The canvas is small, the
   shapes are a few thousand triangles, and the loop only runs while
   something is moving: a reaction, a line being said, the coach
   thinking, a spring still settling. Between those it holds still and
   wakes for a blink every few seconds. With reduced motion it holds
   still altogether (it still changes expression, and still blinks, which
   is not motion so much as being alive).

   No WebGL, no face: create() returns null and the room shows the
   coach's emoji instead. */
(function (root) {
"use strict";

/* ---------- a little linear algebra ---------- */
function m4() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
function mul(a, b) {
  var o = new Array(16);
  for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
function T(x, y, z) { var m = m4(); m[12] = x; m[13] = y; m[14] = z; return m; }
function S(x, y, z) { var m = m4(); m[0] = x; m[5] = y == null ? x : y; m[10] = z == null ? x : z; return m; }
function RX(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }
function RY(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }
function RZ(a) { var c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
function chain() { var m = arguments[0]; for (var i = 1; i < arguments.length; i++) m = mul(m, arguments[i]); return m; }
function persp(fov, asp, n, f) {
  var t = 1 / Math.tan(fov / 2), nf = 1 / (n - f);
  return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0];
}
function look(e, c, u) {
  var zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], zl = Math.hypot(zx, zy, zz);
  zx /= zl; zy /= zl; zz /= zl;
  var xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx, xl = Math.hypot(xx, xy, xz);
  xx /= xl; xy /= xl; xz /= xl;
  var yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
          -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
}
function nrm3(m) {
  var a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
  var A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  var det = a * A + b * B + c * C || 1e-9, k = 1 / det;
  return [A * k, B * k, C * k,
          -(b * i - c * h) * k, (a * i - c * g) * k, -(a * h - b * g) * k,
          (b * f - c * e) * k, -(a * f - c * d) * k, (a * e - b * d) * k];
}
function hex3(h) { var n = parseInt(String(h).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
var WHITE = [1, 1, 1], BLACK = [0, 0, 0];
function lighter(c, t) { return mix3(c, WHITE, t); }
function darker(c, t) { return mix3(c, BLACK, t); }
/* a number between 0 and 1 from a number, the same one every time */
function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

/* ---------- shapes ----------
   Everything is a lathe (a profile turned round the y axis), a flat
   leaf, or a few small flat shapes, built once and placed by a matrix.
   A profile is [radius, y] pairs from the bottom up. Every vertex also
   carries where on its shape it is (u round or across, v along), which
   is what the paint goes by. */
function smooth(p, sub) {
  var out = [];
  for (var i = 0; i < p.length - 1; i++) {
    var p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(p.length - 1, i + 2)];
    for (var j = 0; j < sub; j++) {
      var t = j / sub, t2 = t * t, t3 = t2 * t, o = [0, 0];
      for (var k = 0; k < 2; k++) {
        o[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      }
      out.push([Math.max(1e-4, o[0]), o[1]]);
    }
  }
  out.push(p[p.length - 1].slice());
  return out;
}
/* how wide a profile is at a height */
function radiusAt(prof, y) {
  var best = 0;
  for (var i = 0; i < prof.length - 1; i++) {
    var a = prof[i], b = prof[i + 1], lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]);
    if (y < lo || y > hi) continue;
    var t = hi - lo < 1e-6 ? 0 : (y - a[1]) / (b[1] - a[1]);
    best = Math.max(best, a[0] + (b[0] - a[0]) * t);
  }
  return best || prof[prof.length - 1][0];
}
/* ribs: the radius swells and narrows `ribs` times round, by `amp` */
function lathe(prof, segs, ribs, amp) {
  var pos = [], nrm = [], uv = [], idx = [], n = prof.length;
  for (var i = 0; i < n; i++) {
    var p0 = prof[Math.max(0, i - 1)], p1 = prof[Math.min(n - 1, i + 1)];
    var dr = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dr, dy) || 1;
    var nr = dy / l, ny = -dr / l;
    for (var s = 0; s <= segs; s++) {
      var a = s / segs * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      var r = prof[i][0] * (ribs ? 1 + amp * Math.cos(ribs * a) : 1);
      pos.push(r * ca, prof[i][1], r * sa);
      nrm.push(nr * ca, ny, nr * sa);
      uv.push(s / segs, i / (n - 1));
    }
  }
  for (var j = 0; j < n - 1; j++) for (var k = 0; k < segs; k++) {
    var q = j * (segs + 1) + k, w = q + segs + 1;
    idx.push(q, w, q + 1, q + 1, w, w + 1);
  }
  return { pos: pos, nrm: nrm, uv: uv, idx: idx };
}
function sphereProf(r, rings, squashBot) {
  var p = [];
  for (var i = 0; i <= rings; i++) {
    var a = -Math.PI / 2 + Math.PI * i / rings;
    var y = Math.sin(a) * r;
    p.push([Math.max(1e-4, Math.cos(a) * r), y < 0 && squashBot ? y * squashBot : y]);
  }
  return p;
}
function domeProf(rings) {
  var p = [];
  for (var i = 0; i <= rings; i++) { var a = Math.PI / 2 * i / rings; p.push([Math.max(1e-4, Math.cos(a)), Math.sin(a)]); }
  return p;
}
function torus(R, r, segs, rings) {
  var pos = [], nrm = [], uv = [], idx = [];
  for (var j = 0; j <= rings; j++) {
    var v = j / rings * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v);
    for (var i = 0; i <= segs; i++) {
      var u = i / segs * Math.PI * 2, cu = Math.cos(u), su = Math.sin(u);
      pos.push((R + r * cv) * cu, r * sv, (R + r * cv) * su);
      nrm.push(cv * cu, sv, cv * su);
      uv.push(i / segs, j / rings);
    }
  }
  for (var b = 0; b < rings; b++) for (var a2 = 0; a2 < segs; a2++) {
    var q = b * (segs + 1) + a2, w = q + segs + 1;
    idx.push(q, w, q + 1, q + 1, w, w + 1);
  }
  return { pos: pos, nrm: nrm, uv: uv, idx: idx };
}
/* a leaf: flat in the xy plane, its foot at the origin, its tip at y = 1,
   cupped a little so the light runs along it, curled back toward the
   tip; both faces. shape: "leaf" a pointed oval, "round" a seed-leaf or
   a petal, "frond" lobed down both sides, "ribbon" a strip */
function leaf(o) {
  var pos = [], nrm = [], uv = [], idx = [], L = o.L || 14, W = 6, w = o.w, cup = o.cup || 0, curl = o.curl || 0;
  for (var i = 0; i <= L; i++) {
    var t = i / L, half;
    if (o.shape === "round") half = w * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.62);
    else if (o.shape === "frond") half = w * Math.sin(Math.PI * Math.pow(t, 0.62)) * (0.5 + 0.5 * Math.abs(Math.sin(t * Math.PI * 7)));
    else if (o.shape === "ribbon") half = w * (1 - 0.25 * t) * (t > 0.9 ? 1 - (t - 0.9) * 4 : 1);
    else half = w * Math.sin(Math.PI * Math.pow(t, 0.8));
    half = Math.max(half, 0.0005);
    for (var j = 0; j <= W; j++) {
      var u = j / W * 2 - 1, x = u * half, z = cup * (u * u) * half - curl * t * t;
      pos.push(x, t, z);
      var nx = -2 * cup * u, ny = 2 * curl * t, nl = Math.hypot(nx, ny, 1);
      nrm.push(nx / nl, ny / nl, 1 / nl);
      uv.push(j / W, t);
    }
  }
  for (var a = 0; a < L; a++) for (var b = 0; b < W; b++) {
    var q = a * (W + 1) + b, w2 = q + W + 1;
    idx.push(q, w2, q + 1, q + 1, w2, w2 + 1);
    idx.push(q, q + 1, w2, q + 1, w2 + 1, w2);
  }
  return { pos: pos, nrm: nrm, uv: uv, idx: idx };
}
/* a flat shape from its outline, as a fan from a point inside it: its
   foot at the origin, y up, domed a little; both faces. v runs from the
   middle (0) to the edge (1) */
function fan(outline, cx, cy, dome) {
  var pos = [cx, cy, dome], nrm = [0, 0, 1], uv = [0.5, 0], idx = [], n = outline.length;
  for (var i = 0; i < n; i++) {
    pos.push(outline[i][0], outline[i][1], 0);
    var dx = outline[i][0] - cx, dy = outline[i][1] - cy, l = Math.hypot(dx, dy) || 1;
    nrm.push(dx / l * 0.45, dy / l * 0.45, 0.8);
    uv.push(i / n, 1);
  }
  for (var k = 0; k < n; k++) {
    var a = 1 + k, b = 1 + (k + 1) % n;
    idx.push(0, a, b, 0, b, a);
  }
  return { pos: pos, nrm: nrm, uv: uv, idx: idx };
}
function heartShape() {
  var pts = [], N = 40;
  for (var i = 0; i < N; i++) {
    var a = i / N * Math.PI * 2, s = Math.sin(a);
    var x = 16 * s * s * s, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    pts.push([x / 29, (y + 17) / 29]);
  }
  return fan(pts, 0, 0.56, 0.08);
}
function starShape(points, inner) {
  var pts = [];
  for (var i = 0; i < points * 2; i++) {
    var a = i / (points * 2) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? inner : 1;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return fan(pts, 0, 0, 0.12);
}

/* the bodies, by name (cast.js look.body): each a profile (control
   points, smoothed when it is built), where on it the face sits (fy) and
   how far out it is there (fr, measured off the profile itself), and how
   many ribs it has, if it has any */
var BODIES = {
  acorn:    { prof: [[0.02, -0.5], [0.22, -0.47], [0.35, -0.30], [0.41, -0.06], [0.40, 0.14], [0.33, 0.27], [0.2, 0.33]], fy: -0.10, sub: 4 },
  seed:     { prof: [[0.02, -0.5], [0.25, -0.46], [0.39, -0.24], [0.42, 0.02], [0.35, 0.25], [0.19, 0.38], [0.03, 0.42]], fy: -0.02, sub: 4 },
  round:    { prof: sphereProf(0.43, 14, 0.85).map(function (p) { return [p[0], p[1] - 0.12]; }), fy: -0.07, sub: 1 },
  tall:     { prof: [[0.02, -0.5], [0.27, -0.47], [0.345, -0.22], [0.35, 0.22], [0.29, 0.47], [0.14, 0.58], [0.02, 0.60]], fy: 0.09, sub: 4 },
  segments: { prof: [[0.02, -0.5], [0.265, -0.5], [0.27, -0.16], [0.30, -0.125], [0.27, -0.09], [0.27, 0.27], [0.30, 0.305], [0.27, 0.34],
                     [0.27, 0.60], [0.25, 0.655], [0.16, 0.675], [0.02, 0.68]], fy: 0.10, sub: 2 },
  cactus:   { prof: [[0.02, -0.5], [0.29, -0.48], [0.33, -0.22], [0.335, 0.36], [0.28, 0.57], [0.14, 0.67], [0.02, 0.69]], fy: 0.13, sub: 4, ribs: 11, amp: 0.035 },
  cone:     { prof: [[0.02, -0.5], [0.44, -0.47], [0.47, -0.36], [0.36, -0.14], [0.14, 0.10], [0.03, 0.16]], fy: -0.20, sub: 3, ribs: 9, amp: 0.03 },
  trunk:    { prof: [[0.02, -0.5], [0.40, -0.5], [0.34, -0.24], [0.31, 0.14], [0.35, 0.34], [0.42, 0.42]], fy: -0.05, sub: 4 }
};
Object.keys(BODIES).forEach(function (k) {
  var b = BODIES[k];
  b.line = b.sub > 1 ? smooth(b.prof, b.sub) : b.prof;
  b.fr = radiusAt(b.line, b.fy) * (b.ribs ? 1 + b.amp : 1);
});
/* what a plant has for arms when its look does not say (cast.js look.arms) */
var ARMS = { cap: "nub", sprout: "leaf", clover: "leaf", fronds: "leaf", leaves: "leaf", flower: "cactus", tip: "leaf", crown: "twig" };

/* ---------- the shader ----------
   A vinyl toy in a window: a warm key from the upper left with the
   light wrapped well round, shadows that turn cool instead of black, a
   warm bounce from the pot below, a bright rim from behind so the
   silhouette lifts off whatever it is in front of, a broad soft sheen
   and a tight highlight on anything shiny. Paint is two tones along the
   shape (uCol at v = 0, uCol2 at v = 1) with a pattern over it:
     1 scales (an acorn's cap)   2 ribs (down a cactus)   3 veins (a leaf)
     4 bark (rings and grain)    5 a band (round a pot)   9 a shadow on the ground */
var VS = [
  "attribute vec3 aPos; attribute vec3 aNrm; attribute vec2 aUV;",
  "uniform mat4 uVP, uM; uniform mat3 uN;",
  "varying vec3 vN; varying vec3 vW; varying vec2 vUV;",
  "void main(){ vec4 w = uM * vec4(aPos, 1.0); vW = w.xyz; vN = uN * aNrm; vUV = aUV; gl_Position = uVP * w; }"].join("\n");
var FS = [
  "precision mediump float;",
  "uniform vec3 uCol, uCol2, uEye; uniform float uShine, uGlow, uAlpha, uPat, uOcc;",
  "varying vec3 vN; varying vec3 vW; varying vec2 vUV;",
  "void main(){",
  "  if (uPat > 8.5) { float r = vUV.y; gl_FragColor = vec4(uCol, uAlpha * (1.0 - smoothstep(0.15, 1.0, r))); return; }",
  "  vec3 N = normalize(vN); vec3 V = normalize(uEye - vW);",
  "  if (dot(N, V) < 0.0) N = -N;",
  "  vec3 base = mix(uCol, uCol2, smoothstep(0.0, 1.0, vUV.y));",
  "  float p = 0.0;",
  "  if (uPat > 0.5 && uPat < 1.5) {",
  "    float a = vUV.x * 16.0, b = vUV.y * 4.5;",
  "    p = max(smoothstep(0.36, 0.5, abs(fract(a + b) - 0.5)), smoothstep(0.36, 0.5, abs(fract(a - b) - 0.5)));",
  "    base *= 1.0 - 0.26 * p;",
  "  } else if (uPat > 1.5 && uPat < 2.5) {",
  "    p = smoothstep(0.30, 0.5, abs(fract(vUV.x * 11.0 + 0.5) - 0.5));",
  "    base *= 1.0 - 0.20 * p;",
  "  } else if (uPat > 2.5 && uPat < 3.5) {",
  "    float m = 1.0 - smoothstep(0.0, 0.07, abs(vUV.x - 0.5));",
  "    float s = 1.0 - smoothstep(0.0, 0.16, abs(fract(vUV.y * 5.0 - abs(vUV.x - 0.5) * 2.4) - 0.5));",
  "    p = max(m, s * 0.55) * smoothstep(0.02, 0.2, vUV.y);",
  "    base = mix(base, base * 1.28 + 0.05, p * 0.55);",
  "  } else if (uPat > 3.5 && uPat < 4.5) {",
  "    p = smoothstep(0.34, 0.5, abs(fract(vUV.x * 9.0 + sin(vUV.y * 21.0) * 0.12) - 0.5));",
  "    base *= 1.0 - 0.20 * p;",
  "  } else if (uPat > 4.5 && uPat < 5.5) {",
  "    p = smoothstep(0.50, 0.53, vUV.y) * (1.0 - smoothstep(0.66, 0.69, vUV.y));",
  "    base = mix(base, base * 1.22 + 0.06, p);",
  "  }",
  "  vec3 L = normalize(vec3(-0.5, 0.8, 0.75));",
  "  float d = smoothstep(-0.38, 0.88, dot(N, L));",
  "  vec3 c = mix(base * vec3(0.50, 0.44, 0.64), base * vec3(1.13, 1.07, 0.98), d);",
  "  c += base * vec3(0.24, 0.13, 0.05) * max(-N.y, 0.0);",
  "  c += base * vec3(0.04, 0.07, 0.13) * max(N.y, 0.0);",
  "  float fr = pow(1.0 - max(dot(N, V), 0.0), 2.6);",
  "  float back = smoothstep(-0.25, 0.85, dot(N, normalize(vec3(0.72, 0.42, -0.42))));",
  "  c += vec3(1.0, 0.92, 0.76) * fr * (0.16 + 0.50 * back);",
  "  float nh = max(dot(N, normalize(L + V)), 0.0);",
  "  c += vec3(1.0, 0.98, 0.94) * (pow(nh, 7.0) * 0.07 + pow(nh, mix(26.0, 90.0, clamp(uShine, 0.0, 1.0))) * uShine);",
  "  c *= mix(1.0, 0.52 + 0.48 * smoothstep(-0.66, -0.22, vW.y), uOcc);",
  "  float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(g), c, 1.14);",
  "  c = mix(c, base, uGlow);",
  "  gl_FragColor = vec4(c, uAlpha);",
  "}"].join("\n");

var REDUCED = false;
try { REDUCED = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) {}

/* the things about a pose that are chased rather than set: how stiff
   the spring is, and how much it is damped (less is bouncier) */
var SPRINGS = {
  hop: [260, 22], sq: [320, 17], lx: [110, 13], lz: [110, 12], spin: [90, 15], pop: [95, 8.5],
  topX: [55, 5.5], topZ: [55, 5.0], topY: [150, 9],
  armL: [150, 12], armR: [150, 12], armLf: [130, 13], armRf: [130, 13],
  lid: [420, 30], lidLo: [260, 22], tilt: [200, 20], browY: [240, 18], browA: [220, 18],
  open: [420, 24], curve: [200, 16], wide: [240, 20], pupil: [180, 18], eye: [260, 15], alive: [14, 7.5], bloom: [60, 9], droop: [60, 10]
};
var REST = { hop: 0, sq: 1, lx: 0, lz: 0, spin: 0, pop: 1, topX: 0, topZ: 0, topY: 0, armL: -1.12, armR: -1.12, armLf: 0, armRf: 0,
             lid: 1, lidLo: 0, tilt: 0, browY: 0, browA: 0, open: 0, curve: 0.38, wide: 1, pupil: 1, eye: 1, alive: 0, bloom: 0.75, droop: 0 };

function create(canvas, opts) {
  opts = opts || {};
  var gl = null;
  try { gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true }) ||
             canvas.getContext("experimental-webgl", { alpha: true, antialias: true, premultipliedAlpha: true }); } catch (e) { gl = null; }
  if (!gl) return null;

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  var U = {}, names = ["uVP", "uM", "uN", "uCol", "uCol2", "uEye", "uShine", "uGlow", "uAlpha", "uPat", "uOcc"];
  names.forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
  var aPos = gl.getAttribLocation(prog, "aPos"), aNrm = gl.getAttribLocation(prog, "aNrm"), aUV = gl.getAttribLocation(prog, "aUV");

  var meshes = [];
  function upload(g) {
    var n = g.pos.length / 3, data = new Float32Array(n * 8);
    for (var i = 0; i < n; i++) {
      data[i * 8] = g.pos[i * 3]; data[i * 8 + 1] = g.pos[i * 3 + 1]; data[i * 8 + 2] = g.pos[i * 3 + 2];
      data[i * 8 + 3] = g.nrm[i * 3]; data[i * 8 + 4] = g.nrm[i * 3 + 1]; data[i * 8 + 5] = g.nrm[i * 3 + 2];
      data[i * 8 + 6] = g.uv[i * 2]; data[i * 8 + 7] = g.uv[i * 2 + 1];
    }
    var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.idx), gl.STATIC_DRAW);
    var m = { vb: vb, ib: ib, n: g.idx.length };
    meshes.push(m);
    return m;
  }
  /* the shared shapes */
  var SPH = upload(lathe(sphereProf(1, 16), 24));
  var DOME = upload(lathe(domeProf(10), 22));
  var CYL = upload(lathe([[0.001, 0], [1, 0], [1, 1], [0.001, 1]], 18));
  var CONE = upload(lathe([[0.001, 0], [1, 0], [0.001, 1]], 18));
  var POT = upload(lathe([[0.001, -1.0], [0.29, -1.0], [0.305, -0.97], [0.36, -0.63], [0.405, -0.61], [0.425, -0.57], [0.425, -0.5], [0.40, -0.47], [0.375, -0.48], [0.36, -0.52], [0.001, -0.52]], 30));
  var SAUCER = upload(lathe([[0.001, -1.045], [0.36, -1.045], [0.395, -1.02], [0.40, -0.985], [0.36, -0.975], [0.001, -0.975]], 30));
  var DISC = upload(lathe([[0.0001, 0], [1, 0]], 24));
  var LEAF = upload(leaf({ w: 0.30, cup: 0.4, curl: 0.12 }));
  var ROUND = upload(leaf({ w: 0.40, cup: 0.3, curl: 0.16, shape: "round" }));
  var FROND = upload(leaf({ w: 0.24, cup: 0.3, curl: 0.42, shape: "frond", L: 28 }));
  var RIBBON = upload(leaf({ w: 0.5, cup: 0, curl: 0, shape: "ribbon", L: 6 }));
  var HEART = upload(heartShape());
  var STAR = upload(starShape(4, 0.34));
  var RING = upload(torus(1, 0.08, 22, 8));
  var CAP = upload(lathe(smooth([[0.415, -0.035], [0.475, 0.0], [0.465, 0.07], [0.40, 0.16], [0.27, 0.235], [0.12, 0.275], [0.02, 0.285]], 3), 28));
  var TIER = upload(lathe(smooth([[0.02, 0.0], [0.92, 0.0], [1.0, 0.07], [0.78, 0.26], [0.42, 0.62], [0.06, 0.98], [0.01, 1.0]], 3), 26, 9, 0.07));
  var bodies = {};

  var A = { canvas: canvas, gl: gl, look: null, id: null };
  var st = {
    t0: 0, mood: "idle", moodAt: 0, moodMs: 0, talkUntil: 0, talkRate: 10, base: "calm", quirk: null, quirkAt: 0, quirkMs: 0,
    gx: 0, gy: 0, lx: 0, ly: 0, blinkAt: 0, blink2: false, awakeUntil: 0, raf: 0, timer: 0,
    lookAt: -1e9, glanceAt: 0, glanceX: 0, glanceY: 0, glanceUntil: 0, fidgetAt: 0, enterAt: -1e9, last: 0
  };
  /* the springs: where each is (x), how fast it is going (v) */
  var sp = {};
  Object.keys(SPRINGS).forEach(function (k) { sp[k] = { x: REST[k], v: 0 }; });
  var goal = {};

  /* ---------- what it is asked to do, as a pose ---------- */
  function now() { return (root.performance ? performance.now() : Date.now()); }
  /* how far into its habit the face is */
  function quirkAmount(t) {
    if (!st.quirk) return 0;
    var e = t * 1000 - st.quirkAt;
    if (e < 0 || e > st.quirkMs) return 0;
    return Math.min(1, e / 160, (st.quirkMs - e) / 220);
  }
  /* how far into its mood the face is: up quickly, then easing out */
  function moodAmount(t) {
    if (st.mood === "idle") return 0;
    var e = t * 1000 - st.moodAt;
    /* with nothing allowed to move, a mood is simply there, and then simply gone */
    if (REDUCED || opts.fixed) return !st.moodMs || e <= st.moodMs ? 1 : 0;
    if (!st.moodMs) return Math.min(1, e / 200);
    if (e > st.moodMs) return 0;
    var up = Math.min(1, e / 180), down = Math.min(1, (st.moodMs - e) / 400);
    return Math.min(up, down);
  }
  /* a hop: 0 on the ground, 1 at the top, f times a second, with a
     moment on the ground between hops to gather */
  function hopAt(t, f) {
    var ph = (t * f) % 1;
    return ph < 0.18 ? 0 : Math.sin(Math.PI * (ph - 0.18) / 0.82);
  }
  function pose(t) {
    var g = goal, k;
    for (k in REST) g[k] = REST[k];
    var m = st.mood, ma = moodAmount(t), bs = st.base, awake = now() < st.awakeUntil;
    var still = REDUCED || opts.fixed;
    g.alive = awake && !still ? 1 : 0;
    var al = sp.alive.x;
    /* breathing, a slow sway, hands that are never quite still */
    if (!still) {
      g.sq += Math.sin(t * 2.1) * 0.012 * al;
      g.lz += Math.sin(t * 0.9) * 0.03 * al;
      g.armL += Math.sin(t * 1.7) * 0.05 * al; g.armR += Math.sin(t * 1.7 + 1.3) * 0.05 * al;
    }
    var h;
    if (m === "happy") {
      h = still ? 0 : hopAt(t, 2.3);
      g.hop += h * 0.10 * ma; g.sq += (h * 0.07 - (1 - h) * 0.06) * ma;
      g.curve = 0.95; g.lidLo = 0.34 * ma; g.pupil = 1.1; g.browY = 0.25 * ma;
      g.armL = REST.armL + (1.55 + (still ? 0 : Math.sin(t * 9) * 0.25)) * ma; g.armR = REST.armR + (1.55 - (still ? 0 : Math.sin(t * 9) * 0.25)) * ma;
    } else if (m === "win") {
      h = still ? 0 : hopAt(t, 2.0);
      g.hop += h * 0.15 * ma; g.sq += (h * 0.09 - (1 - h) * 0.08) * ma;
      g.curve = 1; g.open = 0.55 * ma; g.wide = 1.25; g.lidLo = 0.42 * ma; g.pupil = 1.15; g.browY = 0.4 * ma;
      g.armL = REST.armL + (2.25 + (still ? 0 : Math.sin(t * 11) * 0.3)) * ma; g.armR = REST.armR + (2.25 + (still ? 0 : Math.sin(t * 11 + 2) * 0.3)) * ma;
    } else if (m === "gleeful") {
      h = still ? 0 : hopAt(t, 2.7);
      g.hop += h * 0.15 * ma; g.sq += (h * 0.09 - (1 - h) * 0.09) * ma;
      if (!still) g.lz += Math.sin(t * 6.5) * 0.13 * ma;
      g.curve = 1; g.open = 0.7 * ma; g.wide = 1.3; g.lid = 1 - 0.95 * ma; g.browY = 0.45 * ma;
      g.armL = REST.armL + (2.1 + (still ? 0 : Math.sin(t * 13) * 0.4)) * ma; g.armR = REST.armR + (2.1 - (still ? 0 : Math.sin(t * 13) * 0.4)) * ma;
    } else if (m === "shocked") {
      g.hop += 0.09 * ma * ma; g.sq += 0.15 * ma;
      g.eye = 1 + 0.36 * ma; g.pupil = 1 - 0.45 * ma; g.browY = 0.9 * ma; g.browA = -0.3 * ma;
      g.open = 1.0 * ma; g.wide = 0.72; g.curve = 0;
      g.armL = REST.armL + 1.9 * ma; g.armR = REST.armR + 1.9 * ma; g.armLf = 0.3 * ma; g.armRf = 0.3 * ma;
    } else if (m === "surprised") {
      g.sq += 0.07 * ma; g.eye = 1 + 0.17 * ma; g.pupil = 1 - 0.2 * ma; g.browY = 0.6 * ma;
      g.open = 0.85 * ma; g.wide = 0.7; g.curve = 0;
      g.armL = REST.armL + 0.9 * ma; g.armR = REST.armR + 0.9 * ma;
    } else if (m === "think") {
      g.lz += 0.16 * ma; g.browY = 0.3 * ma; g.browA = 0.2 * ma;
      g.open = 0.22; g.wide = 0.55; g.curve = 0.1;
      g.armR = REST.armR + (1.25 + (still ? 0 : Math.max(0, Math.sin(t * 7)) * 0.16)) * ma; g.armRf = 0.9 * ma;
    } else if (m === "sad" || m === "lose") {
      var deep = m === "lose" ? 1.25 : 1;
      g.lx += 0.2 * ma * deep; g.lid = 1 - 0.36 * ma * deep; g.tilt = 0.45 * ma; g.browA = -0.5 * ma; g.browY = -0.1 * ma;
      g.curve = -0.75 * (0.35 + 0.65 * ma) * Math.min(1.15, deep); g.pupil = 0.92;
      g.armL = REST.armL - 0.22 * ma; g.armR = REST.armR - 0.22 * ma; g.armLf = 0.35 * ma; g.armRf = 0.35 * ma;
      g.droop = 0.55 * ma * deep; g.bloom = 0.75 - 0.6 * ma;
    }
    /* the standing temper, when nothing else is going on */
    if (m === "idle" || m === "think") {
      if (bs === "nervous") {
        g.browA = -0.42; g.browY += 0.2; if (m === "idle") g.curve = -0.12;
        g.armL = REST.armL + 0.45; g.armR = REST.armR + 0.45; g.armLf = 0.5; g.armRf = 0.5;
        if (awake && !still) { g.armL += Math.sin(t * 31) * 0.05; g.armR += Math.sin(t * 27) * 0.05; }
      } else if (bs === "smug") {
        g.lid = Math.min(g.lid, 0.58); g.lx -= 0.07; if (!still) g.lz += Math.sin(t * 0.9) * 0.02 * al;
        if (m === "idle") g.curve = 0.7;
        g.browY += 0.2; g.armL = REST.armL + 0.5; g.armR = REST.armR + 0.5; g.armLf = -0.25; g.armRf = -0.25;
        g.bloom = 1;
      }
    }
    /* talking: the mouth, a nod with each few syllables, the hands */
    if (st.talkUntil && t * 1000 < st.talkUntil) {
      var syl = t * st.talkRate, beat = Math.max(0, Math.sin(syl * Math.PI));
      var vis = hash(Math.floor(syl));
      g.open = Math.max(g.open, beat * (0.45 + 0.5 * vis) + 0.12);
      g.wide = (g.wide === 1 ? 0.8 + 0.5 * hash(Math.floor(syl) + 9) : g.wide);
      if (!still && m !== "sad" && m !== "lose") {
        g.lx += Math.sin(syl * Math.PI * 0.5) * 0.035;
        if (m === "idle") { g.armL += 0.35 + Math.sin(syl * 1.1) * 0.3; g.armR += 0.35 + Math.sin(syl * 1.1 + 2) * 0.3; }
      }
    }
    /* the coach's own little habit: a bounce, a wave, a twirl, a bow… */
    var q = quirkAmount(t), qk = st.quirk;
    if (q > 0 && !still) {
      var qp = Math.min(1, (t * 1000 - st.quirkAt) / st.quirkMs);
      if (qk === "bounce") {
        h = Math.abs(Math.sin(qp * Math.PI * 4));
        g.hop += h * 0.13 * q; g.sq += (h * 0.08 - (1 - h) * 0.07) * q;
        g.armL += 1.3 * q; g.armR += 1.3 * q;
      } else if (qk === "wave") {
        g.armR = REST.armR + (2.3 + Math.sin(t * 16) * 0.42) * q; g.armRf = 0.15 * q; g.lz += -0.09 * q;
        g.curve = Math.max(g.curve, 0.9);
      } else if (qk === "spin") {
        g.spin = (0.5 - 0.5 * Math.cos(qp * Math.PI)) * Math.PI * 2;
        g.armL = REST.armL + 1.15 * q; g.armR = REST.armR + 1.15 * q; g.hop += Math.sin(qp * Math.PI) * 0.06;
      } else if (qk === "sway") {
        g.lz += Math.sin(qp * Math.PI * 2) * 0.34 * q;
        g.armL += (0.8 + Math.sin(qp * Math.PI * 2) * 0.7) * q; g.armR += (0.8 - Math.sin(qp * Math.PI * 2) * 0.7) * q;
      } else if (qk === "bow") {
        g.lx += Math.sin(qp * Math.PI) * 0.46; g.lid = Math.min(g.lid, 1 - 0.8 * Math.sin(qp * Math.PI));
        g.armL = REST.armL - 0.3 * q; g.armR = REST.armR - 0.3 * q; g.armLf = 0.5 * q; g.armRf = 0.5 * q;
      } else if (qk === "nod") {
        g.lx += Math.max(0, Math.sin(qp * Math.PI * 4)) * 0.17 * q; g.lidLo = Math.max(g.lidLo, 0.3 * q); g.curve = Math.max(g.curve, 0.8);
      } else if (qk === "tap") {
        g.lz += Math.sin(t * 34) * 0.045 * q; g.browA = Math.max(g.browA, 0.45 * q); g.browY -= 0.15 * q;
        g.armL = REST.armL + (0.7 + Math.max(0, Math.sin(t * 17)) * 0.5) * q; g.armLf = 0.6 * q;
      } else if (qk === "tick") {
        g.hop += Math.abs(Math.sin(t * 16)) * 0.02 * q; g.lz += (Math.sin(t * 14) > 0 ? 0.05 : -0.05) * q;
        g.browY += 0.2 * q;
      }
    }
    /* arriving: up out of the pot, hands in the air */
    var en = t * 1000 - st.enterAt;
    if (en >= 0 && en < 900 && !still) { g.armL = REST.armL + 2.1; g.armR = REST.armR + 2.1; g.curve = 1; g.browY = 0.4; }
    /* a blink is not chased: lids are quicker than springs */
    return g;
  }
  /* chase the pose: a step of every spring */
  function chase(dt, snap) {
    var k, s, c, a, moving = false;
    if (snap) {
      for (k in SPRINGS) { s = sp[k]; s.x = goal[k]; s.v = 0; }
      /* what follows the body has caught up with it */
      sp.topX.x = 0; sp.topZ.x = 0; sp.topY.x = 0;
      return false;
    }
    var steps = dt > 0.02 ? 2 : 1, h = dt / steps;
    for (var i = 0; i < steps; i++) {
      /* the top is not posed: it is dragged, by how the body is moving */
      goal.topX = -sp.lx.v * 0.085; goal.topZ = -sp.lz.v * 0.085 - sp.spin.v * 0.012; goal.topY = -sp.hop.v * 0.035;
      for (k in SPRINGS) {
        s = sp[k]; c = SPRINGS[k];
        a = c[0] * (goal[k] - s.x) - c[1] * s.v;
        s.v += a * h; s.x += s.v * h;
      }
    }
    for (k in SPRINGS) { s = sp[k]; if (Math.abs(s.v) > 0.012 || Math.abs(goal[k] - s.x) > 0.004) { moving = true; break; } }
    return moving;
  }

  /* ---------- the plant and the face, as a list of things to draw ---------- */
  var draws = [];
  /* o: { c2 (the colour at the far end), shine, alpha, glow, pat, occ } */
  function put(mesh, M, col, o) {
    o = o || {};
    draws.push({ mesh: mesh, M: M, col: col, col2: o.c2 || col, shine: o.shine || 0, alpha: o.alpha == null ? 1 : o.alpha,
                 glow: o.glow || 0, pat: o.pat || 0, occ: o.occ == null ? 0 : o.occ });
  }
  function build(t) {
    draws.length = 0;
    var L = A.look; if (!L) return;
    var body = BODIES[L.body] || BODIES.seed;
    var bm = bodies[L.body] || (bodies[L.body] = upload(lathe(body.line, 30, body.ribs, body.amp)));
    var c1 = hex3(L.col), c2 = hex3(L.col2 || L.col), pot = hex3(L.pot || "#c8663d");
    var hop = Math.max(0, sp.hop.x), sq = clamp(sp.sq.x, 0.7, 1.35), pop = clamp(sp.pop.x, 0, 1.3);
    var shake = 0;
    if (!REDUCED && !opts.fixed && (st.mood === "idle" || st.mood === "think") && st.base === "nervous" && now() < st.awakeUntil) {
      shake = Math.sin(t * 43) * 0.009 + Math.sin(t * 29) * 0.005;
    }
    /* the shadow on the ground: smaller and fainter the higher the hop */
    var lift = hop * 0.3;
    put(DISC, chain(T(0.03, -1.046, 0), S(0.62 - hop * 0.6, 1, 0.34 - hop * 0.3)), [0.05, 0.03, 0.06], { alpha: 0.42 - hop * 0.9, pat: 9 });
    /* the pot, which does not breathe: glazed, a band round it, on its saucer */
    var potM = T(0, lift, 0);
    put(SAUCER, T(0, 0, 0), darker(pot, 0.22), { c2: darker(pot, 0.05), shine: 0.45 });
    put(POT, potM, darker(pot, 0.16), { c2: lighter(pot, 0.10), shine: 0.7, pat: 5 });
    put(SPH, chain(potM, T(0, -0.515, 0), S(0.37, 0.03, 0.37)), [0.20, 0.13, 0.09], {});
    /* the plant: up out of the pot, leaning from its foot, squashed and stretched about it */
    var wide = 1 + (1 - sq) * 0.55;
    var P = chain(T(shake, hop, 0), RY(sp.spin.x), T(0, -0.5, 0), RZ(sp.lz.x * 0.62), RX(-sp.lx.x),
                  S(wide * (0.35 + 0.65 * Math.min(1, pop)), sq * pop, wide * (0.35 + 0.65 * Math.min(1, pop))), T(0, 0.5, 0));
    put(bm, P, darker(c1, 0.20), { c2: lighter(c1, 0.14), shine: 0.14, occ: 1, pat: L.body === "cactus" ? 2 : L.body === "trunk" ? 4 : 0 });
    arms(L, P, body, c1, c2, t);
    tops(L, P, c1, c2, t);
    face(L, P, body, c1, c2, t);
    if (!opts.fixed) feelings(L, body, t, hop);
  }
  /* two arms, in whatever this plant has for arms: a is how far up it is
     raised (0 straight out, up is positive), f how far forward */
  function arms(L, P, body, c1, c2, t) {
    var kind = L.arms || ARMS[L.top] || "nub", ys = body.fy - (kind === "twig" ? 0.02 : 0.12);
    for (var s = -1; s <= 1; s += 2) {
      var a = s < 0 ? sp.armL.x : sp.armR.x, f = s < 0 ? sp.armLf.x : sp.armRf.x;
      var r = radiusAt(body.line, ys) * 0.95;
      var J = chain(P, T(s * r, ys, 0.06), RY(-s * f), RZ(-s * (Math.PI / 2 - a)));
      if (kind === "leaf") {
        put(LEAF, chain(J, RY(s * 0.5), S(0.70, 0.34, 0.8)), c2, { c2: lighter(mix3(c2, c1, 0.7), 0.18), shine: 0.2, pat: 3, occ: 0.5 });
      } else if (kind === "cactus") {
        /* a cactus's arm has an elbow: out, then up */
        var up = clamp(0.5 + a * 0.45, -0.2, 1.3), len = s > 0 ? 0.26 : 0.19, ay = s > 0 ? 0.14 : 0.02;
        var E = chain(P, T(s * (r + 0.085), ys + ay, 0), RY(-s * f * 0.5));
        put(SPH, chain(P, T(s * (r + 0.01), ys + ay, 0), S(0.115, 0.105, 0.115)), darker(c1, 0.12), { c2: c1, occ: 0.4 });
        put(SPH, chain(E, S(0.105)), c1, { shine: 0.12 });
        put(CYL, chain(E, RZ(s * (up - 1.25) * 0.55), S(0.098, len, 0.098)), c1, { c2: lighter(c1, 0.12), shine: 0.12, pat: 2 });
        put(SPH, chain(E, RZ(s * (up - 1.25) * 0.55), T(0, len, 0), S(0.098)), lighter(c1, 0.12), { shine: 0.12 });
      } else if (kind === "twig") {
        put(CYL, chain(J, S(0.034, 0.22, 0.034)), darker(c1, 0.25), { c2: c1 });
        put(LEAF, chain(J, T(0, 0.19, 0), RY(s * 0.4), S(0.55, 0.26, 0.7)), c2, { c2: lighter(c2, 0.25), shine: 0.2, pat: 3 });
        put(LEAF, chain(J, T(0, 0.12, 0), RZ(s * 0.9), RY(s * 0.4), S(0.4, 0.18, 0.6)), darker(c2, 0.1), { c2: lighter(c2, 0.2), shine: 0.2, pat: 3 });
      } else {
        /* a nub: a short arm and a round hand */
        put(CYL, chain(J, S(0.05, 0.13, 0.05)), darker(c1, 0.22), { c2: darker(c1, 0.1), occ: 0.5 });
        put(SPH, chain(J, T(0, 0.16, 0), S(0.078, 0.085, 0.078)), darker(c1, 0.08), { c2: lighter(c1, 0.12), shine: 0.15 });
      }
    }
  }
  function tops(L, P, c1, c2, t) {
    var still = REDUCED || opts.fixed, al = sp.alive.x;
    var w = still ? 0 : Math.sin(t * 2.6) * 0.05 * al;
    /* a wave: whatever grows on top flaps hello too */
    var q = quirkAmount(t);
    if (st.quirk === "wave" && !still) w += Math.sin(t * 15) * 0.4 * q;
    var droop = sp.droop.x, tx = sp.topX.x, tz = sp.topZ.x, ty = clamp(sp.topY.x, -0.12, 0.16), i, a;
    switch (L.top) {
      case "cap": {
        /* a cap that sits on it like a hat: it flops after the body, and lifts off as the body drops */
        var C = chain(P, T(0, 0.20 + Math.max(0, ty) * 1.2, 0), RZ(tz * 1.5 + w * 0.3), RX(tx * 1.5 - droop * 0.2));
        put(CAP, C, darker(c2, 0.28), { c2: lighter(c2, 0.20), shine: 0.1, pat: 1 });
        put(RING, chain(C, T(0, 0.0, 0), S(0.452, 0.42, 0.452)), darker(c2, 0.36), { shine: 0.06 });
        var St = chain(C, T(0, 0.27, 0), RZ(0.35 + tz * 2 + w));
        put(CYL, chain(St, S(0.034, 0.13, 0.034)), darker(c2, 0.4), { c2: darker(c2, 0.15) });
        put(SPH, chain(St, T(0, 0.13, 0), S(0.045)), darker(c2, 0.2), {});
        put(LEAF, chain(St, T(0, 0.10, 0), RZ(-1.2 + tz * 2 + w * 2 - droop), S(0.5, 0.26, 1)), [0.36, 0.62, 0.26], { c2: [0.62, 0.84, 0.36], shine: 0.2, pat: 3 });
        break;
      }
      case "sprout": {
        var B = chain(P, T(0, 0.38, 0), RZ(tz * 2 + w * 0.4), RX(tx * 2));
        put(CYL, chain(B, S(0.03, 0.22, 0.03)), darker(c2, 0.1), { c2: lighter(c2, 0.2) });
        var flap = 1.08 + w * 1.6 + Math.max(0, ty) * 3 + droop * 0.7;
        put(ROUND, chain(B, T(0, 0.21, 0), RZ(flap + tz * 1.6), RY(0.3), RX(-0.3), S(0.66, 0.44, 1)), c2, { c2: lighter(mix3(c2, c1, 0.7), 0.1), shine: 0.25, pat: 3 });
        put(ROUND, chain(B, T(0, 0.21, 0), RZ(-flap + tz * 1.6), RY(-0.3), RX(-0.3), S(0.66, 0.44, 1)), c2, { c2: lighter(mix3(c2, c1, 0.7), 0.1), shine: 0.25, pat: 3 });
        put(LEAF, chain(B, T(0, 0.20, 0.01), RZ(tz * 3 + w), RX(0.3), S(0.3, 0.16, 1)), lighter(c1, 0.15), { c2: lighter(c1, 0.4), shine: 0.2 });
        break;
      }
      case "clover": {
        var K = chain(P, T(0, 0.26, 0), RZ(tz * 2 + w * 0.5), RX(tx * 2));
        put(CYL, chain(K, S(0.028, 0.24, 0.028)), darker(c2, 0.1), { c2: lighter(c2, 0.15) });
        /* four hearts, their points together: a clover seen from the front, the fourth (the lucky one) a touch brighter */
        var H = chain(K, T(0, 0.30, 0.03), RX(0.42 - droop * 0.7), RZ((still ? 0 : Math.sin(t * 0.8) * 0.06 * al) + sp.spin.v * 0.03));
        for (i = 0; i < 4; i++) {
          a = Math.PI / 4 + i * Math.PI / 2;
          var flut = still ? 0 : Math.sin(t * 3.1 + i * 1.7) * 0.07 * al;
          put(HEART, chain(H, RZ(a), RX(-0.16 + flut + Math.max(0, ty) * 2), S(0.29, 0.29, 0.29)),
              i === 0 ? lighter(c1, 0.06) : darker(c2, 0.05), { c2: i === 0 ? mix3(c1, [1, 1, 0.55], 0.5) : lighter(c1, 0.16), shine: 0.25 });
        }
        put(SPH, chain(H, T(0, 0, 0.02), S(0.035)), lighter(c1, 0.3), {});
        break;
      }
      case "fronds": {
        var F = chain(P, T(0, 0.50, 0), RZ(tz * 1.4), RX(tx * 1.4));
        for (i = 0; i < 7; i++) {
          a = (i - 3) * 0.36;
          var wave = still ? 0 : Math.sin(t * 2.2 - Math.abs(i - 3) * 0.7) * 0.07 * al;
          put(FROND, chain(F, RY(a * 0.5), RZ(a + wave + tz * (1 + Math.abs(i - 3) * 0.5) + (a < 0 ? -droop : droop) * 0.5), RX(-0.2 + (i % 2 ? 0.28 : 0) + droop * 0.5 + tx),
                           S(0.92, 0.70 - Math.abs(i - 3) * 0.05, 0.9)),
              i % 2 ? darker(c2, 0.08) : c2, { c2: i % 2 ? lighter(c1, 0.12) : lighter(c1, 0.28), shine: 0.18, pat: 3 });
        }
        break;
      }
      case "leaves": {
        var M = chain(P, T(0, 0.62, 0), RZ(tz * 2), RX(tx * 2));
        put(LEAF, chain(M, T(0.04, 0.0, 0), RZ(-0.85 + w - droop * 0.7 + tz), RY(0.3), S(0.62, 0.56, 1)), c2, { c2: lighter(c1, 0.22), shine: 0.25, pat: 3 });
        put(LEAF, chain(M, T(-0.04, 0.0, 0), RZ(0.65 - w + droop * 0.7 + tz), RY(-0.3), S(0.54, 0.48, 1)), c2, { c2: lighter(c1, 0.22), shine: 0.25, pat: 3 });
        put(LEAF, chain(M, T(0, 0.0, -0.02), RZ(-0.1 + w * 0.5 + tz * 1.5), S(0.4, 0.4, 1)), darker(c2, 0.1), { c2: lighter(c1, 0.1), shine: 0.25, pat: 3 });
        if (L.band) {
          /* a headband, its knot at the side and two tails that trail behind whatever the head does */
          var band = hex3(L.band);
          put(CYL, chain(P, T(0, 0.385, 0), S(0.288, 0.075, 0.288)), darker(band, 0.15), { c2: lighter(band, 0.1), shine: 0.25 });
          var Kn = chain(P, T(-0.27, 0.42, -0.06));
          put(SPH, chain(Kn, S(0.05, 0.045, 0.045)), band, { shine: 0.25 });
          for (i = 0; i < 2; i++) {
            var fl = still ? 0 : Math.sin(t * (5 + i) + i * 2) * 0.16 * al;
            put(RIBBON, chain(Kn, RZ(1.9 + i * 0.5 + fl - tz * 5 - sp.lz.v * 0.15), RY(-0.9), S(0.09, 0.30 - i * 0.05, 1)), darker(band, 0.1), { c2: lighter(band, 0.15), shine: 0.2 });
          }
        }
        break;
      }
      case "flower": {
        /* a flower that opens when it is pleased with itself and closes when it is not */
        var bloom = clamp(sp.bloom.x, 0, 1.15), Fl = chain(P, T(0, 0.68, 0), RZ(tz * 2 + w * 0.5), RX(tx * 2 + 0.2));
        for (i = 0; i < 7; i++) {
          a = i / 7 * Math.PI * 2;
          put(ROUND, chain(Fl, RY(a), RX(0.25 + bloom * 1.05), S(0.19, 0.21, 0.3)), hex3("#ff5d93"), { c2: hex3("#ffc1d8"), shine: 0.25 });
        }
        put(SPH, chain(Fl, T(0, 0.03, 0), S(0.055, 0.045, 0.055)), hex3("#ffb400"), { c2: hex3("#ffe680"), shine: 0.3 });
        /* spines, pale against the green, along the ribs */
        for (i = 0; i < 18; i++) {
          var sa = (i * 0.7 + 0.35) % (Math.PI * 2), sy = -0.34 + (i % 6) * 0.17;
          if (Math.sin(sa) > 0.55 && sy > -0.1 && sy < 0.36) continue;   /* not across the face */
          var sr = radiusAt(BODIES.cactus.line, sy) * 1.02;
          put(CONE, chain(P, T(Math.cos(sa) * sr, sy, Math.sin(sa) * sr), RY(-sa), RZ(-Math.PI / 2), S(0.011, 0.065, 0.011)), hex3("#fff6dc"), {});
        }
        break;
      }
      case "tip": {
        /* three tiers, each following the one below a beat later, frosted at their rims */
        var frost = [0.86, 0.96, 0.93], Tm = P;
        var tiers = [[-0.04, 0.39, 0.42], [0.20, 0.30, 0.38], [0.42, 0.205, 0.34]];
        for (i = 0; i < 3; i++) {
          Tm = chain(Tm, T(0, tiers[i][0] - (i ? tiers[i - 1][0] : 0), 0), RZ(tz * (0.55 + i * 0.3) + w * 0.2 * i), RX(tx * (0.55 + i * 0.3) - droop * 0.12 * i),
                     T(0, Math.max(0, ty) * 0.5, 0));
          put(TIER, chain(Tm, S(tiers[i][1], tiers[i][2], tiers[i][1])), mix3(c1, frost, 0.42), { c2: i === 2 ? c2 : darker(c1, 0.08), shine: 0.12 });
        }
        put(SPH, chain(Tm, T(0, 0.335, 0), S(0.05, 0.055, 0.05)), frost, { c2: WHITE, shine: 0.4 });
        break;
      }
      case "crown": {
        /* a canopy of leaf in lumps, each on its own stalk as far as the wind is concerned, and two acorns */
        var g1 = c2, g2 = mix3(c2, [1, 1, 0.5], 0.22);
        var lumps = [[0, 0.66, 0, 0.36], [-0.32, 0.52, 0.04, 0.27], [0.32, 0.54, 0.04, 0.28], [-0.18, 0.80, 0.07, 0.25],
                     [0.20, 0.82, 0.05, 0.26], [0, 0.52, 0.22, 0.25], [0, 0.92, -0.06, 0.22], [-0.42, 0.72, -0.06, 0.2], [0.42, 0.74, -0.06, 0.2]];
        var Cn = chain(P, T(0, 0.40, 0), RZ(tz * 1.3), RX(tx * 1.3));
        for (i = 0; i < lumps.length; i++) {
          var lq = lumps[i], lag = 1 + (lq[1] - 0.5) * 2.2;
          var bob = still ? 0 : Math.sin(t * 2.0 + i * 1.3) * 0.012 * al;
          put(SPH, chain(Cn, T(lq[0] + tz * lag * 0.5 + w * 0.12, lq[1] - 0.40 - droop * 0.1 + bob + Math.max(0, ty) * lag * 0.4, lq[2] - tx * lag * 0.3), S(lq[3])),
              darker(i % 2 ? g2 : g1, 0.22), { c2: lighter(i % 2 ? g2 : g1, 0.2), shine: 0.08 });
        }
        for (i = 0; i < 2; i++) {
          var sx = i ? 0.30 : -0.33, Ac = chain(Cn, T(sx, 0.02, 0.2), RZ(tz * 6 + (still ? 0 : Math.sin(t * 2.4 + i * 2) * 0.12 * al)));
          put(CYL, chain(Ac, T(0, -0.07, 0), S(0.008, 0.07, 0.008)), darker(c1, 0.4), {});
          put(SPH, chain(Ac, T(0, -0.12, 0), S(0.045, 0.055, 0.045)), hex3("#c98a4a"), { c2: hex3("#e2ad6b"), shine: 0.3 });
          put(DOME, chain(Ac, T(0, -0.105, 0), S(0.052, 0.04, 0.052)), hex3("#6e4628"), { pat: 1 });
        }
        break;
      }
      default: break;
    }
  }
  function face(L, P, body, c1, c2, t) {
    var m = st.mood, ma = moodAmount(t), e = L.eyes || { gap: 0.2, size: 1 };
    var fy = body.fy, fr = body.fr, gap = e.gap, er = 0.097 * (e.size || 1) * clamp(sp.eye.x, 0.7, 1.6);
    var bs = (m === "idle" || m === "think") ? st.base : "calm", awake = now() < st.awakeUntil, still = REDUCED || opts.fixed;
    /* a blink: shut in sixty milliseconds, open again in a hundred and ten; awake, now and then twice */
    var be = st.blinkAt ? t * 1000 - st.blinkAt : 1e9, bl = 1;
    if (be < 60) bl = 1 - be / 60; else if (be < 170) bl = (be - 60) / 110;
    else if (st.blink2 && be > 260 && be < 320) bl = 1 - (be - 260) / 60; else if (st.blink2 && be >= 320 && be < 430) bl = (be - 320) / 110;
    var lid = clamp(sp.lid.x, 0, 1) * bl, lidLo = clamp(sp.lidLo.x, 0, 0.8), tilt = sp.tilt.x;
    var lx = st.lx, ly = st.ly;
    if (m === "think") { lx = -0.5; ly = 0.7; }
    /* calculating eyes flick from side to side */
    if (st.quirk === "tick" && quirkAmount(t) > 0 && !still) { lx = Math.sin(t * 14) > 0 ? 0.75 : -0.75; ly = 0.1; }
    /* nervous eyes go to one side and the other, and back */
    if (bs === "nervous" && awake && !still) { lx = Math.floor(t * 1.8) % 2 ? 0.65 : -0.65; ly = -0.15; }
    var white = [0.99, 0.98, 0.96], dark = [0.09, 0.07, 0.07];
    var iris = L.iris ? hex3(L.iris) : mix3(darker(c2, 0.35), [0.25, 0.16, 0.08], 0.45);
    var skin = lighter(c1, 0.03), browC = L.brows === "bushy" ? c2 : darker(c1, 0.62);
    var browW = L.brow ? 1.5 : L.brows === "bushy" ? 1.7 : 1, glee = m === "gleeful" && ma > 0.4;
    for (var s = -1; s <= 1; s += 2) {
      var ex = s * gap, ez = Math.sqrt(Math.max(0, fr * fr - ex * ex)) - 0.012;
      var E = chain(P, T(ex, fy + 0.085, ez), RY(Math.atan2(ex, ez) * 0.85));
      var ES = chain(E, S(er, er * 1.12, er * 0.55));
      put(SPH, ES, [0.90, 0.91, 0.97], { c2: white, shine: 0.9 });
      if (lid > 0.22 && !glee) {
        var px = lx * 0.30, py = ly * 0.28, pu = clamp(sp.pupil.x, 0.45, 1.3);
        put(SPH, chain(ES, T(px, py, 0.66), S(0.66, 0.66, 0.40)), darker(iris, 0.35), { c2: lighter(iris, 0.22), shine: 0.5 });
        put(SPH, chain(ES, T(px, py, 0.73), S(0.42 * pu, 0.42 * pu, 0.36)), dark, { shine: 0.9 });
        put(SPH, chain(ES, T(px - 0.20, py + 0.24, 0.96), S(0.17, 0.17, 0.16)), WHITE, { glow: 1 });
        put(SPH, chain(ES, T(px + 0.17, py - 0.20, 0.95), S(0.075, 0.075, 0.16)), WHITE, { glow: 1, alpha: 0.85 });
      }
      /* lids: a dome over the eye from above, and one from below when it smiles with its eyes */
      var open = glee ? 0 : lid;
      if (open < 0.97) put(DOME, chain(ES, RZ(-s * tilt * 0.5), RX(1.52 - open * 2.45), S(1.15, 1.15, 1.15)), darker(skin, 0.06), { c2: skin, shine: 0.1 });
      /* (pointing down and back when it is away; it comes up the front of the eye) */
      if (lidLo > 0.02 || glee) put(DOME, chain(ES, RX(Math.PI + 0.6 - (glee ? 0.8 : lidLo) * 1.6), S(1.15, 1.15, 1.15)), darker(skin, 0.02), { c2: skin, shine: 0.1 });
      if (glee) {
        /* happy eyes: shut, and curved up, the way they are drawn */
        for (var a2 = -8; a2 <= 8; a2++) {
          var ax = a2 * er * 0.105, ay = er * 0.2 - (ax * ax) / (er * 1.05);
          put(SPH, chain(E, T(ax, ay, er * 0.66), S(er * 0.105)), dark, {});
        }
      }
      /* brows: up when it is surprised, together when it is cross, apart when it is sorry */
      var by = fy + 0.085 + er * (1.42 + sp.browY.x * 0.42), bz = Math.sqrt(Math.max(0, fr * fr - ex * ex * 1.1)) + 0.012;
      if (L.brow || L.brows || Math.abs(sp.browA.x) > 0.12 || sp.browY.x > 0.2 || bs !== "calm") {
        put(SPH, chain(P, T(ex * 1.02, by, bz), RY(Math.atan2(ex, ez) * 0.85), RZ(s * (-0.22 + sp.browA.x * -1.0 + (L.brow ? 0.55 : 0))),
                       S(er * 1.0 * (browW > 1 ? 1.12 : 1), er * 0.17 * browW, er * 0.24)), browC, { c2: lighter(browC, 0.1) });
      }
      if (L.specs) {
        put(RING, chain(E, T(0, 0, er * 0.42), RX(Math.PI / 2), S(er * 1.5)), [0.86, 0.68, 0.30], { c2: [1.0, 0.86, 0.5], shine: 1.0 });
        put(SPH, chain(E, T(-er * 0.4, er * 0.5, er * 0.6), RZ(0.7), S(er * 0.5, er * 0.09, er * 0.05)), WHITE, { glow: 1, alpha: 0.5 });
      }
      if (L.blush > 0) {
        var cx = s * (gap + er * 0.95), cz = Math.sqrt(Math.max(0, fr * fr - cx * cx)) + 0.004;
        var liftC = Math.max(0, sp.curve.x) * 0.018 + lidLo * 0.02;
        put(SPH, chain(P, T(cx, fy - 0.045 + liftC, cz), RY(Math.atan2(cx, cz)), S(er * 0.82, er * 0.5, er * 0.12)), [1, 0.42, 0.5], { alpha: L.blush * 0.6, glow: 0.35 });
      }
    }
    if (L.specs) put(CYL, chain(P, T(0, fy + 0.095, fr + 0.03), RZ(Math.PI / 2), S(0.013, gap * 0.55, 0.013), T(0, -0.5, 0)), [0.86, 0.68, 0.30], { shine: 1.0 });
    /* the mouth: a line that curves up or down, or open with a tongue in it */
    var my = fy - 0.115, mo = clamp(sp.open.x, 0, 1.1), curve = clamp(sp.curve.x, -1.1, 1.1), mw = clamp(sp.wide.x, 0.4, 1.5);
    var mz = Math.sqrt(Math.max(0, fr * fr - 0.012)) + 0.004;
    if (mo > 0.14) {
      var hw = 0.062 * mw, hh = 0.022 + 0.058 * mo;
      if (curve > 0.5 && mw > 1.05) {
        /* an open smile: flat along the top, round below */
        put(DOME, chain(P, T(0, my + 0.012, mz - 0.012), RX(Math.PI), S(hw * 1.15, hh * 1.5, 0.03)), [0.36, 0.07, 0.10], { c2: [0.52, 0.10, 0.14] });
        put(SPH, chain(P, T(0, my + 0.012 - hh * 1.05, mz + 0.004), S(hw * 0.62, hh * 0.55, 0.02)), [0.95, 0.42, 0.48], { c2: [1.0, 0.56, 0.6], glow: 0.3 });
      } else {
        put(SPH, chain(P, T(0, my - 0.004, mz - 0.012), S(hw, hh, 0.03)), [0.36, 0.07, 0.10], { c2: [0.5, 0.1, 0.14] });
        if (mo > 0.45) put(SPH, chain(P, T(0, my - 0.004 - hh * 0.55, mz + 0.004), S(hw * 0.6, hh * 0.42, 0.02)), [0.95, 0.42, 0.48], { glow: 0.3 });
      }
    } else {
      var half = 0.072 * mw, n = 6;
      for (var b = -n; b <= n; b++) {
        var u = b / n, bx = u * half, byy = my + curve * 0.05 * (u * u - 0.6);
        /* a nervous mouth wobbles; a smug one goes up at one corner */
        if (bs === "nervous") byy += Math.sin(b * 1.4 + (awake && !still ? t * 18 : 0)) * 0.006;
        if (bs === "smug") byy += u * 0.016;
        var bz2 = Math.sqrt(Math.max(0, fr * fr - bx * bx)) + 0.002;
        put(SPH, chain(P, T(bx, byy, bz2), S(0.0125 * (1 - 0.3 * u * u))), dark, {});
      }
    }
    /* a bead of sweat: on the brow while it worries, sliding down while it is awake to feel it */
    if (bs === "nervous" || m === "shocked") {
      var slide = awake && !still ? ((t * 0.55) % 1) * 0.22 : 0.06;
      var sx = fr * 0.74, sy = fy + 0.29 - slide, sz = Math.sqrt(Math.max(0, fr * fr - sx * sx)) + 0.04;
      drop(chain(P, T(sx, sy, sz)), 0.058, 0.9);
    }
  }
  function drop(M, r, alpha) {
    var c = [0.56, 0.84, 1];
    put(SPH, chain(M, S(r, r * 1.2, r * 0.66)), c, { c2: [0.82, 0.95, 1], shine: 0.9, alpha: alpha, glow: 0.4 });
    put(CONE, chain(M, T(0, r * 1.1, 0), S(r * 0.76, r * 1.25, r * 0.52)), [0.82, 0.95, 1], { shine: 0.9, alpha: alpha, glow: 0.4 });
    put(SPH, chain(M, T(-r * 0.3, r * 0.2, r * 0.5), S(r * 0.24)), WHITE, { glow: 1, alpha: alpha });
  }
  /* what a feeling looks like in the air round it: sparks when it is
     delighted, a tear when it has lost, marks of surprise, the dots of a
     thought. Drawn in the room, not on the plant, so a spin does not
     carry them round */
  function feelings(L, body, t, hop) {
    if (REDUCED) return;
    var m = st.mood, ma = moodAmount(t), e = t * 1000 - st.moodAt, i, a, k;
    var gold = [1, 0.84, 0.30];
    if ((m === "win" || m === "gleeful" || m === "happy") && ma > 0) {
      var n = m === "happy" ? 4 : 9, life = 1100;
      for (i = 0; i < n; i++) {
        k = ((e + i * (life / n) * 1.7) % life) / life;
        var gen = Math.floor((e + i * (life / n) * 1.7) / life);
        a = hash(i * 7.3 + gen * 3.1) * Math.PI * 2;
        var r0 = 0.38 + hash(i + gen * 1.9) * 0.28, rise = k * (0.5 + hash(i * 2.2 + gen) * 0.4);
        var size = (0.05 + hash(i * 5.1 + gen) * 0.05) * Math.sin(Math.PI * Math.min(1, k * 1.15)) * ma;
        if (size < 0.004) continue;
        put(STAR, chain(T(Math.cos(a) * r0 * 1.15, 0.25 + hop + Math.sin(a) * r0 * 0.5 + rise, 0.5), RZ(k * 3 + i), S(size)),
            i % 3 ? gold : WHITE, { c2: i % 3 ? [1, 0.96, 0.7] : WHITE, glow: 1, alpha: 0.95 });
      }
    }
    if (m === "lose" && ma > 0.3) {
      /* a tear, from the outside corner of one eye and then the other */
      for (i = 0; i < 2; i++) {
        k = ((e + i * 700) % 1400) / 1400;
        var sgn = i ? 1 : -1, eg = (L.eyes || { gap: 0.2 }).gap;
        drop(T(sgn * (eg + 0.09), body.fy + 0.04 - k * 0.42 - sp.lx.x * 0.2, body.fr + 0.08 + sp.lx.x * 0.25), 0.036 * Math.sin(Math.PI * Math.min(1, k * 1.3 + 0.1)) * ma, 0.9);
      }
    }
    if ((m === "shocked" || m === "surprised") && ma > 0) {
      /* marks to either side of its head, flying outward */
      k = clamp(e / 380, 0, 1);
      var out = 1 - (1 - k) * (1 - k), fade = m === "shocked" ? ma : ma * 0.8;
      for (i = 0; i < 6; i++) {
        a = 0.42 + (i % 3) * 0.36;
        if (i > 2) a = Math.PI - a;
        var d0 = 0.66 + out * 0.2;
        put(SPH, chain(T(Math.cos(a) * d0, body.fy + 0.12 + hop + Math.sin(a) * d0 * 0.9, 0.4), RZ(a - Math.PI / 2), S(0.02, 0.075 * (0.5 + 0.5 * out), 0.02)),
            m === "shocked" ? [1, 0.88, 0.4] : WHITE, { glow: 1, alpha: 0.9 * fade });
      }
    }
    if (m === "think" && ma > 0) {
      /* three dots, each a little higher and a little bigger, coming one after another */
      for (i = 0; i < 3; i++) {
        var on = clamp((((e / 420) % 4.5) - i) * 2, 0, 1), pop = on * (1 + 0.25 * Math.sin(Math.min(1, on) * Math.PI));
        if (pop <= 0) continue;
        put(SPH, chain(T(-0.52 - i * 0.13, 0.55 + i * 0.16 + Math.sin(t * 2 + i) * 0.012, 0.3), S((0.035 + i * 0.018) * pop)), WHITE, { c2: [0.86, 0.9, 1], glow: 0.7, alpha: 0.92 * ma });
      }
    }
  }

  /* ---------- drawing ---------- */
  var dpr = 1;
  A.resize = function () {
    if (opts.fixed) { A.dirty = true; return; }     /* a canvas that is not on the page keeps the size it was given */
    dpr = Math.min(2, root.devicePixelRatio || 1);
    var w = canvas.clientWidth || 64, h = canvas.clientHeight || 64;
    canvas.width = Math.max(2, Math.round(w * dpr)); canvas.height = Math.max(2, Math.round(h * dpr));
    A.dirty = true;
  };
  A.dirty = true;
  function draw(t) {
    build(t);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(prog);
    var eye = [0, 0.36, 4.15];
    var VP = mul(persp(0.6, canvas.width / canvas.height, 0.5, 12), look(eye, [0, 0.03, 0], [0, 1, 0]));
    gl.uniformMatrix4fv(U.uVP, false, VP);
    gl.uniform3fv(U.uEye, eye);
    gl.enableVertexAttribArray(aPos); gl.enableVertexAttribArray(aNrm); gl.enableVertexAttribArray(aUV);
    for (var pass = 0; pass < 2; pass++) {
      if (pass === 1) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
      for (var i = 0; i < draws.length; i++) {
        var d = draws[i];
        if ((d.alpha < 1) !== (pass === 1)) continue;
        if (d.alpha <= 0.003) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, d.mesh.vb);
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 32, 0);
        gl.vertexAttribPointer(aNrm, 3, gl.FLOAT, false, 32, 12);
        gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 32, 24);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, d.mesh.ib);
        gl.uniformMatrix4fv(U.uM, false, d.M);
        gl.uniformMatrix3fv(U.uN, false, nrm3(d.M));
        gl.uniform3fv(U.uCol, d.col);
        gl.uniform3fv(U.uCol2, d.col2);
        gl.uniform1f(U.uShine, d.shine);
        gl.uniform1f(U.uGlow, d.glow);
        gl.uniform1f(U.uAlpha, d.alpha);
        gl.uniform1f(U.uPat, d.pat);
        gl.uniform1f(U.uOcc, d.occ);
        gl.drawElements(gl.TRIANGLES, d.mesh.n, gl.UNSIGNED_SHORT, 0);
      }
    }
    gl.disable(gl.BLEND); gl.depthMask(true);
    A.drawn = (A.drawn || 0) + 1;
  }
  /* awake and left alone, its eyes wander off and come back, and now and
     then something on it twitches */
  function wander(ms) {
    if (REDUCED || opts.fixed || ms > st.awakeUntil) return;
    if (ms - st.lookAt > 2400 && ms > st.glanceAt) {
      if (st.glanceUntil > ms) return;
      st.glanceX = (Math.random() * 2 - 1) * 0.8; st.glanceY = (Math.random() * 2 - 1) * 0.45;
      st.glanceUntil = ms + 500 + Math.random() * 900;
      st.glanceAt = st.glanceUntil + 900 + Math.random() * 2600;
      if (Math.random() < 0.4) { st.blinkAt = ms - st.t0; st.blink2 = false; }         /* eyes that move far, blink */
    }
    if (ms > st.fidgetAt) {
      st.fidgetAt = ms + 2600 + Math.random() * 3800;
      sp.topZ.v += (Math.random() * 2 - 1) * 0.8; sp.topX.v += (Math.random() * 2 - 1) * 0.4;
      if (Math.random() < 0.5) sp[Math.random() < 0.5 ? "armL" : "armR"].v += 2.2;
    }
  }
  /* one frame: true while there is still something moving */
  A.frame = function () {
    var ms = now(), t = (ms - st.t0) / 1000;
    if (!opts.fixed && canvas.clientWidth && Math.abs(canvas.clientWidth * dpr - canvas.width) > 1) A.resize();
    var dt = clamp((ms - (st.last || ms)) / 1000, 0, 0.05);
    st.last = ms;
    wander(ms);
    /* the eyes follow where they were told to look, a little behind; or where they have wandered to */
    var k = REDUCED ? 1 : 0.18, glancing = ms < st.glanceUntil && ms - st.lookAt > 2400;
    var tx = glancing ? st.glanceX : st.gx, ty = glancing ? st.glanceY : st.gy;
    st.lx += (tx - st.lx) * k; st.ly += (ty - st.ly) * k;
    var el = ms - st.t0;
    pose(t);
    var snap = REDUCED || opts.fixed || A.snap;
    A.snap = false;
    var springing = chase(dt, snap);
    var moving = ms < st.awakeUntil || el < st.talkUntil || (st.quirk && el - st.quirkAt < st.quirkMs + 100) ||
                 (st.mood !== "idle" && (!st.moodMs || el - st.moodAt < st.moodMs + 450)) ||
                 Math.abs(tx - st.lx) + Math.abs(ty - st.ly) > 0.01 ||
                 (st.blinkAt && el - st.blinkAt < (st.blink2 ? 440 : 175)) || springing;
    if (A.dirty || moving) draw(t);
    A.dirty = false;
    if (st.mood !== "idle" && st.moodMs && el - st.moodAt > st.moodMs + 450) { st.mood = "idle"; A.dirty = true; }
    return moving && !REDUCED;
  };
  function loop() {
    st.raf = 0;
    if (A.dead) return;
    var more = A.frame();
    if (more) st.raf = root.requestAnimationFrame(loop);
    else st.last = 0;
  }
  function kick() { if (!st.raf && !A.dead && root.requestAnimationFrame) st.raf = root.requestAnimationFrame(loop); }
  function scheduleBlink() {
    clearTimeout(st.timer);
    if (A.dead) return;
    st.timer = setTimeout(function () {
      if (A.dead) return;
      if (!root.document || !root.document.hidden) { st.blinkAt = now() - st.t0; st.blink2 = now() < st.awakeUntil && Math.random() < 0.22; A.dirty = true; kick(); }
      scheduleBlink();
    }, 2600 + Math.random() * 3400);
  }

  /* ---------- what the room tells it ---------- */
  /* who it is: an id from cast.js, or a look of its own */
  A.set = function (id, look2) {
    A.id = id;
    A.look = look2 || (root.Cast && root.Cast.get(id) ? root.Cast.get(id).look : null);
    A.dirty = true; A.snap = true; kick();
  };
  /* a mood for a while (ms; 0 holds it until the next one) */
  A.mood = function (kind, ms) {
    st.mood = kind || "idle"; st.moodAt = now() - st.t0; st.moodMs = ms == null ? 1400 : ms;
    A.dirty = true;
    kick();
  };
  /* its mouth moves for ms, at `rate` syllables a second */
  A.talk = function (ms, rate) {
    st.talkUntil = now() - st.t0 + (ms || 1200); st.talkRate = rate || 10;
    st.awakeUntil = Math.max(st.awakeUntil, now() + (ms || 1200) + 200);
    kick();
  };
  /* where its eyes go: x and y in -1..1, as it sees the board */
  A.lookAt = function (x, y) {
    st.gx = Math.max(-1, Math.min(1, x || 0)); st.gy = Math.max(-1, Math.min(1, y || 0));
    st.lookAt = now(); st.glanceUntil = 0;
    kick();
  };
  /* the coach's habit, now: its own kind (from its look) unless told */
  A.quirk = function (kind, ms) {
    var who = root.Cast && A.id && root.Cast.get(A.id);
    st.quirk = kind || (who && who.quirk) || "bounce";
    st.quirkMs = ms || (st.quirk === "spin" ? 1100 : st.quirk === "bow" ? 1300 : 1500);
    st.quirkAt = now() - st.t0;
    A.dirty = true; A.wake(st.quirkMs + 300);
    return st.quirk;
  };
  /* the standing mood: "calm", "nervous" or "smug". It shows whenever no
     reaction is playing, and holds still (sweat and all) while asleep */
  A.base = function (kind) {
    var next = kind === "nervous" || kind === "smug" ? kind : "calm";
    if (next === st.base) return st.base;
    st.base = next; A.dirty = true; A.wake(1800);
    return st.base;
  };
  /* arriving: it comes up out of its pot, overshoots, and settles, with
     its hands in the air */
  A.enter = function () {
    if (REDUCED || opts.fixed) return;
    st.enterAt = now() - st.t0;
    sp.pop.x = 0.05; sp.pop.v = 0; sp.topY.v += 2.5;
    st.blinkAt = now() - st.t0 + 500;
    A.wake(1800);
  };
  /* stay lively for a while (breathing, swaying) */
  A.wake = function (ms) { st.awakeUntil = Math.max(st.awakeUntil, now() + (ms || 2500)); kick(); };
  /* and settle: whatever wake asked for is over (a mood or a line still runs out) */
  A.sleep = function () { st.awakeUntil = 0; A.dirty = true; kick(); };
  A.state = function () {
    return { id: A.id, mood: st.mood, talking: now() - st.t0 < st.talkUntil, drawn: A.drawn || 0,
             sleeping: !st.raf, look: [st.gx, st.gy], base: st.base,
             quirk: st.quirk && now() - st.t0 - st.quirkAt < st.quirkMs ? st.quirk : null,
             pose: { hop: sp.hop.x, sq: sp.sq.x, armL: sp.armL.x, armR: sp.armR.x, lid: sp.lid.x, curve: sp.curve.x, open: sp.open.x,
                     pop: sp.pop.x, topZ: sp.topZ.x, lx: sp.lx.x, lz: sp.lz.x, spin: sp.spin.x },
             draws: draws.length };
  };
  A.destroy = function () {
    A.dead = true; clearTimeout(st.timer);
    if (st.raf && root.cancelAnimationFrame) root.cancelAnimationFrame(st.raf);
    meshes.forEach(function (m) { gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); });
  };

  st.t0 = now();
  A.resize();
  if (opts.id) A.set(opts.id);
  scheduleBlink();
  kick();
  return A;
}

/* A still of each face, for places that show several at once (the
   lobby's ladder): one renderer, off the page, drawing each in turn and
   handing back a picture. Eight live faces would be eight WebGL
   contexts, which is more than a phone will give a page. */
var stills = {}, stillR = null;
function portrait(id, px) {
  px = px || 128;
  var key = id + "@" + px;
  if (stills[key]) return stills[key];
  if (typeof document === "undefined") return null;
  try {
    if (!stillR || stillR.px !== px) {
      if (stillR) stillR.destroy();
      var c = document.createElement("canvas");
      c.width = px; c.height = Math.round(px * 1.1);
      stillR = create(c, { fixed: true });
      if (!stillR) return null;
      stillR.px = px;
      stillR.sleep();
    }
    stillR.set(id);
    stillR.mood("happy", 0);
    stillR.frame();
    stills[key] = stillR.canvas.toDataURL("image/png");
    return stills[key];
  } catch (e) { return null; }
}

var Avatar = { create: create, portrait: portrait, BODIES: BODIES, SPRINGS: SPRINGS, REST: REST, ARMS: ARMS,
               smooth: smooth, radiusAt: radiusAt, lathe: lathe, leaf: leaf, hash: hash };
if (typeof module !== "undefined" && module.exports) module.exports = Avatar;
else root.Avatar = Avatar;
})(typeof self !== "undefined" ? self : this);
