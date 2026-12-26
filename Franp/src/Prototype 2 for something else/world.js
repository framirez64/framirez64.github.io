// The landing page's world: mountains that wear down into prairie as the page scrolls, with their weather, river and sun.
// Grown from the study examples/identity/site-crossing.html; LOG.md beside it says why things are the way they are.
// Plain JavaScript on purpose: it is one simulation with a lot of small state. `world.d.ts` is what the rest of the site sees.
// The land is carved once, when this file is first loaded. Everything after `startWorld` belongs to one visit to the page.
const SEED = 4;
const HOME = 5, ORDER = [5, 0, 1, 2, 3, 4], LAST = 5;   // seasons in the order of the links, home last; and in the order of the page
const reduced = matchMedia('(prefers-reduced-motion: reduce)'), coarse = matchMedia('(pointer: coarse)');
const DT = 1 / 60;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const INK = '#131210', CREAM = '#f1ebdd', RED = '#d9442b', MAG = '#e83a8c', YEL = '#f4d20c',
      BLUE = '#1d8fd6', SKY = '#27b4e6', GREEN = '#8dc63f', ORG = '#f08a24';
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- the picture of the land ---------- */
// The ground is a net of its own cells, set to its shape in every frame and coloured where it lies, so paint, leaves and grass
// travel with it. A second pass draws ink wherever near ground stands in front of far ground.
const NX = 620, NZ = 176, N = NX * NZ, EDGE = 175;       // cells, from the near edge to the far one. Wide enough that a wide screen sees as deep into the valley as a tall one.
const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform vec2 size; uniform vec4 cam; uniform float cy, P, q, S, t; uniform vec4 front; // cam: x, z, height, lens
const float NX = ${NX}., NZ = ${NZ}., EDGE = ${EDGE}.;
float zed(float d) { const float n = 14., f = 3600.; return (f + n) / (f - n) - 2. * f * n / ((f - n) * d); }`, SIDE = `
int side() { vec2 s = gl_FragCoord.xy / q; float e = front.x - front.y * (size.y - s.y) / size.y; return front.z == 0. ? 0 : (s.x < e) == (front.z > 0.) ? 1 : 0; }`;
const NOISE = `
uint mixn(uvec2 v) { v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; v.x += v.y * 1664525u; return v.x ^ (v.x >> 16u); }
float hash(ivec2 p) { return float(mixn(uvec2(p + 100000)) & 0xffffffu) / 16777216.; }
float vn(vec2 p) { ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + ivec2(1, 0)), f.x), mix(hash(i + ivec2(0, 1)), hash(i + 1), f.x), f.y); }`;
const GROUND_V = HEAD + `
layout(location = 0) in vec2 a; uniform sampler2D hmap; uniform float far, level, sag; out vec2 pos; out vec3 grad;
float at(ivec2 c) { return texelFetch(hmap, clamp(c, ivec2(0), ivec2(NX - 1., NZ - 1.)), 0).r; }
float edge(float x) { x = clamp(x, 0., NX - 1.001); float i = floor(x); return mix(at(ivec2(i, NZ - 1.)), at(ivec2(i + 1., NZ - 1.)), x - i); }
float away(vec2 p) { float e = edge(p.x), s = smoothstep(EDGE, 300., p.y), d = p.y - cam.y;
  float y = mix(e, level + (p.y + 80.) * (.008 * sin(p.x * .011 + p.y * .006) + .007 * sin(p.x * .0043 - p.y * .0031 + 1.)), s) - sag * (p.y - EDGE);
  return y; }
vec2 slope(ivec2 c) { return vec2(at(c + ivec2(1, 0)) - at(c - ivec2(1, 0)), at(c + ivec2(0, 1)) - at(c - ivec2(0, 1))) * .5; }
void main() {
  vec2 p = a; float y;
  if (far > .5) { p.x = cam.x + a.x * (a.y - cam.y); y = away(p) - (a.y < EDGE ? .5 : 0.); grad.xy = vec2(away(p + vec2(6., 0.)) - away(p - vec2(6., 0.)), away(p + vec2(0., 6.)) - away(p - vec2(0., 6.))) / 12.; }
  else { ivec2 c = ivec2(a); y = at(c); grad.xy = slope(c) * .4 + (slope(c + ivec2(1, 0)) + slope(c - ivec2(1, 0)) + slope(c + ivec2(0, 1)) + slope(c - ivec2(0, 1))) * .15; }
  pos = p; float d = p.y - cam.y; grad.z = d;
  gl_Position = vec4((p.x - cam.x) * cam.w * 2. / size.x, d * (1. - 2. * cy / size.y) + 2. * (y - cam.z) * cam.w / size.y, zed(d) * d, d);
}`;
const GROUND_F = HEAD + SIDE + NOISE + `
in vec2 pos; in vec3 grad; out vec4 col;
uniform sampler2D zones, greens, quarter; uniform vec3 pal[50]; uniform vec3 light[2]; uniform vec4 shade[24]; uniform vec4 air[2]; uniform float level0[2]; uniform int clouds; // air: travelled, strength, lean, shadows
const vec3 INK = vec3(19., 18., 16.) / 255.;
void main() {
  int k = side(); float x = pos.x, z = pos.y, d = grad.z; vec2 uv0 = vec2((x + .5) / NX, (z + .5) / NZ), uv = vec2((x + .5) / NX, (z + .5) / NZ), qv = vec2((x + .5) / NX, (z + .5) / NZ);
  float away = smoothstep(EDGE, 240., z), open = smoothstep(.45, 1., P), tree = texture(zones, uv0).b * open * (1. - away), amp = tree > .02 ? .5 : mix(1., 1.8, open); vec2 g = grad.xy * amp;
  vec3 L = light[k]; float l = (-g.x * L.x - g.y * L.y + L.z + open * (tree > .02 ? .15 : max(0., .3 - L.z))) / sqrt(1. + dot(g, g)); bool lit = l > (tree > .02 ? -.08 : .06);
  ivec2 px = ivec2(gl_FragCoord.x, floor(gl_FragCoord.y + cy * q)); float r = hash(px), r2 = hash(px + 7717);
  // how green it is, and which of the three distances it belongs to
  vec4 zn = texture(zones, uv); vec4 qt = texture(quarter, qv); float dist = qt.r * qt.r * 250.;
  vec2 fp = vec2((x - cam.x) / d * 5., log(d) * 7.); float far = vn(fp) * .6 + vn(fp * vec2(2.3, 2.) + 9.) * .4;
  float e = mix(texture(greens, uv).r, level0[k] + (far - .5) * .5, away);
  float w0 = mix(zn.r, smoothstep(118., 215., z + 26. * (vn(pos * .023) - .5)), smoothstep(.35, .8, P)), w2 = mix(1. - zn.r - zn.g, 1. - smoothstep(18., 62., z + 34. * (vn(pos * .031 + 5.) - .5)), smoothstep(.35, .8, P)), w1 = 1. - w0 - w2;
  int zone = w0 >= w1 && w0 >= w2 ? 0 : w1 >= w2 ? 1 : 2, tone = e < .36 ? 0 : e < .52 ? 1 : 2;
  // shadows of cloud
  float sh = 0.; if (air[k].w > .01) for (int i = 0; i < clouds; i++) { vec2 v = (pos - shade[i].xy) / max(shade[i].zw, vec2(.01)); sh = max(sh, 1. - dot(v, v)); }
  if (sh > .0 && air[k].w > .5) lit = false;
  // wind in the grass: bands that travel, and whatever the visitor or the rain sets going
  float U = air[k].x, band = vn(vec2((x - U) * .034 + z * .011, z * .021 + 3.)) * .62 + vn(vec2((x - U * 1.25) * .083 + z * .03, z * .05)) * .38;
  float fband = vn(vec2(fp.x * 1.3 - U * .02, fp.y * 1.2)); band = mix(band, fband, away);
  float push = (qt.g - .5) * 4. * (1. - away), gust = ((band - .5) * 2.2 * air[k].y + push) * open; 
  bool wood = tree > .02;
  vec3 c; if (wood) { tone = 2; }
  bool bright = !wood && gust > .34 + (r - .5) * (abs(push) > .12 ? .1 : .22);
  c = bright ? pal[k * 25 + 18 + zone] : pal[k * 25 + (zone * 3 + tone) * 2 + (lit ? 0 : 1)]; if (wood && !lit) c = r2 < .7 ? INK : pal[k * 25 + (zone * 3 + tone) * 2];
  bool soft = !lit && !wood && hash(px + 3331) < smoothstep(.55, .95, P); if (soft && !bright) c = pal[k * 25 + (zone * 3 + tone) * 2];   // on the plain a shaded slope is stippled, not another colour
  // sprayed ink toward the shade line
  bool ink = !bright && (lit ? r2 < .16 * pow(1. - clamp((l - .06) / .5, 0., 1.), 2.) * mix(1., .55, open) : soft ? r2 < (sh > 0. ? .3 : .12 + .3 * clamp((.06 - l) * 3., 0., 1.)) : r2 < .1 * pow(clamp((l + .5) / .56, 0., 1.), 2.));
  // where one kind of grass meets another, ink
  float fe = fwidth(e); if (open > .05 && !wood && d < 420.) { int o = k * 25 + zone * 6; float b = min(pal[o] != pal[o + 2] ? abs(e - .36) : 9., pal[o + 2] != pal[o + 4] ? abs(e - .52) : 9.) / max(fe, 1e-5); if (b < open * 1.05 * S * q * (1. - smoothstep(300., 420., d))) ink = true; }
  // the forest: crowns packed over the slope. It thins to open ground as the land wears down
  float keep = vn(pos * .06 + 31.) * .6 + vn(pos * .15) * .4; bool forest = ((tone == 2 || zone == 2 && tone == 1) && keep > mix(-.02, 1.05, smoothstep(.3, .8, P))) || wood;
  if (forest && lit && !bright && d < 215.) { vec2 m = pos / 1.15; ivec2 ci = ivec2(floor(m)); float d1 = 9., best = 0.;
    for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { ivec2 u = ci + ivec2(i, j); vec2 v = m - vec2(u) - vec2(hash(u), hash(u + 911)); float dd = dot(v, v); if (dd < d1) { d1 = dd; best = v.y; } }
    if (d1 > .3 && best < 0. && d < 175. + 40. * (r - .5)) ink = true; }
  // grass: short strokes, lying the way the wind does
  if (open > .02 && !wood && d < 260.) {
    vec2 cell = vec2(2.6, 5.5); vec2 m = pos / cell; ivec2 ci = ivec2(floor(m)); float lean = air[k].z + 1.6 * gust; 
    for (int j = -1; j < 1; j++) for (int i = -2; i < 3; i++) { ivec2 u = ci + ivec2(i, j); if (hash(u + 77) > open * (.62 - .5 * smoothstep(120., 260., d))) continue; float h1 = hash(u + 53), h2 = hash(u + 1999); vec2 o = (vec2(u) + vec2(h1, h2)) * cell; float len = 3. + 2.6 * hash(u + 4001), f = (pos.y - o.y) / len;
      if (f > 0. && f < 1.) { float xx = o.x + lean * f * f * 2.; if (abs(pos.x - xx) * cam.w / d < .95 * S * (1.15 - f)) ink = !ink || lit; } } }
  col = vec4(ink ? (lit || c != INK ? INK : c) : c, 1.);
}`;
const WATER_V = HEAD + `
layout(location = 0) in vec3 a; layout(location = 1) in vec2 n; layout(location = 2) in vec3 b; uniform float extra; out vec3 st;
void main() { vec2 p = a.xy + n * extra; st = b; gl_Position = vec4(p.x * 2. / size.x - 1., 1. - 2. * p.y / size.y, zed(max(15., a.z)), 1.); }`;
const WATER_F = HEAD + SIDE + NOISE + `
in vec3 st; out vec4 col; uniform vec3 pal[50]; uniform float extra;
void main() { int k = side(); vec3 c = pal[k * 25 + (st.z < 0. ? 23 : 21)]; if (extra > 0.) c = vec3(19., 18., 16.) / 255.;
  else if (st.z > 2.) { float s = st.x * .09 - t * .5, lane = floor((st.y + 1.) * 4.), h = hash(ivec2(lane, 3)); s += h * 9.; float i = floor(s), f = fract(s); float y = fract((st.y + 1.) * 4.);
    if (hash(ivec2(i, lane)) < .3 && f < .75 && abs(y - .5) < .13 * (1. - abs(f - .37) * 2.2)) c = pal[k * 25 + 22]; }
  col = vec4(c, 1.); }`;
const INK_V = HEAD + `
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }`;
const INK_F = HEAD + `
uniform sampler2D paint, depth; out vec4 col;
float D(ivec2 p) { ivec2 s = textureSize(depth, 0); if (p.x < 0 || p.x >= s.x || p.y < 0) return 0.; if (p.y >= s.y) return 1e9; float v = texelFetch(depth, p, 0).r; if (v >= 1.) return 1e9; const float n = 14., f = 3600.; return 2. * f * n / ((f + n) - (v * 2. - 1.) * (f - n)); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); float d = D(p); if (d > 1e8) { col = vec4(0.); return; }
  float e = max(1., 2.1 * S * q), m = d < 150. ? 2. : 1., lim = 5. + P * 1.8 * e * d * d / (max(20., cam.z - 40.) * cam.w * q); bool ink = false;
  for (float r = 1.; r <= m; r++) { vec2 v = vec2(e * r, 0.), u = vec2(0., e * r), w = vec2(.7, .7) * e * r;
    if (max(max(D(p + ivec2(round(v))), D(p - ivec2(round(v)))), max(D(p + ivec2(round(u))) - lim * (r - 1.) * P, max(D(p + ivec2(round(w))), D(p + ivec2(round(vec2(-w.x, w.y))))))) > d + lim && (d < 200. || D(p + ivec2(round(u))) - d > 2.2 * (d - D(p - ivec2(round(u)))) + lim)) ink = true; }
  col = ink ? vec4(vec3(19., 18., 16.) / 255., 1.) : texelFetch(paint, p, 0);
}`;
function ignite(glc) {                   // the graphics card, if there is one that can. It reads its instructions while the land is being carved
  const gl = glc.getContext('webgl2', { antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); if (!gl) return null;
  return { gl, progs: [[GROUND_V, GROUND_F], [WATER_V, WATER_F], [INK_V, INK_F]].map(([v, f]) => { const p = gl.createProgram(), os = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); return o; }); gl.linkProgram(p); return { p, os }; }) };
}
function card() { const glc = document.createElement('canvas'); let spark = null; try { spark = ignite(glc); } catch { spark = null; } return { glc, spark }; }
let first = card();

/* ---------- the land: raised, and cut by its own rivers, before anyone arrives ---------- */
const land = carve();
function carve() {
  const r = rng(SEED), SLOPE = 1, CUT = .26;  // the steepest a hillside can stand, and how hard water cuts
  let nx = NX / 2, nz = NZ / 2, size = 2, h = new Float64Array(nx * nz), rec, area, ord;
  const trunk = z => .52 + .1 * Math.sin(z * 9 + 1.2) * (.5 + .6 * z);
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) h[z * nx + x] = Math.abs(x / nx - trunk(z / nz)) * nx * size * .35 + z * size * .12 + r() * 3;
  const run = (times, dt, slope) => {
    const n = nx * nz, dist = new Float64Array(n), first = new Int32Array(n), next = new Int32Array(n);
    rec = new Int32Array(n); area = new Float64Array(n); ord = new Int32Array(n);
    const mouth = Math.round(trunk(0) * nx), out = i => i >= mouth - 1 && i <= mouth + 1, DX = [-1, 0, 1, -1, 1, -1, 0, 1], DZ = [-1, -1, -1, 0, 0, 1, 1, 1], O = Int32Array.from(DX, (x, k) => DZ[k] * nx + x), L = Float64Array.from(DX, (x, k) => (x && DZ[k] ? 1.41421 : 1) * size);
    for (let it = 0; it < times; it++) {
      first.fill(-1); let m = 0;
      for (let z = 0, i = 0; z < nz; z++) { const inner = z > 0 && z < nz - 1; for (let x = 0; x < nx; x++, i++) {     // every place drains to its steepest neighbour
        const y = h[i]; let b = 0, to = i, bd = 1;
        if (i < mouth - 1 || i > mouth + 1) { if (inner && x > 0 && x < nx - 1) for (let k = 0; k < 8; k++) { const j = i + O[k], d = L[k], s = (y - h[j]) / d; if (s > b) { b = s; to = j; bd = d; } }
          else for (let k = 0; k < 8; k++) { const X = x + DX[k], Z = z + DZ[k]; if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue; const d = L[k], s = (y - h[i + O[k]]) / d; if (s > b) { b = s; to = i + O[k]; bd = d; } } }
        rec[i] = to; dist[i] = bd; if (to !== i) { next[i] = first[to]; first[to] = i; } else ord[m++] = i;
      } }
      for (let q = 0; q < m; q++) for (let d = first[ord[q]]; d >= 0; d = next[d]) ord[m++] = d;   // from the river mouth upward
      area.fill(size * size); for (let q = n - 1; q >= 0; q--) { const i = ord[q]; if (rec[i] !== i) area[rec[i]] += area[i]; }
      for (let q = 0; q < n; q++) {
        const i = ord[q], j = rec[i], up = 1.6 * dt * (.7 + 1 * (i % nx) / nx + .5 * i / n);
        if (out(i)) { h[i] = 0; continue; } if (j === i) { h[i] += up; continue; }
        const f = CUT * Math.sqrt(area[i]) * dt / dist[i]; h[i] = Math.min((h[i] + up + f * h[j]) / (1 + f), h[j] + slope * dist[i]);
      }
    }
  };
  run(70, 1, SLOPE);
  const H = new Float64Array(N);
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
    const X = Math.min(x / 2, nx - 1.001), Z = Math.min(z / 2, nz - 1.001), i = X | 0, j = Z | 0, u = X - i, v = Z - j, a = j * nx + i;
    H[z * NX + x] = (h[a] * (1 - u) + h[a + 1] * u) * (1 - v) + (h[a + nx] * (1 - u) + h[a + nx + 1] * u) * v + r() * .8;
  }
  h = H; nx = NX; nz = NZ; size = 1; run(14, .5, SLOPE + .06); breach(h, Math.round(trunk(0) * NX)); run(1, 0, 9);
  for (let k = 0; k < 6; k++) {        // crests weather round, ravines stay sharp
    const o = h.slice(); for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) { const i = z * NX + x, m = (o[i - 1] + o[i + 1] + o[i - NX] + o[i + NX]) / 4; h[i] = m < o[i] ? o[i] * .4 + m * .6 : o[i] * .9 + m * .1; }
  }
  let gx = new Float32Array(N), gz = new Float32Array(N);
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) { const i = z * NX + x; gx[i] = (h[z * NX + Math.min(NX - 1, x + 1)] - h[z * NX + Math.max(0, x - 1)]) / 2; gz[i] = (h[Math.min(NZ - 1, z + 1) * NX + x] - h[Math.max(0, z - 1) * NX + x]) / 2; }
  const blur = F => { const o = F.slice(); for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) { const i = z * NX + x; F[i] = o[i] * .4 + (o[i - 1] + o[i + 1] + o[i - NX] + o[i + NX]) * .15; } };
  blur(gx); blur(gz);
  // which catchment each place belongs to: colour changes only where water parts
  const BIG = 2600, zone = new Uint8Array(N), name = new Int32Array(N).fill(-1), sums = new Map();
  for (const i of ord) { if (area[i] > BIG || rec[i] === i) continue; name[i] = name[rec[i]] < 0 ? i : name[rec[i]]; const s = sums.get(name[i]) || [0, 0]; s[0] += i / NX; s[1]++; sums.set(name[i], s); }
  for (const i of ord) { const s = sums.get(name[i]), z = s ? s[0] / s[1] : i / NX; zone[i] = z > 128 ? 0 : z > 72 ? 1 : 2; }
  return { h, rec: Int32Array.from(rec), area: Float32Array.from(area), ord: Int32Array.from(ord), gx, gz, zone };
}
function breach(h, mouth) {            // no valley without a way out: water that would be shut in cuts a gorge to lower ground
  const heap = [mouth], from = new Int32Array(N).fill(-1), less = (a, b) => h[a] < h[b]; from[mouth] = mouth;
  const push = i => { let c = heap.push(i) - 1; while (c) { const p = c - 1 >> 1; if (!less(heap[c], heap[p])) break; [heap[c], heap[p]] = [heap[p], heap[c]]; c = p; } };
  const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let p = 0; for (;;) { let c = 2 * p + 1; if (c >= heap.length) break; if (c + 1 < heap.length && less(heap[c + 1], heap[c])) c++; if (!less(heap[c], heap[p])) break; [heap[c], heap[p]] = [heap[p], heap[c]]; p = c; } } return t; };
  while (heap.length) {
    const i = pop(), x = i % NX, z = i / NX | 0;
    for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) {
      const X = x + dx, Z = z + dz, j = Z * NX + X; if (X < 0 || Z < 0 || X >= NX || Z >= NZ || from[j] >= 0) continue; from[j] = i; push(j);
      let low = h[j], k = i; while (k !== mouth && h[k] >= low) { low -= 1e-3; h[k] = low; k = from[k]; }
    }
  }
}
const at2 = (F, x, z) => { x = clamp(x, 0, NX - 1.001); z = clamp(z, 0, NZ - 1.001); const i = x | 0, j = z | 0, u = x - i, v = z - j, a = j * NX + i;
  return (F[a] * (1 - u) + F[a + 1] * u) * (1 - v) + (F[a + NX] * (1 - u) + F[a + NX + 1] * u) * v; };

/* ---------- the land wears down ---------- */
// KEYS shapes between the mountains and the plain, worked out once. Whatever stands steeper than the ground can hold slides down
// and lies where it stops; how steep the ground can stand falls all the time; the river lays a wider and wider floor, and swings
// into broad bends once the ground is loose. What leaves the peaks fills the valleys. Last, the swells of the open plain.
const KEYS = 13, QX = 155, QZ = 44, QN = QX * QZ, FAR = 3200;
const swell = (x, z) => 2.6 * Math.sin(x * .021 + z * .034 + 1) + 2.2 * Math.sin(x * .037 - z * .026 + 2.1) + 1.3 * Math.sin(x * .061 + z * .057) + .9 * Math.sin(z * .11 + x * .02);
const trunk = course(), drift = p => smooth(.22, .95, p);
function course() {                    // the river: its way through the mountains, and the wide bends it ends in
  const { rec, area } = land, big = new Int32Array(N).fill(-1), two = new Int32Array(N).fill(-1);
  for (let i = 0; i < N; i++) { const j = rec[i]; if (j === i) continue; if (big[j] < 0 || area[i] > area[big[j]]) { two[j] = big[j]; big[j] = i; } else if (two[j] < 0 || area[i] > area[two[j]]) two[j] = i; }
  let i = 0; for (let k = 0; k < N; k++) if (rec[k] === k && area[k] > area[i]) i = k;
  const cells = [], mouth = i % NX; let forked = false, fork = 0; for (let k = 0; k < 40; k++) cells.push(i);
  while (i >= 0) { cells.push(i); if (!forked && two[i] >= 0 && area[two[i]] > 24000) { forked = true; fork = cells.length; i = two[i]; } else i = big[i]; if (i >= 0 && area[i] < 60) break; }
  let a = cells.map((i, k) => k < 40 ? [mouth, k - 40] : [i % NX, i / NX | 0]); const n = a.length, M = 440;
  for (let k = 0; k < 3; k++) a = a.map((q, i) => i && i < n - 1 ? [(a[i - 1][0] + 2 * q[0] + a[i + 1][0]) / 4, (a[i - 1][1] + 2 * q[1] + a[i + 1][1]) / 4] : q);
  const F = () => new Float32Array(M), R = { n: M, cells: new Int32Array(M), x0: F(), z0: F(), x1: F(), z1: F(), x: F(), z: F(), fork: Math.round(fork / n * M) };
  for (let k = 0; k < M; k++) {
    const t = k / (M - 1), u = t * (n - 1), j = Math.min(n - 2, u | 0), f = u - j; R.cells[k] = cells[Math.round(u)]; R.x0[k] = a[j][0] * (1 - f) + a[j + 1][0] * f; R.z0[k] = a[j][1] * (1 - f) + a[j + 1][1] * f;
    const d = 40 * Math.pow((FAR + 80) / 40, Math.pow(t, 1.15)), l = Math.log(d / 78);            // bends of the same shape at every distance, smaller and smaller to the eye
    R.x1[k] = NX / 2 + d * (.1 + .4 * Math.cos(l * 3.3 - .5) * (1 - .1 * l)); R.z1[k] = d - 80;
  }
  return R;
}
const rise = (F, w, d, s, W2, D2) => {  // a coarse field brought up to a finer grid
  const o = new Float32Array(W2 * D2), I = new Int32Array(W2), U = new Float32Array(W2); for (let x = 0; x < W2; x++) { const X = clamp((x + .5) / s - .5, 0, w - 1.001); I[x] = X; U[x] = X - I[x]; }
  for (let z = 0, q = 0; z < D2; z++) { const Z = clamp((z + .5) / s - .5, 0, d - 1.001), j = Z | 0, v = Z - j, r = j * w; for (let x = 0; x < W2; x++, q++) { const a = r + I[x], u = U[x], l = F[a] + (F[a + 1] - F[a]) * u; o[q] = l + (F[a + w] + (F[a + w + 1] - F[a + w]) * u - l) * v; } } return o; };
const wear = (() => {
  const keys = [], w = NX / 2, d = NZ / 2, c = new Float32Array(w * d), o = new Float32Array(w * d);
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) { const i = 2 * z * NX + 2 * x; c[z * w + x] = (land.h[i] + land.h[i + 1] + land.h[i + NX] + land.h[i + NX + 1]) / 4; }
  const fine = rise(c, w, d, 2, NX, NZ); for (let i = 0; i < N; i++) fine[i] = land.h[i] - fine[i];
  const slump = tal => { o.fill(0); const T = tal * 2;
    for (let z = 0; z < d; z++) for (let x = 0, i = z * w; x < w; x++, i++) { const a = c[i];
      if (x < w - 1) { const s = a - c[i + 1], m = .016 * s + (s > T ? .23 * (s - T) : s < -T ? .23 * (s + T) : 0); o[i] -= m; o[i + 1] += m; }
      if (z < d - 1) { const s = a - c[i + w], m = .016 * s + (s > T ? .23 * (s - T) : s < -T ? .23 * (s + T) : 0); o[i] -= m; o[i + w] += m; } }
    for (let i = 0; i < c.length; i++) c[i] += o[i]; };
  let mean = 0; for (const v of c) mean += v; mean /= c.length; const W1 = new Float32Array(N); for (let i = 0; i < N; i++) W1[i] = swell(i % NX, i / NX | 0) * 1.15;
  for (let k = 0; k < KEYS; k++) {
    const p = k / (KEYS - 1); if (k) for (let q = 0; q < 22; q++) slump(.86 * Math.pow(1 - (k - 1 + q / 22) / (KEYS - 1), 1.35));
    const m = drift(p), dist = new Float32Array(QN), bed = new Float32Array(QN), P = [], at = (x, z) => c[clamp(z / 2 | 0, 0, d - 1) * w + clamp(x / 2 | 0, 0, w - 1)];
    for (let j = 0; j < trunk.n; j += 3) { const x = trunk.x0[j] + (trunk.x1[j] - trunk.x0[j]) * m, z = trunk.z0[j] + (trunk.z1[j] - trunk.z0[j]) * m; if (z > 210) continue;
      const own = land.h[trunk.cells[j]], low = Math.min(at(x, z), at(x - 9, z), at(x + 9, z), at(x, z - 9), at(x, z + 9)) - 2; P.push([x, z, own + (low - own) * smooth(.05, .45, p)]); }
    for (let q = 0; q < 6; q++) for (let j = 1; j < P.length - 1; j++) if (k) P[j][2] = (P[j - 1][2] + 2 * P[j][2] + P[j + 1][2]) / 4;
    for (const q of P) q[2] += (mean - 3 + Math.max(0, q[1]) * .012 - q[2]) * smooth(.4, 1, p);
    { const who = new Int32Array(QN).fill(-1), far = (i, j) => { const q = P[j], a = q[0] - (i % QX) * 4 - 1.5, b = q[1] - (i / QX | 0) * 4 - 1.5; return a * a + b * b; };   // the nearest reach of the river, handed on from cell to cell
      P.forEach((q, j) => { const i = clamp(Math.round((q[1] - 1.5) / 4), 0, QZ - 1) * QX + clamp(Math.round((q[0] - 1.5) / 4), 0, QX - 1); if (who[i] < 0 || far(i, j) < far(i, who[i])) who[i] = j; });
      const ask = (i, k) => { const j = who[k]; if (j >= 0 && (who[i] < 0 || far(i, j) < far(i, who[i]))) who[i] = j; };
      for (let q = 0; q < 2; q++) { for (let i = 0; i < QN; i++) { const x = i % QX; if (x) ask(i, i - 1); if (i >= QX) { ask(i, i - QX); if (x) ask(i, i - QX - 1); if (x < QX - 1) ask(i, i - QX + 1); } } for (let i = QN - 1; i >= 0; i--) { const x = i % QX; if (x < QX - 1) ask(i, i + 1); if (i < QN - QX) { ask(i, i + QX); if (x) ask(i, i + QX - 1); if (x < QX - 1) ask(i, i + QX + 1); } } }
      for (let i = 0; i < QN; i++) { const j = who[i]; dist[i] = Math.min(250, Math.sqrt(far(i, j))); bed[i] = P[j][2]; } }
    const h = rise(c, w, d, 2, NX, NZ), G = rise(dist, QX, QZ, 4, NX, NZ), B = rise(bed, QX, QZ, 4, NX, NZ), rough = Math.pow(1 - p, 2), grass = smooth(.45, 1, p), floor = 1 + 13 * smooth(.15, 1, p), cut = smooth(0, .15, p);
    for (let z = 0, i = 0; z < NZ; z++) for (let x = 0; x < NX; x++, i++) { let y = h[i] + fine[i] * rough; const e = G[i];
      if (grass) y += (mean + 3 + z * .012 - y) * grass * .8 + W1[i] * grass * smooth(floor, floor + 55, e);
      if (cut && e < floor * 1.6 + 6) y += (B[i] - y) * (1 - smooth(floor * .7, floor * 1.6 + 6, e)) * cut; h[i] = y; }
    keys.push({ h, dist, G: k === KEYS - 1 ? G : null });
  }
  return { keys, level: mean + 3 + EDGE * .012, dist: keys[KEYS - 1].G };
})();
// what is left of the forest once the land is open: woods along the water
const woods = (() => { const r = rng(SEED + 8), T = new Float32Array(N), D = wear.dist;
  for (let k = 0; k < 9000; k++) { const x = r() * NX, z = r() * (NZ - 12), i = (z | 0) * NX + (x | 0), e = D[i], grove = Math.sin(x * .05 + z * .031 + 2) + Math.sin(z * .083 - x * .023) + .5 * Math.sin(x * .13); if (e < 21 || e > 31 + 12 * r() || grove < e * .012) continue;
    const R = 2.4 + 3 * r() * r(), t = (3 + 2.6 * r()) * Math.min(1, .5 + grove * .5); for (let v = Math.max(0, Math.ceil(z - R)); v < Math.min(NZ, z + R); v++) for (let u = Math.max(0, Math.ceil(x - R)); u < Math.min(NX, x + R); u++) { const q = 1 - ((u - x) ** 2 + (v - z) ** 2) / (R * R); if (q > 0) { const j = v * NX + u; T[j] = Math.max(T[j], t * Math.sqrt(q)); } } }
  return T; })();

export function startWorld(root) {
const $ = s => root.querySelector(s), life = new AbortController(), path0 = location.pathname;
const hear = (target, type, fn, more) => target.addEventListener(type, fn, { ...more, signal: life.signal });
const cv = $('.scene'), g = cv.getContext('2d'), meta = document.querySelector('meta[name=theme-color]');
const links = [...root.querySelectorAll('nav a'), $('.brand')], track = [...$('.track').children];
const { glc, spark } = first || card(); first = null;
const before = { title: document.title, tint: meta?.content, scroll: history.scrollRestoration }; let stopped = false;

const H0 = Float32Array.from(land.h), near = new Float32Array(QN);   // the ground as it stands now, and how far each place is from the water
let P = 0, vP = 0, shaped = -1;                                      // 0 the mountains, 1 the plain
function shape() {
  if (Math.abs(P - shaped) < 1e-5) return false; shaped = P; const u = P * (KEYS - 1), j = Math.min(KEYS - 2, u | 0), f = u - j, a = wear.keys[j], b = wear.keys[j + 1], t = smooth(.6, .97, P), m = drift(P);
  const A = a.h, B = b.h; if (t > 0) for (let i = 0; i < N; i++) H0[i] = A[i] + (B[i] - A[i]) * f + woods[i] * t; else for (let i = 0; i < N; i++) H0[i] = A[i] + (B[i] - A[i]) * f;
  for (let i = 0; i < QN; i++) near[i] = a.dist[i] + (b.dist[i] - a.dist[i]) * f;
  for (let i = 0; i < trunk.n; i++) { trunk.x[i] = trunk.x0[i] + (trunk.x1[i] - trunk.x0[i]) * m; trunk.z[i] = trunk.z0[i] + (trunk.z1[i] - trunk.z0[i]) * m; } return true;
}
// Beyond the last ridge the plain goes on to the horizon. It lies out of sight behind the mountains until they are low enough.
const beyondY = (x, z) => { const e = at2(H0, x, EDGE), s = smooth(EDGE, 300, z), d = z - EDGE;
  return e + (wear.level + (z + 80) * (.008 * Math.sin(x * .011 + z * .006) + .007 * Math.sin(x * .0043 - z * .0031 + 1)) - e) * s - .42 * (1 - smooth(.15, .75, P)) * d; };

/* ---------- the five places ---------- */
//  land   0 the mountains, 1 the plain
//  damp   the wetness the ground settles to      keep  how much of the draining ravines hold on to it      open  how green the far plain is
//  wind, low (how far the cloud sinks), full (size of cloud), wet (how fast it fills), pour (rain without being asked)   seep  water from the ground
//  far, mid, near  the clouds a place has of its own, by distance: 0 none, .3 one, .6 two, 1 three. The one over a visitor comes on top
//  gather  how strongly cloud comes to a waiting visitor      part  how strongly it opens around them instead      trek  one storm that crosses the open to them
//  gust  how much of the wind shows in the grass      rings  how the grass breathes round a waiting visitor      flies  lights over the wet ground
const SEASONS = [
  { land: .5, damp: .4,  keep: .45, open: .3,  wind: 5,  low: 0,  full: 1,    wet: .5, pour: 0,   seep: .08, far: 0,  mid: 0,  near: 0, gather: 1, part: 0, trek: 0, gust: .5,  rings: 0,  flies: 0 },   // About: the crossing
  { land: 1,  damp: .56, keep: .4,  open: .6,  wind: 7,  low: 0,  full: 1.15, wet: 1,  pour: .5,  seep: .16, far: 0,  mid: 0,  near: 1, gather: 1, part: 0, trek: 1, gust: .55, rings: 0,  flies: 0 },   // Expertise: one storm
  { land: 1,  damp: .4,  keep: .4,  open: .42, wind: 30, low: 0,  full: .9,   wet: .5, pour: 0,   seep: .10, far: .6, mid: 0,  near: 0, gather: 0, part: 0, trek: 0, gust: 1,   rings: .8, flies: 0 },   // Skills: wind
  { land: 1,  damp: .44, keep: .5,  open: .5,  wind: 2.5, low: 0, full: 1,    wet: .3, pour: 0,   seep: .10, far: .3, mid: 0,  near: 0, gather: 0, part: 1, trek: 0, gust: .3,  rings: 1,  flies: 0 },   // Projects: evening
  { land: 1,  damp: .5,  keep: .5,  open: .5,  wind: 4,  low: 0,  full: 1,    wet: .5, pour: 0,   seep: .12, far: 0,  mid: 0,  near: 0, gather: 1, part: 0, trek: 0, gust: .4,  rings: 0,  flies: 0 },   // Contact: the morning after
  { land: 0,  damp: .66, keep: .5,  open: .6,  wind: .8, low: .1, full: .85,  wet: .6, pour: 0,   seep: .12, far: 0,  mid: 0,  near: 0, gather: 1, part: 0, trek: 0, gust: .3,  rings: 0,  flies: .8 },   // Home: a still night, the land green from the last rains
];
// land: by distance, far first; each [dry lit, dry shade, turning lit, turning shade, green lit, green shade]; glint: bent grass, by distance
// light: across, away, how high; sun: where, as a share of the page, and its size
const COVERS = [
  { sky: SKY,  sun: YEL, rings: [CREAM, SKY, CREAM], cloud: CREAM, under: MAG, rain: INK, river: SKY, mark: CREAM, bar: YEL, light: [.7, -.25, .42], at: [.87, .45, 118], glint: [CREAM, CREAM, CREAM],
    land: [[MAG, BLUE, YEL, BLUE, GREEN, BLUE], [ORG, RED, YEL, RED, GREEN, BLUE], [YEL, BLUE, GREEN, BLUE, GREEN, BLUE]] },
  { sky: CREAM, sun: ORG, rings: [YEL, CREAM, YEL], cloud: SKY, under: BLUE, rain: INK, river: SKY, mark: CREAM, bar: CREAM, light: [.95, .12, .3], at: [.77, .23, 108], shadow: 1, glint: [YEL, YEL, YEL],
    land: [[YEL, BLUE, YEL, BLUE, GREEN, BLUE], [YEL, BLUE, YEL, BLUE, GREEN, BLUE], [YEL, BLUE, GREEN, BLUE, GREEN, BLUE]] },
  { sky: MAG, sun: YEL, rings: [ORG, MAG, ORG], cloud: CREAM, under: BLUE, rain: CREAM, river: CREAM, mark: SKY, bar: MAG, light: [1.2, .25, .08], at: [.66, .36, 122], glint: [YEL, YEL, YEL],
    land: [[RED, BLUE, ORG, RED, ORG, RED], [RED, BLUE, ORG, RED, ORG, RED], [RED, BLUE, RED, BLUE, ORG, RED]] },
  { sky: YEL,  sun: RED, rings: [ORG, YEL, ORG], cloud: CREAM, under: SKY, rain: INK, river: CREAM, mark: ORG, bar: ORG, light: [1, -.1, .35], at: [.63, .565, 130], shadow: 1, glint: [YEL, YEL, YEL],
    land: [[MAG, BLUE, ORG, MAG, GREEN, BLUE], [MAG, BLUE, ORG, MAG, GREEN, BLUE], [MAG, BLUE, GREEN, BLUE, GREEN, BLUE]] },
  { sky: ORG,  sun: CREAM, rings: [YEL, ORG, YEL], cloud: CREAM, under: MAG, rain: INK, river: CREAM, mark: SKY, bar: YEL, light: [.8, -.2, .4], at: [.8, .38, 116], glint: [YEL, YEL, YEL],
    land: [[MAG, BLUE, SKY, BLUE, GREEN, BLUE], [SKY, BLUE, SKY, BLUE, GREEN, BLUE], [SKY, BLUE, GREEN, BLUE, GREEN, BLUE]] },
  { sky: INK, sun: CREAM, rings: [BLUE, INK, BLUE], cloud: BLUE, under: MAG, rain: CREAM, river: CREAM, mark: SKY, bar: BLUE, light: [.95, .2, .28], at: [.74, .26, 78], glint: [SKY, SKY, SKY],
    land: [[MAG, BLUE, SKY, BLUE, GREEN, BLUE], [YEL, BLUE, YEL, BLUE, GREEN, BLUE], [YEL, INK, YEL, INK, GREEN, INK]] },
];
const dark = k => k === HOME;          // a night sky: its words are cream
const rgb = s => { const n = parseInt(s.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => v / 255); };
const PAL = COVERS.map(c => Float32Array.from([...c.land.flat(), ...c.glint, c.river, c.mark, c.bar, INK].flatMap(rgb)));
const LANDS = ORDER.map(k => SEASONS[k].land), landAt = u => { u = clamp(u, 0, LAST); const i = Math.min(LAST - 1, u | 0); return LANDS[i] + (LANDS[i + 1] - LANDS[i]) * (u - i); };   // how worn the land is, for any place on the page

let W, H, S, dpr, tall, boxes, box, cam = { x: NX * .5, z: -80, h: 118, f: 800, y: 0 }, goal = 0, toP = 0, grown = 0, puffs, drops, flies, bolt, rnd, front, under = HOME, chosen = HOME, was = null, early = false;
const pic = { q: 1, w: 1, h: 1 }; let dots = 2.6e6, slow = 0;
let lastFront = -9, lastBolt = -9, clock = 0, calm = false, haste = 0, spill = 0, fell = 0, soaked = 0;
const law = {}; for (const k in SEASONS[0]) law[k] = SEASONS[HOME][k];
const wet = new Float32Array(N), moist = new Float32Array(N), green = new Float32Array(N), climate = new Float32Array(N);
const ptr = { on: false, x: 0, y: 0, px: 0, py: 0, speed: 0, still: 0, down: false, z: 60, wx: NX / 2, gy: 0, burst: 0, away: 0, spot: 0 };
const SPOTS = [[.66, .82], [.8, .78], [.47, .86], [.9, .84], [.3, .88]];   // where the weather wanders when nobody is here
// wet ravines in the mountains; on the plain wet hollows and river banks, dry rises
const ravine = Float32Array.from(land.area, a => smooth(14, 240, a)), hollow = new Float32Array(N);
for (let i = 0; i < N; i++) { const x = i % NX, z = i / NX | 0, u = x + 16 * Math.sin(z * .047 + 1), v = z + 12 * Math.sin(x * .031); hollow[i] = .11 * Math.sin(u * .036 + v * .024) + .11 * Math.sin(u * .017 - v * .052 + 2) - .022 * swell(x, z) + .3 * (1 - smooth(8, 44, wear.dist[i])); }
const damp = (i, s) => { const o = smooth(.35, 1, P); return clamp(s.damp + (1 - o) * s.keep * ravine[i] + o * hollow[i], 0, 1); };

/* ---------- where things are on the page ---------- */
// One viewpoint for the whole page. As the hill it stands on wears down, it comes lower, and the horizon opens.
const sx = (x, z) => W / 2 + (x - cam.x) * cam.f / (z - cam.z), sy = (y, z) => cam.y - (y - cam.h) * cam.f / (z - cam.z), scale = z => cam.f / (z - cam.z);
const ground = (x, z) => z <= EDGE ? at2(H0, x, z) : beyondY(x, z);
const COL = 4, ROWS = []; for (let z = -44; z < 0; z += 11) ROWS.push(z); for (let z = 0; z < EDGE; z += 1.5) ROWS.push(z); for (let i = 0; i < 26; i++) ROWS.push(EDGE * Math.pow(FAR / EDGE, i / 25));
const NR = ROWS.length, row = z => { let a = 0, b = NR - 1; while (b - a > 1) { const m = a + b >> 1; if (ROWS[m] <= z) a = m; else b = m; } return a; }, R45 = row(45), R90 = row(90);
let sight = new Float32Array(0), nc = 0, seenAt = '';                  // for every column of the page, how high the land reaches, up to each distance
function scan() {
  const key = shaped + ' ' + cam.h + ' ' + W + ' ' + cam.f; if (key === seenAt) return; seenAt = key; nc = Math.ceil(W / COL) + 1; if (sight.length !== nc * NR) sight = new Float32Array(nc * NR);
  for (let c = 0; c < nc; c++) { const t = (c * COL - W / 2) / cam.f; let top = 1e9; for (let r = 0; r < NR; r++) { const z = ROWS[r], d = z - cam.z, s = (cam.h - ground(cam.x + d * t, z)) * cam.f / d; if (s < top) top = s; sight[c * NR + r] = top; } }
}
const column = x => clamp(Math.round(x / COL), 0, nc - 1) * NR, skyline = x => cam.y + sight[column(x) + NR - 1];
const seen = (x, y, z) => x >= 0 && x <= W && y - cam.y <= sight[column(x) + row(z - 4)] + 2;
function clear() {                     // how low the land has to lie to keep clear of the words
  let g = -1e9; const all = H * (.23 + ((tall ? .5 : .6) - .23) * smooth(.45, 1, P)), gap = chosen === HOME && tall ? H * .09 : (18 + 40 * Math.abs(vP)) * S;    // a little more while it moves
  for (let c = 0; c < nc; c++) g = Math.max(g, Math.max(all, c * COL < box.x + 14 ? box.y + gap : 0) - sight[c * NR + NR - 1]); return g;
}
function survey() { shape(); cam.h = 118 + (wear.level + 35 - 118) * smooth(0, 1, P); scan(); goal = clear(); }
function look() { cam.f = tall ? Math.max(H * .62, W) : Math.max(H * .78, W / 2.4); }

/* ---------- the picture of the land ---------- */
let G = null;
function kindle(early) {
  if (!early) return null; const gl = early.gl, prog = ({ p, os }) => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(os.map(o => gl.getShaderInfoLog(o)).join(' ') + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const tex = (unit, fmt, w, h, linear) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, linear ? gl.LINEAR : gl.NEAREST); return t; };
  const o = { gl, ground: prog(early.progs[0]), water: prog(early.progs[1]), ink: prog(early.progs[2]) }; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  tex(0, gl.R32F, NX, NZ); tex(1, gl.RGBA8, NX, NZ, true); tex(2, gl.R8, NX, NZ, true); tex(3, gl.RGBA8, QX, QZ, true); o.tex = tex;
  { const z = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { z[i * 4] = land.zone[i] === 0 ? 255 : 0; z[i * 4 + 1] = land.zone[i] === 1 ? 255 : 0; z[i * 4 + 2] = Math.min(255, woods[i] * 60); } gl.activeTexture(gl.TEXTURE1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NZ, gl.RGBA, gl.UNSIGNED_BYTE, z); }
  const net = (w, h, at) => { const v = new Float32Array(w * h * 2), ix = new Uint32Array((w - 1) * (h - 1) * 6); let q = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const [a, b] = at(i, j); v[(j * w + i) * 2] = a; v[(j * w + i) * 2 + 1] = b; if (j && i) { const c = j * w + i; ix.set([c, c - 1, c - w, c - w, c - 1, c - w - 1], q); q += 6; } }
    const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); return { a, n: q }; };
  o.near = net(NX, NZ + 32, (i, j) => [i, j < 32 ? (j - 32) * 2 : j - 32]); o.far = net(420, 100, (i, j) => [(i / 419 * 2 - 1) * 1.28, j ? EDGE * Math.pow(FAR / EDGE, (j - 1) / 98) : EDGE - 2]);
  o.wa = gl.createVertexArray(); gl.bindVertexArray(o.wa); o.wb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o.wb); [[0, 3, 0], [1, 2, 12], [2, 3, 20]].forEach(([l, n, s]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, s); }); gl.bindVertexArray(null); o.empty = gl.createVertexArray();
  o.stale = true; return o;
}
hear(glc, 'webglcontextlost', e => { e.preventDefault(); G = null; }); hear(glc, 'webglcontextrestored', () => { try { G = kindle(ignite(glc)); } catch { G = null; } if (ready) frameless(); });
function frameless() {                 // the sheet it is painted on, at the size of the page
  const q = pic.q = Math.min(dpr, Math.sqrt(dots / (W * H))), w = pic.w = Math.round(W * q), h = pic.h = Math.round(H * q); if (!G) return; const gl = G.gl; glc.width = w; glc.height = h;
  for (const t of G.sheet || []) gl.deleteTexture(t); if (!G.fb) G.fb = gl.createFramebuffer(); G.sheet = [G.tex(4, gl.RGBA8, w, h), G.tex(5, gl.DEPTH_COMPONENT24, w, h)];
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.sheet[0], 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, G.sheet[1], 0); G.stale = true;
}
const g8 = new Uint8Array(N), q8 = new Uint8Array(QN * 4), shades = new Float32Array(96), pals = new Float32Array(150), lights = new Float32Array(6), airs = new Float32Array(8), levels = new Float32Array(2);
function render() {
  if (!G) return coarsely(); const gl = G.gl, k0 = under, k1 = front ? front.k : under;
  if (G.stale || G.shaped !== shaped) { gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NZ, gl.RED, gl.FLOAT, H0); G.shaped = shaped; }
  if (G.stale || G.grown !== grown) { for (let i = 0; i < N; i++) g8[i] = green[i] * 255; gl.activeTexture(gl.TEXTURE2); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NZ, gl.RED, gl.UNSIGNED_BYTE, g8); G.grown = grown; }
  for (let i = 0; i < QN; i++) { q8[i * 4] = Math.sqrt(near[i] / 250) * 255; q8[i * 4 + 1] = clamp(127.5 + bend[i] * 63.75, 0, 255); } gl.activeTexture(gl.TEXTURE3); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, QX, QZ, gl.RGBA, gl.UNSIGNED_BYTE, q8); G.stale = false;
  [k0, k1].forEach((k, s) => { pals.set(PAL[k], s * 75); lights.set(light(), s * 3); airs.set([blown, law.gust, SEASONS[k].wind * .05, COVERS[k].shadow || 0], s * 4); levels[s] = SEASONS[k].open; });
  let n = 0; shades.fill(0); for (const p of puffs) if (n < 24 && p.b && p.r * scale(p.z) > 9 * S) { shades.set([p.x, p.z + 4, p.r * 1.7, p.r * .85], n++ * 4); }
  const use = (o, more) => { gl.useProgram(o.p); const u = o.u, f = (n, ...v) => { if (u[n]) gl['uniform' + v.length + 'f'](u[n], ...v); }, a = (n, m, v) => { if (u[n]) gl['uniform' + m + 'fv'](u[n], v); }, i = (n, v) => { if (u[n]) gl.uniform1i(u[n], v); };
    f('size', W, H); f('cam', cam.x, cam.z, cam.h, cam.f); f('cy', cam.y); f('P', P); f('q', pic.q); f('S', S); f('t', clock % 1000); front ? f('front', front.x, slant(), front.dir, 0) : f('front', 0, 0, 0, 0); a('pal', 3, pals); more(f, a, i); };
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.viewport(0, 0, pic.w, pic.h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  use(G.ground, (f, a, i) => { i('hmap', 0); i('zones', 1); i('greens', 2); i('quarter', 3); i('clouds', n); f('level', wear.level); f('sag', .42 * (1 - smooth(.15, .75, P))); a('light', 3, lights); a('shade', 4, shades); a('air', 4, airs); a('level0', 1, levels); f('far', 0); });
  gl.bindVertexArray(G.near.a); gl.drawElements(gl.TRIANGLES, G.near.n, gl.UNSIGNED_INT, 0);
  { gl.uniform1f(G.ground.u.far, 1); gl.bindVertexArray(G.far.a); gl.drawElements(gl.TRIANGLES, G.far.n, gl.UNSIGNED_INT, 0); }
  const strips = streams(); if (strips) { gl.bindVertexArray(G.wa); gl.bindBuffer(gl.ARRAY_BUFFER, G.wb); gl.bufferData(gl.ARRAY_BUFFER, ribbon.subarray(0, strips * 8), gl.DYNAMIC_DRAW); gl.depthMask(false);
    use(G.water, f => f('extra', 1.7 * S)); for (const [a, n] of [[0, bars], [bars, strips - bars]]) if (n) { gl.uniform1f(G.water.u.extra, 1.7 * S); gl.drawArrays(gl.TRIANGLE_STRIP, a, n); gl.uniform1f(G.water.u.extra, 0); gl.drawArrays(gl.TRIANGLE_STRIP, a, n); } }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, G.sheet[0]); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, G.sheet[1]);
  use(G.ink, (f, a, i) => { i('paint', 4); i('depth', 5); }); gl.bindVertexArray(G.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/* ---------- rivers ---------- */
let rivers = [], ribbon = new Float32Array(8 * 60000), nr = 0, joined = false;
function channels() {                  // the ravines, as threads from their heads to where they join
  const { rec, area, ord } = land, used = new Uint8Array(N), A0 = 26; rivers = []; trunk.cells.forEach(c => { used[c] = 2; });
  { let last = -1; for (const c of trunk.cells) { let i = c; while (last >= 0 && i !== last && i !== rec[i]) { used[i] = 2; i = rec[i]; } last = c; } }
  for (let q = N - 1; q >= 0; q--) {
    let i = ord[q]; if (area[i] < A0 || used[i]) continue; // a head: nothing big enough above it
    const line = []; while (true) { line.push(i); if (used[i]) break; used[i] = 1; if (rec[i] === i) break; i = rec[i]; }
    if (line.length > 3) { let pts = line.map(i => [i % NX, i / NX | 0]);
      for (let k = 0; k < 3; k++) pts = pts.map((p, i) => i && i < pts.length - 1 ? [(pts[i - 1][0] + 2 * p[0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * p[1] + pts[i + 1][1]) / 4] : p);
      const n = line.length; rivers.push({ n, cells: line, x: Float32Array.from(pts, p => p[0]), z: Float32Array.from(pts, p => p[1]) }); }
  }
}
const girth = w => clamp(.66 * Math.pow(w, .42), 0, 3.2);  // half width of a stream, in cells
const Px = new Float32Array(1200), Py = new Float32Array(1200), Pd = new Float32Array(1200);
function strand(n, X, Z, wide, broad) { // one thread of water, as a strip laid on the ground
  if (nr + 2 * n + 4 > ribbon.length / 8) return; let s = 0; const flat3 = broad ? smooth(.45, .95, P) : 0;
  for (let i = 0; i < n; i++) { const z = Z[i], d = Math.max(16, z - cam.z), y = ground(X[i], z), k = cam.f / d; Px[i] = W / 2 + (X[i] - cam.x) * k; Py[i] = cam.y - (y - cam.h) * k; Pd[i] = d; }
  for (let i = 0; i < n; i++) {
    const a = i ? i - 1 : 0, b = i < n - 1 ? i + 1 : i, dx = Px[b] - Px[a], dy = Py[b] - Py[a], l = Math.hypot(dx, dy) || 1, d = Pd[i], fore = .8 + (clamp((cam.h - wear.level) / d, .02, .8) - .8) * smooth(.4, 1, P), nx = -dy / l, ny = dx / l;
    if (i) s += Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]); const v = wide(i) * cam.f / d, vx = nx * v, vy = ny * v * fore, lean = P * d * d / (Math.max(20, cam.h - wear.level) * cam.f), thinly = 1 - P + P * Math.min(1, v * fore / 3 + .12);
    const gx = Z[b] - Z[a], gz = X[a] - X[b], gl = Math.hypot(gx, gz) || 1, hw = wide(i), y = cam.h - ground(X[i], Z[i]);
    for (let e = -1; e < 2; e += 2) { const o = nr * 8; let x = Px[i] + e * vx, y1 = Py[i] + e * vy, D = d - e * vy * lean;
      if (flat3) { const e3 = (gx * nx - gz * ny < 0 ? -e : e), dd = Math.max(16, d + e3 * gz / gl * hw), k = cam.f / dd; x += (W / 2 + (X[i] + e3 * gx / gl * hw - cam.x) * k - x) * flat3; y1 += (cam.y + y * k - y1) * flat3; D += (dd - D) * flat3; }
      ribbon[o] = x; ribbon[o + 1] = y1; ribbon[o + 2] = D - 3.2 - P * (4 + d * .02) * (broad < 0 ? 1.2 : 1); ribbon[o + 3] = e * nx * thinly; ribbon[o + 4] = e * ny * .85 * thinly; ribbon[o + 5] = s; ribbon[o + 6] = e; ribbon[o + 7] = broad > 0 ? wide(i) : broad; nr++;
      if (!i && e < 0 && joined) { ribbon.copyWithin(o + 8, o, o + 8); nr++; } }
  }
  const o = nr * 8; ribbon.copyWithin(o, o - 8, o); nr++; joined = true;                                      // the strips are joined by slivers nobody sees
}
let bars = 0; const NXx = new Float32Array(440), NZz = new Float32Array(440), Big = new Float32Array(440), BARS = (() => { const r = rng(SEED + 5), B = []; for (let i = 60, k = 0; i < 360; k++) { const n = 14 + Math.round(16 * r()); B.push({ i, n, o: (k % 2 ? 1 : -1) * (1.6 + 2.6 * r()), s: (r() - .5) * 4, w: 1.1 + 1.1 * r() }); i += Math.round(n * (.45 + .5 * r())); } return B; })();
const TX = new Float32Array(440), TZ = new Float32Array(440), TW = new Float32Array(440);
function streams() {
  nr = 0; joined = false; const thin = 1 - smooth(.18, .62, P);
  if (thin > .01) for (const R of rivers) { if (R.n < 18) continue; let i = 0;   // short forks would read as thorns
     const c = R.cells; while (i < R.n) {      // the ravines fill, and their streams with them
    while (i < R.n && wet[c[i]] <= .05) i++; let j = i; while (j < R.n && wet[c[j]] > .05) j++;
    if (j - i > 1) { const x = sx(R.x[i], R.z[i]), x2 = sx(R.x[j - 1], R.z[j - 1]); if (Math.max(x, x2) > -80 && Math.min(x, x2) < W + 80) strand(Math.min(1100, j - i), R.x.subarray(i, j), R.z.subarray(i, j), k => Math.min(1, .15 + (i + k) / 22) * thin * Math.min(1.5, .8 * girth((wet[c[i + k]] + wet[c[Math.max(i, i + k - 1)]] + wet[c[Math.min(j - 1, i + k + 1)]]) / 3))); }
    i = j + 1; } }
  const T = trunk, b = smooth(.2, 1, P), swing = smooth(.4, 1, P);
  for (let i = 0, ph = 0; i < T.n; i++) { const a = Math.max(0, i - 1), e = Math.min(T.n - 1, i + 1), dx = T.x[e] - T.x[a], dz = T.z[e] - T.z[a], l = Math.hypot(dx, dz) || 1, dd = Math.max(20, T.z[i] - cam.z), big = Math.pow(dd / 110, dd < 110 ? .3 : .62), w = wet[T.cells[i]]; ph += l / 2 / big;
    NXx[i] = -dz / l; NZz[i] = dx / l; Big[i] = big; TW[i] = girth(w) * (1 - b) + b * big * (8.2 + 1.3 * Math.sin(ph * .06) + .9 * Math.sin(ph * .13 + 2)) * (.86 + .24 * Math.min(1.6, w * .05)); }
  strand(T.n, T.x, T.z, i => TW[i], 1); bars = nr; joined = false;
  const lie = smooth(.6, 1, P); if (lie > .02) for (const B of BARS) { const n = B.n; for (let j = 0; j < n; j++) { const i = B.i + j, o = Big[i] * (B.o + B.s * (j / n - .5)) * swing; TX[j] = T.x[i] + NXx[i] * o; TZ[j] = T.z[i] + NZz[i] * o; }
    const low = B.w * lie * (1.15 - .3 * Math.min(1.6, wet[T.cells[B.i]] * .05)); strand(n, TX, TZ, j => Big[B.i + j] * low * Math.pow(Math.sin(Math.PI * clamp(j / (n - 1), .01, .99)), .8), -1); }   // on the flat the water parts round low bars; more water, less bar
  return nr;
}

/* ---------- the wind in the grass ---------- */
const bend = new Float32Array(QN), rate = new Float32Array(QN), lap = new Float32Array(QN); let blown = 0;
function nudge(x, z, r, v) {           // press the grass at a place, less of it close by, where it looks bigger; the push travels on by itself
  const X = x / 4, Z = z / 4, R = Math.max(5, r * clamp(z / 70, .3, 1)) / 4; for (let j = Math.max(0, Math.ceil(Z - 2.5 * R)); j <= Math.min(QZ - 1, Z + 2.5 * R); j++) for (let i = Math.max(0, Math.ceil(X - 2.5 * R)); i <= Math.min(QX - 1, X + 2.5 * R); i++) rate[j * QX + i] += v * Math.exp(-((i - X) ** 2 + (j - Z) ** 2) / (R * R));
}
function blow(h) {
  blown += (6 + law.wind * 2.2) * h * law.gust; if (P < .3) { if (P < .28) bend.fill(0), rate.fill(0); return; }
  const a = ptr.on ? smooth(90, 900, ptr.speed) : 0, fast = clamp(ptr.speed / 900, 0, 1.6);
  if (a > 0) nudge(ptr.wx, ptr.z, 15, 26 * a * fast * h * 6);
  if (law.rings > .02 && ptr.still > .3) nudge(ptr.wx, ptr.z, 7, 42 * law.rings * ptr.still * Math.sin(clock * 6.283 / 1.5) * h * 6);  // calm air: the grass breathes round whoever waits
  const c2 = 300 / 16, U = law.wind * 1.1 / 4;
  for (let j = 0; j < QZ; j++) for (let i = 0, k = j * QX; i < QX; i++, k++) { const b = bend[k], l = i ? bend[k - 1] : b; lap[k] = c2 * (l + (i < QX - 1 ? bend[k + 1] : b) + (j ? bend[k - QX] : b) + (j < QZ - 1 ? bend[k + QX] : b) - 4 * b); }
  for (let k = 0; k < QN; k++) rate[k] += h * (lap[k] - 1.6 * bend[k] - .7 * rate[k]);
  for (let k = QN - 1; k >= 0; k--) { const l = k % QX ? k - 1 : k; rate[k] -= U * h * (rate[k] - rate[l]); bend[k] = clamp(bend[k] + h * rate[k] - U * h * (bend[k] - bend[l]), -2, 2); }
}

/* ---------- cloud, rain, running water ---------- */
const BANKS = [{ z: 176, n: 13, r: 19 }, { z: 128, n: 12, r: 13 }, { z: 78, n: 12, r: 10 }, { z: 26, n: 8, r: 7.5 }];
const level = b => cam.h + [0, 8, 2, -4][b] + 14 * P - law.low * [0, 78, 52, 46][b];
function weather() {
  rnd = rng(SEED + 20); puffs = []; drops = { n: 1100, live: 0, x: new Float32Array(1100), y: new Float32Array(1100), z: new Float32Array(1100), vx: new Float32Array(1100), vy: new Float32Array(1100), m: new Float32Array(1100), b: new Uint8Array(1100), on: new Uint8Array(1100), next: 0, hit: [] };
  BANKS.forEach((B, b) => { const wide = span(b);
    for (let i = 0; i < B.n * (tall ? .5 : 1); i++) { const group = Math.floor(i / 4.4), c = (group + .5) / 3 + (rnd() - .5) * .2; puffs.push({ b, x: cam.x + (c - .5) * wide + (rnd() - .5) * B.r * 2.6, y: level(b) + (rnd() - .3) * B.r * .7, z: B.z, vx: 0, vy: 0, r0: B.r * (.55 + .6 * rnd()), r: 0, q: .4 + .5 * rnd(), lift: rnd(), rank: Math.min(group, 2) / 3, i }); } });
  puffs.forEach(p => { p.r = p.rank < own(p.b) ? p.r0 : 0; });
}
const own = b => [law.far, law.mid, law.near, 0][b] - .04, HEAP = 8;          // clouds the season has at this distance; puffs in the one over a visitor
const foot = p => (p.lift > .62 ? 1.25 : .8) * p.r;                      // puffs share one flat base, and some are piled on the others
const crest = x => { let y = 0; for (let k = -2; k < 3; k++) y += (skyline(sx(x + k * 9, 176)) - cam.y) / 5; return cam.h - y / scale(176); };   // how high the last of the land stands, near x
const span = b => (W / scale(BANKS[b].z)) + BANKS[b].r * 5;
const flat = z => cam.x + (ptr.wx - cam.x) * (z - cam.z) / (ptr.z - cam.z);   // straight in front of the visitor, at another distance

function sense() {
  if (!ptr.on) {
    if (ptr.away > 0) ptr.away -= DT;
    else { ptr.spot += DT / 11; const s = SPOTS[Math.floor(ptr.spot) % SPOTS.length]; ptr.x = W * s[0]; ptr.y = tall ? box.y + (H - box.y) * (s[1] * 1.5 - .5) : Math.max(H * s[1], s[0] * W < box.x ? box.y + (H - box.y) * .5 : 0); }
  }
  if (ptr.on) { ptr.vx = (ptr.x - ptr.px) / DT; ptr.vy = (ptr.y - ptr.py) / DT; const v = Math.hypot(ptr.vx, ptr.vy); ptr.speed += (v - ptr.speed) * (1 - Math.exp(-DT * 12)); ptr.px = ptr.x; ptr.py = ptr.y; } else { ptr.speed *= .9; ptr.px = ptr.x; ptr.py = ptr.y; }
  const inWords = ptr.x < box.x && ptr.y < box.y, here = (ptr.on || ptr.away <= 0) && !inWords;
  if (here && ptr.speed < 60) ptr.still = Math.min(1, ptr.still + DT / .35); else ptr.still = Math.max(0, ptr.still - DT * (here ? 1 + ptr.speed / 400 : 1.4));
  if (here) {                          // the place under the visitor
    const c = column(ptr.x), v = ptr.y - cam.y; let r = 0; while (r < NR - 1 && sight[c + r] > v) r++;
    ptr.gy = Math.max(ptr.y, skyline(ptr.x)); const z = clamp(ROWS[r], 2, 168); ptr.z += (z - ptr.z) * .15; ptr.wx = clamp(cam.x + (ptr.x - W / 2) * (z - cam.z) / cam.f, 2, NX - 3);
  }
  ptr.burst = Math.max(0, ptr.burst - DT);
}
const aim = (p, s) => { const lid = Math.min(ptr.x - 170 * S, sx(p.x, p.z)) < box.x + p.r * s * .5 ? box.y + p.r * s * .8 + 8 : 60 * S; return Math.max(lid, Math.min(ptr.gy, ptr.y + 60 * S) - 165 * S - foot(p) * s); };  // how high over the visitor, but under the words
const TOWER = [[-2.1, 0], [-1, 0], [0, 0], [1, 0], [2.1, 0], [-1.4, .8], [-.4, 1], [.7, 1], [1.5, .7], [-.6, 1.9], [.5, 1.9], [0, 2.7]];     // how a storm stands: a flat foot, and piled up above it
function sky(h) {
  const trek = law.trek > .5, asked = ptr.down || ptr.burst > 0 ? 1 : 0, a = ptr.still * Math.max(law.gather, asked * (1 - law.part)), tz = ptr.z; let main = trek ? 2 : 1, bd = 1e9; const hand = smooth(500, 1600, ptr.speed);
  if (!trek) for (let b = 1; b < 4; b++) { const d = Math.abs(BANKS[b].z - tz); if (d < bd) { bd = d; main = b; } }
  const gust = law.wind, open = law.part * ptr.still, rx = (125 + 150 * open) * S, ry = (88 + 80 * open) * S;
  for (const p of puffs) {
    const B = BANKS[p.b], pull = p.b !== main ? 0 : trek ? Math.max(a, .55) : p.i < HEAP ? a : 0, depth = trek ? clamp(tz, 48, 130) : clamp(tz, B.z - 20, B.z + 20), size = Math.max(p.rank < own(p.b) ? 1 : 0, smooth(.1, .8, pull)) * p.r0 * (tall ? .72 : 1) * law.full * (1 + .35 * p.q) * (p.b === main ? 1 + .1 * a : 1); if (!p.gone) p.r += (size - p.r) * (1 - Math.exp(-h / .5));
    const under = ground(p.x, p.z) + p.r * (.35 - .75 * law.low), home = p.b ? level(p.b) + foot(p) : crest(p.x) + foot(p) - p.r;     // the farthest cloud only looks over the peaks
    if (p.gone) { p.r *= Math.exp(-h / .13); if (p.r < p.r0 * .12) { p.gone = false; const s = scale(clamp(tz, B.z - 20, B.z + 20)); p.z = clamp(tz, B.z - 20, B.z + 20); p.x = flat(p.z) + (p.lift * 2 - 1) * 150 * S / s; p.y = cam.h + (cam.y - aim(p, s)) / s + (p.lift * 7.3 % 1 - .5) * 6; p.vx = p.vy = 0; p.r = p.r0 * .15; } }
    else if (hand > 0 && ptr.on) { const e = Math.hypot(sx(p.x, p.z) - ptr.x, sy(p.y, p.z) - ptr.y) / (170 * S); if (e < 2) { p.vx += clamp(ptr.vx, -2600, 2600) / scale(p.z) * hand * Math.exp(-e * e) * 5 * h; p.vy -= clamp(ptr.vy, -2600, 2600) / scale(p.z) * hand * Math.exp(-e * e) * 3 * h; } }   // a quick hand tears through it
    if (!p.gone && !trek && pull > .15 && p.b === main && Math.abs(flat(p.z) - p.x) * scale(p.z) > 330 * S) p.gone = true;   // it thins away where it was, and condenses where the visitor is
    let ax = 1.1 * (gust * (1 - .5 * pull) - p.vx), ay = 5 * (home - p.y) - 2.6 * p.vy;
    if (p.y < under && p.b) { ay += 26 * (under - p.y); ax -= p.vx * 1.6 * (1 - Math.min(1, ptr.still)); }     // a ridge in the way lifts it, and holds it back
    if (trek && p.b === main) { const [u, v] = TOWER[p.i % 12]; ax += 14 * (flat(p.z) + u * 13 - p.x) - 5 * p.vx; ay += pull * 26 * ((cam.y - aim(p, scale(p.z))) / scale(p.z) + cam.h + v * 11 - p.y) - 4 * p.vy - 5 * (home - p.y); }
    else if (pull > .01) {                  // cloud gathers over a visitor who waits
      const d = flat(p.z) - p.x, over = sy(p.y, p.z) - aim(p, scale(p.z)); ax += pull * (p.b === main ? 1 : 0) * (clamp(d * 5, trek ? -210 : -150, trek ? 210 : 150) - 3.2 * p.vx);
      if (p.b === main) ay += pull * (over / scale(p.z) * 9 - 5 * (home - p.y));
      p.z += ((p.b === main ? depth : B.z) - p.z) * (1 - Math.exp(-h * pull * 1.5));
    } else if (p.z !== B.z) p.z += (B.z - p.z) * (1 - Math.exp(-h * .4));
    for (const o of puffs) if (o !== p && o.b === p.b) { const dx = p.x - o.x, dy = p.y - o.y, r = Math.hypot(dx, dy) + .01, m = (p.r + o.r) * .62; if (r < m) { const f = 16 * (m - r) / r; ax += f * dx; ay += f * dy * .2; } }
    const X = sx(p.x, p.z), Y = sy(p.y, p.z), s = scale(p.z), wide = p.r * s * (p.lift > .5 ? 1.65 : 2.2), RX = wide + 6 * S, RY = p.r * s * 1.08 + 5 * S;
    if (ptr.still > .05) {             // and never over the ground the visitor is watching
      const u = (X - ptr.x) / (rx + wide), v = (Y - ptr.y) / (ry + RY), e = Math.hypot(u, v);
      if (e < 1) { const f = (1 - e) * ptr.still * (law.part > .5 ? 300 + 900 * asked : 700); if (law.part > .5) { ax += f * (u < 0 ? -1 : 1) * (.35 + Math.abs(u)); ay -= f * v * .15; } else { ay += f * (v > .45 ? -.4 : 1); ax += f * u * .8; } }
    }
    p.vx = clamp(p.vx + ax * h, -90, 90); p.vy = clamp(p.vy + ay * h, -60, 60); p.x += p.vx * h; p.y += p.vy * h;
    const inX = box.x + RX - sx(p.x, p.z), inY = box.y + RY - sy(p.y, p.z);         // the words are solid to it
    if (inX > 0 && inY > 0) { if (inY * 1.4 < inX || tall) { p.y -= inY / s * .5; if (p.vy > 0) p.vy = 0; } else { p.x += inX / s * .5; if (p.vx < 0) p.vx = 0; } }
    const kept = !tall && p.b && p.lift > .3 && law.low < .5;
    if (kept && !p.gone) { const l = box.x + RX * .8 - sx(p.x, p.z); if (l > 0) p.vx += Math.min(60, l / s * 9) * h * 4; }
    const half = span(p.b) / 2, go = p.x > cam.x + half ? -1 : p.x < cam.x - half ? 1 : 0; if (go) { p.x += go * 2 * half; if (go < 0) { p.y = Math.min(p.y, cam.h + (cam.y - box.y - RY - 8 * S) / s); if (kept) { p.x = cam.x + (box.x + RX + rnd() * (W - box.x) * .5 - W / 2) / s; p.y = home; p.r = p.r0 * .12; p.q = .2; } } }   // it comes round again under the words
    p.q = Math.min(1, p.q + h * law.wet * (.12 + .5 * pull));
    // rain: when cloud is thick enough, or is told to
    if (!p.b) continue; const near = Math.abs(p.x - flat(p.z)) < 20;
    let rate = law.pour * 15 * smooth(.3, .8, p.q); if (pull > .3 && near) rate += (p.b === main ? 46 : 12) * a * smooth(.12, .5, p.q); if (ptr.burst > 0 && near && p.b === main && law.part < .5) rate += 260;
    if (trek && TOWER[p.i % 12][1]) rate = 0;                                  // a storm rains from its foot
    p.debt = (p.debt || 0) + rate * h * smooth(.35, .8, p.r / p.r0);
    while (p.debt > 1) { p.debt--; p.q = Math.max(.05, p.q - .006); shed(p, ptr.burst > 0 && near); }
  }
}
function shed(p, hard) {
  const d = drops, i = d.next; d.next = (i + 1) % d.n; if (!d.on[i]) d.live++; else { fell -= d.m[i]; }
  d.on[i] = 1; d.b[i] = p.b; d.x[i] = p.x + (rnd() - .5) * p.r * 1.7; d.y[i] = p.y - p.r * .3; d.z[i] = clamp(p.z + (rnd() - .5) * 26, 2, NZ - 4); d.vx[i] = p.vx * .6; d.vy[i] = hard ? -60 : -20;
  d.m[i] = hard ? 3.4 : 1.5; fell += d.m[i];
}
function fall(h) {
  const d = drops;
  for (let i = 0; i < d.n; i++) if (d.on[i]) {
    d.vy[i] += (-150 - d.vy[i] * 1.1) * h; d.vx[i] += (law.wind * 1.4 - d.vx[i]) * h * 2; d.x[i] += d.vx[i] * h; d.y[i] += d.vy[i] * h;
    const x = clamp(d.x[i], 0, NX - 1), y = ground(x, d.z[i]);
    if (d.y[i] <= y) { d.on[i] = 0; d.live--; const c = Math.round(d.z[i]) * NX + Math.round(x); wet[c] += d.m[i]; if (P > .4) nudge(x, d.z[i], 9, 1.5 * d.m[i]); if (!calm && d.hit.length < 260 && rnd() < .6) d.hit.push({ x, y, z: d.z[i], b: d.b[i], t: 0, m: d.m[i] }); }
  }
  for (const s of d.hit) s.t += h; if (d.hit.length && d.hit[0].t > .3) d.hit = d.hit.filter(s => s.t < .3);
}
let tick = 0; land.springs = Array.from(land.ord).filter(i => land.area[i] > 26 && land.area[i] < 60); // where the ground gives water back
function run(h) {                      // water goes down to the next place, deeper water faster; some of it stays in the soil
  const { ord, rec, area } = land, v = 46, flatly = 1 - smooth(.35, .9, P); if (tick++ % 2) return; const H4 = h * 8; h *= 2;    // two steps of water at once
  for (let q = 0; q < N; q++) {
    const i = ord[q], w = wet[i]; if (w < 1e-4) { if (w) { soaked += w; wet[i] = 0; } continue; }
    const j = rec[i], out = w * Math.min(.9, v * (.22 + .5 * Math.min(1.4, Math.sqrt(w * .3))) * h); wet[i] = w - out; if (j !== i) wet[j] += out; else spill += out;
    const sink = Math.min(wet[i], h * (area[i] < 26 ? 1.3 : .22) * (1.02 - moist[i])); wet[i] -= sink; soaked += sink; const stain = area[i] < 26 ? 1 : flatly; moist[i] = Math.min(1, moist[i] + (sink * 1.4 + h * .5 * Math.min(1, w) * (1 - moist[i])) * stain);
  }
  if (tick % 8 !== 1) return; const soak = 1 - Math.exp(-H4 / 1.6), dry = Math.min(.5, H4 / 34 * (1 + 13 * haste)), grow = 1 - Math.exp(-H4 / .9), fade = 1 - Math.exp(-H4 / 5 * (1 + 5 * haste)), turn = Math.min(.3, Math.abs(vP) * .5), seepage = .024 + .11 * (1 - flatly);   // the weeks go fast just after a season has changed
  for (let i = NX; i < N - NX; i++) { const m = moist[i]; moist[i] = m + (moist[i - 1] + moist[i + 1] + moist[i - NX] + moist[i + NX] - 4 * m) * seepage + (climate[i] - m) * Math.max(turn, climate[i] > m ? soak : dry); const t = moist[i]; green[i] += (t - green[i]) * Math.max(turn, t > green[i] ? grow : fade); } grown++;
  const seep = law.seep * H4 * .06 * 26; for (const i of land.springs) wet[i] += seep; fell += seep * land.springs.length;
}

/* ---------- small lights over the wet ground at night ---------- */
function hatch() {                     // each has its own place and its own rhythm
  const n = tall ? 45 : 90, r = rng(SEED + 3); flies = [];
  while (flies.length < n) { const z = 16 + 125 * r() * r(), x = clamp(cam.x + (r() - .5) * W / scale(z), 14, NX - 14), i = Math.round(z) * NX + Math.round(x); if (land.area[i] < 12 && r() < .8) continue;
    flies.push({ hx: x, hz: z, x, z, y: ground(x, z) + 5, vx: 0, vy: 0, vz: 0, t: r() * 6.283, w: 1.7 + r() * .7, s: r() * 6.283, k: .6 + .8 * r() }); }
}
function swarm(h) {                    // a visitor who waits draws them in, and those that meet fall into step
  if (law.flies < .02) return; let c = 0, s = 0, m = 0; const X = ptr.wx, Z = ptr.z, Y = ground(X, Z) + 9, a = ptr.still * law.flies;
  for (const f of flies) if (f.near) { c += Math.cos(f.t); s += Math.sin(f.t); m++; }
  const R = m ? Math.hypot(c, s) / m : 0, T = Math.atan2(s, c);
  for (let i = 0; i < flies.length; i++) for (let j = 0; j < i; j++) { const f = flies[i], o = flies[j], dx = f.x - o.x, dz = f.z - o.z, dy = f.y - o.y, d = dx * dx + dy * dy + dz * dz + .1; if (d < 64) { const p = 95 * h * (1 - d / 64) / Math.sqrt(d); f.vx += p * dx; o.vx -= p * dx; f.vy += p * dy; o.vy -= p * dy; f.vz += p * dz; o.vz -= p * dz; } }
  for (const f of flies) {
    f.s += h * (1 + f.k); const g0 = ground(f.x, f.z);
    let ax = 9 * Math.sin(f.s * 1.3), az = 9 * Math.cos(f.s * .9 + f.k * 9), ay = 7 * Math.sin(f.s * 1.7) + 2.4 * (g0 + 3 + 7 * f.k - f.y);
    const dx = X - f.x, dy = Y - f.y, dz = Z - f.z, d = Math.hypot(dx, dy, dz) + .01, out = 9 + 17 * f.k; f.near = d < 44 ? 1 : 0;
    if (a > .05 && d < 150) { const p = a * clamp((d - out) * 2.4, -26, 44) / d; ax += p * dx - a * 11 * dz / d; az += p * dz + a * 11 * dx / d; ay += p * dy * .7; }
    if (a < .95) { ax += (1 - a) * .55 * (f.hx - f.x); az += (1 - a) * .55 * (f.hz - f.z); }
    f.vx += (ax - 1.7 * f.vx) * h; f.vy += (ay - 2.6 * f.vy) * h; f.vz += (az - 1.7 * f.vz) * h;
    f.x = clamp(f.x + f.vx * h, 2, NX - 3); f.y = Math.max(ground(f.x, f.z) + 1, f.y + f.vy * h); f.z = clamp(f.z + f.vz * h, 6, NZ - 6);
    f.t += h * (f.w + (f.near ? 1.5 * R * Math.sin(T - f.t) : 0)); if (f.t > 6.283) f.t -= 6.283;
  }
}
function scatter() { for (const f of flies) { const dx = f.x - ptr.wx, dz = f.z - ptr.z, d = Math.hypot(dx, dz) + 1, v = 150 * Math.exp(-d / 26); f.vx += v * dx / d; f.vz += v * dz / d; f.vy += v * .5; if (d < 60) f.t = .2; } }

/* ---------- a press in the storm: the charge finds its own way down ---------- */
function strike() {
  if (law.trek < .5 || clock - lastBolt < .8) return; lastBolt = clock;
  let from = null, best = 1e9; for (const p of puffs) if (p.b && !p.gone) { const x = sx(p.x, p.z), y = sy(p.y, p.z) + p.r * scale(p.z) * .7, d = Math.abs(x - ptr.x) + (y > ptr.gy - 60 * S ? 9e3 : y > ptr.gy - 170 * S ? 260 * S : 0); if (d < best) { best = d; from = [x, y]; } }
  if (!from) return; const lines = [], end = [ptr.x, Math.max(ptr.gy, ptr.y)], keep = (x, y) => x < box.x + 8 && y < box.y + 8 ? [x, box.y + 8] : [x, y];
  const walk = (x, y, X, Y, n, w) => { const L = [[x, y, w]]; let v = 0; for (let i = 1; i <= n; i++) { v = v * .35 + (rnd() - .5) * 74 * S * w; const left = n - i + 1; x += (X - x) / left + v * (1 - i / n); y += (Y - y) / left + (rnd() - .5) * 12 * S * (1 - i / n); const [a, b] = keep(x, y); x = a; y = b; L.push([x, y, w * (1 - .45 * i / n)]);
    if (w === 1 && i > 2 && i < n - 2 && rnd() < .32) walk(x, y, x + (rnd() - .5) * 260 * S, Math.min(Y, y + (70 + 120 * rnd()) * S), 5, .5); } lines.push(L); };
  walk(from[0], from[1], end[0], end[1], 13, 1); bolt = { lines, t: 0, y: cam.y };
}

/* ---------- the season changes ---------- */
const slant = () => H * .5;
function change(h) {                   // one front at a time crosses the land, and brings the season with it: forward down the page, back up it
  if (!front && chosen !== under && clock - lastFront > 1.3) {
    lastFront = clock; const fwd = ORDER.indexOf(chosen) > ORDER.indexOf(under); front = { k: chosen, dir: fwd ? 1 : -1, x: fwd ? -40 : W + slant() + 40 };
  }
  if (front) {
    const lack = Math.max(0, boxes[chosen].y - box.y) + Math.max(0, goal - cam.y);          // the new words wait until the land has made room
    front.x += front.dir * (W + slant() + 80) / 1.05 * h * (front.dir > 0 ? 1 - smooth(6 * S, 40 * S, lack) : 1);
    if (front.dir > 0 ? front.x > W + slant() + 40 : front.x < -40) { under = front.k; front = null; was = null; }
    else if (!front.told) { front.told = true; haste = 1; }
  }
  haste = Math.max(haste * Math.exp(-h / 3.2), Math.min(1, Math.abs(vP) * 2));
  const to = SEASONS[front ? front.k : under], e = 1 - Math.exp(-h / .7); for (const k in law) law[k] += (to[k] - law[k]) * e;
  if (tick % 12 === 0) { const o = smooth(.35, 1, P); for (let i = 0; i < N; i++) climate[i] += (clamp(to.damp + (1 - o) * to.keep * ravine[i] + o * hollow[i], 0, 1) - climate[i]) * (Math.abs(vP) > .05 ? .6 : .226); }
}
function room(h) {                     // the land and the cloud keep clear of whatever words can be seen
  const old = was !== null && !early ? was : chosen, x = Math.max(boxes[chosen].x, boxes[old].x), y = Math.max(boxes[chosen].y, boxes[old].y);
  const ease = (a, b, up, down) => a + (b - a) * (1 - Math.exp(-h / (b > a ? up : down)));
  box.x = ease(box.x, x, .05, .4); box.y = ease(box.y, y, .05, .4); cam.y = ease(cam.y, goal, .05, .3);
}
function travel(h) {                   // the land goes where the page is: with some weight, and never faster than it can be watched
  const v = clamp((toP - P) * 4.5, -.6, .6); vP += (v - vP) * (1 - Math.exp(-h / .16)); if (Math.abs(toP - P) < 1e-4 && Math.abs(vP) < 1e-3) { P = toP; vP = 0; } else P = clamp(P + vP * h, 0, 1);
}
function step() { clock += DT; travel(DT); room(DT); sense(); change(DT); shine(DT); sky(DT); fall(DT); run(DT); blow(DT); swarm(DT); if (bolt && (bolt.t += DT) > .6) bolt = null; }

/* ---------- the picture ---------- */
// One sun for the whole page. It is the night's light at the top, comes up low on the right, stands high, sinks to the left and
// sets. Where it is on that way follows the scroll, with weight; its rings are pulled along behind it and swing back round it.
const sun = { s: 0, v: 0, to: 0, x: 0, y: 0, r: 1, far: 0, set: false, rings: [0, 1, 2].map(() => ({ x: 0, y: 0, vx: 0, vy: 0 })) };
const WAY = [.68, .82, .66, .5, .36, .7];                                   // across a tall page, where it keeps to the land's edge
function path() {                      // where the sun belongs for its place on the way
  const s = clamp(sun.s, -.12, LAST + .12), i = clamp(Math.floor(s), 0, LAST - 1), f = s - i, at = j => COVERS[ORDER[clamp(j, 0, LAST)]].at;
  const under = i === LAST - 1 ? Math.sin(Math.PI * f) : 0;              // after it has set it goes below the plain, and comes up again on the right
  const turn = (a, b, c, d) => b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  let r = (at(i)[2] + (at(i + 1)[2] - at(i)[2]) * clamp(f, 0, 1)) * S;
  if (!tall) return [Math.max(turn(at(i - 1)[0], at(i)[0], at(i + 1)[0], at(i + 2)[0]) * W, box.x + r), turn(at(i - 1)[1], at(i)[1], at(i + 1)[1], at(i + 2)[1]) * H + under * .3 * H, r];
  const w = j => WAY[clamp(j, 0, LAST)], night = smooth(0, 1, 1 - s); let low = 1e9; for (let c = nc >> 2; c < nc; c++) low = Math.min(low, sight[c * NR + NR - 1]);
  r *= .8; const free = box.y, to = cam.y + low, set = Math.max(free + r * .85, to - r * .1), day = set + (Math.min(set, Math.max(free + r * 1.1, to - r * .85)) - set) * smooth(LAST - 1, LAST, s) + under * 2.4 * r;
  return [turn(w(i - 1), w(i), w(i + 1), w(i + 2)) * W, day + (free + Math.max(r + 16, (to - free) * .42) - day) * night, r];
}
const reach = () => tall ? sun.y - box.y - 6 : sun.x - box.x - 10;      // cream words need the plain night behind them
function shine(h) {
  const pull = 30 * (sun.to - sun.s) - 8.6 * sun.v; sun.v = clamp(sun.v + pull * h, -2.4, 2.4); sun.s += sun.v * h;
  const [x, y, r] = path(), night = dark(under) || front && dark(front.k), full = night ? Math.min(r * 3.5, Math.max(0, reach())) : r * 3.5;
  if (!sun.set) { sun.set = true; Object.assign(sun, { x, y, r }); sun.far = night ? Math.min(r * 3.5, Math.max(0, reach())) : r * 3.5; for (const o of sun.rings) Object.assign(o, { x, y, vx: 0, vy: 0 }); return; }
  const e = tall ? 1 - Math.exp(-h / .13) : 1; sun.x = x; sun.y += (y - sun.y) * e; sun.r = r; sun.far += (full - sun.far) * (1 - Math.exp(-h / .22));
  let cx = sun.x, cy = sun.y, inner = r; [.43, .67, 1].forEach((m, i) => {   // each ring hangs on the one inside it, the wider the looser
    const o = sun.rings[i], R = Math.max(sun.far * m, 1), w = [13, 10, 8][i]; o.vx += ((sun.x - o.x) * w * w - o.vx * w * 1.05) * h; o.vy += ((sun.y - o.y) * w * w - o.vy * w * 1.05) * h; o.x += o.vx * h; o.y += o.vy * h;
    const dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy), most = Math.max(0, R - inner) * .72; if (d > most) { const q = d ? most / d : 0; o.x = cx + dx * q; o.y = cy + dy * q; }
    cx = o.x; cy = o.y; inner = Math.max(inner, R); });
}
const ray = [0, 0, 0];
function light() { const s = clamp(sun.s, 0, LAST), i = Math.min(LAST - 1, s | 0), f = smooth(0, 1, s - i), a = COVERS[ORDER[i]].light, b = COVERS[ORDER[i + 1]].light; for (let j = 0; j < 3; j++) ray[j] = a[j] + (b[j] - a[j]) * f; return ray; }   // the slopes are lit from where it stands
const beyond = (C, k) => {             // sky and sun: the same sun on both sides of a front, in each side's colours
  g.fillStyle = C.sky; g.fillRect(-20, -20, W + 40, H + 40); const { x, y, r } = sun, far = dark(k) ? Math.min(sun.far, Math.max(0, reach())) : sun.far;
  [1, .67, .43].forEach((m, i) => { const R = far * m, o = sun.rings[2 - i]; if (R < r * 1.12) return; g.fillStyle = C.rings[2 - i]; g.beginPath(); g.arc(o.x, o.y, R, 0, 7); g.fill(); });
  g.fillStyle = C.sun; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
};
const LOBES = [[0, 0, 1], [-1, .36, .62], [.98, .24, .72], [1.75, .5, .42], [-.45, -.42, .7]];
function clouds(b, C) {
  const P = puffs.filter(p => p.b === b && p.r * scale(p.z) > 9 * S); if (!P.length) return;
  const f = .8 - .22 * law.low, all = grow => { const o = new Path2D(); for (const p of P) { const s = scale(p.z), x = sx(p.x, p.z), y = sy(p.y, p.z), r = p.r * s;
    for (const [u, v, k] of LOBES) { const X = x + (p.lift > .5 ? u : -u) * r, Y = y + v * r * f, e = r * k; o.moveTo(X + e + grow, Y); o.ellipse(X, Y, e + grow, e * f + grow, 0, 0, 6.283); } } return o; };
  const body = all(0); g.fillStyle = INK; g.fill(all(2.6 * S)); g.fillStyle = C.under; g.fill(body);    // one outline round the whole cloud, and a shaded underside
  g.save(); g.clip(body); g.translate(0, -9 * S); g.fillStyle = C.cloud; g.fill(body); g.restore();
}
function rain(b, C) {
  const d = drops; g.strokeStyle = C.rain; g.lineWidth = 2.4 * S; g.lineCap = 'butt'; g.beginPath();
  for (let i = 0; i < d.n; i++) if (d.on[i] && d.b[i] === b) { const s = scale(d.z[i]), x = sx(d.x[i], d.z[i]), y = sy(d.y[i], d.z[i]), l = clamp(-d.vy[i] * .055, 2, 9) * s * (d.m[i] > 2.4 ? 1.5 : 1), w = d.vx[i] / (d.vy[i] || -1) * l; if (x < box.x && y - l < box.y) continue; g.moveTo(x, y); g.lineTo(x + w, y - l); }
  g.stroke(); g.lineWidth = 1.8 * S; g.beginPath();
  for (const s of d.hit) if (s.b === b) { const e = s.t / .3, r = (1 + 2.2 * e) * scale(s.z) * .55 * (s.m > 2.4 ? 1.6 : 1), x = sx(s.x, s.z), y = sy(s.y, s.z); g.moveTo(x - r, y - r * .5); g.lineTo(x - r * .45, y); g.moveTo(x + r, y - r * .5); g.lineTo(x + r * .45, y); } g.stroke();
}
function above(b) {                    // the page above the land that stands in front of bank b
  const r = b === 3 ? R45 : R90; g.beginPath(); g.moveTo(-20, -20); for (let c = 0; c < nc; c++) g.lineTo(c * COL, cam.y + sight[c * NR + r] + 1); g.lineTo(W + 20, -20); g.closePath(); g.clip();
}
function glow() {
  const R = []; for (const f of flies) { const x = sx(f.x, f.z), y = sy(f.y, f.z); if (x < 0 || x > W || x < box.x && y < box.y || y > skyline(x) && !seen(x, y, f.z)) continue;
    const on = .22 + .78 * smooth(.25, .95, Math.cos(f.t)); R.push([x, y, Math.max(1.1 * S, scale(f.z) * (.55 + .42 * f.k) * on * law.flies)]); }
  for (const [grow, col] of [[1.5 * S, INK], [0, YEL]]) { g.fillStyle = col; g.beginPath(); for (const [x, y, r] of R) { g.moveTo(x + r + grow, y); g.arc(x, y, r + grow, 0, 7); } g.fill(); }
}
function flash() {
  const t = clamp(bolt.t / .07, 0, 1), thin = 1 - smooth(.3, .6, bolt.t); g.lineCap = g.lineJoin = 'round';
  for (const [w, col] of [[15, INK], [8, YEL]]) { g.strokeStyle = col; for (const L of bolt.lines) for (let i = 1; i <= Math.ceil((L.length - 1) * t); i++) { g.lineWidth = Math.max(.1, (w * L[i][2] * thin + (col === INK ? 2 : 0)) * S); g.beginPath(); g.moveTo(L[i - 1][0], L[i - 1][1] + cam.y - bolt.y); g.lineTo(L[i][0], L[i][1] + cam.y - bolt.y); g.stroke(); } }
}
function cover(k) {
  const C = COVERS[k]; beyond(C, k); clouds(0, C); g.imageSmoothingEnabled = !!G; g.drawImage(G ? glc : plain, 0, 0, W, H); if (bolt && k === 1) flash(); if (dark(k)) glow();
  for (let b = 1; b < 4; b++) { g.save(); if (b < 3) above(b + 1); rain(b, C); clouds(b, C); g.restore(); }
}
function draw() {
  survey(); render(); g.setTransform(dpr, 0, 0, dpr, 0, 0); cover(under);
  const arrive = (x, dir, k) => { const l = slant(), e = dir > 0 ? -20 : W + 20; g.save(); g.beginPath(); g.moveTo(e, 0); g.lineTo(x, 0); g.lineTo(x - l, H); g.lineTo(e, H); g.closePath(); g.clip(); cover(k); g.restore(); };
  if (rehearse && !front) arrive((W + slant()) * (1 - rehearse / 48), 1, under);
  if (front) {
    const x = front.x, l = slant(); arrive(x, front.dir, front.k);
    g.strokeStyle = INK; g.lineWidth = 5 * S; g.beginPath(); g.moveTo(x + 10, -20); g.lineTo(x - l - 10, H + 20); g.stroke();
  }
  words();
}
// For the first moments after loading a front crosses in the season's own colours, so nothing shows; the graphics card has then
// met everything a change of season asks of it, and the first real one runs as smoothly as the rest.
let rehearse = 0;
// Without a graphics card that can: the same land from the same shapes, painted column by column with fewer dots, no spray and no blades.
const plain = document.createElement('canvas'); let pg = null, pi = null, pd = null;
function coarsely() {
  const w = Math.ceil(W / 3), h = Math.ceil(H / 3), q = w / W; if (plain.width !== w || plain.height !== h || !pg) { plain.width = w; plain.height = h; pg = plain.getContext('2d'); pi = pg.createImageData(w, h); pd = new Uint32Array(pi.data.buffer); }
  pd.fill(0); const ks = [under, front ? front.k : under], open = smooth(.45, 1, P), amp = 1 + .8 * open, turn = smooth(.35, .8, P), ink = 0xff101213, T = ks.map(k => { const a = PAL[k], o = new Uint32Array(25); for (let i = 0; i < 25; i++) o[i] = (255 << 24 | a[i * 3 + 2] * 255 << 16 | a[i * 3 + 1] * 255 << 8 | a[i * 3] * 255) >>> 0; return o; });
  for (let c = 0; c < w; c++) { const t = ((c + .5) / q - W / 2) / cam.f; let top = h, hid = false;
    for (let z = 0; z < FAR; z += z < EDGE ? 1 : (z + 80) * .06) {
      const d = z - cam.z, x = cam.x + d * t, y = ground(x, z), r = Math.max(0, Math.ceil((cam.y - (y - cam.h) * cam.f / d) * q)); if (r >= top) { hid = r > top + 1; continue; }
      if (hid && top < h) for (const i of [top, top + 1]) if (i < h) pd[i * w + c] = ink; hid = false;
      const nz = Math.min(z, EDGE - 1), X = clamp(x, 1, NX - 2) | 0, Z = clamp(nz, 1, NZ - 2) | 0, i = Z * NX + X, gx = z < EDGE ? (H0[i + 1] - H0[i - 1]) / 2 * amp : 0, gz = z < EDGE ? (H0[i + NX] - H0[i - NX]) / 2 * amp : 0, n = 1 / Math.sqrt(1 + gx * gx + gz * gz), e = z < EDGE ? green[i] : .45 + .2 * Math.sin(x / d * 9 + z * .01), tone = e < .36 ? 0 : e < .52 ? 1 : 2;
      const zone = turn > .5 ? z > 165 ? 0 : z > 40 ? 1 : 2 : land.zone[i], tree = woods[i] > .3 && open > .3 && z < EDGE, band = open * law.gust * (Math.sin((x - blown) * .05 + z * .03) + Math.sin(x * .021 - z * .05 - blown * .01)) * .35 + (z < EDGE ? bend[(Z >> 2) * QX + (X >> 2)] : 0) * open > .42;
      const col = [0, 1].map(s => { const L = light(), lit = open > .6 || (-gx * L[0] - gz * L[1] + L[2]) * n > .06; return tree && (X + Z) % 3 === 0 ? ink : band && !tree ? T[s][18 + zone] : T[s][(zone * 3 + (tree ? 2 : tone)) * 2 + (lit ? 0 : 1)]; });
      for (let k = r; k < top; k++) pd[k * w + c] = col[front && (c / q < front.x - slant() * (k / h)) === front.dir > 0 ? 1 : 0]; top = r;
    }
    for (const i of [top, top + 1]) if (i < h) pd[i * w + c] = ink;
  }
  pg.putImageData(pi, 0, 0); const n = streams(); pg.save(); pg.scale(q, q); const C = COVERS[front && front.k !== under && front.x > W / 2 === front.dir > 0 ? front.k : under];
  for (const [a, b, col] of [[0, bars, C.river], [bars, n, C.bar]]) for (const grow of [1.7 * S, 0]) { pg.fillStyle = grow ? INK : col; pg.beginPath(); for (let i = a; i + 3 < b; i += 2) { const o = i * 8, R = ribbon, x = (R[o] + R[o + 8]) / 2, y = (R[o + 1] + R[o + 9]) / 2; if (Math.abs(R[o + 6] - 0) !== 1 || Math.abs(R[o + 16] - R[o]) > W * .4 || !seen(x, y - 1, R[o + 2] + 4 + cam.z + P * 8)) continue;
    pg.moveTo(R[o] + R[o + 3] * grow, R[o + 1] + R[o + 4] * grow); for (const v of [8, 24, 16]) pg.lineTo(R[o + v] + R[o + v + 3] * grow, R[o + v + 1] + R[o + v + 4] * grow); } pg.fill(); }
  pg.restore();
}
function warm() {
  if (G) { const p = P, y = cam.y; for (const v of [.5, 1]) { P = v; survey(); render(); g.drawImage(glc, 0, 0, W, H); } P = p; survey(); cam.y = y; draw(); }   // every kind of land has been painted once before it is needed
  say(chosen, oldHead, oldPanels, [oldHead, oldNow]); rehearse = 48; }

/* ---------- the words ---------- */
// "now" holds the section chosen, "old" the one the front is about to take. The front's edge cuts both, so words are
// never read against the wrong sky. Someone who moves on faster than the weather gets the new words at once.
const now = $('.now'), head = $('.head'), copy = e => { const c = document.createElement('div'); c.className = e.className; c.setAttribute('aria-hidden', 'true'); c.append(...[...e.children].map(x => x.cloneNode(true)));
  c.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); c.querySelectorAll('a, [tabindex]').forEach(x => { x.tabIndex = -1; }); c.querySelectorAll('.panel').forEach(x => { x.removeAttribute('tabindex'); x.removeAttribute('aria-labelledby'); }); e.before(c); return c; };
const oldNow = copy(now), oldHead = copy(head), ALL = [0, 0], NONE = [-1e5, 1];
const byK = root => [...root.querySelectorAll('.panel')].sort((a, b) => a.dataset.k - b.dataset.k), panels = byK(now), oldPanels = byK(oldNow);
// a page seen through a slanted window: the window moves, the page inside it moves back, and nothing has to be painted again
const put = (e, v) => { const [x, side] = v; if (e._x === x && e._side === side) return; e._x = x; e._side = side; const k = -slant() / H, a = (side > 0 ? x - (2 * W + H) : x).toFixed(2);
  e.style.transform = side ? `matrix(1,0,${k},1,${a},0)` : 'none'; e.firstElementChild.style.transform = side ? `matrix(1,0,${-k},1,${-a},0)` : 'none'; };
function cut(sideUnder, sideFront) {   // the part of the page on either side of the front
  if (!front) return sideUnder ? ALL : NONE; if (sideUnder && sideFront) return ALL; if (!sideUnder && !sideFront) return NONE;
  return [front.x, (front.dir > 0) === sideFront ? 1 : -1];      // left of the edge, or right of it
}
function words() {
  if (rehearse) { if (rehearse-- > 1 && !front && under === chosen) { const x = (W + slant()) * (1 - rehearse / 48); for (const e of [now, head]) put(e, [x, 1]); for (const e of [oldNow, oldHead]) put(e, [x, -1]); return; } rehearse = 0; }
  const k = chosen, tone = w => dark(w) === dark(k), arriving = front && front.k === k, started = arriving, settled = !front && under === k;
  const uNow = settled || (early ? tone(under) : k === under && !arriving), fNow = front ? front.k === k || early && tone(front.k) : false;
  const c = cut(uNow, fNow), showOld = was !== null && !settled && (!early || !front && !tone(under)); put(now, c);
  put(oldNow, showOld ? started ? cut(true, false) : ALL : NONE);
  const swap = was !== null && !settled && dark(was) !== dark(k); put(head, swap || early && (!tone(under) || front && !tone(front.k)) ? c : ALL); put(oldHead, swap && showOld ? started ? cut(true, false) : ALL : NONE);
}
function place(k, H0, P) {             // brand, links and section, in one copy of the words; returns the room they need
  const home = k === HOME, B = H0.querySelector('.brand'), N0 = H0.querySelector('nav'), b = { left: B.offsetLeft, top: B.offsetTop, right: B.offsetLeft + B.offsetWidth, bottom: B.offsetTop + B.offsetHeight }, phone = innerWidth < 700;
  const small = Math.min(1, phone ? (innerWidth - 2 * b.left) / N0.offsetWidth : .86), row = phone ? b.bottom + 2 : b.top - 8, p = P[k];
  p.style.setProperty('--panel', home ? '' : (row + N0.offsetHeight * small + (phone ? 2 : innerHeight * .025)) + 'px');
  const x0 = p.offsetLeft, right = home ? x0 + Math.max(...[...p.querySelectorAll('h1 span')].map(e => e.offsetWidth)) : x0 + p.offsetWidth, bottom = p.offsetTop + p.offsetHeight;
  const nx = home ? x0 : phone ? b.left : b.right + 40, ny = home ? bottom + 6 : row, ns = home ? Math.min(1, (innerWidth - 2 * x0) / N0.offsetWidth) : small;
  N0.style.transform = `translate(${nx}px, ${ny}px) scale(${ns})`; B.style.visibility = home ? 'hidden' : 'visible';
  return { x: Math.max(right, nx + N0.offsetWidth * ns) + 14, y: Math.min(home ? ny + N0.offsetHeight * ns : bottom, H * .9) + 8 };
}
function say(k, H0, P, L) { place(k, H0, P); P.forEach((p, i) => p.classList.toggle('on', i === k)); const a = [...H0.querySelectorAll('nav a')]; a.forEach((e, i) => i === k ? e.setAttribute('aria-current', 'true') : e.removeAttribute('aria-current')); for (const e of L) e.classList.toggle('night', dark(k)); }
function choose(k, quiet) {
  if (k === chosen && !quiet) return;
  if (!quiet) {
    early = !!front || clock - lastFront <= 1.3; was = under === k && !front ? null : front ? null : under; if (under === k && !front) early = false;
    if (was !== null) say(was, oldHead, oldPanels, [oldHead, oldNow]);
  }
  chosen = k; say(k, head, panels, [head, now]);
  document.title = k === HOME ? 'Francisco Ramirez' : links[k].textContent + ' · Francisco Ramirez';
  if (meta) meta.content = COVERS[k].sky; document.body.style.background = COVERS[k].sky; document.documentElement.style.setProperty('--bar', dark(k) ? CREAM : INK);
  if (!quiet) { if (reduced.matches) { still(k); draw(); } else words(); }
}

/* ---------- running ---------- */
function grain() {
  const gc = $('.grain'); gc.width = cv.width; gc.height = cv.height; gc.style.height = H + 'px'; const z = gc.getContext('2d'), r = rng(7);
  const t = document.createElement('canvas'); t.width = t.height = 256; const tx = t.getContext('2d'), im = tx.createImageData(256, 256);
  for (let i = 0; i < im.data.length; i += 4) { const l = r() > .5; im.data[i] = l ? 241 : 19; im.data[i + 1] = l ? 235 : 18; im.data[i + 2] = l ? 221 : 16; im.data[i + 3] = r() * 26; }
  tx.putImageData(im, 0, 0); z.fillStyle = z.createPattern(t, 'repeat'); z.fillRect(0, 0, gc.width, gc.height);
}
function season(k) { under = k; front = null; was = null; early = false; haste = 0; lastFront = -9; Object.assign(law, SEASONS[k]); wet.fill(0); box = { ...boxes[k] }; P = toP = SEASONS[k].land; vP = 0; bend.fill(0); rate.fill(0); survey(); cam.y = goal; Object.assign(sun, { s: ORDER.indexOf(k), to: ORDER.indexOf(k), v: 0, set: false }); shine(0); for (let i = 0; i < N; i++) moist[i] = green[i] = climate[i] = damp(i, SEASONS[k]); grown++; }
function compose(k) {                  // begin with weather already in the hills
  const c = chosen; chosen = k; clock = 0; season(k); weather(); hatch(); bolt = null; spill = fell = soaked = 0; const keep = { on: ptr.on, x: ptr.x, y: ptr.y, px: ptr.x, py: ptr.y };
  Object.assign(ptr, { on: false, away: 0, spot: .55, still: 1, speed: 0, burst: 0, down: false });
  calm = true; for (let i = 0; i < 270; i++) step(); calm = false; ptr.spot = 1.1; if (keep.on) Object.assign(ptr, keep, { still: 0 }); chosen = c;
}
let later = 0, stills = [];                       // for visitors who ask for no motion: one finished picture per section, made ahead
function still(k) {
  if (!stills[k]) { compose(k); for (const f of flies) f.t = f.s % .8; stills[k] = { puffs, drops, flies, wet: wet.slice(), moist: moist.slice(), green: green.slice(), bend: bend.slice() }; }
  const s = stills[k]; season(k); ({ puffs, drops, flies } = s); wet.set(s.wet); moist.set(s.moist); green.set(s.green); bend.set(s.bend); grown++; bolt = null;
}
function ahead() { const k = ORDER.find(k => !stills[k]); if (k === undefined || !reduced.matches) return; still(k); still(chosen); later = setTimeout(ahead, 60); }
const here = () => ORDER[clamp(Math.round(scrollY / track[1].offsetTop), 0, LAST)];
let wide = 0, high = 0;
function resize() {
  if (wide) scrollTo({ top: track[ORDER.indexOf(chosen)].offsetTop, behavior: 'instant' });       // stay in the same section
  W = innerWidth; H = Math.max(innerHeight, coarse.matches ? $('.tall').offsetHeight : 0); wide = W; high = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); tall = H > W; S = clamp(Math.min(W / 1180, H / 800), tall ? .62 : .42, 1.7);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; if (!ready) chosen = here();
  boxes = COVERS.map((_, k) => place(k, head, panels)); ptr.down = false; stills = [];
  look(); frameless(); if (!rivers.length) channels(); choose(chosen, true);
  clearTimeout(later); if (reduced.matches) { still(chosen); later = setTimeout(ahead, 300); } else compose(chosen);
  grain(); draw(); if (!reduced.matches) warm();
}
let raf = 0, last = 0, acc = 0, ready = false;
function frame(t) { raf = requestAnimationFrame(frame);
  const took = t - last; slow = Math.max(0, slow + (took > 1000 ? 0 : took > 90 ? 8 : took > 21 && !rehearse ? 1 : -.5));
  if (slow > 50 && G) { slow = 0; if (took > 90) G = null; else if (pic.w * pic.h > 4.5e5) { dots = pic.w * pic.h * .6; frameless(); } }   // a card that cannot keep up paints fewer dots
  acc += Math.min((t - last) / 1000, .1); last = t; let n = 0; while (acc >= DT && n < 4) { step(); acc -= DT; n++; } if (n === 4) acc = 0; draw(); }
function play() { cancelAnimationFrame(raf); raf = 0; last = performance.now(); acc = 0; if (ready && !reduced.matches && !document.hidden) raf = requestAnimationFrame(frame); }

/* ---------- the visitor ---------- */
const spotOf = k => track[ORDER.indexOf(k)];
function go(k, push) {
  spotOf(k).scrollIntoView({ behavior: 'instant' }); const h = '#' + spotOf(k).id; if (location.hash !== h) history[push ? 'pushState' : 'replaceState'](history.state, '', h); choose(k);
}
hear(window, 'scroll', () => { if (!ready) return; if (!reduced.matches) { sun.to = clamp(scrollY / track[1].offsetTop, 0, LAST); toP = landAt(sun.to); } const k = here(); if (k !== chosen) { choose(k); history.replaceState(history.state, '', '#' + spotOf(k).id); } }, { passive: true });
const fromHash = () => { const i = track.findIndex(e => '#' + e.id === location.hash); return i < 0 ? HOME : ORDER[i]; };
hear(window, 'popstate', () => { if (location.pathname !== path0) return; const k = fromHash(); spotOf(k).scrollIntoView({ behavior: 'instant' }); choose(k); });
hear(window, 'keydown', e => {     // a page key is one section
  if ((e.key === 'Home' || e.key === 'End') && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) { e.preventDefault(); return go(ORDER[e.key === 'End' ? LAST : 0]); }   // straight there, not through every section on the way
  const by = e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1 : e.key === 'PageUp' || e.key === ' ' ? -1 : 0;
  if (!by || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault(); go(ORDER[clamp(ORDER.indexOf(chosen) + by, 0, LAST)]);
});
const enter = e => { ptr.x = e.clientX; ptr.y = e.clientY; if (!ptr.on) { ptr.on = true; ptr.still = 0; ptr.px = ptr.x; ptr.py = ptr.y; ptr.speed = 0; } };
hear(window, 'pointermove', e => { if (e.isPrimary) enter(e); });
hear(window, 'pointerdown', e => {
  if (!e.isPrimary || !ready || reduced.matches || e.target.closest('a, .panel')) return; enter(e); ptr.down = true; sense(); sense(); ptr.still = 1; ptr.burst = .55; strike(); if (law.flies > .3) scatter(); if (P > .3) nudge(ptr.wx, ptr.z, 16, 34);
});
const leave = () => { ptr.on = false; ptr.down = false; ptr.away = 3; };
const release = e => { if (!e.isPrimary) return; ptr.down = false; if (e.pointerType !== 'mouse') leave(); };
hear(window, 'pointerup', release); hear(window, 'pointercancel', release); hear(window, 'blur', () => { ptr.down = false; });
hear(document.documentElement, 'pointerleave', leave);
hear(window, 'contextmenu', e => { if (e.target === cv) e.preventDefault(); });
const wire = (a, i, real) => {
  hear(a, 'click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(i, true); if (e.detail === 0) panels[i].focus({ preventScroll: true }); });
  if (real) for (const [on, v] of [['pointerenter', 1], ['pointerleave', 0], ['focus', 1], ['blur', 0]]) hear(a, on, () => a.classList.toggle('stir', !!v));
};
links.forEach((a, i) => wire(a, i, true)); [...oldHead.querySelectorAll('nav a'), oldHead.querySelector('.brand')].forEach((a, i) => wire(a, i));
let rt = 0; hear(window, 'resize', () => {
  if (coarse.matches && innerWidth === wide && Math.abs(innerHeight - high) < 160) return;        // only a phone's address bar sliding: leave the land alone
  clearTimeout(rt); rt = setTimeout(resize, 120);
});
hear(document, 'visibilitychange', play);
hear(reduced, 'change', () => { if (ready) resize(); play(); });

if (import.meta.env.DEV) window.study = { ptr, choose: k => go(k), step(n = 1) { for (let i = 0; i < n; i++) step(); draw(); }, pause() { cancelAnimationFrame(raf); raf = 0; }, play,
  state() {
    let bad = 0, sum = 0, gr = 0, top = 0; for (let i = 0; i < N; i++) { if (!Number.isFinite(wet[i] + moist[i] + green[i])) bad++; sum += wet[i]; if (green[i] > .52) gr++; top = Math.max(top, wet[i]); }
    for (const p of puffs) if (!Number.isFinite(p.x + p.y + p.vx + p.vy + p.r)) bad++; for (const f of flies) if (!Number.isFinite(f.x + f.y + f.z + f.t)) bad++; for (let i = 0; i < QN; i++) if (!Number.isFinite(bend[i] + rate[i])) bad++; for (const v of H0) if (!Number.isFinite(v)) bad++; let air = 0; for (let i = 0; i < drops.n; i++) if (drops.on[i]) air += drops.m[i];
    return { clock: +clock.toFixed(2), season: under, chosen, was, early, front: front && [front.k, front.dir, Math.round(front.x)], bad, water: Math.round(sum), deepest: +top.toFixed(1), rained: Math.round(fell), soaked: Math.round(soaked), left: Math.round(spill), unaccounted: +(fell - air - sum - soaked - spill).toFixed(1),
      green: +(gr / N).toFixed(3), falling: drops.live, land: +P.toFixed(3), to: +toP.toFixed(3), speed: +vP.toFixed(2), horizon: Math.round(skyline(W * .75)), gl: !!G, still: +ptr.still.toFixed(2), down: ptr.down, at: [Math.round(ptr.wx), Math.round(ptr.z)], box: [Math.round(box.x), Math.round(box.y)], sun: [+sun.s.toFixed(3), +sun.v.toFixed(2), Math.round(sun.x), Math.round(sun.y), Math.round(sun.far)], cam: [Math.round(cam.h), Math.round(cam.y), Math.round(goal)], boxes };
  } };
history.scrollRestoration = 'manual'; try { G = kindle(spark); } catch { G = null; }
document.fonts.ready.then(() => Promise.all([document.fonts.load('80px "Landing Poiret"'), document.fonts.load('500 18px "Landing Jost"')])).finally(() => { if (stopped) return; root.classList.add('ready'); spotOf(fromHash()).scrollIntoView({ behavior: 'instant' }); resize(); ready = true; play(); });

return () => {                         // leave the page as it was found
  stopped = true; life.abort(); cancelAnimationFrame(raf); clearTimeout(rt); clearTimeout(later); oldNow.remove(); oldHead.remove();
  if (G) G.gl.getExtension('WEBGL_lose_context')?.loseContext(); G = null;
  document.title = before.title; if (meta) meta.content = before.tint; history.scrollRestoration = before.scroll;
  document.body.style.background = ''; document.documentElement.style.removeProperty('--bar'); scrollTo({ top: 0, behavior: 'instant' });
};
}
