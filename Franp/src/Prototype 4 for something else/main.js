// Motion: the loop, scrolling, pointer, links and history. The picture is world.js, the breaking screen is passage.js.
import { createPassage } from './passage.js'

const IDS = ['home', 'about', 'expertise', 'skills', 'projects', 'contact']
const STEP = 1 / 120
const MAX_STEPS = 8 // per frame; a slow machine gets slow motion rather than a pile-up
const FASTEST = 6000 // px/s of scrolling the world is told about

const root = document.documentElement
const canvas = document.getElementById('world')
const nav = document.querySelector('nav')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
reduced.addEventListener('change', () => location.reload())

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)

/** Keeps the page usable if the picture can't be made. */
const blank = () => ({ blank: true, layout() {}, step() {}, draw() {}, event() {}, grab: () => false, state: () => ({ bad: 0, awake: false, ms: 0 }) })

let world
try {
  const { createWorld } = await import('./world.js')
  world = createWorld(canvas, { reduced: reduced.matches })
} catch (e) {
  console.warn('No picture:', e.message)
  world = blank()
}

// ---- the page -----------------------------------------------------------------------------

const sections = IDS.map((id) => document.getElementById(id)).filter(Boolean)
const has = (id) => sections.some((s) => s.id === id)
let W = innerWidth
let H = innerHeight
let words = [] // every box of words, page pixels
let tops = [] // where each section starts, page pixels
let menuEnd = 0 // where the last link ends

const pointer = { on: false, type: 'mouse', x: W / 2, y: H / 2, vx: 0, vy: 0, down: false, held: 0, still: 0 }
const input = { scroll: 0, vel: 0, at: 0, from: null, to: null, t: null, pointer }

function measure() {
  W = root.clientWidth
  H = innerHeight
  if (hello) { hello.style.translate = ''; hello.sunk = 0 }
  if (nav) nav.style.translate = ''
  sunk = 0
  const y0 = scrollY
  const box = (el, dy) => {
    const r = el.getBoundingClientRect()
    return { x: r.left, y: r.top + dy, w: r.width, h: r.height }
  }
  const shown = (r) => r.w > 0 && r.h > 0
  const list = sections.map((s) => {
    const r = box(s, y0)
    return { id: s.id, top: r.y, height: r.h, solids: [...s.querySelectorAll('[data-solid]')].map((e) => ({ kind: e.dataset.solid, ...box(e, y0) })).filter(shown) }
  })
  tops = list.map((s) => s.top)
  words = list.flatMap((s) => s.solids)
  // anything pinned to the screen, such as the menu, in viewport pixels
  const fixed = [...document.querySelectorAll('nav[data-solid], nav [data-solid], header[data-solid]')]
    .filter((e) => !e.closest('main'))
    .map((e) => box(e, 0))
    .filter(shown)
  lipBox = null
  perch = nav ? parseFloat(getComputedStyle(nav).marginTop) || 0 : 0
  menuEnd = document.querySelector('nav li:last-child a')?.getBoundingClientRect().right ?? W
  world.layout({ w: W, h: H, docH: root.scrollHeight, sections: list, fixed })
  passage?.resize(W, H)
  readScroll(0)
}

/** Position among the sections. It holds at a whole number while a section fills the screen, and runs to the next
 *  one as the border between them crosses it. */
function position(y) {
  let at = 0
  for (let i = 1; i < tops.length; i++) at += clamp((y - (tops[i] - H)) / H, 0, 1)
  return at
}

let lastY = scrollY
function readScroll(dt) {
  const y = clamp(scrollY, 0, Math.max(0, root.scrollHeight - H)) // no rubber band
  if (dt > 0) {
    const v = clamp((y - lastY) / dt, -FASTEST, FASTEST)
    input.vel += (v - input.vel) * (1 - Math.exp(-dt / 0.045))
    if (Math.abs(input.vel) < 1) input.vel = 0
  }
  lastY = y
  input.scroll = y
  input.at = position(y)
  // the last section may be too short to reach the top of the screen
  const now = passage?.to ?? IDS_AT(input.at, y)
  if (root.dataset.now !== now) {
    root.dataset.now = now
    for (const a of document.querySelectorAll('nav a[href^="#"]')) {
      if (a.hash === '#' + now) a.setAttribute('aria-current', 'true')
      else a.removeAttribute('aria-current')
    }
  }
}
const IDS_AT = (at) => sections[clamp(Math.round(at), 0, sections.length - 1)]?.id ?? 'home'

const topOf = (id) => {
  const el = document.getElementById(id)
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
  return clamp(el.getBoundingClientRect().top + scrollY - margin, 0, root.scrollHeight - H)
}

/** Puts the page somewhere without the world feeling it. `still` starts it from the settled picture there. */
function jump(y, still = false) {
  scrollTo({ top: y, behavior: 'instant' })
  lastY = scrollY
  input.vel = 0
  readScroll(0)
  if (still) world.event('arrive', { id: root.dataset.now, scroll: input.scroll, still: true })
}

// ---- the page, during a passage --------------------------------------------------------------

const page = {
  /** Whether the menu goes too: it is part of the picture on the first screen, and pinned above it everywhere else. */
  menuMoves: (id) => id === 'home' || input.scroll < perch - 2,
  /** The slabs hang over the screen: the page moves on behind them. */
  move(id, y, how, wait) {
    if (how === 'push') {
      history.replaceState({ y: scrollY }, '')
      history.pushState({ y: null }, '', '#' + id)
    }
    jump(y ?? topOf(id))
    lipAt = input.scroll >= perch - 64 ? perch : 0
    world.event('cover', { id, scroll: input.scroll, wait })
  },
  blow(x, y, nx, ny, force) { world.event('blow', { x, y, nx, ny, force }) },
  done(id, focus) {
    if (focus) land(id)
    remember()
  },
}

/** A blow moves the words with the picture, and his name goes where the slab under it goes. */
let shook = '', sunk = 0
const hello = document.querySelector('.hello')
function carry() {
  const s = world.shake, t = s && s.a > 0 ? `${s.x.toFixed(1)}px ${s.y.toFixed(1)}px` : ''
  if (t !== shook) { shook = t; document.querySelector('main').style.translate = t }
  const d = input.scroll < perch - 8 ? world.sink || 0 : 0
  if (Math.abs(d - sunk) > 0.05) { sunk = d; nav.style.translate = d ? `0 ${d.toFixed(1)}px` : ''; }
  const e = world.sink || 0
  if (hello && hello.sunk !== e) { hello.sunk = e; hello.style.translate = e ? `0 ${e.toFixed(1)}px` : '' }
}

/** Tab goes on from the section you came to. */
function land(id) {
  const el = document.getElementById(id)
  if (!el) return
  if (!el.hasAttribute('tabindex')) el.tabIndex = -1
  el.style.outline = 'none' // a place, not a control
  el.focus({ preventScroll: true })
}

const passage = createPassage({ canvas, world, page })

// ---- links and history ------------------------------------------------------------------------

history.scrollRestoration = 'manual'
let saving = 0
function remember() {
  clearTimeout(saving)
  saving = setTimeout(() => {
    if (!passage.active) history.replaceState({ y: Math.round(scrollY) }, '')
  }, 180)
}

const menuLink = (id) =>
  [...document.querySelectorAll(`a[href="#${id}"]`)].find((a) => {
    const r = a.getBoundingClientRect()
    return r.width > 0 && r.bottom > 0 && r.top < H
  })

/** To a section, by the break. `y` is where to end up on the page, if not at its top. */
function go(id, link, { y = null, how = 'push' } = {}) {
  if (!has(id)) return
  const there = y ?? topOf(id)
  if (reduced.matches || document.hidden) {
    if (how === 'push' && location.hash !== '#' + id) history.pushState({ y: there }, '', '#' + id)
    jump(there, true)
    land(id)
    wake()
    return
  }
  const from = passage.to ?? IDS_AT(input.at)
  if (!passage.active && from === id) {
    // already in this section: just back to its start
    if (how === 'push' && location.hash !== '#' + id) history.pushState({ y: there }, '', '#' + id)
    scrollTo({ top: there, behavior: 'smooth' })
    land(id)
    wake()
    return
  }
  passage.go(id, link ?? menuLink(id), { from, y, how })
  wake()
}

addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const a = e.target.closest?.('a[href^="#"]')
  if (!a || !has(a.hash.slice(1))) return
  e.preventDefault()
  go(a.hash.slice(1), a)
})

// resting on a link starts a crack under it
let resting = 0
for (const a of document.querySelectorAll('a[href^="#"]')) {
  const id = a.hash.slice(1)
  if (!has(id)) continue
  a.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch' || reduced.matches) return
    clearTimeout(resting)
    resting = setTimeout(() => {
      if (id === root.dataset.now) return
      passage.tease(id, a)
      wake()
    }, 90)
  })
  a.addEventListener('pointerleave', () => {
    clearTimeout(resting)
    passage.calm()
    wake()
  })
}

addEventListener('popstate', (e) => {
  const id = has(location.hash.slice(1)) ? location.hash.slice(1) : 'home'
  if (Math.abs(scrollY - lastY) > 1) scrollTo({ top: lastY, behavior: 'instant' }) // a typed #hash has already moved the page
  go(id, null, { y: e.state?.y ?? null, how: 'pop' })
})

// ---- pointer ------------------------------------------------------------------------------------

const WORDS = 'a, button, input, summary, [data-solid]'
let movedAt = 0
let rest = { x: 0, y: 0 }

function moveTo(x, y, time) {
  const dt = clamp((time - movedAt) / 1000, 0.004, 0.1)
  if (pointer.on && time - movedAt < 120) {
    const k = 1 - Math.exp(-dt / 0.03)
    pointer.vx += ((x - pointer.x) / dt - pointer.vx) * k
    pointer.vy += ((y - pointer.y) / dt - pointer.vy) * k
  } else pointer.vx = pointer.vy = 0
  if (!pointer.on || Math.hypot(x - rest.x, y - rest.y) > 3) {
    pointer.still = 0
    rest = { x, y }
  }
  pointer.on = true
  pointer.x = x
  pointer.y = y
  movedAt = time
  wake()
}
function down() {
  pointer.down = true
  pointer.held = 0
  pointer.still = 0
  const { x, y } = pointer
  world.event('press', { x, y })
  const held = world.grab(x, y)
  if (held) {
    world.event('grab', { x, y })
    root.style.cursor = 'grabbing'
  }
  wake()
  return held
}
function up() {
  if (!pointer.down) return
  pointer.down = false
  root.style.cursor = ''
  const quiet = performance.now() - movedAt > 80
  world.event('release', { x: pointer.x, y: pointer.y, vx: quiet ? 0 : pointer.vx, vy: quiet ? 0 : pointer.vy, held: pointer.held })
  wake()
}

addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return
  pointer.type = e.pointerType
  moveTo(e.clientX, e.clientY, e.timeStamp)
  if (pointer.down && !e.buttons) up()
}, { passive: true })
addEventListener('mousedown', (e) => {
  if (e.button || pointer.type === 'touch' || e.target.closest?.(WORDS)) return // words can be selected
  if (e.clientX >= W) return // the scrollbar
  e.preventDefault()
  getSelection()?.removeAllRanges()
  document.activeElement?.blur?.()
  moveTo(e.clientX, e.clientY, e.timeStamp)
  down()
})
addEventListener('mouseup', up)
addEventListener('blur', up)
root.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'touch' || pointer.down) return
  pointer.on = false
  wake()
})

// Touch: a flick up or down always scrolls. Resting the finger for a moment, or going sideways, takes hold of the stone
// if there is any there.
const HOLD = 170 // ms
let touch = null
addEventListener('touchstart', (e) => {
  if (e.touches.length > 1) return endTouch(false)
  const p = e.touches[0]
  if (e.target.closest?.(WORDS)) return
  pointer.type = 'touch'
  touch = { x: p.clientX, y: p.clientY, held: null, timer: setTimeout(() => touch && take(), HOLD) }
}, { passive: true })
function take() {
  pointer.on = false
  moveTo(touch.x, touch.y, performance.now())
  touch.held = down()
}
addEventListener('touchmove', (e) => {
  if (!touch) return
  const p = e.touches[0]
  const dx = Math.abs(p.clientX - touch.x)
  const dy = Math.abs(p.clientY - touch.y)
  if (touch.held === null) {
    if (dx < 6 && dy < 6) return
    if (dx > dy * 1.3) take()
    else return endTouch(false)
  }
  if (!touch.held || !e.cancelable) return endTouch(false) // nothing to hold there: the page scrolls
  e.preventDefault()
  moveTo(p.clientX, p.clientY, e.timeStamp)
}, { passive: false })
function endTouch(tap) {
  if (!touch) return
  clearTimeout(touch.timer)
  if (tap && touch.held === null) take()
  touch = null
  up()
  pointer.on = false
  wake()
}
addEventListener('touchend', () => endTouch(true))
addEventListener('touchcancel', () => endTouch(false))
addEventListener('contextmenu', (e) => touch?.held && e.preventDefault())

// ---- taking over from a passage -------------------------------------------------------------------

addEventListener('wheel', () => passage.interrupt(), { passive: true })
addEventListener('touchmove', () => passage.interrupt(), { passive: true })
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || (!e.target.closest?.('a, button') && [' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key))) passage.interrupt()
  wake()
})
addEventListener('scroll', () => {
  if (!passage.active) {
    remember()
    passage.calm() // the link has moved from under it
  }
  wake()
}, { passive: true })

// ---- the strip under the menu ---------------------------------------------------------------------

// Calm ground above the words, so that they slide under the menu instead of through it. World draws it, from how far the
// page has scrolled; after a jump it comes down at its own pace.
const lip = document.getElementById('lip')
const lipCtx = lip?.getContext('2d')
let lipBox = null
let lipAt = -1 // the scroll it is drawn for
let lipSeen = 0
let perch = 0 // where the menu hangs on the first screen, page pixels
function drawLip() {
  if (!lip) return
  if (world.blank || !canvas.width) return
  // all the way down or all the way up: its edge never rests across the links
  const want = input.scroll >= perch - 64 ? perch : 0
  const now = performance.now()
  lipAt = lipAt < 0 || reduced.matches || Math.abs(input.vel) > 420 ? want : lipAt + Math.sign(want - lipAt) * Math.min(Math.abs(want - lipAt), (perch * Math.min(now - lipSeen, 40)) / 90)
  if (Math.abs(want - lipAt) < 0.5) lipAt = want
  lipSeen = now
  lipBox ||= { w: lip.offsetWidth, h: lip.offsetHeight }
  const { w, h } = lipBox
  const k = Math.min(devicePixelRatio || 1, 2)
  if (lip.width !== Math.round(w * k) || lip.height !== Math.round(h * k)) {
    lip.width = Math.round(w * k)
    lip.height = Math.round(h * k)
  }
  lipCtx.setTransform(k, 0, 0, k, 0, 0)
  world.ground?.(lipCtx, w, h, lipAt)
  // beside that tongue the picture itself covers the words, down to the same height, once the menu is pinned
  const down = h - 15
  const from = Math.floor(menuEnd)
  if (input.scroll >= perch && from < w - 120 && words.some((b) => b.x + b.w > from && b.y < input.scroll + down && b.y + b.h > input.scroll)) {
    lipCtx.globalCompositeOperation = 'destination-over'
    const z = canvas.width / W
    lipCtx.drawImage(canvas, from * z, 0, (w - from) * z, down * z, from, 0, w - from, down)
    lipCtx.globalCompositeOperation = 'source-over'
  }
}

// ---- the loop ----------------------------------------------------------------------------------------

let frame = 0
let last = 0
let owed = 0
let count = 0
let cost = 0
let stillFrames = 0

function tick(now) {
  frame = 0
  const real = Math.min((now - (last || now - 16)) / 1000, 0.1)
  last = now
  readScroll(Math.max(real, 1 / 240))
  if (now - movedAt > 40) {
    const k = Math.exp(-real / 0.05)
    pointer.vx *= k
    pointer.vy *= k
  }
  const start = performance.now()
  owed += real
  let n = 0
  for (; owed >= STEP && n < MAX_STEPS; owed -= STEP, n++) {
    pointer.still += STEP
    if (pointer.down) pointer.held += STEP
    passage.step(STEP)
    input.from = passage.from
    input.to = passage.to
    input.t = passage.t
    world.step(STEP, input)
  }
  if (n === MAX_STEPS) owed = 0
  world.draw(input)
  passage.draw()
  carry()
  drawLip()
  cost += (performance.now() - start - cost) * (count++ < 20 ? 0.2 : 0.03)

  if (count % 12 === 0) {
    const quiet = !passage.active && !passage.busy && (lipAt === 0 || lipAt === perch) && !pointer.down && !input.vel && !world.state().awake
    stillFrames = quiet ? stillFrames + 1 : 0
  }
  if (stillFrames < 2 && !frame && !document.hidden) frame = requestAnimationFrame(tick)
}
function wake() {
  if (document.hidden) return
  if (!frame) {
    if (stillFrames >= 2) last = owed = 0
    stillFrames = 0
    frame = requestAnimationFrame(tick)
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelAnimationFrame(frame)
    frame = 0
    up()
    passage.finish()
  } else {
    last = owed = 0
    wake()
  }
})

let resizing = 0
const remeasure = () => {
  cancelAnimationFrame(resizing)
  resizing = requestAnimationFrame(() => {
    // stay with the same words when the page is made wider or narrower
    const old = tops.slice()
    const was = lastY
    let i = 0
    while (i < old.length - 1 && old[i + 1] <= was + 1) i++
    measure()
    if (old.length && Math.abs(tops[i] - old[i]) > 1) jump(tops[i] + (was - old[i]), true)
    wake()
  })
}
addEventListener('resize', remeasure)
addEventListener('load', remeasure)
document.fonts?.ready.then(remeasure)
new ResizeObserver(remeasure).observe(document.querySelector('main') ?? document.body)

// ---- first picture --------------------------------------------------------------------------------------

try {
  measure()
} catch (e) {
  console.error('No picture:', e.message)
  world = blank()
  measure()
}
{
  const id = location.hash.slice(1)
  const y = history.state?.y
  if (y != null) jump(y, true)
  else jump(has(id) ? topOf(id) : 0, true)
  if (has(id)) land(id)
  // fonts and pictures may still move things
  if (y == null && has(id)) document.fonts?.ready.then(() => requestAnimationFrame(() => Math.abs(scrollY - lastY) < 2 && !passage.active && jump(topOf(id), true)))
}

window.study = {
  state: () => ({ ...world.state(), all: +cost.toFixed(2), running: !!frame, at: +input.at.toFixed(3), now: root.dataset.now, pass: passage.active, passage: passage.state() }),
  go: (id) => go(id),
}
wake()
