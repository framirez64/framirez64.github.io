// The drop that carries you from section to section. The next section's colour swells out from under the link, hangs,
// necks, tears off and falls. Where it meets the liquid it hands over its mass and momentum: world.js makes the cavity,
// the slosh and the flood, and this file throws the crown. Successor of dropTransition.ts.
//
//   Chain   the bead and the falling drop: liquid slices under surface tension, viscosity and gravity. The neck, the
//           pinch and the wobble come out of that; nothing draws them on purpose.
//   Crown   the sheet thrown up by the hit: ballistic points in 3D seen from low down, and the beads its rim sheds.
//
// Lengths in a chain are in units of `scale` CSS pixels, so the drop behaves the same on every screen.

const TAU = Math.PI * 2
const FINE = 1 / 9000 // s; the thin slices of a neck are stiff
const COARSE = 1 / 600

const GRAVITY = 5200 // units/s²
const TENSION = 1.6e6
const VISCOSITY = 300
const RUSH = 6e-4 // how much the rushing air draws a falling drop out, by speed squared
const FALL_VISCOSITY = 800
const SWELL_VISCOSITY = 1100
const MOUTH = 13
const WIDEST = 21
const FILL_START = 2500 // units³
const FILL_END = 21000
const FILL_TEASE = 8800 // as much as hangs under a link that is only being looked at
const FILL_TIME = 0.26
const NECK_BREAKS = 2.4 // radius
const HANG_VISCOSITY = 5000 // while it only hangs
const SOAK = 0.14 // s before a bead starts

const FIRST = { drop: 1.02, flood: 1.1 } // speed of the fall, length of the flood in seconds
const LATER = { drop: 1.62, flood: 0.62 }
const COVER = 0.27 // s from the hit until next to nothing of the old picture is left
const SEEN = 'pour-seen'

const BLACK = '#101415'
const COLOURS = { home: '#f8b51e', about: '#329bc3', expertise: '#bc411f', skills: '#f8b51e', projects: '#329bc3', contact: '#e4e6de' }

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t) }
/** The wider of two widths, run together where they are close, as liquids do. */
const join = (a, b, k) => { const m = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + (m * m * k) / 4 }

function random(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---- the bead and the drop ---------------------------------------------------------------------

class Chain {
  constructor(vol, z, v, hung) {
    const n = vol.length
    this.n = n
    this.vol = vol
    this.z = z // slice boundaries, n + 1 of them
    this.v = v
    this.hung = hung
    this.mouth = MOUTH
    this.r = new Float64Array(n)
    this.dr = new Float64Array(n)
    this.dc = new Float64Array(n)
    this.dl = new Float64Array(n)
    this.b = new Float64Array(n + 1)
    this.c = new Float64Array(n + 1)
    this.d = new Float64Array(n + 1)
  }

  /** A shallow bulge, ready to fill. */
  static bead() {
    const n = 32, vol = new Float64Array(n), z = new Float64Array(n + 1)
    let sum = 0
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n
      sum += vol[i] = (0.3 + u) * (1 - u ** 4) // thin slices at the top, where the neck forms
    }
    for (let i = 0; i < n; i++) {
      vol[i] *= FILL_START / sum
      const u = z[i] / 10
      z[i + 1] = z[i] + vol[i] / (Math.PI * MOUTH * MOUTH * Math.max(0.15, 1 - u * u))
    }
    return new Chain(vol, z, new Float64Array(n + 1), true)
  }

  radius(i) { return Math.sqrt(this.vol[i] / (Math.PI * (this.z[i + 1] - this.z[i]))) }
  get tip() { return this.z[this.n] }
  scaleVolume(k) { for (let i = 0; i < this.n; i++) this.vol[i] *= k }

  /** Pulls it back up towards the link, down to a share `k` of its volume. */
  retract(k) {
    const shorter = k ** 0.8
    this.scaleVolume(k)
    this.mouth *= k ** 0.25
    for (let j = 1; j <= this.n; j++) this.z[j] = this.z[0] + (this.z[j] - this.z[0]) * shorter
  }

  step(dt, viscosity, gravity, floor) {
    const { vol, z, v, r, dr, dc, dl, b, c, d } = this
    let n = this.n
    while (n > 2 && z[n - 1] >= floor - 0.05) n-- // these slices are in the liquid now
    this.n = n
    const grounded = z[n] >= floor
    if (grounded) { z[n] = floor; v[n] = 0 }

    // surface area, and how it changes with each radius (dr), slice centre (dc) and length (dl)
    for (let i = 0; i < n; i++) { r[i] = this.radius(i); dr[i] = dc[i] = dl[i] = 0 }
    for (let i = 0; i < n - 1; i++) {
      const dz = (z[i + 2] - z[i]) / 2, e = r[i + 1] - r[i], h = Math.sqrt(dz * dz + e * e) || 1e-6
      const s = (Math.PI * (r[i] + r[i + 1])) / h
      dr[i] += Math.PI * h - s * e
      dr[i + 1] += Math.PI * h + s * e
      dc[i + 1] += s * dz
      dc[i] -= s * dz
    }
    const cap = (i) => {
      const q = (z[i + 1] - z[i]) / 2, h = Math.sqrt(r[i] * r[i] + q * q)
      dr[i] += Math.PI * (h + (r[i] * r[i]) / h)
      dl[i] += (Math.PI * r[i] * q) / h / 2
    }
    cap(n - 1)
    if (this.hung) {
      const q = (z[1] - z[0]) / 2, e = r[0] - this.mouth, h = Math.sqrt(q * q + e * e) || 1e-6
      const s = (Math.PI * (r[0] + this.mouth)) / h
      dr[0] += Math.PI * h + s * e
      dl[0] += (s * q) / 2
    } else cap(0)

    // a falling drop is drawn out along its path the faster it goes
    let middle = 0, rush = 0
    if (!this.hung && !grounded) {
      let speed = 0, all = 0
      for (let i = 0; i < n; i++) {
        middle += (vol[i] * (z[i] + z[i + 1])) / 2
        speed += (vol[i] * (v[i] + v[i + 1])) / 2
        all += vol[i]
      }
      middle /= all
      rush = RUSH * Math.min(1250, speed / all) ** 2 * clamp((60 - z[n] + z[0]) / 26, 0, 1) // but it stays one drop, however far it falls
    }

    // momentum, with viscosity on the left-hand side: a tridiagonal system
    let below = 0
    for (let j = 0; j <= n; j++) {
      const m = ((j ? vol[j - 1] : 0) + (j < n ? vol[j] : 0)) / 2
      let f = 0, next = 0
      if (j < n) {
        const len = z[j + 1] - z[j]
        f += dl[j] - (dr[j] * r[j]) / (2 * len) - dc[j] / 2
        next = ((3 * viscosity * vol[j]) / (len * len)) * dt
      }
      if (j > 0) f -= dl[j - 1] - (dr[j - 1] * r[j - 1]) / (2 * (z[j] - z[j - 1])) + dc[j - 1] / 2
      b[j] = m + below + next
      c[j] = -next
      d[j] = m * (v[j] + dt * ((TENSION * f) / m + gravity + rush * (z[j] - middle)))
      if ((j === 0 && this.hung) || (j === n && grounded)) { b[j] = 1; c[j] = d[j] = 0; below = 0 }
      if (j > 0) {
        const w = -below / b[j - 1]
        b[j] -= w * c[j - 1]
        d[j] -= w * d[j - 1]
      }
      below = next
    }
    v[n] = d[n] / b[n]
    for (let j = n - 1; j >= 0; j--) v[j] = (d[j] - c[j] * v[j + 1]) / b[j]
    for (let j = 0; j <= n; j++) z[j] += v[j] * dt
    for (let i = 0; i < n; i++) if (z[i + 1] - z[i] < 0.03) z[i + 1] = z[i] + 0.03
  }

  /** Where the neck lets go, once it has thinned to nothing: near the top, so the thread leaves as the drop's tail. */
  neck() {
    let at = -1, widest = 0, thinnest = NECK_BREAKS
    for (let i = this.n - 5; i > 1; i--) {
      const r = this.radius(i)
      widest = Math.max(widest, r)
      if (widest < 3 * r || r > thinnest * 1.35) continue
      thinnest = Math.min(thinnest, r)
      at = i
    }
    return thinnest < NECK_BREAKS ? at : -1
  }

  split(at) {
    const part = (a, b, hung) => new Chain(this.vol.slice(a, b), this.z.slice(a, b + 1), this.v.slice(a, b + 1), hung)
    return [part(0, at, true), part(at + 1, this.n, false)]
  }

  /** Half-width at height z, or 0 outside the body. */
  width(at) {
    const { n, z } = this
    if (at < z[0] || at > z[n]) return 0
    let i = 0
    while (i < n - 1 && z[i + 1] < at) i++
    const mid = (z[i] + z[i + 1]) / 2, j = at < mid ? i - 1 : i + 1, r = Math.min(WIDEST, this.radius(i))
    if (j < 0) return this.hung ? this.mouth + ((r - this.mouth) * (at - z[0])) / (mid - z[0]) : r * Math.sqrt(Math.max(0, (at - z[0]) / (mid - z[0])))
    if (j >= n) return r * Math.sqrt(Math.max(0, 1 - (at - mid) / (z[n] - mid)))
    const other = (z[j] + z[j + 1]) / 2
    return r + (Math.min(WIDEST, this.radius(j)) - r) * ((at - mid) / (other - mid))
  }
}

// ---- painting ------------------------------------------------------------------------------------

/** A smooth closed curve through the midpoints of the points. */
function loop(ctx, p) {
  const n = p.length
  ctx.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2)
  for (let i = 0; i < n; i++) {
    const q = p[(i + 1) % n]
    ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2)
  }
  ctx.closePath()
}
function fill(ctx, p, colour) {
  if (p.length < 3) return
  ctx.fillStyle = colour
  ctx.beginPath()
  loop(ctx, p)
  ctx.fill()
}
/** The same shape pushed out by an uneven line's width, to go underneath as its black outline. */
function swell(p, ink, seed) {
  const n = p.length
  let turn = 0
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; turn += a[0] * b[1] - b[0] * a[1] }
  if (turn < 0) ink = -ink
  return p.map(([x, y], i) => {
    const a = p[(i + n - 1) % n], b = p[(i + 1) % n]
    let nx = b[1] - a[1], ny = a[0] - b[0]
    const l = Math.hypot(nx, ny) || 1
    const w = ink * (0.95 + 0.4 * Math.sin((i / n) * TAU * 2 + seed) + 0.18 * Math.sin((i / n) * TAU * 5 + seed * 2.3))
    return [x + (nx / l) * w, y + (ny / l) * w]
  })
}

// ---- one drop, from link to liquid -----------------------------------------------------------------

class Drop {
  constructor(link, colour, env) {
    this.colour = colour
    this.env = env
    this.tease = false // not pressed yet
    this.spent = false // another link was pressed: it no longer decides where we go
    this.t = 0
    this.volume = FILL_START
    this.bead = null
    this.falling = null
    this.wet = { half: 0, thick: 0 } // the film under the letters
    this.landed = false
    this.seed = env.rand() * TAU

    let box = null
    if (link) {
      const range = document.createRange()
      range.selectNodeContents(link)
      box = range.getBoundingClientRect()
      if (!box.width) box = link.getBoundingClientRect()
    }
    // with no link on the screen (Back, say) it comes in over the top edge
    if (!box || !box.width || box.bottom < 0 || box.top > env.h) box = { left: env.w * 0.5 - 30, right: env.w * 0.5 + 30, bottom: -8, width: 60, height: 16 }
    this.x = (box.left + box.right) / 2
    this.half = box.width / 2
    this.mouth = Math.max(box.bottom - 1, link ? link.getBoundingClientRect().bottom - 4 : -8) // the link's own underline swells
    // it falls past whatever lies just under the link, to the next liquid with room for a proper drop
    this.from = this.mouth + 0.17 * env.h
    if (env.surface(this.x, this.from) > env.h * 0.97 && env.surface(this.x, this.mouth + 80) < env.h * 0.97) this.from = this.mouth + 80
    const fall = env.surface(this.x, this.from) - this.mouth
    this.scale = clamp(fall / 125, 0.8, clamp(env.w / 640, 1.2, 2.1))
    this.floor = Math.max(this.mouth + fall, this.mouth + 112 * this.scale)
    this.hitAt = this.floor
  }

  step(dt) {
    this.t += dt
    const s = Math.max(1, this.scale), film = this.wet
    if (!this.falling && !this.spent) {
      const filled = (this.volume - FILL_START) / (FILL_END - FILL_START)
      const gather = smooth((this.t - SOAK * 0.35) / (SOAK * 2.4))
      film.half = this.half * (1.04 - 0.5 * gather)
      film.thick = 6.5 * s * smooth(this.t / SOAK) * (1 - 0.3 * filled)
      if (!this.bead && this.t > SOAK * 0.6) this.bead = Chain.bead()
    } else {
      film.thick = Math.max(0, film.thick - 34 * s * dt)
      film.half *= 1 - 2 * dt
      if (this.bead) {
        const k = 1 - 26 * dt
        this.bead.retract(k)
        this.volume *= k
        if (this.volume < 260) this.bead = null
      }
    }
    if (this.falling && !this.landed) {
      // the liquid it is falling towards may be moving
      const y = this.env.surface(this.x, this.from)
      this.floor = Math.max(y, this.mouth + 112 * this.scale)
      this.hitAt = this.floor
    } else if (this.landed) this.floor = clamp(this.env.surface(this.x, this.from), this.hitAt - 30, this.hitAt + 70 * this.scale)
  }

  flow(dt) {
    if (this.bead) {
      if (!this.falling && !this.spent) {
        const next = this.tease ? Math.min(FILL_TEASE, this.volume + 26000 * dt) : Math.min(FILL_END, this.volume + (FILL_END / FILL_TIME) * dt)
        this.bead.scaleVolume(next / this.volume)
        this.volume = next
      }
      this.bead.step(dt, this.tease ? HANG_VISCOSITY : this.t < SOAK + 0.08 ? SWELL_VISCOSITY : VISCOSITY, this.falling || this.spent ? 0 : GRAVITY, Infinity)
      if (!this.falling && !this.spent && !this.tease) {
        const at = this.bead.neck()
        if (at > 0) {
          const [left, drop] = this.bead.split(at)
          this.falling = drop
          this.bead = left
          this.volume = left.vol.reduce((a, b) => a + b, 0)
        }
      }
    }
    if (this.falling && this.falling.n > 2) this.falling.step(dt, FALL_VISCOSITY, GRAVITY, (this.floor - this.mouth) / this.scale)
  }

  /** Hanging without moving: nothing left to work out. */
  get quiet() {
    if (!this.tease || this.spent || this.t < 0.8 || !this.bead) return false
    return Math.abs(this.bead.v[this.bead.n]) < 2
  }
  get hits() { return !!this.falling && this.falling.tip * this.scale + this.mouth >= this.floor - 0.5 }
  get gone() { return this.falling ? this.falling.n <= 2 && !this.bead && !this.wet.thick : this.spent && !this.bead && !this.wet.thick }

  /** What it brings to the liquid: half-width, side-on area, and speed. */
  load() {
    const f = this.falling, s = this.scale
    let area = 0, r = 0, p = 0, vol = 0
    for (let i = 0; i < f.n; i++) {
      const w = Math.min(WIDEST, f.radius(i))
      area += 2 * w * (f.z[i + 1] - f.z[i])
      r = Math.max(r, w)
      p += (f.vol[i] * (f.v[i] + f.v[i + 1])) / 2
      vol += f.vol[i]
    }
    return { r: r * s, area: area * s * s, vy: Math.min((p / vol) * s, 2400) }
  }

  draw(ctx, ink) {
    const { x, scale: s, mouth, wet, bead } = this
    if (wet.thick > 0.3 || bead) {
      const end = Math.max(wet.thick, bead ? bead.tip * s : 0), right = [], n = 34
      let widest = 0
      for (let i = 0; i <= n; i++) {
        const y = end * (1 - Math.cos((i / n) * Math.PI)) / 2 // closer together at both ends
        const u = y / Math.max(wet.thick, 0.01)
        const film = u < 1 ? wet.half * Math.sqrt(1 - u * u) : 0
        const w = join(film, bead ? bead.width(y / s) * s : 0, 7 * s * smooth(end / 12))
        widest = Math.max(widest, w)
        right.push([w, y])
      }
      right[n][0] = 0
      const line = Math.min(ink, end * 0.35)
      const shape = [[x, mouth], ...right.map(([w, y]) => [x + w, mouth + y]), ...right.slice(0, n).reverse().map(([w, y]) => [x - w, mouth + y])]
      fill(ctx, swell(shape, line, this.seed), BLACK)
      fill(ctx, shape, this.colour)
    }
    const f = this.falling
    if (f && f.n > 2) {
      const top = f.z[0], end = f.tip, right = [], n = 30, wide = this.landed ? 1 + 0.5 * smooth((this.sunk ?? 0) / 0.05) : 1
      for (let i = 0; i <= n; i++) {
        const at = top + (end - top) * (1 - Math.cos((i / n) * Math.PI)) / 2
        right.push([f.width(at) * s * wide, at * s])
      }
      right[0][0] = 0
      if (this.landed) right[n][0] = right[n - 1][0]
      const shape = [...right.map(([w, y]) => [x + w, mouth + y]), ...right.slice(1, this.landed ? n + 1 : n).reverse().map(([w, y]) => [x - w, mouth + y])]
      fill(ctx, swell(shape, ink, this.seed + 1), BLACK)
      fill(ctx, shape, this.colour)
    }
  }
}

// ---- the crown -------------------------------------------------------------------------------------

const TILT = 0.27 // how far the surface is turned towards us
const RIM = 16

class Crown {
  constructor(x, y, colour, scale, force, env) {
    this.x = x
    this.y = this.hitY = y
    this.colour = colour
    this.scale = scale
    this.env = env
    this.t = 0
    this.base = 13
    this.seed = env.rand() * TAU
    this.wall = []
    for (let i = 0; i < RIM; i++) {
      const a = ((i + (env.rand() - 0.5) * 0.4) / RIM) * TAU, long = i % 2 === 0, sheds = long && env.rand() < 0.7
      this.wall.push({
        a, long, r: this.base, z: 0,
        vr: (300 + env.rand() * 100) * force,
        vz: (500 + env.rand() * 130 + (sheds ? 150 : long ? 70 : 0)) * force,
        sheds: sheds ? 0.07 + env.rand() * 0.07 : Infinity,
        size: 3.4 + env.rand() * env.rand() * 5,
      })
    }
  }

  step(dt, shed) {
    this.t += dt
    this.base += 520 * Math.exp(-this.t / 0.075) * dt
    for (const p of this.wall) {
      p.vz -= GRAVITY * dt
      p.vr *= 1 - 3 * dt
      p.r += p.vr * dt
      p.z = Math.max(0, p.z + p.vz * dt)
      if (this.t > p.sheds && p.z > 12) {
        // the tip of a tongue lets go and keeps the speed it had
        p.sheds = Infinity
        const s = this.scale, c = Math.cos(p.a), k = Math.sin(p.a)
        shed({ x: this.x + c * p.r * s, y: this.y + (k * p.r * TILT - p.z) * s, vx: c * p.vr * s * 1.15, vy: (k * p.vr * TILT - p.vz * 1.12) * s, r: p.size * s, s, colour: this.colour, t: 0 })
        p.vz *= 0.72
      }
    }
    // it stands on the liquid, which is moving
    const b = this.base * this.scale * 1.15
    const under = (this.env.surface(this.x - b, this.y - 60) + this.env.surface(this.x + b, this.y - 60)) / 2
    this.y += (clamp(under, this.hitY - 18, this.hitY + 18) - this.y) * Math.min(1, dt / 0.05)
  }

  get done() { return this.t > 0.05 && this.wall.every((p) => p.z <= 0) }

  draw(ctx, ink) {
    const { wall, scale: s, x, y } = this
    let peak = 0
    for (const p of wall) peak = Math.max(peak, p.z * s)
    if (peak < 2) return
    const line = Math.min(ink, peak * 0.3)
    // the lip: blunt tongues with a low sag between them. Angles run from the right, round the front, to the left and back.
    const at = (a, r, z) => [x + Math.cos(a) * r * s, y + (Math.sin(a) * r * TILT - z) * s]
    // seen edge-on, at the two sides, tongues would fold into slivers: there the sheet is drawn as one even wall
    const shown = wall.map((p, i) => {
      const a = wall[(i + RIM - 1) % RIM], b = wall[(i + 1) % RIM], face = smooth(Math.abs(Math.sin(p.a)) * 1.5 - 0.25)
      const z = (a.z + b.z + 2 * p.z) / 4, even = (a.r + b.r + 2 * p.r) / 4
      const h = z + (p.z - z) * face, out = even + (p.r - even) * face
      return { a: p.a, long: p.long, z: h, r: this.base + (out - this.base) * smooth(h / 16) } // what has fallen back is liquid again
    })
    const lip = [], front = []
    for (let i = 0; i < RIM; i++) {
      const p = shown[i]
      const w = p.long ? 0.42 * (TAU / RIM) : 0
      const pts = p.long ? [at(p.a - w, p.r, p.z * 0.97), at(p.a, p.r, p.z), at(p.a + w, p.r, p.z * 0.97)] : [at(p.a, p.r, p.z * 0.86)]
      lip.push(...pts)
      if (i <= RIM / 2) front.push(...(i === 0 ? pts.slice(1) : i === RIM / 2 ? pts.slice(0, 2) : pts))
    }
    const n = 9
    for (let i = n; i >= 0; i--) front.push(at((i / n) * Math.PI, Math.min(this.base, shown[0].r + 2), i === 0 || i === n ? 0 : -1))
    fill(ctx, swell(lip, line, this.seed), BLACK)
    fill(ctx, swell(front, line, this.seed + 2), BLACK)
    // looking down into it: dark, under a rim as thick as the sheet
    fill(ctx, lip, this.colour)
    ctx.save()
    ctx.beginPath()
    loop(ctx, lip)
    ctx.clip()
    const thick = Math.min(9 * s, peak * 0.2) + 34 * s * smooth(1 - peak / (26 * s)) // and it closes as the sheet comes down
    fill(ctx, lip.map(([a, b]) => [x + (a - x) * 0.94, b + thick]), BLACK)
    ctx.restore()
    fill(ctx, front, this.colour)
  }
}

// ---- the passage ---------------------------------------------------------------------------------------

/**
 * page: { leave(link), letGo(), move(id, y, how), knock(x, y, force), enter(), done(id, focus) }, what happens to the words and the scroll.
 * The passage itself only knows `from`, `to` and `t`, and gives them to the world.
 */
export function createPassage(given) {
  const { canvas: under, page, seed = 7 } = given // `given.world` is read each time: main.js may have to replace it
  const canvas = document.createElement('canvas')
  canvas.id = 'drop'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;display:none'
  under.after(canvas)
  const ctx = canvas.getContext('2d')
  const rand = random(seed)
  const env = {
    w: 1, h: 1, rand,
    surface(x, y) {
      const s = given.world.surface?.(clamp(x, 0, env.w), y)
      return Number.isFinite(s) ? Math.min(s, env.h + 20) : env.h * 0.96
    },
  }

  let ceiling = 0 // droplets stay below this, so they never cross the menu
  let pace = LATER
  let drops = []
  let crowns = []
  let beads = [] // loose droplets
  let aim = null // { y, how } of where we are going
  let entered = true
  let hit = false
  let length = 1
  let fine = 0
  let coarse = 0
  let drawn = false
  let wait = 0
  let moving = null // the jump of the page, waiting for cover
  let sinceHit = 0

  const self = {
    from: null, to: null, t: null,
    /** Whether anything is on the drop's canvas. */
    get shown() { return drops.length + crowns.length + beads.length > 0 },
    get active() { return self.to !== null },
    get busy() { return !entered || crowns.length + beads.length > 0 || drops.some((d) => !d.quiet) },
    resize(w, h, menu) {
      env.w = w
      env.h = h
      ceiling = menu
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = w + 'px'
      canvas.style.height = h + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (self.active && !hit) self.finish() // the link is no longer where the drop hung
    },

    /** Someone is resting on a link: a little of that section's colour gathers under it. Pressing lets the rest come. */
    tease(id, link) {
      if (self.active || drops.some((d) => d.tease && !d.spent && d.id === id)) return
      self.calm()
      const d = new Drop(link, given.world.colour?.(id) ?? COLOURS[id], env)
      d.tease = true
      d.id = id
      d.link = link
      drops.push(d)
    },
    calm() { for (const d of drops) if (d.tease) d.spent = true },

    go(id, link, { from, y, how }) {
      if (self.active && id === self.to) return
      if (self.active && !hit && id === self.from) return void self.interrupt() // back where we still are
      let first = true
      try {
        first = !sessionStorage.getItem(SEEN)
        sessionStorage.setItem(SEEN, '1')
      } catch {}
      pace = first ? FIRST : LATER
      const ready = drops.find((d) => d.tease && !d.spent && d.link === link)
      for (const d of drops) if (d !== ready) d.spent = true
      moving = null // passed over on the way to somewhere else
      if (!self.active || hit) self.from = from
      self.to = id
      self.t = 0
      aim = { y, how }
      hit = false
      entered = false
      const colour = given.world.colour?.(id) ?? COLOURS[id]
      const drop = ready ?? new Drop(link, colour, env)
      drop.tease = false
      if (!ready) drops.push(drop)
      page.leave(link)
      given.world.event('go', { id, x: drop.x, y: drop.mouth, colour })
    },

    /** The visitor takes over: a drop that hasn't landed is called off, a flood is hurried along. */
    interrupt() {
      if (!self.active) return
      if (hit) { length = Math.min(length, 0.22); return }
      if (aim.how === 'pop') return self.finish() // the address has already changed
      for (const d of drops) d.spent = true
      const id = self.from
      self.from = self.to = self.t = null
      given.world.event('cancel', {})
      enter()
      page.done(id, false)
    },

    /** Be there already. */
    finish() {
      if (!self.active) return
      moving?.()
      if (!hit) page.move(self.to, aim.y, aim.how)
      drops = []
      crowns = []
      beads = []
      arrive()
      enter()
    },

    step(real) {
      if (!self.busy && !self.active) return
      const dt = real * pace.drop
      fine += dt
      coarse += dt
      for (; fine >= FINE; fine -= FINE) for (const d of drops) d.flow(FINE)
      for (; coarse >= COARSE; coarse -= COARSE) {
        for (const d of drops) {
          const before = d.falling
          d.step(COARSE)
          if (d.landed && (d.sunk = (d.sunk ?? 0) + COARSE) > 0.13) d.falling.n = 2
          if (d.falling && !d.free) { d.free = true; if (!d.spent) page.letGo() }
          if (d.hits && !d.landed) land(d)
        }
        for (const c of crowns) c.step(COARSE, (b) => beads.push(b))
        for (const b of beads) fly(b, COARSE)
      }
      drops = drops.filter((d) => !d.gone)
      crowns = crowns.filter((c) => !c.done)
      beads = beads.filter((b) => !b.done)

      if (self.active && hit) {
        self.t = Math.min(1, self.t + real / length)
        sinceHit += real
        if (moving && (sinceHit > COVER || self.t >= 1)) moving()
        if (self.t >= 1) arrive()
      }
      // the liquid may need a little longer than planned to clear the place for the words
      if (!entered && (self.active ? hit && self.t > 0.5 : (wait += real) > 0)) {
        if (given.world.settled ? given.world.settled() : self.t === null || self.t > 0.8) enter()
        else if (wait > 1.5) enter()
      }
    },

    draw() {
      const busy = self.shown
      if (!busy && !drawn) return
      ctx.clearRect(0, 0, env.w, env.h)
      if (busy !== drawn) canvas.style.display = busy ? 'block' : 'none'
      drawn = busy
      const ink = given.world.ink ?? 5
      for (const b of beads) {
        const speed = Math.hypot(b.vx, b.vy), k = 1 + Math.min(0.4, speed / 3200) + 0.1 * Math.sin(b.t * 60) * Math.exp(-b.t * 6)
        const a = Math.atan2(b.vy, b.vx), line = Math.min(ink * 0.8, b.r * 0.5)
        for (const [grow, c] of [[line, BLACK], [0, b.colour]]) {
          ctx.fillStyle = c
          ctx.beginPath()
          ctx.ellipse(b.x, b.y, b.r * k + grow, b.r / Math.sqrt(k) + grow, a, 0, TAU)
          ctx.fill()
        }
      }
      for (const d of drops) d.draw(ctx, ink)
      for (const c of crowns) c.draw(ctx, ink)
    },

    state: () => ({ drops: drops.length, crowns: crowns.length, beads: beads.length, hit, t: self.t }),
  }

  function land(d) {
    d.landed = true
    const l = d.load(), main = !d.spent && self.active && !hit
    const y = d.floor
    given.world.event('impact', { x: d.x, y, vx: 0, vy: l.vy, r: l.r, area: l.area, mass: l.area, colour: d.colour, from: self.from, to: self.to, main })
    // as high as there is room for under the menu
    const room = Math.sqrt(Math.max(20, y - ceiling - 30) / (100 * d.scale))
    const force = Math.min((main ? 1.25 : 0.6) * clamp(l.vy / 1300, 0.95, 1.35), room)
    crowns.push(new Crown(d.x, y, d.colour, d.scale, force, env))
    if (!main) return
    // the page moves on, and the links with it: what was left hanging has gone back into them
    for (const o of drops) { o.bead = null; o.wet.thick = 0 }
    hit = true
    length = pace.flood
    self.t = 0
    // The page moves once the flood has all but covered the screen: some browsers drop a frame on a long jump, and then
    // what shows is the page's own ground, which is the flood's colour.
    const { to } = self, { y: end, how } = aim
    sinceHit = 0
    moving = () => { moving = null; page.move(to, end, how) }
    page.knock?.(d.x, y, clamp(l.area * l.vy * 1.6e-5, 40, 190))
  }

  function fly(b, dt) {
    b.t += dt
    b.vy += GRAVITY * 0.9 * b.s * dt
    // once the flood has passed over it there is nothing left for it to stand out from
    if (hit && self.t > 0.4 * (LATER.flood / length)) { b.r *= 1 - 26 * dt; if (b.r < 1.5) b.done = true }
    b.x += b.vx * dt
    b.y += b.vy * dt
    if (b.x < -40 || b.x > env.w + 40 || b.y > env.h + 40) return void (b.done = true)
    if (b.vy > 0 && b.y >= env.surface(b.x, b.y - Math.max(24, b.vy * dt * 2)) - 1) {
      b.done = true
      given.world.event('impact', { x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: b.r, area: Math.PI * b.r * b.r, mass: Math.PI * b.r * b.r, colour: b.colour, main: false })
    }
  }

  function enter() {
    if (entered) return
    entered = true
    page.enter()
  }
  function arrive() {
    moving?.()
    const id = self.to
    wait = 0
    self.from = self.to = self.t = null
    hit = false
    given.world.event('arrive', { id })
    page.done(id, true)
  }

  return self
}
