/* ===== Simple browser-only login: name + email + password =====
   No server and no Supabase. Accounts live in THIS browser's localStorage.
   Passwords are never stored as plain text (salted PBKDF2 hash).
   Shared by signin / dashboard / product / store pages as window.StoreAuth. */
(function () {
    "use strict";

    var USERS_KEY = "store_users";
    var SESSION_KEY = "store_session";
    var FAV_PREFIX = "store_favs_";
    var ORDER_PREFIX = "store_orders_";
    var PREF_PREFIX = "store_prefs_";
    var ACTIVITY_PREFIX = "store_activity_";
    var PROFILE_FIELDS = ["name", "phone", "address_line", "city", "state", "pincode"];

    /* ---------- storage ---------- */
    function read(key, fallback) {
        try {
            var v = JSON.parse(localStorage.getItem(key));
            return v == null ? fallback : v;
        } catch (e) {
            return fallback;
        }
    }

    function write(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            return false;
        }
    }

    /* ---------- hashing ---------- */
    function toHex(buffer) {
        return Array.prototype.map.call(new Uint8Array(buffer), function (b) {
            return ("0" + b.toString(16)).slice(-2);
        }).join("");
    }

    function randomHex(bytes) {
        var a = new Uint8Array(bytes);
        window.crypto.getRandomValues(a);
        return toHex(a);
    }

    // Only used when the browser has no crypto.subtle (page not on localhost/https)
    function cyrb53(str) {
        var h1 = 0xdeadbeef, h2 = 0x41c6ce57, ch;
        for (var i = 0; i < str.length; i++) {
            ch = str.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
    }

    async function hashPassword(password, salt) {
        if (window.crypto && window.crypto.subtle) {
            var enc = new TextEncoder();
            var key = await crypto.subtle.importKey("raw", enc.encode(password), { name: "PBKDF2" }, false, ["deriveBits"]);
            var bits = await crypto.subtle.deriveBits(
                { name: "PBKDF2", salt: enc.encode(salt), iterations: 100000, hash: "SHA-256" }, key, 256);
            return "pbkdf2$" + toHex(bits);
        }
        return "weak$" + cyrb53(salt + password);
    }

    /* ---------- users ---------- */
    var cleanEmail = function (email) { return String(email || "").trim().toLowerCase(); };
    var validEmail = function (email) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email); };

    function publicUser(u) {
        if (!u) return null;
        var out = { id: u.id, email: u.email, createdAt: u.createdAt };
        PROFILE_FIELDS.forEach(function (f) { out[f] = u[f] || ""; });
        return out;
    }

    function allUsers() { return read(USERS_KEY, []); }

    function recordActivity(userId) {
        var list = read(ACTIVITY_PREFIX + userId, []);
        list.unshift({ at: new Date().toISOString(), ua: (navigator && navigator.userAgent) || "" });
        write(ACTIVITY_PREFIX + userId, list.slice(0, 10));
    }

    function startSession(userId) {
        recordActivity(userId);
        return write(SESSION_KEY, { userId: userId, at: Date.now() });
    }

    function current() {
        var s = read(SESSION_KEY, null);
        if (!s) return null;
        var u = allUsers().filter(function (x) { return x.id === s.userId; })[0];
        return publicUser(u);
    }

    async function signup(data) {
        var name = String(data.name || "").trim();
        var email = cleanEmail(data.email);
        var password = String(data.password || "");

        if (!name) return { ok: false, error: "Enter Your Name." };
        if (!validEmail(email)) return { ok: false, error: "Check E-mail." };
        if (password.length < 6) return { ok: false, error: "Password Must Be 6 Characters." };

        var users = allUsers();
        if (users.some(function (u) { return u.email === email; })) {
            return { ok: false, error: "This email is already registered. Please log in." };
        }

        var salt = randomHex(16);
        var user = {
            id: "u_" + randomHex(8),
            name: name,
            email: email,
            salt: salt,
            hash: await hashPassword(password, salt),
            createdAt: new Date().toISOString(),
            phone: "", address_line: "", city: "", state: "", pincode: ""
        };

        users.push(user);
        if (!write(USERS_KEY, users) || !startSession(user.id)) {
            return { ok: false, error: "Browser storage is unavailable (private mode?). Try a normal window." };
        }
        return { ok: true, user: publicUser(user) };
    }

    async function login(emailInput, password) {
        var email = cleanEmail(emailInput);
        var user = allUsers().filter(function (u) { return u.email === email; })[0];
        var wrong = { ok: false, error: "Check Your E-mail and Password." };
        if (!user) return wrong;

        var isStrong = user.hash.indexOf("pbkdf2$") === 0;
        if (isStrong && !(window.crypto && window.crypto.subtle)) {
            return { ok: false, error: "Open this page via localhost or https (Live Server), otherwise the password cannot be verified." };
        }
        if ((await hashPassword(String(password || ""), user.salt)) !== user.hash) return wrong;

        startSession(user.id);
        return { ok: true, user: publicUser(user) };
    }

    function logout() {
        try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    }

    function updateProfile(patch) {
        var s = read(SESSION_KEY, null);
        var users = allUsers();
        var user = s && users.filter(function (u) { return u.id === s.userId; })[0];
        if (!user) return { ok: false, error: "Please sign in." };

        PROFILE_FIELDS.forEach(function (f) {
            if (patch[f] !== undefined) user[f] = String(patch[f]).trim();
        });
        if (!user.name) return { ok: false, error: "Name cannot be empty." };

        write(USERS_KEY, users);
        return { ok: true, user: publicUser(user) };
    }

    async function changePassword(newPassword) {
        var s = read(SESSION_KEY, null);
        var users = allUsers();
        var user = s && users.filter(function (u) { return u.id === s.userId; })[0];
        if (!user) return { ok: false, error: "Please sign in." };
        if (String(newPassword).length < 6) return { ok: false, error: "Password must be at least 6 characters." };

        user.salt = randomHex(16);
        user.hash = await hashPassword(String(newPassword), user.salt);
        write(USERS_KEY, users);
        return { ok: true };
    }

    /* ---------- favourites + orders (per user) ---------- */
    function favs() {
        var u = current();
        return u ? read(FAV_PREFIX + u.id, []).map(function (id) { return String(id); }) : [];
    }

    function favItems() {
        var u = current();
        return u ? read("store_fav_items_" + u.id, []) : [];
    }

    function hasFav(productId) {
        return favs().indexOf(String(productId)) !== -1;
    }

    function setFav(productId, on, productData) {
        var u = current();
        if (!u) return false;
        var id = String(productId == null ? "" : productId).trim();
        if (!id) return false;
        var list = favs().filter(function (x) { return x !== id; });
        var savedItems = favItems().filter(function (item) { return String(item.id) !== id; });
        if (on) {
            list.push(id);
            if (productData && typeof productData === "object") {
                savedItems.push({
                    id: id,
                    name: String(productData.name || "Product"),
                    price: Number(productData.price) || 0,
                    category: String(productData.category || ""),
                    images: Array.isArray(productData.images) ? productData.images : (productData.image ? [productData.image] : []),
                    image_url: String(productData.image_url || productData.image || ""),
                    sizes: Array.isArray(productData.sizes) ? productData.sizes : [],
                    description: String(productData.description || "")
                });
            }
        }
        write(FAV_PREFIX + u.id, list);
        write("store_fav_items_" + u.id, savedItems);
        try { window.dispatchEvent(new Event("store:wishlist-updated")); } catch (_) {}
        return true;
    }

    function addFavs(items) {
        (items || []).forEach(function (entry) {
            if (entry && typeof entry === "object") {
                setFav(entry.id, true, entry);
            } else if (!hasFav(entry)) {
                setFav(entry, true);
            }
        });
    }

    function orders() {
        var u = current();
        return u ? read(ORDER_PREFIX + u.id, []) : [];
    }

    /* ---------- preferences + login activity (per user) ---------- */
    var DEFAULT_PREFS = {
        language: "en",
        currency: "INR",
        notifications: { order: true, promo: true, arrivals: false, price: true },
        privacy: { visibility: true, recommendations: true, dataUsage: false }
    };

    function mergePrefs(base, saved) {
        var out = {};
        Object.keys(base).forEach(function (k) {
            var b = base[k], v = saved && saved[k];
            out[k] = (b && typeof b === "object") ? mergePrefs(b, v || {}) : (v === undefined ? b : v);
        });
        return out;
    }

    function prefs() {
        var u = current();
        return mergePrefs(DEFAULT_PREFS, u ? read(PREF_PREFIX + u.id, {}) : {});
    }

    // setPref("notifications.order", false)
    function setPref(path, value) {
        var u = current();
        if (!u) return false;
        var saved = read(PREF_PREFIX + u.id, {});
        var parts = path.split(".");
        var node = saved;
        for (var i = 0; i < parts.length - 1; i++) {
            node[parts[i]] = node[parts[i]] || {};
            node = node[parts[i]];
        }
        node[parts[parts.length - 1]] = value;
        return write(PREF_PREFIX + u.id, saved);
    }

    function activity() {
        var u = current();
        return u ? read(ACTIVITY_PREFIX + u.id, []) : [];
    }

    // Saves an order for the logged-in customer (saved on this device). data.payment = { provider, id, order_id, method } marks it as paid.
    function placeOrder(data) {
        var u = current();
        if (!u) return { ok: false, error: "Please sign in to place an order." };
        var items = (data.items || []).map(function (i) {
            return { id: i.id, name: i.name, price: Number(i.price) || 0, mrp: Number(i.mrp) || 0, size: i.size || "", color: i.color || "", qty: Number(i.qty) || 1, image: i.image || i.image_url || (Array.isArray(i.images) && i.images[0]) || "" };
        });
        if (!items.length) return { ok: false, error: "Your cart is empty." };

        var list = read(ORDER_PREFIX + u.id, []);
        var order = {
            id: 1001 + list.length,
            status: "placed",
            total: Number(data.total) || items.reduce(function (s, i) { return s + i.price * i.qty; }, 0),
            shipping_address: String(data.shipping_address || ""),
            created_at: new Date().toISOString(),
            items: items,
            payment_status: data.payment ? "paid" : "pending",
            payment: data.payment ? {
                provider: String(data.payment.provider || ""),
                id: String(data.payment.id || ""),
                order_id: String(data.payment.order_id || ""),
                method: String(data.payment.method || ""),
                paid_at: new Date().toISOString()
            } : null,
            delivery: data.delivery ? {
                name: String(data.delivery.name || ""), phone: String(data.delivery.phone || ""),
                address: String(data.delivery.address || ""), city: String(data.delivery.city || ""),
                state: String(data.delivery.state || ""), pincode: String(data.delivery.pincode || "")
            } : null,
            estimated_delivery: data.estimated_delivery || "",
            mrp_total: Number(data.mrp_total) || 0,
            discount: Number(data.discount) || 0,
            shipping: Number(data.shipping) || 0
        };
        list.push(order);
        if (!write(ORDER_PREFIX + u.id, list)) return { ok: false, error: "Order could not be saved (browser storage is unavailable)." };
        return { ok: true, order: order };
    }

    window.StoreAuth = {
        placeOrder: placeOrder,
        prefs: prefs, setPref: setPref, activity: activity,
        signup: signup, login: login, logout: logout, current: current,
        updateProfile: updateProfile, changePassword: changePassword,
        favs: favs, favItems: favItems, hasFav: hasFav, setFav: setFav, addFavs: addFavs, orders: orders
    };
})();
