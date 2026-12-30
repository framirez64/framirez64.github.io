// The slip: the way from one section to the next.
//
// The link you press is where the ground gives way. A break runs out from it to both sides of the screen, going round
// the words, which are harder than the ground. The picture, words and all, is now two heavy slabs. The upper one slides
// down the break; its weight comes off its end and onto the lower one, whose footing crushes; both go down out of sight
// and land. The page has moved on underneath, and the world, live behind them, comes down into its next lie.
//
// Simulated, at a fixed step: the tip of the break (it speeds up, and loses speed at every bend), and the two slabs as
// rigid bodies with their real area, middle and turning weight, in contact along the break with friction that weakens
// once they slide, the lower one on footings that crush. Planned, not simulated: the line the break takes, which is the
// cheapest way across the screen near a chosen slope.
//
// Slabs are the old picture and copies of the old words, so those keep the exact ground they were read on.

const BLACK = '#101415'
const SUB = 4                     // contact is stiff: this many small steps in each step
const GRAVITY = 8.2               // screen heights per second squared
const GRIP = .5, SLIDE = .1, WEAKEN = 26 // friction before it slides, after, and over how many pixels it goes from one to the other
const CRUSH = 46, CREEP = .13     // a footing's strength falls to a third in this many pixels of sinking, or this many seconds under load
const STIFF = 150                 // how hard the slabs are to push into each other, as a frequency
const CELL = 16                   // the grid the break is planned on
const OVER = 110                   // the slabs reach this far past the sides of the screen, so their ends don't show at once
const SAG = 7                      // pixels the whole picture sinks while the break runs, before it gives
const FIRST = .62, LATER = .95, HURRY = 2.4 // pace: the first slip of a visit, the ones after, and one that is in the way
const SEEN = 'strata-slip-seen'
const clamp = (x, a, b) => x < a ? a : x > b ? b : x

function random(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

// ---- planning the break ---------------------------------------------------------------------

/** The cheapest way over the grid from a start to wherever `done` says. Words cost a lot, so it goes round them if it can. */
function route(cols, rows, cost, start, done) {
  const n = cols * rows, best = new Float64Array(n).fill(1e9), prev = new Int32Array(n).fill(-1), heap = []
  const push = (c, i) => { let k = heap.length; heap.push([c, i]); while (k) { const p = k - 1 >> 1; if (heap[p][0] <= c) break; heap[k] = heap[p]; k = p } heap[k] = [c, i] }
  const pop = () => {
    const top = heap[0], end = heap.pop(); if (!heap.length) return top
    let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= end[0]) break; heap[k] = heap[c]; k = c }
    heap[k] = end; return top
  }
  best[start] = 0; push(0, start)
  while (heap.length) {
    const [c, i] = pop(); if (c > best[i]) continue
    const x = i % cols, y = i / cols | 0
    if (done(x, y)) { const way = []; for (let j = i; j >= 0; j = prev[j]) way.push(j); return way.reverse() }
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
      const X = x + dx, Y = y + dy; if (!dx && !dy || X < 0 || Y < 0 || X >= cols || Y >= rows) continue
      const j = Y * cols + X, d = c + cost[j] * (dx && dy ? 1.414 : 1)
      if (d < best[j]) { best[j] = d; prev[j] = i; push(d, j) }
    }
  }
  return [start]
}

/** From the top of the slope to the bottom of it: points about 50 px apart, broken rather than curved. */
function plan(W, H, x0, y0, solids, rand) {
  // it crosses the side with more room: downwards from a link high on the screen, upwards from one at the foot of it
  const low = y0 > H * .55, far = x0 > W / 2 ? -1 : 1, down = low ? -far : far, room = far < 0 ? x0 : W - x0
  const slope = clamp((low ? y0 - H * .2 : (H - y0) * .72) / Math.max(room, 1), .34, 1.15)
  const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL), cost = new Float64Array(cols * rows)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = (c + .5) * CELL, y = (r + .5) * CELL, off = (y - y0 - (x - x0) * down * slope) / Math.hypot(1, slope) / 130
    cost[r * cols + c] = 1 + off * off * .6 + rand() * .7
  }
  // a cell counts as words if its middle is within 5 px of them, so a narrow gap between two lines stays open
  for (const s of solids) {
    const a = Math.max(0, Math.ceil((s.x - 5) / CELL - .5)), b = Math.min(cols - 1, Math.floor((s.x + s.w + 5) / CELL - .5)), c = Math.max(0, Math.ceil((s.y - 5) / CELL - .5)), d = Math.min(rows - 1, Math.floor((s.y + s.h + 5) / CELL - .5))
    for (let r = c; r <= d; r++) for (let q = a; q <= b; q++) cost[r * cols + q] += 200
  }
  const start = clamp(y0 / CELL | 0, 0, rows - 1) * cols + clamp(x0 / CELL | 0, 0, cols - 1)
  const mid = i => [(i % cols + .5) * CELL, ((i / cols | 0) + .5) * CELL], inside = (x, y, m) => solids.some(s => x > s.x - m && x < s.x + s.w + m && y > s.y - m && y < s.y + s.h + m)
  const cuts = (a, b) => { const [x, y] = mid(a), [X, Y] = mid(b); for (let f = .2; f < 1; f += .2) if (inside(x + (X - x) * f, y + (Y - y) * f, 5)) return true; return false }
  const points = done => {
    const way = route(cols, rows, cost, start, done), out = []
    let k = 0
    while (k < way.length - 1) {
      const a = way[k]; let m = Math.min(way.length - 1, k + 2 + (rand() * 3 | 0))
      while (m > k + 1 && cuts(a, way[m])) m-- // don't cut a corner through words
      k = m; const i = way[k]
      const [x, y] = mid(i), j = inside(x, y, 26) ? 2 : 13; out.push([x + (rand() - .5) * j, y + (rand() - .5) * j])
    }
    // out to the very edge
    const e = out.at(-1) || [x0, y0], sides = [[e[0], [0, e[1]]], [W - e[0], [W, e[1]]], [e[1], [e[0], 0]], [H - e[1], [e[0], H]]].sort((p, q) => p[0] - q[0])
    if (out.length) out[out.length - 1] = sides[0][1]; else out.push(sides[0][1])
    const [x, y] = out.at(-1); if (x <= 0 || x >= W) out.push([x <= 0 ? -OVER : W + OVER, y + (rand() - .5) * 30])
    return out
  }
  const foot = points((x, y) => (down < 0 ? x === 0 : x === cols - 1) || y === rows - 1)
  const head = points((x, y) => (down < 0 ? x === cols - 1 : x === 0) || y === 0)
  return { points: [...head.reverse(), [x0, y0], ...foot], start: head.length }
}

// ---- slabs ----------------------------------------------------------------------------------

/** The two shapes the screen falls into, upper one first. Their outer edges are as uneven as the break. */
function shapes(points, W, H, rand) {
  const O = OVER, w = W + 2 * O, all = 2 * (w + H)
  const along = ([x, y]) => y <= .5 ? x + O : x >= W + O - .5 ? w + y : y >= H - .5 ? w + H + (W + O - x) : 2 * w + H + (H - y)
  const at = s => { s = (s % all + all) % all; const j = rand() * 7; return s < w ? [s - O, j] : s < w + H ? [W + O - j, s - w] : s < 2 * w + H ? [W + O - (s - w - H), H - j] : [j - O, all - s] }
  const a = along(points[0]), b = along(points.at(-1)), corners = [0, w, w + H, 2 * w + H]
  const walk = (from, to) => { // clockwise round the edge of the screen
    const len = ((to - from) % all + all) % all, stops = []
    for (let s = 70 + rand() * 60; s < len - 40; s += 70 + rand() * 90) stops.push(s)
    for (const c of corners) { const s = ((c - from) % all + all) % all; if (s < len) stops.push(s) }
    return stops.sort((p, q) => p - q).map(s => at(from + s))
  }
  const one = [...points, ...walk(b, a)], two = [...points.slice().reverse(), ...walk(a, b)]
  const P = points[0], Q = points.at(-1), L = Math.hypot(Q[0] - P[0], Q[1] - P[1]) || 1, s = [(Q[0] - P[0]) / L, (Q[1] - P[1]) / L]
  let n = [s[1], -s[0]]; if (n[1] > 0) n = [-n[0], -n[1]] // points up, out of the lower slab
  const A = body(one), B = body(two), side = b => (b.cx - P[0]) * n[0] + (b.cy - P[1]) * n[1]
  return { upper: side(A) > side(B) ? A : B, lower: side(A) > side(B) ? B : A, plane: { P, s, n, L } }
}

/** A flat piece of ground: its middle, weight and how hard it is to turn, from its outline. */
function body(outline) {
  let area = 0, cx = 0, cy = 0, I = 0
  outline.forEach(([x, y], i) => {
    const [X, Y] = outline[(i + 1) % outline.length], k = x * Y - X * y
    area += k; cx += (x + X) * k; cy += (y + Y) * k; I += k * (x * x + x * X + X * X + y * y + y * Y + Y * Y)
  })
  area /= 2; const m = Math.max(Math.abs(area), 1e3); if (Math.abs(area) > 1) { cx /= 6 * area; cy /= 6 * area }
  return { outline, m, I: Math.max(Math.abs(I / 12) - m * (cx * cx + cy * cy), m * 900), cx, cy, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, fx: 0, fy: 0, q: 0 }
}

const push = (b, rx, ry, fx, fy) => { b.fx += fx; b.fy += fy; b.q += rx * fy - ry * fx }
function move(b, h, g) {
  b.vx += b.fx / b.m * h; b.vy += (b.fy / b.m + g) * h; b.w = clamp(b.w + b.q / b.I * h, -2.4, 2.4) * (1 - 1.2 * h)
  b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; b.fx = b.fy = b.q = 0
}
const top = b => { const s = Math.sin(b.a), c = Math.cos(b.a); let y = 1e9; for (const p of b.outline) y = Math.min(y, b.cy + b.y + (p[0] - b.cx) * s + (p[1] - b.cy) * c); return y }

// ---- the old words, copied --------------------------------------------------------------------

const KEEP = ['display', 'position', 'left', 'top', 'right', 'bottom', 'width', 'height', 'margin', 'padding', 'gap', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'color', 'background-color', 'opacity', 'visibility', 'transform',
  'font-size', 'font-weight', 'line-height', 'letter-spacing', 'white-space', 'text-align', 'text-decoration', 'border-bottom', 'border-top', 'box-shadow', 'box-sizing', 'list-style']
function freeze(from, to) { // the menu changes with the section it is in, and the copy must not
  const css = getComputedStyle(from); to.style.cssText += ';' + KEEP.map(k => `${k}:${css.getPropertyValue(k)}`).join(';') + ';transition:none;animation:none'
  for (let i = 0; i < from.children.length; i++) freeze(from.children[i], to.children[i])
}
/** A menu fixed to the screen doesn't fall: the slabs go down behind it. */
const stays = nav => nav && getComputedStyle(nav).position === 'fixed'
function words(W, H, shown) {
  const main = document.querySelector('main'), nav = document.querySelector('nav'), hold = document.createElement('div')
  const m = main.cloneNode(false); m.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;margin:0;padding:0;min-height:0;transform:none;display:block;overflow:visible;clip-path:${shown < H ? `inset(0 0 ${H - shown}px 0)` : 'none'}`
  for (const s of main.children) {
    const r = s.getBoundingClientRect(); if (r.bottom < -20 || r.top > H + 20 || !r.width) continue
    const c = s.cloneNode(true); c.style.cssText += `;position:absolute;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;min-height:0;margin:0;box-sizing:border-box;transition:none`
    for (const i of c.querySelectorAll('img')) { i.loading = 'eager'; i.decoding = 'sync' }
    m.append(c)
  }
  hold.append(m)
  if (nav && !main.contains(nav) && !stays(nav)) {
    const r = nav.getBoundingClientRect()
    if (r.bottom > 0 && r.top < H) { const c = nav.cloneNode(true); freeze(nav, c); c.style.cssText += `;position:absolute;left:${r.left}px;top:${r.top}px;right:auto;bottom:auto;width:${r.width}px;height:${r.height}px;margin:0;transform:none;box-sizing:border-box`; hold.append(c) }
  }
  return hold
}

// ---- one slip -----------------------------------------------------------------------------------

class Slip {
  constructor({ canvas, world, input, kick, shown }, d, pace) {
    Object.assign(this, { world, kick, d, pace, phase: 'break', t: 0, slid: 0, since: 0, landed: 0, real: 0, times: {} })
    const W = this.W = canvas.clientWidth || innerWidth, H = this.H = innerHeight, tall = canvas.clientHeight || H, rand = this.rand = random(d.seed)
    const solids = [...document.querySelectorAll('[data-solid]')].map(e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }).filter(s => s.w && s.h && s.y < H && s.y + s.h > 0 && s.h < H * 1.5)
    const x0 = clamp(d.x, 4, W - 4), y0 = clamp(d.y, 4, H - 4)
    const { points, start } = plan(W, H, x0, y0, solids, rand)
    this.points = points; this.start = start
    this.thick = points.map(() => 3 + rand() * 4.5)
    this.far = points.map(() => 0) // how far each point is from the start, along the break
    for (let i = start - 1; i >= 0; i--) this.far[i] = this.far[i + 1] + Math.hypot(points[i][0] - points[i + 1][0], points[i][1] - points[i + 1][1])
    for (let i = start + 1; i < points.length; i++) this.far[i] = this.far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
    this.tips = [-1, 1].map(way => ({ way, at: 0, v: 500, next: start + way }))
    this.unit = Math.hypot(W, H) // so a break takes as long on a phone as on a desk

    world.draw(input)
    const nav = document.querySelector('nav'), z = stays(nav) ? (parseInt(getComputedStyle(nav).zIndex) || 1) - 1 : 1000
    this.root = document.createElement('div'); this.root.inert = true; this.root.setAttribute('aria-hidden', 'true'); this.root.dataset.slip = ''
    this.root.style.cssText = `position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:${z};contain:strict`
    const old = words(W, H, shown), scale = canvas.width / W
    this.slabs = [0, 1].map(k => {
      const el = document.createElement('div'); el.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;will-change:transform;${k ? '' : 'visibility:hidden'}`
      const w = canvas.width, h = canvas.height, o = Math.round(OVER * scale), pic = document.createElement('canvas'); pic.width = w + 2 * o; pic.height = h; pic.style.cssText = `position:absolute;left:${-o / scale}px;top:0;width:${W + 2 * o / scale}px;height:${tall}px`
      const c = pic.getContext('2d'); c.drawImage(canvas, 0, 0, 2, h, 0, 0, o + 1, h); c.drawImage(canvas, w - 2, 0, 2, h, o + w - 1, 0, o + 1, h); c.drawImage(canvas, o, 0)
      c.translate(o, 0); c.scale(scale, scale); c.fillStyle = BLACK
      const lip = document.createElement('div'); lip.style.cssText = `position:absolute;left:${-OVER}px;right:${-OVER}px;top:-14px;height:16px;background:${BLACK}` // its top edge, seen as it sags
      el.append(lip, pic, k ? old : old.cloneNode(true)); this.root.append(el)
      return { el, c }
    })
    document.body.insertBefore(this.root, document.querySelector('[data-slip]') || null) // an older one is still in front
  }

  retarget(d) { d.x = this.d.x; d.y = this.d.y; d.from = this.d.from; this.d = d }

  step(dt) {
    this.real += dt; dt *= this.pace; this.t += dt
    if (this.phase === 'heal') { for (const p of this.tips) p.at -= this.unit * 9 * dt; if (this.tips.every(p => p.at <= 0)) this.phase = 'gone'; return }
    if (this.phase === 'break') {
      if (this.t < .05) return
      for (const p of this.tips) {
        p.v += (this.unit * 14 - p.v) * 9 * dt; p.at += p.v * dt
        for (let i = p.next; i >= 0 && i < this.points.length && this.far[i] < p.at; i += p.way) { // every bend costs it speed
          const a = this.points[i - p.way], b = this.points[i], c = this.points[i + p.way]; p.next = i + p.way; if (!c) continue
          const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], cos = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1)
          p.v *= .84 + .16 * Math.max(0, cos)
        }
      }
      if (this.tips.every(p => p.next < 0 || p.next >= this.points.length)) this.give()
      return
    }
    for (let i = 0; i < SUB; i++) this.fall(dt / SUB)
    for (const [k, b] of [[1, this.lower], [2, this.upper]]) if (!(this.landed & k) && b.y + b.cy > this.H * 1.02) this.land(k, b)
    if (top(this.upper) > this.H + 8 && top(this.lower) > this.H + 8 || this.t > 4) { this.land(3); this.phase = 'gone'; this.times.gone = this.real }
  }

  /** The break is through: the picture is two slabs now. */
  give() {
    const { upper, lower, plane } = shapes(this.points, this.W, this.H, this.rand)
    Object.assign(this, { upper, lower, plane, phase: 'fall' }); this.times.broke = this.real
    this.line(1e9)
    upper.y = lower.y = SAG
    // the ground was under load: letting go throws the slabs apart a little
    const j = this.H * .09; upper.vx = plane.n[0] * j + plane.s[0] * j; upper.vy = plane.n[1] * j + plane.s[1] * j; lower.vy = j * .4
    const x = lower.outline.map(p => p[0]), a = Math.min(...x), b = Math.max(...x); this.feet = [a + (b - a) * .12, b - (b - a) * .12]
    this.touch = Array.from({ length: 14 }, (_, i) => { const u = plane.L * (i + .5) / 14; return [plane.P[0] + plane.s[0] * u, plane.P[1] + plane.s[1] * u] })
    this.slabs[0].body = lower; this.slabs[1].body = upper
    for (const s of this.slabs) {
      const o = s.body.outline; s.el.style.visibility = ''; s.el.style.transformOrigin = `${s.body.cx}px ${s.body.cy}px`
      s.el.style.clipPath = `polygon(${o.map(p => p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px').join(',')})`
      s.c.beginPath() // a heavy line round the outside as well, so it falls as a slab and not as a cut-out
      for (let i = this.points.length - 1; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length]; stroke(s.c, p, q, 5 + (i * 37 % 11) * .7, 5 + ((i + 1) * 37 % 11) * .7) }
      s.c.fill()
    }
    this.world.event('impact', { x: this.d.x, y: this.d.y, strength: .25, v: .25, kind: 'break' })
  }

  fall(h) {
    const { upper: U, lower: L, plane: { P, s, n } } = this, g = GRAVITY * this.H, W = this.W
    const cu = Math.cos(U.a), su = Math.sin(U.a), cl = Math.cos(L.a), sl = Math.sin(L.a)
    const S = [s[0] * cl - s[1] * sl, s[0] * sl + s[1] * cl], N = [n[0] * cl - n[1] * sl, n[0] * sl + n[1] * cl]
    const px = P[0] - L.cx, py = P[1] - L.cy, Px = L.cx + L.x + px * cl - py * sl, Py = L.cy + L.y + px * sl + py * cl
    const m = U.m * L.m / (U.m + L.m), k = m * STIFF * STIFF / this.touch.length, c = m * 1.1 * STIFF / this.touch.length
    for (const [tx, ty] of this.touch) {
      const rx = (tx - U.cx) * cu - (ty - U.cy) * su, ry = (tx - U.cx) * su + (ty - U.cy) * cu, x = U.cx + U.x + rx, y = U.cy + U.y + ry
      const d = (x - Px) * N[0] + (y - Py) * N[1], u = (x - Px) * S[0] + (y - Py) * S[1]
      if (d >= 0 || u < 0 || u > this.plane.L) continue // nothing under it here: it is over the end
      const qx = x - L.cx - L.x, qy = y - L.cy - L.y
      const vx = U.vx - U.w * ry - L.vx + L.w * qy, vy = U.vy + U.w * rx - L.vy - L.w * qx, vn = vx * N[0] + vy * N[1], vt = vx * S[0] + vy * S[1]
      const F = clamp(-k * d - c * vn, 0, m * g * 2), mu = SLIDE + (GRIP - SLIDE) * Math.exp(-this.slid / WEAKEN), T = -mu * F * Math.tanh(vt / 40)
      const fx = N[0] * F + S[0] * T, fy = N[1] * F + S[1] * T
      push(U, rx, ry, fx, fy); push(L, qx, qy, -fx, -fy)
    }
    this.slid += Math.abs((U.vx - L.vx) * S[0] + (U.vy - L.vy) * S[1]) * h
    // the lower slab's footings held both; they crush as they sink
    for (const f of this.feet) {
      const rx = (f - L.cx) * cl, sink = L.y - SAG + rx * sl; push(L, rx, 0, 0, -(U.m + L.m) * g / 2 * .93 * Math.exp(-Math.max(0, sink) / CRUSH - this.since / CREEP) * (sink > -30))
    }
    this.since += h; move(U, h, g); move(L, h, g)
    // the sides of the cut hold them in, loosely
    for (const b of [U, L]) { const out = Math.abs(b.x) - W * .42; if (out > 0) b.vx -= Math.sign(b.x) * out * 30 * h }
  }

  land(k, b) {
    if ((this.landed & k) === k) return
    const share = b ? b.m / (this.upper.m + this.lower.m) : 1; this.landed |= k
    const whole = this.landed === 3; if (whole) this.times.landed = this.real
    this.world.event('impact', { x: b ? clamp(b.cx + b.x, 0, this.W) : this.d.x, y: this.H, strength: whole ? 1 : clamp(share, .2, .8), v: whole ? 1 : clamp(share, .2, .8), kind: whole ? 'land' : 'slab' })
    this.kick(whole ? 250 : 120 * share)
  }

  get progress() {
    if (this.phase === 'break') return .22 * clamp(Math.max(...this.tips.map(p => p.at)) / this.unit, 0, 1)
    if (this.phase !== 'fall') return 1
    return .22 + .78 * clamp(this.upper.y / (this.H * 1.02 - this.upper.cy), 0, 1)
  }

  /** The break so far, as a heavy black line that is widest where it started. */
  line(at = 0) {
    const { points, far, thick, start } = this, on = this.slabs
    for (const { c } of at > 1e8 ? on : [on[1]]) {
      c.beginPath()
      for (const way of [-1, 1]) for (let i = start; i + way >= 0 && i + way < points.length; i += way) {
        const reach = at > 1e8 ? 1e9 : this.tips[way < 0 ? 0 : 1].at; if (far[i] >= reach) break
        const p = points[i], q = points[i + way], f = clamp((reach - far[i]) / (far[i + way] - far[i] || 1), 0, 1), w = d => at > 1e8 ? 1 : clamp((reach - d) / 130, .12, 1)
        stroke(c, p, [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], thick[i] * w(far[i]), thick[i + way] * w(far[i] + (far[i + way] - far[i]) * f))
      }
      c.fill()
    }
  }

  /** How far down the screen is clear of both slabs. */
  get clear() { return this.phase === 'break' ? 0 : this.phase === 'fall' ? clamp(Math.min(top(this.upper), top(this.lower)), 0, this.H) : this.H }

  draw() {
    if (this.phase === 'break') { this.line(); this.slabs[1].el.style.transform = `translateY(${(SAG * clamp(this.progress / .16, 0, 1) ** 2).toFixed(2)}px)` }
    else if (this.phase === 'heal') this.root.style.opacity = this.tips.some(p => p.at > 0) ? '' : 0
    else if (this.phase === 'fall') for (const { el, body: b } of this.slabs) el.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px) rotate(${b.a.toFixed(4)}rad)`
  }
}

/** One length of oilstick, thicker at one end than the other, with a round join. */
function stroke(c, p, q, a, b) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = (q[1] - p[1]) / L, y = (p[0] - q[0]) / L
  c.moveTo(p[0] + x * a, p[1] + y * a); c.lineTo(q[0] + x * b, q[1] + y * b); c.lineTo(q[0] - x * b, q[1] - y * b); c.lineTo(p[0] - x * a, p[1] - y * a); c.closePath()
  c.moveTo(q[0] + b, q[1]); c.arc(q[0], q[1], b, 0, 7)
}

// ---- what main.js sees ----------------------------------------------------------------------------

export function createPassage({ canvas, world, kick, input, wake }) {
  const main = document.querySelector('main')
  /** The new words come out from under the last slab, never in pieces through the gaps. */
  function uncover() { const y = runs.length && lead().phase !== 'heal' ? lead().clear : innerHeight; main.style.clipPath = y >= innerHeight ? '' : `inset(0 0 calc(100% - ${Math.max(0, y - main.getBoundingClientRect().top).toFixed(1)}px) 0)` }
  let runs = [], jump = false, count = 0, home = 0
  const seen = () => { try { return !!sessionStorage[SEEN] } catch { return true } }, mark = () => { try { sessionStorage[SEEN] = 1 } catch { /* private window */ } }
  const lead = () => runs.at(-1)
  const leap = d => { scrollTo({ top: d.top, behavior: 'instant' }); jump = true; d.arrive?.() }
  const tell = d => world.event('go', { x: d.x, y: d.y, from: d.from, to: d.to, id: d.id })
  const done = () => { input.from = input.to = input.t = null }
  return {
    get going() { return runs.length > 0 },
    get phase() { return lead()?.phase ?? null },
    last: null, // how long the latest slip took, in seconds

    go(d) {
      const old = lead()
      d.seed = d.seed ?? 7919 * ++count + d.to * 31 + d.from
      if (old?.phase === 'break') { old.retarget(d); old.pace = LATER; leap(d); tell(d); return } // the ground hasn't given yet: it gives for the new place
      if (runs.length > 2) { runs[0].root.remove(); runs.shift() }
      for (const r of runs) r.pace = HURRY
      home = scrollY
      runs.push(new Slip({ canvas, world, input, kick, shown: old ? old.clear : innerHeight }, d, seen() ? LATER : FIRST)); mark()
      input.from = d.from; input.to = d.to; input.t = 0
      leap(d); tell(d); wake()
    },

    step(dt) {
      if (!runs.length) return
      for (const r of runs) r.step(dt)
      const r = lead(); input.from = r.d.from; input.to = r.d.to; input.t = r.progress
      if (r.phase === 'gone') { const { id, to } = r.d; done(); if (!r.healed) world.event('arrive', { id, index: to, by: 'slip' }) }
      this.last = { ...r.times }
      runs = runs.filter(r => { if (r.phase === 'gone') r.root.remove(); return r.phase !== 'gone' })
    },

    draw() { for (const r of runs) r.draw(); if (runs.length || main.style.clipPath) uncover() },
    hurry() { for (const r of runs) r.pace = HURRY },

    /** Before the ground gives you stay where you were. After that there is no way back but to let it land. */
    escape() {
      const r = lead(); if (!r) return
      if (r.phase !== 'break') return this.hurry()
      r.phase = 'heal'; r.healed = true; scrollTo({ top: home, behavior: 'instant' }); jump = true; r.d.back?.()
      world.event('go', { x: r.d.x, y: r.d.y, from: r.d.to, to: r.d.from, back: true })
      r.d = { ...r.d, from: r.d.to, to: r.d.from }
    },

    clear() { const r = lead(); for (const x of runs) x.root.remove(); runs = []; done(); main.style.clipPath = ''; if (r) world.event('arrive', { id: r.d.id, index: r.d.to, by: 'slip' }) },

    /** The words on a slab can still be pressed while it falls. */
    linkAt(x, y) { for (const r of runs) for (const a of r.root.querySelectorAll('a[href^="#"]')) { const b = a.getBoundingClientRect(); if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) return a } return null },
    jumped(end) { const j = jump; if (end) jump = false; return j },
  }
}
