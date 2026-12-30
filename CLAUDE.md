# FrankApp

Francisco Ramirez's portfolio site (React 19 + TypeScript + Vite), served by GitHub Pages at
framirez64.github.io. The app is in `Franp/`, not the repo root.

This repo is public. Whatever is committed, including the design log and these agent files, can be read by anyone.

## Commands

Run from the repo root:

- `npm --prefix Franp ci`: install. A new worktree has no `node_modules`.
- `npm --prefix Franp run lint`
- `npm --prefix Franp run build`: type-checks (`tsc -b`), then bundles.
- Dev server: `franp-dev` in `.claude/launch.json` (port 5173). In a cloud session, start it with
  `npm --prefix Franp run dev` and look at pages with the Playwright and Chromium that are already installed.

There is no test suite. A change is checked by lint, build, and looking at the page.

**Never run `npm run deploy` unless the user asks for it in so many words.** It publishes the live site.

## Layout

- `Franp/src/App.tsx`: routes and the shared header. `/` hides the header because the landing page has its own.
- `Franp/src/Prototype 2 for something else/`: six sections over a landscape that wears down from mountains to prairie. The user
  set it aside for another project; `/` still uses it until a new landing page replaces it.
  `Landing.tsx` holds the words, `world.js` the simulation (plain JS on purpose, typed by `world.d.ts`).
- `Franp/src/Prototype for something else/`: the earlier landing page with the falling drop. Also set aside;
  nothing imports it.
- `Franp/src/Prototype 3 for something else/`: Shaft. Every section is a floor in one shaft, and a link breaks the floor so you fall
  a level deeper. `Prototype 4 for something else/`: the set Pour, paint turned to stone that cracks and drops. Both are standalone
  pages the user liked and set aside; nothing imports them, and each has a `README.md`.
- `Franp/src/components/{About,Projects,Resume,Contact}.tsx`: the other pages, each with a matching `.css`.
- `Franp/src/index.css`, `Franp/src/tones.ts`: design tokens and shared structure.
- `Franp/examples/`: standalone HTML studies, not part of the build. `identity/` holds the simulations and log from
  `/explore`, `design/` the prototypes from `designer`.
- `Franp/examples/identity/site-planet.html`: the desert planet, an earlier choice for the site (it grew out of `site-alien.html`).
- `Franp/examples/identity/bright/`: the later work from the album cover: Line, Pour, Strata and Pull, their `-unsettled` versions,
  `shaft/`, and `stone-shaft/`, which combines Shaft and Pour.
- `Franp/ASP/`: an old experiment the site doesn't use. Leave it alone unless the user brings it up.
- `Sections`: a written capture of the older live site. Useful for copy, not a spec for the current design.

`HeroSection` and `Activities` in `components/` are not imported anywhere.

## Things that break quietly

- **Two visual systems.** The landing page scopes everything under `.landing`, resets the global
  CSS, and has its own palette. The other pages use the tokens in `index.css`. Don't mix them.
- **Adding a tone** takes three edits; `tones.ts` lists them. Miss a CSS one and the surface is transparent, with no error.
- **Nav tones** in `App.tsx` must match the `right` tone of each page's `SectionHead`.
- **On the inner pages**, colour splits use `clip-path`, and cards get one chamfer, never a `border-radius`.
- **Motion** must respect `prefers-reduced-motion`.
- **Don't open the SVGs** in `src/assets`. They hold embedded image data (`Omaha.svg` is almost 9 MB). Use file names and sizes.

## Working with several agents

No design direction is chosen right now. The user's favourites are Shaft and the set Pour (Prototypes 3 and 4); their sources are in
`Franp/examples/identity/bright/`, so read its `BRIEF.md` and `UNSETTLING.md` first. The agents are in `.claude/agents/`, and the user starts a team with a command:

- `/explore <idea>`: explore the site's identity with live physics simulations.
- `/team <task>`: build a change to the site.
- `/planet <change>`: work on the desert planet page.

`designer` has no command: use it when the user asks for looks, layouts or prototypes.

| Agent | Owns | Edits files |
| --- | --- | --- |
| `identity-director` | identity directions and critique | no |
| `sim-builder` | the simulations in `Franp/examples/identity/` | yes |
| `designer` | clickable prototypes in `Franp/examples/design/` | yes |
| `site-builder` | `Franp/` except `ASP/`, `examples/identity/` and `examples/design/` | yes |
| `planet-ground` | the sand and its physics in `site-planet.html` | yes |
| `planet-sun` | the sun, its eclipse and the sky in `site-planet.html` | yes |
| `planet-type` | the fonts, lettering and layout in `site-planet.html` | yes |
| `code-reviewer` | reading the diff for bugs | no |
| `ui-checker` | using the running site in a browser | no |

- Two agents never edit the same file at the same time. The three planet agents share one file, so they take turns.
- `index.css`, `tones.ts`, `App.tsx` and `package.json` are shared: one agent holds them at a time.
- Agents don't commit, push or deploy. The main session does, when the user asks.
