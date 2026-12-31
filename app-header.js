/* Shared header behaviour: menu drawer, notifications popover, search, counts and account link. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (_) { return d; } }

  function cartCount() { var c = read("cart", []); return Array.isArray(c) ? c.reduce(function (n, i) { return n + Math.max(0, Number(i.qty != null ? i.qty : i.quantity) || 0); }, 0) : 0; }
  function wishCount() {
    var g = read("wishlist", []), n = Array.isArray(g) ? g.length : 0;
    var s = read("store_session", null);
    if (s && s.userId) { var f = read("store_favs_" + s.userId, []); if (Array.isArray(f)) n = Math.max(n, f.length); }
    return n;
  }
  function loggedIn() {
    var s = read("store_session", null); if (!s || !s.userId) return false;
    var u = read("store_users", []); return Array.isArray(u) && u.some(function (x) { return x && x.id === s.userId; });
  }
  function paint() {
    var c = cartCount(), w = wishCount();
    document.querySelectorAll(".bh-cart-badge").forEach(function (b) { b.textContent = c > 99 ? "99+" : String(c); b.hidden = c <= 0; });
    document.querySelectorAll(".bh-wish-badge").forEach(function (b) { b.textContent = w > 99 ? "99+" : String(w); b.hidden = w <= 0; });
    var a = $("bh-acct"); if (a) a.setAttribute("href", loggedIn() ? "profile.html" : "signin.html?next=profile.html");
  }

  function init() {
    var menu = $("bh-menu"), drawer = $("bh-drawer"), bg = $("bh-dbg");
    function openDrawer() { bg.hidden = false; drawer.classList.add("open"); drawer.setAttribute("aria-hidden", "false"); menu.setAttribute("aria-expanded", "true"); requestAnimationFrame(function () { bg.classList.add("open"); }); }
    function closeDrawer() { drawer.classList.remove("open"); drawer.setAttribute("aria-hidden", "true"); menu.setAttribute("aria-expanded", "false"); bg.classList.remove("open"); setTimeout(function () { bg.hidden = true; }, 200); }
    if (menu && drawer && bg) {
      menu.addEventListener("click", openDrawer);
      bg.addEventListener("click", closeDrawer);
      var x = $("bh-dclose"); if (x) x.addEventListener("click", closeDrawer);
      drawer.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", closeDrawer); });
    }

    var bell = $("bh-bell"), pop = $("bh-pop");
    if (bell && pop) {
      bell.addEventListener("click", function (e) { e.stopPropagation(); pop.hidden = !pop.hidden; bell.setAttribute("aria-expanded", String(!pop.hidden)); });
      document.addEventListener("click", function (e) { if (!pop.hidden && !e.target.closest("#bh-pop")) { pop.hidden = true; bell.setAttribute("aria-expanded", "false"); } });
    }

    // Pages with their own search code (home, shop, doomsday ...) leave data-default off.
    var form = $("searchForm");
    if (form && form.hasAttribute("data-default")) form.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = (form.querySelector("input").value || "").trim();
      location.href = "all_product.html" + (q ? "?search=" + encodeURIComponent(q) : "");
    });

    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { if (drawer) closeDrawer(); if (pop) pop.hidden = true; } });
    paint();
    ["storage", "pageshow", "store:cart-updated", "store:wishlist-updated"].forEach(function (n) { window.addEventListener(n, paint); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
