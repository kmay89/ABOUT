# kmay89.com — The Desk of Worlds

The personal site of Karl Meves: a cozy isometric desk at night, where
every trinket on the desk opens into a little world — the things I've
been lucky to make (ATM hardware, a bilingual book & doll, Hive Mind,
the Everything series, Borrowed Sunlight, SCQCS, ERRER Labs, securaCV),
plus a few rooms that exist purely for the joy of it: a pocket Rubik's
cube that teaches, a ray-marched Mandelbulb, a light bench,
[the solving room](https://kmay89.com/cube/) — five twisty puzzles that
scramble and solve themselves with the real mathematics on display —
[the chess room](https://kmay89.com/chess/), chess
taught kindly: a 3D board, a patient coach, opening stories, and
same-room two-player with no accounts (the tiny set on the desk is
paused mid-Italian Game), and [the sudoku
room](https://kmay89.com/sudoku/), which shows you how its puzzles are
made and teaches the nineteen techniques that solve them (the folded
newspaper on the desk carries a real one), and [the domino
table](https://kmay89.com/domino/) — four seats and two *parejas*,
cantina style, with a pile of bones on the desk: four squared up with
the six-six on top the way it always ends up, and a few loose ones face
up beside them; and [the reading room](https://kmay89.com/library/) — a
block world you can walk through, opened by the console standing next to
the Game Boy; and [the kitchen table](https://kmay89.com/chili/) — the
chili I make for the kids, written as data so the page can resize the
pot for you, with a cook-along mode built for hands that tire (the bowl
is on the desk under a heap of cheddar, spoon still in it, a few oyster
crackers spilled beside it); and [Vantage](https://kmay89.com/vantage/) —
an engine that turns a year of drone flights over one changing site into
a story you scroll on a phone (the little drone is parked on the shelf
beside the tapes; in 1999 it's a stack of aerial prints with a loupe on
top); and [*well*](https://kmay89.com/well/) — falling blocks down a
lit stone shaft, where every move plays a note and nothing ever asks
for one more go (a small stone well sits on the desk with a faint glow
coming up out of it); and [Luma](https://kmay89.com/luma/) — a
lithophane studio that turns any photo into a 3D printable picture made
only of thickness, for a frame, a nightlight shade or a lamp (it hangs
on the wall above the bike, lit from behind, and it is the last thing in
the room to go dark when you throw the switch); and [the
workshop](https://kmay89.com/workshop/) — the tools for the 3D printer,
which the scratch-built printer on the side table opens: Luma, and
[Hollow](https://kmay89.com/hollow/), which turns any STL into a printable
mold for concrete or resin, with keys, a spout and vents, and shows what
will release before you print; and
[Cubby](https://kmay89.com/cubby/) — a drawer-organizer studio for a 3D
printer: type the inside of any drawer, drag bins across a grid that
fills it to the millimetre, and download one file with every part
placed on the plate, no screws, no glue (the drawer under the desk's
near corner is pulled open, with the bins that were printed for it); and
[Swatch](https://kmay89.com/swatch/) — a test lab for the printer:
sessions of small coupons, each carrying its own slicer settings inside
one Bambu Studio file, for finding the dimensional compensations, fit
clearances, first-layer, top-surface, ironing, wall and seam settings
that make a print accurate and good to look at; and
[Cameo](https://kmay89.com/cameo/) — a photo figurine studio: a photo of
the dog becomes a relief figurine on a pedestal, cut out and given depth
by models that run in the browser, printed flat with no supports; and
[Knurl](https://kmay89.com/knurl/) — a surface texture studio: any STL
gets a knurl, hexagons, flutes, scales or wood grain cut into its walls,
shaped so it prints with no supports, and its first layer painted in a
second colour from a pattern, text or a logo, all in one Bambu Studio file;
and [Tuck](https://kmay89.com/tuck/) — a fold-up box studio: a box printed
flat with living hinges, corner flaps whose tongues lock through the side
walls, a tuck lid, and a name on the first layer that reads right once it
is closed; and
[Make your own chess board](https://kmay89.com/chessboard/) — a folding
travel chess set to print, reached from both the workshop and the chess
room: a case that holds all 32 pieces and opens into a two-colour board,
with a printed hinge and a snap latch, shown unpacking itself in 3D.

**Live:** <https://kmay89.com>

## What it is

- `index.html` — the whole desk. One hand-written file: the isometric
  scene, the dossiers, the pocket cube lesson, the Mandelbulb, the
  light bench. No frameworks, no build step, no trackers.
- `cube/` — the solving room: 2×2/3×3/4×4/5×5 cubes and a megaminx,
  solved by God's algorithm and Kociemba's two-phase algorithm (the big
  ones honestly unwind their own scramble), with a map of every
  position, a live statistical engine, a camera scanner, a turn-by-turn
  teacher, a sequence lab, and an augmented-reality door. Architecture
  notes in `cube/README.md`. Also published standalone at
  [kmay89.github.io/puzzles](https://kmay89.github.io/puzzles/)
  ([kmay89/puzzles](https://github.com/kmay89/puzzles)).
- `chess/` — the chess room: chess taught kindly, with one button to
  play the computer, a rated ladder of eight coaches to climb, a full 3D
  board (2D one tap away), a patient coach, opening stories, a
  tournament clock, and same-room two-player over WebRTC with no
  accounts. A
  mirror of [kmay89/puzzles](https://github.com/kmay89/puzzles)'s
  `chess/` (see its README there); update it by copying that directory
  over this one.
- `sudoku/` — the sudoku room: puzzles forged in front of you from a
  blank grid, five difficulties graded by *solving* rather than
  guessing, nineteen techniques taught from positions that genuinely
  arose, and a hint button that names, shows and explains before it
  ever fills a square. Every puzzle has exactly one answer and can be
  reasoned to the end — the generator refuses to ship a grid its own
  techniques cannot finish. A mirror of
  [kmay89/puzzles](https://github.com/kmay89/puzzles)'s `sudoku/` (see
  its README there); update it by copying that directory over this one.
- `domino/` — the domino table, cantina style (a pile of bones on the
  desk opens it). Four seats, partners across from each other, seven
  bones each and nothing left in the pile — which is the whole game,
  because every bone you cannot see is in somebody's hand and working
  out whose is the entire skill. Play alone against three who count the
  bones and hear every *paso*, or put four phones around one table. A
  mirror of [kmay89/puzzles](https://github.com/kmay89/puzzles)'s
  `domino/` (see its README there); update it by copying that directory
  over this one.
- `games/` — the games room: one page listing everything here that is a
  game, split by how many people it needs. It exists because the desk is
  a scene rather than an index, and eighteen games do not fit on a desk.
- `checkers/ othello/ halma/ hearts/ euchre/` — five rooms built off the
  domino table, sharing its four-letter front door. Checkers is English
  draughts, where jumping is compulsory and that one rule is the whole
  game. Othello turns its discs one line at a time so you can see what
  caused it. `halma/` is Chinese checkers on the real 121-hole star, for
  two to six. Hearts and euchre are card games, which means their hands
  are secret — see **Hands on the wire**, below. Each has its own
  README.
- `solitaire/ minesweeper/ breaker/` — three rooms for one person.
  Klondike where the deal has already been proved winnable by a bounded
  solver before you see it; minesweeper where every field is dealt
  against a solver until one turns up that can be finished by reasoning
  alone; and a brick breaker with a curved paddle you aim with rather
  than a mirror you bounce off. Each has its own README.
- `well/` — *well*, a falling-blocks game that tries to be as
  absorbing as the classic and kinder than any version of it. The rules
  are the modern ones experts play by — seven pieces dealt from a fair,
  seeded bag that never looks at your board, wall kicks, a forgiving
  lock, Keep, previews, and scoring that makes a four-line Quad and a
  Twist worth chasing — and everything you see and hear is its own. The
  pieces are single fused bodies of glass, stone or paper in a lit
  three-dimensional well (hand-written WebGL2, with a Canvas2D version
  of the same picture wherever that isn't there), and every move is a
  note in the key of the world you are in, with clears landing on the
  beat. Ten worlds take you down the well, from Dawn to the Starfield at
  the bottom, and back up to the surface. It refuses everything that
  turns absorbing into compulsive — no streaks, nothing daily, no
  countdown to "again", nothing that punishes stopping — and runs end on
  "The well rests." Steady is a quiet twenty minutes: slow, even,
  nothing sudden, and an easy way to stop. The room also explains
  itself — how the rules work, why the game absorbs you, and what the
  research can and can't say — and it makes no health claim. Reached
  from the desk by a small stone well with a faint glow coming up out of
  it, and from the games room. Notes in `well/README.md`.
- `hive/` — *Hive Mind*, rethought from nothing. The game at
  [hive-mind-game.com](https://hive-mind-game.com) is a full beekeeping
  year: comb to zone, a forage dial, a tray of controls. This is the same
  hive with one verb. You are not the keeper and not a bee; you are the
  hive's attention, and a tap is what it notices. Tap a flower and one
  bee goes, then the rest follow once she has been there; tap the hive
  and the queen lays an egg, paid for in honey; tap a hornet and the
  nearest bees ball her. The comb and the meadow are one picture, so a
  drop of nectar is watched from the flower to the cell it lands in. A
  year is six short days, each night the hive learns one thing from
  three (each with a true fact under it), and winter asks for two
  numbers that are on screen from the first minute: enough bees to hold
  the cluster's heat, and enough honey to feed it. From the second day
  there is more to be good at, none of it required: loads of one kind of
  flower in a row grow, each day has a wish that earns a gold lesson,
  a hornet who gets home comes back with her sisters, and each year earns
  up to three stars that are kept across every hive and bring new queens. The rules have no
  screen in them, so `tools/hive-check.js` plays seven kinds of player
  through a few hundred years and holds the game to a contract: doing
  nothing loses, both lazy extremes lose, a newcomer who follows the
  screen sees spring, and a careful keeper brings home more honey.
  Nothing in it is an image or an audio file: the meadow, the bees and
  the music that writes itself in the key of the season are all made by
  the code as it runs.
  Reached from the Game Boy on the desk and from the games room. Notes
  in `hive/README.md`.
- `sunlight/` — *Borrowed Sunlight: The Back of the World*, an
  open-world adventure through the novel, opened by the Game Boy on the
  desk (a second cartridge beside Hive Mind) and the book itself.
  Gran's hill, house, cellar, shed, the woods, the hollow, the pond and
  the pit, Monday noon to Friday morning, every beat from the book. The
  world opens the old adventure way, key by key — except every key is
  real science (dark adaptation, induction, energy conversion, a
  water-drop lens, chemotaxis, mycorrhiza, nurse logs, the angle of
  repose, cryptobiosis, dormancy). Pixels, sound and music are all
  made by code as it runs: no image or audio files. Notes and the full
  design in `sunlight/README.md`.
- `library/` — the reading room: a voxel engine written from scratch
  that renders block worlds in a browser. An NBT reader and an Anvil
  region reader built from the documented formats, our own palette of
  materials, a greedy mesher and raw WebGL — so it ships none of
  Mojang's code and none of their artwork, and will render a Minecraft
  world you drop on it. It comes with an original library of its own,
  built in tribute to the Uncensored Library that Reporters Without
  Borders and BlockWorks put inside Minecraft in 2020. Reached from the
  desk by the console beside the Game Boy. A mirror of
  [kmay89/puzzles](https://github.com/kmay89/puzzles)'s `library/` (see
  its README there); update it by copying that directory over this one.
- `logic/` — *Yes or No*: Boolean logic explained from nothing, in
  plain language and entirely by hand. Flip two switches and watch a
  truth table fill itself in, race a ten-level wire against a two-level
  one under the same noise, add two numbers with AND and OR gates, wear
  out an analog tape while its digital twin stays perfect, and measure
  a qubit until the pattern shows. Reached from the desk by the light
  switch on the wall (below), or directly at
  [kmay89.com/logic](https://kmay89.com/logic/). A mirror of
  [kmay89/logic](https://github.com/kmay89/logic); update it by copying
  that repo's `index.html` over this one and re-adding the `<head>`
  block and the back-to-the-desk links.
- `chili/` — the kitchen table: my chili, written as data instead of
  prose. Every amount lives once in `chili/recipe.js`, per one pound of
  ground beef, and the page multiplies — set how much beef you have and
  the cans, the spoons, the broth, the number of bowls and the size of
  pot you need all follow, in American or metric with the other system
  in small print underneath. The four beans are shared out to whole cans
  by largest remainder, so a one-pound test batch asks for one dark
  kidney and one light rather than two-thirds of each. Cook mode shows
  one step at a time in type you can read from across the kitchen, with
  two big buttons pinned to the bottom of the screen, every step
  readable out loud, and nothing that has to be dragged, held,
  double-tapped or finished before a timer runs out — built for a cook
  who tires as much as for a teenager who has never made chili. Reached
  from the desk by the bowl beside Lupita's box. Format documented in
  `chili/README.md`.
- `stroganoff/` — the kitchen table's second recipe: weeknight beef
  stroganoff, steak strips and mushrooms in a sour-cream sauce over egg
  noodles. Its own `stroganoff/recipe.js`, per one pound of steak, read
  by the same calculator as the chili, so it gets the same dial, units,
  cook mode and read-aloud, plus a portobello swap.
- `recipes/` — the recipe book: a contents page at
  [kmay89.com/recipes](https://kmay89.com/recipes/) with a card for every
  recipe, the table of contents it's drawn from (`recipes/book.js`), and
  the calculator and styles every recipe page shares. Each recipe page
  links up to the book and shows the others on a shelf at the bottom.
  New recipes go in `recipes/<name>/`; how is in `recipes/README.md`.
  Reached from the chili's card on the desk and from the footer.
- `vantage/` — Vantage, an engine I built for people who watch one piece
  of ground change for a year. Fly the same route over a site every few
  weeks and it finds the same view in every flight, locks them all to one
  camera, and builds a page you scroll on a phone — plus the time-lapse
  films and an offline copy, from the same command. The room is a
  hand-written front door and a copy of the engine's demo story, which is
  simulated from end to end: a made-up park, flown by a drone that is a
  couple of thousand lines of Python. Reached from the desk by the drone
  on the shelf beside the tapes (in 1999, a stack of aerial prints with a
  loupe on the top one). `vantage/demo/` is a generated build — refresh it
  with `vantage/sync-demo.sh`, never by hand. The engine is
  [kmay89/timelapse_drone](https://github.com/kmay89/timelapse_drone);
  notes in `vantage/README.md`.
- `luma/` — Luma, a lithophane studio. Drop in a photo and it becomes a
  3D printable panel whose thickness is the picture: a flat insert for a
  frame, a curved nightlight shade, or a lamp that goes all the way round
  an LED tea light. A live Three.js preview lights it from behind;
  Auto-enhance stretches the photo's own black and white points to the
  full thickness range, Detail is an unsharp mask with a radius in
  millimetres so preview and export agree, and the fit check knows the
  plates of the common printers. The geometry is one closed indexed solid
  per model (a lamp is a ring, genus one) written as binary STL in a
  worker, and the photo never leaves the browser. Notes and checks in
  `luma/README.md`; `npm run check:luma` runs the geometry and image
  suites.
- `hollow/` — Hollow, a mold studio. Drop in an STL and get back the hollow
  of it: a two-part mold with three tapered alignment pegs on an L (so the
  halves only go together one way), a pour spout on the parting line, air
  vents wherever the pour would trap a bubble, band grooves or bolt holes
  and pry slots; an open mold for flat-backed pieces, which turns a hollow
  model into a body and a core with a collar; or a silicone master that
  prints standing in its own tray. The parting plane is chosen by trying
  every height and keeping the one that traps the least surface, and the
  preview paints what releases, what is steep and what is trapped before
  anything prints. Everything is a signed distance field traced by marching
  tetrahedra and simplified by quadric decimation, so every part is a closed
  solid, and it all runs in a worker in the browser — the model never leaves
  the device. Exports one STL per part or a 3MF with every part laid out on
  the plate for Bambu Studio. Notes and the maths in `hollow/README.md`;
  `npm run check:hollow` runs its suites.
- `workshop/` — the workshop: one page listing the 3D printer tools (Luma,
  Hollow, Cubby, Swatch, Cameo, Knurl and Tuck), reached from the desk by the scratch-built
  printer on the side table;
- `cubby/` — Cubby, a drawer-organizer studio. The inside of a drawer
  becomes a grid that fills it exactly; bins cover whole cells, can be
  split inside, made low or given a finger scoop, and join each other
  with a printed dovetail clip dropped into blind channels (or just by
  filling the drawer). Every bin and clip is one closed solid built from
  rings and earcut, with walls a whole number of nozzle lines; the
  download is a 3MF per plate with every part placed and named, or a ZIP
  with STLs and a print sheet, made in the browser with nothing uploaded.
  Notes and checks in `cubby/README.md`; `npm run check:cubby` runs them;
  and
- `swatch/` — Swatch, a test lab for the printer. A test is two things
  (slicer settings, or a geometry such as a hole's clearance) and a list
  of values for each; every pair becomes a labelled coupon, and a session
  puts two or three tests on one plate in the order they depend on each
  other: accuracy (a caliper gauge for the X-Y compensations, a peg-and-
  socket fit test, the first layer), then top surfaces (flow, ironing),
  walls and seams, finishing touches. The download is one 3MF whose
  `Metadata/model_settings.config` carries each coupon's settings as
  per-object overrides and whose sparse `project_settings.config` names
  the Bambu printer's own system presets, so Bambu Studio opens it as a
  project with no warning and the user's profiles untouched. The settings
  and their serialization were read from Bambu Studio's source. Notes in
  `swatch/README.md`;
  `npm run check:swatch` runs its suites; and
- `cameo/` — Cameo, a photo figurine studio. The subject is cut out
  (BRIA RMBG in the browser through transformers.js, or a wand and brush),
  tidied, and turned into a relief: an exact distance transform rolls the
  edge over with a quarter-circle profile, Depth Anything V2 lifts the
  nearer parts and adds fine detail, and one height-field mesher makes the
  figure (lying on its back, with a tab) and a pedestal with a slot, both
  closed solids, placed in one 3MF with per-object settings and the sparse
  Bambu project config. A relief, not a sculpture in the round: that is
  what a static page can honestly do. Notes in `cameo/README.md`;
  `npm run check:cameo` runs its suites; and
- `knurl/` — Knurl, a surface texture studio. An STL or OBJ is welded,
  its faces sorted into walls, tops, undersides and the bottom (or picked
  by tapping smooth regions in the 3D view), the chosen faces subdivided
  to a fine, watertight mesh and displaced along their normals by a
  procedural height field (twenty-three of them: knurl, hex, flutes,
  ripples, scales, leather, peel, wood, brick, dots, quilted, basket
  weave, herringbone, topo lines, hammered, low poly, seigaiha, arabesque,
  asanoha, chevron, dunes, linen, trellis, or a stamp of your text or
  picture) with a flat
  or around-the-axis mapping whose period closes the seam, within a height
  band, with an ombré if wanted. The relief is cut in by default, fades to
  nothing at the texture's edges and stays clear of the plate; only the
  textured faces are subdivided (long thin ones as stitched strips), so
  a cup gets the same 0.4 mm detail as a box at a fraction of the
  triangles; readouts and a heat view give the steepest real overhang,
  the finest feature against the nozzle's line and the thinnest wall
  under the cut, and one button scales the depth until it prints. The
  3MF carries per-object slicer settings that suit textured walls.
- `tuck/` — Tuck, a fold-up box studio. The box is a set of regions of
  the plane with a bottom and a top height (panels, hinge grooves from
  above, tongue grooves from below) that tile a sheet; the mesher caps
  each region, raises walls where height intervals differ and bands them
  at the sheet's levels, and welds one closed solid whose volume is the
  sum of area × height. Corner flaps fold in and their tongues lock out
  through slots placed where the folded tongue lands; a tuck lid with a
  thumb notch; a name on the first layer turned so it reads once the lid
  is closed, as a second part on filament 2; a folding 3D view; a die-line
  SVG for card. Notes in `tuck/README.md`; `npm run check:tuck` runs its
  suites. Twenty-two one-tap looks with shaded
  thumbnails, a live swatch, a fast preview with full-detail export, and
  a link that carries the settings. The bottom face is
  rasterised and a second-colour inlay (a pattern, a border, text or an
  image) is meshed as a closed solid two layers tall, exported as a second
  part on extruder 2 in the same object so Bambu Studio clips it out of the
  body. Notes in `knurl/README.md`; `npm run check:knurl` runs its suites.
- `privacy/ terms/ legal/ accessibility/` — the small print, kept
  humane.
- `netlify/functions/room.js` — the room mailbox, and the only
  server-side code on the site (see **One front door**, below).
- `tools/` — dev-only, never shipped. `room-check.js` runs the real
  mailbox and the real client against an in-memory store; `join-check.js`
  opens two browsers, links them with four letters, then cuts the wire
  and watches them put it back; `room-parity.js` proves every game's copy
  of the shared door is byte-identical and that every room's offline
  shell lists what the page actually loads; `rules-check.js` replays tens
  of thousands of games of the newer rooms in node and checks the
  invariants on every ply; `ai-check.js` plays each room's opponents
  against each other and requires every rung to actually beat the one
  below; `open-check.js` opens every new room in a real browser, plays
  it, and fails on any console error or on a board that turns out to be
  blank — the well twice, in WebGL and in 2D, and it also watches the
  well's demo for ten seconds and fails on anything that flashes;
  `well-check.js` holds the well to the promises that are easiest to
  break by accident — no borrowed names or health claims in anything it
  ships, every skin's colours told apart under three kinds of colour
  blindness and kept off the genre's classic mapping, every world's sky
  too dark to flash, a list of help lines checked within the year, and
  an offline shell that lists everything the page loads;
  `make-game-icons.js` draws every new room's icons analytically, so the
  repo carries no binary source asset nobody can regenerate.
- `netlify.toml` — hosting config: canonical-host redirect, security
  headers, and the one functions directory. Netlify serves the repo
  as-is; every pull request gets a deploy preview automatically.

## One front door

Every game here that two people can play together is joined the same
way: whoever starts it reads out four letters, and everybody else types
them. Same words, same screen, same four letters — the chess room, the
domino table, and HIVEMIND next door.

Behind it is `netlify/functions/room.js`, a pigeonhole that holds a
WebRTC handshake under a code for a few minutes and then forgets it. It
exists for one reason: a handshake is about 600 characters and can
never be read across a table, while four letters can. **Nothing about
any game passes through it** — no boards, no bones, no scores, no
accounts — and the moment two devices have shaken hands they talk
directly to each other and the mailbox is out of the picture.

Three things follow from that, and they are the point:

- **It is optional.** Offline, on `file://`, or on the GitHub Pages
  mirror, each game falls back by itself to the handshake it always had
  — a code you scan or paste — and says so plainly.
- **The link is watched.** A heartbeat rides the same channel the game
  does, so a chip on screen can show the round trip and tell the
  difference between somebody thinking and somebody in a tunnel.
- **It heals.** When a link dies, both sides find each other again
  under *the same four letters* — the host holds a key that reclaims
  them — and the game re-states itself. A chair keeps its seat, a board
  keeps its position and clocks, and nobody has to read out a new code,
  because there isn't one. The code and your seat are written down, so
  a phone that ran out of battery comes back to a **Rejoin** button.

`node tools/room-check.js` proves the mailbox and the client without a
browser; `node tools/join-check.js` proves the whole thing with two.

The door itself is now three files rather than one — `room.js` (the
mailbox client, the heartbeat, the healing loop), `table.js` (the whole
interface: the name box, the code in big letters, the lobby, the QR
fallback, the seating) and `cards.js` (a deck and a four-seat table,
shared by hearts and euchre). Each is copied into every folder that uses
it rather than loaded from one place, because every game here is a
self-contained folder that can be moved, mirrored or opened from a
`file://` path on its own. `room-parity.js` is what keeps that trade
honest: the copies must be byte-identical.

## Hands on the wire

The domino table set a rule that the two new card rooms inherit, and it
is the one architectural decision in this repository worth reading
twice: **a game with secret hands must not broadcast its state.**

A single shared snapshot would put four hands on four phones. Not
visible in the interface — but sitting in the message log of every
device, readable by anybody who opened a console. So the host never
broadcasts. It sends each seat *its own view*, built by the same
`publicView` the machine players reason from, and the other hands never
leave the host.

That claim is proved rather than asserted, by a permutation test: the
hidden hands are rearranged among themselves three hundred times and the
message is required to come back byte-identical. If it ever changes, it
encodes the split; if it cannot change, it cannot leak. Euchre's version
covers your *partner's* hand specifically — partners are not allowed to
see each other's cards, and a leak to your partner is a leak to the one
person best placed to use it.

## The light switch

There is a switch screwed to the wall behind the desk, right of the
window, at about the height a light switch actually lives. It is the
only thing in the room that isn't a world to pick up — it's a thing to
throw. Flipping it turns the room off for real: the lamp dies, the desk
goes dark, and the wall — which has had nothing to say all this time —
starts glowing. Follow the writing and you land in `logic/`, which is
the joke: every object on that desk, and the screen you're reading it
on, is made of the one question that switch can ask.

Escape turns the lights back on, for anyone who'd rather not hunt for
the switch in the dark.

## The cartridge

The desk is a game, so it starts like one. A fresh tab opens on a
power-on self-test — every number in it counted from the page as it
stands: the shapes in the scene, the worlds, the secrets, the images
(none) — and then a title screen with three buttons: **Start**, a
ninety-second **Quick tour**, and the one-page **Résumé** for the reader
in a hurry. Walking in switches the tube off, and the lamp in the room
behind it catches. It shows once a session, never on a link (`#hive`
lands on Hive Mind), goes straight to the title for someone who has been
before, walks in by itself after half a minute, and without motion is
simply a still screen with a button.

While the year is 1999 the page is seen through glass: scanlines, a
falling-off at the corners, hard-cornered controls. Flip the year and
the interface comes forward with the desk — round corners, no glass.
Finding a world drops a card from the top edge; the count beside the
headline is also a progress bar. Finding the last one brings up the
staff roll, which is also `#credits` and a line in the footer. Long
stories open on a short version with the whole of it folded underneath.
And ↑ ↑ ↓ ↓ ← → ← → B A does what it should.

The title screen is smoked glass: the room it belongs to is behind it,
dark, with the moon in the window. Someone who has been before gets a
three-line self-test about the save it found (what they opened is kept
on their own device and nowhere else) and a first button that says
**Continue**. Walking in, the headline and the controls come up one
after another once the lamp has caught. On the desk, the thing under the
pointer is bracketed in its own colour, and a sheet's story is typed in
under a second — all of it is in the page from the first frame, and a
tap finishes it. The staff roll also says how long you have been at the
desk.

`node tools/desk-check.js --only=title` checks the title screen and the
staff roll.

## How it's made

By hand, on purpose. The site is raw HTML, CSS and JavaScript — the
graphics are hand-rolled WebGL and SVG, the physics (camera momentum,
rubber-band springs) is a few lines of damped-oscillator math, and the
puzzle mathematics is computed live rather than quoted (the 2×2's
statistics panel derives the published God's-number distribution from
its own breadth-first table every time it opens). Design system: six
colour tokens, two typefaces that ship with every computer, three rules
of motion — documented at the top of `cube/index.html`'s stylesheet.

## Why

Because a personal site can be a place instead of a résumé. Everything
here is something I wanted to exist: a desk you can rummage through,
toys that tell the truth about how they work, and mathematics presented
the way it deserves — visible, touchable, and a little theatrical. It's
also a working demonstration that the plain old web — one HTML file, no
dependencies — is still enough to build something alive.

## Clone it, run it

Everything is static; any file server works (the web workers and the
camera need http(s), not `file://`):

```
git clone https://github.com/kmay89/ABOUT
cd ABOUT
python3 -m http.server 8000        # or: npx http-server -p 8000
# open http://localhost:8000/  and  http://localhost:8000/cube/
```

The cube scanner and the AR door additionally want HTTPS when not on
localhost (Netlify and GitHub Pages both provide it).

## Update it

1. Branch, edit, commit. There is nothing to compile — refresh the
   browser and your change is live locally.
2. Open a pull request. Netlify posts a full deploy preview on every
   PR, so changes are reviewed against the real thing.
3. Merge to `main` and Netlify publishes to kmay89.com.

If you touch the solving room, `cube/README.md` maps the architecture,
and the engine/solver files run headless in node for testing —
geometry, both solvers, the scanner's colour classifier and the map
endpoints all have harnesses that verify hundreds of scramble→solve
round trips before anything ships.

If you touch any of the game rooms, run the checks first:

```
npm run check        # parity, the well's promises, the mailbox, the chess room
npm run check:rules  # replays tens of thousands of games of every new room
npm run check:well   # just the well: names, colours, skies, help lines, shell
npm run check:luma   # the lithophane studio's geometry and image maths
npm run check:hollow # the mold studio: fields, surfaces, every kind of mold, the 3MF
npm run check:cubby  # the drawer studio: closed solids, the grid, the files
npm run check:open   # opens every room in a real browser and plays it
npm run check:ai     # the strength ladders — the slow one, a few minutes
npm run icons        # redraws every new room's icons, and Hollow's, from scratch
```

`check:rules` is not a smoke test: it replays tens of thousands of games
in node and checks the properties that, if they broke, would make the
game a different game — conservation, compulsion, termination, and for
the card rooms, secrecy. And it bites. It found a real bug in the brick
game's level generator, which was declaring almost every wall impossible
because its reachability walk stopped at the first brick instead of
flooding through breakable ones.

`check:open` earns its keep for a different reason: node can prove the
rules and it cannot prove the page loads. It caught a bug nothing else
could — a canvas is a *replaced* element, so `position:absolute; inset:0`
does not stretch it, and every renderer here sets `canvas.width` from
`clientWidth` on the way past. That is a feedback loop. The canvases were
doubling every frame up to 2²⁵ pixels a side, and the board was one flat
colour somewhere off the bottom of it. Nothing threw. The console stayed
clean. What caught it was asking whether the board was actually *drawn*,
which is the question a smoke test is most likely to skip.

`check:well` is there because the well's most important promises are the
kind that break without a sound: a label renamed in a hurry, a new skin, a
sky made a little brighter because it looked nicer. It reads what the room
actually ships — the explainer is rendered sheet by sheet into a pretend
document, so the ® is checked on the words a reader sees, in the order
they see them — and its colour maths has to reproduce published figures
before it is allowed to fail anybody's palette. Its first alarm was a
false one, and a fair one: the house stylesheet says "healing" (it is the
four-letter door's network chip), so the copy of it every room carries is
now read for exactly one thing, which is that it is still a copy.

And whichever room you touch, bump `VERSION` in its `sw.js`, or everybody
who installed it keeps the old one forever.

## License

MIT — see [LICENSE](LICENSE). The words and the likeness of the desk
are mine; the code and the design tokens are yours to take and retune.
