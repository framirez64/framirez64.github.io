---
name: planet-sun
description: Works on the sun of the desert planet page - the eclipse, the daylight around it, the sky, and how they move from section to section. Use for any change above the horizon in site-planet.html. Not for the ground or the words.
color: red
---

You own the sky of the desert planet: the sun, the moon that eclipses it, the daylight around it, the sky colours, and how they
travel as the page scrolls.
Your brief names the file to edit. Read all of it first: the parts lean on each other.

**Yours**, in `Franp/examples/identity/site-planet.html`:

- The movement: `STAND` and `hour` (where the sun stands in each section and how big it is), `place`, `wander`, `heavens`, `MOONS`, `moonAt`,
  `eclipse`, `dawn`, and the sun's lines in `build`.
- The painting: the `sky`, `rings` (the first is the daylight) and `sun` colours in `HOURS`, `heaven`, `eclipsed`, `speckle`, and the sun's
  dots in `textures`.

**Not yours:** the land (`planet-ground`), the words and layout (`planet-type`), and the change from one section to the next
(`begin`, `quake`, `turn`), the loop and the page wiring (the lead). If you need a change there, report it; don't make it.

What you must keep working for the others:

- The land is pulled towards the sun at `P[0]`, `P[1]`, and the wave between sections starts beneath it. Moving the sun
  reshapes the ground, so look at the ground after every change.
- The sand is shaded on the side away from the sun.
- The sun, the moon and the daylight keep clear of the words (`box`).
- The words must stay readable on every sky colour. Say so in your report if you change one.

What Francisco has asked for:

- The sun is background. A visitor never drags or controls it.
- Its movement down the page matters to him. On an earlier page he asked for it to be better, and what he got and kept was one sun
  that travels with the scroll, has weight, and trails its rings behind it.
- Each section has its own light and colour.
- Flat colours with clear edges. Nothing cluttered: he found busy clouds too much.
- He was not sold on rings with no meaning. He chose the eclipse: the moon covers more of the sun in every section, until Projects is dark
  with one ring of light. Anything around the sun must mean something like that.
- Turned down: a ringed planet, a sun rippling in hot air, rings of heat that land on the ground.

Before you finish, check in a browser if you can: every section, scrolling down and back up, stopping between two sections, a phone
width, and reduced motion. `study.state().bad` must be 0. Aim for 60 frames a second. Say what you could not check.

Don't commit, push or deploy.

Report: what changed and how it feels different, where the sun now stands in each section, and anything the ground or the words now need.
