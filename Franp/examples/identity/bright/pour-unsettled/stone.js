// Stone: flat polygons that break along straight lines, and a rigid-body solver with no bounce in it.
//
//   split      cuts any simple polygon along a line; both halves share one hand-cut edge
//   Body       an outline in "paint space" (the page as it was when the paint set) and where that piece is now. Its picture
//              and its edge are worked out once, in its own coordinates, and carried along rigidly.
//   Cell       the bodies of one section. Loose ones are moved by sequential impulses: contacts, Coulomb friction, no
//              restitution. Pieces still in the mass only slide along the fault they were cut on; world.js drives those.

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
export const mix = (a, b, t) => a + (b - a) * t
export function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export function noise(seed) {
  const r = rng(seed), v = Array.from({ length: 256 }, () => r() * 2 - 1)
  return (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return v[i & 255] * (1 - u) + v[(i + 1) & 255] * u }
}

// ---- polygons: arrays of [x, y] --------------------------------------------------------------------

export function area(P) { let s = 0; for (let i = 0, n = P.length, j = n - 1; i < n; j = i++) s += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return s / 2 }
export function centroid(P) {
  let s = 0, x = 0, y = 0; const [ox, oy] = P[0]
  for (let i = 0, n = P.length, j = n - 1; i < n; j = i++) { const ax = P[j][0] - ox, ay = P[j][1] - oy, bx = P[i][0] - ox, by = P[i][1] - oy, k = ax * by - bx * ay; s += k; x += (ax + bx) * k; y += (ay + by) * k }
  return Math.abs(s) < 1e-6 ? [ox, oy] : [ox + x / (3 * s), oy + y / (3 * s)]
}
export function inside(P, x, y) { let c = false; for (let i = 0, n = P.length, j = n - 1; i < n; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c }
const ccw = (P) => (area(P) < 0 ? P.slice().reverse() : P)

/** A smooth closed curve through the points, as a dense polygon. */
export function smooth(pts, gap = 13) {
  const n = pts.length, out = []
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n]
    const m = clamp(Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / gap), 2, 60)
    for (let k = 0; k < m; k++) {
      const t = k / m, t2 = t * t, t3 = t2 * t
      const h = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)
      out.push([h(0), h(1)])
    }
  }
  return out
}

const grain = noise(91)
/** Straight edges cut by hand: a little off true, the same way every time. */
export function handcut(P, seed = 0, amount = 1.7, gap = 38) {
  const out = []
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / gap)), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l
    out.push(a)
    for (let k = 1; k < m; k++) { const t = k / m, w = grain(seed + i * 17 + (t * l) / 52) * amount; out.push([mix(a[0], b[0], t) + nx * w, mix(a[1], b[1], t) + ny * w]) }
  }
  return out
}

/** Cuts P along the line through (x, y) in direction (dx, dy). Returns [pieces on the left, pieces on the right]. */
export function split(P, x, y, dx, dy, rough = 1.7) {
  const l = Math.hypot(dx, dy); dx /= l; dy /= l
  const n = P.length, side = P.map((p) => { const s = dx * (p[1] - y) - dy * (p[0] - x); return Math.abs(s) < 1e-4 ? 1e-4 : s })
  const Q = [], cross = []
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = P[i], b = P[j]
    Q.push({ p: a, s: side[i] })
    if (side[i] > 0 !== side[j] > 0) { const t = side[i] / (side[i] - side[j]), p = [mix(a[0], b[0], t), mix(a[1], b[1], t)], c = { p, x: true, at: Q.length, t: dx * (p[0] - x) + dy * (p[1] - y) }; Q.push(c); cross.push(c) }
  }
  if (cross.length < 2 || cross.length % 2) return side[0] > 0 ? [[P], []] : [[], [P]]
  cross.sort((a, b) => a.t - b.t)
  for (let i = 0; i < cross.length; i += 2) { cross[i].mate = cross[i + 1]; cross[i + 1].mate = cross[i] }
  const seed = Math.abs(x * 0.37 + y * 0.61) % 200
  const between = (a, b) => { const m = rough ? Math.floor(Math.abs(b.t - a.t) / 36) : 0, out = []; for (let k = 1; k < m; k++) { const t = mix(a.t, b.t, a.t < b.t ? k / m : k / m), w = grain(seed + t / 55) * rough; out.push([x + dx * t - dy * w, y + dy * t + dx * w]) } return out }
  const res = [[], []], N = Q.length
  for (let i = 0; i < N; i++) {
    if (Q[i].x || Q[i].used) continue
    const loop = [], s = Q[i].s > 0 ? 0 : 1
    for (let k = i, guard = 0; guard < N * 2; guard++) {
      const q = Q[k]
      if (q.x) { loop.push(q.p, ...between(q, q.mate), q.mate.p); k = (q.mate.at + 1) % N } else { if (q.used) break; q.used = true; loop.push(q.p); k = (k + 1) % N }
    }
    if (loop.length > 2) res[s].push(loop)
  }
  return res
}

function simplify(P, tol) {
  const n = P.length; if (n < 5) return P
  let far = 0, d = 0
  for (let i = 1; i < n; i++) { const k = (P[i][0] - P[0][0]) ** 2 + (P[i][1] - P[0][1]) ** 2; if (k > d) { d = k; far = i } }
  const keep = new Uint8Array(n + 1); keep[0] = keep[far] = keep[n] = 1
  const run = (a, b) => {
    const p = P[a], q = P[b % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let m = -1, w = tol
    for (let i = a + 1; i < b; i++) { const k = Math.abs((q[0] - p[0]) * (P[i][1] - p[1]) - (q[1] - p[1]) * (P[i][0] - p[0])) / l; if (k > w) { w = k; m = i } }
    if (m > 0) { keep[m] = 1; run(a, m); run(m, b) }
  }
  run(0, far); run(far, n)
  return P.filter((_, i) => keep[i])
}
function hull(P) {
  const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (q) => { const h = []; for (const v of q) { while (h.length > 1 && c(h[h.length - 2], h[h.length - 1], v) <= 1e-6) h.pop(); h.push(v) } h.pop(); return h }
  return half(p).concat(half(p.reverse()))
}
/** Convex parts for collisions: cut at the deepest inward corner until there is none left. */
function convex(P, depth = 0, out = []) {
  if (P.length < 3 || Math.abs(area(P)) < 40) return out
  const n = P.length; let worst = -0.16, at = -1, dir
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], v = P[i], b = P[(i + 1) % n], ux = v[0] - a[0], uy = v[1] - a[1], wx = b[0] - v[0], wy = b[1] - v[1], lu = Math.hypot(ux, uy) || 1, lw = Math.hypot(wx, wy) || 1
    const turn = Math.atan2(ux * wy - uy * wx, ux * wx + uy * wy)
    if (turn < worst) { worst = turn; at = i; dir = [ux / lu - wx / lw, uy / lu - wy / lw]; if (Math.hypot(...dir) < 0.05) dir = [-uy / lu, ux / lu] }
  }
  if (at < 0 || depth > 7) { out.push(hull(P)); return out }
  const s = split(P, P[at][0], P[at][1], dir[0], dir[1], 0), all = [...s[0], ...s[1]]
  if (all.length < 2) out.push(hull(P)); else for (const q of all) convex(ccw(q), depth + 1, out)
  return out
}
/** The same outline, drawn in by an uneven width: what is left outside it is the black line. */
function inset(P, ink, seed) {
  const n = P.length, out = []; let run = 0
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], v = P[i], b = P[(i + 1) % n]; run += Math.hypot(v[0] - a[0], v[1] - a[1])
    let ux = v[0] - a[0], uy = v[1] - a[1], wx = b[0] - v[0], wy = b[1] - v[1]; const lu = Math.hypot(ux, uy) || 1, lw = Math.hypot(wx, wy) || 1; ux /= lu; uy /= lu; wx /= lw; wy /= lw
    let nx = -(uy + wy), ny = ux + wx; const l = Math.hypot(nx, ny) || 1, k = Math.min(2.2, 1 / Math.max(0.3, l / 2)), w = ink * (0.72 + 0.42 * grain(seed + run / 75))
    out.push([v[0] + (nx / l) * w * k, v[1] + (ny / l) * w * k])
  }
  return out
}
export function path(P) { const q = new Path2D(); q.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) q.lineTo(P[i][0], P[i][1]); q.closePath(); return q }

// ---- bodies ------------------------------------------------------------------------------------------

let ids = 1
export class Body {
  /** kind: 'slab' (carries words, never breaks), 'set' (still in the mass; may have a rail), 'loose' */
  constructor(P, paint, { kind = 'set', ink = 5, from = null, rail = null, tag = '' } = {}) {
    this.id = ids++; this.kind = kind; this.paint = paint; this.ink = ink; this.tag = tag
    this.P = P = ccw(P); const a = area(P), c = centroid(P)
    this.area = a; this.c = c; this.ang = from ? from.ang : 0
    const co = Math.cos(this.ang), si = Math.sin(this.ang)
    if (from) { const x = c[0] - from.c[0], y = c[1] - from.c[1]; this.x = from.x + x * co - y * si; this.y = from.y + x * si + y * co } else { this.x = c[0]; this.y = c[1] }
    this.vx = from?.vx || 0; this.vy = from?.vy || 0; this.w = from?.w || 0
    let I = 0, R = 0; for (const p of P) { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); R = Math.max(R, d); I += d * d }
    this.R = R; this.m = a / 10000; this.I = this.m * (I / P.length) * 0.62
    this.rail = rail; this.asleep = kind !== 'loose'; this.rest = 0; this.hold = 0
    this.parts = convex(ccw(simplify(P, 1.8))).map((q) => ({ l: q.map((p) => [p[0] - c[0], p[1] - c[1]]), n: q.length, v: new Float64Array(q.length * 2), e: new Float64Array(q.length * 2), box: [0, 0, 0, 0] }))
    this.outer = path(P); this.inner = path(inset(P, ink, this.id * 7.3 % 200)); this.place()
  }
  get im() { return this.kind === 'loose' && !this.asleep ? 1 / this.m : 0 }
  get ii() { return this.kind === 'loose' && !this.asleep ? 1 / this.I : 0 }
  /** Where its corners are now. A loose piece is a hair smaller than the hole it came out of. */
  place() {
    const co = Math.cos(this.ang), si = Math.sin(this.ang), k = this.kind === 'loose' ? 1 - 1.4 / Math.max(20, Math.sqrt(this.area)) : 1; this.co = co; this.si = si
    let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9
    for (const q of this.parts) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const { l, v, e, n } = q
      for (let i = 0; i < n; i++) { const a = l[i][0] * k, b = l[i][1] * k, x = this.x + a * co - b * si, y = this.y + a * si + b * co; v[2 * i] = x; v[2 * i + 1] = y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, x = v[2 * j] - v[2 * i], y = v[2 * j + 1] - v[2 * i + 1], d = Math.hypot(x, y) || 1; e[2 * i] = y / d; e[2 * i + 1] = -x / d }
      q.box[0] = x0; q.box[1] = y0; q.box[2] = x1; q.box[3] = y1
      X0 = Math.min(X0, x0); Y0 = Math.min(Y0, y0); X1 = Math.max(X1, x1); Y1 = Math.max(Y1, y1)
    }
    this.x0 = X0; this.y0 = Y0; this.x1 = X1; this.y1 = Y1
  }
  /** From the screen into paint space, and back. */
  local(x, y) { const a = x - this.x, b = y - this.y; return [this.c[0] + a * this.co + b * this.si, this.c[1] - a * this.si + b * this.co] }
  has(x, y) { if (x < this.x0 - 4 || x > this.x1 + 4 || y < this.y0 - 4 || y > this.y1 + 4) return false; const p = this.local(x, y); return inside(this.P, p[0], p[1]) }
  draw(g, oy) {
    g.save(); g.translate(this.x, this.y - oy); if (this.ang) g.rotate(this.ang); g.translate(-this.c[0], -this.c[1])
    if (this.ink) { g.fillStyle = '#101415'; g.fill(this.outer) }
    if (this.paint.length === 1) { g.fillStyle = this.paint[0].colour; g.fill(this.ink ? this.inner : this.outer) } else { g.clip(this.ink ? this.inner : this.outer); for (const s of this.paint) { g.fillStyle = s.colour; if (s.path) g.fill(s.path); else g.fill(this.outer) } }
    g.restore()
    if (this.ink && this.paint.length > 1) { g.save(); g.translate(this.x, this.y - oy); if (this.ang) g.rotate(this.ang); g.translate(-this.c[0], -this.c[1]); g.strokeStyle = '#101415'; g.lineWidth = 2; g.stroke(this.inner); g.restore() } // the clip leaves a hair of every colour along the edge
  }
}

// ---- contacts -------------------------------------------------------------------------------------------

const S = { sep: 0, i: 0 }
function gap(A, B) { // the face of A that B is furthest out of
  let best = -1e9, at = 0
  for (let i = 0; i < A.n; i++) { const nx = A.e[2 * i], ny = A.e[2 * i + 1], ax = A.v[2 * i], ay = A.v[2 * i + 1]; let low = 1e9; for (let j = 0; j < B.n; j++) { const d = nx * (B.v[2 * j] - ax) + ny * (B.v[2 * j + 1] - ay); if (d < low) low = d } if (low > best) { best = low; at = i; if (low > 0) break } }
  S.sep = best; S.i = at; return best
}
const far = (a, b, m = 0) => a[0] > b[2] + m || a[2] < b[0] - m || a[1] > b[3] + m || a[3] < b[1] - m
/** How deep two bodies are in each other. */
export function overlap(A, B) { let d = 0; if (A.x0 > B.x1 || A.x1 < B.x0 || A.y0 > B.y1 || A.y1 < B.y0) return 0; for (const p of A.parts) for (const q of B.parts) { if (far(p.box, q.box)) continue; const a = gap(p, q); if (a >= 0) continue; const b = gap(q, p); if (b >= 0) continue; d = Math.max(d, -Math.max(a, b)) } return d }

function touch(p, q, key, out) {
  const a = gap(p, q); if (a >= 0) return; const ia = S.i, b = gap(q, p); if (b >= 0) return; const ib = S.i
  const flip = b > a + 0.4, R = flip ? q : p, I = flip ? p : q, i = flip ? ib : ia, nx = R.e[2 * i], ny = R.e[2 * i + 1]
  let k = 0, low = 1e9; for (let j = 0; j < I.n; j++) { const d = I.e[2 * j] * nx + I.e[2 * j + 1] * ny; if (d < low) { low = d; k = j } }
  const k2 = (k + 1) % I.n, i2 = (i + 1) % R.n, tx = -ny, ty = nx, rx = R.v[2 * i], ry = R.v[2 * i + 1], lo = tx * rx + ty * ry, hi = tx * R.v[2 * i2] + ty * R.v[2 * i2 + 1]
  let ax = I.v[2 * k], ay = I.v[2 * k + 1], bx = I.v[2 * k2], by = I.v[2 * k2 + 1], ta = tx * ax + ty * ay, tb = tx * bx + ty * by
  const L = Math.min(lo, hi), M = Math.max(lo, hi)
  for (let e = 0; e < 2; e++) {
    let x = e ? bx : ax, y = e ? by : ay; const t = e ? tb : ta, o = e ? ta : tb
    if ((t < L && o < L) || (t > M && o > M)) continue
    if (Math.abs(tb - ta) > 1e-6) { const want = clamp(t, L, M), f = (want - ta) / (tb - ta); x = mix(ax, bx, f); y = mix(ay, by, f) }
    const d = nx * (x - rx) + ny * (y - ry)
    if (d <= 0) out.push({ key: key * 128 + (flip ? 64 : 0) + (i % 16) * 4 + e, x, y, nx: flip ? -nx : nx, ny: flip ? -ny : ny, d: -d })
  }
}

// ---- a section's worth of stone ------------------------------------------------------------------------------

export const G = 3000 // px/s²
const FRICTION = 0.62, EDGE = 0.85, SPIN = 3.2, FASTEST = 2500
export class Cell {
  constructor(box) { this.box = box; this.bodies = []; this.memory = new Map(); this.gx = 0; this.gy = 1; this.pull = null; this.onhit = null }
  add(b) { this.bodies.push(b); return b }
  drop(b) { const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1); this.stir(b) }
  /** Something has moved: whatever leans on it has to find out. */
  stir(b, m = 7) { for (const o of this.bodies) if (o.kind === 'loose' && o.asleep && o !== b && o.x0 < b.x1 + m && o.x1 > b.x0 - m && o.y0 < b.y1 + m && o.y1 > b.y0 - m) { o.asleep = false; o.rest = 0; this.stir(o, m) } }
  wake() { for (const b of this.bodies) if (b.kind === 'loose') { b.asleep = false; b.rest = 0 } }
  get busy() { return this.bodies.some((b) => b.kind === 'loose' && !b.asleep) }

  step(dt) {
    const L = this.bodies, C = []; let any = false
    for (const b of L) if (b.kind === 'loose' && !b.asleep) { any = true; b.touch = 0; b.deep = 0; b.vx += this.gx * G * dt; b.vy += this.gy * G * dt }
    if (!any) { if (this.memory.size) this.memory.clear(); return false }
    for (let i = 0; i < L.length; i++) {
      const a = L[i]; if (a.kind !== 'loose' || a.asleep) continue
      this.edges(a, C)
      for (let j = 0; j < L.length; j++) {
        const b = L[j]; if (b === a || (b.kind === 'loose' && !b.asleep && b.id < a.id) || a.x0 > b.x1 || a.x1 < b.x0 || a.y0 > b.y1 || a.y1 < b.y0) continue
        const list = []; let k = 0
        for (const p of a.parts) for (const q of b.parts) { k++; if (!far(p.box, q.box)) touch(p, q, (a.id * 8192 + b.id) * 64 + (k % 64), list) }
        for (const c of list) { c.a = a; c.b = b; C.push(c) }
      }
    }
    // a hit wakes what it lands on
    for (const c of C) if (c.b?.kind === 'loose' && c.b.asleep && c.d > 0.2 && Math.abs((c.a.vx) * c.nx + (c.a.vy) * c.ny) > 110) { c.b.asleep = false; c.b.rest = 0 }
    for (const c of C) {
      const { a, b } = c; a.touch++; a.deep = Math.max(a.deep, c.d); if (b) { b.touch = (b.touch || 0) + 1; if (b.kind === 'loose') b.deep = Math.max(b.deep || 0, c.d) }
      c.ax = c.x - a.x; c.ay = c.y - a.y; c.bx = b ? c.x - b.x : 0; c.by = b ? c.y - b.y : 0
      c.ia = a.im; c.ja = a.ii; c.ib = b ? b.im : 0; c.jb = b ? b.ii : 0; c.mu = b ? FRICTION : EDGE
      const an = c.ax * c.ny - c.ay * c.nx, bn = c.bx * c.ny - c.by * c.nx, at = c.ax * c.nx + c.ay * c.ny, bt = c.bx * c.nx + c.by * c.ny
      c.kn = 1 / (c.ia + c.ib + c.ja * an * an + c.jb * bn * bn || 1); c.kt = 1 / (c.ia + c.ib + c.ja * at * at + c.jb * bt * bt || 1)
      const old = this.memory.get(c.key); c.pn = old ? old.pn : 0; c.pt = old ? old.pt : 0
      c.hit = this.speed(c)
      if (old) this.push(c, c.pn * c.nx - c.pt * c.ny, c.pn * c.ny + c.pt * c.nx)
    }
    const pull = this.pull && !this.pull.b.asleep && this.pull.b.kind === 'loose' ? this.pull : null
    for (let n = 0; n < 12; n++) {
      if (pull) { // the visitor's hand: a grip with only so much strength
        const b = pull.b, rx = pull.rx * b.co - pull.ry * b.si, ry = pull.rx * b.si + pull.ry * b.co, dx = pull.vx - (b.vx - b.w * ry), dy = pull.vy - (b.vy + b.w * rx), k = 1 / (b.im + b.ii * (rx * rx + ry * ry) * 0.5), max = b.m * G * 9 * dt
        let jx = pull.jx + dx * k * 0.6, jy = pull.jy + dy * k * 0.6; const l = Math.hypot(jx, jy); if (l > max) { jx *= max / l; jy *= max / l }
        const qx = jx - pull.jx, qy = jy - pull.jy; pull.jx = jx; pull.jy = jy; b.vx += qx * b.im; b.vy += qy * b.im; b.w += (rx * qy - ry * qx) * b.ii
      }
      for (const c of C) {
        const vn = this.speed(c); let p = Math.max(0, c.pn + vn * c.kn), d = p - c.pn; c.pn = p; this.push(c, d * c.nx, d * c.ny)
        const { a, b } = c, ux = a.vx - a.w * c.ay - (b ? b.vx - b.w * c.by : 0), uy = a.vy + a.w * c.ax - (b ? b.vy + b.w * c.bx : 0), vt = -ux * c.ny + uy * c.nx, lim = c.mu * c.pn
        p = clamp(c.pt + vt * c.kt, -lim, lim); d = p - c.pt; c.pt = p; this.push(c, -d * c.ny, d * c.nx)
      }
    }
    if (pull) pull.jx = pull.jy = 0
    this.memory.clear()
    for (const c of C) { this.memory.set(c.key, c); if (c.hit > 240 && this.onhit) this.onhit(c) }
    // out of each other, without giving them any speed for it
    for (const c of C) if (c.d > 0.7) { const k = Math.min(4, 0.22 * (c.d - 0.7)) * c.kn, x = c.nx * k, y = c.ny * k, { a, b } = c; a.x -= x * c.ia; a.y -= y * c.ia; a.ang -= (c.ax * y - c.ay * x) * c.ja; if (b) { b.x += x * c.ib; b.y += y * c.ib; b.ang += (c.bx * y - c.by * x) * c.jb } }
    for (const b of L) {
      if (b.kind !== 'loose' || b.asleep) continue
      if (b.touch) { const k = 7 * dt; b.w = Math.abs(b.w) < k ? 0 : b.w - Math.sign(b.w) * k } // dry friction against turning
      b.w = clamp(b.w, -SPIN, SPIN); const v = Math.hypot(b.vx, b.vy); if (v > FASTEST) { b.vx *= FASTEST / v; b.vy *= FASTEST / v }
      b.x += b.vx * dt; b.y += b.vy * dt; b.ang += b.w * dt; b.place()
      { const q = this.box, X = Math.max(0, q.x0 - b.x0 - 1) - Math.max(0, b.x1 - q.x1 - 1), Y = Math.max(0, q.y0 - b.y0 - 1) - Math.max(0, b.y1 - q.y1 - 1); if (X || Y) { b.x += X; b.y += Y; b.place() } } // the glass does not give
      this.clear(b)
      const still = b.touch && Math.hypot(b.vx, b.vy) < 26 && Math.abs(b.w) < 0.14 && !(pull && pull.b === b)
      b.rest = still ? b.rest + dt : 0
      if (b.rest > (b.deep > 2 ? 1.2 : 0.09)) { b.asleep = true; b.vx = b.vy = b.w = 0 }
    }
    return true
  }
  /** Nor does the ground under words: whatever else is in the way, a block ends up outside it. */
  clear(b) {
    for (const o of this.bodies) if (o.kind === 'slab') for (let n = 0; n < 3; n++) {
      const l = []; if (b.x0 > o.x1 || b.x1 < o.x0 || b.y0 > o.y1 || b.y1 < o.y0) break
      for (const p of b.parts) for (const q of o.parts) if (!far(p.box, q.box)) touch(p, q, 0, l)
      const c = l.sort((p, q) => q.d - p.d)[0]; if (!c || c.d < 1.2) break
      b.x -= c.nx * (c.d - 0.6); b.y -= c.ny * (c.d - 0.6); b.place()
    }
  }
  speed(c) { const { a, b } = c; return (a.vx - a.w * c.ay - (b ? b.vx - b.w * c.by : 0)) * c.nx + (a.vy + a.w * c.ax - (b ? b.vy + b.w * c.bx : 0)) * c.ny }
  push(c, x, y) { const { a, b } = c; a.vx -= x * c.ia; a.vy -= y * c.ia; a.w -= (c.ax * y - c.ay * x) * c.ja; if (b) { b.vx += x * c.ib; b.vy += y * c.ib; b.w += (c.bx * y - c.by * x) * c.jb } }
  /** The edges of the section are the edges of the glass. */
  edges(b, C) {
    const { x0, y0, x1, y1 } = this.box
    for (let s = 0; s < 4; s++) {
      if ((s === 0 && b.x0 > x0) || (s === 1 && b.x1 < x1) || (s === 2 && b.y0 > y0) || (s === 3 && b.y1 < y1)) continue
      const nx = s === 0 ? -1 : s === 1 ? 1 : 0, ny = s === 2 ? -1 : s === 3 ? 1 : 0, at = s === 0 ? -x0 : s === 1 ? x1 : s === 2 ? -y0 : y1, hits = []
      b.parts.forEach((q, k) => { for (let i = 0; i < q.n; i++) { const d = q.v[2 * i] * nx + q.v[2 * i + 1] * ny - at; if (d >= 0) hits.push({ key: -(b.id * 4096 + s * 1024 + (k % 32) * 32 + (i % 32)), x: q.v[2 * i], y: q.v[2 * i + 1], nx, ny, d, a: b, b: null, t: q.v[2 * i] * ny - q.v[2 * i + 1] * nx }) } })
      if (hits.length > 2) { hits.sort((p, q) => p.t - q.t); C.push(hits[0], hits[hits.length - 1]) } else C.push(...hits)
    }
  }
}
