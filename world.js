/* Greyrock Motion, website v11: the stepwell at the top of the page and the contact hall behind it, drawn live.
   WebGL 2, no library. The light is baked in Blender (Cycles) into one light map for each place; this file draws the
   stone, the water and its reflection, the dust in the sun, the morning mist at the top of the page (v10),
   and the 3D model underneath ("hold").
   v11: a click on Contact flies the eye out of the well, backwards through a carved arch, into the hall
   (GREYROCK_WORLD.fly); the page's words are carried along in the same space (GREYROCK_WORLD.carry).
   Falls back to a still picture when the browser cannot do it, or the visitor asked for less motion.
   v13: the start. The page shows the still picture first (home.js). Phones and slow lines then load a small set of
   pictures (light at 1024, stone at 512), the card compiles its programs beside the downloads, the live picture
   fades in over the still and is sharpened afterwards. A browser that would draw on the processor, or that draws
   too slowly, keeps the still picture. */
(function () {
  'use strict';
  var root = document.documentElement;
  var canvas = document.getElementById('world');
  var api = window.GREYROCK_WORLD = { mode: 'none', frames: 0, progress: 0 };
  function fire(name, detail) { document.dispatchEvent(new CustomEvent(name, { detail: detail })); }
  function still(reason) {
    if (api.mode === 'still') { return; }
    api.mode = 'still'; api.reason = reason;
    root.classList.remove('world-live', 'hall-live'); root.classList.add('world-still');
    fire('greyrock:hero-ready'); fire('greyrock:world-still', reason);
  }
  if (!canvas) { return; }
  var Q = new URLSearchParams(location.search);
  var STILL = Q.has('still');                       // test mode: no loop, frames are drawn on request
  if (Q.has('noworld')) { still('asked'); return; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && !STILL) { still('reduced motion'); return; }
  var conn = navigator.connection || {};
  if (conn.saveData) { still('data saver'); return; }
  if (navigator.deviceMemory && navigator.deviceMemory < 2) { still('little memory'); return; }
  // v13: a browser that would draw this on the processor shows the still instead. Tests may allow it (?soft).
  var SOFT = Q.has('soft') || STILL;
  var glWant = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: STILL };
  if (!SOFT) { glWant.failIfMajorPerformanceCaveat = true; }
  var gl = canvas.getContext('webgl2', glWant);
  if (!gl) { still('no WebGL 2, or only a slow one'); return; }
  var card = String(gl.getParameter(gl.RENDERER) || '');
  if (card.indexOf('(') < 0) { var cardInfo = gl.getExtension('WEBGL_debug_renderer_info'); if (cardInfo) { card = String(gl.getParameter(cardInfo.UNMASKED_RENDERER_WEBGL) || card); } }
  api.card = card;
  if (!SOFT && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) { still('software graphics'); return; }
  var WATCH = !SOFT || Q.has('watch');             // give up when the picture stays too slow (tests on software graphics switch this off)

  var LITE = Q.has('lite') || (!Q.has('full') && (matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700));
  // v13: a slow line, where the browser tells (Chrome does: "2g" or "3g" means slow answers or under about 0.7 Mbit/s).
  // Phones and slow lines start with the small pictures.
  var SLOW = Q.has('slow') || (!Q.has('fast') && /2g|3g/.test(conn.effectiveType || ''));
  var SMALL = Q.has('small') || (!Q.has('big') && !STILL && (LITE || SLOW));
  api.lite = LITE; api.slowLine = SLOW; api.small = SMALL;
  var BASE = 'assets/world/', VER = '?v=11', VER13 = '?v=13';
  var A0 = 18.0, HALF = 10.5;
  var CFG = {
    sunAz: 134, sunEl: 25,
    expo: 1.5, lightScale: 2.295, skyScale: 3.0, sat: 0.46, tint: [1.0, 0.985, 0.955],
    haze: 0.0026, shaft: 2.4,
    sunCol: [1.0, 0.84, 0.64], ambCol: [0.20, 0.25, 0.33],
    // first light: at the top of the page mist stands in the well, so the dark words in the middle can be read.
    // It clears while the page scrolls down to the water. mist 0 = no mist at all; mistEnd = cleared after this share of the first screen.
    mist: 1, mistHaze: 0.024, mistShaft: 0.75, mistAmb: [0.76, 0.765, 0.75], mistEnd: 0.34,
    deep: [0.010, 0.019, 0.018], bloom: 0.42,
    fake: 0,
    // the contact hall: its own light map, its air (density, how strongly the sun's beams show, the light in the shade), the light the water throws up
    hall: { lightScale: 2.6, gain: 1.66, haze: 0.007, shaft: 3.4, amb: [0.62, 0.615, 0.59], sway: 0.55, sparkle: 0.13, bloom: 0.55,
      far: { haze: 0.0090, shaft: 2.7, amb: [0.80, 0.785, 0.75] } },             // the well as it is seen from here
    flySeconds: 2.35
  };
  api.cfg = CFG; api.testing = STILL;
  if (Q.has('nomist')) { CFG.mist = 0; }

  // ------------------------------------------------------------------ shaders
  var COMMON = [
    '#version 300 es',
    'precision highp float;',
    'precision highp int;',
    'uniform vec3 u_eye;',
    'uniform vec3 u_sun;',
    'uniform float u_time;',
    'uniform float u_water;',
    'uniform float u_expo;',
    'uniform float u_haze;',
    'uniform float u_shaft;',
    'uniform vec3 u_sunCol;',
    'uniform vec3 u_ambCol;',
    'uniform vec2 u_hallAir; uniform vec3 u_hallAmb;',
    'const float A0 = 18.0;',
    'const float GATE = -12.72;',                       // north of this line: the well. South of it: the contact hall
    'float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
    'float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);',
    '  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }',
    'float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a*vnoise(p); p = p*2.03 + 17.1; a *= .5; } return s; }',
    // AgX, after Benjamin Wrensch's small fit (the look Blender uses), then a little contrast
    'vec3 agxCurve(vec3 x){ vec3 x2 = x*x; vec3 x4 = x2*x2;',
    '  return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }',
    'vec3 tonemap(vec3 c){',
    '  c = max(c * u_expo, vec3(1e-6));',
    '  const mat3 M = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);',
    '  const mat3 Mi = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);',
    '  c = M * c;',
    '  c = clamp((log2(c) + 12.47393) / 16.5, 0., 1.);',
    '  c = agxCurve(c);',
    '  float l = dot(c, vec3(.2126, .7152, .0722));',
    '  c = pow(max(c, vec3(0.)), vec3(1.32));',
    '  c = l + 1.22 * (c - l);',
    '  c = Mi * c;',
    '  return clamp(c, 0., 1.);',
    '}',
    // is this point of air in the sun? The mouth of the well is the only opening.
    'float sunlit(vec3 p){',
    '  if (p.z >= 0.) return 1.;',
    '  float t = -p.z / u_sun.z; vec2 q = abs(p.xy + u_sun.xy * t);',
    '  return smoothstep(A0 + .5, A0 - .5, q.x) * smoothstep(A0 + .5, A0 - .5, q.y);',
    '}',
    // in the hall the sun comes through the four panels of the jali wall (x = 14.38); about half of a panel is open
    'float jaliSun(vec3 p, float s){',
    '  float t = (14.38 - p.x) / u_sun.x; vec2 q = p.yz + u_sun.yz * t;',
    '  float k = (q.x + 22.10) / 2.25; float f = fract(k) * 2.25;',
    '  float y = smoothstep(-s, s, f) * smoothstep(1.85 + s, 1.85 - s, f) + smoothstep(2.25 - s, 2.25 + s, f);',
    '  return .5 * y * step(-.1, k) * step(k, 4.05) * smoothstep(-9.8 - s, -9.8 + s, q.y) * smoothstep(-5.84 + s, -5.84 - s, q.y);',
    '}',
    // dust in the air between the eye and p: light scattered towards us (rgb) and what is left of p (a)
    'vec4 haze(vec3 P, float jit){',
    '  vec3 d = P - u_eye; float L = length(d); d /= L; L = min(L, 110.);',
    '  float dt = L / float(HAZE_STEPS); float T = 1.; vec3 sc = vec3(0.);',
    '  for (int i = 0; i < HAZE_STEPS; i++){',
    '    vec3 p = u_eye + d * ((float(i) + jit) * dt);',
    '    float dens; vec3 Lc;',
    '    if (p.y < GATE) { dens = u_hallAir.x; Lc = u_sunCol * (jaliSun(p, .16) * u_hallAir.y) + u_hallAmb; }',
    '    else { dens = u_haze * (p.z < 0. ? 1. : exp(-p.z * .12)); Lc = u_sunCol * (sunlit(p) * u_shaft) + u_ambCol; }',
    '    sc += T * Lc * dens * dt; T *= exp(-dens * dt * 1.25);',
    '  }',
    '  return vec4(sc, T);',
    '}',
    ''
  ].join('\n');

  var SKY_FN = [
    'uniform sampler2D u_sky;',
    'uniform float u_skyOn;',
    'uniform float u_skyScale;',
    'vec3 skyColor(vec3 d){',
    '  vec3 c;',
    '  float el = clamp(d.z, 0., 1.);',
    '  if (u_skyOn > .5) {',
    '    float az = atan(d.x, d.y);',
    '    vec3 t = texture(u_sky, vec2(az / 6.2831853 + .5, asin(el) / 1.5707963)).rgb;',
    '    c = t * t * u_skyScale;',
    '  } else {',
    '    c = mix(vec3(1.05, 1.0, .92), vec3(.34, .52, .86), pow(el, .45)) * 1.6;',
    '  }',
    '  float sd = max(dot(d, u_sun), 0.);',
    '  c += u_sunCol * (pow(sd, 9.) * .45 + pow(sd, 700.) * 40.);',
    // thin high cloud
    '  vec2 q = d.xy / (d.z + .22);',
    '  float cl = smoothstep(.50, .78, fbm(q * vec2(1.1, 2.6) + vec2(u_time * .004, 3.)));',
    '  c = mix(c, c * .6 + vec3(1.25, 1.12, .98) * (.8 + sd), cl * .42 * smoothstep(.02, .25, d.z));',
    '  return c;',
    '}',
    // what a ray from the eye meets when no stone is drawn there: sky through the mouth, else dark rock
    'vec3 backdrop(vec3 eye, vec3 d){',
    '  if (eye.y < GATE && d.x > 1e-3 && eye.y + d.y * (14.4 - eye.x) / d.x < -12.9) {',       // out through the jali: a bright court, then the sky
    '    return mix(vec3(4.7, 4.15, 3.4), vec3(3.5, 3.75, 4.2), smoothstep(-.05, .40, d.z));',
    '  }',
    '  bool open = eye.z >= 0.;',
    '  if (!open && d.z > 1e-4) { float t = -eye.z / d.z; vec2 q = abs(eye.xy + d.xy * t); open = q.x < A0 + .45 && q.y < A0 + .45; }',
    '  if (!open) return vec3(.012, .013, .014);',
    '  vec3 c = skyColor(normalize(vec3(d.xy, max(d.z, 0.002))));',
    '  return c;',
    '}',
    ''
  ].join('\n');

  var VS_FULL = [
    '#version 300 es',
    'layout(location=0) in vec2 a_p;',
    'out vec2 v_uv;',
    'void main(){ v_uv = a_p * .5 + .5; gl_Position = vec4(a_p, 0., 1.); }'
  ].join('\n');

  var VS_SKY = [
    '#version 300 es',
    'layout(location=0) in vec2 a_p;',
    'uniform vec3 u_fwd; uniform vec3 u_rightT; uniform vec3 u_upT;',
    'out vec3 v_dir;',
    'void main(){ v_dir = u_fwd + u_rightT * a_p.x + u_upT * a_p.y; gl_Position = vec4(a_p, 1., 1.); }'
  ].join('\n');

  var FS_SKY = COMMON + SKY_FN + [
    'in vec3 v_dir;',
    'layout(location=0) out vec4 o_col;',
    'layout(location=1) out vec4 o_clay;',
    'void main(){',
    '  vec3 d = normalize(v_dir);',
    '  vec3 c = backdrop(u_eye, d);',
    '  vec4 hz = haze(u_eye + d * 70., hash12(gl_FragCoord.xy + u_time));',
    '  c = c * hz.a + hz.rgb;',
    '  o_col = vec4(tonemap(c), 1.);',
    '  o_clay = vec4(vec3(.93, .925, .91) - .05 * (1. - clamp(d.z * 2., 0., 1.)), 1.);',
    '}'
  ].join('\n');

  var VS_STONE = [
    '#version 300 es',
    'layout(location=0) in vec3 a_pos;',
    'layout(location=1) in vec2 a_uv;',
    'layout(location=2) in vec2 a_meta;',
    'uniform mat4 u_vp;',
    'out vec3 v_pos; out vec2 v_uv; flat out vec2 v_meta;',
    'void main(){ v_pos = a_pos; v_uv = a_uv; v_meta = a_meta; gl_Position = u_vp * vec4(a_pos, 1.); }'
  ].join('\n');

  var FS_STONE = COMMON + [
    'in vec3 v_pos; in vec2 v_uv; flat in vec2 v_meta;',
    'layout(location=0) out vec4 o_col;',
    'layout(location=1) out vec4 o_clay;',
    'uniform sampler2D u_light; uniform sampler2D u_stoneA; uniform sampler2D u_stoneB;',
    'uniform float u_clip; uniform float u_fake; uniform float u_lightScale; uniform float u_sat; uniform vec3 u_tint; uniform vec3 u_deep;',
    'void main(){',
    '  if (u_clip > .5 && v_pos.z < u_water - .01) discard;',
    '  if (u_eye.y < GATE && v_pos.x > 14.3 && mix(u_eye.y, v_pos.y, (14.38 - u_eye.x) / (v_pos.x - u_eye.x)) < -12.9) discard;',
    '  int code = int(v_meta.x + .5); int axis = code / 2; float sgn = (code - axis * 2) == 1 ? 1. : -1.;',
    '  int mat = int(v_meta.y + .5);',
    '  vec3 N = vec3(0.); N[axis] = sgn;',
    '  vec3 E;',
    '  if (u_fake > .5) {',
    '    E = u_sunCol * 2.4 * max(dot(N, u_sun), 0.) * sunlit(v_pos + N * .05) + u_ambCol * (.55 + .25 * N.z);',
    '  } else {',
    '    vec3 t = texture(u_light, v_uv).rgb; E = t * t * u_lightScale;',
    '  }',
    '  float le = dot(E, vec3(.3, .59, .11));',
    '  E *= mix(vec3(.80, .93, 1.12), vec3(1.07, 1.0, .90), smoothstep(.12, 1.1, le));',
    '  vec2 st = axis == 0 ? v_pos.yz : (axis == 1 ? v_pos.xz : v_pos.xy);',
    '  vec3 blocks = texture(u_stoneA, st / 4.0).rgb;',
    '  vec3 rock = texture(u_stoneB, st / 2.4).rgb;',
    '  vec3 alb;',
    '  if (axis == 2) alb = rock;',
    '  else if (mat == 2) alb = blocks;',
    '  else if (mat == 4) alb = texture(u_stoneA, st / 2.5 + .37).rgb * vec3(1.05, 1.0, .97);',
    '  else alb = mix(rock, blocks, .4);',
    '  float m1 = vnoise(st * .31 + float(axis) * 7.3), m2 = vnoise(st * 1.9 + 3.1);',
    '  alb *= .84 + .24 * m1 + .09 * m2;',
    '  float lum = dot(alb, vec3(.3, .59, .11)); alb = mix(vec3(lum), alb, u_sat) * u_tint;',
    // weather: the wet band and old water marks above the water, rain streaks down the walls
    '  float h = v_pos.z - u_water;',
    '  float wob = (vnoise(vec2(st.x * 1.3, 11.)) - .5) * .5 + (vnoise(vec2(st.x * 7., 3.)) - .5) * .1;',
    '  float wet = smoothstep(.34 + wob * .5, .02, h);',
    '  float stain = smoothstep(2.4 + wob * 3., .15, h);',
    '  alb *= mix(vec3(1.), vec3(.78, .83, .76), stain * .6);',
    '  alb *= mix(vec3(1.), vec3(.5, .55, .5), wet);',
    '  if (axis != 2) { float sk = vnoise(vec2(st.x * 2.2, st.y * .18)); alb *= mix(.80, 1.04, smoothstep(.3, .7, sk)); }',
    '  else alb *= 1.04;',
    '  vec3 col = alb * E;',
    '  if (h < 0.) {',
    '    vec3 V = normalize(v_pos - u_eye);',
    '    float path = -h / max(.14, -V.z) + (-h);',
    '    float ca = vnoise(v_pos.xy * 2.6 + u_time * vec2(.21, .17)) * vnoise(v_pos.xy * 3.7 - u_time * vec2(.16, .24));',
    '    col *= .85 + 1.3 * ca;',
    '    vec3 Tw = exp(-path * vec3(1.25, .80, .86));',
    '    col = mix(u_deep, col * vec3(.62, .80, .72), Tw);',
    '  }',
    '  vec4 hz = haze(v_pos, hash12(gl_FragCoord.xy + u_time));',
    '  col = col * hz.a + hz.rgb;',
    '  o_col = vec4(tonemap(col), 1.);',
    '  float cl = dot(E, vec3(.3, .59, .11));',
    '  vec3 clay = vec3(.86, .85, .82) * mix(vec3(cl), E, .18);',
    '  if (h < 0.) clay *= .8;',
    '  o_clay = vec4(tonemap(clay * 1.15 + .02), 1.);',
    '}'
  ].join('\n');

  // ---- the contact hall: smooth shapes, so every corner brings its own direction
  var VS_HALL = [
    '#version 300 es',
    'layout(location=0) in vec3 a_pos;',
    'layout(location=1) in vec2 a_uv;',
    'layout(location=2) in vec4 a_nm;',
    'uniform mat4 u_vp; uniform vec3 u_lo; uniform vec3 u_ext;',
    'out vec3 v_pos; out vec2 v_uv; out vec3 v_n; flat out float v_mat;',
    'void main(){ v_pos = u_lo + a_pos * u_ext; v_uv = a_uv; v_n = a_nm.xyz; v_mat = a_nm.w; gl_Position = u_vp * vec4(v_pos, 1.); }'
  ].join('\n');
  var HALL_FN = [
    'uniform sampler2D u_light; uniform sampler2D u_stoneA; uniform sampler2D u_stoneB;',
    'uniform float u_clip; uniform float u_lightScale; uniform float u_sparkle; uniform vec3 u_deep;',
    'vec3 tone2(vec3 E){ float le = dot(E, vec3(.3, .59, .11)); return E * mix(vec3(.955, .985, 1.035), vec3(1.07, 1.0, .905), smoothstep(.45, 1.7, le)); }',
    // light that the moving water throws onto the walls: thin bright threads
    'float threads(vec2 p, float t){',
    '  vec2 w = vec2(vnoise(p * .9 + t * .11), vnoise(p * .9 + 7.3 - t * .09)) * 1.5;',
    '  float a = 1. - abs(2. * vnoise(p * 1.9 + w + vec2(t * .16, -t * .12)) - 1.);',
    '  float b = 1. - abs(2. * vnoise(p * 2.7 - w + vec2(-t * .13, t * .17) + 5.1) - 1.);',
    '  return pow(a * b, 5.) * 2.2;',
    '}',
    'vec3 under(vec3 col, vec3 pos, float h){',
    '  vec3 V = normalize(pos - u_eye);',
    '  float path = -h / max(.14, -V.z) + (-h);',
    '  float ca = vnoise(pos.xy * 2.6 + u_time * vec2(.21, .17)) * vnoise(pos.xy * 3.7 - u_time * vec2(.16, .24));',
    '  col *= .80 + 1.5 * ca;',
    '  return mix(u_deep * 2.2, col * vec3(.66, .82, .76), exp(-path * vec3(.95, .60, .62)));',
    '}',
    ''
  ].join('\n');
  var FS_HALL = COMMON + HALL_FN + [
    'in vec3 v_pos; in vec2 v_uv; in vec3 v_n; flat in float v_mat;',
    'layout(location=0) out vec4 o_col;',
    'layout(location=1) out vec4 o_clay;',
    'void main(){',
    '  if (u_clip > .5 && v_pos.z < u_water - .01) discard;',
    '  vec3 N = normalize(v_n), an = abs(N); int mat = int(v_mat + .5);',
    '  vec3 t = texture(u_light, v_uv).rgb; vec3 E = tone2(t * t * u_lightScale);',
    '  vec2 st = an.z > .7 ? v_pos.xy : (an.y > an.x ? v_pos.xz : v_pos.yz);',
    '  float h = v_pos.z - u_water;',
    '  vec3 alb;',
    '  if (mat == 5) {',                                 // lime plaster: laid on by hand, a little cloudy
    '    float a = fbm(st * .42 + 3.7), b = fbm(st * vec2(1.7, 2.6) + 9.), c = vnoise(st * 31.) * .6 + vnoise(st * 67. + 4.) * .4;',
    '    alb = vec3(.745, .705, .645) * (.875 + .19 * a + .085 * (b - .5) + .035 * (c - .5));',
    '    alb *= mix(vec3(1.), vec3(1.03, .985, .93), smoothstep(.45, .8, b));',
    '  } else if (mat == 7) alb = vec3(.87, .862, .845) * (.985 + .03 * vnoise(st * 60.));',
    '  else if (mat == 8) alb = vec3(.052, .058, .066);',
    '  else if (mat == 9) alb = vec3(.83, .81, .76);',
    '  else {',                                          // cut stone, paler than the well's
    '    vec3 r = mat == 2 ? mix(texture(u_stoneB, st / 2.4).rgb, texture(u_stoneA, st / 4.0).rgb, .55) : texture(u_stoneB, st / 1.9 + .21).rgb;',
    '    float l = dot(r, vec3(.3, .59, .11)); float d = clamp(l / .29, .35, 1.7);',
    '    alb = mix(vec3(1.), r / max(l, .02), .30) * (mat == 2 ? vec3(.43, .405, .37) : vec3(.60, .565, .51)) * mix(1., d, mat == 2 ? .75 : .42);',
    '    alb *= .92 + .16 * vnoise(st * .8 + 2.);',
    '  }',
    '  if (mat == 2 || mat == 5 || mat == 6) {',          // damp just over the water, and the marks it left when it stood higher
    '    float wob = (vnoise(vec2(st.x * 1.3, 11.)) - .5) * .5 + (vnoise(vec2(st.x * 6., 3.)) - .5) * .12;',
    '    alb *= mix(vec3(1.), vec3(.86, .87, .82), smoothstep(1.15 + wob * 1.5, .1, h) * .55);',
    '    alb *= mix(vec3(1.), vec3(.62, .64, .60), smoothstep(.20 + wob * .3, .02, h));',
    '  }',
    '  vec3 col = alb * E;',
    '  if (h > 0. && mat != 7) col += alb * u_sunCol * (u_sparkle * threads(st, u_time) * (an.z > .7 ? step(N.z, 0.) * .8 : exp(-h * .62)));',
    '  if (h < 0.) col = under(col, v_pos, h);',
    '  vec4 hz = haze(v_pos, hash12(gl_FragCoord.xy + u_time));',
    '  o_col = vec4(tonemap(col * hz.a + hz.rgb), 1.);',
    '  o_clay = vec4(tonemap(vec3(.86, .85, .82) * E * 1.15 + .02), 1.);',
    '}'
  ].join('\n');
  // the jali: one tile, drawn again and again
  var VS_JALI = [
    '#version 300 es',
    'layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_n; layout(location=2) in vec3 a_i;',
    'uniform mat4 u_vp; uniform vec3 u_jd; uniform vec3 u_ju[4];',                     // where it starts, how thick, how wide a tile
    'out vec3 v_pos; out vec2 v_uv; out vec3 v_n; out float v_in;',
    'void main(){',
    '  v_pos = vec3(u_jd.x + a_pos.x * u_jd.y, a_i.x + a_pos.y * u_jd.z, a_i.y + a_pos.z * u_jd.z);',
    '  int k = int(a_i.z + .5) * 2; vec3 q = vec3(v_pos.yz, 1.);',
    '  v_uv = vec2(dot(u_ju[k], q), dot(u_ju[k + 1], q)); v_n = a_n; v_in = a_pos.x; gl_Position = u_vp * vec4(v_pos, 1.);',
    '}'
  ].join('\n');
  var FS_JALI = COMMON + HALL_FN + [
    'in vec3 v_pos; in vec2 v_uv; in vec3 v_n; in float v_in;',
    'layout(location=0) out vec4 o_col;',
    'layout(location=1) out vec4 o_clay;',
    'void main(){',
    '  vec3 t = texture(u_light, v_uv).rgb; vec3 E = tone2(t * t * u_lightScale);',
    '  if (v_n.x > -.5) {',                              // inside a hole: the sun catches the sides that face it
    '    E = E * .8 + vec3(.55, .50, .43) * (.25 + .75 * v_in);',
    '    E += u_sunCol * 2.3 * max(dot(normalize(v_n), u_sun), 0.) * smoothstep(-.1, .75, v_in);',
    '  }',
    '  vec3 alb = vec3(.60, .56, .505) * (.9 + .2 * vnoise(v_pos.yz * 9.));',
    '  vec3 col = alb * E;',
    '  vec4 hz = haze(v_pos, hash12(gl_FragCoord.xy + u_time));',
    '  o_col = vec4(tonemap(col * hz.a + hz.rgb), 1.);',
    '  o_clay = vec4(tonemap(vec3(.86, .85, .82) * E * 1.15 + .02), 1.);',
    '}'
  ].join('\n');

  var VS_WATER = [
    '#version 300 es',
    'layout(location=0) in vec2 a_p;',
    'uniform mat4 u_vp; uniform float u_waterZ; uniform vec4 u_rect;',
    'out vec3 v_pos;',
    'void main(){ v_pos = vec3(mix(u_rect.xy, u_rect.zw, a_p * .5 + .5), u_waterZ); gl_Position = u_vp * vec4(v_pos, 1.); }'
  ].join('\n');

  var FS_WATER = COMMON + [
    'in vec3 v_pos;',
    'layout(location=0) out vec4 o_col;',
    'layout(location=1) out vec4 o_clay;',
    'uniform sampler2D u_refl; uniform sampler2D u_rip; uniform float u_ripOn; uniform float u_ripPx; uniform float u_half; uniform vec2 u_ripC;',
    'uniform vec2 u_res; uniform vec3 u_right; uniform vec3 u_fwdFlat;',
    'vec2 swell(vec2 p, float t){',
    '  vec2 g = vec2(0.);',
    '  g += vec2(.80, .60) * cos(dot(p, vec2(.80, .60)) * 1.3 + t * .9) * .0085;',
    '  g += vec2(-.50, .87) * cos(dot(p, vec2(-.50, .87)) * 2.1 - t * 1.2) * .0075;',
    '  g += vec2(.96, -.28) * cos(dot(p, vec2(.96, -.28)) * 3.3 + t * 1.6) * .0060;',
    '  g += vec2(.22, .97) * cos(dot(p, vec2(.22, .97)) * 4.9 - t * 2.0) * .0048;',
    '  g += vec2(-.91, -.41) * cos(dot(p, vec2(-.91, -.41)) * 7.1 + t * 2.6) * .0036;',
    '  g += vec2(.55, -.83) * cos(dot(p, vec2(.55, -.83)) * 10.3 - t * 3.1) * .0027;',
    '  g += vec2(-.17, .98) * cos(dot(p, vec2(-.17, .98)) * 14.7 + t * 3.9) * .0019;',
    '  g += vec2(.99, .12) * cos(dot(p, vec2(.99, .12)) * 20.9 - t * 4.6) * .0013;',
    '  return g;',
    '}',
    'void main(){',
    '  vec3 V = u_eye - v_pos; float dist = length(V); V /= dist;',
    '  float calm = 1. / (1. + dist * .035);',
    '  vec2 g = swell(v_pos.xy, u_time) * calm;',
    '  bool hall = v_pos.y < GATE; if (hall) g *= .55;',         // sheltered water
    '  vec2 ruv = (v_pos.xy - u_ripC) / (2. * u_half) + .5;',
    '  if (u_ripOn > .5 && ruv.x > .004 && ruv.x < .996 && ruv.y > .004 && ruv.y < .996) {',
    '    float e = u_ripPx;',
    '    float hx = texture(u_rip, ruv + vec2(e, 0.)).r - texture(u_rip, ruv - vec2(e, 0.)).r;',
    '    float hy = texture(u_rip, ruv + vec2(0., e)).r - texture(u_rip, ruv - vec2(0., e)).r;',
    '    g += vec2(hx, hy) * 2.6;',
    '  }',
    '  vec3 N = normalize(vec3(-g, 1.));',
    '  float nv = max(dot(N, V), 0.);',
    '  float F = .02 + .98 * pow(1. - nv, 5.);',
    '  F = clamp(F * 1.2 + .13, 0., 1.);',
    '  vec2 suv = gl_FragCoord.xy / u_res;',
    '  vec2 off = vec2(dot(g, u_right.xy), dot(g, u_fwdFlat.xy) * 2.4);',
    '  off *= .9 / (1. + dist * .035);',
    '  suv += off / max(1., length(off) / .05);',
    '  vec3 refl = texture(u_refl, clamp(suv, vec2(.001), vec2(.999))).rgb;',
    '  refl = refl * vec3(.90, .94, .93);',
    '  float sp = pow(max(dot(reflect(-V, N), u_sun), 0.), 900.);',
    '  refl += u_sunCol * sp * 3.;',
    '  o_col = vec4(refl, F);',
    '  vec2 gr = abs(fract(v_pos.xy / 1.5) - .5); float ln = smoothstep(.47, .5, max(gr.x, gr.y));',
    '  o_clay = vec4(mix(vec3(.80, .82, .84), vec3(.62, .65, .69), ln), .72);',
    '}'
  ].join('\n');

  var FS_RIPSIM = [
    '#version 300 es', 'precision highp float;',
    'in vec2 v_uv; out vec4 o; uniform sampler2D u_prev; uniform float u_px;',
    'void main(){',
    '  vec4 c = texture(u_prev, v_uv); float h = c.r, hp = c.g;',
    '  float n = texture(u_prev, v_uv + vec2(u_px, 0.)).r + texture(u_prev, v_uv - vec2(u_px, 0.)).r',
    '          + texture(u_prev, v_uv + vec2(0., u_px)).r + texture(u_prev, v_uv - vec2(0., u_px)).r;',
    '  float hn = h + (h - hp) * .985 + .21 * (n - 4. * h);',
    '  o = vec4(hn * .9988, h, 0., 1.);',
    '}'
  ].join('\n');

  var VS_SPLAT = [
    '#version 300 es',
    'layout(location=0) in vec2 a_p; uniform vec3 u_at; out vec2 v_q;',
    'void main(){ v_q = a_p; gl_Position = vec4(u_at.xy * 2. - 1. + a_p * u_at.z * 2., 0., 1.); }'
  ].join('\n');
  var FS_SPLAT = [
    '#version 300 es', 'precision highp float;',
    'in vec2 v_q; out vec4 o; uniform float u_amp;',
    'void main(){ float r2 = dot(v_q, v_q); o = vec4(u_amp * exp(-r2 * 5.) * (1. - smoothstep(.8, 1., r2)), 0., 0., 0.); }'
  ].join('\n');

  var VS_DUST = [
    '#version 300 es', 'precision highp float;',
    'layout(location=0) in vec4 a_seed;',
    'uniform mat4 u_vp; uniform vec3 u_eye; uniform vec3 u_sun; uniform float u_time; uniform float u_size; uniform float u_water; uniform vec4 u_cloud;',
    'out float v_a;',
    'void main(){',
    '  vec3 p = vec3(u_cloud.xy + (a_seed.xy - .5) * u_cloud.z * 2., u_water + .2 + a_seed.z * u_cloud.w);',
    '  float t = u_time * (.05 + a_seed.w * .06);',
    '  p += vec3(sin(t * 1.3 + a_seed.w * 40.), cos(t + a_seed.z * 31.), sin(t * .7 + a_seed.x * 17.) * .6) * 1.2;',
    '  float lit = 0.; if (p.y > -12.72) { float tt = -p.z / u_sun.z; vec2 q = abs(p.xy + u_sun.xy * tt); lit = step(q.x, 18.) * step(q.y, 18.); }',
    '  else { float tt = (14.38 - p.x) / u_sun.x; vec2 q = p.yz + u_sun.yz * tt; float k = (q.x + 22.10) / 2.25; lit = .8 * step(fract(k), .822) * step(0., k) * step(k, 4.) * step(-9.8, q.y) * step(q.y, -5.84); }',
    '  vec4 c = u_vp * vec4(p, 1.);',
    '  float d = max(c.w, .3);',
    '  gl_Position = c; gl_PointSize = clamp(u_size * (.5 + a_seed.w) / d, 1., 9.);',
    '  v_a = (.06 + .94 * lit) * step(p.z, -.3) * smoothstep(.6, 2.5, d) * (1. - smoothstep(22., 40., d)) * (.4 + .6 * a_seed.w);',
    '}'
  ].join('\n');
  var FS_DUST = [
    '#version 300 es', 'precision highp float;',
    'in float v_a; layout(location=0) out vec4 o_col; layout(location=1) out vec4 o_clay;',
    'void main(){ vec2 q = gl_PointCoord - .5; float a = smoothstep(.5, .05, length(q)) * v_a;',
    '  o_col = vec4(vec3(1., .93, .8) * a * .30, 0.); o_clay = vec4(0.); }'
  ].join('\n');

  // marigolds on the water: they drift, and ride the ripples
  var VS_FLOWER = [
    '#version 300 es', 'precision highp float;',
    'layout(location=0) in vec2 a_p;',
    'layout(location=1) in vec4 a_i;',
    'uniform mat4 u_vp; uniform float u_time; uniform float u_water; uniform sampler2D u_rip; uniform float u_ripOn; uniform float u_ripPx; uniform float u_half; uniform vec2 u_ripC; uniform vec4 u_rect;',
    'out vec2 v_q; out vec3 v_pos; out float v_seed;',
    'void main(){',
    '  float s = a_i.w;',
    '  vec2 c = a_i.xy + vec2(sin(u_time * .06 + s * 31.), cos(u_time * .045 + s * 17.)) * .32 + vec2(sin(u_time * .33 + s * 90.), cos(u_time * .27 + s * 70.)) * .025;',
    '  c = clamp(c, u_rect.xy, u_rect.zw);',
    '  float h = 0.;',
    '  if (u_ripOn > .5) {',
    '    vec2 uv = clamp((c - u_ripC) / (2. * u_half) + .5, .003, .997); float e = u_ripPx;',
    '    h = textureLod(u_rip, uv, 0.).r;',
    '    c -= vec2(textureLod(u_rip, uv + vec2(e, 0.), 0.).r - textureLod(u_rip, uv - vec2(e, 0.), 0.).r,',
    '              textureLod(u_rip, uv + vec2(0., e), 0.).r - textureLod(u_rip, uv - vec2(0., e), 0.).r) * 1.4;',
    '  }',
    '  float rot = s * 6.283 + u_time * .06 * (s - .5);',
    '  vec2 q = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * a_p;',
    '  vec3 p = vec3(c + q * a_i.z, u_water + .014 + h * .35);',
    '  v_q = a_p; v_pos = p; v_seed = s;',
    '  gl_Position = u_vp * vec4(p, 1.);',
    '}'
  ].join('\n');
  var FS_FLOWER = COMMON + [
    'in vec2 v_q; in vec3 v_pos; in float v_seed;',
    'layout(location=0) out vec4 o_col;',
    'layout(location=1) out vec4 o_clay;',
    'void main(){',
    '  float r = length(v_q), a = atan(v_q.y, v_q.x);',
    '  float ruff = .84 + .09 * sin(a * 9. + v_seed * 40.) + .05 * sin(a * 15. + v_seed * 11.);',
    '  float al = smoothstep(ruff, ruff - .2, r);',
    '  if (al < .02) discard;',
    '  float rings = sin(r * 15. - .9 * sin(a * 8. + v_seed * 9.));',
    '  float shade = (.72 + .28 * rings) * mix(.58, 1.06, smoothstep(0., .85, r));',
    '  vec3 base = mix(vec3(.86, .22, .02), vec3(1., .50, .04), fract(v_seed * 7.3));',
    '  vec3 E = v_pos.y < GATE ? mix(vec3(.50, .51, .52), vec3(1.35, 1.18, .95), 1.6 * jaliSun(v_pos, .1)) : mix(vec3(.17, .21, .28), vec3(1.12, .96, .74), sunlit(v_pos));',
    '  vec3 col = base * shade * E;',
    '  vec4 hz = haze(v_pos, .5);',
    '  col = col * hz.a + hz.rgb;',
    '  o_col = vec4(tonemap(col) * al, al);',
    '  o_clay = vec4(0.);',
    '}'
  ].join('\n');

  // a soft glow round the sunlit stone and the sky
  var FS_BRIGHT = [
    '#version 300 es', 'precision highp float;',
    'in vec2 v_uv; out vec4 o; uniform sampler2D u_col; uniform vec2 u_px;',
    'void main(){',
    '  vec3 c = (texture(u_col, v_uv + u_px * vec2(-1., -1.)).rgb + texture(u_col, v_uv + u_px * vec2(1., -1.)).rgb',
    '          + texture(u_col, v_uv + u_px * vec2(-1., 1.)).rgb + texture(u_col, v_uv + u_px * vec2(1., 1.)).rgb) * .25;',
    '  float l = dot(c, vec3(.3, .59, .11));',
    '  o = vec4(c * smoothstep(.52, .95, l), 1.);',
    '}'
  ].join('\n');
  var FS_BLUR = [
    '#version 300 es', 'precision highp float;',
    'in vec2 v_uv; out vec4 o; uniform sampler2D u_col; uniform vec2 u_dir;',
    'void main(){',
    '  vec3 c = texture(u_col, v_uv).rgb * .1964;',
    '  c += (texture(u_col, v_uv + u_dir * 1.411).rgb + texture(u_col, v_uv - u_dir * 1.411).rgb) * .2969;',
    '  c += (texture(u_col, v_uv + u_dir * 3.294).rgb + texture(u_col, v_uv - u_dir * 3.294).rgb) * .0945;',
    '  c += (texture(u_col, v_uv + u_dir * 5.176).rgb + texture(u_col, v_uv - u_dir * 5.176).rgb) * .0104;',
    '  o = vec4(c, 1.);',
    '}'
  ].join('\n');

  var FS_POST = [
    '#version 300 es', 'precision highp float;',
    'in vec2 v_uv; out vec4 o;',
    'uniform sampler2D u_col; uniform sampler2D u_clay; uniform sampler2D u_depth; uniform sampler2D u_bloom; uniform float u_bloomK;',
    'uniform vec2 u_px; uniform vec3 u_rev; uniform float u_time; uniform float u_dim; uniform float u_nf; uniform float u_grain; uniform float u_fade; uniform float u_lens;',
    'float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
    'float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);',
    '  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }',
    'void main(){',
    '  vec2 c = v_uv - .5; float r2 = dot(c, c);',
    '  vec3 col;',
    '  col.r = texture(u_col, v_uv + c * r2 * u_lens).r;',
    '  col.g = texture(u_col, v_uv).g;',
    '  col.b = texture(u_col, v_uv - c * r2 * u_lens).b;',
    '  vec3 glow = texture(u_bloom, v_uv).rgb * u_bloomK;',
    '  col = 1. - (1. - col) * (1. - glow);',
    '  if (u_rev.z > 0.) {',
    '    vec2 pc = gl_FragCoord.xy - u_rev.xy; float d = length(pc);',
    '    float an = atan(pc.y, pc.x);',
    '    float wob = (vnoise(vec2(an * 3. + u_time * .35, d * .004 - u_time * .2)) - .5) * (30. + d * .09);',
    '    float edge = d + wob - u_rev.z;',
    '    float m = smoothstep(1.5, -1.5, edge);',
    '    if (m > 0.) {',
    '      vec3 clay = texture(u_clay, v_uv).rgb;',
    '      float d0 = texture(u_depth, v_uv).r;',
    '      float lap = abs(texture(u_depth, v_uv + vec2(u_px.x, 0.)).r + texture(u_depth, v_uv - vec2(u_px.x, 0.)).r - 2. * d0)',
    '                + abs(texture(u_depth, v_uv + vec2(0., u_px.y)).r + texture(u_depth, v_uv - vec2(0., u_px.y)).r - 2. * d0);',
    '      float z = u_nf / max(1. - d0, 1e-6);',
    '      float ln = smoothstep(.00035, .0012, lap * z * z);',
    '      clay = mix(clay, vec3(.26, .27, .30), ln * .8);',
    '      col = mix(col, clay, m);',
    '    }',
    '    float line = smoothstep(2.4, .4, abs(edge));',
    '    col = mix(col, vec3(.91, .385, .165), line * .95);',
    '  }',
    '  col *= 1. - r2 * .30;',
    '  col += (hash12(gl_FragCoord.xy + fract(u_time * 7.13) * vec2(37., 91.)) - .5) * u_grain;',
    '  col = mix(col, vec3(.894, .886, .867), u_fade) * (1. - u_dim);',
    '  o = vec4(col, 1.);',
    '}'
  ].join('\n');

  // ------------------------------------------------------------------ small GL helpers
  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').slice(0, 4).join('\n')); }
    return s;
  }
  function program(vs, fs, defs) {
    var head = '#version 300 es\n' + (defs || '');
    var p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs.replace('#version 300 es\n', head)));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { throw new Error(gl.getProgramInfoLog(p)); }
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
    return { p: p, u: u };
  }
  function tex(w, h, internal, format, type, filter, data) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data || null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function imageTex(img, srgb, repeat, maxLod) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (srgb) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, img); }
    else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, img); }
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    var w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    if (maxLod != null) { gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, maxLod); }
    var an = gl.getExtension('EXT_texture_filter_anisotropic');
    if (an && repeat) { gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
    return t;
  }
  function loadImage(src) {
    return new Promise(function (res, rej) {
      var im = new Image(); im.decoding = 'async';
      im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('picture ' + src)); };
      im.src = src;
    });
  }
  // ------------------------------------------------------------------ vectors
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function viewMat(e, r, u, f) {
    return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1]);
  }
  function projMat(fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), m = new Float32Array(16);
    m[0] = f / aspect; m[5] = f; m[10] = (far + near) / (near - far); m[11] = -1; m[14] = 2 * far * near / (near - far);
    return m;
  }
  function mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) { for (var r = 0; r < 4; r++) { o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; } }
    return o;
  }
  function mix(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }

  // ------------------------------------------------------------------ the camera
  // yaw 0 looks north (+Y, at the pavilion); positive yaw turns left. Angles in degrees.
  var POSES = {
    wide: [
      { eye: [5.2, -8.6, -9.2], yaw: 16.5, pitch: 8.5, fov: 50 },     // the top of the page: low over the water
      { eye: [3.6, -8.9, -6.6], yaw: 6, pitch: -40, fov: 50 },        // behind the work list: down at the water
      { eye: [7.4, -21.3, -8.9], yaw: -23, pitch: 1.4, fov: 48 },     // the contact hall
      { eye: [6.7, -22.5, -8.75], yaw: -19.5, pitch: 0.4, fov: 48 }     // where the hall is seen from while the page scrolls to it
    ],
    tall: [
      { eye: [0.3, -8.8, -9.2], yaw: 1, pitch: 5, fov: 70 },
      { eye: [0.4, -8.9, -6.6], yaw: 1, pitch: -42, fov: 66 },
      { eye: [8.3, -22.8, -8.75], yaw: -18.5, pitch: -0.6, fov: 62 },
      { eye: [7.9, -23.4, -8.6], yaw: -16.5, pitch: -1.4, fov: 62 }
    ]
  };
  api.poses = POSES;
  var view = { w: 2, h: 2, scale: 1 };
  var ptr = { x: 0, y: 0, tx: 0, ty: 0, px: 0, py: 0, inside: false, moved: 0 };
  var cam = { eye: [0, 0, 0], r: [1, 0, 0], u: [0, 0, 1], f: [0, 1, 0], tanX: 1, tanY: 1, vp: null };
  var scroll = { a: 0, b: 0, ta: 0, tb: 0 };          // a: from the top of the page to the work list. b: the hall comes into view at the end
  var arrive = { t0: -1, k: 1, late: false, lift: -1 };
  // v13: the curtain may go up on the still picture, even before this file is there (index.html, GREYROCK_OPEN).
  // Then the live picture comes in at rest, without the opening move (late).
  var OPEN = window.GREYROCK_OPEN || {};
  function onLift() { arrive.lift = OPEN.lift || performance.now(); if (!ready) { arrive.late = true; } }
  function onWords() { arrive.t0 = OPEN.words || performance.now(); }
  if (OPEN.lift) { onLift(); } else { document.addEventListener('greyrock:opening', onLift, { once: true }); }
  if (OPEN.words) { onWords(); } else { document.addEventListener('greyrock:opened', onWords, { once: true }); }
  // the way between the well (s = 0) and the hall (s = 1). place: where the eye rests when it is not on its way
  var way = { s: 0, place: 0, on: false, from: 0, to: 0, t0: 0, dur: 0, a: 0, done: null };
  var ARCH = { eye: [5.6, -12.72, -8.95], yaw: 9, pitch: 5 };        // the middle of the way: right in the arch, the pavilion framed by it
  function len(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  function dirTo(a, b) { var l = len(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]; }
  function hermite(p, q, tp, tq, x) {
    var x2 = x * x, x3 = x2 * x;
    return (2 * x3 - 3 * x2 + 1) * p + (x3 - 2 * x2 + x) * tp + (-2 * x3 + 3 * x2) * q + (x3 - x2) * tq;
  }
  function between(A, B, s) {                         // a smooth line from A through the arch to B; s is the share of its length
    var l1 = len(A.eye, ARCH.eye), l2 = len(ARCH.eye, B.eye), L = l1 + l2, m = l1 / L;
    var tA = A.eye[2] > -8 ? (A.eye[0] > 2.8 ? [0.52, -0.36, -0.77] : [-0.1, -0.60, -0.79]) : [0, -1, 0], tM = [0.05, -0.998, 0.0], tB = dirTo(ARCH.eye, B.eye), o = { eye: [0, 0, 0] }, i;
    if (s <= m) { for (i = 0; i < 3; i++) { o.eye[i] = hermite(A.eye[i], ARCH.eye[i], tA[i] * l1, tM[i] * l1, s / m); } }
    else { for (i = 0; i < 3; i++) { o.eye[i] = hermite(ARCH.eye[i], B.eye[i], tM[i] * l2, tB[i] * l2, (s - m) / (1 - m)); } }
    // the look: first towards the pavilion while the arch closes round it, then the turn into the hall
    var k1 = smooth(s / m), k2 = smooth((s - m * 0.62) / (0.97 - m * 0.62));
    o.yaw = mix(mix(A.yaw, ARCH.yaw, k1), B.yaw, k2); o.pitch = mix(mix(A.pitch, ARCH.pitch, k1), B.pitch, k2); o.fov = mix(A.fov, B.fov, smooth(s));
    return o;
  }
  function restPose(place, set) {
    var i, o = { eye: [0, 0, 0] }, A = place ? set[3] : set[0], B = place ? set[2] : set[1], k = smooth(place ? scroll.b : (way.on ? way.a : scroll.a));
    var up = 1 - (1 - k) * (1 - k), back = place ? k : k * k;                       // going down to the water the eye rises first
    for (i = 0; i < 3; i++) { o.eye[i] = mix(A.eye[i], B.eye[i], i === 2 && !place ? up : back); }
    ['yaw', 'pitch', 'fov'].forEach(function (n) { o[n] = mix(A[n], B[n], k); });
    o.free = place ? CFG.hall.sway : 1 - 0.55 * k;     // looking down at the water, and in the hall, the view follows the pointer less
    return o;
  }
  function camAt(s, t, hallB) {                       // the eye at the share s of the way, at the time t
    var set = (view.w / view.h < 0.8) ? POSES.tall : POSES.wide, p, i;
    var keep = scroll.b; if (hallB != null) { scroll.b = hallB; }
    if (s <= 0) { p = restPose(0, set); } else if (s >= 1) { p = restPose(1, set); }
    else { var A = restPose(0, set), B = restPose(1, set); p = between(A, B, s); p.free = mix(A.free, B.free, smooth(s)); }
    scroll.b = keep;
    if (api.look) { p = { eye: api.look.eye.slice(), yaw: api.look.yaw, pitch: api.look.pitch, fov: api.look.fov, free: 0 }; }     // for the checks
    var free = p.free;
    var yaw = (p.yaw - ptr.x * 5.5 * free + Math.sin(t * 0.11) * 0.5) * Math.PI / 180;
    var pitch = (p.pitch + ptr.y * 3.2 * free - 7 * arrive.k + Math.sin(t * 0.083 + 1.3) * 0.3) * Math.PI / 180;
    var f = [-Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch)];
    var r = [Math.cos(yaw), Math.sin(yaw), 0];
    var u = cross(r, f);
    var e = p.eye.slice();
    if (arrive.k > 0.0005) { e[2] += 1.15 * arrive.k; for (i = 0; i < 2; i++) { e[i] -= f[i] * 0.55 * arrive.k; } }
    var sx = ptr.x * 1.15 * free + Math.sin(t * 0.07) * 0.12, sy = ptr.y * 0.5 * free + Math.cos(t * 0.09) * 0.08;
    var mid = s > 0 && s < 1 ? 1 - 0.85 * Math.exp(-Math.pow((e[1] - ARCH.eye[1]) / 1.6, 2)) : 1;      // in the arch itself the eye keeps to the middle
    for (i = 0; i < 3; i++) { e[i] += (r[i] * sx + u[i] * sy) * mid; }
    e[2] = Math.max(e[2], WATER + 0.85);
    var c = { eye: e, r: r, u: u, f: f }, aspect = view.w / view.h, fovy = p.fov * Math.PI / 180;
    if (aspect > 1.9) { fovy = 2 * Math.atan(Math.tan(fovy / 2) * 1.9 / aspect); }      // very wide screens: do not stretch
    c.tanY = Math.tan(fovy / 2); c.tanX = c.tanY * aspect;
    c.proj = projMat(fovy, aspect, 0.12, 320);
    c.vp = mul(c.proj, viewMat(e, r, u, f));
    return c;
  }
  function setCamera(t) {
    if (arrive.late) { arrive.k = 0; } else if (arrive.t0 < 0) { arrive.k = STILL ? 0 : 1; } else { arrive.k = 1 - smooth((performance.now() - arrive.t0) / 3200); arrive.k *= arrive.k; }
    var c = camAt(way.s, t), w = WATER;
    cam.eye = c.eye; cam.r = c.r; cam.u = c.u; cam.f = c.f; cam.tanX = c.tanX; cam.tanY = c.tanY; cam.proj = c.proj; cam.vp = c.vp; cam.near = 0.12; cam.t = t;
    var em = [c.eye[0], c.eye[1], 2 * w - c.eye[2]], rm = [c.r[0], c.r[1], -c.r[2]], um = [c.u[0], c.u[1], -c.u[2]], fm = [c.f[0], c.f[1], -c.f[2]];
    cam.m = { eye: em, r: rm, u: um, f: fm, vp: mul(c.proj, viewMat(em, rm, um, fm)) };
  }
  // ---- the move. Its speed over time was measured on the reference the studio likes: off at once, fastest at about 40 percent, a long soft landing
  var EASE = (function () {
    var n = 240, t = new Float32Array(n + 1), sum = 0, i, x;
    for (i = 0; i <= n; i++) { x = i / n; sum += Math.pow(x, 1.30) * Math.pow(1 - x, 2.05); t[i] = sum; }
    for (i = 0; i <= n; i++) { t[i] = (t[i] - t[0]) / (sum - t[0]); }
    return function (x) { x = Math.min(1, Math.max(0, x)) * n; var k = Math.min(n - 1, Math.floor(x)); return t[k] + (t[k + 1] - t[k]) * (x - k); };
  })();
  api.ease = EASE;
  api.eyeAt = function (s, t, a, px, py) {
    var k = [way.on, way.a, ptr.x, ptr.y]; way.on = true; way.a = a; ptr.x = px; ptr.y = py;
    var c = camAt(s, t, 1); way.on = k[0]; way.a = k[1]; ptr.x = k[2]; ptr.y = k[3]; return c.eye;
  };
  function wayStep(now) {
    if (!way.on) { way.s = way.place; return; }
    var x = Math.min(1, (now - way.t0) / (way.dur * 1000));
    way.s = way.from + (way.to - way.from) * EASE(x); way.x = x;
    if (x >= 1) {
      way.on = false; way.place = way.s = way.to; way.tail = true; if (!way.place) { scroll.a = scroll.ta = way.a; }
      var d = way.done; way.done = null; if (d) { d(); }
      onScroll();
    }
  }
  // fly('hall') or fly('well', {a: 0 for the top of the page, 1 for the work list}). Returns the seconds it takes, or 0 when it cannot fly.
  api.fly = function (to, o) {
    o = o || {};
    var k = to === 'hall' ? 1 : 0;
    if (!ready || api.hall !== 'ready' || way.on || way.place === k || (hidden && !STILL)) { return 0; }
    way.from = way.s; way.to = k; way.dur = o.seconds || CFG.flySeconds; way.a = k ? scroll.a : (o.a || 0); way.x = 0; way.done = o.done || null;
    way.on = true; way.t0 = performance.now(); scroll.b = scroll.tb = 1;
    if (reveal.target || reveal.r) { api.model(false); }
    covered = false; kick();
    return way.dur;
  };
  api.way = way;
  // ---- the page's words in the same space. A flat sheet of page stands `dist` metres in front of the place where the eye rests
  // (0 the well, 1 the hall); carry() gives the CSS matrix that shows it as the eye sees it now. Origin: the middle of the picture.
  api.carry = function (place, dist) {
    var c0 = camAt(place, cam.t || 0, 1), W = view.cssW || innerWidth, H = view.cssH || innerHeight, m = new Array(16), c, i, k;
    var cols = [c0.r.map(function (v) { return v * dist * c0.tanX / (W / 2); }), c0.u.map(function (v) { return -v * dist * c0.tanY / (H / 2); }), [0, 0, 0],
      c0.eye.map(function (v, j) { return v + c0.f[j] * dist; })];
    for (c = 0; c < 4; c++) {
      var q = cols[c], w = c === 3 ? 1 : 0, o = [0, 0, 0, 0];
      for (i = 0; i < 4; i++) { o[i] = cam.vp[i] * q[0] + cam.vp[4 + i] * q[1] + cam.vp[8 + i] * q[2] + cam.vp[12 + i] * w; }
      m[c * 4] = o[0] * W / 2; m[c * 4 + 1] = -o[1] * H / 2; m[c * 4 + 2] = c === 2 ? 1 : 0; m[c * 4 + 3] = o[3];
    }
    k = m[15]; if (!(k > dist * 0.06)) { return null; }           // the sheet is beside or behind the eye
    return 'matrix3d(' + m.map(function (v, j) { return (j === 10 ? 1 : j === 14 ? 0 : v / k).toFixed(9); }).join(',') + ')';
  };
  api.size = function () { return { w: view.cssW || innerWidth, h: view.cssH || innerHeight }; };

  // ------------------------------------------------------------------ build
  var WATER = -10.6, G = {}, ready = false, t0 = 0, simT = 0, lastT = 0, running = false, covered = false, hidden = false;
  var reveal = { r: 0, target: 0, x: 0, y: 0, hold: false, sticky: false };
  var perf = { acc: 0, n: 0, bad: 0 }, busy = 0, liveAt = 0, judged = false;

  function buildGeometry(buf) {
    var dv = new DataView(buf);
    var n = dv.getUint32(4, true); WATER = dv.getFloat32(12, true);
    var pos = new Float32Array(buf, 16, n * 12);
    var uv = new Uint16Array(buf.slice(16 + n * 48, 16 + n * 48 + n * 16));
    var meta = new Uint8Array(buf, 16 + n * 48 + n * 16, n * 2);
    var m4 = new Uint8Array(n * 8), idx = new Uint32Array(n * 6), i, j;
    for (i = 0; i < n; i++) {
      for (j = 0; j < 4; j++) { m4[i * 8 + j * 2] = meta[i * 2]; m4[i * 8 + j * 2 + 1] = meta[i * 2 + 1]; }
      idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    }
    var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    function attr(loc, data, size, type, norm) {
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, type, norm, 0, 0);
    }
    attr(0, pos, 3, gl.FLOAT, false); attr(1, uv, 2, gl.UNSIGNED_SHORT, true); attr(2, m4, 2, gl.UNSIGNED_BYTE, false);
    var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    G.well = { vao: vao, count: n * 6 };
    api.faces = n;
  }
  function quadVao(data) {
    var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return vao;
  }
  function makeTargets() {
    var w = view.w, h = view.h;
    if (G.fb) {
      [G.fb.col, G.fb.clay, G.fb.depth, G.refl && G.refl.col].forEach(function (t) { if (t) { gl.deleteTexture(t); } });
      [G.fb.fbo, G.fb.ms, G.refl && G.refl.fbo].forEach(function (f) { if (f) { gl.deleteFramebuffer(f); } });
      (G.fb.rbs || []).concat(G.refl ? [G.refl.rb] : []).forEach(function (r) { if (r) { gl.deleteRenderbuffer(r); } });
    }
    var fb = { w: w, h: h };
    fb.col = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
    fb.clay = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
    fb.depth = tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
    fb.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fb.col, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, fb.clay, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, fb.depth, 0);
    fb.samples = G.msaa;
    if (fb.samples > 1) {
      fb.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb.ms); fb.rbs = [];
      [[gl.COLOR_ATTACHMENT0, gl.RGBA8], [gl.COLOR_ATTACHMENT1, gl.RGBA8], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]].forEach(function (a) {
        var rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, fb.samples, a[1], w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a[0], gl.RENDERBUFFER, rb); fb.rbs.push(rb);
      });
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { fb.samples = 0; G.msaa = 0; }
    }
    G.fb = fb;
    var k = LITE ? 0.5 : 0.6;
    var rw = Math.max(2, Math.round(w * k)), rh = Math.max(2, Math.round(h * k));
    var rf = { w: rw, h: rh };
    rf.col = tex(rw, rh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
    rf.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, rf.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rf.col, 0);
    rf.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rf.rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, rw, rh);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rf.rb);
    G.refl = rf;
    if (G.bloom) { G.bloom.t.forEach(function (t) { gl.deleteTexture(t); }); G.bloom.f.forEach(function (f) { gl.deleteFramebuffer(f); }); }
    var bw = Math.max(2, Math.round(w / 4)), bh = Math.max(2, Math.round(h / 4));
    G.bloom = { w: bw, h: bh, t: [], f: [] };
    for (k = 0; k < 2; k++) {
      var bt = tex(bw, bh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
      var bf = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, bf);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bt, 0);
      G.bloom.t.push(bt); G.bloom.f.push(bf);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function resize() {
    var cssW = canvas.clientWidth || innerWidth, cssH = canvas.clientHeight || innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, LITE ? 1.6 : 2);
    var cap = LITE ? 1.5e6 : 3.4e6;
    var s = Math.min(1, Math.sqrt(cap / (cssW * dpr * cssH * dpr))) * view.scale;
    var w = Math.max(2, Math.round(cssW * dpr * s)), h = Math.max(2, Math.round(cssH * dpr * s));
    view.cssW = cssW; view.cssH = cssH;
    if (w === view.w && h === view.h && G.fb) { return; }
    view.w = w; view.h = h; canvas.width = w; canvas.height = h;
    makeTargets();
  }

  function build(assets) {
    var defs = DEFS, P = assets.programs;          // v13: compiled beside the downloads (startPrograms)
    G.msaa = LITE ? 0 : Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
    if (Q.has('nomsaa')) { G.msaa = 0; }
    G.pSky = P[0]; G.pStone = P[1]; G.pWater = P[2]; G.pDust = P[3]; G.pFlower = P[4]; G.pPost = P[5]; G.pBright = P[6]; G.pBlur = P[7];
    G.tri = quadVao([-1, -1, 3, -1, -1, 3]);
    G.quad = quadVao([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]);
    G.defs = defs;
    buildGeometry(assets.bin);
    G.tLight = assets.light ? imageTex(assets.light, false, false, SMALL ? 0 : 1) : tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST, new Uint8Array([160, 160, 160, 255]));
    G.tA = imageTex(assets.a, true, true); G.tB = imageTex(assets.b, true, true);
    G.tSky = assets.sky ? imageTex(assets.sky, false, false) : null;
    if (G.tSky) { gl.bindTexture(gl.TEXTURE_2D, G.tSky); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); }
    if (!assets.light) { CFG.fake = 1; }
    // ripples on the water: a small wave tank, if the browser can draw into half-float pictures
    var okFloat = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    if (okFloat && !Q.has('norip')) {
      var S = LITE ? 256 : 384;
      G.rip = { size: S, i: 0, t: [], f: [] };
      for (var i = 0; i < 2; i++) {
        var t = tex(S, S, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
        var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { G.rip = null; break; }
        gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        G.rip.t.push(t); G.rip.f.push(f);
      }
      if (G.rip) { G.pSim = P[8]; G.pSplat = P[9]; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    // marigolds: a handful by the pavilion, a drift across the water, a few near the eye
    var fl = [], rs = 987654;
    function rnd() { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; }
    function gauss() { return (rnd() + rnd() + rnd() + rnd() - 2) * 0.87; }
    function flower(x, y) { fl.push(x, y, 0.034 + rnd() * 0.022, rnd()); }
    var nf = LITE ? 54 : 96, fi;
    for (fi = 0; fi < nf * 0.42; fi++) { flower(-1.6 + gauss() * 1.7, 7.5 + gauss() * 0.75); }
    for (fi = 0; fi < nf * 0.33; fi++) { var ft = rnd(); flower(0.5 + ft * 4.2 + gauss() * 0.7, 5.5 - ft * 11.5 + gauss() * 0.8); }
    for (fi = 0; fi < nf * 0.25; fi++) { flower(3.9 + gauss() * 1.5, -5.4 + gauss() * 1.3); }
    var wellFlowers = fl.length / 4;                         // the rest drifted through the arch into the hall
    for (fi = 0; fi < (LITE ? 12 : 20); fi++) { flower(6.9 + gauss() * 1.25, -15.2 + gauss() * 1.2); }
    for (fi = 0; fi < (LITE ? 5 : 9); fi++) { flower(10.2 + gauss() * 0.7, -14.6 + gauss() * 0.6); }
    G.flowers = { vao: gl.createVertexArray(), n: wellFlowers, hall: fl.length / 4 - wellFlowers };
    gl.bindVertexArray(G.flowers.vao);
    var fq = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fq);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var fb2 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fb2); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fl), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    G.flowers.vao2 = gl.createVertexArray(); gl.bindVertexArray(G.flowers.vao2);
    gl.bindBuffer(gl.ARRAY_BUFFER, fq); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, fb2); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, wellFlowers * 16); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    // dust
    var nd = LITE ? 110 : 240, seeds = new Float32Array(nd * 4), s = 12345;
    for (var k = 0; k < nd * 4; k++) { s = (s * 1664525 + 1013904223) >>> 0; seeds[k] = s / 4294967296; }
    G.dust = { vao: gl.createVertexArray(), n: nd };
    gl.bindVertexArray(G.dust.vao);
    var db = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    resize();
  }

  // the hall: its faces, the jali's one tile, its light map
  function buildHall(data, light) {
    var h = data.head, bin = atob(data.b64), n = bin.length, a = new Uint8Array(n), i, o = 0;
    for (i = 0; i < n; i++) { a[i] = bin.charCodeAt(i); }
    function take(bytes) { var r = a.slice(o, o + bytes); o += bytes; o += (4 - o % 4) % 4; return r; }
    // positions, places on the light map and directions follow each other without a gap, then everything starts on a whole word
    var pos = a.slice(o, o + h.v * 6); o += h.v * 6; var uv = a.slice(o, o + h.v * 4); o += h.v * 4; var nm = take(h.v * 4);
    var idx = take(h.t * (h.wide ? 12 : 6)), jp = take(h.jali.v * 12), jn = take(h.jali.v * 12), ji = take(h.jali.t * 6), inst = take(h.jali.inst * 12);
    function buf(data, kind) { var b = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, b); gl.bufferData(kind || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
    function attr(loc, data, size, type, norm, div) { buf(data); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, type, norm, 0, 0); if (div) { gl.vertexAttribDivisor(loc, div); } }
    var H = { head: h };
    H.vao = gl.createVertexArray(); gl.bindVertexArray(H.vao);
    attr(0, pos, 3, gl.UNSIGNED_SHORT, true); attr(1, uv, 2, gl.UNSIGNED_SHORT, true); attr(2, nm, 4, gl.BYTE, false);
    buf(idx, gl.ELEMENT_ARRAY_BUFFER); H.count = h.t * 3; H.type = h.wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    H.jvao = gl.createVertexArray(); gl.bindVertexArray(H.jvao);
    attr(0, jp, 3, gl.FLOAT, false); attr(1, jn, 3, gl.FLOAT, false); attr(2, inst, 3, gl.FLOAT, false, 1); buf(ji, gl.ELEMENT_ARRAY_BUFFER);
    H.jcount = h.jali.t * 3; H.jinst = h.jali.inst;
    gl.bindVertexArray(null);
    H.ju = new Float32Array(12); h.jali.uv.slice(0, 2).forEach(function (m, k) { H.ju.set(m[0], k * 6); H.ju.set(m[1], k * 6 + 3); });
    H.light = light;
    return H;
  }
  var DEFS = '#define HAZE_STEPS ' + (LITE ? 6 : 12) + '\n', progs = null;
  function startPrograms() {                           // v13: every program of the first picture, all at once
    var list = [[VS_SKY, FS_SKY, DEFS], [VS_STONE, FS_STONE, DEFS], [VS_WATER, FS_WATER, DEFS], [VS_DUST, FS_DUST], [VS_FLOWER, FS_FLOWER, DEFS],
      [VS_FULL, FS_POST], [VS_FULL, FS_BRIGHT], [VS_FULL, FS_BLUR], [VS_FULL, FS_RIPSIM], [VS_SPLAT, FS_SPLAT]];
    return Promise.all(list.map(function (q) { return programLater(q[0], q[1], q[2]); }));
  }
  function programsReady() { return progs || (progs = new Promise(function (res) { res(startPrograms()); })); }
  function programLater(vs, fs, defs) {               // like program(), but the browser may take its time and the page goes on
    var ext = gl.getExtension('KHR_parallel_shader_compile'); if (!ext || STILL) { return Promise.resolve(program(vs, fs, defs)); }
    var head = '#version 300 es\n' + (defs || ''), p = gl.createProgram(), list = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs.replace('#version 300 es\n', head)]].map(function (q) {
      var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); gl.attachShader(p, s); return s;
    });
    gl.linkProgram(p);
    return new Promise(function (res, rej) {
      (function look() {
        if (!gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) { setTimeout(look, 30); return; }
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { rej(new Error(list.map(function (s) { return gl.getShaderInfoLog(s); }).join(' ') || gl.getProgramInfoLog(p))); return; }
        var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS), i, info;
        for (i = 0; i < n; i++) { info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
        res({ p: p, u: u });
      })();
    });
  }

  // ------------------------------------------------------------------ one frame
  var splats = [];
  var WELL_WATER = [-HALF, -12.6, HALF, HALF], HALL_WATER = [-3.4, -24.0, 14.2, -12.5], tank = [0, 0];
  function hallSeen() { return !!G.hall && (way.s > 0 || !!api.look); }
  function wellFlower() { return [-HALF + 0.25, -HALF + 0.25, HALF - 0.25, HALF - 0.25]; }
  function sunDir() {
    var az = CFG.sunAz * Math.PI / 180, el = CFG.sunEl * Math.PI / 180;
    return [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)];
  }
  function mistNow() { return CFG.mist * (1 - smooth((way.on ? way.a : scroll.a) / CFG.mistEnd)); }
  api.mist = mistNow;
  function common(P, c, t) {
    var u = P.u, m = mistNow(), k = CFG.mist ? smooth(way.s * 1.5) : 0, F = CFG.hall.far;      // seen from the hall the well stands in a brighter, thinner mist
    var amb = [0, 1, 2].map(function (i) { return mix(mix(CFG.ambCol[i], CFG.mistAmb[i], m), F.amb[i], k); });
    gl.uniform3fv(u.u_eye, c.eye); gl.uniform3fv(u.u_sun, sunDir());
    gl.uniform1f(u.u_time, t); gl.uniform1f(u.u_water, WATER); gl.uniform1f(u.u_expo, CFG.expo);
    gl.uniform1f(u.u_haze, mix(mix(CFG.haze, CFG.mistHaze, m), F.haze, k)); gl.uniform1f(u.u_shaft, mix(mix(CFG.shaft, CFG.mistShaft, m), F.shaft, k));
    gl.uniform3fv(u.u_sunCol, CFG.sunCol);
    gl.uniform2f(u.u_hallAir, CFG.hall.haze, CFG.hall.shaft); gl.uniform3fv(u.u_hallAmb, CFG.hall.amb);
    gl.uniform3fv(u.u_ambCol, amb);
  }
  function drawSky(c, t) {
    var P = G.pSky, u = P.u; gl.useProgram(P.p); common(P, c, t);
    gl.uniform3fv(u.u_fwd, c.f);
    gl.uniform3f(u.u_rightT, c.r[0] * cam.tanX, c.r[1] * cam.tanX, c.r[2] * cam.tanX);
    gl.uniform3f(u.u_upT, c.u[0] * cam.tanY, c.u[1] * cam.tanY, c.u[2] * cam.tanY);
    gl.uniform1f(u.u_skyOn, G.tSky ? 1 : 0); gl.uniform1f(u.u_skyScale, CFG.skyScale || 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.tSky); gl.uniform1i(u.u_sky, 0);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.bindVertexArray(G.tri); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  }
  function drawStone(c, t, clip) {
    var P = G.pStone, u = P.u; gl.useProgram(P.p); common(P, c, t);
    gl.uniformMatrix4fv(u.u_vp, false, c.vp);
    gl.uniform1f(u.u_clip, clip ? 1 : 0); gl.uniform1f(u.u_fake, CFG.fake); gl.uniform1f(u.u_lightScale, CFG.lightScale);
    gl.uniform1f(u.u_sat, CFG.sat); gl.uniform3fv(u.u_tint, CFG.tint); gl.uniform3fv(u.u_deep, CFG.deep);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.tLight); gl.uniform1i(u.u_light, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.tA); gl.uniform1i(u.u_stoneA, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.tB); gl.uniform1i(u.u_stoneB, 2);
    gl.bindVertexArray(G.well.vao); gl.drawElements(gl.TRIANGLES, G.well.count, gl.UNSIGNED_INT, 0);
  }
  function drawHall(c, t, clip) {
    var H = G.hall, P = H.p, u = P.u, k; 
    for (k = 0; k < 2; k++) {
      if (k) { P = H.pj; u = P.u; }
      gl.useProgram(P.p); common(P, c, t);
      gl.uniformMatrix4fv(u.u_vp, false, c.vp);
      gl.uniform1f(u.u_lightScale, CFG.hall.lightScale * CFG.hall.gain);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, H.light); gl.uniform1i(u.u_light, 0);
      if (!k) {
        gl.uniform1f(u.u_clip, clip ? 1 : 0); gl.uniform1f(u.u_sparkle, CFG.hall.sparkle); gl.uniform3fv(u.u_deep, CFG.deep);
        gl.uniform3fv(u.u_lo, H.head.lo); gl.uniform3f(u.u_ext, H.head.hi[0] - H.head.lo[0], H.head.hi[1] - H.head.lo[1], H.head.hi[2] - H.head.lo[2]);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.tA); gl.uniform1i(u.u_stoneA, 1);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.tB); gl.uniform1i(u.u_stoneB, 2);
        gl.bindVertexArray(H.vao); gl.drawElements(gl.TRIANGLES, H.count, H.type, 0);
      } else {
        gl.uniform3f(u.u_jd, H.head.jali.x, H.head.jali.d, H.head.jali.p); gl.uniform3fv(u['u_ju[0]'], H.ju);
        gl.bindVertexArray(H.jvao); gl.drawElementsInstanced(gl.TRIANGLES, H.jcount, gl.UNSIGNED_SHORT, 0, H.jinst);
      }
    }
  }
  function placeTank() {                              // the ripple tank lies under whichever water the eye is over
    var want = G.hall && cam.eye[1] < -12.72 ? 1 : 0;
    if (tank.k === want) { return; }
    tank.k = want; tank[0] = want ? 6.0 : 0; tank[1] = want ? -18.4 : 0;
    var R = G.rip; if (!R) { return; }
    gl.clearColor(0, 0, 0, 1);
    for (var i = 0; i < 2; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, R.f[i]); gl.clear(gl.COLOR_BUFFER_BIT); }
    splats.length = 0;
  }
  function stepRipples(dt) {
    var R = G.rip; if (!R) { return; }
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.viewport(0, 0, R.size, R.size);
    if (splats.length) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.f[R.i]);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(G.pSplat.p); gl.bindVertexArray(G.quad);
      for (var k = 0; k < splats.length; k++) {
        var sp = splats[k];
        gl.uniform3f(G.pSplat.u.u_at, sp[0], sp[1], sp[2]); gl.uniform1f(G.pSplat.u.u_amp, sp[3]);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.disable(gl.BLEND); splats.length = 0;
    }
    simT += Math.min(dt, 0.05);
    var steps = 0;
    gl.useProgram(G.pSim.p); gl.bindVertexArray(G.tri);
    gl.uniform1f(G.pSim.u.u_px, 1 / R.size); gl.uniform1i(G.pSim.u.u_prev, 0); gl.activeTexture(gl.TEXTURE0);
    while (simT > 1 / 60 && steps < 3) {
      simT -= 1 / 60; steps++;
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.f[1 - R.i]);
      gl.bindTexture(gl.TEXTURE_2D, R.t[R.i]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      R.i = 1 - R.i;
    }
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  }
  function frame(t, dt, dry) {                        // dry: into the hidden pictures only
    setCamera(t);
    if (way.on || way.tail) { fire('greyrock:frame', way); way.tail = way.on; }      // the page moves its words with the same eye, in the same frame
    if (!dry) { placeTank(); }
    stepRipples(dt);
    var hall = hallSeen();
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    // 1. the world upside down, for the water to mirror
    var rf = G.refl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, rf.fbo); gl.viewport(0, 0, rf.w, rf.h);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.clearColor(0.01, 0.01, 0.01, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawSky(cam.m, t); drawStone(cam.m, t, true); if (hall) { drawHall(cam.m, t, true); }
    // 2. the world
    var fb = G.fb, target = fb.samples > 1 ? fb.ms : fb.fbo;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, fb.w, fb.h);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.clearBufferfv(gl.COLOR, 0, [0.012, 0.013, 0.014, 1]); gl.clearBufferfv(gl.COLOR, 1, [0.93, 0.925, 0.91, 1]);
    gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    drawSky(cam, t); drawStone(cam, t, false); if (hall) { drawHall(cam, t, false); }
    // water
    var P = G.pWater, u = P.u; gl.useProgram(P.p); common(P, cam, t);
    gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform1f(u.u_waterZ, WATER); gl.uniform1f(u.u_half, HALF); gl.uniform2f(u.u_ripC, tank[0], tank[1]);
    gl.uniform2f(u.u_res, fb.w, fb.h); gl.uniform3fv(u.u_right, cam.r);
    var ff = Math.hypot(cam.f[0], cam.f[1]) || 1; gl.uniform3f(u.u_fwdFlat, cam.f[0] / ff, cam.f[1] / ff, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rf.col); gl.uniform1i(u.u_refl, 0);
    gl.uniform1f(u.u_ripOn, G.rip ? 1 : 0);
    if (G.rip) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.rip.t[G.rip.i]); gl.uniform1i(u.u_rip, 1); gl.uniform1f(u.u_ripPx, 1 / G.rip.size); }
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(G.quad); gl.uniform4fv(u.u_rect, WELL_WATER); gl.drawArrays(gl.TRIANGLES, 0, 6);
    if (hall) { gl.uniform4fv(u.u_rect, HALL_WATER); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    // marigolds
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    P = G.pFlower; u = P.u; gl.useProgram(P.p); common(P, cam, t);
    gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform1f(u.u_half, HALF); gl.uniform2f(u.u_ripC, tank[0], tank[1]); gl.uniform4fv(u.u_rect, wellFlower());
    gl.uniform1f(u.u_ripOn, G.rip ? 1 : 0);
    if (G.rip) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.rip.t[G.rip.i]); gl.uniform1i(u.u_rip, 0); gl.uniform1f(u.u_ripPx, 1 / G.rip.size); }
    gl.bindVertexArray(G.flowers.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, G.flowers.n);
    if (hall) { gl.uniform4f(u.u_rect, 3.9, -21.0, 13.9, -13.2); gl.bindVertexArray(G.flowers.vao2); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, G.flowers.hall); }
    // dust in the light
    gl.blendFunc(gl.ONE, gl.ONE);
    P = G.pDust; u = P.u; gl.useProgram(P.p);
    gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform3fv(u.u_eye, cam.eye); gl.uniform3fv(u.u_sun, sunDir());
    gl.uniform1f(u.u_time, t); gl.uniform1f(u.u_size, fb.h * 0.012 / cam.tanY); gl.uniform1f(u.u_water, WATER);
    gl.uniform4f(u.u_cloud, 0, 0, 13, 10.5);
    gl.bindVertexArray(G.dust.vao); gl.drawArrays(gl.POINTS, 0, G.dust.n);
    if (hall) { gl.uniform4f(u.u_cloud, 8.4, -18.2, 5.4, 5.4); gl.drawArrays(gl.POINTS, 0, G.dust.n); }
    gl.depthMask(true); gl.disable(gl.BLEND);
    if (fb.samples > 1) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb.fbo);
      gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
      gl.blitFramebuffer(0, 0, fb.w, fb.h, 0, 0, fb.w, fb.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.drawBuffers([gl.NONE, gl.COLOR_ATTACHMENT1]);
      gl.blitFramebuffer(0, 0, fb.w, fb.h, 0, 0, fb.w, fb.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
    }
    // the glow: bright parts, small and blurred
    gl.disable(gl.DEPTH_TEST);
    var bl = G.bloom;
    gl.viewport(0, 0, bl.w, bl.h); gl.bindVertexArray(G.tri); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bl.f[0]); gl.useProgram(G.pBright.p);
    gl.bindTexture(gl.TEXTURE_2D, fb.col); gl.uniform1i(G.pBright.u.u_col, 0); gl.uniform2f(G.pBright.u.u_px, 1 / fb.w, 1 / fb.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(G.pBlur.p); gl.uniform1i(G.pBlur.u.u_col, 0);
    for (var bi = 0; bi < 2; bi++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, bl.f[1]); gl.bindTexture(gl.TEXTURE_2D, bl.t[0]); gl.uniform2f(G.pBlur.u.u_dir, (1 + bi) / bl.w, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, bl.f[0]); gl.bindTexture(gl.TEXTURE_2D, bl.t[1]); gl.uniform2f(G.pBlur.u.u_dir, 0, (1 + bi) / bl.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (dry) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null); return; }
    // 3. to the screen: the model under the picture, the lens, the grain
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, view.w, view.h);
    P = G.pPost; u = P.u; gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb.col); gl.uniform1i(u.u_col, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fb.clay); gl.uniform1i(u.u_clay, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, fb.depth); gl.uniform1i(u.u_depth, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, bl.t[0]); gl.uniform1i(u.u_bloom, 3); gl.uniform1f(u.u_bloomK, mix(CFG.bloom, CFG.hall.bloom, smooth(way.s)));
    gl.uniform2f(u.u_px, 1 / fb.w, 1 / fb.h);
    var k = view.w / (view.cssW || view.w);
    gl.uniform3f(u.u_rev, reveal.x * k, (view.cssH - reveal.y) * k, reveal.r * k);
    gl.uniform1f(u.u_time, t); gl.uniform1f(u.u_dim, api.dim || 0); gl.uniform1f(u.u_fade, api.fade || 0);
    gl.uniform1f(u.u_nf, cam.near); gl.uniform1f(u.u_grain, 0.03); gl.uniform1f(u.u_lens, mix(0.010, 0.0045, smooth(way.s)));
    gl.bindVertexArray(G.tri); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    api.frames++;
  }

  // ------------------------------------------------------------------ pointer, scroll, the loop
  function waterHit(nx, ny) {                         // where a ray through the pointer meets the water (0..1), or null
    var d = [0, 1, 2].map(function (i) { return cam.f[i] + cam.r[i] * nx * cam.tanX + cam.u[i] * ny * cam.tanY; });
    if (d[2] > -1e-3) { return null; }
    var tt = (WATER - cam.eye[2]) / d[2];
    var x = cam.eye[0] + d[0] * tt, y = cam.eye[1] + d[1] * tt;
    x -= tank[0]; y -= tank[1];
    if (Math.abs(x) > HALF || Math.abs(y) > HALF) { return null; }
    return [x / (2 * HALF) + 0.5, y / (2 * HALF) + 0.5];
  }
  function drop(nx, ny, amp, rad) {
    var h = waterHit(nx, ny); if (h && G.rip) { splats.push([h[0], h[1], rad || 0.018, amp]); }
  }
  api.drop = drop;
  function onMove(e) {
    var w = view.cssW || innerWidth, h = view.cssH || innerHeight;
    var x = e.clientX, y = e.clientY;
    var nx = x / w * 2 - 1, ny = 1 - y / h * 2;
    var sp = Math.hypot(x - ptr.px, y - ptr.py);
    ptr.px = x; ptr.py = y; ptr.nx = nx; ptr.ny = ny;
    if (e.pointerType !== 'touch') { ptr.tx = nx; ptr.ty = ny; }
    else if (ptr.touch) { ptr.tx = nx; ptr.ty = ny * 0.5; }
    if (sp > 0.5 && ready) { drop(nx, ny, Math.min(0.06, 0.012 + sp * 0.0016), 0.009 + Math.min(0.007, sp * 0.00025)); }
    if (reveal.hold && !reveal.sticky) { reveal.x = x; reveal.y = y; }
  }
  var holdTimer = 0, downAt = null;
  function onDown(e) {
    if (e.pointerType === 'touch') { ptr.touch = true; ptr.px = e.clientX; ptr.py = e.clientY; }
    if (e.button || !ready) { return; }
    if (e.target.closest && e.target.closest('a, button, input, textarea, [data-no-hold]')) { return; }
    if (!e.target.closest || !e.target.closest('[data-world-hold]')) { return; }
    downAt = [e.clientX, e.clientY];
    drop(e.clientX / view.cssW * 2 - 1, 1 - e.clientY / view.cssH * 2, 0.10, 0.02);
    clearTimeout(holdTimer);
    holdTimer = setTimeout(function () {
      if (!downAt) { return; }
      reveal.hold = true; reveal.x = downAt[0]; reveal.y = downAt[1]; reveal.target = 1;
      root.classList.add('is-model'); fire('greyrock:model', { on: true });
    }, e.pointerType === 'touch' ? 260 : 170);
  }
  function onUp() {
    ptr.touch = false;
    downAt = null; clearTimeout(holdTimer);
    if (reveal.hold) { reveal.hold = false; if (!reveal.sticky) { reveal.target = 0; root.classList.remove('is-model'); fire('greyrock:model', { on: false }); } }
  }
  api.model = function (on, x, y) {                    // the page's own switch
    reveal.sticky = !!on; reveal.target = on ? 1 : 0;
    if (x != null) { reveal.x = x; reveal.y = y; }
    root.classList.toggle('is-model', !!on); fire('greyrock:model', { on: !!on });
    kick();
  };
  function onScroll() {
    var vh = innerHeight || 1, y = window.scrollY || 0;
    scroll.ta = Math.min(1, Math.max(0, y / (vh * 0.95)));
    var end = document.querySelector('[data-world-end]'), cover = document.querySelector('[data-world-cover]');
    var b = 0, cov = false;
    if (cover) { cov = cover.getBoundingClientRect().top <= 0; }          // the stone section has slid over the picture
    if (end) { var er = end.getBoundingClientRect(); b = Math.min(1, Math.max(0, (vh - er.top) / (vh * 0.9))); if (er.top < vh) { cov = false; } }
    scroll.tb = way.on ? 1 : b;
    if (!way.on) {                                                        // the studio's stone covers the picture while the place changes
      var place = b > 0 && G.hall ? 1 : 0;
      if (place !== way.place) { way.place = way.s = place; scroll.b = scroll.tb; if (!place) { scroll.a = scroll.ta; } }
    } else { cov = false; }
    if (cov !== covered) { covered = cov; if (!covered) { kick(); } }
  }
  function loop(now) {
    if (!running) { return; }
    if (covered || hidden) { running = false; return; }
    var t = (now - t0) / 1000, real = t - lastT, dt = Math.min(0.1, real); lastT = t;
    var k = 1 - Math.exp(-dt * 3.2);
    ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k;
    var ks = 1 - Math.exp(-dt * 5);
    if (!way.on) { scroll.a += (scroll.ta - scroll.a) * ks; }
    scroll.b += (scroll.tb - scroll.b) * ks;
    wayStep(now);
    var max = Math.hypot(view.cssW, view.cssH) * 1.08;
    var want = reveal.target * max, kr = 1 - Math.exp(-dt * (reveal.target ? 2.6 : 4.2));
    reveal.r += (want - reveal.r) * kr; if (reveal.r < 0.5 && !reveal.target) { reveal.r = 0; }
    // now and then something touches the water by itself
    if (G.rip && Math.random() < dt * 0.35) { splats.push([0.15 + Math.random() * 0.7, (tank.k ? 0.45 : 0.15) + Math.random() * (tank.k ? 0.3 : 0.7), 0.012, 0.035 + Math.random() * 0.03]); }
    resize();
    frame(t, dt);
    // keep it smooth: draw fewer pixels on a slow card
    perf.acc += Math.min(1, real); perf.n++;           // v13: the time that really passed
    if (perf.n >= 40 || perf.acc >= 1.2) {
      var avg = perf.acc / perf.n; perf.acc = 0; perf.n = 0; api.ms = avg * 1000;
      if (avg > 0.045 && view.scale > 0.55) { view.scale = Math.max(0.55, view.scale * 0.7); }               // v13: far too slow: come down quickly
      else if (avg > 0.024 && view.scale > 0.55) { view.scale = Math.max(0.55, view.scale * 0.85); }
      else if (avg < 0.012 && view.scale < 1) { view.scale = Math.min(1, view.scale / 0.9); }
      // v13: under 5 pictures a second, or still under 15 with the fewest pixels twice in a row: the still picture is the better page
      if (WATCH && !way.on && !busy) {
        if (avg > 0.2 && !judged) { giveUp('too slow'); return; }
        if (avg > 0.066 && view.scale <= 0.551 && now - liveAt > 2500) { if (++perf.bad >= 2) { giveUp('too slow'); return; } } else if (avg < 0.05) { perf.bad = 0; }
      }
      if (!judged && avg < 0.066) { judged = true; sharpen(); }            // fast enough: now the hall and the sharper pictures may load
    }
    requestAnimationFrame(loop);
  }
  function giveUp(reason) {            // v13: back to the still picture, and the card is set free
    running = false; ready = false;
    still(reason);
    var lose = gl.getExtension('WEBGL_lose_context'); if (lose) { try { lose.loseContext(); } catch (err) {} }
  }
  api.giveUp = giveUp;
  function kick() {
    if (running || !ready || STILL) { return; }
    running = true; lastT = (performance.now() - t0) / 1000; requestAnimationFrame(loop);
  }
  // test hooks: draw one frame at time t (seconds), with the pointer and scroll where the test puts them
  api.draw = function (t, o) {
    o = o || {};
    if (o.px != null) { ptr.x = ptr.tx = o.px; ptr.y = ptr.ty = o.py || 0; }
    if (o.a != null) { scroll.a = scroll.ta = o.a; }
    if (o.b != null) { scroll.b = scroll.tb = o.b; }
    if (o.rev != null) { reveal.r = o.rev; reveal.x = o.rx || 0; reveal.y = o.ry || 0; }
    if (o.s != null) { way.s = o.s; way.on = o.s > 0 && o.s < 1; if (!way.on) { way.place = o.s; } way.a = o.a != null ? o.a : scroll.a; if (o.b == null) { scroll.b = scroll.tb = 1; } }
    api.look = o.look || null;
    resize(); frame(t, o.dt == null ? 1 / 60 : o.dt);
  };
  api.camera = function () { return { eye: cam.eye, f: cam.f }; };
  api.at = function (sec, t, px, py) {                 // during a move, in test mode: show it `sec` seconds after its start
    if (!way.on) { return; }
    if (px != null) { ptr.x = ptr.tx = px; ptr.y = ptr.ty = py; }
    way.t0 = performance.now() - sec * 1000; wayStep(performance.now()); resize(); frame(t == null ? 3 + sec : t, 1 / 60);
  };

  // ------------------------------------------------------------------ start
  function loadData(file, name) {   // the models come as text inside a small script: every web host serves that
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = BASE + file + VER;
      s.onload = function () { var d = window[name]; window[name] = null; if (d) { res(d); } else { rej(new Error(file)); } };
      s.onerror = function () { rej(new Error(file)); };
      document.head.appendChild(s);
    });
  }
  function loadFaces() {
    return loadData('world-data.js', 'GREYROCK_WORLD_DATA').then(function (b64) {
      var bin = atob(b64), n = bin.length, a = new Uint8Array(n);
      for (var i = 0; i < n; i++) { a[i] = bin.charCodeAt(i); }
      return a.buffer;
    });
  }
  function loadBitmap(src) {         // a big picture, unpacked beside the page's own work where the browser can do that
    if (!window.createImageBitmap || !window.fetch || STILL) { return loadImage(src); }
    return fetch(src).then(function (r) { if (!r.ok) { throw new Error(src); } return r.blob(); })
      .then(function (b) { return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); })
      .catch(function () { return loadImage(src); });
  }
  function calmTex(im, o) {          // and handed to the card in strips, one a picture, so no picture is late. o: maxLod, srgb, repeat
    o = o || {};
    var w = im.width, h = im.height, y = 0, t = gl.createTexture(), wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, o.srgb ? gl.SRGB8_ALPHA8 : gl.RGB8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (o.maxLod != null) { gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, o.maxLod); }
    var an = o.repeat && gl.getExtension('EXT_texture_filter_anisotropic');
    if (an) { gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
    busy++;
    return new Promise(function (res, rej) {
      (function strip() {
        if (!ready) { busy--; rej(new Error('the picture has stopped')); return; }
        if (way.on) { setTimeout(strip, 200); return; }                  // never during a move
        var n = Math.min(STILL || document.hidden ? h : 256, h - y);     // a page nobody is looking at takes it in one go
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, n, o.srgb ? gl.RGBA : gl.RGB, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
        y += n;
        if (y < h) { if (STILL) { strip(); } else { setTimeout(strip, 14); } return; }
        gl.generateMipmap(gl.TEXTURE_2D); if (im.close) { im.close(); } busy--; res(t);
      })();
    });
  }
  function opened(ms) {              // resolves some time after the curtain went up: the opening words move first
    if (STILL) { return Promise.resolve(); }
    return new Promise(function (res) { (function look() { if (arrive.t0 > 0 && performance.now() - arrive.t0 > ms) { res(); } else { setTimeout(look, 120); } })(); });
  }
  // v13: after the picture is live it is sharpened and the hall behind it is loaded: one thing at a time, never during a move
  function swapLight(name, lod, tag) {
    return loadBitmap(BASE + name + VER).then(function (im) { return calmTex(im, { maxLod: lod }); }).then(function (t) {
      var old = G.tLight; G.tLight = t; gl.deleteTexture(old); api.light = tag;
    });
  }
  function swapStone() {
    return Promise.all([loadBitmap(BASE + 'stone-a.webp' + VER), loadBitmap(BASE + 'stone-b.webp' + VER)]).then(function (r) {
      return calmTex(r[0], { srgb: true, repeat: true }).then(function (a) {
        return calmTex(r[1], { srgb: true, repeat: true }).then(function (b) { var oa = G.tA, ob = G.tB; G.tA = a; G.tB = b; gl.deleteTexture(oa); gl.deleteTexture(ob); api.stone = 'full'; });
      });
    });
  }
  function sharpen() {
    var jobs;
    if (STILL || Q.has('light') || Q.has('fake')) { jobs = [loadHall]; }
    else if (!SMALL) { jobs = [loadHall, function () { return swapLight('light.webp', 1, 'full'); }]; }               // a computer on a good line: as in v12
    else if (LITE) {                                                                                                // a phone, a tablet
      jobs = [loadHall, function () { return swapLight('light-2k.webp', 1, '2k'); }];
      if (!SLOW && view.w * view.h > 1.1e6) { jobs.push(swapStone); }        // a phone's screen shows no difference between the stone at 512 and at 1024 (checked): only large screens fetch it
    }
    else { jobs = [function () { return swapLight('light-2k.webp', 1, '2k'); }, loadHall, swapStone, function () { return swapLight('light.webp', 1, 'full'); }]; }      // a computer on a slow line: the same pictures in the end, in the order that shows most first
    function rest() { return STILL ? null : new Promise(function (res) { setTimeout(res, 700); }); }      // a breath between two jobs: the card finishes the last one first
    jobs.reduce(function (p, job, i) {
      return p.then(function () { return i ? rest() : null; }).then(function () { return ready ? job() : null; }).catch(function (err) { if (window.console) { console.warn('world:', err); } });
    }, Promise.resolve()).then(function () { if (ready) { api.sharp = true; T.sharp = performance.now(); fire('greyrock:world-sharp'); } });
  }
  api.hall = 'none';
  function loadHall() {             // after the top of the page is live, so the top never waits for it
    if (api.hall !== 'none' || Q.has('nohall')) { return Promise.resolve(); }
    api.hall = 'loading';
    var H = null;
    return Promise.all([loadData('hall-data.js', 'GREYROCK_ROOM_DATA'), loadBitmap(BASE + (Q.get('hall-light') || 'hall-light.webp') + VER), opened(2600)]).then(function (r) {
      if (!ready) { throw new Error('the picture has stopped'); }
      return calmTex(r[1], { maxLod: 2 }).then(function (t) { return [r[0], t]; });
    }).then(function (r) {
      H = buildHall(r[0], r[1]);
      return programLater(VS_HALL, FS_HALL, G.defs).then(function (p) { H.p = p; return programLater(VS_JALI, FS_JALI, G.defs); }).then(function (p) { H.pj = p; });
    }).then(function () {
      G.hall = H; var s = way.s; way.s = 1; frame((performance.now() - t0) / 1000, 0, true); way.s = s;       // drawn once out of sight, so the card has everything ready
      api.hall = 'ready'; root.classList.add('hall-live'); onScroll(); fire('greyrock:hall-ready'); if (STILL) { api.draw(0); } else { kick(); }
    }).catch(function (err) { api.hall = 'failed'; if (window.console) { console.warn('hall:', err); } });
  }
  var total = 5, done = 0;
  function step(p) { return p.then(function (v) { done++; api.progress = done / total; fire('greyrock:world-progress', api.progress); return v; }); }
  var T = api.t = { start: performance.now() };        // v13: when each part of the start happened (the checks read this)
  var lightName = Q.get('light') || (SMALL ? 'light-1k.webp' : STILL && !LITE ? 'light.webp' : 'light-2k.webp'), sfx = SMALL ? '-s' : '';
  api.light = SMALL ? '1k' : lightName === 'light.webp' ? 'full' : '2k'; api.stone = SMALL ? 'small' : 'full';
  function pic(name, v) { return STILL ? loadImage(BASE + name + v) : loadBitmap(BASE + name + v); }     // unpacked beside the page's own work
  function firstPicture(ms) {        // the still picture is on the page (home.js says so), or ms have passed
    return new Promise(function (res) {
      if (window.GREYROCK_FIRST) { res(); return; }
      var over = false; function go() { if (!over) { over = true; res(); } }
      document.addEventListener('greyrock:first-picture', go, { once: true }); setTimeout(go, ms);
    });
  }
  function quiet() {                 // when the curtain is going up on the still picture, the card's first work waits until the words are in
    var wait = arrive.late ? arrive.lift + 1000 - performance.now() : 0;
    return wait > 0 && !STILL ? new Promise(function (res) { setTimeout(res, wait); }) : Promise.resolve();
  }
  function begin() {
    T.begin = performance.now();
    return Promise.all([
      step(loadFaces()),
      step(Q.has('fake') ? Promise.resolve(null) : pic(lightName, SMALL && !Q.get('light') ? VER13 : VER).catch(function () { return null; })),
      step(pic('stone-a' + sfx + '.webp', sfx ? VER13 : VER)),
      step(pic('stone-b' + sfx + '.webp', sfx ? VER13 : VER)),
      step(Q.has('fake') ? Promise.resolve(null) : pic('sky.webp', VER).catch(function () { return null; }))
    ]);
  }
  // phones and slow lines: the still picture first, the 3D's files after it. A computer on a good line loads both at once.
  var files = SMALL && !STILL ? firstPicture(3000).then(begin) : begin();
  if (!STILL && gl.getExtension('KHR_parallel_shader_compile')) { programsReady(); }       // the card compiles beside the downloads
  files.then(function (r) {
    T.files = performance.now();
    return quiet().then(programsReady).then(function (P) { return quiet().then(function () { return P; }); }).then(function (P) {
      T.compiled = performance.now();
      build({ bin: r[0], light: r[1], a: r[2], b: r[3], sky: r[4], programs: P });
      ready = true; api.mode = 'live'; t0 = performance.now();
      onScroll();
      api.draw(0);
      T.live = liveAt = performance.now();
      if (STILL) { root.classList.add('world-live'); fire('greyrock:hero-ready'); fire('greyrock:world-live'); judged = true; sharpen(); }
      else {
        kick(); fire('greyrock:hero-ready');
        requestAnimationFrame(function () { requestAnimationFrame(function () {          // two pictures drawn: now it may fade in over the still
          if (!ready) { return; }
          root.classList.add('world-live'); T.shown = performance.now(); fire('greyrock:world-live');
        }); });
        // the hall and the sharper pictures load once the picture has shown that it runs well here (loop); a page that is not drawing gets them anyway
        if (!WATCH) { judged = true; sharpen(); } else { setTimeout(function () { if (!judged && ready) { judged = true; sharpen(); } }, 6000); }
      }
    });
  }).catch(function (err) {
    api.error = String(err && err.message || err);
    if (window.console) { console.error('world:', err); }
    still('could not start');
  });
  if (LITE && window.DeviceOrientationEvent && typeof window.DeviceOrientationEvent.requestPermission !== 'function') {
    var tiltBase = null;
    window.addEventListener('deviceorientation', function (e) {
      if (e.gamma == null || e.beta == null) { return; }
      if (!tiltBase) { tiltBase = [e.gamma, e.beta]; }
      tiltBase[0] += (e.gamma - tiltBase[0]) * 0.004; tiltBase[1] += (e.beta - tiltBase[1]) * 0.004;   // however the phone is held becomes the middle
      if (!ptr.touch) {
        ptr.tx = Math.max(-1, Math.min(1, (e.gamma - tiltBase[0]) / 15));
        ptr.ty = Math.max(-1, Math.min(1, -(e.beta - tiltBase[1]) / 18));
      }
    }, { passive: true });
  }
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  window.addEventListener('pointercancel', onUp, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { onScroll(); kick(); }, { passive: true });
  document.addEventListener('visibilitychange', function () { hidden = document.hidden; if (!hidden) { kick(); } });
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); running = false; ready = false; still('context lost'); });      // still() does nothing the second time
})();
