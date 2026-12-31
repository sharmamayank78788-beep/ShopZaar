/* ===== All products page: loads Supabase products, filters by URL ===== */

(function () {
    "use strict";

    const $ = (id) => document.getElementById(id);

    const FILTER_LABELS = {
        marvel: "Marvel",
        pants: "Pants",
        polos: "Polos",
        linen: "Linen",
        office: "Office Edit",
        backpack: "Backpack"
    };

    // Category / filter slug -> words to look for in product details.

    const TOPWEAR = [
        "shirt", "polo", "tshirt", "tee", "hoodie", "jacket", "coat",
        "sweatshirt", "vest", "sweater", "outerwear", "thermal"
    ];

    const BOTTOMWEAR = [
        "jeans", "denim", "pants", "trackpants", "sweatpants", "jogger",
        "shorts", "trouser", "chinos", "cargo", "airlight", "tracksuit"
    ];

    const WINTER = [
        "hoodie", "jacket", "coat", "sweatshirt", "winter", "winterwear",
        "sweater", "puffer", "thermal", "outerwear"
    ];

    const ALIASES = {
        "all-topwear": { any: TOPWEAR },
        topwear: { any: TOPWEAR },
        tshirts: { any: ["tshirt", "tee"] },
        shirts: { any: ["shirt"], not: ["tshirt"] },
        polos: { any: ["polo"] },
        linen: { any: ["linen"] },

        winterwear: { any: WINTER },
        outerwear: { any: WINTER },

        "all-bottomwear": { any: BOTTOMWEAR },
        bottomwear: { any: BOTTOMWEAR },
        jeans: { any: ["jeans", "denim"], not: ["set", "tracksuit", "jogger"] },
        pants: {
            any: ["pants", "trackpants", "sweatpants", "trouser", "chinos"],
            not: ["set", "tracksuit", "jeans", "denim", "shorts"]
        },
        joggers: { any: ["jogger"], not: ["set", "tracksuit"] },
        shorts: { any: ["shorts"], not: ["set"] },
        airlight: { any: ["airlight"] },
        sneaker: { any: ["sneaker", "shoe", "footwear"] },
        sneakers: { any: ["sneaker", "shoe", "footwear"] },

        accessories: {
            any: ["backpack", "caps", "socks", "perfume", "wallet", "accessor"]
        },

        backpack: { any: ["backpack"] },
        dresses: { any: ["dress"] },

        tops: {
            any: ["top", "blouse", "tank"],
            not: ["topwear", "desktop"]
        },

        kurtis: { any: ["kurti", "kurta"] },
        skirts: { any: ["skirt"] },
        slides: { any: ["slides", "slipper", "flipflop"] },
        boots: { any: ["boots"] },
        loafers: { any: ["loafer"] },
        sandals: { any: ["sandal"] },
        earbuds: { any: ["earbud", "earphone", "tws"] },
        headphones: { any: ["headphone"] },
        mobiles: {
            any: ["mobile", "smartphone", "iphone"],
            not: ["case", "cover", "protector", "charger", "cable", "earbud", "headphone", "watch"]
        },
        watches: {
            any: ["watch"],
            not: ["smartwatch", "smart watch", "smartband", "smart band", "fitband", "fitness band"]
        },
        smartwatches: {
            any: ["smartwatch", "smart watch", "smartband", "smart band", "fitband", "fitness band", "fitness tracker"],
            not: ["smartwatch accessories", "strap band", "case band"]
        },
        cameras: {
            any: ["camera", "gopro", "dslr"],
            not: ["smartphone", "mobile", "iphone", "phone"]
        },
        speakers: { any: ["speaker"] },
        perfume: { any: ["perfume", "fragrance", "cologne", "attar"] },
        powerbanks: { any: ["powerbank", "power bank"] },
        keyboards: { any: ["keyboard"] },

        new: null,
        "new-arrivals": null,
        merch: null,
        all: null
    };

    let allProducts = [];
    let advancedFilters = {};
    const PAGE_SIZE = 24;

    const DEPT_LABELS = {
        men: "Men",
        women: "Women",
        shoes: "Shoes",
        electronics: "Electronics"
    };

    let state = {
        search: "",
        filter: "",
        category: "",
        dept: "",
        trending: false,
        sort: "newest"
    };

    /* ---------- helpers ---------- */

    function norm(text) {
        return String(text || "")
            .toLowerCase()
            .replace(/[-_]/g, "");
    }

    function toList(value) {
        if (Array.isArray(value)) return value;

        if (typeof value === "string") {
            try {
                const p = JSON.parse(value);
                if (Array.isArray(p)) return p;
            } catch (_) {}

            return value.split(/[\s,]+/).filter(Boolean);
        }

        return [];
    }

    function haystack(p) {
        return norm([
            p.name,
            p.category,
            p.filter_tag,
            p.description,
            p.department,
            p.gender,
            p.target_gender,
            p.audience,
            p.product_type,
            p.type,
            p.tags
        ].filter(Boolean).join(" "));
    }

    function canonicalDept(value) {
        const d = norm(value);
        if (["men", "mens", "male", "man"].includes(d)) return "men";
        if (["women", "womens", "female", "woman", "ladies"].includes(d)) return "women";
        if (["shoe", "shoes", "sneaker", "sneakers", "footwear"].includes(d)) return "shoes";
        if (["electronic", "electronics", "gadget", "gadgets"].includes(d)) return "electronics";
        return d;
    }

    function deptOf(p) {
        const explicit = [
            p.department, p.gender, p.target_gender, p.audience,
            p.dept, p.product_department
        ].map(canonicalDept).find((v) =>
            ["men", "women", "shoes", "electronics"].includes(v)
        );
        if (explicit) return explicit;

        const raw = norm([
            p.name, p.category, p.filter_tag, p.description, p.product_type, p.type
        ].filter(Boolean).join(" "));

        if (/women|womens|ladies|girls|female/.test(raw)) return "women";
        if (/sneaker|shoe|footwear|slides|sandal|loafer|boots?/.test(raw)) return "shoes";
        if (/earbud|headphone|speaker|smartwatch|powerbank|charger|keyboard|electronic|smartphone|iphone|mobile|watch|camera|tablet|laptop/.test(raw)) return "electronics";
        if (/men|mens|male/.test(raw)) return "men";

        return "men";
    }

    const NEW_DEPTS = ["women", "shoes", "electronics"];

    const LEAF_TAGS = [
        "dresses", "tops", "kurtis", "jeans", "skirts",
        "sneakers", "loafers", "sandals", "slides", "boots",
        "earbuds", "headphones", "smartwatches", "speakers",
        "powerbanks", "keyboards"
    ];

    /* Category slugs below match only the product's name / category / tag, as whole words,
       so a word inside a long description (or inside another word, e.g. "sweatshirt" vs
       "tshirt") never pulls in the wrong product. */
    const NARROW_SLUGS = [
        "all-topwear", "topwear", "tshirts", "shirts", "polos", "linen", "winterwear", "outerwear",
        "all-bottomwear", "bottomwear", "jeans", "pants", "joggers", "shorts", "airlight",
        "sneaker", "sneakers", "loafers", "sandals", "slides", "boots",
        "earbuds", "headphones", "speakers", "powerbanks", "keyboards",
        "mobiles", "watches", "smartwatches", "cameras"
    ];

    function narrowText(p) {
        return norm([p.name, p.category, p.filter_tag, p.product_type, p.type]
            .filter(Boolean).join(" "));
    }

    function hasWord(text, word) {
        const w = norm(word); // plain letters / spaces only, nothing to escape
        return new RegExp("(^|[^a-z0-9])" + w + "(s|es)?($|[^a-z0-9])").test(text);
    }

    function matchesAlias(p, slug) {
        const rule = Object.prototype.hasOwnProperty.call(ALIASES, slug)
            ? ALIASES[slug]
            : { any: [slug] };

        if (rule === null) return true;

        if (norm(p.filter_tag) === norm(slug)) return true;

        if (
            LEAF_TAGS.indexOf(norm(slug)) !== -1 &&
            NEW_DEPTS.indexOf(String(p.department || "").toLowerCase()) !== -1 &&
            LEAF_TAGS.indexOf(norm(p.filter_tag)) !== -1
        ) {
            return false;
        }

        const narrow = NARROW_SLUGS.indexOf(norm(slug)) !== -1;
        const text = narrow ? narrowText(p) : haystack(p);
        const found = narrow
            ? (w) => hasWord(text, w)
            : (w) => text.includes(norm(w));

        const hit = rule.any.some(found);

        const blocked = (rule.not || []).some(found);

        return hit && !blocked;
    }

    /* ---------- topwear / winterwear filter helpers (Filter Products sheet) ---------- */
    const FCATS = {
        hoodies: { any: ["hoodie", "hooded sweatshirt"] },
        sweatshirts: { any: ["sweatshirt"] },
        jackets: { any: ["jacket", "bomber", "puffer", "windcheater", "varsity"] },
        overshirts: { any: ["overshirt"] },
        sweaters: { any: ["sweater", "cardigan", "pullover"] },
        coats: { any: ["coat", "trench", "parka"] },
        tshirts: { any: ["t-shirt", "tshirt", "t shirt", "tee"] },
        shirts: { any: ["shirt"], not: ["t-shirt", "tshirt", "t shirt", "overshirt", "sweatshirt"] },
        polos: { any: ["polo"] },
        oversized: { any: ["oversized"] },
        regular: { any: ["regular fit", "regular-fit"] },
        fullsleeve: { any: ["full sleeve", "full-sleeve", "long sleeve"] },
        henley: { any: ["henley"] },
        casual: { any: ["casual"] },
        formal: { any: ["formal"] },
        linen: { any: ["linen"] },
        checked: { any: ["check", "checked", "plaid"] },
        printed: { any: ["print", "printed", "graphic"] },
        solid: { any: ["solid", "plain"] },
        striped: { any: ["stripe", "striped"] }
    };
    const FCOLORS = {
        black: ["black", "charcoal", "onyx"],
        white: ["white", "off white", "off-white", "ivory"],
        grey: ["grey", "gray", "ash", "slate", "silver", "heather"],
        brown: ["brown", "cocoa", "coffee", "mocha", "chocolate", "rust", "tan", "walnut", "chestnut"],
        navy: ["navy", "blue", "indigo", "midnight"],
        green: ["green", "olive", "forest", "sage", "mint", "emerald", "moss", "army"],
        beige: ["beige", "cream", "sand", "stone", "khaki", "camel", "oatmeal"]
    };
    const FSTYLES = {
        marvel: { any: ["marvel", "avengers", "spider-man", "spiderman", "iron man", "captain america", "thor", "hulk", "black panther", "deadpool", "wolverine", "loki"] },
        dc: { any: ["dc", "batman", "superman", "joker", "justice league", "aquaman", "wonder woman"] },
        anime: { any: ["anime", "naruto", "one piece", "demon slayer", "jujutsu", "dragon ball", "goku", "attack on titan", "itachi"] },
        graphic: { any: ["graphic", "print", "printed"] },
        plain: { any: ["plain", "solid"] },
        oversized: { any: ["oversized"] }
    };
    const FFABRICS = {
        cotton: { any: ["cotton"] },
        fleece: { any: ["fleece"] },
        wool: { any: ["wool", "woolen"] },
        knitted: { any: ["knit", "knitted", "knitwear"] },
        polyester: { any: ["polyester"] }
    };
    const fashionTextCache = new WeakMap();
    function flatText(list) {
        const parts = [];
        (function walk(v) {
            if (v == null) return;
            if (typeof v === "string" || typeof v === "number") parts.push(String(v));
            else if (Array.isArray(v)) v.forEach(walk);
            else if (typeof v === "object") Object.keys(v).forEach((k) => walk(v[k]));
        })(list);
        return parts.join(" | ").toLowerCase();
    }
    function fashionText(p, kind) {
        let c = fashionTextCache.get(p);
        if (!c) { c = {}; fashionTextCache.set(p, c); }
        if (c[kind] != null) return c[kind];
        let t;
        if (kind === "colour") t = flatText([p.name, p.color, p.colour, p.colour_name, p.colors, p.defaultColor, p.available_colors, p.filter_tag, specValues(p.specifications || {}, /colou?r/i)]);
        else if (kind === "spec") t = flatText([p.name, p.description, p.short_description, p.highlights, p.specifications, p.product_details, p.filter_tag, p.tags]);
        else if (kind === "narrow") t = flatText([p.name, p.category, p.subcategory, p.sub_category, p.filter_tag, p.product_type, p.type]);
        else if (kind === "fabric") t = flatText([p.name, p.material, p.fabric, p.product_details, p.description, p.fabric_texture]);
        else t = flatText([p.name, p.category, p.subcategory, p.sub_category, p.product_type, p.type, p.filter_tag, p.tags, p.collection, p.fit, p.theme, p.character, p.design, p.short_description, p.description]);
        c[kind] = t;
        return t;
    }
    const termHit = (text, term) => new RegExp("\\b" + term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:s|es)?\\b").test(text);
    const defHit = (text, def) => def.any.some((t) => termHit(text, t)) && !(def.not || []).some((t) => termHit(text, t));

    /* ---------- watch filter helpers (brand / type / strap / dial / features) ---------- */
    const WBRANDS = { fossil: ["fossil"], casio: ["casio", "g-shock", "edifice"], titan: ["titan"], seiko: ["seiko"], timex: ["timex"], noise: ["noise"], boat: ["boat"], dw: ["daniel wellington"] };
    const WCOLORS = {
        black: ["black", "jet black", "onyx"],
        white: ["white", "off white", "off-white", "ivory", "cream", "pearl", "mother of pearl"],
        blue: ["blue", "navy", "teal", "turquoise"],
        green: ["green", "olive", "khaki", "mint"],
        brown: ["brown", "tan", "coffee", "chocolate", "bronze", "copper"],
        silver: ["silver", "steel", "chrome", "platinum"],
        gold: ["gold", "golden", "rose gold", "champagne", "yellow"],
        grey: ["grey", "gray", "gunmetal", "charcoal", "slate"],
        multi: ["multi", "multicolor", "multicolour", "multi-colour", "multi-color", "rainbow"]
    };
    const WSTRAPS = {
        leather: ["leather", "leatherette"],
        steel: ["stainless steel", "steel"],
        silicone: ["silicone", "rubber", "tpu"],
        nylon: ["nylon", "fabric", "canvas", "textile"],
        metal: ["metal", "alloy", "bracelet", "mesh", "titanium"]
    };
    const WFEATURES = {
        water: /water[\s-]*resistan|waterproof|\b\d+\s*(?:atm|metres|meters)\b|\bip6\d\b|\b5atm\b/i,
        date: /\bdate\b|calendar|day[-\s]?date/i,
        chrono: /chronograph/i,
        luminous: /luminous|glow in the dark|\blume\b|luminova|luminescent/i,
        bluetooth: /bluetooth/i,
        gps: /\bgps\b/i,
        heart: /heart[\s-]*rate|\bspo2\b|hr monitor/i,
        sports: /sports? modes?|multi[-\s]?sport|\d+\s*sports?\b/i
    };
    const watchCache = new WeakMap();
    function specValues(obj, keyRe) {
        const out = [];
        (function walk(v, k) {
            if (v == null) return;
            if (typeof v === "object" && !Array.isArray(v)) { Object.keys(v).forEach((kk) => walk(v[kk], kk)); return; }
            if (k && keyRe.test(k)) out.push(Array.isArray(v) ? v.join(" ") : String(v));
        })(obj, "");
        return out.join(" | ").toLowerCase();
    }
    function watchInfo(p) {
        if (watchCache.has(p)) return watchCache.get(p);
        const sp = p.specifications || {}, name = String(p.name || "").toLowerCase();
        const nameBefore = (word) => { const m = name.match(new RegExp("([a-z\\- ]{3,24})\\s+" + word + "\\b")); return m ? m[1] : ""; };
        const all = flatText([p.name, p.product_type, p.subcategory, p.category, p.description, p.short_description, p.highlights, p.specifications, p.filter_tag]);
        const featText = flatText([specValues(sp, /feature|special|function|water|display|movement/i), p.highlights, p.description, p.name]);
        const dispText = flatText([p.name, p.product_type, p.subcategory, specValues(sp, /display type|watch style|watch type|movement|face style/i), p.filter_tag]);
        const info = {
            brand: String(p.brand || p.name || "").toLowerCase(),
            dial: flatText([specValues(sp, /dial colou?r|face colou?r/i), nameBefore("dial")]),
            strapColor: flatText([specValues(sp, /(band|strap) colou?r/i), nameBefore("strap"), nameBefore("band"), nameBefore("bracelet")]),
            strapMat: flatText([specValues(sp, /(band|strap) (material|type)|bracelet/i), nameBefore("strap"), nameBefore("band"), p.material]),
            feat: featText,
            type: []
        };
        const smart = /smart ?watch|smartwatch|smart ?band|fitband|fitness band/.test(dispText + " " + (p.subcategory || "").toLowerCase());
        const anadigi = /analog[\s\-\/&]*(?:and\s*)?digital|ana-?digi|dual display|dual time display/.test(dispText);
        const digital = /\bdigital\b/.test(dispText);
        const analog = /\banalog(?:ue)?\b/.test(dispText);
        if (smart) info.type.push("smart");
        if (anadigi) info.type.push("anadigi");
        if (digital && !anadigi && !smart) info.type.push("digital");
        if (analog && !digital && !anadigi && !smart) info.type.push("analog");
        if (/chronograph/.test(all)) info.type.push("chrono");
        watchCache.set(p, info);
        return info;
    }
    const knownWatchBrand = (b) => Object.keys(WBRANDS).some((id) => WBRANDS[id].some((t) => b.includes(t)));

    /* ---------- generic facets: keys starting with "g_" carry their own match rules (defined in listing-app.js) ----------
       value = { a:[terms], n:[terms to exclude], s:source }  |  { re:"regex with 1 number", min, max, s }  |  { sz:"M" or "30" } */
    function sizeEntries(p) {
        return toList(p.sizes).concat(toList(p.availableSizes), toList(p.available_sizes)).map((x) => String(x).trim().toUpperCase());
    }
    function genericDef(p, d) {
        if (d.sz != null) {
            const v = String(d.sz).toUpperCase();
            return sizeEntries(p).some((e) => e === v || (/^\d+$/.test(v) && new RegExp("(^|[^0-9])" + v + "([^0-9]|$)").test(e)));
        }
        const src = d.s || "cat";
        const text = src === "brand" ? String(p.brand || p.name || "").toLowerCase() : fashionText(p, src === "cat" ? "cat" : src);
        if (d.re) {
            let best = 0, m;
            const g = new RegExp(d.re, "gi");
            while ((m = g.exec(text))) best = Math.max(best, Number(m[1]));
            return best >= (d.min || 0) && best < (d.max == null ? Infinity : d.max) && best > 0;
        }
        return (d.a || []).some((t) => termHit(text, t)) && !(d.n || []).some((t) => termHit(text, t));
    }
    const genericFacet = (p, defs) => defs.some((d) => genericDef(p, d));

    /* ---------- phone specs (parsed once per product) for the Mobiles filter sheet ---------- */
    const phoneSpecCache = new WeakMap();
    function phoneSpec(p) {
        if (phoneSpecCache.has(p)) return phoneSpecCache.get(p);
        const parts = [];
        (function walk(v) {
            if (v == null) return;
            if (typeof v === "string" || typeof v === "number") parts.push(String(v));
            else if (Array.isArray(v)) v.forEach(walk);
            else if (typeof v === "object") Object.keys(v).forEach((k) => { parts.push(k); walk(v[k]); });
        })([p.name, p.description, p.highlights, p.specifications, p.ram, p.storage, p.battery, p.connectivity, p.network, p.camera, p.rear_camera]);
        const text = parts.join(" | ");
        const gb = (v) => {
            const m = String(v || "").match(/(\d+(?:\.\d+)?)\s*(TB|GB)/i);
            return m ? (/tb/i.test(m[2]) ? Number(m[1]) * 1024 : Number(m[1])) : 0;
        };
        const first = (re) => { const m = text.match(re); return m ? Number(m[1]) : 0; };
        const maxOf = (re) => { let best = 0, m; const g = new RegExp(re.source, "gi"); while ((m = g.exec(text))) best = Math.max(best, Number(m[1])); return best; };
        const spec = {
            ram: gb(p.ram) || first(/(\d+)\s*GB\s*(?:RAM|LPDDR)/i),
            storage: gb(p.storage) || (function () { const m = text.match(/(\d+)\s*(GB|TB)\s*(?:Storage|ROM|Internal)/i); return m ? (/tb/i.test(m[2]) ? Number(m[1]) * 1024 : Number(m[1])) : 0; })(),
            network: /\b5G\b/i.test(text) ? "5G" : (/\b4G\b|LTE/i.test(text) ? "4G" : ""),
            battery: maxOf(/(\d{4,5})\s*mAh/i),
            camera: maxOf(/(\d{1,3})\s*MP\b/i),
            rating: Number(p.rating) || 0
        };
        phoneSpecCache.set(p, spec);
        return spec;
    }
    const inRange = (n, ranges) => ranges.some((r) => n >= r[0] && n < r[1]);

    function matches(p) {
        if (state.search) {
            const text = haystack(p);

            const ok = norm(state.search)
                .split(/\s+/)
                .filter(Boolean)
                .every((t) => text.includes(t));

            if (!ok) return false;
        }

        if (state.trending && p.is_trending !== true) return false;

        if (state.dept && deptOf(p) !== state.dept) return false;

        if (state.filter) {
            if (state.filter.charAt(0) === "@") {
                if (deptOf(p) !== state.filter.slice(1)) return false;
            } else if (!matchesAlias(p, state.filter)) {
                return false;
            }
        }

        if (state.category && !matchesAlias(p, state.category)) {
            return false;
        }

        // Advanced facets: OR within a facet, AND between facets.
        const facetText = (keys) => norm(keys.map((k) => p[k]).filter(Boolean).join(" "));
        const facetChecks = {
            gender: () => !advancedFilters.gender || advancedFilters.gender.some((v) => norm(v) === norm(deptOf(p))),
            size: () => !advancedFilters.size || advancedFilters.size.some((v) => toList(p.sizes).concat(toList(p.availableSizes), toList(p.available_sizes)).map(norm).includes(norm(v))),
            colour: () => !advancedFilters.colour || advancedFilters.colour.some((v) => facetText(["color","colour","colour_name","name","description","tags","filter_tag"]).includes(norm(v))),
            category: () => !advancedFilters.category || advancedFilters.category.some((v) => facetText(["category","categories","product_type","type","name"]).includes(norm(v))),
            theme: () => !advancedFilters.theme || advancedFilters.theme.some((v) => facetText(["theme","name","description","tags","filter_tag"]).includes(norm(v))),
            character: () => !advancedFilters.character || advancedFilters.character.some((v) => facetText(["character","name","description","tags","filter_tag"]).includes(norm(v))),
            productType: () => !advancedFilters.productType || advancedFilters.productType.some((v) => facetText(["product_type","type","category","name"]).includes(norm(v))),
            collection: () => !advancedFilters.collection || advancedFilters.collection.some((v) => facetText(["collection","name","tags","filter_tag"]).includes(norm(v))),
            pattern: () => !advancedFilters.pattern || advancedFilters.pattern.some((v) => facetText(["pattern","name","description","tags"]).includes(norm(v))),
            sleeveType: () => !advancedFilters.sleeveType || advancedFilters.sleeveType.some((v) => facetText(["sleeve_type","sleeve","name","description"]).includes(norm(v))),
            productFit: () => !advancedFilters.productFit || advancedFilters.productFit.some((v) => facetText(["fit","product_fit","name","description"]).includes(norm(v))),
            wbrand: () => !advancedFilters.wbrand || advancedFilters.wbrand.some((id) => { const b = watchInfo(p).brand; return id === "other" ? !knownWatchBrand(b) : (WBRANDS[id] || []).some((t) => b.includes(t)); }),
            wtype: () => !advancedFilters.wtype || advancedFilters.wtype.some((id) => watchInfo(p).type.includes(id)),
            wstrap: () => !advancedFilters.wstrap || advancedFilters.wstrap.some((id) => (WSTRAPS[id] || []).some((t) => termHit(watchInfo(p).strapMat, t))),
            wdial: () => !advancedFilters.wdial || advancedFilters.wdial.some((id) => (WCOLORS[id] || []).some((t) => termHit(watchInfo(p).dial, t))),
            wstrapc: () => !advancedFilters.wstrapc || advancedFilters.wstrapc.some((id) => (WCOLORS[id] || []).some((t) => termHit(watchInfo(p).strapColor, t))),
            wfeat: () => !advancedFilters.wfeat || advancedFilters.wfeat.some((id) => WFEATURES[id] && WFEATURES[id].test(watchInfo(p).feat)),
            fcat: () => !advancedFilters.fcat || advancedFilters.fcat.some((id) => FCATS[id] && defHit(fashionText(p, "cat"), FCATS[id])),
            fcolor: () => !advancedFilters.fcolor || advancedFilters.fcolor.some((id) => (FCOLORS[id] || []).some((t) => termHit(fashionText(p, "colour"), t))),
            fstyle: () => !advancedFilters.fstyle || advancedFilters.fstyle.some((id) => FSTYLES[id] && defHit(fashionText(p, "cat"), FSTYLES[id])),
            ffabric: () => !advancedFilters.ffabric || advancedFilters.ffabric.some((id) => FFABRICS[id] && defHit(fashionText(p, "fabric"), FFABRICS[id])),
            ram: () => !advancedFilters.ram || advancedFilters.ram.some((v) => { const r = phoneSpec(p).ram; return Number(v) >= 16 ? r >= 16 : r === Number(v); }),
            storage: () => !advancedFilters.storage || advancedFilters.storage.some((v) => { const r = phoneSpec(p).storage; return Number(v) >= 1024 ? r >= 1024 : r === Number(v); }),
            network: () => !advancedFilters.network || advancedFilters.network.some((v) => phoneSpec(p).network === v),
            battery: () => !advancedFilters.battery || inRange(phoneSpec(p).battery, advancedFilters.battery),
            camera: () => !advancedFilters.camera || inRange(phoneSpec(p).camera, advancedFilters.camera),
            rating: () => !advancedFilters.rating || phoneSpec(p).rating >= Math.min.apply(null, advancedFilters.rating.map(Number)),
            brand: () => !advancedFilters.brand || advancedFilters.brand.some((v) => facetText(["brand","brand_name","name"]).includes(norm(v))),
            price: () => !advancedFilters.price || advancedFilters.price.some((range) => Number(p.price || 0) >= range[0] && Number(p.price || 0) <= range[1])
        };
        if (Object.keys(advancedFilters).some((key) => key.indexOf("g_") === 0 && advancedFilters[key] && advancedFilters[key].length && !genericFacet(p, advancedFilters[key]))) return false;
        if (Object.keys(advancedFilters).some((key) => advancedFilters[key] && advancedFilters[key].length && facetChecks[key] && !facetChecks[key]())) return false;

        return true;
    }

    function sorted(list) {
        const copy = list.slice();

        if (state.sort === "price-asc") {
            copy.sort((a, b) => (Number(a.price) > 0 ? Number(a.price) : Infinity) - (Number(b.price) > 0 ? Number(b.price) : Infinity) || 0);
        } else if (state.sort === "price-desc") {
            copy.sort((a, b) => (Number(b.price) > 0 ? Number(b.price) : -1) - (Number(a.price) > 0 ? Number(a.price) : -1));
        } else if (state.sort === "rating") {
            copy.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || (Number(b.review_count) || 0) - (Number(a.review_count) || 0));
        } else if (state.sort === "discount") {
            const off = (x) => { const m = Number(x.mrp || x.original_price) || 0, pr = Number(x.price) || 0; return m > pr ? (m - pr) / m : 0; };
            copy.sort((a, b) => off(b) - off(a));
        } else if (state.sort === "name") {
            copy.sort((a, b) =>
                String(a.name).localeCompare(String(b.name))
            );
        } else {
            copy.sort((a, b) => {
                const timeA = Date.parse(a.created_at || "") || (Number(a.id) || 0);
                const timeB = Date.parse(b.created_at || "") || (Number(b.id) || 0);
                return timeB - timeA;
            });
        }

        return copy;
    }

    function pretty(slug) {
        return slug
            .replace(/[-_]+/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase());
    }

    /* ---------- URL <-> state ---------- */

    function readState() {
        const q = new URLSearchParams(window.location.search);

        state.search = (q.get("search") || "").trim();
        state.filter = (q.get("filter") || "").trim().toLowerCase();
        state.category = (q.get("category") || "").trim().toLowerCase();
        state.dept = canonicalDept((q.get("dept") || "").trim());
        if (state.dept === "kids") state.dept = "";   // Kids section removed
        state.trending = q.get("trending") === "1";

        if (state.dept === "accessories") {
            state.dept = "";
            state.category = state.category || "accessories";
        }

        state.sort = q.get("sort") || "newest";
    }

    function writeState() {
        const q = new URLSearchParams();

        if (state.search) q.set("search", state.search);
        if (state.filter) q.set("filter", state.filter);
        if (state.category) q.set("category", state.category);
        if (state.dept) q.set("dept", state.dept);
        if (state.trending) q.set("trending", "1");
        if (state.sort !== "newest") q.set("sort", state.sort);

        const qs = q.toString();

        history.pushState(
            null,
            "",
            "all_product.html" + (qs ? "?" + qs : "")
        );
    }

    /* ---------- render product cards ---------- */

    function buildCard(p) {
        const images = toList(p.images);

        // Phone products may keep their gallery under colors[defaultColor].
        if (!images.length && p.colors && typeof p.colors === "object") {
            const colorNames = Object.keys(p.colors);
            const preferred = p.defaultColor && p.colors[p.defaultColor];
            const colorGallery = toList(preferred || (colorNames.length ? p.colors[colorNames[0]] : []));
            images.push(...colorGallery);
        }

        if (!images.length && p.image_url) images.push(p.image_url);
        if (!images.length && p.image) images.push(p.image);

        const a = document.createElement("a");

        a.className = "product-card";
        a.href = "product.html?id=" + encodeURIComponent(p.id);
        a.dataset.id = p.id;
        if (deptOf(p) === "electronics") a.classList.add("is-electronics");

        const wrap = document.createElement("div");
        wrap.className = "product-image";

        const primary = document.createElement("img");

        primary.className = "primary-image";
        primary.src = images[0] || "";
        primary.alt = p.name || "Product";
        primary.loading = "lazy";

        const hover = document.createElement("img");

        hover.className = "hover-image";
        // Load the alternate image only when the user hovers the card.
        hover.dataset.src = images[1] || images[0] || "";
        hover.alt = (p.name || "Product") + " alternate view";
        hover.loading = "lazy";
        a.addEventListener("mouseenter", () => {
            if (!hover.src && hover.dataset.src) hover.src = hover.dataset.src;
        }, { once: true });

        wrap.append(primary, hover);

        const info = document.createElement("div");
        info.className = "product-info";

        const h3 = document.createElement("h3");
        h3.textContent = p.name || "";

        const sub = document.createElement("p");
        sub.textContent = p.category || "";

        const price = document.createElement("strong");

        price.textContent =
            (p.__priceVaries ? "From " : "") +
            "₹ " + Number(p.__fromPrice || p.price || 0).toLocaleString("en-IN");

        info.append(h3, sub, price);

        // Related colours are merged into this one card.
        if (p.__variants && p.__variants.length > 1) {
            const dots = document.createElement("div");
            dots.className = "card-colours";

            p.__variants.slice(0, 5).forEach((v) => {
                const img = document.createElement("img");
                img.src = v.image;
                img.alt = v.label;
                img.title = v.label;
                img.loading = "lazy";
                dots.appendChild(img);
            });

            const count = document.createElement("span");
            count.textContent = p.__variants.length + " colours";
            dots.appendChild(count);
            info.appendChild(dots);
        }

        a.append(wrap, info);

        return a;
    }

    /* ---------- filter chips ---------- */

    const DEFAULT_CHIPS = [
        ["", "All"],
        ["marvel", "Marvel"],
        ["pants", "Pants"],
        ["polos", "Polos"],
        ["linen", "Linen"],
        ["office", "Office Edit"],
        ["backpack", "Backpack"]
    ];

    const CHIP_SETS = {
        "": DEFAULT_CHIPS,
        men: DEFAULT_CHIPS,


        trending: [
            ["", "All"],
            ["@men", "Men"],
            ["@shoes", "Shoes"],
            ["@electronics", "Electronics"]
        ],

        shoes: [
            ["", "All"],
            ["sneakers", "Sneakers"],
            ["loafers", "Loafers"],
            ["sandals", "Sandals"],
            ["slides", "Slides"],
            ["boots", "Boots"]
        ],

        electronics: [
            ["", "All"],
            ["mobiles", "Mobiles"],
            ["watches", "Watches"],
            ["earbuds", "Earbuds"],
            ["headphones", "Headphones"],
            ["smartwatches", "Smartwatches"],
            ["powerbanks", "Power Banks"],
            ["keyboards", "Keyboards"]
        ],

        accessories: [
            ["", "All"],
            ["perfumes", "Perfumes"],
            ["backpack", "Backpack"]
        ]
    };

    function chipKey() {
        if (state.trending) return "trending";

        return state.dept ||
            (state.category === "accessories" ? "accessories" : "");
    }

    function filterLabel(slug) {
        const set = CHIP_SETS[chipKey()] || DEFAULT_CHIPS;

        const hit = set.concat(DEFAULT_CHIPS)
            .filter((c) => c[0] === slug)[0];

        return hit ? hit[1] : (FILTER_LABELS[slug] || pretty(slug));
    }

    function renderChips() {
        const box = $("filter-chips");

        const key = chipKey();

        if (box.dataset.set === key) return;

        box.dataset.set = key;
        box.innerHTML = "";

        (CHIP_SETS[key] || DEFAULT_CHIPS).forEach((c) => {
            const b = document.createElement("button");

            b.type = "button";
            b.className = "filter-btn";
            b.dataset.filter = c[0];
            b.textContent = c[1];

            box.appendChild(b);
        });
    }

    function heading() {
        if (state.search) {
            return "Results for “" + state.search + "”";
        }

        if (state.trending) {
            return state.filter
                ? "Trending · " + filterLabel(state.filter)
                : "Trending 🔥";
        }

        if (state.dept && state.filter) {
            return (DEPT_LABELS[state.dept] || pretty(state.dept))
                + " · " + filterLabel(state.filter);
        }

        if (state.category === "accessories" && state.filter) {
            return "Accessories · " + filterLabel(state.filter);
        }

        if (state.dept && state.category) {
            return (DEPT_LABELS[state.dept] || pretty(state.dept))
                + " · " + pretty(state.category);
        }

        if (state.category) return pretty(state.category);

        if (state.dept) {
            return DEPT_LABELS[state.dept] || pretty(state.dept);
        }

        if (state.filter) {
            return FILTER_LABELS[state.filter] || pretty(state.filter);
        }

        return "All Products";
    }

    // Spread products so similar ones are never side by side
    // (hoodies, pants, tees, coats... get mixed through the whole page).
    // Works on its own: does not need product-families.js.
    const SPREAD_TYPES = [
        ["coats", /coat|jacket|outerwear|puffer/],
        ["tracksuits", /tracksuit|sweatpants set/],
        ["hoodies", /hoodie|sweatshirt/],
        ["tops", /shirt|polo|\btees?\b/],
        ["bottoms", /pants|jeans|denim|jogger|trouser|cargo|airlight|shorts/]
    ];

    function spreadType(p) {
        const t = (String(p.name || "") + " " + String(p.category || ""))
            .toLowerCase().replace(/[-_]/g, " ");
        const hit = SPREAD_TYPES.find((r) => r[1].test(t));
        return hit ? hit[0] : "more";
    }

    function spreadSeries(p) {
        // first two words of the name = same collection ("arctic flame", "dark web")
        return String(p.name || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ")
            .split(/\s+/).filter(Boolean).slice(0, 2).join(" ");
    }

    function spreadOut(list) {
        // 1) proportional slots: each type is spaced evenly over the whole list
        const counts = {};
        const seen = {};
        list.forEach((p) => { const k = spreadType(p); counts[k] = (counts[k] || 0) + 1; });

        const slots = list.map((p) => {
            const k = spreadType(p);
            const i = seen[k] = (seen[k] || 0);
            seen[k]++;
            return { p, type: k, series: spreadSeries(p), pos: (i + 0.5) / counts[k] };
        });
        slots.sort((x, y) => x.pos - y.pos || x.type.localeCompare(y.type));

        // 2) greedy pick: never the same type within the last 3 cards (one row of 4),
        //    and never the same collection within the last 5.
        const out = [];
        const rest = slots.slice();

        while (rest.length) {
            const recent = out.slice(-3);
            const recentSeries = out.slice(-5);
            let idx = rest.findIndex((c) =>
                !recent.some((r) => r.type === c.type) &&
                !recentSeries.some((r) => r.series === c.series)
            );
            if (idx < 0) idx = rest.findIndex((c) => !recent.some((r) => r.type === c.type));
            if (idx < 0) idx = rest.findIndex((c) => !out.length || out[out.length - 1].type !== c.type);
            if (idx < 0) idx = rest.findIndex((c) => !recentSeries.some((r) => r.series === c.series));
            if (idx < 0) idx = 0;
            out.push(rest.splice(idx, 1)[0]);
        }

        return out.map((c) => c.p);
    }

    // Random order that stays the same while this tab is open (so "Back" and filters don't jump).
    let mixSeed = 0;
    function shuffled(list) {
        if (!mixSeed) {
            try { mixSeed = Number(sessionStorage.getItem("list_mix")) || 0; } catch (_) {}
            if (!mixSeed) mixSeed = Math.floor(Math.random() * 2147483646) + 1;
            try { sessionStorage.setItem("list_mix", String(mixSeed)); } catch (_) {}
        }
        let s = mixSeed;
        const out = list.slice();
        for (let i = out.length - 1; i > 0; i--) {
            s = (s * 48271) % 2147483647;
            const j = s % (i + 1);
            [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
    }

    function render() {
        let result = sorted(allProducts.filter(matches));
        let showingFallbackProducts = false;

        // Never show the old "No products match / coming soon" page.
        // If a category, search, or filter has no matches, keep the catalogue useful
        // by showing the products that are actually available instead.
        if (result.length === 0 && allProducts.length > 0) {
            result = sorted(allProducts);
            showingFallbackProducts = true;
        }

        // One card per design: colours become image variants.
        if (window.SoulFamilies) {
            result = window.SoulFamilies.collapse(result, allProducts);
        } else {
            console.warn("product-families.js not loaded: related colours are not merged.");
        }

        // Default order on every listing page: the same products, mixed up like the home page.
        if (state.sort === "newest") result = spreadOut(shuffled(result));

        const grid = $("catalog-grid");

        grid.innerHTML = "";
        // Render the first page only; append more products on demand.
        result.slice(0, PAGE_SIZE).forEach((p) => {
            grid.appendChild(buildCard(p));
        });

        const oldMore = document.getElementById("catalog-load-more");
        if (oldMore) oldMore.remove();

        if (result.length > PAGE_SIZE) {
            const more = document.createElement("button");
            more.id = "catalog-load-more";
            more.type = "button";
            more.className = "load-more-products";
            more.textContent = `Load more (${result.length - PAGE_SIZE} remaining)`;
            more.addEventListener("click", () => {
                const shown = grid.children.length;
                result.slice(shown, shown + PAGE_SIZE).forEach((p) => {
                    grid.appendChild(buildCard(p));
                });
                const remaining = result.length - grid.children.length;
                if (remaining > 0) {
                    more.textContent = `Load more (${remaining} remaining)`;
                } else {
                    more.remove();
                }
            });
            grid.insertAdjacentElement("afterend", more);
        }

        const pageHeading = showingFallbackProducts ? "Available Products" : heading();
        $("catalog-title").textContent = pageHeading;
        document.title = pageHeading + " | Clothing Store";

        const summary = $("catalog-summary");
        summary.textContent = showingFallbackProducts
            ? "Showing all available products"
            : result.length + (result.length === 1 ? " product" : " products");
        window.dispatchEvent(new CustomEvent("catalog:rendered", { detail: { count: result.length } }));

        if (
            !showingFallbackProducts &&
            (state.search ||
            state.filter ||
            state.category ||
            state.dept ||
            state.trending)
        ) {
            const clear = document.createElement("a");

            clear.href = "all_product.html";
            clear.textContent = "Clear all";

            summary.appendChild(clear);
        }

        const searchInput = $("search-input");
if (searchInput) {
    searchInput.value = state.search;
}

const sortSelect = $("sort-select");
if (sortSelect) {
    sortSelect.value = state.sort;
}

        renderChips();

        document.querySelectorAll(
            "#filter-chips .filter-btn"
        ).forEach((btn) => {
            const noExtraCategory =
                !state.category || state.category === "accessories";

            btn.classList.toggle(
                "active",
                (btn.dataset.filter || "") === state.filter &&
                noExtraCategory
            );
        });

        document.querySelectorAll(
            "#dept-chips .filter-btn"
        ).forEach((btn) => {
            const d = btn.dataset.dept || "";

            const on = d === "trending"
                ? state.trending
                : state.trending
                    ? false
                    : d === "accessories"
                        ? state.category === "accessories" && !state.dept
                        : d === state.dept &&
                            !(state.category === "accessories" && !state.dept);

            btn.classList.toggle("active", on);
        });
    }

    /* ---------- normalize catalogue categories across Supabase + bundled products ---------- */
    function soulStoreCategory(product) {
        const name = norm(product.name || product.title || "");
        const category = norm(product.category || product.subcategory || product.sub_category || "");
        const tags = norm([product.filter_tag, product.product_type, product.type, product.collection]
            .filter(Boolean).join(" "));
        const text = [name, category, tags].join(" ");
        const has = (re) => re.test(text);

        // More specific product types must be checked before their parent categories.
        if (has(/\b(perfume|fragrance|cologne|eau de parfum|attar)\b/)) return "Perfume";
        if (has(/\b(sneaker|sneakers|footwear|trainer|running shoe|casual shoe)\b/)) return "Sneakers";
        if (has(/\b(smart\s?watch|smartwatch|smart\s?band|fit\s?band|fitness tracker)\b/)) return "Smart Watch";
        if (has(/\b(camera|gopro|dslr|mirrorless)\b/)) return "Cameras";
        if (has(/\b(speaker|bluetooth speaker|echo dot)\b/)) return "Speakers";
        if (has(/\b(mobile|smartphone|iphone|android phone|redmi|samsung galaxy|oneplus)\b/) &&
            !has(/\b(phone case|mobile cover|screen protector|charger|charging cable)\b/)) return "Mobiles";
        if (has(/\b(wrist watch|analog watch|quartz watch|digital watch)\b/) &&
            !has(/\b(smart watch|smartwatch)\b/)) return "Watches";
        if (has(/\b(track\s?suit|tracksuit|track\s?pant|trackpants)\b/)) return "Track Pants";
        if (has(/\b(jogger|joggers|sweatpant|sweatpants)\b/)) return "Joggers";
        if (has(/\b(shorts|bermuda)\b/)) return "Shorts";
        if (has(/\b(jeans|denim)\b/)) return "Jeans";
        if (has(/\b(linen)\b/)) return "Linen";
        if (has(/\b(polo|pique polo)\b/)) return "Polos";
        if (has(/\b(t[ -]?shirts?|tees?|oversized tee)\b/)) return "T-Shirts";
        if (has(/\b(shirts?|button down|button-down)\b/)) return "Shirts";
        if (has(/\b(hoodie|hooded|sweatshirt|sweater|jacket|coat|puffer|thermal|winterwear|fleece)\b/)) return "Winterwear";
        if (has(/\b(trousers?|pants|cargo|chinos?|gurkha)\b/)) return "Pants";
        return "";
    }

    function normalizeSoulStoreProducts(products) {
        return products.map((product) => {
            const mapped = soulStoreCategory(product);
            if (!mapped) return product;
            const slug = mapped === "Smart Watch" ? "smartwatches" : mapped.toLowerCase().replace(/\s+/g, "-");
            const oldTags = String(product.filter_tag || "").trim();
            const tagWords = oldTags.split(/\s+/).filter(Boolean)
                .filter((tag) => !/^(tshirts?|tees?|shirts?|polos?|linen|winterwear|jeans|pants|joggers?|shorts|trackpants?|sneakers?|mobiles?|watches|smartwatches|cameras|speakers|perfume)$/i.test(tag));
            if (!tagWords.some((tag) => norm(tag) === norm(slug) || norm(tag) === norm(mapped))) tagWords.push(slug);
            return { ...product, category: mapped, filter_tag: tagWords.join(" ") };
        });
    }

    /* ---------- load products from Supabase ---------- */
    async function loadProducts() {
        const summary = $("catalog-summary");
        allProducts = [];

        // Supabase is an optional source; do not let its absence block SQLite products.
        if (window.supabaseClient) {
            try {
                const result = await window.supabaseClient
                    .from("products")
                    .select("*")
                    .order("id", { ascending: false });
                if (result.error) throw result.error;
                allProducts = result.data || [];
            } catch (error) {
                console.warn("Supabase catalogue could not be loaded:", error);
            }
        }

        // Cloudflare static build: products are loaded from Supabase plus bundled local additions.
        // Preserve all existing Supabase products and append only the new local catalogue entries.
        const addedProducts = Array.isArray(window.SOULSTORE_ADDED_PRODUCTS)
            ? window.SOULSTORE_ADDED_PRODUCTS
            : [];
        const existingIds = new Set(allProducts.map((product) => String(product.id)));
        addedProducts.forEach((product) => {
            if (existingIds.has(String(product.id))) return;
            existingIds.add(String(product.id));
            allProducts.push({ ...product });
        });

        // Kids section removed: drop any product explicitly tagged as Kids.
        allProducts = allProducts.filter((product) => ![
            product.department, product.gender, product.target_gender,
            product.audience, product.dept, product.product_department
        ].some((v) => ["kid", "kids", "child", "children"].includes(norm(v))));

        // Raven / Nordic Graphic hooded coat family removed from the catalogue.
        const removedProductIds = new Set([
            "white-raven-hooded-coat-09",
            "soul-new-rune-embroidered-hooded-coat",
            "soul-new-blue-raven-hooded-coat",
            "soul-new-crimson-phantom-assassin-hoodie",
            "soul-new-green-raven-hooded-coat",
            "soul-new-red-eagle-raven-hooded-coat",
            "soul-new-red-raven-hooded-coat",
            "soul-new-skyblue-raven-hooded-coat",
            "soul-new-white-raven-hooded-coat"
        ]);
        allProducts = allProducts.filter((product) => !removedProductIds.has(String(product.id)));

        allProducts = normalizeSoulStoreProducts(allProducts);

        if (!allProducts.length && !window.supabaseClient) {
            summary.textContent = "Products could not be loaded. Check the Flask server and Supabase configuration.";
        }
        render();
    }

    // Header search
const searchForm = $("searchForm");
const searchInput = $("search-input");

if (searchForm && searchInput) {
    searchForm.addEventListener("submit", (e) => {
        e.preventDefault();

        state.search = searchInput.value.trim();
        state.filter = "";
        state.category = "";
        state.dept = "";
        state.trending = false;

        writeState();
        render();
    });
}
function init() {
        // Apply incoming homepage filter/dept/search parameters on first page load.
        readState();

        // Filter chips

        $("filter-chips").addEventListener("click", (e) => {
            const btn = e.target.closest(".filter-btn");

            if (!btn) return;

            const accessories = chipKey() === "accessories";

            state.filter = btn.dataset.filter || "";
            state.category = accessories ? "accessories" : "";
            state.search = "";

            writeState();
            render();
        });

        // Department chips

        $("dept-chips").addEventListener("click", (e) => {
            const btn = e.target.closest(".filter-btn");

            if (!btn) return;

            const d = btn.dataset.dept || "";

            state.filter = "";
            state.search = "";
            state.trending = d === "trending";

            state.dept =
                (d === "accessories" || d === "trending") ? "" : d;

            state.category =
                d === "accessories" ? "accessories" : "";

            writeState();
            render();
        });

       // Sorting
const sortSelect = $("sort-select");

if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
        state.sort = e.target.value;
        writeState();
        render();
    });
}

        // Browser back / forward

        window.addEventListener("popstate", () => {
            readState();
            render();
        });

        render();

        // No loading screen: keep the page transition immediate.
        loadProducts().catch((error) => {
            console.error("Catalogue loading failed:", error);
        });
    }

    // Public bridge used by the advanced filter sheet.
    window.SoulStoreCatalog = {
        getProducts: function () { return allProducts.slice(); },
        getContext: function () { return { dept: state.dept || "", category: state.category || "", filter: state.filter || "", trending: !!state.trending }; },
        setAdvancedFilters: function (filters) {
            advancedFilters = filters || {};
            render();
        },
        getAdvancedFilters: function () { return JSON.parse(JSON.stringify(advancedFilters)); },
        // How many cards a filter set would show (same family-collapsing as the grid), without changing the page.
        countMatching: function (filters) {
            const saved = advancedFilters;
            advancedFilters = filters || {};
            try {
                const list = allProducts.filter(matches);
                return window.SoulFamilies ? window.SoulFamilies.collapse(list, allProducts).length : list.length;
            } finally { advancedFilters = saved; }
        },
        // Brands present in the current page context (before advanced filters), most common first; used for the Brand chips.
        contextStats: function () {
            const saved = advancedFilters;
            advancedFilters = {};
            try {
                const list = allProducts.filter(matches), counts = {};
                let sizes = 0;
                list.forEach((p) => {
                    const b = String(p.brand || "").trim();
                    if (b && !/^(x{0,3}s|s|m|l|x{0,3}l|\d+)$/i.test(b)) counts[b] = (counts[b] || 0) + 1;   // a size is not a brand
                    if (sizeEntries(p).length) sizes++;
                });
                return {
                    total: list.length,
                    hasSizes: sizes > 0,
                    brands: Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b)).slice(0, 40)
                };
            } finally { advancedFilters = saved; }
        },
        priceBounds: function () {
            const saved = advancedFilters;
            advancedFilters = {};
            try {
                const prices = allProducts.filter(matches).map((p) => Number(p.price) || 0).filter(Boolean);
                return prices.length ? { min: Math.min.apply(null, prices), max: Math.max.apply(null, prices) } : { min: 0, max: 100000 };
            } finally { advancedFilters = saved; }
        }
    };

    init();

})();