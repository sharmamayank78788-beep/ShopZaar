/* Categories page: hero carousel (auto-play, dots, swipe). */
(function () {
  "use strict";
  function init() {
    var track = document.getElementById("hero-track"), dotsBox = document.getElementById("hero-dots");
    if (!track || !dotsBox) return;
    var slides = Array.prototype.slice.call(track.children);
    var i = 0, timer = null, startX = null;
    var dots = slides.map(function (_, n) {
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Slide " + (n + 1));
      b.addEventListener("click", function () { go(n); play(); }); dotsBox.appendChild(b); return b;
    });
    function go(n) {
      i = (n + slides.length) % slides.length;
      track.style.transform = "translateX(" + (-100 * i) + "%)";
      dots.forEach(function (d, k) { d.classList.toggle("on", k === i); d.setAttribute("aria-selected", k === i ? "true" : "false"); });
    }
    function play() {
      clearInterval(timer);
      if (slides.length < 2 || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
      timer = setInterval(function () { go(i + 1); }, 4500);
    }
    track.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; clearInterval(timer); }, { passive: true });
    track.addEventListener("touchend", function (e) {
      if (startX == null) return;
      var dx = e.changedTouches[0].clientX - startX; startX = null;
      if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
      play();
    });
    document.addEventListener("visibilitychange", function () { if (document.hidden) clearInterval(timer); else play(); });
    go(0); play();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
