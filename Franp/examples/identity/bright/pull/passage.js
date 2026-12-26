// The close pass. Pressing a link puts a hard pull on one of the world's masses. It leans, comes loose, swings in towards the viewer (nearer is larger),
// passes so close that it covers everything, and falls away into its place in the next section. The ground it lay on is hauled along behind it.
//
// Simulated: the mass has a place, a nearness, an angle and a stretch, each with its own speed. Two pulls act on it, one after the other: first the link's, then the one
// of its resting place. It carries its speed through the change, and its spin bends its path. The ground is a sheet hung on four points, each hauled by the one before it;
// its far edge stays fixed until the mass has passed. Scripted: only when the second pull takes over (when the screen is covered, corner by corner), and how strong the pulls are.
const D = 900                                       // pixels of travel that count as one unit of nearness
const TRAIL = 4, INK = '#101415', SKY = '#329bc3', GOLD = '#f8b51e', RUST = '#bc411f', WHITE = '#e4e6de', TAU = Math.PI * 2
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const mix = (a, b, t) => a + (b - a) * t
const near = (a, to) => { let d = (to - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d }   // the same angle, the short way round

export function createPassage({ canvas, world, input, tell }) {
  const over = document.createElement('canvas'), ctx = over.getContext('2d')
  over.setAttribute('aria-hidden', 'true')
  over.style.cssText = 'position:fixed;left:0;top:0;z-index:1000;pointer-events:none;display:none'
  document.body.appendChild(over)

  let seen = false; try { seen = !!sessionStorage.getItem('pull-seen') } catch { /* private window */ }
  let run = null, ms = 0
  let W = 0, H = 0, dpr = 1

  /* ---------- the mass ---------- */
  /** A body as the world lends it. `r`: how far its edge is in each direction, as it lies there, pressed against the words. `free`: the same with nothing pressing on it. */
  function dress(b) {
    if (!b || ![b.x, b.y].every(Number.isFinite)) return null
    const r = b.r ?? b.pts.map(([x, y]) => Math.hypot(x, y)), n = r.length, least = Math.min(W, H) * .16
    const free = Float64Array.from(b.free ?? r, v => Number.isFinite(v) ? Math.max(v, least) : least)      // however crushed it lies, in the air it is a body again
    let size = 0; for (let i = 0; i < n; i++) size += free[i] / n
    return { ...b, r, free, now: Float64Array.from(r), size: Math.max(40, size), angle: b.angle || 0, fill: b.fill ?? RUST, ground: b.ground ?? GOLD }
  }
  /** The edge as it is now: its dents spring out as it lifts off, and are pressed back in as it comes down. */
  function form(r) { const { now, r: flat, free } = r.body, f = clamp(r.m.f, 0, 1.15); for (let i = 0; i < now.length; i++) now[i] = mix(flat[i], free[i], f); return now }
  /** The colour of the hauled ground: the old picture's, unless that would vanish against the mass or the new picture. */
  const cloth = (body, to) => [body.ground, RUST, SKY, WHITE, GOLD].find(c => c !== body.fill && c !== to?.ground)
  /** My own mass, for when the world has none to lend: it comes from beyond one side and leaves by the other. */
  function own(x) {
    const R = Math.min(520, Math.max(W, H) * .42), side = x < W / 2 ? 1 : -1, n = 96
    const r = Float64Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return R * (1 + .07 * Math.sin(a * 2 + 1) + .05 * Math.sin(a * 3 + 4) + .02 * Math.sin(a * 7)) })
    const paint = c => { c.beginPath(); r.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](Math.cos(i / n * TAU) * q, Math.sin(i / n * TAU) * q)); c.closePath(); c.fillStyle = RUST; c.fill(); c.lineWidth = 12; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke() }
    const at = s => dress({ x: W / 2 + s * (W / 2 + R * 1.25), y: H * .55, angle: s * .4, r, paint, fill: RUST, ground: SKY })
    return { from: at(side), to: at(-side) }
  }
  const safe = f => { try { return f() } catch (e) { console.error(e); return null } }
  const rest = id => dress(safe(() => world?.slot?.(id)))

  /* ---------- one passage ---------- */
  function start({ id, from, link, x, y, jump }) {
    if (run) return again({ id, link, x, y, jump })
    size()
    const lent = dress(safe(() => world?.lend?.(id))), mine = lent ? null : own(x), body = lent ?? mine.from
    const m = { x: body.x, y: body.y, z: 1, vx: body.vx || 0, vy: body.vy || 0, vz: 0, a: body.angle, w: body.spin || 0, e: 0, ve: 0, dir: 0, f: 0, vf: 0, ux: 0, uy: 0 }
    run = {
      id, from, jump, link, lx: x, ly: y, body, lent: !!lent, mine, m, phase: 'pull', time: 0, since: 0, t: 0, pace: seen ? 1.12 : .86, turn: 1,
      home: { x: body.x, y: body.y, a: body.angle }, ground: cloth(body, lent ? rest(id) : null), tug: { x: 0, y: 0, vx: 0, vy: 0 },
      trail: Array.from({ length: TRAIL }, () => ({ x: m.x, y: m.y, s: 1, a: m.a, vx: 0, vy: 0, vs: 0, va: 0 }))
    }
    // it swings: which way round is whichever keeps the turn inside the screen
    run.turn = Math.sign((W / 2 - m.x) * (y - m.y) - (H / 2 - m.y) * (x - m.x)) || 1
    seen = true; try { sessionStorage.setItem('pull-seen', '1') } catch { /* private window */ }
    over.style.display = 'block'
    tell('go', { from, to: id, x, y }); publish()
  }
  /** Another link on the way: the last one asked for wins. */
  function again({ id, link, x, y, jump }) {
    const r = run
    if (r.phase === 'leave' && id === r.jumped) return
    if (r.phase !== 'leave' && !r.jumped && id === r.from) return release()
    loosen(); r.link = link; r.lx = x; r.ly = y; r.jump = jump
    if (r.phase === 'leave') r.home = { x: r.m.x, y: r.m.y, a: r.m.a }
    r.id = id; r.phase = 'pull'; r.since = 0; r.from = r.jumped ?? r.from; r.pace = 1.2
    tell('go', { from: r.from, to: id, x, y }); publish()
  }
  /** Where the mass has to be, and how near, for its outline to hide every corner of the screen. */
  function goal(r) {
    const x = W / 2 + clamp(r.lx - W / 2, -W, W) * .22, y = H / 2 + clamp(r.ly - H / 2, -H, H) * .22
    const far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y))
    return { x, y, z: Math.max(.03, r.body.size / (far * 1.75)) }
  }
  function step(dt) {
    if (!run) return
    const t0 = performance.now()
    advance(run, dt * run.pace)
    if (run) publish()
    ms += (performance.now() - t0 - ms) * .02
  }
  function advance(r, dt) {
    const m = r.m; r.time += dt; r.since += dt
    let ax, ay, az, k, damp
    if (r.phase === 'pull') {                       // the pull takes hold slowly, then has it
      const g = goal(r), hold = clamp(r.since / .34, 0, 1); k = 12 + 150 * hold * hold + 260 * Math.max(0, r.since - .5); damp = 1.05 * Math.sqrt(k)
      // it first sinks back a little, as a weight does before it comes
      const lean = Math.exp(-r.since / .07) * (r.jumped ? 0 : 1)
      ax = k * (g.x - m.x) - damp * m.vx; ay = k * (g.y - m.y) - damp * m.vy; az = k * (g.z - m.z) - damp * m.vz + 9 * lean
    } else {                                        // its place pulls it home; the pull firms up as it comes in, so that it settles
      const to = r.phase === 'back' ? rest(r.from) ?? r.home : (r.lent ? rest(r.id) : r.mine.to) ?? r.home
      if (r.phase === 'leave' && to.pts) Object.assign(r.body, { r: to.r, free: to.free, paint: to.paint ?? r.body.paint })
      const s = r.since; k = 34 + 60 * s + 900 * Math.max(0, s - .28) ** 2 ; k = Math.min(k, 900); damp = 2 * mix(.72, 1, clamp(s / .5, 0, 1)) * Math.sqrt(k)
      ax = k * (to.x - m.x) - damp * m.vx; ay = k * (to.y - m.y) - damp * m.vy
      const kz = k * 1.25; az = kz * (1 - m.z) - 2 * Math.sqrt(kz) * m.vz
      const a = near(m.a, to.angle ?? to.a ?? 0); m.w += (k * .8 * (a - m.a) - 1.9 * Math.sqrt(k * .8) * m.w) * dt
      r.to = to
    }
    const bend = r.phase === 'pull' ? 2.6 * r.turn : 1.5 * r.turn * Math.exp(-r.since * 5)
    ax -= bend * m.vy; ay += bend * m.vx            // a spinning weight doesn't go straight
    if (r.phase === 'pull') m.w += ((r.turn * .0011 * Math.hypot(m.vx, m.vy)) - m.w) * 5 * dt
    m.vx += ax * dt; m.vy += ay * dt; m.vz += az * dt
    m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt; m.a += m.w * dt
    if (m.z < .025) { m.z = .025; m.vz = Math.max(0, m.vz) } else if (m.z > 1.15) { m.z = 1.15; m.vz = Math.min(0, m.vz) }
    // the pull draws it out along the way it goes: a tide, on a spring of its own
    const speed = Math.hypot(m.vx, m.vy), want = clamp(speed / 9000, 0, .16) * (r.phase === 'pull' ? 1 : Math.exp(-r.since * 4))
    m.ve += ((want - m.e) * 420 - m.ve * 34) * dt; m.e += m.ve * dt
    if (speed > 40) m.dir = near(m.dir * 2, Math.atan2(m.vy, m.vx) * 2) / 2
    const loose = r.phase === 'pull' ? 1 : clamp((1 - m.z) / .22, 0, 1)
    m.vf += ((loose - m.f) * 700 - 2 * (r.phase === 'pull' ? .6 : 1) * 26.5 * m.vf) * dt; m.f += m.vf * dt
    { const g = Math.min(1, speed / 900) * (1 - Math.exp(-dt * 16)); m.ux += (m.vx / (speed || 1) - m.ux) * g; m.uy += (m.vy / (speed || 1) - m.uy) * g }   // the way it is going, kept when it slows
    // the ground: each point hauled by the one before
    let px = m.x, py = m.y, ps = 1 / m.z, pa = m.a
    for (let i = 0; i < TRAIL; i++) {
      const c = r.trail[i], last = i === TRAIL - 1
      if (last && r.phase === 'pull') { px = r.home.x; py = r.home.y; ps = Math.min(ps, 1.2); pa = r.home.a }   // still nailed down where the mass lay
      const f = r.phase === 'pull' ? 260 / (1 + i * .7) : (420 + 4200 * r.since * r.since) / (1 + i * .22), d = 2 * Math.sqrt(f)
      c.vx += (f * (px - c.x) - d * c.vx) * dt; c.vy += (f * (py - c.y) - d * c.vy) * dt; c.vs += (f * (ps - c.s) - d * c.vs) * dt; c.va += (f * (pa - c.a) - d * c.va) * dt
      c.x += c.vx * dt; c.y += c.vy * dt; c.s += c.vs * dt; c.a += c.va * dt
      px = c.x; py = c.y; ps = c.s; pa = c.a
    }
    // the pressed link is pulled back as hard as it pulls
    if (r.link) {
      const u = r.tug, d = Math.hypot(m.x - r.lx, m.y - r.ly) || 1, f = r.phase === 'pull' ? 5200 * Math.exp(-r.since * 2.4) : 0
      u.vx += (f * (m.x - r.lx) / d - 700 * u.x - 34 * u.vx) * dt; u.vy += (f * (m.y - r.ly) / d - 700 * u.y - 34 * u.vy) * dt; u.x += u.vx * dt; u.y += u.vy * dt
    }
    if (r.phase === 'pull') {
      const g = goal(r); r.t = Math.max(r.t < .5 ? r.t : 0, .5 * clamp((1 - m.z) / (1 - g.z), 0, 1))
      if (r.since > .1 && covered(r)) cross(r)
      else if (r.since > .8) r.body.free.forEach((v, i, f) => { if (v < r.body.size) f[i] += (r.body.size - v) * .06 })   // a shape too hollow to cover fills out until it does
    } else if (r.to) {
      const d = Math.hypot(r.to.x - m.x, r.to.y - m.y), late = r.since > 1.6; r.t = .5 + .5 * clamp(1 - Math.abs(1 - m.z), 0, 1)
      const c = r.trail[TRAIL - 1]
      if ((Math.abs(m.z - 1) < .006 && d < 14 && Math.abs(m.e) < .004 && Math.hypot(c.x - m.x, c.y - m.y) < 16) || late) land(r)
    }
  }
  /** The screen is hidden: the page changes underneath, and the mass takes the shape it has over there. */
  function cross(r) {
    loosen(); r.link = null; r.phase = 'leave'; r.since = 0; r.jumped = r.id; r.swapped = false
    r.jump(); if (run !== r) return
    const other = r.lent && rest(r.id)?.fill !== r.body.fill && relay(r)
    tell('impact', { to: r.id, x: r.m.x, y: r.m.y, vx: r.m.vx, vy: r.m.vy })
    const next = r.lent ? rest(r.id) : r.mine.to
    if (next && !other) {
      const k = next.size / r.body.size           // as large on the screen as it was a moment ago
      r.m.z *= k; for (const c of r.trail) c.s /= k
      r.m.z = clamp(r.m.z, .025, 1.15); r.body = next.free.length ? { ...next, fill: r.body.fill } : r.body; r.m.f = 1; r.m.vf = 0
    }
  }
  /** You changed your mind on the way, and the new section has another mass: this one, now covering everything, becomes the ground that the other hauls away. */
  function relay(r) {
    const m = r.m, was = r.body
    safe(() => world.land({ x: m.x, y: m.y, angle: m.a, vx: 0, vy: 0, spin: 0, r: Float64Array.from(form(r)) }))
    const b = dress(safe(() => world.lend(r.id))); if (!b) { r.lent = false; r.mine = own(r.lx); r.body = r.mine.from; return true }
    const to = rest(r.id) ?? b, side = to.x > W / 2 ? -1 : 1, z = .7, k = Math.max(W, H) * 1.5 / b.size
    r.body = b; r.ground = was.fill; r.swapped = true
    for (const c of r.trail) Object.assign(c, { x: W / 2, y: H / 2, s: k, a: m.a, vx: 0, vy: 0, vs: 0, va: 0 })
    Object.assign(m, { x: W / 2 + side * (W / 2 + b.size / z * 1.1), y: mix(H / 2, to.y, .5), z, vx: -side * W * 2.2, vy: 0, vz: 0, a: b.angle, w: 0, e: 0, ve: 0, f: 1, vf: 0, ux: -side, uy: 0 })
    return true
  }
  function land(r) {
    run = null; loosen(r)
    if (r.lent) safe(() => world.land({ x: r.m.x, y: r.m.y, angle: r.m.a, vx: r.m.vx, vy: r.m.vy, spin: r.m.w, r: Float64Array.from(form(r)) }))
    input.from = input.to = input.t = input.mass = null
    over.style.display = 'none'
    tell('arrive', { id: r.jumped ?? r.from, x: r.m.x, y: r.m.y, vx: r.m.vx, vy: r.m.vy })
  }
  /** Let go: before the crossing it falls back where it was and nothing has changed; after it, it hurries home. */
  function release() {
    const r = run; if (!r) return
    if (r.phase === 'pull') { r.phase = r.jumped ? 'leave' : 'back'; r.id = r.jumped ?? r.id; r.since = 0; loosen(); r.link = null }
    r.pace = 1.7
  }
  /** Over at once, for a hidden tab or a new size. */
  function finish() {
    const r = run; if (!r) return
    if (r.phase === 'pull') { r.jumped = r.id; r.jump(); tell('impact', { to: r.id, x: r.m.x, y: r.m.y, vx: 0, vy: 0 }) }
    const to = r.lent ? rest(r.jumped ?? r.from) : null
    if (to) Object.assign(r.m, { x: to.x, y: to.y, a: to.angle })
    r.m.vx = r.m.vy = r.m.w = 0; land(r)
  }
  function loosen(r = run) { if (r?.link) r.link.style.translate = '' }
  function publish() {
    const r = run, m = r.m
    input.from = r.from; input.to = r.phase === 'back' ? r.from : r.id; input.t = r.t
    input.mass = { x: m.x, y: m.y, r: r.body.size / m.z, z: m.z, vx: m.vx, vy: m.vy }
  }

  /* ---------- the outline, for covering and for the ground ---------- */
  const cloud = []
  function place(now, x, y, s, a, e, dir) {
    const n = now.length, k = Math.max(1, Math.round(n / 48)), cd = Math.cos(dir), sd = Math.sin(dir), l = 1 + e, q = 1 / l
    for (let i = 0; i < n; i += k) {
      const t = i / n * TAU + a; let X = Math.cos(t) * now[i] * s, Y = Math.sin(t) * now[i] * s
      if (e) { const p = (X * cd + Y * sd) * l, o = (-X * sd + Y * cd) * q; X = p * cd - o * sd; Y = p * sd + o * cd }
      cloud.push([x + X, y + Y])
    }
  }
  function sheet(r) {                               // what is stretched between the mass and the points that follow it
    cloud.length = 0; const m = r.m, now = form(r)
    place(now, m.x, m.y, .8 / m.z, m.a, m.e, m.dir)
    // it hangs behind: where the sheet is larger than the mass, all that is over lies on the far side, a crescent and never a ring
    const u = Math.hypot(m.ux, m.uy) || 1, back = r.phase === 'pull' ? 0 : 1.4 * clamp(r.since / (r.swapped ? .4 : .12), 0, 1)
    for (const c of r.trail) { const d = back * r.body.size * Math.max(0, c.s - 1 / m.z); place(now, c.x - m.ux / u * d, c.y - m.uy / u * d, .96 * c.s, c.a, 0, 0) }
    cloud.sort((p, q) => p[0] - q[0] || p[1] - q[1])
    const turn = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]), lo = [], hi = []
    for (const p of cloud) { while (lo.length > 1 && turn(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p) }
    for (let i = cloud.length; i--;) { const p = cloud[i]; while (hi.length > 1 && turn(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p) }
    lo.pop(); hi.pop(); return lo.concat(hi)
  }
  /** Whether nothing of the page shows any more: points along the edges of the screen and across it, each under the mass or under the sheet. */
  function covered(r) {
    const m = r.m, now = r.body.now, n = now.length
    if (r.body.size / m.z < Math.max(W, H) * .35) return false
    const s = soften(sheet(r)), cd = Math.cos(m.dir), sd = Math.sin(m.dir), line = 24
    const under = (x, y) => {
      const dx = x - m.x, dy = y - m.y, p = (dx * cd + dy * sd) / (1 + m.e), o = (-dx * sd + dy * cd) * (1 + m.e), X = p * cd - o * sd, Y = p * sd + o * cd
      const t = (((Math.atan2(Y, X) - m.a) / TAU % 1) + 1) % 1 * n, i = Math.floor(t) % n
      return Math.hypot(X, Y) < Math.min(now[i], now[(i + 1) % n]) / m.z - line
    }
    const below = (x, y) => { for (let i = 0; i < s.length; i++) { const a = s[i], b = s[(i + 1) % s.length]; if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false } return true }
    for (let i = 0; i <= 14; i++) for (let j = 0; j <= 10; j++) {
      if (i % 14 && j % 10 && (i % 4 || j % 3)) continue
      const x = i / 14 * W, y = j / 10 * H; if (!under(x, y) && !below(x, y)) return false
    }
    return true
  }

  /* ---------- painting ---------- */
  const inner = []
  /** The sheet's outline with its corners worn round. */
  function soften(s) {
    const out = [], n = s.length
    for (let i = 0; i < n; i++) {
      const o = s[(i + n - 1) % n], p = s[i], q = s[(i + 1) % n], a = Math.hypot(o[0] - p[0], o[1] - p[1]) || 1, b = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      const u = Math.min(.5, 90 / a), v = Math.min(.5, 90 / b), x0 = mix(p[0], o[0], u), y0 = mix(p[1], o[1], u), x1 = mix(p[0], q[0], v), y1 = mix(p[1], q[1], v)
      for (const t of [0, .33, .67, 1]) { const w = 1 - t; out.push([w * w * x0 + 2 * w * t * p[0] + t * t * x1, w * w * y0 + 2 * w * t * p[1] + t * t * y1]) }
      const far = b * (1 - v - Math.min(.5, 90 / b)), k = Math.floor(far / 60)                 // and points along the straight parts, for the line to waver on
      const e = Math.min(.5, 90 / b); for (let j = 1; j < k; j++) { const t = mix(v, 1 - e, j / k); out.push([mix(p[0], q[0], t), mix(p[1], q[1], t)]) }
    }
    return out
  }
  function size() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, 2)
    const w = Math.round(W * dpr), h = Math.round(H * dpr)
    if (over.width !== w || over.height !== h) { over.width = w; over.height = h; over.style.width = W + 'px'; over.style.height = H + 'px' }
  }
  function draw() {
    const r = run; if (!r) return
    const t0 = performance.now(), m = r.m, s = sheet(r)
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, over.width, over.height); ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const c = r.trail[TRAIL - 1], drag = Math.hypot(c.x - m.x, c.y - m.y) + Math.abs(c.s - 1 / m.z) * r.body.size
    if (drag > 3) {                                 // the ground it hauls, with its own edge of oilstick
      const edge = soften(s), thick = clamp(drag / 14, 0, 15), n = edge.length
      let cx = 0, cy = 0; for (const [x, y] of edge) { cx += x / n; cy += y / n }
      ctx.beginPath(); edge.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath()
      ctx.fillStyle = r.ground; ctx.fill()
      for (let i = 0; i < n; i++) {                 // the inner side of the line wavers, as if pressed harder here and there; it belongs to the edge, so it doesn't crawl
        const p = edge[i], q = edge[(i + 1) % n], o = edge[(i + n - 1) % n], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, a = Math.atan2(p[1] - cy, p[0] - cx) - m.a
        const k = thick * (.74 + .2 * Math.sin(a * 5 + 1.3) + .13 * Math.sin(a * 13 + 4) + .06 * Math.sin(a * 29))
        inner[i] = [p[0] - dy / l * k, p[1] + dx / l * k]
      }
      ctx.fillStyle = INK; ctx.beginPath(); edge.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath()
      for (let i = n; i--;) i === n - 1 ? ctx.moveTo(inner[i][0], inner[i][1]) : ctx.lineTo(inner[i][0], inner[i][1])
      ctx.closePath(); ctx.fill('evenodd')
    }
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.dir); ctx.scale(1 + m.e, 1 / (1 + m.e)); ctx.rotate(m.a - m.dir); ctx.scale(1 / m.z, 1 / m.z)
    r.body.paint(ctx, form(r)); ctx.restore()
    if (r.link) r.link.style.translate = `${r.tug.x.toFixed(2)}px ${r.tug.y.toFixed(2)}px`
    ms += (performance.now() - t0 - ms) * .05
  }

  const bad = () => run ? [...Object.values(run.m), ...run.trail.flatMap(c => Object.values(c)), run.tug.x, run.tug.y].filter(v => !Number.isFinite(v)).length : 0

  return {
    bad, get active() { return !!run }, start, step, draw, release, finish,
    state: () => run && { to: run.id, phase: run.phase, t: +run.t.toFixed(3), time: +run.time.toFixed(2), lent: run.lent, x: Math.round(run.m.x), y: Math.round(run.m.y), z: +run.m.z.toFixed(3), e: +run.m.e.toFixed(3), ms: +ms.toFixed(2) }
  }
}
