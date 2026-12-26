# Identity exploration log

Written by `/explore`, newest entry first. Each entry: what was tried (with the study file), what Francisco
said, what was decided, what is still open. This repo is public, so keep private remarks out.

## Open questions

- Which of the four Bright prototypes, Line, Pour, Strata or Pull, and what should it take from the others?
- The landing page and the inner pages use different palettes and type. Should one win, or is the split deliberate?

## Entries

### 2026-12-26: Bright, four full-scale prototypes

On the palette card: "Definitely bright, but Id also like to have movement and physics involved like in the other branches we've made". Then: "make teams of
3 agents to make multiple versions. I want to convey movement and physics throughout ... 4 teams of 3 ... making full scale prototypes with written out sections."

In `bright/`: `BRIEF.md` (what all four share), `COPY.md` (the words, facts from the site only), and one folder for each version, with its decisions in `TEAM.md`:

- `line/`: one heavy line under tension, with a ball on it. A link slings the line across the screen and wipes the page.
- `pour/`: thick wet paint. The next section's colour drops out of the link, splashes and floods the page.
- `strata/`: layers under load, steep at the top of the page and worn flat at the bottom. A link cracks the ground.
- `pull/`: a few huge masses with gravity. A link swings one across the screen.

What was learned: the whole screen is one picture and each section a state of it; that is what the earlier strips of paint lacked. Watch for shapes that turn into
things (an eye, a duck, a doorway, a torso, a mouth): each one was found in still pictures and taken out.
Checked in a test browser at 1280x800, 390x844 and other sizes. Not on a real phone, Safari or Firefox. Claude's pick is Pour. Waiting for his reaction.

Then: "Remember the rules we had in the color card, so reduce the accents and make it focused on the blues and blacks". All four recoloured: sky, teal and black
carry the pictures, marigold and rust are small spots. Rule from here on; it is in `BRIEF.md`. Waiting for his reaction.

### 2026-12-26: Surreal, and not liquid

"How could you make it more surreal but make the movement not necessarily liquid?" Proposed in words: things that are solid and heavy and follow a law that isn't
ours. The black is a hole, and the room behind it has another "down". Asked calm or unsettling: "unsettling".

Three rough drawings, `bright/door-sketches.html`: his name on a cracked ledge beside a shaft of openings, each turned further than the last; the ground breaking and
the name going down with it; and the bottom, looking back up at the piece of page you fell from. The moves are to be hinge, slide, tip, drop and stop dead, never ripple.
Still pictures. A first set (a piece of sky lying on the floor, the page swinging open as a door) was set aside before he saw it: too polite.

"yes, let's make this into the artifact. But I dont want the movement to be jelly like or bouncy". Built as a whole site, `bright/shaft/`: six floors in one shaft,
a link breaks the floor and you fall, reading on past the end cracks it, and going back climbs. No springs in it: friction, play between neighbours, hard stops. The fall
was cut to one change from bright to dark, as the first try strobed. Then: "Deploy agents to the other 3 artifacts to make unsettling versions as well":
`line-unsettled/`, `pour-unsettled/` and `pull-unsettled/`, one agent each, under `bright/UNSETTLING.md`.

On Shaft: "Okay, that one is tuff, its great". The strongest reaction so far to a whole site. Then "a really strong contender", kept as `Franp/src/Prototype 3 for something else/`.

The other three, each its own idea, all rigid and dry:

- `pull-unsettled/`: something black, too large to see whole, that only moves while you aren't looking at it. In Contact it is a doorway.
- `line-unsettled/`: iron bars standing as impossible figures; hold a corner and it turns over and shows how.
- `pour-unsettled/`: the paint set to stone in mid-fall, down turns a quarter with each section, and his name stands on one small gold block you can break out.

Claude's order: Shaft, then Pour, Pull, Line.

On the set Pour: "Woah, pour is super tuff. Add that to the folder". Kept as `Franp/src/Prototype 4 for something else/`.

"make a prototype of what that combined version may look like": `bright/stone-shaft/`. Shaft's fall, built out of the set Pour's stone. His name stands on a slab, the
slab on one gold block. Press the block and it cracks; press again and it goes, the slab drops and catches, then breaks up and takes you down. Stones turn, slip along
their cracks, and break off when held. The frames are curved now, so a whole white one round black looked like an eye: white is only ever one broken piece.
Also fixed, in both copies of Shaft: his name jumped up as the floor broke. Waiting for his reaction.

### 2026-12-26: Oilstick, two first drawings

"Im exploring the site being inspired(not entirely copying) the Strokes new abnormal cover art". The cover is Basquiat's *Bird on Money*.

Borrowed: hand-drawn capitals, colour laid down in blocks, struck-out words, repeated marks. Not borrowed: its bird, its words, its layout.
Kept from before: flat colour, no grain. Still pictures only, in `Franp/examples/design/oilstick-sketches.html`:

- Crossed out: the word you look at gets circled, arrows run to what it relates to, and the rest is struck through but still readable.
- The crane: a sandhill crane flying from México to Omaha. Its four wing feathers are the links; pressing one brings you in close to it.

His answer: "I want this to only extend to the background and feel of the site, but not the typography or layout as much". So: no hand
lettering, and no words or links built into the picture. The type and layout stay as they are.

Second try, `Franp/examples/design/oilstick-background.html`: a painting behind the real landing page. Colour and marks only. Each
section is led by the colour it already has, and the painting makes room for the words. Still pictures.

- Painted over (`?v=1`): the whole wall is painted, then the words' place is painted out in paper.
- From the edges (`?v=2`): mostly paper, with the painting pushing in from two corners.

His answer: "we'd need to make it more abstract rather than chaotic since its difficult to have organized chaos that way basuquat did".
So: no symbols, doodles or scribbles. Few large shapes, and placement does the work.

Third try, same file, three colours and one black line per section:

- Fields (`?v=3`): colours meet edge to edge, the words' paper is one of them, and the line runs round the words and ties them together.
- One stroke (`?v=4`): one flat colour, one wide band of a second, and a brushed patch of paper for the words.

Then a moving version of Fields, `Franp/examples/design/fields-motion.html`: one long mural behind the whole page, with one line running
through every section. The line and the edges are masses on springs; the pointer, a press and scrolling move them, and the words are solid.
Pressing a link sends the section's colour down the line and the page follows. Checked at 1280x800, 390x844 and 844x390, with rough use
and reduced motion: no bad values, nothing over the words, about 60 fps in a test browser. Not tried on a real phone. He hasn't seen it yet.

"Let's only use the color scheme from the picture", then "for better direction let's make a pallet card": `palette.html`, sampled from the
cover. Waiting for his reaction; the moving version takes its colours from the card once he has chosen.

### 2026-12-23: Rounds 1 to 19, condensed

A summary of an earlier log. That log and its study files are not in this branch.

Tried and set aside:

- Desert and alien worlds: sand that reacts to the visitor, several suns, one sun in eclipse. The furthest developed; parked.
- Real landscapes: plains, farmland, green hills in the rain, mountains wearing down into prairie. Parked.
- A coloured drop that falls from a section title and floods the page. Set aside.
- Perspective pages: solids that line up into a flat poster from one spot, a fall through ice, a town inside a wheel. None chosen.
- Flat motifs where nothing moves alone: one surface of bands, vanishing points, shared edges, overlapping sheets. None chosen.
- A folk-mask motif. Scrapped; don't bring it back unless he does.

What he liked:

- Flat colours with clear outlines, and real physics.
- A world that reacts to him, with weight and impact.
- Interconnectedness and transformation: touching one thing changes the others. A loose nod to attention in transformers, not a
  literal one.
- Perspective and viewpoint, not necessarily 3D objects.
- His name and the links front and centre. The simulation is the site, and the words belong to it.

What he turned down:

- Grain, spray or texture ("from now on, no grain").
- Tendrils, thorns, thin spikes and growths.
- Clutter, such as busy clouds, and plain spheres.
- Words that look added on afterwards.
- Cartoon characters acting out an idea.

How he likes to work: talk an idea through first, then see one or two rough drawings before agents build on it.
