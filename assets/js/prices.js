// Live prices, lesson lengths and booking rules from the lesson API. The text rendered from
// data/site.yaml stays in place whenever the API cannot be reached.
(function () {
    if (!document.querySelector("[data-mia-price], [data-mia-duration], [data-book-lesson]")) { return; }
    var local = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    var apiBase = window.MIA_API_BASE || (local ? "http://localhost:8787" : "https://api.miazhao.com");
    var KEY = "mia_currency", EVENT = "mia-currency-change";
    var PREFIX = { USD: "US$", EUR: "€", GBP: "£" };

    fetch(apiBase + "/api/public/config", { credentials: "include", headers: { "X-Requested-With": "mia-client" } }).then(function (res) {
        if (!res.ok) { throw new Error(String(res.status)); }
        return res.json();
    }).then(function (config) {
        var types = {};
        (config.lesson_types || []).forEach(function (t) { types[t.id] = t; });
        var rates = {};
        Object.keys(PREFIX).forEach(function (c) {
            var r = (config.fx_rates || {})[c] || (c === "USD" && config.usd_rate);
            if (typeof r === "number" && r > 0) { rates[c] = r; }
        });
        var box = document.querySelector("[data-mia-currency-box]");
        var options = ["CAD"].concat(Object.keys(rates));
        var shown = "CAD";
        // Pages without the switch always show the price that is charged.
        if (box) { try { var saved = localStorage.getItem(KEY); if (options.indexOf(saved) !== -1) { shown = saved; } } catch (e) {} }

        function format(cents, currency) {
            var cur = String(currency || "CAD").toUpperCase();
            if (shown !== "CAD" && cur === "CAD" && cents > 0) {
                return "~" + PREFIX[shown] + Math.max(1, Math.round(cents * rates[shown] / 100)).toLocaleString("en-US");
            }
            return cur + "$" + (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));
        }
        function render() {
            document.querySelectorAll("[data-mia-price]").forEach(function (el) {
                var parts = el.dataset.miaPrice.split(":");
                var pricing = (types[parts[0]] || {}).pricing;
                if (!pricing) { return; }
                if (parts[1] === "plan") {
                    var plan = (pricing.subscription || []).slice().sort(function (a, b) { return a.unit_price_cents - b.unit_price_cents; });
                    var row = el.closest("td");
                    if (row) { row.style.visibility = plan.length ? "" : "hidden"; }
                    if (plan.length) { el.textContent = (plan[0].unit_price_cents < plan[plan.length - 1].unit_price_cents ? "from " : "") + format(plan[0].unit_price_cents, plan[0].currency); }
                    return;
                }
                var qty = Number(parts[1]) || 1;
                var tier = null;
                (pricing.one_time || []).forEach(function (t) { if (t.min_qty <= qty && (!tier || t.min_qty > tier.min_qty)) { tier = t; } });
                if (tier) { el.textContent = format(tier.unit_price_cents * (parts[2] === "total" ? qty : 1), tier.currency); }
            });
            if (!box || options.length < 2) { return; }
            box.hidden = false;
            box.querySelector("[data-mia-currency-note]").textContent = shown === "CAD" ? "" : "Approximate. You pay in Canadian dollars.";
            box.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.textContent === shown)); });
        }
        function choose(next, announce) {
            shown = options.indexOf(next) === -1 ? "CAD" : next;
            if (announce) {
                try { localStorage.setItem(KEY, shown); } catch (e) {}
                window.dispatchEvent(new CustomEvent(EVENT, { detail: shown }));
            }
            render();
        }
        if (box) {
            options.forEach(function (c) {
                var b = document.createElement("button");
                b.type = "button";
                b.textContent = c;
                b.addEventListener("click", function () { choose(c, true); });
                box.querySelector("[data-mia-currency-switch]").appendChild(b);
            });
            // The booking calendar has its own switch; both follow each other.
            window.addEventListener(EVENT, function (e) { if (e.detail && e.detail !== shown) { choose(e.detail, false); } });
            window.addEventListener("storage", function (e) { if (e.key === KEY) { choose(e.newValue || "CAD", false); } });
        }
        render();
        document.querySelectorAll("[data-mia-setting]").forEach(function (el) {
            var v = config[el.dataset.miaSetting];
            if (typeof v === "number") { el.textContent = String(v); }
        });
        document.querySelectorAll("[data-mia-duration]").forEach(function (el) {
            var type = types[el.dataset.miaDuration];
            if (type) { el.textContent = type.duration_min + " min"; }
        });
        // Lessons switched off in the admin console lose their booking links.
        document.querySelectorAll("[data-book-lesson]").forEach(function (el) { if (!types[el.dataset.bookLesson]) { el.hidden = true; } });
    }).catch(function () {});
})();
