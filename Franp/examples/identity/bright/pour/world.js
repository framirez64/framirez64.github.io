// World: heavy wet paint in a vessel as tall as the page.
//
// The model. Every edge of paint is a front: a line of heavy points. Each point is pulled to the level the paint finds there (weight and body), to its neighbours
// (the skin), and rubs against a thick, incompressible fluid that fills the screen and is solved on a grid. The fronts drive the fluid and the fluid carries the
// fronts, so nothing moves alone. What a body loses in one place has to come out in another. Drops that hang and fall are stacks of slices under surface tension.
// Lengths are CSS pixels, page coordinates unless a name says otherwise. Fixed step, seeded, no libraries.

const C = { sky: '#329bc3', marigold: '#f8b51e', rust: '#bc411f', black: '#101415', white: '#e4e6de', khaki: '#c7c29a', navy: '#263c7b' }
const GROUND = { home: 'marigold', about: 'sky', expertise: 'white', skills: 'white', projects: 'marigold', contact: 'sky' }
const TAU = Math.PI * 2
const LEVEL = 15 // 1/s², how hard paint is pulled back to its level: a slosh of about 1.6 s
const SKIN = 2600 // px²/s² per spacing², how fast a disturbance runs along an edge
const RUB = 5 // 1/s, between a front and the fluid
const CALM = 44 // px kept free round words
const CELL = 14

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t
function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
/** Smooth noise along a line, -1 to 1. */
function noise(seed) { const r = rng(seed), v = Array.from({ length: 512 }, () => r() * 2 - 1); return (x) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return mix(v[i & 511], v[(i + 1) & 511], k) } }

// ---- drawing a shape by hand -------------------------------------------------------------------

/** A smooth curve through control points [x, y, corner?], as even points. The same `counts` give two versions of a shape matching points. */
function curve(P, closed, counts, gap) {
  const n = P.length, spans = closed ? n : n - 1, at = (i) => (closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)])
  const own = counts || [], out = []
  for (let i = 0; i < spans; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), L = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1
    const tan = (p, q, r, k) => { if (k[2]) return [0, 0]; const l0 = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, l1 = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1, tx = (q[0] - p[0]) / l0 + (r[0] - q[0]) / l1, ty = (q[1] - p[1]) / l0 + (r[1] - q[1]) / l1, m = Math.min(l0, l1) * .62 + L * .2; return [tx * m * .62, ty * m * .62] }
    const t0 = tan(a, b, c, b), t1 = tan(b, c, d, c)
    if (!counts) own[i] = Math.max(2, Math.round(L / gap))
    for (let j = 0; j < own[i]; j++) {
      const t = j / own[i], u = t * t, w = u * t, h1 = 2 * w - 3 * u + 1, h2 = w - 2 * u + t, h3 = -2 * w + 3 * u, h4 = w - u
      out.push([h1 * b[0] + h2 * t0[0] + h3 * c[0] + h4 * t1[0], h1 * b[1] + h2 * t0[1] + h3 * c[1] + h4 * t1[1]])
    }
  }
  if (!closed) out.push([P[n - 1][0], P[n - 1][1]])
  return { points: out, counts: own }
}

/** The outline of a band of paint along a middle line of [x, y, half width], with a blunt end. */
function band(M, end = 1) {
  const L = [], R = [], n = M.length
  for (let i = 0; i < n; i++) {
    const a = M[Math.max(0, i - 1)], b = M[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, w = M[i][2]
    L.push([M[i][0] + nx * w, M[i][1] + ny * w, i === 0]); R.push([M[i][0] - nx * w, M[i][1] - ny * w, i === 0])
  }
  const z = M[n - 1], y = M[n - 2], l = Math.hypot(z[0] - y[0], z[1] - y[1]) || 1
  return [...L, [z[0] + (z[0] - y[0]) / l * z[2] * end, z[1] + (z[1] - y[1]) / l * z[2] * end], ...R.reverse()]
}

// ---- a drop on its thread ----------------------------------------------------------------------
// Slices of liquid, top to bottom, each keeping its volume; tension is the slope of the surface area, stretching is resisted implicitly.

class Chain {
  constructor(n, fill) {
    this.n = n; this.vol = new Float64Array(n); this.z = new Float64Array(n + 1); this.v = new Float64Array(n + 1); this.hung = true; this.mouth = 13
    for (const k of ['r', 'dr', 'dc', 'dl', 'b', 'c', 'd']) this[k] = new Float64Array(n + 1)
    let sum = 0
    for (let i = 0; i < n; i++) { const u = (i + .5) / n; sum += this.vol[i] = (.3 + u) * (1 - u ** 4) }
    for (let i = 0; i < n; i++) { this.vol[i] *= fill / sum; const u = this.z[i] / 10; this.z[i + 1] = this.z[i] + this.vol[i] / (Math.PI * 169 * Math.max(.15, 1 - u * u)) }
  }
  get volume() { let s = 0; for (let i = 0; i < this.n; i++) s += this.vol[i]; return s }
  radius(i) { return Math.sqrt(this.vol[i] / (Math.PI * (this.z[i + 1] - this.z[i]))) }
  grow(k) { for (let i = 0; i < this.n; i++) this.vol[i] *= k }
  step(dt, nu, grav) {
    const { n, vol, z, v, r, dr, dc, dl, b, c, d } = this
    for (let i = 0; i < n; i++) { r[i] = this.radius(i); dr[i] = dc[i] = dl[i] = 0 }
    for (let i = 0; i < n - 1; i++) { const dz = (z[i + 2] - z[i]) / 2, e = r[i + 1] - r[i], h = Math.sqrt(dz * dz + e * e) || 1e-6, s = Math.PI * (r[i] + r[i + 1]) / h; dr[i] += Math.PI * h - s * e; dr[i + 1] += Math.PI * h + s * e; dc[i + 1] += s * dz; dc[i] -= s * dz }
    const cap = (i) => { const q = (z[i + 1] - z[i]) / 2, h = Math.sqrt(r[i] * r[i] + q * q); dr[i] += Math.PI * (h + r[i] * r[i] / h); dl[i] += Math.PI * r[i] * q / h / 2 }
    cap(n - 1)
    if (this.hung) { const q = (z[1] - z[0]) / 2, e = r[0] - this.mouth, h = Math.sqrt(q * q + e * e) || 1e-6, s = Math.PI * (r[0] + this.mouth) / h; dr[0] += Math.PI * h + s * e; dl[0] += s * q / 2 } else cap(0)
    let below = 0
    for (let j = 0; j <= n; j++) {
      const m = ((j ? vol[j - 1] : 0) + (j < n ? vol[j] : 0)) / 2; let f = 0, next = 0
      if (j < n) { const len = z[j + 1] - z[j]; f += dl[j] - dr[j] * r[j] / (2 * len) - dc[j] / 2; next = 3 * nu * vol[j] / (len * len) * dt }
      if (j > 0) f -= dl[j - 1] - dr[j - 1] * r[j - 1] / (2 * (z[j] - z[j - 1])) + dc[j - 1] / 2
      b[j] = m + below + next; c[j] = -next; d[j] = m * (v[j] + dt * (1.6e6 * f / m + grav))
      if (j === 0 && this.hung) { b[j] = 1; c[j] = d[j] = 0; below = 0 }
      if (j > 0) { const w = -below / b[j - 1]; b[j] -= w * c[j - 1]; d[j] -= w * d[j - 1] }
      below = next
    }
    v[n] = d[n] / b[n]; for (let j = n - 1; j >= 0; j--) v[j] = (d[j] - c[j] * v[j + 1]) / b[j]
    for (let j = 0; j <= n; j++) z[j] += v[j] * dt
    for (let i = 0; i < n; i++) if (z[i + 1] - z[i] < .03) z[i + 1] = z[i] + .03
  }
  neck() { let at = -1, wide = 0, thin = 2.6; for (let i = this.n - 5; i > 1; i--) { const r = this.radius(i); wide = Math.max(wide, r); if (wide < 3 * r || r > thin * 1.35) continue; thin = Math.min(thin, r); at = i } return thin < 2.6 ? at : -1 }
  split(at) { const part = (a, b, hung) => { const c = Object.create(Chain.prototype); c.n = b - a; c.vol = this.vol.slice(a, b); c.z = this.z.slice(a, b + 1); c.v = this.v.slice(a, b + 1); c.hung = hung; c.mouth = 13; for (const k of ['r', 'dr', 'dc', 'dl', 'b', 'c', 'd']) c[k] = new Float64Array(b - a + 1); return c }; return [part(0, at, true), part(at + 1, this.n, false)] }
  outline(x, y, s) {
    const { n, z } = this, a = [[this.hung ? this.mouth * .86 : 0, z[0] - (this.hung ? 6 : 0)]]
    if (this.hung) a.push([this.mouth, z[0] - 1])
    for (let i = 0; i < n; i++) a.push([Math.min(this.radius(i), 24), (z[i] + z[i + 1]) / 2])
    const out = a.map((p) => [x + p[0] * s, y + p[1] * s]); out.push([x, y + z[n] * s])
    for (let i = a.length - 1; i >= (this.hung ? 0 : 1); i--) out.push([x - a[i][0] * s, y + a[i][1] * s])
    return out
  }
}

// ---- the thick fluid between the fronts --------------------------------------------------------

class Fluid {
  size(w, h) {
    const nx = this.nx = Math.ceil(w / CELL) + 1, ny = this.ny = Math.ceil(h / CELL) + 5, n = this.n = (nx + 2) * (ny + 2)
    this.S = nx + 2; this.oy = 0 // page y of the top row
    for (const k of ['u', 'v', 'a', 'b', 'p', 'div', 'wt', 'mx', 'my', 'wall', 'src']) this[k] = new Float32Array(n)
    this.live = false
  }
  still() { this.u.fill(0); this.v.fill(0); this.p.fill(0); this.live = false }
  follow(scroll) { // the grid rides with the screen, in whole cells
    const to = (Math.floor(scroll / CELL) - 2) * CELL, k = (to - this.oy) / CELL
    if (!k) return
    this.oy = to
    if (Math.abs(k) >= this.ny) return this.still()
    for (const f of [this.u, this.v, this.p]) { if (k > 0) { f.copyWithin(0, k * this.S); f.fill(0, this.n - k * this.S) } else { f.copyWithin(-k * this.S, 0); f.fill(0, 0, -k * this.S) } }
  }
  at(x, y, o) {
    const gx = clamp(x / CELL + .5, 0, this.nx + .99), gy = clamp((y - this.oy) / CELL + .5, 0, this.ny + .99), i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j, k = j * this.S + i, S = this.S
    const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, d = fx * fy, { u, v } = this
    o[0] = u[k] * a + u[k + 1] * b + u[k + S] * c + u[k + S + 1] * d; o[1] = v[k] * a + v[k + 1] * b + v[k + S] * c + v[k + S + 1] * d
  }
  drag(x, y, vx, vy, w) { // a moving front takes the fluid with it
    const gx = x / CELL + .5, gy = (y - this.oy) / CELL + .5, i = gx | 0, j = gy | 0; if (gx < 0 || gy < 0 || i > this.nx || j > this.ny) return
    const fx = gx - i, fy = gy - j, S = this.S, k = j * S + i, { wt, mx, my } = this
    const put = (q, c) => { wt[q] += c; mx[q] += c * vx; my[q] += c * vy }
    put(k, (1 - fx) * (1 - fy) * w); put(k + 1, fx * (1 - fy) * w); put(k + S, (1 - fx) * fy * w); put(k + S + 1, fx * fy * w)
  }
  stir(x, y, r, vx, vy, k) { // a push spread over a soft disc
    const S = this.S, x0 = Math.max(1, ((x - r) / CELL) | 0), x1 = Math.min(this.nx, ((x + r) / CELL + 1) | 0), y0 = Math.max(1, ((y - this.oy - r) / CELL) | 0), y1 = Math.min(this.ny, ((y - this.oy + r) / CELL + 1) | 0)
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const dx = (i - .5) * CELL - x, dy = (j - .5) * CELL + this.oy - y, q = 1 - (dx * dx + dy * dy) / (r * r); if (q <= 0) continue; const c = Math.min(1, k * q * q), m = j * S + i; this.u[m] += (vx - this.u[m]) * c; this.v[m] += (vy - this.v[m]) * c }
    this.live = true
  }
  swell(x, y, r, rate) { // paint coming in (or being pressed away) over a disc, px²/s
    const S = this.S, x0 = Math.max(1, ((x - r) / CELL) | 0), x1 = Math.min(this.nx, ((x + r) / CELL + 1) | 0), y0 = Math.max(1, ((y - this.oy - r) / CELL) | 0), y1 = Math.min(this.ny, ((y - this.oy + r) / CELL + 1) | 0), c = rate / (Math.PI * r * r) * 2
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const dx = (i - .5) * CELL - x, dy = (j - .5) * CELL + this.oy - y, q = 1 - (dx * dx + dy * dy) / (r * r); if (q > 0) this.src[j * S + i] += c * q }
    this.live = true
  }
  step(dt) {
    const { u, v, a, b, p, div, wt, mx, my, wall, src, S, nx, ny } = this
    const rx = dt / CELL
    // what the fronts gave it, thick rubbing, and drag against the glass
    const th = .19, fade = 1 / (1 + 1.1 * dt)
    for (let j = 1; j <= ny; j++) for (let k = j * S + 1, e = k + nx; k < e; k++) {
      const c = wt[k]
      a[k] = ((u[k] + mx[k]) / (1 + c) + th * (u[k - 1] + u[k + 1] + u[k - S] + u[k + S] - 4 * u[k])) * fade
      b[k] = ((v[k] + my[k]) / (1 + c) + th * (v[k - 1] + v[k + 1] + v[k - S] + v[k + S] - 4 * v[k])) * fade
    }
    wt.fill(0); mx.fill(0); my.fill(0)
    // carried by itself
    for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) {
      const k = j * S + i, w = 1 - wall[k]
      if (!w) { u[k] = v[k] = 0; continue }
      const gx = clamp(i - a[k] * rx, .5, nx + .5), gy = clamp(j - b[k] * rx, .5, ny + .5), i0 = gx | 0, j0 = gy | 0, fx = gx - i0, fy = gy - j0, m = j0 * S + i0, w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy
      u[k] = a[m] * w0 + a[m + 1] * w1 + a[m + S] * w2 + a[m + S + 1] * w3; v[k] = b[m] * w0 + b[m + 1] * w1 + b[m + S] * w2 + b[m + S + 1] * w3
    }
    // the sides are walls, top and bottom are open
    for (let j = 0; j <= ny + 1; j++) { const k = j * S; u[k] = -u[k + 1]; v[k] = v[k + 1]; u[k + nx + 1] = -u[k + nx]; v[k + nx + 1] = v[k + nx] }
    for (let i = 0; i < S; i++) { u[i] = u[i + S]; v[i] = v[i + S]; const k = (ny + 1) * S + i; u[k] = u[k - S]; v[k] = v[k - S] }
    // nothing can be squeezed: find the pressure that makes room
    const h = CELL * .5
    for (let j = 1; j <= ny; j++) for (let k = j * S + 1, e = k + nx; k < e; k++) div[k] = (u[k + 1] - u[k - 1] + v[k + S] - v[k - S]) * h - src[k] * CELL * CELL
    for (let it = 0; it < 16; it++) {
      const o = 1.72
      for (let j = 1; j <= ny; j++) for (let k = j * S + 1 + ((j + it) & 1), e = j * S + 1 + nx; k < e; k += 2) p[k] += o * ((p[k - 1] + p[k + 1] + p[k - S] + p[k + S] - div[k]) * .25 - p[k])
      for (let j = 1; j <= ny; j++) { p[j * S] = p[j * S + 1]; p[j * S + nx + 1] = p[j * S + nx] }
    }
    const g = .5 / CELL; let top = 0
    for (let j = 1; j <= ny; j++) for (let k = j * S + 1, e = k + nx; k < e; k++) { if (wall[k]) continue; u[k] = clamp(u[k] - g * (p[k + 1] - p[k - 1]), -2400, 2400); v[k] = clamp(v[k] - g * (p[k + S] - p[k - S]), -2400, 2400); const q = Math.abs(u[k]) + Math.abs(v[k]); if (q > top) top = q }
    src.fill(0); this.live = top > .6
    if (!this.live) this.still()
  }
}

// ---- the world ---------------------------------------------------------------------------------

export function createWorld(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const fluid = new Fluid(), o2 = [0, 0]
  let W = 0, H = 0, docH = 0, dpr = 1, unit = 1, narrow = false, navDoc = 0, menuEnd = 0, pace = 0, rushed = false
  let S = 0, lastS = 0, sections = [], boxes = [], bodies = [], drips = [], order = [], N = 0
  let px, py, vx, vy, hx, hy, ax, ay, nx, ny, tx, ty, iw, mo, soft
  let flood = null, arrival = null, hole = null, held = null, now = 0, quiet = 0, awake = true, energy = 0, ticks = 0, loose = []
  let ms = 0, msStep = 0, msDraw = 0, stepsIn = 0, stepCost = 0, bad = 0, lip = 0, ptr = null
  const sag = new Float64Array(15), sagV = new Float64Array(15)
  const wob = [noise(11), noise(23), noise(37), noise(59)], rand = rng(20)

  // -- composition: every section is painted from the boxes its words leave free --

  function layout(L) {
    W = L.w; H = L.h; docH = L.docH; dpr = Math.min(window.devicePixelRatio || 1, 2)
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr)
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
    narrow = W < 820; unit = clamp(Math.min(W / 1280, H / 760), .62, 1.7)
    const nav = document.querySelector('nav'); menuEnd = document.querySelector('nav li:last-child a')?.getBoundingClientRect().right ?? W; navDoc = nav ? parseFloat(getComputedStyle(nav).marginTop) || 0 : 0
    sections = L.sections.map((s) => ({ ...s, groups: groups(s) })); boxes = L.sections.flatMap((s) => s.solids)
    lip = L.fixed?.length ? Math.max(...L.fixed.map((f) => f.h)) : 44
    fluid.size(W, H); flood = arrival = hole = held = null; loose = []
    paintAll(); S = lastS = clamp(S, 0, Math.max(0, docH - H)); settle(); wake()
  }

  /** Words that sit side by side or close under each other count as one block. */
  function groups(s) {
    const g = []
    for (const b of [...s.solids].sort((a, c) => a.y - c.y)) { const z = g[g.length - 1]; if (z && b.y - z.y1 < 96 && b.kind !== 'row' && z.kind !== 'row') { z.x0 = Math.min(z.x0, b.x); z.x1 = Math.max(z.x1, b.x + b.w); z.y1 = Math.max(z.y1, b.y + b.h) } else g.push({ x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h, kind: b.kind }) }
    for (const b of g) { const a = b.x0 - CALM - 12, c = W - b.x1 - CALM - 12; b.side = c >= a ? 1 : -1; b.room = Math.max(a, c); if (b.room < W * .15) b.room = 0 }
    return g
  }

  const goalX = [0], goalY = [0]
  let make = null, wallX = 0, wallY = 0
  /** Puts a body into the picture. `away` is the same outline as it stands while the visitor is elsewhere on the page. */
  function body(name, colour, ctrl, { away, open = false, ink = 1, rough = 1, z = 0, level = 1, slack = 1, fixed = false, ground = false, seed = name.length * 7 + make.list.length * 13, weight, plain } = {}) {
    const gap = 9 * Math.max(.8, unit), a = curve(ctrl, !open, null, gap)
    const far = (p) => p[2] && (p[0] <= -40 || p[0] >= W + 40 || p[1] < -40 || p[1] > docH + 40)
    a.counts.forEach((c, i) => { if (far(ctrl[i]) && far(ctrl[(i + 1) % ctrl.length])) a.counts[i] = 3 })
    const A = curve(ctrl, !open, a.counts, gap).points, B = away ? curve(away, !open, a.counts, gap).points : null, n = A.length
    let area = 0; for (let i = 0; i < n; i++) { const p = A[i], q = A[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1] }
    const turn = area > 0 ? 1 : -1, k = { name, colour: C[colour] || colour, n, i0: make.n, open, z, level, slack, fixed, ground, q: 0, on: false, y0: 1e9, y1: -1e9, turn, ink }
    const s0 = seed * 17.3, n14 = Math.min(18, n >> 2)
    // noise that meets itself where a closed line closes
    const own = (w) => (x0, i, k) => { const a = w(x0 + i * k), t = open ? 0 : (i - n + n14) / n14; return t > 0 ? mix(a, w(x0 + (i - n) * k), smooth(0, 1, t)) : a }, e = own(wob[seed & 3]), f = own(wob[(seed + 1) & 3])
    for (let i = 0; i < n; i++) {
      const p = A[(i + n - 1) % n], q = A[(i + 1) % n], a0 = open && i === 0 ? A[0] : p, b0 = open && i === n - 1 ? A[n - 1] : q, l = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]) || 1, ux = (b0[1] - a0[1]) / l * turn, uy = -(b0[0] - a0[0]) / l * turn
      const flat = plain?.(A[i][0], A[i][1]) ? 0 : 1, hand = flat * rough * unit * (e(s0, i, .09) * 5.5 + f(s0, i, .31) * 1.3) // the edge a hand would leave
      const X = A[i][0] + ux * hand, Y = A[i][1] + uy * hand
      // heavier where paint hangs, lighter where light would fall, and every now and then the stick leaves the edge
      const lean = .5 + .5 * (uy * .86 + ux * .5), t = i / n
      let w = open ? Math.sin(Math.PI * clamp(t, .004, .996)) ** .45 * (.75 + .35 * e(s0, i, .09)) : (.34 + 1.05 * lean * lean) * (.86 + .4 * e(s0 + 90, i, .07)) + .1 * f(0, i, .9)
      if (weight) w *= weight(X, Y, ux, uy, t)
      make.pts.push(X, Y, B ? B[i][0] - A[i][0] : 0, B ? B[i][1] - A[i][1] : 0, ux, uy, w <= .06 ? 0 : Math.max(.2, w) * 10 * unit * ink, open || !flat ? 0 : f(s0 + 40, i, .06) * 4.5 * unit, .55 + .75 * (e(s0 + 200, i, .035) + 1) / 2)
      k.y0 = Math.min(k.y0, Y, B ? B[i][1] : Y); k.y1 = Math.max(k.y1, Y, B ? B[i][1] : Y)
    }
    make.n += n; make.list.push(k); return k
  }

  function paintAll() {
    make = { n: 0, list: [], pts: [] }; drips = []
    compose()
    N = make.n
    const F = () => new Float32Array(N); px = F(); py = F(); vx = F(); vy = F(); hx = F(); hy = F(); ax = F(); ay = F(); nx = F(); ny = F(); tx = F(); ty = F(); iw = F(); mo = F(); soft = F()
    for (let i = 0, j = 0; i < N; i++, j += 9) { const p = make.pts; hx[i] = p[j]; hy[i] = p[j + 1]; ax[i] = p[j + 2]; ay[i] = p[j + 3]; nx[i] = p[j + 4]; ny[i] = p[j + 5]; iw[i] = p[j + 6]; mo[i] = p[j + 7]; soft[i] = p[j + 8] }
    bodies = make.list; order = [...bodies].sort((a, b) => a.z - b.z)
    for (const b of bodies) { if (b.fixed) continue; for (let i = b.i0, e = i + b.n; i < e; i++) out(hx, hy, i, CALM) }
  }

  /** Words are solid: whatever is inside their calm goes to its nearest side. */
  function out(X, Y, i, m) {
    for (const b of boxes) {
      const x = X[i], y = Y[i]; if (y < b.y - m || y > b.y + b.h + m || x < b.x - m || x > b.x + b.w + m) continue
      let ex = x - clamp(x, b.x, b.x + b.w), ey = y - clamp(y, b.y, b.y + b.h), d = Math.hypot(ex, ey)
      if (d >= m) continue
      if (d < .01) { const l = x - b.x, r = b.x + b.w - x, t = y - b.y, k = b.y + b.h - y, q = Math.min(l, r, t, k); ex = q === l ? -1 : q === r ? 1 : 0; ey = ex ? 0 : q === t ? -1 : 1; X[i] = ex ? (ex < 0 ? b.x - m : b.x + b.w + m) : x; Y[i] = ey ? (ey < 0 ? b.y - m : b.y + b.h + m) : y } else { ex /= d; ey /= d; X[i] += ex * (m - d); Y[i] += ey * (m - d) }
      wallX = ex; wallY = ey; return true
    }
    return false
  }

  function compose() {
    const by = {}; for (const s of sections) by[s.id] = s
    const { home, about, expertise, skills, projects, contact } = by
    if (!contact) return
    const tail = docH + 400
    /** The line where one ground gives way to the next, as control points from left to right. */
    const border = (a, b, amp, seed, lift = 0) => {
      const y0 = a.groups.length ? a.groups[a.groups.length - 1].y1 : a.top + a.height * .8, y1 = b.groups.length ? b.groups[0].y0 : b.top + 100, m = mix(y0, y1, .5 + lift), g = Math.max(0, (y1 - y0) / 2 - CALM - 16), n = 7, P = []
      for (let i = 0; i <= n; i++) P.push([mix(-60, W + 60, i / n), m + clamp(wob[seed & 3](seed * 9 + i * 1.7) * amp, -g, g)])
      P[0][2] = P[n][2] = 1; return P
    }
    const below = (P) => [...P, [W + 60, tail, 1], [-60, tail, 1]]
    const words = (s) => { const g = s.groups; return g.length ? { x0: Math.min(...g.map((k) => k.x0)), x1: Math.max(...g.map((k) => k.x1)), y0: g[0].y0, y1: g[g.length - 1].y1 } : { x0: W * .1, x1: W * .5, y0: s.top + s.height * .3, y1: s.top + s.height * .6 } }

    // the grounds, each lying over the last
    body('home', 'marigold', [[-60, -400, 1], [W + 60, -400, 1], [W + 60, tail, 1], [-60, tail, 1]], { ground: true, ink: 0, z: 0 })
    body('about', 'sky', below(border(home, about, 10, 1)), { ground: true, ink: 0, z: 1 })
    const toSkills = border(about, expertise, H * .05, 2)
    body('expertise', 'white', below(toSkills), { ground: true, z: 2 })

    pour(home, about, words(home))
    river(about, expertise, skills)
    layers(skills, projects)
    pours(projects, contact)
    pool(contact, projects, border, below, words(contact))
  }

  /** Home: the great pour parts round his name. On the right it has landed; on the left its other arm is still on the way down. */
  function pour(home, about, B) {
    const h = home.height, w = W, s1 = about.top, side = Math.min(B.x0, W - B.x1) - CALM - 14
    const P = Math.max(h * .8, B.y1 + CALM + 26)
    if (side > w * .13) {
      const r = B.x1 + CALM + 18, l = B.x0 - CALM - 22, top = Math.min(h * .15, B.y0 - CALM - 26), end = Math.min(h * .74, P - 60)
      const sky = (a) => [[w * .035, -60, 1], [w * .062, h * .14], [w * .052, h * .34], [w * .046, end - h * .14 - a * h * .16], [w * .046 + (l - w * .046) * .5, end - a * h * .2], [l - w * .006, end - h * .15 - a * h * .16], [l - w * .03, h * .38 - a * h * .06], [l + w * .012, h * .2], [w * .36, top * .82], [w * .5, top * .62], [w * .62, top * .9], [r - w * .02, top * 1.5], [r + w * .028 + a * w * .03, h * .4], [r + w * .006 + a * w * .05, h * .58], [r + w * .004 + a * w * .04, P - h * .06], [r - w * .07, P + h * .02 + a * 20], [w * .44, P + h * .03 + a * 26], [w * .27, P + a * 30], [w * .12, P + h * .035 + a * 30], [-60, P + h * .005 + a * 30, 1], [-60, s1 + 120, 1], [w + 60, s1 + 120, 1], [w + 60, -60, 1]]
      body('pour', 'sky', sky(0), { away: sky(1), z: 3, seed: 5, slack: 1.2, weight: (x, y) => (y > s1 - 6 ? 0 : 1.25) })
      const c = (r + w) / 2 + w * .012, q = (w - r) * .27
      const rust = (a) => band([[c + w * .02, -70, q * 1.25], [c + w * .02, h * .16, q * 1.1], [c + w * .008, h * .4, q * (.92 - a * .2)], [c - w * .008, h * .62, q * (.86 - a * .2)], [c - w * .05, P + h * .03, q * .84], [w * .72, h * .925, h * .052], [w * .56, h * .945, h * .043], [w * (.36 + a * .1), h * .94, h * .05]], .9)
      body('rust stream', 'rust', rust(0), { away: rust(1), z: 4, seed: 8, slack: .8 })
      const white = (a) => band([[c - q * .55, -70, 15 * unit], [c - q * .5, h * .18, 17 * unit], [c - q * .52, h * .42, 11 * unit], [c - q * .6, h * .6, 15 * unit * (1 - a * .4)], [c - q * .5 - w * .03, h * .76, 20 * unit]], .8)
      body('white stream', 'white', white(0), { away: white(1), z: 5, seed: 3, ink: .55 })
      body('a', 'black', [[l - w * .06, -40], [l - w * .075, h * .16], [l - w * .098, h * .36], [l - w * .09, h * .5]], { open: true, z: 5, ink: 1.15, seed: 4 })
      body('b', 'black', [[r + w * .05, h * .1], [r + w * .058, h * .36], [r + w * .04, h * .6], [r + w * .012, h * .74], [w * .66, h * .865], [w * .5, h * .885]], { open: true, z: 5, ink: .9, seed: 6 })
    } else { // words from side to side: the pour hangs over them and lies under them
      const lipY = B.y0 - CALM - 14, p = Math.max(B.y1 + CALM + 22, h * .72)
      const sky = (a) => [[-60, -60, 1], [-60, lipY * .5, 1], [w * .12, lipY * .62], [w * .3, lipY * .5], [w * .5, lipY * .46], [w * .64, lipY * .74 - a * 20], [w * .78, lipY - a * 50], [w * .9, lipY * .7 - a * 20], [w + 60, lipY * .5, 1], [w + 60, -60, 1]]
      body('pour', 'sky', sky(0), { away: sky(1), z: 3, seed: 5, weight: () => 1.2 })
      const low = (a) => [[-60, p + h * .03 + a * 20, 1], [w * .15, p + h * .035 + a * 20], [w * .38, p + h * .055 + a * 20], [w * .6, p + h * .03], [w * .8, p + h * .004], [w + 60, p - h * .01, 1], [w + 60, s1 + 120, 1], [-60, s1 + 120, 1]]
      body('low', 'sky', low(0), { away: low(1), z: 3, seed: 9, weight: (x, y) => (y > s1 - 6 ? 0 : 1.2) })
      const top = band([[w * .84, -70, w * .11], [w * .82, lipY * .2, w * .1], [w * .79, lipY * .52, w * .075]], 1.1); body('rust stream', 'rust', top, { z: 4, seed: 8 })
      const rust = band([[w + 90, h * .84, h * .05], [w * .86, h * .855, h * .048], [w * .6, h * .9, h * .036], [w * .3, h * .9, h * .042]], .9); body('rust pool', 'rust', rust, { z: 4, seed: 2 })
    }
  }

  const SEAM = [.44, .34, .3, .33, .42, .52, .55, .47, .33, .22, .2], SLIP = [.05, .1, .17, .2, .16, .09, .07, .12, .2, .19, .1]
  /** One body of rust through three sections: it leans on the sky of About, is squeezed into a column in Expertise, and goes over to feed the layers of Skills. */
  function river(about, expertise, skills) {
    const stops = [], A = about.groups, E = expertise.groups, K = skills.groups[0]; if (!A.length || !E.length || !K) return
    const cut = (s, list, wide) => { const y0 = list[0].y0 - 60, y1 = list[list.length - 1].y1 + 60, side = list[0].room ? list[0].side : 0, x0 = Math.min(...list.map((g) => g.x0)), x1 = Math.max(...list.map((g) => g.x1)); return { s, y0, y1, x0, x1, side, room: side > 0 ? W - x1 : x0, wide } }
    const a = cut(about, A), e = cut(expertise, E), away = W * .3
    const make = (t) => {
      const L = [], R = []
      const lx = a.side ? a.x1 + CALM + 22 : W + 70, room = W - lx, ha = a.y1 - a.y0
      if (a.side) {
        // the long, uneasy edge
        const at = SEAM, n = at.length
        L.push([W + 60, about.top + H * .02, 1], [W * .95, about.top + H * .03], [W * .84, about.top + H * .04]); L.push([lx + room * .56, about.top + H * .06])
        for (let i = 0; i < n; i++) L.push([lx + room * (at[i] * .72 + t * .1), mix(Math.max(a.y0 + 20, about.top + H * .12), a.y1, i / (n - 1))])
        R.push([W + 60, a.y1, 1])
      } else { L.push([W + 70, a.y1 - 10, 1]); R.push([W + 330, a.y1 - 10, 1]) }
      // across, between the words
      const D = e.y0 - a.y1, ex = e.side ? e.x0 - CALM - 22 : -70
      L.push([a.side ? lx - W * .1 : W * .86, a.y1 + D * .13], [W * .4, a.y1 + D * .2], [W * .17, a.y1 + D * .36], [e.side ? W * .055 : -70, a.y1 + D * (e.side ? .78 : .62), !e.side])
      R.push([W * 1.0, a.y1 + D * .5], [W * .72, a.y1 + D * .74], [W * .5, a.y1 + D * .8], [e.side ? ex - W * .012 : -10, e.y0 - 4 + D * (e.side ? 0 : -.1)])
      const he = e.y1 - e.y0
      if (e.side) {
        // the column: how far in from each side of its room, as it stands under pressure
        const inL = [.08, .27, .36, .24, .05, .02, .14], inR = [.03, .0, .12, .33, .4, .22, .06], at = [.1, .27, .4, .56, .7, .84, .97], base = W * .035, wide = ex - base
        at.forEach((q, i) => { L.push([base + wide * mix(inL[i], .2, t), e.y0 + he * q]); R.push([ex - wide * mix(inR[i], .16, t), e.y0 + he * q]) })
      } else { L.push([-330, e.y0, 1], [-330, e.y1, 1]); R.push([-70, e.y0, 1], [-70, e.y1, 1]) }
      const F = K.y0 - 60 - e.y1, kx = K.room ? K.x1 + CALM + 30 : W * .8
      if (!K.room) { // it leaves the screen above the words
        L.push([-70, e.y1 + F * .36, 1], [W * .3, e.y1 + F * .52], [W * .7, e.y1 + F * .82], [W + 70, e.y1 + F * .8, 1]); R.push([20, e.y1 + F * .06], [W * .4, e.y1 + F * .1], [W * .8, e.y1 + F * .34], [W + 70, e.y1 + F * .3, 1]); return [...L, ...R.reverse()] }
      L.push([W * .1, e.y1 + F * .3], [W * .24, e.y1 + F * .66], [W * .42, e.y1 + F * .9], [kx + W * .02, K.y0 + 10]); R.push([ex - W * .02, e.y1 + F * .06], [W * .52, e.y1 + F * .34], [W * .72, e.y1 + F * .3], [W * .93, e.y1 + F * .62], [W * .97, K.y0 + 30])
      const deep = K.y1 + (K.room ? H * .7 : 60); L.push([kx + W * .06, deep, 1]); R.push([W * .95, deep, 1])
      return [...L, ...R.reverse()]
    }
    body('river', 'rust', make(0), { away: make(1), z: 6, seed: 7, slack: 1.2, weight: (x, y) => (y > K.y0 + 30 && x > W * .5 ? .8 : 1.2) })
    if (!a.side) for (let i = 1; i < A.length; i++) {
      const y0 = A[i - 1].y1 + CALM + 9, y1 = A[i].y0 - CALM - 9, h = y1 - y0; if (h < 80) continue
      // two bodies lying against each other, right across the screen
const flip = (P) => (i & 1 ? P : P.map(([x, y, c]) => [W - x, y, c]))
      const under = (t) => [[W + 60, y0 + h * .4, 1], [W * .7, y0 + h * .46], [W * .44, y0 + h * .6], [W * (.24 + t * .2), y0 + h * .82], [W * (.36 + t * .15), y0 + h * .97], [W * .62, y0 + h * .93], [W * .84, y0 + h * .985], [W + 60, y0 + h * .95, 1]]
      body('caught', i & 1 ? 'marigold' : 'rust', flip(under(0)), { away: flip(under(1)), z: 5.5, seed: 12, slack: 1.3 })
      const lean = (t) => [[W + 60, y0, 1], [W * .8, y0 + h * .05], [W * .56, y0 + h * (.2 + t * .08)], [W * .33, y0 + h * (.27 + t * .08)], [W * .14, y0 + h * .46], [-60, y0 + h * .5, 1], [-60, y0 + h * .9, 1], [W * .1, y0 + h * .88], [W * .28, y0 + h * .73], [W * .5, y0 + h * .66], [W * .72, y0 + h * .69], [W * .88, y0 + h * .57], [W + 60, y0 + h * .56, 1]]
      body('lean', i & 1 ? 'rust' : 'marigold', flip(lean(0)), { away: flip(lean(1)), z: 6, seed: 9, slack: 1.2, weight: () => 1.15 })
      body('c', 'black', flip([[W * .94, y0 + h * .2], [W * .76, y0 + h * .27], [W * .6, y0 + h * .4], [W * .36, y0 + h * .47], [W * .22, y0 + h * .62]]), { open: true, z: 7, ink: 1.1, seed: 13 })
    }
    if (a.side) {
      // what two bodies catch between them
      const lx = a.x1 + CALM + 22, room = W - lx, y0 = Math.max(a.y0 + 20, about.top + H * .12), ha = a.y1 - y0
      const seam = (t) => { const P = [[W + 60, about.top - H * .02, 1], [W * .93, about.top - H * .012], [lx + room * .5, about.top + H * .015]], n = SEAM.length; for (let i = 0; i < n; i++) P.push([lx + room * Math.max(.0, (SEAM[i] - SLIP[i] * 1.25) * .72 + t * .16), mix(y0, a.y1, i / (n - 1))]); return [...P, [lx - W * .02, a.y1 + (e.y0 - a.y1) * .16], [W * .5, a.y1 + (e.y0 - a.y1) * .3], [W * .56, a.y1 + (e.y0 - a.y1) * .5, 1], [W + 60, a.y1, 1]] }
      body('caught', 'marigold', seam(0), { away: seam(1), z: 5.5, seed: 12, slack: 1.3, ink: 1.05 })
      body('c', 'black', [[W * .93, about.top + H * .16], [W * .84, y0 + ha * .16], [W * .86, y0 + ha * .34], [W * .93, y0 + ha * .5], [W * .91, y0 + ha * .68], [W * .8, y0 + ha * .86]], { open: true, z: 7, ink: 1.2, seed: 13 })
    }
    if (e.side) {
      const ex = e.x0 - CALM - 22, base = W * .035, wide = ex - base, he = e.y1 - e.y0, X = (u) => base + wide * u, Y = (v) => e.y0 + he * v
      const thread = (a) => band([[X(.5), e.y0 - H * .2, 2], [X(.57), e.y0 - H * .06, wide * .07], [X(.66), Y(.1), wide * .11], [X(.71), Y(.24), wide * .1], [X(.64), Y(.37), wide * (.075 - .02 * a)], [X(.48), Y(.48), wide * (.07 - .02 * a)], [X(.33), Y(.6), wide * (.13 - .04 * a)], [X(.29), Y(.73), wide * (.17 - .06 * a)], [X(.42), Y(.85), wide * (.15 - .05 * a)], [X(.55), Y(.91), wide * .1]], .9)
      body('core', 'marigold', thread(0), { away: thread(1), z: 7, seed: 15, slack: 1.6, level: .8 })
      body('press', 'black', [[X(.3), Y(.0)], [X(.42), Y(.14)], [X(.5), Y(.27)], [X(.42), Y(.39)], [X(.3), Y(.48)]], { open: true, z: 7, ink: 1.2, seed: 31 })
      body('press', 'black', [[X(.6), Y(.5)], [X(.52), Y(.6)], [X(.53), Y(.7)], [X(.63), Y(.8)]], { open: true, z: 7, ink: .9, seed: 37 })
    }
  }

  /** Skills: settled layers, one under each row of words, turned over in one great fold where there is room for it. */
  function layers(skills, projects) {
    const rows = skills.groups.filter((g) => g.kind === 'row'), head = skills.groups[0], P0 = projects.groups[0]; if (!P0) return
    const list = rows.length ? rows : skills.groups.slice(1), n = list.length; if (!n) return
    const room = Math.max(0, W - Math.max(...skills.groups.map((g) => g.x1)) - CALM), wide = room > W * .25, last = list[n - 1].y1
    const cx = wide ? W - room * .5 : W * .62, cy = wide ? list[0].y0 + H * .2 : last + (P0.y0 - last) * .36, R = wide ? Math.min(room * .57, H * .7) : 0
    const turn = (p, a) => { const dx = p[0] - cx, dy = p[1] - cy, d = R ? Math.hypot(dx, dy) / R : 1; if (d >= 1) return p; const q = 1 - d * d, th = -2.75 * q * q * mix(1, .3, a), c = Math.cos(th), s = Math.sin(th); return [cx + dx * c - dy * s, cy + dx * s + dy * c] }
    const gaps = []; for (let i = 0; i < n; i++) gaps.push([i ? list[i - 1].y1 : head === list[0] ? list[0].y0 - 120 : head.y1, list[i].y0])
    const edge = (y, up, seed, amp) => (a) => { const m = Math.round(wide ? 44 : 30), out = []; for (let i = 0; i <= m; i++) { const x = mix(-60, W + 60, i / m), far = wide ? smooth(W - room, W - room * .55, x) : 0, Y = y + wob[seed & 3](seed * 5 + i * 5 / m) * amp * (1 + far) + up * far + (cy - y) * .3 * far; const q = turn([x, Y], a); if (i === 0 || i === m) q[2] = 1; out.push(q) } return out }
    const under = (E, y) => [...E, [W + 60, y, 1], [-60, y, 1]], deep = P0.y0 + 200
    const paint = [['sky'], ['marigold'], ['white', 'rust'], ['khaki'], ['sky', 'navy']]
    let z = 8
    for (let i = 0; i < n; i++) {
      const [g0, g1] = gaps[i], mid = (g0 + g1) / 2, free = Math.max(4, (g1 - g0) / 2 - CALM - 8), [col, seam] = paint[i % paint.length], amp = Math.min(free, 26)
      if (seam) { const t = wide ? 46 * unit : 12; const s = edge(mid - Math.min(free, 11), -t, i * 3 + 2, amp * .6); body('seam' + i, seam, under(s(0), deep), { away: under(s(1), deep), z: z++, seed: i * 3 + 1, ground: true, ink: .9 }); const e = edge(mid + Math.min(free, 11), t, i * 3 + 2, amp * .6); body('layer' + i, col, under(e(0), deep), { away: under(e(1), deep), z: z++, seed: i * 3 + 2, ground: true }) }
      else { const e = edge(mid, 0, i * 3 + 2, amp); body('layer' + i, col, under(e(0), deep), { away: under(e(1), deep), z: z++, seed: i * 3 + 2, ground: true, ink: 1.05 }) }
    }
    // the heavy bottom, and the ground of the next section under it
    const G = P0.y0 - last, thick = Math.min(H * .2, G * .34), top = last + CALM + Math.max(16, (G - thick) * .16)
    const b = edge(top + 22, -30, 21, wide ? 20 : 34)
    const Y = Math.min(top + thick + 24, P0.y0 - CALM - 24), at = [.05, -.12, .1, .3, -.1, .06, -.1, .02]
    const line = at.map((k, i) => [mix(-60, W + 60, i / (at.length - 1)), Math.min(P0.y0 - CALM - 14, Y + k * thick), i === 0 || i === at.length - 1])
    body('projects', 'marigold', [[-60, top + 60, 1], [W + 60, top + 60, 1], [W + 60, docH + 400, 1], [-60, docH + 400, 1]], { z: z++, seed: 22, ground: true, ink: 0 })
    body('bottom', 'rust', [...b(0), ...[...line].reverse()], { away: [...b(1), ...[...line].reverse()], z: 24, seed: 21, ink: 1.2 })
    skills.floor = Y
  }

  /** Projects: three pours from under the layers, one to each project. */
  function pours(projects, contact) {
    const art = [...document.querySelectorAll('#projects article')].map((a) => a.getBoundingClientRect()), off = window.scrollY
    const G = projects.groups, room = Math.min(...G.map((g) => g.x0)) - CALM - 16, wide = room > W * .2, top = (sections.find((s) => s.id === 'skills')?.floor ?? projects.top) - 60
    const starts = art.map((r) => r.top + off), first = (y) => G.find((g) => g.y0 >= y - 4) || G[G.length - 1]
    const cols = ['sky', 'rust', 'white'], n = Math.min(3, starts.length); if (!n) return
    if (wide) {
      const ends = starts.map((y, j) => Math.min(first(y).y1 + H * .1, (starts[j + 1] ?? projects.top + projects.height) - H * .02))
      // one stream of three bodies with shared edges: where one swells the others are pinched. Rust carries it, then white. In shares of the room.
      const o = projects.top, X = (u) => W * .004 + room * u, end = (j) => ends[Math.min(j, n - 1)], V = [-.35, 0, .2, .42, .66, .9, 1.12, 1.36], RL = [.5, .44, .19, -.01, .05, .36, .45, .3], RR = [.8, .74, .57, .56, .86, 1.0, .97, .7], WR = [1.0, 1.0, .93, .82, .93, .97, .99, .94]
      const read = (T, v, late) => { if (v >= 1.36) return mix(T[7], late(v), smooth(1.36, 1.9, v)); let i = 0; while (i < 6 && V[i + 1] < v) i++; return mix(T[i], T[i + 1], smooth(V[i], V[i + 1], v)) }
      const bell = (y, m, r) => Math.exp(-(((y - m) / r) ** 2)), after = (y, e) => smooth(e - H * .1, e + H * .4, y)
      const edges = [
        (y) => [-.4, read(RL, (y - o) / H, (v) => .34 + .12 * Math.sin(v * 3.4)) + .2 + .1 * bell(y, end(0) - H * .22, H * .22)],
        (y) => { const v = (y - o) / H, g = after(y, end(0)); return [read(RL, v, (q) => .24 + .15 * Math.sin(q * 3.1 + .6)) + .16 * bell(y, end(0) - H * .22, H * .3) * (1 - g) - .1 * g, read(RR, v, (q) => .7 + .13 * Math.sin(q * 3.7 + 1.4)) + .04 * g] },
        (y) => { const v = (y - o) / H, g = after(y, end(1)); return [mix(.45, .2 + .13 * Math.sin(v * 3.3), g), mix(read(WR, v, (q) => .92 + .06 * Math.sin(q * 3 + 2)), .74 + .15 * Math.sin(v * 2.8 + 1), g)] }]
      for (let j = 0; j < n; j++) {
        const shape = (a) => {
          const e = end(j) - a * H * .28, y0 = top, y1 = e - H * .2, m = Math.max(4, Math.round((end(j) - top) / (H * .17))), L = [], R = [], q = edges[j]
          for (let i = 0; i <= m; i++) { const f = i / m, y = mix(y0, y1, f), [l, r] = q(mix(y0, end(j) - H * .2, f)), c = (l + r) / 2, k = a * .3; L.push([j ? X(mix(l, c - .17, k)) : -70, y, i === 0 || (!j && i === m)]); R.push([X(mix(r, c + .17, k)), y, i === 0]) }
          const l = j ? L[m][0] : -70, r = R[m][0], w = r - l
          const tip = j ? [[l + w * .02, e - H * .09], [l + w * .27, e - H * .012], [l + w * .52, e], [r - w * .1, e - H * .055]] : [[-70, e - H * .09, 1], [X(.04), e - H * .015], [X(.2), e - H * .005], [r - room * .04, e - H * .09]]
          return [...L, ...tip, ...R.reverse()]
        }
        body('pour' + j, cols[j], shape(0), { away: shape(1), z: [19, 21, 20][j], seed: 31 + j, slack: 1.5, ink: 1.25 })
      }
      const vein = (u, v0, v1, k, seed) => { const P = []; for (let i = 0; i < 8; i++) { const y = o + H * mix(v0, v1, i / 7), [l, r] = edges[1](y); P.push([X(mix(l, r, u + .05 * Math.sin(i))), y]) } body('vein' + seed, 'black', P, { open: true, z: 22, ink: k, seed }) }
      if (n > 1) { vein(.44, .02, .74, 1.6, 41); vein(.72, .62, 1.16, 1.1, 44) }
    } else for (let j = 0; j < n; j++) { // hanging in the open bands
      const g = first(starts[j]), prev = G[G.indexOf(g) - 1], y1 = g.y0 - CALM - 18, y0 = Math.max(prev ? prev.y1 + CALM + 24 : top, y1 - H * .3), s = j & 1 ? 1 : -1, X = (u) => (s < 0 ? u : 1 - u) * W, h = y1 - y0
      if (h < 40) continue
      const shape = (a) => [[X(-.2), y0, 1], [X(.16), y0 + h * .04], [X(.42), y0 + h * .2], [X(.66), y0 + h * (.42 - a * .1)], [X(.84), y0 + h * (.72 - a * .3)], [X(.78), y1 - a * h * .3], [X(.6), y0 + h * (.86 - a * .3)], [X(.4), y0 + h * .72], [X(.18), y0 + h * .74], [X(-.2), y0 + h * .7, 1]]
      body('pour' + j, cols[j], shape(0), { away: shape(1), z: 20, seed: 31 + j, slack: 1.4 })
    }
    if (!wide) { const y1 = G[0].y0 - CALM - 14, h = y1 - top; if (h > 70) [[.2, .62, 'sky'], [.52, 1, 'rust'], [.82, .74, 'white']].forEach(([x, k, c], j) => { const w = W * .105, e = top + 40 + (h - 40 - w) * k; body('tip' + j, c, band([[W * x, top, w * 1.2], [W * x + 4, mix(top, e, .5), w * .82], [W * x - 3, e, w * .95]], 1.05), { z: 20, seed: 51 + j }) }) }
  }

  /** Contact: the vessel has drained. */
  function pool(contact, projects, border, below, B) {
    const s = contact.top, h = contact.height, w = W, free = W - B.x1 - CALM > W * .22, G = projects.groups[projects.groups.length - 1], lowest = G ? G.y1 + CALM + 20 : s - 100
    const T = Math.max(B.y1 + CALM + 30, s + h * .63)
    const x = free ? (B.x1 + CALM + W) / 2 + W * .05 : W * .82, lineY = Math.max(lowest, s - H * .16), low = Math.min(T, ...contact.solids.filter((b) => b.x + b.w > x - CALM - 44).map((b) => b.y)) - CALM, size = free ? clamp((s + h * .8 - s - h * .13) / 108, 1.4, 5) : clamp((low - lineY) / 125, .8, 2.7), reach = free ? s + h * .13 : low - 62 * size, m = 13 * size
    const P = [[-60, lineY, 1], [w * .1, lineY + H * .03], [w * .3, lineY - H * .01], [w * .48, lineY + H * .035], [x - w * .17, Math.min(lineY + H * .06, reach)], [x - m * 2.1, mix(lineY, reach, .5)], [x - m * 1.12, mix(lineY, reach, .84)], [x - m * .95, reach, 1], [x + m * .95, reach, 1], [x + m * 1.1, mix(lineY, reach, .8)], [x + m * 1.9, mix(lineY, reach, .46)], [x + w * .17, lineY + H * .05], [w + 60, lineY + H * .03, 1]].filter((p, i, a) => i === a.length - 1 || p[0] < w + 40)
    body('contact', 'sky', below(P), { z: 30, seed: 61, ground: true, ink: 1.2, weight: (X, Y) => (Math.abs(X - x) < m * 1.3 && Y > reach - 9 ? 0 : 1), plain: (X, Y) => Math.abs(X - x) < m * 1.6 && Y > mix(lineY, reach, .4) })
    const D = s + h - T, bowl = T + D * .45, wide = free ? w * .2 : w * .3, far = free ? T - h * .13 : T
    const p = (a) => { const d = a * h * .16, f = 1 - a * .8; return [[-60, T + D * .2 + d, 1], [free ? w * .1 : w * .04, T + D * .2 + d], [x - wide * (free ? 2.3 : 2.05), T + D * .13 + d], [x - wide * 1.35, T + D * .01 + d], [x - wide * .82, T + D * .06 + d], [x - wide * .42, mix(T, bowl, .74 * f) + d], [x, bowl - a * D * .3 + d], [x + wide * .4, mix(T, bowl, .66 * f) + d], [x + wide * .74, mix(far, T, .55) + d], [x + wide * 1.05, far + d], [w + 130, far + h * .03 + d, 1], [w + 130, docH + 300, 1], [-60, docH + 300, 1]] }
    body('pool', 'rust', p(0), { away: p(1), z: 31, seed: 63, slack: 1.2, ink: 1.45 })
    // what fell before lies in it, bent round the same hollow
    const sunk = (a) => { const d = a * h * .1; return [[x - wide * 2.15, T + D * .56 + d], [x - wide * 1.9, T + D * .4 + d], [x - wide * 1.3, T + D * .27 + d], [x - wide * .8, T + D * .38 + d], [x - wide * .38, bowl + D * .15 + d], [x, bowl + D * .2 + d], [x + wide * .42, bowl + D * .08 + d], [x + wide * .85, T + D * .16 + d], [w + 130, far + D * .3 + d, 1], [w + 130, T + D * .74 + d, 1], [x + wide * .75, T + D * .74 + d], [x + wide * .3, bowl + D * .45 + d], [x - wide * .1, bowl + D * .49 + d], [x - wide * .6, T + D * .82 + d], [x - wide * 1.2, T + D * .7 + d], [x - wide * 1.8, T + D * .72 + d]] }
    body('sunk', 'marigold', sunk(0), { away: sunk(1), z: 32, seed: 65, slack: 1.5, level: .7 })
    if (T - reach > 150 && reach > lineY + 6) drip(x, reach, size, 'marigold', free ? { full: 17500, every: 5 } : { full: 15500, stays: true })
  }

  // -- the state between frames --

  function target(i, mid, reach) { const g = smooth(.42, 1.02, Math.abs(hy[i] - mid) / reach); tx[i] = hx[i] + ax[i] * g; ty[i] = hy[i] + ay[i] * g }
  function settle() {
    lastS = S; for (const b of bodies) if (b.fixed) rideTo(b, lipAt(S))
    for (let i = 0, m = S + H / 2; i < N; i++) { target(i, m, H); px[i] = tx[i]; py[i] = ty[i]; vx[i] = vy[i] = 0 }
    fluid.still(); fluid.follow(S); walls(); for (const d of drips) d.reset()
  }
  const lipAt = (s) => s + mix(-lip - 50, 0, smooth(navDoc * .55, navDoc * .98, s))
  function rideTo(b, y) { const d = y - (b.ride || 0); if (!d) return; b.ride = y; for (let i = b.i0, e = i + b.n; i < e; i++) { hy[i] += d; py[i] += d }; b.y0 += d; b.y1 += d }
  function wake() { quiet = 0; awake = !reduced }
  /** Without motion: the settled picture for wherever the page is. */
  function pose(scroll) { S = scroll; for (const b of bodies) b.on = b.y1 > S - H * .4 && b.y0 < S + H * 1.4; settle() }

  function walls() {
    fluid.wall.fill(0)
    for (const b of boxes) {
      if (b.y > S + H + 40 || b.y + b.h < S - 40) continue
      const i0 = clamp(Math.round((b.x - 14) / CELL) + 1, 1, fluid.nx), i1 = clamp(Math.round((b.x + b.w + 14) / CELL), 1, fluid.nx), j0 = clamp(Math.round((b.y - 14 - fluid.oy) / CELL) + 1, 1, fluid.ny + 1), j1 = clamp(Math.round((b.y + b.h + 14 - fluid.oy) / CELL), 0, fluid.ny)
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fluid.wall[j * fluid.S + i] = 1
    }
  }

  function inside(b, x, y) { let c = false; for (let i = b.i0, e = i + b.n, j = e - 1; i < e; j = i++) if ((py[i] > y) !== (py[j] > y) && x < (px[j] - px[i]) * (y - py[i]) / (py[j] - py[i]) + px[i]) c = !c; return c }
  /** The bodies at a place, uppermost first. */
  function under(x, y) { const a = []; for (let k = order.length - 1; k >= 0; k--) { const b = order[k]; if (b.on && !b.open && inside(b, x, y)) a.push(b) } return a }
  const roomAt = (x, y) => { let d = 1e9; for (const b of boxes) d = Math.min(d, Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h))); return d }

  function step(dt, input) {
    if (reduced) { if (input.scroll !== S) pose(input.scroll); awake = false; return }
    const t0 = performance.now(); now += dt; ticks++; ptr = input.pointer
    const view = flood ? flood.scroll : input.scroll
    S = view; pace = input.vel
    let ds = S - lastS; lastS = S
    if (ds) wake()
    const p = ptr, X = p.x, Y = p.y + S, speed = Math.hypot(p.vx, p.vy)
    if (p.down || speed > 4 || flood || arrival || held) wake()
    if (!awake) return
    if (ds) { fluid.follow(S); walls(); for (const b of bodies) if (b.fixed) rideTo(b, lipAt(S)) } else if (ticks % 60 === 1) walls()
    const mid = S + H / 2, sway = clamp((flood || arrival ? 0 : input.vel) * 3.2, -5200, 5200), idle = Math.max(0, 1 - quiet / 11), still = p.on && !p.down ? smooth(.5, 3.4, p.still) * (p.still < 9 ? 1 : Math.max(0, 1 - (p.still - 9) / 2)) : 0

    if (p.on && !flood) {
      if (speed > 6 && !held?.on) { const fast = smooth(500, 2600, speed), r = (74 + 80 * fast) * Math.max(.7, unit), k = 1.15 + .5 * fast; fluid.stir(X, Y, r, clamp(p.vx * k, -1900, 1900), clamp(p.vy * k, -1900, 1900), .2 + .3 * fast) }
      if (speed > 1500 && ticks % 5 === 0) fling(X, Y, p.vx, p.vy)
    }
    if (held && !held.on && Math.hypot(X - held.x, Y - held.y) > 9) held.on = true
    if (held?.on && hole) { hole.want = 0; hole.r *= .88; if (Math.abs(hole.r) < 2) hole = null }
    if (hole) press(dt, p, X, Y)

    if (arrival) { const a = arrival; a.t += dt; a.R = a.R0 * (1 - Math.min(1, a.t / a.time)) ** 2.1; if (a.t > a.time + .5) arrival = null }
    const pull = LEVEL + (arrival ? 150 * (1 - smooth(arrival.time * .7, arrival.time + .5, arrival.t)) : 0), rub = arrival ? 14 : RUB
    const skin = SKIN / 81, pinch = hole?.body ? clamp(hole.r / (108 * unit), -.35, 1) : 0
    let e = 0, moving = 0
    for (const b of bodies) {
      b.on = b.y1 > S - H * .4 && b.y0 < S + H * 1.4
      if (!b.on) { if (b.was) { b.was = false } continue }
      const i0 = b.i0, n = b.n, i1 = i0 + n
      if (!b.was) { b.was = true; for (let i = i0; i < i1; i++) { target(i, mid, H); if (py[i] !== py[i] || !arrival) { px[i] = tx[i]; py[i] = ty[i]; vx[i] = vy[i] = 0 } } }
      // where the paint belongs just now
      let lost = 0, seen = 0
      for (let i = i0; i < i1; i++) {
        if (b.fixed) { tx[i] = hx[i]; ty[i] = hy[i] } else target(i, mid, H)
        if (arrival && !b.fixed) { const dx = tx[i] - arrival.x, dy = ty[i] - arrival.y, d2 = dx * dx + dy * dy + 1, m = Math.sqrt(1 + arrival.R * arrival.R / d2); tx[i] = arrival.x + dx * m; ty[i] = arrival.y + dy * m }
        if (idle > 0) { const a = Math.sin(now * .9 + hx[i] * .006 + hy[i] * .004 + b.i0) * 3.2 * idle * soft[i] * unit; tx[i] += nx[i] * a; ty[i] += ny[i] * a }
        if (still > 0) { const dx = X - tx[i], dy = Y - ty[i], d = Math.hypot(dx, dy) + 1; if (d < 260) { const q = 1 - d / 260, c = Math.min(d * .7, 46 * q * (2 - q)) * still * b.slack; tx[i] += dx / d * c; ty[i] += dy / d * c } }
        if (pinch) { const dx = hole.x - tx[i], dy = hole.y - ty[i], d = Math.hypot(dx, dy) + 1, R = 300 * unit; if (d < R) { const q = 1 - (d / R) ** 2, c = d * .74 * pinch * q; tx[i] += dx / d * c; ty[i] += dy / d * c * .35 } }
        if (ty[i] > S - 80 && ty[i] < S + H + 80) { const dn = (px[i] - tx[i]) * nx[i] + (py[i] - ty[i]) * ny[i]; lost += dn; seen++ }
      }
      b.q = seen > 20 && !b.open && !b.ground ? clamp(-lost / seen, -90, 90) + (b.press || 0) : 0
      const K = pull * b.level, q = b.q * 34
      for (let i = i0; i < i1; i++) {
        const near = py[i] > S - 160 && py[i] < S + H + 160
        const l = i > i0 ? i - 1 : b.open ? i : i1 - 1, r = i < i1 - 1 ? i + 1 : b.open ? i : i0
        const dx = px[i] - tx[i], dy = py[i] - ty[i]
        let fx = -K * dx + skin * (px[l] - tx[l] - 2 * dx + px[r] - tx[r]) + q * nx[i], fy = -K * dy + skin * (py[l] - ty[l] - 2 * dy + py[r] - ty[r]) + q * ny[i]
        fx += 7 * (vx[l] - 2 * vx[i] + vx[r]); fy += 7 * (vy[l] - 2 * vy[i] + vy[r])
        if (!b.fixed) fy += sway * soft[i] * .5
        if (hole && !hole.body && hole.r > 2) { const ex = px[i] - hole.x, ey = py[i] - hole.y, d = Math.hypot(ex, ey) + .01, R = hole.r * 1.25 + 10; if (d < R) { const c = 520 * (R - d) / d; fx += ex * c; fy += ey * c } }
        if (near) {
          fluid.at(px[i], py[i], o2)
          const w = 1 / (1 + rub * dt), ox = vx[i], oy = vy[i]
          vx[i] = (ox + (fx + rub * o2[0]) * dt) * w; vy[i] = (oy + (fy + rub * o2[1]) * dt) * w
          fluid.drag(px[i], py[i], vx[i], vy[i], .075)
        } else { vx[i] = (vx[i] + fx * dt) / (1 + rub * dt); vy[i] = (vy[i] + fy * dt) / (1 + rub * dt) }
        e = Math.max(e, Math.abs(vx[i]) + Math.abs(vy[i])); if (!near) continue
      }
      if (held?.on) hold(b, dt, X, Y)
      for (let i = i0; i < i1; i++) {
        const s = Math.hypot(vx[i], vy[i]); if (s > 3000) { vx[i] *= 3000 / s; vy[i] *= 3000 / s }
        px[i] += vx[i] * dt; py[i] += vy[i] * dt
        if (px[i] !== px[i] || py[i] !== py[i]) { bad++; px[i] = tx[i]; py[i] = ty[i]; vx[i] = vy[i] = 0 }
        if (!b.fixed && !arrival && py[i] > S - 60 && py[i] < S + H + 60) { if (out(px, py, i, CALM - 4)) { const c = vx[i] * wallX + vy[i] * wallY; if (c < 0) { vx[i] -= c * wallX; vy[i] -= c * wallY } } }
      }
      moving = Math.max(moving, e)
      b.press = (b.press || 0) * (1 - 6 * dt)
    }
    if (ticks & 1) { if (fluid.live || moving > 1) { fluid.live = true; fluid.step(dt * 2) } else { fluid.wt.fill(0); fluid.mx.fill(0); fluid.my.fill(0) } }
    for (const d of drips) d.step(dt, p, X, Y)
    for (let i = loose.length - 1; i >= 0; i--) fly(loose[i], dt) || loose.splice(i, 1)
    for (let i = 0; i < 15; i++) { const d = sag[i], l = sag[Math.max(0, i - 1)], r = sag[Math.min(14, i + 1)]; sagV[i] = (sagV[i] + (clamp(sway * .06, -260, 260) - 60 * d + 220 * (l + r - 2 * d)) * dt) / (1 + 5 * dt); sag[i] = clamp(d + sagV[i] * dt, -9, 9) }
    if (flood) spread(dt, input)
    energy = moving
    quiet += dt
    if (quiet > 11.5 && moving < 1.2 && !loose.length && !drips.some((d) => d.busy) && !hole && (!p.on || p.still > 11.2) || quiet > 14) { awake = false; fluid.still(); vx.fill(0); vy.fill(0) }
    stepCost += performance.now() - t0; stepsIn++
  }

  // -- pressing and holding --

  function press(dt, p, X, Y) {
    const h = hole
    if (p.down && h.by === 'hand' && !held?.on) { h.want = Math.min(h.max, (34 + 74 * (1 - Math.exp(-p.held / .9))) * Math.max(.75, unit)); h.x += (X - h.x) * 4 * dt; h.y += (Y - h.y) * 4 * dt; if (!h.body) h.want = Math.min(h.want * .8, Math.max(0, roomAt(h.x, h.y) - CALM)) } else h.want = 0
    const a = (h.want - h.r) * (h.want ? 150 : 90) - h.v * (h.want ? 18 : 7); h.v += a * dt; const was = h.r; h.r = Math.max(h.body ? -30 : 0, h.r + h.v * dt)
    const rate = Math.PI * (h.r * h.r - was * was) / dt; if (!h.body) fluid.swell(h.x, h.y, Math.max(60, h.r * 1.5), clamp(rate, -9e5, 9e5) * .8)
    if (h.body) h.body.press = clamp(h.r * .3, -10, 34)
    if (!h.want && Math.abs(h.r) < 1.5 && Math.abs(h.v) < 12) hole = null
    wake()
  }
  function hold(b, dt, X, Y) {
    const L = 210 * unit; for (const w of boxes) { const l = X - w.x + 120, q = w.x + w.w + 120 - X, t = Y - w.y + 120, m = w.y + w.h + 120 - Y; if (l > 0 && q > 0 && t > 0 && m > 0) { const k = Math.min(l, q, t, m); if (k === l) X -= l; else if (k === q) X += q; else if (k === t) Y -= t; else Y += m } }
    let gx = X - held.x, gy = Y - held.y; const g = Math.hypot(gx, gy) || 1, m = L * Math.tanh(g / L) / g; gx *= m; gy *= m
    for (let i = b.i0, e = i + b.n; i < e; i++) { const w = held.w[i]; if (!w) continue; const k = 170 * w * dt; goalX[0] = held.px[i] + gx * w; goalY[0] = held.py[i] + gy * w; const c = out(goalX, goalY, 0, CALM + 4) ? k * .2 : k; vx[i] = (vx[i] + (goalX[0] - px[i]) * c) / (1 + 14 * w * dt); vy[i] = (vy[i] + (goalY[0] - py[i]) * c) / (1 + 14 * w * dt) }
  }
  function grab(x, y) {
    if (flood || reduced) return false
    const Y = y + S; if (roomAt(x, Y) < 24) return false
    let best = 1e9, body = null; const on = under(x, Y)[0]
    for (const b of bodies) { if (!b.on || b.fixed || b.open) continue; for (let i = b.i0, e = i + b.n; i < e; i++) { const d = Math.hypot(px[i] - x, py[i] - Y); if (d < best) { best = d; body = b } } }
    if (best > (on && !on.ground ? 190 : 56) * Math.max(.8, unit)) return false
    const r = Math.max(270 * unit, best * 1.6), w = new Float32Array(N); let any = false
    for (const b of bodies) if (b.on && !b.fixed) for (let i = b.i0, e = i + b.n; i < e; i++) { const d = Math.hypot(px[i] - x, py[i] - Y); if (d < r) { const q = 1 - (d / r) ** 2; w[i] = q * q; any = true } }
    if (!any) return false
    held = { body, x, y: Y, w, px: px.slice(), py: py.slice(), on: false }; wake(); return true
  }

  // -- drops that hang, drops that fly --

  /** A drop of `colour` on its thread below (x, y), `s` pixels to its unit. It hangs at `full` of what it can carry, and lets go when more comes. */
  function drip(x, y, s, colour, { full = 13500, every = 0, stays = false } = {}) {
    const root = []; for (let i = 0, j = 0; i < make.n; i++, j += 9) if (Math.hypot(make.pts[j] - x, (make.pts[j + 1] - y) * 2) < 15 * s && make.list[make.list.length - 3]?.i0 <= i) root.push(i)
    let left = -1, right = -1; for (const i of root) { const j = i * 9, q = Math.abs(make.pts[j + 1] - (y - 10)); if (q > 9) continue; if (make.pts[j] < x) { if (left < 0 || q < Math.abs(make.pts[left * 9 + 1] - (y - 10))) left = i } else if (right < 0 || q < Math.abs(make.pts[right * 9 + 1] - (y - 10))) right = i }
    const d = { left, right, x, y, s, x0: x, y0: y, colour: C[colour], hang: null, fall: null, wait: every, busy: false, top: y }
    d.reset = () => { // start as heavy as the neck can really carry: one still falling after this long would freeze as a thread in a still picture
      for (let f = .98; f > .3; f -= .08) { d.hang = new Chain(26, full * f); for (let i = 0; i < 2600; i++) d.hang.step(1 / 7000, 900, 5200); let top = 0; for (const v of d.hang.v) top = Math.max(top, Math.abs(v)); if (top < 40) break }
      d.fall = null; d.hang.v.fill(0); d.calm = true }
    d.touch = () => { d.wait = Math.min(d.wait, 0) }
    d.step = (dt, p, X, Y) => {
      if (d.y > S + H * 1.3 || d.y < S - H * .5) return
      let ox = 0, oy = 0; for (const i of root) { ox += px[i] - hx[i]; oy += py[i] - hy[i] } if (root.length) { x = d.x = d.x0 + ox / root.length; y = d.y = d.y0 + oy / root.length }
      const near = p.on && Math.hypot(X - x, Y - y - 40 * s) < 150 * unit
      d.busy = false
      let vol = d.hang.volume, want = full
      if (near && (p.still > .6 || p.down)) want = stays ? full * 1.12 : 26000
      if (d.wait > 0 && quiet < 9) { d.wait -= dt; if (d.wait <= 0) { d.wait = 0; d.let = true } }
      if (d.let) want = 26000
      if (Math.abs(vol - want) > 40 || !d.calm) {
        d.busy = true
        const next = vol + clamp(want - vol, -16000 * dt, (want > full ? 15000 : 7000) * dt); d.hang.grow(next / vol)
        let top = 0; const n = 38, h = dt * .62 / n; for (let i = 0; i < n; i++) d.hang.step(h, next < full * .9 ? 1200 : 420, 5200)
        for (let i = 0; i <= d.hang.n; i++) top = Math.max(top, Math.abs(d.hang.v[i])); d.calm = top < 3 && Math.abs(next - want) < 60
        if (!d.fall) { const at = d.hang.neck(); if (at > 0) { const [a, b] = d.hang.split(at); const v = a.volume; d.hang = new Chain(26, Math.max(900, v)); d.fall = b; d.let = false; d.calm = false; d.fallTo = surface(x, y - S + b.z[0] * s + 60, true) } }
      }
      if (d.fall) {
        d.busy = true; const n = 30, h = dt * .62 / n; for (let i = 0; i < n; i++) d.fall.step(h, 900, 5200)
        const tip = y + d.fall.z[d.fall.n] * s, goal = (d.fallTo ?? H + 200) + S
        if (tip > goal + 26 * s) { const m = d.fall; let v = 0; for (let i = 0; i <= m.n; i++) v += m.v[i]; v = v / (m.n + 1) * s * .62; splash(x, goal, m.volume ** .333 * .8 * s, v); d.fall = null }
        else if (tip > S + H + 300) d.fall = null
      }
    }
    drips.push(d); return d
  }

  /** Something heavy goes into the liquid: a cavity, a wave to both sides, and whatever it was made of has to find room. */
  function splash(x, y, r, v) {
    fluid.stir(x, y + r * .6, r * 3, 0, clamp(v * .7, -1500, 1500), .7); fluid.swell(x, y + r, r * 2.4, r * r * 60)
    for (const b of bodies) { if (!b.on || b.fixed) continue; for (let i = b.i0, e = i + b.n; i < e; i++) { const d = Math.hypot(px[i] - x, (py[i] - y) * 1.2) / (r * 3.2); if (d < 1) { const q = (1 - d * d) ** 2; vy[i] += v * .4 * q } else if (d < 2) vy[i] -= v * .16 * Math.sin((d - 1) * Math.PI) } }
    wake()
  }

  function fling(X, Y, ux, uy) {
    if (loose.length > 7) return
    for (const b of bodies) {
      if (!b.on || b.fixed || b.open) continue
      for (let i = b.i0, e = i + b.n; i < e; i += 3) {
        if (Math.hypot(px[i] - X, py[i] - Y) > 26) continue
        if (ux * nx[i] + uy * ny[i] < 300 || roomAt(px[i], py[i]) < 90) return
        const l = Math.hypot(ux, uy), r = (7 + rand() * 15) * unit, v = Math.min(1100, l * .42) * (.7 + rand() * .5)
        loose.push({ x: px[i], y: py[i], vx: ux / l * v, vy: uy / l * v - 180, r, colour: b.colour, body: b, t: 0 }); return
      }
    }
  }
  function fly(d, dt) {
    d.t += dt; d.vy += 2300 * dt; d.x += d.vx * dt; d.y += d.vy * dt
    if (roomAt(d.x, d.y) < CALM + d.r - 8) { d.r -= 90 * dt; d.vx *= 1 - 8 * dt; d.vy = Math.min(d.vy, 60) }
    if (d.r < 2 || d.x < -40 || d.x > W + 40 || d.y > S + H + 60) return false
    if (d.t > .16 && d.vy > 0 && inside(d.body, d.x, d.y + d.r * .3)) { splash(d.x, d.y, d.r * 1.3, Math.min(700, d.vy) * .6); return false }
    return true
  }

  // -- the flood that carries a visitor to another section --

  const EDGE = 132
  function open(x, y, to, r0) {
    const lobes = (count) => { const at = Array.from({ length: count }, (_, i) => (i + .2 + rand() * .6) / count * TAU), size = at.map(() => .45 + rand() * .55); return (a) => { let best = 0; for (let i = 0; i < count; i++) { const g = Math.abs((a - at[i] + Math.PI * 3) % TAU - Math.PI) / (TAU / count); best = Math.max(best, size[i] * Math.sqrt(Math.max(0, 1 - g * g))) } return best } }
    const big = lobes(5), small = lobes(13), f = { x, y, to, colour: C[GROUND[to]], t: 0, r: new Float64Array(EDGE), v: new Float64Array(EDGE), ease: new Float64Array(EDGE), scroll: S, under: flood }
    for (let i = 0; i < EDGE; i++) { const a = i / EDGE * TAU; f.ease[i] = .82 + .55 * big(a) + .2 * small(a); f.r[i] = r0; f.v[i] = 620 * (.7 + .5 * small(a)) }
    f.reach = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)); const k = 5, time = .36; f.push = f.reach * k / (time - (1 - Math.exp(-k * time)) / k); f.pts = new Float64Array(EDGE * 2)
    if (f.under) f.under.under = null
    flood = f; hole = held = null
  }
  function spread(dt, input) {
    const f = flood; f.t += dt; const feed = f.push * smooth(.03, .1, f.t); let last = f.r[EDGE - 1], first = f.r[0], full = true
    for (let i = 0; i < EDGE; i++) {
      const next = i < EDGE - 1 ? f.r[i + 1] : first, pull = 460 * (last - 2 * f.r[i] + next); last = f.r[i]
      f.v[i] += (feed * f.ease[i] + pull - 5 * f.v[i]) * dt; f.r[i] += f.v[i] * dt
      const a = i / EDGE * TAU, flat = mix(.42, 1, smooth(0, f.reach * .45, f.r[i])), X = f.x + Math.cos(a) * f.r[i], Y = f.y + Math.sin(a) * f.r[i] * flat; f.pts[i * 2] = X; f.pts[i * 2 + 1] = Y
      if (X > -14 && X < W + 14 && Y > -14 && Y < H + 14) full = false
    }
    const mean = f.r[0] + f.r[33] + f.r[66] + f.r[99], R = mean / 4 // the old picture is heaped up ahead of it
    for (const b of bodies) { if (!b.on || b.fixed) continue; for (let i = b.i0, e = i + b.n; i < e; i++) { const dx = px[i] - f.x, dy = py[i] - S - f.y, d = Math.hypot(dx, dy) + 1; if (d < R + 70) { const c = Math.min(26000, 260 * (R + 70 - d)) * dt / d; vx[i] += dx * c; vy[i] += dy * c } } }
    if (full || f.t > 1.1) land(input.scroll, f.to)
    wake()
  }
  /** Covered: the page has moved on underneath, and the new picture comes back in from where everything was pushed to. */
  function land(scroll, id) {
    flood = null; S = lastS = scroll; fluid.still(); fluid.follow(S); walls(); loose = []
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const b of boxes) if (b.y < S + H && b.y + b.h > S) { x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x + b.w); y0 = Math.min(y0, Math.max(S, b.y)); y1 = Math.max(y1, Math.min(S + H, b.y + b.h)) }
    if (x0 > x1) { x0 = 0; x1 = W; y0 = S; y1 = S + H }
    // It opens from a spot that is the flood's own colour in the new picture, as near the words as there is one. From inside a band of another colour, that band would swell
    // over the whole screen and the flood would seem to change its mind.
    let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, best = 1e9; const own = C[GROUND[id]], wide = 30 * unit
    for (const b of bodies) if (!b.fixed) for (let i = b.i0, e = i + b.n; i < e; i++) { target(i, S + H / 2, H); px[i] = tx[i]; py[i] = ty[i] }
    const colourAt = (x, y) => { for (let k = order.length - 1; k >= 0; k--) { const b = order[k]; if (!b.open && !b.fixed && inside(b, x, y)) return b.colour } return null }
    const mx = cx, my = cy
    for (let r = 0; r < 14; r++) for (let c = 0; c < 14; c++) {
      const x = W * (c + .5) / 14, y = S + H * (r + .5) / 14, far = Math.hypot(x - mx, y - my); if (far >= best) continue
      if (colourAt(x, y) === own && colourAt(x - wide, y) === own && colourAt(x + wide, y) === own && colourAt(x, y - wide) === own && colourAt(x, y + wide) === own) { best = far; cx = x; cy = y }
    }
    arrival = { x: cx, y: cy, t: 0, time: .56, R0: Math.hypot(W, H) * .7 }; arrival.R = arrival.R0
    for (const b of bodies) { if (b.fixed) { rideTo(b, lipAt(S)); continue } b.was = true; for (let i = b.i0, e = i + b.n; i < e; i++) { target(i, S + H / 2, H); const dx = tx[i] - arrival.x, dy = ty[i] - arrival.y, m = Math.sqrt(1 + arrival.R ** 2 / (dx * dx + dy * dy + 1)); px[i] = arrival.x + dx * m; py[i] = arrival.y + dy * m; vx[i] = vy[i] = 0 } }
    for (const d of drips) d.reset()
  }
  function settled() {
    if (flood) return false
    if (!arrival) return true
    if (arrival.t < arrival.time * .8) return false
    for (const b of bodies) { if (!b.on || b.fixed || b.open) continue; for (let i = b.i0, e = i + b.n; i < e; i += 2) for (const w of boxes) if (px[i] > w.x - 12 && px[i] < w.x + w.w + 12 && py[i] > w.y - 12 && py[i] < w.y + w.h + 12) return false }
    return true
  }

  function event(name, d = {}) {
    if (reduced) return
    wake()
    if (name === 'press') { held = null; if (flood || roomAt(d.x, d.y + S) < CALM + 18) return; const a = under(d.x, d.y + S), top = a[0], below = a.find((b) => b.colour !== top?.colour); if (top?.fixed) return; hole = { by: 'hand', x: d.x, y: d.y + S, r: 0, v: 0, want: 0, max: 150 * unit, body: top && !top.ground ? top : null, colour: below ? below.colour : top?.colour === C.white ? C.khaki : C.white } }
    else if (name === 'release') { if (held) { const h = held; held = null; if (h.on) for (let i = 0; i < N; i++) if (h.w[i]) { vx[i] += clamp(d.vx || 0, -900, 900) * h.w[i] * .5; vy[i] += clamp(d.vy || 0, -900, 900) * h.w[i] * .5 } } }
    else if (name === 'impact') { const y = d.y + (flood ? flood.scroll : S); splash(d.x, y, clamp(d.r || 20, 4, 60), clamp(d.vy || 900, 0, 1500) * (d.main ? 1 : .35)); if (d.main) open(d.x, d.y, d.to, d.r || 20) }
    else if (name === 'arrive' && d.still) { flood = arrival = hole = held = null; S = d.scroll ?? window.scrollY; settle() }
  }

  /** The first surface at or below viewport height `y` in column `x`, as it is now. */
  function surface(x, y, falling) {
    let best = null; const Y = y + S
    for (const b of bodies) { if (!b.on || b.open || (b.fixed && !falling)) continue; if (b.fixed) continue; for (let i = b.i0, e = i + b.n, j = e - 1; i < e; j = i++) { if ((px[i] > x) === (px[j] > x)) continue; const c = py[j] + (py[i] - py[j]) * (x - px[j]) / (px[i] - px[j]); if (c < Y || ny[i] > -.35 || c > S + H) continue; if (best === null || c < best) { const u = under(x, c + 5)[0]; if (u === b) best = c } } }
    return best === null ? null : best - S
  }

  // -- painting --

  function fill(b) {
    const i0 = b.i0, e = i0 + b.n; let l = e - 1
    ctx.beginPath(); ctx.moveTo((px[l] + px[i0]) / 2, (py[l] + py[i0]) / 2)
    for (let i = i0; i < e; i++) { const j = i + 1 < e ? i + 1 : i0; ctx.quadraticCurveTo(px[i], py[i], (px[i] + px[j]) / 2, (py[i] + py[j]) / 2) }
    ctx.fillStyle = b.colour; ctx.fill()
  }
  const sx = new Float32Array(4000), sy = new Float32Array(4000)
  /** The oilstick: a line with two edges of its own, as wide as the hand pressed there. */
  function stroke(b) {
    const i0 = b.i0, e = i0 + b.n, top = S - 60, bot = S + H + 60; let i = i0
    ctx.beginPath()
    while (i < e) {
      while (i < e && (iw[i] < .3 || py[i] < top || py[i] > bot || px[i] < -30 || px[i] > W + 30)) i++
      const a = i; while (i < e && iw[i] >= .3 && py[i] >= top && py[i] <= bot && px[i] >= -30 && px[i] <= W + 30) i++
      const n = i - a; if (n < 4) continue
      const whole = n === b.n && !b.open; let m = 0
      for (let k = a; k < i; k++, m++) { const l = k > a ? k - 1 : whole ? i - 1 : k, r = k < i - 1 ? k + 1 : whole ? a : k, dx = px[r] - px[l], dy = py[r] - py[l], q = Math.hypot(dx, dy) || 1, end = whole ? 1 : Math.min(1, (m + .6) / 5, (n - m - .4) / 5), w = iw[k] * end * .5, X = px[k] + dy / q * mo[k] * b.turn, Y = py[k] - dx / q * mo[k] * b.turn; sx[m] = X + dy / q * w; sy[m] = Y - dx / q * w; sx[2 * n - 1 - m] = X - dy / q * w; sy[2 * n - 1 - m] = Y + dx / q * w }
      if (whole) { ring(0, n); ring(n, 2 * n) } else ring(0, 2 * n)
    }
    ctx.fillStyle = C.black; ctx.fill('evenodd')
  }
  function ring(a, b) { ctx.moveTo((sx[b - 1] + sx[a]) / 2, (sy[b - 1] + sy[a]) / 2); for (let i = a; i < b; i++) { const j = i + 1 < b ? i + 1 : a; ctx.quadraticCurveTo(sx[i], sy[i], (sx[i] + sx[j]) / 2, (sy[i] + sy[j]) / 2) } ctx.closePath() }
  function blob(P, colour, w) {
    const n = P.length; ctx.beginPath(); ctx.moveTo((P[n - 1][0] + P[0][0]) / 2, (P[n - 1][1] + P[0][1]) / 2)
    for (let i = 0; i < n; i++) { const q = P[(i + 1) % n]; ctx.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + q[0]) / 2, (P[i][1] + q[1]) / 2) }
    ctx.closePath(); if (w) { ctx.lineWidth = w; ctx.strokeStyle = C.black; ctx.stroke() } if (colour) { ctx.fillStyle = colour; ctx.fill() }
  }
  const round = (x, y, r, seed, sq = 1) => Array.from({ length: 30 }, (_, i) => { const a = i / 30 * TAU, q = r * (1 + .09 * wob[1](seed + 6 * (.5 - .5 * Math.cos(a)) + 3 * Math.sin(a))); return [x + Math.cos(a) * q, y + Math.sin(a) * q * sq] })

  function draw(input) {
    const t0 = performance.now(), see = flood ? flood.scroll : input.scroll
    if (reduced && see !== S) pose(see)
    ctx.setTransform(dpr, 0, 0, dpr, 0, -see * dpr)
    for (const b of order) {
      const seen = b.y1 > see - H * .25 && b.y0 < see + H * 1.25; if (!seen && !(arrival && b.on)) continue
      if (b.top) continue
      if (!b.open) fill(b)
      if (b.ink) stroke(b)
          }
    if (hole && hole.r > 2 && !hole.body) crater()
    const line = 5.4 * unit
    for (const d of drips) { if (d.y > see + H + 60 || d.y < see - 260) continue; const P = d.hang.outline(d.x, d.y, d.s)
      if (d.fall) blob(d.fall.outline(d.x, d.y, d.s), d.colour, line * 1.7)
      // the bead and the lobe it hangs from are one skin
      const Q = P.slice(2, -2).filter((q) => q[1] > d.y + 2.4 * d.s); if (d.left >= 0 && d.right >= 0) { Q.unshift([px[d.right], py[d.right]]); Q.push([px[d.left], py[d.left]]) }
      const n = Q.length, trace = () => { ctx.beginPath(); ctx.moveTo(Q[0][0], Q[0][1]); for (let i = 1; i < n - 1; i++) ctx.quadraticCurveTo(Q[i][0], Q[i][1], (Q[i][0] + Q[i + 1][0]) / 2, (Q[i][1] + Q[i + 1][1]) / 2); ctx.lineTo(Q[n - 1][0], Q[n - 1][1]) }
      trace(); ctx.fillStyle = d.colour; ctx.fill(); ctx.lineCap = 'round'; ctx.lineWidth = line * .95; ctx.strokeStyle = C.black; ctx.stroke() }
    for (const d of loose) { const v = Math.hypot(d.vx, d.vy), k = 1 + Math.min(.6, v / 1600), a = Math.atan2(d.vy, d.vx), c = Math.cos(a), s = Math.sin(a); blob(round(0, 0, d.r, d.r).map(([x, y]) => [d.x + x * k * c - y / k * s, d.y + x * k * s + y / k * c]), d.colour, line) }
    if (flood) { const f = flood, P = []; for (let i = 0; i < EDGE; i++) P.push([f.pts[i * 2] || f.x, (f.pts[i * 2 + 1] || f.y) + see]); if (f.t > 0) blob(P, f.colour, line * 2.4) }
    for (const b of order) if (b.top) { fill(b); stroke(b) }
    const cost = performance.now() - t0; msDraw += (cost - msDraw) * .05
    if (stepsIn) { msStep += (stepCost - msStep) * .05; stepCost = 0; stepsIn = 0 }
    ms = msStep + msDraw
  }
  function crater() { const h = hole, k = h.r; blob(round(h.x, h.y, k, 40, .94), h.colour, 0); const P = round(h.x, h.y, k, 40, .94), Q = round(h.x + k * .02, h.y + Math.min(10, k * .13) * unit, k * .96, 40, .94); ctx.beginPath(); for (const R of [P, Q]) { ctx.moveTo((R[29][0] + R[0][0]) / 2, (R[29][1] + R[0][1]) / 2); for (let i = 0; i < 30; i++) { const q = R[(i + 1) % 30]; ctx.quadraticCurveTo(R[i][0], R[i][1], (R[i][0] + q[0]) / 2, (R[i][1] + q[1]) / 2) } ctx.closePath() } ctx.fillStyle = C.black; ctx.fill('evenodd') }

  function state() { let n = 0; for (let i = 0; i < N; i++) if (!Number.isFinite(px[i] + py[i] + vx[i] + vy[i])) n++; for (let i = 0; i < fluid.n; i += 3) if (!Number.isFinite(fluid.u[i] + fluid.p[i])) n++; return { bad: bad + n, awake, ms: +ms.toFixed(2), step: +msStep.toFixed(2), draw: +msDraw.toFixed(2), energy: +energy.toFixed(1), points: N, flood: !!flood } }

  /** The calm paint under the menu: a heavy tongue of khaki hanging from the top of the glass, as long as the menu. Clear everywhere else. */
  function ground(g, w, h, scroll) {
    g.clearRect(0, 0, w, h)
    // a fast scroll would outrun its slow way down, and leave the menu standing on the paint
    if (S < navDoc - 1 || scroll >= navDoc - 1) rushed = false; else if (Math.abs(pace) > 600 && !flood && !arrival) rushed = true
    const y = rushed ? 0 : lipAt(scroll) - scroll; if (y < -h - 8) return
    const tip = narrow || menuEnd > w - 120 ? w + 120 : menuEnd + 46 * unit, n = 12, base = y + h - 19, up = [], lo = []
    for (let i = 0; i <= n; i++) { const u = i / n, x = mix(-60, tip, u), end = tip > w ? 0 : smooth(.8, 1, u), b = base + wob[0](60 + i * .8) * 5 + sag[i] + end * 3; up.push([x, b]); lo.push([x - 1, b + Math.max(1, 4.6 + 3 * wob[2](20 + i * .9)) * Math.max(.7, unit)]) }
    const over = (P, d) => { g.beginPath(); g.moveTo(-60, -40); g.lineTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) g.quadraticCurveTo(P[i - 1][0], P[i - 1][1], (P[i - 1][0] + P[i][0]) / 2, (P[i - 1][1] + P[i][1]) / 2); const [x, b] = P[P.length - 1], H1 = b - y + 24; g.bezierCurveTo(x + H1 * .42, b + 1, x + H1 * .74 + d, b - H1 * .34, x + H1 * .66 + d, b - H1 * .62); g.quadraticCurveTo(x + H1 * .6 + d, b - H1 * .9, x + H1 * .82 + d, y - 40); g.closePath() }
    over(lo, 5.5 * unit); g.fillStyle = C.black; g.fill(); over(up, 0); g.fillStyle = C.khaki; g.fill()
  }

  return { ground, layout, step, draw, event, grab, state, surface, settled, colour: (id) => C[GROUND[id]] || C.sky, get ink() { return 5.4 * unit } }
}
