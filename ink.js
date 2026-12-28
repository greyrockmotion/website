/* Greyrock Motion, website v11: the big headings behave like liquid.
   Move the pointer across a heading: the letters bend with it and turn from stone to water, then settle back.

   How it works: a small fluid runs in plain JavaScript on a coarse grid (a few thousand cells). One WebGL 2 picture
   lies exactly over the heading and draws the same letters through that fluid. When nothing moves, nothing runs.
   Without WebGL 2, or when the visitor asked for less motion, the normal heading simply stays.
   Any heading with the attribute data-ink takes part. A heading may mix typefaces and sizes (v10): every letter is
   drawn in the face and size its own line has on the page. */
(function () {
  'use strict';
  var api = window.GREYROCK_INK = { mode: 'off', frames: 0 };
  var Q = new URLSearchParams(location.search), TEST = Q.has('still');
  var heads = Array.prototype.slice.call(document.querySelectorAll('[data-ink]'));
  if (!heads.length || Q.has('noink')) { return; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && !TEST) { api.reason = 'less motion'; return; }

  var CFG = api.cfg = {
    cell: 0.056,        // grid cell, in letter heights
    radius: 0.34,       // size of the pointer's push, in letter heights
    push: 0.80,         // how much of the pointer's speed the liquid takes
    top: 11,            // the fastest push that counts, in letter heights a second
    melt: 12.0,         // how quickly stone turns to water under a fast pointer
    carry: 0.30,        // how much of the flow moves the letters themselves
    reach: 0.24,        // and never further than this, in letter heights
    drag: 2.5,          // the flow calms down (per second)
    spring: 3.4,        // the letters come back (per second)
    cool: 1.15, set: 0.14   // the water turns back to stone: a share of it, and a fixed amount, per second
  };

  // ------------------------------------------------------------------ the fluid
  function Flow(nx, ny) {
    var n = nx * ny, i, j;
    this.nx = nx; this.ny = ny;
    this.f = []; this.g = [];
    for (i = 0; i < 5; i++) { this.f.push(new Float32Array(n)); this.g.push(new Float32Array(n)); }   // speed x, y; carry x, y; water
    this.p = new Float32Array(n); this.d = new Float32Array(n); this.edge = new Float32Array(n);
    this.out = new Float32Array(n * 4);
    this.alive = false;
    for (j = 0; j < ny; j++) { for (i = 0; i < nx; i++) {            // nothing may reach the picture's border
      var e = Math.min(i, j, nx - 1 - i, ny - 1 - j) / 4;
      e = Math.min(1, Math.max(0, e)); this.edge[j * nx + i] = e * e * (3 - 2 * e);
    } }
  }
  // the pointer went from (x0, y0) to (x1, y1), in cells, at (vx, vy) cells a second
  Flow.prototype.push = function (x0, y0, x1, y1, vx, vy, r, gain, melt) {
    var nx = this.nx, ny = this.ny, u = this.f[0], v = this.f[1], h = this.f[4];
    var ex = x1 - x0, ey = y1 - y0, l2 = ex * ex + ey * ey, ir = 1 / (r * r), m = r * 2.4;
    var i0 = Math.max(1, Math.floor(Math.min(x0, x1) - m)), i1 = Math.min(nx - 2, Math.ceil(Math.max(x0, x1) + m));
    var j0 = Math.max(1, Math.floor(Math.min(y0, y1) - m)), j1 = Math.min(ny - 2, Math.ceil(Math.max(y0, y1) + m));
    for (var j = j0; j <= j1; j++) { for (var i = i0; i <= i1; i++) {
      var ax = i + 0.5 - x0, ay = j + 0.5 - y0;
      var t = l2 > 1e-9 ? Math.min(1, Math.max(0, (ax * ex + ay * ey) / l2)) : 0;
      ax -= t * ex; ay -= t * ey;
      var w = Math.exp(-(ax * ax + ay * ay) * ir);
      if (w < 0.004) { continue; }
      var k = j * nx + i;
      u[k] += (vx - u[k]) * w * gain; v[k] += (vy - v[k]) * w * gain;
      h[k] = Math.min(1.15, h[k] + w * melt);
    } }
    this.alive = true;
  };
  Flow.prototype.step = function (dt, em) {                       // em: a letter height, in cells
    var nx = this.nx, ny = this.ny, f = this.f, g = this.g, u = f[0], v = f[1], p = this.p, d = this.d, edge = this.edge;
    var i, j, k, q, n = nx * ny;
    // water does not pile up: work out the pressure (a few rounds are enough for the eye) and take it off
    for (j = 1; j < ny - 1; j++) { for (i = 1, k = j * nx + 1; i < nx - 1; i++, k++) {
      d[k] = -0.5 * (u[k + 1] - u[k - 1] + v[k + nx] - v[k - nx]); p[k] *= 0.7;
    } }
    for (q = 0; q < 9; q++) { for (j = 1; j < ny - 1; j++) { for (i = 1, k = j * nx + 1; i < nx - 1; i++, k++) {
      p[k] += ((d[k] + p[k - 1] + p[k + 1] + p[k - nx] + p[k + nx]) * 0.25 - p[k]) * 1.5;
    } } }
    for (j = 1; j < ny - 1; j++) { for (i = 1, k = j * nx + 1; i < nx - 1; i++, k++) {
      u[k] -= 0.5 * (p[k + 1] - p[k - 1]); v[k] -= 0.5 * (p[k + nx] - p[k - nx]);
    } }
    // everything is carried along by the flow: its own speed, the letters' displacement, the water
    var kd = Math.exp(-dt * CFG.drag), ks = Math.exp(-dt * CFG.spring), kc = Math.exp(-dt * CFG.cool), sink = dt * CFG.set;
    var lim = CFG.reach * em, mx = nx - 1.001, my = ny - 1.001, live = 0, c = dt * CFG.carry;
    var f2 = f[2], f3 = f[3], f4 = f[4], g0 = g[0], g1 = g[1], g2 = g[2], g3 = g[3], g4 = g[4];
    for (j = 1; j < ny - 1; j++) { for (i = 1, k = j * nx + 1; i < nx - 1; i++, k++) {
      var uk = u[k], vk = v[k];
      var x = i - dt * uk, y = j - dt * vk;
      x = x < 0 ? 0 : x > mx ? mx : x; y = y < 0 ? 0 : y > my ? my : y;
      var xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, a = yi * nx + xi, b = a + nx;
      var w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy, e = edge[k];
      g0[k] = (w00 * u[a] + w10 * u[a + 1] + w01 * u[b] + w11 * u[b + 1]) * kd * e;
      g1[k] = (w00 * v[a] + w10 * v[a + 1] + w01 * v[b] + w11 * v[b + 1]) * kd * e;
      var cx = ((w00 * f2[a] + w10 * f2[a + 1] + w01 * f2[b] + w11 * f2[b + 1]) + uk * c) * ks * e;
      var cy = ((w00 * f3[a] + w10 * f3[a + 1] + w01 * f3[b] + w11 * f3[b + 1]) + vk * c) * ks * e;
      var cl = Math.sqrt(cx * cx + cy * cy);
      if (cl > 1e-6) { var s = lim * (1 - Math.exp(-cl / lim)) / cl; cx *= s; cy *= s; }
      g2[k] = cx; g3[k] = cy;
      var h = (w00 * f4[a] + w10 * f4[a + 1] + w01 * f4[b] + w11 * f4[b + 1]) * kc * e - sink;
      g4[k] = h > 0 ? h : 0;
      if (h > live) { live = h; } if (cl * 0.2 > live) { live = cl * 0.2; }
    } }
    this.f = g; this.g = f;
    this.alive = live > 0.006;
  };
  Flow.prototype.pack = function (cell, part) {                   // for the graphics card: carry in css pixels, and water; between the last step and this one
    var o = this.out, n = this.nx * this.ny, a2 = this.g[2], a3 = this.g[3], a4 = this.g[4], b2 = this.f[2], b3 = this.f[3], b4 = this.f[4];
    var b = part * cell, a = cell - b, old = 1 - part;
    for (var k = 0, q = 0; k < n; k++, q += 4) {
      o[q] = a2[k] * a + b2[k] * b; o[q + 1] = a3[k] * a + b3[k] * b; o[q + 2] = a4[k] * old + b4[k] * part;
    }
    return o;
  };
  Flow.prototype.clear = function () {
    for (var i = 0; i < 5; i++) { this.f[i].fill(0); this.g[i].fill(0); }
    this.p.fill(0); this.out.fill(0); this.alive = false;
  };
  api.Flow = Flow;

  // ------------------------------------------------------------------ the picture
  var VS = '#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }';
  var FS = [
    '#version 300 es',
    'precision highp float;',
    'uniform sampler2D u_text;',      // the letters, in the screen's own pixels
    'uniform sampler2D u_bevel;',     // the same letters, soft: how deep inside a stroke a point lies
    'uniform sampler2D u_flow;',      // carry x, y (css pixels), and water
    'uniform vec2 u_res; uniform vec2 u_grid; uniform float u_dpr; uniform float u_em; uniform float u_time; uniform vec3 u_base; uniform float u_dark;',
    'uniform sampler2D u_place; uniform float u_placeOn; uniform float u_soft; uniform vec2 u_org; uniform vec2 u_view; uniform vec2 u_deep;',
    'out vec4 o;',
    'float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
    'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);',
    '  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }',
    // the grid is coarse: read it with a smooth curve, so the letters bend without corners
    'vec4 smoothRead(sampler2D t, vec2 size, vec2 uv){',
    '  vec2 p = uv * size - .5; vec2 i = floor(p), f = p - i, f2 = f * f, f3 = f2 * f;',
    '  vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3;',
    '  vec2 s0 = w0 + w1, s1 = w2 + w3, a = i - .5 + w1 / s0, b = i + 1.5 + w3 / s1; a /= size; b /= size;',
    '  return s0.y * (s0.x * texture(t, a) + s1.x * texture(t, vec2(b.x, a.y))) + s1.y * (s0.x * texture(t, vec2(a.x, b.y)) + s1.x * texture(t, b));',
    '}',
    'vec4 flow(vec2 uv){ return smoothRead(u_flow, u_grid, uv); }',
    'float deep(vec2 uv){ return smoothRead(u_bevel, u_deep, uv).r; }',
    'void main(){',
    '  vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);',
    '  vec4 k = flow(px / u_res);',
    '  float h = clamp(k.z, 0., 1.);',
    '  vec2 D = k.xy * u_dpr;',
    '  if (h < .004 && dot(D, D) < .0025) { float c = texelFetch(u_text, ivec2(px), 0).r; o = vec4(u_base * c, c); return; }',
    '  vec2 q = px - D;',
    '  float split = .045 * smoothstep(0., .5, h);',                                  // light bends by colour: a thin fringe at the edges
    '  vec3 cov = vec3(texture(u_text, (px - D * (1. + split)) / u_res).r, texture(u_text, q / u_res).r, texture(u_text, (px - D * (1. - split)) / u_res).r);',
    '  float a = max(cov.r, max(cov.g, cov.b));',
    '  if (a < .002) { o = vec4(0.); return; }',
    // the shape of the liquid: round inside the strokes, sloped where the water runs
    '  float e = max(1.5, u_em * .018); vec2 ex = vec2(e, 0.) / u_res, ey = vec2(0., e) / u_res, quv = q / u_res;',
    '  float H = deep(quv);',
    '  vec2 g = vec2(deep(quv + ex) - deep(quv - ex), deep(quv + ey) - deep(quv - ey));',
    '  vec2 s = vec2(u_em * .05) / u_res, puv = px / u_res;',
    '  vec2 gh = vec2(flow(puv + vec2(s.x, 0.)).z - flow(puv - vec2(s.x, 0.)).z, flow(puv + vec2(0., s.y)).z - flow(puv - vec2(0., s.y)).z);',
    '  vec3 N = normalize(vec3(-g * 2.1 - gh * 1.6, 1.));',
    '  vec2 m = q / u_em;',
    '  vec2 w = vec2(noise(m * vec2(1.3, 2.6) + vec2(u_time * .35, 3.)), noise(m * vec2(1.5, 3.1) + vec2(8., -u_time * .45))) - .5;',
    // the water mirrors the place behind the page: sunlit stone, dark openings, sky
    '  vec2 scr = (px / u_dpr + u_org) / u_view;',
    '  vec2 muv = vec2(.5 + (scr.x - .5) * .62, .40) + vec2(N.x * .085, N.y * .30 + N.x * .10) + w * vec2(.16, .50) + D / u_em * vec2(.25, .6);',
    '  vec3 env = u_placeOn > .5 ? textureLod(u_place, clamp(muv, .01, .99), u_soft).rgb : mix(vec3(.16, .20, .21), vec3(.93, .77, .58), smoothstep(.2, .75, .5 + w.x + N.y * .5));',
    '  float l = dot(env, vec3(.3, .59, .11));',
    '  env = mix(vec3(l), env, 1.45); env *= mix(.34, 1.34, smoothstep(.22, .58, l));',
    // and a thin film lies on it, lilac to rose, barely there
    '  float ph = h * .8 + H * .5 + w.x * 1.1 + w.y * .6;',
    '  env *= mix(vec3(.84, .95, 1.20), vec3(1.10, .96, .88), .5 + .5 * cos(6.28318 * ph));',
    '  float glint = pow(clamp(dot(N, normalize(vec3(-.42, -.60, .78))), 0., 1.), 38.);',
    '  float rim = 1. - smoothstep(.10, .46, H);',
    // dark letters on a pale page turn to pearl: light in the middle of a stroke, dark at its edge, so the letter keeps its shape
    '  if (u_dark > .5) { env = mix(env, vec3(.93, .91, .89), .38); env *= mix(1., .38, rim * rim); }',
    '  env += glint * vec3(1., .96, .88) * mix(.95, .90, u_dark) + rim * rim * vec3(.62, .60, .56) * (1. - u_dark);',
    '  float t = smoothstep(.03, .42, h);',
    '  vec3 col = mix(u_base, env, t);',
    '  o = vec4(col * cov, a);',
    '}'
  ].join('\n');

  var canvas = document.createElement('canvas');
  canvas.className = 'ink'; canvas.setAttribute('aria-hidden', 'true');
  var glWant = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST };
  if (!TEST && !Q.has('soft')) { glWant.failIfMajorPerformanceCaveat = true; }      // v13: a browser that would draw this on the processor keeps the plain heading
  var gl = canvas.getContext('webgl2', glWant);
  if (gl && glWant.failIfMajorPerformanceCaveat) {                                   // some browsers do not say so themselves: ask for the card's name
    var card = String(gl.getParameter(gl.RENDERER) || '');
    if (card.indexOf('(') < 0) { var cardInfo = gl.getExtension('WEBGL_debug_renderer_info'); if (cardInfo) { card = String(gl.getParameter(cardInfo.UNMASKED_RENDERER_WEBGL) || card); } }
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) { api.reason = 'software graphics'; return; }
  }
  if (!gl) { api.reason = 'no WebGL 2'; return; }

  var U = {}, T = {}, cur = null, flow = null, box = null, running = false, last = 0, until = 0, breath = null, dead = false, placeOn = 0, looked = 0;
  var prog = null;
  function compile() {                 // v13: the card compiles while the heading rises; the page does not wait for it
    if (prog) { return; }
    prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (q) { var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); gl.attachShader(prog, s); });
    gl.linkProgram(prog);
  }
  function init() {
    compile(); var p = prog;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { throw new Error(gl.getProgramInfoLog(p)); }
    gl.useProgram(p);
    ['u_text', 'u_bevel', 'u_flow', 'u_place', 'u_placeOn', 'u_soft', 'u_org', 'u_view', 'u_deep', 'u_res', 'u_grid', 'u_dpr', 'u_em', 'u_time', 'u_base', 'u_dark'].forEach(function (n) { U[n] = gl.getUniformLocation(p, n); });
    ['text', 'bevel', 'flow', 'place'].forEach(function (n, i) {
      T[n] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, T[n]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(U['u_' + n], i);
    });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    // the picture mirrored in the water: a small still of the sunlit stepwell (it is read very soft, so 480 pixels are plenty)
    var im = new Image();
    im.onload = function () {
      try {
        gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.uniform1f(U.u_soft, Math.max(0, Math.log(Math.max(im.naturalWidth, im.naturalHeight) / 60) / Math.LN2));      // read it about 60 pixels wide
        placeOn = 1; api.place = true;
      } catch (err) { placeOn = 0; }
    };
    im.src = 'assets/world/' + (window.innerWidth < window.innerHeight * 0.8 ? 'mirror-tall.jpg' : 'mirror-wide.jpg') + '?v=11';
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  }

  // every letter, where the browser itself put it (kerning, spacing and line breaks included)
  function letters(head) {
    var out = [], walk = document.createTreeWalker(head, NodeFilter.SHOW_TEXT), r = document.createRange(), t;
    while ((t = walk.nextNode())) {
      var s = t.nodeValue; if (!s.trim()) { continue; }
      var fs = getComputedStyle(t.parentElement), face = { style: fs.fontStyle, weight: fs.fontWeight, size: parseFloat(fs.fontSize), family: fs.fontFamily };
      var lift = 0, e = t.parentElement;
      while (e && e !== head) {
        var m = getComputedStyle(e).transform;
        if (m && m !== 'none') { lift += new DOMMatrixReadOnly(m).m42; }
        e = e.parentElement;
      }
      var bits = /[^\u0000-\u024F\u2000-\u206F]/.test(s) ? s.match(/\S+/g) : null, at = 0;      // Hindi and other joined scripts: word by word
      (bits || s.split('')).forEach(function (c) {
        var i = s.indexOf(c, at); at = i + c.length;
        if (!c.trim()) { return; }
        r.setStart(t, i); r.setEnd(t, i + c.length);
        var b = r.getBoundingClientRect(); out.push({ c: c, x: b.left, y: b.top - lift, n: t, seen: b.top, face: face });
      });
    }
    return out;
  }
  function soften(a, w, h, r) {                                  // three box blurs: close to a round one
    var b = new Float32Array(w * h), src = a, dst = b, n = 2 * r + 1, x, y, s;
    for (var pass = 0; pass < 3; pass++) {
      for (y = 0; y < h; y++) { s = 0; for (x = -r; x <= r; x++) { s += src[y * w + Math.min(w - 1, Math.max(0, x))]; }
        for (x = 0; x < w; x++) { dst[y * w + x] = s / n; s += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)]; } }
      for (x = 0; x < w; x++) { s = 0; for (y = -r; y <= r; y++) { s += dst[Math.min(h - 1, Math.max(0, y)) * w + x]; }
        for (y = 0; y < h; y++) { src[y * w + x] = s / n; s += dst[Math.min(h - 1, y + r + 1) * w + x] - dst[Math.max(0, y - r) * w + x]; } }
    }
    return src;
  }
  function rise(first, a, dpr) {                           // from the top of a letter's box down to the line it stands on, as this browser lays it
    var pin = document.createElement('span');
    pin.style.cssText = 'display:inline-block;width:0;height:0'; first.n.parentNode.insertBefore(pin, first.n);
    var seen = pin.getBoundingClientRect().bottom - first.seen; pin.parentNode.removeChild(pin);
    var best = [Math.round(a), Math.round(a * dpr) / dpr].sort(function (p, q) { return Math.abs(p - seen) - Math.abs(q - seen); })[0];
    return Math.abs(best - seen) < 0.7 ? best : seen;            // browsers round it to whole points or whole screen dots; take the one it really used
  }
  function lay(head) {                                           // draw the heading's letters once, and lie down exactly over it
    var cs = getComputedStyle(head), em = parseFloat(cs.fontSize), r = head.getBoundingClientRect();
    var dpr = Math.min(3, window.devicePixelRatio || 1), M = em * 0.6;
    while ((r.width + 2 * M) * (r.height + 2 * M) * dpr * dpr > 5.5e6) { dpr *= 0.85; }
    var sx = window.scrollX, sy = window.scrollY;
    var left = Math.floor((r.left + sx - M) * dpr) / dpr, top = Math.floor((r.top + sy - M) * dpr) / dpr;      // page position, on whole pixels
    var W = Math.ceil((r.right + sx + M - left) * dpr), H = Math.ceil((r.bottom + sy + M - top) * dpr);
    var c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
    var g = c2.getContext('2d', { willReadFrequently: true });      // drawn by the processor: the same crisp letters the page itself has
    // drawn in the heading's own colour: browsers shape the soft edge of a letter by how dark or light its colour is,
    // and the picture must match the page's letters exactly. Only the cover (alpha) is used.
    g.fillStyle = cs.color; g.textBaseline = 'alphabetic';
    var all = letters(head), node = null, asc = 0;
    all.forEach(function (l) {
      if (l.n !== node) {                                          // a new run of text: its own face, size and line
        node = l.n; g.font = l.face.style + ' ' + l.face.weight + ' ' + (l.face.size * dpr) + 'px ' + l.face.family;
        asc = rise(l, g.measureText('Hg').fontBoundingBoxAscent / dpr, dpr);
      }
      g.fillText(l.c, (l.x + sx - left) * dpr, Math.round((l.y + sy - top + asc) * dpr));
    });
    var bw = Math.max(2, Math.round(W / 3)), bh = Math.max(2, Math.round(H / 3)), c3 = document.createElement('canvas'); c3.width = bw; c3.height = bh;
    var g3 = c3.getContext('2d', { willReadFrequently: true }); g3.imageSmoothingQuality = 'high'; g3.drawImage(c2, 0, 0, bw, bh);
    var d = g3.getImageData(0, 0, bw, bh).data, al = new Float32Array(bw * bh), i;
    for (i = 0; i < al.length; i++) { al[i] = d[i * 4 + 3]; }
    al = soften(al, bw, bh, Math.max(1, Math.round(em * dpr * 0.036 / 3)));
    for (i = 0; i < al.length; i++) { al[i] /= 255; }
    canvas.width = W; canvas.height = H; canvas.style.width = W / dpr + 'px'; canvas.style.height = H / dpr + 'px';
    canvas.style.left = (left - r.left - sx) + 'px'; canvas.style.top = (top - r.top - sy) + 'px';
    var cell = Math.max(4, em * CFG.cell), nx = Math.max(12, Math.round(W / dpr / cell)), ny = Math.max(10, Math.round(H / dpr / cell));
    flow = new Flow(nx, ny);
    box = { left: left, top: top, w: W / dpr, h: H / dpr, W: W, H: H, dpr: dpr, em: em, cx: W / dpr / nx, cy: H / dpr / ny, nx: nx, ny: ny };
    gl.viewport(0, 0, W, H);
    var px = g.getImageData(0, 0, W, H).data, cover = new Uint8Array(W * H), j;
    for (i = 0, j = 3; i < cover.length; i++, j += 4) { cover[i] = px[j]; }
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, H, 0, gl.RED, gl.UNSIGNED_BYTE, cover);
    gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, bw, bh, 0, gl.RED, gl.FLOAT, al); gl.uniform2f(U.u_deep, bw, bh);
    gl.uniform2f(U.u_res, W, H); gl.uniform2f(U.u_grid, nx, ny); gl.uniform1f(U.u_dpr, dpr); gl.uniform1f(U.u_em, em * dpr);
    if (canvas.parentNode !== head) { head.appendChild(canvas); }
  }
  function ink(head) { var m = getComputedStyle(head).color.match(/[\d.]+/g) || [255, 255, 255]; return [m[0] / 255, m[1] / 255, m[2] / 255]; }
  function draw(t) {
    var b = ink(cur);
    gl.uniform3f(U.u_base, b[0], b[1], b[2]); gl.uniform1f(U.u_dark, b[0] + b[1] + b[2] < 1.2 ? 1 : 0); gl.uniform1f(U.u_time, t);
    gl.uniform1f(U.u_placeOn, placeOn); gl.uniform2f(U.u_view, window.innerWidth, window.innerHeight);
    gl.uniform2f(U.u_org, box.left - window.scrollX, box.top - window.scrollY);
    gl.activeTexture(gl.TEXTURE2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, box.nx, box.ny, 0, gl.RGBA, gl.FLOAT, flow.pack(box.cx, part));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    api.frames++;
  }

  // ------------------------------------------------------------------ the pointer
  var P = { x: 0, y: 0, lx: 0, ly: 0, t: 0, on: false };         // page position now, and at the last step
  function push(x0, y0, x1, y1, dt, force) {                     // page pixels
    var vx = (x1 - x0) / dt, vy = (y1 - y0) / dt, sp = Math.sqrt(vx * vx + vy * vy), em = box.em;
    if (sp < 4) { return; }
    var k = Math.min(1, CFG.top * em / sp); vx *= k; vy *= k; sp *= k;
    var how = Math.min(1, sp / (em * 5.5)); how *= how * (3 - 2 * how);
    flow.push((x0 - box.left) / box.cx, (y0 - box.top) / box.cy, (x1 - box.left) / box.cx, (y1 - box.top) / box.cy,
      vx / box.cx * CFG.push * force, vy / box.cy * CFG.push * force, CFG.radius * em / box.cx, Math.min(1, dt * 26), dt * CFG.melt * how * force);
  }
  // The water always moves in steps of 1/60 s, and the picture is mixed between the last two steps. So it looks
  // the same on a 60, a 120 and a 144 Hz screen (with one step per picture, a 144 Hz screen showed a tenth less water).
  var STEP = 1 / 60, owed = 0, part = 1;
  function step(dt) {
    owed += dt;
    var n = Math.floor(owed / STEP + 1e-6), i, dx = P.x - P.lx, dy = P.y - P.ly;
    for (i = 0; i < n; i++) {
      flow.step(STEP, box.em / box.cx);
      if (P.on && (dx || dy)) { push(P.lx + dx * i / n, P.ly + dy * i / n, P.lx + dx * (i + 1) / n, P.ly + dy * (i + 1) / n, STEP, 1); }
      if (breath) {
        var a = place(breath.t), b = place(breath.t += STEP);
        push(a[0], a[1], b[0], b[1], STEP, 0.8);
        if (breath.t > breath.len) { breath = null; }
      }
    }
    if (n) { P.lx = P.x; P.ly = P.y; owed = Math.max(0, owed - n * STEP); }
    part = Math.min(1, owed / STEP);
  }
  // one breath of wind across the heading, by itself: when the page opens, and when the last heading comes into view
  function place(t) {
    var k = Math.min(1, t / breath.len), e = k * k * (3 - 2 * k), m = box.em * 0.6;
    return [box.left + m * 0.4 + (box.w - m * 0.8) * e, box.top + box.h * (0.60 - 0.17 * Math.sin(e * 5.2 + 0.5))];
  }
  function blow() { if (cur) { breath = { t: 0, len: Math.max(0.75, box.w / box.em * 0.13) }; wake(); } }
  function tick(now) {
    if (!running || dead) { return; }
    var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    if (now - P.t > 120) { P.on = false; }
    step(dt); draw(now / 1000);
    if (flow.alive || breath || now < until) { requestAnimationFrame(tick); return; }
    running = false; flow.clear(); draw(now / 1000);
  }
  function wake(ms) {
    if (ms) { until = Math.max(until, performance.now() + ms); }
    if (running || !cur || dead || TEST) { return; }
    running = true; owed = 0; last = performance.now() - 17; requestAnimationFrame(tick);
  }
  function near(x, y) { var m = box.em * 0.3; return x > box.left - m && x < box.left + box.w + m && y > box.top - m && y < box.top + box.h + m; }
  function away() { return cur.id === 'hero-title' && document.documentElement.classList.contains('is-model'); }      // the 3D model view hides the top words
  window.addEventListener('pointermove', function (e) {
    if (!cur || dead || away() || flying()) { return; }
    var x = e.pageX, y = e.pageY, now = performance.now();
    if (!near(x, y) && now - looked > 60) {                       // on another heading? then that one answers
      looked = now;
      for (var i = 0; i < heads.length; i++) {
        if (heads[i] === cur) { continue; }
        var r = heads[i].getBoundingClientRect(), m = 24;
        if (e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + m) { show(heads[i]); break; }
      }
    }
    if (!P.on) { P.lx = x; P.ly = y; }
    P.x = x; P.y = y; P.t = now;
    if (near(x, y)) { if (!P.on) { P.on = true; } wake(); } else { P.on = false; }
  }, { passive: true });
  window.addEventListener('pointercancel', function () { P.on = false; }, { passive: true });

  // ------------------------------------------------------------------ which heading
  function attach(head) {
    if (dead) { return; }
    var t0 = performance.now();
    if (cur && cur !== head) { cur.classList.remove('is-ink'); }
    lay(head); api.layMs = Math.round((performance.now() - t0) * 10) / 10; cur = head; P.on = false; breath = null;
    draw(0); head.classList.add('is-ink'); api.mode = 'live';
    wake(1);
  }
  function stop(why) {
    dead = true; running = false; api.mode = 'off'; api.reason = why;
    heads.forEach(function (h) { h.classList.remove('is-ink'); }); if (canvas.parentNode) { canvas.parentNode.removeChild(canvas); }
  }
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); stop('context lost'); });

  var blown = [], ready = false, later = null;
  function flying() { return document.body.classList.contains('is-flying'); }      // between two places the words are being carried: wait until they lie still
  document.addEventListener('greyrock:landed', function () { var h = later; later = null; if (h) { show(h); } });
  function show(head) {
    if (flying()) { later = head; return; }
    if (!ready || dead || cur === head) { return; }
    try { attach(head); } catch (err) { stop(String(err && err.message || err)); if (window.console) { console.error('ink:', err); } return; }
    if (blown.indexOf(head) < 0) { blown.push(head); setTimeout(function () { if (cur === head) { blow(); } }, 260); }
  }
  function start() {
    if (ready) { return; }
    var par = gl.getExtension('KHR_parallel_shader_compile');
    if (par && prog && !TEST && !gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR)) { setTimeout(start, 50); return; }      // v13: not compiled yet: look again in a moment
    try { init(); } catch (err) { stop(String(err && err.message || err)); if (window.console) { console.error('ink:', err); } return; }
    ready = true;
    if (TEST) { return; }
    var io = new IntersectionObserver(function (list) { list.forEach(function (en) { if (en.isIntersecting) { show(en.target); } }); }, { threshold: 0.15 });
    heads.forEach(function (h) { io.observe(h); });
  }
  // the heading first rises into place by itself (home.css); the liquid takes over when it has arrived
  function whenOpened() {
    var f = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    try { compile(); } catch (err) {}
    f.then(function () { setTimeout(start, TEST ? 0 : 1420); });
  }
  // v13: the page may have opened before this file was there
  if (window.GREYROCK_OPEN && window.GREYROCK_OPEN.words) { whenOpened(); } else { document.addEventListener('greyrock:opened', whenOpened, { once: true }); }
  document.addEventListener('greyrock:model', function () { wake(900); });      // the words change colour with the picture
  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { if (cur && !dead && !flying()) { var h = cur; try { attach(h); } catch (err) { stop('resize'); } } }, 180);
  }, { passive: true });

  // test hooks: attach a heading, move a pretend pointer along points at 60 steps a second, draw
  api.attach = function (i) { attach(heads[i]); };
  api.box = function () { return box; };
  api.stroke = function (pts, o) {                               // pts: [x, y] in page pixels, one per 1/60 s
    P.on = true; P.lx = P.x = pts[0][0]; P.ly = P.y = pts[0][1];
    for (var i = 1; i < pts.length; i++) { P.x = pts[i][0]; P.y = pts[i][1]; step(1 / 60); }
    P.on = false;
    for (i = 0; i < ((o || {}).after || 0); i++) { step(1 / 60); }
    part = 1; draw((o || {}).t || 1);
  };
  api.step = function (n, t) { for (var i = 0; i < n; i++) { step(1 / 60); } part = 1; draw(t || 1); };
  api.play = function (pts, hz, sec) {                           // the same way of the pointer, seen on a screen of hz pictures a second
    var at = function (t) { var q = Math.min(pts.length - 1, t * 60), i = Math.min(pts.length - 2, Math.floor(q)), f = q - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; };
    flow.clear(); owed = 0; P.on = true; P.lx = P.x = pts[0][0]; P.ly = P.y = pts[0][1];
    for (var k = 1; k <= Math.round(sec * hz); k++) { var a = at(k / hz); P.x = a[0]; P.y = a[1]; if (k / hz > pts.length / 60) { P.on = false; } step(1 / hz); }
    P.on = false; draw(1);
  };
  api.wind = function () { breath = { t: 0, len: Math.max(0.75, box.w / box.em * 0.13) }; };
  api.flow = function () { return flow; };
  api.clear = function () { flow.clear(); part = 1; draw(0); };
})();
