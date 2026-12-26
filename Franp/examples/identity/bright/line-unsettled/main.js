// Runs the page: one clock, the scroll, the visitor's hand, links and history. The world paints, passage.js carries you between sections.
import { createWorld } from './world.js'
import { createPassage } from './passage.js'

const STEP = 1 / 120
const MAX_STEPS = 8
const LEAN = 3.2 // how far everything leans towards a hand that waits, in the world's own units: 1 is barely visible
const TAP = { move: 9, ms: 320, hold: 320 } // a finger that moves sooner than this scrolls; one that rests is holding, and may then stir the paint

const html = document.documentElement
const canvas = document.getElementById('world')
const main = document.querySelector('main')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

const sections = [...main.querySelectorAll('section[id]')]
const ids = sections.map(s => s.id)
for (const s of sections) if (!s.hasAttribute('tabindex')) s.tabIndex = -1

const world = createWorld(canvas, { reduced: calm.matches })
const passage = createPassage({ canvas, world })

const pointer = { on: false, type: 'mouse', x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, down: false, held: 0, still: 0, lean: 0, sp: 0, grabbed: false }
const input = { scroll: 0, vel: 0, at: 0, from: null, to: null, t: null, front: null, pointer }

// ---- where everything is
let W = 0, H = 0, stops = [], turns = [], ready = false

const maxScroll = () => Math.max(0, html.scrollHeight - innerHeight)
const setScroll = y => scrollTo({ top: y, behavior: 'instant' })

function measure() {
  main.style.translate = ''
  const top = scrollY
  W = html.clientWidth
  H = canvas.clientHeight || innerHeight
  const rect = r => ({ x: r.left, y: r.top, w: r.width, h: r.height })
  // the words' own box: a wrapped paragraph is narrower than its column
  const box = el => {
    if (el.matches('nav, a') || el.querySelector('img')) return rect(el.getBoundingClientRect())
    const words = document.createRange()
    words.selectNodeContents(el)
    return rect(words.getBoundingClientRect())
  }
  const inPage = el => { const b = box(el); b.y += top; return b }
  const seen = b => b.w > 0 && b.h > 0
  const list = sections.map(s => {
    const b = rect(s.getBoundingClientRect())
    b.y += top
    return { id: s.id, top: b.y, height: b.h, solids: [...s.querySelectorAll('[data-solid]')].map(inPage).filter(seen) }
  })
  navBox = document.querySelector('nav').getBoundingClientRect()
  // the menu: a band across the top on a phone, a short list in the corner otherwise
  const nav = document.querySelector('nav'), band = nav.getBoundingClientRect().width > W * 0.9
  const fixed = [band ? nav : nav.querySelector('[data-solid]') ?? nav].map(box).filter(seen)
  const max = maxScroll()
  stops = sections.map((s, i) => Math.round(clamp(list[i].top - (parseFloat(getComputedStyle(s).scrollMarginTop) || 0), 0, max)))
  // The stretch of scrolling that turns section i-1 into section i. It is over before you land on i, and short enough that every section also has a flat part.
  turns = stops.map((stop, i) => {
    if (!i) return null
    const end = Math.min(list[i].top - H * 0.15, stop - 2), start = Math.max(end - H * 0.7, stops[i - 1] + 2)
    return start < end ? [start, end] : [stop - 1, stop]
  })
  world.layout({ stops, w: W, h: H, dpr: Math.min(2, devicePixelRatio || 1), docH: html.scrollHeight, sections: list, fixed })
  passage.layout({ w: W, h: H, fixed, sections: list })
  ready = true
}

function sectionAt(y) {
  let at = 0
  for (let i = 1; i < turns.length && y > turns[i][0]; i++) at = i - 1 + Math.min(1, (y - turns[i][0]) / (turns[i][1] - turns[i][0]))
  return at
}

let now = ''
function setNow(id) {
  if (id !== now) now = html.dataset.now = id
}

// ---- the clock
let shaken = '', navBox = null
let raf = 0, last = 0, acc = 0, seenScroll = 0, quiet = 0, askCursor = false, slowly = false

function read(dt) {
  const y = scrollY
  // a passage puts the scroll somewhere else at once; that isn't wind
  const v = passage.jumped() ? 0 : (y - seenScroll) / dt
  seenScroll = y
  input.scroll = y
  input.vel += (v - input.vel) * (1 - Math.exp(-dt * 14))
  if (Math.abs(input.vel) < 1) input.vel = 0
  input.at = sectionAt(y)
  passage.describe(input)
  setNow(passage.now() ?? ids[Math.round(input.at)])

  const p = pointer, k = 1 - Math.exp(-dt * 20)
  p.vx += ((p.x - p.px) / dt - p.vx) * k
  p.vy += ((p.y - p.py) / dt - p.vy) * k
  if (Math.abs(p.vx) + Math.abs(p.vy) < 2) p.vx = p.vy = 0
  p.px = p.x
  p.py = p.y
  p.sp = Math.hypot(p.vx, p.vy)
  p.held = p.down ? p.held + dt : 0
  p.still = p.on && p.sp < 40 ? p.still + dt : 0
  p.lean = p.still > 0.4 && !p.down ? Math.min(LEAN, p.lean + dt * 1.3) : Math.max(0, p.lean - dt * 9)
}

function advance(dt) {
  read(dt)
  acc = Math.min(acc + dt, STEP * MAX_STEPS)
  while (acc >= STEP) {
    passage.step(STEP)
    passage.describe(input)
    world.step(STEP, input)
    acc -= STEP
  }
  passage.place()
  world.draw(input)
  // a hard stop is felt by the words as well: the same few pixels, once, and never past where they were
  const j = world.shift(), t = !passage.busy() && (j.x || j.y) ? `${j.x.toFixed(1)}px ${j.y.toFixed(1)}px` : ''
  if (t !== shaken) main.style.translate = shaken = t
  if (!passage.busy()) underIron()
}
/** By hand, the iron between two sections passes in front of the menu, and hides what is behind it. */
let hidden = ''
function underIron() {
  const nav = document.querySelector('nav'), b = html.clientWidth >= 1000 ? world.band() : null
  let clip = ''
  if (b && navBox && Math.min(...b.y) - 60 < navBox.bottom && Math.max(...b.y) + 60 > navBox.top) {
    const n = b.x.length, k = Array.from(b.x, (x, i) => { const a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1); return b.w * Math.hypot(1, Math.max(Math.abs(b.y[i] - b.y[a]), Math.abs(b.y[c] - b.y[i])) / (b.x[1] - b.x[0])) })
    const p = (i, s) => `${(b.x[i] - navBox.left).toFixed(1)}px ${(b.y[i] - navBox.top + s * k[i]).toFixed(1)}px`, all = [...b.x.keys()]
    clip = `polygon(evenodd, -999px -999px, 9999px -999px, 9999px 9999px, -999px 9999px, -999px -999px, ${all.map(i => p(i, -1)).join(',')}, ${all.reverse().map(i => p(i, 1)).join(',')}, ${p(0, -1)}, -999px -999px)`
  }
  if (clip !== hidden) nav.style.clipPath = hidden = clip
}

function frame(t) {
  raf = 0
  if (slowly) return
  const dt = clamp((t - last) / 1000, 0.001, 0.05)
  last = t
  advance(dt)
  if (askCursor) {
    askCursor = false
    html.style.cursor = pointer.grabbed ? 'grabbing' : pointer.on && pointer.type === 'mouse' && !overWords && world.grab(pointer.x, pointer.y) ? 'grab' : ''
  }
  const busy = passage.moving() || input.vel || pointer.down || pointer.sp || (pointer.on && pointer.type === 'mouse' && pointer.lean < LEAN)
  quiet = busy ? 0 : quiet + 1
  if (quiet > 20 && quiet % 10 === 0 && !world.state().awake) return leaveAlone()
  raf = requestAnimationFrame(frame)
}

function wake() {
  if (calm.matches || document.hidden || !ready || slowly) return
  quiet = 0
  clearTimeout(lone)
  if (raf) return
  last = performance.now() - 16
  acc = 0
  raf = requestAnimationFrame(frame)
}

/** Now and then, when nobody touches anything, one bar turns by itself. In between the clock stands still. */
let lone = 0
function leaveAlone() {
  clearTimeout(lone)
  lone = setTimeout(() => {
    if (document.hidden || raf || document.querySelector('dialog[open]')) return
    world.event('alone')
    wake()
  }, 7000 + Math.random() * 5000)
}

/** One composed picture, for reduced motion. */
function still() {
  if (!ready) return
  input.scroll = seenScroll = scrollY
  input.vel = 0
  input.at = Math.round(sectionAt(scrollY))
  input.from = input.to = input.t = input.front = null
  setNow(ids[input.at])
  world.draw(input)
}
const show = () => (calm.matches ? still() : wake())

// ---- links and history
history.scrollRestoration = 'manual'
const remember = () => history.replaceState({ ...history.state, y: scrollY }, '')

/** Moves to a section. `link` is where the push comes from; without one, the top of the screen. */
function go(id, { link = null, push = true, y = null, was = scrollY } = {}) {
  const i = ids.indexOf(id)
  if (i < 0) return false
  const from = { index: Math.round(sectionAt(was)), scroll: was } // a passage under way keeps its own
  const to = { id, index: i, scroll: clamp(y ?? stops[i], 0, maxScroll()) }
  if (push && location.hash !== '#' + id) {
    remember()
    history.pushState({ y: to.scroll }, '', '#' + id)
  }
  const focus = () => { if (link || push) sections[i].focus({ preventScroll: true }) }
  if (calm.matches || document.hidden) {
    passage.finish()
    setScroll(to.scroll)
    focus()
    show()
    return true
  }
  passage.go({ to, from: { id: ids[from.index], ...from }, link, setScroll, done: focus, undone: () => history.replaceState({ y: from.scroll }, '', '#' + ids[from.index]) })
  wake()
  return true
}

addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="#"]')
  if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  if (go(a.hash.slice(1), { link: a })) e.preventDefault()
})

addEventListener('popstate', e => {
  // the browser may already have moved the page; seenScroll is where the visitor was
  const id = location.hash.slice(1) || ids[0]
  const was = seenScroll
  if (!calm.matches) setScroll(was)
  go(id, { push: false, y: e.state?.y ?? null, was })
})

addEventListener('scroll', () => {
  if (calm.matches) still()
  else wake()
}, { passive: true })

let settle = 0
addEventListener('scroll', () => {
  clearTimeout(settle)
  settle = setTimeout(() => { if (!passage.busy()) remember() }, 250)
}, { passive: true })

// ---- the visitor's hand
let overWords = false, touch = null
const words = el => !!el?.closest?.('a, button, input, summary, [data-solid], nav')

function moveTo(e) {
  if (!pointer.on || pointer.type !== e.pointerType) {
    pointer.px = e.clientX
    pointer.py = e.clientY
    pointer.vx = pointer.vy = 0
  }
  pointer.on = true
  pointer.type = e.pointerType
  pointer.x = e.clientX
  pointer.y = e.clientY
}
function press(grabbed) {
  pointer.down = true
  pointer.held = 0
  pointer.grabbed = grabbed
  askCursor = true
  world.event(grabbed ? 'grab' : 'press', { x: pointer.x, y: pointer.y })
  wake()
}
function release() {
  if (pointer.down) world.event('release', { x: pointer.x, y: pointer.y, vx: pointer.vx, vy: pointer.vy, held: pointer.held, grabbed: pointer.grabbed })
  pointer.down = pointer.grabbed = false
  askCursor = true
  wake()
}

addEventListener('pointermove', e => {
  if (!e.isPrimary) return
  if (e.pointerType === 'touch' && !touch) return
  moveTo(e)
  overWords = words(e.target)
  askCursor = true
  if (touch && !touch.grabbed && !pointer.down && Math.hypot(e.clientX - touch.x, e.clientY - touch.y) > TAP.move) endTouch(false)
  wake()
}, { passive: true })

addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button || calm.matches) return
  if (e.pointerType === 'touch') return // decided in touchstart, below
  moveTo(e)
  if (words(e.target) || passage.busy()) return
  press(world.grab(pointer.x, pointer.y))
})
// pulling on paint must not select the words
addEventListener('mousedown', e => {
  if (calm.matches || words(e.target)) return
  e.preventDefault()
  document.activeElement?.blur?.()
  getSelection()?.removeAllRanges()
})
addEventListener('pointerup', e => {
  if (!e.isPrimary || e.pointerType === 'touch') return
  moveTo(e)
  release()
})
addEventListener('pointercancel', e => {
  if (e.isPrimary && e.pointerType === 'touch') endTouch(false)
})
html.addEventListener('pointerleave', e => {
  if (e.pointerType === 'touch') return
  if (!pointer.down) pointer.on = false
  wake()
})
addEventListener('blur', () => { if (pointer.down) release() })

// A finger scrolls the page unless it lands on something that can be held. Then the page stays put.
addEventListener('touchstart', e => {
  passage.interrupt()
  if (calm.matches || e.touches.length > 1 || words(e.target)) return touch && endTouch(false)
  const t = e.touches[0]
  moveTo({ pointerType: 'touch', clientX: t.clientX, clientY: t.clientY })
  const grabbed = !passage.busy() && world.grab(t.clientX, t.clientY)
  touch = { x: t.clientX, y: t.clientY, at: performance.now(), grabbed, timer: 0 }
  if (grabbed) {
    e.preventDefault()
    press(true)
  } else touch.timer = setTimeout(() => { if (touch) press(false) }, TAP.hold)
  wake()
}, { passive: false })
addEventListener('touchmove', e => { if (touch && pointer.down && e.cancelable) e.preventDefault() }, { passive: false })
addEventListener('touchend', () => { if (touch) endTouch(performance.now() - touch.at < TAP.ms) })
addEventListener('touchcancel', () => { if (touch) endTouch(false) })
function endTouch(tap) {
  if (!touch) return
  clearTimeout(touch.timer)
  touch = null
  if (tap && !pointer.down) press(false)
  release()
  pointer.on = false
}

// ---- anything that says "not now" to a passage
addEventListener('wheel', () => passage.interrupt(), { passive: true })
addEventListener('keydown', e => {
  if (e.key === 'Escape') { passage.back(); wake() }
  else if (/^(Arrow|Page|Home|End| )/.test(e.key) && !e.target.closest?.('a, button')) passage.interrupt()
})

// ---- start, and everything that can change the layout
let again = 0
function remeasure() {
  clearTimeout(again)
  again = setTimeout(() => {
    if (passage.moving()) return remeasure() // the page may still be shaking from the strike
    // a section you landed on stays landed on when fonts or pictures arrive
    const i = stops.findIndex(y => Math.abs(y - scrollY) < 3)
    measure()
    if (i > 0) setScroll(stops[i])
    show()
  }, 120)
}
addEventListener('resize', () => { passage.finish(); remeasure() })
new ResizeObserver(remeasure).observe(main)
document.fonts?.ready.then(remeasure)
calm.addEventListener('change', () => location.reload())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    passage.finish()
    cancelAnimationFrame(raf)
    raf = 0
    release()
  } else show()
})

measure()
const first = ids.indexOf(location.hash.slice(1))
if (history.state?.y != null) setScroll(history.state.y)
else if (first >= 0) setScroll(stops[first])
seenScroll = scrollY
input.at = sectionAt(scrollY)
world.event('arrive', { id: ids[Math.round(input.at)], index: Math.round(input.at), first: true })
show()

window.study = {
  state: () => ({ ...world.state(), ...(calm.matches && { awake: false }), running: !!raf, passage: passage.state(), at: +input.at.toFixed(3), now, scroll: Math.round(scrollY) }),
  /** For checking: stops the clock and moves it on by hand. `tick()` without a number lets it run again. */
  tick(seconds) {
    slowly = seconds !== undefined
    for (let n = Math.round((seconds ?? 0) * 60); n > 0; n--) advance(1 / 60)
    if (!slowly) wake()
  },
  go: (id, link) => go(id, { link: link ?? document.querySelector(`nav a[href="#${id}"]`) }),
}
