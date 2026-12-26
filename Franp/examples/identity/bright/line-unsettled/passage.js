// The passage: the zigzag of iron climbs through the whole screen, corner after corner turned over, beginning under the link that was pressed.
// Above it is still the place you were, below it is the new one. What it has passed was the outside.
//
// Simulated: every corner (iron.js, Row): driven, heavy, slowed by its hinge, and stopped dead when it lies over.
// Chosen: which corner may start when, spreading out from the link.
import { Row } from './iron.js'

const GAP = 12 // clear ground between the words and the iron, on top of its own width
const TIP = { fall: 0.62, friction: 0.12, back: 0.5 } // rad/s2, rad/s2, rad/s: how the old place tips when its floor goes, and how it is set upright again
const LAW = { spread: 0.13, first: 0.85, hurry: 2.6 } // seconds until the far ends start; pace of the first passage of a visit; pace when you are in a hurry
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function createPassage({ world }) {
  const main = document.querySelector('main'), nav = document.querySelector('nav')
  let W = 1, H = 1, mainTop = 0, sections = [], navAt = { left: 0, top: 0, width: 0, right: 0 }, row = null, high = 1, top = 1
  const tilt = { a: 0, v: 0, x: 0, y: 0, s: 1 } // the place you were: it stands on one corner of the screen, and falls to the other side
  let run = null, next = null, trips = 0, jumped = false

  function layout(o) {
    W = o.w
    H = o.h
    sections = o.sections
    main.style.translate = ''
    mainTop = main.getBoundingClientRect().top + scrollY
    if (nav) navAt = nav.getBoundingClientRect()
    const wide = W >= 1000, k = wide ? Math.min(W / 1280, H / 800) : 1
    high = Math.max(110, H / 4.6)
    row = new Row({ w: W, cell: wide ? 236 * k : clamp(W / 2.6, 120, 220), high, wide: wide ? 84 * k : 46 })
    row.base = H + high * 1.5 + row.w * 2
    top = Math.ceil((row.base + row.w * 2 + 20) / high)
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
    main.style.translate = ''
    const page = copy(main), out = [page]
    const seen = page.el.querySelectorAll('section[id]')
    sections.forEach((s, i) => { if (seen[i] && (s.top > from.scroll + H || s.top + s.height < from.scroll)) seen[i].style.visibility = 'hidden' })
    if (nav && getComputedStyle(nav).visibility !== 'hidden') out.push(copy(nav))
    for (const l of out) document.body.append(l.el)
    return out
  }

  function start(o, kept) {
    const from = kept ? kept.from : o.from
    const link = o.link?.getClientRects().length ? o.link : null, box = link?.getBoundingClientRect()
    const x = box ? box.left + box.width / 2 : W / 2
    const leaving = kept ? kept.leaving : leave(from)
    if (!kept) row.wasScroll = from.scroll
    o.setScroll(o.to.scroll)
    jumped = true
    row.fill(0)
    row.done = 0
    row.tilt = tilt
    if (!kept) Object.assign(tilt, { a: 0, v: 0, y: H, ...(x > W / 2 ? { x: 0, s: 1 } : { x: W, s: -1 }) })
    for (let i = 0; i < row.m; i++) row.wait[i] = Math.abs(row.x[i] - x) / W * LAW.spread
    run = { ...o, from, leaving, dir: 1, pace: trips++ ? 1 : LAW.first, hurry: false }
    world.event('go', { id: o.to.id, index: o.to.index, x, y: box ? box.top : H })
    place()
  }

  function step(dt) {
    if (!run) return
    const pace = run.pace * (run.hurry ? LAW.hurry : 1)
    if (run.dir < 0) { tilt.v = 0; tilt.a = Math.sign(tilt.a) * Math.max(0, Math.abs(tilt.a) - TIP.back * dt) }
    else if (row.done > 0.12 || run.loose) { run.loose = true; tilt.v += (TIP.fall - TIP.friction) * dt * pace; tilt.a += tilt.s * tilt.v * dt * pace }
    const moving = row.step(dt * run.pace * (run.hurry ? LAW.hurry : 1), i => (run.dir > 0 ? top + 1 : 0))
    let p = 0
    for (const h of row.hits) p = Math.max(p, h.power)
    if (p) world.event('impact', { power: p * 0.8, id: run.to.id })
    let lo = 1e9
    for (const l of row.level) lo = Math.min(lo, l)
    row.done = clamp(lo / (top - 1), 0, 1)
    if (moving) return
    if (run.dir > 0) land()
    else undo()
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
  /** All the way back down: either stay where we were, or climb again for another link. */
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
    if (!run) return
    for (const l of run.leaving) {
      l.el.style.transformOrigin = `${tilt.x - l.left}px ${tilt.y - l.top}px`
      l.el.style.transform = `rotate(${tilt.a}rad)`
      cut(l.el, l.left, l.top, -1, true, tilt)
    }
    cut(main, 0, mainTop - scrollY, 1)
    if (nav) cut(nav, navAt.left, navAt.top, 1, navAt.width < W * 0.9)
  }
  /** Keeps what is above (-1) or below (1) the line. The phone's menu is a band as black as the line, so there the two may touch. The numbers are in the element's own pixels. */
  function cut(el, left, elTop, side, clear = true, turned = null) {
    const c = turned ? Math.cos(turned.a) : 1, s = turned ? -Math.sin(turned.a) : 0, ox = turned?.x ?? 0, oy = turned?.y ?? 0
    const at = (x, y) => `${(ox + (x - ox) * c - (y - oy) * s - left).toFixed(1)}px ${(oy + (x - ox) * s + (y - oy) * c - elTop).toFixed(1)}px`
    const far = side > 0 ? 99999 : -99999, n = row.m, p = [at(row.x[0], far)]
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), rise = Math.max(Math.abs(row.y[i] - row.y[a]), Math.abs(row.y[b] - row.y[i])) / row.a
      const room = clear ? (row.w * 1.35 + GAP) * Math.hypot(1, rise) : 0
      p.push(at(row.x[i], row.base + row.y[i] + side * room))
    }
    p.push(at(row.x[n - 1], far))
    el.style.clipPath = `polygon(${p.join(',')})`
  }

  return {
    layout, step, place,
    go(o) {
      if (!run) {
        if (o.to.index === o.from.index && Math.abs(o.to.scroll - o.from.scroll) < 4) {
          // already there: the iron nearest to the link answers
          const b = o.link?.getBoundingClientRect()
          if (b) world.event('press', { x: b.left + b.width / 2, y: b.top + b.height / 2 })
          return o.done?.()
        }
        return start(o)
      }
      if (run.dir > 0 && o.to.id === run.to.id) return
      next = o
      if (run.dir > 0 && row.done > 0.4) run.hurry = true
      else run.dir = -1
    },
    /** Escape: it turns back, corner after corner, and you are where you were. */
    back() {
      if (!run) return
      next = null
      run.dir = -1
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
      input.t = run ? row.done : null
      input.front = run ? row : null
      if (run) input.at = run.to.index
      input.scroll = scrollY
    },
    now: () => (run ? run.to.id : null),
    busy: () => !!run,
    moving: () => !!run,
    jumped() {
      const j = jumped
      jumped = false
      return j
    },
    state: () => ({ mode: run ? (run.dir > 0 ? 'up' : 'down') : null, done: row?.done, bad: [...row.y, ...row.th, ...row.om].filter(v => !Number.isFinite(v)).length, trips }),
  }
}
