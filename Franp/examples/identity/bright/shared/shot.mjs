// node shot.mjs <team> <outdir> [WxH] [script.json]
// Opens a version in Chromium, plays a script, saves pictures, and prints errors and world.state(). At most three run at once.
// script: [["go","about"],["wait",900],["shot","about"],["move",400,500],["drag",400,500,700,300],["press",600,500],["scroll",900],["key","Tab"],["eval","1+1"]]
import { createRequire } from 'module'; import fs from 'fs'; import os from 'os'; import path from 'path'
const require = createRequire('/opt/node22/lib/node_modules/'); let pw; try { pw = require('playwright') } catch { pw = createRequire(import.meta.url)('playwright') }
const [, , team, out, size = '1280x800', file] = process.argv, [w, h] = size.split('x').map(Number), touch = w < 700; fs.mkdirSync(out, { recursive: true })
const ids = ['home', 'about', 'expertise', 'skills', 'projects', 'contact']
const script = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : [['wait', 1200], ...ids.flatMap(i => [['go', i], ['wait', 2600], ['shot', i]])]
const nap = t => new Promise(r => setTimeout(r, t)); let slot
for (let n = 0; slot === undefined && n < 600; n++) { for (const k of [0, 1, 2]) { const f = path.join(os.tmpdir(), 'bright-slot-' + k); try { if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs > 120000) fs.unlinkSync(f); fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); slot = f; break } catch {} } if (slot === undefined) await nap(500) }
const free = () => { try { fs.unlinkSync(slot) } catch {} }; process.on('exit', free); const kill = setTimeout(() => { console.log('TIMEOUT'); process.exit(1) }, 100000)
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' }), p = await c.newPage(); p.setDefaultTimeout(8000)
const seen = new Set(), say = (k, m) => { if (!seen.has(m)) { seen.add(m); console.log(k, m) } }
p.on('pageerror', e => say('ERROR', e.message)); p.on('console', m => m.type() === 'error' && say('CONSOLE', m.text())); p.on('requestfailed', r => say('FAILED', r.url()))
await p.goto(`http://localhost:5190/examples/identity/bright/${team}/index.html`); await p.waitForTimeout(600)
for (const [k, ...a] of script) try {
  if (k === 'go') { const l = p.locator(`a[href="#${a[0]}"]`).filter({ visible: true }).first(); if (await l.count()) await l.click(); else await p.evaluate(i => { location.hash = i }, a[0]) }
  else if (k === 'wait') await p.waitForTimeout(a[0]); else if (k === 'shot') await p.screenshot({ path: path.join(out, `${a[0]}-${w}.png`) })
  else if (k === 'move') await p.mouse.move(a[0], a[1], { steps: a[2] || 12 }); else if (k === 'press') { if (touch) await p.touchscreen.tap(a[0], a[1]); else { await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.waitForTimeout(a[2] || 60); await p.mouse.up() } }
  else if (k === 'drag') { await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(a[2], a[3], { steps: a[4] || 16 }); if (a[5]) await p.waitForTimeout(a[5]); await p.mouse.up() }
  else if (k === 'scroll') await p.mouse.wheel(0, a[0]); else if (k === 'key') await p.keyboard.press(a[0]); else if (k === 'eval') console.log('eval', JSON.stringify(await p.evaluate(a[0])))
} catch (e) { console.log('STEP', k, a.join(' '), e.message.split('\n')[0]) }
console.log('state', JSON.stringify(await p.evaluate(() => window.study?.state?.() ?? null)), 'sideways', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth))
await b.close(); clearTimeout(kill); free()
