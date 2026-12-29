/* Greyrock Motion, front page (v15). Text and films come from content.js (window.GREYROCK).
   The stepwell behind the page is world.js; this file is the page on top of it.
   v13: the curtain goes up on the still picture as soon as that is there; the live 3D takes over when it is ready.
   The pictures of the work list are small and wait until the top of the page is shown. */
(function () {
  "use strict";
  var G = window.GREYROCK || {};
  var C = G.contact || {};
  var HM = G.home || {};
  var $ = function (id) { return document.getElementById(id); };
  var body = document.body, root = document.documentElement;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var narrow = function () { return window.innerWidth <= 760; };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function fill(id, text) { var n = $(id); if (n) { n.textContent = text || ""; n.hidden = !text; } }
  function play(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  function world() { return window.GREYROCK_WORLD || {}; }
  var wa = function (msg) { return "https://wa.me/" + (C.whatsapp || "") + (msg ? "?text=" + encodeURIComponent(msg) : ""); };

  /* ---------- the top ---------- */
  fill("hero-label", HM.label);
  fill("hero-top", HM.titleTop);
  fill("hero-bottom", HM.titleBottom);
  fill("hero-text", HM.text);
  fill("hero-cta", HM.cta);
  fill("hero-cta2", HM.cta2);

  /* ---------- the projects ---------- */
  var films = ((G.work || {}).films || []).filter(function (f) { return f.show && f.video; });
  films.forEach(function (f) { f.tall = f.format === "vertical"; f.thumb = small(f.poster, "-s"); });      // v13: a small copy of the poster, for the list on phones and the preview on computers

  var rows = $("rows");
  films.forEach(function (f, i) {
    var li = el("li", "row" + (f.tall ? " is-tall" : ""));
    var a = el(f.page ? "a" : "button", "row-link");
    if (f.page) { a.href = f.page; a.setAttribute("data-leave", ""); }
    else { a.type = "button"; }
    a.setAttribute("data-i", i);
    var fig = el("span", "row-fig");
    var img = el("img", "row-thumb"); img.setAttribute("data-src", f.thumb); img.alt = ""; img.loading = "lazy"; img.decoding = "async";
    fig.appendChild(img);
    var title = el("span", "row-title", f.title);
    var meta = el("span", "row-meta");
    meta.appendChild(el("span", "row-kind", f.kind || ""));
    meta.appendChild(el("span", "row-label", [f.label, f.year].filter(Boolean).join(", ")));
    a.appendChild(fig); a.appendChild(title); a.appendChild(meta);
    a.setAttribute("aria-label", f.title + ". " + (f.kind || "") + (f.page ? ". Opens the project page." : ". Plays the film."));
    li.appendChild(a); rows.appendChild(li);
    if (!f.page) a.addEventListener("click", function () { openPlayer(f); });
  });
  $("work-count").textContent = films.length + " projects";
  /* v13: the list's pictures wait until the top of the page is shown (or the visitor moves on), so they never hold up the first picture */
  var thumbsIn = false;
  function loadThumbs() {
    if (thumbsIn) return; thumbsIn = true;
    Array.prototype.forEach.call(rows.querySelectorAll("img[data-src]"), function (im) { im.src = im.getAttribute("data-src"); im.removeAttribute("data-src"); });
    peekVids.forEach(function (v, i) { v.poster = films[i].thumb; });
  }
  ["greyrock:world-live", "greyrock:world-still"].forEach(function (n) { document.addEventListener(n, function () { setTimeout(loadThumbs, 400); }, { once: true }); });
  ["scroll", "pointerdown", "keydown"].forEach(function (n) { window.addEventListener(n, loadThumbs, { once: true, passive: true }); });
  rows.addEventListener("mouseover", loadThumbs, { once: true });

  /* ---------- studio and contact ---------- */
  var S = G.studio || {}, SV = G.services || {}, CS = G.contactSection || {};
  fill("studio-title", S.heading || "The studio");
  fill("studio-lead", S.lead);
  fill("studio-text", S.text);
  fill("makes-title", SV.heading);
  (SV.items || []).forEach(function (s) {
    var d = el("div", "make");
    d.appendChild(el("dt", "", s.title)); d.appendChild(el("dd", "", s.text));
    $("makes").appendChild(d);
  });
  fill("makes-also", SV.also);
  fill("contact-top", CS.titleTop || "Have a project");
  fill("contact-bottom", CS.titleBottom || "coming up?");
  fill("contact-line", CS.line);
  fill("contact-reply", C.replyLine);
  $("contact-wa").href = wa("Hello Greyrock Motion. I have a project coming up.");
  $("contact-mail").href = "mailto:" + (C.email || "");
  $("menu-wa").href = wa("Hello Greyrock Motion.");
  $("menu-mail").href = "mailto:" + (C.email || "");
  $("menu-ig").href = "https://instagram.com/" + (C.instagram || "");
  $("foot-ig").href = "https://instagram.com/" + (C.instagram || "");
  $("foot-ig").textContent = "@" + (C.instagram || "");
  $("foot-cities").textContent = ((G.footer || {}).cities || []).join(" and ");
  $("foot-year").textContent = "\u00A9" + ((G.footer || {}).year || "2026") + " Greyrock Motion";

  /* ---------- words that roll over into the italic, letter by letter, when pointed at ---------- */
  function roll(node) {
    var word = (node.textContent || "").trim();
    if (!word) return;
    var host = node.closest("a, button") || node;
    host.setAttribute("aria-label", word);
    var box = el("span", "roll"); node.textContent = ""; node.appendChild(box); node = box;
    node.style.setProperty("--d", Math.min(24, 230 / word.length).toFixed(1) + "ms");
    ["roll-a", "roll-b"].forEach(function (cls) {
      var w = el("span", cls); w.setAttribute("aria-hidden", "true");
      word.split("").forEach(function (c, i) {
        var s = el("i", "", c === " " ? "\u00A0" : c); s.style.setProperty("--i", i); w.appendChild(s);
      });
      node.appendChild(w);
    });
    // letters set one by one lose their kerning: give each the room it has in the whole word
    var wide = 0;
    ["roll-a", "roll-b"].forEach(function (cls, f) {
      var w = node.children[f], probe = el("span", "roll-probe", word), r = document.createRange(), size = parseFloat(getComputedStyle(w).fontSize), x = [], k;
      w.appendChild(probe);
      for (k = 0; k < word.length; k++) { r.setStart(probe.firstChild, k); r.setEnd(probe.firstChild, k + 1); x.push(r.getBoundingClientRect().left); }
      x.push(probe.getBoundingClientRect().right); w.removeChild(probe);
      if (!f) { wide = x[word.length] - x[0]; }                         // a long italic is set a little smaller, so it stays inside its button
      else { w.style.fontSize = Math.min(1.2, 1.2 * wide * 1.07 / (x[word.length] - x[0])).toFixed(3) + "em"; }
      for (k = 0; k < word.length; k++) { w.children[k].style.width = ((x[k + 1] - x[k]) / size).toFixed(4) + "em"; }
    });
  }
  if (!calm) {
    var toRoll = Array.prototype.slice.call(document.querySelectorAll("[data-roll]"));
    var fontsIn = document.fonts && document.fonts.load ? (function (cs) { return Promise.all([document.fonts.load("450 16px " + cs.getPropertyValue("--sans")), document.fonts.load("italic 400 20px " + cs.getPropertyValue("--serif-small"))]); })(getComputedStyle(root)) : Promise.resolve();
    fontsIn.then(function () { toRoll.forEach(roll); }, function () {});
  }

  /* ---------- the wheel glides on computers; phones and trackpads' own momentum stay as they are ---------- */
  var glide = null;
  if (fine && !calm) {
    glide = (function () {
      var target = window.scrollY, pos = target, moving = false, locked = false, last = 0;
      function max() { return Math.max(0, root.scrollHeight - window.innerHeight); }
      function tick(now) {
        if (!moving) return;
        var dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000)); last = now;
        pos += (target - pos) * (1 - Math.exp(-dt * 7.5));       // the same glide on a fast and a slow screen
        if (Math.abs(target - pos) < 0.4) { pos = target; moving = false; }
        window.scrollTo(0, pos);
        if (moving) requestAnimationFrame(tick);
      }
      function go() { if (!moving) { moving = true; last = performance.now(); requestAnimationFrame(tick); } }
      window.addEventListener("wheel", function (e) {
        if (locked || e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        e.preventDefault();
        var d = e.deltaY * (e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? window.innerHeight : 1);
        if (!moving) { pos = target = window.scrollY; }
        target = Math.max(0, Math.min(max(), target + d * 0.95));
        go();
      }, { passive: false });
      // the scrollbar, the keys and find-in-page move the page themselves: follow them, do not fight them
      window.addEventListener("scroll", function () { if (!moving) { pos = target = window.scrollY; } }, { passive: true });
      window.addEventListener("keydown", function (e) {
        if (/^(Arrow|Page|Home|End| $)/.test(e.key)) { moving = false; }
      });
      return {
        to: function (y, instant) {
          target = Math.max(0, Math.min(max(), y));
          if (instant) { pos = target; moving = false; window.scrollTo(0, pos); return; }
          if (!moving) { pos = window.scrollY; }
          go();
        },
        lock: function (on) { locked = on; if (on) { moving = false; } }
      };
    })();
  }
  function goTo(target) {
    var n = typeof target === "string" ? document.querySelector(target) : target;
    var y = target === 0 ? 0 : (n ? n.getBoundingClientRect().top + window.scrollY : 0);
    if (glide) { glide.to(y); return; }
    window.scrollTo({ top: y, behavior: calm ? "auto" : "smooth" });
  }
  function hold(on) {                                   // a layer is open: the page behind stays put
    body.classList.toggle("has-layer", on);
    root.style.overflow = on ? "hidden" : "";
    if (glide) glide.lock(on);
  }

  /* ---------- the flight (v11): Contact lies in another room of the same place. A click flies the eye there, through the arch;
     the words we leave stay behind in the space and fade, the page changes over while they are gone, the new words come up one by one. ---------- */
  var flying = null, D_WELL = 6.5, D_HALL = 9;                    // how far in front of the resting eye the words stand, in metres
  var WORDS = {
    top: ["#hero-label", "#hero-title", "#hero-text", "#hero-cta", "#hero-cta2"],
    contact: ["#contact-title", "#contact-line", "#contact-wa", "#contact-mail", "#contact-reply", "#contact .foot"]
  };
  function ramp(x, a, b) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function top(n) { return n.getBoundingClientRect().top + window.scrollY; }
  function sections() {                                          // what of the page can be seen now
    return ["top", "work", "studio", "contact"].map($).filter(function (n) { var r = n.getBoundingClientRect(); return r.bottom > 1 && r.top < window.innerHeight - 1; });
  }
  function sheet(n) {                                            // a part of the page that will be carried: turn it about the middle of the picture
    var box = n.id === "top" ? n.querySelector(".hero-copy") : n.id === "contact" ? $("contact-in") : n;
    box.style.transform = "none"; var r = box.getBoundingClientRect(), v = world().size();
    box.style.transformOrigin = (v.w / 2 - r.left).toFixed(2) + "px " + (v.h / 2 - r.top).toFixed(2) + "px";
    box.style.willChange = "transform, opacity";
    return box;
  }
  function tidy(n) { if (n) ["transform", "transformOrigin", "willChange", "opacity", "visibility"].forEach(function (k) { n.style[k] = ""; }); }
  function block(e) { if (e.type !== "keydown" || /^(Arrow|Page|Home|End| $)/.test(e.key)) { e.preventDefault(); } }
  function hush(on) {                                            // no scrolling while the eye is on its way
    ["wheel", "touchmove", "keydown"].forEach(function (t) { (on ? window.addEventListener : window.removeEventListener).call(window, t, block, { passive: false, capture: true }); });
    if (glide) glide.lock(on);
  }
  // to: "contact", or a height on the page (0 = the top). Returns false when it cannot fly: then the page simply scrolls.
  function fly(to, after) {
    var W = world(), hall = to === "contact", h = window.innerHeight, y = hall ? top($("contact")) : to;
    if (flying || calm || !W.fly || W.hall !== "ready" || W.mode !== "live") return false;
    var a = Math.min(1, Math.max(0, y / (h * 0.95)));
    var sec = W.fly(hall ? "hall" : "well", { a: a, done: land });
    if (!sec) return false;
    var F = flying = { sec: sec, hall: hall, y: y, pale: !hall && y < h * 0.46, over: false, after: after, out: sections(), words: null, sheet: null };
    F.leave = F.out.filter(function (n) { return n.id !== "studio"; }).map(sheet);            // the studio's stone sheet just dissolves
    body.classList.add("is-flying"); body.classList.remove("is-tucked"); hush(true);
    if (!W.testing) F.safe = setTimeout(land, sec * 1000 + 1500);     // if the picture stops (card lost, computer asleep) the page must not
    return true;
  }
  function flightStep() {
    var F = flying, W = world(); if (!F) return;
    var x = W.way.x || 0, from = F.hall ? 0 : 1;
    if (!F.over) {
      var css = W.carry(from, from ? D_HALL : D_WELL), o = 1 - ramp(x, 0.17, 0.38);
      F.out.forEach(function (n) {
        if (n.id === "studio") { n.style.opacity = (1 - ramp(x, 0, 0.17)).toFixed(3); return; }
        if (n.id === "contact") { var low = (1 - ramp(x, 0, 0.2)).toFixed(3); n.querySelector(".foot").style.opacity = low; n.style.setProperty("--deep", low); }
        else if (n.id === "work") { n.style.opacity = o.toFixed(3); }
      });
      F.leave.forEach(function (n) { if (n.id !== "work") { n.style.opacity = o.toFixed(3); } if (css) { n.style.transform = css; } else { n.style.opacity = "0"; } });
      if (x > 0.39) changeOver();
    } else {
      var css2 = W.carry(F.hall ? 1 : 0, F.hall ? D_HALL : D_WELL);
      if (F.sheet && css2) F.sheet.style.transform = css2;
      F.words.forEach(function (n, i) { var t = 0.665 + i * 0.026; n.style.opacity = ramp(x, t, t + 0.17).toFixed(3); });
      if (F.hall) contact.style.setProperty("--deep", ramp(x, 0.6, 0.95).toFixed(3));
    }
    body.classList.toggle("is-hall", F.hall ? x > 0.3 : x < 0.55 || F.pale);      // dark words in the bar over pale stone and mist
  }
  function changeOver() {                                          // nothing of the old page can be seen any more: go to the new part of it, unseen
    var F = flying; F.over = true;
    F.out.forEach(tidy); F.leave.forEach(tidy); tidy(document.querySelector("#contact .foot"));
    lastY = F.y; if (glide) glide.to(F.y, true); else window.scrollTo(0, F.y);
    if (F.hall) { F.y = top($("contact")); window.scrollTo(0, F.y); }
    onScroll();
    var seen = sections(), main = F.hall ? $("contact") : (seen.filter(function (n) { return n.id === "top"; })[0] && F.y < window.innerHeight * 0.3 ? $("top") : null);
    F.sheet = main ? sheet(main) : null;
    F.words = main ? WORDS[main.id].map(function (q) { return document.querySelector(q); }) : seen;
    F.words.forEach(function (n) { n.style.opacity = "0"; });
    contact.style.setProperty("--deep", "0");
  }
  function land() {
    var F = flying; if (!F) return;
    clearTimeout(F.safe);
    if (!F.over) changeOver();
    F.words.forEach(function (n) { n.style.opacity = ""; }); tidy(F.sheet); contact.style.removeProperty("--deep");
    // the words that were still coming up finish by themselves
    flying = null; hush(false); manual(F.hall);                     // only the hall needs its own Back button
    body.classList.remove("is-flying"); lastY = window.scrollY; onScroll();
    document.dispatchEvent(new Event("greyrock:landed"));
    if (F.after) F.after();
  }
  document.addEventListener("greyrock:frame", flightStep);

  // the address, and the browser's own Back button: it flies back to where you came from
  function manual(on) { try { history.scrollRestoration = on ? "manual" : "auto"; } catch (err) {} }
  function setHash(id, push) {
    var url = id === "#top" ? location.pathname + location.search : id;
    if (!history.replaceState) return;
    if (push) { manual(true); history.replaceState({ y: window.scrollY }, ""); history.pushState({ y: 0 }, "", url); manual(true); }
    else { if (id !== "#contact") manual(false); history.replaceState(null, "", url); }
  }
  window.addEventListener("popstate", function (e) {
    var toHall = location.hash === "#contact", y = e.state && e.state.y;
    if (toHall ? fly("contact") : (world().way && world().way.place === 1 && fly(typeof y === "number" ? y : 0))) return;
    if (history.scrollRestoration === "manual") {                    // it could not fly: just be there
      var n = toHall ? $("contact") : null, to = n ? top(n) : (typeof y === "number" ? y : 0);
      if (glide) glide.to(to, true); else window.scrollTo(0, to);
    }
  });
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute("href");
    var n = id.length > 1 && document.querySelector(id);
    if (!n) return;
    e.preventDefault();
    if (flying) return;
    var late = menuOpen ? 260 : 0; if (menuOpen) closeMenu();           // from the menu: let it slide away first
    var keys = e.detail === 0;                                         // opened with the keyboard: the focus comes along
    function there() { if (keys) { n.setAttribute("tabindex", "-1"); n.focus({ preventScroll: true }); } }
    setTimeout(function () {
      var here = world().way ? world().way.place : 0, ok = false;
      if (id === "#contact" && !here) { ok = fly("contact", there); if (ok) setHash(id, true); }
      else if (here && (id === "#top" || id === "#work")) { ok = fly(id === "#top" ? 0 : top(n), there); if (ok) setHash(id); }
      if (!ok) { goTo(id === "#top" ? 0 : n); setHash(id); there(); }
    }, late);
  });

  /* ---------- opening (v13): the curtain goes up on the first picture there is ----------
     A small script in index.html lifts the curtain without waiting for any file (GREYROCK_OPEN): 1.5 s after the page
     began, or when the styles are in, whichever is later. A fast computer has the live 3D by then and the page opens on it,
     as before. Everyone else sees the still picture first (a soft one that comes with the styles, then the sharp one), and
     the live picture fades in over it when it is ready. This file brings the words in. */
  var O = window.GREYROCK_OPEN;
  if (!O) {                                                           // the small script did not run: the same here
    O = window.GREYROCK_OPEN = { lift: 0, late: false, words: 0 };
    O.up = function () {
      if (O.lift) return;
      O.lift = performance.now(); O.late = world().mode !== "live";
      if (O.late) body.classList.add("is-late");
      body.classList.remove("is-loading"); document.dispatchEvent(new Event("greyrock:opening"));
    };
    O.go = function () { var w = 650 - performance.now(); if (w > 0) setTimeout(O.up, w); else O.up(); };
    setTimeout(O.up, calm ? 0 : Math.max(0, 1500 - performance.now()));
  }
  var opened = false, tallPic = window.matchMedia("(max-aspect-ratio: 4/5)").matches;
  (function () {                                                      // the sharp still picture: world.js waits for it on phones and slow lines
    var im = new Image(), over = false;
    function ok() { if (over) return; over = true; window.GREYROCK_FIRST = performance.now(); document.dispatchEvent(new Event("greyrock:first-picture")); }
    im.onload = function () { (im.decode ? im.decode() : Promise.resolve()).then(ok, ok); };
    im.onerror = ok;
    im.src = "assets/world/" + (tallPic ? "poster-tall-s.jpg?v=13" : "poster-wide.jpg?v=11");      // the same addresses as in index.html and home.css
    setTimeout(ok, 3500);
  })();
  var typeIn = new Promise(function (res) {                           // the heading's typefaces, but never longer than 0.6 s from here
    var F = document.fonts, cs = getComputedStyle(root);
    if (!F || !F.load) { res(); return; }
    Promise.all([F.load("450 16px " + (cs.getPropertyValue("--sans") || "sans-serif")), F.load("italic 300 40px " + (cs.getPropertyValue("--serif") || "serif"))]).then(res, res);
    setTimeout(res, 600);
  });
  document.addEventListener("greyrock:world-progress", function (e) {
    var f = $("curtain-fill"); if (f) f.style.transform = "scaleX(" + Math.max(0.04, +e.detail || 0) + ")";
  });
  // the line under the heading says what is true at the moment: "built and lit by us" over the still picture,
  // "your screen is drawing it right now" once the live picture is there
  function heroRoom() {                                               // room for the longer of the two, so the change never moves the buttons
    var n = $("hero-text"); if (!n || !HM.textStill || !n.style) return;
    var was = n.textContent, a, b; n.style.minHeight = "";
    n.textContent = HM.text; a = n.offsetHeight; n.textContent = HM.textStill; b = n.offsetHeight; n.textContent = was;
    n.style.minHeight = Math.max(a, b) + "px";
  }
  function heroLine(live, soft) {
    var n = $("hero-text"), want = live ? HM.text : (HM.textStill || HM.text);
    if (!n || n.textContent === want) return;
    if (!soft) { fill("hero-text", want); return; }
    n.classList.add("is-swap");
    setTimeout(function () { n.textContent = want; n.classList.remove("is-swap"); }, 260);
  }
  function wordsIn() {
    if (opened) return; opened = true;
    heroLine(world().mode === "live");
    if (world().mode !== "live" && world().mode !== "still") {         // the live picture is still on its way: the line will change
      heroRoom(); window.addEventListener("resize", heroRoom, { passive: true });
    }
    body.classList.add("is-in");
    O.words = performance.now();
    document.dispatchEvent(new Event("greyrock:opened"));
  }
  function lifted() { typeIn.then(function () { setTimeout(wordsIn, calm ? 0 : Math.max(0, 520 - (performance.now() - O.lift))); }); }
  if (O.lift) lifted(); else document.addEventListener("greyrock:opening", lifted, { once: true });
  // the 3D is live (the page opens on it), or it is certain that the still stays (nothing to wait for)
  document.addEventListener("greyrock:hero-ready", function () { O.go(); }, { once: true });
  document.addEventListener("greyrock:world-live", function () { if (opened) heroLine(true, true); });
  document.addEventListener("greyrock:world-still", function () {
    if (opened) heroLine(false, true);
    if (tallPic) {                                                    // the still stays: phones get the sharp one now
      var im = new Image(); im.onload = function () { root.classList.add("still-sharp"); }; im.src = "assets/world/poster-tall.jpg?v=11";
    }
  });

  /* v13: the contact hall's still picture is only fetched when it is needed: near the end of the page, while the live hall is not there */
  (function () {
    var end = $("contact"), io = null;
    function want() { root.classList.add("need-hall-pic"); if (io) io.disconnect(); }
    function near() { return end.getBoundingClientRect().top < window.innerHeight * 2.5; }
    if (!("IntersectionObserver" in window)) { want(); return; }
    io = new IntersectionObserver(function (list) {
      if (list.some(function (en) { return en.isIntersecting; }) && !root.classList.contains("hall-live")) want();
    }, { rootMargin: "150% 0px" });
    io.observe(end);
    document.addEventListener("greyrock:world-still", function () { if (near()) want(); });
  })();

  /* leaving for another page: the curtain comes down first */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-leave]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || calm) return;
    e.preventDefault();
    body.classList.add("is-leaving");
    setTimeout(function () { window.location.href = a.href; }, 660);
  });
  window.addEventListener("pageshow", function (e) { if (e.persisted) body.classList.remove("is-leaving"); });

  /* ---------- the switch: the finished place, or the 3D model under it ---------- */
  var sw = $("view-switch"), swBtns = sw ? Array.prototype.slice.call(sw.querySelectorAll("button")) : [], modelOn = false;
  function measureSwitch() {
    if (!sw || swBtns.length < 2) return;
    sw.style.setProperty("--w0", swBtns[0].offsetWidth + "px");
    sw.style.setProperty("--x1", swBtns[0].offsetWidth + "px");
    sw.style.setProperty("--w1", swBtns[1].offsetWidth + "px");
  }
  function showModel(on) {
    modelOn = on;
    if (!sw) return;
    sw.classList.toggle("is-model", on);
    swBtns.forEach(function (b) {
      var me = (b.getAttribute("data-view") === "model") === on;
      b.classList.toggle("is-on", me); b.setAttribute("aria-pressed", me ? "true" : "false");
    });
  }
  swBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      var on = b.getAttribute("data-view") === "model", r = b.getBoundingClientRect();
      if (world().model) world().model(on, r.left + r.width / 2, r.top + r.height / 2);
      showModel(on);
    });
  });
  document.addEventListener("greyrock:model", function (e) { showModel(!!(e.detail && e.detail.on)); });
  measureSwitch();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureSwitch);
  window.addEventListener("resize", measureSwitch);

  /* ---------- the bar: dark words over the stone, tucked away while scrolling down ---------- */
  var lastY = 0, studio = $("studio"), heroTop = $("top"), contact = $("contact"), inHall = false;
  var links = Array.prototype.slice.call(document.querySelectorAll(".bar-links a"));
  function onScroll() {
    var y = window.scrollY, h = window.innerHeight;
    var st = studio.getBoundingClientRect();
    body.classList.toggle("is-on-light", !flying && st.top < 44 && st.bottom > 44);
    if (!flying) {
      var ct = contact.getBoundingClientRect().top;
      body.classList.toggle("is-hall", ct < 44);                  // the contact hall is pale too
      if (ct < 44) { inHall = true; body.classList.remove("is-tucked"); }
      else if (ct > h && inHall) { inHall = false; if (location.hash === "#contact") { manual(false); setHash("#top"); } }       // scrolled away from it: the address follows
    }
    body.classList.toggle("is-pale", !flying && y < h * 0.46);             // the top of the page stands in pale mist, then in sunlit stone: dark words there
    if (heroTop) {                                              // the big words fade while the mist clears and the eye goes down to the water
      var gone = Math.min(1, Math.max(0, (y / h - 0.16) / 0.4)); gone = gone * gone * (3 - 2 * gone);
      heroTop.style.opacity = gone > 0.001 ? (1 - gone).toFixed(3) : "";
    }
    var past = y > h * 0.5;
    body.classList.toggle("is-past-hero", past);
    if (past && modelOn && world().model) { world().model(false); showModel(false); }
    if (y > h * 0.9 && y > lastY + 2 && !menuOpen && !flying && !body.classList.contains("is-hall")) body.classList.add("is-tucked");
    if (y < lastY - 2 || y < h * 0.9) body.classList.remove("is-tucked");
    lastY = y;
    var here = "";
    ["#work", "#studio", "#contact"].forEach(function (id) { var s = document.querySelector(id); if (s && s.getBoundingClientRect().top < h * 0.45) here = id; });
    links.forEach(function (a) { a.classList.toggle("is-here", a.getAttribute("href") === here); });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });

  /* ---------- pointer: the ring, the floating preview over the work list, buttons that lean in ---------- */
  var peek = $("peek"), peekIn = $("peek-in"), peekLabel = $("peek-label"), cursor = $("cursor");
  var peekVids = [], mx = -200, my = -200, px = -200, py = -200, cx = -200, cy = -200, peekOn = false, tilt = 0, snap = null;
  if (fine && !calm) {
    films.forEach(function (f) {
      var v = el("video"); v.muted = true; v.loop = true; v.playsInline = true; v.preload = "none";
      v.setAttribute("data-src", f.preview || f.video);
      peekIn.appendChild(v); peekVids.push(v);
    });
    rows.addEventListener("mouseover", function (e) {
      var a = e.target.closest(".row-link"); if (!a) return;
      var i = +a.getAttribute("data-i"), f = films[i];
      peekVids.forEach(function (v, k) {
        if (k === i) {
          if (!v.src) v.src = v.getAttribute("data-src");
          if (!v.classList.contains("is-current")) { try { v.currentTime = 0; } catch (err) {} }
          v.classList.add("is-current"); play(v);
        } else { v.classList.remove("is-current"); v.pause(); }
      });
      peek.classList.toggle("is-tall", f.tall);
      peekLabel.textContent = f.page ? "Open" : "Play";
      if (!peekOn) { px = mx; py = my; }
      peek.classList.add("is-on"); peekOn = true; cursor.classList.remove("is-on");
    });
    rows.addEventListener("mouseleave", function () {
      peek.classList.remove("is-on"); peekOn = false; cursor.classList.add("is-on");
      peekVids.forEach(function (v) { v.pause(); });
    });
    var magnets = Array.prototype.slice.call(document.querySelectorAll("[data-magnet]"));
    document.addEventListener("mousemove", function (e) {
      mx = e.clientX; my = e.clientY;
      if (!peekOn) cursor.classList.add("is-on");
      var hot = e.target.closest && e.target.closest("a, button");
      cursor.classList.toggle("is-dark", !!e.target.closest && (!!e.target.closest(".studio") || root.classList.contains("is-model") || body.classList.contains("is-pale") || body.classList.contains("is-hall")));
      var word = hot && hot.closest(".bar-links, .sound-btn") ? hot : null;
      cursor.classList.toggle("is-away", !!hot && !word);                 // every other button answers by itself
      if (word !== snap) {                                 // the ring fits itself round the word
        snap = word;
        var d = word ? Math.round(word.getBoundingClientRect().width + 24) : 0;
        cursor.style.width = cursor.style.height = d ? d + "px" : ""; cursor.style.margin = d ? (-d / 2) + "px 0 0 " + (-d / 2) + "px" : "";
      }
      magnets.forEach(function (m) {
        var r = m.getBoundingClientRect(), dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2);
        var near = Math.abs(dx) < r.width / 2 + 36 && Math.abs(dy) < r.height / 2 + 30;
        m.style.transition = near ? "background .35s, color .35s, border-color .35s, transform .18s ease-out" : "background .35s, color .35s, border-color .35s, transform .7s cubic-bezier(.2,.75,.15,1)";
        m.style.transform = near ? "translate(" + (dx * 0.22).toFixed(1) + "px," + (dy * 0.32).toFixed(1) + "px)" : "";
      });
    }, { passive: true });
    document.addEventListener("mousedown", function () { cursor.classList.add("is-down"); });
    document.addEventListener("mouseup", function () { cursor.classList.remove("is-down"); });
    document.addEventListener("mouseleave", function () { cursor.classList.remove("is-on"); });
    var lastT = performance.now(), sx = 0, sy = 0;
    (function loop(now) {
      var dt = Math.min(0.05, Math.max(0.001, ((now || performance.now()) - lastT) / 1000)); lastT = now || performance.now();
      var kp = 1 - Math.exp(-dt * 9), kc = 1 - Math.exp(-dt * (snap ? 13 : 21)), ox = px, ocx = cx, ocy = cy, tx = mx, ty = my;
      px += (mx - px) * kp; py += (my - py) * kp;
      if (snap) { var r = snap.getBoundingClientRect(); tx = r.left + r.width / 2 + (mx - r.left - r.width / 2) * 0.12; ty = r.top + r.height / 2 + (my - r.top - r.height / 2) * 0.12; }
      cx += (tx - cx) * kc; cy += (ty - cy) * kc;
      tilt += (Math.max(-8, Math.min(8, (px - ox) * 0.0092 / dt)) - tilt) * (1 - Math.exp(-dt * 7.6));
      // the ring stretches along its way, like a drop
      var ks = 1 - Math.exp(-dt * 16);
      sx += ((cx - ocx) / dt - sx) * ks; sy += ((cy - ocy) / dt - sy) * ks;
      var sp = Math.sqrt(sx * sx + sy * sy), st = Math.min(0.55, sp / 3600), an = sp > 30 ? Math.atan2(sy, sx) : 0;
      peek.style.transform = "translate(" + px.toFixed(1) + "px," + py.toFixed(1) + "px)";
      peekIn.style.setProperty("--tilt", tilt.toFixed(2) + "deg");
      cursor.style.transform = "translate(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px) rotate(" + an.toFixed(3) + "rad) scale(" + (1 + st).toFixed(3) + "," + (1 / (1 + st * 0.85)).toFixed(3) + ")";
      requestAnimationFrame(loop);
    })();
  }

  /* ---------- full-screen menu ---------- */
  var menu = $("menu"), menuList = $("menu-list"), menuFilms = $("menu-films"), menuOpen = false, menuVids = [];
  function addMenuItem(label, href, small, film, leave, f) {
    var li = el("li"), a = el("a", "", label); a.href = href;
    if (leave) a.setAttribute("data-leave", "");
    if (small) a.appendChild(el("small", "", small));
    li.style.setProperty("--i", menuList.children.length);
    li.appendChild(a); menuList.appendChild(li);
    menuList.style.setProperty("--n", menuList.children.length);                 // the type size follows the number of lines, so the list fits
    if (film && fine && !narrow()) {
      var v = el("video"); v.muted = true; v.loop = true; v.playsInline = true; v.preload = "none";
      v.setAttribute("data-src", film); if (f && f.tall) v.className = "is-tall";
      menuFilms.appendChild(v); menuVids.push(v);
      var show = function () {
        menuVids.forEach(function (o) { if (o !== v) { o.classList.remove("is-current"); o.pause(); } });
        if (!v.src) v.src = v.getAttribute("data-src");
        v.classList.add("is-current"); play(v);
      };
      a.addEventListener("mouseenter", show); a.addEventListener("focus", show);
    }
    a.addEventListener("click", function (e) {
      if (f && !f.page) { e.preventDefault(); e.stopPropagation(); closeMenu(); openPlayer(f); }
    });
  }
  films.forEach(function (f) { addMenuItem(f.title, f.page || "#work", f.kind, f.preview || f.video, !!f.page, f); });
  addMenuItem("The studio", "#studio", "", "", false, null);
  addMenuItem("Contact", "#contact", "", "", false, null);
  menuList.addEventListener("mouseleave", function () { menuVids.forEach(function (v) { v.classList.remove("is-current"); v.pause(); }); });

  var lastFocus = null;
  function openMenu() {
    lastFocus = document.activeElement;
    menu.hidden = false; menuOpen = true; $("menu-open").setAttribute("aria-expanded", "true");
    body.classList.remove("is-tucked");
    requestAnimationFrame(function () { requestAnimationFrame(function () { menu.classList.add("is-open"); }); });
    hold(true);
    setTimeout(function () { var f = menuList.querySelector("a"); if (f) f.focus({ preventScroll: true }); }, 300);
  }
  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false; $("menu-open").setAttribute("aria-expanded", "false");
    menu.classList.remove("is-open"); menu.classList.add("is-closing");
    menuVids.forEach(function (v) { v.classList.remove("is-current"); v.pause(); });
    hold(playerOpen);
    setTimeout(function () { menu.classList.remove("is-closing"); menu.hidden = true; }, calm ? 0 : 860);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $("menu-open").addEventListener("click", openMenu);
  $("menu-close").addEventListener("click", closeMenu);

  /* ---------- film player ---------- */
  var player = $("player"), frame = $("player-frame"), stage = $("player-stage"), playerOpen = false;

  /* stills: a strip beside the film (under it on phones). One opens in the film's place; the arrow keys, a click or a swipe go on to the next */
  var stillBox = $("player-still"), strip = $("player-strip"), set = null;      // set.at: the still on view, -1 = the film itself
  function small(src, tag) { return src.replace(/\.jpg$/i, tag + ".jpg"); }
  function buildStrip(f, poster) {
    var list = f.stills || []; set = null;
    strip.innerHTML = ""; stillBox.innerHTML = "";
    player.classList.remove("is-still"); player.classList.toggle("has-stills", list.length > 0);
    strip.hidden = stillBox.hidden = !list.length;
    if (!list.length) return;
    set = { f: f, list: list, names: f.stillNames || [], at: -1 };
    [-1].concat(list.map(function (s, i) { return i; })).forEach(function (i) {
      var b = el("button", "strip-btn" + (i < 0 ? " is-film" : "")), t = el("img");
      b.type = "button"; t.src = i < 0 ? poster : small(list[i], "-thumb"); t.alt = "";
      b.setAttribute("aria-label", i < 0 ? "The film" : "Still " + (i + 1) + " of " + list.length + (set.names[i] ? ". " + set.names[i] : ""));
      b.appendChild(t); b.addEventListener("click", function () { showStill(i); }); strip.appendChild(b);
    });
    markStrip();
  }
  function markStrip() {
    Array.prototype.forEach.call(strip.children, function (b, k) {
      var on = k === set.at + 1;
      b.classList.toggle("is-on", on); if (on) { b.setAttribute("aria-current", "true"); } else { b.removeAttribute("aria-current"); }
      if (on && strip.scrollWidth > strip.clientWidth) { strip.scrollTo({ left: b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: calm ? "auto" : "smooth" }); }
    });
  }
  function stillImg(src) {
    var im = el("img"); im.alt = ""; im.decoding = "async"; im.draggable = false;
    im.sizes = Math.ceil(stillBox.clientWidth || window.innerWidth) + "px";
    im.srcset = small(src, "-m") + " 1280w, " + src + " 2560w"; im.src = src;
    return im;
  }
  function showStill(i) {
    if (!set) return;
    var n = set.list.length, v = frame.querySelector("video");
    i = i < -1 ? n - 1 : i >= n ? -1 : i; set.at = i;
    player.classList.toggle("is-still", i >= 0);
    if (i < 0) {
      $("player-line").textContent = lineOf(set.f);
      if (v) { if (v.ended) v.currentTime = 0; play(v); }
    } else {
      if (v) v.pause();
      $("player-line").textContent = (set.names[i] ? set.names[i] + ", " : "Still ") + (i + 1) + " of " + n;
      var im = stillImg(set.list[i]), old = Array.prototype.slice.call(stillBox.children);
      im.alt = set.f.title + ". " + (set.names[i] || "Still " + (i + 1));
      im.style.backgroundImage = "url(" + small(set.list[i], "-thumb") + ")";       // the small picture stands in until the big one is there
      stillBox.appendChild(im);
      requestAnimationFrame(function () { requestAnimationFrame(function () { im.classList.add("is-in"); }); });
      setTimeout(function () { old.forEach(function (o) { if (o.parentNode) o.parentNode.removeChild(o); }); }, calm ? 0 : 520);
      if (i + 1 < n) { stillImg(set.list[i + 1]); }                                 // have the next one ready
    }
    markStrip();
  }
  var swipe = null, swiped = 0;                                                  // a drag sideways goes on or back; a plain click or tap goes on
  stillBox.addEventListener("pointerdown", function (e) { swipe = e.clientX; });
  stillBox.addEventListener("pointercancel", function () { swipe = null; });
  stillBox.addEventListener("pointerup", function (e) {
    var dx = swipe === null ? 0 : e.clientX - swipe; swipe = null;
    if (set && Math.abs(dx) > 36) { swiped = performance.now(); showStill(set.at + (dx > 0 ? -1 : 1)); }
  });
  stillBox.addEventListener("click", function () { if (set && performance.now() - swiped > 350) showStill(set.at + 1); });
  function lineOf(f) { return [f.line, f.silent ? "No sound." : ""].filter(Boolean).join(" "); }

  /* v15: the sound of the films. A film starts with its sound, because the visitor has just clicked it (browsers allow that).
     If a browser still refuses, the film starts muted and the button says "Tap for sound". The button and the film's own
     controls stay in step, and the choice holds for the next films until the browser tab is closed. */
  var soundBtn = $("player-sound"), refused = false;
  function wantSound() { try { return sessionStorage.getItem("greyrock-film-sound") !== "off"; } catch (err) { return true; } }
  function keepSound(on) { try { sessionStorage.setItem("greyrock-film-sound", on ? "on" : "off"); } catch (err) {} }
  function film() { return frame.querySelector("video"); }
  function heard(v) { return !v.muted && v.volume > 0; }
  function markSound() {
    var v = film(); if (!v) return;
    var on = heard(v);
    soundBtn.classList.toggle("is-on", on); soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
    $("player-sound-word").textContent = on ? "Sound on" : refused ? "Tap for sound" : "Sound off";
  }
  function startFilm(v) {
    var p = v.play();
    if (p && p.catch) p.catch(function (err) {
      if (!err || err.name !== "NotAllowedError" || v.muted || v !== film()) return;
      refused = true; v.muted = true; markSound(); play(v);
    });
  }
  soundBtn.addEventListener("click", function () {
    var v = film(); if (!v) return;
    var on = !heard(v);
    refused = false; v.muted = !on; if (on && v.volume === 0) v.volume = 1;
    keepSound(on); markSound();
    if (on && v.paused && !v.ended && !player.classList.contains("is-still")) play(v);
  });

  function openPlayer(f) {
    var tall = narrow() ? !!(f.videoVertical || f.tall) : f.tall;
    var src = narrow() && f.videoVertical ? f.videoVertical : f.video;
    var poster = narrow() && f.posterVertical ? f.posterVertical : f.poster;
    frame.innerHTML = "";
    frame.classList.toggle("is-tall", tall);
    var v = el("video"); v.controls = true; v.playsInline = true; v.autoplay = true; v.poster = poster; v.src = src;
    refused = false; v.muted = !!f.silent || !wantSound();
    soundBtn.hidden = !!f.silent;                                // a film without a sound track has no sound button
    v.addEventListener("volumechange", function () {              // the film's own controls were used
      if (v !== film() || f.silent) return;
      if (heard(v)) refused = false;
      if (!refused) keepSound(heard(v));
      markSound();
    });
    frame.appendChild(v); markSound();
    buildStrip(f, poster);
    $("player-title").textContent = f.title + (f.kind ? ". " + f.kind : "");
    $("player-line").textContent = lineOf(f);
    lastFocus = document.activeElement;
    player.hidden = false; playerOpen = true;
    requestAnimationFrame(function () { player.classList.add("is-open"); });
    hold(true);
    $("player-close").focus({ preventScroll: true });
    startFilm(v);
  }
  function closePlayer() {
    if (!playerOpen) return;
    playerOpen = false; player.classList.remove("is-open");
    var v = frame.querySelector("video"); if (v) v.pause();
    hold(false);
    setTimeout(function () { player.hidden = true; frame.innerHTML = ""; buildStrip({}, ""); }, 400);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $("player-close").addEventListener("click", closePlayer);
  player.addEventListener("click", function (e) { if (e.target === player || e.target === stage) closePlayer(); });
  document.addEventListener("keydown", function (e) {
    if (playerOpen && set && (e.key === "ArrowRight" || e.key === "ArrowLeft") && (document.activeElement || {}).tagName !== "VIDEO") {
      e.preventDefault(); showStill(set.at + (e.key === "ArrowRight" ? 1 : -1)); return;
    }
    if (e.key !== "Escape") return;
    if (playerOpen) closePlayer(); else if (menuOpen) closeMenu();
  });

  onScroll();
  // test hook for the checks
  window.GREYROCK_HOME = { films: films, openMenu: openMenu, closeMenu: closeMenu, openPlayer: openPlayer, closePlayer: closePlayer, showStill: showStill, scrollTo: function (y) { if (glide) glide.to(y, true); else window.scrollTo(0, y); }, fly: fly, flying: function () { return !!flying; } };
})();
