# Bright: four full-scale prototypes of Francisco's portfolio

Four teams of three, one kind of physics each. Every version is a **whole site**: home, five written-out sections, and movement and physics from the
first screen to the last. This brief wins over your agent definition where they differ.

## What he asked for, in his words

- "I want to convey movement and physics throughout like those other versions" (the two stashed prototypes, below).
- "making full scale prototypes with written out sections."
- Inspired by the cover of The New Abnormal, "not entirely copying". Then: "I want this to only extend to the background and feel of the site, but not the
  typography or layout as much", and "more abstract rather than chaotic".
- On colour: "only use the color scheme from the picture", and of the mixes, "Definitely bright".

## The bar

Look at the stashed prototypes first. They run at http://localhost:5180/ (mountains that wear down into prairie as you go; `#about`, `#expertise`, `#skills`,
`#projects`, `#contact`), and pictures of them and of older studies are in `/tmp/claude-0/s/729938933073/scratchpad/ref/` (`sheet.png` has all of them).
Their code is in `/tmp/claude-0/s/729938933073/scratchpad/stash/Franp/src/`: `Prototype 2 for something else/world.js`, and
`Prototype for something else/dropTransition.ts` (a drop of colour gathers under a link, pinches off, falls, splashes and floods the page). Read, never edit.

What makes them good, and what yours must have:

1. **The whole screen is one living picture**, composed like a poster, with one dominant thing you would remember tomorrow. Not strips of colour between blocks of text.
2. **Each section is a different state of the same world.** Getting there is a real change you can follow: what was there becomes what is there next. Never a fade or a swap.
3. **Real simulation.** State, forces, fixed time step. It has weight: wind-up, impact, settle. What looks heavy moves heavily.
4. **It answers the visitor.** Waiting, slow passing, fast sweeping, pressing, holding and dragging each do something different, with consequences elsewhere in the picture.
   Left alone it is nearly still, with small signs of life.
5. **Nothing moves alone.** Touching one thing changes the others.

## The look

- Painted, flat, abstract: large shapes with uneven hand-made edges, and heavy black oilstick lines. Not an illustration of a place, an animal or a person.
- **No grain, spray, noise or texture.** No gradients, glows, shadows or blur. No tendrils, thorns or thin spikes. No plain shaded spheres, no rings without a meaning, no clutter,
  no doodles or symbols. No hand lettering and no words drawn into the picture. Don't copy the cover's bird, its words or its layout.
- **Palette: blues and blacks.** (He changed this after the second round: "reduce the accents and make it focused on the blues and blacks".) Sky `#329bc3`, teal `#13949e` and
  oilstick black `#101415` carry every picture, black as whole masses and not only as line. Paint white `#e4e6de` for calm places behind words. Marigold `#f8b51e` and rust `#bc411f` are
  accents: at most one small spot of each in a section, and some sections have none. Khaki `#c7c29a` only to rest the eye. Navy at most once. No other colours, no tints. Words are black,
  on sky, teal, white or khaki; never on black, so a black mass must never meet them.
- **Type stays as it is on his site now:** Inter, weights 400 and 500 (Google Fonts, with Arial behind it), sentence case, tight tracking on large sizes, quiet and well spaced.
  Start from `Franp/src/components/RelationshipField/RelationshipField.css`. His name and the links are front and centre on the first screen. The name may be larger than today.
- The words belong to the picture. The world makes room for them, and they are solid to it. They must never look like a card laid on top.

## The words

`COPY.md`, in full, in every version. Facts come only from there. Projects show their pictures.

## Files, and who owns them

Each team works only in its own folder, `Franp/examples/identity/bright/<team>/`. Plain HTML, CSS and JavaScript modules. No libraries, no build step. Relative paths only.

| Role | Owns |
| --- | --- |
| **Page** | `index.html`, `style.css`: the words, layout, menu, pictures, phone layout, keyboard and screen reader |
| **World** | `world.js`: the simulation and its painting, and what it looks like in each section |
| **Motion** | `main.js` (the loop, scrolling, input, hash and history, reduced motion) and `passage.js` (the physical event that carries you from section to section) |

Never edit a teammate's file. All three of you start at the same time, so build against this contract from the first minute, with a tiny stand-in for whatever isn't there yet, kept in
your own file or a scratch folder. When you need something changed, write it in `<team>/TEAM.md` under the owner's name, and read your own heading there before each test and before you finish.

### The contract

`index.html` has, in this order: `<canvas id="world" aria-hidden="true">` fixed to the viewport behind everything; a menu `<nav>` with links `#home #about #expertise #skills #projects #contact`;
and `<main>` with one `<section id="...">` for each of the six, in normal page flow, so the page scrolls natively and works without JavaScript. Every block of words or pictures the world must
keep clear of has `data-solid`. The page's ground is transparent. It loads `<script type="module" src="./main.js">`. While a section is the current one, Motion sets `data-now="<id>"` on `<html>`.

`world.js` exports `createWorld(canvas, { reduced })`, which returns:

- `layout({ w, h, docH, sections: [{ id, top, height, solids: [{ x, y, w, h }] }] })`, in page pixels, on load, resize and font load
- `step(dt, input)` with a fixed `dt` of 1/120. `input = { scroll, vel, at, from, to, t, pointer: { on, type, x, y, vx, vy, down, held, still } }`; `scroll` and `vel` in pixels, `at` is the position
  among sections as a number (1.5 is halfway from about to expertise), `from`, `to` and `t` (0 to 1) describe a passage under way or are null, pointer in viewport pixels, `held` and `still` in seconds
- `draw(input)`, once per frame. The canvas is fixed while the words scroll, so give the words 40 px or more of calm around them, or put the canvas in the page and move it, so that they never drift onto the paint
- `event(name, data)` for `press`, `release`, `grab`, `go`, `impact`, `arrive`
- `grab(x, y)`, true if there is something there the visitor can take hold of. Only then does a touch not scroll the page
- `state()`, returning `{ bad, awake, ms, ... }`: the count of non-finite numbers, whether anything still moves, and the average cost of a step and draw in milliseconds

`main.js` sets `window.study = { state, go }`. It stops the loop when the world is asleep or the tab is hidden, and caps device pixel ratio at 2.

`passage.js` exports `createPassage({ canvas, world })`: when a link is pressed it starts a physical event at that link, moves the scroll while it is covered or carried, and hands over to the world.
It can be interrupted at any point by another link, a wheel, a touch or Escape. Quick on later visits: about a second in all. Scrolling by hand must also change the world, continuously, both ways.

## Done means

- All six sections at 1280x800 and 390x844, and no broken layout at 320 and 1920 wide or 844x390. No sideways scrolling.
- Words at 4.5:1 or better on what is really behind them, at rest and while moving. Nothing ever crosses them.
- Tab and Enter reach everything, with visible focus. Back and forward work. A direct load of `#skills` lands there.
- `prefers-reduced-motion`: composed still pictures, links jump.
- `study.state().bad` is 0 after rough use, `awake` becomes false within about 15 seconds of being left alone, and step plus draw costs under 6 ms on average at 1280x800.
- No console errors.

## Working here

- The files are served at `http://localhost:5190/examples/identity/bright/<team>/index.html`. Don't start another server, and don't stop this one or the one on 5180.
- Look at your work often: `node Franp/examples/identity/bright/shared/shot.mjs <team> <outdir> 1280x800 [script.json]` from the repo root, then open the pictures. Put them in
  `/tmp/claude-0/s/729938933073/scratchpad/bright/<team>/<role>/`. The machine has 4 cores for 12 agents: only use this tool to open a browser, keep scripts short, and never trust frames
  per second here; use `ms`.
- Judge it honestly against the stashed prototypes, side by side. If it looks like a template, a screensaver or a diagram, it isn't done. Improve it until you'd be proud to show it.
- Don't launch other agents. Don't commit, push, deploy or install anything. This repo is public: nothing private in files.
- Finish with a short report: what you built, what is simulated and what is scripted, the numbers you measured, what is weak, and what you couldn't check.
