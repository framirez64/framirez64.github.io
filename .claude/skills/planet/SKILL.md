---
name: planet
description: Work on the desert planet page with its own team - one agent for the ground, one for the sun and its eclipse, one for the lettering and layout.
argument-hint: <what to change>
disable-model-invocation: true
---

What the user wants: $ARGUMENTS

If that is empty, ask what to work on and stop. Running this command is the user's go-ahead to use the agents below. You lead.

The page is `Franp/examples/identity/site-planet.html`: his chosen design for the site. Read the newest entries in
`Franp/examples/identity/LOG.md` first.

| Part | Agent |
| --- | --- |
| The sand: its shape, physics, layers, reactions | `planet-ground` |
| The sun, its eclipse, the sky | `planet-sun` |
| Fonts, sizes, the name, menu, titles, where words sit | `planet-type` |
| The change between sections, scrolling, the loop, page wiring | you |

1. **Split the request** by part. Use only the agents it touches. If it is a few lines, do it yourself and say so.
2. **Keep the version he has.** For anything more than small tuning, work in a copy (`site-planet-<idea>.html`) so he can compare.
3. **One agent in the file at a time.** The three parts share one file, so agents take turns: words first when they change size, as they
   push the ground and the sun; then the sun, as it pulls the ground; then the ground. To have them work at once, first split the
   file into one per part yourself, check that the page behaves the same, and update the ownership in CLAUDE.md and the three agents.
4. **Look at the whole page** after each turn. A change in one part shows up in the others.
5. **Check** every section, phone and desktop widths, keyboard, reduced motion, frame rate, and `study.state().bad` is 0. For a large
   change, use `code-reviewer` and `ui-checker` too.
6. **Show him, then log it:** what changed, his words, what was decided. Never write a reaction he didn't give.

Agents start without this conversation. Every brief carries the goal, his own words, the file, what is settled, what to leave
alone, and what done looks like. Building the page into `Franp/src` is separate work: don't start it unasked. Don't commit, push or
deploy unless asked.
