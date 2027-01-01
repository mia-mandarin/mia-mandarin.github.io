// Live prices, lesson lengths and booking rules from the lesson API. The text rendered from
// data/site.yaml stays in place whenever the API cannot be reached.
(function () {
    if (!document.querySelector("[data-mia-price], [data-mia-duration], [data-book-lesson]")) { return; }
    var local = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    var apiBase = window.MIA_API_BASE || (local ? "http://localhost:8787" : "https://api.miazhao.com");
    var KEY = "mia_currency", EVENT = "mia-currency-change";
    // The booking calendar and the student portal use the same key and event, so one choice holds everywhere.
    var PREFIX = { USD: "US$", EUR: "€", GBP: "£" };

    fetch(apiBase + "/api/public/config", { credentials: "include", headers: { "X-Requested-With": "mia-client" } }).then(function (res) {
        if (!res.ok) { throw new Error(String(res.status)); }
        return res.json();
    }).then(function (config) {
        var types = {};
        (config.lesson_types || []).forEach(function (t) { types[t.id] = t; });
        var rates = config.fx_rates || {};
        var options = ["CAD"].concat(Object.keys(rates).filter(function (c) { return rates[c] > 0; }));
        var box = document.querySelector("[data-mia-currency-box]");
        var shown = "CAD";
        function use(c) { shown = options.indexOf(c) === -1 ? "CAD" : c; }
        function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
        use(saved());

        function format(cents, currency) {
            var cur = String(currency || "CAD").toUpperCase();
            if (shown !== "CAD" && cur === "CAD" && cents > 0) {
                var value = Math.max(1, Math.round(cents * rates[shown] / 100));
                if (PREFIX[shown]) { return "~" + PREFIX[shown] + value.toLocaleString("en-US"); }
                if (value >= 10000) { value = Math.round(value / 100) * 100; }
                return "~" + new Intl.NumberFormat("en-US", { style: "currency", currency: shown, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(value);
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
                    if (plan.length) { el.textContent = (plan[0].unit_price_cents < plan[plan.length - 1].unit_price_cents ? "from " : "") + format(plan[0].unit_price_cents, plan[0].currency); }
                    return;
                }
                var qty = Number(parts[1]) || 1;
                var tier = null;
                (pricing.one_time || []).forEach(function (t) { if (t.min_qty <= qty && (!tier || t.min_qty > tier.min_qty)) { tier = t; } });
                if (tier) { el.textContent = format(tier.unit_price_cents * (parts[2] === "total" ? qty : 1), tier.currency); }
            });
            document.querySelectorAll("[data-mia-currency-note]").forEach(function (el) { el.textContent = shown === "CAD" ? "" : "Approximate. You pay in Canadian dollars."; });
            if (box && options.length > 1) { box.hidden = false; box.querySelector("select").value = shown; }
        }
        if (box) {
            var select = box.querySelector("select");
            var names = window.Intl && Intl.DisplayNames ? new Intl.DisplayNames(["en"], { type: "currency" }) : null;
            options.forEach(function (c) { select.add(new Option(names ? c + " – " + names.of(c) : c, c)); });
            select.addEventListener("change", function () {
                try { localStorage.setItem(KEY, select.value); } catch (e) {}
                window.dispatchEvent(new CustomEvent(EVENT, { detail: select.value }));
            });
        }
        window.addEventListener(EVENT, function (e) { use(e.detail); render(); });
        // Chosen in another tab.
        window.addEventListener("storage", function (e) { if (e.key === KEY) { use(saved()); render(); } });
        render();
        document.querySelectorAll("[data-mia-setting]").forEach(function (el) {
            var v = config[el.dataset.miaSetting];
            if (typeof v === "number") { el.textContent = String(v); }
        });
        document.querySelectorAll("[data-mia-duration]").forEach(function (el) {
            var type = types[el.dataset.miaDuration];
            if (type) { el.textContent = type.duration_min + " min"; }
        });
        available(types, config.lesson_types || []);
    }).catch(function () {});

    // What is switched off in the admin console is not shown: lessons, lesson packs and lesson plans.
    function available(types, list) {
        var each = function (selector, fn) { document.querySelectorAll(selector).forEach(fn); };
        var sells = function (id, offer) {
            var t = types[id];
            if (!t) { return false; }
            if (offer === "plan") { return t.allows_subscription !== false && ((t.pricing || {}).subscription || []).length > 0; }
            return t.allows_packages !== false && (!t.pack_presets || t.pack_presets.indexOf(Number(offer)) !== -1);
        };
        each("[data-lesson]", function (el) { el.hidden = !types[el.dataset.lesson]; });

        // Pack table: drop the rows nobody can buy, then the columns, then the whole block.
        var sold = { packs: false, plan: false }, columns = {};
        each("[data-mia-packs] tbody tr", function (row) {
            var any = false;
            row.querySelectorAll("[data-offer]").forEach(function (cell) {
                var ok = sells(cell.dataset.column, cell.dataset.offer);
                cell.classList.toggle("is-off", !ok);
                if (ok) { any = columns[cell.dataset.column] = sold[cell.dataset.offer === "plan" ? "plan" : "packs"] = true; }
            });
            row.hidden = !any;
        });
        each("[data-mia-packs] [data-column]", function (cell) { cell.hidden = !columns[cell.dataset.column]; });
        each("[data-mia-packs]", function (box) { box.hidden = !sold.packs && !sold.plan; });
        each("[data-mia-sold]", function (el) { el.hidden = !sold[el.dataset.miaSold]; });

        // Booking buttons and the calendar move on to a lesson that is open.
        var first = list[0];
        each(".btn[data-book-lesson]", function (el) {
            if (types[el.dataset.bookLesson]) { return; }
            if (!first) { el.hidden = true; return; }
            el.dataset.bookLesson = first.id;
            el.textContent = "Book a lesson";
        });
        var booking = document.getElementById("miaBooking");
        if (booking && first && !types[booking.getAttribute("lesson-type")]) { booking.setAttribute("lesson-type", first.id); }
    }
})();
