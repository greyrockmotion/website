/* Greyrock Motion website: decides, before the page is drawn, whether the 3D build can run here.
   If not (no WebGL 2, a software-only graphics driver, less motion asked for, data saver, very little memory),
   the page keeps the film loop at the top and the 3D file is not downloaded. Add ?no3d to the address to see that version. */
(function () {
  try {
    var q = location.search;
    if (/[?&]no3d/.test(q)) return;
    var force = /[?&]force3d/.test(q);
    if (!force) {
      if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      var c = navigator.connection;
      if (c && c.saveData) return;
      if (navigator.deviceMemory && navigator.deviceMemory < 2) return;
    }
    var gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: !force });
    if (!gl) return;
    var lose = gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
    document.documentElement.classList.add("has-3d");
    // Fetch the 3D part now, in the background. Phones that get the film loop never download it.
    var js = document.createElement("script");
    js.src = "js/build.js?v=06"; js.async = true;
    js.onerror = function () {
      document.documentElement.classList.remove("has-3d");
      if (window.GREYROCK_HERO_FALLBACK) window.GREYROCK_HERO_FALLBACK();
    };
    document.head.appendChild(js);
  } catch (e) { /* keep the film */ }
})();
