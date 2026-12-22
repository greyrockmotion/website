/* Greyrock Motion, website v10: the stepwell at the top of the page, drawn live.
   WebGL 2, no library. The light is baked in Blender (Cycles) into one light map; this file draws the
   stone, the water and its reflection, the dust in the sun, the morning mist at the top of the page (v10),
   and the 3D model underneath ("hold").
   Falls back to a still picture when the browser cannot do it, or the visitor asked for less motion. */
(function () {
  'use strict';
  var root = document.documentElement;
  var canvas = document.getElementById('world');
  var api = window.GREYROCK_WORLD = { mode: 'none', frames: 0, progress: 0 };
  function fire(name, detail) { document.dispatchEvent(new CustomEvent(name, { detail: detail })); }
  function still(reason) {
    api.mode = 'still'; api.reason = reason;
    root.classList.add('world-still');
    fire('greyrock:hero-ready');
  }
  if (!canvas) { return; }
  var Q = new URLSearchParams(location.search);
  var STILL = Q.has('still');                       // test mode: no loop, frames are drawn on request
  if (Q.has('noworld')) { still('asked'); return; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && !STILL) { still('reduced motion'); return; }
  var conn = navigator.connection || {};
  if (conn.saveData) { still('data saver'); return; }
  if (navigator.deviceMemory && navigator.deviceMemory < 2) { still('little memory'); return; }
  var gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false,
    powerPreference: 'high-performance', preserveDrawingBuffer: STILL });
  if (!gl) { still('no WebGL 2'); return; }

  var LITE = Q.has('lite') || (!Q.has('full') && (matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700));
  var BASE = 'assets/world/', VER = '?v=10';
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
    fake: 0
  };
  api.cfg = CFG;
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
    'const float A0 = 18.0;',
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
    // dust in the air between the eye and p: light scattered towards us (rgb) and what is left of p (a)
    'vec4 haze(vec3 P, float jit){',
    '  vec3 d = P - u_eye; float L = length(d); d /= L; L = min(L, 110.);',
    '  float dt = L / float(HAZE_STEPS); float T = 1.; vec3 sc = vec3(0.);',
    '  for (int i = 0; i < HAZE_STEPS; i++){',
    '    vec3 p = u_eye + d * ((float(i) + jit) * dt);',
    '    float dens = u_haze * (p.z < 0. ? 1. : exp(-p.z * .12));',
    '    vec3 Lc = u_sunCol * (sunlit(p) * u_shaft) + u_ambCol;',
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

  var VS_WATER = [
    '#version 300 es',
    'layout(location=0) in vec2 a_p;',
    'uniform mat4 u_vp; uniform float u_waterZ; uniform float u_half;',
    'out vec3 v_pos;',
    'void main(){ v_pos = vec3(a_p * u_half, u_waterZ); gl_Position = u_vp * vec4(v_pos, 1.); }'
  ].join('\n');

  var FS_WATER = COMMON + [
    'in vec3 v_pos;',
    'layout(location=0) out vec4 o_col;',
    'layout(location=1) out vec4 o_clay;',
    'uniform sampler2D u_refl; uniform sampler2D u_rip; uniform float u_ripOn; uniform float u_ripPx; uniform float u_half;',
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
    '  if (u_ripOn > .5) {',
    '    vec2 ruv = v_pos.xy / (2. * u_half) + .5; float e = u_ripPx;',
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
    'uniform mat4 u_vp; uniform vec3 u_eye; uniform vec3 u_sun; uniform float u_time; uniform float u_size; uniform float u_water;',
    'out float v_a;',
    'void main(){',
    '  vec3 p = vec3(a_seed.x * 26. - 13., a_seed.y * 26. - 13., u_water + .2 + a_seed.z * 10.5);',
    '  float t = u_time * (.05 + a_seed.w * .06);',
    '  p += vec3(sin(t * 1.3 + a_seed.w * 40.), cos(t + a_seed.z * 31.), sin(t * .7 + a_seed.x * 17.) * .6) * 1.2;',
    '  float lit = 0.; { float tt = -p.z / u_sun.z; vec2 q = abs(p.xy + u_sun.xy * tt); lit = step(q.x, 18.) * step(q.y, 18.); }',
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
    'uniform mat4 u_vp; uniform float u_time; uniform float u_water; uniform sampler2D u_rip; uniform float u_ripOn; uniform float u_ripPx; uniform float u_half;',
    'out vec2 v_q; out vec3 v_pos; out float v_seed;',
    'void main(){',
    '  float s = a_i.w;',
    '  vec2 c = a_i.xy + vec2(sin(u_time * .06 + s * 31.), cos(u_time * .045 + s * 17.)) * .32 + vec2(sin(u_time * .33 + s * 90.), cos(u_time * .27 + s * 70.)) * .025;',
    '  c = clamp(c, vec2(-u_half + .25), vec2(u_half - .25));',
    '  float h = 0.;',
    '  if (u_ripOn > .5) {',
    '    vec2 uv = c / (2. * u_half) + .5; float e = u_ripPx;',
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
    '  vec3 E = mix(vec3(.17, .21, .28), vec3(1.12, .96, .74), sunlit(v_pos));',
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
    'uniform vec2 u_px; uniform vec3 u_rev; uniform float u_time; uniform float u_dim; uniform float u_nf; uniform float u_grain; uniform float u_fade;',
    'float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
    'float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);',
    '  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }',
    'void main(){',
    '  vec2 c = v_uv - .5; float r2 = dot(c, c);',
    '  vec3 col;',
    '  col.r = texture(u_col, v_uv + c * r2 * .010).r;',
    '  col.g = texture(u_col, v_uv).g;',
    '  col.b = texture(u_col, v_uv - c * r2 * .010).b;',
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
      { eye: [5.2, -8.6, -9.2], yaw: 16.5, pitch: 8.5, fov: 50 },    // the top of the page: low over the water
      { eye: [3.6, -11.0, -6.6], yaw: 6, pitch: -40, fov: 50 },      // behind the work list: down at the water
      { eye: [-3.6, -8.8, -9.25], yaw: -2, pitch: 9, fov: 54 }       // the end of the page
    ],
    tall: [
      { eye: [0.3, -8.8, -9.2], yaw: 1, pitch: 5, fov: 70 },
      { eye: [0.4, -11.0, -6.6], yaw: 1, pitch: -42, fov: 66 },
      { eye: [-0.6, -8.8, -9.3], yaw: -2, pitch: 15, fov: 70 }
    ]
  };
  api.poses = POSES;
  var view = { w: 2, h: 2, scale: 1 };
  var ptr = { x: 0, y: 0, tx: 0, ty: 0, px: 0, py: 0, inside: false, moved: 0 };
  var cam = { eye: [0, 0, 0], r: [1, 0, 0], u: [0, 0, 1], f: [0, 1, 0], tanX: 1, tanY: 1, vp: null };
  var scroll = { a: 0, b: 0, ta: 0, tb: 0 };
  var arrive = { t0: -1, k: 1 };
  document.addEventListener('greyrock:opened', function () { arrive.t0 = performance.now(); });       // a: hero to water, b: water to the closing view
  function setCamera(t) {
    var set = (view.w / view.h < 0.8) ? POSES.tall : POSES.wide;
    var a = smooth(scroll.a), b = smooth(scroll.b);
    var p = {}, i;
    function blend(k) { return mix(mix(set[0][k], set[1][k], a), set[2][k], b); }
    // the eye rises before it moves back over the steps, and comes forward before it sinks: it never passes through stone
    var up = 1 - (1 - a) * (1 - a), back = a * a, fwd = 1 - (1 - b) * (1 - b), down = b * b;
    p.eye = [0, 1, 2].map(function (j) {
      return mix(mix(set[0].eye[j], set[1].eye[j], j === 2 ? up : back), set[2].eye[j], j === 2 ? down : fwd);
    });
    p.yaw = blend('yaw'); p.pitch = blend('pitch'); p.fov = blend('fov');
    var free = 1 - 0.55 * a * (1 - b);              // looking down at the water, the view moves less
    var yaw = (p.yaw - ptr.x * 5.5 * free + Math.sin(t * 0.11) * 0.5) * Math.PI / 180;
    if (arrive.t0 < 0) { arrive.k = STILL ? 0 : 1; } else { arrive.k = 1 - smooth((performance.now() - arrive.t0) / 3200); arrive.k *= arrive.k; }
    var pitch = (p.pitch + ptr.y * 3.2 * free - 7 * arrive.k + Math.sin(t * 0.083 + 1.3) * 0.3) * Math.PI / 180;
    var f = [-Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch)];
    var r = [Math.cos(yaw), Math.sin(yaw), 0];
    var u = cross(r, f);
    var e = p.eye.slice();
    if (arrive.k > 0.0005) { e[2] += 1.15 * arrive.k; for (i = 0; i < 2; i++) { e[i] -= f[i] * 0.55 * arrive.k; } }
    var sx = ptr.x * 1.15 * free + Math.sin(t * 0.07) * 0.12, sy = ptr.y * 0.5 * free + Math.cos(t * 0.09) * 0.08;
    for (i = 0; i < 3; i++) { e[i] += r[i] * sx + u[i] * sy; }
    e[2] = Math.max(e[2], WATER + 0.85);
    var aspect = view.w / view.h;
    var fovy = p.fov * Math.PI / 180;
    if (aspect > 1.9) { fovy = 2 * Math.atan(Math.tan(fovy / 2) * 1.9 / aspect); }      // very wide screens: do not stretch
    cam.eye = e; cam.r = r; cam.u = u; cam.f = f;
    cam.tanY = Math.tan(fovy / 2); cam.tanX = cam.tanY * aspect;
    cam.near = 0.12; cam.far = 320;
    cam.proj = projMat(fovy, aspect, cam.near, cam.far);
    cam.vp = mul(cam.proj, viewMat(e, r, u, f));
    var w = WATER;
    var em = [e[0], e[1], 2 * w - e[2]], rm = [r[0], r[1], -r[2]], um = [u[0], u[1], -u[2]], fm = [f[0], f[1], -f[2]];
    cam.m = { eye: em, r: rm, u: um, f: fm, vp: mul(cam.proj, viewMat(em, rm, um, fm)) };
  }

  // ------------------------------------------------------------------ build
  var WATER = -10.6, G = {}, ready = false, t0 = 0, simT = 0, lastT = 0, running = false, covered = false, hidden = false;
  var reveal = { r: 0, target: 0, x: 0, y: 0, hold: false, sticky: false };
  var perf = { acc: 0, n: 0 };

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
    var defs = '#define HAZE_STEPS ' + (LITE ? 6 : 12) + '\n';
    G.msaa = LITE ? 0 : Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
    if (Q.has('nomsaa')) { G.msaa = 0; }
    G.pSky = program(VS_SKY, FS_SKY, defs);
    G.pStone = program(VS_STONE, FS_STONE, defs);
    G.pWater = program(VS_WATER, FS_WATER, defs);
    G.pDust = program(VS_DUST, FS_DUST);
    G.pFlower = program(VS_FLOWER, FS_FLOWER, defs);
    G.pPost = program(VS_FULL, FS_POST);
    G.pBright = program(VS_FULL, FS_BRIGHT); G.pBlur = program(VS_FULL, FS_BLUR);
    G.tri = quadVao([-1, -1, 3, -1, -1, 3]);
    G.quad = quadVao([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]);
    buildGeometry(assets.bin);
    G.tLight = assets.light ? imageTex(assets.light, false, false, 1) : tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST, new Uint8Array([160, 160, 160, 255]));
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
      if (G.rip) { G.pSim = program(VS_FULL, FS_RIPSIM); G.pSplat = program(VS_SPLAT, FS_SPLAT); }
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
    G.flowers = { vao: gl.createVertexArray(), n: fl.length / 4 };
    gl.bindVertexArray(G.flowers.vao);
    var fq = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fq);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var fb2 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fb2); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fl), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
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

  // ------------------------------------------------------------------ one frame
  var splats = [];
  function sunDir() {
    var az = CFG.sunAz * Math.PI / 180, el = CFG.sunEl * Math.PI / 180;
    return [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)];
  }
  function mistNow() { return CFG.mist * (1 - smooth(scroll.a / CFG.mistEnd)) * (1 - smooth(scroll.b * 3)); }
  api.mist = mistNow;
  function common(P, c, t) {
    var u = P.u, m = mistNow();
    gl.uniform3fv(u.u_eye, c.eye); gl.uniform3fv(u.u_sun, sunDir());
    gl.uniform1f(u.u_time, t); gl.uniform1f(u.u_water, WATER); gl.uniform1f(u.u_expo, CFG.expo);
    gl.uniform1f(u.u_haze, mix(CFG.haze, CFG.mistHaze, m)); gl.uniform1f(u.u_shaft, mix(CFG.shaft, CFG.mistShaft, m));
    gl.uniform3fv(u.u_sunCol, CFG.sunCol);
    gl.uniform3f(u.u_ambCol, mix(CFG.ambCol[0], CFG.mistAmb[0], m), mix(CFG.ambCol[1], CFG.mistAmb[1], m), mix(CFG.ambCol[2], CFG.mistAmb[2], m));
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
  function frame(t, dt) {
    setCamera(t);
    stepRipples(dt);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    // 1. the world upside down, for the water to mirror
    var rf = G.refl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, rf.fbo); gl.viewport(0, 0, rf.w, rf.h);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.clearColor(0.01, 0.01, 0.01, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawSky(cam.m, t); drawStone(cam.m, t, true);
    // 2. the world
    var fb = G.fb, target = fb.samples > 1 ? fb.ms : fb.fbo;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, fb.w, fb.h);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.clearBufferfv(gl.COLOR, 0, [0.012, 0.013, 0.014, 1]); gl.clearBufferfv(gl.COLOR, 1, [0.93, 0.925, 0.91, 1]);
    gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    drawSky(cam, t); drawStone(cam, t, false);
    // water
    var P = G.pWater, u = P.u; gl.useProgram(P.p); common(P, cam, t);
    gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform1f(u.u_waterZ, WATER); gl.uniform1f(u.u_half, HALF);
    gl.uniform2f(u.u_res, fb.w, fb.h); gl.uniform3fv(u.u_right, cam.r);
    var ff = Math.hypot(cam.f[0], cam.f[1]) || 1; gl.uniform3f(u.u_fwdFlat, cam.f[0] / ff, cam.f[1] / ff, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rf.col); gl.uniform1i(u.u_refl, 0);
    gl.uniform1f(u.u_ripOn, G.rip ? 1 : 0);
    if (G.rip) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.rip.t[G.rip.i]); gl.uniform1i(u.u_rip, 1); gl.uniform1f(u.u_ripPx, 1 / G.rip.size); }
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(G.quad); gl.drawArrays(gl.TRIANGLES, 0, 6);
    // marigolds
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    P = G.pFlower; u = P.u; gl.useProgram(P.p); common(P, cam, t);
    gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform1f(u.u_half, HALF);
    gl.uniform1f(u.u_ripOn, G.rip ? 1 : 0);
    if (G.rip) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.rip.t[G.rip.i]); gl.uniform1i(u.u_rip, 0); gl.uniform1f(u.u_ripPx, 1 / G.rip.size); }
    gl.bindVertexArray(G.flowers.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, G.flowers.n);
    // dust in the light
    gl.blendFunc(gl.ONE, gl.ONE);
    P = G.pDust; u = P.u; gl.useProgram(P.p);
    gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform3fv(u.u_eye, cam.eye); gl.uniform3fv(u.u_sun, sunDir());
    gl.uniform1f(u.u_time, t); gl.uniform1f(u.u_size, fb.h * 0.012 / cam.tanY); gl.uniform1f(u.u_water, WATER);
    gl.bindVertexArray(G.dust.vao); gl.drawArrays(gl.POINTS, 0, G.dust.n);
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
    // 3. to the screen: the model under the picture, the lens, the grain
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, view.w, view.h);
    P = G.pPost; u = P.u; gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb.col); gl.uniform1i(u.u_col, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fb.clay); gl.uniform1i(u.u_clay, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, fb.depth); gl.uniform1i(u.u_depth, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, bl.t[0]); gl.uniform1i(u.u_bloom, 3); gl.uniform1f(u.u_bloomK, CFG.bloom);
    gl.uniform2f(u.u_px, 1 / fb.w, 1 / fb.h);
    var k = view.w / (view.cssW || view.w);
    gl.uniform3f(u.u_rev, reveal.x * k, (view.cssH - reveal.y) * k, reveal.r * k);
    gl.uniform1f(u.u_time, t); gl.uniform1f(u.u_dim, api.dim || 0); gl.uniform1f(u.u_fade, api.fade || 0);
    gl.uniform1f(u.u_nf, cam.near); gl.uniform1f(u.u_grain, 0.03);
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
    scroll.tb = b;
    if (cov !== covered) { covered = cov; if (!covered) { kick(); } }
  }
  function loop(now) {
    if (!running) { return; }
    if (covered || hidden) { running = false; return; }
    var t = (now - t0) / 1000, dt = Math.min(0.1, t - lastT); lastT = t;
    var k = 1 - Math.exp(-dt * 3.2);
    ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k;
    var ks = 1 - Math.exp(-dt * 5);
    scroll.a += (scroll.ta - scroll.a) * ks; scroll.b += (scroll.tb - scroll.b) * ks;
    var max = Math.hypot(view.cssW, view.cssH) * 1.08;
    var want = reveal.target * max, kr = 1 - Math.exp(-dt * (reveal.target ? 2.6 : 4.2));
    reveal.r += (want - reveal.r) * kr; if (reveal.r < 0.5 && !reveal.target) { reveal.r = 0; }
    // now and then something touches the water by itself
    if (G.rip && Math.random() < dt * 0.35) { splats.push([0.15 + Math.random() * 0.7, 0.15 + Math.random() * 0.7, 0.012, 0.035 + Math.random() * 0.03]); }
    resize();
    frame(t, dt);
    // keep it smooth: draw fewer pixels on a slow card
    perf.acc += dt; perf.n++;
    if (perf.n >= 40) {
      var avg = perf.acc / perf.n; perf.acc = 0; perf.n = 0; api.ms = avg * 1000;
      if (avg > 0.024 && view.scale > 0.55) { view.scale *= 0.85; } else if (avg < 0.012 && view.scale < 1) { view.scale = Math.min(1, view.scale / 0.9); }
    }
    requestAnimationFrame(loop);
  }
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
    resize(); frame(t, o.dt == null ? 1 / 60 : o.dt);
  };
  api.camera = function () { return { eye: cam.eye, f: cam.f }; };

  // ------------------------------------------------------------------ start
  function loadFaces() {            // the model comes as text inside a small script: every web host serves that
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = BASE + 'world-data.js' + VER;
      s.onload = function () {
        var b64 = window.GREYROCK_WORLD_DATA; window.GREYROCK_WORLD_DATA = null;
        if (!b64) { rej(new Error('world data')); return; }
        var bin = atob(b64), n = bin.length, a = new Uint8Array(n);
        for (var i = 0; i < n; i++) { a[i] = bin.charCodeAt(i); }
        res(a.buffer);
      };
      s.onerror = function () { rej(new Error('world data')); };
      document.head.appendChild(s);
    });
  }
  var total = 5, done = 0;
  function step(p) { return p.then(function (v) { done++; api.progress = done / total; fire('greyrock:world-progress', api.progress); return v; }); }
  var lightName = Q.get('light') || (LITE ? 'light-2k.webp' : 'light.webp');
  var wants = [
    step(loadFaces()),
    step(Q.has('fake') ? Promise.resolve(null) : loadImage(BASE + lightName + VER).catch(function () { return null; })),
    step(loadImage(BASE + 'stone-a.webp' + VER)),
    step(loadImage(BASE + 'stone-b.webp' + VER)),
    step(Q.has('fake') ? Promise.resolve(null) : loadImage(BASE + 'sky.webp' + VER).catch(function () { return null; }))
  ];
  Promise.all(wants).then(function (r) {
    build({ bin: r[0], light: r[1], a: r[2], b: r[3], sky: r[4] });
    ready = true; api.mode = 'live'; t0 = performance.now();
    onScroll();
    if (STILL) { api.draw(0); } else { api.draw(0); kick(); }
    root.classList.add('world-live');
    fire('greyrock:hero-ready');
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
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); running = false; ready = false; still('context lost'); });
})();
