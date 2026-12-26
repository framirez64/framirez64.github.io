// The world of Line, unsettled: one long run of iron bars. It decides what is inside and what is outside, and it is wrong about depth.
// The law that is wrong, and kept to: what looks joined, is joined. (So a way that ends far behind where it began goes on where it began.)
//
// Simulated: every hinge and every crank (weight, dry friction, hard stops: iron.js), the corners of the zigzag that turns the page, the ball, the jolt.
// Scripted: the figures themselves, the order in which the hinges are let go, and that a bar left alone now and then turns by itself.
import { Chain, Row, clamp, rng } from './iron.js'
import { createPaint, paintBar } from './paint.js'
import { FIG, GROUND, C } from './figures.js'

const IDS = ['home', 'about', 'expertise', 'skills', 'projects', 'contact']
const BELOW = 0x80, NOW = 0x40, WAS = 0x20 // stencil: under the line that crosses the screen; the clear ground round the words, now and before
const BALL = { friction: 330, knock: 520 }

export function createWorld(canvas, { reduced }) {
  const paint = createPaint(canvas), rand = rng(11)
  let W = 1, H = 1, wide = true, L = null, figs = [], borders = [], scale = 1, now = 0, was = -1, cost = 0, bad = 0
  let jolt = { x: 0, y: 0, t: 1 }, lift = null, holdT = 0, front = null, lone = 0

  // ---- places
  const words = i => { const s = L.sections[i].solids; const x = Math.min(...s.map(b => b.x)), r = Math.max(...s.map(b => b.x + b.w)); return { x, w: r - x, y: s[0].y, b: Math.max(...s.map(b => b.y + b.h)) } }
  function places(i) {
    const sec = L.sections[i], q = words(i)
    if (wide) {
      const left = q.x > W - q.x - q.w
      if (sec.id === 'home') return [{ page: true, R: { x: 0, y: 0, w: W, h: H } }]
      return [{ page: false, R: sec.id === 'contact' ? { x: 0, y: 0, w: W, h: H } : left ? { x: 0, y: 0, w: q.x - 30, h: H } : { x: q.x + q.w + 30, y: 0, w: W - q.x - q.w - 30, h: H } }]
    }
    const top = L.fixed[0]?.h ?? 0, edges = [[sec.top + top, sec.top + top], ...sec.solids.map(b => [b.y, b.y + b.h]), [sec.top + sec.height - (i < 5 ? 150 : 0), 0]], out = []
    for (let k = 1; k < edges.length; k++) { const y = edges[k - 1][1], h = edges[k][0] - y; if (h > H * .3) out.push({ page: true, R: { x: 0, y: y + 14, w: W, h: h - 28 } }) }
    return out.length ? out : [{ page: true, R: { x: 0, y: q.b, w: W, h: Math.max(120, sec.top + sec.height - q.b) } }]
  }

  function layout(o) {
    L = o; W = o.w; H = o.h; wide = W >= 1000
    scale = wide ? Math.min(W / 1280, H / 800) : .62
    paint.size(W, H, o.dpr ?? 1)
    const kept = figs.map(f => f.chain.open)
    figs = []
    IDS.forEach((id, i) => places(i).forEach((p, slot) => {
      const spec = FIG[id]({ W, H, wide, R: p.R, slot }), chain = new Chain({ cam: spec.cam, bars: spec.bars, root: spec.root, seed: 20 + i * 7 + slot })
      const f = { i, id, slot, ...p, ...spec, chain, ball: { ...along(spec), v: 0, turn: .6 }, r: spec.bars[0].w * 1.32 }
      chain.away = away(f)
      chain.set(0)
      figs.push(f)
    }))
    figs.forEach((f, k) => { if (reduced) f.chain.set(f.chain.n); else if (kept[k]) f.chain.set(kept[k]) })
    // between two sections the zigzag lies in the page, in the bare ground between the last words of one and the first of the next
    borders = IDS.slice(1).map((_, i) => {
      const b = L.sections[i + 1].top - 4, gap = Math.min(b - words(i).b - 16, wide ? 226 : 168), a = b - gap, T = Math.min(38 * Math.max(scale, .6), gap * .16), high = Math.max(12, (gap - T * 1.5 - 26) / 3), mid = (a + b) / 2
      const row = new Row({ w: W, cell: clamp(high * 2.7, 56, 240), high, wide: T, seed: 60 + i })
      // two ways for it to lie, both within that ground; it goes from one to the other while it crosses the screen
      const lay = s => { const r = rng(s), o = []; let l = Math.floor(r() * 2) * 2; for (let k = 0; k < row.m; k++) { o.push(l); l += l <= 0 ? 1 : l >= 3 ? -1 : r() < .5 ? 1 : -1 } return o }
      const from = lay(31 + i * 5), to = lay(77 + i * 9)
      row.fill(from)
      return { row, from, to, y: mid + high * 1.5, mid, gap }
    })
  }
  /** The place of the ball: a share of the way round. */
  function along({ bars, loop, rest }) {
    const [i, j] = loop ?? [1, bars.length]
    let l = bars.slice(i, j).reduce((a, b) => a + b.len, 0) * rest, k = i
    while (k < j - 1 && l > bars[k].len) l -= bars[k++].len
    return { k, t: l / bars[k].len }
  }
  /** How far a packet must slide back along its first bar to be out of the picture. */
  function away(f) {
    const c = f.chain, { sx, sy } = c.cam
    const kept = [c.psi.slice(), c.out]
    c.out = 0
    for (let k = 1; k < c.n; k++) c.psi[k] = c.want(k, 1)
    c.place()
    const d = c.G[0][0], ux = d[0] * sx[0] + d[1] * sx[1] + d[2] * sx[2], uy = d[0] * sy[0] + d[1] * sy[1] + d[2] * sy[2], m = f.r + c.bars[0].w * 2
    let far = 0
    const y0 = f.page ? f.R.y - 30 : 0, y1 = f.page ? f.R.y + f.R.h + 30 : H
    for (let k = 1; k <= c.n; k++) {
      const tx = ux > .02 ? (c.X[k] + m) / ux : ux < -.02 ? (c.X[k] - W - m) / ux : 1e9, ty = uy > .02 ? (c.Y[k] - y0 + m) / uy : uy < -.02 ? (c.Y[k] - y1 - m) / uy : 1e9
      far = Math.max(far, Math.min(tx, ty))
    }
    c.psi.set(kept[0]); c.out = kept[1]; c.place()
    return Math.max(1, far)
  }

  // ---- who is on, and how far open
  const main = f => figs.filter(g => g.i === f)
  function wants(input) {
    front = input.front
    now = Math.round(input.to ?? input.at)
    was = input.from != null && input.from !== input.to ? Math.round(input.from) : -1
    for (const f of figs) {
      const n = f.chain.n
      let open = 0
      if (front) open = f.i === now ? (f.whole || front.done > .3 ? n : 0) : f.i === was ? f.chain.open : 0
      else {
        const e = Math.abs(input.at - f.i)
        open = f.whole ? (e < 1 ? n : 0) : e < .1 ? n : e < .72 ? Math.round(n * clamp(1 - (e - .1) / .55, 0, 1)) : 0
        if (f.page && open && !f.whole) { const y = f.R.y - input.scroll; open = Math.round(n * clamp(Math.min((H * 1.02 - y) / (H * .32), (y + f.R.h - H * .02) / (H * .3)), 0, 1)) }
      }
      if (f.chain.open !== open) { if (f.whole) { f.chain.set(open); f.chain.reset(); continue } f.chain.open = open; if (open < n && f.chain.past.length) f.chain.away = away(f); if (open < n) for (const c of f.chain.cranks) { c.mode = 'free'; if (!c.om) c.om = .01 } }
    }
  }

  const seen = f => !f.chain.hidden && (f.i === now || f.i === was || !front)
  const oy = (f, scroll) => (f.page ? -scroll : 0)

  function step(dt, input) {
    const t0 = performance.now()
    wants(input)
    const pt = input.pointer
    for (const f of figs) {
      const c = f.chain
      if (front && f.i !== now) { if (f.i !== was && !c.hidden) { c.set(0); c.reset() } continue }
      if (c.step(dt, front ? 1.35 : 1)) {
        for (const h of c.hits) slam(f, h, input)
        if (c.hidden && !c.open && c.past.length) c.reset()
      }
      roll(f, dt)
    }
    for (const b of borders) {
      const y = b.mid - input.scroll
      b.on = !front && y > -b.gap && y < H + b.gap
      // the corners of the border turn over one by one while it crosses the screen
      const u = clamp(1.15 - y / H * 1.3, 0, 1), m = b.row.m
      if (b.on || b.live) {
        b.live = b.row.step(dt, i => (i < u * (m + 1) ? b.to[i] : b.from[i]))
        for (const h of b.row.hits) shakeBy(h.power * .3)
      }
    }
    if (!front && pt) hand(dt, input)
    if (jolt.t < 1) jolt.t = Math.min(1, jolt.t + dt / .085)
    cost += (performance.now() - t0 - cost) * .02
  }

  // ---- consequences
  function shakeBy(power, x = 0, y = 1) {
    const a = clamp(power * 3.4 * Math.max(.7, scale), 0, 5)
    if (jolt.t < 1 && a < jolt.a * (1 - jolt.t)) return
    jolt = { x: x * a, y: y * a, a, t: 0 }
  }
  function slam(f, h, input) {
    const c = f.chain, k = h.k, dx = c.X[k + 1] - c.X[k], dy = c.Y[k + 1] - c.Y[k], l = Math.hypot(dx, dy) || 1
    shakeBy(h.power * (h.crank ? .9 : .55), -dy / l * .6, .8)
    if (!c.whole) return
    // the ball feels every stop, and the next piece along is knocked loose and drops back
    f.ball.v = Math.max(f.ball.v, BALL.knock * clamp(h.power, .3, 1.2))
    if (h.crank && h.power > .4) {
      const q = c.find(...room(f)).filter(o => o.i >= (c.past.at(-1)?.j ?? 0) || o.j <= (c.past.at(-1)?.i ?? 0))
      if (q.length) c.start(q[Math.floor(rand() * q.length)], 'free', 1.6 * h.power)
    }
  }
  function roll(f, dt) {
    const b = f.ball, c = f.chain
    if (!b.v) return
    b.v = Math.max(0, b.v - BALL.friction * dt)
    const d = b.v * dt * Math.max(.6, f.bars[0].w / 40)
    b.t += d / c.bars[b.k].len; b.turn += d / f.r
    if (b.t >= 1) {
      const [i, j] = f.loop ?? [1, c.n], over = (b.t - 1) * c.bars[b.k].len
      // what looks joined is joined: from the end it goes on at the beginning
      if (b.k + 1 >= j) { if (f.loop) b.k = i; else { b.t = 1; b.v = 0; return } } else b.k++
      b.t = over / c.bars[b.k].len
    }
  }
  /** What a crank has to keep clear of, and where it has to stay, in the figure's own pixels. */
  function room(f) {
    const q = [], sec = L.sections[f.i], off = L.stops?.[f.i] ?? sec.top
    if (f.page) for (const b of sec.solids) q.push(b)
    else if (f.id === 'contact') for (const b of sec.solids) q.push({ ...b, y: b.y - off })
    else { const w = words(f.i); q.push({ x: w.x, y: -1e4, w: w.w, h: 3e4 }) }
    if (!f.page) q.push(...L.fixed)
    const hitbox = (x0, y0, x1, y1, w) => q.some(b => {
      const m = w * 1.5 + 14, n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 24))
      for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (x > b.x - m && x < b.x + b.w + m && y > b.y - m && y < b.y + b.h + m) return true }
      return false
    })
    const R = f.R
    return [hitbox, (x, y) => x > R.x - 40 && x < R.x + R.w + 40 && y > R.y - 40 && y < R.y + R.h + 40]
  }

  // ---- the hand
  const live = input => figs.filter(f => f.i === now && f.chain.whole && (!f.page || (f.R.y - input.scroll < H && f.R.y + f.R.h > input.scroll)))
  let grip = null, sweep = null, scrollNow = 0
  const near = (f, x, y, list) => list.map(c => ({ c, d: Math.hypot(c.x - x, c.y - y) * (.8 + rand() * .4) })).sort((a, b) => a.d - b.d)[0]
  /** Turns over the crank nearest to a point, or takes the last turn back. */
  function turnNear(f, x, y, back = false) {
    const c = f.chain, u = c.undo()
    if (back && u && c.start(u, 'drive')) return true
    const list = c.find(...room(f))
    if (list.length) { const q = near(f, x, y, list); if (c.start(q.c, 'drive')) return true }
    return !!(u && c.start(u, 'drive'))
  }
  function hand(dt, input) {
    const p = input.pointer
    scrollNow = input.scroll
    if (grip) {
      const f = grip.f, x = p.x, y = p.y - oy(f, input.scroll)
      if (grip.ball) {
        const h = f.chain.hit(x, y, 1e4)
        if (h && h.k > 0) { const b = f.ball; b.turn += (h.k === b.k ? (h.t - b.t) * f.chain.bars[b.k].len / f.r : 0); b.k = h.k; b.t = clamp(h.t, .02, .98); b.v = 0 }
      } else if (!grip.c) {
        const dx = x - grip.x, dy = y - grip.y, d = Math.hypot(dx, dy)
        if (d > 9) {
          // which way it can turn is decided by which way it is pulled
          let best = null
          const list = f.chain.find(...room(f)).filter(c => grip.k >= c.i && grip.k < c.j), u = f.chain.undo()
          if (u && grip.k >= u.i && grip.k < u.j) list.push(u)
          for (const c of list) for (const s of [.25, .6, 1]) { const q = grab1(f.chain, c, c.full * s), a = q[0] - grip.x, b = q[1] - grip.y, l = Math.hypot(a, b); if (l < 8) continue; const g = (a * dx + b * dy) / (l * d); if (!best || g > best.g) best = { g, c } }
          if (best && best.g > .3) grip.c = f.chain.start(best.c, 'hand')
          else if (d > 26 && !grip.stuck) { grip.stuck = true; shakeBy(.5); f.ball.v = Math.max(f.ball.v, 160) }
        }
      } else {
        let best = 1e9, at = 0
        for (let s = 0; s <= 40; s++) { const q = grab1(f.chain, grip.c, grip.c.full * s / 40), e = Math.hypot(q[0] - x, q[1] - y) + Math.abs(s / 40 * grip.c.full - grip.c.th) * 14; if (e < best) { best = e; at = s / 40 } }
        grip.c.want = at * grip.c.full + (at === 1 ? .1 : at === 0 ? -.1 : 0)
      }
      return
    }
    const on = live(input)
    if (!on.length) { lift = null; return }
    // a fast sweep strikes what it crosses
    if (p.on && !p.down && p.sp > 1300 && !(sweep > 0)) {
      for (const f of on) { const h = f.chain.hit(p.x, p.y - oy(f, input.scroll), 14); if (h) { const q = f.chain.find(...room(f)).filter(c => h.k >= c.i && h.k < c.j); if (q.length && f.chain.start(q[Math.floor(rand() * q.length)], 'free', clamp(p.sp / 300, 5, 9))) sweep = .25; else { f.ball.v = Math.max(f.ball.v, p.sp * .16); sweep = .2 } } }
    }
    if (sweep > 0) sweep -= dt
    // holding: one after the other
    if (p.down && p.held > .55) { holdT -= dt; if (holdT <= 0) { holdT = .5; for (const f of on) turnNear(f, p.x, p.y - oy(f, input.scroll)) } } else holdT = 0
    // waiting: the nearest piece comes up slowly, until it tips
    if (p.on && !p.down && p.type === 'mouse' && p.still > .9) {
      if (!lift) for (const f of on) { const x = p.x, y = p.y, h = f.chain.hit(x, y - oy(f, input.scroll), 150 * scale); if (!h || f.chain.cranks.length) continue; const q = f.chain.find(...room(f)).filter(c => h.k >= c.i - 1 && h.k <= c.j); if (q.length) { const c = f.chain.start(near(f, x, y, q).c, 'creep'); if (c) lift = { c } } else lift = { c: null } }
    } else if (lift) { if (lift.c?.mode === 'creep') lift.c.mode = 'free'; lift = null }
  }
  /** Where the point that was taken hold of is when its crank stands at th. */
  function grab1(ch, c, th) {
    const p = ch.swept(c, th), k = grip.k - c.i
    return [p[k][0] + (p[k + 1][0] - p[k][0]) * grip.t, p[k][1] + (p[k + 1][1] - p[k][1]) * grip.t]
  }
  const ballAt = f => { const { X, Y } = f.chain, b = f.ball; return [X[b.k] + (X[b.k + 1] - X[b.k]) * b.t, Y[b.k] + (Y[b.k + 1] - Y[b.k]) * b.t] }
  function under(x, y) {
    if (front || !L) return null
    for (const f of figs) {
      if (f.i !== now || !f.chain.whole) continue
      const v = y - oy(f, scrollNow), b = ballAt(f)
      if (Math.hypot(b[0] - x, b[1] - v) < f.r + 8) return { f, ball: true, x, y: v }
      const h = f.chain.hit(x, v, 6)
      if (h && h.k > 0) return { f, k: h.k, t: h.t, x, y: v }
    }
    return null
  }

  function event(name, d = {}) {
    if (name === 'grab') { grip = under(d.x, d.y); if (grip && !grip.ball) { grip.f.chain.cranks.filter(c => grip.k >= c.i && grip.k < c.j).forEach(c => { grip.c = c; c.mode = 'hand'; c.want = c.th }) } }
    else if (name === 'release') {
      if (grip?.c && grip.f.chain.cranks.includes(grip.c)) { const c = grip.c; if (c.th <= 0 || c.th >= c.full) grip.f.chain.settle(c); else c.mode = 'free' }
      if (grip && !grip.ball && !grip.c && !grip.stuck && (d.held ?? 0) < .4) {
        // a tap on a bar turns it over, or whatever stands nearest to it
        const c = grip.f.chain, on = c.find(...room(grip.f)).filter(q => grip.k >= q.i && grip.k < q.j)
        shakeBy(.4)
        if (!on.length || !c.start(on[Math.floor(rand() * on.length)], 'drive')) turnNear(grip.f, grip.x, grip.y)
      }
      if (grip?.ball) grip.f.ball.v = clamp(Math.hypot(d.vx ?? 0, d.vy ?? 0) * .7, 0, 900)
      grip = null
    } else if (name === 'press') {
      const on = figs.filter(f => f.i === now && f.chain.whole)
      if (on.length) { const f = on.reduce((a, b) => Math.abs(a.R.y + a.R.h / 2 - scrollNow - d.y) < Math.abs(b.R.y + b.R.h / 2 - scrollNow - d.y) ? a : b); turnNear(f, d.x, d.y - oy(f, scrollNow)); shakeBy(.4) }
    } else if (name === 'alone') {
      // left alone, one bar turns by itself; as often as not it takes back what was turned last
      const on = figs.filter(f => f.i === now && f.chain.whole && (!f.page || (f.R.y - scrollNow < H * .8 && f.R.y + f.R.h - scrollNow > H * .2)))
      if (on.length) { const f = on[0]; turnNear(f, f.R.x + rand() * f.R.w, f.R.y + rand() * f.R.h, f.chain.past.length > 1 || (lone++ & 1) === 1) }
    } else if (name === 'impact') shakeBy(d.power ?? 1, 0, 1)
    else if (name === 'arrive') { if (d.first) for (const f of figs) if (f.i === d.index && f.whole) f.chain.set(f.chain.n) }
  }

  // ---- painting
  const handcut = (b, m, seed) => {
    const r = rng(seed), j = () => (r() - .5) * m * .5, x0 = b.x - m, x1 = b.x + b.w + m, y0 = b.y - m, y1 = b.y + b.h + m, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    return [[x0 + j(), y0 + j()], [cx, y0 - m * .25], [x1 + j(), y0 + j()], [x1 + m * .2, cy], [x1 + j(), y1 + j()], [cx, y1 + m * .25], [x0 + j(), y1 + j()], [x0 - m * .2, cy]]
  }
  function guard(bit, i, scroll) {
    const sec = L.sections[i]
    sec.solids.forEach((b, k) => { const y = b.y - scroll; if (y < H + 60 && y + b.h > -60) paint.keep(bit, handcut({ ...b, y }, wide ? 26 : 12, i * 10 + k)) })
    if (i && wide) for (const b of L.fixed) paint.keep(bit, handcut(b, 22, 3))
  }
  function figure(f, scroll, mask, ref) {
    const c = f.chain, dy = oy(f, scroll)
    if (c.hidden || (f.page && (f.R.y + dy > H + 80 || f.R.y + f.R.h + dy < -80))) return
    if (c.dirty) c.place()
    const root = [c.root[0], c.root[1] + dy], mv = p => p.map(q => [q[0], q[1] + dy])
    for (const q of f.fields) {
      // nothing is inside until the line is closed: then all of it is, at once
      if (q.of) { const [i, j] = q.of; let shut = !c.out; for (let k = i; k < j && shut; k++) shut = !c.psi[k]; if (!shut) continue }
      if (q.pts) paint.fill(mv(q.pts(c)), q.c, mask, ref)
      else if (q.floor) {
        // as far as the bars have landed, there is nothing under them
        if (c.out) continue
        const o = [[c.X[0], c.Y[0]]]
        for (let k = 0; k < c.n && !c.psi[k]; k++) o.push([c.X[k + 1], c.Y[k + 1]])
        paint.fill(mv([...o, [o[o.length - 1][0], 1e5], [o[0][0], 1e5]]), q.c, mask, ref)
      }
      else if (q.out) {
        // everything outside, bar by bar: each one that has landed shuts out what lies behind it
        const [i, j] = q.out
        if (c.whole) { const o = []; for (let k = i; k <= j; k++) o.push([c.X[k], c.Y[k]]); const m = 4000; paint.fill(mv([[-m, -m], [m, -m], [m, m], [-m, m], [-m, -m], ...o, o[0]]), q.c, mask, ref) }
      }
    }
    paint.solids(mask, ref)
    for (let k = 0; k < c.n; k++) {
      const b = c.bars[k]
      if (Math.max(c.X[k], c.X[k + 1]) < -90 || Math.min(c.X[k], c.X[k + 1]) > W + 90 || Math.max(c.Y[k], c.Y[k + 1]) + dy < -90 || Math.min(c.Y[k], c.Y[k + 1]) + dy > H + 90) continue
      const last = f.loop && k === f.loop[1] - 1
      paintBar(paint, { cam: c.cam, G: c.G[k], P: c.P[k], lie0: c.lie[k], lie1: c.lie[k + 1], bar: b, from: k ? b.w : 0, to: last ? b.len - b.w : b.len + b.w, root, tone: f.tone, ink: C.INK, line: f.line })
    }
    ball(f, dy)
    paint.end()
  }
  function ball(f, dy) {
    const c = f.chain, b = f.ball, [x, y0] = ballAt(f), y = y0 + dy, z = c.Z[b.k] + (c.Z[b.k + 1] - c.Z[b.k]) * b.t + c.bars[b.k].w * 2.6, n = 11, r = f.r
    const ring = (q, up, from, to, col) => { for (let i = from; i < to; i++) { const a = b.turn + i / n * Math.PI * 2, e = b.turn + (i + 1) / n * Math.PI * 2, w = k => q * (1 + .035 * Math.sin(k * 5.3)); paint.vert(x, y, z + up, col); paint.vert(x + Math.cos(a) * w(i % n), y + Math.sin(a) * w(i % n), z + up, col); paint.vert(x + Math.cos(e) * w((i + 1) % n), y + Math.sin(e) * w((i + 1) % n), z + up, col) } }
    ring(r, 0, 0, n, C.INK)
    // painted over a little more than half, straight across: you can see it turn, and it looks at nobody
    const q = r - f.line * .8, pts = []
    for (let i = 0; i <= 6; i++) { const a = b.turn + i / n * Math.PI * 2; pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]) }
    for (let i = 1; i < pts.length - 1; i++) { paint.vert(pts[0][0], pts[0][1], z + 1, C.MARI); paint.vert(pts[i][0], pts[i][1], z + 1, C.MARI); paint.vert(pts[i + 1][0], pts[i + 1][1], z + 1, C.MARI) }
  }
  function zigzag(row, base) {
    paint.solids(0, 0)
    for (let i = 0; i < row.m - 1; i++) {
      const b = row.bars[i]
      paintBar(paint, { cam: row.cam, G: row.G[i], P: row.P[i], lie0: 0, lie1: 0, bar: b, from: -b.w * .3, to: b.len + b.w * .3, root: [0, base], tone: n => Math.abs(n[2]) > .55 ? null : C.SKY, ink: C.INK, line: 5 * scale })
    }
    paint.end()
  }

  function draw(input) {
    if (!L) return
    const t0 = performance.now(), scroll = scrollNow = input.scroll
    if (reduced) { wants(input); for (const f of figs) f.chain.set(f.chain.n) }
    const at = input.at, a = front ? was < 0 ? now : was : Math.floor(at + 1e-6)
    const b = borders.find(q => !front && q.mid - scroll > -q.gap / 2 && q.mid - scroll < H + q.gap / 2), bi = b ? borders.indexOf(b) : -1
    if (front) {
      paint.begin(GROUND[IDS[a]])
      const line = [...front.x].map((x, i) => [x, front.base + front.y[i]])
      paint.mark(BELOW, [...line, [W + 400, H * 3], [-400, H * 3]])
      paint.fill(null, GROUND[IDS[now]], BELOW, BELOW)
      // the place you were has lost its floor, and tips over with everything on it
      const t = front.tilt
      paint.turned = { x: t.x, y: t.y, c: Math.cos(t.a), s: Math.sin(t.a) }
      guard(WAS, a, front.wasScroll)
      for (const f of main(a)) if (a !== now) figure(f, front.wasScroll, BELOW | WAS, 0)
      paint.turned = null
      guard(NOW, now, scroll)
      for (const f of main(now)) figure(f, scroll, BELOW | NOW, BELOW)
      zigzag(front, front.base)
    } else if (b) {
      paint.begin(GROUND[IDS[bi]])
      const base = b.y - scroll, line = [...b.row.x].map((x, i) => [x, base + b.row.y[i]])
      paint.mark(BELOW, [...line, [W + 400, H * 3], [-400, H * 3]])
      paint.fill(null, GROUND[IDS[bi + 1]], BELOW, BELOW)
      guard(NOW, bi, scroll); guard(NOW, bi + 1, scroll)
      for (const f of main(bi)) figure(f, scroll, BELOW | NOW, 0)
      for (const f of main(bi + 1)) figure(f, scroll, BELOW | NOW, BELOW)
      zigzag(b.row, base)
    } else {
      const i = borders.reduce((n, q, k) => (q.mid - scroll < H / 2 ? k + 1 : n), 0)
      paint.begin(GROUND[IDS[i]])
      guard(NOW, i, scroll)
      for (const f of main(i)) figure(f, scroll, NOW, 0)
    }
    const j = shift()
    paint.flush(j.x, j.y)
    cost += (performance.now() - t0 - cost) * .02
  }
  const shift = () => (jolt.t < 1 ? { x: jolt.x * (1 - jolt.t), y: jolt.y * (1 - jolt.t) } : { x: 0, y: 0 })

  const awake = () => figs.some(f => (seen(f) && f.chain.moving) || (f.ball.v > 0 && f.i === now)) || borders.some(b => b.live) || jolt.t < 1 || !!grip || lift?.c?.mode === 'creep'
  return {
    layout, step, draw, event, shift,
    grab: (x, y) => !!under(x, y),
    ball: () => { const f = figs.find(q => q.i === now); if (!f) return null; const p = ballAt(f); return { x: p[0], y: p[1] + oy(f, scrollNow), r: f.r } },
    state() {
      bad = 0
      for (const f of figs) for (const a of [f.chain.X, f.chain.Y, f.chain.Z, f.chain.psi, f.chain.om, [f.ball.t, f.ball.v]]) for (const q of a) if (!Number.isFinite(q)) bad++
      const f = figs.find(q => q.i === now), b = f && ballAt(f)
      return { bad, awake: awake(), ms: +cost.toFixed(2), gl: paint.ok, verts: paint.verts(), turned: f?.chain.past.length, cranks: f?.chain.whole ? f.chain.find(...room(f)).length : null, ball: b && { x: Math.round(b[0]), y: Math.round(b[1] + oy(f, scrollNow)) } }
    },
    /** The iron that lies across the screen while you scroll from one section to the next: it passes in front of the menu. */
    band() {
      const b = !front && L && borders.find(q => q.mid - scrollNow > -q.gap && q.mid - scrollNow < H + q.gap)
      return b ? { x: b.row.x, y: Array.from(b.row.y, y => y + b.y - scrollNow), w: b.row.w * 1.35 + 5 } : null
    },
  }
}
