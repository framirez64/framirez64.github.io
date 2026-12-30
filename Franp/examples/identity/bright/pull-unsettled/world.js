// The world of "Pull, unsettled": one black body, too large to be seen whole, and the ground it drags towards itself.
//
// - The body is one rigid cut shape. It stands in the screen, not in the page. Each section gives it a place it may come up to, just short of the ground the words stand on.
//   It gets there in drags, like stone over stone: a load builds up, breaks its grip, spends itself, and the body stops dead. The load only builds while you are not looking at it.
// - The ground is laid in flat rigid plates, cut as wedges that are narrow near you and broad where the body is: what is far away is larger. Every plate is held by dry friction and
//   pulled by the body. It lies still until the pull beats its grip, slides, turns, and stops dead, so they go one after another. Under them there is only black.
// - What lies furthest off lies in front. The body covers the ground; one beam lies under it and over a second beam, and that second beam lies over the body.
// - The words' own ground is a plate as well. It only comes loose when the body passes in front of you (passage.js).
// Nothing here is held by a visible spring and nothing changes its shape: every outline is cut once, in the piece's own coordinates, and carried.

const TAU = Math.PI * 2, SKY = '#329bc3', TEAL = '#13949e', INK = '#101415', WHITE = '#e4e6de', GOLD = '#f8b51e', RUST = '#bc411f'
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t
const wrap = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a }
const seeded = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const rad = d => d * Math.PI / 180

// ---- polygons, all of them clockwise on the screen -----------------------------------------------------------------------------------------
const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1] } return s / 2 }
const cw = P => area(P) < 0 ? P.slice().reverse() : P
const middle = P => { let x = 0, y = 0, s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], k = a[0] * b[1] - b[0] * a[1]; s += k; x += (a[0] + b[0]) * k; y += (a[1] + b[1]) * k } return [x / (3 * s), y / (3 * s)] }
const has = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) r = !r } return r }
const half = (P, px, py, nx, ny) => { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], u = (a[0] - px) * nx + (a[1] - py) * ny, v = (b[0] - px) * nx + (b[1] - py) * ny; if (u >= 0) out.push(a); if ((u >= 0) !== (v >= 0)) { const t = u / (u - v); out.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]) } } return out }   // what is left on one side of a line
const cross = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0 }
const meet = (P, Q) => has(P, ...Q[0]) || has(Q, ...P[0]) || P.some((a, i) => Q.some((c, j) => cross(a, P[(i + 1) % P.length], c, Q[(j + 1) % Q.length])))
/** Moves every corner outwards by w (inwards if negative). `by` varies it from corner to corner. */
function grow(P, w, by = () => 1) { const n = P.length; return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, m = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1, ux = (p[1] - a[1]) / l, uy = -(p[0] - a[0]) / l, vx = (b[1] - p[1]) / m, vy = -(b[0] - p[0]) / m, k = w * by(i) / Math.max(.45, (1 + ux * vx + uy * vy) / 1); return [p[0] + (ux + vx) * k, p[1] + (uy + vy) * k] }) }
/** The hand: straight cuts that are never quite straight. Corners stay where they are. */
function hand(P, rnd, rough = 2.4, every = 74) { const out = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / every)); out.push(a); for (let k = 1; k < n; k++) { const t = (k + (rnd() - .5) * .5) / n, o = (rnd() - .5) * 2 * Math.min(rough, l * .02); out.push([mix(a[0], b[0], t) + (b[1] - a[1]) / l * o, mix(a[1], b[1], t) - (b[0] - a[0]) / l * o]) } }); return out }
const path = P => { const p = new Path2D(); P.forEach((a, i) => i ? p.lineTo(a[0], a[1]) : p.moveTo(a[0], a[1])); p.closePath(); return p }

// ---- the body, about 1 from its middle ------------------------------------------------------------------------------------------------------
const BODY = [[0, 1.06], [50, 1.12], [103, 1.0], [150, 1.12], [204, 1.04], [258, 1.13], [312, 1.03]].map(([d, r]) => [Math.cos(rad(d)) * r, Math.sin(rad(d)) * r])
const INNER = Math.min(...BODY.map((a, i) => { const b = BODY[(i + 1) % BODY.length]; return Math.abs(a[0] * b[1] - a[1] * b[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]) }))

// ---- the six rooms --------------------------------------------------------------------------------------------------------------------------
// at: where the body's edge may come up to, in screens. `edge` says which of its edges, `to` which way that edge runs (degrees, 0 right, 90 down; the body lies to its right hand),
// `along` which part of the edge is at that place. It stops sooner if the words' ground is in its way.
// lost: how much of the ground has already gone. beams: [along the edge, into the body, length, width, angle to the edge], the first lies under the body, the second over it.
const ROOMS = {
  home: { words: TEAL, ground: [SKY, WHITE, SKY, SKY], lost: 0,
    wide: { at: [.5, .255], edge: 1, to: 166, along: .45 }, tall: { at: [.5, .25], edge: 1, to: 158, along: .5 } },
  about: { words: SKY, ground: [TEAL, SKY, TEAL, TEAL], lost: 0,
    wide: { at: [.685, .5], edge: 3, to: -106, along: .5 }, tall: { at: [.5, .27], edge: 3, to: 197, along: .5 } },
  expertise: { words: TEAL, ground: [SKY, TEAL, SKY], lost: 0,
    wide: { at: [.42, .42], edge: 5, to: 107, along: .04 }, tall: { at: [.6, .30], edge: 5, to: 163, along: .3 } },
  skills: { words: SKY, ground: [TEAL, SKY, TEAL], lost: .06,
    wide: { at: [.605, .5], edge: 0, to: -76, along: .45 }, tall: { at: [.42, .32], edge: 0, to: 196, along: .5 } },
  projects: { words: WHITE, ground: [SKY, TEAL, SKY], lost: .35,
    wide: { at: [.355, .5], edge: 4, to: 82, along: .55 }, tall: { at: [.6, .34], edge: 4, to: 168, along: .5 } },
  contact: { words: TEAL, ground: [SKY, TEAL], lost: 1.1,
    wide: { at: [.49, .5], edge: 2, to: -94, along: .5 }, tall: { at: [.5, .385], edge: 2, to: 184, along: .5 } },
}

export function createWorld(canvas, { reduced = false } = {}) {
  const g = canvas.getContext('2d', { alpha: false })
  let W = 1280, H = 800, view = 800, dpr = 1, S = 1000, tall = false, ready = false, last = null
  let clock = 0, idle = 0, bad = 0, ms = 0, spent = 0, awake = true
  let rooms = [], R = 900, shape = BODY, bodyPath = null, bodyClip = null
  const body = { x: 0, y: 0, a: 0, vx: 0, vy: 0, load: 0, v: 0, held: null }, jolt = { x: 0, y: 0, t: 1 }
  const ptr = { x: 0, y: 0, on: false, fresh: false }
  const door = { open: 0, left: false }
  let ride = null, hold = null, looked = false, moving = 0

  // ---- laying the ground ----------------------------------------------------------------------------------------------------------------------
  const pin = (P, fill, seed, { ink = 5, layer = 0, grip = 1, reach = 1, rough = 2.4 } = {}) => {     // one plate, cut once, in its own coordinates
    const rnd = seeded(seed), Q = cw(P), c = middle(Q), L = Q.map(p => [p[0] - c[0], p[1] - c[1]]), E = hand(L, rnd, rough), far = Math.max(...L.map(p => Math.hypot(...p)))
    let ax = 0, best = 0; for (let i = 0; i < L.length; i++) { const b = L[(i + 1) % L.length], l = Math.hypot(b[0] - L[i][0], b[1] - L[i][1]); if (l > best) { best = l; ax = Math.atan2(b[1] - L[i][1], b[0] - L[i][0]) } }
    return { rx: c[0], ry: c[1], L, far, fill, layer, axis: ax, reach, grip: grip * mix(.55, 1.6, rnd()), skew: rnd() - .5, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, slip: false, free: false, late: 0, sx: 0, sy: 0, sa: 0, ux: 0, uy: 0, ua: 0, face: path(E), line: path(grow(E, ink, i => .5 + .9 * seeded(seed * 31 + (i >> 1))())) }
  }
  function fan(x0, y0, x1, y1, dir, seed, cols, lost, n) {      // wedges, narrow on the near side and broad on the far
    const rnd = seeded(seed), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, D = Math.hypot(x1 - x0, y1 - y0), rect = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], side = (rnd() - .5) * .3 * D, ax = cx - dir[0] * D * .66 - dir[1] * side, ay = cy - dir[1] * D * .66 + dir[0] * side
    const mid = Math.atan2(dir[1], dir[0]), t = rect.map(p => wrap(Math.atan2(p[1] - ay, p[0] - ax) - mid)), lo = Math.min(...t), hi = Math.max(...t), cut = Array.from({ length: n }, () => .55 + rnd() * .95), sum = cut.reduce((a, b) => a + b), out = []
    let from = lo, was = -1; cut.forEach((c, i) => {
      const to = from + (hi - lo) * c / sum, a = mid + from, b = mid + to; let P = half(rect, ax, ay, -Math.sin(a), Math.cos(a)); P = half(P, ax, ay, Math.sin(b), -Math.cos(b)); from = to; if (P.length < 3) return
      const pick = () => { let k = Math.floor(rnd() * cols.length); if (cols[k] === cols[was]) k = (k + 1) % cols.length; if (cols[k] === cols[was]) k = (k + 1) % cols.length; was = k; return cols[k] }
      const m = (a + b) / 2 + (rnd() - .5) * .5, r = D * mix(.62, .95, rnd()), px = ax + Math.cos((a + b) / 2) * r, py = ay + Math.sin((a + b) / 2) * r, parts = rnd() < .38 ? [half(P, px, py, -Math.cos(m), -Math.sin(m)), half(P, px, py, Math.cos(m), Math.sin(m))] : [P]
      for (const q of parts) { const fill = pick(), gone = rnd() < lost; if (gone || q.length < 3 || Math.abs(area(q)) < D * D * .004) continue; const s = grow(cw(q), -4.5); if (area(s) > 0) out.push(pin(s, fill, seed * 13 + out.length * 7 + i)) }
    })
    return out
  }
  function layout(o) {
    W = o.w; H = o.h; view = o.view || H; dpr = o.dpr || 1; S = Math.sqrt(W * H); tall = W < 760; R = Math.hypot(W, H) / 2 * 1.1 / INNER; shape = BODY.map(([x, y]) => [x * R, y * R]); { const E = hand(shape, seeded(77), 4, 90); bodyPath = path(E); bodyClip = path(grow(E, 1.5)) }
    const keep = Object.fromEntries(rooms.map(r => [r.id, r.near])), M = tall ? 22 : 46
    rooms = (o.sections || []).map((s, i, all) => {
      const T = ROOMS[s.id] || ROOMS.home, pose = tall ? T.tall : T.wide, next = all[i + 1]?.top ?? o.docH, r = { id: s.id, i, T, top: s.top, height: s.height, end: next, solids: s.solids, plates: [], words: [], els: [] }
      // the words' own ground: what stands close together stands on one plate
      const rows = s.solids.slice().sort((a, b) => a.y - b.y), groups = []; for (const q of rows) { const k = groups[groups.length - 1]; if (k && q.y - k.b < (tall ? 120 : 110)) { k.b = Math.max(k.b, q.y + q.h); k.l = Math.min(k.l, q.x); k.r = Math.max(k.r, q.x + q.w); k.of.push(q) } else groups.push({ l: q.x, r: q.x + q.w, t: q.y, b: q.y + q.h, of: [q] }) }
      groups.forEach((k, j) => {
        const rnd = seeded(500 + i * 17 + j), first = !j, end = j === groups.length - 1, u = () => rnd(), l = k.l - M, rr = k.r + M, lean = W * .06
        const t = k.t - (tall ? 26 : M), b = k.b + (tall ? 30 : M); let P
        if (tall) { const d = (first ? 1 : -1) * W * .07 * (i % 2 ? -1 : 1), up = Math.max(0, d), dn = Math.max(0, -d); P = [[-90, t - up - 6], [W * (.35 + u() * .3), t - 4], [W + 90, t - dn - 6], [W + 90, b + 12 + u() * 26], [-90, b + 12 + u() * 26]] }
        else if (s.id === 'home') P = [[l - W * .03, t - 4], [mix(l, rr, .55), t - H * .02], [W + 90, t - H * .055], [W + 90, H - 12], [l * .34, H - 6]]
        else { const yt = first ? s.id === 'projects' ? t - H * .015 : Math.min(t, Math.max(s.top - H * (i === 1 ? .05 : .14), (i ? Math.max(...all[i - 1].solids.map(q => q.y + q.h)) : -1e6) + M * 1.4)) : t - H * .03, yb = end ? b + H * .06 : b + H * .02, m = mix(t, b, .5 + u() * .2)
          P = k.l < W * .3 ? [[-90, yt + H * .05], [rr + lean * (.5 + u() * .5), yt], [rr + W * .012, m], [rr + lean * u() * .7, yb], [-90, yb + H * .05]] : [[l - lean * (.5 + u() * .5), yt], [W + 90, yt + H * .05], [W + 90, yb + H * .05], [l - lean * u() * .7, yb], [l - W * .012, m]] }
        const w = pin(P, T.words, 900 + i * 29 + j, { ink: tall ? 7 : 9 }); w.P = P; w.of = k.of; r.words.push(w)
      })
      // how far up to the words the body may come
      const run = pose.to * Math.PI / 180, e = pose.edge, A = shape[e], B = shape[(e + 1) % shape.length], a = run - Math.atan2(B[1] - A[1], B[0] - A[0]), px = mix(A[0], B[0], pose.along), py = mix(A[1], B[1], pose.along), c = Math.cos(a), z = Math.sin(a), n = [Math.sin(run), -Math.cos(run)]     // n: out of the body, into the picture
      const p = { x: pose.at[0] * W - (px * c - py * z), y: pose.at[1] * view - (px * z + py * c), a }, near = r.words.map(w => w.P.map(q => [q[0], q[1] - s.top])).filter(q => q.some(v => v[1] < H) && q.some(v => v[1] > 0))
      const x0 = p.x, y0 = p.y, stand = () => shape.map(([x, y]) => [x * c - y * z + p.x, x * z + y * c + p.y]), gap = tall ? 9 : 15; for (let k = 0; k < 160; k++) { const Q = grow(stand(), gap); if (!near.some(q => meet(Q, q))) break; p.x -= n[0] * 6; p.y -= n[1] * 6 }
      Object.assign(r, { base: p, off: [p.x - x0, p.y - y0], n, run, step: tall ? H * .075 : S * .125, tilt: (i % 2 ? -1 : 1) * .05, edge: [pose.at[0] * W, pose.at[1] * view] })
      r.near = keep[s.id] ? { ...keep[s.id] } : i === all.length - 1 ? { x: 0, y: 0 } : { x: -n[0] * r.step, y: -n[1] * r.step }
      // the ground
      const lo = i ? s.top - H * .02 : -40, hi = next - (next < o.docH ? H * (i === all.length - 2 ? .22 : .02) : -80), k = Math.max(1, Math.round((hi - lo) / (H * 1.02))), dir = [-n[0], -n[1]]
      for (let j = 0; j < k; j++) r.plates.push(...fan(-70, mix(lo, hi, j / k), W + 70, mix(lo, hi, (j + 1) / k), dir, 40 + i * 101 + j * 11, T.ground, T.lost, tall ? 4 : 5))
      return r
    })
    for (const r of rooms) loose(r)
    if (rooms.length) { const r = rooms[rooms.length - 1], w = r.words[0], y1 = tall ? Math.min(...w.P.map(p => p[1])) - r.top : view; const x0 = tall ? 0 : Math.max(...w.P.slice(1, 4).map(p => p[0])), h = tall ? y1 * .72 : Math.min(view * .56, (W - x0) * 1.15), dw = h * .47; frame = { x: tall ? W * .56 : mix(x0, W, .52), y: tall ? y1 * .84 : view * .75, w: dw, h, slot: r.base, foot: tall ? y1 * .3 : view * .4 } }
    ready = true; hold = null; body.held = null; last ||= { scroll: 0, at: 0, vel: 0, pointer: {} }; place(last)
    for (const r of rooms) for (const p of [...r.plates, ...(r.beams || [])]) lie(p, last.scroll)
    awake = true; idle = 0
  }
  let frame = null
  /** The loose things: two beams that cannot lie the way they lie, and one small bright piece on its way to the black. */
  function loose(r) {
    const { id, base, n, run, top, i } = r, t = [Math.cos(run), Math.sin(run)], E = r.edge, at = (al, inn) => [E[0] + r.off[0] + t[0] * al * S - n[0] * inn * S, E[1] + r.off[1] + t[1] * al * S - n[1] * inn * S + top]
    r.beams = []; const B = BEAMS[id]; if (!B) return; const list = tall ? B.tall || B.wide : B.wide
    for (const [kind, al, inn, len, wd, ang, fill] of list) {
      const [x, y] = at(al, inn), a = run - Math.PI / 2 + rad(ang) + Math.PI, c = Math.cos(a), z = Math.sin(a), l = len * S / 2, k = wd * S / 2, P = [[-l, -k * .62], [l, -k * 1.2], [l * .96, k * 1.25], [-l * .97, k * .7]].map(([u, v]) => [x + u * c - v * z, y + u * z + v * c])     // broader at the far end
      const p = pin(P, fill, 3000 + i * 41 + r.beams.length, { ink: tall ? 5 : 8, layer: 1, grip: .9, reach: 1.25, rough: 2 }); p.kind = kind; r.beams.push(p)
    }
  }

  // ---- where the body stands ------------------------------------------------------------------------------------------------------------------
  const roomAt = at => rooms[clamp(Math.round(at || 0), 0, rooms.length - 1)]
  function stand(r, sc, o) {                              // in one room: its nearest place, less what is still between them, and further in as a long page is read
    const q = r.near, d = Math.min(1, Math.hypot(q.x, q.y) / r.step), long = r.end - r.top - H, rd = long > H * .45 && r.i < rooms.length - 1 ? clamp((sc - r.top) / long, 0, 1) : 0, inn = rd * S * (tall ? .5 : .3)
    o.x = r.base.x + q.x + r.n[0] * inn; o.y = r.base.y + q.y + r.n[1] * inn; o.a = r.base.a + r.tilt * d - r.tilt * rd * 5; return o
  }
  const A = {}, B = {}
  function natural(input) {
    const at = clamp(input.at || 0, 0, rooms.length - 1), i = Math.min(rooms.length - 1, Math.floor(at)), f = at - i, sc = input.scroll || 0; stand(rooms[i], sc, A); if (f < 1e-4) return { x: A.x, y: A.y, a: A.a }
    stand(rooms[i + 1], sc, B); const a = A.a + wrap(B.a - A.a) * f, cx = W / 2, cy = H / 2, u = f < .5 ? 2 * f : 2 * f - 1, p = f < .5 ? A : { x: cx, y: cy }, q = f < .5 ? { x: cx, y: cy } : B     // from room to room it passes behind the words and in front of everything else
    return { x: mix(p.x, q.x, u), y: mix(p.y, q.y, u), a }
  }
  function place(input) { const p = ride || natural(input); body.x = p.x; body.y = p.y; body.a = p.a }
  const outside = (x, y) => { const c = Math.cos(-body.a), s = Math.sin(-body.a), dx = x - body.x, dy = y - body.y, X = dx * c - dy * s, Y = dx * s + dy * c; let d = -1e9; for (let i = 0; i < shape.length; i++) { const a = shape[i], b = shape[(i + 1) % shape.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); d = Math.max(d, ((X - a[0]) * (b[1] - a[1]) - (Y - a[1]) * (b[0] - a[0])) / l) } return d }     // how far a point is from it; below zero, under it

  // ---- pull and grip --------------------------------------------------------------------------------------------------------------------------
  const PULL = .07, K = 58, GRIP = 24
  function want(p, sc, o) {                              // where the pull on a plate would have it, if there were no friction
    const x = p.rx + p.x, y = p.ry + p.y - sc, dx = body.x - x, dy = body.y - y, d = Math.hypot(dx, dy) || 1, f = Math.exp(-Math.max(0, outside(x, y)) / (S * .42)), u = S * PULL * p.reach * f * (ride?.pull || 1); let t = wrap(Math.atan2(dy, dx) - p.axis); if (t > Math.PI / 2) t -= Math.PI; if (t < -Math.PI / 2) t += Math.PI
    o.x = dx / d * u; o.y = dy / d * u; o.a = clamp(t * .16 + p.skew * .06, -.11, .11) * f
    if (hold) { const hx = hold.x - x, hy = hold.y - y, h = Math.hypot(hx, hy) || 1, k = Math.min(h * .6, S * .17 * Math.min(1, hold.t)) * Math.exp(-h / (S * .5)); o.x += hx / h * k; o.y += hy / h * k }     // a hand that stays down is a weight too
    return o
  }
  const U = {}
  function rebase(p, sc) { want(p, sc, U); p.sx = p.x; p.sy = p.y; p.sa = p.a; p.ux = U.x; p.uy = U.y; p.ua = U.a }
  function lie(p, sc) { p.x = p.y = p.a = p.vx = p.vy = p.va = 0; p.slip = p.free = false; p.sx = p.sy = p.sa = p.ux = p.uy = p.ua = 0; want(p, sc, U); p.x = U.x; p.y = U.y; p.a = U.a }
  function slide(p, dt, sc) {
    const L = p.far * .6
    if (p.free) {                                         // shoved: nothing but dry friction, and a full stop
      const v = Math.hypot(p.vx, p.vy, p.va * L), k = v > 0 ? Math.max(0, 1 - 2600 * dt / v) : 0; p.vx *= k; p.vy *= k; p.va *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; if (v * k < 2) { p.vx = p.vy = p.va = 0; p.free = false; rebase(p, sc) } return true
    }
    want(p, sc, U); const fx = K * (U.x - p.ux - (p.x - p.sx)), fy = K * (U.y - p.uy - (p.y - p.sy)), fa = K * (U.a - p.ua - (p.a - p.sa)) * L, F = Math.hypot(fx, fy, fa), hold = K * GRIP * (S / 1012) * p.grip * (p.late > 0 && (p.late -= dt) <= .12 ? .25 : 1)
    if (!p.slip) { if (F < hold) return false; p.slip = true; p.vx = p.vy = p.va = 0 }
    const grip = hold * .45, v = Math.hypot(p.vx, p.vy, p.va * L), nx = v > 1 ? p.vx / v : fx / F, ny = v > 1 ? p.vy / v : fy / F, na = v > 1 ? p.va * L / v : fa / F
    p.vx += (fx - grip * nx) * dt; p.vy += (fy - grip * ny) * dt; p.va += (fa - grip * na) / L * dt
    if (v > 1 && p.vx * nx + p.vy * ny + p.va * L * na <= 0) { p.vx = p.vy = p.va = 0; p.slip = false; return true }     // it has spent itself: it stops dead, where it is
    const top = 2400 / Math.max(2400, v); p.vx *= top; p.vy *= top; p.va *= top; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; return true
  }
  const corners = p => { const c = Math.cos(p.a), s = Math.sin(p.a); return p.L.map(([x, y]) => [x * c - y * s + p.rx + p.x, x * s + y * c + p.ry + p.y]) }
  function bump(p, all, sc) {                             // a piece that is pushed pushes the next
    const P = corners(p); for (const o of all) {
      if (o === p || o.layer !== p.layer || Math.hypot(o.rx + o.x - p.rx - p.x, o.ry + o.y - p.ry - p.y) > o.far + p.far) continue; const Q = corners(o); let least = 1e9, nx = 0, ny = 0
      for (const Z of [P, Q]) { for (let i = 0; i < Z.length; i++) { const a = Z[i], b = Z[(i + 1) % Z.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[1] - a[1]) / l, uy = -(b[0] - a[0]) / l; let p0 = 1e9, p1 = -1e9, q0 = 1e9, q1 = -1e9; for (const v of P) { const t = v[0] * ux + v[1] * uy; p0 = Math.min(p0, t); p1 = Math.max(p1, t) } for (const v of Q) { const t = v[0] * ux + v[1] * uy; q0 = Math.min(q0, t); q1 = Math.max(q1, t) } const e = Math.min(p1 - q0, q1 - p0); if (e < least) { least = e; const s = p1 - q0 < q1 - p0 ? 1 : -1; nx = ux * s; ny = uy * s } if (e <= 0) break } if (least <= 0) break }
      if (least <= 7 || least > 1e8) continue; const m = Math.min(least - 7, 14); o.x += nx * m; o.y += ny * m; o.a += (nx * (P[0][1] - o.ry - o.y) - ny * (P[0][0] - o.rx - o.x)) > 0 ? -.0006 * m : .0006 * m; if (!o.free) { o.slip = false; rebase(o, sc) } moving = 1
    }
  }

  // ---- one step -------------------------------------------------------------------------------------------------------------------------------
  const lands = (r, sc) => r && r.top - sc < H * 1.5 && r.end - sc > -H * .5
  const pieces = sc => rooms.filter(r => lands(r, sc)).flatMap(r => [...r.plates, ...r.beams]).filter(p => p.ry + p.y - sc > -p.far - H * .3 && p.ry + p.y - sc < H * 1.3 + p.far)
  function step(dt, input) {
    const t0 = performance.now(); if (!ready || !rooms.length) return
    clock += dt; idle += dt; const p = input.pointer || {}, sc = input.scroll || 0, ds = last ? sc - last.scroll : 0, r = roomAt(input.at), speed = Math.hypot(p.vx || 0, p.vy || 0); moving = 0
    const seen = Math.abs(input.vel || 0) > 8, bx = body.x, by = body.y
    if (seen || speed > 6 || p.down || ride) idle = 0
    last = { ...input }; ptr.x = p.x; ptr.y = p.y; ptr.on = !!p.on
    // Are you looking at it? The pointer rests on it: then it stands. Anything else, and it comes.
    const over = p.on && p.free !== false && under(p.x, p.y, sc) === body; looked = !!(over && (p.still || 0) > .1) && !seen
    const whole = Math.abs((input.at || 0) - r.i) < 1e-3
    if (!ride && !reduced) creep(r, dt, p, seen ? 90 : speed > 30 ? 46 : 17, whole)
    place(input); if (!Number.isFinite(body.x + body.y + body.a)) { bad++; r.near = { x: 0, y: 0 }; body.load = body.v = 0; ride = null; place(input) }
    body.vx = (body.x - bx) / dt; body.vy = (body.y - by) / dt; if (!ride && Math.hypot(body.vx, body.vy) > .5) moving = 1
    if (hold) { hold.x = p.x; hold.y = p.y; hold.t += dt; if (!p.down) hold = null }
    const all = pieces(sc), sx = ptr.fresh ? p.x - ptr.px : 0, sy = ptr.fresh ? p.y - ptr.py : 0; ptr.px = p.x; ptr.py = p.y; ptr.fresh = ptr.on
    if (ptr.on && !p.down && speed > 1100 && Math.hypot(sx, sy) > 1) { const q = under(p.x, p.y, sc); if (q && q !== body && q !== door && !q.free) shove(q, p.vx * .16, p.vy * .16, p.x, p.y + sc) }     // a fast sweep knocks the piece it crosses out of its place
    if (body.held?.p) carry(body.held, p, dt, sc)
    for (const q of all) { if (body.held?.p === q) { bump(q, all, sc); moving = 1; continue } if (slide(q, dt, sc)) { moving = 1; if (q.free) bump(q, all, sc) } if (!Number.isFinite(q.x + q.y + q.a)) { bad++; lie(q, sc) } q.x = clamp(q.x, -2 * W, 2 * W); q.y = clamp(q.y, -2 * H, 2 * H) }
    leaf(dt, input, p); if (jolt.t < .1) { jolt.t += dt; moving = 1 }
    const left = Math.hypot(r.near.x, r.near.y) > 1.5 && !looked && !ride && whole; awake = !!(moving || ride || p.down || left && idle < 13 || idle < .6)
    spent += performance.now() - t0
  }
  /** Stone over stone. The load builds at a steady rate while nobody looks; when it beats the grip the body comes on until the load is spent. Looked at, it stands, even in the middle of a slip. */
  function creep(r, dt, p, rate, whole) {
    const q = r.near, d = Math.hypot(q.x, q.y)
    if (body.held === 'body') {                           // it can be pushed, slowly, by someone who leans on it
      const tx = body.gx + (p.x - body.px), ty = body.gy + (p.y - body.py), ex = tx - q.x, ey = ty - q.y, e = Math.hypot(ex, ey), to = Math.min(e * 9, 430); body.v = Math.min(to, body.v + 1500 * dt); if (e > .5) { q.x += ex / e * body.v * dt; q.y += ey / e * body.v * dt; body.dx = ex / e; body.dy = ey / e } else body.v = 0
    } else if (body.free) { body.v = Math.max(0, body.v - 1300 * dt); q.x += body.dx * body.v * dt; q.y += body.dy * body.v * dt; if (!body.v) { body.free = false; body.load = 0; body.wait = .7 } }
    else {
      if (looked || !whole) { body.v = 0; body.load = Math.min(body.load, 10); return } if (body.wait > 0) { body.wait -= dt; return } if (d < 1) { q.x = q.y = body.v = body.load = 0; return }
      const back = d > r.step * 1.15, k = back ? 150 : 95, grip = (back ? 60 : 13) * S / 1012, pace = back ? Math.max(rate, 60) * 9 : rate; body.load += pace * dt
      if (!body.v) { if (body.load < grip) return; body.v = 1e-3 }
      body.v += (k * body.load - .4 * k * grip) * dt; if (body.v <= 0) { body.v = 0; return } const go = Math.min(d, body.v * dt); q.x -= q.x / d * go; q.y -= q.y / d * go; body.load -= go; if (go >= d) { body.v = body.load = 0; jolt.t = 0; jolt.x = r.n[0] * 3; jolt.y = r.n[1] * 3 }
    }
    const l = Math.hypot(q.x, q.y), most = Math.min(W, H) * .62; if (l > most) { q.x *= most / l; q.y *= most / l }
  }
  function shove(q, vx, vy, x, y) { const L = q.far * .6, dx = x - q.rx - q.x, dy = y - q.ry - q.y, m = Math.hypot(vx, vy), k = m > 620 ? 620 / m : 1; vx *= k; vy *= k; q.vx = vx; q.vy = vy; q.va = clamp((dx * vy - dy * vx) / (L * L) * .5, -1.1, 1.1); q.free = true; q.slip = false }
  function carry(h, p, dt, sc) {                          // held by one point, a heavy plate trails behind it and turns to follow
    const q = h.p, c = Math.cos(q.a), s = Math.sin(q.a), ox = h.x * c - h.y * s, oy = h.x * s + h.y * c, ex = p.x - (q.rx + q.x + ox), ey = p.y + sc - (q.ry + q.y + oy), e = Math.hypot(ex, ey), v = Math.min(e * 14, 1000), L = q.far * .6; if (e < .3) { q.vx = q.vy = q.va = 0; return }
    const vx = ex / e * v, vy = ey / e * v; q.va = clamp((ox * vy - oy * vx) / (ox * ox + oy * oy + L * L), -2, 2); q.vx = vx + q.va * oy; q.vy = vy - q.va * ox; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt
  }

  // ---- the way out ------------------------------------------------------------------------------------------------------------------------------
  const WIDE = rad(132), ajar = .62
  function leaf(dt, input, p) {                           // a heavy door on a hinge: constant speeds and hard stops
    const n = rooms.length - 1, at = input.at || 0, here = ride ? ride.door : at > n - .12, was = door.open; let to = 0, v = 1.6
    if (body.held === 'door') { const f = frame, x = p.x - (body.x - f.slot.x) - (f.x - f.w / 2); to = clamp(Math.acos(clamp(x / f.w, -.7, 1)) / WIDE, .16, 1); v = 1.7; door.left = true }
    else if (here) { to = door.left ? door.open : door.open < ajar - .001 ? ajar : looked || overDoor(p) ? door.open : 1; v = door.open < ajar - .001 ? .85 : .035 } else { if (ride || at < n - .5) door.left = false; v = ride ? 6 : 2 }
    if (reduced) door.open = here ? 1 : 0; else door.open += clamp(to - door.open, -v * dt, v * dt); if (Math.abs(door.open - was) > 1e-6) moving = 1
  }
  const overDoor = p => p.on && (p.still || 0) > .1 && inDoor(p.x, p.y)
  function inDoor(x, y) { if (!frame || door.open < .02) return false; const X = x - (body.x - frame.slot.x) - frame.x, Y = y - (body.y - frame.slot.y) - frame.y; return X > -frame.w * 1.25 && X < frame.w * .55 && Y < 6 && Y > -frame.h * 1.05 }
  function doorway(c) {                                   // painted on the body, in the place it has when the body has arrived
    if (!frame || door.open < .004) return; const { x, y, w, h, slot, foot } = frame, th = door.open * WIDE, k = Math.cos(th), n = Math.sin(th); c.save(); c.translate(body.x, body.y); c.rotate(body.a - slot.a); c.translate(x - slot.x, y - slot.y)
    const poly = (P, f) => { c.fillStyle = f; c.beginPath(); P.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); c.fill() }, l = -w / 2, r = w / 2, open = [[l, -h * .985], [l + w * .52, -h * .996], [r - 3, -h], [r, -h * .45], [r + 2, 0], [l + w * .4, 2], [l - 2, 0], [l + 1, -h * .5]]
    const e = Math.max(l, l + w * k)                      // the edge of the leaf: the light falls past it
    poly([[e, 0], [r + 2, 0], [r - foot * .5, foot], [e - foot * .62, foot + 4]], WHITE)
    c.save(); c.beginPath(); open.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.clip()
    poly([[l - 9, -h - 9], [r + 9, -h - 9], [r + 9, 9], [l - 9, 9]], WHITE); poly([[l - 9, -h * .33], [l + w * .45, -h * .345], [r + 9, -h * .37], [r + 9, 9], [l - 9, 9]], SKY); poly([[l - 9, -h * .33], [l + w * .45, -h * .345], [r + 9, -h * .37], [r + 9, -h * .357], [l + w * .5, -h * .33], [l - 9, -h * .32]], INK)
    poly([[r - w * .36, -h * .52], [r - w * .12, -h * .54], [r - w * .1, -h * .30], [r - w * .35, -h * .29]], INK); poly([[r - w * .335, -h * .505], [r - w * .14, -h * .522], [r - w * .125, -h * .315], [r - w * .328, -h * .305]], GOLD)
    c.restore()
    const s = 1 - .2 * n, u = l + w * k, L = [[l, -h * .985], [u, -h * .5 - h * .49 * s], [u, -h * .5 + h * .5 * s], [l, 0]]     // what is nearer is smaller
    if (k > 0) poly([[l - 3, -h * 1.0], ...L.slice(1, 3), [l - 3, 4]], INK); else poly(L.map((q, i) => [q[0], q[1]]), TEAL)
    c.restore()
  }

  // ---- painting ---------------------------------------------------------------------------------------------------------------------------------
  let shx = 0, shy = 0
  const set = (c, x, y, a) => { const k = Math.cos(a) * dpr, s = Math.sin(a) * dpr; c.setTransform(k, s, -s, k, (x + shx) * dpr, (y + shy) * dpr) }
  const plate = (p, sc) => { set(g, p.rx + p.x, p.ry + p.y - sc, p.a); g.fillStyle = INK; g.fill(p.line); g.fillStyle = p.fill; g.fill(p.face) }
  function paintBody(c) { set(c, body.x, body.y, body.a); c.fillStyle = INK; c.fill(bodyPath); c.setTransform(dpr, 0, 0, dpr, shx * dpr, shy * dpr); doorway(c) }
  function draw(input) {
    const t0 = performance.now(); if (!ready) return; const sc = input.scroll || 0; place(input)
    const k = jolt.t < .09 ? 1 - jolt.t / .09 : 0; shx = jolt.x * k; shy = jolt.y * k
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = INK; g.fillRect(0, 0, canvas.width, canvas.height)
    const on = rooms.filter(r => lands(r, sc)); for (const r of on) for (const p of r.plates) plate(p, sc)
    for (const r of on) for (const p of r.beams) plate(p, sc)
    paintBody(g)
    for (const r of on) { const a = r.beams.find(p => p.kind === 'over'), b = r.beams.find(p => p.kind === 'under'); if (!a) continue     // it lies over the body, and under what lies under the body
      g.save(); set(g, body.x, body.y, body.a); g.clip(bodyClip); if (b) { set(g, b.rx + b.x, b.ry + b.y - sc, b.a); const q = new Path2D(b.line); q.rect(-9e3, -9e3, 18e3, 18e3); g.clip(q, 'evenodd') } plate(a, sc); g.restore() }
    shx = shy = 0; for (const r of on) for (const p of r.words) plate(p, sc)                                                             // and the words' ground is always whole
    spent += performance.now() - t0; ms += (spent - ms) * (ms ? .05 : 1); spent = 0
  }

  // ---- the hand ---------------------------------------------------------------------------------------------------------------------------------
  function under(x, y, sc) {                              // what lies uppermost there
    const on = rooms.filter(r => lands(r, sc)), hit = p => has(corners(p), x, y + sc); if (on.some(r => r.words.some(hit))) return null
    const inn = outside(x, y) < 0, up = on.flatMap(r => r.beams).filter(p => p.kind === 'over' && hit(p))[0]; if (inn) { if (up) return up; return at() && inDoor(x, y) ? door : body }
    for (const r of on) for (let i = r.beams.length; i--;) if (hit(r.beams[i])) return r.beams[i]; for (const r of on) for (let i = r.plates.length; i--;) if (hit(r.plates[i])) return r.plates[i]; return null
  }
  const at = () => (last?.at || 0) > rooms.length - 1.2
  const over = (x, y) => ready && !ride && !!under(x, y, last?.scroll || 0)
  function grab(x, y) {
    if (!ready || ride) return false; const sc = last?.scroll || 0, q = under(x, y, sc); if (!q) return false; idle = 0
    if (q === door) { body.held = 'door'; return true }
    if (q === body) { const r = roomAt(last.at), n = r.near; if (Math.abs((last.at || 0) - r.i) > .01) return false; body.held = 'body'; body.gx = n.x; body.gy = n.y; body.px = x; body.py = y; body.v = 0; body.load = 0; body.free = false; return true }
    const c = Math.cos(-q.a), s = Math.sin(-q.a), dx = x - q.rx - q.x, dy = y + sc - q.ry - q.y; q.free = q.slip = false; body.held = { p: q, x: dx * c - dy * s, y: dx * s + dy * c }; return true
  }
  function drop() { const h = body.held; body.held = null; if (!h) return; if (h === 'body') { body.free = body.v > 0; body.wait = .7 } else if (h.p) { h.p.free = true; h.p.slip = false } }
  function shake(x, y, sc, k = 1) { for (const p of pieces(sc)) { const d = Math.hypot(p.rx + p.x - x, p.ry + p.y - sc - y); p.late = .12 + d / 1500 * k } }     // a knock runs through the ground, and what was only just holding lets go as it comes by
  function event(name, e = {}) {
    if (!ready) return; idle = 0; const sc = last?.scroll || 0
    if (name === 'press') { shake(e.x, e.y, sc); if (!body.held) hold = { x: e.x, y: e.y, t: 0 } }
    else if (name === 'release') { hold = null; for (const p of pieces(sc)) if (!p.slip && !p.free && body.held?.p !== p) rebase(p, sc); drop() }
    else if (name === 'go') { hold = null; drop() }
    else if (name === 'impact') { hold = null; drop(); for (const r of rooms) if (lands(r, sc) || r.id === e.to) for (const p of [...r.plates, ...r.beams]) lie(p, sc) }
    else if (name === 'arrive') { jolt.t = 0; const l = Math.hypot(e.vx, e.vy) || 1; jolt.x = e.vx / l * 6; jolt.y = e.vy / l * 6; shake(body.x, body.y, sc, .7) }
    else if (name === 'away') { drop(); for (const r of rooms) if (r === roomAt(last.at)) r.near = { x: 0, y: 0 }; place(last); for (const p of pieces(sc)) lie(p, sc) }     // you looked away altogether
  }
  function settle() { if (!ready || !last) return; ride = null; if (reduced) for (const r of rooms) r.near = { x: 0, y: 0 }; place(last); door.open = (last.at || 0) > rooms.length - 1.1 ? reduced ? 1 : ajar : 0; for (const p of pieces(last.scroll)) lie(p, last.scroll); jolt.t = 1 }

  /** For checking: how many blocks of words are not wholly on their own ground. */
  function crossed() { let n = 0; const sc = last?.scroll || 0; for (const r of rooms) for (const w of r.words) { const P = corners({ ...w, x: 0, y: 0, a: 0 }); for (const q of w.of) if (q.y - sc < H && q.y + q.h > sc && ![[q.x - 8, q.y - 8], [q.x + q.w + 8, q.y - 8], [q.x + q.w + 8, q.y + q.h + 8], [q.x - 8, q.y + q.h + 8]].every(v => has(P, ...v))) n++; for (const o of rooms) for (const z of o.words) if (z !== w && (o.i > r.i || o === r)) { const Z = corners({ ...z, x: 0, y: 0, a: 0 }); for (const q of w.of) if (meet(Z, [[q.x, q.y - 8], [q.x + q.w, q.y - 8], [q.x + q.w, q.y + q.h + 8], [q.x, q.y + q.h + 8]])) n++ } } return n }
  const state = () => { const r = roomAt(last?.at), q = r?.near; return { bad, awake, ms: +ms.toFixed(3), idle: +idle.toFixed(1), looked, crossed: ready ? crossed() : 0, door: +door.open.toFixed(3), left: q ? Math.round(Math.hypot(q.x, q.y)) : 0, body: [body.x, body.y, body.a].map(v => +v.toFixed(2)), held: body.held ? body.held.p ? 'plate' : body.held : null } }
  return { layout, step, draw, event, grab, over, state, settle, natural, paintBody, get reach() { return R * INNER }, get body() { return body }, words: id => rooms.find(r => r.id === id)?.words || [], ride: v => { ride = v; if (v) place(last) } }
}

// along the edge, into the body, length, width (all in screens), angle to the way in
const BEAMS = {
  home: { wide: [['spot', -.36, -.09, .07, .07, 24, GOLD]], tall: [['spot', -.2, -.09, .11, .09, 24, GOLD]] },
  about: { wide: [['over', .0, .0, .62, .085, 24, WHITE], ['under', .07, -.13, .42, .1, -34, SKY]], tall: [['over', .04, -.04, .5, .09, 26, WHITE], ['under', .12, -.13, .36, .1, -36, TEAL]] },
  expertise: { wide: [['spot', .16, -.06, .09, .09, -18, RUST]] },
  skills: { wide: [['over', -.16, .04, .66, .08, -20, SKY], ['under', -.24, -.12, .4, .09, 38, WHITE]], tall: [['over', -.04, -.03, .5, .09, -26, SKY], ['under', -.12, -.13, .36, .1, 34, WHITE]] },
}
