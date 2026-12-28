/* Greyrock Motion, website v09: one very small sound, two pebbles touching, when the pointer comes onto a link.
   The sound is made here, by arithmetic: there is no sound file and nothing to license.
   Computers only (a phone has no hover). Browsers keep every page silent until the first click or key press, so the
   sound begins after that. The round button in the bar turns it off, and the choice is remembered. */
(function (root) {
  'use strict';

  // ------------------------------------------------------------------ the sound itself
  function random(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* one pebble knock: sr samples a second, tune 1 = the middle stone. Returns 70 ms of sound, loudest point 1. */
  function pebble(sr, tune, seed) {
    var n = Math.round(sr * 0.07), a = new Float32Array(n), rnd = random(seed), i, k, q, t;
    // how a small hard stone rings: pitch (Hz), strength, how long it lasts (seconds)
    var ring = [[2950, 0.26, 0.0040], [4380, 0.62, 0.0031], [6050, 0.95, 0.0022], [7900, 1.00, 0.0017], [10300, 0.90, 0.0012], [12900, 0.45, 0.0008]];
    // stones never touch once: a second, softer contact follows
    var touch = [[0.0005, 1], [0.0005 + 0.0034 + 0.0012 * rnd(), 0.20]];
    for (k = 0; k < touch.length; k++) {
      var t0 = touch[k][0], amp = touch[k][1];
      for (q = 0; q < ring.length; q++) {
        var w = 2 * Math.PI * ring[q][0] * tune * (1 + 0.03 * (rnd() - 0.5)), ph = 6.283 * rnd(), g = amp * ring[q][1] * (k ? 0.7 + 0.6 * rnd() : 1), d = ring[q][2];
        for (i = Math.ceil(t0 * sr); i < n; i++) {
          t = i / sr - t0; if (t > d * 9) { break; }
          a[i] += g * Math.sin(w * t + ph) * Math.exp(-t / d) * (1 - Math.exp(-t / 0.00012));
        }
      }
      for (i = Math.ceil(t0 * sr); i < Math.min(n, (t0 + 0.004) * sr); i++) {      // the contact: a grain of noise, under a millisecond
        t = i / sr - t0; a[i] += amp * 1.1 * (rnd() * 2 - 1) * Math.exp(-t / 0.00038);
      }
    }
    // the well answers: very faint, gone in a twentieth of a second
    var lo = 0, hi = 0, prev = 0;
    for (i = Math.ceil(0.0022 * sr); i < n; i++) {
      t = i / sr; var x = rnd() * 2 - 1;
      lo += (x - lo) * 0.62; hi = 0.80 * (hi + lo - prev); prev = lo;
      a[i] += hi * 0.30 * Math.exp(-(t - 0.0022) / 0.0165) * (1 - Math.exp(-(t - 0.0022) / 0.0015));
    }
    var top = 0; for (i = 0; i < n; i++) { top = Math.max(top, Math.abs(a[i])); }
    var fade = Math.round(sr * 0.012);
    for (i = 0; i < n; i++) { a[i] /= top; if (n - 1 - i < fade) { a[i] *= (n - 1 - i) / fade; } }
    return a;
  }
  var STONES = [[1.00, 11], [1.10, 23], [0.91, 37], [1.04, 59]];      // Work, Studio, Contact, everything else
  if (typeof module !== 'undefined' && module.exports) { module.exports = { pebble: pebble, STONES: STONES }; return; }

  // ------------------------------------------------------------------ on the page
  var LOUD = 0.29;                                                     // the loudest point, 1 = as loud as the computer goes
  var api = root.GREYROCK_SOUND = { on: true, running: false, ticks: 0, pebble: pebble };
  var btn = document.getElementById('sound'), AC = root.AudioContext || root.webkitAudioContext;
  if (!AC || !matchMedia('(hover: hover) and (pointer: fine)').matches) { if (btn) { btn.hidden = true; } api.on = false; return; }
  var ctx = null, out = null, bufs = [], lastTick = 0, hot = null, mx = -1, my = -1, moved = 0, tried = false;
  try { if (localStorage.getItem('greyrock-sound') === 'off') { api.on = false; } } catch (err) {}

  function look() {
    if (!btn) { return; }
    btn.classList.toggle('is-on', api.on); btn.classList.toggle('is-awake', api.on && api.running);
    btn.setAttribute('aria-pressed', api.on ? 'true' : 'false');
    btn.title = !api.on ? 'Sound is off' : api.running ? 'Sound is on' : 'Sound starts with your first click';
  }
  function awake() { api.running = !!ctx && ctx.state === 'running'; look(); }
  function wake() {
    if (!api.on) { return; }
    if (!ctx) {
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch (err) { return; }
      out = ctx.createGain(); out.gain.value = LOUD; out.connect(ctx.destination);
      bufs = STONES.map(function (s) { var d = pebble(ctx.sampleRate, s[0], s[1]), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.getChannelData(0).set(d); return b; });
      ctx.onstatechange = awake;
    }
    if (ctx.state === 'suspended') { ctx.resume().then(awake, function () {}); }
    awake();
  }
  function tick(which, gain, x) {
    if (!api.on) { return false; }
    if (!ctx && !tried) { tried = true; wake(); }                      // some browsers already allow sound here (a visitor who comes back)
    if (!ctx || ctx.state !== 'running') { return false; }             // still asleep: stay silent, and do not save the sound up for later
    var now = performance.now(); if (now - lastTick < 45) { return false; }
    lastTick = now;
    var s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = bufs[which] || bufs[3]; s.playbackRate.value = 1 + (Math.random() - 0.5) * 0.05;
    g.gain.value = gain * (0.9 + Math.random() * 0.2); s.connect(g);
    if (ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.35, Math.min(0.35, ((x == null ? 0.5 : x) - 0.5) * 0.7)); g.connect(p); p.connect(out); }
    else { g.connect(out); }
    s.start(); api.ticks++;
    if (btn && btn.children[0] && btn.children[0].animate) {           // the little bars jump with it
      Array.prototype.forEach.call(btn.children, function (b, i) {
        b.animate([{ transform: 'scaleY(' + (0.5 + 0.5 * Math.random()) + ')' }, { transform: getComputedStyle(b).transform }], { duration: 260 + i * 40, easing: 'cubic-bezier(.2,.7,.2,1)' });
      });
    }
    return true;
  }
  api.tick = tick; api.wake = wake; api.graph = function () { return { ctx: ctx, out: out }; };

  // the first click, tap or key press lets the browser play sound
  ['pointerdown', 'keydown'].forEach(function (t) { document.addEventListener(t, function () { if (!api.running) { wake(); } }, { passive: true, capture: true }); });
  document.addEventListener('mousemove', function (e) { if (e.clientX !== mx || e.clientY !== my) { mx = e.clientX; my = e.clientY; moved = performance.now(); } }, { passive: true, capture: true });
  document.addEventListener('mouseover', function (e) {
    var a = e.target.closest ? e.target.closest('a, button') : null;
    if (a === hot) { return; }
    hot = a;
    if (!a || a === btn && !api.on) { return; }
    if (e.clientX !== mx || e.clientY !== my) { moved = performance.now(); }
    if (performance.now() - moved > 90) { return; }                    // the page slid under a resting pointer: no sound
    var word = a.getAttribute('data-stone');
    tick(word == null ? 3 : +word, a.classList.contains('row-link') || a.closest('.menu-list') ? 0.7 : 1, e.clientX / window.innerWidth);
  }, { passive: true });
  document.addEventListener('mouseleave', function () { hot = null; });
  if (btn) {
    btn.addEventListener('click', function () {
      api.on = !api.on;
      try { localStorage.setItem('greyrock-sound', api.on ? 'on' : 'off'); } catch (err) {}
      if (api.on) { wake(); setTimeout(function () { tick(0, 1, 0.8); }, 60); }
      look();
    });
  }
  document.addEventListener('visibilitychange', function () {
    if (!ctx) { return; }
    if (document.hidden) { ctx.suspend(); } else if (api.on) { ctx.resume(); }
  });
  look();
})(typeof window !== 'undefined' ? window : {});
