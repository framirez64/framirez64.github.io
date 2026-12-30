// The Stone Shaft: Shaft's fall, made of the set Pour's stone. His name stands on a slab, the slab on one gold block, and the block can be broken out.
// Every section is a floor in one shaft of openings inside openings, each turned a little further than the last. A link breaks the floor you stand on.
// Everything here is rigid and dry: pieces turn, tip, slide and drop, friction takes a constant bite out of their speed, and they stop dead. There is not one spring in this file.
// Simulated at a fixed step: the frames of the shaft (friction, play between neighbours), loose slabs, tipping pieces, the breaking floor. Scripted: how long a fall takes, and where each floor's slabs come from.
const SKY = '#329bc3', TEAL = '#13949e', INK = '#101415', WHITE = '#e4e6de', GOLD = '#f8b51e', RUST = '#bc411f'
const F = 900, Q = .7, TWIST = .19, PLAY = .34, STEP = 1 / 120, TAU = Math.PI * 2          // lens; how much smaller each frame is; its turn against the last; the play between two frames
const IDS = ['home', 'about', 'expertise', 'skills', 'projects', 'contact']
// side: where the shaft is. dir: which way is down on this floor. lip: the edge of the floor, top to bottom, in shares of the screen. frames: from the widest in. slabs: what lies against the wrong wall
const FLOORS = {
  home: { c: SKY, side: 1, dir: [0, 1], frames: [INK, TEAL, INK, SKY, INK, TEAL, INK, TEAL], lip: [[.74, -.05], [.61, .17], [.482, .465], [.476, .76], [.492, 1.05]], slabs: [] },
  about: { c: TEAL, side: 1, dir: [1, 0], frames: [INK, TEAL, INK, WHITE, INK, SKY], lip: [[.512, -.05], [.52, .3], [.545, .62], [.60, 1.05]],
    slabs: [[SKY, [[.885, .69], [1.02, .57], [1.02, .885], [.92, .93]]], [RUST, [[.93, .36], [1.02, .33], [1.02, .50], [.945, .52]]]] },
  expertise: { c: WHITE, side: -1, dir: [-1, 0], frames: [INK, SKY, INK, TEAL, INK, SKY], lip: [[.45, -.05], [.482, .24], [.46, .58], [.49, 1.05]],
    slabs: [[WHITE, [[-.02, .60], [.13, .66], [.10, .95], [-.02, .90]]], [SKY, [[-.02, .05], [.085, .09], [.06, .33], [-.02, .30]]]] },
  skills: { c: SKY, side: 1, dir: [0, -1], frames: [INK, WHITE, INK, TEAL, INK, SKY], lip: [[.56, -.05], [.515, .27], [.55, .60], [.52, 1.05]],
    slabs: [[TEAL, [[.60, -.03], [.74, -.03], [.725, .19], [.615, .15]]], [SKY, [[.86, -.03], [1.01, -.03], [.985, .30], [.875, .26]]], [GOLD, [[.775, -.03], [.83, -.03], [.825, .085], [.78, .08]]]] },
  projects: { c: WHITE, side: -1, dir: [0, -1], frames: [INK, SKY, INK, WHITE, INK, TEAL, INK, SKY], lip: [[.40, -.05], [.43, .3], [.405, .66], [.43, 1.05]],
    slabs: [[TEAL, [[.0, -.03], [.15, -.03], [.13, .27], [.02, .31]]], [WHITE, [[.24, -.03], [.36, -.03], [.35, .16], [.25, .20]]]] },
  contact: { c: TEAL, side: 1, dir: [0, 1], frames: [INK, WHITE, INK, SKY, INK, WHITE, INK, TEAL, INK, SKY], lip: [[.63, -.05], [.66, .3], [.635, .62], [.69, 1.05]],
    slabs: [[SKY, [[.71, .74], [.85, .70], [.86, 1.02], [.70, 1.02]]], [GOLD, [[.90, .82], [.975, .80], [.985, 1.02], [.89, 1.02]]]] },
}
const LOW = { // on narrow screens the shaft is above the words, and the floor comes up over it as you read
  home: [[-.05, .60], [.28, .575], [.60, .615], [1.05, .58]], any: [[-.05, .395], [.27, .42], [.63, .385], [1.05, .425]],
  slabs: { about: [[SKY, [[.80, .19], [1.04, .15], [1.04, .34], [.83, .36]]]], expertise: [[WHITE, [[-.04, .20], [.20, .22], [.17, .37], [-.04, .36]]]], skills: [[TEAL, [[.05, -.03], [.33, -.03], [.31, .09], [.07, .07]]], [GOLD, [[.78, -.03], [.92, -.03], [.91, .05], [.79, .045]]]], projects: [[TEAL, [[.66, -.03], [.96, -.03], [.93, .12], [.69, .10]]]], contact: [[SKY, [[.66, .29], [.95, .27], [.97, .44], [.64, .44]]], [GOLD, [[.12, .33], [.28, .32], [.29, .44], [.11, .44]]]] },
}
const $ = s => document.querySelector(s), clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t
const calm = matchMedia('(prefers-reduced-motion: reduce)'), canvas = $('#world'), g = canvas.getContext('2d'), main = $('main'), html = document.documentElement
let sd = 11; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296 }
let W = 0, H = 0, dpr = 1, low = false, now = 'home', V = { x: 0, y: 0 }, C = { x: 0, y: 0 }, R = 0
let stones = [], block = null, sink = null, flies = [], rings = [], floor = null, slabs = [], tips = [], cracks = [], cam = 0, back = INK, trip = null, queue = null, bare = false
let jolt = { x: 0, y: 0, t: 1 }, awake = true, quiet = 0, raf = 0, last = 0, acc = 0, ms = 0, bad = 0, over = 0, steps = 0
const ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0, on: false, still: 0, grab: null, type: 'mouse' }
const el = id => document.getElementById(id), section = () => el(now)

// ---- hand-cut shapes. The unevenness is worked out once, in the shape's own coordinates, and then only carried along: an edge that shimmered as it moved would look soft.
const wob = (t, s) => Math.sin(t * 1.7 + s * 3.1) * .5 + Math.sin(t * 3.9 + s * 1.3) * .32 + Math.sin(t * 8.3 + s * 5.7) * .18
function shape(P, w, seed, rough = 3) {
  const n = P.length, o = [], i = []; let area = 0, L = 0; for (let k = 0; k < n; k++) { const a = P[k], b = P[(k + 1) % n]; area += a[0] * b[1] - b[0] * a[1] } const turn = area > 0 ? 1 : -1
  for (let k = 0; k < n; k++) { const a = P[k], b = P[(k + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * turn, ny = -(b[0] - a[0]) / l * turn, m = Math.max(2, Math.round(l / 26))
    for (let q = 0; q < m; q++) { const t = (q + .5) / m, e = rough * wob((L + l * t) / 60, seed), x = mix(a[0], b[0], t) + nx * e, y = mix(a[1], b[1], t) + ny * e, u = w * .5 * (1 + .45 * wob((L + l * t) / 83, seed + 5)), v = w * .5 * (1 + .45 * wob((L + l * t) / 71, seed + 9)); o.push(x + nx * u, y + ny * u); i.push(x - nx * v, y - ny * v) } L += l }
  return { P, o, i }
}
function fill(p, c, f) { g.fillStyle = c; g.beginPath(); for (let k = 0; k < p.length; k += 2) { const q = f(p[k], p[k + 1]); k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]) } g.closePath(); g.fill() }
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c }
const smooth = (P, shut = true, m = 7) => { const o = [], n = P.length, at = i => shut ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]; for (let i = 0; i < (shut ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); for (let k = 0; k < m; k++) { const t = k / m, q = t * t, u = q * t; o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * q + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u))) } } if (!shut) o.push(P[n - 1]); return o }
const flow = (seed, rx, ry, n = 44) => Array.from({ length: n }, (_, j) => { const a = j / n * TAU, q = 1 + .15 * Math.sin(2 * a + seed * 1.7) + .11 * Math.sin(3 * a + seed * 2.9) + .045 * Math.sin(5 * a + seed * 4.1); return [Math.cos(a) * rx * q, Math.sin(a) * ry * q] })
function stone(P, a, b, faults, seed, o = {}) {
  const w = o.w ?? 12, c = middle(P), ext = Math.max(...P.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))), g = o.gap ?? 5, lean = seed * 2.3, k = [c[0] + Math.cos(lean) * ext * .42, c[1] + Math.sin(lean) * ext * .42]
  const inner = b ? P.map(([x, y], i) => { const q = (o.band ?? .74) + .07 * wob(i * .21, seed + 2); return [k[0] + (x - k[0]) * q, k[1] + (y - k[1]) * q] }) : null
  let parts = [[P, inner]]
  for (const [i, f] of faults.entries()) { const n = [-Math.sin(f), Math.cos(f)], off = ext * ((o.at ?? [-.40, .36, .08, .7])[i % 4] + .09 * wob(i * 2.3 + seed, 4)), m = [c[0] + n[0] * off, c[1] + n[1] * off]; parts = parts.flatMap(([A, B]) => { const s = split(A, m, n), t = B && B.length > 2 ? split(B, m, n) : [null, null]; return [[s[0], t[0]], [s[1], t[1]]].filter(q => q[0].length > 2 && area(q[0]) > 60) }) }
  return { P, parts: parts.map(([A, B], i) => { const m = middle(A), e = o.still ? 0 : 1, push = q => q.map(([x, y]) => { const l = Math.hypot(x - m[0], y - m[1]) || 1; return [x - m[0] - (x - m[0]) / l * g, y - m[1] - (y - m[1]) / l * g] }), f = faults.length ? faults[i % faults.length] : 0
    return { m, x: e * Math.cos(f) * 9 * wob(i * 3.1, seed), y: e * Math.sin(f) * 9 * wob(i * 3.1, seed), r: e * .03 * wob(i * 1.7, seed + 6), u: [Math.cos(f), Math.sin(f)], s: 0, to: 0, a: o.lit === i ? WHITE : a, b: o.lit === i ? SKY : b, Q: A, A: shape(push(A), w, seed + i, 1.2), B: B && B.length > 2 && area(B) > 120 ? shape(push(B), w * .8, seed + i + 9, 1) : null } }) }
}
function set(st, f) { for (const p of st.parts) { if (p.gone) continue; const c = Math.cos(p.r), s = Math.sin(p.r), X = p.m[0] + p.x + p.u[0] * p.s, Y = p.m[1] + p.y + p.u[1] * p.s, h = (x, y) => f(X + x * c - y * s, Y + x * s + y * c); fill(p.A.o, INK, h); fill(p.A.i, p.a, h); if (p.B) { fill(p.B.o, INK, h); fill(p.B.i, p.b, h) } } }
const middle = P => [P.reduce((t, p) => t + p[0], 0) / P.length, P.reduce((t, p) => t + p[1], 0) / P.length]

// ---- one floor
const CORNERS = [[-1.04, -.33], [.06, -1.02], [1.02, -.30], [.62, .94], [-.86, .84]]
function build(id) {
  const f = FLOORS[id], s = f.side; now = id; low = W <= 820
  if (low) { const y = id === 'home' ? .81 : .185; C = { x: W * .54, y: H * y }; V = { x: W * (s > 0 ? .56 : .44), y: H * (y + (id === 'home' ? .02 : -.01)) }; R = Math.max(H * .36, W * .62) }
  else { C = { x: W * (s > 0 ? .80 : .20), y: H * .5 }; V = { x: W * (s > 0 ? (id === 'home' ? .765 : .80) : .20), y: H * (id === 'home' ? .62 : .36) }; R = Math.max(H * .62, W * .33) }
  const a = (id === 'home' ? 1 : -1) * TWIST * s
  const mate = c => c === TEAL ? SKY : c === SKY ? TEAL : c === WHITE ? SKY : null, last = f.frames.length - 1; let was = null // a whole white ring round black would look like an eye: white is only ever one broken piece
  rings = f.frames.map((c, k) => { const pale = c === WHITE && k > 0 && k < last; if (pale) c = was === SKY ? TEAL : SKY; if (c !== INK) was = c; const end = k === last, P = end ? (id === 'home' ? [[-.62, -.5], [.55, -.6], [.62, .52], [-.55, .6]] : [[-1.02, -.55], [.1, -.62], [.98, -.50], [1.04, .30], [.80, .62], [-.96, .56]]).map(([x, y]) => [x * R * .92, y * R * .92]) : flow(k * 1.37 + IDS.indexOf(id) * .9, s * R * 1.0, R * .96)
    return { c, k, z: F * (Q ** -k - 1), th: k * a, a, om: 0, go: null, ...shape(P, 15, 20 + k, 3), st: c === INK || end ? null : stone(P, c, mate(c), [.52, .66, 2.02], 20 + k + IDS.indexOf(id) * 7, { w: 15, lit: pale ? 1 : k === 1 ? 2 : k === 5 ? 1 : -1 }) } })
  const home = id === 'home', T = P => P.map(([x, y]) => [x * W, y * H]), lip = home ? null : smooth(low ? LOW.any : f.lip, false, 5)
  const SLAB = low ? [[.028, .085], [.55, .07], [.972, .088], [.966, .40], [.985, .515], [.52, .532], [.03, .52]] : [[.040, .222], [.27, .204], [.498, .225], [.517, .47], [.474, .715], [.24, .728], [.050, .705]]
  const L = home ? T(low ? SLAB.slice(3).reverse() : SLAB.slice(2, 5)) : T(lip); const fl = home ? T(SLAB) : low ? [...L, [W + 60, 60000], [-60, 60000]] : s > 0 ? [[-60, -60], ...L, [-60, H + 60]] : [[W + 60, -60], ...L, [W + 60, H + 60]]
  floor = { ...shape(fl, 15, 3, 3), lip: L, c: f.c, moves: low && !home }
  stones = []; block = null; sink = null; flies = []
  if (home) {
    const add = (P, a, b, faults, seed, o) => stones.push(stone(smooth(T(P)), a, b, faults, seed, o))
    if (low) { add([[-.14, .60], [.12, .592], [.36, .596], [.50, .64], [.36, .74], [.10, .78], [-.14, .77]], TEAL, SKY, [2.2, 2.35], 5, { at: [-.1, .5] }); block = { P: T([[.16, .533], [.30, .530], [.31, .604], [.17, .606]]) } }
    else { add([[-.06, -.09], [.13, -.12], [.31, -.10], [.33, .02], [.22, .13], [.10, .10], [.03, .17], [-.07, .14]], TEAL, SKY, [1.0, 1.14], 4); add([[.36, -.1], [.52, -.12], [.60, -.07], [.55, .08], [.43, .13], [.36, .04]], SKY, TEAL, [1.9], 9, { lit: 1 })
      add([[-.07, .86], [.05, .795], [.18, .805], [.32, .835], [.42, .93], [.43, 1.08], [.10, 1.12], [-.07, 1.08]], SKY, TEAL, [2.15, 2.3], 6, { at: [-.18, .42] }); block = { P: T([[.135, .722], [.196, .728], [.199, .812], [.131, .806]]) } }
    const m = middle(block.P); { const q = shape(block.P.map(([x, y]) => [x - m[0], y - m[1]]), 11, 77, 2); Object.assign(block, { m, hurt: 0, o: q.o, i: q.i }) }; const c = middle(fl); sink = { c, y: 0, x: 0, a: 0, to: null, t: 0 }; lay()
  }
  slabs = (low ? LOW.slabs[id] || [] : f.slabs).map(([c, P], i) => { const p = P.map(([x, y]) => [x * W, y * H]), m = middle(p); const q = p.map(([x, y]) => [x - m[0], y - m[1]]), round = c === GOLD ? q : smooth(q, true, 5); return { c, m, x: 0, y: 0, v: 0, held: false, ...shape(round, 13, 40 + i), st: stone(round, c, mate(c), c === GOLD ? [] : [.5 + i * 1.3], 40 + i, { w: 12, at: [.05], band: .7 }) } })
  tips = id !== 'home' ? [] : (low ? [[SKY, [[.66, .56], [.90, .575], [.87, .67], [.64, .655]], 160]] : [[SKY, [[.63, .12], [.747, .05], [.789, .188], [.681, .262]], 170], [SKY, [[.475, .80], [.60, .79], [.605, .965], [.49, .95]], 0], [SKY, [[.90, .80], [.985, .77], [1.0, .90], [.92, .925]], 520]])
    .map(([c, P, z], i) => { const p = P.map(([x, y]) => [x * W, y * H]), m = middle(p), d = [V.x - m[0], V.y - m[1]], l = Math.hypot(...d) || 1; return { c, m, z: -z, f: z ? .35 : 0, fv: 0, vz: 0, r: 0, ax: [-d[1] / l, d[0] / l], d: [d[0] / l, d[1] / l], x: 0, y: 0, go: false, gone: false, ...shape(p.map(([x, y]) => [x - m[0], y - m[1]]), 13, 60 + i) } })
  cracks = []
  cam = 0; back = INK; over = 0; ptr.grab = null; ptr.still = 0
}
const depth = r => r.z + F - cam
const eye = (x, y, d) => { const s = F / d; return [V.x + (x - V.x) * s, V.y + (y - V.y) * s] }
const onRing = r => { const co = Math.cos(r.th), si = Math.sin(r.th), d = depth(r); return (x, y) => eye(C.x + x * co - y * si, C.y + x * si + y * co, d) }

// ---- a crack: straight runs with sharp turns, that advances in jumps, and never into the words
let solids = []
function measure() { solids = [...section().querySelectorAll('.words > *, .words article > *, .words dl > *')].map(e => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return { l: b.left - 20, t: b.top - 14, r: b.right + 20, b: b.bottom + 14 } }) }
const taken = (x, y) => solids.some(b => x > b.l && x < b.r && y > b.t && y < b.b)
function crack(a, b, seed, done) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(d / 74)), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, p = [[...a]]
  for (let i = 1; i <= n; i++) { const t = i / n, e = i === n ? 0 : (i % 2 ? 1 : -1) * (12 + 26 * Math.abs(wob(i * 1.9, seed))); const q = [mix(a[0], b[0], t) + nx * e, mix(a[1], b[1], t) + ny * e]; if (!done && taken(...q)) break; p.push(q) }
  if (p.length < 2) return; const k = { p, n: done ? p.length - 1 : 0, w: 0, seed, h: floor.moves ? section().scrollTop : 0 }; cracks.push(k); if (cracks.length > 9) cracks.splice(3, 1); return k
}
function hurt(x, y) { let b = floor.lip[0], m = 1e9; for (let i = 0; i + 1 < floor.lip.length; i++) for (let t = 0; t <= 1; t += .1) { const px = mix(floor.lip[i][0], floor.lip[i + 1][0], t), py = mix(floor.lip[i][1], floor.lip[i + 1][1], t) - (floor.moves ? section().scrollTop : 0), d = Math.hypot(px - x, py - y); if (d < m) { m = d; b = [px, py] } }
  measure(); const l = m || 1, on = 1 + 70 / l; crack(b, [b[0] + (x - b[0]) * on, b[1] + (y - b[1]) * on], steps % 17); knock(x < W / 2 ? 1 : -1, 3); wake() }
const knock = (s, m = 5, y = 0) => { if (!calm.matches) jolt = { x: s * m, y: y * m, t: 0 } }

// ---- the frames: each turns stiffly, drags its neighbour only once the play between them is used up, and is stopped by friction
function drag(j) { for (let k = j + 1; k < rings.length; k++) { const a = rings[k - 1], b = rings[k], d = b.th - a.th - b.a; if (Math.abs(d) <= PLAY) break; b.th = a.th + b.a + Math.sign(d) * PLAY; b.go = null; b.om = 0 } for (let k = j - 1; k >= 0; k--) { const a = rings[k], b = rings[k + 1], d = b.th - a.th - b.a; if (Math.abs(d) <= PLAY) break; a.th = b.th - b.a - Math.sign(d) * PLAY; a.go = null; a.om = 0 } }
const turn = (r, by, v, wait = 0) => { r.go = { to: r.th + by, v, wait }; r.om = 0 }
const clack = (s = 1) => rings.forEach((r, k) => { if (k) turn(r, s * .1 * r.a / TWIST, 3.2, k * .055) })
let next = 1.6
function step(dt) {
  steps++; let busy = false
  for (const r of rings) { if (ptr.grab?.ring === r) { busy = true; continue }
    if (r.go) { busy = true; if (r.go.wait > 0) r.go.wait -= dt; else { const d = r.go.to - r.th, m = r.go.v * dt; if (Math.abs(d) <= m) { r.th = r.go.to; r.go = null } else r.th += Math.sign(d) * m; drag(r.k) } }
    else if (r.om) { busy = true; r.th += r.om * dt; const c = 5.5 * dt; r.om = Math.abs(r.om) <= c ? 0 : r.om - Math.sign(r.om) * c; drag(r.k) } }
  if (!trip) {
    // left alone, one frame at a time gives way by itself, turns at one speed, and stops
    next -= dt; if (next < 0 && quiet < 12) { const k = 1 + Math.floor(rnd() * (rings.length - 1)), r = rings[k], d = r.th - rings[k - 1].th - r.a, s = Math.abs(d) > .15 ? -Math.sign(d) : rnd() < .5 ? -1 : 1; if (!r.go && !r.om) turn(r, s * (.07 + rnd() * .16), .42); next = 1.1 + rnd() * 2.4 }
    // look straight into it and hold still: from the bottom up the frames line themselves up on you
    if (ptr.on && !ptr.grab && over_(ptr.x, ptr.y) === 'shaft') { ptr.still = Math.hypot(ptr.vx, ptr.vy) < 25 ? ptr.still + dt : 0; if (ptr.still > .8 && ptr.still - dt <= .8) rings.forEach((r, k) => { if (k) turn(r, rings[0].th - r.th, .5, (rings.length - k) * .28) }) } else ptr.still = 0
    for (const t of tips) { if (t.gone) continue
      if (!t.go && ptr.on && !ptr.grab && tipHit(t, ptr.x, ptr.y)) { t.f += .55 * dt; busy = true; if (t.f > (t.z ? .75 : .5)) t.go = true }
      if (t.go) { busy = true; t.fv = Math.min(4, t.fv + 7 * dt); t.f += t.fv * dt; if (t.f > .8) { t.vz += 3400 * dt; t.z -= t.vz * dt; t.x += t.d[0] * 90 * dt; t.y += t.d[1] * 90 * dt } const k = rings.findIndex(r => r.z > -t.z); if (k > 0 && k !== t.at) { t.at = k; turn(rings[k - 1], (k % 2 ? 1 : -1) * .14, 3.4); if (k < 4) knock(k % 2 ? 1 : -1, 5 - k) } if (t.z < -9000) t.gone = true } }
  }
  const D = FLOORS[now].dir
  for (const r of rings) if (r.st) for (const p of r.st.parts) if (p.s !== p.to) { busy = true; const d = p.to - p.s, m = 260 * dt; p.s = Math.abs(d) <= m ? p.to : p.s + Math.sign(d) * m }
  if (ptr.grab?.part && ptr.grab.far < 7 && (ptr.grab.hold += dt) > .42) { snap(ptr.grab.ring, ptr.grab.part); ptr.grab = null }
  for (const y of flies) { busy = true; y.v += (y.deep ? 3600 : 4200) * dt; y.d += y.v * dt; y.a += y.w * dt } flies = flies.filter(y => y.d < (y.deep ? 16000 : 2600))
  if (sink?.to && !trip) { busy = true; sink.t += dt; if (sink.v !== null) { sink.v += 3000 * dt; sink.y = Math.min(sink.to.y, sink.y + sink.v * dt); const k = sink.y / sink.to.y; sink.a = sink.to.a * k; sink.x = sink.to.x * k; if (k >= 1) { sink.v = null; sink.t = 0; knock(1, sink.to.end ? 10 : 4, 1); clack(1) } lay() } else if (sink.to.end && sink.t > .62) { sink.to = null; go('about', null, { block: true }) } else if (!sink.to.end) sink.to = null }
  for (const s of slabs) { if (s.held) { busy = true; continue } const u = s.x * D[0] + s.y * D[1]; if (u < -.05) { busy = true; s.v += 5200 * dt; const m = Math.min(-u, s.v * dt); s.x += D[0] * m; s.y += D[1] * m; if (m >= -u - 1e-6) { knock(D[0], clamp(s.v / 260, 2, 8), D[1]); s.v = 0; clack(D[0] || D[1]) } } }
  for (const c of cracks) if (c.n < c.p.length - 1) { busy = true; c.w -= dt; if (c.w <= 0) { c.n++; c.w = .035 + .05 * Math.abs(wob(c.n * 2.7, c.seed)) } }
  if (jolt.t < .1) { jolt.t += dt; busy = true }
  if (trip || ptr.grab) quiet = 0; quiet += dt; awake = busy || quiet < 12
}

// ---- breaking
function snap(r, p) { // a part of a frame comes off, and falls whichever way this floor falls
  const f = onRing(r), c = Math.cos(p.r), s = Math.sin(p.r), h = (x, y) => f(p.m[0] + p.x + p.u[0] * p.s + x * c - y * s, p.m[1] + p.y + p.u[1] * p.s + x * s + y * c), at = h(0, 0), bake = q => { const o = []; for (let i = 0; i < q.length; i += 2) { const t = h(q[i], q[i + 1]); o.push(t[0] - at[0], t[1] - at[1]) } return o }
  const L = [[bake(p.A.o), INK], [bake(p.A.i), p.a], ...(p.B ? [[bake(p.B.o), INK], [bake(p.B.i), p.b]] : [])]; p.gone = true; away(L, at, rnd() < .5 ? -1 : 1); knock(1, 6); clack(rnd() < .5 ? -1 : 1) }
function away(L, at, w) { const deep = now === 'home', D = FLOORS[now].dir, y = { deep, d: 0, v: 0, a: 0, w: w * .5 }; y.draw = () => { const z = deep ? F / (F + y.d) : 1, c = Math.cos(y.a), s = Math.sin(y.a), p = deep ? eye(at[0], at[1], F + y.d) : [at[0] + D[0] * y.d, at[1] + D[1] * y.d]; for (const [q, k] of L) fill(q, k, (u, v) => [p[0] + (u * c - v * s) * z, p[1] + (u * s + v * c) * z]) }; flies.push(y) }
function chip() { // the gold block: once and it cracks, twice or held and it is out
  if (sink.to) return
  if (!block.hurt) { block.hurt = 1; sink.to = { y: 5, x: 0, a: .004 }; sink.v = 0; knock(1, 4); wake(); return }
  block.gone = true; const P = block.P.map(p => [p[0] - block.m[0], p[1] - block.m[1]]); for (const [i, Q] of split(P, [2, 0], [.86, -.5]).entries()) { const m = middle(Q), q = shape(Q.map(p => [p[0] - m[0], p[1] - m[1]]), 10, 80 + i, 2); away([[q.o, INK], [q.i, GOLD]], [block.m[0] + m[0], block.m[1] + m[1]], i ? 2 : -2) }
  sink.to = { y: H * (low ? .062 : .068), x: W * .012, a: low ? .05 : .075, end: true }; sink.v = 0; knock(1, 7); wake() }
const partAt = (r, x, y) => { if (!r?.st) return null; const s = depth(r) / F, px = V.x + (x - V.x) * s - C.x, py = V.y + (y - V.y) * s - C.y, c = Math.cos(-r.th), i = Math.sin(-r.th), u = px * c - py * i, v = px * i + py * c; return r.st.parts.find(p => !p.gone && inside(p.Q, u - p.x - p.u[0] * p.s, v - p.y - p.u[1] * p.s)) }

// ---- what is under the hand
const lift = t => { const c = Math.cos(t.f), s = Math.sin(t.f), [kx, ky] = t.ax, cr = Math.cos(t.r), sr = Math.sin(t.r); return (x, y, w = 0) => { const u = x * cr - y * sr, v = x * sr + y * cr, dot = (kx * u + ky * v) * (1 - c); return eye(t.m[0] + t.x + u * c + ky * w * s + kx * dot, t.m[1] + t.y + v * c - kx * w * s + ky * dot, F - cam - (t.z + w * c + (kx * v - ky * u) * s)) } }
const tipHit = (t, x, y) => inside(t.P.map(p => lift(t)(p[0], p[1])), x, y)
const slabAt = (x, y) => { if (floor.moves && onFloor(x, y)) return; for (let i = slabs.length - 1; i >= 0; i--) { const s = slabs[i]; if (inside(s.P, x - s.m[0] - s.x, y - s.m[1] - s.y)) return s } }
const lying = (x, y) => { const c = Math.cos(sink.a), i = Math.sin(sink.a), u = x - sink.c[0], v = y - sink.c[1]; return [sink.c[0] + sink.x + u * c - v * i, sink.c[1] + sink.y + u * i + v * c] }
function lay() { const e = el('home'); e.style.transformOrigin = sink ? `${sink.c[0]}px ${sink.c[1]}px` : ''; e.style.transform = sink && (sink.y || sink.a) ? `translate(${sink.x.toFixed(1)}px,${sink.y.toFixed(1)}px) rotate(${sink.a.toFixed(4)}rad)` : '' }
const onFloor = (x, y) => sink ? inside(floor.P.map(p => lying(...p)), x, y) : inside(floor.P, x, y + (floor.moves ? section().scrollTop : 0))
const onBlock = (x, y) => !trip && now === 'home' && block && !block.gone && inside(block.P.map(([u, v]) => [block.m[0] + (u - block.m[0]) * 1.25, block.m[1] + (v - block.m[1]) * 1.25]), x, y)
const onStone = (x, y) => now === 'home' && stones.some(s => s.parts.some(p => !p.gone && inside(p.Q, x - p.x, y - p.y)))
function over_(x, y) { return trip ? '' : onFloor(x, y) ? 'floor' : onStone(x, y) || onBlock(x, y) ? 'stone' : 'shaft' }
function ringAt(x, y) { for (let k = rings.length - 1; k > 0; k--) { const r = rings[k], d = depth(r); if (d < 30) continue; const s = d / F, px = V.x + (x - V.x) * s - C.x, py = V.y + (y - V.y) * s - C.y, c = Math.cos(-r.th), i = Math.sin(-r.th); if (inside(r.P, px * c - py * i, px * i + py * c)) return r } return rings[1] }
const hub = r => eye(C.x, C.y, depth(r))

// ---- painting
function draw() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); const j = jolt.t < .1 ? Math.exp(-jolt.t / .028) : 0, jx = jolt.x * j, jy = jolt.y * j; const mv = j ? `translate(${jx.toFixed(1)}px,${jy.toFixed(1)}px)` : ''; if (main.style.transform !== mv) main.style.transform = mv
  let bg = back, first = 0; rings.forEach((r, k) => { if (depth(r) < 46) { bg = r.c; first = k + 1 } }); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.translate(jx, jy)
  for (let k = first; k < rings.length; k++) { const r = rings[k], f = onRing(r); if (F / depth(r) * R < 2) continue
    if (r.st) set(r.st, f); else { if (k) fill(r.o, INK, f); if (k || bg !== INK) fill(r.i, r.c, f) }
    if (k === rings.length - 1 && now !== 'home') { const m = hub(r), z = F / depth(r); g.save(); g.translate(...m); g.rotate(r.th); g.fillStyle = INK; g.font = `500 ${(R * .34 * z).toFixed(1)}px Inter, Arial, sans-serif`; g.textAlign = 'center'; g.fillText('Francisco', 0, -R * .03 * z); g.fillText('Ramirez', 0, R * .28 * z); g.restore() } }
  for (const t of tips) if (!t.gone && (t.z < -1 || t.go)) tip(t)
  if (F - cam > 46 && now === 'home') { const f = (x, y) => eye(x, y, F - cam); for (const q of stones) set(q, f); if (block && !block.gone) { const b = (x, y) => f(block.m[0] + x, block.m[1] + y); fill(block.o, INK, b); fill(block.i, GOLD, b); if (block.hurt) { g.strokeStyle = INK; g.lineWidth = 5 * F / (F - cam); g.lineJoin = 'miter'; g.beginPath(); const P = block.P, h = block.m; [[mix(P[0][0], P[1][0], .38), P[0][1]], [h[0] - 5, h[1] - 6], [h[0] + 7, h[1] + 4], [mix(P[2][0], P[3][0], .3), P[2][1]]].forEach((p, i) => { const q = f(...p); i ? g.lineTo(...q) : g.moveTo(...q) }); g.stroke() } } }
  for (const y of flies) y.draw()
  const loose = () => { for (const s of slabs) { const f = (x, y) => [x + s.m[0] + s.x, y + s.m[1] + s.y]; set(s.st, f) } }
  if (!bare && floor.moves) loose()
  if (!bare) { const up = floor.moves ? section().scrollTop : 0, f = sink ? lying : (x, y) => [x, y - up]; fill(floor.o, INK, f); fill(floor.i, floor.c, f)
    for (const c of cracks) if (c.n) { const y0 = c.h - up; g.fillStyle = INK; g.beginPath(); const a = [], b = []; for (let i = 0; i <= c.n; i++) { const p = c.p[i], q = c.p[Math.min(c.p.length - 1, i + 1)], o = c.p[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, w = 4.6 * (1 - .75 * i / c.p.length) * (1 + .3 * wob(i, c.seed)); a.push([p[0] - (q[1] - o[1]) / l * w, p[1] + (q[0] - o[0]) / l * w + y0]); b.push([p[0] + (q[1] - o[1]) / l * w, p[1] - (q[0] - o[0]) / l * w + y0]) } [...a, ...b.reverse()].forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill() } }
  for (const t of tips) if (!t.gone && !(t.z < -1 || t.go)) tip(t)
  if (!bare && !floor.moves) loose()
}
function tip(t) { const f = lift(t); if (F - cam - t.z < 40) return; fill(t.o, INK, (x, y) => f(x, y, -22)); const a = t.P.map(p => f(...p)), b = t.P.map(p => f(p[0], p[1], -22)); g.fillStyle = INK; for (let i = 0; i < a.length; i++) { const n = (i + 1) % a.length; g.beginPath(); g.moveTo(...a[i]); g.lineTo(...a[n]); g.lineTo(...b[n]); g.lineTo(...b[i]); g.closePath(); g.fill() } fill(t.o, INK, f); if (Math.cos(t.f) > 0) fill(t.i, t.c, f) }

// ---- a floor in pieces, with the words still on it
let box = null
function split(P, a, n) { const A = [], B = [], side = p => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]; P.forEach((p, i) => { const q = P[(i + 1) % P.length], s = side(p), t = side(q); (s >= 0 ? A : B).push(p); if (s >= 0 !== t >= 0) { const k = s / (s - t), m = [mix(p[0], q[0], k), mix(p[1], q[1], k)]; A.push(m); B.push(m) } }); return [A, B] }
const area = P => Math.abs(P.reduce((t, p, i) => { const q = P[(i + 1) % P.length]; return t + p[0] * q[1] - q[0] * p[1] }, 0)) / 2
function shatter(id, at, count, gap) {
  const s = el(id), up = s.scrollTop, clone = s.cloneNode(true); clone.removeAttribute('id'); clone.setAttribute('aria-hidden', 'true'); clone.classList.add('here'); clone.dataset.of = id; clone.querySelectorAll('[id]').forEach(e => e.removeAttribute('id')); clone.inert = true
  const poly = (P, dy = 0) => 'polygon(' + P.map(p => `${p[0].toFixed(1)}px ${(p[1] + dy).toFixed(1)}px`).join(',') + ')', E = []; for (let i = 0; i < floor.i.length; i += 2) E.push(sink ? lying(floor.i[i], floor.i[i + 1]) : [floor.i[i], clamp(floor.i[i + 1] - (floor.moves ? up : 0), -80, H + 80)])
  let parts = [[[-30, -30], [W + 30, -30], [W + 30, H + 30], [-30, H + 30]]]
  for (let i = 0; parts.length < count && i < 14; i++) { parts.sort((a, b) => area(b) - area(a)); const P = parts.shift(), m = i ? middle(P) : at, a = i ? Math.atan2(m[1] - at[1], m[0] - at[0]) + (rnd() - .5) * 1.1 : .5 + rnd() * .5; parts.push(...split(P, [m[0] + (rnd() - .5) * 60, m[1] + (rnd() - .5) * 60], [-Math.sin(a), Math.cos(a)]).filter(q => q.length > 2)) }
  box.textContent = ''; box.style.perspective = F + 'px'; box.style.perspectiveOrigin = `${V.x}px ${V.y}px`; const out = []
  for (const P of parts) { let hit = 0; const m = middle(P); for (const p of [m, ...P.map(p => [mix(p[0], m[0], .25), mix(p[1], m[1], .25)])]) if (inside(E, ...p)) hit++; if (!hit) continue
    const inset = P.map(p => { const l = Math.hypot(p[0] - m[0], p[1] - m[1]) || 1; return [p[0] - (p[0] - m[0]) / l * gap, p[1] - (p[1] - m[1]) / l * gap] })
    const d = document.createElement('div'), u = document.createElement('div'), f = document.createElement('div'), a = document.createElement('div'), b = document.createElement('div'); u.className = 'under'; f.className = 'face'; a.className = b.className = 'floor'
    u.style.clipPath = poly(P); u.style.transform = 'translateZ(-20px)'; a.style.cssText = `background:${INK};clip-path:${poly(E)}`; f.style.clipPath = poly(inset); b.style.cssText = `background:${floor.c};clip-path:${poly(E)}`; u.append(a); const c = clone.cloneNode(true); f.append(b, c); d.append(u, f); d.style.transformOrigin = `${m[0]}px ${m[1]}px`; box.append(d); if (up) c.scrollTop = up; out.push({ d, m, P }) }
  return out
}

// ---- the fall
function go(id, link, how = {}) {
  if (!FLOORS[id]) return; if (sink?.to?.end && !how.block) sink.to = null; if (trip) { if (trip.seat || how.skip) { queue = id === trip.to ? null : id } else trip.to = id; return }
  if (id === now) { section().scrollTo({ top: 0 }); return }
  if (!how.pop) history.pushState(null, '', '#' + id)
  if (calm.matches) { settle(id); return }
  const r = link?.getBoundingClientRect?.(), at = r && r.width ? [clamp(r.left + r.width / 2, 20, W - 20), clamp(r.top + r.height / 2, 20, H - 60)] : [W * (low ? .5 : FLOORS[now].side > 0 ? .3 : .7), H * .6]
  measure(); solids = []; const near = [...floor.lip].map(p => [p[0], p[1] - (floor.moves ? section().scrollTop : 0)]).sort((a, b) => Math.hypot(a[0] - at[0], a[1] - at[1]) - Math.hypot(b[0] - at[0], b[1] - at[1])); for (const [i, p] of near.slice(0, 2).entries()) { const c = crack(at, p, 7 + i); if (c) c.w = 0 }
  sink && (sink.to = null); trip = { from: now, to: id, at, t: how.block ? .12 : 0, down: IDS.indexOf(id) > IDS.indexOf(now), parts: null, seat: null, quick: seen ? .86 : 1 }; seen = true; over = 0; ptr.grab = null; html.style.cursor = ''; wake()
}
let seen = false
function travel(dt) {
  const T = trip; T.t += dt / T.quick; const t = T.t
  if (!T.seat) {
    if (t > .2 && !T.parts) { T.parts = shatter(now, T.at, low ? 5 : 6, 5); bare = true; section().classList.remove('here'); knock(1, 7); const far = p => Math.hypot(p.m[0] - V.x, p.m[1] - V.y); T.parts.sort((a, b) => far(a) - far(b)).forEach((p, i) => { const l = far(p) || 1, d = [(V.x - p.m[0]) / l, (V.y - p.m[1]) / l]; Object.assign(p, { wait: i * .075, node: p.d, dx: d[0], dy: d[1], ax: [-d[1], d[0]], f: 0, fv: 0, z: 0, vz: 0, s: 0, r: 0, rv: (i % 2 ? 1 : -1) * (.25 + .3 * rnd()) }) }); clack(1) }
    if (T.parts) for (const p of T.parts) { if ((p.wait -= dt) > 0) continue; p.fv = Math.min(2.6, p.fv + 8.5 * dt); p.f += p.fv * dt; if (p.f > .16) { p.vz += 9200 * dt; p.z -= p.vz * dt; p.s += p.vz * .05 * dt; p.r += p.rv * dt } }
    const c = t - .42; if (c > 0) { const a = now === 'home' || !T.down ? 1 : -1, deep = rings[2].z + F - 60; cam = a > 0 ? Math.min(deep, deep * (c / .46) ** 2) : -9000 * (c / .46) ** 2 }
    if (t > .9) arrive()
  } else {
    const S = T.seat; S.t += dt / T.quick; cam = S.from * Math.max(0, 1 - S.t / .3); if (!cam && !S.hit) { S.hit = true; clack(-1) }
    let left = 0; for (const p of S.parts) { const u = (S.t - p.wait) / .27; if (u >= 1) { if (!p.done) { p.done = true; p.d.style.transform = 'none'; knock(S.dir[0], 8, S.dir[1]) } } else { left++; const k = u <= 0 ? 1 : 1 - u * u; p.d.style.transform = `translate3d(${(-S.dir[0] * S.far * k).toFixed(1)}px,${(-S.dir[1] * S.far * k).toFixed(1)}px,0)` } }
    if (!left && !cam) end()
  }
}
function arrive() {
  const T = trip; const to = T.to; build(to); bare = true; show(to, false); const dir = FLOORS[to].dir, d = low ? [0, to === 'home' ? 1 : -1] : dir
  const parts = shatter(to, [W * (low ? .5 : FLOORS[to].side > 0 ? .28 : .72), H * .55], low ? 3 : 4, 0), far = Math.max(W, H) * 1.05; parts.sort((a, b) => (b.m[0] - a.m[0]) * d[0] + (b.m[1] - a.m[1]) * d[1]).forEach((p, i) => { p.wait = i * .085; p.d.style.transform = `translate3d(${-d[0] * far}px,${-d[1] * far}px,0)` })
  T.seat = { t: 0, dir: d, far, parts, from: to === 'home' ? 0 : T.down ? rings[2].z + F - 60 : -2600 }; cam = T.seat.from
}
function end() { const T = trip; trip = null; bare = false; box.textContent = ''; section().classList.add('here'); section().focus({ preventScroll: true }); quiet = 0; next = 2.2; measure(); if (queue) { const q = queue; queue = null; go(q) } }
function show(id, on = true) { if (id !== 'home') el('home').style.transform = ''; for (const i of IDS) { el(i).classList.toggle('here', on && i === id); el(i).inert = i !== id } if (!trip || trip.to === id) el(id).scrollTop = 0; html.dataset.now = id; document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); $('meta[name=theme-color]').content = FLOORS[id].c }
function settle(id) { trip = null; queue = null; bare = false; box.textContent = ''; build(id); show(id); section().focus({ preventScroll: true }); measure(); wake(); draw() }

// ---- the loop. It stops when nothing moves
function frame(t) { raf = 0; const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; const a = performance.now()
  ptr.vx *= Math.max(0, 1 - dt * 14); ptr.vy *= Math.max(0, 1 - dt * 14)
  if (trip) { travel(dt); if (trip?.parts && !trip.seat) for (const p of trip.parts) place(p) }
  acc = Math.min(acc + dt, STEP * 8); while (acc >= STEP) { step(STEP); acc -= STEP } draw(); ms += (performance.now() - a - ms) * .06
  if (!isFinite(cam) || rings.some(r => !isFinite(r.th)) || slabs.some(s => !isFinite(s.x + s.y)) || tips.some(s => !isFinite(s.f + s.z))) bad++
  if (awake && !document.hidden) raf = requestAnimationFrame(frame) }
function place(p) { const f = Math.max(0, p.f), n = p.node; if (!n) return; n.style.transform = `translate3d(${(p.s * p.dx).toFixed(1)}px,${(p.s * p.dy).toFixed(1)}px,${p.z.toFixed(1)}px) rotate3d(${p.ax[0].toFixed(3)},${p.ax[1].toFixed(3)},0,${f.toFixed(4)}rad) rotateZ(${p.r.toFixed(4)}rad)`; if (p.z < -14000) n.style.visibility = 'hidden' }
function wake() { quiet = 0; awake = true; if (calm.matches) { draw(); return } if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame) } }
function size() { W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr; const id = trip ? trip.to : now; trip = null; bare = false; box.textContent = ''; build(id); show(id); measure(); draw(); wake() }

// ---- hands
const free = e => !e.target.closest?.('a,button,.words')
const angle = (r, x, y) => { const h = hub(r); return Math.atan2(y - h[1], x - h[0]) }
function take(x, y) { if (trip) return false; const s = slabAt(x, y); if (s) { s.held = true; s.v = 0; ptr.grab = { slab: s, x: x - s.x, y: y - s.y }; return true } if (tips.some(t => !t.gone && tipHit(t, x, y)) || over_(x, y) !== 'shaft') return false; const r = ringAt(x, y); r.go = null; r.om = 0; ptr.grab = { ring: r, a: angle(r, x, y), x, y, far: 0, hold: 0, part: partAt(r, x, y) }; return true }
function move(x, y, t) { const dt = Math.max(.004, (t - (ptr.t || t - 16)) / 1000), vx = (x - ptr.x) / dt, vy = (y - ptr.y) / dt; ptr.t = t; if (ptr.on) { ptr.vx = mix(ptr.vx, vx, .5); ptr.vy = mix(ptr.vy, vy, .5) } const px = ptr.x, py = ptr.y; ptr.x = x; ptr.y = y; ptr.on = true; const G = ptr.grab
  if (G?.ring) { const a = angle(G.ring, x, y); let d = a - G.a; d -= Math.round(d / TAU) * TAU; G.a = a; G.far += Math.hypot(x - px, y - py); d = clamp(d, -.5, .5); G.ring.th += d; G.v = mix(G.v || 0, d / dt, .4); drag(G.ring.k) }
  else if (G?.slab) { const s = G.slab, side = FLOORS[now].side; s.x = x - G.x; s.y = y - G.y; if (!low) { const e = s.P.map(p => p[0] + s.m[0]), lim = W * (side > 0 ? .58 : .42); s.x = side > 0 ? Math.max(s.x, lim - Math.min(...e)) : Math.min(s.x, lim - Math.max(...e)) } }
  else if (!trip && Math.hypot(ptr.vx, ptr.vy) > 1500 && over_(x, y) === 'shaft') { const r = ringAt(x, y), h = hub(r), l = Math.hypot(x - h[0], y - h[1]) + 60, w = ((x - h[0]) * ptr.vy - (y - h[1]) * ptr.vx) / (l * l); r.go = null; r.om = clamp(w * .35, -2.4, 2.4) }
  wake() }
function drop() { const G = ptr.grab; ptr.grab = null; if (G?.ring) { G.ring.om = clamp(G.v || 0, -4, 4); if (G.far < 7) { const p = G.part; if (p) { p.to = p.to ? 0 : (rnd() < .5 ? -1 : 1) * 16; knock(1, 3) } else clack(1) } } if (G?.slab) { G.slab.held = false; const D = FLOORS[now].dir, u = G.slab.x * D[0] + G.slab.y * D[1]; if (u > 0) { G.slab.x -= D[0] * u; G.slab.y -= D[1] * u } } html.style.cursor = ''; wake() }
function press(x, y) { if (onBlock(x, y)) { ptr.chip = true; chip(); return } const t = tips.find(t => !t.gone && !t.go && tipHit(t, x, y)); if (t) { t.go = true; t.f = Math.max(t.f, .2); knock(1, 5); return } if (over_(x, y) === 'floor') hurt(x, y) }

function start() {
  html.classList.add('on'); box = document.createElement('div'); box.id = 'break'; for (const i of IDS) if (FLOORS[i].side < 0) el(i).classList.add('right'); document.body.append(box); W = innerWidth; H = innerHeight
  const id = location.hash.slice(1); now = FLOORS[id] ? id : 'home'; size(); document.fonts?.ready.then(() => { measure(); draw() })
  addEventListener('resize', size); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() }); calm.addEventListener('change', size)
  addEventListener('popstate', () => { const i = location.hash.slice(1) || 'home'; if (FLOORS[i]) go(i, null, { pop: true }) })
  document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(a.getAttribute('href').slice(1), a) })
  addEventListener('keydown', e => { if (e.key === 'Escape' && trip) settle(trip.to) })
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; ptr.type = 'mouse'; move(e.clientX, e.clientY, e.timeStamp); if (!ptr.grab) html.style.cursor = !trip && free(e) && (slabAt(e.clientX, e.clientY) || onBlock(e.clientX, e.clientY) || over_(e.clientX, e.clientY) === 'shaft') ? 'grab' : '' })
  document.documentElement.addEventListener('pointerleave', () => { ptr.on = false })
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || e.button || trip || calm.matches || !free(e)) return; ptr.x = e.clientX; ptr.y = e.clientY; if (take(e.clientX, e.clientY)) { html.style.cursor = 'grabbing'; e.preventDefault() } else press(e.clientX, e.clientY); wake() })
  addEventListener('pointerup', e => { if (e.pointerType !== 'touch') drop() })
  // touch: a slab is taken at once, a frame only by a sideways or a resting finger, so that a swipe up still scrolls
  let tc = null
  addEventListener('touchstart', e => { const t = e.touches[0]; tc = null; if (e.touches.length > 1 || trip || calm.matches || !free(e)) return; tc = { x: t.clientX, y: t.clientY, at: e.timeStamp, held: false }; ptr.x = tc.x; ptr.y = tc.y; ptr.t = e.timeStamp; if (slabAt(tc.x, tc.y)) { tc.held = take(tc.x, tc.y); e.preventDefault() } }, { passive: false })
  addEventListener('touchmove', e => { const t = e.touches[0]; if (!tc) return pull(e, t); const dx = t.clientX - tc.x, dy = t.clientY - tc.y; if (!tc.held && Math.hypot(dx, dy) > 7) { if ((Math.abs(dx) > Math.abs(dy) || e.timeStamp - tc.at > 220 || now === 'home') && take(tc.x, tc.y)) tc.held = true; else { tc = null; return pull(e, t) } } if (tc.held) { e.preventDefault(); move(t.clientX, t.clientY, e.timeStamp) } }, { passive: false })
  addEventListener('touchend', () => { if (tc?.held) drop(); else if (tc) { if (over_(tc.x, tc.y) === 'shaft' && !tips.some(t => !t.gone && tipHit(t, tc.x, tc.y))) clack(1); else press(tc.x, tc.y); wake() } tc = null; ptr.on = false; ly = null })
  // reading on past the end of a floor cracks it, and then it goes
  let ly = null; const pull = (e, t) => { if (ly !== null) lean(ly - t.clientY); ly = t.clientY }
  const lean = d => { if (trip || !d) return; const s = section(), i = IDS.indexOf(now), end = s.scrollTop + s.clientHeight >= s.scrollHeight - 2, top = s.scrollTop <= 0; if (d > 0 && end && i < 5 || d < 0 && top && i > 0) { const was = Math.floor(Math.abs(over) / 170); over = Math.sign(over) === Math.sign(d) ? over + d : d; if (Math.floor(Math.abs(over) / 170) > was) hurt(W * (low ? .2 + .6 * rnd() : FLOORS[now].side > 0 ? .1 + .3 * rnd() : .6 + .3 * rnd()), d > 0 ? H * (.86 + .06 * rnd()) : H * .05); if (Math.abs(over) > 620) { over = 0; go(IDS[i + Math.sign(d)]) } } else over = 0 }
  addEventListener('wheel', e => { if (calm.matches || e.ctrlKey) return; lean(clamp(e.deltaMode ? e.deltaY * 30 : e.deltaY, -160, 160)) }, { passive: true })
  let ls = 0; for (const i of IDS) el(i).addEventListener('scroll', () => { const s = el(i).scrollTop, d = s - ls; ls = s; if (trip || i !== now || calm.matches) { if (calm.matches) draw(); return } const r = rings[1]; if (r && Math.abs(d) < 400) { r.go = null; r.th += d * .0011 * Math.sign(r.a); drag(1) } wake() }, { passive: true })
}
start()
window.study = { go, state: () => ({ bad, awake, quiet: +quiet.toFixed(1), ms: +ms.toFixed(2), now, trip: !!trip, cam: Math.round(cam), rings: rings.map(r => +r.th.toFixed(2)), tips: tips.filter(t => !t.gone).length, cracks: cracks.length }) }
