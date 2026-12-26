// The six figures: where the iron stands in each section, bar by bar. Written as a run of directions and lengths,
//   x X  y Y  z Z : along or against each axis,   a number: the length,   ~n : that joint is moved n towards you (which nobody can see),   . : a new hinge in a straight run.
// The view of each section is a little further from upright than the one before. A run whose steps add up to a multiple of the direction you
// look in comes back, on the screen, to where it began, while in depth it has gone on: that is how a figure that cannot be is made, out of nothing but square corners.
import { AXIS, view, dot, clamp } from './iron.js'

const INK = [16, 20, 21].map(v => v / 255), SKY = [50, 155, 195].map(v => v / 255), TEAL = [19, 148, 158].map(v => v / 255), WHITE = [228, 230, 222].map(v => v / 255), MARI = [248, 181, 30].map(v => v / 255)
export const C = { INK, SKY, TEAL, WHITE, MARI }
export const GROUND = { home: SKY, about: TEAL, expertise: SKY, skills: TEAL, projects: SKY, contact: WHITE }

/** 'x300 *z200 ( ... )' to bars. A star: that corner can be turned over as one piece, so both its bars get a hinge at the same distance from it.
    Brackets: the part that closes on itself. */
function run(text, w, s = 1) {
  const o = [], at = {}
  let star = false
  for (const t of text.trim().split(/\s+/)) {
    if (t === '(' || t === ')') { o.push({ mark: t }); continue }
    if (t === '*') { star = true; continue }
    const m = t.match(/^(\*?)([xyzXYZ])(-?[\d.]+)$/)
    o.push({ d: AXIS[m[2]], len: +m[3] * s, w: w * s, lie: 0, star: !!m[1] || star, cut: [0, 0] })
    star = false
  }
  const solid = o.filter(b => b.d)
  solid.forEach((b, i) => { if (b.star && i) { const a = solid[i - 1], e = Math.min(a.len, b.len) * .4; a.cut[1] = e; b.cut[0] = e } })
  const bars = []
  for (const b of o) {
    if (b.mark) { at[b.mark] = bars.length; continue }
    const { d, w: q } = b
    ;[b.cut[0], b.len - b.cut[0] - b.cut[1], b.cut[1]].filter(l => l > 1).forEach((len, k) => bars.push({ d, w: q, lie: 0, len, weld: k > 0 }))
  }
  return { bars, loop: '(' in at ? [at['('], at[')']] : null }
}
/** Lies evenly along joints i to j so that the last meets the first in depth as well. */
function close(bars, i, j, v, more = 0) {
  let net = [0, 0, 0], all = 0
  for (let k = i; k < j; k++) { all += bars[k].len; net = net.map((q, a) => q + bars[k].d[a] * bars[k].len) }
  const gone = dot(net, v) + more
  let l = 0
  for (let k = i; k < j; k++) { l += bars[k].len; bars[k].lie += -gone * l / all }
  for (let k = j; k < bars.length; k++) bars[k].lie += -gone
}
/** The place of the root so that joint k comes to lie at a point of the screen. */
function put(cam, bars, k, at) {
  let p = [0, 0, 0]
  for (let i = 0; i < k; i++) p = p.map((q, a) => q + bars[i].d[a] * bars[i].len)
  return [at[0] - dot(p, cam.sx), at[1] - dot(p, cam.sy)]
}
const tones = (x, y, z) => n => { const a = Math.abs(n[0]), b = Math.abs(n[1]), c = Math.abs(n[2]); return a >= b && a >= c ? x : b >= c ? y : z }
const poly = (i, j) => ch => { const o = []; for (let k = i; k <= j; k++) o.push([ch.X[k], ch.Y[k]]); return o }

const f = n => n.toFixed(1)
// on narrow screens, 1 at 390 x 370; a phone on its side lets the figure run out of its room a little
const small = R => Math.min(R.w / 390, R.h / 370) * (R.w > 560 ? 1.2 : 1)

/* R: the free part of the screen. S: the whole screen. s: how large to draw, 1 at 1280 x 800. */
export const FIG = {
  home({ W, H, wide, R }) {
    const s = wide ? Math.min(W / 1280, H / 800) : clamp(R.w / 390, .82, 1.45)
    const cam = view(18, 20, -4), T = wide ? 41 : 24
    const A = wide ? W * .86 / s : 400, B = wide ? H * .8 / s : 300, m = wide ? 330 : 240
    const floor = wide ? `x${f(A * .3)} Z70 x${f(A * .4)} z70 x${f(A * .3)} z${f(B)}` : `x${f(A)} *z${f(B)}`
    const { bars, loop } = run(`z900 ( ${floor} ${wide ? '' : '*'}X${f(A - m * cam.v[0])} ${wide ? '' : '*'}Z${f(B - m * cam.v[2])} Y${f(-m * cam.v[1])} )`, T, s)
    close(bars, ...loop, cam.v)
    // on a wide screen everything outside the frame is black: his name stands in the only inside there is
    return { cam, bars, loop, root: put(cam, bars, 1, wide ? [W * .1, H * .8] : [R.x - 40 * s, R.y + 318 * s]), tone: tones(TEAL, SKY, WHITE), line: 8 * s, whole: wide,
      fields: [wide ? { c: INK, out: loop } : { c: INK, pts: poly(...loop), of: loop }], rest: .25 }
  },
  about({ wide, R }) {
    const s = wide ? Math.min(R.w / 600, R.h / 800) : small(R)
    const cam = view(33, 30, 0), m = wide ? 1090 : 640, v = cam.v, T = wide ? 50 : 27
    const { bars, loop } = run(`x1400 ( x${f(m * v[0])} *Y${f(-m * v[1])} *z${f(m * v[2])} )`, T, s)
    close(bars, ...loop, v)
    return { cam, bars, loop, root: put(cam, bars, 1, wide ? [R.x + 110 * s, R.y + 345 * s] : [R.x + 90 * s, R.y + 60 * s]), tone: tones(SKY, INK, WHITE), line: 8 * s, fields: [{ c: INK, pts: poly(...loop), of: loop }], rest: .42 }
  },
  expertise({ wide, R }) {
    const s = wide ? Math.min(R.w / 560, R.h / 800) : small(R), T = wide ? 33 : 18, g = n => f(n * (wide ? 1 : .5))
    const cam = view(22, 26, 7)
    // a way in, round and round, that arrives in front of where it started
    const { bars, loop } = run(`X900 ( z${g(660)} *X${g(480)} *Z${g(560)} x${g(380)} *z${g(450)} X${g(280)} *Z${g(340)} x${g(180)} z${g(230)} ) Y${g(790)}`, T, s)
    return { cam, bars, root: put(cam, bars, 1, wide ? [R.x + R.w - 60 * s, R.y + 700 * s] : [R.x + R.w - 50 * s, R.y + 350 * s]), tone: tones(TEAL, INK, SKY), line: 7 * s, fields: [{ c: INK, pts: poly(...loop), of: loop }], rest: .2 }
  },
  skills({ wide, R }) {
    const s = wide ? Math.min(R.w / 600, R.h / 800) : small(R), g = n => f(n * (wide ? 1 : .55)), T = 34 * (wide ? 1 : .62)
    const cam = view(27, 25, -10), v = cam.v
    // two frames of five corners each, one through the other, on one run of iron
    const ring = (A, B, m, S) => `x${g(A)} Z${g(S)} Z${g(B - S)} *X${g(A + m * v[0])} *z${g(B - m * v[2])} y${g(-m * v[1])}`
    const { bars } = run(`x1200 ${ring(330, 440, 210, 150)} Z${g(150)} x${g(130)} ${ring(310, 420, 190, 130)}`, T, s), n = bars.length
    // each frame closes for itself
    const mid = bars.findIndex((b, i) => i > 4 && b.d === AXIS.y) + 1
    close(bars, 1, mid, v); close(bars, mid + 2, n, v)
    return { cam, bars, root: put(cam, bars, 1, wide ? [R.x + 70 * s, R.y + 285 * s] : [R.x + 60 * s, R.y + 90 * s]), tone: tones(SKY, INK, WHITE), line: 7 * s, fields: [{ c: INK, pts: poly(1, n), of: [1, n] }], rest: .3 }
  },
  projects({ wide, R, slot = 0 }) {
    const s = wide ? Math.min(R.w / 560, R.h / 800) : small(R), g = n => f(n * (wide ? 1 : .55)), T = 33 * (wide ? 1 : .62)
    const cam = view(...(wide ? [43, 42, 5] : [[43, 42, 5], [37, 38, -9], [50, 46, 13]][slot % 3])), v = cam.v, m = 420, a = 140, h = m * v[2] / 4
    // a way that goes down on all four sides, and comes back to where it began. On a wide screen the line runs past it, from the bottom to the top
    const { bars, loop } = run(`${wide ? 'z900' : 'x900'} ( y${g(a - m * v[1])} Z${g(h)} y${g(a)} x${g(a)} Z${g(h)} x${g(a)} Y${g(a)} Z${g(h)} Y${g(a)} X${g(a)} Z${g(h)} X${g(a + m * v[0])} ) ${wide ? 'z900' : ''}`, T, s)
    close(bars, ...loop, v)
    // on a wide screen everything behind the line is black, as soon as it stands; what the stair closes in is not
    const wall = ch => { const m = (ch.X[1] - ch.X[0]) / (ch.Y[1] - ch.Y[0]), at = y => [ch.X[0] + (y - ch.Y[0]) * m, y]; return [at(-900), [6000, -900], [6000, 6000], at(6000)] }
    const fields = wide ? [{ c: INK, pts: wall, of: [0, 1] }, { c: SKY, pts: poly(...loop), of: loop }] : [{ c: INK, pts: poly(...loop), of: loop }]
    return { cam, bars, loop, root: put(cam, bars, 1, wide ? [R.x + 104 * s, R.y + 420 * s] : [R.x + 58 * s, R.y + (slot === 1 ? 160 : 200) * s]), tone: tones(TEAL, SKY, WHITE), line: 6 * s, fields, rest: .45 }
  },
  contact({ W, wide, R }) {
    const s = wide ? Math.min(R.w / 560, R.h / 800) : small(R), T = wide ? 44 : 26
    // everything let go: one straight run, from one side to the other, and it is possible
    const cam = view(0, 24, 0), L = f((W / s + 500) / 5)
    const { bars } = run(`x${L} x${L} x${L} x${L} x${L}`, T, s)
    return { cam, bars, root: [-140 * s, R.y + R.h * (wide ? .74 : .5)], tone: tones(TEAL, INK, SKY), line: 8 * s, fields: [{ c: INK, floor: true }], rest: wide ? .6 : .4 }
  },
}
