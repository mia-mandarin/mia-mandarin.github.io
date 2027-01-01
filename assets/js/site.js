// Links to other sites open in a new window. CDs play on the page instead.
document.querySelectorAll('a[href^="http"]:not([data-video-id])').forEach(function (a) {
    if (a.host !== location.host) { a.target = "_blank"; a.rel = "noopener"; }
});

// Header line once the page has scrolled.
(function () {
    var header = document.querySelector(".site-header");
    if (!header) { return; }
    var hero = document.querySelector(".hero, .lesson-hero");
    var sync = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    header.classList.toggle("is-past-hero", !hero || hero.getBoundingClientRect().bottom < 160);
    if (hero) { new IntersectionObserver(function (e) { header.classList.toggle("is-past-hero", !e[e.length - 1].isIntersecting); }, { rootMargin: "-160px 0px 0px" }).observe(hero); }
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
    // The part that crosses a line 40% down the window is the one being read.
    var watch = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
            if (!e.isIntersecting) { return; }
            links.forEach(function (a, i) { if (parts[i] === e.target) { a.setAttribute("aria-current", "location"); } else { a.removeAttribute("aria-current"); } });
        });
    }, { rootMargin: "-40% 0px -59%" });
    document.querySelectorAll("main > section").forEach(function (s) { watch.observe(s); });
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
    var wide = 0;
    new ResizeObserver(function () {
        // Drawers opening and closing change only the height, and the CDs must keep their movement then.
        if (cabinet.clientWidth === wide) { return; }
        wide = cabinet.clientWidth;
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

// Tells scrolling by hand from momentum, for a trackpad or wheel. Browsers do not say which it is:
// momentum is a run of events that keeps getting weaker.
var push = (function () {
    var PAUSE = 120, SPAN = 120;
    var wheel = [], heard = 0, from = 0, first = 0, free = true;
    // Strength of a typical event between two moments. Events often arrive in bunches, so their sum would mislead.
    var strength = function (a, b) {
        var d = wheel.filter(function (e) { return e.t > a && e.t <= b; }).map(function (e) { return e.d; }).sort(function (x, y) { return x - y; });
        return d.length ? d[d.length >> 1] : 0;
    };
    window.addEventListener("wheel", function (e) {
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) { return; }
        // The moment it happened, not the moment it got here: on a busy computer events come late.
        var t = e.timeStamp, last = wheel[wheel.length - 1];
        heard = performance.now();
        // A new push: after a pause, or the other way.
        if (!last || t - last.t > PAUSE || Math.sign(e.deltaY) !== last.way) { wheel = []; from = 0; free = true; }
        wheel.push({ t: t, d: Math.abs(e.deltaY), way: Math.sign(e.deltaY) });
        wheel = wheel.filter(function (w) { return t - w.t <= 2 * SPAN; });
        // Still scrolling: no weaker than a moment ago, or than when the page was stopped.
        if (!free && t - from > SPAN) {
            var recent = strength(t - SPAN, t);
            first = first || recent;
            free = t - from > 2 * SPAN && recent >= 5 && recent >= 0.95 * strength(t - 2 * SPAN, t - SPAN) || t - from > 400 && recent >= 0.9 * first;
        }
    }, { passive: true });
    // Links, tabs, keys and a finger may go as far as they like.
    ["click", "keydown", "touchstart"].forEach(function (name) { window.addEventListener(name, function () { wheel = []; free = true; }, { capture: true, passive: true }); });
    return {
        // Is the page moving because of a wheel or a trackpad?
        carried: function () { return wheel.length > 0 && performance.now() - heard <= 2 * PAUSE; },
        // After wait(): true until there is a new push, or the same one goes on by hand.
        waiting: function () { return !free && this.carried(); },
        wait: function () { from = wheel.length ? wheel[wheel.length - 1].t : 0; first = 0; free = false; }
    };
})();

// Sideways sections. Everywhere they are the browser's own sideways scroller, with tabs and arrows, and on phones and tablets
// nothing else: the page scrolls past them freely. With a mouse or trackpad, where a slide fits the window, the section also
// holds still while scrolling the page goes through its slides.
(function () {
    var sliders = [];
    var mouse = window.matchMedia("(min-width: 861px) and (hover: hover) and (pointer: fine)");
    document.querySelectorAll(".slider").forEach(function (section) {
        var track = section.querySelector(".slides");
        var slides = Array.from(track.children);
        var tabs = Array.from(section.querySelectorAll(".tabs a"));
        var arrows = section.querySelectorAll("[data-step]");
        var inner = section.querySelector(".slider-in");
        var header = document.querySelector(".site-header");
        // The browser would jump to a slide named in the address by itself, across this script.
        var names = slides.map(function (s) { var id = s.id; s.removeAttribute("id"); return id; });
        // index: the slide in view. aim: the one being moved to.
        var index = 0, aim = 0, pinned = false;
        var mark = function (i) {
            index = i;
            slides.forEach(function (s, n) { s.classList.toggle("is-current", n === i); s.inert = pinned && n !== i; });
            tabs.forEach(function (t, n) { if (n === i) { t.setAttribute("aria-current", "true"); } else { t.removeAttribute("aria-current"); } });
            arrows[0].disabled = i === 0;
            arrows[1].disabled = i === slides.length - 1;
            var row = tabs[i].parentElement;
            row.scrollTo({ left: tabs[i].offsetLeft - row.offsetLeft - 24, behavior: "smooth" });
        };
        var go = function (i, behavior) {
            aim = i;
            track.scrollTo({ left: slides[i].offsetLeft - slides[0].offsetLeft, behavior: behavior || "auto" });
        };
        var nearest = function () {
            // The last one may not reach the left edge.
            if (track.scrollLeft >= track.scrollWidth - track.clientWidth - 2) { return slides.length - 1; }
            var x = track.scrollLeft + slides[0].offsetLeft;
            return slides.reduce(function (best, s, n) { return Math.abs(s.offsetLeft - x) < Math.abs(slides[best].offsetLeft - x) ? n : best; }, 0);
        };

        // ---- Held still, with a mouse or trackpad ----
        // rest: the scrolling it takes to leave the section from its first or last slide. step: from one slide to the next.
        // head: how much of the heading scrolls off first, in a low window.
        var step = 0, rest = 0, head = 0, now = -1, hold = null, ready = false, wide = 0;
        // here: the middle of the window is in this section.
        var here = false;
        new IntersectionObserver(function (e) { here = e[e.length - 1].isIntersecting; }, { rootMargin: "-50% 0px -49%" }).observe(section);
        var start = function () { return section.getBoundingClientRect().top + window.scrollY - header.offsetHeight + head; };
        var at = function (i) { return rest + i * step; };
        // Which slide belongs to place y: -1 above the section, slides.length below it.
        var zone = function (y) {
            if (y < -1) { return -1; }
            if (y > at(slides.length - 1) + rest + 1) { return slides.length; }
            return Math.max(0, Math.min(slides.length - 1, Math.round((y - rest) / step)));
        };
        var follow = function () {
            if (!pinned) { return; }
            var top = start(), y = window.scrollY - top, z = zone(y);
            // Momentum goes no further than the next slide: there the page is held until the reader scrolls again or keeps scrolling.
            // Inside the section the page's own position is not visible, so putting it back does not show.
            if (hold === null && push.carried() && z !== now) {
                z = now + Math.sign(z - now);
                if (z >= 0 && z < slides.length) { hold = at(z); push.wait(); }
            }
            if (hold !== null) {
                if (push.waiting()) {
                    if (Math.abs(y - hold) > 1) { window.scrollTo({ top: top + hold, behavior: "instant" }); }
                    z = zone(hold);
                } else { hold = null; z = zone(y); }
            }
            now = z;
            z = Math.max(0, Math.min(slides.length - 1, z));
            if (z !== aim) { go(z); }
        };
        var held = function () { var y = window.scrollY - start(); return pinned && y > -3 && y < at(slides.length - 1) + rest + 3; };

        // Brings up slide i; away: the reader comes from elsewhere on the page.
        var turn = function (i, behavior, away) {
            if (!pinned) {
                go(i, behavior);
                if (away) { section.scrollIntoView({ behavior: behavior || "auto" }); }
                return;
            }
            hold = null;
            var still = held();
            if (still || behavior === "instant") { go(i, behavior); }
            window.scrollTo({ top: start() + at(i), behavior: still || behavior === "instant" ? "instant" : "auto" });
        };

        var measure = function () {
            // A new width moves everything above the section, so where the reader was is what counts, not where the page is now.
            var was = pinned, still = held() || here && track.clientWidth !== wide;
            hold = null;
            section.classList.remove("is-pinned", "is-tight", "is-low");
            head = 0;
            pinned = mouse.matches;
            if (pinned) {
                var room = window.innerHeight - header.offsetHeight;
                if (inner.offsetHeight > room) { section.classList.add("is-tight"); }
                if (inner.offsetHeight > room) { section.classList.add("is-low"); }
                if (inner.offsetHeight > room) {
                    head = Math.round(section.querySelector(".tabs-row").getBoundingClientRect().top - section.getBoundingClientRect().top);
                }
                pinned = inner.offsetHeight - head <= room;
                if (!pinned) { section.classList.remove("is-tight", "is-low"); head = 0; }
                step = Math.round(room * 0.75);
                rest = Math.round(room * 0.5);
                section.style.setProperty("--header", header.offsetHeight + "px");
                section.style.setProperty("--head", head + "px");
                section.style.setProperty("--travel", at(slides.length - 1) + rest + "px");
            }
            section.classList.toggle("is-pinned", pinned);
            wide = track.clientWidth;
            if (pinned || was || ready) {
                go(aim, "instant");
                if (still && (pinned || was)) { window.scrollTo({ top: start() + (pinned ? at(aim) : 0), behavior: "instant" }); }
            }
            mark(aim);
            ready = true;
            now = pinned ? zone(window.scrollY - start()) : -1;
            follow();
        };
        var settled;
        track.addEventListener("scroll", function () {
            // The window has just changed and the slides are not in place yet.
            if (track.clientWidth !== wide) { return; }
            var n = nearest();
            if (n !== index) { mark(n); }
            if (!pinned) { aim = n; return; }
            // Slid by hand: the page moves along, unseen, so that scrolling goes on from this slide.
            clearTimeout(settled);
            settled = setTimeout(function () {
                var to = nearest();
                if (to === aim || !held()) { return; }
                hold = null;
                now = aim = to;
                window.scrollTo({ top: start() + at(to), behavior: "instant" });
            }, 150);
        }, { passive: true });
        arrows.forEach(function (b) { b.addEventListener("click", function () { turn(Math.max(0, Math.min(slides.length - 1, index + Number(b.dataset.step)))); }); });
        window.addEventListener("scroll", follow, { passive: true });
        measure();
        // On a phone the browser's bars coming and going change only the window's height, which matters to nothing here.
        var size = window.innerWidth + "x" + window.innerHeight;
        var resized = function () {
            var next = window.innerWidth + "x" + (mouse.matches ? window.innerHeight : 0);
            if (next !== size) { size = next; measure(); }
        };
        window.addEventListener("resize", resized);
        mouse.addEventListener("change", measure);
        // Fonts and pictures may change how tall the slides are.
        var tall = 0;
        new ResizeObserver(function () {
            var h = Math.max.apply(null, slides.map(function (s) { return s.offsetHeight; }));
            if (mouse.matches && h !== tall) { tall = h; measure(); }
        }).observe(track);
        sliders.push({ section: section, names: names, turn: turn });
    });
    if (!sliders.length) { return; }

    var open = function (id, link) {
        if (openDrawer(id)) { return true; }
        return sliders.some(function (s) {
            var i = s.names.indexOf(id);
            if (i < 0) { return false; }
            s.turn(i, link ? "auto" : "instant", !link || !s.section.contains(link));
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
    if (location.hash) {
        var arrive = function () {
            var id = location.hash.slice(1), target = document.getElementById(id);
            if (!open(id) && target) { target.scrollIntoView({ behavior: "instant" }); }
        };
        arrive();
        // The browser makes its own jump to the address once everything has loaded; on a reload it goes back to where the reader was.
        if (performance.getEntriesByType("navigation")[0].type === "navigate") { 
            // Without an animation, which would go on past the place set here.
            document.documentElement.style.scrollBehavior = "auto";
            window.addEventListener("load", function () { setTimeout(function () { arrive(); document.documentElement.style.scrollBehavior = ""; }, 60); });
        }
    }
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
