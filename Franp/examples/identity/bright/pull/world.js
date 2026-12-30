// The world of "Pull": a few huge cut masses with weight, and the long painted ground they pull at.
//
// Everything here is simulated in viewport pixels, except the ground, which belongs to the page and scrolls with the words.
// - A mass is a body (place, speed, angle, spin) with a soft edge: N radii round its centre, each with its own speed, held by a spring to
//   its cut shape, by its neighbours, and by the pressure of what's inside, so what is squeezed on one side swells on the other.
// - The masses pull each other. The poses in POSTERS are where those pulls balance; move one and the balance is gone for all of them.
// - The words are solid: no edge and no line may enter the rectangles that layout() is given.
// - The ground is a stack of colours. Between them lie heavy lines, strings under tension that every mass pulls towards itself.

const TAU = Math.PI * 2, N = 192, STEP = TAU / N;
const SKY = '#329bc3', GOLD = '#f8b51e', RUST = '#bc411f', INK = '#101415', WHITE = '#e4e6de', KHAKI = '#c7c29a', TEAL = '#13949e';
const IDS = ['home', 'about', 'expertise', 'skills', 'projects', 'contact'];

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const seeded = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- the cut shapes ---------------------------------------------------------------------------------------------------------------------
// Corners of paper shapes, about 1 from the middle. `cut` is how tightly the edge turns at a corner.
const CUTS = {
  sky:   { fill: SKY,   seed: 11, pts: [[-1.02, -.30], [-.62, -.86], [.10, -1.02], [.86, -.72], [1.04, .10], [.66, .80], [-.06, .92], [-.50, .62], [-.80, .34]] },
  gold:  { fill: TEAL,  seed: 23, pts: [[-.98, .06], [-.80, -.66], [-.16, -.90], [.46, -1.0], [.98, -.44], [.92, .34], [.44, .94], [-.34, .90], [-.78, .60]] },
  rust:  { fill: INK,   seed: 37, pts: [[-1.02, -.20], [-.50, -.92], [.52, -.98], [1.02, -.42], [.90, .50], [.16, .96], [-.86, .62]] },
  white: { fill: WHITE, seed: 41, pts: [[-1.10, -.34], [.20, -.70], [1.10, -.52], [1.0, .30], [-.05, .66], [-1.02, .50]] },
  khaki: { fill: GOLD,  seed: 59, pts: [[-1.0, -.52], [.30, -.98], [1.02, -.30], [.62, .86], [-.62, .72]] },
  black: { fill: RUST,  seed: 67, pts: [[-1.05, -.10], [.10, -.74], [1.08, -.46], [.60, .70], [-.40, .74]] },
};
const ORDER = ['gold', 'white', 'khaki', 'sky', 'black', 'rust'];       // back to front

function cut({ pts, seed }) {            // a smooth curve through the corners, measured by angle, with the unevenness of a hand
  const rnd = seeded(seed), n = pts.length, line = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(k => pts[(i + k + n) % n]);
    for (let k = 0; k < 40; k++) { const t = k / 40, h = j => .42 * (c[j] - a[j]) * (t * t * t - 2 * t * t + t) + .42 * (d[j] - b[j]) * (t * t * t - t * t) + b[j] * (2 * t * t * t - 3 * t * t + 1) + c[j] * (3 * t * t - 2 * t * t * t); line.push([h(0), h(1)]); }
  }
  const r = new Float64Array(N), waves = [5, 9, 14, 23, 34].map((f, i) => [f, [.009, .008, .006, .0035, .002][i] * (.7 + rnd() * .6), rnd() * TAU]);
  let k = 0; const ang = line.map(([x, y]) => Math.atan2(y, x)), L = line.length;
  for (let i = 0; i < N; i++) {
    const t = wrap(i * STEP); let best = 1;
    for (k = 0; k < L; k++) { const a = wrap(ang[k] - t), b = wrap(ang[(k + 1) % L] - t); if (a <= 0 && b > 0 && b - a < 1) { const u = -a / (b - a), p = line[k], q = line[(k + 1) % L]; best = Math.hypot(mix(p[0], q[0], u), mix(p[1], q[1], u)); break; } }
    r[i] = best + waves.reduce((s, [f, a, p]) => s + a * Math.sin(f * t + p), 0);
  }
  const line2 = new Float64Array(N), w = [1, 2, 3, 7, 13].map((f, i) => [f, [.34, .26, .2, .1, .07][i], rnd() * TAU]);   // how thick the oilstick lies along the edge
  for (let i = 0; i < N; i++) line2[i] = clamp(.62 + w.reduce((s, [f, a, p]) => s + a * Math.sin(f * i * STEP + p), 0), .2, 1.45);
  return { r, ink: line2 };
}

// ---- the six pictures ---------------------------------------------------------------------------------------------------------------------
// wide: x runs from the edge of the words (0) to the edge of the screen on the free side (1); y in screen heights; r in units of the free space.
// home is measured over the whole screen. tall (phones): x in screen widths, y and r in units of the gap between words they live in.
// Each entry: [x, y, r, angle]. A mass that isn't named waits outside.
const POSTERS = {
  home: { lead: 'sky', press: 1, balance: 0, apart: 1,
    wide: { sky: [.24, 0, 1, .3], rust: [1, .4, .3, .5] },                 // placed by the words themselves, in pose()
    tall: { sky: [.95, .22, .86, .3], rust: [.0, 1.02, .46, .5] } },
  about: { lead: 'gold', press: 0, balance: 0, cross: 1, turn: .8,
    wide: { gold: [.82, .15, .62, .2], rust: [.76, .85, .60, 2.2] },
    tall: { gold: [.16, .36, .62, .2], rust: [.86, .60, .60, 2.2] } },
  expertise: { lead: 'rust', press: 0, balance: 0, turn: .1,
    wide: { gold: [.72, .46, .98, .9], rust: [1.04, .47, .665, 2.6] },
    tall: { gold: [.60, .36, 1.0, .9], rust: [.38, .02, .82, 2.6] } },
  skills: { lead: 'sky', press: 1, balance: 1,
    wide: { sky: [.80, .86, .66, 1.2], rust: [.34, .27, .27, .4], white: [.92, .13, .30, -.25], khaki: [.62, .06, .13, .4], black: [.27, .575, .125, .2] },
    tall: { sky: [.74, .70, .60, 1.2], rust: [.14, .40, .28, .4], white: [.62, .02, .26, -.2], khaki: [.30, .10, .12, .4], black: [.10, .86, .11, .2] } },
  projects: { lead: 'sky', press: 1, balance: .3,
    wide: { sky: [], gold: [], rust: [] }, tall: { sky: [], gold: [], rust: [] } },
  contact: { lead: 'gold', press: 1, balance: 0, one: 1,
    wide: { gold: [.80, .62, .72, .5], rust: [.92, .88, .52, .6], white: [.50, .46, .24, 1.0], khaki: [.84, .24, .12, .7], black: [.34, .78, .12, .9] },
    tall: { gold: [.60, .52, .66, .5], rust: [.84, .74, .48, .6], white: [.42, .32, .22, 1.0], khaki: [.76, .18, .10, 1.2], black: [.24, .66, .09, .2] } },
};
const GROUND = { home: TEAL, about: SKY, expertise: WHITE, skills: TEAL, projects: WHITE, contact: SKY };
const TRIO = ['sky', 'gold', 'rust'];                                    // Eidolon, Eidolon Desktop, HalGPT

export function createWorld(canvas, { reduced = false } = {}) {
  const g = canvas.getContext('2d', { alpha: false });
  let W = 1280, H = 800, dpr = 1, tall = false, M = 40, sections = [], fixed = [], bands = [], ready = false;
  let clock = 0, idle = 0, calm = 0, bad = 0, ms = 0, spent = 0, last = null, scrollAt = null, press = 1, balance = 0, cross = 0, one = 0, apart = 0, opening = 0, bloom = 1, hang = null, there = false, lent = null, held = null, kick = 0;
  const ptr = { x: 0, y: 0, w: 0, vx: 0, vy: 0, on: false, deaf: null, px: 0, py: 0, sx: 0, sy: 0, len: 0, gain: 0 };

  const bodies = ORDER.map((name, i) => { const c = cut(CUTS[name]); return { name, fill: CUTS[name].fill, shape: c.r, ink: c.ink, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, size: 100, m: 1, base: new Float64Array(N).fill(100), low: 1, wait: i % 2 ? -1 : 1, left: 1, hx: 0, hy: 0, ha: 0, hr: 100, r: new Float64Array(N).fill(100), v: new Float64Array(N), lim: new Float64Array(N), px: new Float64Array(N), py: new Float64Array(N), qx: new Float64Array(N), qy: new Float64Array(N), set: false }; });
  const by = Object.fromEntries(bodies.map(b => [b.name, b]));

  // ---- the page, as the world sees it ---------------------------------------------------------------------------------------------------
  function layout(L) {
    W = L.w; H = L.h; dpr = L.dpr || canvas.width / W || 1; fixed = L.fixed || [];
    M = W < 700 ? 16 : 40;
    sections = (L.sections || []).map(s => {
      const solids = (s.solids || []).filter(r => r.w > 0 && r.h > 0);
      return { id: s.id, top: s.top, height: s.height, solids, spots: [], spot: 0, first: solids.length ? Math.min(...solids.map(r => r.y)) : s.top + s.height * .5, end: solids.length ? Math.max(...solids.map(r => r.y + r.h)) : s.top + s.height * .5 };
    });
    const all = sections.flatMap(s => s.solids);
    sections.forEach((s, i) => { s.spots = open(s, i ? Math.max(sections[i - 1].end + M, s.top - H * .1) : 0, i < sections.length - 1 ? Math.max(sections[i + 1].top, s.end + M) : s.top + Math.max(s.height, H)); });
    bands = []; const n = Math.max(9, Math.round(W / 46));
    const lay = (y, fill, seed, amp, thick) => {
      const rnd = seeded(seed), p1 = rnd() * TAU, p2 = rnd() * TAU, tilt = (rnd() - .5) * 1.4, b = { y, fill, thick, n, rest: new Float64Array(n + 1), d: new Float64Array(n + 1), v: new Float64Array(n + 1), lo: new Float64Array(n + 1), hi: new Float64Array(n + 1), w: new Float64Array(n + 1) };
      for (let i = 0; i <= n; i++) {
        const x = i / n * W; let lo = -1e6, hi = 1e6;
        for (const r of all) if (x > r.x - M - 60 && x < r.x + r.w + M + 60) { if (r.y + r.h / 2 < y) lo = Math.max(lo, r.y + r.h + M * .8); else hi = Math.min(hi, r.y - M * .8); }
        b.lo[i] = lo - y; b.hi[i] = hi - y; b.rest[i] = clamp(amp * (tilt * (i / n - .5) + .6 * Math.sin(i / n * 4.1 + p1) + .3 * Math.sin(i / n * 8.7 + p2)), b.lo[i], b.hi[i]); b.w[i] = clamp(.8 + .35 * Math.sin(i * .9 + p1) + .3 * Math.sin(i * .37 + p2), .35, 1.4);
      }
      bands.push(b);
    };
    sections.forEach((s, i) => {
      if (i) { const p = sections[i - 1], lo = p.end + M, hi = s.first - M, y = clamp(s.top + (i === 1 ? H * .05 : -4), Math.min(lo, hi), Math.max(lo, hi)); lay(y, GROUND[s.id] || WHITE, 100 + i * 7, H * .05, 1); }
    });
    ready = true; hang = null; if (!last) last = { scroll: 0, vel: 0, at: 0, pointer: {} }; aim(last); for (const b of bodies) if (!b.set) home(b);
  }

  // ---- where each mass belongs ------------------------------------------------------------------------------------------------------------
  function open(s, y0, y1) {                          // the largest open places between a section's words: where its masses can live
    const R = s.solids.map(r => [r.x - M, r.y - M, r.x + r.w + M, r.y + r.h + M]), xs = [...new Set([0, W, ...R.flatMap(r => [r[0], r[2]])].filter(x => x >= 0 && x <= W))].sort((a, b) => a - b), all = [];
    const need = Math.max(W * .24, 110), tallest = Math.max(H * .16, 90);
    for (let a = 0; a < xs.length; a++) for (let b = a + 1; b < xs.length; b++) {
      const l = xs[a], r = xs[b]; if (r - l < need || l > 0 && r < W) continue; let y = y0; const inWay = R.filter(q => q[0] < r - 1 && q[2] > l + 1).sort((p, q) => p[1] - q[1]);
      for (const q of [...inWay, [0, y1, 0, y1]]) { if (q[1] - y > tallest) all.push({ l, r, t: y, b: q[1] }); y = Math.max(y, q[3]); }
    }
    const worth = q => (q.r - q.l) * Math.min(q.b - q.t, H * 1.1), keep = []; all.sort((p, q) => worth(q) - worth(p));
    for (const q of all) if (!keep.some(k => Math.min(k.b, q.b) - Math.max(k.t, q.t) > .35 * (q.b - q.t))) keep.push(q);
    return keep.length ? keep.sort((p, q) => p.t - q.t) : [{ l: 0, r: W, t: s.top, b: s.top + H * .4 }];
  }
  function choose(s, scroll) {                        // of those, the one with most of itself on the screen
    const size = q => Math.max(0, Math.min(q.b, scroll + H) - Math.max(q.t, scroll)) * (q.r - q.l); let best = s.spot, most = size(s.spots[best] || s.spots[best = 0]) * 1.25 + 1; s.spots.forEach((q, i) => { const v = size(q); if (v > most) { most = v; best = i; } }); s.spot = best;
  }
  function frame(s, scroll) {                         // its place on the screen; one taller than the screen stays put while the words go by
    if (s.id === 'home') return { l: 0, r: W, y: -scroll, h: H, side: 1, flat: W < H * .9, S: W < H * .9 ? Math.sqrt(W * H) * .72 : W * .57, stuck: false };
    const q = s.spots[s.spot] || s.spots[0], w = q.r - q.l, long = q.b - q.t > H * .92, h = Math.min(q.b - q.t, H), y = long ? clamp(scroll, Math.max(q.t, Math.min(s.top, q.b - H)), Math.max(q.t, q.b - H)) - scroll : q.t - scroll;
    return { l: q.l, r: q.r, y, h, side: q.l <= 0 && q.r < W ? -1 : 1, flat: w > h * 1.15 || q.l <= 0 && q.r >= W, S: Math.sqrt(w * h), stuck: long && Math.abs(y) < 1 };
  }
  function pose(s, name, scroll, within, out) {
    const P = POSTERS[s.id] || POSTERS.home, F = frame(s, scroll), wide = !F.flat, S = F.S, p = (wide ? P.wide : P.tall)[name], X = t => F.side > 0 ? F.l + t * (F.r - F.l) : F.r - t * (F.r - F.l), Y = t => F.y + t * F.h; out.stuck = F.stuck; out.low = p?.[4] || 1; out.tilt = p?.[5] || 0;
    if (!p) {                                         // waiting outside, further out than its own size
      const i = ORDER.indexOf(name), size = S * .4, d = by[name].wait; out.x = d > 0 ? W + size * 1.7 : -size * 1.7; out.y = Y(.1 + .8 * ((i * .37) % 1)); out.a = i; out.r = size; return out;
    }
    let [x, y, r, a] = p;
    if (s.id === 'projects') {                        // the one being read is the heaviest; the others fall in towards it
      const k = clamp(reading(s, scroll, within), 0, 2), i = TRIO.indexOf(name), n = smooth(0, 1, 1 - Math.min(1, Math.abs(i - k))), ways = [[-1.6, -1.6, .9], [1.5, 1.5, -1.6], [-.9, 1.5, 1.5]][i];
      const u = Math.min(1, k | 0), t = mix(ways[u], ways[u + 1], k - u), away = (wide ? .60 : .66) * (1 - n), sx = S / (F.r - F.l), sy = S / F.h;
      r = mix(.34, wide ? .53 : .46, n); a = i * 1.3 + k * .9; const w = wide ? t : t - 1.3; x = (wide ? .76 : .5) + Math.cos(w) * away * sx; y = .47 + Math.sin(w) * away * sy;
    }
    if (s.id === 'expertise' && wide && name === 'rust') { const w = F.r - F.l; r = Math.max(r, .9 * w / S); x = (S * .05 + 1.03 * r * S) / w; }     // whatever the screen, only a sliver of the other is left
    if (s.id === 'home' && wide) {                    // one vast mass leans in over the name from the upper left; a small one stands at the right edge, just short of it
      const right = Math.max(...s.solids.map(q => q.x + q.w)) + M, T = s.first - s.top - M - H * .02, cx = .05 * W, cy = T - .21 * W, wa = 1.0 * W, wb = .86 * H - cy, lean = Math.max(0, (cy + wb * .52 - .13 * H) / (.85 * W));
      const ra = Math.max(60, W - right) * .98, rb = H * .25, at = W * 1.01 - ra * .55, sky = by.sky;
      if (name === 'rust' && lent !== sky && sky.set && Math.hypot(sky.x - cx, sky.y - F.y - cy) < W * .25) {      // how low the great one really hangs at that place, pressed by the words as it is; the small one stands under it
        let y = sky.y; while (y < F.y + H && Math.hypot(at - sky.x, y - sky.y) < reach(sky, at, y)) y += 4; const now = y - F.y; hang = hang === null || idle > 50 ? now : hang + (now - hang) * .04;
      }
      const under = hang ?? .16 * H;
      out.a = a;
      if (name === 'sky') { out.x = cx; out.y = F.y + cy; out.r = Math.sqrt(wa * wb); out.low = wb / wa; out.tilt = -lean; } else { out.x = W * 1.01; out.y = F.y + under + rb * .9 - W * .006; out.r = Math.sqrt(ra * rb); out.low = rb / ra; out.tilt = 0; }
      return out;
    }
    out.x = X(x); out.y = Y(y); out.r = r * S; out.a = a;
    if (P.turn) {                                     // the pair swings round its common middle as you read
      const names = Object.keys(P.wide), q = (wide ? P.wide : P.tall), cx = names.reduce((t, k) => t + X(q[k][0]), 0) / names.length, cy = names.reduce((t, k) => t + Y(q[k][1]), 0) / names.length, w = (clamp(within, 0, 1) - .0) * P.turn, c = Math.cos(w), z = Math.sin(w), dx = out.x - cx, dy = out.y - cy;
      out.x = cx + dx * c - dy * z; out.y = cy + dx * z + dy * c; out.a += w;
    }
    return out;
  }
  let marks = null;
  function reading(s, scroll, within) {               // which project is being read, as a number from 0 to 2
    if (!marks || marks.top !== s.top || marks.h !== s.height) { const els = typeof document === 'undefined' ? [] : [...document.querySelectorAll('[data-project]')], y = window.scrollY; marks = { top: s.top, h: s.height, at: els.length === 3 ? els.map(e => { const r = e.getBoundingClientRect(); return [r.top + y, r.bottom + y]; }) : null }; }
    if (!marks.at) return within * 3 - .5;
    const c = scroll + H * .55, m = marks.at; for (let i = 0; i < 2; i++) { const b = (m[i][1] + m[i + 1][0]) / 2, soft = H * .22; if (c < b + soft) return i + smooth(b - soft, b + soft, c); } return 2;
  }
  const A = {}, B = {};
  function aim(input) {
    if (!sections.length) return; const n = sections.length, at = clamp(input.at || 0, 0, n - 1), i = Math.min(n - 1, Math.floor(at)), j = Math.min(n - 1, i + 1), f = smooth(0, 1, at - i), s = sections[i], t = sections[j], sc = input.scroll || 0;
    choose(s, sc); if (f > 0) choose(t, sc);
    const wi = input.within ?? 0, P = POSTERS[s.id], Q = POSTERS[t.id]; tall = !frame(f < .5 ? s : t, sc).stuck;
    for (const b of bodies) {
      const u = (frame(s, sc).flat ? P.tall : P.wide)[b.name], v = f > 0 && (frame(t, sc).flat ? Q.tall : Q.wide)[b.name], q = u && !v ? [s, u] : v && !u ? [t, v] : null;
      if (q) { const F = frame(q[0], sc), d = F.l > 0 ? 1 : F.r < W ? -1 : (q[1][0] ?? .8) > .5 ? 1 : -1; if (d !== b.wait) { b.wait = d; const out = b.hr * 1.7; if (b !== lent && (b.x > W + b.hr || b.x < -b.hr)) { b.x = d > 0 ? W + out : -out; b.vx = 0; } } }     // it waits on the side it will be needed, and goes round out of sight
      pose(s, b.name, sc, wi, A); if (f > 0) { pose(t, b.name, sc, at === j ? wi : 0, B); b.hx = mix(A.x, B.x, f); b.hy = mix(A.y, B.y, f); b.hr = mix(A.r, B.r, f); b.ha = A.a + wrap(B.a - A.a) * f; } else { b.hx = A.x; b.hy = A.y; b.hr = A.r; b.ha = A.a; }
      b.m = (b.hr / (Math.sqrt(W * H) * .5)) ** 2; b.low = mix(A.low, f > 0 ? B.low : A.low, f); b.tilt = mix(A.tilt, f > 0 ? B.tilt : A.tilt, f);
      for (let i = 0; i < N; i++) { const c = Math.cos(i * STEP + b.a - b.tilt), z = Math.sin(i * STEP + b.a - b.tilt); b.base[i] = b.shape[i] * b.hr * (b.low === 1 ? 1 : 1 / Math.sqrt(c * c * b.low + z * z / b.low)); }     // spread out low by its own weight, where a picture asks for it
    }
    press = mix(P.press, Q.press, f); balance = mix(P.balance, Q.balance, f); cross = mix(P.cross || 0, Q.cross || 0, f); one = mix(P.one || 0, Q.one || 0, f); apart = mix(P.apart || 0, Q.apart || 0, f);
  }
  function home(b) { b.x = b.hx; b.y = b.hy; b.a = b.ha; b.vx = b.vy = b.va = 0; for (let i = 0; i < N; i++) { b.r[i] = b.base[i]; b.v[i] = 0; } b.set = true; }

  // ---- the words are solid ----------------------------------------------------------------------------------------------------------------
  const rects = [];
  function wall(scroll, vel) {                        // what is on the screen now, with calm round it; more of it the faster it moves
    rects.length = 0; const lead = Math.min(Math.abs(vel || 0) / 45, 90), up = vel > 0 ? lead : lead * .3, dn = vel > 0 ? lead * .3 : lead;
    for (const s of sections) { if (s.top > scroll + H * 1.6 || s.top + s.height < scroll - H * .6) continue; for (const r of s.solids) { const y = r.y - scroll; if (y < H + 200 && y + r.h > -200) rects.push([r.x - M, y - M - up, r.x + r.w + M, y + r.h + M + dn]); } }
    const h = sections[0]; if (h?.id === 'home' && h.solids.length && scroll < H) { const x0 = Math.min(...h.solids.map(r => r.x)), x1 = Math.max(...h.solids.map(r => r.x + r.w)), y = h.first - scroll, k = Math.min(W, H) * .24; rects.push(W < H * .9 ? [x0 - 42, y - 42, x1 + 42, h.end - scroll + 42, 42] : [x0 - M * 1.7, y - M - H * .02, x1 + M, h.end - scroll + M, k]); }     // the name and its links count as one broad, round thing
    for (const r of fixed) rects.push([r.x - 14, r.y - 14, r.x + r.w + 14, r.y + r.h + 14]);
  }
  function limit(x0, y0, a, out) {                    // how far a mass at x0, y0 may reach in each direction before it meets words
    out.fill(1e5);
    for (const [l, t, r, b, round = M] of rects) {
      if (x0 > l && x0 < r && y0 > t && y0 < b) { out.fill(1); return; }
      const rho = Math.min(round, (r - l) / 2, (b - t) / 2);
      for (let i = 0; i < N; i++) {
        const dx = Math.cos(i * STEP + a), dy = Math.sin(i * STEP + a);
        let n = 0, f = out[i], u = dx ? (l - x0) / dx : (l < x0 ? -1e9 : 1e9), v = dx ? (r - x0) / dx : (r > x0 ? 1e9 : -1e9); if (u > v) { const k = u; u = v; v = k; } n = u; f = Math.min(f, v);
        u = dy ? (t - y0) / dy : (t < y0 ? -1e9 : 1e9); v = dy ? (b - y0) / dy : (b > y0 ? 1e9 : -1e9); if (u > v) { const k = u; u = v; v = k; } n = Math.max(n, u); f = Math.min(f, v);
        if (n >= f || n <= 0) continue;
        const hx = x0 + dx * n, hy = y0 + dy * n, cx = clamp(hx, l + rho, r - rho), cy = clamp(hy, t + rho, b - rho);       // round corners
        if (hx !== cx && hy !== cy) { const ex = x0 - cx, ey = y0 - cy, p = ex * dx + ey * dy, q = ex * ex + ey * ey - rho * rho, D = p * p - q; if (D < 0) { const nx = Math.max((l + rho - x0) / dx, 0), m = Math.max(n, 0); if (f - m < rho) continue; n = m + rho * .6; } else n = Math.max(n, -p - Math.sqrt(D)); }
        if (n < out[i]) out[i] = n;
      }
    }
    const grow = 1 + 2.3 * STEP;                      // and never turning in more steeply than heavy stuff would
    for (let k = 0; k < 2; k++) { for (let i = 0; i < N; i++) { const p = out[(i + N - 1) % N] * grow; if (out[i] > p) out[i] = p; } for (let i = N - 1; i >= 0; i--) { const p = out[(i + 1) % N] * grow; if (out[i] > p) out[i] = p; } }
    for (let i = 0; i < N; i++) tmp[i] = Math.min(out[(i + N - 2) % N], out[(i + N - 1) % N], out[i], out[(i + 1) % N], out[(i + 2) % N]);
    for (let i = 0; i < N; i++) out[i] = (tmp[(i + N - 2) % N] + 4 * tmp[(i + N - 1) % N] + 6 * tmp[i] + 4 * tmp[(i + 1) % N] + tmp[(i + 2) % N]) / 16;
  }
  const tmp = new Float64Array(N), con = new Float64Array(N);

  // ---- forces -----------------------------------------------------------------------------------------------------------------------------
  const reach = (b, x, y) => { let t = Math.atan2(y - b.y, x - b.x) - b.a; t = (t % TAU + TAU) % TAU / STEP; const i = t | 0, f = t - i; return b.r[i % N] * (1 - f) + b.r[(i + 1) % N] * f; };
  const away = (x, y) => { const l = ptr.sx * ptr.sx + ptr.sy * ptr.sy, t = l > 1 ? clamp(((x - ptr.px) * ptr.sx + (y - ptr.py) * ptr.sy) / l, 0, 1) : 1; return Math.hypot(x - ptr.px - t * ptr.sx, y - ptr.py - t * ptr.sy); };     // how far the pointer's last move passed from here
  const cosT = new Float64Array(N), sinT = new Float64Array(N);

  function step(dt, input) {
    const t0 = performance.now(); if (!ready) return; last = input; clock += dt; idle += dt;
    const p = input.pointer || {}, mass = input.mass; if (scrollAt === null) scrollAt = input.scroll;
    const ds = input.scroll - scrollAt; scrollAt = input.scroll; aim(input);
    const moving = Math.hypot(p.vx || 0, p.vy || 0); if (Math.abs(ds) > .1 || moving > 4 || p.down || mass || held) idle = 0;
    calm = Math.exp(-Math.max(0, idle - 3) / 1.6);     // left alone, even the breathing stops
    ptr.on = !!p.on; if (ptr.deaf && p.on && (p.down || Math.hypot(p.x - ptr.deaf.x, p.y - ptr.deaf.y) > 30)) ptr.deaf = null;       // a pointer left where a link was pressed isn't waiting for anything
    const want = !p.on || ptr.deaf ? 0 : p.down ? 1.1 + Math.min(p.held || 0, 2.2) * .9 : 1.25 * smooth(.2, 1.7, p.still || 0); ptr.w += (want - ptr.w) * Math.min(1, dt * (want > ptr.w ? 3.5 : 5)); ptr.len = 0; if (p.on) {     // and the way it has come since the last step: a slow pass brushes, a fast one shoves
      ptr.px = ptr.fresh ? ptr.x : p.x; ptr.py = ptr.fresh ? ptr.y : p.y; ptr.x = p.x; ptr.y = p.y; ptr.sx = ptr.x - ptr.px; ptr.sy = ptr.y - ptr.py; ptr.len = Math.min(Math.hypot(ptr.sx, ptr.sy), 900); ptr.gain = .1 + 1.5 * smooth(200, 2000, moving);
    }
    ptr.fresh = ptr.on;
    wall(input.scroll, input.vel);
    const S = Math.sqrt(W * H), soft = (S * .34) ** 2, G = S * S * .95; let live = 0, bx = 0, byy = 0, mm = 0;
    for (const b of bodies) { if (b === lent) continue; bx += b.m * (b.x - b.hx); byy += b.m * (b.y - b.hy); mm += b.m; }
    if (mm) { bx /= mm; byy /= mm; }
    bloom = Math.min(1, bloom + dt * 2.4);
    opening = lent === by.gold || lent === by.rust ? 0 : opening + clamp((cross - opening) * 6, -3, 3) * dt;

    for (const b of bodies) {                          // the masses, as wholes
      if (b === lent) { if (mass && !there) { b.x = mass.x; b.y = mass.y; b.vx = b.vy = 0; } if (loose) for (let i = 0; i < N; i++) loose[i] += (b.shape[i] * b.size - loose[i]) * Math.min(1, dt * 14); continue; }
      const heavy = clamp(b.m, .12, 1.6), w = mix(3.9, 2.5, smooth(.1, 1.2, heavy)); let ax = 0, ay = 0, at = 0;
      const sway = calm * S * .0045, i = ORDER.indexOf(b.name), gx = b.hx + sway * Math.sin(clock * .55 + i * 1.9), gy = b.hy + sway * Math.cos(clock * .43 + i * 2.7);
      if (tall) b.y -= ds * .94;
      ax += w * w * (gx - b.x); ay += w * w * (gy - b.y);
      for (const o of bodies) {                        // pull, over and above the pull these places already balance
        if (o === b) continue; if (o === lent) continue;
        const dx = o.x - b.x, dy = o.y - b.y, d = dx * dx + dy * dy + soft, ex = o.hx - b.hx, ey = o.hy - b.hy, e = ex * ex + ey * ey + soft, k = G * o.m * (o === held?.b ? 2.4 : 1);
        ax += k * (dx / d - ex / e); ay += k * (dy / d - ey / e);
      }
      ax -= balance * 9 * bx * (b === held?.b ? 0 : 1); ay -= balance * 9 * byy * (b === held?.b ? 0 : 1);      // held in balance: what one gains the others give
      if (mass) { const dx = mass.x - b.x, dy = mass.y - b.y, d = dx * dx + dy * dy + soft, k = (b.hx > -b.hr * .6 && b.hx < W + b.hr * .6 ? 3 : .8) * S * S; ax += k * dx / d; ay += k * dy / d; }
      if (ptr.w > .01 && held?.b !== b) { const dx = ptr.x - b.x, dy = ptr.y - b.y, d = dx * dx + dy * dy + soft; ax += ptr.w * .62 * S * S * dx / d; ay += ptr.w * .62 * S * S * dy / d; }
      if (held?.b === b) {
        const c = Math.cos(b.a), s = Math.sin(b.a), ox = held.x * c - held.y * s, oy = held.x * s + held.y * c, fx = ptr.x - b.x - ox, fy = ptr.y - b.y - oy, K = 46 / (.6 + heavy);
        ax += K * fx - 4 * b.vx + w * w * (b.x - gx) * .75; ay += K * fy - 4 * b.vy + w * w * (b.y - gy) * .75; at += clamp((ox * fy - oy * fx) / (b.hr * b.hr) * 14, -9, 9);
      } else if (ptr.len > 1) {                        // a fast sweep over a mass drags it along
        const q = smooth(b.hr * 1.3, b.hr * .5, away(b.x, b.y)) * ptr.gain * .22 / (.35 + heavy); b.vx += q * ptr.sx; b.vy += q * ptr.sy; b.va += q * ((ptr.x - b.x) * ptr.sy - (ptr.y - b.y) * ptr.sx) / (b.hr * b.hr) * .6;
      }
      if (one > .01 && b !== by.gold && b.hx > -b.hr && b.hx < W + b.hr) { const o = by.gold, dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) + 1, out = d - reach(o, b.x, b.y) + b.hr * .75; if (out > 0) { ax += one * dx / d * out * 45; ay += one * dy / d * out * 45; } }
      if (b.left < .7 || b.nx) {                       // squeezed by the words, it backs away from them; and its middle never gets under them
        const q = smooth(.75, .3, b.left) * w * w * 1.6 * b.hr; ax += q * b.nx; ay += q * b.ny; const pad = Math.min(b.hr * .3, S * .1); let far = 0, ux = 0, uy = 0;
        for (const [l, t, r, m] of rects) if (b.x > l - pad && b.x < r + pad && b.y > t - pad && b.y < m + pad) { const L = b.x - l + pad, R = r + pad - b.x, U = b.y - t + pad, D = m + pad - b.y, n = Math.min(L, R, U, D); if (n > far) { far = n; ux = n === R ? 1 : n === L ? -1 : 0; uy = ux ? 0 : n === D ? 1 : -1; } }
        if (far && !tall) { ax += ux * far * 60; ay += uy * far * 60; }
      }
      if (!tall && ds) ay -= clamp(ds / dt, -4000, 4000) * .16 / (.5 + heavy);                                     // the page drags at them as it goes by
      at += 7 * wrap(b.ha - b.a) - 2.8 * b.va; ax -= 2 * .5 * w * b.vx; ay -= 2 * .5 * w * b.vy;
      b.vx = clamp(b.vx + ax * dt, -9000, 9000); b.vy = clamp(b.vy + ay * dt, -9000, 9000); b.va = clamp(b.va + at * dt, -6, 6);
      b.x = clamp(b.x + b.vx * dt, -3 * W - 2000, 4 * W + 2000); b.y = clamp(b.y + b.vy * dt, -4 * H - 2000, 5 * H + 2000); b.a += b.va * dt;
      live = Math.max(live, Math.abs(b.vx), Math.abs(b.vy), Math.abs(b.va) * b.hr * .5);
    }

    for (const b of bodies) if (b !== lent) live = Math.max(live, edge(b, dt, input));
    live = Math.max(live, strings(dt, input));
    if (idle > 2 && live > 1.2) kick = clock; awake = idle < 9 || live > 1.2 && idle < 14;
    spent += performance.now() - t0;
  }
  let awake = true;

  function edge(b, dt, input) {                        // the soft edge of one mass
    const { r, v, shape } = b; let area = 0, full = 0, live = 0, nx = 0, ny = 0; const S = Math.sqrt(W * H);
    for (let i = 0; i < N; i++) { area += r[i] * r[i]; full += b.base[i] * b.base[i]; cosT[i] = Math.cos(i * STEP + b.a); sinT[i] = Math.sin(i * STEP + b.a); }
    const swell = 1 + .3 * clamp(1 - area / full, -.3, .45), T = 1500, K = 58, C = 7.5;
    limit(b.x, b.y, b.a, b.lim); const lean = S * .02;
    const near = bodies.filter(o => o !== b && (o !== lent || there) && Math.hypot(o.x - b.x, o.y - b.y) < (o.hr + b.hr) * 1.35 + 60);
    const on = ptr.on, pr = S * .15, pd = Math.hypot(ptr.x - b.x, ptr.y - b.y), pt = Math.atan2(ptr.y - b.y, ptr.x - b.x), gapAt = on ? pd - reach(b, ptr.x, ptr.y) : 0, hold = on && ptr.w > .01 && held?.b !== b ? ptr.w * Math.exp(-((gapAt / (S * .42)) ** 2)) * smooth(0, b.hr * .35, pd) * K * 2.1 : 0;
    con.fill(0);
    for (let i = 0; i < N; i++) {
      const x = b.x + cosT[i] * r[i], y = b.y + sinT[i] * r[i], base = b.base[i] * swell; let f = K * (base - r[i]) + T * (r[(i + 1) % N] + r[(i + N - 1) % N] - 2 * r[i] - (b.base[(i + 1) % N] + b.base[(i + N - 1) % N] - 2 * b.base[i])) - C * v[i];
      if (x > -300 && x < W + 300 && y > -300 && y < H + 300) for (const o of near) {
        const gap = Math.hypot(x - o.x, y - o.y) - reach(o, x, y) - apart * S * .02;       // at home they are held just short of touching
        if (one > .01 && (o === by.gold || b === by.gold)) { if (o === by.gold) f -= one * clamp(gap + 26, 0, 80) * 600; if (one > .99) continue; if (gap < 0) f += (1 - one) * Math.max(gap, -60) * 700; }     // come together: the great one holds the others inside itself
        else if (gap < 0) con[i] += press * Math.max(gap, -45) * 700 / (.4 + b.m / (o.m + .05)) ** .5; else if (press > 0 || cross < .5) f += K * lean * Math.exp(-gap / (S * .03)) * (1 - .9 * Math.exp(-gap / 8));    // nearly touching, they reach for each other
      }
      if (hold) { const side = wrap(i * STEP + b.a - pt) * r[i] / (S * .17), e = Math.exp(-side * side); if (e > .01) f += hold * e * clamp(pd - r[i], -S * .15, S * .15); }     // someone who waits draws the nearest edge
      if (ptr.len > 1) { const d = away(x, y) / pr; if (d < 2.4) v[i] += Math.exp(-d * d) * ptr.gain * 4.6 * (cosT[i] * ptr.sx + sinT[i] * ptr.sy); }
      v[i] = clamp(v[i] + f * dt, -4000, 4000);
    }
    for (let k = 0; k < 6; k++) { let q = con[N - 1]; const z = con[0]; for (let i = 0; i < N; i++) { const c = con[i]; con[i] = (q + 2 * c + (i < N - 1 ? con[i + 1] : z)) / 4; q = c; } } for (let i = 0; i < N; i++) v[i] += con[i] * dt;      // a push dents a broad place, not a point
    let pv0 = v[N - 1]; for (let i = 0; i < N; i++) { const q = v[i]; v[i] += .22 * ((pv0 + v[(i + 1) % N]) / 2 - q); pv0 = q; }          // thick stuff: neighbours move together
    for (let i = 0; i < N; i++) { r[i] += v[i] * dt; const c = b.lim[i]; if (r[i] > c) { r[i] = c; if (v[i] > 0) v[i] = 0; } if (r[i] < 1) { r[i] = 1; if (v[i] < 0) v[i] = 0; } if (!Number.isFinite(r[i])) { bad++; r[i] = base0(b, i); v[i] = 0; } const s = Math.abs(v[i]); if (s > live && s > 1.2) live = s; }
    for (let i = 0; i < N; i++) { const q = 1 - Math.min(1, b.lim[i] / b.base[i]); if (q > 0) { nx -= cosT[i] * q; ny -= sinT[i] * q; } } b.nx = nx / N; b.ny = ny / N; b.left = Math.min(1, area / full);
    if (!Number.isFinite(b.x + b.y + b.a)) { bad++; home(b); } return live;
  }
  const base0 = (b, i) => b.shape[i] * (Number.isFinite(b.hr) ? b.hr : 100);

  function strings(dt, input) {                        // the lines in the ground
    let live = 0; const S = Math.sqrt(W * H), sc = input.scroll, mass = input.mass, wide = S * .3;
    for (const b of bands) {
      const top = b.y - sc; if (top < -H * .7 || top > H * 1.7) continue; const { n, d, v, rest } = b, sx = W / n;
      for (let i = 0; i <= n; i++) {
        const x = i * sx, y = top + rest[i] + d[i]; let f = -26 * d[i] - 4.2 * v[i] + 380 * ((d[Math.max(0, i - 1)] + d[Math.min(n, i + 1)]) / 2 - d[i]);
        for (const o of bodies) { if (o === lent || o.x - o.hr > W + 200 || o.x + o.hr < -200) continue; const dx = o.x - x, dy = o.y - y, e = dx * dx + dy * dy + wide * wide; f += (b === bands[0] ? .2 : 1.8) * o.m * S * S * dy / e; f += o.vy * .9 * Math.exp(-dx * dx / (o.hr * o.hr)) * Math.exp(-dy * dy / (o.hr * o.hr)); }
        if (mass) { const dx = mass.x - x, dy = mass.y - y, e = dx * dx + dy * dy + wide * wide; f += 14 * S * S * dy / e + (mass.vy || 0) * 3 * Math.exp(-dx * dx / (wide * wide * 2)); }
        if (ptr.on) { const dx = ptr.x - x, dy = ptr.y - y, e = Math.exp(-(dx * dx) / (S * S * .012)) * Math.exp(-(dy * dy) / (S * S * .05)); f += e * (ptr.w * 34 * dy); }
        if (ptr.len > 1) { const d = away(x, y) / (S * .13); if (d < 2.4) v[i] += Math.exp(-d * d) * ptr.gain * (4 * ptr.sy + 1.8 * Math.sign(y - ptr.y) * Math.abs(ptr.sx)); }
        v[i] = clamp(v[i] + f * dt, -5000, 5000);
      }
      for (let i = 0; i <= n; i++) { d[i] += v[i] * dt; const lo = b.lo[i] - rest[i], hi = b.hi[i] - rest[i]; if (d[i] < lo) { d[i] = lo; if (v[i] < 0) v[i] *= -.2; } if (d[i] > hi) { d[i] = hi; if (v[i] > 0) v[i] *= -.2; } if (!Number.isFinite(d[i])) { bad++; d[i] = v[i] = 0; } live = Math.max(live, Math.abs(v[i])); }
    }
    return live;
  }

  // ---- painting ---------------------------------------------------------------------------------------------------------------------------
  function trace(c, xs, ys, back) {                    // a closed soft line through the points
    const at = i => back ? (N - i % N) % N : i % N; let a = at(0), b = at(1); c.moveTo((xs[a] + xs[b]) / 2, (ys[a] + ys[b]) / 2); for (let i = 1; i <= N; i++) { a = at(i); b = at(i + 1); c.quadraticCurveTo(xs[a], ys[a], (xs[a] + xs[b]) / 2, (ys[a] + ys[b]) / 2); } c.closePath();
  }
  const thick = () => clamp(Math.sqrt(W * H) * .0115, 5, 15);
  function outline(b, r, cx, cy, a, k = 1) {          // points of the edge, and of the inside of its line
    const T = thick() * k * clamp(b.hr / (Math.sqrt(W * H) * .17), .5, 1); for (let i = 0; i < N; i++) { b.px[i] = cx + Math.cos(i * STEP + a) * r[i]; b.py[i] = cy + Math.sin(i * STEP + a) * r[i]; }
    for (let i = 0; i < N; i++) { const p = (i + 1) % N, m = (i + N - 1) % N, tx = b.px[p] - b.px[m], ty = b.py[p] - b.py[m], l = Math.hypot(tx, ty) + 1e-6, w = Math.min(T * b.ink[i], r[i] * .5); b.qx[i] = b.px[i] - ty / l * w; b.qy[i] = b.py[i] + tx / l * w; }
  }
  const paper = (c, b) => { c.fillStyle = b.fill; c.beginPath(); trace(c, b.px, b.py); c.fill(); };
  const stick = (c, b) => { c.fillStyle = b.name === 'black' ? INK : INK; c.beginPath(); trace(c, b.px, b.py); trace(c, b.qx, b.qy, true); c.fill(); };
  const shown = new Float64Array(N);

  function draw(input) {
    const t0 = performance.now(); if (!ready) return; last = input; g.setTransform(dpr, 0, 0, dpr, 0, 0); const sc = input.scroll;
    ground(sc); wall(sc, input.vel);
    const out = []; for (const b of bodies) {
      if (b === lent) continue; if (b.x + b.hr * 1.8 < 0 || b.x - b.hr * 1.8 > W || b.y + b.hr * 1.8 < 0 || b.y - b.hr * 1.8 > H) { b.seen = false; continue; }
      limit(b.x, b.y, b.a, b.lim); let big = 0, sum = 0, all = 0; for (let i = 0; i < N; i++) { const q = Math.min(b.r[i], b.lim[i]); sum += q * q; all += b.base[i] ** 2; }
      const whole = smooth(.05, .24, sum / all) * (b === by.gold ? 1 : grown()); for (let i = 0; i < N; i++) { shown[i] = whole * Math.min(b.r[i], b.lim[i]);     // too little room between the words: it shrinks away whole
        if (shown[i] > big) big = shown[i]; }
      for (let k = 0; k < 8; k++) { let p = shown[N - 1], z = shown[0]; for (let i = 0; i < N; i++) { const q = shown[i], n = i < N - 1 ? shown[i + 1] : z; shown[i] = (p + 2 * q + n) / 4; p = q; } } for (let i = 0; i < N; i++) if (shown[i] > b.lim[i]) shown[i] = b.lim[i] * whole;
      b.seen = big > 14; if (!b.seen) continue; outline(b, shown, b.x, b.y, b.a); out.push(b);
    }
    for (const b of out) { paper(g, b); stick(g, b); }
    if (opening > .02 && lent !== by.gold && lent !== by.rust && by.gold.seen && by.rust.seen) lens(by.gold, by.rust);
    spent += performance.now() - t0; ms += (spent - ms) * (ms ? .05 : 1); spent = 0;
  }
  function lens(a, b) {                                // where two cover each other: a new shape
    g.save(); g.beginPath(); trace(g, b.px, b.py); g.clip(); const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, k = smooth(0, 1, opening); if (k < .995) { g.translate(x, y); g.scale(k, k); g.translate(-x, -y); }
    g.fillStyle = WHITE; g.beginPath(); trace(g, a.px, a.py); g.fill(); stick(g, a); g.restore(); if (k > .9) { g.save(); g.beginPath(); trace(g, a.px, a.py); g.clip(); stick(g, b); g.restore(); }
  }
  function ground(sc) {
    const vis = bands.filter(b => b.y - sc < H * 1.6).sort((a, b) => a.y - b.y); g.fillStyle = GROUND[sections[0]?.id] || TEAL; let start = 0; vis.forEach((b, i) => { if (b.y - sc < -H * .6) { g.fillStyle = b.fill; start = i + 1; } }); g.fillRect(0, 0, W, H);
    for (let k = start; k < vis.length; k++) {
      const b = vis[k], y = i => b.y - sc + b.rest[i] + b.d[i], sx = W / b.n, T = thick() * 1.15 * b.thick, run = (from, off) => { for (let i = from; i <= b.n; i++) { const x = i * sx, X = x + sx / 2; if (i < b.n) g.quadraticCurveTo(x, y(i) + off(i), X, (y(i) + off(i) + y(i + 1) + off(i + 1)) / 2); else g.lineTo(W + 4, y(i) + off(i)); } };
      g.fillStyle = b.fill; g.beginPath(); g.moveTo(-4, y(0)); run(0, () => 0); g.lineTo(W + 4, H + 20); g.lineTo(-4, H + 20); g.closePath(); g.fill();
      g.fillStyle = INK; g.beginPath(); g.moveTo(-4, y(0) - T * b.w[0] / 2); run(0, i => -T * b.w[i] / 2); for (let i = b.n; i >= 0; i--) { const x = i * sx, o = T * b.w[(i * 3 + 2) % (b.n + 1)] / 2; if (i > 0) { const q = T * b.w[((i - 1) * 3 + 2) % (b.n + 1)] / 2; if (i === b.n) g.lineTo(W + 4, y(i) + o); g.quadraticCurveTo(x, y(i) + o, x - sx / 2, (y(i) + o + y(i - 1) + q) / 2); } else g.lineTo(-4, y(0) + o); } g.closePath(); g.fill();
    }
  }

  // ---- what Motion asks for ---------------------------------------------------------------------------------------------------------------
  const inside = (x, y) => { for (let i = bodies.length - 1; i >= 0; i--) { const b = bodies[i]; if (b !== lent && b.seen && Math.hypot(x - b.x, y - b.y) < reach(b, x, y)) return b; } return null; };
  const over = (x, y) => !!inside(x, y);
  function grab(x, y) { const b = inside(x, y); if (!b) return false; const c = Math.cos(-b.a), s = Math.sin(-b.a), dx = x - b.x, dy = y - b.y; held = { b, x: dx * c - dy * s, y: dx * s + dy * c }; ptr.x = x; ptr.y = y; idle = 0; return true; }

  const sectionOf = id => sections.find(s => s.id === id) || sections[0], leadOf = id => by[(POSTERS[id] || POSTERS.home).lead];
  const card = (b, r, x, y, a, extra) => ({ x, y, angle: a, vx: b.vx, vy: b.vy, spin: b.va, fill: b.fill, pts: Array.from(r, (q, i) => [Math.cos(i * STEP) * q, Math.sin(i * STEP) * q]), ...extra });
  function lend(to) {
    if (!ready) return null; const b = leadOf(to); if (held?.b === b) held = null; lent = b; idle = 0; let most = 0; for (const q of b.r) most = Math.max(most, q);
    const size = Math.max(b.hr, 120); if (most < size * .4 || !b.seen) { if (b.seen || Math.abs(b.x - W / 2) < W / 2 + size) b.x = b.x < W / 2 ? -size * 1.2 : W + size * 1.2; for (let i = 0; i < N; i++) b.r[i] = b.shape[i] * size; }     // squeezed away between words: it comes in from the side
    b.size = size; there = false; loose = Float64Array.from(b.r); const own = loose, paint = (c, r = own) => { outline(b, r, 0, 0, 0); paper(c, b); stick(c, b); }, full = b.shape.map(q => q * size);
    return card(b, full, b.x, b.y, b.a, { paint, r: Float64Array.from(b.r), free: full, ground: GROUND[IDS[Math.round(last?.at || 0)]] || TEAL });
  }
  let loose = null;
  // Where everything lies when a section is at rest: worked out once for each layout, with all the masses pressing on each other.
  let slots = {};
  const keyOf = s => `${W}|${H}|${s.top}|${s.height}|${s.solids.length}|${s.end}`;
  function slot(to) {
    if (!ready) return null; const s = sectionOf(to), key = keyOf(s); if (slots[to]?.key === key) return slots[to].card;
    const b = leadOf(to), keep = s.spot, o = {}; choose(s, s.top); pose(s, b.name, s.top, 0, o); s.spot = keep; const r = new Float64Array(N), lim = new Float64Array(N); wall(s.top, 0); limit(o.x, o.y, o.a, lim); for (let i = 0; i < N; i++) r[i] = Math.min(b.shape[i] * o.r, lim[i]);
    return seat(to, b, o.x, o.y, o.a, r, o.r);
  }
  const grown = () => bloom >= 1 ? 1 : smooth(0, 1, bloom) + .12 * Math.sin(Math.PI * bloom);
  function within(c, to, q, x, y, a) {                 // the great one brings the others along inside it
    if (!POSTERS[to].one || !slots[to]) return; c.save(); c.rotate(-a); c.translate(-x, -y); for (const { b, x: bx, y: by2, a: ba, r } of slots[to].all) { if (b === by.gold || bx > W + b.hr || bx < -b.hr) continue; for (let i = 0; i < N; i++) shown[i] = r[i] * Math.max(.01, grown()); outline(b, shown, bx, by2, ba); paper(c, b); stick(c, b); } c.restore();
  }
  const seat = (to, b, x, y, a, r, hr) => card(b, r, x, y, a, { vx: 0, vy: 0, spin: 0, r, free: b.shape.map(q => q * hr), paint: (c, q = r) => { outline(b, q, 0, 0, 0); paper(c, b); stick(c, b); within(c, to, q, x, y, a); }, ground: GROUND[to] });
  function compose(to) {                               // put section `to` in its resting place, all of it, and remember it
    const s = sectionOf(to), i = sections.indexOf(s), key = keyOf(s), input = { scroll: s.top, vel: 0, at: i, within: Math.min(1, H / 2 / Math.max(1, s.height)), pointer: {} }, was = lent, l = leadOf(to); scrollAt = s.top; lent = null;
    if (slots[to]?.key === key) { aim(input); for (const q of slots[to].all) { const b = q.b; b.x = q.x; b.y = q.y; b.a = q.a; b.vx = b.vy = b.va = 0; b.r.set(q.r); b.v.fill(0); } slots[to].lines.forEach((d, k) => { bands[k].d.set(d); bands[k].v.fill(0); }); }
    else { rest(input, 130); slots[to] = { key, card: seat(to, l, l.x, l.y, l.a, Float64Array.from(l.r), l.hr), all: bodies.map(b => ({ b, x: b.x, y: b.y, a: b.a, r: Float64Array.from(b.r) })), lines: bands.map(b => Float64Array.from(b.d)) }; }
    lent = was; last = input; scrollAt = s.top; return input;
  }
  function land(m) {
    const b = lent; lent = null; there = false; loose = null; idle = 0; if (!b) return; b.x = m.x; b.y = m.y; b.a = m.angle ?? b.a; b.vx = clamp(m.vx || 0, -900, 900); b.vy = clamp(m.vy || 0, -900, 900); b.va = clamp(m.spin || 0, -2, 2);
    if (m.r?.length === N) for (let i = 0; i < N; i++) b.r[i] = m.r[i]; opening = 0;
  }

  function event(name, e = {}) {
    idle = 0; if (!ready) return;
    if (name === 'press' || name === 'grab') {
      const b = inside(e.x, e.y); for (const o of bodies) { if (o === lent) continue; const dx = o.x - e.x, dy = o.y - e.y, d = Math.hypot(dx, dy) + 80, q = (o === b ? 190 : -130) / (.45 + o.m); o.vx += dx / d * q; o.vy += dy / d * q; for (let i = 0; i < N; i++) { const x = o.x + Math.cos(i * STEP + o.a) * o.r[i] - e.x, y = o.y + Math.sin(i * STEP + o.a) * o.r[i] - e.y, w = Math.exp(-(x * x + y * y) / (W * H * .03)); o.v[i] += (o === b ? -420 : 260) * w; } }
      const sc = last?.scroll || 0; for (const s of bands) for (let i = 0; i <= s.n; i++) { const dx = i * W / s.n - e.x, dy = s.y - sc - e.y; s.v[i] += 520 * Math.exp(-(dx * dx) / (W * H * .02)) * Math.exp(-(dy * dy) / (H * H * .2)); }
    } else if (name === 'release') held = null;
    else if (name === 'go') { held = null; }
    else if (name === 'impact') {
      held = null; compose(e.to); if (POSTERS[e.to]?.one && lent) bloom = 0; ptr.deaf = { x: ptr.x, y: ptr.y }; opening = 0; there = !!lent;
      if (lent) for (const b of bodies) { if (b === lent) continue; const dx = W / 2 - b.hx, dy = H / 2 - b.hy, d = Math.hypot(dx, dy) + 1; b.vx = dx / d * 50; b.vy = dy / d * 50; }     // they had been falling towards it
    }
  }
  function rest(input, n) { const c = calm, k = clock; ptr.w = ptr.vx = ptr.vy = 0; aim(input); for (const b of bodies) if (b !== lent) home(b); for (const b of bands) { b.d.fill(0); b.v.fill(0); } for (let i = 0; i < n; i++) { idle = 60; step(1 / 120, { ...input, vel: 0, pointer: {}, mass: undefined }); } calm = c; clock = k; idle = 0; spent = 0; }
  function settle() { if (!ready || !last) return; const l = last; lent = null; there = false; rest(l, 300); opening = cross; bloom = 1; last = l; }

  function crossed() { let n = 0; if (!last) return 0; for (const b of bodies) { if (!b.seen || b === lent) continue; for (const s of sections) for (const r of s.solids) { const t = r.y - last.scroll; if (t > H || t + r.h < 0) continue; for (let i = 0; i < N; i++) { const j = (i + 1) % N; for (let k = 0; k < 4; k++) { const x = mix(b.px[i], b.px[j], k / 4), y = mix(b.py[i], b.py[j], k / 4); if (x > r.x - 2 && x < r.x + r.w + 2 && y > t - 2 && y < t + r.h + 2) { n++; k = 4; i = N; } } } } }
    for (const b of bands) for (const s of sections) for (const r of s.solids) for (let x = r.x; x < r.x + r.w; x += 8) { const u = clamp(x / W, 0, 1) * b.n, i = Math.min(b.n - 1, u | 0), y = b.y + mix(b.rest[i] + b.d[i], b.rest[i + 1] + b.d[i + 1], u - i); if (y > r.y && y < r.y + r.h) { n++; break; } }
    return n; }
  const state = () => ({ bad, awake, ms: +ms.toFixed(3), idle: +idle.toFixed(1), crossed: crossed(), press, lent: lent?.name || null, held: held?.b.name || null, bodies: Object.fromEntries(bodies.map(b => [b.name, [b.x, b.y, b.hr].map(Math.round)])) });

  return { layout, step, draw, event, grab, over, cursor: over, state, lend, slot, land, settle };
}
