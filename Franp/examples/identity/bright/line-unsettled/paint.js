// The painting, in WebGL: flat colour only. It exists for one reason, the depth buffer: which bar passes in front of which is decided
// for every pixel, also while bars swing through each other. Fields are filled by the stencil, even-odd: cross the line and you are on the other side.
// Everything is first collected (add...) and then drawn in one go (flush).

const VS = 'attribute vec3 p;attribute vec3 c;uniform vec4 u;varying vec3 k;void main(){k=c;gl_Position=vec4((p.x+u.z)*u.x-1.,1.-(p.y+u.w)*u.y,-p.z*.00016,1.);}'
const FS = 'precision mediump float;varying vec3 k;void main(){gl_FragColor=vec4(k,1.);}'
const SCRATCH = 1

export function createPaint(canvas) {
  let gl = null, buf = null, uni = null, data = new Float32Array(6 * 60000), n = 0, cmds = [], W = 1, H = 1, lost = false
  function init() {
    gl = canvas.getContext('webgl', { antialias: true, stencil: true, depth: true, alpha: false, powerPreference: 'low-power' })
    if (!gl) return false
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o }
    const pr = gl.createProgram()
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr)
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    for (const [name, off] of [['p', 0], ['c', 12]]) { const l = gl.getAttribLocation(pr, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, off) }
    uni = gl.getUniformLocation(pr, 'u')
    gl.enable(gl.STENCIL_TEST)
    return true
  }
  const ok = init()
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true })
  canvas.addEventListener('webglcontextrestored', () => { lost = false; init(); api.onrestore?.() })

  function vert(x, y, z, c) {
    if (n * 6 + 6 > data.length) { const d = new Float32Array(data.length * 2); d.set(data); data = d }
    const i = n++ * 6, t = api.turned
    if (t) { const u = x - t.x, v = y - t.y; x = t.x + u * t.c - v * t.s; y = t.y + u * t.s + v * t.c }
    data[i] = x; data[i + 1] = y; data[i + 2] = z; data[i + 3] = c[0]; data[i + 4] = c[1]; data[i + 5] = c[2]
  }
  const quad = (a, b, c, d, k) => { vert(...a, k); vert(...b, k); vert(...c, k); vert(...a, k); vert(...c, k); vert(...d, k) }
  function fan(pts, c) { const a = pts[0]; for (let i = 1; i < pts.length - 1; i++) { vert(a[0], a[1], 0, c); vert(pts[i][0], pts[i][1], 0, c); vert(pts[i + 1][0], pts[i + 1][1], 0, c) } }
  const all = c => { const t = api.turned; api.turned = null; vert(-60, -60, 0, c); vert(W * 2 + 200, -60, 0, c); vert(-60, H * 2 + 200, 0, c); api.turned = t }

  const api = {
    ok,
    turned: null, // { x, y, c, s }: everything is added turned about a point
    size(w, h, dpr) { W = w; H = h; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); if (gl) gl.viewport(0, 0, canvas.width, canvas.height) },
    begin(ground) { n = 0; cmds = [{ t: 'clear', c: ground }] },
    /** Marks the inside of a shape (even-odd) with a bit that later things can ask for. */
    mark(bit, pts) { const at = n; fan(pts, [0, 0, 0]); cmds.push({ t: 'mark', bit, at, n: n - at }) },
    /** Marks a convex shape; two that overlap stay marked. */
    keep(bit, pts) { const at = n; fan(pts, [0, 0, 0]); cmds.push({ t: 'keep', bit, at, n: n - at }) },
    /** Fills a shape, even-odd, only where (stencil & mask) is ref. Without points, everything there. */
    fill(pts, c, mask = 0, ref = 0) {
      if (pts) { const at = n; fan(pts, c); cmds.push({ t: 'mark', bit: SCRATCH, at, n: n - at }) }
      const at = n; all(c); cmds.push({ t: 'cover', at, n: 3, mask: mask | (pts ? SCRATCH : 0), ref: ref | (pts ? SCRATCH : 0) })
    },
    solids(mask, ref) { cmds.push({ t: 'solid', at: n, n: 0, mask, ref }) },
    end() { const c = cmds[cmds.length - 1]; c.n = n - c.at },
    vert, quad,
    flush(dx, dy) {
      if (!gl || lost) return
      gl.uniform4f(uni, 2 / W, 2 / H, dx, dy)
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 6), gl.DYNAMIC_DRAW)
      for (const c of cmds) {
        if (c.t === 'clear') { gl.colorMask(true, true, true, true); gl.stencilMask(255); gl.depthMask(true); gl.clearColor(...c.c, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); continue }
        if (!c.n) continue
        if (c.t === 'mark' || c.t === 'keep') { gl.colorMask(false, false, false, false); gl.stencilMask(c.bit); gl.stencilFunc(gl.ALWAYS, 255, 255); gl.stencilOp(gl.KEEP, gl.KEEP, c.t === 'mark' ? gl.INVERT : gl.REPLACE) }
        else if (c.t === 'cover') { gl.colorMask(true, true, true, true); gl.stencilMask(SCRATCH); gl.stencilFunc(gl.EQUAL, c.ref, c.mask); gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO) }
        else {
          gl.colorMask(true, true, true, true); gl.stencilMask(0); gl.stencilFunc(gl.EQUAL, c.ref, c.mask); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
          gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT)
        }
        gl.drawArrays(gl.TRIANGLES, c.at, c.n)
        if (c.t === 'solid') gl.disable(gl.DEPTH_TEST)
      }
    },
    verts: () => n,
  }
  return api
}

/** One bar: four long faces and two ends, each in ink with its paint laid inside. Only what faces you. `tone(normal)` gives the paint, or null for bare iron. */
export function paintBar(paint, { cam, G, P, lie0, lie1, bar, from, to, root, tone, ink, line }) {
  const { sx, sy, v } = cam, [e1, e2, e3] = G, w = bar.w, L = bar.len, st = bar.st
  const dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const px = [dt(e1, sx), dt(e2, sx), dt(e3, sx)], py = [dt(e1, sy), dt(e2, sy), dt(e3, sy)], pz = [dt(e1, v), dt(e2, v), dt(e3, v)]
  const ox = root[0] + dt(P, sx), oy = root[1] + dt(P, sy), oz = dt(P, v) + lie0, slope = (lie1 - lie0) / L
  const at = (u, a, b, up = 0) => [ox + px[0] * u + px[1] * a + px[2] * b, oy + py[0] * u + py[1] * a + py[2] * b, oz + (pz[0] + slope) * u + pz[1] * a + pz[2] * b + up]
  // the four edges, in order round the bar; face f lies between edge f and edge f + 1
  const S = [[-1, -1], [1, -1], [1, 1], [-1, 1]], U = j => from + (to - from) * j / (st - 1)
  const edge = (f, j) => { const s = S[f % 4], q = bar.wob[f % 4][j]; return [U(j), s[0] * w + q[0], s[1] * w + q[1]] }
  const face = [[0, -1], [1, 0], [0, 1], [-1, 0]]
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  for (let f = 0; f < 4; f++) {
    const [a, b] = face[f], depth = a * pz[1] + b * pz[2]
    if (depth < .004) continue
    const c = 2 * w * depth < line * 1.9 ? null : tone([a * e2[0] + b * e3[0], a * e2[1] + b * e3[1], a * e2[2] + b * e3[2]])
    let p = null, q = null, p1 = null, q1 = null
    for (let j = 0; j < st; j++) {
      const m = edge(f, j), o = edge(f + 1, j), r = at(...m), s = at(...o)
      if (j) paint.quad(p, q, s, r, ink)
      p = r; q = s
      if (!c) continue
      // the line is as thick on the screen on a narrow face as on a broad one, up to a point
      const k = Math.min(.36, line / (2 * w * Math.max(.2, depth))), g = bar.ink[f], i0 = k * g[j * 2], i1 = k * g[j * 2 + 1]
      let mm = lerp(m, o, i0), oo = lerp(m, o, 1 - i1)
      const pull = j === 0 ? line * g[st * 2] / Math.max(.3, Math.hypot(px[0], py[0])) : j === st - 1 ? -line * g[st * 2 + 1] / Math.max(.3, Math.hypot(px[0], py[0])) : 0
      const r1 = at(mm[0] + pull, mm[1], mm[2], .9), s1 = at(oo[0] + pull, oo[1], oo[2], .9)
      if (j) paint.quad(p1, q1, s1, r1, c)
      p1 = r1; q1 = s1
    }
  }
  for (const [j, d] of [[0, -1], [st - 1, 1]]) {
    if (d * pz[0] < .004) continue
    const c = tone(e1.map(q => q * d)), g = bar.ink[4 + (d > 0 ? 1 : 0)], E = [0, 1, 2, 3].map(f => edge(f, j)), mid = [E[0][0], 0, 0]
    paint.quad(...E.map(e => at(...e)), ink)
    if (c) paint.quad(...E.map((e, i) => { const t = Math.min(.34, line / (w * Math.max(.3, d * pz[0])) * .75 * g[i]); const z = lerp(e, mid, t); return at(z[0], z[1], z[2], .9) }), c)
  }
}
