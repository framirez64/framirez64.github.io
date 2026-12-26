// The iron: heavy straight bars in three dimensions, joined by hinges with dry friction and hard stops.
//
// A Chain is one run of bars. Two kinds of turning, and nothing else, ever move it:
//   hinges   every bar folds back against the one before it, like the blades of a folding rule. That is how a figure comes and goes.
//   cranks   a run of bars turns as one rigid piece about the straight line between its two ends, a quarter or a half turn, from stop to stop.
//            The ends stay where they are, so the rest of the figure does not notice, and yet what was inside is outside.
// It is seen without perspective, so depth can lie: `lie` moves a joint towards or away from you, which changes nothing in the outline and
// everything in what passes in front of what. What looks joined, is joined.
// A Row is a zigzag of the same bars from one side of the screen to the other, and climbs by turning its corners over.

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const mix = (a, b, t) => a + (b - a) * t
export const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
/** v turned about the unit axis k by an angle given as cosine and sine */
const turn = (v, k, c, s) => { const q = dot(k, v) * (1 - c), x = cross(k, v); return [v[0] * c + x[0] * s + k[0] * q, v[1] * c + x[1] * s + k[1] * q, v[2] * c + x[2] * s + k[2] * q] }
const RAD = Math.PI / 180, I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
export const AXIS = { x: [1, 0, 0], X: [-1, 0, 0], y: [0, 1, 0], Y: [0, -1, 0], z: [0, 0, 1], Z: [0, 0, -1] }

/** Where you stand: yaw, pitch and roll in degrees. sx, sy give the place on the screen of each axis, v its depth towards you. */
export function view(yaw, pitch, roll = 0) {
  const a = yaw * RAD, b = pitch * RAD, r = roll * RAD, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cr = Math.cos(r), sr = Math.sin(r)
  const right = [ca, sa, 0], down = [sb * sa, -sb * ca, -cb]
  return { sx: right.map((q, i) => q * cr - down[i] * sr), sy: right.map((q, i) => q * sr + down[i] * cr), v: [sa * cb, -ca * cb, sb] }
}

const FOLD = { drive: 105, cap: 15, friction: 9, gravity: 2100, next: .5 } // hinges: rad/s2, rad/s, rad/s2, px/s2, and when the next one may start
const CRANK = { drive: 21, cap: 7.5, friction: 4, tip: 30, creep: .5 }     // cranks: the same, how hard they tip off the balance point, and how slowly a waiting hand lifts one

export class Chain {
  /** bars: [{ d: [x, y, z], len, w, end, lie }], root: the place of the first joint on the screen, scale already in */
  constructor({ cam, bars, root, seed = 1, lie0 = 0 }) {
    this.cam = cam
    this.root = root
    this.n = bars.length
    const r = rng(seed)
    this.bars = bars.map((b, k) => {
      const w = b.w * (1 - .006 * k), st = Math.max(2, Math.round(b.len / 104) + 1)
      // the unevenness of its four edges and of its paint, worked out once and carried along
      const wob = Array.from({ length: 4 }, () => Array.from({ length: st }, () => [(r() - .5) * w * .17, (r() - .5) * w * .17]))
      const ink = Array.from({ length: 6 }, () => Array.from({ length: st * 2 + 2 }, () => .75 + r() * .6))
      return { ...b, w, st, wob, ink, base: this.frame(b.d) }
    })
    this.lie = [lie0, ...bars.map(b => b.lie ?? 0)]
    this.psi = new Float64Array(this.n); this.om = new Float64Array(this.n) // how far each hinge is folded, and how fast
    this.P = Array.from({ length: this.n + 1 }, () => [0, 0, 0])
    this.G = Array.from({ length: this.n }, () => I3)
    this.X = new Float64Array(this.n + 1); this.Y = new Float64Array(this.n + 1); this.Z = new Float64Array(this.n + 1)
    this.cranks = []; this.past = []
    this.open = this.n
    this.out = 0 // how far the whole packet is pushed back out of the picture
    this.hits = []
    this.dirty = true
    this.place()
  }
  frame(d) { const k = d.findIndex(q => Math.abs(q) > .5); return [d, I3[(k + 1) % 3], I3[(k + 2) % 3]] }

  /** A bar's own frame, with whatever crank it is part of turned as far as it is. */
  own(k) {
    const b = this.bars[k], c = this.cranks.find(q => k >= q.i && k < q.j)
    if (!c || !c.th) return b.base
    const co = Math.cos(c.th * c.sg), si = Math.sin(c.th * c.sg)
    return b.base.map(e => turn(e, c.axis, co, si))
  }

  place() {
    const { sx, sy, v } = this.cam, F = this.bars.map((_, k) => this.own(k))
    let Q = I3
    this.full = this.full ?? new Float64Array(this.n)
    const p0 = F[0][0], back = this.out
    this.P[0] = [-p0[0] * back, -p0[1] * back, -p0[2] * back]
    for (let k = 0; k < this.n; k++) {
      if (k) {
        const e = F[k][0], f = F[k - 1][0].map(q => -q), c = clamp(dot(e, f), -1, 1), full = Math.acos(c)
        let h = cross(e, f)
        if (Math.hypot(...h) < 1e-3) h = Math.abs(dot(F[k][1], v)) > Math.abs(dot(F[k][2], v)) ? F[k][1] : F[k][2]
        this.full[k] = full
        if (this.psi[k] > 0) {
          h = unit(h)
          const a = Math.min(this.psi[k], 1) * full, co = Math.cos(a), si = Math.sin(a)
          // Q times a turn about h: the columns of Q are where the axes have gone
          const cols = I3.map(u => turn(u, h, co, si))
          Q = cols.map(u => [0, 1, 2].map(i => Q[0][i] * u[0] + Q[1][i] * u[1] + Q[2][i] * u[2]))
        }
      }
      const go = Q === I3 ? F[k] : F[k].map(u => [0, 1, 2].map(i => Q[0][i] * u[0] + Q[1][i] * u[1] + Q[2][i] * u[2]))
      this.G[k] = go
      const a = this.P[k], L = this.bars[k].len
      this.P[k + 1] = [a[0] + go[0][0] * L, a[1] + go[0][1] * L, a[2] + go[0][2] * L]
    }
    for (let k = 0; k <= this.n; k++) {
      const p = this.P[k]
      this.X[k] = this.root[0] + dot(p, sx); this.Y[k] = this.root[1] + dot(p, sy); this.Z[k] = dot(p, v) + this.lie[k]
    }
    this.dirty = false
  }

  /** 1 folded, 0 open. A weld never folds: it only turns as part of a crank. */
  want(k, open = this.open) { return k && k >= open && !this.bars[k].weld ? 1 : 0 }
  /** Puts it all open (n bars) or folded away (0) at once. */
  set(open) {
    this.open = open
    for (let k = 0; k < this.n; k++) { this.psi[k] = this.want(k, open); this.om[k] = 0 }
    this.out = open ? 0 : this.away
    this.outV = 0
    this.cranks.length = 0
    this.place()
  }
  /** Undoes what was turned, for a figure that is out of sight. */
  reset() { while (this.past.length) this.bake(this.past.pop()); this.cranks.length = 0; this.dirty = true }

  get moving() {
    if (this.cranks.some(c => c.mode !== 'rest')) return true
    if (this.open ? this.out > 0 : this.out < this.away) return true
    for (let k = 1; k < this.n; k++) if (this.psi[k] !== this.want(k)) return true
    return false
  }
  get whole() { return !this.out && this.psi.every(p => !p) }
  get hidden() { return this.out >= this.away }

  step(dt, hurry = 1) {
    this.hits.length = 0
    if (!this.moving) return false
    this.hinges(dt * hurry)
    for (const c of [...this.cranks]) this.crank(c, dt)
    this.place()
    return true
  }

  hinges(dt) {
    const { sy } = this.cam
    // the packet slides in along its first bar at one speed, and stops dead
    if (this.open && this.out > 0) {
      this.out = Math.max(0, this.out - 3400 * dt)
      if (!this.out) this.hits.push({ k: 0, power: .5 })
      else return
    }
    if (!this.open && this.psi.every((p, k) => p === this.want(k)) && this.out < this.away) { this.out = Math.min(this.away, this.out + 3400 * dt); return }
    for (let k = 1; k < this.n; k++) {
      const want = this.want(k), at = this.psi[k]
      if (at === want) continue
      // bar after bar: outwards when it opens, back from the tip when it folds
      const free = want ? this.beside(k, 1) > 1 - FOLD.next : this.beside(k, -1) < FOLD.next
      if (!free && !this.om[k]) continue
      const full = this.full[k] || 1, sg = want ? 1 : -1
      // weight: everything after this hinge, as one lump
      let mx = 0, my = 0, m = 0
      for (let i = k; i < this.n; i++) { const L = this.bars[i].len; mx += (this.X[i] + this.X[i + 1]) / 2 * L; my += (this.Y[i] + this.Y[i + 1]) / 2 * L; m += L }
      const rx = mx / m - this.X[k], ry = my / m - this.Y[k], rr = Math.max(90, Math.hypot(rx, ry))
      const h = cross(this.G[k][0], this.G[k - 1][0].map(q => -q)), spin = Math.sign(dot(h, this.cam.v)) || 1 // which way it turns, seen from here
      const g = clamp(-spin * rx / (rr * rr) * FOLD.gravity, -28, 28)
      this.om[k] += (sg * (FOLD.drive - FOLD.friction) + g) * dt / full
      this.om[k] = clamp(this.om[k], -FOLD.cap / full, FOLD.cap / full)
      if (this.om[k] * sg <= 0) this.om[k] = sg * .4
      this.psi[k] += this.om[k] * dt
      if (sg > 0 ? this.psi[k] >= 1 : this.psi[k] <= 0) {
        this.psi[k] = want
        this.hits.push({ k, power: clamp(Math.abs(this.om[k]) * full / 15 * Math.min(1.6, m / 700), .2, 1.6) })
        this.om[k] = 0
      }
    }
  }

  /** How far the nearest real hinge on that side is folded. */
  beside(k, d) { for (k += d; k > 0 && k < this.n; k += d) if (!this.bars[k].weld) return this.psi[k]; return d > 0 ? 1 : 0 }

  crank(c, dt) {
    const F = CRANK.friction, u = c.th / c.full
    if (c.mode === 'rest') return
    if (c.mode === 'hand') {
      // the hand turns it, with a little play, and iron only follows so fast
      const err = c.want - c.th, play = .05, pull = Math.abs(err) < play ? 0 : err - Math.sign(err) * play
      const v = clamp(pull * 22, -9, 9)
      c.om += clamp(v - c.om, -120 * dt, 120 * dt)
    } else if (c.mode === 'drive') c.om = clamp(c.om + c.to * CRANK.drive * (.55 + .9 * Math.abs(u - .5) + (c.to > 0 === u > .5 ? .5 : 0)) * dt, -CRANK.cap, CRANK.cap)
    else if (c.mode === 'creep') {
      c.om = CRANK.creep
      if (u > .52) { c.mode = 'drive'; c.to = 1 }
    } else {
      // let go: its own weight tips it off the balance point, to whichever side it leans
      const w = u - .5, tip = CRANK.tip * Math.sign(w) * Math.min(1, Math.abs(w) * 4)
      if (!c.om && Math.abs(tip) <= F) { c.mode = 'rest'; return }
      const was = c.om
      c.om += (tip - Math.sign(c.om || tip) * F) * dt
      if (was && was * c.om < 0 && Math.abs(tip) <= F) c.om = 0
      c.om = clamp(c.om, -9, 9)
    }
    c.th += c.om * dt
    const end = c.th >= c.full ? c.full : c.th <= 0 ? 0 : null
    if (end !== null) {
      const p = Math.abs(c.om)
      c.th = end
      if (c.mode === 'hand') { if (p > 1.5) this.hits.push({ k: c.i, power: p / 9 }); c.om = 0; return }
      this.settle(c)
      if (p > .5) this.hits.push({ k: c.i, power: clamp(p / 6, .15, 1.3), crank: true })
    }
  }
  /** At a stop: the turned bars are now simply where they are. */
  settle(c) {
    this.cranks = this.cranks.filter(q => q !== c)
    if (c.th < c.full * .5) return
    this.bake(c)
    const last = this.past[this.past.length - 1]
    if (c.back && last === c.back) this.past.pop()
    else this.past.push({ i: c.i, j: c.j, axis: c.axis, sg: -c.sg, full: c.full })
  }
  bake(c) {
    const co = Math.round(Math.cos(c.full * 2)) === 1 ? -1 : 0, si = co ? 0 : c.sg
    for (let k = c.i; k < c.j; k++) this.bars[k].base = this.bars[k].base.map(e => turn(e, c.axis, co, si).map(q => Math.abs(q) < .02 ? 0 : q))
    this.found = null
    this.dirty = true
  }
  /** What a crank would look like at angle th: the joints between its ends, on the screen. */
  swept(c, th) {
    const { sx, sy } = this.cam, co = Math.cos(th * c.sg), si = Math.sin(th * c.sg), out = [[this.X[c.i], this.Y[c.i]]]
    for (let k = c.i; k < c.j; k++) {
      const d = turn(this.bars[k].base[0], c.axis, co, si), l = out[out.length - 1], L = this.bars[k].len
      out.push([l[0] + dot(d, sx) * L, l[1] + dot(d, sy) * L])
    }
    return out
  }
  /** Every crank there is now that stays clear of the words all the way round. blocked(x0, y0, x1, y1, w) knows them; it is asked once per shape. */
  find(blocked, inside) {
    if (this.found) return this.found
    const list = [], busy = k => this.cranks.some(c => k >= c.i && k < c.j)
    for (let i = 1; i < this.n - 1; i++) for (let j = i + 2; j <= Math.min(this.n, i + 5); j++) {
      if (busy(i) || busy(j - 1)) break
      const net = [0, 0, 0]
      let straight = true
      for (let k = i; k < j; k++) {
        const d = this.bars[k].base[0]
        if (k > i && Math.abs(dot(d, this.bars[i].base[0])) < .9) straight = false
        for (let q = 0; q < 3; q++) net[q] += d[q] * this.bars[k].len
      }
      if (straight) continue
      const big = net.filter(q => Math.abs(q) > 1), turns = []
      if (big.length === 1) for (const [full, sg] of [[Math.PI / 2, 1], [Math.PI / 2, -1], [Math.PI, 1]]) turns.push({ axis: unit(net.map(q => Math.abs(q) > 1 ? q : 0)), full, sg })
      else if (big.length === 2 && j === i + 2 && Math.abs(Math.abs(big[0]) - Math.abs(big[1])) < 1) turns.push({ axis: unit(net.map(q => Math.abs(q) > 1 ? Math.sign(q) : 0)), full: Math.PI, sg: 1 })
      for (const t of turns) {
        const c = { i, j, ...t, th: 0, om: 0, mode: 'rest' }, a = this.swept(c, 0), b = this.swept(c, t.full)
        let far = 0, ok = true
        for (let q = 0; q < a.length; q++) far = Math.max(far, Math.hypot(a[q][0] - b[q][0], a[q][1] - b[q][1]))
        if (far < 60 || !b.some((p, q) => q && q < b.length - 1 && inside(p[0], p[1]))) continue
        for (let s = 1; s <= 12 && ok; s++) { const p = this.swept(c, t.full * s / 12); for (let q = 1; q < p.length && ok; q++) ok = !blocked(p[q - 1][0], p[q - 1][1], p[q][0], p[q][1], this.bars[i].w) }
        if (ok) list.push({ ...c, far, x: a.reduce((s, p) => s + p[0], 0) / a.length, y: a.reduce((s, p) => s + p[1], 0) / a.length })
      }
    }
    return this.found = list
  }
  start(c, mode, om = 0, to = 1) {
    if (this.cranks.some(q => c.i < q.j && q.i < c.j)) return null
    const q = { ...c, th: c.th || 0, om, mode, to }
    this.cranks.push(q)
    this.found = null
    return q
  }
  /** The crank that takes back the last turn. */
  undo() { const p = this.past[this.past.length - 1]; return p && { ...p, back: p, th: 0, om: 0 } }

  /** The bar under a point, and how far along it. */
  hit(x, y, reach = 0) {
    let best = null
    for (let k = 0; k < this.n; k++) {
      const ax = this.X[k], ay = this.Y[k], bx = this.X[k + 1] - ax, by = this.Y[k + 1] - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1), 0, 1), d = Math.hypot(ax + bx * t - x, ay + by * t - y) - this.bars[k].w * 1.25
      if (d <= reach && (!best || d < best.d)) best = { k, t, d }
    }
    return best
  }
}

/* ---------- the zigzag that crosses the screen ---------- */

const FLIP = { drive: 250, cap: 24, friction: 20 }
export class Row {
  constructor({ w, cell, high, wide, pitch = 24, seed = 5 }) {
    this.W = w; this.w = wide / 2; this.a = cell; this.b = pitch * RAD
    this.h = high / Math.cos(this.b) // a corner turned over rises by twice this
    this.m = Math.ceil((w + cell) / cell) + 1
    this.x0 = (w - (this.m - 1) * cell) / 2
    this.cam = { sx: [1, 0, 0], sy: [0, -Math.cos(this.b), Math.sin(this.b)], v: [0, Math.sin(this.b), Math.cos(this.b)] }
    this.level = new Int32Array(this.m); this.th = new Float64Array(this.m); this.om = new Float64Array(this.m); this.dir = new Int8Array(this.m); this.wait = new Float64Array(this.m)
    this.x = Float32Array.from({ length: this.m }, (_, i) => this.x0 + i * cell); this.y = new Float32Array(this.m)
    this.base = 0
    const r = rng(seed), st = Math.max(3, Math.round(Math.hypot(cell, high) / 95) + 1)
    this.bars = Array.from({ length: this.m - 1 }, () => ({ len: Math.hypot(cell, this.h), w: this.w, st, wob: Array.from({ length: 4 }, () => Array.from({ length: st }, () => [(r() - .5) * this.w * .16, (r() - .5) * this.w * .16])), ink: Array.from({ length: 6 }, () => Array.from({ length: st * 2 + 2 }, () => .75 + r() * .6)) }))
    this.hits = []
    this.fill(0)
  }
  /** Level: how high the even corners stand; or a list, one for each. */
  fill(level) { for (let i = 0; i < this.m; i++) { this.level[i] = level[i] ?? level + (i & 1); this.th[i] = this.om[i] = 0; this.dir[i] = 0 } this.place() }
  /** Turns corners over, one after the other, wherever one is short of its goal and both its neighbours let it. */
  step(dt, goal) {
    this.hits.length = 0
    let moving = false
    for (let i = 0; i < this.m; i++) {
      if (this.wait[i] > 0) { this.wait[i] -= dt; moving = true; continue }
      if (!this.dir[i]) {
        const l = this.level[i], dir = Math.sign(goal(i) - l), a = i ? i - 1 : 1, b = i < this.m - 1 ? i + 1 : this.m - 2
        if (!dir || Math.abs(goal(i) - l) < 2) continue
        if (this.dir[a] || this.dir[b] || this.level[a] !== l + dir || this.level[b] !== l + dir) continue
        this.dir[i] = dir
        this.om[i] = 3
      }
      moving = true
      this.om[i] = Math.min(FLIP.cap, this.om[i] + (FLIP.drive - FLIP.friction) * dt)
      this.th[i] += this.om[i] * dt
      if (this.th[i] >= Math.PI) {
        this.level[i] += 2 * this.dir[i]
        this.hits.push({ i, power: this.om[i] / FLIP.cap })
        this.th[i] = this.om[i] = this.dir[i] = 0
      }
    }
    if (moving) this.place()
    return moving
  }
  place() {
    this.P = Array.from(this.x, (x, i) => {
      const d = this.dir[i], c = this.level[i] + d
      return d ? [x, this.h * (c - d * Math.cos(this.th[i])), this.h * Math.sin(this.th[i])] : [x, this.h * this.level[i], 0]
    })
    for (let i = 0; i < this.m; i++) this.y[i] = dot(this.P[i], this.cam.sy)
    this.G = this.bars.map((b, i) => {
      const p = this.P[i], q = this.P[i + 1], e = unit([q[0] - p[0], q[1] - p[1], q[2] - p[2]])
      const j = this.dir[i] ? i : this.dir[i + 1] ? i + 1 : -1, t = j < 0 ? 0 : this.th[j] * -this.dir[j]
      const n = [0, -Math.sin(t), Math.cos(t)]
      return [e, unit(cross(n, e)), n]
    })
  }
  /** Its height at x, in the pixels it is drawn in. */
  at(px) { const u = clamp((px - this.x0) / this.a, 0, this.m - 1.001), i = Math.floor(u); return this.base + mix(this.y[i], this.y[i + 1], u - i) }
}
