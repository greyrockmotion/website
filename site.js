/* Greyrock Motion website. Puts the text from content.js on the page.
   You should not need to edit this file. */
(function () {
  "use strict";
  var G = window.GREYROCK || {};
  var contact = G.contact || {};

  var missing = [];

  function $(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  // Fill an element with text, or remove it when there is no text.
  function fill(id, text) {
    var n = $(id);
    if (!n) return;
    if (text) n.textContent = text; else n.remove();
  }

  var digits = String(contact.whatsapp || "").replace(/\D/g, "");
  var email = String(contact.email || "").trim();
  var insta = String(contact.instagram || "").trim().replace(/^@/, "");
  if (!digits) missing.push("WhatsApp number");
  if (!email) missing.push("email");
  if (!insta) missing.push("Instagram handle");

  /* ---------- hero ---------- */
  var hero = G.hero || {};
  fill("hero-headline", hero.headline);
  fill("hero-line", hero.line);

  var heroFilm = $("hero-film");
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The film loop is the top of the page when the 3D build is off (no WebGL, or less motion asked for).
  var heroFilled = false;
  function heroFallback() {
    if (heroFilled) return;
    heroFilled = true;
    if (hero.film && !calm) {
      var v = el("video");
      v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
      v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
      v.preload = "auto";
      if (hero.poster) v.poster = hero.poster;
      v.src = hero.film;
      heroFilm.appendChild(v);
    } else if (hero.poster) {
      var hp = el("img");
      hp.src = hero.poster; hp.alt = "";
      heroFilm.appendChild(hp);
    } else if (!G.hideDraftBar) {
      heroFilm.appendChild(el("p", "hero-film-note", "The hero film loop goes on this side."));
    }
  }
  window.GREYROCK_HERO_FALLBACK = heroFallback;
  if (!document.documentElement.classList.contains("has-3d")) heroFallback();
  if (!hero.film) missing.push("hero film loop");

  /* ---------- work ---------- */
  var work = G.work || {};
  fill("work-heading", work.heading);
  var filmsBox = $("films");
  // Phones (and small tablets held upright) play the 9:16 cut when a film has one.
  var phone = window.matchMedia ? window.matchMedia("(max-width: 820px)") : { matches: false };
  var previews = [];
  if (hero.preview) previews.push("hero loop");

  function slug(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function thumbOf(src) { return src.replace(/\.jpg$/i, "-thumb.jpg"); }

  function svgIcon(viewBox, points, cls) {
    var ns = "http://www.w3.org/2000/svg";
    var s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", viewBox);
    s.setAttribute("aria-hidden", "true");
    if (cls) s.setAttribute("class", cls);
    var p = document.createElementNS(ns, "polyline");
    p.setAttribute("points", points);
    s.appendChild(p);
    return s;
  }
  function playIcon() {
    var ns = "http://www.w3.org/2000/svg";
    var s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", "0 0 20 22");
    s.setAttribute("aria-hidden", "true");
    var p = document.createElementNS(ns, "polygon");
    p.setAttribute("points", "0,0 20,11 0,22");
    s.appendChild(p);
    return s;
  }

  var shownFilms = (work.films || []).filter(function (f) { return f && f.show; });

  // What is missing or still a preview is checked once, not on every redraw.
  shownFilms.forEach(function (f) {
    if (!f.video) missing.push("film file for " + f.title);
    else if (!f.poster) missing.push("still picture for " + f.title);
    if (f.videoVertical && !f.posterVertical) missing.push("9:16 still picture for " + f.title);
    if (f.preview === true) previews.push(f.title);        // a file name here is the short film for the mouse, not a warning
  });

  function buildFilm(f) {
    var phoneCut = !!(phone.matches && f.videoVertical);
    var tall = f.format === "vertical" || phoneCut;
    var video = phoneCut ? f.videoVertical : f.video;
    var poster = phoneCut ? (f.posterVertical || f.poster) : f.poster;
    var stills = (f.stills || []).filter(Boolean);

    var art = el("article", "film" + (tall ? " film--tall" : ""));
    art.id = "film-" + slug(f.title);
    var media = el("div", "film-media");
    var frame = el("div", "frame");

    // What the frame shows before anyone presses play.
    function showPoster() {
      frame.textContent = "";
      if (poster) {
        var img = el("img");
        img.src = poster; img.alt = "Still from " + f.title;
        img.loading = "lazy";
        frame.appendChild(img);
      }
      if (video) {
        var btn = el("button", "play");
        btn.type = "button";
        btn.setAttribute("aria-label", "Play " + f.title);
        var disc = el("span", "play-disc");
        disc.appendChild(playIcon());
        btn.appendChild(disc);
        btn.addEventListener("click", playFilm);
        frame.appendChild(btn);
      }
    }

    function playFilm() {
      if (!video) return;
      var vid = el("video");
      vid.controls = true; vid.playsInline = true; vid.preload = "auto";
      vid.setAttribute("playsinline", "");
      if (poster) vid.poster = poster;
      vid.src = video;
      frame.textContent = "";
      frame.appendChild(vid);
      var started = vid.play();
      // the visitor clicked, so the film starts with its sound; if a browser still refuses, it starts muted (its own controls bring the sound back)
      if (started && started.catch) started.catch(function (err) {
        if (err && err.name === "NotAllowedError" && !vid.muted) { vid.muted = true; var again = vid.play(); if (again && again.catch) again.catch(function () {}); }
      });
      vid.focus();
    }
    art.playFilm = playFilm;     // used by the 3D mock-ups to start a film

    showPoster();
    if (!video && !poster) {
      frame.classList.add("frame-empty");
      if (!G.hideDraftBar) frame.appendChild(el("p", "frame-note", "Film not added yet"));
    }
    media.appendChild(frame);

    var text = el("div", "film-text");
    var head = el("div", "film-head");
    head.appendChild(el("h3", "", f.title));
    // kind and label read as one plain line: "Launch film, 45 seconds. Concept film."
    var kind = [f.kind, f.label].filter(Boolean).join(". ");
    if (kind) head.appendChild(el("p", "film-kind", kind + (f.label ? "." : "")));
    text.appendChild(head);
    if (f.line) text.appendChild(el("p", "film-line", f.line + (f.silent ? " No sound." : "")));

    // Stills open large in a viewer. Tall films keep them beside the text.
    if (stills.length) {
      var grid = el("div", "stills");
      grid.setAttribute("role", "group");
      grid.setAttribute("aria-label", "Stills from " + f.title);
      stills.forEach(function (src, i) {
        var b = el("button", "still");
        b.type = "button";
        b.setAttribute("aria-label", "Open still " + (i + 1) + " of " + stills.length + " from " + f.title);
        var t = el("img");
        t.src = thumbOf(src); t.alt = ""; t.loading = "lazy";
        t.onerror = function () { t.onerror = null; t.src = src; };   // no thumbnail file: use the full still
        b.appendChild(t);
        b.addEventListener("click", function () { openViewer(stills, i, f.title, b); });
        grid.appendChild(b);
      });
      (tall ? text : media).appendChild(grid);
    }

    art.appendChild(media);
    art.appendChild(text);
    return art;
  }

  function renderFilms() {
    filmsBox.textContent = "";
    shownFilms.forEach(function (f) { filmsBox.appendChild(buildFilm(f)); });
  }
  renderFilms();

  // Turning a tablet or resizing a window swaps between the wide and 9:16 cuts,
  // but never while a film is playing.
  function anyPlaying() {
    return Array.prototype.some.call(filmsBox.querySelectorAll("video"), function (v) { return !v.paused && !v.ended; });
  }
  function onPhoneChange() { if (!anyPlaying()) renderFilms(); }
  if (phone.addEventListener) phone.addEventListener("change", onPhoneChange);
  else if (phone.addListener) phone.addListener(onPhoneChange);

  // Other scripts (the 3D mock-ups) can start a film by its title.
  window.GREYROCK_FILMS = {
    titles: shownFilms.map(function (f) { return f.title; }),
    play: function (title) {
      var a = $("film-" + slug(title));
      if (!a) return;
      a.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
      if (a.playFilm) a.playFilm();
    }
  };

  /* ---------- still viewer ---------- */
  var viewer = null, vImg, vCount, vTitle, vList = [], vIndex = 0, vName = "", vReturn = null;
  function buildViewer() {
    viewer = el("dialog", "viewer");
    viewer.setAttribute("aria-label", "Stills");
    var top = el("div", "viewer-top");
    vTitle = el("p", "viewer-title");
    var close = el("button", "viewer-btn viewer-close");
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    close.appendChild(svgIcon("0 0 24 24", "5,5 19,19 12,12 19,5 5,19", ""));
    close.addEventListener("click", function () { viewer.close(); });
    top.appendChild(vTitle); top.appendChild(close);
    vImg = el("img", "viewer-img");
    var bar = el("div", "viewer-bar");
    var prev = el("button", "viewer-btn");
    prev.type = "button"; prev.setAttribute("aria-label", "Previous still");
    prev.appendChild(svgIcon("0 0 24 24", "15,5 8,12 15,19", ""));
    prev.addEventListener("click", function () { step(-1); });
    vCount = el("p", "viewer-count");
    var next = el("button", "viewer-btn");
    next.type = "button"; next.setAttribute("aria-label", "Next still");
    next.appendChild(svgIcon("0 0 24 24", "9,5 16,12 9,19", ""));
    next.addEventListener("click", function () { step(1); });
    bar.appendChild(prev); bar.appendChild(vCount); bar.appendChild(next);
    viewer.appendChild(top); viewer.appendChild(vImg); viewer.appendChild(bar);
    // Tapping the dark area around the picture closes the viewer.
    viewer.addEventListener("click", function (e) { if (e.target === viewer || e.target === vImg.parentNode) viewer.close(); });
    viewer.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { step(1); e.preventDefault(); }
      if (e.key === "ArrowLeft") { step(-1); e.preventDefault(); }
    });
    // Swipe left or right on a phone.
    var x0 = null;
    vImg.addEventListener("pointerdown", function (e) { x0 = e.clientX; });
    vImg.addEventListener("pointerup", function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
    });
    viewer.addEventListener("close", function () {
      document.documentElement.classList.remove("viewer-open");
      if (vReturn) vReturn.focus();
    });
    document.body.appendChild(viewer);
  }
  function showStill() {
    vImg.src = vList[vIndex];
    vImg.alt = vName + ", still " + (vIndex + 1) + " of " + vList.length;
    vCount.textContent = (vIndex + 1) + " / " + vList.length;
  }
  function step(d) { vIndex = (vIndex + d + vList.length) % vList.length; showStill(); }
  function openViewer(list, i, name, from) {
    if (!viewer) buildViewer();
    vList = list; vIndex = i; vName = name; vReturn = from;
    vTitle.textContent = name;
    showStill();
    document.documentElement.classList.add("viewer-open");
    if (viewer.showModal) viewer.showModal(); else viewer.setAttribute("open", "");
  }

  /* ---------- services ---------- */
  var services = G.services || {};
  fill("services-heading", services.heading);
  (services.items || []).forEach(function (s) {
    var d = el("div", "make");
    d.appendChild(el("dt", "", s.title));
    d.appendChild(el("dd", "", s.text));
    $("services-list").appendChild(d);
  });
  fill("services-also", services.also);

  /* ---------- studio ---------- */
  var studio = G.studio || {};
  fill("studio-heading", studio.heading);
  fill("studio-lead", studio.leadLinea || studio.lead);     // the project page keeps its own two lines
  fill("studio-text", studio.textLinea || studio.text);
  fill("studio-closing", studio.closing);

  /* ---------- contact ---------- */
  var cs = G.contactSection || {};
  fill("contact-heading", cs.heading);
  fill("contact-line", [cs.line, contact.replyLine].filter(Boolean).join(" "));

  var actions = $("contact-actions");
  function action(label, href, cls, offLabel) {
    var a;
    if (href) {
      a = el("a", "btn " + cls, label);
      a.href = href;
      if (/^https:/.test(href)) { a.target = "_blank"; a.rel = "noopener"; }
    } else {
      a = el("span", "btn btn-off", offLabel);
    }
    actions.appendChild(a);
  }
  action("WhatsApp us", digits ? "https://wa.me/" + digits : "", "btn-ember", "WhatsApp number not added");
  action("Email us", email ? "mailto:" + email : "", "btn-line", "Email not added");
  if (insta) {
    var ip = el("p", "contact-insta", "Instagram: ");
    var ia = el("a", "", "@" + insta);
    ia.href = "https://www.instagram.com/" + encodeURIComponent(insta) + "/";
    ia.target = "_blank"; ia.rel = "noopener";
    ip.appendChild(ia);
    actions.parentNode.appendChild(ip);
  }

  var need = $("need");
  (cs.needs || []).forEach(function (n) { need.appendChild(el("option", "", n)); });

  var form = $("form");
  var send = $("send");
  var note = $("form-note");
  if (digits) {
    send.textContent = "Send on WhatsApp";
    note.textContent = "This opens WhatsApp with your message ready. Nothing is sent until you press send there.";
  } else if (email) {
    send.textContent = "Send by email";
    note.textContent = "This opens your email app with the message ready. Nothing is sent until you press send there.";
  } else {
    note.textContent = "The form will work once a WhatsApp number or email is added in content.js.";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var d = {};
    ["name", "company", "phone", "need", "message"].forEach(function (k) { d[k] = form.elements.namedItem(k); });
    var name = d.name.value.trim();
    d.name.classList.toggle("is-missing", !name);
    if (!name) {
      note.textContent = "Add your name so we know who is writing.";
      d.name.focus();
      return;
    }
    var lines = ["Hello Greyrock Motion,", "", "Name: " + name];
    if (d.company.value.trim()) lines.push("Company: " + d.company.value.trim());
    if (d.phone.value.trim()) lines.push("Phone: " + d.phone.value.trim());
    if (d.need.value) lines.push("I need: " + d.need.value);
    if (d.message.value.trim()) lines.push("", d.message.value.trim());
    var body = lines.join("\n");

    if (digits) {
      window.open("https://wa.me/" + digits + "?text=" + encodeURIComponent(body), "_blank", "noopener");
      note.textContent = "WhatsApp is open with your message. Press send there to finish.";
    } else if (email) {
      window.location.href = "mailto:" + email + "?subject=" + encodeURIComponent("New project: " + (d.need.value || "enquiry")) + "&body=" + encodeURIComponent(body);
      note.textContent = "Your email app is open with the message. Press send there to finish.";
    } else {
      note.textContent = "Nothing was sent. A WhatsApp number or email still has to be added in content.js.";
    }
  });

  /* ---------- footer ---------- */
  var foot = G.footer || {};
  var list = $("foot-list");
  (foot.cities || []).forEach(function (c) { list.appendChild(el("li", "", c)); });
  function footLink(label, href) {
    var li = el("li");
    var a = el("a", "", label);
    a.href = href;
    if (/^https:/.test(href)) { a.target = "_blank"; a.rel = "noopener"; }
    li.appendChild(a);
    list.appendChild(li);
  }
  if (insta) footLink("Instagram", "https://www.instagram.com/" + encodeURIComponent(insta) + "/");
  if (email) footLink(email, "mailto:" + email);
  fill("foot-legal", "© " + (foot.year || new Date().getFullYear()) + " Greyrock Motion");

  /* ---------- top bar turns solid after the hero starts to leave ---------- */
  var top = document.querySelector(".top");
  function onScroll() {
    // with the 3D build the bar stays clear until the build has scrolled past
    var b = document.documentElement.classList.contains("has-3d") && document.querySelector(".build");
    var line = b ? b.offsetTop + b.offsetHeight - window.innerHeight - 60 : 40;
    top.classList.toggle("is-solid", window.scrollY > line);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- draft bar: lists what is still missing ---------- */
  var draft = $("draft");
  var notes = [];
  if (missing.length) notes.push("Still to add in content.js: " + missing.join(", ") + ".");
  if (previews.length) notes.push("Preview files in use (swap for the finals): " + previews.join(", ") + ".");
  if (notes.length && !G.hideDraftBar) {
    var p = el("p");
    p.appendChild(el("strong", "", "Draft. "));
    p.appendChild(document.createTextNode(notes.join(" ")));
    var hide = el("button", "", "Hide");
    hide.type = "button";
    hide.addEventListener("click", function () { draft.hidden = true; });
    draft.appendChild(p);
    draft.appendChild(hide);
    draft.hidden = false;
  }
})();
