// The passage: the screen itself breaks. A straight fault runs out from under the link you pressed, right across the glass. What lies
// beyond it tears off with the words still on it and falls, towards whatever is down in the place you are going to. The
// rest hangs on for a moment, and goes after it. The next picture is what they were hiding.
//
// Each half is a rigid slab: a copy of the picture and of the words, cut along the fault. It hinges on the end of the break that lets
// go last, until its weight is past the hinge; from there it falls free.
import { centroid, noise, split } from './stone.js'

const FAST = { first: 5200, later: 8600 } // px/s², how hard the slabs fall
const RUN = { first: 0.15, later: 0.09 } // s for the fault to cross the screen
const LAG = { first: 0.2, later: 0.12 } // s that the second half hangs on
const TIP = 0.045 // rad it hinges before it lets go
const EDGE = 26 // px of black round a slab, seen once its edge comes into the screen
const SEEN = 'pour-set-seen', BLACK = '#101415'
const grain = noise(47), clamp = (x, a, b) => (x < a ? a : x > b ? b : x)

export function createPassage({ canvas, world, page }) {
  const over = document.createElement('canvas'); over.id = 'crack'; over.setAttribute('aria-hidden', 'true'); document.querySelector('nav').before(over)
  const g = over.getContext('2d')
  let W = 0, H = 0, k = 1, run = null, slabs = [], tease = null, painted = false
  const line = () => 9 * clamp(Math.min(W / 1280, H / 760), 0.7, 1.5)

  function resize(w, h) { W = w; H = h; k = Math.min(devicePixelRatio || 1, 2); over.width = Math.round(w * k); over.height = Math.round(h * k); for (const s of slabs) s.el.remove(); slabs = [] }

  /** The fault: through a point just under the link. A few degrees off level on the first screen; from the pinned menu it runs down
   *  through the page, so that what comes away is two great halves and not a splinter. */
  function fault(link, id) {
    let x = W * 0.5, y = H * 0.42, deep = false
    if (link) { const r = link.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < H) { x = r.left + r.width / 2; y = r.bottom + 3; deep = r.top < 24 } }
    const a = deep ? (x < W * 0.55 ? 1 : -1) * (W < 700 ? 1.18 : 0.98) : (id.length % 2 ? 1 : -1) * (W < 700 ? 0.17 : 0.105), f = { x, y, dx: Math.cos(a), dy: Math.sin(a), deep }
    // where it leaves the screen
    const t = [-x / f.dx, (W - x) / f.dx, -y / f.dy, (H - y) / f.dy]; f.t0 = Math.max(Math.min(t[0], t[1]), Math.min(t[2], t[3])); f.t1 = Math.min(Math.max(t[0], t[1]), Math.max(t[2], t[3]))
    return f
  }
  const along = (f, t) => { const w = grain(t / 60 + 9) * 2.2; return [f.x + f.dx * t - f.dy * w, f.y + f.dy * t + f.dx * w] }

  /** A black line that is thickest where it began. */
  function drawFault(f, a, b) {
    const up = [], lo = [], n = Math.max(4, Math.ceil((b - a) / 24)), w = line() / 2
    for (let i = 0; i <= n; i++) { const t = a + ((b - a) * i) / n, [x, y] = along(f, t), q = w * Math.min(1, Math.min(t - a, b - t) / 70 + 0.12); up.push([x + f.dy * q, y - f.dx * q]); lo.push([x - f.dy * q, y + f.dx * q]) }
    g.fillStyle = BLACK; g.beginPath(); for (const [x, y] of [...up, ...lo.reverse()]) g.lineTo(x, y); g.fill()
  }

  /** Copies of the picture and of the words, cut along the fault. */
  function tear(f, dir, whole) {
    const m = EDGE, far = W + H, pts = []; for (let t = -far; t <= far; t += 40) pts.push(along(f, t))
    const y0 = scrollY, main = document.querySelector('main'), words = document.createElement('div')
    const shell = document.createElement('main')
    for (const s of main.children) { const r = s.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) continue; const c = s.cloneNode(true); c.style.cssText = `position:absolute;left:0;width:${r.width}px;height:${r.height}px;top:${r.top}px`; shell.append(c) }
    shell.style.cssText = 'position:absolute;inset:0;margin:0;display:block'; words.append(shell)
    if (whole) { const nav = document.querySelector('nav'), r = nav.getBoundingClientRect(), c = nav.cloneNode(true); c.style.cssText = `position:absolute;left:0;width:${r.width}px;top:${r.top}px;margin:0;translate:none`; const small = c.querySelector('.name'); small.style.cssText = `transition:none;animation:none;opacity:${y0 > 40 ? 1 : 0};visibility:${y0 > 40 ? 'visible' : 'hidden'}`; words.append(c) }
    for (const e of words.querySelectorAll('[data-solid], [tabindex], a')) { e.removeAttribute('data-solid'); e.removeAttribute('tabindex'); if (e.tagName === 'A') e.removeAttribute('href') }
    const E = EDGE, screen = [[-E, -E], [W + E, -E], [W + E, H + E], [-E, H + E]], half = split(screen, f.x, f.y, f.dx, f.dy, 0)
    const made = [true, false].map((low, i) => {
      const cut = low ? [...pts, [far * 2, far * 2], [-far, far * 2]] : [...pts, [far * 2, -far], [-far, -far]], el = document.createElement('div'), pic = document.createElement('canvas')
      const clip = cut.map(([x, y]) => `${(x + m).toFixed(1)}px ${(y + m).toFixed(1)}px`).join(',')
      el.className = 'slab' + (whole ? ' whole' : ''); el.inert = true; el.setAttribute('aria-hidden', 'true'); el.style.cssText = `left:${-m}px;top:${-m}px;width:${W + 2 * m}px;height:${H + 2 * m}px;clip-path:polygon(${clip})`
      pic.width = Math.round((W + 2 * m) * k); pic.height = Math.round((H + 2 * m) * k); const p = pic.getContext('2d'); p.fillStyle = BLACK; p.fillRect(0, 0, pic.width, pic.height); p.drawImage(canvas, m * k, m * k, W * k, H * k)
      const lip = document.getElementById('lip'); if (whole && lip?.width) p.drawImage(lip, m * k, m * k, W * k, lip.offsetHeight * k)
      const w = i ? words : words.cloneNode(true); w.className = 'copy'; w.style.cssText = `left:${m}px;top:${m}px;width:${W}px;height:${H}px`; el.append(pic, w)
      const rim = half[low === f.dx > 0 ? 0 : 1][0] || screen, [cx, cy] = centroid(rim), u = rim.map((q) => Math.hypot(q[0] - cx, q[1] - cy))
      return { el, rim, cx, cy, pic: p, k2: Math.max(...u) ** 2 / 3, x: 0, y: 0, vx: 0, vy: 0, ang: 0, w: 0, state: 'held', wait: 0, area: 0.5, t: 0, mark() { p.setTransform(k, 0, 0, k, m * k, m * k); p.strokeStyle = BLACK; p.lineWidth = line() * 1.7; p.lineJoin = 'round'; p.beginPath(); for (const [x, y] of pts) p.lineTo(x, y); p.stroke() } }
    })
    // the half on the falling side goes first
    const out = (q) => (q.cx - f.x) * dir[0] + (q.cy - f.y) * dir[1]; return made.sort((p, q) => out(q) - out(p))
  }

  function begin(id, link, { from, y, how }) {
    const first = !sessionStorage.getItem(SEEN), key = first ? 'first' : 'later'; try { sessionStorage.setItem(SEEN, '1') } catch {}
    const f = link && tease?.link === link ? tease.f : fault(link, id); tease = null
    run = { id, from, y, how, key, f, t: 0, moved: null, dir: world.down?.(id) || [0, 1], whole: page.menuMoves(id) }
    prepare()
  }

  /** The slabs are made at the press, while they look exactly like what is under them, so that nothing heavy happens as they go. */
  function prepare() { const r = run, old = slabs[0]?.el; r.made = tear(r.f, r.dir, r.whole); for (const s of r.made.slice().reverse()) if (old) old.before(s.el); else document.body.append(s.el) }
  function cover() {
    const r = run
    r.made.forEach((s, i) => { s.mark(); s.g = FAST[r.key]; s.dir = r.dir; s.f = r.f; s.wait = i ? LAG[r.key] : 0 })
    slabs.push(...r.made); r.moved = r.t; page.move(r.id, r.y, r.how, LAG[r.key] + 0.16)
  }

  /** Hinge, then fall. */
  function stepSlab(s, dt) {
    if ((s.wait -= dt) > 0) return
    s.t += dt; const gx = s.dir[0] * s.g, gy = s.dir[1] * s.g
    if (s.state === 'held') {
      // the end of the break that is furthest from where it is falling holds on longest
      const e = [s.f.t0, s.f.t1].map((t) => [s.f.x + s.f.dx * t, s.f.y + s.f.dy * t]), lever = (p) => (s.cx - p[0]) * gy - (s.cy - p[1]) * gx
      s.pin = Math.abs(lever(e[0])) > Math.abs(lever(e[1])) ? e[0] : e[1]; s.state = 'hinge'
    }
    if (s.state === 'hinge') {
      const c = Math.cos(s.ang), n = Math.sin(s.ang), rx = (s.cx - s.pin[0]) * c - (s.cy - s.pin[1]) * n, ry = (s.cx - s.pin[0]) * n + (s.cy - s.pin[1]) * c, R = rx * rx + ry * ry
      s.w += ((rx * gy - ry * gx) / (R + s.k2)) * dt; s.ang += s.w * dt; s.x = s.pin[0] + rx - s.cx; s.y = s.pin[1] + ry - s.cy; s.vx = -s.w * ry; s.vy = s.w * rx
      if (Math.abs(s.ang) > TIP || s.t > 0.13) s.state = 'fall'
    } else { s.vx += gx * dt; s.vy += gy * dt; s.w *= 1 - 1.5 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.ang += s.w * dt }
    // gone, once no corner of it is left in the screen
    const c = Math.cos(s.ang), n = Math.sin(s.ang), px = s.cx + s.x, py = s.cy + s.y; let X0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9
    for (const [x, y] of s.rim) { const a = (x - s.cx) * c - (y - s.cy) * n + px, b = (x - s.cx) * n + (y - s.cy) * c + py; X0 = Math.min(X0, a); X1 = Math.max(X1, a); Y0 = Math.min(Y0, b); Y1 = Math.max(Y1, b) }
    if (X0 > W || X1 < 0 || Y0 > H || Y1 < 0 || s.t > 2) { s.done = true; page.blow(W / 2 + (s.dir[0] * W) / 2, H / 2 + (s.dir[1] * H) / 2, s.dir[0], s.dir[1], 0.9) }
  }

  return {
    get active() { return !!run },
    get busy() { return slabs.length > 0 || (tease && tease.t < 0.14) },
    get to() { return run?.id ?? null },
    get from() { return run?.from ?? null },
    get t() { return run ? (run.moved === null ? 0 : clamp((run.t - run.moved) / 0.7, 0, 1)) : null },
    resize,
    go(id, link, how) { if (run && run.moved === null) for (const s of run.made) s.el.remove(); begin(id, link, how) },
    tease(id, link) { if (!run) tease = { link, f: fault(link, id), t: 0 } },
    calm() { tease = null },
    /** The visitor takes over: the page is theirs at once, and what is still falling gets out of the way. */
    interrupt() { if (!run) return; if (run.moved === null) { for (const s of run.made) s.el.remove(); run = null; return } for (const s of slabs) { s.g = 24000; s.wait = 0 } const id = run.id; run = null; page.done(id, false) },
    finish() { if (run && run.moved === null) cover(); for (const s of slabs) s.el.remove(); slabs = []; if (run) { const id = run.id; run = null; page.done(id, true) } },
    step(dt) {
      if (tease) tease.t += dt
      if (run) { run.t += dt; if (run.moved === null && run.t >= RUN[run.key]) cover() }
      for (const s of slabs) stepSlab(s, dt)
      if (slabs.some((s) => s.done)) { for (const s of slabs) if (s.done) s.el.remove(); slabs = slabs.filter((s) => !s.done) }
      if (run && run.moved !== null && !slabs.length) { const id = run.id; run = null; page.done(id, true) }
    },
    draw() {
      if (painted) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, over.width, over.height); painted = false }
      const f = run && run.moved === null ? run.f : !run && tease ? tease.f : null
      if (f) {
        g.setTransform(k, 0, 0, k, 0, 0); painted = true
        if (run) { const L = Math.max(46, ((run.t / RUN[run.key]) ** 1.6) * (W + 80)); drawFault(f, f.deep && !run.whole ? (f.dy > 0 ? 0 : -Math.min(L, 40 - f.t0)) : -Math.min(L, 40 - f.t0), f.deep && !run.whole && f.dy < 0 ? 0 : Math.min(L, f.t1 + 40)) } else { const L = 46 * Math.min(1, tease.t / 0.09); if (L > 6) drawFault(f, f.deep ? (f.dy > 0 ? 0 : -L) : -L * 0.8, f.deep && f.dy < 0 ? 0 : L) }
      }
      for (const s of slabs) { s.el.style.transformOrigin = `${(s.cx + EDGE).toFixed(1)}px ${(s.cy + EDGE).toFixed(1)}px`; s.el.style.transform = `translate(${s.x.toFixed(2)}px,${s.y.toFixed(2)}px) rotate(${s.ang.toFixed(5)}rad)` }
    },
    state: () => ({ slabs: slabs.length, run: run?.id ?? null }),
  }
}
