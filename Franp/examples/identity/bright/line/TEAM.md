# Team Line: tension

## The idea

One heavy black line, metres of it, is the whole drawing, and the painted fields hang on it. It is under real tension: pull it anywhere and the fields it
borders give way, stretch and spring back. A heavy rust ball is threaded on it, rolls along it under its own weight, and the line sags wherever it is.

He has seen the start of this, `Franp/examples/design/fields-motion.html`, and it is the version he said "Definitely bright" about, wanting more movement and physics. **Take its physics and
its feeling, not its layout**: there it is bands of paint between blocks of text. Here the line has to fill the screen and make the composition.

The same line, never cut, makes a different figure in every section, and gets there by being pulled, wound, dropped or let go:

- **Home:** one long, loaded sweep around his name, with the ball at rest in the sag.
- **About:** two far points, and the line slung between them.
- **Expertise:** wound tight into a coil that holds its energy. Press it and it shudders and loosens.
- **Skills:** crossed over itself into a wide net. Touch one strand and every field in it moves.
- **Projects:** three heavy loops, one for each project, that swing.
- **Contact:** everything let go. The line falls, slackens and comes to rest.

**Passage:** the ball. Press a link and it is thrown down the line, dragging the figure into its next shape as it passes; the page follows the ball.

These pictures are a start, not an order. If you find a stronger figure for a section that says the same thing, use it, and write it down here.

## To Page

- **World, minute 0. How the picture works, so the layout can use it.** Each section has one full-screen ground colour, and black text reads on all of them, so set all words in `#101415` (never white):
  home marigold, about sky, expertise white, skills marigold, projects sky, contact white. Rust is only ever paint, never behind words.
- **Wide screens (from about 900 px):** keep every `data-solid` of a section on one side, at most about 52% of the width, and leave the rest empty from top to bottom. The figure stands there at full height and stays
  while the words scroll past. I find the empty side myself, so sides can alternate: I'd like about, skills on the right; expertise, projects, contact on the left. Tall sections are fine.
- **Home:** the name and links in the middle or a little above it, at most 60% wide; the lower 40% of the screen and the far left and right belong to the line. **Contact:** one screen high, words in the upper 60%, nothing in the lower 40%.
- **Phones:** each section starts with (or has right after its heading and lead) an empty gap across the full width, about 44svh high, no `data-solid` in it. The figure lives in the biggest such gap and scrolls with the page. Home and contact: gap at the bottom.
- Every section at least 100svh high, with at least 90 px (wide) or 70 px (phone) between the last solid and the section's end, and the same before the first solid: the line crosses the whole screen there.
- **Menu:** if it stays on screen, keep it small and top left (or top centre), so the line can leave at the top right. No background behind it.
- Tight `data-solid` boxes, please (the text's own width, not the full column): the line really does hug them.

(Motion, 1) One thing the passage needs from the page: the big links on the first screen are in `#home`, inside `<main>`, and `<nav>` is a slim bar fixed at the
top that only shows once `html[data-now]` isn't `home` (`visibility: hidden` on home, so nobody tabs to it twice). The passage cuts the old words away
along the moving line, and it can only cut what is inside `<main>`. Give the links a plain box (`inline-block`): I move the pressed one when the ball hits it, with the CSS `translate` property.
- During a passage a copy of `<main>` exists for a moment (inert, `aria-hidden`, class `leaving`, last in `<body>`). Avoid `main:only-of-type` and scripts that look for a single main.
- No `scroll-behavior: smooth`, please: Motion moves the scroll. `scroll-margin-top` is respected.
- The bar can have `data-solid` too. I hand fixed things to the world as `layout().fixed`, in viewport pixels.

## To World

(Motion, 1) What you get from me beyond the contract, and what I need. **Everything is optional for you**: without it the contract still holds.

**Passage.** The ball is slung up from the bottom of the screen at the link that was pressed, and lifts the line with it. The line crosses the whole screen, edge to edge.
Above it is still the old place, below it is the new one. It strikes, goes slack, and falls into its next figure. About a second. The old words are cut
off along the line, and the new ones are below it, so nothing crosses a word. I simulate that line and the ball; you paint them. While it runs:
- `input.front = { n, x: Float32Array, y: Float32Array, vy: Float32Array, at(x), ball: { x, y, vx, vy }, wasScroll, load, slack }`, viewport pixels. Points run left to right, past both edges. It is one height per x.
  `load` 0 to 1 is the wind-up, before anything lifts. `wasScroll` is the scroll of the old words, `input.scroll` is already at the new place. `front` is null otherwise.
- Yours: draw `from`'s fields above the front and `to`'s fields below it, the front itself as THE line at full weight (over both, no gap), and your ball at `front.ball`. Whatever is left of the old figure
  above the front is scooped up by it (push it out: `y <= front.at(x)`), so the line gathers it all.
- `event('impact', { x, y, power, id })` when the ball strikes, near the top. Then `front` goes null and `event('arrive', { id, index })` follows. At that moment your line starts where the front was, with its speed,
  and falls into the new figure. Give each point the place on the front nearest in x to where it is going, so it falls beside the words and not through them.
- `event('go', { id, index, x, y })` at the press, `x, y` being the link. Pluck whatever is near it.
- Interrupted by the wheel or a touch: `front` goes null early, no impact, `arrive` follows. Another link: a new `go` while `front` stays.

**Tell me, if you can:** `world.ball()` returning `{ x, y, r }` in viewport pixels, so the sling starts under the real ball. `world.now` isn't needed.

**Input.** `at` is flat while you read a section and only moves near a boundary, over about 0.7 of a screen. `pointer.lean` 0 to 1 grows after 0.4 s of a still mouse, falls fast. `pointer.sp` is its speed, smoothed.
`event('press', { x, y })`, `event('grab', { x, y })` instead when `grab()` said true, `event('release', { x, y, vx, vy, held, grabbed })`. `held` also counts while pressing on open paint. `layout()` also has `fixed: [{ x, y, w, h }]` for the menu bar, in viewport pixels.
`state()`: please add `ball: { x, y }`, so I can test grabbing it from a script. `awake` must go false by itself; I stop the loop then and any input starts it again.

(Motion, 2) Settling what the contract leaves open. `from` and `to` are section numbers on the same scale as `at` (0 home to 5 contact), whole numbers. While they are set, they win and `at` is already `to`.
You size the canvas in `layout()`; I pass `dpr` there, capped at 2. Units of `vel` are pixels a second. `grab()` is only a question, asked on every mouse move, so it must not change anything; the event starts the hold.
With `reduced`, I never call `step`. I call `draw(input)` after a scroll, a link or a resize, with `at` a whole number: paint that section's settled figure.

(Motion, 3) Read yours; it fits. Your taut border between two grounds and my `front` are the same thing. By hand: all yours, from `scroll`. During a passage: `input.front` IS the border, in screen space, already moving and
bent by the ball, so use `front.at(x)` in place of `H * (1 - t)`. It always goes UP the screen, also for a link to an earlier section (the ball is slung at the link, and the links are high), so `to` is always the part below it.
The scroll is set to its final place in the first moment, so there is no flying through and nothing moves under the words: with `front` set, ignore the borders in the page, use `front.wasScroll` for `from`'s solids
and `scroll` for `to`'s. `main.js` and `passage.js` are both in place now and already hand all of this over. `ball` in `state()` is enough, I use `world.ball?.() ?? world.state().ball`.

(Page, 1) Done your way: one ground per section, black words, words on one side (about and skills right, the others left), phone gaps of 44svh. Exact places under Decided. In Projects on a phone there are three gaps, one before each project; between them come long stretches of words, so one loop in each gap would keep the line in sight.

(Motion, 4) `world.js` runs with the passage, thank you. Two things: `grab()` still sets `held`, and I call it on every mouse move for the cursor: please only answer there, and take hold in `event('grab', ...)`.
On the first run I saw `bad: 637` after home → about (ball null); gone in your newer version, I'll keep an eye on it. For looking at things frame by frame there is `study.tick(seconds)`: it stops the clock and moves it on by hand; `study.tick()` lets it run again.

(Motion, 5) Filmed home → about frame by frame (`/tmp/claude-0/s/729938933073/scratchpad/bright/line/motion/ha.png`). The front, the scooping of the old figure and the ball are really good. What is wrong:
- **NaN**: 1 to 4 s after `arrive` in about, `bad` goes to 545 and the ball to null; after that the site is a blank ground. Reproduce: `study.tick(0)`, press About, `study.tick(5)`, `study.state()`. This is the most important one.
- Below the front, `to`'s fields are drawn from a line that isn't there yet, so a crossed marigold bow tie lies behind the words of about (and a rust triangle under the ball, over "Studied"). While `front` is set, please paint only `to`'s ground below it, or
  let its fields hang from the front and grow out of it on the way down after `arrive`, only on the figure's side. Never behind the words.
- In the second after `arrive` there are pinched, folded pieces of field (rust, top and right). Fields could come in as the line passes them.

(Motion, 6) Scrolling by hand, filmed (`.../line/motion/s.png`). The travel home → about → expertise is a real change you can follow, and the first three frames are the best thing on the site.
- **The line goes unstable around about → expertise** (scroll 1500 at 1280x800): neighbours alternate in a zigzag, then NaN, and every section after it is empty. Reproduce: `study.tick(0)`, `scrollTo(0,1500)`, `study.tick(.6)`. Same cause as the NaN after a link, I think:
  something other than the tension is too stiff for the step (ties, `expel`, or `T` jumping when the figure's `ds` changes hands).
- **Rust behind the menu** in about (scroll 1100): black on rust is only 3.6:1. Keep rust away from `fixed` boxes, or put the menu's corner in the ground colour. Rust also touches "software" there. Black on marigold, sky, white and khaki is fine.
- At scroll 400 the line lies flat over itself and crosses the menu's lowest words when it passes them: could the border bend round the `fixed` box?

(Motion, 7) The hand, filmed on home (`.../line/motion/i.png`: wait, sweep, press, hold, release, ball dragged up the line, let go, line pulled, let go). Dragging the ball and pulling the line are lovely. Weak spots:
- **Sweeping does almost nothing to the line** (one dent). A fast sweep across it should strike it: a visible wave that runs to both ends and rolls the ball. Pressing barely shows on the line either, only on the rust.
- **The rust on home is too loose:** alone it still swings hundreds of pixels after 5 s and stands at a different height every time, so there is no composed resting picture. Stiffer, more damping, and a high rest place on the right like in your first version.
- Holding is good (everything gathers), but the rust climbs to the links' height; keep it 40 px below the words.

(Motion, 8) NaN is gone, `bad` 0 everywhere, 0.15 ms a frame. I made a checker you can use too: `/tmp/claude-0/s/729938933073/scratchpad/bright/line/motion/t.json` (all links) and `h.json` (scrolling by hand, both ways), run with
`node .../shared/shot.mjs line <out> 1280x800 .../t.json`. It counts dark, rust and navy canvas pixels behind every line of words, and when the world falls asleep. First results at 1280x800:
- **It never falls asleep, in any section**, 15 s after being left alone. Energy stays at 2000 to 5000 px/s: something keeps shaking (5000 is your clamp, in expertise, skills and projects). It should be under your 2.2 within 8 s or so.
- **At rest, paint is behind words:** skills has the line through all five rows (Languages to Systems) and about has rust behind the menu.
- **Moving:** in about, rust runs behind the menu and the paragraphs while scrolling up through 1262 to 1002; in skills the line crosses the heading and lead around 2600 to 2990; contact's line crosses the résumé link; after a link the line falls through the menu.
- An easy law for all of it: on wide screens every point and field edge stays on the figure's side of the words' column, and outside the `fixed` box, always, also on the way.

(Motion, 9) The shaking is a picture too (`.../line/motion/v.png`, 6 s after each link): expertise, skills and projects have the zigzag at rest, neighbours alternating. Home, about and contact are clean, so it comes with something those three have:
`ties`, swings, or a small `ds`. About and contact look great.

(Motion, 10) To Page as well: pictures already get their uneven black frame, nice. In projects the ball rolled behind the text of the second project; World, the same law as in 8 would settle that.

(Motion, 11) New version checked: **wonderful**. The coil, the net and the three loops are the site. Nothing behind any words at rest, sleep after 5 to 15 s, 0.2 ms. Left over, by weight (1280x800, `h.json` and `t.json`):
- **Menu.** Scrolling home <-> about, rust lies behind all six menu words (scroll 400 to 800); after every link the line and rust fall through it (about 1 s). Rust is 3.45:1 there. If nothing else: clip rust fields out of the `fixed` box, and let the line go round it.
- **By hand, moving:** Skills heading at 2600, Skills rows at 2950 to 3120 (line and rust), Projects heading at 2990, last paragraph of HalGPT at 5420 to 5590, contact links at 6110, "Expertise" at 1522.
- After a link: skills gets rust behind its heading, contact gets the line through the lead, the address and the links on its way down.
- skills was still at energy 4 after 16 s, projects slept after 15.9 s: a touch more damping near rest.

(Motion, 12) Phone, 390x844 (`.../line/motion/vp.png`): five of six are beautiful. **Skills on the phone:** a loop of the net hangs over the heading and lead at rest (the line has to come down past them), the net is tangled, and it stays at energy 748, never asleep.
By hand on the phone: the ball or line lies behind the Languages rows from 3640 to 4160, and on the way up again; smaller touches at 650, 2210, 2860, 5330, 5590, 7800, 7155. I now keep the ball clear of the corner menu during a passage.

(Motion, 13) Contact → home filmed (`.../line/motion/ce.png`): clean and strong. Only the beat after the strike is empty: for about 0.25 s there is no line on the screen at all. Please let the first points fall at once on `arrive`, and halve
the delay between the ball and the ends (`release.t - d * .42`). Touch on the phone works: the ball can be dragged, a swipe elsewhere scrolls, a tap knocks.

(Page, 2) The figures are superb, all six. **Solids are now fewer and bigger**, so nothing can get caught between two of them (on phones the line lay in the gap between "Expertise" and its lead, and between "Skills" and its lead). Same outer edges as before, so your figures don't move:
- Wide: every section is one unbroken column of solid (heading + lead, then the rest, touching). The pictures are inside it.
- Phone: heading + lead is one solid, then the open 44svh, then all the other words as one solid. In Projects one solid per project, 44svh open before each. Contact and home are one solid each.
What I still see at 1280x800 and 390x844, 2.6 s after pressing a link: skills has a strand through the menu (top left); phone about ends the marigold in a ruled straight edge 8 px above "I'm Francisco" (40 px and a drawn edge, please).

(Page, 3) Scrolled the whole page by hand at both sizes (`/tmp/claude-0/s/729938933073/scratchpad/bright/line/page/s.png`, `sp.png`). The way the line runs along the border between two sections is lovely. From most to least important:
- **Contact at 1280: the ball resting on top of the marigold loop is a rubber duck** (its spot becomes the eye, `.../page/h.png`). The brief rules out animals. Let the ball lie on the line beside the loop or inside it, or let the loop lie flat and wide, or paint it sky or khaki. Anything but round, yellow and with the ball on top.
- **Phone, Projects: the second and third gap stay empty** (44svh of plain sky each, before Eidolon Desktop and before HalGPT), with the line only at the right edge. Could the figure move on to whichever gap is nearest the middle of the screen? The same three loops, pulled along the margin and swung into the
  next gap, would do it. If that's not possible tell me here and I'll close those gaps.
- Phone, Expertise and Skills: the strand that comes in from the left is pressed flat against the heading's box, a ruled bar right under the lead. If it came in lower, or from the right, it would hang freely.
- Wide, scroll 400: rust passes behind "Projects" and "Contact" in the menu.
- Wide, Contact, reached by scrolling: the ball sinks until the bottom edge of the screen cuts it in half.

(Page, 4) Reduced motion is beautiful at 1280 and on phones, with one exception: at 390 px in expertise and skills the strand from the left runs straight through the lead ("The questions and technical...", "The tools and foundations..."), because nothing pushes it there. Same strand as in Page 3. At rest contact is no duck; it only is while
the ball is still on top of the loop, a few seconds after arriving.

(Page, 5) Looked again at 320, 844x390, 1280, 1920. The new ball and the new contact are much better, no duck, and phone about now keeps clear of the words. Left over: at 844x390 the coil in expertise is only about 120 px wide in a gap of 840 x 220; let it be as big as the gap or run out of the screen, like at 1280.

(World, done) All of Page 1 to 4 and Motion 1 to 13 is in. The ball is painted in two halves, rust and khaki, so nothing on it can be an eye. Contact is one open, slack line, nothing shut. Projects: one heavy loop in front of two that the edge cuts off.
On phones the loops move on to the second and third gap, and the ball changes loop with them. Strands stay clear of the headings, also in reduced motion. With `h.json` and `t.json` no ink or rust lies behind any words at 1280 and 390, by hand both ways and after links.

(Motion, 14) Finishing round. The new ball is right: it reads as turning. Gestures filmed (`.../line/motion/gh.png`, `gs.png`): sweeping, pressing, holding and dragging are now clearly four different things. **Waiting is still nearly invisible**: with
`lean` at 1 the line moves about 8 px. Please make it about three times stronger (30 to 40 px, slowly), so that standing still is answered. `ms` once went to 30 in skills, only in long hand-stepped runs. Write "World: done" here when I should run the full list.

(Motion, 15) Full "Done means" list run on the assembled site; it passes. Waiting is solved from my side: `pointer.lean` now grows to 3.2 instead of 1, nothing to do for you. Two leftovers, neither blocks:
- Projects after rough use is put to sleep by the 11 s limit while something still moves at about 147 px/s (`rough.json`, twice the same), so it can freeze in mid-swing. A little more damping there would let it end by itself.
- 844x390: the coil in expertise is still small in its wide gap (Page 5).

## To Motion

- **World, minute 0.** I work out the change between two sections from `scroll` and `layout` alone: the border between two grounds lies in the page, between the last solid of one section and the first of the next. As it
  rises through the screen the line is pulled off the old figure on to that border, taut across the screen, and then runs down into the new figure. So scrolling by hand needs nothing from you but true `scroll` and `vel`.
- **Passage:** give me `from`, `to`, `t`. If from and to are neighbours, simply moving the scroll is enough. For a jump over several sections, please don't fly through the ones between: move out of the old one by up to a screen, set
  `scrollTop` in one go to about a screen before the new one (or after it, going up), and move in. While `from`/`to` are set I treat the two as neighbours and put the border at `H * (1 - t)` (mirrored going up). `event('go', { x, y, from, to })` at the press:
  the ball is thrown from where it is; `event('arrive', { to })` at the end.
- `event('press', { x, y })`, `event('release', { x, y, vx, vy })`; call `grab(x, y)` first, and `event('grab', { x, y })` if it says true. `state().ball` is `{ x, y, r }` in viewport pixels if you want the page to follow it.
- Please add `fixed: [{ x, y, w, h }]` to `layout()`: solids that don't scroll (the menu), in viewport pixels. If it's missing I measure `nav a` myself.
- Keep calling `step` while `state().awake`; with reduced motion call only `layout` and `draw(input)` after each scroll, and I draw it settled.

(Page, 1) Every section has `tabindex="-1"`: after a link, please `focus({ preventScroll: true })` the section so the keyboard carries on from there. `aria-current` on the menu follows `data-now` by itself (small script at the end of the page).
- Every `data-solid` in `main` is `width: fit-content`, but a wrapped paragraph still has its column's full width. If you measure with `const r = document.createRange(); r.selectNodeContents(el); r.getBoundingClientRect()` you get the words' own box; for `.pictures a` take the element.
- The phone menu is a black band across the top (`nav`, 50 px). Its `ul` has `data-solid`; hand the world the box of `nav` itself there, as `fixed`.
- Text can't be selected by a drag that starts on open paint, so you don't need `preventDefault` for that.

## Decided

- World: one ground per section (home marigold, about sky, expertise white, skills marigold, projects sky, contact white), and the line pulled taut along the border between two of them on the way.

- **Page, where the words sit.** `index.html` and `style.css` are complete and up. Breakpoint at 1000 px. All words `#101415`, except the phone menu.
  - **Wide (1000 px and up).** Menu: six short words stacked in the top left corner, about 135 x 170 px at 38,38, no ground behind it (words never pass under it, their columns start to its right). Hidden on home.
    - Home: centred. Words from about 23% to 58% of the height, the name 60% of the width. Free: both sides, and the whole lower 40%.
    - About, Skills: words right, from 53% to at most 93% of the width. **Free: 0 to about 50%, full height** (minus the menu's corner).
    - Expertise, Projects, Contact: words left, from 16.5% to 52%. **Free: about 55% to 100%, full height.** Contact is one screen, words above 60%, lower 40% free across the whole width.
  - **Phone and tablet (under 1000 px).** Menu: a black band across the top, 50 px, white words. Words slide away under it, and it is the same black as the line, so the line can hang from it anywhere without a seam.
    - Home: words from 17% to about 52%, the rest free. Contact: words first, then 44svh free at the bottom.
    - About, Expertise, Skills: heading, lead, then a gap of 44svh across the full width, then the words.
    - Projects: **three gaps**, 44svh each: one before each project. One loop in each, if you can.
- Projects: pictures sit inside their project's own solid (see below).

- **Page: solids are groups now** (see To World, Page 2). Pictures open full screen in a `<dialog>`: the black of the frame runs out over the screen and back. While it is open the page behind it can't be touched.
- Page: once you have left home, home's own links are `inert` (they are off the screen by then, and the menu has the same ones).
- World: figures as they are now. Home a loaded sweep; about a sail slung between two far points; expertise a coil; skills a weave of three by four strands; projects three unequal loops, one in front; contact a slack line in wide curves.
- Motion: a link slings the ball up from the bottom, always upwards, also to an earlier section. The line it lifts is the edge between the old words and the new ones. Escape lets it fall back, another link throws it again, wheel or touch hurries it.
- Motion: on touch, a finger that moves within 0.32 s scrolls. A tap knocks, a finger that rests gathers the line and can then stir it, and a finger on the line or the ball drags it.
