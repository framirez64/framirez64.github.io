// World: the pour has set. Colour is stone, black is the hole it hangs in, and down turns a little further with every section.
//
// Each section is a Cell of rigid pieces (stone.js):
//   slabs   the ground the words stand on. They never break and nothing gets past them.
//   masses  one poured shape, cut by parallel faults into pieces. Each piece can only slide along the fault it was cut on, held by
//           dry friction, between two hard stops. It lets go when down has turned far enough, when it is struck, or leaned on.
//   blocks  whatever has come off. They fall towards the section's own down until something stops them.
import { Body, Cell, G, clamp, handcut, mix, noise, overlap, path, rng, smooth, split, area } from './stone.js'

const C = { sky: '#329bc3', teal: '#13949e', marigold: '#f8b51e', rust: '#bc411f', black: '#101415', white: '#e4e6de', khaki: '#c7c29a' }
const TAU = Math.PI * 2, RAD = Math.PI / 180
/** Where down is, in degrees from the bottom of the screen, turning towards the right. */
const DOWN = { home: 0, about: 90, expertise: 180, skills: 270, projects: 315, contact: 720 }
const LAST = 675 // and where it has got to at the end of the projects, a whole turn later
const CALM = 46 // px kept free round words
const GRIP = 0.5 // rad that down has to turn before a piece lets go
const RUB = 0.45 // friction of a sliding piece, as a share of its weight
const NOTCH = 2600 // px/s², how hard a notch is braked

export function createWorld(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext('2d', { alpha: false }), wob = noise(11)
  let W = 0, H = 0, docH = 0, dpr = 1, unit = 1, narrow = false, navDoc = 0, menuEnd = 0, cells = [], sections = [], S = 0, last = ''
  let angle = 0, turned = 0, now = 0, cracks = [], timers = [], held = null, hot = null, ptr = null, shake = { x: 0, y: 0, a: 0 }, creaks = 0, creakAt = 0, drawn = null
  let ms = 0, msStep = 0, msDraw = 0, stepCost = 0, steps = 0, bad = 0, seed = 1, count = 0

  // ---- composition --------------------------------------------------------------------------------------

  /** Words that sit close under each other count as one block. */
  function groups(s) {
    const g = []
    for (const b of s.solids.slice().sort((p, q) => p.y - q.y)) { const e = g[g.length - 1]; if (e && b.y < e.y1 + 96 && b.kind !== 'row' && e.kind !== 'row') { e.x0 = Math.min(e.x0, b.x); e.x1 = Math.max(e.x1, b.x + b.w); e.y1 = Math.max(e.y1, b.y + b.h) } else g.push({ kind: b.kind, x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h }) }
    return g
  }

  /** A place to compose in: a runs across it, d from the side the paint hangs on to the side that is down. */
  function frame(dir, x0, y0, x1, y1) {
    const w = x1 - x0, h = y1 - y0
    const at = { down: (a, d) => [x0 + a * w, y0 + d * h], up: (a, d) => [x0 + a * w, y1 - d * h], right: (a, d) => [x0 + d * w, y0 + a * h], left: (a, d) => [x1 - d * w, y0 + a * h] }[dir]
    return { at, dir, down: { down: [0, 1], up: [0, -1], right: [1, 0], left: [-1, 0] }[dir], A: dir === 'down' || dir === 'up' ? w : h, D: dir === 'down' || dir === 'up' ? h : w }
  }
  const turn = ([x, y], deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [x * c - y * s, x * s + y * c] }

  /** The set picture: one outline, and the bands that ran inside it, drawn towards a core. */
  function flow(f, out, core, base, bands) {
    const paint = [{ colour: C[base] }]
    for (const [k, colour, bend = 0] of bands) paint.push({ colour: C[colour], path: path(smooth(out.map(([a, d], i) => { const c = core[i % core.length], q = clamp(k + bend * Math.sin(i * 1.9 + k * 9), 0, 1); return f.at(mix(a, c[0], q), mix(d, c[1], q)) }), 16)) })
    return paint
  }

  /** A poured mass, cut into pieces. `cuts` are places across it; `slips` how far each piece has already gone. */
  function mass(cell, f, { out, core, base, bands, cuts = [], lean = 24, slips = [], cross = null, root = null, tag = '', within = false }) {
    let P = [smooth(out.map(([a, d]) => f.at(a, d)))]
    const paint = flow(f, out, core, base, bands), R = root || [f.at(0, 0), f.at(1, 0)], [p, q] = R
    const keep = f.at(0.5, 5), side = (x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])
    { const s = split(P[0], p[0], p[1], q[0] - p[0], q[1] - p[1], 1.4); P = side(...keep) > 0 ? s[0] : s[1] }
    if (within) for (const e of [0.025, 0.975]) { const p0 = f.at(e, 0), p1 = f.at(e, 1), v = [p1[0] - p0[0], p1[1] - p0[1]], mid = f.at(0.5, 0.5); P = P.flatMap((o) => split(o, p0[0], p0[1], v[0], v[1])[side2(p0[0], p0[1], v, mid)]) }
    const dir = turn(f.down, lean), along = f.dir === 'down' || f.dir === 'up' ? 0 : 1, mids = (b) => (along ? b.y : b.x)
    let beyond = []
    if (cross) { const d = turn(f.down, cross.lean), [x, y] = f.at(cross.a, cross.d), next = []; for (const o of P) { const s = split(o, x, y, d[0], d[1]), k = side2(x, y, d, keep); next.push(...s[1 - k]); beyond.push(...s[k]) } P = next; beyond = beyond.map((o) => [o, d, cross.slip])
      if (cross.crest) { const [cx, cy] = f.at(...cross.crest), t = turn(f.down, cross.tilt); beyond = beyond.flatMap(([o]) => { const s = split(o, cx, cy, t[0], t[1]), all = [...s[0], ...s[1]], far_ = (q) => q.reduce((m, v) => m + v[0] * d[0] + v[1] * d[1], 0) / q.length; return all.sort((m, n) => far_(m) - far_(n)).map((q, i) => [q, d, cross.slip + (i ? cross.more : 0)]) }) } }
    for (const a of cuts) { const [x, y] = f.at(a, 0.4); P = P.flatMap((o) => { const s = split(o, x, y, dir[0], dir[1]); return [...s[0], ...s[1]] }) }
    const made = []
    const put = (o, d, slip) => { if (Math.abs(area(o)) < 700) return; const b = new Body(o, paint, { ink: ink() * 1.25, tag }); b.rail = { dx: d[0], dy: d[1], s: 0, max: slip, end: slip, v: 0, to: null, free: false, set: cell.own, give: 60 * unit }; slide(b, slip); made.push(cell.add(b)) }
    const all = P.filter((o) => Math.abs(area(o)) >= 700).map((o) => ({ o, m: o.reduce((s, v) => s + v[along], 0) / o.length })).sort((m, n) => m.m - n.m)
    all.forEach(({ o }, i) => put(o, dir, (slips[i] || 0) * unit)); for (const [o, d, slip] of beyond) put(o, d, slip * unit)
    return made
  }
  const side2 = (x, y, d, k) => (d[0] * (k[1] - y) - d[1] * (k[0] - x) > 0 ? 0 : 1)
  const ink = () => 5.4 * Math.max(unit, 0.8)

  /** The ground under words. */
  function slab(cell, pts, colour, more = []) { return cell.add(new Body(handcut(pts, (pts[1][0] + pts[1][1]) % 90, 1.6), [{ colour: C[colour] }, ...more], { kind: 'slab', ink: ink() })) }

  /** A block that has come off: a few straight breaks, one side of it sometimes still the curve it was poured in. */
  function block(cell, x, y, w, h, rot, cols, { round = -1, n = seed++, kind = 'loose' } = {}) {
    const r = rng(n * 77 + 5), k = () => (r() - 0.5) * 0.26, P0 = [[-0.5 + k() * 0.7, -0.5], [0.5, -0.5 + k() * 0.7], [0.5 + k() * 0.5, 0.5], [-0.5, 0.5 + k() * 0.4]].map(([a, b]) => [x + a * w, y + b * h]), P = []
    P0.forEach((p, i) => { P.push(p); if (i === round) { const q = P0[(i + 1) % 4], nx = q[1] - p[1], ny = p[0] - q[0]; for (let j = 1; j < 12; j++) { const t = j / 12, b = 0.3 * Math.sin(Math.PI * t) ** 0.8 * (1 + 0.35 * Math.sin(t * 5 + n)); P.push([mix(p[0], q[0], t) + nx * b, mix(p[1], q[1], t) + ny * b]) } } })
    const paint = [{ colour: C[cols[0]] }], big = Math.max(w, h), a = r() * TAU, ox = x + Math.cos(a) * big * 0.62, oy = y + Math.sin(a) * big * 0.62
    cols.slice(1).forEach((c, i) => { const R = big * (0.92 - i * (0.62 / cols.length) - 0.1 * r()); paint.push({ colour: C[c], path: path(smooth(Array.from({ length: 9 }, (_, j) => { const t = (j / 9) * TAU, q = R * (1 + 0.13 * wob(n * 3.1 + j * 1.7)); return [ox + Math.cos(t) * q, oy + Math.sin(t) * q * 0.82] }), 18)) }) })
    const b = new Body(handcut(P, n * 3), paint, { kind, ink: ink() }); b.ang = rot * RAD; b.place(); return cell.add(b)
  }

  const boxOf = (g) => ({ x0: Math.min(...g.map((b) => b.x0)), x1: Math.max(...g.map((b) => b.x1)), y0: Math.min(...g.map((b) => b.y0)), y1: Math.max(...g.map((b) => b.y1)) })

  // The pours, each in its own frame. Down is always towards d = 1.
  const POUR = {
    // one enormous lobe and a lesser one beside it
    lobe: (g) => ({ out: [[-0.04, -0.16], [0, 0.16], [0.02, 0.42], [0.08, 0.68], [0.23, 0.82], [0.4, 0.78], [0.52, 0.62], [0.575, 0.44], [0.63, 0.36], [0.69, 0.44], [0.75, 0.58], [0.85, 0.62], [0.95, 0.46], [0.99, 0.18], [1.03, -0.16]],
      core: [[0.1, -0.3], [0.13, -0.1], [0.16, 0.05], [0.2, 0.16], [0.27, 0.2], [0.33, 0.16], [0.38, 0.06], [0.44, -0.04], [0.62, -0.12], [0.72, -0.1], [0.78, 0], [0.83, 0.04], [0.87, 0], [0.89, -0.1], [0.9, -0.3]],
      base: g[0], bands: [[0.17, 'black'], [0.215, g[1], 0.03], [0.7, 'black'], [0.76, g[2], 0.05]] }),
    // one great shoulder, leaning over, and a lower one behind it
    heads: (g) => ({ out: [[-0.14, -0.12], [-0.14, 0.42], [-0.08, 0.6], [0.06, 0.66], [0.18, 0.57], [0.27, 0.56], [0.33, 0.68], [0.45, 0.82], [0.66, 0.87], [0.9, 0.8], [1.1, 0.7], [1.16, 0.3], [1.16, -0.12]],
      core: [[0, -0.4], [0, -0.1], [0, 0.1], [0.06, 0.2], [0.16, 0.12], [0.3, 0.04], [0.42, 0.14], [0.54, 0.3], [0.7, 0.36], [0.86, 0.3], [1, 0.2], [1.02, 0], [1.02, -0.4]],
      base: g[0], bands: [[0.17, 'black'], [0.21, g[1], 0.03], [0.62, 'black'], [0.67, g[2], 0.04]] }),
    // a fold: the pour turned back over itself before it set
    fold: (g) => ({ out: [[-0.06, -0.14], [-0.03, 0.3], [0.02, 0.6], [0.12, 0.78], [0.24, 0.72], [0.31, 0.54], [0.37, 0.48], [0.42, 0.6], [0.47, 0.8], [0.57, 0.92], [0.69, 0.84], [0.75, 0.62], [0.81, 0.48], [0.89, 0.52], [0.97, 0.34], [1.04, -0.14]],
      core: [[0.14, -0.4], [0.14, -0.1], [0.16, 0.08], [0.2, 0.16], [0.25, 0.1], [0.32, -0.06], [0.42, -0.1], [0.49, 0.02], [0.53, 0.2], [0.57, 0.26], [0.61, 0.18], [0.63, 0], [0.7, -0.14], [0.78, -0.16], [0.82, -0.24], [0.84, -0.4]],
      base: g[0], bands: [[0.14, 'black'], [0.18, g[1], 0.03], [0.6, 'black'], [0.65, g[2], 0.04]] }),
    // for a shallow place: one blunt mass, wall to wall, that ran a little further on one side
    blunt: (g) => ({ out: [[-0.2, -0.3], [-0.22, 0.34], [-0.12, 0.5], [0.12, 0.58], [0.34, 0.69], [0.6, 0.74], [0.84, 0.62], [1.1, 0.5], [1.24, 0.4], [1.24, -0.3]],
      core: [[-0.1, -0.6], [-0.1, -0.1], [-0.06, 0.02], [0.14, 0.04], [0.36, 0.14], [0.58, 0.2], [0.8, 0.1], [1, 0], [1.1, -0.1], [1.1, -0.6]],
      base: g[0], bands: [[0.22, 'black'], [0.28, g[1], 0.03]], within: true }),
    // a low, heavy swell
    low: (g) => ({ out: [[-0.08, -0.3], [-0.06, 0.4], [0.08, 0.72], [0.27, 0.78], [0.44, 0.62], [0.57, 0.54], [0.72, 0.66], [0.88, 0.58], [1.04, 0.3], [1.08, -0.3]],
      core: [[0.1, -0.5], [0.12, -0.2], [0.18, 0], [0.26, 0.04], [0.36, -0.08], [0.56, -0.2], [0.68, -0.06], [0.78, -0.08], [0.86, -0.2], [0.9, -0.5]],
      base: g[0], bands: [[0.22, 'black'], [0.28, g[1], 0.04]] }),
  }
  /** Layers that ran straight through, for what is wedged across a shaft. */
  function strata(at, base, ...layers) {
    const paint = [{ colour: C[base] }]
    for (const [d, colour, n] of layers) for (const [e, col] of [[0.055, 'black'], [0, colour]]) { const P = [[-0.3, -2]]; for (let i = 0; i <= 8; i++) P.push([-0.3 + i * 0.2, d + e + 0.15 * wob(n * 7.7 + i * 0.8)]); P.push([1.3, -2]); paint.push({ colour: C[col], path: path(smooth(P.map(([a, q]) => at(a, q)), 16)) }) }
    return paint
  }

  function home(cell, s) {
    const { x0, y0, x1, y1 } = cell.box, g = boxOf(groups(s)), p = CALM * (narrow ? 0.8 : 1), u = unit
    // the slab his name stands on, and the one small block that it stands on
    const l = Math.max(narrow ? -14 : 20, g.x0 - p - (narrow ? 0 : 34 * u)), r = Math.min(narrow ? W + 14 : W - 20, g.x1 + p + (narrow ? 0 : 30 * u)), t = g.y0 - p * 0.7, b = g.y1 + p * 0.62, h = b - t
    const name = slab(cell, [[l + (narrow ? 0 : 8 * u), t + 14 * u], [mix(l, r, 0.46), t - 10 * u], [r, t + 10 * u], ...(narrow ? [[r, b - 14 * u]] : [[r - 12 * u, b - 84 * u], [r - 92 * u, b + 4 * u]]), [mix(l, r, 0.55), b + 14 * u], [l - (narrow ? 0 : 30 * u), b - 12 * u]], 'sky')
    name.rail = { dx: 0, dy: 1, s: 0, max: 0, end: 0, v: 0, to: null, free: false, set: 0, give: (narrow ? 14 : 22) * u, words: true }; cell.name = name
    if (!narrow) { const q = cell.add(new Body(handcut([[r - 12 * u, b - 84 * u], [r + 6 * u, b + 18 * u], [r - 92 * u, b + 4 * u]], 5), [{ colour: C.sky }], { ink: ink() })); q.rail = { dx: 0.1, dy: 0.995, s: 0, max: 44 * u, end: 44 * u, v: 0, to: null, free: false, set: 0, give: 200 * u }; slide(q, 44 * u) }
    const px = mix(l, r, narrow ? 0.3 : 0.27), pw = (narrow ? 62 : 92) * u, foot = Math.min(y1 - 26, b + (narrow ? 74 : 112) * u)
    cell.prop = block(cell, px, (b + 2 * u + foot) / 2, pw, foot - b - 2 * u, 0, ['marigold'], { kind: 'set', n: 4 })
    const F = frame('up', x0, foot, x1, y1 + 30), k = (x) => (x - x0) / W
    mass(cell, { ...F, at: (a, d) => [x0 + a * W, y1 + 30 - d * (y1 + 30 - foot)] }, { out: narrow ? [[-0.3, -1], [-0.3, 0.7], [k(px - pw), 0.9], [k(px - pw * 0.6), 1], [k(px), 1.03], [k(px + pw * 0.7), 1], [0.66, 0.84], [0.84, 0.5], [0.92, 0.2], [0.94, -1]] : [[k(l) - 0.1, -1], [k(px - pw) - 0.05, 0.4], [k(px - pw * 0.62), 1], [k(px), 1.03], [k(px + pw * 0.7), 0.98], [k(px + pw) + 0.1, 0.8], [k(px + pw) + 0.24, 0.66], [k(px + pw) + 0.33, 0.3], [k(px + pw) + 0.35, -1]], core: [[k(px), -1.6]], base: 'teal', bands: narrow ? [[0.13, 'black'], [0.17, 'sky']] : [], cuts: [narrow ? 0.62 : k(px + pw) + 0.12], lean: 28, slips: [0, 0] })
    // what hangs over it
    const T = (t - y0) / H, L = l / W, R = r / W, f = frame('down', x0, y0, x1, y1), wide = !narrow && L > 0.12
    const out = wide
      ? [[-0.08, -0.14], [-0.09, 0.4], [-0.03, 0.76], [L * 0.42, 0.87], [L * 0.8, 0.72], [L * 0.93, 0.46], [L * 1.02, T * 0.95], [mix(L, R, 0.24), T * 0.56], [mix(L, R, 0.52), T * 0.72], [mix(L, R, 0.8), T * 0.62], [mix(R, 1, 0.06), T * 0.98], [mix(R, 1, 0.14), 0.4], [mix(R, 1, 0.3), 0.6], [mix(R, 1, 0.66), 0.68], [mix(R, 1, 1), 0.6], [mix(R, 1, 1.25), 0.36], [mix(R, 1, 1.3), -0.14]]
      : [[-0.2, -0.1], [-0.2, T * 0.8], [0.02, T * 0.93], [0.24, T * 0.9], [0.44, T * 0.74], [0.62, T * 0.54], [0.8, T * 0.5], [0.98, T * 0.62], [1.2, T * 0.6], [1.2, -0.1]]
    const core = wide
      ? [[0.02, -0.2], [0.03, 0.1], [L * 0.3, 0.3], [L * 0.45, 0.38], [L * 0.6, 0.3], [L * 0.7, 0.12], [L, -0.06], [mix(L, R, 0.3), -0.12], [mix(L, R, 0.5), -0.1], [mix(L, R, 0.7), -0.12], [R, -0.06], [mix(R, 1, 0.4), 0.1], [mix(R, 1, 0.6), 0.24], [mix(R, 1, 0.85), 0.26], [mix(R, 1, 1), 0.1], [mix(R, 1, 1), -0.2]]
      : [[0, -0.2], [0, T * 0.1], [0.04, T * 0.24], [0.16, T * 0.2], [0.3, 0], [0.5, -0.1], [0.8, -0.12], [0.96, -0.1], [1.1, -0.1], [1.1, -0.2]]
    mass(cell, f, { out, core, base: 'teal', bands: wide ? [[0.2, 'black'], [0.24, 'sky', 0.03], [0.72, 'black'], [0.78, 'teal', 0.04]] : [[0.3, 'black'], [0.38, 'sky', 0.04]], cuts: wide ? [L * 0.66, mix(L, R, 0.42), mix(R, 1, -0.04), mix(R, 1, 0.42)] : [0.34, 0.68], lean: wide ? -21 : 26, slips: wide ? [64, 0, 34, 0, 96] : [0, 30, 8] })
    if (wide) block(cell, W * mix(R, 1, 0.5), y1 - 66 * u, 230 * u, 126 * u, 0, ['sky', 'black', 'teal'], { round: 0, n: 9 })
  }

  function about(cell, s) {
    const g = groups(s), { y0, y1 } = cell.box
    if (narrow) return bands(cell, g, 'right', ['teal'], (f, i) => { mass(cell, f, { ...POUR.blunt(i % 2 ? ['sky', 'teal'] : ['teal', 'sky']), cuts: i % 2 ? [0.44] : [0.3, 0.62], lean: i % 2 ? -24 : 22, slips: i % 2 ? [10, 44] : [8, 62, 14] }); rubble(cell, f, [[0.26, 0.9, 96, 74, ['sky', 'black', 'teal'], 1], [0.72, 0.92, 84, 92, ['white', 'black', 'sky'], -1]]) })
    const b = boxOf(g), e = b.x1 + CALM + 22 * unit, yb = b.y1 + 70 * unit, p = [e + 34 * unit, y0], q = [e, yb]
    slab(cell, [[-30, y0], p, q, [-30, yb + 26 * unit]], 'teal')
    const f = frame('right', e, y0 + 8, W, y1)
    mass(cell, f, { ...POUR.lobe(['teal', 'sky', 'white']), root: [[p[0], y0 - 9], [mix(p[0], q[0], 1.4), mix(y0, yb, 1.4)]], cuts: [0.15, 0.31, 0.47, 0.74], lean: 24, slips: [20, 92, 0, 58, 14, 40], tag: 'lobe' })
    rubble(cell, f, [[0.09, 0.88, 128, 150, ['sky', 'black', 'teal'], 3], [0.52, 0.86, 170, 210, ['teal', 'black', 'sky', 'white'], 3], [0.76, 0.9, 150, 180, ['sky', 'black', 'white'], -1]])
    const f2 = frame('right', 0, yb + 30 * unit, W * 0.8, y1 + 10)
    mass(cell, f2, { ...POUR.blunt(['sky', 'teal']), cuts: [0.46], lean: 20, slips: [30, 0] })
  }

  function expertise(cell, s) {
    const g = groups(s), { y0, y1 } = cell.box
    if (narrow) return bands(cell, g, 'up', ['white'], (f, i) => { mass(cell, f, { ...(i % 2 ? POUR.low : POUR.heads)(i % 2 ? ['sky', 'teal', 'white'] : ['sky', 'teal', 'white']), cuts: i % 2 ? [0.5] : [0.32, 0.72], lean: -20, slips: [8, 30, 6] }); if (!i) rubble(cell, f, [[0.62, 0.84, 120, 70, ['teal', 'black', 'sky'], 2]]) })
    const b = boxOf(g), e = b.x0 - CALM - 26 * unit, yb = b.y1 + 66 * unit, u = unit
    slab(cell, [[e + 24 * u, y0], [W + 30, y0], [W + 30, yb + 30 * u], [e - 16 * u, yb]], 'white')
    const f = frame('up', 0, y0, e - 12 * u, y1)
    mass(cell, f, { ...POUR.heads(['sky', 'teal', 'sky']), within: true, cross: { a: 0.5, d: 0.52, lean: -62, slip: 80, crest: [0.62, 0.7], tilt: 24, more: 62 }, cuts: [0.3, 0.66], lean: 21, slips: [30, 0, 0] })
    mass(cell, frame('up', e - 60 * u, yb + 10 * u, W, y1), { ...POUR.blunt(['teal', 'sky']), cuts: [0.5], lean: 24, slips: [0, 16] })
    rubble(cell, f, [[0.24, 0.93, 210, 120, ['teal', 'black', 'sky', 'white'], 2], [0.72, 0.94, 170, 150, ['sky', 'black', 'teal'], 2]])
  }

  const ROWS = ['white', 'sky', 'teal', 'white', 'sky', 'teal']
  function skills(cell, s) {
    const g = groups(s), { y0, y1 } = cell.box, u = unit, n = g.length, b = boxOf(g), e = narrow ? W + 14 : b.x1 + CALM + 20 * u, ends = [30, 74, 6, 96, 40, 66], yb = g[n - 1].y1 + (narrow ? 44 : 70 * u)
    const lines = [y0]; for (let i = 1; i < n; i++) lines.push((g[i - 1].y1 + g[i].y0) / 2); lines.push(yb)
    // every layer has gone its own distance and stopped
    for (let i = 0; i < n; i++) { const x = narrow ? e : e + (ends[i % 6] - 10) * u * 0.9, k = (i % 2 ? 9 : -9) * u, k2 = ((i + 1) % 2 ? 9 : -9) * u, a = i ? 2.5 : 0; slab(cell, [[-30, lines[i] + a - (i ? k : 0)], [x + 8 * u, lines[i] + a + (i ? k : 0)], [x - 8 * u, lines[i + 1] - 2.5 + k2], [-30, lines[i + 1] - 2.5 - k2]], ROWS[i % 6]) }
    if (narrow) { const f = frame('left', 0, yb + 12, W, y1); mass(cell, f, { ...POUR.blunt(['sky', 'teal']), cuts: [0.3, 0.64], lean: -22, slips: [48, 0, 26] }); rubble(cell, f, [[0.5, 0.88, 104, 90, ['teal', 'black', 'white'], 1]]); return }
    const f = frame('left', e + 40 * u, y0, W, y1)
    mass(cell, f, { ...POUR.fold(['sky', 'teal', 'sky']), cuts: [0.09, 0.25, 0.42, 0.6, 0.77], lean: -24, slips: [0, 92, 10, 0, 100, 24, 60] })
    rubble(cell, f, [[0.07, 0.86, 120, 170, ['teal', 'black', 'sky'], 1], [0.34, 0.8, 190, 150, ['white', 'black', 'teal', 'sky'], 1], [0.45, 0.9, 84, 74, ['rust'], -1], [0.86, 0.84, 150, 190, ['sky', 'black', 'white'], 1]])
    mass(cell, frame('left', 0, yb + 30 * u, e + 60 * u, y1), { ...POUR.blunt(['teal', 'sky']), cuts: [0.4], lean: 20, slips: [20, 0] })
  }

  function projects(cell, s) {
    const g = groups(s), { y0, y1 } = cell.box, u = unit, tones = [['teal', 'sky', 'white'], ['sky', 'teal', 'sky'], ['teal', 'white', 'sky']]
    if (narrow) return bands(cell, g, 'left', ['sky'], (f, i) => { mass(cell, f, { ...POUR.blunt(tones[i % 3]), cuts: i % 2 ? [0.5] : [0.3, 0.66], lean: i % 2 ? 24 : -22, slips: i % 2 ? [40, 0] : [0, 52, 16] }); rubble(cell, f, [[0.45, 0.86, 104 - (i % 3) * 14, 78, tones[(i + 1) % 3].slice(0, 2).concat('black'), 1]]) })
    // the slabs the words stand on have come apart at every gap, and each has gone its own way
    const e = boxOf(g).x0 - CALM - 20 * u, big = [g[0]]; for (const b of g.slice(1)) { const o = big[big.length - 1]; if (b.y0 - o.y1 > 130 * u) big.push({ ...b }); else { big[big.length - 1] = { ...o, y1: b.y1 } } }
    const ends = [0, -46, -8, -60, -20], yb = big[big.length - 1].y1 + 76 * u
    big.forEach((b, i) => { const t = i ? (big[i - 1].y1 + b.y0) / 2 : y0, q = i < big.length - 1 ? (b.y1 + big[i + 1].y0) / 2 : yb, x = e + ends[i % 5] * u, k = i ? (i % 2 ? 26 : -26) * u : 0; slab(cell, [[x + 14 * u, t + 7 + k], [W + 30, t + 3 - k], [W + 30, q - 4 - (i % 2 ? -26 : 26) * u * -1], [x - 14 * u, q - 9 + (i % 2 ? -26 : 26) * u * -1 * -1]], 'sky') })
    // and the shaft beside them is choked, once a screen, by something that went no further
    if (y1 - yb > 150) mass(cell, frame('down', e - 30 * u, yb + 34 * u, W, y1), { ...POUR.blunt(['teal', 'sky']), cuts: [0.3, 0.68], lean: 26, slips: [0, 56, 18] })
    const step = 0.86 * H, n = Math.max(2, Math.round((yb - y0) / step)); let from = y0
    for (let i = 0; i < n; i++) {
      const mid = y0 + ((i + 0.93) * (yb - y0 + 0.2 * H)) / n, th = (0.2 + 0.05 * (i % 3)) * H, tone = tones[i % 3], x1 = e - 66 * u, f = frame('left', 0, from, e - 74 * u, mid - th / 2)
      const J = [[-0.2, 0.1], [0.18, -0.08 - 0.05 * (i % 2)], [0.52, 0.12], [0.86, -0.02], [1.2, 0.08], [1.2, 0.9], [0.8, 1.06], [0.48, 0.9], [0.14, 1.08], [-0.2, 0.94]], fj = { at: (a, d) => [a * x1, mid - th / 2 + d * th], dir: 'down', down: [0, 1] }
      let P = smooth(J.map(([a, d]) => fj.at(a, d))); for (const [x, sgn] of [[-6, 0], [x1, 1]]) { const c = split(P, x, 0, 0, 1); P = (sgn ? c[0] : c[1])[0] || P }
      const jam = split(P, x1 * (0.4 + 0.2 * (i % 2)), mid, 0.35 * (i % 2 ? 1 : -1), 1), paint = strata(fj.at, tone[0], [0.62, tone[1], i], [0.26, tone[2], i + 4])
      ;[...jam[0], ...jam[1]].forEach((o, k) => { const b = cell.add(new Body(o, paint, { ink: ink() })), sg = i % 2 ? 1 : -1, l = Math.hypot(0.35, 1); b.rail = { dx: (0.35 * sg) / l, dy: 1 / l, s: 0, max: k ? 26 * u : 0, end: k ? 26 * u : 0, v: 0, to: null, free: false, set: cell.own, give: 40 * u }; slide(b, b.rail.s = 0); if (k) slide(b, 26 * u) })
      mass(cell, f, { ...POUR.blunt(tones[(i + 1) % 3]), cuts: i % 2 ? [0.52] : [0.36, 0.7], lean: i % 2 ? 22 : -26, slips: i % 2 ? [70, 0] : [0, 84, 20] })
      rubble(cell, f, [[0.8, 0.82, 170, 150, tones[(i + 2) % 3].slice(0, 1).concat('black', i % 2 ? 'white' : 'sky'), i % 4]])
      from = mid + th / 2 + 6
    }
  }

  function contact(cell, s) {
    const g = boxOf(groups(s)), { y0, y1 } = cell.box, u = unit, yb = g.y1 + (narrow ? 40 : 52 * u), e = narrow ? W + 30 : Math.min(W * 0.72, g.x1 + CALM + 24 * u)
    slab(cell, [[-30, y0], [e, y0], [e - (narrow ? 0 : 40 * u), yb - 10 * u], [-30, yb + 22 * u]], 'teal')
    // everything that was held up has come down
    const f = frame('down', 0, yb + 24 * u, W, y1), h = y1 - yb - 24 * u, k = narrow ? 0.62 : clamp(h / 300, 0.3, 1.5)
    const L = narrow ? [[0.24, 0.8, 190, 150, 4, ['sky', 'black', 'teal', 'white'], 0], [0.74, 0.84, 170, 120, -6, ['teal', 'black', 'sky'], 0], [0.5, 0.34, 210, 120, 14, ['white', 'black', 'sky', 'teal'], 0], [0.86, 0.3, 100, 90, 30, ['sky', 'black', 'white'], -1], [0.12, 0.3, 62, 56, 12, ['marigold'], -1]]
      : [[0.16, 0.66, 400, 200, -5, ['sky', 'black', 'teal', 'black', 'white'], 0], [0.47, 0.72, 330, 160, 9, ['white', 'black', 'sky', 'teal'], 0], [0.42, 0.2, 74, 66, 20, ['marigold'], -1], [0.79, 0.5, 440, 230, -12, ['teal', 'black', 'sky', 'black', 'white'], 0], [0.62, 0.1, 150, 110, 28, ['sky', 'black', 'white'], -1], [0.93, -0.35, 190, 150, 18, ['white', 'black', 'teal'], 3]]
    for (const [a, d, w, hh, r, cols, round] of L) { const [x, y] = f.at(a, d); block(cell, x, y, w * k, hh * k, r, cols, { round }) }
    // except one
    if (!narrow) mass(cell, frame('down', e + 6 * u, y0, W, y0 + 0.5 * H), { out: [[0.12, -0.3], [0.1, 0.24], [0.16, 0.5], [0.3, 0.58], [0.44, 0.52], [0.56, 0.6], [0.72, 0.8], [0.94, 0.86], [1.14, 0.7], [1.2, -0.3]], core: [[0.3, -0.6], [0.3, -0.2], [0.32, 0], [0.36, 0.06], [0.46, 0], [0.6, 0], [0.74, 0.14], [0.9, 0.2], [1.02, 0.1], [1.04, -0.6]], base: 'sky', bands: [[0.24, 'black'], [0.3, 'teal', 0.05]], cuts: [0.5], lean: -24, slips: [0, 60] })
  }

  /** Narrow: words right across the page, and stone in the bands between them. */
  function bands(cell, g, dir, [ground], fill) {
    const { y0, y1 } = cell.box, pad = 34, room = 84; let from = null, n = 0; const u = unit
    const places = []; let top = g[0].y0 - y0 > 170 ? null : y0
    if (top === null) { top = g[0].y0 - pad; places.push([y0, top - 8]) }
    for (let i = 0; i < g.length; i++) {
      const next = g[i + 1], end = g[i].y1 + pad, gapTo = next ? next.y0 - pad : y1
      if (next && gapTo - end < room) continue
      const k = (places.length % 2 ? 8 : -8); from = top
      slab(cell, [[-30, from + (from === y0 ? 0 : k)], [W + 30, from - (from === y0 ? 0 : k)], [W + 30, (gapTo - end < room ? y1 : end) + k], [-30, (gapTo - end < room ? y1 : end) - k]], ground)
      if (gapTo - end >= room) places.push([end + 10, gapTo - (next ? 10 : 0)])
      top = gapTo
    }
    for (const [a, b] of places) fill(frame(dir, 0, a, W, b), n++)
  }
  function rubble(cell, f, list) { const k = narrow ? 0.95 : unit; for (const [a, d, w, h, cols, round] of list) { const [x, y] = f.at(a, d); const n = seed++; for (const q of [1, 0.84, 0.7, 0.58]) if (fit(cell, f, block(cell, x, y, w * k * q, h * k * q, (rng(n * 13)() - 0.5) * 16, cols, { round, n }))) break } }
  /** A block has to have room where it is put: it is moved about until it does, or left out. */
  function fit(cell, f, b) {
    const x = b.x, y = b.y, B = cell.box, lost = () => { let d = Math.max(B.x0 - b.x0, b.x1 - B.x1, B.y0 - b.y0, b.y1 - B.y1); for (const o of cell.bodies) if (o !== b) d = Math.max(d, overlap(b, o)); return d }
    for (let i = 0; i < 130; i++) { const a = i * 2.4, r = 14 * Math.sqrt(i) * unit; b.x = x + Math.cos(a) * r; b.y = y + Math.sin(a) * r; b.place(); if (lost() < 1.2) return b }
    cell.bodies.splice(cell.bodies.indexOf(b), 1); return null
  }

  const MAKE = { home, about, expertise, skills, projects, contact }
  function layout(L) {
    const key = JSON.stringify([L.w, L.h, L.sections.map((s) => [Math.round(s.top), Math.round(s.height), s.solids.map((b) => [b.x, b.y, b.w, b.h].map(Math.round))])]), cw = Math.round(L.w * (dpr = Math.min(window.devicePixelRatio || 1, 2))), ch = Math.round(L.h * dpr)
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
    const nav = document.querySelector('nav'); menuEnd = document.querySelector('nav li:last-child a')?.getBoundingClientRect().right ?? L.w; navDoc = nav ? parseFloat(getComputedStyle(nav).marginTop) || 0 : 0
    if (key === last) return; last = key
    W = L.w; H = L.h; docH = L.docH; narrow = W < 820; unit = clamp(Math.min(W / 1280, H / 760), 0.62, 1.7)
    sections = L.sections; seed = 1; cracks = []; timers = []; held = hot = null
    cells = sections.map((s, i) => { const y1 = i + 1 < sections.length ? sections[i + 1].top : Math.max(docH, s.top + s.height), c = new Cell({ x0: 0, y0: s.top, x1: W, y1 }); c.id = s.id; c.own = DOWN[s.id]; c.onhit = (k) => hit(c, k); try { MAKE[s.id]?.(c, s) } catch (e) { console.warn('Composition of', s.id, e) } c.ready = false; return c })
    angle = downAt(S); show(true)
  }

  // ---- down ----------------------------------------------------------------------------------------------

  /** Which way down is for this scroll. It has turned by the time a section fills the screen. */
  function downAt(y) {
    const c = cells, n = c.length; if (!n) return 0
    let d = c[0].own
    for (let i = 1; i < n; i++) {
      const t = clamp(((y - (c[i].box.y0 - H)) / H - 0.12) / 0.6, 0, 1), from = c[i - 1].id === 'projects' ? LAST : c[i - 1].own
      if (c[i - 1].id === 'projects') { const a = c[i - 1].box, p = clamp((y - a.y0) / Math.max(1, a.y1 - a.y0 - H), 0, 1); d = mix(d, LAST, p) }
      if (t > 0) d = mix(c[i - 1].id === 'projects' ? d : from, c[i].own, t)
    }
    return d
  }
  /** Loose pieces keep within reach of their own section's down, so that nothing falls the length of a page. */
  function pullOf(c) { const own = c.id === 'projects' ? clamp(angle, DOWN.projects, LAST) : c.own; let d = ((angle - own + 540) % 360) - 180; if (d < -180) d += 360; return own + (reduced ? 0 : clamp(d, -48, 48)) }
  function aim(c, wake) { const a = pullOf(c); if (Math.abs(a - (c.aim ?? 1e9)) > 0.6) { c.aim = a; c.gx = Math.sin(a * RAD); c.gy = Math.cos(a * RAD); if (wake) c.wake() } }

  function slide(b, s) { const r = b.rail, d = s - r.s; r.s = s; b.x += r.dx * d; b.y += r.dy * d; b.place() }
  const diff = (a, b) => { const d = (((a - b) % 360) + 540) % 360 - 180; return Math.abs(d) * RAD }

  /** One piece on its fault. */
  function rail(c, b, dt) {
    const r = b.rail, gx = Math.sin(angle * RAD), gy = Math.cos(angle * RAD)
    if (r.wait > 0) { r.wait -= dt; return true }
    if (r.to === null && !r.free) { if (!r.words && diff(angle, r.set) > GRIP) { r.free = true } else return false }
    let s = r.s
    if (r.to !== null) { const rest = r.to - s, v = Math.min(r.fast || 420, Math.sqrt(2 * NOTCH * Math.abs(rest)) + 24); r.v = Math.sign(rest) * v; if (Math.abs(rest) <= v * dt) { s = r.to; r.to = null; r.free = false; r.set = angle } else s += r.v * dt }
    else {
      const drive = r.dx * gx + r.dy * gy
      if (Math.abs(r.v) < 2 && Math.abs(drive) < RUB) { r.v = 0; r.free = false; r.set = angle; return true }
      r.v = clamp(r.v + (drive - Math.sign(r.v || drive) * RUB) * G * 0.5 * dt, -560, 560); s += r.v * dt
      if (s <= 0 || s >= r.end) { const v = Math.abs(r.v); s = clamp(s, 0, r.end); r.v = 0; r.free = false; r.set = angle; if (v > 120) jolt(b.x, b.y, r.dx, r.dy, v / 560, b) }
    }
    const was = r.s; slide(b, s); if (r.s !== was) c.stir(b)
    // into something that won't move: it stops there
    if (r.words) return true
    for (const o of c.bodies) if (o !== b && o.kind !== 'loose' && (o.kind === 'slab' || !o.rail || o.rail.dx !== r.dx || o.rail.s !== r.s)) { const k = overlap(b, o); if (k > 5.5 && k > (b.deep ?? 0) + 0.6) { slide(b, was); if (r.v > 0) r.end = was; r.to = null; r.v = 0; r.free = false; r.set = angle; break } }
    for (const o of c.bodies) if (o.kind === 'loose' && overlap(b, o) > 9) { slide(b, was); r.to = null; r.v = 0; r.free = false; r.set = angle; break }
    b.vx = r.dx * r.v; b.vy = r.dy * r.v
    if (r.to === null && !r.free) b.vx = b.vy = 0
    return true
  }
  /** Moves a piece by a notch along its fault. */
  function notch(b, d, { fast = 420, wait = 0, free = false } = {}) {
    const r = b.rail; if (!r || r.to !== null) return false
    if (!free) { if (r.give <= 0) return false; d = Math.sign(d) * Math.min(Math.abs(d), Math.max(3, r.give)); r.give -= Math.abs(d) }
    const to = clamp(r.s + d, Math.min(0, r.s), r.end + Math.max(0, d)); if (Math.abs(to - r.s) < 0.5) return false
    r.end = Math.max(r.end, to); r.to = to; r.fast = fast; r.wait = wait; b.deep = 0; if (cellOf(b)) for (const o of cellOf(b).bodies) if (o !== b && o.kind !== 'loose') b.deep = Math.max(b.deep, overlap(b, o)); return true
  }
  const cellOf = (b) => cells.find((c) => c.bodies.includes(b))
  const near = (c) => c.box.y1 > S - H * 0.15 && c.box.y0 < S + H * 1.1

  /** A blow: the screen jumps, and pieces that were only just holding give a little. */
  function jolt(x, y, nx, ny, force, by) {
    const k = clamp(force, 0, 1); if (y > S - 60 && y < S + H + 60 && k > 0.3) { if (shake.a < k) { shake.a = k; shake.x = nx * 5 * k; shake.y = ny * 5 * k } }
    const c = cells.find((q) => y >= q.box.y0 && y < q.box.y1); if (!c || k < 0.35 || reduced) return
    let n = 0
    for (const b of c.bodies.slice().sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))) { if (b === by || !b.rail || b.rail.to !== null || b.rail.words) continue; const d = Math.hypot(b.x - x, b.y - y); if (d > 520 * unit || n > 2) break; if (notch(b, (3 + 5 * k) * unit, { wait: d / 2600, fast: 260 })) n++ }
  }
  function hit(c, k) { const m = Math.min(k.a.m, 6), f = (k.hit / 1500) * (0.35 + m / 5); if (now - (k.a.struck || -9) > 0.12) { k.a.struck = now; jolt(k.x, k.y, k.nx, k.ny, f, k.b) } }

  // ---- breaking ---------------------------------------------------------------------------------------------

  /** A straight fault through (x, y): it runs, then the halves part. */
  function crack(c, b, x, y, dir, then) { const L = Math.hypot(dir[0], dir[1]); cracks.push({ c, b, x, y, dx: dir[0] / L, dy: dir[1] / L, t: 0, then }) }
  function part(k) {
    const { c, b } = k; if (!c.bodies.includes(b)) return null
    const [x, y] = b.local(k.x, k.y), dx = k.dx * b.co + k.dy * b.si, dy = -k.dx * b.si + k.dy * b.co, s = split(b.P, x, y, dx, dy), least = 900 * unit
    const keep = (l) => l.filter((o) => Math.abs(area(o)) > least); if (!keep(s[0]).length || !keep(s[1]).length) return null
    const mk = (o) => { const n = new Body(o, b.paint, { kind: b.kind, ink: b.ink, from: b }); if (b.rail) n.rail = { ...b.rail }; c.add(n); return n }
    c.bodies.splice(c.bodies.indexOf(b), 1); const out = [keep(s[0]).map(mk), keep(s[1]).map(mk)]; for (const n of out.flat()) c.stir(n); count++
    if (held?.b === b) { const n = out.flat().find((q) => q.has(ptr?.x ?? held.x, (ptr?.y ?? held.y - S) + S)) || null; if (n) { held.b = n; held.s = n.rail?.s || 0; const u = held.x - n.x, v = held.y - n.y; held.rx = u * n.co + v * n.si; held.ry = -u * n.si + v * n.co } else held = null }
    return out
  }
  const gdir = (c) => { const a = pullOf(c) * RAD; return [Math.sin(a), Math.cos(a)] }
  /** Press: stone fails some thirty degrees off the way it is loaded, and the lower half goes. */
  function shear(c, b, x, y) {
    if (c.bodies.length > 46) return jolt(x, y, 0, 1, 0.5, null)
    const g = gdir(c), pick = [24, -24, 34, -34].map((d) => { const v = turn(g, d), [lx, ly] = b.local(x, y), s = split(b.P, lx, ly, v[0] * b.co + v[1] * b.si, -v[0] * b.si + v[1] * b.co, 0), A = s.map((l) => l.reduce((m, o) => m + Math.abs(area(o)), 0)); return { v, k: Math.min(...A) / (A[0] + A[1] || 1) - (b.rail && Math.abs(v[0] * b.rail.dx + v[1] * b.rail.dy) > 0.98 ? 0 : 0.12) } }).sort((p, q) => q.k - p.k)[0]
    crack(c, b, x, y, pick.v, (sides) => {
      if (!sides) return
      const low = (l) => l.reduce((m, n) => m + (n.x * g[0] + n.y * g[1]) * n.area, 0) / l.reduce((m, n) => m + n.area, 0), [a, z] = low(sides[0]) > low(sides[1]) ? [sides[1], sides[0]] : sides, d = (22 + 16 * rng(count)()) * unit
      for (const n of z) if (n.kind === 'loose') { n.asleep = false; n.vx += pick.v[0] * 260; n.vy += pick.v[1] * 260 } else { const was = n.rail; n.rail = { dx: pick.v[0], dy: pick.v[1], s: 0, max: d, end: d, v: 0, to: null, free: false, set: angle, give: was?.give ?? 40 }; notch(n, d, { free: true, fast: 520 }) }
      for (const n of a) if (n.kind !== 'loose' && n.rail) notch(n, -8 * unit, { free: true })
      jolt(x, y, pick.v[0], pick.v[1], 0.5, z[0])
    })
  }
  /** Hold: it breaks right across, and what is below the break has nothing left to hang on. */
  function breakOff(c, b, x, y) {
    const g = gdir(c), up = 52 * unit, v = turn(g, 90 + (rng(count + 3)() - 0.5) * 34), let_ = (n) => { const o = Object.assign(new Body(cutToGlass(c, n), n.paint, { kind: 'loose', ink: n.ink, from: n }), {}); c.bodies[c.bodies.indexOf(n)] = o; o.asleep = false; o.vx = g[0] * 40; o.vy = g[1] * 40; if (n === c.prop) dropName(c); c.stir(o); return o }
    // a block that gets nowhere takes with it whatever it came down on
    const carry = (o, depth = 0) => { const x0 = o.x, y0 = o.y; setTimer(0.3, () => { if (depth > 2 || !c.bodies.includes(o) || Math.hypot(o.x - x0, o.y - y0) > 34 * unit) return; const X = o.x, Y = o.y; o.x += g[0] * 12; o.y += g[1] * 12; o.place(); const under = c.bodies.filter((q) => q !== o && q.kind === 'set' && overlap(o, q) > 5); o.x = X; o.y = Y; o.place(); under.sort((p, q) => p.area - q.area); if (under[0]) { jolt(X, Y, g[0], g[1], 0.5, null); carry(let_(under[0]), depth + 1); o.asleep = false } }) }
    if (b.kind === 'loose') return
    if (b.area < 9000 * unit * unit) { carry(let_(b)); return }
    crack(c, b, x - g[0] * up, y - g[1] * up, v, (sides) => {
      if (!sides) { if (c.bodies.includes(b)) carry(let_(b)); return }
      const all = sides.flat(), under = all.filter((n) => n.has(x, y)); for (const n of under.length ? under : [all.sort((p, q) => q.x * g[0] + q.y * g[1] - p.x * g[0] - p.y * g[1])[0]]) carry(let_(n))
      jolt(x, y, g[0], g[1], 0.45, null)
    })
  }
  /** What was off the screen all along stays there. */
  function cutToGlass(c, n) {
    if (n.ang) return n.P
    const q = c.box, ox = n.x - n.c[0], oy = n.y - n.c[1]; let P = n.P
    for (const [x, y, dx, dy, side] of [[q.x0 + 1, 0, 0, 1, 1], [q.x1 - 1, 0, 0, 1, 0], [0, q.y0 + 1, 1, 0, 0], [0, q.y1 - 1, 1, 0, 1]]) { const l = split(P, x - ox, y - oy, dx, dy, 0)[side].sort((a, b) => Math.abs(area(b)) - Math.abs(area(a))); if (l[0]) P = l[0] }
    return P
  }
  function dropName(c) { if (!c.name) return; c.name.rail.give = 99; notch(c.name, (narrow ? 14 : 24) * unit, { wait: 0.12, fast: 700 }); setTimer(0.2, () => jolt(c.name.x, c.name.y, 0, 1, 0.9, c.name)) }
  function setTimer(t, f) { timers.push({ t, f }) }

  // ---- the visitor ---------------------------------------------------------------------------------------------

  function pick(x, y) { for (const c of cells) if (y >= c.box.y0 - 40 && y < c.box.y1 + 40) for (let i = c.bodies.length - 1; i >= 0; i--) { const b = c.bodies[i]; if (b.has(x, y)) return { c, b } } return null }
  function hand(dt, p) {
    const x = p.x, y = p.y + S, h = p.on || p.down ? pick(x, y) : null, speed = Math.hypot(p.vx, p.vy)
    if (hot && (!h || hot.b !== h.b)) hot = null
    if (h && !hot) hot = { ...h, rub: 0, lean: 0 }
    ptr = p
    if (held) {
      const b = held.b
      if (!held.c.bodies.includes(b)) held = null
      else if (b.kind === 'loose') { const px = b.x + held.rx * b.co - held.ry * b.si, py = b.y + held.rx * b.si + held.ry * b.co, dx = x - px, dy = y - py, d = Math.hypot(dx, dy) || 1, v = Math.min(d * 13, 1100); held.far = Math.max(held.far, Math.hypot(x - held.x, y - held.y)); if (held.far > 6) { if (b.asleep) { b.asleep = false; held.c.stir(b) } b.rest = 0; held.c.pull = { b, rx: held.rx, ry: held.ry, vx: (dx / d) * v, vy: (dy / d) * v, jx: 0, jy: 0 }; if (d > 44 && now - (held.shoved || 0) > 0.16) { held.shoved = now; shove(held.c, b, dx / d, dy / d) } } else held.c.pull = null }
      else {
        // still in the mass: it can be dragged along its fault, by jerks
        const r = b.rail, want = r ? held.s + (x - held.x) * r.dx + (y - held.y) * r.dy : 0; held.far = Math.max(held.far, Math.hypot(x - held.x, y - held.y))
        if (r && !r.words && r.to === null && held.far > 10 && Math.abs(want - r.s) > 15 * unit) { r.end = Math.max(r.end, Math.min(r.max + 70 * unit, want)); notch(b, clamp(want, 0, r.end) - r.s, { free: true, fast: 380 }) }
        if (p.held > 0.55 && held.far < 12 && !held.broke) { held.broke = true; if (b.kind === 'set') breakOff(held.c, b, x, y); held = null }
      }
      return
    }
    if (!hot || p.down) return
    const b = hot.b, r = b.rail
    if (speed > 1500 && now - (b.hitAt || -9) > 0.35) { // struck in passing
      b.hitAt = now; if (b.kind === 'loose') { hot.c.stir(b); b.asleep = false; const k = Math.min(1, speed / 4000) * 360; b.vx += (p.vx / speed) * k; b.vy += (p.vy / speed) * k; b.w += (((x - b.x) * p.vy - (y - b.y) * p.vx) / speed / b.R) * 1.2 } else if (r && !r.words) notch(b, Math.sign(p.vx * r.dx + p.vy * r.dy || 1) * Math.min(26, speed / 160) * unit, { free: true, fast: 700 })
    } else if (speed > 20 && r && !r.words) { // a slow hand drags at it until it slips
      hot.rub += (p.vx * r.dx + p.vy * r.dy) * dt; if (Math.abs(hot.rub) > 70) { notch(b, Math.sign(hot.rub) * 6 * unit, { free: r.s < r.end + 1 && hot.rub < 0, fast: 200 }); hot.rub = 0 }
    } else if (p.still > 0.8 && r) { // leaning
      hot.lean += dt; if (hot.lean > 0.85) { hot.lean = 0; if (notch(b, 9 * unit, { fast: 300 })) setTimer(0.05, () => jolt(x, y, r.dx, r.dy, 0.36, b)) }
    }
  }
  /** A block pulled hard against the mass moves what is in its way, by a notch at a time. */
  function shove(c, b, ux, uy) {
    const X = b.x, Y = b.y; b.x += ux * 9; b.y += uy * 9; b.place(); const hit_ = c.bodies.filter((o) => o.kind === 'set' && o.rail && overlap(b, o) > 3); b.x = X; b.y = Y; b.place()
    for (const o of hit_) { const k = o.rail.dx * ux + o.rail.dy * uy; if (Math.abs(k) > 0.25) { if (k > 0) o.rail.end = Math.max(o.rail.end, Math.min(o.rail.max + 90 * unit, o.rail.s + 12 * unit)); notch(o, Math.sign(k) * 12 * unit, { free: true, fast: 420 }) } }
  }
  const leaning = () => hot && hot.b.rail && hot.b.rail.give > 0 && ptr?.on && ptr.still < 6

  function grab(x, y) { if (reduced) return false; const h = pick(x, y + S); if (!h || h.b.kind === 'slab') return false; const b = h.b; held = { ...h, x, y: y + S, far: 0, s: b.rail?.s || 0, t: now }; const dx = x - b.x, dy = y + S - b.y; held.rx = dx * b.co + dy * b.si; held.ry = -dx * b.si + dy * b.co; return true }

  function event(name, d = {}) {
    if (name === 'press' && !reduced) { const h = pick(d.x, d.y + S); if (h?.b.kind === 'set' && !cracks.some((k) => k.b === h.b)) { if (h.b === h.c.prop) jolt(d.x, d.y + S, 0, 1, 0.4, null); else shear(h.c, h.b, d.x, d.y + S) } else if (h?.b.kind === 'slab') jolt(d.x, d.y + S, ...gdir(h.c), 0.5, null) }
    if (name === 'release') { if (held) { const b = held.b, c = held.c; c.pull = null; if (b.kind === 'loose' && held.far < 6 && now - held.t < 0.4 && b.area > 6500 * unit * unit) shear(c, b, d.x, d.y + S); else if (b.kind === 'loose') { b.asleep = false; b.rest = 0; b.vx = clamp(b.vx, -700, 700); b.vy = clamp(b.vy, -700, 700) } held = null } }
    if (name === 'arrive') { S = d.scroll ?? S; angle = downAt(S); if (d.still) show(true); creaks = 3; creakAt = now + 2.6 }
    if (name === 'blow') jolt(d.x, d.y + S, d.nx, d.ny, d.force, null)
    // the page has moved on, under cover: this section has not finished falling yet
    if (name === 'cover') { S = d.scroll; angle = downAt(S); show(false); const c = cells.find((q) => q.id === d.id); if (c && !reduced) for (const b of c.bodies) if (b.rail && !b.rail.words && b.rail.s > 4) { const s = b.rail.s; slide(b, 0); b.rail.to = s; b.rail.fast = 640; b.rail.wait = d.wait + ((b.id * 7) % 5) * 0.045; b.deep = 99 } creaks = 3; creakAt = now + 3.4 }
  }

  /** Puts everything near the view where it would have come to rest. */
  function show(all) {
    const n = cells.length; timers = []; cracks = []; if (!n) return
    for (const c of cells) {
      if (!near(c)) { c.ready = c.ready && false; continue }
      c.aim = null; aim(c, true); const hits = c.onhit; c.onhit = null
      if (all || !c.ready) for (let i = 0; i < 500 && c.busy; i++) c.step(1 / 120)
      for (const b of c.bodies) { if (b.kind === 'loose') { b.asleep = true; b.vx = b.vy = b.w = 0 } else if (b.rail) { const r = b.rail; r.to = null; r.free = false; r.v = 0; r.wait = 0; r.set = angle; b.vx = b.vy = 0; if (!r.words && r.s !== r.end) slide(b, r.end) } }
      c.onhit = hits; c.ready = true
    }
  }

  // ---- running ------------------------------------------------------------------------------------------------------

  let live = true
  function step(dt, input) {
    const t0 = performance.now(); steps++
    now += dt; S = input.scroll; if (reduced) { live = false; angle = downAt(S); return }
    angle = downAt(S); let busy = false
    for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) timers.splice(i, 1)[0].f()
    hand(dt, input.pointer)
    for (let i = cracks.length - 1; i >= 0; i--) { const k = cracks[i]; k.t += dt; if (k.t > 0.055) { cracks.splice(i, 1); k.then(part(k)) } }
    for (const c of cells) {
      if (!near(c)) { c.ready = false; continue }
      aim(c, true)
      for (const b of c.bodies.slice()) if (b.rail && rail(c, b, dt)) busy = true
      if (c.step(dt)) busy = true
    }
    if (shake.a > 0) { const k = Math.max(0, shake.a - dt / 0.085); shake.x *= k / shake.a; shake.y *= k / shake.a; shake.a = k; busy = true }
    if (creaks > 0 && now > creakAt && !busy && input.t === null) { creaks--; creakAt = now + 2.4 + creaks; const c = cells.find((q) => S + H / 2 >= q.box.y0 && S + H / 2 < q.box.y1), l = c ? c.bodies.filter((b) => b.rail && !b.rail.words && b.y1 > S && b.y0 < S + H) : []; if (l.length) notch(l[(steps * 7) % l.length], 3.5 * unit, { fast: 120 }) }
    live = busy || cracks.length > 0 || timers.length > 0 || !!held || creaks > 0 || !!leaning()
    stepCost += performance.now() - t0
  }

  function draw(input) {
    const t0 = performance.now(); S = input.scroll
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = C.black; ctx.fillRect(0, 0, W, H); ctx.translate(shake.x, shake.y)
    for (const c of cells) { if (c.box.y1 < S - 20 || c.box.y0 > S + H + 20) continue; for (const kind of ['set', 'loose', 'slab']) for (const b of c.bodies) if (b.kind === kind && b.y1 > S - 8 && b.y0 < S + H + 8) b.draw(ctx, S) }
    for (const k of cracks) { const L = 7000 * k.t * unit, [ax, ay] = reach(k, -1, L), [bx, by] = reach(k, 1, L); ctx.strokeStyle = C.black; ctx.lineWidth = 5 * unit; ctx.beginPath(); ctx.moveTo(ax, ay - S); ctx.lineTo(bx, by - S); ctx.stroke() }
    const d = performance.now() - t0; msDraw = drawn === null ? d : mix(msDraw, d, 0.05); if (steps) msStep = drawn === null ? stepCost : mix(msStep, stepCost, 0.05); drawn = 1; stepCost = 0; steps = 0; ms = msStep + msDraw
  }
  function reach(k, s, L) { let d = 0; while (d < L && k.b.has(k.x + k.dx * s * (d + 12), k.y + k.dy * s * (d + 12))) d += 12; return [k.x + k.dx * s * d, k.y + k.dy * s * d] }

  function state() { let n = 0, loose = 0, all = 0; for (const c of cells) for (const b of c.bodies) { all++; if (b.kind === 'loose') loose++; if (!Number.isFinite(b.x + b.y + b.ang + b.vx + b.vy + b.w)) n++ } return { bad: bad + n, awake: live, ms: +ms.toFixed(2), step: +msStep.toFixed(2), draw: +msDraw.toFixed(2), bodies: all, loose, breaks: count, down: Math.round(angle) } }

  /** The slab under the menu: cut straight, and it comes down when the menu does. */
  function ground(g, w, h, scroll) {
    g.clearRect(0, 0, w, h); const y = Math.max(0, navDoc - scroll); if (y > h + 8) return
    const u = Math.max(unit, 0.8), tip = narrow || menuEnd > w - 120 ? w + 60 : menuEnd + 44 * u, b = h - 15 - y, P = handcut([[-40, -40 - y], [tip + 26 * u, -40 - y], [tip - 6 * u, b - 3 * u], [-40, b + 3 * u]], 7, 1.5)
    g.fillStyle = C.black; g.fill(path(P)); g.fillStyle = C.white; g.fill(path(handcut([[-60, -60 - y], [tip + 20 * u, -60 - y], [tip - 11 * u, b - 8.5 * u], [-60, b - 2.5 * u]], 21, 1.4)))
  }

  return { layout, step, draw, event, grab, state, ground, get cells() { return cells }, get shake() { return shake }, get sink() { return cells[0]?.name?.rail.s || 0 }, down: (id) => { const a = (id === 'projects' ? 315 : DOWN[id] || 0) * RAD; return [Math.sin(a), Math.cos(a)] } }
}
