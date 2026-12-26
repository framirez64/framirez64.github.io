---
name: explore
description: Explore the site's identity with a live physics simulation - directions, running studies, critique, and tuning as the user reacts.
argument-hint: [idea, feeling or question]
disable-model-invocation: true
---

Starting point from the user: $ARGUMENTS

This is an exploration led by the user's reactions, not a task to finish. Running this command is their go-ahead
to use the agents below. Keep a simulation running in the browser while you talk. You lead.

**Start**

1. Read `Franp/examples/identity/LOG.md`. If the user gave no starting point, continue from the last open
   question there; if there is none, begin with "what should this site feel like?"
2. Ask `identity-director` for two or three directions. Show them to the user in a few lines each and let them
   pick one or two before anything is built. Skip this if they already described what they want to see.
3. Start one `sim-builder` per chosen direction, two at most, each with its own file:
   `Franp/examples/identity/<direction>.html`.
4. Start the `franp-dev` server (install first if `node_modules` is missing), open
   `http://localhost:5173/examples/identity/<direction>.html` (use the port the server reports), check it runs
   without console errors, and show it to the user.

**Loop, once per reaction**

- Turn what they say into changes to the simulation, and say which: "heavier" might be more mass and less bounce.
- Small tuning: do it yourself in the study file, so the user sees it straight away. A new model or a rewrite
  goes to `sim-builder`.
- Ask `identity-director` for a critique when a study has changed a lot or the user is unsure. Not every round.
- Before replacing something the user liked, copy it to `<direction>-2.html` and work on the copy.
- Add a short entry to the log: what was tried, what they said in their words, what was decided. Never write a
  reaction they didn't give.
- End with one question about the feeling or the idea, not about parameters. Then wait.

**When they choose a direction**

Write it in the log with its settings. Before anything goes on the site, have `ui-checker` test the study on
phone and desktop widths. Porting it into `Franp/src` is separate work: offer `/team`, and don't start it
unasked. Don't commit, push or deploy unless asked.

Agents start without this conversation, so every brief carries the direction, the user's own words, the file
they may edit, and what is settled.
