// The passage: the ball is slung up at the link you pressed and lifts the line across the whole screen.
// Above the line is still the place you were, below it is the new one, so the line is what turns the page.
//
// Simulated here: the line as a string under tension (one height per point, a wave equation), and the ball that drives it
// (wind-up spring, sling, then gravity). The rest of the line lags behind the ball by the time a wave needs to travel out to it.
// Chosen, not simulated: how hard the sling has to pull so that the ball just reaches the top, and where it aims.
// The world paints it, from `input.front`, and takes the line over when it strikes.

const N = 72
const SUB = 4 // the string needs a finer step than the page
const OUT = 40 // the string runs this far past both sides of the screen
const GAP = 16 // clear space between the words and the centre of the line, on top of half its width
const LAW = {
  load: 0.15, // seconds of wind-up
  release: 0.72, // the sling lets go at this part of the height
  gravity: 5.2, // screen heights a second squared
  arrive: 1.35, // speed left at the top, screen heights a second
  lag: 0.13, // seconds a wave needs from the middle to the sides
  first: 1.18, // the first passage of a visit takes this much longer
  pull: 16, // how hard it is hauled back down when you change your mind
  link: { k: 460, damp: 15, press: 90, hit: -330 },
  page: { k: 520, damp: 24, hit: -120 },
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function createPassage({ world }) {
  const main = document.querySelector('main'), nav = document.querySelector('nav')
  const x = new Float32Array(N), y = new Float32Array(N), vy = new Float32Array(N), room = new Float32Array(N)
  const ball = { x: 0, y: 0, vx: 0, vy: 0, r: 24 }
  const front = { n: N, x, y, vy, ball, wasScroll: 0, load: 0, slack: 0, at }
  const shaken = new Map() // links and the page, on their springs
  let W = 1, H = 1, mainTop = 0, half = 10, sections = [], navAt = { left: 0, top: 0, width: 0, right: 0 }
  const top = -20 // where the line ends up, just out of sight; the ball itself strikes the edge of the screen
  let run = null, next = null, trips = 0, jumped = false

  function at(px) {
    const u = clamp((px - x[0]) / (x[N - 1] - x[0]) * (N - 1), 0, N - 1.001), i = Math.floor(u)
    return y[i] + (y[i + 1] - y[i]) * (u - i)
  }

  function layout(o) {
    W = o.w
    H = o.h
    sections = o.sections
    mainTop = main.getBoundingClientRect().top + scrollY
    if (nav) navAt = nav.getBoundingClientRect()
    half = W > 700 ? 11 : 7
    for (let i = 0; i < N; i++) x[i] = -OUT + (W + OUT * 2) * i / (N - 1)
  }

  // ---- things that are knocked and spring back
  function shake(el, law, v) {
    if (!el) return
    const s = shaken.get(el) ?? { d: 0, v: 0, law }
    s.v += v
    shaken.set(el, s)
  }
  function stepShaken(dt) {
    for (const [el, s] of shaken) {
      s.v += (-s.law.k * s.d - s.law.damp * s.v) * dt
      s.d = clamp(s.d + s.v * dt, -12, 12)
      if (Math.abs(s.d) < 0.05 && Math.abs(s.v) < 2) {
        el.style.translate = ''
        shaken.delete(el)
      }
    }
  }

  // ---- a run
  /** The link that was pressed, on both sides of the line: in the words that are leaving and in the ones that arrive. */
  function shakeLink(v) {
    if (!run.link) return
    shake(run.link, LAW.link, v)
    const href = run.link.getAttribute('href')
    for (const l of run.leaving) if (l.of.contains(run.link)) shake(l.el.querySelector(`a[href="${href}"]`), LAW.link, v)
  }

  /** A copy of what is on the screen now, to be cut away while the real page is already somewhere else. */
  function copy(of) {
    const r = of.getBoundingClientRect(), el = of.cloneNode(true)
    el.classList.add('leaving')
    el.inert = true
    el.setAttribute('aria-hidden', 'true')
    Object.assign(el.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', right: 'auto', width: r.width + 'px', height: r.height + 'px', margin: '0', pointerEvents: 'none', translate: '', visibility: 'visible', clipPath: '' })
    return { el, of, left: r.left, top: r.top }
  }
  function leave(from) {
    const page = copy(main), out = [page]
    const seen = page.el.querySelectorAll('section[id]')
    sections.forEach((s, i) => { if (seen[i] && (s.top > from.scroll + H || s.top + s.height < from.scroll)) seen[i].style.visibility = 'hidden' })
    if (nav && getComputedStyle(nav).visibility !== 'hidden') out.push(copy(nav))
    for (const l of out) document.body.append(l.el)
    return out
  }

  /** In the corner menu the ball goes up beside the words, not into them; the line still knocks the link. */
  const clearOfMenu = px => (navAt.width > 0 && navAt.width < W * 0.5 && px < navAt.right ? navAt.right + 66 : px)

  function blocked(bx, by) {
    const s = front.wasScroll
    return sections.some(o => o.solids.some(b => bx > b.x - ball.r - 8 && bx < b.x + b.w + ball.r + 8 && b.y + b.h - s > by && b.y - s < H))
  }

  function start(o, kept) {
    const from = kept ? kept.from : o.from
    const link = o.link?.getClientRects().length ? o.link : null, box = link?.getBoundingClientRect()
    const aim = box ? { x: clearOfMenu(box.left + box.width / 2), y: box.top + box.height / 2 } : { x: W / 2, y: 0 }
    const pace = trips++ ? 1 : LAW.first
    const leaving = kept ? kept.leaving : leave(from)
    if (!kept) front.wasScroll = from.scroll
    o.setScroll(o.to.scroll)
    jumped = true

    const b = world.ball?.() ?? world.state().ball
    ball.r = b?.r || (W > 700 ? 25 : 15)
    ball.x = clamp(Number.isFinite(b?.x) ? b.x : aim.x, ball.r, W - ball.r)
    ball.y = Number.isFinite(b?.y) ? clamp(b.y, 0, H + ball.r) : H + ball.r
    ball.vx = ball.vy = 0
    y.fill(H + 30)
    vy.fill(0)
    front.load = front.slack = 0
    run = {
      ...o, from, link, aim, pace, leaving,
      mode: 'load', time: 0, total: 0, hurry: false, struck: false, knocked: false,
      // a ball with words under it can't be pulled down: the line picks it up on its way instead
      waiting: blocked(ball.x, ball.y),
      drive: { x: ball.x, y: H + ball.r, vx: 0, vy: 0 },
    }
    world.event('go', { id: o.to.id, index: o.to.index, x: aim.x, y: aim.y })
    shakeLink(LAW.link.press)
    place()
  }

  function throwIt() {
    const d = run.drive, p = run.pace, g = LAW.gravity * H / (p * p), arrive = LAW.arrive * H / p
    if (!run.waiting) d.y = ball.y
    const y0 = Math.max(d.y, H), rel = H * LAW.release
    const v = Math.sqrt(arrive * arrive + 2 * g * (rel - ball.r))
    run.g = g
    run.rel = rel
    run.sling = v * v / (2 * (y0 - rel))
    // it leaves the ground aimed at the link, and gets there on its way up
    const t = 2 * (y0 - rel) / v + (v - arrive) / g
    d.vx = (clamp(run.aim.x, ball.r, W - ball.r) - d.x) / t
    d.vy = 0
    run.mode = 'throw'
    run.time = 0
    front.load = 0
  }

  function step(dt) {
    stepShaken(dt)
    if (!run) return
    for (let k = run.hurry ? 3 : 1; k > 0 && run; k--) advance(dt)
  }

  function advance(dt) {
    const d = run.drive
    run.time += dt
    run.total += dt
    if (run.mode === 'load') {
      const T = LAW.load * run.pace
      front.load = clamp(run.time / T, 0, 1)
      if (!run.waiting) {
        // hauled down against the line: heavy, so it starts slowly
        const k = 34 / run.pace
        ball.vy += (k * k * (H + ball.r + 6 - ball.y) * front.load - 1.5 * k * ball.vy) * dt
        ball.y += ball.vy * dt
      }
      if (run.time > T && (run.waiting || ball.y > H + ball.r * 0.5 || run.time > T + 0.12)) throwIt()
      return
    }
    if (run.mode === 'throw') {
      if (!run.struck) {
        d.vy += (d.y > run.rel ? -run.sling : run.g) * dt
        // never let it fall back before it has struck
        if (d.y < run.rel) d.vy = Math.min(d.vy, -0.5 * H)
        d.x = clamp(d.x + d.vx * dt, ball.r, W - ball.r)
        d.y += d.vy * dt
        if (!run.knocked && run.link && d.y < run.aim.y + ball.r + 8 ) knock()
        if (d.y <= ball.r) strike()
      } else front.slack = clamp(front.slack + dt / LAW.lag, 0, 1)
    } else {
      d.vy += LAW.pull * H * dt
      d.y += d.vy * dt
    }
    string(dt)
    if (run.waiting && d.y <= ball.y) run.waiting = false
    if (!run.waiting) Object.assign(ball, { x: d.x, y: d.y, vx: d.vx, vy: d.vy })

    let hi = Infinity, lo = -Infinity
    for (let i = 0; i < N; i++) {
      hi = Math.min(hi, y[i])
      lo = Math.max(lo, y[i])
    }
    if (run.mode === 'down') {
      if (hi > H + half || run.time > 0.7) undo()
    } else if (run.struck && (lo < ball.r + 14 || run.total > 2.5)) land()
  }

  /** Tension pulls every point towards its neighbours; the ball holds the points beside it. */
  function string(dt) {
    const d = run.drive, h = dt / SUB, dx = x[1] - x[0], c = W / 2 / (LAW.lag * run.pace), k = c * c / (dx * dx)
    const at = clamp((d.x - x[0]) / dx, 0, N - 1.001), i0 = Math.floor(at)
    for (let s = 0; s < SUB; s++) {
      for (let i = 0; i < N; i++) {
        const l = y[i ? i - 1 : 1], r = y[i < N - 1 ? i + 1 : N - 2]
        // the second term is the line's own stiffness: it kills ripples shorter than a hand's width
        vy[i] += (k * (l + r - 2 * y[i]) + 420 * (vy[i ? i - 1 : 1] + vy[i < N - 1 ? i + 1 : N - 2] - 2 * vy[i]) * 0.5 - 1.5 * vy[i]) * h
      }
      for (let i = 0; i < N; i++) {
        y[i] += vy[i] * h
        if (y[i] < top) {
          y[i] = top
          vy[i] = 0
        }
      }
      for (const i of [i0, i0 + 1]) {
        y[i] = Math.max(top, d.y)
        vy[i] = d.vy
      }
    }
  }

  function knock() {
    run.knocked = true
    shakeLink(LAW.link.hit)
  }
  function strike() {
    const d = run.drive, power = clamp(-d.vy / (LAW.arrive * H), 0, 2)
    d.y = ball.r
    d.vy = d.vx = 0
    run.struck = true
    if (!run.knocked) knock()
    shake(main, LAW.page, LAW.page.hit * power)
    world.event('impact', { x: d.x, y: 0, power, id: run.to.id })
  }

  function clear() {
    for (const l of run.leaving) l.el.remove()
    main.style.clipPath = nav.style.clipPath = ''
    run = null
  }
  function land() {
    const { to, done } = run
    clear()
    world.event('arrive', { id: to.id, index: to.index })
    if (next) follow({ id: to.id, index: to.index, scroll: scrollY })
    else done?.()
  }
  /** Back on the ground: either stay where we were, or be thrown again at another link. */
  function undo() {
    const was = run
    if (next) {
      const o = next
      next = null
      return start(o, was)
    }
    clear()
    was.setScroll(was.from.scroll)
    jumped = true
    was.undone?.()
    world.event('arrive', { id: was.from.id, index: was.from.index })
  }
  function follow(from) {
    const o = next
    next = null
    start({ ...o, from })
  }

  // ---- the words are cut along the line
  function place() {
    for (const [el, s] of shaken) el.style.translate = `0 ${s.d.toFixed(2)}px`
    if (!run) return
    const gap = half + GAP, R = ball.r + 12
    for (let i = 0; i < N; i++) {
      const dx = Math.abs(x[i] - ball.x), slope = (y[Math.min(N - 1, i + 1)] - y[Math.max(0, i - 1)]) / (x[2] - x[0])
      room[i] = Math.max(gap * Math.min(2.5, Math.hypot(1, slope)), !run.waiting && dx < R ? Math.sqrt(R * R - dx * dx) : 0)
    }
    for (const l of run.leaving) cut(l.el, l.left, l.top, -1)
    cut(main, 0, mainTop - scrollY, 1)
    if (nav) cut(nav, navAt.left, navAt.top, 1, navAt.width < W * 0.9)
  }
  /** Keeps what is above (-1) or below (1) the line. The phone's menu is a band as black as the line, so there the two may touch. The numbers are in the element's own pixels. */
  function cut(el, left, elTop, side, clear = true) {
    const far = side > 0 ? 99999 : -99999, p = [`${-left - 200}px ${far}px`]
    for (let i = 0; i < N; i++) p.push(`${(x[i] - left).toFixed(1)}px ${(y[i] - elTop + side * (clear ? room[i] : 0)).toFixed(1)}px`)
    p.push(`${W + 200 - left}px ${far}px`)
    el.style.clipPath = `polygon(${p.join(',')})`
  }

  return {
    layout, step, place,
    go(o) {
      if (!run) {
        if (o.to.index === o.from.index && Math.abs(o.to.scroll - o.from.scroll) < 4) {
          // already there: the link answers, and so does whatever hangs near it
          const b = o.link?.getBoundingClientRect()
          shake(o.link, LAW.link, LAW.link.press)
          if (b) world.event('press', { x: b.left + b.width / 2, y: b.top + b.height / 2 })
          return o.done?.()
        }
        return start(o)
      }
      if (run.mode !== 'down' && o.to.id === run.to.id) return
      next = o
      shake(o.link, LAW.link, LAW.link.press)
      const lifted = clamp((H - run.drive.y) / (H - ball.r), 0, 1)
      if (run.mode !== 'down' && lifted > 0.45) run.hurry = true
      else haul()
    },
    /** Escape: it falls back and you are where you were. */
    back() {
      if (!run || run.struck) return
      next = null
      haul()
    },
    /** The visitor wants to scroll: get there now. */
    interrupt() { if (run) run.hurry = true },
    finish() {
      if (!run) return
      if (next) run = { ...run, ...next, from: run.from }
      next = null
      run.setScroll(run.to.scroll)
      jumped = true
      land()
    },
    describe(input) {
      input.from = run ? run.from.index : null
      input.to = run ? run.to.index : null
      input.t = run ? clamp((H - run.drive.y) / (H - ball.r), 0, 1) : null
      input.front = run ? front : null
      if (run) input.at = run.to.index
      input.scroll = scrollY
    },
    now: () => (run ? run.to.id : null),
    busy: () => !!run,
    moving: () => !!run || shaken.size > 0,
    jumped() {
      const j = jumped
      jumped = false
      return j
    },
    state: () => ({ mode: run?.mode ?? null, bad: [...y, ...vy, ball.x, ball.y].filter(v => !Number.isFinite(v)).length, trips }),
  }

  function haul() {
    if (run.mode === 'down') return
    if (run.mode === 'load') throwIt()
    run.mode = 'down'
    run.time = 0
    run.hurry = false
    run.drive.vy = Math.max(run.drive.vy, 0.4 * H)
    front.load = 0
  }
}
