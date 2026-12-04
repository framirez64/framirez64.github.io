/**
 * The section-to-section transition: the screen breaks into coloured dust, the dust
 * pulls together into a twisted knot (a 2,3 torus knot drawn as a fuzzy point cloud),
 * and the knot bursts outward in streaks, uncovering the new view. The particles take
 * the colour of where you're going, and a handful of them don't fly off: they settle
 * onto the arriving section's colour rule, which draws in as they land.
 *
 * Behind the cloud the page fades to its own paper colour, so the actual change (the
 * scroll jump) happens at the peak, where nothing of the old view is visible.
 * Everything is drawn on one canvas laid over the page; it never takes pointer input,
 * so the page stays usable the whole time.
 *
 * The first transition of a visit plays in full; after that a shorter cut plays, so
 * moving around the page doesn't turn into waiting.
 */

/* With no destination colour: magenta → Martian red → orange, the warm half of the beam */
const WARM = ['#e83a8c', '#d9442b', '#f08a24']
const BUCKETS = 18

type Timing = {
  in: number // dust drifts together into the knot while the page fades out
  hold: number // the knot turns for a beat so the shape reads
  out: number // the knot bursts and the new view fades in behind it
  spread: number // particles set off over this long, so the dust doesn't move as one sheet
}
const FULL: Timing = { in: 700, hold: 260, out: 1100, spread: 240 }
const QUICK: Timing = { in: 320, hold: 0, out: 620, spread: 120 }
const SEEN_KEY = 'rf-knot-seen'

const SPIN_Y = 0.0009 // knot rotation, radians per ms
const SPIN_X = 0.0004
const CAMERA = 3.2 // distance from the eye to the knot's centre, in knot units
const STREAK = 12 // longest motion streak, in CSS pixels
const ECHO = 70 // particles that settle onto the section's rule
const ECHO_FADE = 450 // how long the settled particles take to melt into the rule

/** When the new view's content should start to show, in ms after the peak. */
export type Arrival = { reveal: number; land: number }
/** Where the echo particles settle (CSS pixels, viewport coordinates) and in what colour. */
export type Landing = { x: number; y: number; w: number; h: number; colour: string }

type Run = {
  pending: ((a: Arrival) => Landing | void) | null
  peaked: boolean
  colours: string[]
}
let current: Run | null = null

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)
const easeOut = (x: number) => 1 - (1 - x) ** 3

const rgb = (hex: string) => {
  const v = parseInt(hex.replace('#', ''), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

/** Spreads the stops (hex colours) over the colour buckets, blending between them. */
function bucketColours(stops: string[]) {
  const s = (stops.length > 1 ? stops : [stops[0] ?? WARM[1], stops[0] ?? WARM[1]]).map(rgb)
  const out: string[] = []
  for (let b = 0; b < BUCKETS; b++) {
    const t = (b / (BUCKETS - 1)) * (s.length - 1)
    const i = Math.min(Math.floor(t), s.length - 2)
    const f = t - i
    const [r, g, bl] = s[i].map((c, k) => Math.round(c + (s[i + 1][k] - c) * f))
    out.push(`rgb(${r},${g},${bl})`)
  }
  return out
}

const arrivalFor = (T: Timing): Arrival => ({
  reveal: T.hold + Math.round(T.out * 0.35), // as the burst opens up
  land: T.hold + Math.round(T.out * 0.6), // when the echo particles touch down
})

/**
 * Plays the transition over `host` and calls `atPeak` once the old view is fully
 * covered, telling it when the new content should appear. If `atPeak` returns a
 * landing, some particles settle there. `stops` colour the particles, shaded across
 * the knot from the first to the last.
 *
 * Called again while one is running, it doesn't start a second: before the peak the
 * newest destination replaces the waiting one, after it the change happens at once.
 */
export function particleTransition(
  host: HTMLElement,
  atPeak: (a: Arrival) => Landing | void,
  stops: string[] = WARM,
) {
  if (current) {
    if (current.peaked) atPeak({ reveal: 0, land: 0 })
    else {
      current.pending = atPeak
      current.colours = bucketColours(stops)
    }
    return
  }
  if (document.hidden) return void atPeak({ reveal: 0, land: 0 })

  const T = sessionStorage.getItem(SEEN_KEY) ? QUICK : FULL
  sessionStorage.setItem(SEEN_KEY, '1')
  const arrival = arrivalFor(T)
  const PEAK = T.in
  const TOTAL = Math.max(T.in + T.hold + T.out, PEAK + arrival.land + ECHO_FADE)

  const run: Run = { pending: atPeak, peaked: false, colours: bucketColours(stops) }
  current = run

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = window.innerWidth
  const h = window.innerHeight
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = `position:fixed;inset:0;width:${w}px;height:${h}px;z-index:20;pointer-events:none;display:block`
  host.appendChild(canvas)
  const ctx = canvas.getContext('2d')!

  const cx = (w / 2) * dpr
  const cy = (h / 2) * dpr
  const scale = Math.min(w, h) * 0.38 * dpr // one knot unit in device pixels
  const n = Math.round(Math.min(8000, Math.max(3000, (w * h) / 150)))

  // start (dust spread over the screen), knot, and end (thrown outward) positions
  const sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n)
  const kx = new Float32Array(n), ky = new Float32Array(n), kz = new Float32Array(n)
  const ex = new Float32Array(n), ey = new Float32Array(n), ez = new Float32Array(n)
  const delay = new Float32Array(n)
  const bucket = new Uint8Array(n)
  // landing spots for the first ECHO particles, in device pixels (set at the peak)
  const lx = new Float32Array(ECHO), ly = new Float32Array(ECHO)
  let landing: Landing | null = null

  for (let i = 0; i < n; i++) {
    sx[i] = ((Math.random() * w - w / 2) * dpr) / scale
    sy[i] = ((Math.random() * h - h / 2) * dpr) / scale
    sz[i] = (Math.random() - 0.5) * 0.8

    const u = Math.random() * Math.PI * 2
    const r = 2 + Math.cos(3 * u)
    const px = (r * Math.cos(2 * u)) / 3.1
    const py = (r * Math.sin(2 * u)) / 3.1
    const pz = Math.sin(3 * u) / 3.1
    // most points sit on the tube's skin, which is what makes the surface read;
    // the rest hang around it as loose dust
    const loose = Math.random() < 0.1
    const rad = loose ? 0.18 + Math.random() * 0.45 : 0.17 * (0.85 + 0.15 * Math.random())
    const th = Math.random() * Math.PI * 2
    const ph = Math.acos(2 * Math.random() - 1)
    kx[i] = px + rad * Math.sin(ph) * Math.cos(th)
    ky[i] = py + rad * Math.sin(ph) * Math.sin(th)
    kz[i] = pz + rad * Math.cos(ph)

    const len = Math.hypot(kx[i], ky[i], kz[i]) || 1
    const far = 2.4 + Math.random() * 3.6
    ex[i] = kx[i] + (kx[i] / len) * far + (Math.random() - 0.5) * 0.6
    ey[i] = ky[i] + (ky[i] / len) * far + (Math.random() - 0.5) * 0.6
    ez[i] = kz[i] + (kz[i] / len) * far * 0.5

    delay[i] = Math.random() * T.spread
    // the shade runs across the shape, lower left to right, as in the reference
    bucket[i] = Math.min(BUCKETS - 1, Math.max(0, Math.floor(((kx[i] - ky[i] * 0.5 + 1.1) / 2.2) * BUCKETS)))
  }

  // group particles by colour so each colour is set once per frame
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => bucket[a] - bucket[b])

  const paper = getComputedStyle(host).getPropertyValue('--paper').trim() || '#000'
  const out = { x: 0, y: 0, s: 0 }
  const burst = PEAK + T.hold

  const project = (x: number, y: number, z: number) => {
    const p = CAMERA / Math.max(0.4, CAMERA - z)
    out.x = cx + x * p * scale
    out.y = cy + y * p * scale
    out.s = p
  }

  // where particle i is at time t, seen with the knot turned as it is at `spin`,
  // projected to the canvas. The streak's tail uses the head's turn, so the knot
  // spinning in place stays dots and only particles in flight draw dashes.
  const place = (i: number, t: number, spin: number) => {
    const ry = 0.6 + spin * SPIN_Y, rx = 0.5 + spin * SPIN_X
    let x: number, y: number, z: number
    if (t <= burst) {
      const a = easeInOut(clamp01((t - delay[i]) / (T.in - T.spread)))
      ;[x, y, z] = rotate(kx[i], ky[i], kz[i], rx, ry)
      x = sx[i] + (x - sx[i]) * a
      y = sy[i] + (y - sy[i]) * a
      z = sz[i] + (z - sz[i]) * a
    } else {
      const b = easeOut(clamp01((t - burst - delay[i] * 0.4) / (T.out * 0.85)))
      ;[x, y, z] = rotate(
        kx[i] + (ex[i] - kx[i]) * b,
        ky[i] + (ey[i] - ky[i]) * b,
        kz[i] + (ez[i] - kz[i]) * b,
        rx,
        ry,
      )
    }
    project(x, y, z)
  }

  // an echo particle after the burst: it leaves its spot on the knot and glides,
  // in screen space, to its place on the rule
  const travel = arrival.land - T.hold
  const placeEcho = (i: number, t: number, spin: number) => {
    const ry = 0.6 + spin * SPIN_Y, rx = 0.5 + spin * SPIN_X
    const [x, y, z] = rotate(kx[i], ky[i], kz[i], rx, ry)
    project(x, y, z)
    const c = easeInOut(clamp01((t - burst - delay[i] * 0.3) / (travel - T.spread * 0.3)))
    out.x += (lx[i] - out.x) * c
    out.y += (ly[i] - out.y) * c
  }

  const stroke = (x0: number, y0: number) => {
    // thrown nearly into the camera: it would draw as a big block, so it's gone
    if (out.s > 3) return
    const dx = out.x - x0, dy = out.y - y0
    const d2 = dx * dx + dy * dy
    if (d2 < 4 * dpr * dpr) {
      const s = (1.1 + Math.min(out.s, 2) * 1.2) * dpr
      ctx.fillRect(out.x - s / 2, out.y - s / 2, s, s)
    } else {
      // short dashes, however fast: long lines read as rain, not as motion
      const k = Math.min(1, (STREAK * dpr) / Math.sqrt(d2))
      ctx.moveTo(out.x - dx * k, out.y - dy * k)
      ctx.lineTo(out.x, out.y)
    }
  }

  const start = performance.now()
  const frame = (now: number) => {
    const t = now - start

    if (!run.peaked && t >= PEAK) {
      run.peaked = true
      landing = run.pending?.(arrival) ?? null
      run.pending = null
      if (landing) {
        for (let i = 0; i < ECHO; i++) {
          lx[i] = (landing.x + landing.w / 2) * dpr
          ly[i] = (landing.y + Math.random() * landing.h) * dpr
        }
      }
    }
    const echoing = landing !== null && t > burst

    const cover = t < PEAK ? easeOut(clamp01(t / (T.in * 0.8))) : 1 - easeInOut(clamp01((t - burst - 60) / (T.out - 200)))
    const ink = t < burst ? clamp01(t / 200) : 1 - clamp01((t - burst - T.out * 0.4) / (T.out * 0.6))

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.globalAlpha = cover
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    ctx.lineWidth = 1.6 * dpr
    ctx.lineCap = 'round'
    const prevT = t - 40 // the streak is where the particle was a couple of frames ago

    if (ink > 0) {
      ctx.globalAlpha = ink
      let k = 0
      for (let b = 0; b < BUCKETS; b++) {
        ctx.fillStyle = ctx.strokeStyle = run.colours[b]
        ctx.beginPath()
        for (; k < n && bucket[order[k]] === b; k++) {
          const i = order[k]
          if (echoing && i < ECHO) continue
          place(i, prevT, t)
          const x0 = out.x, y0 = out.y
          place(i, t, t)
          stroke(x0, y0)
        }
        ctx.stroke()
      }
    }

    if (echoing && landing) {
      // they stay solid on the way down, then melt into the rule as it draws in
      ctx.globalAlpha = 1 - clamp01((t - PEAK - arrival.land) / ECHO_FADE)
      ctx.fillStyle = ctx.strokeStyle = landing.colour
      ctx.beginPath()
      for (let i = 0; i < ECHO; i++) {
        placeEcho(i, prevT, t)
        const x0 = out.x, y0 = out.y
        placeEcho(i, t, t)
        stroke(x0, y0)
      }
      ctx.stroke()
    }

    if (t < TOTAL) requestAnimationFrame(frame)
    else {
      canvas.remove()
      current = null
    }
  }
  requestAnimationFrame(frame)
}

function rotate(x: number, y: number, z: number, rx: number, ry: number): [number, number, number] {
  const cyw = Math.cos(ry), syw = Math.sin(ry)
  const x1 = x * cyw + z * syw
  const z1 = -x * syw + z * cyw
  const cp = Math.cos(rx), sp = Math.sin(rx)
  return [x1, y * cp - z1 * sp, y * sp + z1 * cp]
}
