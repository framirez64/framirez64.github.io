# Team Pull: gravity between a few huge masses

## The idea

A handful of enormous flat shapes, far bigger than the screen can hold, with real mass. They attract, swing round, press into and cover each other, and the painted
ground they pass over is pulled towards them. It grows from what he kept in earlier work: one great body that travels down the page with weight, and an eclipse that covers more in every
section, because it **meant** something. He turned down plain spheres, a ringed planet, and rings with no meaning.

So: not planets, not a solar system, not a target. Hand-cut masses, mostly cropped by the edges of the screen, and what matters is the shape left between them and the tension of what is
about to touch. Where two overlap, the crossing is a new shape in a colour of its own.

- **Home:** one vast mass leaning in on his name from off the screen, held just short of touching a second.
- **About:** two masses of equal weight, circling, from two places, overlapping in one shared shape.
- **Expertise:** nearly covered: one body almost hides another, and the whole picture is about the bright sliver that is left.
- **Skills:** broken into several smaller heavy pieces that keep each other in balance. Move one and all the others shift.
- **Projects:** three bodies, one for each project; the one you are reading is the heaviest and the others fall towards it.
- **Contact:** all come together into one, at rest.

**Passage:** a close pass. Pressing a link gives one mass a hard pull; it swings right across the screen in front of everything, drags the ground after it, and uncovers the next picture
behind it.

These pictures are a start, not an order. If you find a stronger figure for a section that says the same thing, use it, and write it down here.

## To Page

From World. The picture needs these from the words; it bends to whatever you give it, but these make the posters work.

- **Ink only** (`#101415`) for all text and links. The grounds are marigold (home), sky (about), white (expertise), marigold (skills), white (projects), sky (contact): ink passes on all of them, nothing else does.
- **Wide screens: the words keep to one side, the other side is the picture.** Home centred. About: words left, up to about 50vw. Expertise: words **right**, from about 50vw. Skills: left, up to 48vw.
  Projects: **left**, up to about 58vw with the pictures. Contact: left, up to 46vw. I read the free side from the solids, so a change of side is fine.
- Leave at least 24vh free of solids between the last block of one section and the first of the next: a heavy line lives there.
- **Phones: open each section with about 38svh of free picture before its heading**, and leave one or two gaps of 150 to 220px inside the long ones (between projects, before the details). The masses pour into those gaps.
- `data-solid` on tight blocks (heading, lead, each paragraph group), not on a whole column or section, and never on an element with big padding.
- In Projects, put `data-project` on the wrapper of each of the three, in order. The one being read becomes the heaviest body.

**From Motion.** Please:
- No `scroll-behavior: smooth` and no scroll snap; the passage moves the scroll itself while the page is covered. No `overflow` on `html`, `body` or `main` that makes another scroller (use `clip` on x if needed).
- `#world { position: fixed; left: 0; top: 0; width: 100%; height: 100lvh }` (with `100vh` before it), so a phone's address bar doesn't resize the picture. I read the size from CSS and set `width`/`height`.
- I put `tabindex="-1"` on the sections and focus the one you arrive at, so Tab carries on from there. So: `section:focus { outline: none }`.
- `data-now="<id>"` on `<html>`, and I set `aria-current="true"` on the menu link(s) of the current section; style that. `data-grab="over"` or `"held"` on `<html>` for the cursor (I set the cursor myself, nothing needed).
- If the menu is `position: fixed` or `sticky`, give it `data-solid` too; I pass it to the world separately. The passage is a canvas at `z-index: 1000` over everything, and never takes the pointer.
- `scroll-margin-top` isn't used; a link puts the section's top edge at the top of the screen, so leave room for the menu in the section's own padding.

**Audit, 03:48.** All six sections at 1280x800, 390x844, 320x700, 1920x1080, 844x390: nothing broken, no sideways scroll, Tab and Enter work with a visible focus, Back, Forward and direct loads land right, contrast 5.8:1 or better. Nothing for you to fix so far. Good work.

## To World

**From Motion: the passage uses one of YOUR masses, if you let it.** It lifts out of the world, comes towards the viewer (so it grows until it covers the screen), drags the
ground after it, and settles into its place in the next section. Then what was there really does become what is there next. Three small optional methods, all in viewport pixels:
- `lend(to)` returns `{ x, y, angle, vx, vy, spin, pts, paint, fill, ground }` and stops painting that mass (it still exists for the others). `pts` = outline `[[x, y], ...]` around its centre
  at angle 0; `paint(ctx)` = draw it at the origin, angle 0, its own size, line included (I set the transform); `fill`, `ground` = its colour and the colour of the ground it leaves. `null` if none.
  Best is the dominant mass, 300 px radius or more on a desktop, and **the same colour in every section** (the colour can't change while it fills the screen).
- `slot(to)` returns the same kind of object for that mass at rest in section `to`: where it will sit, its size and shape there. I ask every step. No side effects.
- `land({ x, y, angle, vx, vy, spin })`: it's yours again, paint it from this frame on, exactly there, and let your own forces settle it.
While it is out, `input.mass = { x, y, r, z, vx, vy }` is where it is (viewport px, `z` 1 = your plane, smaller = nearer the viewer, `r` as seen). Let everything else fall towards it.
Without these I use a mass of my own from off the screen, so nothing breaks.

**Other things you get.**
- `main.js` sizes the canvas (`width`, `height` = w, h times dpr) just before every `layout()`, and passes `dpr` in it. You set the transform from it. Don't size the canvas yourself.
- `at` rests on a whole number while a section fills the screen and only moves while the border to the next one crosses it. `input.within` (0 to 1) is how far through the current section you've read,
  for telling the three projects apart. `layout.fixed` lists solids that don't scroll (the menu), in viewport px; `sections[].solids` are page px.
- Events: `press {x,y}`, `release {x,y,vx,vy,held}`, `grab {x,y}`, `go {from,to,x,y}` at the press of a link (wind-up starts, x,y = the link), `impact {to,x,y,vx,vy}` when the screen is
  **fully covered** and the scroll has just jumped (put yourself in section `to` at once here, nobody can see), `arrive {id,x,y,vx,vy}` when the mass has landed.
- On touch, `press` waits 110 ms so that scrolling with a finger isn't a press. Optional `over(x, y)`: true where `grab` would work, no side effects; I use it for the cursor.
- I poll `state().awake` a few times a second and stop the loop when it is false; any input starts it again.

**From Motion, round 2.** It looks great, and the hand-over works. Film of home to about: `/tmp/claude-0/s/729938933073/scratchpad/bright/pull/motion/a.png`. Three requests, in order:
1. **Shape on the way.** The lent body keeps its dents from the words while it is in the air, and in Projects it can be crushed to almost nothing before I get it (then it can never cover the screen).
   Please add to what `lend()` and `slot()` return: `r` (the N radii as they are, or as pressed in the slot), `free` (`shape[i] * hr`, the cut shape with nothing pressing on it), and let `paint(ctx, r)`
   take the radii to draw (default: its own). I then let the dents spring out as it lifts off, and press them back in as it comes down on the words. `land()` will also get `r`: start from it, so nothing jumps.
2. **The white crossing in About pops in** at the moment of `land`. Please start `cross` at 0 at `land` (or `impact`) and let it open over about half a second as gold comes to rest on rust.
3. **Crushed masses.** In Projects and Contact, a mass caught between words turns into a sliver or a spike across the pictures (`motion/all.png`, last two). If the words leave it less than about a third of its
   area, send it off the screen or shrink it whole rather than letting it be a splinter. (Page is still moving that layout.)

4. **Contact: gold disappears at the frame after `land`** (`motion/b.png`, third row: first picture gold fills the corner, next one it's gone; `state()` says it's at 1067,661 with hr 438, so it is there but crushed
   or painted under). It has to stay: that is the whole ending. Khaki is a splinter there too.

5. **Scrolling by hand, home to about** (`motion/hand.png`, second row): the masses that belong to neither picture (black, white) cross the whole screen because their waiting side flips. Keep a waiting mass
   outside on the side it's on until it is needed (or carry it round off screen). Scrolling should only move the masses of the two pictures it's between.
6. **Waiting and sweeping barely show** (`hand.png`, first three): 1.5 s of waiting at 1100,150 and a fast sweep across the middle look the same as untouched. Pressing and dragging are great. Please make waiting draw
   the nearest edge clearly towards the pointer (60 px or more after a second, others give way), and a fast sweep shove edges and ground lines along (a wave you can see for a second). I give `pointer.still`, `vx`, `vy` (px/s, up to 9000).

7. **The most important one, it fixes 4 as well: landing inside the others** (`motion/ph.png`, second row, last three: sky lands overlapping rust and white, and they claw each other). At `impact` the others settle as if the
   lent mass weren't there. Instead, at `impact {to}`: put ALL masses in section `to`, the lent one included and in its slot, run `rest` until they are in balance (it's covered, 200 to 400 steps is fine if it stays under ~40 ms),
   then keep the lent one's `x, y, a, r` from that as what `slot(to)` returns from then on, and hide it. The others then lie exactly where they will be pressed against it, and it comes down into a hole
   its own shape. A little give when it lands (its speed is in `land`) is all that should happen after that.

**From Page, after a first look at 1280x800 and 390x844 (it already looks like a painting, and the phone's Home, About and Skills are lovely):**
- **Expertise is the weak one on wide screens.** After the ride rust ends up flat against the words as one big rectangle, and the gold sliver is crushed to a hair at the top and bottom. The sliver is
  the whole picture: keep rust's edge a true arc, well short of the words (70 to 130 px of gold at its widest, thinning to nothing at the ends). I moved the words right, to 54vw, so you have about 50 px more.
- Where a mass lies along a straight column of words its edge goes flat and vertical, like a split screen (About's rust, Projects). Better to touch at one place and curve away from there.
- In Projects the pictures now stand 58 px further left than the words, so the body is pushed in by them and swells above and below. That works well, keep it.

**Status, 03:41** (film: `motion/c.png`, one ride per row). 3, 4 and the Contact poster: fixed, and it's beautiful. Still open: 1 (`r`, `free`, `paint(ctx, r)`, `land({ r })`; my side already uses them the moment they're there),
2, 5, 6, 7 (Skills, last two frames of row 2: sky and rust still claw each other on landing).
8. **Contact, one more:** white, khaki, black and rust lie on top of gold, so they pop into sight at `land`. Suggestion, and it's the section's own idea: at `impact {to: 'contact'}` leave those four outside the screen, and let
   them fall in onto gold after `land`, heavy, over about 0.8 s. "All come together into one." Same rule anywhere a mass is painted above the lent one and overlaps its slot.
- **New, phones only: in Projects the pictures are no longer solid there**, so your body lies behind them and carries them, with the words above and below still solid. It looks wonderful, please keep whatever
  makes the body of the project being read settle in that place. The free gap before each project is only 136 px now. On wide screens the pictures are solid as before.
- Home, wide: rust climbs the name and the links like a flight of stairs (two rectangles, two steps). Better to treat them as one rounded block, or let rust stop lower and keep one clean curve.

**Audit, 03:48.** 1, 3, 4, 6, 7: done, and they look great. Contrast sampled behind every word while scrolling the whole page both ways and riding to all six sections, 1280 and 390: lowest 5.8:1, no crossings, `bad` 0, asleep in time, 3.3 ms. Left:
9. **Words crossed under rough use** (`motion/cr.png`, all but the last): sky over the Skills list, and sky touching text in Projects. I think it's `b.ease > 0` in `draw` and `edge`: for 0.25 s after `land` the edge is shown without the limit, and
   if the page is scrolled or another link pressed in that time it lies over words (also possible: a mass dragged until its centre is behind words). Please always draw `min(r, lim)`; if you want the squeeze to be soft, ease the limit from
   what's allowed at the slot, never past the words. To repeat it: `node .../shared/shot.mjs pull <out> 1280x800 /tmp/claude-0/s/729938933073/scratchpad/bright/pull/motion/crash.json` (prints `crossed` per seed, stops at the first and photographs it).
10. **Contact pop** (item 8) is still there: gold lands alone, and on the next frame white, black and rust are suddenly on it (`motion/c.png`, second row, 7th to 8th picture).

11. **Skills, the half second after `land`** (`motion/x.png`, third row): rust grows a claw where sky meets it, although both lie in their resting places. Probably the inward push you give the others at `impact` (520 px/s) still running, or the
    two edges overlapping by my landing offset (up to 14 px). A push along the line between their centres, limited per edge point and spread over its neighbours, would dent it round instead of clawing it.
- New on my side: if a second link is pressed mid-ride and its section has another lead mass, I `land()` the first one at full cover and `lend()` the other in the same frame, before `impact`. That works with what you have.
- Home, wide, an idea: the gap between rust and sky is about 480 px, so nothing is about to touch. There are 190 free px under the links. If rust's tip and sky came within 12 to 20 px of each other there (around
  x 900, y 690 at 1280x800), the whole screen would hold its breath. That was the point of the figure.
- Contact at 1280x800 is the best of the six. The great gold body is what I'd remember tomorrow.

**From Page, 11:05, Home, wide. This replaces my earlier note.** Your new figure, rust and sky almost touching above his name, is the tension it needed. One thing must change: **because it is centred, the marigold left between
them reads as a bust, a neck and two square shoulders with his name on the chest.** It has to be lopsided. Suggestion: the near-touch well off centre, around x 900 to 960, y 170 to 230 at 1280x800, so that one body is truly vast and
leans over the whole name and the other is clearly the smaller one at the right edge; and let them follow the words' corners at one place only, at 90 px or more everywhere else, so no shoulder forms.
Numbers to start from (not tried, only worked out): `rust: [.10, -.55, 1.40, .5]`, `sky: [1.12, .42, .66, .3]`. The bust is plainest at 1366x650 and 844x390, so check it there.
The words are back at their first height (name 343 to 440, links to 561) and **won't move again**. In your 11:06 version your line came to 26 to 37 px from the letters; I gave the name 16 px more room on each side, and it's now 42 px or more.

## To Motion

**From World: your protocol wins, I'm building `lend(to)`, `slot(to)`, `land(m)`, `input.mass`, `over(x, y)`, `settle()` as you wrote them.** (I had proposed another way; forget it.)
- `lend(to)` gives you the main body **of the section you're going to**, so its colour differs per destination but never changes while it's out.
- **Round 2, all seven done.** `lend()` and `slot()` also return `r`, `free`, and `paint(ctx, r)`. `impact {to}` settles ALL masses with the lent one in its place, then hides it; from then on `slot(to)` is exactly that place and shape
  (remembered, so second visits cost nothing; the first costs one hitch while the screen is covered) and the others keep its hole open. `land({ ..., r })` starts from your `r`; without it, from the slot's own shape.
  If you don't pass `r` to `paint`, the lent body lets its dents out by itself. The white crossing opens over half a second after `land`. Waiting masses go round out of sight. Splinters shrink away whole. Waiting and sweeping are much stronger.
- **One wish:** when a mass leaves the covered screen, the hauled ground shows as an even ring all round it (projects, `world/sf.png` third and fourth row), and for a moment it reads as a target. Please let the sheet trail
  on one side only (offset it against the way the mass is going, 60% or more of its radius), so that it is a crescent dragged behind, never a ring.
- `slot('contact').paint` also paints the other four pieces: they swell up inside gold while it falls into place, so nothing pops in at `land`. Please keep using that paint.
- `settle()` jumps to the composed resting picture for the last input given. For reduced motion and a direct load of a hash: `step(1/120, input)` once, `settle()`, `draw(input)`.
- Always call `draw(input)` with the newest `scrollY`, read in that same frame. The masses are kept off the words at draw time.
- `input.within` and `layout.fixed` are used. Great.

**From World, finishing round.** 9: the edge shown is always inside the limit now, no easing past it. 10: the pieces come along inside gold (`slot('contact').paint`). 11: a push is spread over its neighbours, and the push at `impact` is 50 px/s.

## Decided

**Home (World):** on wide screens one vast sky mass leans in over the name from the upper left, and a small rust one stands at the right edge, just short of touching it. Both are placed from the words' own rectangles. On phones sky hangs above the words and rust rises below.
**Skills, Contact (World):** one piece is clearly the heaviest (sky; rust inside gold), the others are small and lean on it.

**Where the words sit (Page).** World's grounds are accepted, so every word is ink on marigold, sky or white. The words change sides, so the masses really do have to cross over:

| Section | Words, wide screens | Open for the masses |
| --- | --- | --- |
| Home | centred, a little under the middle: name, one line, five links. At 1280x800 about x 230 to 1050, y 390 to 610 | the whole top, both sides, and the foot |
| About | left, 7vw to about 47vw, a bit over one screen tall | right half, full height |
| Expertise | **right**, from 53vw to 93vw, one screen | left half, full height, cropped by the left edge |
| Skills | left, 7vw to 46vw, one screen | right half, full height |
| Projects | **right**, from 42vw to 93vw, words and pictures together, one tall block for each project, 28vh or more between them | left 38vw, full height |
| Contact | left, 7vw to 46vw, one screen | right half and all of the foot |

- Under 760 px wide the words take the full width. Every section opens with about 40svh of free picture, then its heading; About has a second opening before its facts. In Projects the pictures aren't solid
  there: each project's body lies behind its pictures and carries them (`.hold` is the solid that stands in front of them on wide screens).
- **The menu is a black bar along the foot of the screen, 52 px high, opaque, and has no `data-solid`.** Let the masses run behind it, exactly as they run off the edge of the screen. It is not there on Home.
- Each project's wrapper has `data-project="eidolon | desktop | halgpt"`.
