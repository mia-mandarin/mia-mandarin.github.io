// Links to other sites open in a new window. CDs play on the page instead.
document.querySelectorAll('a[href^="http"]:not([data-video-id])').forEach(function (a) {
    if (a.host !== location.host) { a.target = "_blank"; a.rel = "noopener"; }
});

// Header line once the page has scrolled.
(function () {
    var header = document.querySelector(".site-header");
    if (!header) { return; }
    var hero = document.querySelector(".hero");
    var sync = function () {
        header.classList.toggle("is-scrolled", window.scrollY > 8);
        header.classList.toggle("is-past-hero", !hero || hero.getBoundingClientRect().bottom < 160);
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    var menu = header.querySelector(".menu");
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && menu.open) {
            menu.open = false;
            menu.querySelector("summary").focus();
        }
    });
    menu.addEventListener("toggle", function () { document.body.style.overflow = menu.open ? "hidden" : ""; });
    menu.addEventListener("click", function (e) { if (e.target.closest("a")) { menu.open = false; } });
    window.matchMedia("(min-width: 1001px)").addEventListener("change", function () { menu.open = false; });
})();

// Homepage directory: each rule is a string that quivers when the pointer crosses it.
(function () {
    var nav = document.querySelector(".columns");
    if (!nav || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { return; }
    var strings = Array.from(nav.querySelectorAll(".string")).map(function (svg, i) {
        return { svg: svg, path: svg.firstElementChild, y: 0, amp: 0, start: 0, hz: 7 + i * 2 };
    });
    var running = false;
    var frame = function (now) {
        running = false;
        strings.forEach(function (s) {
            if (!s.amp) { return; }
            var t = (now - s.start) / 1000;
            var x = s.amp * Math.exp(-2.6 * t) * Math.cos(2 * Math.PI * s.hz * t);
            var h = s.svg.clientHeight;
            if (t > 1.8) { s.amp = 0; x = 0; } else { running = true; }
            // Bent at the point of contact, still at both ends.
            s.path.setAttribute("d", x ? "M20 0C20 " + s.y * 0.5 + " " + (20 + x) + " " + s.y * 0.7 + " " + (20 + x) + " " + s.y + "S20 " + (s.y + (h - s.y) * 0.5) + " 20 " + h : "M20 0V9999");
        });
        if (running) { requestAnimationFrame(frame); }
    };
    var pluck = function (s, y, amp) {
        s.y = y; s.amp = amp; s.start = performance.now();
        if (!running) { running = true; requestAnimationFrame(frame); }
    };
    var last = null;
    nav.addEventListener("pointermove", function (e) {
        strings.forEach(function (s) {
            var box = s.svg.getBoundingClientRect();
            var x = box.left + 20;
            if (last !== null && (last - x) * (e.clientX - x) <= 0 && last !== e.clientX) {
                pluck(s, e.clientY - box.top, Math.sign(e.clientX - last) * Math.min(13, 6 + Math.abs(e.clientX - last) * 0.5));
            }
        });
        last = e.clientX;
    });
    nav.addEventListener("pointerleave", function () { last = null; });
    nav.addEventListener("focusin", function (e) {
        var i = Array.from(nav.children).indexOf(e.target);
        if (i >= 0 && e.target.matches(":focus-visible")) { pluck(strings[i], 240, 8); }
    });
    strings.forEach(function (s, i) { setTimeout(function () { pluck(s, s.svg.clientHeight * (0.3 + i * 0.2), 9); }, 700 + i * 170); });
})();

// Video cabinet: one drawer open at a time. The CD being pointed at turns to face front; clicking it plays.
var openDrawer = (function () {
    var cabinet = document.querySelector(".cabinet");
    if (!cabinet) { return function () { return false; }; }
    var drawers = Array.from(cabinet.querySelectorAll(".drawer")).map(function (el) {
        return { el: el, rack: el.querySelector(".rack"), items: Array.from(el.querySelectorAll(".rack > li")), button: el.querySelector(".drawer-front"), box: el.querySelector(".drawer-in"), at: 0 };
    });
    cabinet.classList.add("is-live");

    // Where every CD stands while number d.at faces front.
    var plan = function (d) {
        var style = getComputedStyle(d.rack);
        var width = d.rack.clientWidth;
        var cd = d.items[0].offsetWidth;
        var n = d.items.length;
        var gap = parseFloat(style.getPropertyValue("--gap")) * cd;
        var peek = parseFloat(style.getPropertyValue("--peek")) * cd;
        var side = cd * 0.66;
        var edge = cd * 0.12;
        var flat = cd + peek + gap;
        var most = cd * 0.62;
        var pitch = Math.min(most, (width - 2 * edge - flat - side) / (n - 2));
        var least = cd * 0.3;
        var slide = pitch < least;
        if (slide) { pitch = least; }
        var total = (n - 1) * pitch + flat + (d.at === n - 1 ? 0 : side - pitch);
        var left = slide ? Math.max(width - total - edge, Math.min(edge, (width - cd) / 2 - d.at * pitch)) : (width - total) / 2;
        return { left: left, pitch: pitch, flat: flat, gap: gap, slide: slide };
    };
    var x = function (p, at, i) { return p.left + i * p.pitch + (i > at ? p.flat - p.pitch : i === at ? p.gap * 0.5 : 0); };
    var place = function (d) {
        var p = plan(d);
        d.items.forEach(function (li, i) {
            li.style.setProperty("--x", x(p, d.at, i) + "px");
            li.classList.toggle("is-front", i === d.at);
        });
    };
    var turn = function (d, i) {
        i = Math.max(0, Math.min(d.items.length - 1, i));
        if (i !== d.at) { d.at = i; place(d); }
    };
    // Which CD is under the pointer once everything has settled, so moving CDs never flicker.
    var under = function (d, clientX) {
        var p = plan(d);
        var at = clientX - d.rack.getBoundingClientRect().left;
        for (var i = d.items.length - 1; i > 0; i--) { if (at >= x(p, d.at, i)) { break; } }
        return i;
    };
    var settle;
    var show = function (d) {
        // While anything opens, the drawer closing keeps the same pace.
        cabinet.classList.add("is-moving");
        clearTimeout(settle);
        settle = setTimeout(function () { cabinet.classList.remove("is-moving"); }, 1400);
        drawers.forEach(function (o) {
            var open = o === d;
            o.el.classList.toggle("is-open", open);
            o.button.setAttribute("aria-expanded", String(open));
            // One drawer always stays open.
            o.button.setAttribute("aria-disabled", String(open));
            o.box.inert = !open;
        });
    };

    drawers.forEach(function (d) {
        var touch = false;
        var startX = 0;
        var startAt = 0;
        var moved = false;
        place(d);
        // A closed drawer opens from anywhere on it, including the part that slides out on hover.
        d.el.addEventListener("click", function () {
            if (!d.el.classList.contains("is-open")) { show(d); }
        });
        d.rack.addEventListener("pointermove", function (e) {
            if (e.pointerType === "mouse") { turn(d, under(d, e.clientX)); return; }
            if (!e.isPrimary || Math.abs(e.clientX - startX) < 8) { return; }
            moved = true;
            turn(d, startAt + Math.round((startX - e.clientX) / 62));
        });
        d.rack.addEventListener("pointerdown", function (e) { touch = e.pointerType !== "mouse"; startX = e.clientX; startAt = d.at; moved = false; });
        d.rack.addEventListener("focusin", function (e) { if (e.target.matches(":focus-visible")) { turn(d, d.items.indexOf(e.target.closest("li"))); } });
        // With a finger, the first tap turns a CD to the front and the next one plays it.
        d.rack.addEventListener("click", function (e) {
            var i = d.items.indexOf(e.target.closest("li"));
            if (e.detail && touch && (moved || i !== d.at)) {
                e.preventDefault();
                e.stopPropagation();
                if (!moved && i >= 0) { turn(d, i); }
            }
        });
        d.rack.addEventListener("keydown", function (e) {
            var step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
            var next = step && d.items[d.at + step];
            if (next) { e.preventDefault(); turn(d, d.at + step); next.firstElementChild.focus({ preventScroll: true }); }
        });
    });
    show(drawers[0]);
    new ResizeObserver(function () {
        cabinet.classList.add("is-resizing");
        drawers.forEach(place);
        requestAnimationFrame(function () { requestAnimationFrame(function () { cabinet.classList.remove("is-resizing"); }); });
    }).observe(cabinet);

    return function (id) {
        var d = drawers.find(function (o) { return o.el.id === id; });
        if (!d) { return false; }
        show(d);
        document.getElementById("videos").scrollIntoView();
        return true;
    };
})();

// Sideways sections: tabs, arrows and links from anywhere on the page bring the right slide into view.
(function () {
    var sliders = [];
    document.querySelectorAll(".slider").forEach(function (section) {
        var track = section.querySelector(".slides");
        var slides = Array.from(track.children);
        var tabs = Array.from(section.querySelectorAll(".tabs a"));
        var arrows = section.querySelectorAll("[data-step]");
        var index = 0;
        var fit = function () {
            track.style.height = window.innerWidth <= 860 ? slides[index].offsetHeight + parseFloat(getComputedStyle(track).paddingTop) + 24 + "px" : "";
        };
        var mark = function (i) {
            index = i;
            slides.forEach(function (s, n) { s.classList.toggle("is-current", n === i); s.inert = n !== i; });
            tabs.forEach(function (t, n) { if (n === i) { t.setAttribute("aria-current", "true"); } else { t.removeAttribute("aria-current"); } });
            arrows[0].disabled = i === 0;
            arrows[1].disabled = i === slides.length - 1;
            var bar = tabs[i].parentElement;
            bar.scrollTo({ left: tabs[i].offsetLeft - bar.offsetLeft - 24, behavior: "smooth" });
            fit();
        };
        var go = function (i, behavior) {
            track.scrollTo({ left: slides[i].offsetLeft - slides[0].offsetLeft, behavior: behavior || "auto" });
        };
        var nearest = function () {
            var x = track.scrollLeft + slides[0].offsetLeft;
            return slides.reduce(function (best, s, n) { return Math.abs(s.offsetLeft - x) < Math.abs(slides[best].offsetLeft - x) ? n : best; }, 0);
        };
        track.addEventListener("scroll", function () { var n = nearest(); if (n !== index) { mark(n); } }, { passive: true });
        arrows.forEach(function (b) { b.addEventListener("click", function () { go(Math.max(0, Math.min(slides.length - 1, index + Number(b.dataset.step)))); }); });
        window.addEventListener("resize", function () { go(index, "instant"); fit(); });
        new ResizeObserver(fit).observe(slides[0]);
        mark(0);
        sliders.push({ section: section, slides: slides, tabs: tabs, go: go });
    });
    if (!sliders.length) { return; }

    var open = function (id, link) {
        if (openDrawer(id)) { return true; }
        return sliders.some(function (s) {
            var i = s.slides.findIndex(function (el) { return el.id === id; });
            if (i < 0) { return false; }
            var fromTab = link && s.tabs.indexOf(link) !== -1;
            // From elsewhere on the page the section turns to its slide once it is in view.
            if (!fromTab) { s.section.scrollIntoView(); }
            setTimeout(function () { s.go(i); }, fromTab || !link ? 0 : 650);
            return true;
        });
    };
    document.addEventListener("click", function (e) {
        var link = e.target.closest('a[href*="#"]');
        if (!link || link.pathname !== location.pathname || e.metaKey || e.ctrlKey || e.shiftKey) { return; }
        var id = link.hash.slice(1);
        if (id && open(id, link)) {
            e.preventDefault();
            try { history.replaceState(null, "", link.hash); } catch (err) {}
        }
    });
    if (location.hash) { open(location.hash.slice(1)); }
    window.addEventListener("hashchange", function () { open(location.hash.slice(1)); });
})();

// Video links play on the page; YouTube loads only then. Without JS they open YouTube.
(function () {
    var player = document.querySelector(".player");
    if (!player) { return; }
    var box = player.querySelector("div");
    document.addEventListener("click", function (e) {
        var link = e.target.closest("a[data-video-id]");
        if (!link || e.metaKey || e.ctrlKey || e.shiftKey) { return; }
        e.preventDefault();
        var frame = document.createElement("iframe");
        frame.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(link.dataset.videoId) + "?autoplay=1&playsinline=1&rel=0";
        frame.title = link.getAttribute("aria-label") || link.textContent.trim();
        frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        frame.allowFullscreen = true;
        box.replaceChildren(frame);
        player.classList.toggle("is-tall", "tall" in link.dataset);
        player.showModal();
    });
    player.addEventListener("close", function () { box.replaceChildren(); });
    player.addEventListener("click", function (e) { if (e.target === player || e.target.closest(".player-close")) { player.close(); } });
})();

// Signed-in students see their account and remaining credits in place of "Sign in".
(function () {
    var links = document.querySelectorAll("[data-mia-account]");
    if (!links.length) { return; }
    var local = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    var apiBase = window.MIA_API_BASE || (local ? "http://localhost:8787" : "https://api.miazhao.com");
    fetch(apiBase + "/api/auth/me", { credentials: "include", headers: { "X-Requested-With": "mia-client" } }).then(function (res) {
        if (!res.ok) { throw new Error(String(res.status)); }
        return res.json();
    }).then(function (me) {
        if (!me.user) { return; }
        var total = 0;
        Object.keys(me.credits || {}).forEach(function (k) { total += me.credits[k]; });
        links.forEach(function (link) {
            link.textContent = "My Lessons";
            if (total > 0) {
                var badge = document.createElement("span");
                badge.className = "nav-account-badge";
                badge.textContent = String(total);
                badge.setAttribute("aria-label", total + (total === 1 ? " lesson credit" : " lesson credits"));
                link.append(" ", badge);
            }
        });
    }).catch(function () {});
})();

// Keep hyphenated words such as "1-on-1", "one-time" or "self-learning" on one line.
(function () {
    var re = /[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+/g;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
            var el = n.parentElement;
            if (!el || el.closest("script,style,textarea,input,code,pre,.nw,m-nw,[data-mia-setting],[data-mia-price]")) return NodeFilter.FILTER_REJECT;
            re.lastIndex = 0;
            return re.test(n.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
        var frag = document.createDocumentFragment();
        var last = 0;
        n.data.replace(re, function (word, at) {
            if (at > last) frag.appendChild(document.createTextNode(n.data.slice(last, at)));
            // A tag of its own, so the page's "span" styles never apply to it.
            var keep = document.createElement("m-nw");
            keep.textContent = word;
            frag.appendChild(keep);
            last = at + word.length;
            return word;
        });
        if (last < n.data.length) frag.appendChild(document.createTextNode(n.data.slice(last)));
        n.parentNode.replaceChild(frag, n);
    });
})();
