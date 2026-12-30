# FrankApp

Francisco Ramirez's portfolio site (React 19 + TypeScript + Vite), served by GitHub Pages at
framirez64.github.io. The app is in `Franp/`, not the repo root.

## Commands

Run from the repo root:

- `npm --prefix Franp ci`: install. A new worktree has no `node_modules`.
- `npm --prefix Franp run lint`
- `npm --prefix Franp run build`: type-checks (`tsc -b`), then bundles.
- Dev server: `franp-dev` in `.claude/launch.json` (port 5173).

There is no test suite. A change is checked by lint, build, and looking at the page.

**Never run `npm run deploy` unless the user asks for it in so many words.** It publishes the live site.

## Layout

- `Franp/src/App.tsx`: routes and the shared header. `/` hides the header because the landing page has its own.
- `Franp/src/Prototype 2 for something else/`: six sections over a landscape that wears down from mountains to prairie. The user
  set it aside for another project; `/` still uses it until the alien landing page replaces it.
  `Landing.tsx` holds the words, `world.js` the simulation (plain JS on purpose, typed by `world.d.ts`).
- `Franp/src/Prototype for something else/`: the earlier landing page with the falling drop. Also set aside;
  nothing imports it.
- `Franp/src/Prototype 3 for something else/`: Shaft. Every section is a floor in one shaft, and a link breaks the floor so you fall
  a level deeper. `Prototype 4 for something else/`: the set Pour, paint turned to stone that cracks and drops. Both are standalone
  pages the user liked and set aside; nothing imports them, and each has a `README.md`.
- `Franp/src/components/{About,Projects,Resume,Contact}.tsx`: the other pages, each with a matching `.css`.
- `Franp/src/index.css`, `Franp/src/tones.ts`: design tokens and shared structure.
- `Franp/examples/identity/site-planet.html`: the desert planet, the design chosen for the site (it grew out of `site-alien.html`). Not built into `Franp/src` yet.
- `Franp/examples/`: standalone HTML studies, not part of the build. `identity/` holds the simulations and log from `/explore`.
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

The user starts a team with a command. The agents are in `.claude/agents/`:

- `/planet <change>`: work on the desert planet page. The current focus.
- `/team <task>`: build a change to the site.
- `/explore <idea>`: explore the site's identity with live physics simulations.

| Agent | Owns | Edits files |
| --- | --- | --- |
| `planet-ground` | the sand and its physics in `site-planet.html` | yes |
| `planet-sun` | the sun, its eclipse and the sky in `site-planet.html` | yes |
| `planet-type` | the fonts, lettering and layout in `site-planet.html` | yes |
| `site-builder` | `Franp/` except `ASP/` and `examples/identity/` | yes |
| `sim-builder` | the other simulations in `Franp/examples/identity/` | yes |
| `identity-director` | identity directions and critique | no |
| `code-reviewer` | reading the diff for bugs | no |
| `ui-checker` | using the running site in a browser | no |

- Two agents never edit the same file at the same time. The three planet agents share one file, so they take turns.
- `index.css`, `tones.ts`, `App.tsx` and `package.json` are shared: one agent holds them at a time.
- Agents don't commit, push or deploy. The main session does, when the user asks.
