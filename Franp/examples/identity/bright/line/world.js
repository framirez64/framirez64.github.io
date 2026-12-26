// The world of Line: one heavy black line under tension, the painted fields that hang on it, and a rust ball threaded on it.
//
// The line is a row of N masses. Each is pulled towards its place in the section's figure, towards its neighbours (so a pull
// anywhere travels), and down by the ball. Fields have no shape of their own: their borders are pieces of the live line, or
// slack strings tied to it. Between two sections the line is pulled off the old figure on to the border between the two
// grounds, taut across the screen, and from there it runs down into the new one.
// Simulated: the line, the strings, the ball, the swing of the loops, the spring of the coil, the fall in Contact.
// Scripted: the figures themselves, and the order in which the points of the line leave one for the next.

const INK = '#101415', WHITE = '#e4e6de', SKY = '#329bc3', MARI = '#f8b51e', RUST = '#bc411f', KHAKI = '#c7c29a', TEAL = '#13949e'
const GROUND = { home: SKY, about: TEAL, expertise: WHITE, skills: SKY, projects: TEAL, contact: WHITE }
const N = 404, NT = 22, SEED = 7, TAU = Math.PI * 2, DT = 1 / 120
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v) }
const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
// the wander of a hand along an edge, u in pixels
const hand = (u, s) => Math.sin(u * .0067 + s) * 7 + Math.sin(u * .019 + s * 2.3) * 4 + Math.sin(u * .047 + s * 4.1) * 2.2

function spline(P, step) {           // through every point; keeps where each of them ended up
  const o = [], key = []
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(P.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); key.push(o.length)
    // centripetal, so uneven spacing makes no loops of its own
    const d = (p, q) => Math.max(1e-3, Math.sqrt(Math.hypot(p[0] - q[0], p[1] - q[1]))), t1 = d(a, b), t2 = d(b, c), t3 = d(c, e)
    const m1 = [0, 1].map(j => i ? (c[j] - b[j]) + t2 * ((b[j] - a[j]) / t1 - (c[j] - a[j]) / (t1 + t2)) : c[j] - b[j]), m2 = [0, 1].map(j => i < P.length - 2 ? (c[j] - b[j]) + t2 * ((e[j] - c[j]) / t3 - (e[j] - b[j]) / (t2 + t3)) : c[j] - b[j])
    for (let k = 0; k < n; k++) { const t = k / n, q = t * t, r = q * t; o.push([0, 1].map(j => (2 * r - 3 * q + 1) * b[j] + (r - 2 * q + t) * m1[j] + (3 * q - 2 * r) * c[j] + (r - q) * m2[j])) }
  }
  key.push(o.length); o.push(P[P.length - 1]); return { o, key }
}
function resample(o, key, n) {       // n points evenly along it, and the new index of each key
  const s = [0]; for (let i = 1; i < o.length; i++) s.push(s[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1]))
  const len = s[s.length - 1], x = new Float64Array(n), y = new Float64Array(n); let j = 0
  for (let i = 0; i < n; i++) { const t = len * i / (n - 1); while (j < s.length - 2 && s[j + 1] < t) j++; const f = clamp((t - s[j]) / (s[j + 1] - s[j] || 1), 0, 1); x[i] = mix(o[j][0], o[j + 1][0], f); y[i] = mix(o[j][1], o[j + 1][1], f) }
  return { x, y, len, ds: len / (n - 1), key: key.map(k => s[k] / len * (n - 1)) }
}
// the shapes a line shuts in when it crosses itself, each as a run of pieces of the line
function faces(x, y) {
  const cross = []
  for (let i = NT; i < N - NT - 1; i++) for (let j = i + 2; j < N - NT - 1; j++) {
    const ax = x[i], ay = y[i], bx = x[i + 1] - ax, by = y[i + 1] - ay, cx = x[j], cy = y[j], ex = x[j + 1] - cx, ey = y[j + 1] - cy, det = bx * ey - by * ex; if (Math.abs(det) < 1e-9) continue
    const t = ((cx - ax) * ey - (cy - ay) * ex) / det, u = ((cx - ax) * by - (cy - ay) * bx) / det; if (t >= 0 && t < 1 && u >= 0 && u < 1) cross.push([i + t, j + u])
  }
  const cuts = cross.flatMap((c, n) => [[c[0], n], [c[1], n]]).sort((a, b) => a[0] - b[0]), arcs = [], out = cross.map(() => [])
  const P = s => { const i = Math.min(N - 2, s | 0), f = s - i; return [mix(x[i], x[i + 1], f), mix(y[i], y[i + 1], f)] }
  for (let i = 0; i < cuts.length - 1; i++) {
    const [a, m] = cuts[i], [b, n] = cuts[i + 1], id = arcs.length; if (b - a < 1e-6) continue; const h = Math.min(1.5, (b - a) / 3), p = P(a), q = P(a + h), r = P(b), s = P(b - h)
    arcs.push({ a, b, m, n }); out[m].push({ id, d: 1, w: Math.atan2(q[1] - p[1], q[0] - p[0]) }); out[n].push({ id, d: -1, w: Math.atan2(s[1] - r[1], s[0] - r[0]) })
  }
  out.forEach(o => o.sort((a, b) => a.w - b.w)); const seen = new Set(), list = []
  arcs.forEach((_, id) => { for (const d of [1, -1]) {
    let c = { id, d }, run = [], guard = 0
    while (!seen.has(c.id * 2 + (c.d > 0 ? 1 : 0)) && guard++ < 200) { seen.add(c.id * 2 + (c.d > 0 ? 1 : 0)); const e = arcs[c.id]; run.push(c.d > 0 ? [e.a, e.b] : [e.b, e.a]); const o = out[c.d > 0 ? e.n : e.m], k = o.findIndex(q => q.id === c.id && q.d === -c.d); c = o[(k + 1) % o.length] }
    if (!run.length) continue; let A = 0, mx = 0, my = 0, n = 0, l = null, first = null
    for (const [a, b] of run) for (let i = 0; i <= 12; i++) { const p = P(mix(a, b, i / 12)); if (l) A += l[0] * p[1] - p[0] * l[1]; else first = p; l = p; mx += p[0]; my += p[1]; n++ }
    A += l[0] * first[1] - first[0] * l[1]; list.push({ run, A: A / 2, x: mx / n, y: my / n }) } })
  const big = list.reduce((m, f) => Math.abs(f.A) > Math.abs(m.A) ? f : m, { A: 0 }), sg = -Math.sign(big.A)
  return { cross, list: list.filter(f => Math.sign(f.A) === sg && Math.abs(f.A) > 60) }
}

/* ---------- the six figures ----------
   Each gets the room it has and returns the path of the line, the strings and the fields, in the pixels of a still screen.
   b: the free part of the screen, X and Y from 0 to 1 across it (X = 1 at the outer edge). q: the box round the words. */
const FIG = {
  home({ W, H, q, wide, b, bot }) {
    const l = Math.max(q.x - 90, W * .05), r = Math.min(q.x + q.w + 90, W * .95), t = q.y + q.h + 50, deep = H - Math.max(70, (H - t) * .3)
    const P = wide ? [[W * .13, -90], [Math.min(l, W * .085), H * .2], [Math.min(l, W * .1), H * .5], [W * .27, mix(t, deep, .72)], [W * .56, deep], [W * .79, mix(t, deep, .62)], [Math.max(r, W * .93), H * .44], [W + 110, H * .1]]
      : [[-70, b.y + b.h * .02], [W * .12, b.y + b.h * .22], [W * .36, b.y + b.h * .62], [W * .62, b.y + b.h * .68], [W * .87, b.y + b.h * .38], [W + 70, b.y - b.h * .02]]
    const lo = wide ? mix(deep, H, .5) : b.y + b.h * .86
    return { P, sag: wide ? 34 : 18, k: 30, rest: [wide ? 4 : 3],
      strings: [{ P: wide ? [[-60, H * .60], [W * .12, H * .74], [W * .34, lo + 6], [W * .62, H * .985], [W * .83, H * .90], [W + 60, H * .60]] : [[-40, b.y + b.h * .5], [W * .3, lo], [W * .66, lo + 8], [W + 40, b.y + b.h * .55]], w: .7, floor: true }],
      fields: [{ c: TEAL, parts: [{ l: 1 }, { v: [[W + 200, -90], [W + 200, bot + 200], [-200, bot + 200], [-200, -90]] }] },
        { c: INK, parts: [{ e: 0 }, { v: [[W + 90, bot + 160], [-90, bot + 160]] }] }] }
  },
  about({ X, Y, b, bot, fall }) {
    const P = b.fit ? [[X(-.2), Y(.02)], [X(.02), Y(.10)], [X(.10), Y(.36)], [X(.30), Y(.74)], [X(.56), Y(.86)], [X(.80), Y(.58)], [X(.95), Y(.14)], [X(1.2), Y(-.02)]]
      : [[X(1.2), Y(.24)], [X(1.0), Y(.31)], [X(.955), Y(.37)], [X(.84), Y(.62)], [X(.60), Y(.83)], [X(.36), Y(.79)], [X(.17), Y(.46)], [X(.07), Y(.10)], [X(.055), Y(-.14)]]
    const chord = b.fit ? [[X(.05), Y(.2)], [X(.35), Y(.20)], [X(.65), Y(.13)], [X(.95), Y(.15)]] : [[X(.955), Y(.375)], [X(.66), Y(.36)], [X(.36), Y(.20)], [X(.075), Y(.12)]]
    const low = b.fit ? [[X(-.1), Y(.66)], [X(.12), Y(.76)], [X(.36), Y(.95)], [X(.62), Y(1.0)], [X(.86), Y(.80)], [X(1.1), Y(.60)]] : [[X(1.2), Y(.60)], [X(.92), Y(.76)], [X(.66), Y(.955)], [X(.36), Y(.93)], [X(.14), Y(.83)], [X(-.04), Y(1.08)]]
    return { P, sag: b.fit ? 20 : 40, k: 34, rest: [4], strings: [{ P: chord, w: .45 }, { P: low, w: .55, floor: !b.fit }],
      fields: (b.fit ? [{ c: INK, parts: [{ l: [1, 6] }, { e: 1, back: true }] }] : [{ c: INK, parts: [{ e: 1 }, { v: [[X(-.04), bot + 200], [X(1.2), bot + 200]] }] }]).concat({ c: SKY, parts: [{ l: b.fit ? [1.6, 6] : [2, 7] }, { e: 0, back: true }] }) }
  },
  expertise({ b, side, W }) {
    const R = b.fit ? Math.min(b.h * .5, b.w * .53) : Math.min(b.h * .475, b.w * .72), cx = b.fit ? Math.max(b.x + b.w * .6, W + 18 - R * .86) : side > 0 ? Math.max(b.x + R + 6, W + 18 - R * .86) : Math.min(b.x + b.w - R - 6, R * .86 - 18), cy = b.y + b.h * .515, turns = R < 110 ? 2.2 : 3.3, n = 380, a1 = side > 0 ? -.5 : Math.PI + .5, o = []
    // the last stretch closes on the turn before it, so the middle is shut
    const rad = t => { const c = R * (1 - .80 * t ** .92), e = R * (1 - .80 * Math.max(0, t - .86 / turns) ** .92); return mix(c, e, smooth(1 - .34 / turns, 1, t)) }
    for (let i = 0; i <= n; i++) { const t = i / n, a = a1 - side * t * turns * TAU, r = rad(t) * (1 + .024 * Math.sin(a * 2 + 1) + .015 * Math.sin(a * 3.3)); o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]) }
    const s = o[0], pre = []; for (let i = 0; i < 24; i++) { const u = 1 - i / 24; pre.push([s[0] + side * (R * .5 * u + 40 * u), s[1] + R * (.5 * u + .35 * u * u)]) }
    return { dense: pre.concat(o), coil: { cx, cy, R, from: 24, n, turns, a1, side }, sag: 13, k: 60, rest: null, strings: [], fields: 'coil' }
  },
  skills({ X, Y, b, W }) {
    // a weave of three by four (two by three on a phone) that starts and ends beyond the outer edge
    const o = [], n = 460, f = b.fit, p = f ? 2 : 3, q = f ? 3 : 4, t0 = (Math.PI / 2 - .12) / p
    for (let i = 0; i <= n; i++) { const t = t0 + .05 + (TAU - .12) * i / n, x = Math.sin(p * t + .12), y = Math.sin(q * t); o.push([X((f ? .5 : .56) + (f ? .5 : .52) * x + .06 * Math.sin(y * 2.3 + 1)), Y(.5 + (f ? .47 : .49) * y + .06 * Math.sin(x * 2.4 + .4))]) }
    const a = o[0], z = o[n], w = X(1.35); for (let k = 1; k <= 8; k++) { o.unshift([mix(a[0], w, k / 8), a[1] - k * 5]); o.push([mix(z[0], w, k / 8), z[1] + k * 9]) }
    return { dense: o, sag: 12, k: 26, rest: null, strings: [], cross: true, fields: 'net' }
  },
  projects({ X, Y, b, side }) {
    // m: 1 goes round one way, -1 the other. Full, heavy loops, the outer two cut by the edge of the screen; the first hangs in front of them
    const f = b.fit, loop = (u, v, w, h, m) => { const x = X(u), y = Y(v); w *= b.w * .5 * side * m; h *= b.h; return [[x, y], [x + w * .62, y + h * .20], [x + w * .96, y + h * .48], [x + w * 1.02, y + h * .80], [x + w * .34, y + h], [x - w * .56, y + h * .95], [x - w * 1.0, y + h * .68], [x - w * .78, y + h * .25], [x, y]] }
    const all = (P, a, sag, order, front) => ({ P, sag, k: 46, cross: true, strings: [], rest: order.map(k => a[k][0] + 4), loops: a.map(([i, l]) => ({ a: i, b: i + 8, at: l[0] })), front: { c: INK, parts: [{ l: [a[front][0], a[front][0] + 8] }] },
      fields: a.map(([i], k) => ({ c: [INK, WHITE, SKY][(k - front + 3) % 3], parts: [{ l: [i, i + 8] }] })).filter((_, k) => k !== front) })
    if (f) { const a = loop(.13, .10, .50, .62, 1), c = loop(.47, .02, .64, .94, 1), d = loop(.90, .06, .60, .74, 1)
      return all([[X(-.3), Y(.02)], ...a, ...c, ...d, [X(1.3), Y(-.02)]], [[1, a], [10, c], [19, d]], 8, [1, 0, 2], 1) }
    const a = loop(.37, .16, .72, .62, 1), c = loop(.92, .36, .92, .53, 1), d = loop(.80, -.07, .86, .46, -1)
    return all([[X(.02), Y(-.18)], [X(.10), Y(.02)], ...a, [X(.64), Y(.20)], ...c, [X(1.36), Y(.30)], [X(1.36), Y(.0)], ...d, [X(.60), Y(-.18)]], [[2, a], [12, c], [23, d]], 15, [0, 2, 1], 0)
  },
  contact({ W, bot, b, wide }) {
    const y = v => b.y + b.h * v, w = wide ? 1 : 0
    const P = w ? [[-70, y(.20)], [W * .12, y(.33)], [W * .30, y(.38)], [W * .52, y(.24)], [W * .72, y(.17)], [W * .84, y(.27)], [W * .77, y(.42)], [W * .60, y(.45)], [W * .43, y(.53)], [W * .39, y(.68)], [W * .50, y(.79)], [W * .66, y(.80)], [W * .82, y(.66)], [W * .92, y(.56)], [W + 70, y(.60)]]
      : [[-60, y(.12)], [W * .18, y(.24)], [W * .50, y(.16)], [W * .80, y(.12)], [W * .88, y(.27)], [W * .62, y(.38)], [W * .30, y(.42)], [W * .20, y(.57)], [W * .40, y(.70)], [W * .66, y(.72)], [W * .88, y(.56)], [W + 60, y(.54)]]
    return { P, loose: 1, sag: 0, k: 26, rest: [w ? 10.6 : 8.6],
      strings: [{ P: w ? [[-60, y(.30)], [W * .14, y(.45)], [W * .33, y(.58)], [W * .52, y(.60)], [W * .74, y(.56)], [W * .90, y(.42)], [W + 60, y(.34)]] : [[-60, y(.3)], [W * .3, y(.50)], [W * .62, y(.52)], [W * .9, y(.40)], [W + 60, y(.34)]], w: .5, floor: true },
        { P: [[-60, y(1.0)], [W * .16, y(.84)], [W * .42, y(.93)], [W * .70, y(1.0)], [W + 60, y(.82)]], w: .35, floor: true }],
      fields: [{ c: SKY, parts: [{ e: 0 }, { v: [[W + 90, bot + 160], [-90, bot + 160]] }] }, { c: INK, parts: [{ e: 1 }, { v: [[W + 90, bot + 160], [-90, bot + 160]] }] }] }
  }
}

export function createWorld(canvas, { reduced = false } = {}) {
  const g = canvas.getContext('2d')
  let W = 1, H = 1, top0 = 0, dpr = 1, lw = 20, S = [], fixed = [], ready = false, clock = 0
  const f64 = () => new Float64Array(N), px = f64(), py = f64(), vx = f64(), vy = f64(), tx = f64(), ty = f64(), ph = f64(), wide = f64(), jl = f64(), jr = f64(), sx = f64(), sy = f64(), kk = f64(), qx = f64(), qy = f64()
  const r0 = rng(SEED); for (let i = 0; i < N; i++) { wide[i] = 1 + .13 * Math.sin(i * .13) + .08 * Math.sin(i * .41 + 2); jl[i] = (r0() - .5) * .3; jr[i] = (r0() - .5) * .3 }
  for (const j of [jl, jr]) for (let k = 0; k < 2; k++) for (let i = 1; i < N - 1; i++) j[i] = (j[i - 1] + j[i] * 2 + j[i + 1]) / 4
  const ball = { s: N * .1, v: 0, a: 0, r: 30, x: 0, y: 0, held: false }
  let A = 0, B = 0, held = null, release = null, awake = 1, loud = 0, energy = 1e3, alone = 0, cost = { step: 0, draw: 0, n: 0 }, last = null, seamD = new Float64Array(41), seamV = new Float64Array(41)

  /* ---------- room, and building the figures into it ---------- */
  function layout(o) {
    const first = !ready || o.w !== W || Math.abs(o.h - H) > 140; W = o.w; H = o.h; dpr = Math.min(2, window.devicePixelRatio || 1)
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
    lw = W >= 900 ? clamp(Math.min(W * .019, H * .032), 15, 30) : clamp(Math.min(W * .036, H * .026), 9, 17); ball.r = lw * (W >= 900 ? 1.75 : 1.6)
    top0 = 0; fixed = o.fixed || [...document.querySelectorAll('nav a')].map(a => a.getBoundingClientRect()).filter(r => r.width && r.top < H).map(r => ({ x: r.x, y: r.y, w: r.width, h: r.height })).filter(() => getComputedStyle(document.querySelector('nav')).position === 'fixed')
    for (const r of fixed) if (r.w > W * .9 && r.y <= 1 && r.h < H * .2) top0 = r.y + r.h
    { const c = fixed.filter(r => r.w < W * .5 && r.y < H * .3); nav = c.length && !top0 ? { t: Math.min(...c.map(r => r.y)), r: Math.max(...c.map(r => r.x + r.w)) + 20, b: Math.max(...c.map(r => r.y + r.h)) + lw / 2 + 24 } : null }
    S = o.sections.map(s => ({ ...s, solids: s.solids.filter(r => r.w > 1 && r.h > 1) }))
    S.forEach((s, i) => { const n = S[i + 1]; if (!n) { s.seam = Infinity; return }
      const lo = Math.max(...s.solids.map(r => r.y + r.h), s.top), hi = Math.min(...n.solids.map(r => r.y), n.top + n.height), m = Math.min(46, (hi - lo) / 2); s.seam = clamp(n.top, lo + m, hi - m) })
    S.forEach((s, i) => build(s, i)); held = null
    if (first) { const inp = o.input || last || { scroll: window.scrollY || 0, vel: 0 }; ready = true; plan(inp, true); snap(); if (!last && !reduced) { ball.s = S[A].fig.rests[0] * .12; ball.v = 0 } }
    ready = true; wake()
  }
  function build(s, i) {
    const w0 = W >= 900, scr = s.solids.filter(r => r.y < s.top + H * 1.05), un = scr.length ? scr.reduce((a, r) => ({ l: Math.min(a.l, r.x), r: Math.max(a.r, r.x + r.w), t: Math.min(a.t, r.y - s.top), b: Math.max(a.b, r.y + r.h - s.top) }), { l: 1e9, r: -1e9, t: 1e9, b: -1e9 }) : { l: W * .3, r: W * .7, t: H * .3, b: H * .5 }
    const all = s.solids.length ? s.solids.reduce((a, r) => [Math.min(a[0], r.x), Math.max(a[1], r.x + r.w)], [1e9, -1e9]) : [un.l, un.r], left = all[0], right = W - all[1], full = s.id === 'home' || s.id === 'contact'
    let b, side = 1; s.un = un
    if (w0 && !full && Math.max(left, right) > W * .28) { side = right >= left ? 1 : -1; b = side > 0 ? { x: all[1] + 48, y: 0, w: right - 48, h: H } : { x: 0, y: 0, w: left - 48, h: H }; s.sticky = true }
    else if (w0) { s.sticky = true; b = { x: 0, y: un.b + 44, w: W, h: H - un.b - 44 } }
    else { // the widest gap down the page, near the start of the section
      s.sticky = false; const g = []; let y = s.top + 4; for (const r of [...s.solids].sort((a, b) => a.y - b.y)) { if (r.y - y > 40) g.push([y, r.y]); y = Math.max(y, r.y + r.h) } g.push([y, s.top + s.height])
      const near = g.filter(v => v[0] < s.top + H * 1.2), v = near.reduce((a, c) => Math.min(c[1] - c[0], H * .7) > Math.min(a[1] - a[0], H * .7) + 4 ? c : a, near[0]), last = v[1] >= s.top + s.height - 2, foot = (last ? 22 : 30) + ball.r
      b = { x: 0, y: v[0] + 32, w: W, h: Math.max(60, v[1] - v[0] - 32 - foot), fit: true }; s.stages = s.id === 'projects' ? g.filter(c => c[0] >= v[0] && c[1] - c[0] > H * .3 && Math.abs(c[1] - c[0] - v[1] + v[0]) < H * .12) : [v]; s.k = 0; s.first = v; s.stage = v; s.direct = v[0] <= Math.min(...s.solids.map(r => r.y), 1e9)
    }
    // the menu keeps its corner: a figure on that side comes down from below it
    const nv = fixed.filter(r => r.w < W * .5 && r.y < H * .2 && w0), cr = Math.max(0, ...nv.map(r => r.x + r.w)) + 44, cb = Math.max(0, ...nv.map(r => r.y + r.h)) + 44, dip = nv.length && s.sticky && side < 0 && !full
    const lid = (x, y) => { if (!dip) return y; const t = cb * (1 - smooth(cr, cr * 2.1, x)); return y < 0 && x > cr ? y : t + Math.max(y, -90) * (H - t) / H }
    const c = { W, H, lw, b, side, wide: w0, bot: s.sticky ? H : s.stage[1], q: { x: un.l, y: un.t, w: un.r - un.l, h: un.b - un.t }, X: u => side > 0 ? b.x + u * b.w : b.x + b.w - u * b.w, Y: v => b.y + v * b.h }
    const f = FIG[s.id](c); if (dip && s.id === 'skills') for (const p of f.dense) p[1] = lid(p[0], p[1])
    const sp = f.dense ? { o: f.dense, key: [] } : spline(f.P, 6), nt = f.coil ? 0 : NT, R = resample(sp.o, sp.key, N - NT - nt); Object.assign(f, R); f.key = f.key.map(k => k + NT); f.x = f64(); f.y = f64()
    // past its last visible point the line runs on, out of sight along the top, to the two sides of the screen
    const tail = (ex, ey, sx, at) => { const p = [[ex, ey]], up = -90; if (!s.sticky) p.push([ex < W / 2 ? Math.min(ex, -60) - 40 : Math.max(ex, W + 60) + 40, ey]); else if (Math.abs(sx - ex) > 60) { if (ey > up) p.push([ex < W / 2 ? Math.min(ex, -70) : Math.max(ex, W + 70), up]); p.push([sx, up]) } else p.push([sx, ey + (sx < 0 ? -1 : -1)]); const q = resample(p, [], NT + 1); for (let k = 1; k <= NT; k++) at(k, q.x[k], q.y[k]) }
    f.x.set(R.x, NT); f.y.set(R.y, NT); tail(R.x[0], R.y[0], -70, (k, x, y) => { f.x[NT - k] = x; f.y[NT - k] = y }); if (nt) tail(R.x[R.x.length - 1], R.y[R.y.length - 1], W + 70, (k, x, y) => { f.x[N - 1 - NT + k] = x; f.y[N - 1 - NT + k] = y }); s.fig = f; s.box = b; s.side = side
    const fc = f.cross ? faces(f.x, f.y) : null; f.ties = fc ? fc.cross.map(c => [Math.round(c[0]), Math.round(c[1])]) : []
    if (f.coil) { const c = f.coil, n = sp.o.length, L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(sp.o[i][0] - sp.o[i - 1][0], sp.o[i][1] - sp.o[i - 1][1])); const at = t => L[clamp(Math.round(c.from + t * c.n), 0, n - 1)] / L[n - 1] * (N - NT - 1) + NT; c.at = at; c.i0 = at(0); f.per = 1 / c.turns; f.fields = [{ coil: 1 }] }
    else if (f.fields === 'net') { f.fields = fc.list.map((e, k) => ({ c: [TEAL, INK, WHITE, TEAL, INK, WHITE, k === 6 ? MARI : TEAL][k % 7], face: e.run })) }
    else for (const p of f.front ? [...f.fields, f.front] : f.fields) for (const e of p.parts) if (Array.isArray(e.l)) e.l = e.l.map(k => mix(f.key[k | 0], f.key[Math.min(f.key.length - 1, (k | 0) + 1)], k % 1))
    // strings: each point is tied to the piece of line nearest to it
    f.str = f.strings.map((d, k) => { const o = resample(spline(d.P, 8).o, [], 46), tie = new Int16Array(46), wt = new Float64Array(46)
      for (let j = 0; j < 46; j++) { let m = 1e9; for (let i = 0; i < N; i += 2) { const h = Math.hypot(f.x[i] - o.x[j], f.y[i] - o.y[j]); if (h < m) { m = h; tie[j] = i } } wt[j] = d.w * Math.exp(-m / (H * .45)); const h = hand(o.x[j] + o.y[j], k * 3 + i) * (w0 ? 1 : .5); o.y[j] += h }
      return { x: o.x, y: o.y, floor: d.floor, tie, wt, d: new Float64Array(92), v: new Float64Array(92), X: new Float64Array(46), Y: new Float64Array(46) } })
    // where the ball comes to rest: the bottoms of the line
    const lows = []; for (let i = 12; i < N - 12; i++) if (f.y[i] >= f.y[i - 1] && f.y[i] > f.y[i + 1] && f.x[i] > lw * 2 && f.x[i] < W - lw * 2 && (!s.sticky || f.y[i] < H - ball.r)) lows.push(i)
    f.rests = f.rest ? f.rest.map(k => { const w = mix(f.key[k | 0], f.key[Math.min(f.key.length - 1, (k | 0) + 1)], k % 1); return lows.length ? lows.reduce((a, c) => Math.abs(c - w) < Math.abs(a - w) ? c : a) : w }) : lows.length ? lows : [N / 2]
    f.low = f.rests.reduce((a, r, k) => f.y[r | 0] > f.y[f.rests[a] | 0] ? k : a, 0)
    f.sw = (f.loops || []).map(l => ({ a: f.key[l.a], b: f.key[l.b], x: l.at[0], y: l.at[1], p: 0, v: 0 })); f.tw = { p: 0, v: 0 }
    // the way past the words for a line that comes from above: down the free side of them, or the edge of a phone
    s.door = Float64Array.from(f.x); s.under = s.sticky ? un.b + 30 : Math.max(...s.solids.map(r => r.y + r.h)) + 14
    if (f.loose) { const R0 = un.r + 70 < W * .8 ? un.r + 70 : W - 3; for (let i = 0; i < N; i++) s.door[i] = mix(R0, Math.max(W + 60, R0), i / (N - 1)) } else if (!s.sticky && !s.direct) s.door.fill(W - 2)
    s.dip = dip && { r: cr, b: cb - 10 }; if (dip) for (let i = 0; i < N; i++) if (f.x[i] < b.x + b.w) s.door[i] = mix(cr + lw, b.x + b.w - lw, clamp(f.x[i] / b.w, 0, 1))
  }

  /* ---------- where the line belongs right now ---------- */
  const seamAt = (i, scroll) => i < 0 ? -Infinity : i >= S.length - 1 ? Infinity : S[i].seam - scroll
  function shift(i, scroll) { const s = S[i]; if (!s.sticky) return -scroll; const lo = seamAt(i, scroll), up = seamAt(i - 1, scroll); return lo < H - .5 ? lo - H : up > top0 + .5 ? up - top0 : 0 }
  const where = { t: 0, Y: 0, front: null, scrollA: 0, scrollB: 0 }
  function plan(inp, jump) {
    const f = inp.front; let a = A, b = B, t = 0
    if (f) { where.front = f; a = clamp(inp.from | 0, 0, S.length - 1); if (typeof inp.from === 'string') a = S.findIndex(s => s.id === inp.from); b = typeof inp.to === 'string' ? S.findIndex(s => s.id === inp.to) : inp.to | 0; if (a < 0) a = A; where.scrollA = f.wasScroll ?? inp.scroll; where.scrollB = inp.scroll }
    else { where.front = null; where.scrollA = where.scrollB = inp.scroll; let best = -1, m = 1e9
      for (let i = 0; i < S.length - 1; i++) { const Y = seamAt(i, inp.scroll); if (Y > top0 + .5 && Y < H - .5 && Math.abs(Y - H / 2) < m) { m = Math.abs(Y - H / 2); best = i } }
      if (best >= 0) { a = best; b = best + 1; where.Y = seamAt(best, inp.scroll); t = (H - where.Y) / (H - top0) } else { a = b = S.findIndex((s, i) => seamAt(i, inp.scroll) >= H - .5); if (a < 0) a = b = S.length - 1 }
    }
    where.t = t
    where.one = a === b ? a : -1
    if (jump) { A = a; B = b; release = null; ph.fill(0) }
    else if (a === b) { if (a !== A && a !== B) { fromAbove(a) } }
    else if (a !== A || b !== B) { // the pair changes hands; every point keeps its place on the way
      for (let i = 0; i < N; i++) { const F = ph[i] < 1 ? A : B, e = ph[i] < 1 ? ph[i] : 2 - ph[i]; ph[i] = F === a ? e : F === b ? 2 - e : 1 }
      A = a; B = b; if (f) release = null }
    aims(inp, jump)
  }
  // The line is out of sight above the screen: it takes its place over the figure, lets go and falls into it.
  // Round the name it can't fall through the words, so there it hangs slack outside the screen and is pulled tight.
  function fromAbove(b, u = .5, y0 = -24) {
    A = b ? b - 1 : 1; B = b; const s = S[b], f = s.fig, out = s.id === 'home', x = new Float64Array(N), y = new Float64Array(N), up = s.sticky ? 0 : -where.scrollB
    for (let i = 0; i < N; i++) { x[i] = out ? W / 2 + (f.x[i] - W / 2) * 1.5 : s.door[i]; y[i] = out ? H * .2 + (f.y[i] + up - H * .2) * 2 + 60 : y0; px[i] = x[i]; py[i] = y[i]; vx[i] = vy[i] = 0; ph[i] = 1 }
    release = { t: 0, u, x, y, out }
  }
  // how far along the way each point should be: 0 old figure, 1 on the border, 2 new figure
  function aims(inp, jump) {
    const f = where.front, t = where.t, one = A === B
    for (let i = 0; i < N; i++) { const u = i / (N - 1); let c
      if (f) c = ph[i]
      else if (release) { const d = Math.abs(u - release.u); c = 1 + clamp((release.t - d * .2) / .55, 0, 1) }
      else if (where.one >= 0) c = one || where.one === A ? 0 : 2
      else { const a = clamp((t * 1.42 - u * .32) / .34, 0, 1), z = clamp((t * 1.42 - .52 - (1 - u) * .32) / .42, 0, 1); c = t <= 0 ? 0 : a + z }
      ph[i] = jump ? c : c > ph[i] ? Math.min(c, ph[i] + DT * 7) : Math.max(c, ph[i] - DT * 7) }
  }
  function seamY(x) { const u = clamp((x + 80) / (W + 160), 0, 1) * 40, j = Math.min(39, u | 0); return hand(x, A * 2.7 + 1) * (W > 700 ? 1 : .55) * calm() + H * .05 * Math.tanh(mix(seamD[j], seamD[j + 1], u - j) / (H * .05)) + (nav && !where.front ? snag.d * (1 - smooth(nav.r + 6, nav.r + 210, x)) : 0) }
  // the menu stands still while the border passes: the line catches under it and then snaps free
  let nav = null; const snag = { d: 0, v: 0 }
  function snags(dt) { const to = nav && A !== B && where.one < 0 && !where.front && where.Y > nav.t - 6 && where.Y < nav.b ? nav.b - where.Y : 0; if (to > 0 && where.Y > nav.t + 60) { snag.d = Math.max(snag.d, to); if (snag.d > to) snag.d = to; snag.v = 0 } else if (to > 0) snag.d = to; else { snag.v += (-900 * snag.d - 34 * snag.v) * dt; snag.d += snag.v * dt } if (A === B) snag.d = snag.v = 0 }
  const calm = () => smooth(0, .06, where.t) * smooth(1, .94, where.t)
  function place(i, fi, shiftY) {      // a point's place in a figure as it stands: swung, wound and scrolled
    const s = S[fi], f = s.fig; let x = f.x[i], y = f.y[i]
    if (f.coil && i > f.coil.i0) { const c = f.coil, q = (i - c.i0) / (N - 1 - c.i0), dx = x - c.cx, dy = y - c.cy, a = -f.tw.p * q * .9 * c.side, z = 1 + f.tw.p * .11 * Math.sin(q * Math.PI), ca = Math.cos(a) * z, sa = Math.sin(a) * z; x = c.cx + dx * ca - dy * sa; y = c.cy + dx * sa + dy * ca }
    for (const w of f.sw) if (i >= w.a && i <= w.b) { const dx = x - w.x, dy = y - w.y, ca = Math.cos(w.p), sa = Math.sin(w.p); x = w.x + dx * ca - dy * sa; y = w.y + dx * sa + dy * ca; break }
    y += shiftY + (s.stage ? s.stage[0] - s.first[0] : 0)
    if (!s.sticky && s.rail > 0) { const e = clamp(s.rail * 1.5 - .5 * i / N, 0, 1); x = mix(x, W + 2, smooth(0, .55, e)); y = mix(y, mix(-90, H + 90, i / (N - 1)), smooth(.5, 1, e)) }
    PX = x; PY = y
  }
  let PX = 0, PY = 0
  // on a phone the figure stands in an open gap between the words; past it, the line hangs down the edge until the next gap comes
  function hop(s, scroll) { if (s.sticky || s.id === 'home' || s.id === 'contact') { s.rail = 0; return } let best = 2
    s.stages.forEach((g, k) => { const m = (g[0] + g[1]) / 2 - scroll, r = Math.max(smooth(0, 1, (H * .24 - m) / (H * .3)), k ? smooth(0, 1, (m - H * .72) / (H * .3)) : 0); if (r < best - (k === s.k ? 0 : .001)) { best = r; s.k = k } })
    s.rail = best; s.stage = s.stages[s.k] }
  function targets(inp) {
    const f = where.front, sa = shift(A, where.scrollA), sb = shift(B, where.scrollB), hang = !f && !release && A !== B && where.one < 0
    for (const i of [A, B]) hop(S[i], i === B ? where.scrollB : where.scrollA)
    const drop = A !== B && S[B].fig.loose
    for (let i = 0; i < N; i++) {
      const c = ph[i], X = !f && release ? release.x[i] : mix(-70, W + 70, i / (N - 1)), Y = f ? front(f, X) : release ? release.y[i] : where.Y + seamY(X)
      sx[i] = X; sy[i] = Y
      if (c <= 0) place(i, A, sa), tx[i] = PX, ty[i] = hang ? Math.min(PY, where.Y + seamY(PX)) : PY
      else if (c >= 2) place(i, B, sb), tx[i] = PX, ty[i] = hang ? Math.max(PY, where.Y + seamY(PX)) : PY
      else if (c < 1) { place(i, A, sa); if (hang) PY = Math.min(PY, where.Y + seamY(PX)); if (S[A].rail > .5) { tx[i] = mix(PX, X, smooth(.5, 1, c)); ty[i] = mix(PY, Y, smooth(0, .55, c)) } else { tx[i] = mix(PX, X, c ** 2.4); ty[i] = mix(PY, Y, 1 - (1 - c) ** 2.4) } }
      else { place(i, B, sb); if (hang) PY = Math.max(PY, where.Y + seamY(PX)); const k = c - 1, D = S[B].door[i]
        if (S[B].fig.loose) { tx[i] = k > .3 && py[i] > S[B].under + sb ? mix(D, PX, smooth(.45, 1, k)) : mix(X, D, smooth(0, .25, k)); ty[i] = k > .3 ? PY : Y }
        else if (release && release.out) { tx[i] = mix(X, PX, smooth(0, 1, k)); ty[i] = mix(Y, PY, smooth(0, 1, k)) }
        else if (release && S[B].dip) { const m = S[B].dip; tx[i] = py[i] > m.b || PX > m.r ? mix(X, PX, smooth(.1, .9, k)) : X; ty[i] = mix(Y, PY, k ** 1.3) }
        else if (S[B].sticky || S[B].direct) { tx[i] = mix(X, PX, 1 - (1 - k) ** 2.4); ty[i] = mix(Y, PY, k ** (release ? 1.35 : 2.2)) }
        else { tx[i] = k < .5 ? mix(X, D, smooth(0, .36, k)) : mix(D, PX, smooth(.7, 1, k)); ty[i] = mix(Y, PY, smooth(.34, .72, k)) } }
      // tension works against the shape the line is taking; one that falls freely already has it in mind
      if (drop) { place(i, B, sb); qx[i] = PX; qy[i] = PY } else { qx[i] = tx[i]; qy[i] = ty[i] }
    }
  }
  // the page carries the line along with it, a little late: it has weight
  const rode = []
  function ride(inp) { if (where.front || release) { rode.length = 0; return } const d = k => { const n = shift(k, inp.scroll), o = rode[k]; rode[k] = n; return o === undefined || Math.abs(n - o) > H * .4 ? 0 : (n - o) * .94 * (1 - (S[k].rail || 0)) }, a = d(A), b = A === B ? a : d(B); if (a || b) for (let i = 0; i < N; i++) py[i] += ph[i] < 1 ? a : b }
  const front = (f, x) => f.at ? f.at(x) : where.Y

  /* ---------- one step ---------- */
  function step(dt, inp) {
    const t0 = performance.now(); last = inp; if (!ready) return; clock += dt
    if (release && !inp.front) { release.t += dt; if (release.t > 1.3) release = null }
    plan(inp); if (!release && !inp.front && A !== B && where.one >= 0) { const c = ph[N >> 1]; let a = true, b = true; for (let i = 0; i < N; i++) { if (ph[i] > 0) a = false; if (ph[i] < 2) b = false } if (a) B = A; else if (b) { A = B; ph.fill(0) } }
    snags(dt); ride(inp); targets(inp)
    const f = S[A === B || ph[N >> 1] >= 1 ? B : A].fig, P = inp.pointer || {}, K = f.k, moving = A !== B || release || inp.front, c0 = 760, ds = Math.max(3, f.ds), T = Math.min(c0 * c0 / ds / ds, 34000), sub = Math.max(3, Math.ceil(dt * Math.sqrt(4 * T + K) / 1.1)), h = dt / sub, wind = clamp((inp.vel || 0) * -.5, -900, 900)
    const speed = P.sp ?? Math.hypot(P.vx || 0, P.vy || 0), lean = P.lean ?? smooth(.45, 1.3, P.still || 0), on = P.on && !(P.type === 'touch' && !P.down), gather = P.down && !held ? smooth(.12, 1.1, P.held || 0) : 0
    const fig = S[B].fig, loose = fig.loose, finger = 54 + lw, reach = loose && moving ? 170 : 2000, load = f.sag * 2 * Math.sqrt(K) * c0, sg = 34, bs = ball.s, fall = 2500
    for (let n = 0; n < sub; n++) {
      let lx = px[0] - qx[0], ly = py[0] - qy[0], cx = lx, cy = ly
      for (let i = 0; i < N; i++) {
        const j = i < N - 1 ? i + 1 : i, nx = px[j] - qx[j], ny = py[j] - qy[j], ox = clamp(px[i] - tx[i], -reach, reach), oy = clamp(py[i] - ty[i], -reach, reach), free = loose && ph[i] > 1.3 ? 1 : 0, k = moving && !free ? mix(K, 150, 1 - Math.abs(ph[i] - 1)) : K, dp = moving ? 4.6 : 2.5, vl = i ? i - 1 : i
        let fx = -k * ox + T * (lx + nx - 2 * cx) - dp * vx[i] + 60 * (vx[vl] + vx[j] - 2 * vx[i]), fy = -k * oy + T * (ly + ny - 2 * cy) - dp * vy[i] + 60 * (vy[vl] + vy[j] - 2 * vy[i])
        if (free && oy < 0) fy = fall + T * .3 * (ly + ny - 2 * cy) - 1.2 * vy[i]
        const e = (i - bs) * ds; if (e * e < 14000 && !inp.front) fy += load * Math.exp(-e * e / (2 * sg * sg)) / (sg * 2.5066)
        if (!moving) fy += wind
        if (held) { const e = (i - held.i) * ds; if (e * e < 40000) { const w = Math.exp(-e * e / 3200); fx += ((P.x - px[i]) * 900 - vx[i] * 34) * w; fy += ((P.y - py[i]) * 900 - vy[i] * 34) * w } }
        else if (on && !inp.front) { const dx = px[i] - P.x, dy = py[i] - P.y, m = Math.hypot(dx, dy) || 1
          if (m < 230) { const q = 1 - m / 230; const w = 6 + 26 * smooth(500, 1800, speed); fx += clamp(P.vx || 0, -3000, 3000) * q * q * w; fy += clamp(P.vy || 0, -3000, 3000) * q * q * w; if (m < finger && lean < .5 && !gather) { const w = (finger - m) * 150 * (1 - lean); fx += dx / m * w; fy += dy / m * w } }
          if (lean > 0 && m < 340 && m > 4) { const w = lean * 1500 * (1 - m / 340) * Math.min(1, m / 60); fx -= dx / m * w; fy -= dy / m * w }
          if (gather && m < 620 && m > 4) { const w = gather * 7600 * (1 - m / 620) * Math.min(1, m / 90); fx -= dx / m * w; fy -= dy / m * w } }
        kk[i] = fx; sFy[i] = fy; lx = cx; ly = cy; cx = nx; cy = ny
      }
      for (const [a, b] of f.ties) if (!moving) { const dx = (px[b] - tx[b] - px[a] + tx[a]) * 420, dy = (py[b] - ty[b] - py[a] + ty[a]) * 420; for (let o = -2; o < 3; o++) { const q = 1 - Math.abs(o) / 3; if (a + o >= 0 && b + o < N) { kk[a + o] += dx * q; sFy[a + o] += dy * q; kk[b + o] -= dx * q; sFy[b + o] -= dy * q } } }
      for (let i = 0; i < N; i++) { vx[i] = clamp(vx[i] + kk[i] * h, -5000, 5000); vy[i] = clamp(vy[i] + sFy[i] * h, -5000, 5000); px[i] += vx[i] * h; py[i] += vy[i] * h
        if (loose && ph[i] > 1.3 && py[i] > ty[i]) { if (!held) { py[i] = mix(py[i], ty[i], .5); vy[i] = Math.abs(vy[i]) < 160 ? vy[i] * .5 : -vy[i] * .32 } } }
    }
    let e = 0; const boxes = solidsNow(inp)
    for (let i = 0; i < N; i++) {
      if (inp.front) { const y = front(inp.front, px[i]); if (py[i] > y - 1 || ph[i] >= 1) { ph[i] = Math.min(1, ph[i] + dt * 5); py[i] = front(inp.front, px[i]); vy[i] = inp.front.vy ? (inp.front.vyAt ? inp.front.vyAt(px[i]) : 0) : 0; vx[i] *= .8 } }
      else { const b = smooth(.72, 1, 1 - Math.abs(ph[i] - 1)); if (b > 0 && !release) { px[i] = mix(px[i], sx[i], b); py[i] = mix(py[i], sy[i], b); vx[i] *= 1 - b; vy[i] *= 1 - b }
        expel(i, boxes) }
      const dx = px[i] - tx[i], dy = py[i] - ty[i], m = Math.hypot(dx, dy); if (m > 420 && !moving) { px[i] = tx[i] + dx / m * 420; py[i] = ty[i] + dy / m * 420 }
      if (px[i] > -40 && px[i] < W + 40 && py[i] > -40 && py[i] < H + 40) e = Math.max(e, Math.abs(vx[i]), Math.abs(vy[i]))
    }
    e = Math.max(e, organs(dt, inp, P, on), strings(dt, inp, P, on, lean, gather), roll(dt, inp, P))
    // the border between two grounds is a string too: it bows with the speed of the page and under the ball
    if (A !== B) { for (let i = 1; i < 40; i++) { const x = -80 + (W + 160) * i / 40, w = Math.exp(-(((x - ball.x) / (W * .16)) ** 2)); seamV[i] += (-70 * seamD[i] + 2600 * (seamD[i - 1] + seamD[i + 1] - 2 * seamD[i]) - 5 * seamV[i] + w * 1100 - clamp(inp.vel || 0, -2600, 2600) * Math.sin(Math.PI * i / 40)) * dt } for (let i = 1; i < 40; i++) seamD[i] = clamp(seamD[i] + seamV[i] * dt, -H * .2, H * .2) }
    else { seamD.fill(0); seamV.fill(0) }
    if (e < 60 && !moving && !held && !P.down) { const d = 1 - dt * 3.2 * (1 - e / 90); for (let i = 0; i < N; i++) { vx[i] *= d; vy[i] *= d } ball.v *= d; for (const s of S[A].fig.str) for (let n = 0; n < 92; n++) s.v[n] *= d }
    alone = moving || held || P.down || Math.abs(inp.vel || 0) > 1 || speed > 3 ? 0 : alone + dt; if (alone > 9 && e < 200) { const d = Math.max(0, 1 - dt * (alone - 8) * 3); for (let i = 0; i < N; i++) { vx[i] *= d; vy[i] *= d } ball.v *= d }
    energy = e; const still = alone > 11; const quiet = (e < 2.2 || still) && !moving && !held && !P.down && Math.abs(inp.vel || 0) < 1 && !(P.on && P.type !== 'touch' && lean > 0 && lean < 1); awake = quiet ? Math.max(0, awake - dt * 2.5) : 1
    if (!awake) { vx.fill(0); vy.fill(0) }
    cost.step += (performance.now() - t0 - cost.step) * .01
  }
  const sFy = new Float64Array(N), sFq = new Float64Array(92)
  function solidsNow(inp) { const o = []; if (inp.front) return o; for (const k of A === B ? [A] : [A, B]) for (const r of S[k].solids) { const y = r.y - inp.scroll; if (y < H + 60 && y + r.h > -60) o.push([r.x, y, r.x + r.w, y + r.h]) } if (top0 || S[A].id !== 'home' || (A !== B && where.t > .45)) for (const r of fixed) o.push([r.x, r.y, r.x + r.w, r.y + r.h]); return o }
  function expel(i, boxes) { // words are solid: a point that gets into them goes back out on the side it belongs to
    const m = lw * .5 + 16 + (Math.abs(i - ball.s) < 5 ? ball.r * .6 : 0), x = px[i], y = py[i], X = tx[i], Y = ty[i]
    for (const b of boxes) { const l = b[0] - m, r = b[2] + m, t = b[1] - m, o = b[3] + m; if (x > l && x < r && y > t && y < o) {
      const side = X <= l ? 0 : X >= r ? 1 : Y <= t ? 2 : Y >= o ? 3 : -1, k = side >= 0 ? side : [x - l, r - x, y - t, o - y].reduce((a, v, n, q) => v < q[a] ? n : a, 0)
      if (k < 2) { px[i] = k ? r : l; vx[i] *= Math.abs(vx[i]) < 200 ? 0 : -.25 } else { py[i] = k === 3 ? o : t; vy[i] *= Math.abs(vy[i]) < 200 ? 0 : -.25 } } }
  }
  // the swing of the loops and the spring of the coil: what the line does to them comes back into its shape
  function organs(dt, inp, P, on) {
    let e = 0; const f = S[A === B ? A : ph[N >> 1] > 1 ? B : A].fig
    f.sw.forEach((w, n) => { let t = 0, r2 = 0; for (let i = Math.ceil(w.a); i <= w.b; i += 3) { const rx = tx[i] - w.x, ry = f.y[i] - w.y; t += rx * (py[i] - ty[i]) - ry * (px[i] - tx[i]); r2 += rx * rx + ry * ry }
      if (on && !held) { const dx = P.x - w.x, dy = P.y - w.y; if (Math.abs(dx) < W * .16 && dy > 0 && dy < H * .6) t += (P.vx || 0) * -dy * .25 }
      const near = f.sw[n + 1] || f.sw[n - 1] || w
      w.v += (-Math.sin(w.p) * 11 + clamp(t / r2, -.5, .5) * 26 + (near.p - w.p) * 2.4 + clamp(inp.vel || 0, -3000, 3000) * .0007 * (n % 2 ? 1 : -1) - w.v * .75) * dt; w.p = clamp(w.p + w.v * dt, -.6, .6); e = Math.max(e, Math.abs(w.v) * 90) })
    if (f.coil) { const w = f.tw, c = f.coil, near = on && Math.hypot(P.x - c.cx, P.y - c.cy) < c.R * 1.1; w.v += (-90 * w.p - 1.7 * w.v + (P.down && near && !held ? 95 * smooth(0, .9, P.held || 0) + 12 : 0) + clamp(inp.vel || 0, -3000, 3000) * .004 + (near ? ((P.x - c.cx) * (P.vy || 0) - (P.y - c.cy) * (P.vx || 0)) / c.R * -.018 * c.side : 0)) * dt; w.p = clamp(w.p + w.v * dt, -.7, 1.3); e = Math.max(e, Math.abs(w.v) * 60) }
    return e
  }
  function strings(dt, inp, P, on, lean, gather) {
    let e = 0
    for (const k of A === B ? [A] : [A, B]) for (const s of S[k].fig.str) { for (let j = 0; j < 46; j++) for (let ax = 0; ax < 2; ax++) { const n = j + ax * 46, l = j ? n - 1 : n, r = j < 45 ? n + 1 : n, t = s.tie[j], pull = ax ? py[t] - ty[t] : px[t] - tx[t]
      let q = -46 * s.d[n] + 1500 * (s.d[l] + s.d[r] - 2 * s.d[n]) - 4.6 * s.v[n] + 70 * s.wt[j] * (clamp(pull, -260, 260) - s.d[n])
      if (on && !held) { const dx = s.X[j] - P.x, dy = s.Y[j] - P.y, m = Math.hypot(dx, dy) || 1; if (m < 240) { const w = 1 - m / 240; q += (ax ? P.vy : P.vx) * w * w * 2.6 || 0; q -= (ax ? dy : dx) / m * w * (lean * 1100 + gather * 3000) * Math.min(1, m / 60) } }
      sFq[n] = q }
      for (let n = 0; n < 92; n++) { s.v[n] += sFq[n] * dt; s.d[n] = clamp(s.d[n] + s.v[n] * dt, -200, 200); const x = s.X[n % 46]; if (x > 0 && x < W) e = Math.max(e, Math.abs(s.v[n])) } }
    return e
  }
  /* ---------- the ball ---------- */
  const lineAt = s => { const i = clamp(Math.floor(s), 0, N - 2), f = s - i; return [mix(px[i], px[i + 1], f), mix(py[i], py[i + 1], f)] }
  function goal(inp) { const f = S[B].fig, s = S[B]; if (s.stages && s.stages.length > 1 && A === B) return f.rests[Math.min(s.k, f.rests.length - 1)]; if (A !== B) return mix(S[A].fig.rests[0], f.rests[0], smooth(.15, .85, where.t)); const r = clamp((inp.scroll - s.top) / Math.max(1, s.height - H), 0, 1); return s.height > H * 1.25 ? f.rests[Math.min(f.rests.length - 1, Math.floor(r * f.rests.length * .999))] : f.rests[f.loops ? 0 : f.low] }
  function roll(dt, inp, P) {
    if (inp.front) { const b = inp.front.ball; if (b) { ball.a += (b.vx || 0) * dt / ball.r; ball.x = b.x; ball.y = b.y } return 1e3 }
    const i = clamp(Math.floor(ball.s), 1, N - 3), dx = px[i + 2 > N - 1 ? i + 1 : i + 2] - px[i - 1], dy = py[i + 2 > N - 1 ? i + 1 : i + 2] - py[i - 1], m = Math.hypot(dx, dy) || 1, ds = Math.max(1.2, m / 3), to = goal(inp), far = (to - ball.s) * ds
    if (held && held.ball) { let b = held.i, k = 1e9; for (let o = -26; o <= 26; o++) { const j = clamp(Math.round(ball.s) + o, 3, N - 4), q = Math.hypot(px[j] - P.x, py[j] - P.y); if (q < k) { k = q; b = j } } const d = clamp((b - ball.s) * ds * 14, -2600, 2600); ball.v += (d - ball.v) * Math.min(1, dt * 20); held.i = ball.s }
    else { let hump = 0; for (let j = Math.min(ball.s, to) | 0; j <= Math.max(ball.s, to); j++) hump = Math.max(hump, py[clamp(i, 0, N - 1)] - py[clamp(j, 0, N - 1)]); const off = ball.x < ball.r || ball.x > W - ball.r, lost = A !== B || release || (hump > 16 && Math.abs(far) > 60) || (off && Math.abs(far) > 60)
      if (lost) ball.v += (clamp(far * 5, -1700, 1700) - ball.v) * Math.min(1, dt * 5); else ball.v += (2300 * dy / m * .62 + clamp(far, -60, 60) * 3 - ball.v * .85) * dt }
    ball.v = clamp(ball.v, -3600, 3600); const was = ball.s; ball.s = clamp(ball.s + ball.v * dt / ds, 3, N - 5); if (ball.s === was && Math.abs(ball.v) > 1) ball.v *= -.4
    ball.a += ball.v * dt / ball.r * Math.sign(dx || 1); [ball.x, ball.y] = lineAt(ball.s); ball.x += (S[B].rail || 0) * (A === B ? 1 : 0) * ball.r * .55; if (Math.abs(ball.v) < 3 && Math.abs(far) < 30 && Math.abs(dy / m) < .02) ball.v *= .97; return Math.abs(ball.v)
  }
  /* ---------- stillness, for a first picture and for reduced motion ---------- */
  function snap() { // put everything where it would come to rest
    const inp = last || { scroll: where.scrollB, vel: 0 }; targets(inp); const f = S[B].fig; ball.s = goal(inp); ball.v = 0; const ds = Math.max(3, f.ds), z = 760 / Math.sqrt(f.k)
    for (let i = 0; i < N; i++) { const on = 1 - smooth(0, .3, 1 - Math.abs(ph[i] - 1)); px[i] = tx[i]; py[i] = ty[i] + (f.loose ? 0 : f.sag * on * Math.exp(-Math.abs(i - ball.s) * ds / z)); vx[i] = vy[i] = 0 } ; [ball.x, ball.y] = lineAt(ball.s)
    for (const s of S) for (const t of s.fig.str) for (let j = 0; j < 46; j++) { t.d[j] = t.v[j] = t.v[j + 46] = 0; t.d[j + 46] = (py[t.tie[j]] - ty[t.tie[j]]) * t.wt[j] * .7 }
  }

  /* ---------- painting ---------- */
  const V = []; let vn = 0; const put = (x, y) => { const p = V[vn] || (V[vn] = [0, 0]); p[0] = x; p[1] = y; vn++ }
  function trace(close = true) { if (vn < 3) return false; g.beginPath(); let a = V[vn - 1], b = V[0]; if (close) g.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); else g.moveTo(b[0], b[1]); for (let i = close ? 0 : 1; i < (close ? vn : vn - 1); i++) { a = V[i]; b = V[(i + 1) % vn]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) } if (close) g.closePath(); else g.lineTo(V[vn - 1][0], V[vn - 1][1]); return true }
  // a piece of the live line as the border of a field. Points already on their way to the other figure stay on the border.
  const absent = (i, own) => A !== B && (own === A ? ph[i] > 1 : ph[i] < (S[B].sticky || S[B].direct ? 1 : 1.55))
  const outX = (i, own) => own === B && !S[B].sticky && !S[B].direct ? W + 60 : sx[i], outY = (i, own) => own === B && !S[B].sticky && !S[B].direct ? (S[B].stage[0] + S[B].stage[1]) / 2 - where.scrollB : sy[i]
  function piece(a, b, own, slip = 1) {
    const d = b > a ? 1 : -1, n = Math.max(1, Math.round(Math.abs(b - a) / 2)); for (let k = 0; k <= n; k++) { const s = clamp(a + (b - a) * k / n, 0, N - 1), i = Math.min(N - 2, s | 0), f = s - i, gone = absent(i, own)
      let x = gone ? outX(i, own) : mix(px[i], px[i + 1], f), y = gone ? outY(i, own) : mix(py[i], py[i + 1], f); const o = hand(i * 9, 3) * lw * .028 * slip, nx = py[i + 1] - py[i], ny = px[i] - px[i + 1], m = Math.hypot(nx, ny) || 1; put(x + nx / m * o, y + ny / m * o) } }
  function away(p, own) { let m = 0, n = 0; for (const e of p.face || p.parts.filter(e => e.l).map(e => Array.isArray(e.l) ? e.l : [0, N - 1])) for (let k = 0; k <= 8; k++) { m += ph[clamp(Math.round(mix(e[0], e[1], k / 8)), 0, N - 1)]; n++ } return n > 0 && (own === A ? m / n > .97 : m / n < 1.03) }
  function field(p, own, dy) {
    vn = 0; const f = S[own].fig; if (A !== B && away(p, own)) return
    if (p.face) for (const [a, b] of p.face) piece(a, b, own, 1.3)
    else for (const e of p.parts) { if (e.l) { const [a, b] = Array.isArray(e.l) ? e.l : [0, N - 1]; piece(a, b, own) } else if (e.v) for (const v of e.v) { put(v[0], v[1] + dy); if (Math.abs(v[0]) > W * .5 || 1) put(v[0], v[1] + dy) } else { const s = f.str[e.e]; for (let j = 0; j < 46; j++) { const q = e.back ? 45 - j : j; put(s.X[q], s.Y[q]) } } }
    if (trace()) { g.fillStyle = p.c; g.fill() }
  }
  function coil(own) { // two bands of paint run in between the turns, down to a shut middle
    if (A !== B && away({ parts: [{ l: [S[own].fig.coil.i0, N - 1] }] }, own)) return; const f = S[own].fig, c = f.coil, per = f.per, at = c.at
    vn = 0; piece(at(0), at(per), own, 0); if (trace()) { g.fillStyle = TEAL; g.fill() }
    const P = t => { const s = clamp(at(t), 0, N - 1), i = Math.min(N - 2, s | 0), q = s - i, gone = absent(i, own); return gone ? [outX(i, own), outY(i, own)] : [mix(px[i], px[i + 1], q), mix(py[i], py[i + 1], q)] }
    vn = 0; const n = 150, e = 1 - per * .95; for (let k = 0; k <= n; k++) { const t = e * k / n, a = P(t), b = P(t + per * .95), w = .47 + .09 * Math.sin(t * 31) + .05 * Math.sin(t * 83); put(mix(a[0], b[0], w), mix(a[1], b[1], w)) } for (let k = n; k >= 0; k--) { const b = P(e * k / n + per * .95); put(b[0], b[1]) } if (trace()) { g.fillStyle = SKY; g.fill() }
    vn = 0; piece(at(1 - per * .9), at(1), own, 0); if (trace()) { g.fillStyle = INK; g.fill() }
  }
  let rise = 0
  // slack strings fold away on to the line when it leaves, and open out of it when it arrives
  function threads(own, dy) { const w = S[own].rail || 0; for (const s of S[own].fig.str) for (let j = 0; j < 46; j++) { const t = s.tie[j], c = A === B || s.floor ? 0 : own === A ? clamp(ph[t], 0, 1) : clamp(2 - ph[t], 0, 1), e = (1 - smooth(0, own === A ? .8 : .5, c)) * (s.floor ? 1 : 1 - smooth(.15, .6, w))
    const gone = absent(t, own); s.X[j] = mix(gone ? outX(t, own) : px[t], s.x[j] + s.d[j], e); s.Y[j] = mix(gone ? outY(t, own) : py[t], s.y[j] + s.d[j + 46] + dy + (s.floor && own === B && A !== B ? rise : 0), e) } }
  function ribbon(a, b) {
    vn = 0; const l = [], n = b - a; for (let pass = 0; pass < 2; pass++) for (let k = 0; k <= n; k++) { const i = pass ? b - k : a + k, p = Math.max(0, i - 1), q = Math.min(N - 1, i + 1); let dx = px[q] - px[p], dy = py[q] - py[p]; const m = Math.hypot(dx, dy) || 1, w = lw / 2 * wide[i] * (1 + (pass ? jr[i] : jl[i])) * (pass ? 1 : -1); put(px[i] - dy / m * w, py[i] + dx / m * w) }
    if (trace()) { g.fillStyle = INK; g.fill() }
  }
  function edgeLine(y) { for (let i = 0; i <= 48; i++) { const x = -90 + (W + 180) * i / 48; put(x, y(x)) } }
  function region(up, down) { vn = 0; if (up) edgeLine(up); else { put(-90, -90); put(-90, -90); put(W + 90, -90); put(W + 90, -90) } g.beginPath(); g.moveTo(V[0][0], V[0][1]); for (let i = 1; i < vn; i++) g.lineTo(V[i][0], V[i][1]); vn = 0; if (down) edgeLine(down); else { put(-90, H + 90); put(W + 90, H + 90) } for (let i = vn - 1; i >= 0; i--) g.lineTo(V[i][0], V[i][1]); g.closePath() }
  // a hand-cut patch, as part of a path
  function patch(l, t, r, b, k) { const p = [], add = (x0, y0, x1, y1) => { const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 40)); for (let i = 0; i < n; i++) { const u = i / n, h = hand((x0 + y0 + (x1 - x0 + y1 - y0) * u) * 1.7, k) * .45; p.push([mix(x0, x1, u) + (y0 !== y1 ? h : 0), mix(y0, y1, u) + (x0 !== x1 ? h : 0)]) } }
    add(l, t, r, t); add(r, t, r, b); add(r, b, l, b); add(l, b, l, t); g.moveTo(p[0][0], p[0][1]); for (const q of p) g.lineTo(q[0], q[1]); g.closePath() }
  const but = draw => { g.beginPath(); g.rect(-400, -400, W + 800, H + 800); draw(); g.clip('evenodd') }
  function words(i, scroll) { const s = S[i], b = s.box, u = s.un, y = shift(i, scroll)
    if (s.sticky && s.id !== 'home' && s.id !== 'contact') { const x = s.side > 0 ? b.x - 18 : b.x + b.w + 18; but(() => s.side > 0 ? patch(-300, -300, x, H + 300, i) : patch(x, -300, W + 300, H + 300, i)) }
    else if (s.sticky) but(() => patch(u.l - 26, u.t - 26 + y, u.r + 26, u.b + 24 + y, i)) }
  function paint(i, scroll, up, down) { const s = S[i], dy = shift(i, scroll); g.save(); region(up, down); g.clip(); g.fillStyle = GROUND[s.id]; g.fillRect(-90, -90, W + 180, H + 180); threads(i, dy)
    if (i === A || i === B) { if (!s.sticky) { g.beginPath(); g.rect(-90, s.stage[0] - scroll - (s.direct ? 200 : 0), W + 180, s.stage[1] - s.stage[0] + (s.direct ? 200 : 0) + (s.id === 'contact' || s.id === 'home' ? 300 : 0)); g.clip() } words(i, scroll); for (const p of s.fig.fields) if (p.coil) coil(i); else if (nav && p.c === RUST) { g.save(); but(() => patch(-300, -300, nav.r, nav.b - lw, 5)); field(p, i, dy); g.restore() } else field(p, i, dy) } g.restore() }
  function draw(inp) {
    const t0 = performance.now(); if (!ready) return; if (reduced) { last = inp; plan(inp, true); snap() }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); const f = inp && inp.front; rise = f ? H * .7 : release ? H * .7 * (1 - smooth(.1, 1.1, release.t)) : 0
    if (f) { paint(A, where.scrollA, null, x => front(f, x)); paint(B, where.scrollB, x => front(f, x), null) }
    else { const y = where.Y, line = k => x => seamAt(k, inp.scroll) + (k === A && A !== B ? seamY(x) : hand(x, k * 2.7 + 1)); let done = false; for (let k = 0; k < S.length; k++) { const u = seamAt(k - 1, inp.scroll), d = seamAt(k, inp.scroll); if (u < H - .5 && d > top0 + .5) paint(k, inp.scroll, u > top0 + .5 ? line(k - 1) : null, d < H - .5 ? line(k) : null) } }
    // the last word: whatever the line is up to, it passes behind the calm round the words and never through them
    if (!f) { g.save(); const m = 7; for (const b of solidsNow(inp)) but(() => g.rect(b[0] - m, b[1] - m, b[2] - b[0] + m * 2, b[3] - b[1] + m * 2)) }
    ribbon(0, N - 1); if (f) { vn = 0; const n = 70; for (let p = 0; p < 2; p++) for (let k = 0; k <= n; k++) { const q = p ? n - k : k, x = -60 + (W + 120) * q / n, i = q * 5; put(x, front(f, x) + (p ? 1 : -1) * lw / 2 * wide[i] * (1 + (p ? jr[i] : jl[i]))) } if (trace()) { g.fillStyle = INK; g.fill() } }
    for (const i of A === B ? [A] : [A, B]) { const F = S[i].fig, q = F.front, up = i === B && A !== B; if (!q || (A !== B && away(q, i)) || (f && i === B)) continue
      const [a, b] = q.parts[0].l, lim = f ? x => front(f, x) : x => where.Y + seamY(x); g.save(); if (A !== B && !release) { region(up ? lim : null, up ? null : lim); g.clip() }
      field(q, i, 0); g.restore(); ribbon(Math.max(0, Math.floor(a) - 1), Math.min(N - 1, Math.ceil(b) + 1)) }
    drawBall(); if (!f) g.restore(); cost.draw += (performance.now() - t0 - cost.draw) * .05
  }
  function drawBall() { const R = ball.r, O = k => { vn = 0; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, m = k * (1 + .035 * Math.sin(a * 2 + 1) + .022 * Math.sin(a * 5)); put(Math.cos(a) * m, Math.sin(a) * m) } trace(); g.fill() }; g.save(); g.translate(ball.x, ball.y); g.rotate(ball.a); g.fillStyle = INK; O(R + lw * .42); g.fillStyle = RUST; O(R); g.save(); g.clip(); const cut = [[-1.1, .30], [-.55, .12], [-.1, .20], [.4, .02], [1.1, .10]].map(p => [p[0] * R, p[1] * R]); g.beginPath(); g.moveTo(-R * 1.2, R * 1.3); for (const p of cut) g.lineTo(p[0], p[1]); g.lineTo(R * 1.2, R * 1.3); g.closePath(); g.fillStyle = KHAKI; g.fill()
    vn = 0; const h = lw * .2; cut.forEach((p, k) => put(p[0], p[1] - h * (1 + .3 * Math.sin(k * 2.1)))); [...cut].reverse().forEach((p, k) => put(p[0], p[1] + h * (1 + .3 * Math.cos(k * 1.7)))); trace(); g.fillStyle = INK; g.fill(); g.restore(); g.restore() }

  /* ---------- the visitor ---------- */
  const wake = () => { awake = 1 }
  function nearest(x, y) { let b = -1, m = 1e9; for (let i = 0; i < N; i++) { const k = Math.hypot(px[i] - x, py[i] - y); if (k < m) { m = k; b = i } } return [b, m] }
  function grab(x, y) { if (!ready || reduced || where.front) return false; return !!under(x, y) }
  function under(x, y) { if (Math.hypot(ball.x - x, ball.y - y) < ball.r + 14) return { i: ball.s, ball: true }; const [i, m] = nearest(x, y); return m < lw * .5 + 16 ? { i } : null }
  function hit(x, y, power, reach = 460) { for (let i = 0; i < N; i++) { const dx = px[i] - x, dy = py[i] - y, m = Math.hypot(dx, dy) || 1; if (m < reach) { const f = power * (1 - m / reach) ** 1.4; vx[i] += dx / m * f; vy[i] += dy / m * f } }
    const s = S[B].fig, d = Math.hypot(ball.x - x, ball.y - y) || 1, i = clamp(ball.s | 0, 1, N - 2), qx = px[i + 1] - px[i - 1], qy = py[i + 1] - py[i - 1], q = Math.hypot(qx, qy) || 1; ball.v += ((ball.x - x) / d * qx + (ball.y - y) / d * qy) / q * power * .8 * Math.max(0, 1 - d / (reach * 1.5))
    if (s.coil && Math.hypot(s.coil.cx - x, s.coil.cy - y) < s.coil.R * 1.2) s.tw.v += power * .005; for (const w of s.sw) w.v += clamp((w.x - x) * .004, -1, 1) * power * .0016; wake() }
  function event(name, d = {}) { wake(); if (!ready || reduced) return
    if (name === 'press') hit(d.x, d.y, 1150)
    else if (name === 'grab') held = under(d.x, d.y)
    else if (name === 'release') { const h = held; held = null; if (h && h.ball) { const i = clamp(ball.s | 0, 1, N - 2), qx = px[i + 1] - px[i - 1], qy = py[i + 1] - py[i - 1], q = Math.hypot(qx, qy) || 1; ball.v = clamp(((d.vx || 0) * qx + (d.vy || 0) * qy) / q, -3000, 3000) } else if (!h && (d.held || 0) > .25) hit(d.x, d.y, 700 + 900 * smooth(.2, 1.2, d.held), 640) }
    else if (name === 'go') hit(d.x || W / 2, d.y || H / 2, 380, 380)
    else if (name === 'impact') { for (let i = 0; i < N; i++) vy[i] += (d.power || 1) * 200 * Math.exp(-(((px[i] - d.x) / 200) ** 2)) }
    else if (name === 'arrive') { const to = typeof d.index === 'number' ? d.index : S.findIndex(s => s.id === (d.id ?? d.to)), f = where.front; if (f) { where.front = null; const u = clamp((ball.x + 70) / (W + 140), 0, 1); fromAbove(to < 0 ? B : to, u); ball.s = clamp(nearest(ball.x, ball.y)[0], 4, N - 5); ball.v = 0 } }
  }
  const bad = () => { let n = 0; for (let i = 0; i < N; i++) if (!isFinite(px[i] + py[i] + vx[i] + vy[i])) n++; for (const s of S) for (const t of s.fig.str) for (const v of t.d) if (!isFinite(v)) n++; if (!isFinite(ball.s + ball.v + ball.x)) n++; return n }
  return { layout, step, draw, event, grab, ball: () => ({ x: ball.x, y: ball.y, r: ball.r }),
    state: () => ({ bad: bad(), awake: awake > 0, ms: +(cost.step + cost.draw).toFixed(2), stepMs: +cost.step.toFixed(3), drawMs: +cost.draw.toFixed(2), energy: Math.round(energy), a: S[A]?.id, b: S[B]?.id, t: +where.t.toFixed(3), ball: { x: Math.round(ball.x), y: Math.round(ball.y), r: Math.round(ball.r) } }) }
}
