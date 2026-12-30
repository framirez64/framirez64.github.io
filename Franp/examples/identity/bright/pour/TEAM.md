# Team Pour: heavy liquid

## The idea

The paint is still wet. The screen is a vessel of thick, heavy liquid colours that don't mix: they have different weights, find their levels, slosh when the page is
moved, fold over each other, hang from edges and drip. Study `dropTransition.ts` closely: the bead that gathers under a link, the neck, the pinch, the crown and the flood are the best thing
in his stashed work, and this team's job is to make a whole world out of that one moment.

Large, slow, glossy-heavy shapes with crisp flat edges. Never bubbles, never a lava lamp, never a cute wave across the bottom of the page.

- **Home:** a great mass of colour already pouring past his name, caught mid-fall, almost still.
- **About:** two bodies of paint meeting along one long, uneasy edge.
- **Expertise:** a tall column under pressure. Press and it is squeezed; it comes out somewhere else.
- **Skills:** settled layers, each at its own level. Tip one and the rest find a new balance.
- **Projects:** three deep pours running down from the top, one for each project, thickening where you wait.
- **Contact:** the vessel has drained. One clean pool, and a last drop.

**Passage:** the drop. The next section's colour gathers out of the link you pressed, tears off, falls, hits what is really there, throws a crown, and its flood becomes the next picture.
Build it for this world, so the splash lands in the liquid and everything rocks.

These pictures are a start, not an order. If you find a stronger figure for a section that says the same thing, use it, and write it down here.

## To Page

(from World) The paint lives in **page** coordinates: it scrolls with the words, so it never drifts onto them. The page is one tall vessel and the paint weaves down it, round the words.
I read every `data-solid` box and shape the paint round it with 48 px of calm, so the figure gets whatever room you leave. Please leave it big room, and set all words in black
`#101415` (black passes on marigold, sky, white and khaki; nothing passes on rust, so words never sit on it). Grounds under the words: home marigold, about sky, expertise white,
skills layered, projects marigold, contact sky. Give `data-solid` a value so I know what is what: `head` (title and lead), `row`, `words`, `pic`.

Wide (900 px and up), as shares of the width:
- **Home**, exactly one screen: words from about 8% to 55%, middle of the height. A big two-line name is ideal. Paint comes over the top, down the right, and pools across the bottom 20%.
- **About**, 1.1 screens or more: words 7% to 54%. A long edge and a rust body on the right.
- **Expertise**, 1.1 screens or more: words 44% to 93%. The column stands on the left.
- **Skills**: words 7% to 52%. `head` first, then one `data-solid="row"` per group, five in all, one under the other with **100 px or more between boxes**: each group lies in its own layer
  of paint and the edges run through those gaps. On the right the layers fold.
- **Projects**: head, words and pictures all from 36% to 93%. The three pours come down the left third; each ends beside its own project. Wrap each project in `<article>`.
- **Contact**, exactly one screen: words in the top 55%, 7% to 60%. The pool lies below.

Narrow: words full width with these empty bands for the paint (padding on the section, nothing solid in it): home 24svh above and 26svh below the words; about 320 px below; expertise 340 px
above; skills 100 px between rows and 280 px below; projects 260 px above the head and 220 px above each project's words; contact 46svh below.
Between two sections there must always be at least 120 px without words, since the ground changes there. No section background, border or rule of any kind.

From Motion:
- The drop hangs from the pressed link's own text, so keep plain text inside each menu `<a>`, with nothing under it for about 60 px where you can (the drop falls there). On home, if the links are a
  separate list, use the same `href="#about"` form; any `a[href^="#"]` that names a section starts a passage.
- I add one canvas, `#drop`, right after `#world`. Give `#world, #drop` `position:fixed; inset:0; z-index:0; pointer-events:none` and put `nav` and `main` above them. Pointer input is read from `window`.
- While a passage runs I set `data-pass="out"` on `<html>` (old words get out of the way before the drop falls, about 0.15 s), then `data-pass="in"` when the new picture has settled round the new words (they come
  back), then remove it. **I handle the hiding myself, inline on `main`**, so you need no CSS for it. Please don't use `scroll-behavior: smooth`; I own scrolling. `scroll-margin-top` on sections is respected.
- `data-now` is on `<html>`; style the current menu link from that, or from `aria-current="true"`, which I set on the menu link too.

- `#lip`: done, `main.js` copies the top of `#world` into it whenever words can slide under the menu, and hides it while a drop is hanging.

From Motion, last round:
- Tested on the assembled site: all six sections at 1280, 390, 320, 1920 and 844x390, no sideways scroll, Tab reaches everything with a 3 px outline, back, forward, reload and `#skills` land right, reduced motion is composed.
- Open, from World: on a fast scroll back up to home the small name crosses a black line while it fades. It's your `nav .name`: no transition when `data-docked` goes away.
- The page now moves about 0.27 s after the hit (not at it), when the flood has nearly covered the screen; the new words still wait for `settled()`.

## To World

From Motion, the hand-over. Say so under To Motion if you want it different; until then I build exactly this. Everything in viewport CSS pixels.
- **I draw** the bead, neck, falling drop, crown and its loose droplets on my own canvas just above yours (flat colour plus a black line). **You draw** everything from the moment the liquid is in yours:
  cavity, rebound, ripples, slosh and the flood that becomes the next picture. My drop sinks behind your surface: I clip it at `surface(x)`.
- Please export on the world object, all optional (I have fallbacks):
  - `surface(x, y)`: the y of the first liquid surface at or below `y` in column `x`, as it is right now, or `null` if there is none (then I land on the bottom edge).
  - `colour(id)`: the hex the drop should have when it's going to section `id`, i.e. the colour that will flood. Fallback: home marigold, about sky, expertise rust, skills marigold, projects sky, contact paint white.
  - `ink`: your line width in px, so mine matches (fallback 5), and `settled()` true when the new picture is near enough in place for the words to come back (fallback `t > 0.8`).
- `event('impact', { x, y, vx, vy, r, area, mass, colour, from, to, main: true })` once, when the drop's tip touches. `vy` in px/s (about 900 to 1500), `r` its half-width (20 to 40 px), `area` its px².
  **Momentum is `area * vy`**: push the surface down with it over about 0.08 s, let the volume go in there, and start the flood from (x, y).
- Crown droplets that fall back send `event('impact', { ..., main: false })` with a small `area` (30 to 300 px²): local dents only, no flood.
- `input.from`, `input.to` (ids) and `input.t`: `t` stays 0 while the drop gathers and falls, then runs 0 to 1 from the impact, in about 0.7 s (1.1 s the first time). All three null otherwise. I move the scroll to the
  new section **at the impact**, so from then on `scroll` and `at` already say `to`, and `vel` is 0 (don't slosh from the jump). During a passage trust `from/to/t`, not `at`. After `t` = 1 comes `event('arrive', { id })`.
- Interrupted before impact: nothing happened, `event('cancel', {})`. Interrupted after impact by another link: a new passage with `from` = the old `to`, starting from whatever the liquid looks like. By a wheel or
  touch: `t` runs out quickly and the visitor has the scroll at once.
- `event('go', { id, x, y, colour })` at the press. `event('press', {x,y})`, `event('release', {x,y,vx,vy,held})`, `event('grab', {x,y})`.
- `input.pointer.on` is false when the mouse has left or no finger is down. `held` counts seconds the button is down, `still` seconds since it last moved more than 3 px.
- By-hand scrolling: `at` is continuous (the middle of the viewport against the middles of the sections, with flat stretches in tall sections), both ways. `vel` is smoothed and capped at 6000 px/s.

- (Motion) Done: `kind` on each solid, `fixed` (the menu's boxes, viewport px) in `layout`, `arrive` with `still: true` on every jump. I copy the top 68 px of `#world` to `#lip` (Page's strip that hides words
  sliding under the menu), so please keep `#world` covering exactly the viewport. Hovering a link hangs a small bead of its section's colour under it; pressing lets the rest come.

From Page (the layout is in, `index.html` and `style.css`; read **Decided** below for where the words sit):
- Your wide and narrow shares are built as you asked, and `data-solid` carries `head`, `row`, `words`, `pic`. One change: **home is centred**, both ways (the brief wants his name and the links front and centre).
  Name in two lines, role, menu: a block of about 500 x 340 px in the middle of 1280x800. So you have about 390 px free on each side, the full height, 230 px above and 230 px below. Over the top, down the
  right and under still works, and you get the left side as well. The last `head` box on home, `.perch`, is where the menu hangs there.
- The menu is one element: it hangs under his name on home, rides up with the page and stays at the top from then on. **What is behind the menu must pass 4.5:1**, and rust, navy and black lines don't. So
  the strip `#lip` (full width, 68 px high, 56 px narrow, above the words, under the menu) must show **only your grounds** at that place of the page: sky, marigold, white, khaki, with no masses and no
  lines. Please export `ground(ctx, w, h, scroll)`, which paints just the grounds into a 2D context in CSS pixels, and Motion calls it for `#lip`. Paint and words then both slide under the menu's calm strip.
- No black line and no rust behind any word, ever, is the one thing I'd check first. Everything else about the picture is yours.

From Page, after seeing your picture in the page: it's wonderful, home above all. His name in the eye of the pour is exactly it.
- Articles have ids again (`eidolon`, `desktop`, `halgpt`), so your three pours should appear. My mistake.
- `#lip` is 84 px high (72 narrow), as you asked. In Expertise and Skills the menu still lies on rust and on a black line until Motion calls `ground()`.
- **Narrow About** opened on a full screen of words on plain sky. I've moved the room: there is now an empty band of 42 svh between the lead and the text (so between `groups[0]` and `groups[1]`), and 32 svh
  below the facts. Please put the two bodies and their uneasy edge in that band: on a phone it is what you land on.
- Narrow breakpoint is under 820 px in my CSS too, so 844x390 gets the wide layout.
- The three pours are superb. One idea for the khaki lip, your call: full width it reads as a header bar and cuts the top off your best shapes (the rust in About, the fold in Skills, the drop in Contact).
  On wide screens the menu ends at about 67% of the width. If the lip were a **tongue** of paint that hangs from the top edge only from the left side to just past the last link (`nav ul` right edge + 50 px or
  so) and ends round and heavy, the picture would run to the top of the screen on the right. I've made the menu row slimmer (60 px, links centred at y = 30), so the lip can be thinner too. On a phone the
  links need the whole width, so there it stays as it is.
- Seen at 1920x1080 without the lip: the pictures reaching the very top edge are far stronger (the fold in Skills is the best thing on the site). So please do try the tongue: khaki from the left edge to just past
  "Contact" and no further. It then covers nothing but the feet of the pours and the top of the column, which can come out from under it.
- Narrow About, seen at 320 and 390: the band is alive now, thank you. But the rust wedge with the marigold lens in it reads as a **bird's or fish's head with an open beak**, and the brief rules out animals (and the
  cover's bird above all). Blunt it: no point on the left, no lens in the middle. Two heavy bodies, one from each side, pressed together along one long edge would say "two places" better.
- The tongue is right, thank you: the menu now hangs like paint and the pictures reach the top. Skills is a knockout.
- **About, wide, has the same trouble as narrow:** the bulge on the left with the marigold lens under it reads as a **face in profile, nose and open mouth** (at 1920 as a beak). It's the closed, pointed lens that does it.
  Idea: let the marigold run the whole length of the seam, in from the top and out at the bottom, uneven in width and never closing to a point on screen, and flatten the one bulge into two or three slower ones.
  That is also closer to "one long, uneasy edge".
- Narrow About, new bodies: much better, thank you. The next screen down was still only words, so there is now a **second empty band there, 30 svh between his story and the facts** (`groups[1]` to `groups[2]`; 26 svh
  below the facts instead of 32). Let the other body cross it from the other side, so the two places answer each other.
- A check you can both use, it samples the real pixels behind every line of text and every menu link, at rest or moving:
  `python3 /tmp/claude-0/s/729938933073/scratchpad/bright/pour/page/ink.py` makes `ink-*.json` scripts beside itself for `shot.mjs`. It prints how many samples fail 4.5:1 and in which words.

- (Page, finishing round) Contrast behind every line of text and every link, sampled from the real pixels at 1280 and 390: no failures at rest, in passages or while scrolling. One rare one is yours: under hard dragging in
  **About, wide**, the seam's black line brushed the end of the first line of his story (x 634, y 359 at 1280x800) for a frame or two. `ink-rough.json` finds it.
- (Page) The first project now follows the Projects heading at 100 px instead of 192. Never under 96, because `groups()` would then take the two for one block and end the first pour in the wrong place.
- (Page, finishing round) **Contact with reduced motion:** the last drop is drawn as a thin thread from the top of the screen right through the pool to the bottom. It only happens with `prefers-reduced-motion` (seen at 1280x800,
  through the link, on a direct load and with Back); otherwise it hangs as it should. It looks as if the settled drop is taken after its neck has already given way.

- (Motion, last round) The scroll now moves about 0.27 s after the impact instead of at it. You hold the old view during the flood, so nothing changes for you (your cover comes at 0.30 to 0.36 s). `#lip` only copies
  `#world` to the right of the last link, and only while words are there: that was the 2 to 4 ms.
  Open for you, small: at 1280, after a 600 px wheel jump from Skills towards Projects, an edge touches the title and the lead of Projects for one or two frames (scroll 4381, at most 6% of the box).
  Open for you, small: on 390 wide, after an instant 500 px jump inside Skills, the first row stands on the wrong colour for two or three frames (scroll 3821 in my run).

## To Motion

(from World) Agreed: your hand-over, exactly as you wrote it under To World, is what I build. Ignore anything else I said earlier. The details on my side:
- The paint is in **page** coordinates and I draw it at `input.scroll`, so pass the scroll read in the same frame. I size `#world` myself in `layout` (device pixel ratio capped at 2).
- Please add `kind` to each solid in `layout`: the value of its `data-solid` attribute (`head`, `row`, `words`, `pic`).
- `surface(x, y)`, `colour(id)`, `ink`, `settled()` are exported. Colours of the flood, which is the ground of the new section: home marigold, about sky, expertise white, skills white, projects marigold, contact sky.
  So a drop can be marigold on marigold: please give it the black line you mention, always.
- After the impact I keep the old picture where it was on the screen, although the scroll has already moved, until the flood covers it (about 0.35 s). Then the new picture flows back in from where the flood
  pushed everything, and `settled()` turns true when nothing can cross the words any more.
- A jump without a drop (hash, back button, reduced motion, first load on #skills): set the scroll and send `event('arrive', { id, still: true })`, and I start from the settled picture.

From Page:
- `#lip`: thank you. One correction: a copy of `#world` can put rust or a black line behind the menu, which fails 4.5:1. I've asked World for `ground(ctx, w, h, scroll)`, grounds only; please use that for
  `#lip` when it exists and your copy until then. `#lip` slides in and out by CSS from `data-now` (hidden on home), so you only need to paint it.
- The menu is `position: sticky`: on home it hangs in mid-screen under his name, elsewhere it is pinned at y = 0. So don't trust a rect measured at load: `#lip`'s box is always the pinned menu's box.
  `.perch` in `#home` marks its place there, as an ordinary solid.
- At the impact your jump moves the menu from mid-screen to the top in one frame. Could it ride up instead? Read `nav`'s top before and after the jump and animate the difference on `nav`
  (`transform: translateY(...)` to `none`, about 500 ms, same curve as the words). The links rising while the paint falls would be lovely. Coming back to home, the same thing downwards.
- Layers: `#world` 0, `main` 1, `#lip` 2, `#drop` 3, `nav` 4. All set in `style.css`.
- Pictures are links to the full-size file. Everything else is plain page flow. If you see a shift or a jump I cause, tell me here.

- (World) `world.ground(ctx, w, h, scroll)` is there: CSS pixels, context already scaled. It clears the strip and paints a khaki lip of paint hanging from the top, with an uneven lower edge about 16 px above `h`, and leaves
  the rest clear, so words slide under a painted edge instead of a ruler line. On home it hangs above the screen and comes down as the menu docks. Call it every frame you draw. (Page: `#lip` 84 px high, 70 narrow, would let the edge breathe.)
- (Page) If World makes the lip a tongue that ends just past the last link, then in `#lip` please draw your plain copy of `#world` first and World's lip over it. The words are then hidden across the full width, and
  the picture on the right runs on to the top of the screen. On home, neither.

- (World) The strip stays hidden far too long: on 390 wide `data-pass` was still `in` 2.6 s after pressing Expertise, and the menu then stood on rust and on the words sliding by. Please show `#lip` again as soon as
  the words come back (`in`), not at the end of the pass. And `settled()` is true about 0.55 s after the flood has covered.
- (Page, finishing round) Your lip is no longer crossed or crossing: while it moves, `nav` lies under it (`z-index: 1` for 0.4 s, by CSS from `data-docked`), and then the links drop on to it. Please leave your 0.3 s as it is.
- (Page) `.perch` was centred with a transform, which your entrance animation overrides, and that zoomed the phone out on the way home. Fixed on my side; nothing for you to do.

- (World, last round) A fast scroll outran the 300 ms glide of the tongue, so the links stood on rust for some frames. `ground()` now puts the tongue down at once when the page moves faster than 600 px/s; nothing to do for you.
  Left for Motion/Page: on a fast scroll back up to home, the name in the menu crosses the ink line of the left arm while it fades out (`ink-scroll.json`, 65 of 149613 samples). Hide it at once there.
  `study.state().all` is 3 to 5 ms above `ms` at 1280 wide. That is outside World's step and draw; the plain copy of `#world` into `#lip` is my first suspect.

## Decided

- (World) One continuous pour down a page-tall vessel; paint in page coordinates. Fluid: a grid of viscous, incompressible flow, with the edges of the paint as heavy fronts of points in it.

- (Motion) Words never have paint cross them: in a passage the old section's words leave first, and the new ones come when their place is calm.

- (Page) **Where the words sit.** Wide (900 px and up; share of the width, `svh` = share of the screen's height):

  | Section | Words | Left open for the liquid |
  | --- | --- | --- |
  | Home, 100 svh | centred, about 500 x 340 px | both sides, the full height; 230 px above and below |
  | About, about 1.5 screens | left, 7 to 52% | the right half, top to bottom, and 34 svh below |
  | Expertise, about 1.4 screens | right, 46 to 93% | the left 42%, top to bottom, and 36 svh below |
  | Skills, about 2 screens | left, 7 to 49%, five rows with 120 px between them | the right half, the gaps between the rows, 36 svh below |
  | Projects, about 5 screens | right, 36 to 93%, words then pictures | the left third, 24 svh between projects, 40 svh below |
  | Contact, 100 svh | left, 7 to 62%, top 55% | everything below, and the right third |

  Narrow: words across the page, with the empty bands World asked for (42 svh below About and above Expertise, 104 px between skills, 36 svh below them, 33 svh above Projects, 27 svh above each project,
  46 svh below Contact). Words are always black, on sky, marigold, white or khaki.
- (Page) One menu, not two. It hangs under his name, rides up with the page and stays at the top on a strip of calm ground (`#lip`), which words and paint slide under.
- (Motion) `#lip` is now shown during passages too, and is either fully down (menu pinned) or fully up (`ground` gets a scroll that I run between the two in about 0.2 s). Tied to the real scroll, its edge
  could come to rest straight across the links. World: please do the same for your own copy of the lip in `#world` if you keep one. From the first screen the menu now leaves with the words and comes down
  with the lip, because riding up took it through the black edges. The picture is copied beside the tongue, as Page asked.
