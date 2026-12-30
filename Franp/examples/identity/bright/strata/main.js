// Motion: the loop, what the visitor does, where the page is, and the way between sections.
// The page scrolls natively and works without any of this.
import { createPassage } from './passage.js'

const STEP = 1 / 120, MOST = 12 // steps in one frame, so a slow frame can't pile up more work
const root = document.documentElement, main = document.querySelector('main'), nav = document.querySelector('nav')
const sections = [...main.querySelectorAll(':scope > section[id]')], ids = sections.map(s => s.id)
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (x, a, b) => x < a ? a : x > b ? b : x

/** Stands in if the world can't be loaded, so the words are still readable. */
const plain = canvas => ({
  layout() {}, step() {}, event() {}, grab: () => false, state: () => ({ bad: 0, awake: false, ms: 0 }),
  draw() { const c = canvas.getContext('2d'); c.fillStyle = '#e4e6de'; c.fillRect(0, 0, canvas.width, canvas.height) },
})
let createWorld = plain
try { ({ createWorld } = await import('./world.js')) } catch (e) { console.warn('No world yet:', e.message) }

let canvas = document.getElementById('world'), world, passage
let W = 0, H = 0, docH = 0, places = [] // places: where each section comes to rest, in page pixels
let raf = 0, last = 0, acc = 0, busy = 0, seen = 0, now = '', ready = false
const pointer = { on: false, type: 'mouse', x: -1e4, y: -1e4, vx: 0, vy: 0, down: false, held: 0, still: 0 }
let lastMove = 0
const hand = { x: -1e4, y: -1e4 } // where the pointer is now; the world is led there step by step, so a fast sweep leaves no gaps
const input = { scroll: 0, vel: 0, at: 0, from: null, to: null, t: null, pointer }

// ---- where things are ---------------------------------------------------------------------

const maxScroll = () => Math.max(0, root.scrollHeight - innerHeight)
const pinned = el => { for (; el && el !== document.body; el = el.parentElement) { const p = getComputedStyle(el).position; if (p === 'fixed' || p === 'sticky') return true } return false }

function measure() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, dpr = Math.min(2, devicePixelRatio || 1)
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr) }
  const shift = jolt.y; if (shift) main.style.transform = ''
  const y0 = scrollY, box = (el, dy) => { const r = el.getBoundingClientRect(), n = el.closest('[data-room]'); return { x: r.left, y: r.top + dy, w: r.width, h: r.height, room: n?.dataset.room, fixed: 'fixed' in el.dataset } }
  W = w; H = h; docH = root.scrollHeight
  const list = sections.map(s => {
    const r = s.getBoundingClientRect()
    return { id: s.id, top: r.top + y0, height: r.height, solids: [...s.querySelectorAll('[data-solid]')].map(e => box(e, 'fixed' in e.dataset ? 0 : y0)).filter(b => b.w && b.h) }
  })
  // the menu, if it stays put while the page scrolls: in screen pixels, not page pixels
  const fixed = [...document.querySelectorAll('[data-solid]')].filter(e => !main.contains(e) && pinned(e)).map(e => box(e, 0)).filter(b => b.w && b.h)
  const most = maxScroll()
  places = list.map((s, i) => clamp(Math.round(s.top - (parseFloat(getComputedStyle(sections[i]).scrollMarginTop) || 0)), 0, most))
  world.layout({ w, h, dpr, docH, sections: list, fixed })
  if (shift) main.style.transform = `translateY(${shift.toFixed(2)}px)`
  locate(); wake()
}

/** 1.5 is halfway from About to Expertise. A section taller than the screen stays whole while it fills it. */
function where(y) {
  let at = 0
  for (let i = 1; i < places.length; i++) {
    const span = Math.min(H, places[i] - places[i - 1])
    at += span > 0 ? clamp((y - places[i] + span) / span, 0, 1) : +(y >= places[i])
  }
  return at
}

function locate() {
  input.scroll = scrollY; input.at = where(scrollY)
  const id = ids[Math.round(input.at)]
  if (id === now) return
  now = id; root.dataset.now = id
  for (const a of document.querySelectorAll('nav a[href^="#"]')) a.getAttribute('href') === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
  if (!ready) return
  if (!passage.going) { address(); world.event('arrive', { id, index: ids.indexOf(id), by: 'scroll' }) }
}

/** The address follows the page, except while something is on its way. */
function address() { if (location.hash.slice(1) !== now && !(now === ids[0] && !location.hash)) history.replaceState(history.state, '', '#' + now) }

// ---- the words have weight too: a hard landing jolts them, and they settle -------------------

// The menu is the bed everything comes down on, so it takes the blow too: down only, as nothing lies under it to lift it.
const jolt = { y: 0, v: 0 }, bed = nav && getComputedStyle(nav).position === 'fixed' ? nav : null
function kick(v) { if (!calm.matches) { jolt.v = clamp(jolt.v + v, -420, 420); wake() } }
function settle(dt) {
  if (!jolt.y && !jolt.v) return
  jolt.v += (-1500 * jolt.y - 38 * jolt.v) * dt; jolt.y = clamp(jolt.y + jolt.v * dt, -12, 12)
  if (Math.abs(jolt.y) < .08 && Math.abs(jolt.v) < 3) jolt.y = jolt.v = 0
}

// ---- the loop -----------------------------------------------------------------------------

function wake(t = .6) { busy = Math.max(busy, t); if (!raf && ready && !document.hidden && !calm.matches) { last = performance.now(); acc = 0; seen = scrollY; raf = requestAnimationFrame(frame) } }

function frame(t) {
  raf = 0
  const dt = Math.min(.1, Math.max(0, (t - last) / 1000)) * window.study.speed; last = t; acc += dt; busy -= dt
  const y = scrollY, y0 = seen, n = Math.min(MOST, Math.floor(acc / STEP)), k = 1 - Math.exp(-dt / .05)
  if (passage.jumped()) { input.vel = 0; seen = y } else if (dt > 0) input.vel += ((y - y0) / dt - input.vel) * k
  if (Math.abs(input.vel) < 1) input.vel = 0
  const went = passage.going, from = passage.jumped(true) ? y : y0
  const px = pointer.x, py = pointer.y
  for (let i = 1; i <= n; i++) {
    pointer.x = px + (hand.x - px) * i / n; pointer.y = py + (hand.y - py) * i / n
    input.scroll = from + (y - from) * i / n; input.at = where(input.scroll)
    pointer.still += STEP; if (pointer.down) pointer.held += STEP
    if (pointer.still > .03) { const d = Math.exp(-STEP / .045); pointer.vx *= d; pointer.vy *= d; if (Math.hypot(pointer.vx, pointer.vy) < 2) pointer.vx = pointer.vy = 0 }
    passage.step(STEP, input); settle(STEP); world.step(STEP, input)
  }
  acc = n === MOST ? 0 : acc - n * STEP
  if (n) seen = y
  if (went && !passage.going) { address(); remember() }
  main.style.transform = jolt.y ? `translateY(${jolt.y.toFixed(2)}px)` : ''
  if (bed) bed.style.transform = jolt.y > .1 ? `translateY(${(jolt.y * .8).toFixed(2)}px)` : ''
  input.scroll = y; input.at = where(y) // the words are where the browser has them now
  world.draw(input); passage.draw()
  if (busy > 0 || pointer.down || passage.going || input.vel || jolt.y || jolt.v || world.state().awake) { if (!document.hidden) raf = requestAnimationFrame(frame) }
}

/** Without motion the world is one composed picture for wherever the page is. */
function still() { input.vel = 0; input.from = input.to = input.t = null; locate(); world.draw(input) }

// ---- going somewhere ------------------------------------------------------------------------

const linkTo = i => [...document.querySelectorAll(`a[href="#${ids[i]}"]`)].find(a => { const r = a.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight })

/** Just under a link's letters, below the finger if that is what pressed it. */
function under(el, x) { const r = el?.getBoundingClientRect(); if (!r) return null
  const n = nav?.contains(el) && getComputedStyle(nav).position === 'fixed' ? nav.getBoundingClientRect() : r // a fixed menu gives way at its edge
  return { x: clamp(x ?? r.left + r.width / 2, r.left, r.right), y: n.top + n.height / 2 > innerHeight / 2 ? n.top - 2 : n.bottom + 4 } }

/** `spot` is where the ground gives way, `y` a place other than the section's start (going back in history). */
function go(id, { spot, push = true, focus = false, y } = {}) {
  const i = ids.indexOf(id); if (i < 0) return
  if (push) { remember(); if (location.hash !== '#' + id) history.pushState({ y: places[i] }, '', '#' + id) }
  const arrive = () => { if (focus && i) { // home has nothing to tab to, so there the menu keeps the focus
    sections[i].tabIndex = -1; sections[i].focus({ preventScroll: true }) } }
  const target = clamp(y ?? places[i], 0, maxScroll())
  if (calm.matches || document.hidden || !ready) { passage?.clear(); scrollTo({ top: target, behavior: 'instant' }); seen = target; if (ready) still(); arrive(); return }
  if (!passage.going && Math.abs(scrollY - target) < 4) { world.event('impact', { ...at(spot, i), strength: .35, v: .35, kind: 'knock' }); kick(90); arrive(); wake(); return }
  const from = clamp(Math.round(where(scrollY)), 0, ids.length - 1)
  if (from === i && !passage.going) { scrollTo({ top: target, behavior: 'smooth' }); arrive(); return } // the same ground: just go back up it
  const before = document.activeElement
  passage.go({ ...at(spot, i), from, to: i, back: () => before?.focus?.({ preventScroll: true }), id, top: target, arrive })
  wake()
}
const at = (spot, i) => spot || under(linkTo(i)) || { x: innerWidth / 2, y: innerHeight * .4 }

let saving = 0
const remember = () => { clearTimeout(saving); if (!passage?.going) history.replaceState({ ...history.state, y: scrollY }, '') }

document.addEventListener('click', e => {
  const a = passage?.linkAt(e.clientX, e.clientY) || e.target.closest?.('a[href^="#"]')
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const id = a.getAttribute('href').slice(1); if (!ids.includes(id)) return
  e.preventDefault()
  const keys = e.detail === 0
  go(id, { spot: under(a, keys ? null : e.clientX), focus: true })
})
addEventListener('popstate', e => go(ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : ids[0], { push: false, focus: true, y: e.state?.y }))
addEventListener('scroll', () => {
  if (!ready) return
  if (calm.matches) still(); else { locate(); wake() }
  clearTimeout(saving); saving = setTimeout(remember, 250)
}, { passive: true })
addEventListener('pagehide', remember)

// ---- the visitor ----------------------------------------------------------------------------

const words = t => !(t instanceof Element) || t.closest('a, button, input, [data-solid], [tabindex="0"]')
let holding = false

function track(e) {
  const t = e.timeStamp, dt = (t - lastMove) / 1000, x = e.clientX, y = e.clientY
  if (pointer.on && dt > 0 && dt < .12) {
    const k = 1 - Math.exp(-dt / .03)
    pointer.vx += (clamp((x - hand.x) / dt, -9000, 9000) - pointer.vx) * k; pointer.vy += (clamp((y - hand.y) / dt, -9000, 9000) - pointer.vy) * k
  } else if (dt >= .12 || !pointer.on) pointer.vx = pointer.vy = 0
  if (Math.hypot(x - hand.x, y - hand.y) > .5) pointer.still = 0
  if (!pointer.on || !raf) { pointer.x = x; pointer.y = y }
  lastMove = t; hand.x = x; hand.y = y; pointer.on = true; pointer.type = e.pointerType || 'mouse'
}
const spotNow = () => ({ x: pointer.x, y: pointer.y, vx: pointer.vx, vy: pointer.vy, held: pointer.held, type: pointer.type })

const RESTED = 170 // milliseconds
function take(x, y) {
  holding = !!world.grab(x, y)
  if (holding) { root.dataset.holding = ''; world.event('grab', spotNow()) }
  wake()
  return holding
}
function press(x, y, grab = true) {
  pointer.down = true; pointer.held = 0; hand.x = pointer.x = x; hand.y = pointer.y = y
  world.event('press', spotNow())
  if (grab) take(x, y); else wake()
}
function release() {
  if (!pointer.down) return
  pointer.x = hand.x; pointer.y = hand.y
  pointer.down = false; delete root.dataset.holding
  world.event('release', { ...spotNow(), grabbed: holding })
  if (!holding && pointer.held > .45) kick(Math.min(1, pointer.held / 2) * 110)
  pointer.held = 0; holding = false
  if (pointer.type !== 'mouse') { pointer.on = false; pointer.vx = pointer.vy = 0 }
  wake()
}

addEventListener('pointermove', e => { if (!e.isPrimary || calm.matches || !ready) return; track(e); wake() }, { passive: true })
addEventListener('pointerdown', e => {
  if (!e.isPrimary || calm.matches || !ready || e.button) return
  track(e)
  if (e.pointerType === 'touch' || words(e.target)) return wake() // a touch is taken up in touchstart, where scrolling can still be stopped
  press(e.clientX, e.clientY)
})
// a drag on the picture shouldn't select the words around it
addEventListener('mousedown', e => { if (pointer.down && !calm.matches) { e.preventDefault(); getSelection()?.removeAllRanges(); document.activeElement?.blur?.() } })
// A finger that swipes scrolls. One that rests first, or goes sideways, takes hold.
let finger = null
addEventListener('touchstart', e => {
  if (calm.matches || !ready) return
  if (e.touches.length > 1) { finger = null; return release() }
  if (words(e.target)) return
  const t = e.touches[0]; finger = { x: t.clientX, y: t.clientY, t: e.timeStamp }
  pointer.on = true; pointer.type = 'touch'; press(t.clientX, t.clientY, false)
}, { passive: true })
addEventListener('touchmove', e => {
  if (holding) { if (e.cancelable) e.preventDefault(); return }
  passage?.hurry()
  if (!finger || !pointer.down || e.touches.length > 1) return
  const t = e.touches[0], dx = Math.abs(t.clientX - finger.x), dy = Math.abs(t.clientY - finger.y), f = finger; if (dx + dy < 3) return
  finger = null
  if (e.cancelable && (e.timeStamp - f.t > RESTED || dx > dy * 1.3) && take(f.x, f.y)) e.preventDefault()
}, { passive: false })
addEventListener('pointerup', e => { if (e.isPrimary) release() })
addEventListener('pointercancel', e => { if (e.isPrimary) release() })
addEventListener('touchend', release); addEventListener('touchcancel', release)
document.addEventListener('pointerleave', () => { pointer.on = false; pointer.vx = pointer.vy = 0; wake() })
addEventListener('blur', release)
addEventListener('contextmenu', e => { if (holding) e.preventDefault() })
addEventListener('wheel', () => passage?.hurry(), { passive: true })
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (passage?.going) passage.escape(); else release() }
  else if (/^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/.test(e.key)) passage?.hurry()
})

// ---- starting, and starting again -------------------------------------------------------------

function start() {
  cancelAnimationFrame(raf); raf = 0; passage?.clear()
  if (world) { const fresh = canvas.cloneNode(false); canvas.replaceWith(fresh); canvas = fresh }
  world = createWorld(canvas, { reduced: calm.matches })
  world.onimpact = strength => kick(clamp(strength, 0, 1) * 260) // the world may say when something heavy lands
  passage = createPassage({ canvas, world, kick, input, wake })
  measure()
  if (calm.matches) still()
}

history.scrollRestoration = 'manual'
start()
const first = () => {
  const id = location.hash.slice(1), y = history.state?.y
  const top = y ?? places[Math.max(0, ids.indexOf(id))]
  if (top || scrollY) scrollTo({ top: clamp(top, 0, maxScroll()), behavior: 'instant' })
  seen = scrollY; locate()
}
first(); ready = true
if (calm.matches) still(); else wake(1)

let touched = false // once the visitor has moved, a late font mustn't move them back
for (const k of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(k, () => { touched = true }, { once: true, passive: true })
const again = () => { const i = Math.round(input.at), off = scrollY - places[i]; measure(); if (!touched) first(); else if (Math.abs(off) < 4) scrollTo({ top: places[i], behavior: 'instant' }); seen = scrollY; if (calm.matches) still(); else wake() }
let later = 0
const soon = () => { clearTimeout(later); later = setTimeout(again, 60) }
document.fonts?.ready.then(again); addEventListener('load', again); addEventListener('resize', () => { passage.clear(); soon() })
new ResizeObserver(() => { if (Math.abs(root.scrollHeight - docH) > 1) soon() }).observe(main)
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; release(); passage.clear() } else wake() })
calm.addEventListener('change', () => { start(); if (!calm.matches) wake(1) })

window.study = {
  state: () => ({ ...world.state(), running: !!raf, passage: passage.going, slip: passage.last, now, at: +input.at.toFixed(3) }),
  go,
  speed: 1, // 0.1 plays everything ten times slower, to look at it
}
