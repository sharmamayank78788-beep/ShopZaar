/* Fast catalogue loading.
   The store reads its products from Supabase on almost every page (home, listing, product, cart...).
   This wraps fetch() so those product reads are answered from a small on-device cache when they are
   fresh (no network wait at all), and fall back to the cache when the network fails (offline / slow).
   Any write to the products table clears the cache. It must load BEFORE supabase-client.js. */
(function () {
  "use strict";
  if (window.__soulApiCache || !window.fetch || !window.caches) return;
  window.__soulApiCache = true;

  var NAME = "soul-api-v1";
  var FRESH_MS = 2 * 60 * 1000;               // serve straight from cache for 2 minutes
  var OFFLINE_MS = 7 * 24 * 60 * 60 * 1000;   // use an older copy only if the network fails
  var TIMEOUT_MS = 12000;                     // give up waiting for the server after 12 seconds
  var PRODUCTS = /^https:\/\/[a-z0-9-]+\.supabase\.co\/rest\/v1\/products(\?|$)/i;
  var realFetch = window.fetch.bind(window);

  function urlOf(input) { return typeof input === "string" ? input : (input && input.url) || ""; }
  function methodOf(input, init) { return String((init && init.method) || (input && input.method) || "GET").toUpperCase(); }

  window.fetch = function (input, init) {
    try {
      var url = urlOf(input);
      if (!PRODUCTS.test(url)) return realFetch(input, init);
      var method = methodOf(input, init);
      if (method === "GET") return fromCache(url, input, init);
      // POST / PATCH / DELETE on products: let it through, then forget the cached catalogue.
      return realFetch(input, init).then(function (res) { caches.delete(NAME).catch(function () {}); return res; });
    } catch (e) { return realFetch(input, init); }
  };

  // supabase-js retries network failures for ~7 seconds. Answering with a plain error instead lets
  // each page fall back to its bundled products straight away.
  function failFast() {
    return new Response(JSON.stringify({ message: "Network unavailable", code: "OFFLINE" }), { status: 400, headers: { "Content-Type": "application/json" } });
  }
  function settle(promise, ms) {                  // resolves null on failure or timeout (never rejects)
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve(null); } }, ms);
      promise.then(function (v) { if (!done) { done = true; clearTimeout(timer); resolve(v); } },
                   function () { if (!done) { done = true; clearTimeout(timer); resolve(null); } });
    });
  }

  function fromCache(url, input, init) {
    return caches.open(NAME).then(function (cache) {
      return cache.match(url).then(function (hit) {
        var age = hit ? Date.now() - Number(hit.headers.get("x-cached-at") || 0) : Infinity;
        if (hit && age < FRESH_MS) return hit;                                  // fresh: no network at all
        var usable = hit && age < OFFLINE_MS ? hit : null;
        if (navigator.onLine === false) return usable || failFast();            // offline: don't even try
        var net = realFetch(input, init).then(function (res) {
          if (res && res.ok) keep(cache, url, res.clone());
          return res;
        });
        return settle(net, TIMEOUT_MS).then(function (res) { return res || usable || failFast(); });
      });
    }, function () { return realFetch(input, init); });
  }

  function keep(cache, url, res) {
    res.blob().then(function (body) {
      var headers = new Headers(res.headers);
      headers.set("x-cached-at", String(Date.now()));
      return cache.put(url, new Response(body, { status: res.status, statusText: res.statusText, headers: headers }));
    }).catch(function () {});
  }
})();
