// Pull, unsettled: the loop, scrolling, input, history and reduced motion. The picture is world.js, the ride between sections is passage.js.
import { createPassage } from './passage.js'

const DT = 1 / 120, MOST = 12                      // the fixed step, and the most of them one frame may catch up
const root = document.documentElement, canvas = document.getElementById('world')
const sections = [...document.querySelectorAll('main > section[id], main section[id]')].filter((s, i, all) => all.indexOf(s) === i)
const ids = sections.map(s => s.id), calm = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const instant = top => scrollTo({ top, left: 0, behavior: 'instant' })
history.scrollRestoration = 'manual'
for (const s of sections) if (!s.hasAttribute('tabindex')) s.tabIndex = -1

let world = null
try { world = (await import('./world.js')).createWorld(canvas, { reduced: calm.matches }) } catch (e) { console.error('The picture could not start:', e) }
const tell = (name, data) => { try { world?.event?.(name, data) } catch (e) { console.error(e) } }

const pointer = { on: false, free: true, type: 'mouse', x: 0, y: 0, vx: 0, vy: 0, down: false, held: 0, still: 0 }
const input = { scroll: scrollY, vel: 0, at: 0, within: 0, from: null, to: null, t: null, pointer }
const passage = createPassage({ canvas, world, input, tell })

/* ---------- where everything is ---------- */
let w = 0, h = 0, view = 0, end = 0, spots = [], ready = false, now = 0

function measure() {
  const y = scrollY, area = el => { const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + y, w: r.width, h: r.height } }
  const shown = r => r.w > 0 && r.h > 0
  w = canvas.clientWidth || innerWidth; h = canvas.clientHeight || innerHeight; view = innerHeight
  const docH = root.scrollHeight, dpr = Math.min(devicePixelRatio || 1, 2)
  end = Math.max(0, docH - view)
  spots = sections.map(s => { const r = area(s); return { id: s.id, top: r.y, height: r.h, solids: [...s.querySelectorAll('[data-solid]')].map(e => ({ ...area(e), el: e.matches('.hold') ? e.parentElement : e })).filter(shown) } })
  const fixed = [...document.querySelectorAll('[data-solid]')].filter(e => !sections.some(s => s.contains(e)))
    .map(e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }).filter(shown)
  const cw = Math.round(w * dpr), ch = Math.round(h * dpr)
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
  world?.layout?.({ w, h, view, dpr, docH, sections: spots, fixed })
}

/** The scroll at which section `i` has arrived. */
const stop = i => Math.min(spots[i].top, end)
/** The place among the sections: whole while one fills the screen, on the move while the border to the next crosses it. */
function placeAt(y) {
  for (let i = spots.length - 1; i > 0; i--) {
    const b = stop(i); if (y >= b - .5) return i
    const a = Math.max(stop(i - 1), b - view)
    if (y > a) { const f = (y - a) / Math.max(1, b - a); return i - 1 + f * f * (3 - 2 * f) }
  }
  return 0
}

let written = 0
function settleAddress() {                          // the address follows you, without adding steps to Back
  clearTimeout(written)
  written = setTimeout(() => {
    if (passage.active || !spots.length) return
    const url = now ? '#' + ids[now] : location.pathname + location.search
    history.replaceState({ y: scrollY }, '', url)
  }, 180)
}
const links = [...document.querySelectorAll('nav a[href^="#"], a[data-menu][href^="#"]')]
function follow() {                                 // read the scroll, and say which section this is
  input.scroll = scrollY
  if (!spots.length) return
  input.at = placeAt(input.scroll)
  const k = Math.round(input.at), s = spots[k]
  input.within = clamp((input.scroll + view / 2 - s.top) / Math.max(1, s.height), 0, 1)
  if (calm.matches) input.at = k
  if (k !== now || !root.dataset.now) {
    now = k; root.dataset.now = ids[k]
    for (const a of links) if (a.hash === '#' + ids[k]) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current')
  }
}

/* ---------- the loop ---------- */
let raf = 0, paused = false, last = 0, owed = 0, tick = 0, stirred = 0, seenScroll = scrollY
function step() {
  // the scroll arrives once a frame; between frames its speed is what is left of it
  const p = pointer
  if (p.down) p.held += DT
  p.still += DT
  if (p.still > .04) { const k = Math.exp(-DT * 14); p.vx *= k; p.vy *= k }
  passage.step(DT)
  world?.step?.(DT, input)
}
function frame(t) {
  raf = requestAnimationFrame(frame)
  const took = Math.min(.1, Math.max(0, (t - last) / 1000)); last = t
  follow()
  if (took > 0) { const v = (input.scroll - seenScroll) / took; input.vel += (v - input.vel) * (1 - Math.exp(-took * 18)); if (Math.abs(input.vel) < 1) input.vel = 0 }
  seenScroll = input.scroll
  owed += took; let n = 0
  while (owed >= DT && n < MOST) { step(); owed -= DT; n++ }
  if (n === MOST) owed = 0
  world?.draw?.(input); passage.draw()
  if (++tick % 20 === 0 && t - stirred > 900 && !passage.active && !pointer.down && world?.state?.().awake === false) sleep()
}
function sleep() { cancelAnimationFrame(raf); raf = 0; input.vel = 0 }
function wake() {
  stirred = performance.now()
  if (raf || paused || !ready || document.hidden || calm.matches) return
  last = performance.now(); owed = 0; raf = requestAnimationFrame(frame)
}
let queued = 0
function still() {                                  // for visitors who ask for no motion: the finished picture, once
  if (queued || !ready) return
  queued = requestAnimationFrame(() => { queued = 0; follow(); input.vel = 0; world?.step?.(DT, input); world?.settle?.(); world?.draw?.(input) })
}
const refresh = () => calm.matches ? still() : wake()

/* ---------- going somewhere ---------- */
function arrive(id, y, { push, focus }) {           // the move itself; the passage calls it while the screen is covered
  const i = ids.indexOf(id)
  if (push) {
    history.replaceState({ y: scrollY }, '', location.href)
    if (location.hash !== '#' + id) history.pushState({ y: y ?? stop(i) }, '', '#' + id)
  }
  instant(y ?? stop(i)); mine = scrollY; seenScroll = scrollY; input.vel = 0
  if (focus) sections[i].focus({ preventScroll: true })
  follow(); settleAddress(); refresh()
}
let mine = -1                                       // where we last put the scroll ourselves
/** To section `id`. `from` is the link that was pressed, if there was one. */
function go(id, { link, push = true, focus = true, y } = {}) {
  const i = ids.indexOf(id); if (i < 0 || !ready) return
  const how = { push, focus }, goal = y ?? stop(i)
  if (calm.matches || document.hidden) { passage.finish(); return arrive(id, y, how) }
  if (!passage.active && i === now) {               // already here: no ride, just back to its beginning
    if (Math.abs(scrollY - goal) < 3) return arrive(id, y, how)
    if (push) history.replaceState({ y: goal }, '', '#' + id)
    if (focus) sections[i].focus({ preventScroll: true })
    return scrollTo({ top: goal, behavior: 'smooth' })
  }
  let r = (link ?? links.find(a => a.hash === '#' + id))?.getBoundingClientRect()
  if (!r || !r.width || r.bottom < 0 || r.top > view) r = { left: w / 2, top: view * .6, width: 0, height: 0 }
  wake()
  passage.start({ id, from: ids[now], link, x: r.left + r.width / 2, y: r.top + r.height / 2, jump: () => arrive(id, y, how) })
}

document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const a = e.target.closest?.('a[href^="#"]'); if (!a || !ids.includes(a.hash.slice(1))) return
  e.preventDefault(); go(a.hash.slice(1), { link: a })
})
addEventListener('popstate', e => {
  const id = location.hash.slice(1) || ids[0]; if (!ids.includes(id)) return
  const y = e.state?.y
  if (Math.abs(scrollY - (y ?? stop(ids.indexOf(id)))) < 3) return refresh()
  if (ids.indexOf(id) === now && !passage.active) { instant(y ?? stop(now)); return refresh() }
  go(id, { push: false, y })
})
addEventListener('scroll', () => {
  if (Math.abs(scrollY - mine) > 2) { mine = -1; if (passage.active && passage.state().time > .2) passage.release(); settleAddress() }
  refresh()
}, { passive: true })
addEventListener('wheel', () => { if (passage.active) passage.release(); wake() }, { passive: true })
addEventListener('keydown', e => { if (e.key === 'Escape' && passage.active) passage.release(); wake() })

/* ---------- the visitor's hand ---------- */
let held = false, maybe = null, waiting = 0, pressed = false, lastMove = 0, id0 = null
const free = t => !t?.closest?.('a, button, input, summary, [data-solid], nav')   // the words keep their own behaviour
const grabs = (x, y) => { try { return !!world?.grab?.(x, y) } catch (e) { console.error(e); return false } }
function press() { clearTimeout(waiting); waiting = 0; if (pressed) return; pressed = true; pointer.down = true; pointer.held = 0; tell('press', { x: pointer.x, y: pointer.y }) }
function cursor(state) {
  if (state) root.dataset.grab = state; else delete root.dataset.grab
  root.style.cursor = state === 'held' ? 'grabbing' : state === 'over' ? 'grab' : ''
}
function move(e) {
  const t = e.timeStamp, dt = (t - lastMove) / 1000, dx = e.clientX - pointer.x, dy = e.clientY - pointer.y
  if (!pointer.on || dt > .25) { pointer.vx = pointer.vy = 0 }
  else if (dt > .001) { const k = 1 - Math.exp(-dt * 40); pointer.vx += (clamp(dx / dt, -9000, 9000) - pointer.vx) * k; pointer.vy += (clamp(dy / dt, -9000, 9000) - pointer.vy) * k }
  if (dt > .001 || !pointer.on) lastMove = t
  if (Math.hypot(dx, dy) > .5 || !pointer.on) pointer.still = 0
  pointer.on = true; pointer.type = e.pointerType || 'mouse'; pointer.free = free(e.target); pointer.x = e.clientX; pointer.y = e.clientY
}
function letGo(e) {
  maybe = null
  if (waiting) { if (e?.type === 'pointerup') press(); clearTimeout(waiting); waiting = 0 }   // a tap is a press and a release at once
  if (pressed || held) tell('release', { x: pointer.x, y: pointer.y, vx: pointer.vx, vy: pointer.vy, held: pointer.held })
  pressed = held = false; pointer.down = false; id0 = null; cursor('')
  if (pointer.type !== 'mouse') pointer.on = false
}
addEventListener('pointermove', e => {
  if (!e.isPrimary || calm.matches) return
  move(e); wake()
  if (pointer.type === 'mouse' && !held && !pointer.down) cursor(!passage.active && free(e.target) && world?.over?.(e.clientX, e.clientY) ? 'over' : '')
}, { passive: true })
addEventListener('pointerdown', e => {
  if (calm.matches) return
  if (!e.isPrimary) { if (held) letGo(); return }     // a second finger means zoom, not hold
  if (e.pointerType === 'mouse' && e.button) return
  pointer.on = pointer.on && e.pointerType === 'mouse'; move(e); wake(); id0 = e.pointerId
  if (passage.active && e.pointerType !== 'mouse' && !e.target.closest?.('a[href^="#"]')) passage.release()
  if (e.pointerType === 'mouse') { if (!hold(e)) press(); return }
  maybe = { x: e.clientX, y: e.clientY, target: e.target }
  waiting = setTimeout(() => { if (!hold()) press() }, 150)   // a finger that is about to scroll neither presses nor takes hold
})
/** Take hold of the mass under the pointer, if there is one. */
function hold(e = pointer) {
  const target = e.target ?? maybe?.target; maybe = null
  if (held || passage.active || !free(target) || !grabs(pointer.x, pointer.y)) return false
  held = true; press(); tell('grab', { x: pointer.x, y: pointer.y }); cursor('held'); return true
}
// Fingers: a swipe up or down always scrolls, wherever it starts. Resting on a mass, or pulling it sideways, takes hold of it; sideways over the ground is a sweep.
root.style.touchAction = 'pan-y pinch-zoom'
addEventListener('mousedown', e => { if (held) e.preventDefault() })                                   // no text selection while dragging a mass
addEventListener('touchmove', e => {
  if (maybe && e.touches.length === 1) {
    const dx = Math.abs(e.touches[0].clientX - maybe.x), dy = Math.abs(e.touches[0].clientY - maybe.y)
    if (dy > 6 && dy >= dx) { maybe = null; clearTimeout(waiting); waiting = 0 } else if (dx > 6) hold()
  }
  if (held && e.cancelable) e.preventDefault()
}, { passive: false })
addEventListener('contextmenu', e => { if (held) e.preventDefault() })
addEventListener('pointerup', e => { if (e.pointerId === id0) letGo(e) })
addEventListener('pointercancel', e => { if (e.pointerId === id0) letGo(e) })
root.addEventListener('pointerleave', () => { if (!pointer.down) { pointer.on = false; pointer.vx = pointer.vy = 0; cursor(''); wake() } })
addEventListener('blur', () => letGo())

/* ---------- size, tabs and preferences ---------- */
let laid = 0, wide = innerWidth, first = true
function lay() {
  if (!first && innerWidth !== wide && spots.length) {   // a new width moves every line: stay with what was being read
    const s = spots[now], part = (input.scroll - s.top) / Math.max(1, s.height)
    passage.finish(); measure(); const n = spots[now]
    instant(clamp(Math.abs(part) < .005 ? n.top : n.top + part * n.height, 0, end)); mine = scrollY
  } else { if (!first && h && canvas.clientHeight !== h) passage.finish(); measure() }
  wide = innerWidth; first = false; follow(); refresh()
}
const soon = () => { clearTimeout(laid); laid = setTimeout(() => { if (passage.active && innerWidth === wide) return soon(); lay() }, 90) }
addEventListener('resize', soon)
document.fonts?.addEventListener?.('loadingdone', soon)
document.addEventListener('visibilitychange', () => { if (document.hidden) { passage.finish(); letGo(); tell('away'); sleep() } else refresh() })
calm.addEventListener('change', () => location.reload())   // the world is made for one or the other

await Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 1200))])
measure()
{ // land where the address says, or exactly where you were before a reload
  const i = ids.indexOf(location.hash.slice(1)), y = history.state?.y
  if (y != null || i > 0) instant(y ?? stop(i))
  mine = scrollY; seenScroll = scrollY
}
follow(); first = false; ready = true
world?.step?.(DT, input); world?.settle?.(); world?.draw?.(input)      // the first picture is a finished one
new ResizeObserver(soon).observe(document.querySelector('main') ?? document.body)
root.dataset.ready = ''
refresh()

window.study = {
  go: id => go(id),
  pause() { paused = true; sleep() }, play() { paused = false; wake() },               // by hand, for looking closely
  step(n = 1) { follow(); while (n--) step(); world?.draw?.(input); passage.draw(); return passage.state() },
  state: () => ({ awake: false, ms: 0, ...world?.state?.(), bad: (world?.state?.().bad ?? 0) + passage.bad(), running: !!raf, now: ids[now], at: +input.at.toFixed(3), passage: passage.state() }),
  input, passage
}
