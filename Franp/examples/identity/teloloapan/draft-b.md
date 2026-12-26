# Draft B: the devils in action

Boards: `draft-b.html`. No single mask is copied.

## The three

**1. One line.** A kneeling devil throws one whip line across the page, just over the horns, and the name stands up to meet it. Each page is that line from another viewpoint. *Source: the contest rule that the whip cracks at full length and never catches the horns.*

**2. The herd turns.** You stand behind a crowd: brown shoulders below, coloured horns above. One devil has noticed you; press and they all turn. *Source: the herd, and* torear, *taunting a devil until it chases.*

**3. The scare, then the joke.** A devil as big as a hill leans over you, hands on the horns. Press and the mask comes off a grin. *Source: the legend's trick, and tellings where the devils explain the joke.*

## Colours

Shares measured from each landing.

| | Main | Then | Accents |
| --- | --- | --- | --- |
| 1 (palette F) | yellow `#f7ab12` 46% | black `#17110e` 41%, suede `#8a3a1c` 7% | rope `#f0dab4`, blue `#3d56a0`, red `#b32a26`, green `#256a3f` |
| 2 (E, suede from D and F) | suede `#8a3a1c` 33% | black 27%, hide `#f6dcb8` 17%, teal `#29ae90` 14% | red `#ec2734`, yellow `#f2bd16`, slate `#4f7f8a` |
| 3 (D) | violet `#a583b8` 50% | suede 28%, bone `#f3dfc4` 12%, black 7% | ochre `#e6a350`, emerald `#1d8572`, crimson `#c32843` |

Lowest text contrast: 4.7:1 in 1 (rope on red), 5.9:1 in 2, 5.8:1 in 3.

## Ranking

1. **One line. Build this.** The only one where picture, name and movement are the same thing: move the rope and the letters move. It gives each page its own viewpoint and colour without a new idea.
2. **The scare, then the joke.** The funniest, and the strongest use of perspective. But it is one joke, weaker on a second visit, and its Expertise shadow is the least clear picture.
3. **The herd turns.** The richest colour and the most plainly Teloloapan. Also the closest to clutter, with nine heads on the landing.

## Build notes for One line

Coordinates are 1280 x 800, ground at y = 690.

**Rope.** A smooth curve through (70,272) hand, (62,176), (66,96), (132,34), (250,22), (470,42), (720,108), (980,178), (1206,212) tip. Half-width 10 tapering to 4, ink outline. Simulate about 24 linked points, pinned at the hand.

**Letters.** Jost 850 capitals as outlines (data is in the page as `GL`, bent by `word()`). x runs 512 to 1226. Top edge = rope y + 30, base = 664, FRANCISCO takes 52% of the height and RAMIREZ the rest, 18 px between. Recompute each frame; keep a real `h1`.

**Devil.** `devilWhip()`: side mask about 0.58 scale at (260,280), body from the belt at (236,495), front boot ending near x = 515. The rope must always clear the horn tips: clamp the rope, not the horns.

**Layers, back to front.** Field, letters, ground band, raised arm, rope, fist, coat and leg, mask, front arm, crack, links.

**Pages.** About blue, from above. Expertise red, from the whip's tip. Skills green, close on the hand. Projects yellow, the line weaving between masks: one mask per project.

**Motion.**
- Rest: the rope sways a few pixels; nothing else moves.
- Point at a link: the rope sags to about y = 260 near it and the letters are pressed down. Release springs back with one overshoot.
- Press: wind-up 260 ms (rope leaves the page, letters rise to y = 40), throw 180 ms, the new page revealed on the far side of the line, letters settle in 500 ms.
- One crack per press, sound off by default. Reduced motion: swap the pictures.
- Timings are proposals, not yet animated.

**Phone, 375 x 812.** The rope climbs the left edge and turns over the name; the devil is below. Letters end at y = 240, ground at 691.

**Watch out for.** Letters squashed below about 90 px a row lose their shape. The beak is green because yellow vanished into the field; real ones are usually yellow. The view from above is my own construction, not from a photo.
