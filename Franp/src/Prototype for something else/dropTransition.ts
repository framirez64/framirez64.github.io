/**
 * The section-to-section transition: the colour of the place you're going to soaks out
 * of the link's letters, gathers under them into a hanging bead, pinches off and falls.
 * It hits a surface low on the screen, throws a crown, jolts the page, and floods it.
 * The scroll jump happens once the flood covers everything, onto a section whose
 * background is that same colour, so the flood becomes the page.
 *
 * Everything is one flat colour on one canvas laid over the page. The canvas never takes
 * pointer input. The motion is simulated at a fixed step rather than eased:
 *   - Chain   the bead and the falling drop, as a stack of liquid slices under surface
 *             tension, viscosity and gravity. The neck, the pinch and the wobble come out
 *             of that; nothing draws them on purpose.
 *   - Stain   the wet patch around the letters: a distance field grown by a fibre noise,
 *             blended with the top of the bead.
 *   - Splash  the crown and its droplets: ballistic points in 3D, seen from low down.
 *   - Front   the flood's edge: a closed line of points pushed outward unevenly.
 *   - Ripples a radial wave, drawn as crisp bands. The last thing to go still.
 *
 * Lengths inside the simulation are in "units" (`scale` CSS pixels each), so the drop
 * behaves the same on every screen. If a label sits too low on the screen to drop
 * anything (Back to top), the whole thing runs upside down: the drop falls up the page.
 *
 * The first transition of a visit takes its time; after that it runs quicker.
 */

/** How fast simulated time runs against real time, before and after the impact. */
type Pace = { drop: number; flood: number }
const FULL: Pace = { drop: 0.64, flood: 0.86 }
const QUICK: Pace = { drop: 1.12, flood: 1.3 }
const SEEN_KEY = 'rf-drop-seen'

const TAU = Math.PI * 2
const STEP = 1 / 9000 // seconds; the thin slices at a drop's tip are stiff
const COARSE = 1 / 600 // everything that isn't the chain

const GRAVITY = 5200 // units/s²
const TENSION = 1.6e6
const VISCOSITY = 300
const RUSH = 6e-4 // how much the air rushing past draws a falling drop out, by speed squared
const FALL_VISCOSITY = 800 // once it's falling, so it settles from teardrop to egg without jiggling
const SWELL_VISCOSITY = 1100 // while the bead is filling, so it swells instead of bouncing
const MOUTH = 13 // radius of the bead where it hangs from the label
const WIDEST = 19 // no slice is drawn wider than this until the drop lands
const FILL_START = 2500 // volume, units³
const FILL_END = 21000
const FILL_TIME = 0.26
const NECK_BREAKS = 2.6 // radius

const SOAK = 0.16 // seconds the colour spreads from the letters before a bead starts
const SQUEEZE = 0.07 // the label stays pushed in this long after letting go
const FLOOR = 0.9 // the surface the drop hits, as a share of the screen's height
const CEILING = 0.24 // and the one it hits falling up
const FALL = 212 // units from label to floor that the drop is tuned for
const SHORTEST = 128 // with less than this it would land before it has let go
const LETTERS = 36 // CSS pixels of label height per unit of scale: bigger letters, bigger drop
const STAIN_PIXELS = 150000

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
const smooth = (x: number) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}

/** Seeded, so every drop of a visit differs but one can be replayed. */
function random(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---- the bead and the drop --------------------------------------------------------------

/**
 * A body of liquid as a stack of round slices, top to bottom. Each slice keeps its
 * volume, so where the stack stretches it thins. Surface tension is the gradient of the
 * stack's surface area; viscosity resists stretching and is solved implicitly, which is
 * what keeps thin necks stable.
 */
class Chain {
  n: number
  vol: Float64Array
  z: Float64Array // slice boundaries, n + 1 of them
  v: Float64Array
  hung: boolean // the top is held at the label
  mouth = MOUTH // radius where it hangs
  // scratch
  private r: Float64Array
  private dr: Float64Array
  private dc: Float64Array
  private dl: Float64Array
  private b: Float64Array
  private c: Float64Array
  private d: Float64Array

  constructor(vol: Float64Array, z: Float64Array, v: Float64Array, hung: boolean) {
    const n = vol.length
    this.n = n
    this.vol = vol
    this.z = z
    this.v = v
    this.hung = hung
    this.r = new Float64Array(n)
    this.dr = new Float64Array(n)
    this.dc = new Float64Array(n)
    this.dl = new Float64Array(n)
    this.b = new Float64Array(n + 1)
    this.c = new Float64Array(n + 1)
    this.d = new Float64Array(n + 1)
  }

  /** A shallow bulge under the label, ready to fill. */
  static bead() {
    const n = 32
    const vol = new Float64Array(n)
    const z = new Float64Array(n + 1)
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

  radius(i: number) {
    return Math.sqrt(this.vol[i] / (Math.PI * (this.z[i + 1] - this.z[i])))
  }

  get tip() {
    return this.z[this.n]
  }

  scaleVolume(k: number) {
    for (let i = 0; i < this.n; i++) this.vol[i] *= k
  }

  /** Pulls it back up towards the label, down to a share `k` of its volume. */
  retract(k: number) {
    const shorter = k ** 0.8
    this.scaleVolume(k)
    this.mouth *= k ** 0.25
    for (let j = 1; j <= this.n; j++) this.z[j] = this.z[0] + (this.z[j] - this.z[0]) * shorter
  }

  step(dt: number, viscosity: number, gravity: number, floor: number) {
    const { vol, z, v, r, dr, dc, dl, b, c, d } = this
    let n = this.n
    // slices that have reached the floor belong to the splash now
    while (n > 2 && z[n - 1] >= floor - 0.05) n--
    this.n = n
    const grounded = z[n] >= floor
    if (grounded) {
      z[n] = floor
      v[n] = 0
    }

    // surface area and how it changes with each radius (dr), slice centre (dc) and length (dl)
    for (let i = 0; i < n; i++) {
      r[i] = this.radius(i)
      dr[i] = dc[i] = dl[i] = 0
    }
    for (let i = 0; i < n - 1; i++) {
      const dz = (z[i + 2] - z[i]) / 2
      const e = r[i + 1] - r[i]
      const h = Math.sqrt(dz * dz + e * e) || 1e-6
      const s = (Math.PI * (r[i] + r[i + 1])) / h
      dr[i] += Math.PI * h - s * e
      dr[i + 1] += Math.PI * h + s * e
      dc[i + 1] += s * dz
      dc[i] -= s * dz
    }
    const cap = (i: number) => {
      const q = (z[i + 1] - z[i]) / 2
      const h = Math.sqrt(r[i] * r[i] + q * q)
      dr[i] += Math.PI * (h + (r[i] * r[i]) / h)
      dl[i] += (Math.PI * r[i] * q) / h / 2
    }
    cap(n - 1)
    if (this.hung) {
      const q = (z[1] - z[0]) / 2
      const e = r[0] - this.mouth
      const h = Math.sqrt(q * q + e * e) || 1e-6
      const s = (Math.PI * (r[0] + this.mouth)) / h
      dr[0] += Math.PI * h + s * e
      dl[0] += (s * q) / 2
    } else cap(0)

    // a falling drop is drawn out along its path the faster it goes
    let middle = 0
    let rush = 0
    if (!this.hung && !grounded) {
      let speed = 0
      let all = 0
      for (let i = 0; i < n; i++) {
        middle += (vol[i] * (z[i] + z[i + 1])) / 2
        speed += (vol[i] * (v[i] + v[i + 1])) / 2
        all += vol[i]
      }
      middle /= all
      rush = RUSH * Math.min(1250, speed / all) ** 2
    }

    // momentum, with viscosity on the left-hand side: a tridiagonal system
    let below = 0
    for (let j = 0; j <= n; j++) {
      const m = ((j ? vol[j - 1] : 0) + (j < n ? vol[j] : 0)) / 2
      let f = 0
      let next = 0
      if (j < n) {
        const len = z[j + 1] - z[j]
        f += dl[j] - (dr[j] * r[j]) / (2 * len) - dc[j] / 2
        next = ((3 * viscosity * vol[j]) / (len * len)) * dt
      }
      if (j > 0) f -= dl[j - 1] - (dr[j - 1] * r[j - 1]) / (2 * (z[j] - z[j - 1])) + dc[j - 1] / 2
      b[j] = m + below + next
      c[j] = -next
      d[j] = m * (v[j] + dt * ((TENSION * f) / m + gravity + rush * (z[j] - middle)))
      if ((j === 0 && this.hung) || (j === n && grounded)) {
        b[j] = 1
        c[j] = d[j] = 0
        below = 0
      }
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

  /** Where the neck lets go, once it has thinned to nothing. It goes near the top, so the
   *  drop leaves with the thread as its tail. */
  neck() {
    let at = -1
    let widest = 0
    let thinnest = NECK_BREAKS
    for (let i = this.n - 5; i > 1; i--) {
      const r = this.radius(i)
      widest = Math.max(widest, r)
      if (widest < 3 * r || r > thinnest * 1.35) continue
      thinnest = Math.min(thinnest, r)
      at = i
    }
    return thinnest < NECK_BREAKS ? at : -1
  }

  split(at: number): [Chain, Chain] {
    const part = (a: number, b: number, hung: boolean) =>
      new Chain(this.vol.slice(a, b), this.z.slice(a, b + 1), this.v.slice(a, b + 1), hung)
    return [part(0, at, true), part(at + 1, this.n, false)]
  }

  /** Half-width at height z, or -1 outside the body. */
  width(at: number) {
    const { n, z } = this
    if (at < z[0] || at > z[n]) return -1
    let i = 0
    while (i < n - 1 && z[i + 1] < at) i++
    const mid = (z[i] + z[i + 1]) / 2
    const j = at < mid ? i - 1 : i + 1
    const r = Math.min(WIDEST, this.radius(i))
    if (j < 0) return this.hung ? this.mouth + ((r - this.mouth) * (at - z[0])) / (mid - z[0]) : r
    if (j >= n) return r * Math.sqrt(Math.max(0, 1 - (at - mid) / (z[n] - mid)))
    const other = (z[j] + z[j + 1]) / 2
    return r + (Math.min(WIDEST, this.radius(j)) - r) * ((at - mid) / (other - mid))
  }

  /** The silhouette, drawn at (x, y) with `s` pixels to the unit. */
  trace(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, widest = WIDEST) {
    const { n, z } = this
    const px = [this.hung ? this.mouth : 0]
    const py = [z[0]]
    for (let i = 0; i < n; i++) {
      px.push(Math.min(widest, this.radius(i)))
      py.push((z[i] + z[i + 1]) / 2)
    }
    px.push(0)
    py.push(z[n])
    const m = px.length
    for (let i = m - 2; i >= (this.hung ? 0 : 1); i--) {
      px.push(-px[i])
      py.push(py[i])
    }
    blob(ctx, px.map((v) => x + v * s), py.map((v) => y + v * s))
  }
}

/** Adds a smooth closed curve through the midpoints of the given points. */
function loop(ctx: CanvasRenderingContext2D, x: number[], y: number[]) {
  const n = x.length
  ctx.moveTo((x[n - 1] + x[0]) / 2, (y[n - 1] + y[0]) / 2)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    ctx.quadraticCurveTo(x[i], y[i], (x[i] + x[j]) / 2, (y[i] + y[j]) / 2)
  }
}

function blob(ctx: CanvasRenderingContext2D, x: number[], y: number[]) {
  ctx.beginPath()
  loop(ctx, x, y)
  ctx.fill()
}

// ---- the wet patch around the letters ---------------------------------------------------

/** Distance (in pixels) from every pixel to the nearest one that is set. */
function distances(inside: Uint8Array, w: number, h: number) {
  const FAR = 1e9
  const out = new Float32Array(w * h)
  const size = Math.max(w, h)
  const f = new Float64Array(size)
  const hull = new Int32Array(size)
  const edge = new Float64Array(size + 1)
  const line = (at: number, stride: number, n: number) => {
    for (let i = 0; i < n; i++) f[i] = out[at + i * stride]
    let k = 0
    hull[0] = 0
    edge[0] = -FAR
    edge[1] = FAR
    for (let q = 1; q < n; q++) {
      let s: number
      do {
        const p = hull[k]
        s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p)
      } while (s <= edge[k] && --k > -1)
      hull[++k] = q
      edge[k] = s
      edge[k + 1] = FAR
    }
    k = 0
    for (let q = 0; q < n; q++) {
      while (edge[k + 1] < q) k++
      out[at + q * stride] = (q - hull[k]) ** 2 + f[hull[k]]
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = inside[i] ? 0 : 1e6
  for (let x = 0; x < w; x++) line(x, w, h)
  for (let y = 0; y < h; y++) line(y * w, 1, w)
  for (let i = 0; i < out.length; i++) out[i] = Math.sqrt(out[i])
  return out
}

/** The label's letters where the browser put them, whatever the font and spacing. */
function drawLetters(ctx: CanvasRenderingContext2D, label: HTMLElement) {
  const node = label.firstChild
  if (!(node instanceof Text)) return
  const css = getComputedStyle(label)
  ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`
  ctx.textBaseline = 'alphabetic'
  const m = ctx.measureText('x')
  const range = document.createRange()
  const text = node.data
  for (let i = 0; i < text.length; i++) {
    range.setStart(node, i)
    range.setEnd(node, i + 1)
    const r = range.getBoundingClientRect()
    if (!r.width) continue
    const ch = css.textTransform === 'uppercase' ? text[i].toUpperCase() : text[i]
    const extra = r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent
    ctx.fillText(ch, r.left, r.top + extra / 2 + m.fontBoundingBoxAscent)
  }
}

class Stain {
  private w: number
  private h: number
  private left: number // CSS pixels, on screen
  private top: number
  private dpr: number
  private dist: Float32Array // CSS pixels to the nearest letter
  private grain: Float32Array // how readily the paper takes the colour here
  private image: ImageData
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D

  constructor(label: HTMLElement, box: DOMRect, up: boolean, scale: number, screen: number, rand: () => number) {
    const side = 30 * scale
    const near = 14 * scale
    const far = 62 * scale // room for the bead to blend in
    // every pixel is worked out in script, so a big label gets slightly coarser ones
    const area = (box.width + side * 2) * (box.height + near + far)
    const dpr = (this.dpr = Math.min(screen, Math.max(1, Math.sqrt(STAIN_PIXELS / area))))
    this.left = Math.floor(box.left - side)
    this.top = Math.floor(box.top - (up ? far : near))
    const w = (this.w = Math.ceil((box.width + side * 2) * dpr))
    const h = (this.h = Math.ceil((box.height + near + far) * dpr))
    this.canvas = document.createElement('canvas')
    this.canvas.width = w
    this.canvas.height = h
    const ctx = (this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!)
    ctx.setTransform(dpr, 0, 0, dpr, -this.left * dpr, -this.top * dpr)
    drawLetters(ctx, label)
    this.image = ctx.getImageData(0, 0, w, h)
    const inside = new Uint8Array(w * h)
    for (let i = 0; i < inside.length; i++) inside[i] = this.image.data[i * 4 + 3] > 110 ? 1 : 0
    this.dist = distances(inside, w, h)
    for (let i = 0; i < this.dist.length; i++) this.dist[i] /= dpr

    // paper fibres: two sizes of value noise
    this.grain = new Float32Array(w * h)
    for (const [cell, amount] of [
      [7 * scale * dpr, 0.55],
      [2.6 * scale * dpr, 0.2],
    ]) {
      const cols = Math.ceil(w / cell) + 2
      const g = Float32Array.from({ length: cols * (Math.ceil(h / cell) + 2) }, () => rand() * 2 - 1)
      for (let y = 0; y < h; y++) {
        const gy = Math.floor(y / cell)
        const fy = smooth(y / cell - gy)
        for (let x = 0; x < w; x++) {
          const gx = Math.floor(x / cell)
          const fx = smooth(x / cell - gx)
          const k = gy * cols + gx
          const a = g[k] + (g[k + 1] - g[k]) * fx
          const b = g[k + cols] + (g[k + cols + 1] - g[k + cols]) * fx
          this.grain[y * w + x] += (a + (b - a) * fy) * amount
        }
      }
    }
    for (let i = 0; i < this.grain.length; i++) this.grain[i] += 1
  }

  /**
   * Draws the patch: letters grown by `wet` pixels, a film of liquid under them (`film`
   * half-width and thickness) and the top of the hanging bead, run together the way
   * liquids do. Heights are measured down from the bead's mouth, in the drop's direction.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    rgb: number[],
    wet: number,
    film: { half: number; thick: number },
    bead: Chain | null,
    at: { x: number; mouth: number; dir: number; scale: number },
  ) {
    const { w, h, dpr, dist, grain, image } = this
    const data = image.data
    const k = 7 * at.scale // how generously the parts run together
    for (let y = 0; y < h; y++) {
      const z = (this.top + (y + 0.5) / dpr - at.mouth) * at.dir
      let beadR = -1
      let slope = 1
      if (bead) {
        beadR = bead.width(z / at.scale) * at.scale
        if (beadR >= 0) {
          const near = bead.width(z / at.scale + 1) * at.scale
          if (near >= 0) slope = 1 / Math.hypot(1, (near - beadR) / at.scale)
        }
      }
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        let f = wet > 0 ? dist[i] - wet * grain[i] : 99
        const dx = Math.abs(this.left + (x + 0.5) / dpr - at.x)
        if (film.thick > 0) {
          const ex = Math.max(0, dx - film.half)
          const g = Math.sqrt(ex * ex + z * z) - film.thick * (0.8 + 0.2 * grain[i])
          const m = Math.max(0, k - Math.abs(f - g)) / k
          f = Math.min(f, g) - (m * m * k) / 4
        }
        if (beadR >= 0) {
          const g = (dx - beadR) * slope
          const m = Math.max(0, k - Math.abs(f - g)) / k
          f = Math.min(f, g) - (m * m * k) / 4
        }
        const a = clamp(0.5 - f * dpr, 0, 1)
        const p = i * 4
        data[p] = rgb[0]
        data[p + 1] = rgb[1]
        data[p + 2] = rgb[2]
        data[p + 3] = a * 255
      }
    }
    this.ctx.putImageData(image, 0, 0)
    ctx.drawImage(this.canvas, this.left, this.top, w / dpr, h / dpr)
  }
}

// ---- the crown --------------------------------------------------------------------------

const TILT = 0.3 // how far round the surface is turned towards us: a circle on it is this flat
const RIM = 26 // points around the crown
const SQUASH = 0.016 // the drop flattens for this long before the crown leaves the surface

type Droplet = { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; landed: number }

/** Heights and distances in units, from the point of impact. */
class Splash {
  t = -SQUASH
  private wall: { a: number; vr: number; vz: number; z: number; r: number }[] = []
  private fingers: { i: number; free: number; d: Droplet }[] = []
  private base = 12

  constructor(rand: () => number, force: number) {
    for (let i = 0; i < RIM; i++) {
      const a = ((i + (rand() - 0.5) * 0.5) / RIM) * TAU
      const long = i % 2 === 0
      const vr = (330 + rand() * 120) * force
      const vz = (430 + rand() * 170 + (long ? 120 : 0)) * force
      this.wall.push({ a, vr, vz, z: 0, r: this.base })
      if (long && rand() < 0.86) {
        const k = 1.16 + rand() * 0.5
        const d = { x: 0, y: 0, z: 0, vx: Math.cos(a) * vr * k, vy: Math.sin(a) * vr * k, vz: vz * k, r: 2.4 + rand() * rand() * 4.6, landed: 0 }
        d.x = Math.cos(a) * this.base
        d.y = Math.sin(a) * this.base
        this.fingers.push({ i, free: 0.075 + rand() * 0.07, d })
      }
    }
  }

  step(dt: number) {
    this.t += dt
    if (this.t < 0) return
    this.base += 640 * Math.exp(-this.t / 0.07) * dt
    for (const p of this.wall) {
      p.vz -= GRAVITY * dt
      p.vr *= 1 - 3 * dt
      p.r += p.vr * dt
      p.z = Math.max(0, p.z + p.vz * dt)
    }
    for (const { d } of this.fingers) {
      if (d.landed) {
        d.landed += dt
        continue
      }
      d.vz -= GRAVITY * 0.8 * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      d.z += d.vz * dt
      if (d.z <= 0) d.landed = dt
    }
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
    if (this.t < 0) return
    const { wall } = this
    const top = wall.map((p) => ({
      x: x + Math.cos(p.a) * p.r * s,
      y: y + (Math.sin(p.a) * p.r * TILT - p.z) * s,
      up: p.z > 0,
    }))
    const foot = wall.map((p) => {
      const r = Math.min(this.base, p.r)
      return { x: x + Math.cos(p.a) * r * s, y: y + Math.sin(p.a) * r * TILT * s }
    })
    ctx.beginPath()
    for (let i = 0; i < RIM; i++) {
      const j = (i + 1) % RIM
      if (!top[i].up && !top[j].up) continue
      // the rim sags between its points; each panel is wound the same way so they add up
      const mx = (top[i].x + top[j].x) / 2
      const my = (top[i].y + top[j].y) / 2
      const sag = Math.min(wall[i].z, wall[j].z) * 0.28 * s
      ctx.moveTo(foot[i].x, foot[i].y)
      ctx.lineTo(top[i].x, top[i].y)
      ctx.quadraticCurveTo(mx, my + sag, top[j].x, top[j].y)
      ctx.lineTo(foot[j].x, foot[j].y)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
    }
    for (const f of this.fingers) {
      const { d } = f
      const px = x + d.x * s
      const py = y + (d.y * TILT - d.z) * s
      if (d.landed) {
        // a spot on the page, until the flood takes it
        const r = d.r * s * (1 + 0.9 * (1 - Math.exp(-d.landed / 0.03)))
        ctx.beginPath()
        ctx.ellipse(px, py, r, r * TILT * 1.4, 0, 0, TAU)
        ctx.fill()
        continue
      }
      const vy = d.vy * TILT - d.vz
      const speed = Math.hypot(d.vx, vy)
      const stretch = 1 + Math.min(0.55, speed / 1900) + 0.12 * Math.sin(this.t * 70 + f.i) * Math.exp(-this.t * 5)
      ctx.beginPath()
      ctx.ellipse(px, py, d.r * s * stretch, (d.r * s) / Math.sqrt(stretch), Math.atan2(vy, d.vx), 0, TAU)
      ctx.fill()
      // joined to the crown by a neck that thins until it lets go, then snaps back
      if (!top[f.i].up) continue
      const back = this.t < f.free ? 1 : Math.exp(-(this.t - f.free) / 0.022)
      if (back < 0.08) continue
      const root = foot[f.i]
      const bend = top[f.i]
      const ex = bend.x + (px - bend.x) * back
      const ey = bend.y + (py - bend.y) * back
      const len = Math.hypot(ex - root.x, ey - root.y) || 1
      const nx = -(ey - root.y) / len
      const ny = (ex - root.x) / len
      const a = 9 * s
      const b = (this.t < f.free ? d.r * 0.7 : 0.9) * s
      const thin = (0.6 + 3 * Math.max(0, 1 - this.t / f.free)) * s
      ctx.beginPath()
      ctx.moveTo(root.x + nx * a, root.y + ny * a)
      ctx.quadraticCurveTo(bend.x + nx * thin, bend.y + ny * thin, ex + nx * b, ey + ny * b)
      ctx.lineTo(ex - nx * b, ey - ny * b)
      ctx.quadraticCurveTo(bend.x - nx * thin, bend.y - ny * thin, root.x - nx * a, root.y - ny * a)
      ctx.fill()
    }
  }
}

// ---- the flood --------------------------------------------------------------------------

const EDGE = 144 // points along the flood's edge
const FLOOD_DRAG = 5
const FLOOD_DELAY = 0.06 // the hit gets a moment to itself before the flood opens up

type Bounds = { left: number; right: number; top: number; bottom: number }

/** A flood starts out as flat as the splash it came from and stands up as it grows. */
const standing = (r: number, reach: number) => TILT + (1 - TILT) * smooth(r / (reach * 0.42))

class Front {
  colour: string
  open: boolean // whether it's being fed. Otherwise it's a splat that stays put
  private r = new Float64Array(EDGE)
  private v = new Float64Array(EDGE)
  ease = new Float64Array(EDGE) // how easily the liquid moves in this direction
  private reach: number
  private push: number
  private t = 0

  constructor(colour: string, open: boolean, scale: number, reach: number, time: number, rand: () => number) {
    this.colour = colour
    this.open = open
    this.reach = reach
    const k = FLOOD_DRAG
    this.push = (reach * k) / (time - (1 - Math.exp(-k * time)) / k)

    // rounded lobes with tight valleys between them, in two sizes
    const lobes = (count: number) => {
      const at = Array.from({ length: count }, (_, i) => ((i + 0.2 + rand() * 0.6) / count) * TAU)
      const size = at.map(() => 0.45 + rand() * 0.55)
      return (a: number) => {
        let best = 0
        for (let i = 0; i < count; i++) {
          const gap = Math.abs(((a - at[i] + Math.PI * 3) % TAU) - Math.PI) / (TAU / count)
          best = Math.max(best, size[i] * Math.sqrt(Math.max(0, 1 - gap * gap)))
        }
        return best
      }
    }
    const big = lobes(7)
    const small = lobes(17)
    for (let i = 0; i < EDGE; i++) {
      const a = (i / EDGE) * TAU
      this.ease[i] = 0.8 + 0.62 * big(a) + 0.26 * small(a)
      this.r[i] = 12 * scale
      this.v[i] = 720 * scale * (0.7 + 0.5 * small(a))
    }
  }

  step(dt: number) {
    this.t += dt
    const { r, v } = this
    const feed = this.open ? this.push * smooth((this.t - FLOOD_DELAY) / 0.08) : 0
    const drag = this.open ? FLOOD_DRAG : 12
    let last = r[EDGE - 1]
    const first = r[0]
    for (let i = 0; i < EDGE; i++) {
      const next = i < EDGE - 1 ? r[i + 1] : first
      const pull = 420 * (last - 2 * r[i] + next)
      last = r[i]
      v[i] += (feed * this.ease[i] + pull - drag * v[i]) * dt
      r[i] += v[i] * dt
    }
  }

  private point(i: number): [number, number] {
    const a = (i / EDGE) * TAU
    const r = this.r[i]
    return [Math.cos(a) * r, Math.sin(a) * r * standing(r, this.reach)]
  }

  covers(x: number, y: number, b: Bounds) {
    const pad = 3
    for (let i = 0; i < EDGE; i++) {
      const [px, py] = this.point(i)
      if (x + px > b.left - pad && x + px < b.right + pad && y + py > b.top - pad && y + py < b.bottom + pad) return false
    }
    // an edge between two points could still cut across a corner
    for (const cx of [b.left, b.right]) {
      for (const cy of [b.top, b.bottom]) {
        let inside = false
        for (let i = 0; i < EDGE; i++) {
          const [ax, ay] = this.point(i)
          const [bx, by] = this.point((i + 1) % EDGE)
          if (y + ay > cy !== y + by > cy && cx < x + ax + ((cy - y - ay) / (by - ay)) * (bx - ax)) inside = !inside
        }
        if (!inside) return false
      }
    }
    return true
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const px: number[] = []
    const py: number[] = []
    for (let i = 0; i < EDGE; i++) {
      const [a, b] = this.point(i)
      px.push(x + a)
      py.push(y + b)
    }
    ctx.fillStyle = this.colour
    blob(ctx, px, py)
  }
}

// ---- what's left moving -----------------------------------------------------------------

const RINGS = 150 // cells from the impact out to the farthest corner
const RIPPLE_SPEED = 1500 // CSS pixels per second
const RIPPLE_SHOWS = 0.09 // how high the surface has to stand to be drawn

/** The surface of the flood: a wave spreading from where the drop went in. */
class Ripples {
  private u = new Float64Array(RINGS)
  private v = new Float64Array(RINGS)
  private cell: number
  private reach: number
  private t = -0.04

  constructor(reach: number) {
    this.reach = reach
    this.cell = reach / (RINGS - 20)
  }

  step(dt: number) {
    this.t += dt
    if (this.t < 0) return
    const { u, v } = this
    const k = (RIPPLE_SPEED / this.cell) ** 2
    // the hole the drop made closes, overshoots, and bobs a few times
    const bob = -1.5 * Math.sin(this.t * TAU * 6.5) * Math.exp(-this.t / 0.26)
    for (let i = 1; i < RINGS - 1; i++) {
      const fade = 2.2 + (i > RINGS - 20 ? (i - RINGS + 20) * 4 : 0) // no echo off the far edge
      v[i] += (k * (u[i - 1] - 2 * u[i] + u[i + 1] + (u[i + 1] - u[i - 1]) / (2 * i)) - fade * v[i]) * dt
    }
    for (let i = 1; i < RINGS - 1; i++) u[i] += v[i] * dt
    for (let i = 0; i < 4; i++) u[i] = bob
    if (this.t > 1.3) u.fill(0)
  }

  /** Radii where a visible crest starts and ends. */
  bands() {
    const out: [number, number][] = []
    let from = 0
    for (let i = 1; i < RINGS; i++) {
      const a = this.u[i - 1] - RIPPLE_SHOWS
      const b = this.u[i] - RIPPLE_SHOWS
      if (a <= 0 && b > 0) from = (i - 1 + a / (a - b)) * this.cell
      if (a > 0 && b <= 0) out.push([from, (i - 1 + a / (a - b)) * this.cell])
    }
    return out
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number, ease: Float64Array) {
    const line = (r: number) => {
      const n = EDGE / 2
      const px: number[] = []
      const py: number[] = []
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU
        const k = r * (0.8 + 0.2 * ease[i * 2]) // out of round the same way the flood is
        px.push(x + Math.cos(a) * k)
        py.push(y + Math.sin(a) * k * standing(k, this.reach))
      }
      loop(ctx, px, py)
    }
    for (const [a, b] of this.bands()) {
      ctx.beginPath()
      line(b)
      if (a > 0) line(a)
      ctx.fill('evenodd')
    }
  }
}

/** Pieces of the page that get knocked as the shock goes by and spring back. */
class Jolt {
  private parts: { el: HTMLElement; ox: number; oy: number; d: number; x: number; y: number; vx: number; vy: number; hit: boolean }[]
  private radius = 0
  private speed: number
  private force: number

  constructor(host: HTMLElement, x: number, y: number, speed: number, force: number) {
    this.speed = speed
    this.force = force
    this.parts = [
      ...host.querySelectorAll<HTMLElement>(
        '.hero > :not(nav), .jump-links a, .section :is(.kicker, h2, .desc, .pill, .details), .page-foot a, .font-switch, .theme-switch',
      ),
    ].flatMap((el) => {
      const r = el.getBoundingClientRect()
      if (r.bottom < 0 || r.top > innerHeight) return []
      const ox = (r.left + r.right) / 2 - x
      const oy = (r.top + r.bottom) / 2 - y
      return [{ el, ox, oy, d: Math.hypot(ox, oy) || 1, x: 0, y: 0, vx: 0, vy: 0, hit: false }]
    })
  }

  step(dt: number) {
    this.radius += this.speed * dt
    for (const p of this.parts) {
      if (!p.hit && p.d < this.radius) {
        p.hit = true
        const f = this.force * (0.35 + Math.exp(-Math.max(p.d, 200) / 420))
        p.vx += (p.ox / p.d) * f
        p.vy += (p.oy / p.d) * f
      }
      p.vx += (-620 * p.x - 19 * p.vx) * dt
      p.vy += (-620 * p.y - 19 * p.vy) * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
  }

  /** The shock itself: one hard line running out ahead of the liquid. */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, reach: number) {
    const r = this.radius
    if (r > reach) return
    ctx.lineWidth = 5 * (1 - r / reach)
    ctx.beginPath()
    ctx.ellipse(x, y, r, r * standing(r, reach), 0, 0, TAU)
    ctx.stroke()
  }

  get still() {
    return this.parts.every((p) => p.hit && Math.abs(p.x) + Math.abs(p.y) < 0.15 && Math.abs(p.vx) + Math.abs(p.vy) < 6)
  }

  apply() {
    for (const p of this.parts) {
      p.el.style.translate = `${p.x.toFixed(2)}px ${p.y.toFixed(2)}px`
      p.el.style.rotate = `${clamp(p.x * 0.12 + p.y * Math.sign(p.ox) * 0.08, -1, 1).toFixed(3)}deg`
    }
  }

  clear() {
    for (const p of this.parts) p.el.style.translate = p.el.style.rotate = ''
  }
}

// ---- one drop, from label to floor ------------------------------------------------------

class Drop {
  colour: string
  spent = false // another link was pressed: it no longer decides where we go
  t = 0
  x: number
  dir: number // 1 falls down the screen, -1 up it
  scale: number
  mouth: number // the y the bead hangs from
  floor: number // the y it hits
  private label: HTMLElement
  private half: number
  private stain: Stain | null
  private bead: Chain | null = null
  private volume = FILL_START
  private falling: Chain | null = null
  private wet = 0
  private film = { half: 0, thick: 0 }
  private popped = false
  private sunk = 0 // seconds since it touched the floor

  constructor(label: HTMLElement, colour: string, dpr: number, rand: () => number) {
    this.label = label
    this.colour = colour
    // measured as it sits when it isn't pushed in
    const { transform, transition } = label.style
    label.style.transition = 'none'
    label.style.transform = 'none'
    const box = label.getBoundingClientRect()
    const range = document.createRange()
    range.selectNodeContents(label)
    const text = range.getBoundingClientRect()

    const H = innerHeight
    const room = Math.max(H * FLOOR, Math.min(text.bottom + 120, H - 24)) - text.bottom
    this.dir = room < 110 && text.top > H - text.bottom ? -1 : 1
    this.mouth = this.dir > 0 ? text.bottom - text.height * 0.18 : text.top + text.height * 0.2
    this.floor = this.dir > 0 ? text.bottom + room : H * CEILING
    const fall = Math.abs(this.floor - this.mouth)
    const roomy = clamp(fall / FALL, 0.55, 1.5)
    this.scale = Math.max(roomy, Math.min(text.height / LETTERS, fall / SHORTEST, 2.4))
    this.x = (text.left + text.right) / 2
    this.half = text.width / 2
    this.stain = new Stain(label, text.width ? text : box, this.dir < 0, this.scale, dpr, rand)
    void label.offsetWidth
    label.style.transform = transform
    label.style.transition = transition
    label.setAttribute('data-bleed', '')
  }

  /** The bead lets go of the label for good, or gets sucked back in if the drop is spent. */
  step(dt: number) {
    this.t += dt
    if (this.hits) this.sunk += dt
    if (!this.popped && this.t > SQUEEZE) this.pop()
    const soaked = clamp(this.t / SOAK, 0, 1)
    const soak = Math.max(1, this.scale)

    if (this.spent && !this.falling) {
      // called off while still on the label: it draws back in
      this.wet -= 60 * soak * dt
      this.film.thick -= 70 * soak * dt
      if (this.bead) {
        this.bead.retract(1 - 30 * dt)
        this.volume *= 1 - 30 * dt
        if (this.volume < 300) this.bead = null
      }
    } else if (!this.falling) {
      // Washburn's law: a wet front in paper goes as the square root of time
      const filled = (this.volume - FILL_START) / (FILL_END - FILL_START)
      this.wet = 4.4 * soak * Math.sqrt(soaked) * (1 - 0.5 * filled)
      const gather = smooth((this.t - SOAK * 0.35) / (SOAK * 2))
      this.film.half = this.half * (0.8 - 0.4 * gather)
      this.film.thick = 5.5 * soak * smooth(this.t / SOAK) * (1 - 0.35 * filled)
      if (!this.bead && this.t > SOAK * 0.7) this.bead = Chain.bead()
    } else {
      this.wet -= 38 * soak * dt
      this.film.thick -= 34 * soak * dt
      if (this.bead) {
        this.bead.retract(1 - 26 * dt)
        this.volume *= 1 - 26 * dt
        if (this.volume < 260) this.bead = null
      }
    }
    if (this.stain && this.wet <= 0 && this.film.thick <= 0 && !this.bead) this.dry()
  }

  /** The stiff part, at its own small step. */
  flow(dt: number) {
    if (this.bead) {
      if (!this.falling && !this.spent) {
        const next = Math.min(FILL_END, this.volume + (FILL_END / FILL_TIME) * dt)
        this.bead.scaleVolume(next / this.volume)
        this.volume = next
      }
      this.bead.step(dt, this.t < SOAK * 0.7 + 0.1 ? SWELL_VISCOSITY : VISCOSITY, this.falling || this.spent ? 0 : GRAVITY, Infinity)
      if (!this.falling) {
        const at = this.bead.neck()
        if (at > 0) {
          const [left, drop] = this.bead.split(at)
          this.falling = drop
          this.bead = left
          this.volume = left.vol.reduce((a, b) => a + b, 0)
        }
      }
    }
    this.falling?.step(dt, FALL_VISCOSITY, GRAVITY, this.drop)
  }

  private get drop() {
    return Math.abs(this.floor - this.mouth) / this.scale
  }

  get hits() {
    return !!this.falling && this.falling.tip >= this.drop
  }

  /** Whether all of it has gone into the floor. */
  get gone() {
    return this.spent && !this.falling ? !this.stain : !!this.falling && (this.falling.n <= 2 || this.sunk > 0.15)
  }

  private pop() {
    this.popped = true
    this.label.removeAttribute('data-in')
  }

  /** The label is itself again. */
  dry() {
    if (!this.popped) this.pop()
    this.stain = null
    this.label.removeAttribute('data-bleed')
  }

  draw(ctx: CanvasRenderingContext2D, rgb: number[]) {
    const { x, scale: s, dir } = this
    this.stain?.draw(ctx, rgb, this.wet, this.film, this.bead, { x, mouth: this.mouth, dir, scale: s })
    ctx.save()
    ctx.translate(x, this.mouth)
    ctx.scale(1, dir)
    ctx.fillStyle = this.colour
    if (this.bead) this.bead.trace(ctx, 0, 0, s)
    if (this.falling && this.falling.n > 2) this.falling.trace(ctx, 0, 0, s, this.hits ? 34 : WIDEST)
    ctx.restore()
  }
}

// ---- the whole run ----------------------------------------------------------------------

export type Destination = {
  id: string
  /** Read again if the theme changes on the way. */
  colour: () => string
  /** Make the jump; the new view starts to show `reveal` ms later. */
  jump: (reveal: number) => void
}

type Impact = { drop: Drop; splash: Splash; front: Front; x: number; y: number; dir: number }

class Run {
  to: Destination
  arrived = false
  private host: HTMLElement
  private pace: Pace
  private canvas = document.createElement('canvas')
  private ctx: CanvasRenderingContext2D
  private w = innerWidth
  private h = innerHeight
  private dpr = Math.min(devicePixelRatio || 1, 2)
  private rand = random(Math.random() * 2 ** 32)
  private drops: Drop[] = []
  private impacts: Impact[] = []
  private fronts: Front[] = [] // floods, oldest first; the last one is the one that counts
  private main: Impact | null = null
  private ripples: Ripples | null = null
  private jolt: Jolt | null = null
  private crease: string // the colour of the shock line
  private sinceHit = 0
  private frame = 0
  private last = 0
  private owed = 0
  private owedCoarse = 0
  private themes = new MutationObserver(() => this.recolour())

  constructor(host: HTMLElement, label: HTMLElement, to: Destination) {
    this.host = host
    this.to = to
    this.pace = sessionStorage.getItem(SEEN_KEY) ? QUICK : FULL
    sessionStorage.setItem(SEEN_KEY, '1')
    const { canvas, w, h, dpr } = this
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;z-index:20;pointer-events:none;display:block`
    host.appendChild(canvas)
    this.ctx = canvas.getContext('2d')!
    host.setAttribute('data-drop', 'run')
    this.crease = getComputedStyle(label).getPropertyValue('--lip').trim()
    addEventListener('resize', this.finish)
    document.addEventListener('visibilitychange', this.finish)
    host.addEventListener('wheel', this.leave, { passive: true })
    host.addEventListener('touchmove', this.leave, { passive: true })
    this.themes.observe(host, { attributes: true, attributeFilter: ['data-theme'] })
    this.drops.push(new Drop(label, to.colour(), dpr, this.rand))
    this.frame = requestAnimationFrame(this.tick)
  }

  /** Somewhere else instead. The last one asked for wins. */
  retarget(label: HTMLElement, to: Destination) {
    if (to.id === this.to.id) return void label.removeAttribute('data-in')
    this.to = to
    if (this.main) {
      // Already flooding: the new colour comes up through the same hole and overtakes the
      // old one, which stops where it is. The screen still only changes colour once.
      label.removeAttribute('data-in')
      for (const f of this.fronts) f.open = false
      this.main.drop.colour = to.colour() // what's left of the crown goes with the newer one
      this.fronts.push(this.flood())
      return
    }
    for (const d of this.drops) d.spent = true
    this.drops.push(new Drop(label, to.colour(), this.dpr, this.rand))
  }

  private get bounds(): Bounds {
    return { left: 0, right: this.w, top: 0, bottom: this.h }
  }

  private reach(x: number, y: number) {
    return Math.hypot(Math.max(x, this.w - x), Math.max(y, this.h - y))
  }

  private flood() {
    const m = this.main!
    return new Front(this.to.colour(), true, m.drop.scale, this.reach(m.x, m.y), 0.42, this.rand)
  }

  private hit(drop: Drop) {
    const { x, floor: y, dir, scale } = drop
    const reach = this.reach(x, y)
    const front = new Front(drop.colour, !drop.spent, scale, reach, 0.42, this.rand)
    const impact: Impact = { drop, splash: new Splash(this.rand, drop.spent ? 0.6 : 1), front, x, y, dir }
    this.impacts.push(impact)
    if (drop.spent) return
    this.main = impact
    this.fronts.push(front)
    this.ripples = new Ripples(reach)
    this.jolt = new Jolt(this.host, x, y, 2400, 520 * Math.min(1, scale))
  }

  private advance(dt: number) {
    this.owed += dt
    this.owedCoarse += dt
    for (; this.owed >= STEP; this.owed -= STEP) for (const d of this.drops) if (!d.gone) d.flow(STEP)
    for (; this.owedCoarse >= COARSE; this.owedCoarse -= COARSE) {
      for (const d of this.drops) {
        d.step(COARSE)
        if (d.hits && !this.impacts.some((i) => i.drop === d)) this.hit(d)
      }
      for (const i of this.impacts) {
        i.splash.step(COARSE)
        if (!this.fronts.includes(i.front)) i.front.step(COARSE)
      }
      for (const f of this.fronts) f.step(COARSE)
      this.ripples?.step(COARSE)
      this.jolt?.step(COARSE)
      if (this.main) this.sinceHit += COARSE
    }
    const flood: Front | undefined = this.fronts[this.fronts.length - 1]
    if (!this.arrived && this.main && flood?.covers(this.main.x, this.main.y, this.bounds)) this.arrive()
  }

  private arrive() {
    const m = this.main!
    this.arrived = true
    this.jolt?.clear()
    for (const d of this.drops) d.dry()
    this.drops = []
    this.impacts = []
    this.fronts = []
    // From here the page itself is the colour. Its content goes above the canvas, which
    // only has the ripples left to draw.
    this.host.setAttribute('data-drop', 'settle')
    this.to.jump(30)
    this.jolt = new Jolt(this.host, m.x, m.y, 2600, 170)
  }

  private draw() {
    const { ctx, dpr, w, h, main } = this
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    if (!this.arrived) {
      if (main) {
        ctx.strokeStyle = this.crease
        this.jolt?.draw(ctx, main.x, main.y, this.reach(main.x, main.y))
      }
      for (const i of this.impacts) {
        if (!this.fronts.includes(i.front)) i.front.draw(ctx, i.x, i.y)
      }
      for (const f of this.fronts) f.draw(ctx, main!.x, main!.y)
      for (const i of this.impacts) {
        ctx.save()
        ctx.translate(i.x, i.y)
        ctx.scale(1, i.dir)
        ctx.fillStyle = i.drop.colour
        i.splash.draw(ctx, 0, 0, i.drop.scale)
        ctx.restore()
      }
      for (const d of this.drops) if (!d.gone) d.draw(ctx, rgbOf(d.colour))
    }
    if (this.ripples && main) {
      // a lighter band, so black text only gets easier to read as one goes under it;
      // on cream there's no lighter, and it goes the other way
      const [r, g, b] = rgbOf(this.to.colour())
      ctx.fillStyle = r + g + b > 620 ? 'rgba(0,0,0,.05)' : r + g + b < 120 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.15)'
      ctx.save()
      if (!this.arrived) ctx.globalCompositeOperation = 'source-atop' // only on the liquid
      this.ripples.draw(ctx, main.x, main.y, main.front.ease)
      ctx.restore()
    }
    this.jolt?.apply()
  }

  private tick = (now: number) => {
    const real = Math.min(now - (this.last || now - 16), 60) / 1000
    this.last = now
    this.run(real)
  }

  private run(real: number) {
    // The hit is heavy: time drags for a moment as the drop goes in.
    const pace = this.main ? this.pace.flood * (0.4 + 0.6 * smooth((this.sinceHit - 0.03) / 0.05)) : this.pace.drop
    this.advance(real * pace)
    this.draw()
    if (this.arrived && this.jolt!.still && !this.ripples!.bands().length) this.stop()
    else this.frame = requestAnimationFrame(this.tick)
  }

  private recolour() {
    const colour = this.to.colour()
    const f: Front | undefined = this.fronts[this.fronts.length - 1]
    if (f) f.colour = colour
    for (const d of this.drops) if (!d.spent) d.colour = colour
  }

  /** The screen changed under it (or can't be seen): be there already. */
  private finish = () => {
    const { arrived, to } = this
    this.stop()
    if (!arrived) to.jump(0)
  }

  /** Scrolling on: nothing should hang around over the page. */
  private leave = () => {
    if (this.arrived) this.stop()
  }

  stop() {
    cancelAnimationFrame(this.frame)
    removeEventListener('resize', this.finish)
    document.removeEventListener('visibilitychange', this.finish)
    this.host.removeEventListener('wheel', this.leave)
    this.host.removeEventListener('touchmove', this.leave)
    this.themes.disconnect()
    this.jolt?.clear()
    for (const d of this.drops) d.dry()
    this.canvas.remove()
    this.host.removeAttribute('data-drop')
    if (current === this) current = null
  }
}

let current: Run | null = null

const parsed = new Map<string, number[]>()
function rgbOf(hex: string) {
  let c = parsed.get(hex)
  if (!c) {
    const v = parseInt(hex.slice(1), 16)
    c = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
    parsed.set(hex, c)
  }
  return c
}

/**
 * Drops the destination's colour (a #rrggbb) out of `label` and jumps there under cover
 * of the flood. Pressing another link on the way changes the destination.
 */
export function dropTransition(host: HTMLElement, label: HTMLElement, to: Destination) {
  if (document.hidden) {
    cancelDrop()
    label.removeAttribute('data-in')
    return to.jump(0)
  }
  if (current && !current.arrived) return current.retarget(label, to)
  current?.stop()
  current = new Run(host, label, to)
}

/** Clears a transition away without finishing it. */
export function cancelDrop() {
  current?.stop()
}
