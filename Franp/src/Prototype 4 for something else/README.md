# Prototype 4: the set Pour

A whole-site concept for the portfolio, made on 2026-12-26. Francisco called it "super tuff".

The paint was pouring, stopped at one instant, and turned to stone: large curved masses broken by straight cracks, with black behind
them. Down turns a quarter with every section, so things fall to the floor on Home, to the right in About and up to the ceiling in
Expertise. His name stands on a slab propped on one small gold block, which can be broken out.

## Opening it

It needs a local server; opening the file directly won't load the scripts. With the site's dev server running
(`npm --prefix Franp run dev` from the repo root), go to:

`http://localhost:5173/src/Prototype%204%20for%20something%20else/index.html`

## What the physics rests on

- Rigid blocks with dry friction. They slide, turn, fall and stop dead; nothing bounces, bends or flows.
- Press and a piece cracks along a straight fault. Hold and a block breaks off and falls the way that section falls.
- A link splits the whole screen, and the halves fall away with the words on them.

## Files

`index.html`, `style.css`, `main.js` (loop, input, history), `passage.js` (from section to section), `world.js` (the compositions) and
`stone.js` (the blocks), with the pictures in `img/` and `resume.pdf`. No libraries and no build step. The font, Inter, comes from
Google Fonts, with a fallback.

The site does not import any of this, and it is not part of the build. It is a copy of
`Franp/examples/identity/bright/pour-unsettled/`.
