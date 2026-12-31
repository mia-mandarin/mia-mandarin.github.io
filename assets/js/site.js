// Links to other sites open in a new window. CDs play on the page instead.
document.querySelectorAll('a[href^="http"]:not([data-video-id])').forEach(function (a) {
    if (a.host !== location.host) { a.target = "_blank"; a.rel = "noopener"; }
});

// Header line once the page has scrolled.
(function () {
    var header = document.querySelector(".site-header");
    if (!header) { return; }
    var hero = document.querySelector(".hero, .lesson-hero");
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

// The header marks the part of the page being read.
(function () {
    var links = Array.from(document.querySelectorAll(".site-header [data-section]"));
    var parts = links.map(function (a) { return document.getElementById(a.hash.slice(1)); });
    if (!links.length) { return; }
    var sync = function () {
        var line = window.innerHeight * 0.4, now = null;
        document.querySelectorAll("main > section").forEach(function (s) { if (s.getBoundingClientRect().top <= line) { now = s; } });
        links.forEach(function (a, i) { if (parts[i] === now) { a.setAttribute("aria-current", "location"); } else { a.removeAttribute("aria-current"); } });
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
})();

// Homepage opening: the lesson clips play in turn behind the title, each fading into the next.
(function () {
    var hero = document.querySelector(".hero");
    if (!hero) { return; }
    var clips = Array.from(hero.querySelectorAll("video"));
    var items = Array.from(hero.querySelectorAll(".hero-lessons li"));
    var button = hero.querySelector(".hero-pause");
    var player = document.querySelector(".player");
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || (navigator.connection && navigator.connection.saveData);
    var at = 0, paused = false, visible = true;
    if (still) { return; }

    var load = function (v) { if (!v.src) { v.src = v.dataset.src; v.preload = "auto"; } };
    var run = function () {
        if (paused || !visible || document.hidden || player.open) { clips.forEach(function (v) { v.pause(); }); return; }
        load(clips[at]);
        clips[at].play().then(function () { button.hidden = false; }).catch(function () {});
    };
    var next = function () {
        at = (at + 1) % clips.length;
        load(clips[at]);
        clips[at].currentTime = 0;
        clips.forEach(function (v, i) { v.classList.toggle("is-on", i === at); });
        items.forEach(function (li, i) { li.classList.toggle("is-on", i === at); li.style.setProperty("--p", 0); });
        run();
    };
    clips.forEach(function (v, i) {
        v.addEventListener("timeupdate", function () {
            if (i !== at || !v.duration) { return; }
            items[i].style.setProperty("--p", v.currentTime / v.duration);
            // The next clip is fetched only when this one is well under way.
            if (v.duration - v.currentTime < 10) { load(clips[(i + 1) % clips.length]); }
        });
        v.addEventListener("ended", function () { if (i === at) { next(); } });
    });
    button.addEventListener("click", function () {
        paused = !paused;
        button.classList.toggle("is-paused", paused);
        button.setAttribute("aria-label", paused ? "Play background video" : "Pause background video");
        run();
    });
    new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; run(); }).observe(hero);
    document.addEventListener("visibilitychange", run);
    new MutationObserver(run).observe(player, { attributes: true, attributeFilter: ["open"] });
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
    show(drawers.find(function (d) { return d.el.classList.contains("is-open"); }) || drawers[0]);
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

// Video links open on the page; YouTube loads only then. Without JS they open YouTube.
// No autoplay: YouTube counts a view only when its own play button is pressed.
(function () {
    var player = document.querySelector(".player");
    if (!player) { return; }
    var box = player.querySelector("div");
    document.addEventListener("click", function (e) {
        var link = e.target.closest("a[data-video-id]");
        if (!link || e.metaKey || e.ctrlKey || e.shiftKey) { return; }
        e.preventDefault();
        var frame = document.createElement("iframe");
        frame.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(link.dataset.videoId) + "?playsinline=1&rel=0";
        frame.title = link.getAttribute("aria-label") || link.textContent.trim();
        frame.allow = "encrypted-media; fullscreen; picture-in-picture";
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
