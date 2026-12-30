// Strata: a cut through deep painted sheets of ground, from the top of the page to the bottom.
//
// The page is one pile. Between the sheets lie the "rooms": thick sheets of one flat colour that hold the words and travel with them.
// Every boundary between two sheets is a strand of nodes with mass. A strand has a place where it can rest (its bed), which changes
// as you go down the page; it is held to its neighbours along and across, so nothing moves alone; every sheet keeps its bulk, so what
// is pressed in here comes out there; and words are solid. What is far from its bed falls towards it with a steady pull, like
// something heavy on a slope, and is stopped by what lies there.

export const PAL = { sky: '#329bc3', teal: '#13949e', gold: '#f8b51e', rust: '#bc411f', ink: '#101415', white: '#e4e6de', khaki: '#c7c29a', navy: '#263c7b' };
const { sky: SKY, teal: TEAL, gold: GOLD, rust: RUST, ink: INK, white: WHITE, khaki: KHAKI, navy: NAVY } = PAL;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const lerp = (a, b, t) => a + (b - a) * t;
const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (i, s) => { let t = Math.imul(i ^ s * 7919, 0x5bd1e995); t = Math.imul(t ^ t >>> 13, 0x5bd1e995); return ((t ^ t >>> 15) >>> 0) / 4294967296; };
const wob = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i, s), hash(i + 1, s), u) * 2 - 1; };   // slow, uneven, always the same

/* ---------- the hand ---------- */
const bufA = new Float32Array(8192), bufB = new Float32Array(8192);
// The black line: a polygon of uneven width beside the points, pressed harder here and there.
export function oilstick(g, p, width, seed = 1, from = 0, to = 1) {
  const n = p.length >> 1; if (n < 2) return; let L = 0, m = 0, lx = p[0], ly = p[1];
  let total = 0; for (let i = 1; i < n; i++) total += Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]);
  const a = total * from, b = total * to; if (b - a < 4) return;
  for (let i = 0; i < n && m < 4000; i++) {
    const x = p[2 * i], y = p[2 * i + 1]; L += Math.hypot(x - lx, y - ly); lx = x; ly = y; if (L < a || L > b) continue;
    const i0 = i ? i - 1 : 0, i1 = i < n - 1 ? i + 1 : i; let tx = p[2 * i1] - p[2 * i0], ty = p[2 * i1 + 1] - p[2 * i0 + 1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const end = Math.min(1, .55 + Math.min(L - a, b - L) / (width * 3)), w = width * .5 * end;
    const u = w * (1 + .5 * wob(L / 83, seed) + .2 * wob(L / 21, seed + 5)), v = w * (1 + .5 * wob(L / 97, seed + 9) + .2 * wob(L / 25, seed + 3));
    bufA[2 * m] = x - ty * u; bufA[2 * m + 1] = y + tx * u; bufB[2 * m] = x + ty * v; bufB[2 * m + 1] = y - tx * v; m++;
  }
  if (m < 2) return; g.fillStyle = INK; g.beginPath(); g.moveTo(bufA[0], bufA[1]); for (let i = 1; i < m; i++) g.lineTo(bufA[2 * i], bufA[2 * i + 1]); for (let i = m - 1; i >= 0; i--) g.lineTo(bufB[2 * i], bufB[2 * i + 1]); g.closePath(); g.fill();
}
// A shape cut by hand: straight sides that are never quite straight.
export function slab(g, p, colour, seed = 1) {
  const n = p.length >> 1; g.fillStyle = colour; g.beginPath(); let L = 0;
  for (let i = 0; i < n; i++) { const x = p[2 * i], y = p[2 * i + 1], k = (i + 1) % n, X = p[2 * k], Y = p[2 * k + 1], l = Math.hypot(X - x, Y - y) || 1, m = Math.max(1, Math.round(l / 34)), nx = -(Y - y) / l, ny = (X - x) / l;
    for (let q = 0; q < m; q++) { const t = q / m, e = q ? 3.2 * wob((L + l * t) / 60, seed) : 0; g.lineTo(x + (X - x) * t + nx * e, y + (Y - y) * t + ny * e); } L += l; }
  g.closePath(); g.fill();
}

/* ---------- the pile ---------- */
const ROOMS = ['home', 'about', 'expertise', 'skills', 's1', 's2', 's3', 's4', 's5', 'p1', 'p2', 'p3', 'contact'], M = 72;
const SCENE = [0, 1, 2, 3, 3, 3, 3, 3, 3, 4, 5, 6, 7], LAST = 7;      // the picture each room belongs to
// The sheets between the rooms, from the top of the page down. `col` is what lies under each boundary; the last one in a group is the ground of the next room.
// `line`: weight of the black line on it. `in`: a stroke inside the sheet under it. How they lie in each picture is in `wide` and `tall`:
// for every picture a group is seen in, a few guide boundaries as shares of the screen, [where between first and last, points].
const TOP = GOLD;
const PILE = [
  { col: [TEAL, WHITE, INK, TEAL, SKY],               line: [10, 8, 8, 8, 8] },        // over home
  { col: [INK, TEAL, WHITE, INK, RUST, SKY, WHITE],   line: [8, 8, 9, 11, 8, 8, 12] }, // home to about
  { col: [INK, SKY, GOLD, WHITE, INK, TEAL],         line: [10, 9, 8, 8, 9, 13] },    // about to expertise
  { col: [SKY, INK, WHITE, SKY],                    line: [8, 8, 10, 14] },          // expertise to skills
  { col: [WHITE, TEAL, KHAKI, WHITE, SKY],            line: [12, 10, 12, 9, 12] },     // the five beds of skills
  { col: [TEAL, RUST, INK, WHITE],                     line: [8, 8, 10, 13] },          // skills to the first project
  { col: [GOLD, INK, SKY],                            line: [8, 8, 13] },              // three slabs, white, sky and marigold, with a thin seam between
  { col: [WHITE, INK, TEAL],                         line: [12, 10, 13] },
  { col: [INK, SKY, WHITE],                           line: [8, 8, 13] },              // last project to contact
  { col: [SKY],                                      line: [13] },                    // under contact: a calm bed,
  { col: [TEAL, INK, WHITE, TEAL, GOLD],                line: [8, 8, 8, 8, 10] },        // and in it what stood over his name, lying down
];
const ROUND = 30;                       // px from a corner where it starts to turn
const FAULT = y => .165 + .14 * y, EDGE = y => .425 - .015 * y;      // the clean break in About, and the cut edge of the block beside the words
const WIDE = [
  { 0: [[0, [[-.2, -.9], [.9, -.8], [.80, .02], [.92, .20], [1.2, .34]]], [.36, [[-.2, -.7], [.60, -.6], [.45, .13], [.66, .36], [1.2, .66]]], [1, [[-.2, -.5], [.21, -.4], [.12, .18], [.455, .475], [1.2, .99]]]] },
  { 0: [[0, [[-.2, 1.4], [.5, 1.25], [.58, .97], [.80, .80], [1.2, .72]]], [1, [[-.2, 1.7], [.5, 1.7], [.72, 1.25], [.86, 1.02], [1.2, .98]]]],
    1: [[0, [[-.2, .52], [FAULT(.03), .03], [FAULT(-.21), -.21], [EDGE(-.52), -.52], [EDGE(-.8), -.8], [1.2, -1]]], [1, [[-.2, 2.05], [FAULT(1.42), 1.42], [FAULT(1.18), 1.18], [EDGE(.99), .99], [EDGE(-.3), -.3], [1.2, -.4]]]] },
  { 1: [[0, [[-.2, 1.3], [.3, 1.2], [.7, 1.25], [1.2, 1.3]]], [1, [[-.2, 1.9], [.3, 1.8], [.7, 1.8], [1.2, 1.9]]]],
    2: [[0, [[-.5, 1.42], [-.25, 1.05], [-.02, .87], [-.12, .70], [-.06, .62], [-.26, .34], [.02, .06], [-.1, -.5], [1.1, -.5], [1.03, .11], [1.13, .25], [.93, .50], [1.10, .67], [1.05, .76], [1.25, 1.05], [1.5, 1.42]]],
        [.45, [[-.2, 1.4], [-.12, 1.06], [.08, .87], [.06, .69], [.10, .61], [-.13, .34], [.17, .08], [.0, -.4], [1, -.4], [.95, .10], [1.06, .25], [.80, .51], [.93, .67], [.88, .75], [1.08, 1.04], [1.3, 1.4]]],
        [1, [[.05, 1.38], [.05, 1.06], [.255, .86], [.175, .69], [.225, .60], [.045, .33], [.262, .09], [.2, -.2], [.8, -.2], [.79, .10], [.92, .25], [.738, .52], [.85, .67], [.775, .76], [.95, 1.04], [.95, 1.38]]]],
    3: [[0, [[-1, -1.6], [-.95, -1.5], [-.8, -1.6], [-.7, -1.6], [-.6, -1.6], [-.5, -1.7], [-.4, -1.7], [-.2, -1.7], [1.2, -1.7], [1.3, -1.6], [1.4, -1.5], [1.5, -1.4], [1.6, -1.4], [1.7, -1.3], [1.8, -1.2], [1.9, -1]]],
        [1, [[-.9, -.6], [-.8, -.8], [-.6, -.9], [-.5, -1], [-.4, -1], [-.3, -1], [-.2, -1.1], [-.1, -1.1], [1.1, -1.1], [1.2, -1], [1.3, -.9], [1.4, -.8], [1.45, -.8], [1.5, -.7], [1.6, -.6], [1.7, -.4]]]] },
  { 2: [[0, [[-.2, 1.3], [.5, 1.3], [1.2, 1.3]]], [1, [[-.2, 1.8], [.5, 1.8], [1.2, 1.8]]]],
    3: [[0, [[-.2, -.9], [.66, -.9], [.80, -.22], [.93, -.10], [1.2, -.5]]], [1, [[-.2, -.2], [.50, -.2], [.64, .22], [.88, .36], [1.2, -.05]]]] },
  { 3: [[0, [[-.2, 0], [.5, 0], [.68, .24], [.88, .31], [1.2, -.1]]], [1, [[-.2, 0], [.52, 0], [.68, .15], [.88, .2], [1.2, .02]]]] },
  { 3: [[0, [[-.2, 1.1], [.46, 1.12], [.62, 1.5], [1.2, 1.5]]], [1, [[-.2, 1.5], [.3, 1.6], [.5, 2.0], [1.2, 2.1]]]],
    4: [[0, [[-.2, -1.1], [.6, -1], [.9, -.7], [1.2, -.7]]], [1, [[-.2, -.35], [.3, -.3], [.6, -.2], [1.2, -.12]]]] },
  { 4: [[0, [[-.2, .58], [-.05, .53], [.27, .39], [.435, .92], [.49, 1.6], [1.2, 1.8]]], [1, [[-.2, .66], [-.05, .61], [.215, .50], [.355, .94], [.41, 1.6], [1.2, 1.9]]]],
    5: [[0, [[-.2, -.8], [.70, -.7], [.74, -.3], [.75, .0], [.89, .19], [1.2, .32]]], [1, [[-.2, -.3], [.56, -.35], [.575, -.1], [.60, .10], [.80, .37], [1.2, .52]]]] },
  { 4: [[0, [[-.2, .63], [-.05, .64], [.15, .69], [.265, 1.05], [.4, 1.8], [1.2, 2]]], [1, [[-.2, .73], [-.05, .74], [.10, .78], [.19, 1.1], [.3, 2], [1.2, 2.2]]]],
    5: [[0, [[-.2, 1.4], [.48, 1.3], [.585, .74], [.90, .47], [1.2, .55], [1.4, .56]]], [1, [[-.2, 1.7], [.56, 1.6], [.665, .88], [.93, .60], [1.2, .68], [1.4, .7]]]],
    6: [[0, [[-.2, .44], [.12, .30], [.27, -.05], [.3, -.6], [.6, -.8], [1.2, -.9]]], [1, [[-.2, .66], [.19, .50], [.40, .12], [.41, -.3], [.7, -.4], [1.2, -.4]]]] },
  { 6: [[0, [[-.2, .58], [.23, .70], [.40, .93], [.44, 1.4], [1.2, 1.5]]], [1, [[-.2, .86], [.10, .90], [.2, 1.1], [.4, 1.9], [1.2, 2]]]],
    7: [[0, [[-.2, -.7], [.3, -.65], [.6, -.6], [.9, -.6], [1.2, -.5]]], [1, [[-.2, -.3], [.3, -.28], [.6, -.25], [.9, -.2], [1.2, -.2]]]] },
  { 7: [[0, [[-.2, .57], [.2, .60], [.6, .57], [1.2, .50]]], [1, [[-.2, 1.0], [.3, 1.0], [.7, 1.0], [1.2, 1.0]]]] },
  { 7: [[0, [[-.2, 1.05], [1.25, 1.02], [.13, .84], [.10, .74], [.5, .69], [1.2, .60]]], [1, [[-.2, 1.3], [1.7, 1.2], [.80, .845], [.78, .80], [1, .785], [1.2, .77]]]] },
];
const SHARES = [[0, .16, .21, .87, 1], [0, .05, .27, .35, .58, .63, 1], [0, .30, .45, .54, .80, 1], [0, .13, .82, 1], [0, .25, .5, .75, 1], [0, .14, .4, 1], [0, .3, 1], [0, .45, 1], [0, .1, 1], [0], [0, .09, .64, .69, 1]];
// On a phone the words are as wide as the screen and the picture is the open ground above them (on Contact, below).
const RIFT = x => .205 - .115 * x;
const TALL = [
  { 0: [[0, [[-.3, -.9], [1.3, -.8], [.86, .03], [1.08, .16], [1.5, .2]]], [.36, [[-.3, -.7], [1.1, -.6], [.42, .13], [.74, .33], [1.5, .40]]], [1, [[-.3, -.35], [.62, -.4], [-.02, .17], [.42, .50], [1.5, .62]]]] },
  { 1: [[0, [[-.6, .325], [-.22, .325], [-.06, RIFT(-.06)], [.18, RIFT(.18)], [.42, -.12], [2, -.6]]], [1, [[-.6, .325], [1.2, .325], [1.36, RIFT(1.36)], [1.60, RIFT(1.60)], [1.8, -.12], [2.2, -.2]]]] },
  { 2: [[0, [[-.6, .33], [-.3, .29], [-.08, .235], [-.28, .13], [-.08, .03], [-.2, -.5], [1.2, -.5], [1.08, .0], [1.28, .10], [1.08, .215], [1.3, .29], [1.7, .33]]],
        [1, [[-.3, .335], [.29, .325], [.36, .235], [.17, .13], [.38, .02], [.3, -.2], [.72, -.2], [.63, .0], [.84, .10], [.61, .215], [.69, .325], [1.4, .335]]]] },
  { 3: [[0, [[-.3, -.6], [.5, -.4], [.66, -.02], [.94, .06], [1.4, -.3]]], [1, [[-.3, -.16], [.16, -.12], [.42, .22], [.86, .30], [1.4, .02]]]] },
  { 3: [[0, [[-.2, 0], [.5, 0], [.7, .006], [1.2, 0]]], [1, [[-.2, 0], [.52, 0], [.7, .006], [1.2, 0]]]] },
  { 4: [[0, [[-.3, -.6], [.3, -.5], [.74, -.02], [1.4, .08]]], [1, [[-.3, -.12], [.06, -.06], [.42, .27], [1.4, .34]]]] },
  { 5: [[0, [[-.3, .02], [.2, -.08], [.44, -.4], [1.4, -.5]]], [1, [[-.3, .35], [.5, .27], [.92, -.04], [1.4, -.2]]]] },
  { 6: [[0, [[-.3, -.5], [.4, -.36], [.88, .0], [1.4, .04]]], [1, [[-.3, -.1], [.12, .0], [.58, .30], [1.4, .33]]]] },
  { 7: [[0, [[-.3, -.6], [.6, -.6], [1.4, -.5]]], [1, [[-.3, -.2], [.6, -.2], [1.4, -.12]]]] },
  { 7: [[0, [[-.3, .57], [.3, .60], [.7, .57], [1.4, .53]]], [1, [[-.3, 1.1], [.3, 1.1], [.7, 1.1], [1.4, 1.1]]]] },
  { 7: [[0, [[-.3, 1.05], [1.6, 1.0], [.08, .84], [.05, .74], [.5, .69], [1.6, .62]]], [1, [[-.3, 1.3], [2.2, 1.2], [.76, .83], [.74, .79], [1.1, .775], [1.6, .76]]]] },
];

// Small screens carry fewer, thicker sheets: where these boundaries lie instead, and -1 for the ones that are left out.
const FEW = { 1: [-1, .06, -1, .38, -1, .72, 1] }, FEWER = { ...FEW, 2: [0, .3, -1, -1, .62, 1] }, FEWEST = { ...FEW, 2: [0, .5, -1, -1, -1, 1], 3: [-1, 0, .7, 1] };
const LOW = x => .135 - .06 * x;
// A phone on its side: hardly any open ground over the words, so the folds lie lower and Contact's sheets stand at the side.
const SHORT = TALL.map((G, i) => i === 1 ? { 1: [[0, [[-.6, .25], [-.12, .25], [-.05, LOW(-.05)], [.17, LOW(.17)], [.24, -.12], [2, -.6]]], [1, [[-.6, .25], [1.2, .25], [1.27, LOW(1.27)], [1.49, LOW(1.49)], [1.56, -.12], [2.2, -.2]]]] }
  : i === 2 ? { 2: [[0, [[-.3, -.12], [.22, -.02], [.45, -.32], [.68, -.04], [1.4, -.25]]], [1, [[-.3, .2], [.30, .25], [.53, .08], [.76, .25], [1.4, .18]]]] }
  : i === 9 ? { 7: [[0, [[-.3, 1.5], [.72, 1.4], [.86, .46], [1.4, .30]]], [1, [[-.3, 1.9], [.8, 1.8], [.95, .8], [1.4, .7]]]] }
  : i === 10 ? { 7: [[0, [[-.3, 1.7], [.80, 1.6], [.91, .70], [1.4, .52]]], [1, [[-.3, 2.4], [.92, 2.2], [1.03, 1.2], [1.4, 1.0]]]] } : G);

export function createWorld(canvas, { reduced = false } = {}) {
  const g = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d'), life = rng(11);
  let W = 1280, H = 800, dpr = 1, floor = 800, set = WIDE, rooms = [], scenes = [], rowsY = null;
  const strands = []; PILE.forEach((G, gi) => G.col.forEach((c, i) => strands.push({ g: gi, i, n: G.col.length, col: c, line: G.line[i] })));
  // how many rooms lie above each boundary: room r is over strand s when r < s.over
  { const over = [0, 1, 2, 3, 0, 9, 10, 11, 12, 13, 13]; for (const S of strands) S.over = S.g === 4 ? 4 + S.i : over[S.g]; }
  const NS = strands.length, N = NS * M, F = () => new Float32Array(N);
  const X = F(), Y = F(), VX = F(), VY = F(), TX = F(), TY = F(), OX = F(), OY = F(), EX = F(), EY = F(), AX = F(), AY = F(), NX = F(), NY = F(), GAP = F(), WX = F(), WY = F();
  const first = []; { let s = 0; for (const G of PILE) { first.push(s); s += G.col.length; } first.push(s); }
  let lies = [], ra = 0, lastScroll = null, laid = false, lo = 0, hi = NS, asleep = false, quiet = 0, idle = 0, creaks = 0, time = 0, cost = 0, costN = 0, bad = 0;
  let held = null, given = false, slip = 0, slipV = 0, peak = 0, shown = '', opened = false, finger = false, api = null, loose = 0, landing = null, home = 0, squeeze = 0, gone = false;
  let sliding = false, low = false, few = {}; const SX = F(), SY = F();             // which way the two sides of the break slide

  /* ---- how the sheets lie ---- */
  function path(ctrl, cnt, out, o) {     // points along a bend, `cnt[k]` nodes on its k-th stretch; the corners are cut round a little
    let j = 0; const n = ctrl.length, P = k => ctrl[clamp(k, 0, n - 1)], R = (a, b) => Math.min(.3, ROUND / (Math.hypot((a[0] - b[0]) * W, (a[1] - b[1]) * H) + 1));
    const turn = (a, p, q, u, i) => (1 - u) * (1 - u) * lerp(a[i], p[i], R(a, p)) + 2 * u * (1 - u) * a[i] + u * u * lerp(a[i], q[i], R(a, q));
    for (let k = 0; k < n - 1; k++) for (let q = 0; q < cnt[k]; q++, j++) { const t = q / cnt[k], a = P(k), b = P(k + 1), r = R(a, b); let x, y;
      if (t < r && k) { const u = .5 + t / r * .5; x = turn(a, P(k - 1), b, u, 0); y = turn(a, P(k - 1), b, u, 1); }
      else if (t > 1 - r && k < n - 2) { const u = (t - 1 + r) / r * .5; x = turn(b, a, P(k + 2), u, 0); y = turn(b, a, P(k + 2), u, 1); }
      else { x = lerp(a[0], b[0], t); y = lerp(a[1], b[1], t); }
      out[o + 2 * j] = x * W; out[o + 2 * j + 1] = y * H; }
    out[o + 2 * j] = P(n - 1)[0] * W; out[o + 2 * j + 1] = P(n - 1)[1] * H;
  }
  function share(A, B) { const n = A.length, L = []; let sum = 0; const far = p => p[0] < -.1 || p[0] > 1.1 || p[1] < -.25 || p[1] > 1.25;
    for (let k = 0; k < n - 1; k++) { let l = 40; for (const Q of [A, B]) l += Math.hypot((Q[k + 1][0] - Q[k][0]) * W, (Q[k + 1][1] - Q[k][1]) * H) * (far(Q[k]) && far(Q[k + 1]) ? .25 : 1); L.push(l); sum += l; }
    const c = L.map(l => Math.max(3, Math.round(l / sum * (M - 1)))); let d = M - 1 - c.reduce((a, b) => a + b);
    while (d) { let k = -1; for (let i = 0; i < c.length; i++) { if (d < 0 && c[i] <= 3) continue; if (k < 0 || (d > 0 ? L[i] / c[i] > L[k] / c[k] : L[i] / c[i] < L[k] / c[k])) k = i; } c[k] += Math.sign(d); d -= Math.sign(d); } return c; }
  function lie(gi, guides) {
    const f = (few[gi] || SHARES[gi]).map((v, i, a) => v < 0 ? a.slice(i).find(u => u >= 0) : v), m = f.length, out = new Float32Array(m * M * 2), cnt = share(guides[0][1], guides[guides.length - 1][1]);
    for (let s = 0; s < m; s++) { let q = 0; while (q < guides.length - 2 && f[s] > guides[q + 1][0]) q++; const [fa, A] = guides[q], [fb, B] = guides[q + 1];
      path(A.map((p, k) => { const u = clamp((f[s] - fa) / (fb - fa) + (s && s < m - 1 ? .07 * (hash(k * 31 + s, gi + 7) - .5) : 0), 0, 1); return [lerp(p[0], B[k][0], u), lerp(p[1], B[k][1], u)]; }), cnt, out, s * M * 2); }
    let n = 0; out.corners = cnt.map(c => n += c); return out;
  }
  const settle = () => { lies = set.map((G, gi) => { const ks = Object.keys(G).map(Number).sort((a, b) => a - b); return { k0: ks[0], k1: ks[ks.length - 1], at: Object.fromEntries(ks.map(k => [k, lie(gi, G[k])])) }; }); };

  /* ---- where we are in the pile ---- */
  function where(scroll) {               // which picture, as a number: still while its words pass the middle of the screen, on the move while the ground between does
    const R = scenes.filter(Boolean); if (!R.length) return 0; const c = scroll + H * .5, e = H * .12;
    for (let i = 0; i < R.length; i++) { const n = R[i + 1], a = R[i].y1 - e; if (!n || c <= a) return R[i].k; const b = Math.max(a + 60, n.y0 + e); if (c < b) return lerp(R[i].k, n.k, smooth(0, 1, (c - a) / (b - a))); }
    return R[R.length - 1].k;
  }
  const crack = () => low ? [-.1 * W, LOW(-.1) * H, 1.1 * W, LOW(1.1) * H] : W < 900 ? [-.1 * W, RIFT(-.1) * H, 1.1 * W, RIFT(1.1) * H] : [FAULT(-.08) * W, -.08 * H, FAULT(1.08) * W, 1.08 * H];
  const steep = () => lerp(.2, .03, ra / LAST);
  function aim(scroll) {
    ra = where(scroll); lo = NS; hi = 0; const tie = k => { const S = scenes[k]; return S ? .3 * clamp(S.rest - scroll, -.5 * H, .5 * H) : 0; };
    for (let gi = 0; gi < PILE.length; gi++) { const L = lies[gi], s0 = first[gi], s1 = first[gi + 1];
      if (ra < L.k0 - 1.6 || ra > L.k1 + .99) continue; lo = Math.min(lo, s0); hi = Math.max(hi, s1);
      const k = clamp(Math.floor(ra), L.k0, L.k1), q = Math.min(L.k1, k + 1), A = L.at[k], B = L.at[q], t = clamp(ra - k, 0, 1) * (q > k), off = lerp(tie(k), tie(q), t) + (ra > L.k1 ? -(ra - L.k1) * 1.3 * H : ra < L.k0 ? (L.k0 - ra) * (low ? 1.9 : 1.1) * H : 0);
      for (let i = s0 * M, o = 0; i < s1 * M; i++, o += 2) { TX[i] = lerp(A[o], B[o], t); TY[i] = lerp(A[o + 1], B[o + 1], t) + off; } }
    if (rowsY) { const s0 = first[4], u = clamp(ra - 3, -1, 1), A = lies[4].at[3]; if (hi > s0 && lo < first[5]) for (let r = 0; r < 5; r++) for (let j = 0, i = (s0 + r) * M, o = r * M * 2; j < M; j++, i++, o += 2) { TX[i] = A[o]; TY[i] = rowsY[r] - scroll + A[o + 1] * (1 - Math.abs(u) * .6); } }
    const near = Math.max(0, 1 - Math.abs(ra - 1) * 2.5); if (near) { const [x0, y0, x1, y1] = crack(), l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l, C = lies[1].at[1].corners, k = W < 900 ? 1 : 0, c0 = k ? C[0] : 0; if (hi > first[1]) for (let s = first[1]; s < first[2]; s++) for (let j = 0, i = s * M; j < M; j++, i++) { const d = ((TX[i] - x0) * uy - (TY[i] - y0) * ux) / (Math.min(W, H) * .5), u = near * (j < c0 ? 0 : j <= C[k] ? -.5 : j < C[k + 1] ? 0 : j > C[k + 2] ? 0 : 1) * Math.exp(-d * d); SX[i] = u * ux; SY[i] = u * uy; } }
    else if (sliding) { SX.fill(0); SY.fill(0); slip = slipV = 0; } sliding = near > 0;
    AX.set(TX); AY.set(TY); clear(TX, TY, scroll, steep(), true);
    for (let q = 0; q < 2; q++) { for (let s = lo; s < hi; s++) for (let j = 1, i = s * M + 1; j < M - 1; j++, i++) { let m = 0; for (let k = Math.max(-j, -3); k <= Math.min(M - 1 - j, 3); k++) m = Math.max(m, Math.abs(TX[i + k] - AX[i + k]) + Math.abs(TY[i + k] - AY[i + k])); if (m < 4) continue;      // where words have pushed a sheet aside it bends, it doesn't crumple
        const f = Math.min(.5, m / 60); EX[i] = f * ((TX[i - 1] + TX[i + 1]) / 2 - TX[i]); EY[i] = f * ((TY[i - 1] + TY[i + 1]) / 2 - TY[i]); TX[i] += EX[i]; TY[i] += EY[i]; }
      clear(TX, TY, scroll, steep(), true); }
    pass(scroll); normals();
  }
  function normals() {
    for (let s = lo; s < hi; s++) for (let j = 0, i = s * M; j < M; j++, i++) { const p = j ? i - 1 : i, q = j < M - 1 ? i + 1 : i, dx = TX[q] - TX[p], dy = TY[q] - TY[p], l = Math.hypot(dx, dy) || 1; NX[i] = -dy / l; NY[i] = dx / l;
      GAP[i] = s < hi - 1 && strands[s].i < strands[s].n - 1 ? clamp(.4 * ((TX[i + M] - TX[i]) * NX[i] + (TY[i + M] - TY[i]) * NY[i]), 0, 7) : 0; }
  }
  /* ---- words are solid ---- */
  // A boundary that belongs over a block of words may be above it or beside it, never under it, and the other way about.
  // The room a block needs is a blunt wedge, steeper higher up the page, not a box.
  function clear(PX, PY, scroll, tilt, soft) { const live = PX === X; const side = soft ? PX : TX;
    for (const R of rooms) { if (!R.s.length || R.y0 - scroll > H * 1.5 || R.y1 - scroll < -H * .6) continue;
      for (const q of R.s) { const y0 = q.y - scroll, y1 = y0 + q.h; if (y0 > H * 1.4 || y1 < -H * .4) continue; const cx = q.x + q.w / 2;
        for (let s = lo; s < hi; s++) { const S = strands[s], over = S.over <= R.k, bed = S.g === 4 || (R.k >= 3 && R.k <= 8);
          const far = over ? first[S.g + 1] - 1 - s : s - first[S.g], m = soft ? bed ? 20 : (low ? 30 : 46) + (S.g === 1 ? 1 : low ? 2 : 9) * Math.min(4, far) : bed ? 17 : low ? 26 : 36, tl = bed ? .02 : tilt;
          const xl = q.x - m, xr = q.x + q.w + m, ey = over ? y0 - m : y1 + m;
          for (let i = s * M, e = i + M; i < e; i++) { const v = over ? PY[i] - ey : ey - PY[i]; if (v < -tl * 900) continue;
            const left = q.left && (!q.right || side[i] < cx), u = left ? PX[i] - xl : xr - PX[i], eu = (left ? q.left && (q.right || PX[i] < q.x + q.w) : q.right && (q.left || PX[i] > q.x)) ? u + tl * clamp(v, 0, 520) : 1e9, ev = v + tl * clamp(u, 0, 900); if (eu <= 0 || ev <= 0) continue;
            if (eu < ev) { PX[i] += left ? -eu : eu; if (live && (left ? VX[i] > 0 : VX[i] < 0)) VX[i] *= -.1; } else { PY[i] += over ? -ev : ev; if (live && (over ? VY[i] > 0 : VY[i] < 0)) VY[i] *= -.1; } }
          for (let c = 0; c < 2; c++) { if (c ? !q.right : !q.left) continue; const cxx = c ? xr : xl;                 // and no stretch between two nodes may cut the corner
            for (let i = s * M, e = i + M - 1; i < e; i++) { const a = PX[i] - cxx, b = PX[i + 1] - cxx; if (a * b >= 0) continue; const t = a / (a - b), y = PY[i] + (PY[i + 1] - PY[i]) * t, dy = over ? y - ey : ey - y; if (dy <= 0 || dy > H * 1.5) continue;
              const dx = PX[i + 1] - PX[i], dY = PY[i + 1] - PY[i], l = Math.hypot(dx, dY) || 1, h = dy * Math.abs(dx) / l, nx = (c ? 1 : -1) * Math.abs(dY) / l, ny = (over ? -1 : 1) * Math.abs(dx) / l; PX[i] += nx * h; PX[i + 1] += nx * h; PY[i] += ny * h; PY[i + 1] += ny * h; } } } } }
  }

  // Each block of words must lie in its own sheet: a line straight up from it crosses every boundary above it an odd number of times, the others an even number.
  function under(PX, PY, s, x, y) { let odd = false; for (let i = s * M, e = i + M - 1; i < e; i++) if ((PX[i] > x) !== (PX[i + 1] > x) && PY[i] + (PY[i + 1] - PY[i]) * (x - PX[i]) / (PX[i + 1] - PX[i]) < y) odd = !odd; return odd; }
  function pass(scroll) {                // a bed that has gone round a block on the wrong side is laid straight past it on the right one
    for (let t = 0; t < 3; t++) { let any = false; for (const R of rooms) for (const q of R.s) { const y0 = q.y - scroll, y1 = y0 + q.h; if (y0 > H * 1.1 || y1 < -H * .1) continue; const x = q.x + q.w / 2, y = (y0 + y1) / 2, l = q.x - 40, r = q.x + q.w + 40;
        for (let s = lo; s < hi; s++) { const S = strands[s], over = S.over <= R.k; if (under(TX, TY, s, x, y) === over) continue; any = true; const ey = over ? y0 - 40 - 7 * (first[S.g + 1] - 1 - s) : y1 + 40 + 7 * (s - first[S.g]);
          for (let i = s * M, e = i + M; i < e; i++) { const cross = i < e - 1 && (TX[i] > x) !== (TX[i + 1] > x) && (over ? TY[i] + TY[i + 1] > 2 * ey : TY[i] + TY[i + 1] < 2 * ey); if (cross) { TX[i] = clamp(TX[i], l, r); TX[i + 1] = clamp(TX[i + 1], l, r); TY[i] = TY[i + 1] = ey; } else if (TX[i] > l && TX[i] < r && (over ? TY[i] > ey : TY[i] < ey)) TY[i] = ey; } } }
      if (!any) return; clear(TX, TY, scroll, steep(), false); } }
  function right(scroll) { for (const R of rooms) for (const q of R.s) { const y0 = q.y - scroll; if (y0 > H || y0 + q.h < 0) continue; const y = clamp(y0 + q.h / 2, Math.min(4, y0 + q.h - 1), Math.max(H - 4, y0 + 1));
    for (let s = lo; s < hi; s++) for (const f of [.02, .5, .98]) { const x = q.x + q.w * f, want = strands[s].over <= R.k; if (under(X, Y, s, x, y) === want) continue; for (let i = s * M; i < s * M + M; i++) { X[i] = TX[i]; Y[i] = TY[i]; VX[i] = VY[i] = OX[i] = OY[i] = 0; } } } }

  /* ---- layout ---- */
  function layout(o) {
    W = o.w; H = o.h; dpr = o.dpr || Math.min(2, globalThis.devicePixelRatio || 1); const cw = Math.round(W * dpr), ch = Math.round(H * dpr); if (Math.abs(canvas.width - cw) > 1 || Math.abs(canvas.height - ch) > 1) { canvas.width = cw; canvas.height = ch; }
    dpr = canvas.width / W; low = W < 900 && H < 520; set = W < 900 ? low ? SHORT : TALL : WIDE; few = W >= 900 ? {} : low ? FEWEST : W < 360 ? FEWER : FEW; rooms = ROOMS.map((id, k) => ({ id, k, s: [] })); floor = H;
    for (const q of o.fixed || []) if (q.y > H * .5) floor = Math.min(floor, q.y);
    for (const sec of o.sections || []) { const S = (sec.solids || []).filter(q => q.w > 0 && q.h > 0 && !q.fixed); for (const q of sec.solids || []) if (q.fixed && q.y > H * .5) floor = Math.min(floor, q.y);
      const named = S.some(q => q.room && q.room !== sec.id && ROOMS.includes(q.room)), put = (id, q) => rooms[ROOMS.indexOf(id)]?.s.push(q);
      if (!named && sec.id === 'projects') { let end = -1e9; const cuts = []; S.sort((a, b) => a.y - b.y).forEach((q, i) => { if (i > 1 && q.y > end) cuts.push([q.y - end, i]); end = Math.max(end, q.y + q.h); }); const at = cuts.sort((a, b) => b[0] - a[0]).slice(0, 2).map(c => c[1]); S.forEach((q, i) => put('p' + (1 + at.filter(c => i >= c).length), q)); }
      else if (!named && sec.id === 'skills') S.sort((a, b) => a.y - b.y).forEach((q, i) => put(i && S.length > 5 ? 's' + Math.min(5, i) : 'skills', q));
      else for (const q of S) put(ROOMS.includes(q.room) ? q.room : sec.id === 'projects' ? 'p1' : sec.id, q); }
    scenes = []; for (const R of rooms) { if (!R.s.length) continue; const x0 = Math.min(...R.s.map(q => q.x)), x1 = Math.max(...R.s.map(q => q.x + q.w)); R.y0 = Math.min(...R.s.map(q => q.y)); R.y1 = Math.max(...R.s.map(q => q.y + q.h));
      for (const q of R.s) { q.left = q.x > W * .2; q.right = W - q.x - q.w > W * .2; } const k = SCENE[R.k], sec = (o.sections || []).find(s => s.top <= R.y0 && s.top + s.height > R.y0), S = scenes[k] ||= { k, y0: 1e9, y1: -1e9, rest: Math.min(k > 4 && k < 7 ? R.y0 - H * (W < 900 ? .38 : .16) : sec ? sec.top : 0, (o.docH || 1e9) - H) }; S.y0 = Math.min(S.y0, R.y0); S.y1 = Math.max(S.y1, R.y1); }
    const row = i => rooms[ROOMS.indexOf('s' + i)]; rowsY = null; if (row(1).s.length && row(5).s.length) { rowsY = []; for (let i = 1; i < 6; i++) { const up = i > 1 ? row(i - 1).y1 : rooms[3].s.length ? rooms[3].y1 : row(1).y0 - 40; rowsY.push(i === 1 ? Math.max(row(1).y0 - Math.max(20, (row(2).y0 - row(1).y1) / 2), (up + row(1).y0) / 2) : (up + row(i).y0) / 2); } }
    const size = W + 'x' + H; settle(); if (size !== shown) laid = false; shown = size; lastScroll = null; wake();
  }
  const wake = () => { asleep = false; quiet = 0; idle = 0; creaks = 0; };

  /* ---- time ---- */
  function lay(a = lo, b = hi) { for (let i = a * M; i < b * M; i++) { X[i] = TX[i]; Y[i] = TY[i]; VX[i] = VY[i] = OX[i] = OY[i] = 0; } laid = true; }
  function follow(scroll) {
    if (scroll === lastScroll) return; const a = lo, b = hi, jump = lastScroll !== null && Math.abs(scroll - lastScroll) > H * .5; aim(scroll);
    if (!laid || reduced) { lay(); if (!opened && !reduced) drop(.5); opened = true; } else for (let s = lo; s < hi; s++) { if (!jump && s >= a && s < b) continue; lay(s, s + 1); if (jump) drop(1, s, s + 1); }
    lastScroll = scroll; wake();
  }
  function drop(k, a = lo, b = hi) {     // a jump: the ground comes down from above, and what lies under the words is driven up
    for (let s = a; s < b; s++) { const S = strands[s], up = S.over <= roomNow(); for (let i = s * M; i < s * M + M; i++) Y[i] += k * (up ? -H * (.55 + .09 * (first[S.g + 1] - s) + .12 * wob(X[i] / W * 2, s + 3)) : H * .34); } }
  const roomNow = () => [0, 1, 2, 3, 9, 10, 11, 12][Math.round(ra)];
  const K = 62, PULL = 5600, LEAN = 13000, DENT = 14000, ALONG = 900, ACROSS = 520;
  function step(dt, input) {
    const t0 = performance.now(), scroll = input.scroll || 0; time += dt; follow(scroll); if (reduced) { asleep = true; return; }
    for (let i = lo * M; i < hi * M; i++) { EX[i] = X[i] - TX[i] - OX[i] - SX[i] * slip; EY[i] = Y[i] - TY[i] - OY[i] - SY[i] * slip; }
    loose = Math.max(0, loose - dt / 2.6); const soft = 1 - .62 * smooth(0, .5, loose), KK = K * soft, AL = ALONG * soft, AC = ACROSS * soft, C0 = lerp(3, 7.5, smooth(.38, 1, soft));
    for (let s = lo; s < hi; s++) { const up = s > lo ? -M : 0, dn = s < hi - 1 ? M : 0;
      for (let j = 0, i = s * M; j < M; j++, i++) { const l = j ? i - 1 : i, r = j < M - 1 ? i + 1 : i, ex = EX[i], ey = EY[i], d = Math.hypot(ex, ey), k = d * KK > PULL ? PULL / d : KK, c = lerp(C0, 2, smooth(40, 220, d));
        AX[i] = -k * ex - c * VX[i] + AL * (EX[l] + EX[r] - 2 * ex) + AC * (EX[i + up] + EX[i + dn] - 2 * ex) + 9 * (VX[l] + VX[r] - 2 * VX[i]);
        AY[i] = -k * ey - c * VY[i] + AL * (EY[l] + EY[r] - 2 * ey) + AC * (EY[i + up] + EY[i + dn] - 2 * ey) + 9 * (VY[l] + VY[r] - 2 * VY[i]); } }
    bulk(); buckle(input); hands(dt, input);
    WX.set(X); WY.set(Y); const calm = idle > 8.8 ? Math.exp(-(idle - 8.8) * 8 * dt) : 1; for (let i = lo * M; i < hi * M; i++) { VX[i] = (VX[i] + AX[i] * dt) * calm; VY[i] = (VY[i] + AY[i] * dt) * calm; const v = Math.abs(VX[i]) + Math.abs(VY[i]); if (v > 6000) { VX[i] *= 6000 / v; VY[i] *= 6000 / v; } X[i] += VX[i] * dt; Y[i] += VY[i] * dt; if (!(X[i] - X[i] === 0 && Y[i] - Y[i] === 0)) { bad++; X[i] = TX[i]; Y[i] = TY[i]; VX[i] = VY[i] = 0; } }
    for (let s = lo; s < hi - 1; s++) for (let i = s * M; i < s * M + M; i++) { const nx = NX[i], ny = NY[i], q = i + M, o = GAP[i] - (X[q] - X[i]) * nx - (Y[q] - Y[i]) * ny; if (o > 0) { const h = Math.min(o, 40) * .5; X[i] -= nx * h; Y[i] -= ny * h; X[q] += nx * h; Y[q] += ny * h; } }
    clear(X, Y, scroll, steep() * .5, false); clear(X, Y, scroll, steep() * .5, false); right(scroll);
    rest(dt); let sum = 0, cnt = 0; for (let i = lo * M; i < hi * M; i += 3) if (X[i] > 0 && X[i] < W && Y[i] > 0 && Y[i] < H) { sum += Math.abs(VX[i]) + Math.abs(VY[i]); cnt++; }
    const m = cnt ? sum / cnt : 0; if (m > peak) peak = m; else if (peak > 420 && m < peak * .4) { api.onimpact?.(clamp(peak / 2200, .15, 1)); peak = 0; } else peak *= 1 - dt;
    let fast = 0; for (let i = lo * M; i < hi * M; i++) { const v = Math.abs(X[i] - WX[i]) + Math.abs(Y[i] - WY[i]); if (v > fast) fast = v; } fast /= dt;      // how far things really moved, not how hard they push
    if (fast > 3 + Math.max(0, idle - 8.8) * 12) quiet = 0; else quiet += dt; asleep = idle > 8.8 && (quiet > 1 || idle > 12.5); cost += performance.now() - t0; costN++;
  }
  function bulk() {                       // a sheet keeps its bulk: pressed in one place, it swells everywhere else
    for (let s = lo; s < hi - 1; s++) { let q = 0; const a = s * M; for (let i = a; i < a + M; i++) q += (EX[i + M] - EX[i]) * NX[i] + (EY[i + M] - EY[i]) * NY[i]; q *= 260 / M;
      for (let i = a; i < a + M; i++) { const fx = NX[i] * q, fy = NY[i] * q; AX[i] += fx; AY[i] += fy; AX[i + M] -= fx; AY[i + M] -= fy; } }
  }
  function rest(dt) {                    // what has slipped stays until the visitor leaves the section; the break closes slowly, and now and then something gives a little
    idle += dt; if (Math.abs(ra - home) > .45) { home = Math.round(ra); gone = true; }
    if (gone) { const r = 260 * dt; let any = false; for (let i = lo * M; i < hi * M; i++) { const d = Math.hypot(OX[i], OY[i]); if (!d) continue; const k = d <= r ? 0 : 1 - r / d; OX[i] *= k; OY[i] *= k; any = true; } gone = any; if (any) quiet = 0; }
    if (landing && (landing.t -= dt) < 0) { const l = landing; landing = null; shock(l.x, l.y, 260, 0, 300 * l.k, 240 * l.k); api.onimpact?.(l.k); }
    if (slipV || slip) { const pull = idle > 1.6 ? -7 * slip : 0, grip = 240; slipV += pull * dt; const f = grip * dt; slipV = Math.abs(slipV) <= f ? 0 : slipV - Math.sign(slipV) * f; slip = clamp(slip + slipV * dt, -90, 90); if (Math.abs(slip) === 90) slipV *= -.2; if (idle > 1.6 && !slipV) slip = Math.abs(slip) < 12 * dt ? 0 : slip - Math.sign(slip) * 12 * dt; if (slip) quiet = 0; }
    if (creaks < 3 && idle > 2.4 + creaks * 2.6) { creaks++; for (let t = 0; t < 30; t++) { const s = lo + (life() * (hi - lo) | 0), j = 5 + (life() * (M - 10) | 0), i = s * M + j; if (X[i] < 30 || X[i] > W - 30 || Y[i] < 30 || Y[i] > floor - 30) continue;
      const way = life() < .5 ? -1 : 1; for (let k = -5; k <= 5; k++) { const q = i + k, w = Math.exp(-k * k / 8), a = q % M ? q - 1 : q, dx = X[q] - X[a], dy = Y[q] - Y[a], l = Math.hypot(dx, dy) || 1; VX[q] += way * w * 130 * dx / l; VY[q] += way * w * 130 * dy / l; OX[q] += NX[q] * w * 5; OY[q] += NY[q] * w * 5; } break; } }
  }
  function shock(x, y, r, vx, vy, out = 0) { for (let i = lo * M; i < hi * M; i++) { const dx = X[i] - x, dy = Y[i] - y, d = Math.hypot(dx, dy) || 1, w = Math.exp(-(d * d) / (r * r)); if (w < .01) continue; VX[i] += w * (vx + out * dx / d); VY[i] += w * (vy + out * dy / d); } }
  function give(x, y) {                  // held too long: the ground under the hand goes down for good, and the shock runs out from it
    const r = Math.min(W, H) * .26; for (let i = lo * M; i < hi * M; i++) { const dx = X[i] - x, dy = Y[i] - y, w = Math.exp(-(dx * dx + dy * dy) / (r * r)); if (w < .02) continue; const k = Math.min(1, 100 / (1 + Math.hypot(OX[i], OY[i] + 52 * w))); OX[i] = (OX[i] + dx * .1 * w) * k; OY[i] = (OY[i] + 52 * w) * k; }
    shock(x, y, r * 1.5, 0, 420, 260); slipV += 230 * (x < W * .3 ? -1 : 1); api.onimpact?.(.35);
  }
  function buckle(input) {               // Expertise: what is pressed in on one side makes the folds on the other side deepen and give
    const near = 1 - Math.abs(ra - 2) * 2.5; if (near <= 0 || hi <= first[2] || lo > first[2]) return; const a = first[2], last = first[3] - 1; let L = 0, R = 0, nl = 0, nr = 0, ml = 0, mr = 0;
    for (let i = last * M; i < last * M + M; i++) { if (TY[i] < 0 || TY[i] > H || TX[i] < 0 || TX[i] > W) continue; if (TX[i] < W / 2) { L += EX[i]; ml += TX[i]; nl++; } else { R -= EX[i]; mr += TX[i]; nr++; } } if (!nl || !nr) return; L /= nl; R /= nr; ml /= nl; mr /= nr;
    const p = input.pointer, press = p?.on && p.down && !held?.moved ? 34 * smooth(.1, 1.2, p.held || 0) : 0, want = (press ? press * (p.x < W / 2 ? 1 : -1) : 0) + clamp((L - R) * 1.6, -45, 45); squeeze += (want - squeeze) * .035; const q = Math.abs(squeeze) * near; if (q < .3) return;
    for (let s = a; s <= last; s++) for (let i = s * M, l = last * M; i < s * M + M; i++, l++) { const left = TX[l] < W / 2; if (left === squeeze > 0 || TY[l] < -40 || TY[l] > H + 40) continue; const fold = clamp((TX[l] - (left ? ml : mr)) / (W * .07), -1, 1), out = left ? -1 : 1; AX[i] += q * (430 * fold + 90 * out); AY[i] += q * 60 * Math.sin(TY[l] / H * 9); }
  }
  function hands(dt, input) {
    const p = input.pointer; if (!p) return; finger = p.type === 'touch' || p.type === 'pen'; if (!p.on && !p.down) return; const v = Math.hypot(p.vx, p.vy); if (v > 15 || p.down) { quiet = 0; idle = 0; creaks = 0; }
    if (held && Math.hypot(p.x - held.x, p.y - held.y) > 14) held.moved = true;
    if (held?.moved) {                    // hold of one sheet: it comes with the hand, heavier the further it goes, and brings the others
      const dx = p.x - held.x, dy = p.y - held.y, d = Math.hypot(dx, dy), k = 1 / (1 + d / (Math.min(W, H) * .5)); held.d = d;
      for (let s = Math.max(lo, held.s - 7); s < Math.min(hi, held.s + 8); s++) for (let j = Math.max(0, held.j - 26); j <= Math.min(M - 1, held.j + 26); j++) { const i = s * M + j, w = Math.exp(-((j - held.j) ** 2) / held.w - (s - held.s) ** 2 / 20); if (w < .02) continue; AX[i] += 4200 * w * (dx * k * w - EX[i]) - 40 * w * VX[i]; AY[i] += 4200 * w * (dy * k * w - EY[i]) - 40 * w * VY[i];  }
      return; }
    const sweep = smooth(500, 1800, v), slow = smooth(15, 110, v) * (1 - sweep), h = p.held || 0, wait = p.down ? 0 : smooth(.2, 1.7, p.still || 0), press = p.down ? 11000 + 15000 * smooth(0, 1.1, h) : 0;
    if (!p.down) given = false; else if (h > 1.15 && !given) { given = true; give(p.x, p.y); }
    if (v < 1 && !wait && !press) return; if (sweep > .3 && Math.abs(ra - 1) < .3) slipV += p.vy * sweep * dt * 1.6 * (p.x < W * .25 ? -1 : 1);
    const size = clamp(Math.min(W, H) / 800, .55, 1.15), R = size * (wait ? lerp(130, 215, wait) : p.down ? 140 : lerp(135, 180, sweep)), f = lerp(9, 15, sweep) * Math.min(1, 2600 / (v + 1));
    // a still hand draws the beds to it, a slow one dents them as it goes by, a fast one drags them along, a weight on them pushes them down and apart
    for (let i = lo * M; i < hi * M; i++) { const dx = X[i] - p.x, dy = Y[i] - p.y, d2 = (dx * dx + dy * dy) / (R * R); if (d2 > 5) continue; const w = Math.exp(-d2), d = Math.sqrt(d2) * R, u = 1 / (d + 20), out = slow * DENT * (ra < .5 ? 1.8 : 1) + press * .75 - wait * LEAN * (ra < .5 ? 1.9 : 1) * Math.min(1, d / 50);
      AX[i] += w * (p.vx * f + out * dx * u); AY[i] += w * (p.vy * f + press * .45 + out * dy * u); }
  }
  function event(name, data = {}) {
    wake(); const x = data.x ?? W / 2, y = data.y ?? H, k = data.strength ?? data.v ?? .5;
    if (name === 'press' && !held) shock(x, y, 150, 0, 330, 300);
    else if (name === 'release') { if (held) { const d = Math.hypot(x - held.x, y - held.y); held.d = Math.max(held.d || 0, d); if (d > 14) held.moved = true; } if (held?.moved) { const p = held, k = clamp((p.d || 0) / 260, 0, 1); held = null; loose = 1; landing = { t: .42, x, y, k: .15 + .55 * k };
      // pulled too far it slips, and stays; a quick pull carries on by its own weight after the hand has gone
      const kx = (x - p.x) / (1 + (p.d || 0) / (Math.min(W, H) * .5)), ky = (y - p.y) / (1 + (p.d || 0) / (Math.min(W, H) * .5)), keep = .5 * smooth(70, 190, p.d || 0);
      for (let s = Math.max(lo, p.s - 7); s < Math.min(hi, p.s + 8); s++) for (let j = Math.max(0, p.j - 26); j <= Math.min(M - 1, p.j + 26); j++) { const i = s * M + j, w = Math.exp(-((j - p.j) ** 2) / p.w - (s - p.s) ** 2 / 20); if (w < .02) continue;
        const ax = kx * w, ay = ky * w; OX[i] = clamp(OX[i] + ax * keep, -120, 120); OY[i] = clamp(OY[i] + ay * keep, -120, 120); VX[i] += clamp((ax - EX[i]) * 7, -900, 900); VY[i] += clamp((ay - EY[i]) * 7, -900, 900); }
      shock(x, y, 150, clamp(data.vx || 0, -1500, 1500) * .3, clamp(data.vy || 0, -1500, 1500) * .3); slipV += (y - p.y) * .9; } else { held = null; shock(x, y, 150, 0, -120, -60 * Math.min(2, data.held || 0)); } }
    else if (name === 'impact') { if (data.kind === 'break') shock(x, y, 420, 0, 260 * k, 300 * k); else { slipV += 260 * k; for (let i = lo * M; i < hi * M; i++) { const deep = clamp(Y[i] / H, 0, 1); VY[i] += k * 340 * (.35 + .65 * deep) * (.7 + .5 * wob(X[i] / 160, 9)) * Math.exp(-(((X[i] - x) / W) ** 2)); } } }
    else if (name === 'go') { held = null; OX.fill(0); OY.fill(0); }
  }
  function grab(x, y) {
    if (reduced || !laid) return false; const reach = finger ? 34 : 170; let best = reach, at = -1;
    for (const R of rooms) for (const q of R.s) { const t = q.y - lastScroll; if (x > q.x - 12 && x < q.x + q.w + 12 && y > t - 12 && y < t + q.h + 12) return false; }
    if (y > floor) return false; for (let i = lo * M; i < hi * M; i++) { const d = Math.hypot(X[i] - x, Y[i] - y); if (d < best) { best = d; at = i; } } if (at < 0) return false;
    held = { s: at / M | 0, j: at % M, x, y, w: 150, t: 0 }; wake(); return true;
  }

  /* ---------- painting ---------- */
  // Every boundary is drawn as a smooth curve through its nodes, a little off true, always off in the same places. The black is laid beside it by the same hand.
  const Q = 3, pts = new Float32Array((M * Q + 1) * 2), raw = new Float32Array(M * 2);
  function edge(s) { const a = s * M; let L = 0; for (let j = 0; j < M; j++) { const i = a + j; if (j) L += Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]); const e = (strands[s].g === 4 ? .45 : 1) * (6 * wob(j * .23, s * 3 + 1) + 2.2 * wob(j * .71, s + 40)); raw[2 * j] = X[i] + NX[i] * e; raw[2 * j + 1] = Y[i] + NY[i] * e; }
    let n = 0; for (let j = 0; j < M - 1; j++) { const p = 2 * (j ? j - 1 : 0), q = 2 * j, r = q + 2, t = 2 * Math.min(M - 1, j + 2); for (let k = 0; k < Q; k++) { const u = k / Q, u2 = u * u, u3 = u2 * u, a0 = -.4 * u3 + .8 * u2 - .4 * u, a1 = 1.6 * u3 - 2.6 * u2 + 1, a2 = -1.6 * u3 + 2.2 * u2 + .4 * u, a3 = .4 * u3 - .4 * u2; pts[n++] = a0 * raw[p] + a1 * raw[q] + a2 * raw[r] + a3 * raw[t]; pts[n++] = a0 * raw[p + 1] + a1 * raw[q + 1] + a2 * raw[r + 1] + a3 * raw[t + 1]; } }
    pts[n++] = raw[2 * M - 2]; pts[n++] = raw[2 * M - 1]; return n; }
  // One stroke for each limb of a fold, run a little past the corner, the way a hand does it.
  const run = new Float32Array((M * Q + 8) * 2);
  function strokes(S, s, n) {
    const L = lies[S.g], C = L.at[clamp(Math.round(ra), L.k0, L.k1)].corners; let a = 0;
    for (let c = 0; c < C.length; c++) { const b = Math.min(n - 1, C[c] * Q); if (W < 900 && S.g === 1 && Math.abs(ra - 1) < .3 && (c === 2 || (c === 0 && S.i < S.n - 1))) { a = b; continue; } /* on a phone the break is one stroke, and so is the bed under it */ let m = 0, off = true, len = 0; for (let k = a; k <= b; k++) { const x = pts[2 * k], y = pts[2 * k + 1]; if (k > a) len += Math.hypot(x - pts[2 * k - 2], y - pts[2 * k - 1]); if (x > -60 && x < W + 60 && y > -60 && y < H + 60) off = false; }
      if (!off && b - a > 3 && len > 44) { const over = 6 + 12 * hash(c, s), P = (i, j) => { const x = pts[2 * i], y = pts[2 * i + 1], l = Math.hypot(x - pts[2 * j], y - pts[2 * j + 1]) || 1; run[m++] = x + (x - pts[2 * j]) / l * over; run[m++] = y + (y - pts[2 * j + 1]) / l * over; };
        if (c) P(a + 1, a + 4); for (let k = a + (c ? 1 : 0); k <= b - 1; k++) { const x = pts[2 * k], y = pts[2 * k + 1]; if (m > 3) { const ax = x - run[m - 2], ay = y - run[m - 1], bx = run[m - 2] - run[m - 4], by = run[m - 1] - run[m - 3], l = Math.hypot(ax, ay); if (l < 7 || (l < 60 && ax * bx + ay * by < -.1 * l * Math.hypot(bx, by))) continue; } run[m++] = x; run[m++] = y; } P(b - 1, b - 4); oilstick(g, run.subarray(0, m), S.line, s * 7 + c); }
      a = b; }
  }
  function breakLine() {                  // the fault, drawn where the sheets are really broken
    const w = 1 - Math.abs(ra - 1) * 3; if (w <= .05 || lo > first[1] || hi <= first[1]) return; const C = lies[1].at[1].corners.slice(W < 900 ? 1 : 0); let ox = 0, oy = 0, n = 0;
    for (let s = first[1]; s < first[2]; s++) for (const c of [C[0], C[1]]) { const i = s * M + c; if (X[i] < 0 || X[i] > W || Y[i] < 0 || Y[i] > H) continue; ox += X[i] - TX[i] - SX[i] * slip; oy += Y[i] - TY[i] - SY[i] * slip; n++; } if (n) { ox /= n; oy /= n; }
    const [x0, y0, x1, y1] = crack(); let m = 0; const put = () => { if (m > 6) oilstick(g, run.subarray(0, m), (W < 900 ? 15 : 20) * Math.min(1, w * 1.6), 77); m = 0; };
    for (let k = 0; k <= 40; k++) { const x = lerp(x0, x1, k / 40) + ox, y = lerp(y0, y1, k / 40) + oy; let hit = false; for (const r of [0, 1, 2]) for (const q of rooms[r].s) { const t = q.y - lastScroll; if (x > q.x - 44 && x < q.x + q.w + 44 && y > t - 44 && y < t + q.h + 44) hit = true; } if (hit) put(); else { run[m++] = x; run[m++] = y; } } put();
  }
  function draw(input) {
    const t0 = performance.now(); follow(input.scroll || 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = lo ? strands[lo - 1].col : TOP; g.fillRect(0, 0, W, H);
    for (let s = lo; s < hi; s++) { const S = strands[s]; if (few[S.g]?.[S.i] < 0) continue; const n = edge(s); g.fillStyle = S.col; g.beginPath(); g.moveTo(-W, H * 3); g.lineTo(-W, pts[1]); for (let k = 0; k < n; k += 2) g.lineTo(pts[k], pts[k + 1]); g.lineTo(2 * W, pts[n - 1]); g.lineTo(2 * W, H * 3); g.closePath(); g.fill();
      if (S.line) strokes(S, s, n >> 1); }
    breakLine();
    cost += performance.now() - t0;
  }
  return api = { layout, step, draw, event, grab, state: () => ({ bad, awake: !asleep, ms: costN ? +(cost / costN).toFixed(3) : 0, scene: +ra.toFixed(2) }) };
}
