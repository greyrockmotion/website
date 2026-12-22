/* Greyrock Motion, front page (v10). Text and films come from content.js (window.GREYROCK).
   The stepwell behind the page is world.js; this file is the page on top of it. */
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
  films.forEach(function (f) { f.tall = f.format === "vertical"; f.thumb = f.poster; });

  var rows = $("rows");
  films.forEach(function (f, i) {
    var li = el("li", "row" + (f.tall ? " is-tall" : ""));
    var a = el(f.page ? "a" : "button", "row-link");
    if (f.page) { a.href = f.page; a.setAttribute("data-leave", ""); }
    else { a.type = "button"; }
    a.setAttribute("data-i", i);
    var fig = el("span", "row-fig");
    var img = el("img", "row-thumb"); img.src = f.thumb; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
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
    var fontsIn = document.fonts && document.fonts.load ? Promise.all([document.fonts.load("500 16px Archivo"), document.fonts.load("italic 400 20px 'Bodoni Moda'")]) : Promise.resolve();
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
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute("href");
    var n = id.length > 1 && document.querySelector(id);
    if (!n) return;
    e.preventDefault();
    if (menuOpen) closeMenu();
    goTo(id === "#top" ? 0 : n);
    if (history.replaceState) history.replaceState(null, "", id === "#top" ? location.pathname + location.search : id);
  });

  /* ---------- opening: the curtain lifts once the stepwell can be shown ---------- */
  var opened = false, born = performance.now();
  document.addEventListener("greyrock:world-progress", function (e) {
    var f = $("curtain-fill"); if (f) f.style.transform = "scaleX(" + Math.max(0.04, +e.detail || 0) + ")";
  });
  function open() {
    if (opened) return; opened = true;
    if (world().mode === "still") { fill("hero-text", HM.textStill || HM.text); }
    var wait = Math.max(0, 650 - (performance.now() - born));
    setTimeout(function () {
      body.classList.remove("is-loading");
      setTimeout(function () {
        body.classList.add("is-in");
        document.dispatchEvent(new Event("greyrock:opened"));
      }, calm ? 0 : 520);
    }, calm ? 0 : wait);
  }
  document.addEventListener("greyrock:hero-ready", open, { once: true });
  setTimeout(open, 7000);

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
  var lastY = 0, studio = $("studio"), heroTop = $("top");
  var links = Array.prototype.slice.call(document.querySelectorAll(".bar-links a"));
  function onScroll() {
    var y = window.scrollY, h = window.innerHeight;
    var st = studio.getBoundingClientRect();
    body.classList.toggle("is-on-light", st.top < 44 && st.bottom > 44);
    body.classList.toggle("is-pale", y < h * 0.46);             // the top of the page stands in pale mist, then in sunlit stone: dark words there
    if (heroTop) {                                              // the big words fade while the mist clears and the eye goes down to the water
      var gone = Math.min(1, Math.max(0, (y / h - 0.16) / 0.4)); gone = gone * gone * (3 - 2 * gone);
      heroTop.style.opacity = gone > 0.001 ? (1 - gone).toFixed(3) : "";
    }
    var past = y > h * 0.5;
    body.classList.toggle("is-past-hero", past);
    if (past && modelOn && world().model) { world().model(false); showModel(false); }
    if (y > h * 0.9 && y > lastY + 2 && !menuOpen) body.classList.add("is-tucked");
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
      v.poster = f.poster; v.setAttribute("data-src", f.preview || f.video);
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
      cursor.classList.toggle("is-dark", !!e.target.closest && (!!e.target.closest(".studio") || root.classList.contains("is-model") || body.classList.contains("is-pale")));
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
    li.appendChild(a); menuList.appendChild(li);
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
  var player = $("player"), frame = $("player-frame"), playerOpen = false;
  function openPlayer(f) {
    var tall = narrow() ? !!(f.videoVertical || f.tall) : f.tall;
    var src = narrow() && f.videoVertical ? f.videoVertical : f.video;
    var poster = narrow() && f.posterVertical ? f.posterVertical : f.poster;
    frame.innerHTML = "";
    frame.classList.toggle("is-tall", tall);
    var v = el("video"); v.controls = true; v.playsInline = true; v.autoplay = true; v.poster = poster; v.src = src;
    frame.appendChild(v);
    $("player-title").textContent = f.title + (f.kind ? ". " + f.kind : "");
    $("player-line").textContent = f.line || "";
    lastFocus = document.activeElement;
    player.hidden = false; playerOpen = true;
    requestAnimationFrame(function () { player.classList.add("is-open"); });
    hold(true);
    $("player-close").focus({ preventScroll: true });
    play(v);
  }
  function closePlayer() {
    if (!playerOpen) return;
    playerOpen = false; player.classList.remove("is-open");
    var v = frame.querySelector("video"); if (v) v.pause();
    hold(false);
    setTimeout(function () { player.hidden = true; frame.innerHTML = ""; }, 400);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $("player-close").addEventListener("click", closePlayer);
  player.addEventListener("click", function (e) { if (e.target === player) closePlayer(); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (playerOpen) closePlayer(); else if (menuOpen) closeMenu();
  });

  onScroll();
  // test hook for the checks
  window.GREYROCK_HOME = { films: films, openMenu: openMenu, closeMenu: closeMenu, openPlayer: openPlayer, closePlayer: closePlayer, scrollTo: function (y) { if (glide) glide.to(y, true); else window.scrollTo(0, y); } };
})();
