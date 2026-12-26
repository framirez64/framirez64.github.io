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
- `Franp/src/components/RelationshipField/`: the landing page, one scrolling page with a section per link.
- `Franp/src/components/{About,Projects,Resume,Contact}.tsx`: the other pages, each with a matching `.css`.
- `Franp/src/index.css`, `Franp/src/tones.ts`: design tokens and shared structure.
- `Franp/examples/`: standalone HTML studies, not part of the build. `identity/` holds the simulations and log from
  `/explore`, `design/` the prototypes from `designer`.
- `Franp/ASP/`: an old experiment the site doesn't use. Leave it alone unless the user brings it up.
- `Sections`: a written capture of the older live site. Useful for copy, not a spec for the current design.

`HeroSection` and `Activities` in `components/` are not imported anywhere.

## Things that break quietly

- **Two visual systems.** The landing page scopes everything under `.relationship-field`, resets the global
  CSS, and has its own palette. The other pages use the tokens in `index.css`. Don't mix them.
- **Adding a tone** takes three edits; `tones.ts` lists them. Miss a CSS one and the surface is transparent, with no error.
- **Nav tones** in `App.tsx` must match the `right` tone of each page's `SectionHead`.
- **On the inner pages**, colour splits use `clip-path`, and cards get one chamfer, never a `border-radius`.
- **Motion** must respect `prefers-reduced-motion`.
- **Don't open the SVGs** in `src/assets`. They hold embedded image data (`Omaha.svg` is almost 9 MB). Use file names and sizes.

## Working with several agents

No design direction is chosen right now. Four full-scale prototypes are waiting for the user's pick in `Franp/examples/identity/bright/`; read its `BRIEF.md` first. The agents are in `.claude/agents/`, and the user starts a team with a command:

- `/explore <idea>`: explore the site's identity with live physics simulations.
- `/team <task>`: build a change to the site.

`designer` has no command: use it when the user asks for looks, layouts or prototypes.

| Agent | Owns | Edits files |
| --- | --- | --- |
| `identity-director` | identity directions and critique | no |
| `sim-builder` | the simulations in `Franp/examples/identity/` | yes |
| `designer` | clickable prototypes in `Franp/examples/design/` | yes |
| `site-builder` | `Franp/` except `ASP/`, `examples/identity/` and `examples/design/` | yes |
| `code-reviewer` | reading the diff for bugs | no |
| `ui-checker` | using the running site in a browser | no |

- Two agents never edit the same file at the same time.
- `index.css`, `tones.ts`, `App.tsx` and `package.json` are shared: one agent holds them at a time.
- Agents don't commit, push or deploy. The main session does, when the user asks.
