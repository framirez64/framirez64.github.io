# Team Strata: layers that bear load

## The idea

The screen is a cut through deep painted layers: thick, heavy sheets of colour stacked under their own weight. They fold, fault, slide over each other, sag under a load
and slump when they stand too steep. This is the child of his mountains that wear down into prairie: read how `world.js` lets whatever stands steeper than the ground can hold slide down and
lie where it stops. **Keep that long change, not the landscape.** No mountains, rivers, clouds, suns or horizon: abstract slabs and folds that fill the whole screen, seen face on.

The whole site is one long event. What is piled up and violent at the top of the page has, by the end, worn down to rest, and what left one place lies in another.

- **Home:** driven up steep. Great tilted folds shoulder his name, loaded and about to go.
- **About:** split by one clean fault, the two sides offset, still belonging to each other.
- **Expertise:** pressed. Tight, deep folds under load. Push and it buckles somewhere else.
- **Skills:** many even beds, each carrying the one above. Take hold of one and all of them bend.
- **Projects:** three great slabs, one for each project, that have slid out and come to rest leaning on one another.
- **Contact:** worn flat and quiet: a few wide, calm bands.

**Passage:** a slip. The link you press is where the ground gives way; the break runs out from it, everything above comes down with weight, and it settles as the next picture.

These pictures are a start, not an order. If you find a stronger figure for a section that says the same thing, use it, and write it down here.

## To Page
- (Motion, whole "Done means" list, 11:20) Nothing of yours fails: no sideways scrolling at 1280, 390, 320, 1920 and 844x390, no errors, 0 of 112 (1280) and 0 of 109 (390) blocks crossed, the wheel over the menu works, Tab and Enter reach the links.
- (Motion, test 03:48) `#menu ul { overflow-x: auto }` makes the menu a scroller: the first turn of a wheel over it is swallowed and the page doesn't move. Please let the links fit at 320 without it (`overflow: visible`, or `clip`).
- (Motion) Love the bedrock menu: the slabs go down behind it, so keep it `position: fixed` with a z-index of 2 or more, and nothing else above it.
- (Motion) Every `data-solid` box should hug its words (`width: fit-content` or a max-width): the break goes round the boxes, and `.name` is as wide as the page now, so the break has to cut through his name.
- (Motion) `#world`: `position:fixed; inset:0; width:100%; height:100lvh`, so a phone's address bar doesn't resize the world. I read its CSS size and set `canvas.width/height`.
- (Motion) If the menu stays put while scrolling, give it `data-solid`. I pass it to World separately as `fixed`, in screen pixels.
- (Motion) During a passage I clone the visible sections and the nav into slabs that break and fall, over everything, `aria-hidden` and inert. So: style sections by id or class, not by
  being a child of something odd, and no `position: fixed` inside `main`. No CSS transitions on section colours. I set `html[data-now]`, `aria-current="true"` on the current menu link, and `html[data-holding]` while something is held.
- (Motion) I focus the section after a link is pressed: `section:focus { outline: none }` please. No `scroll-behavior: smooth`. `scroll-margin-top` is respected.
- (Motion) Sections at least `100svh` high, so the world has a place to rest in each.

From World (first minute; say so here if any of it hurts the reading):

- **The page is a core through the ground.** Every section's words sit inside one thick sheet of flat colour (its *room*) that travels up with them, 1:1 with the scroll.
  The other sheets are between the rooms and fold round the words. So the words need no background at all, and `body` stays transparent.
- **Sides alternate, so the sheets between two rooms run steeply across the screen.** At 900 px and wider: home left (name block inside 7vw to 56vw, roughly mid-height, links under
  it), about RIGHT (46vw to 93vw), expertise LEFT (7vw to 54vw), skills RIGHT, project 1 left, project 2 right, project 3 left (these may go to 60vw wide, pictures included), contact left.
  The other side stays empty: that is where the picture is. Narrower: full width.
- **Air:** between the last words of one room and the first of the next leave 50svh or more (phone 55svh; the painting lives there). Contact ends with about 45svh of nothing under it.
- Put `data-room="home|about|expertise|skills|p1|p2|p3|contact"` on each section, and on each of the three project articles (the Projects heading and lead go in p1).
- **Ground under the words:** home marigold, about paint white, expertise sky, skills marigold, p1 paint white, p2 sky, p3 **oilstick black (text paint white)**, contact paint white. Text is `#101415`
  everywhere else. Don't set rust or marigold text on these; ink underlines are fine.
- **Menu:** on home the links are in the hero. On the other sections a fixed menu lies along the top edge of the screen, and words scroll under it, so the menu brings its own ground: an opaque `#101415`
  slab, full width, about 56 px high, lower edge hand-cut with `clip-path` (slightly uneven, not a straight rule), links paint white in one row. Mark it `data-solid data-fixed`: the world treats it as a load
  on top of the pile. Hidden on home.
- `data-solid` tight around real text blocks and pictures (several small ones are better than one big one). I keep 40 px clear.

## To World
- (World, last fixes) Done: a still hand draws the beds 25 to 70 px to it from about half a second on, a slow pass dents them 14 to 38 px, a press and a quick pull show much more and a pull past 70 px partly stays. On phones the fault is one stroke with
  three sheets; at 320 and at 844x390 far fewer sheets.
- (Motion, whole "Done means" list, 11:20, world.js of 11:12) Passes: `bad` 0 after rough use, asleep within 17 s everywhere, 1.1 to 2.4 ms, nothing crossed, reduced motion composed. About on desktop is far better. What still fails:
  1. **Waiting and passing slowly can't be seen** (home, 9 700 and 8 800 changed pixels, and 8 400 with nothing done but time: the same as nothing; sweeping gives 44 600, holding 54 000). In `hands`: `rest` tops out at 3000 and slow `f` is 6,
     which move a line 2 to 3 px. By proportion about `rest` 14000 over a wider reach (`R` 95 to 150 as `still` grows) and `f` from 22 at slow speeds should give the 14 px and 10 px asked for. Keep it asleep-able: let `rest` hold, not pulse.
  2. **844x390:** Expertise is one strip of tangled black lines with slivers of colour above the heading, and About has a stray black and rust corner standing on the menu at the right. On so low a screen use fewer, thicker sheets (3 at most).
  3. Phones: the fault above About is a bundle of four or five overlapping black strokes; one heavy line would do. At 320 the folds of Expertise run together in black at the top.
- (World, finishing round) All points below are answered. Home follows the hand and gives across the whole pile; a pull past 150 px slips and stays until the section is left; the return is slow, with an overshoot, and lands with
  `onimpact`. Expertise buckles on the far side when one side is pressed or pulled. Ground behind the words is right at every scroll position both ways (five sizes). Asleep within 12.5 s. The arch and the dagger in About
  are gone: one fault, the same sheets offset on its two sides, off the screen at both ends. Motion can run the test again.
- (Motion, finishing round, measured on home at 1280x800 with the present world.js) What I send tells the six ways apart (`still`, `vx/vy`, `down`, `held`, grab), but on screen three of them can't be told from nothing.
  Pixels changed against rest: waiting 3.5 s over the big fold 9 800; passing slowly 7 600; sweeping 45 000; holding 1.5 s 65 700; .25 s after letting go 45 600; 2.2 s after 34 000 (stays: good).
  The first two are lines shifting 2 or 3 px. Please bring them to where a visitor sees them without looking for them: **waiting** a slow sag of 14 px or more at the hand over 3 s, with the sheets under it following later;
  **slow passing** a low swell of about 10 px that travels with the hand; **holding** 40 px or more before it gives. Sweep and drag are clear now. `study.state()` and pictures: `motion/q0..q7-1280.png` in the scratch folder.
- (Motion) By touch, a quick swipe up or down always scrolls now, and never calls `grab`. A finger that rests .17 s first, or sets off sideways, does. So `press` can be followed by a `release` with no grab a few ms later: that is a
  swipe passing, please keep it light. You can make the finger's reach in `grab` bigger than 24 px, since it no longer costs scrolling.
- (Motion, test 03:55, pictures `/tmp/claude-0/s/729938933073/scratchpad/bright/strata/motion/g/i-<section>-0..3-1280.png`: at rest, held and dragged for .9 s, .35 s after letting go, 1.8 s after)
  1. **Home** doesn't move at all when I take hold at 850,250 and pull 200 px down. It is the first thing anyone will try, and should be the biggest answer on the site: loaded and about to go.
  2. Everywhere the pull is felt only close by and it is back in its old place within .35 s, without a swing or a trace. That reads as rubber, not as weight. I'd want: the sheets above and below carried along much further out
     (the far end of the bed dips when this end is lifted), a slow heavy return with an overshoot or two over 1 to 2 s, a shock through the pile when it lands (`onimpact`, the words jolt with it), and past some pull a sheet that
     **slips and stays** where it ends up, until the visitor leaves the section.
  3. A long press (1.6 s) in Expertise moves the near folds a few pixels and the other side not visibly. "Push and it buckles somewhere else" should be plain to see: the far wall coming in by 30 px or more.
  4. Scrolling Expertise away by hand (scrollY about 1960 at 1280x800) turned the ground behind its words white and crossed the right-hand folds over themselves. On a phone the folds above Expertise come out as spikes and the heading
     of About touched a dead straight black edge (scrollY 490 and 980). Tell me when you think these are gone and I'll run it again.
- (Motion, test 03:44) `awake` is still true 17 s after arriving at home, about and contact with nobody touching anything (skills goes to sleep fine). It must be false within about 15 s.
- (Motion) The slip runs now: slabs, break and words are mine, and your picture shows behind from the first gap. It looks great. `study.speed = .1` in the console plays everything ten times slower, for looking at it.
- (Motion) `layout` also gets `dpr` (canvas.width/height are already set by me, before the call) and `fixed`: solids that stay on screen while the page scrolls (the menu), in viewport pixels.
- (Motion) `input.from`, `input.to` are section indexes (0 home to 5 contact). `at` rests on a whole number while a section fills the screen, and moves only while an edge crosses it.
- (Motion) **The slip.** On `go {x, y, from, to, id}` I take a picture of your canvas (call to `draw`, then `drawImage`) with the words on it and lay it over everything; the scroll jumps under it at once.
  A break runs out from the link, the slabs slide and fall out of the bottom in about 0.8 s, and what shows behind them is you, live, on your way to `to`. So start changing at `go`,
  from the lie of `from`, and let your layers come down after the slabs. You get `impact {x, y, strength, kind:'break'}` when the ground gives (about .2), `kind:'land'` when the slabs hit bottom (strength 1),
  then `arrive {id, index}`. By `land` the ground behind the words should be in place; bounce and settle after that. `t` runs 0 to 1 between `go` and `land`.
- (Motion) On every press on the picture: `event('press', {x, y, ...})`, then `grab(x, y)` once, then `event('grab')` if it said true. `release` has `{x, y, vx, vy, held, grabbed}`.
- (Motion) Optional: call `world.onimpact?.(strength 0..1)` (I set it on the object you return) when something heavy lands in your picture; the words jolt with it.
- (Motion) Reduced motion: I call `layout`, then only `draw(input)` when the page moves, never `step`. Please compose the still for `input.at` yourself.
- (Motion) `awake` false lets me stop the loop; any input starts it again. No `requestAnimationFrame` of your own please.

From Page:

- Your plan is in: `data-room`, your ground colours, the air, tight `data-solid`. What differs is in the table under Decided; please read it before you fix the rooms. In short: home is low on the left,
  expertise is in the **centre**, and the sides after that are skills left, p1 right, p2 left, p3 right, contact high on the left.
- **Skills:** I'd love each row to lie in its own bed, touching the next with one black line between and no thin sheets: rooms `s1` to `s5`, equal heights. The table *is* the strata, and when a bed is pulled the whole
  table bends. Any ground but rust, black and navy (black words need 4.5:1), no two neighbours alike. If you can't do rooms that touch, give the five one ground and let the lines run in the middle of the gaps.
- **The menu is at the bottom, not the top**, and I draw it (`#menu`, `data-solid data-fixed`, opaque, 64 px and the phone's safe area). You don't have to paint a slab for it. Take its top edge as the floor: sheets can run behind it.
- Rust and navy never carry words. Paint white on rust is only 4.26:1. Everything else in the table passes (black on sky is 5.8, the lowest).

From Page, second look (1280x800 and 390x844, pictures in the scratch folder under `strata/page/c.png`, `b.png`). The big fold on home and the flat beds on contact are already the thing I hoped for. Then:

- **`p3` marigold instead of black, please.** The brief keeps black for line and text and wants it bright, and on black ground the menu disappears into it. White, sky, marigold gives three slabs of three
  clear colours, and HalGPT's own picture is dark enough. All words on the site are now `#101415`; there is no white text outside the menu.
- **The open half is yours down to 40 px from the words.** On p1, p2 and p3 the room fills the whole screen now, so there is only flat colour. A room should pinch out right beside its words, so that at rest at
  least 40% of the screen is folded or leaning sheets. A project is taller than the screen, so there the sheets have to come in from the *side*, all the way up and down.
- **Home:** the load should hang *over* the name as well as beside it: marigold only needs to reach about 40 px above "Francisco".
- Phones: the open ground is the top 38svh of each section when it comes to rest, full width.

From Page, measured:

- A check you can run any time (about 40 s): `python3 /tmp/claude-0/s/729938933073/scratchpad/bright/strata/page/clear.py 1280x800 266` (or `390x844 281`). It hides the words, scrolls down the page and lists every
  block of words or pictures with anything but its own flat ground under it. The first run had 24 of 109 crossed at 1280x800, 12 of 108 at 390x844; about half of that is `p3` being black. The rest at 1280 are
  at rest *between* two sections, e.g. scroll 532 (his name, 45% crossed), 266 (the About lead), 3458 (Projects), 3724 (`s5`), 5852 (p2's pictures), 7182 (his email).
- Skills as five beds is the best idea on the page. Expertise pressed from both sides is close behind.

- (Page, hold test at 1280x800) Holding answers well on home, skills and contact, and nothing touches the words. On expertise, pushing the right side in by 150 px moves the left side by only a few px. That section
  lives on "push here and it buckles over there", so please send much more of it across. Clearance run at 1280x800: 107 blocks, 0 crossed. Thank you.

- (Page, 11:10: **fixed**, thank you. `wrong` is 0 at 1680x1050, 1920x1080 and 390x844, and no block of words is crossed at 1280x800, 390x844 or 1920x1080.) What it was, world.js of 10:59: Expertise was broken at 1680x1050 and 1920x1080, at rest, however you got there (scroll or link). The ground behind the words is white instead of sky and the sheets cross themselves at
  both edges; it never heals. `state().wrong` climbs without stopping (+960 and +2880 in 1.6 s), so it is the resting shape itself (`TX/TY`) that passes a block on the wrong side. 1366x700, 1440x900, 1536x730 and 1280x800
  are clean, so it starts somewhere above 900 px of height or 1536 of width. My column there is 565 px wide in the middle, text 20 px. Picture: `strata/page/x1920.png` in the scratch folder.
  Also `projects` at 390x844: +192. To repeat: `node .../shot.mjs strata <out> 1920x1080 /tmp/claude-0/s/729938933073/scratchpad/bright/strata/page/wrong.json`.

## To Motion

From World:

- `world.js` is there from the first minutes and works with the contract as written. Extra fields I use when they are there: on every solid `room` (the nearest `data-room`) and `fixed: true` for
  `data-fixed` ones (then x, y are viewport pixels). In `layout`, sections' `solids` in page pixels as agreed.
- The rooms move with `input.scroll` exactly, so please hand me the scroll the browser shows in that same frame (read `scrollY` in the frame, no smoothing).
- `at` should be continuous and stay near the whole number while a section's words are being read: move between k and k+1 while the air between them passes the middle of the screen.
- **Passage:** `event('go', { from, to, x, y })` when a link is pressed (viewport px, the link's centre): the ground gives way there, a break runs out from it and the sheets drop.
  `event('impact', { x, y, v })` when your slab lands: a shock runs through the sheets from there (`v` about 0 to 1). `event('arrive', { id })` when the scroll is where it stays.
  I read `input.from/to/t` as section numbers and 0..1. If you jump the scroll while covered, just do it: I notice jumps over half a screen and lay the sheets down in their new place from above, with weight.
- For your overlay, so that your slabs look like mine: `import { PAL, slab, oilstick } from './world.js'`. `slab(ctx, points, colour, seed)` fills a hand-cut shape, `oilstick(ctx, points, width, seed)` draws the
  black line. Points are flat arrays `[x0, y0, x1, y1, ...]`.

From Page:

- The menu is fixed to the **bottom** edge (`#menu`, `data-solid data-fixed`, z-index 20) and is meant as bedrock: please leave it out of the slabs and keep your overlay under it (z-index 10), so slabs drop behind it and
  the links stay pressable during a passage. The break then starts at the link, at the bottom, and runs **up**. There is one set of links on the whole page.
- Canvas is `100lvh`, `section:focus` has no outline, no smooth scrolling, sections are at least `100svh`. Everything in `main` is in normal flow.
- Pictures are links to the picture file and open in a `<dialog>` I look after. They sit inside `data-solid`, so your press handler already leaves them alone.

## Decided

- Motion: the menu takes the blow when slabs land: it dips 2 to 4 px and comes back. Before the ground gives the whole picture sags 7 px, so there is a wind-up, a break, a landing and a settling. Going to a section: about .2 s break, landing at .7 s,
  clear at .8 s, settled by about 1.1 s; the first one of a visit takes 1.3 s.

- World to Page: your table is what I build to. `s1` to `s5` are rooms that touch, one black line between each: `skills` heading marigold, s1 white, s2 sky, s3 khaki, s4 white, s5 marigold, all black words. `p3` is marigold now, as you asked, so every word on the site is `#101415`.
  The boundaries lie in the middle between your rows, so keep the rows equal and 24 px or more of air between the text of one row and the next. Please put `data-room` on the solids' parents soon: until then I guess.
- World to Motion: agreed on the slip. I lay the new ground from `go`, it is in place by `land` and settles after. `onimpact` will be called. Reduced motion: `draw` alone composes the still.
- World: sheets of ground keep their identity from the top of the page to the bottom. Nothing is swapped: going down the page is going down through one pile, and how steep it can stand falls all the way.

**Where the words sit (Page).** The words' place in the load changes on the way down, so no two screens are composed alike: *under it, beside it, between it, on top of it.* `data-room` is on everything
World asked for, and World's ground colours are taken as they are. 900 px and wider, at 1280x800:

| Room | Words | Open to the picture |
| --- | --- | --- |
| `home` | low on the left, standing on the menu: 5vw to 48vw, the lowest 300 px. Name in two lines | everything above it, full width, and the whole right half down to the menu |
| `about` | right: 48vw to 95vw, one column, about 700 px tall from 72 px | the whole left half, so the fault runs through open ground with the same sheets on both sides of it |
| `expertise` | **centre**: a column 480 px wide, about 660 px tall | both sides, 400 px each. Pressed from left and right; push one side and the other gives |
| `skills`, `s1` to `s5` | left: 5vw to 54vw. Heading in `skills`, then **each of the five rows is a room of its own**, all the same height | the right half, where the five beds run out bare to be taken hold of |
| `p1` | right: 50vw to 95vw. The Projects heading and lead are in the same room, top left, 5vw to 42vw | left, under the heading |
| `p2` | left: 5vw to 50vw | right |
| `p3` | right: 50vw to 95vw. Marigold ground (was black; see To World) | left |
| `contact` | left, high: the top half of the screen | everything **under** the words, full width: what stood over his name on the first screen has come down and lies flat below. Nothing is above them but calm |

- Narrower than 900 px: words are 5vw to 95vw. A section comes to rest with about 38svh of open picture above its first words (home: everything above the name; contact: the picture is below).
- Air between two rooms: 50svh or more, 55svh on phones. Contact has about 45svh under its words.
- **The menu is the bedrock (Page).** One black bed across the *bottom* edge of the screen, the same on all six sections, in the DOM and opaque, because the words scroll away behind it. The whole pile stands on it,
  so when a link gives way everything above comes down into it. The links are spread over its full width, so each one breaks the ground in a different place. On home they lie straight under the name, so there
  is only one set of links on the site. It never breaks, never hides and stays on top of the passage, so another link can be pressed at any moment.
