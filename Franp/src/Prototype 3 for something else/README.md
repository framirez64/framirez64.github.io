# Prototype 3: the Shaft

A whole-site concept for the portfolio, made on 2026-12-26. Francisco called it "a really strong contender".

Every section is a floor in one shaft of openings inside openings, each turned a little further than the last. A link breaks the
floor you are standing on, and you fall a level deeper.

## Opening it

It needs a local server; opening the file directly won't load the script. With the site's dev server running
(`npm --prefix Franp run dev` from the repo root), go to:

`http://localhost:5173/src/Prototype%203%20for%20something%20else/index.html`

## What the physics rests on

- Friction takes a constant bite out of every moving piece until it stops.
- Play between neighbours: a frame turns freely for a little, then drags the next one along.
- Hard stops: pieces turn, tip, slide and drop, and then stop dead.
- No springs, so nothing bounces or wobbles.

## Files

`index.html`, `style.css` and `main.js` are the whole thing, with the pictures in `img/` and `resume.pdf`. No libraries and no build
step. The font, Inter, comes from Google Fonts, with a fallback if it can't load.

The site does not import any of this, and it is not part of the build. It is a copy of `Franp/examples/identity/bright/shaft/`.
