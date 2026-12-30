// It passes in front of you. Pressing a link looses the body: it stands still while the ground, words and all, tips and slides towards it, then breaks its own grip, comes on faster and faster, and for a moment there is
// only black, edge to edge. Behind it the page has changed. It drags on past, slower and slower against the same dry friction, and stops dead in its place in the next room.
//
// Simulated: the body has a place and a speed, a constant pull and a constant friction; the ground under the words comes loose, slides and turns, and carries the words with it.
// Scripted: the way it takes (from where it stands, over the middle of the screen, to where it will stand) and how long the black lasts.
const mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, near = d => { d %= TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d }

export function createPassage({ canvas, world, input, tell }) {
  const over = document.createElement('canvas'), ctx = over.getContext('2d')
  over.setAttribute('aria-hidden', 'true')
  over.style.cssText = 'position:fixed;left:0;top:0;z-index:1000;pointer-events:none;display:none'
  document.body.appendChild(over)
  let seen = false; try { seen = !!sessionStorage.getItem('pull-seen') } catch { /* private window */ }
  let run = null, ms = 0, W = 0, H = 0, dpr = 1

  function size() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); const w = Math.round(W * dpr), h = Math.round(H * dpr)
    if (over.width !== w || over.height !== h) { over.width = w; over.height = h; over.style.width = W + 'px'; over.style.height = H + 'px' }
  }
  function start({ id, from, jump }) {
    if (!world) return jump()
    if (run) return again({ id, jump })
    size(); const b = world.body
    run = { id, from, jump, jumped: null, phase: 'come', since: 0, time: 0, v: 0, b: { x: b.x, y: b.y, a: b.a, pull: 1, door: false }, pace: seen ? 1.35 : 1, words: grounds(from) }
    seen = true; try { sessionStorage.setItem('pull-seen', '1') } catch { /* private window */ }
    over.style.display = 'block'; world.ride(run.b); tell('go', { from, to: id }); publish()
  }
  const grounds = id => world.words(id).map((w, i) => ({ w, v: 0, turn: (i % 2 ? 1 : -1) * (w.rx < W * .5 ? 1 : -1), wait: .04 + i * .07 }))
  /** The words go with the ground they stand on. */
  function carry(list) { for (const { w } of list) for (const s of w.of) { if (!s.el) continue; const still = !w.x && !w.y && !w.a; s.el.style.transformOrigin = still ? '' : `${w.rx - s.x}px ${w.ry - s.y}px`; s.el.style.transform = still ? '' : `translate(${w.x.toFixed(2)}px, ${w.y.toFixed(2)}px) rotate(${w.a.toFixed(5)}rad)` } }
  function loose(list) { for (const { w } of list) w.x = w.y = w.a = 0; carry(list) }
  function again({ id, jump }) {                      // another link on the way: the last one asked for wins
    const r = run; if (r.phase !== 'come' && r.phase !== 'back' && id === r.jumped) return
    if (!r.jumped && id === r.from) return release()
    if (r.jumped) { loose(r.words); r.from = r.jumped; r.words = grounds(r.from); r.jumped = null; r.v = 0; r.since = 0 }
    r.id = id; r.jump = jump; r.phase = 'come'; r.pace = 1.4; tell('go', { from: r.from, to: id }); publish()
  }
  function step(dt) { if (!run) return; const t0 = performance.now(); advance(run, dt * run.pace); if (run) publish(); ms += (performance.now() - t0 - ms) * .02 }
  function advance(r, dt) {
    const b = r.b, cx = W / 2, cy = H / 2, half = Math.hypot(W, H) / 2; r.time += dt; r.since += dt
    if (r.phase === 'come') {
      b.pull = 1 + 2.4 * Math.min(1, r.since / .3); const dx = cx - b.x, dy = cy - b.y, d = Math.hypot(dx, dy)
      if (r.since > .3) r.v += 8 * Math.max(700, half * 1.5) * dt      // it has let go
      const go = Math.min(d, r.v * dt); if (d > 0) { b.x += dx / d * go; b.y += dy / d * go; b.a += r.v * dt * .00016 }
      for (const q of r.words) if (r.since > q.wait) {                     // and then even this comes loose
        const w = q.w, ex = b.x - w.rx, ey = b.y + input.scroll - w.ry, e = Math.hypot(ex, ey) || 1; q.v = Math.min(700, q.v + 1250 * dt); w.x += ex / e * q.v * dt; w.y += ey / e * q.v * dt; w.a += q.turn * q.v * dt * .0006
      }
      carry(r.words)
      if (Math.hypot(cx - b.x, cy - b.y) < world.reach - half - 3 && r.since > .2) cross(r)
    } else if (r.phase === 'dark') { if (r.since > .15) { r.phase = 'leave'; r.since = 0; r.at = { x: b.x, y: b.y, a: b.a }; r.last = { x: b.x, y: b.y } } }
    else {                                                                 // no pull any more: a constant friction brings it to a full stop, exactly there
      const T = r.phase === 'leave' ? .92 : .5, t = Math.min(1, r.since / T), p = 1 - (1 - t) * (1 - t), to = world.natural(input); b.pull = mix(2.2, 1, t); b.x = mix(r.at.x, to.x, p); b.y = mix(r.at.y, to.y, p); b.a = r.at.a + near(to.a - r.at.a) * p; r.dir = { x: to.x - r.at.x, y: to.y - r.at.y }
      const f = Math.min(1, r.since / (T * .7)), k = r.phase === 'leave' ? (1 - f) * (1 - f) : 1 - f; for (const q of r.words) { q.w.x = q.x0 * k; q.w.y = q.y0 * k; q.w.a = q.a0 * k } carry(r.words)
      if (t >= 1) land(r)
    }
  }
  function cross(r) {                                 // nothing of the page shows: it changes underneath
    loose(r.words); r.phase = 'dark'; r.since = 0; r.jumped = r.id; r.b.door = false; const jump = r.jump; jump(); if (run !== r) return
    tell('impact', { to: r.id }); r.b.door = r.id === 'contact'; const to = world.natural(input), dx = to.x - W / 2, dy = to.y - H / 2, d = Math.hypot(dx, dy) || 1; r.b.x = W / 2; r.b.y = H / 2; r.b.a = to.a - .12 * Math.sign(dx || 1); r.v = 0
    r.words = grounds(r.id); for (const q of r.words) { q.x0 = -dx / d * 54; q.y0 = -dy / d * 54; q.a0 = 0; q.w.x = q.x0; q.w.y = q.y0 } carry(r.words)
  }
  function land(r) {
    run = null; loose(r.words); world.ride(null); input.from = input.to = input.t = null; over.style.display = 'none'; const d = r.dir || { x: 0, y: 1 }
    tell('arrive', { id: r.jumped ?? r.from, vx: d.x, vy: d.y })
  }
  /** Let go: before the black it is dragged back to where it stood; after it, it hurries on. */
  function release() { const r = run; if (!r) return; if (r.phase === 'come') { r.phase = 'back'; r.since = 0; r.b.door = false; r.at = { x: r.b.x, y: r.b.y, a: r.b.a }; for (const q of r.words) { q.x0 = q.w.x; q.y0 = q.w.y; q.a0 = q.w.a } } r.pace = 1.8 }
  /** Over at once, for a hidden tab or a new size. */
  function finish() { const r = run; if (!r) return; if (r.phase === 'come') { loose(r.words); r.jumped = r.id; r.jump(); tell('impact', { to: r.id }); r.words = [] } land(r) }
  function publish() { const r = run; input.from = r.from; input.to = r.phase === 'back' ? r.from : r.id; input.t = r.phase === 'come' || r.phase === 'back' ? 0 : r.phase === 'dark' ? .5 : Math.min(1, .5 + r.since / 1.84) }
  function draw() { if (!run) return; const t0 = performance.now(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, over.width, over.height); world.paintBody(ctx); ms += (performance.now() - t0 - ms) * .05 }
  const bad = () => run ? [run.b.x, run.b.y, run.b.a, run.v, ...run.words.flatMap(q => [q.w.x, q.w.y, q.w.a])].filter(v => !Number.isFinite(v)).length : 0
  return { bad, get active() { return !!run }, start, step, draw, release, finish, state: () => run && { to: run.id, phase: run.phase, time: +run.time.toFixed(2), x: Math.round(run.b.x), y: Math.round(run.b.y), v: Math.round(run.v), ms: +ms.toFixed(2) } }
}
