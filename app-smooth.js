/* App smoothness helpers (loaded on every page). Small on purpose: images, tap pop, badge bump, scrollers. */
(function () {
  "use strict";
  var d = document;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- images: decode off the main thread, fade in when loaded ---- */
  function prepImage(img) {
    if (img.__sm) return;
    img.__sm = 1;
    if (!img.hasAttribute("decoding")) img.decoding = "async";
    if (reduce || img.complete) return;
    img.classList.add("sm-img");
    var done = function () { img.classList.add("sm-loaded"); };
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", done, { once: true });
    setTimeout(done, 5000);                       // never leave an image invisible
  }
  var queue = [], scheduled = false;
  function flush() {
    scheduled = false;
    var nodes = queue; queue = [];
    nodes.forEach(function (n) {
      if (n.nodeType !== 1) return;
      if (n.tagName === "IMG") prepImage(n);
      else if (n.querySelectorAll) Array.prototype.forEach.call(n.querySelectorAll("img"), prepImage);
    });
  }
  function schedule(nodes) {
    Array.prototype.push.apply(queue, nodes);
    if (!scheduled) { scheduled = true; requestAnimationFrame(flush); }
  }
  function start() {
    schedule([d.body]);
    new MutationObserver(function (list) {
      var added = [];
      list.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) added.push(n); }); });
      if (added.length) schedule(added);
    }).observe(d.body, { childList: true, subtree: true });

    /* ---- horizontal scrollers: don't let a swipe pass through to the page ---- */
    var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 500); };
    idle(function () {
      Array.prototype.forEach.call(d.querySelectorAll("div,ul,nav,section"), function (el) {
        if (el.scrollWidth > el.clientWidth + 2) {
          var o = getComputedStyle(el).overflowX;
          if (o === "auto" || o === "scroll") el.style.overscrollBehaviorX = "contain";
        }
      });
    });
  }

  /* ---- tap "pop" on hearts / wishlist buttons ---- */
  if (!reduce) {
    d.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".product-heart,.pb-heart,.heart,.pd-heart,.pd-sticky-heart,.wishlist-btn");
      if (!b) return;
      b.classList.remove("sm-pop"); void b.offsetWidth; b.classList.add("sm-pop");
    }, true);

    /* ---- cart / wishlist badges bump when their number changes ---- */
    var bump = function (el) { el.classList.remove("sm-bump"); void el.offsetWidth; el.classList.add("sm-bump"); };
    var watch = function () {
      Array.prototype.forEach.call(d.querySelectorAll(".bh-badge,.pd-cart-badge,.pd-wish-badge,#cart-total-count"), function (el) {
        new MutationObserver(function () { bump(el); }).observe(el, { childList: true, characterData: true, subtree: true });
      });
    };
    if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", watch); else watch();
  }

  if (d.body) start(); else d.addEventListener("DOMContentLoaded", start);
})();

/* Card photos fill the card; square or wide ones are shown whole instead of being cropped. */
document.addEventListener("load", function (e) {
  var img = e.target;
  if (img.tagName !== "IMG" || !img.closest(".pimg, .product-image, .product-image-wrap")) return;
  img.classList.toggle("fit-contain", img.naturalWidth / img.naturalHeight > 0.9);
}, true);
