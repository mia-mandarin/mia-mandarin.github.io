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

// Tells scrolling by hand from momentum. Browsers do not say which it is: with a finger on the glass it shows,
// with a trackpad or wheel momentum is a run of events that keeps getting weaker.
var push = (function () {
    var PAUSE = 120, SPAN = 120;
    var wheel = [], heard = 0, from = 0, first = 0, count = 0, finger = false, glide = false, free = true;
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
        if (!last || t - last.t > PAUSE || Math.sign(e.deltaY) !== last.way) { wheel = []; from = 0; free = true; count++; }
        wheel.push({ t: t, d: Math.abs(e.deltaY), way: Math.sign(e.deltaY) });
        wheel = wheel.filter(function (w) { return t - w.t <= 2 * SPAN; });
        glide = false;
        // Still scrolling: no weaker than a moment ago, or than when the page was stopped.
        if (!free && t - from > SPAN) {
            var recent = strength(t - SPAN, t);
            first = first || recent;
            free = t - from > 2 * SPAN && recent >= 5 && recent >= 0.95 * strength(t - 2 * SPAN, t - SPAN) || t - from > 400 && recent >= 0.9 * first;
        }
    }, { passive: true });
    window.addEventListener("touchstart", function () { finger = true; glide = false; wheel = []; free = true; count++; }, { passive: true });
    window.addEventListener("touchmove", function () { glide = true; }, { passive: true });
    ["touchend", "touchcancel"].forEach(function (name) { window.addEventListener(name, function (e) { finger = e.touches.length > 0; }, { passive: true }); });
    // Links, tabs and keys may go as far as they like.
    ["click", "keydown"].forEach(function (name) { window.addEventListener(name, function () { glide = false; wheel = []; free = true; }, true); });
    return {
        // Is the page moving because of a wheel, a trackpad or a finger that has let go?
        carried: function () {
            return !finger && (glide || wheel.length > 0 && performance.now() - heard <= 2 * PAUSE);
        },
        // Goes up by one with every new push.
        count: function () { return count; },
        touching: function () { return finger; },
        // After wait(): true until there is a new push, or the same one goes on by hand.
        waiting: function () { return !free && this.carried(); },
        wait: function () { from = wheel.length ? wheel[wheel.length - 1].t : 0; first = 0; free = false; }
    };
})();

// Sideways sections: tabs, arrows and links from anywhere on the page bring the right slide into view.
// The section holds still while scrolling the page goes through its slides, so none is passed over.
(function () {
    var sliders = [];
    document.querySelectorAll(".slider").forEach(function (section) {
        var track = section.querySelector(".slides");
        var slides = Array.from(track.children);
        var tabs = Array.from(section.querySelectorAll(".tabs a"));
        var arrows = section.querySelectorAll("[data-step]");
        var inner = section.querySelector(".slider-in");
        var bar = section.querySelector(".tabs-row");
        var header = document.querySelector(".site-header");
        // index: the slide in view. aim: the one being moved to. at[i]: how far down the section slide i begins.
        // extra[i]: how much of slide i does not fit the window.
        // rest: the scrolling it takes to leave the section from its first or last slide.
        var index = 0, aim = 0, step = 0, rest = 0, at = [], extra = [], settled;
        var mark = function (i) {
            index = i;
            slides.forEach(function (s, n) { s.classList.toggle("is-current", n === i); s.inert = n !== i; });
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
            var x = track.scrollLeft + slides[0].offsetLeft;
            return slides.reduce(function (best, s, n) { return Math.abs(s.offsetLeft - x) < Math.abs(slides[best].offsetLeft - x) ? n : best; }, 0);
        };
        var start = function () { return section.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(inner).top); };
        // Which slide belongs to place y: -1 above the section, slides.length below it.
        var zone = function (y) {
            var last = slides.length - 1, i = 0;
            if (y < -1) { return -1; }
            if (y > at[last] + extra[last] + rest + 1) { return last + 1; }
            while (i < last && y >= at[i + 1] - step / 2) { i++; }
            return i;
        };
        // Momentum goes no further than the next slide: there the page is held until the reader scrolls again or keeps scrolling.
        // Inside the section the page's own position is not visible, so putting it back does not show.
        // turned: the finger on the glass has already brought a new slide, shown from edge; letting go brings no other.
        // from: where the page was when this push began.
        var now = -1, hold = null, turned = false, edge = 0, lift = null, from = 0, place = 0, seen = 0;
        var inside = function (z) { return z >= 0 && z < slides.length; };
        var stop = function (y) { hold = y; push.wait(); };
        var follow = function () {
            var top = start(), y = window.scrollY - top, z = zone(y);
            if (push.count() !== seen) { seen = push.count(); from = place; turned = false; }
            if (hold === null) {
                // A slide taller than the window is read to its end first: a push that began before the end stops there, and
                // the next one turns the slide. Only a finger that goes on a long way past the end turns it at once.
                var end = null;
                if (inside(now) && extra[now] && !turned) {
                    var head = at[now], foot = head + extra[now];
                    if (y > foot && from > head - step / 2 && from < foot - 3) { end = foot; }
                    if (y < head && from < foot + step / 2 && from > head + 3) { end = head; }
                }
                if (push.touching()) {
                    lift = null;
                    if (end !== null && Math.abs(y - end) < step) { z = now; lift = end; }
                    if (z !== now) {
                        turned = inside(z);
                        edge = turned ? at[z] + (z < now ? extra[z] : 0) : 0;
                    }
                    if (turned) { lift = edge; }
                } else if (push.carried()) {
                    if (end !== null) { stop(end); }
                    // The finger has already turned to this slide: it stays at its beginning.
                    else if (turned) { stop(edge); }
                    else if (z !== now) {
                        z = now + Math.sign(z - now);
                        if (inside(z)) { stop(at[z] + (z < now ? extra[z] : 0)); }
                    }
                }
            }
            if (hold !== null) {
                if (push.waiting()) {
                    if (Math.abs(y - hold) > 1) { window.scrollTo({ top: top + hold, behavior: "instant" }); }
                    y = hold;
                    z = zone(y);
                } else {
                    hold = null;
                    from = y;
                }
            }
            now = z;
            place = y;
            var seenAt = turned && hold === null && push.touching() ? edge : y;
            slides.forEach(function (s, n) { s.style.translate = extra[n] ? "0 " + -Math.max(0, Math.min(extra[n], seenAt - at[n])) + "px" : ""; });
            z = Math.max(0, Math.min(slides.length - 1, z));
            if (z !== aim) { go(z); }
        };
        // lift: where the page comes to rest when the finger leaves the glass, if not where it is.
        window.addEventListener("touchend", function () {
            if (lift !== null && hold === null && !push.touching()) { stop(lift); follow(); }
            lift = null;
        }, { passive: true });
        var held = function () { var y = window.scrollY - start(); return y > -3 && y < at[at.length - 1] + extra[extra.length - 1] + rest + 3; };
        // Brings up slide i: the page moves to the place that belongs to it.
        var turn = function (i, behavior) {
            hold = null;
            var still = held();
            if (still) { go(i, behavior); }
            window.scrollTo({ top: start() + at[i], behavior: still || behavior === "instant" ? "instant" : "auto" });
        };
        var size = "";
        var measure = function () {
            // On a phone the address bar coming and going changes only the window's height.
            var now = [window.innerWidth, window.innerWidth > 860 && window.innerHeight].concat(slides.map(function (s) { return s.offsetHeight; })).join();
            if (now === size) { return; }
            var still = size && held();
            hold = null;
            section.classList.remove("is-pinned", "is-tight", "is-long");
            section.style.height = "100lvh";
            var bars = section.offsetHeight;
            section.style.height = "100svh";
            bars -= section.offsetHeight;
            var room = section.offsetHeight - header.offsetHeight;
            section.style.height = "";
            if (inner.offsetHeight > room) { section.classList.add("is-tight"); }
            var long = inner.offsetHeight > room;
            if (long) { section.classList.replace("is-tight", "is-long"); }
            section.style.setProperty("--header", header.offsetHeight + "px");
            section.style.setProperty("--head", Math.round(bar.getBoundingClientRect().top - section.getBoundingClientRect().top) + "px");
            section.classList.add("is-pinned");
            var pad = getComputedStyle(track), space = track.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom) - bars; // what shows while the phone's browser bars are there
            step = Math.round(room * (window.innerWidth > 860 ? 0.75 : 0.5));
            rest = Math.round(room * 0.5);
            var sum = rest;
            slides.forEach(function (s, n) {
                extra[n] = long ? Math.max(0, s.offsetHeight - Math.floor(space)) : 0;
                at[n] = sum;
                sum += extra[n] + step;
            });
            section.style.setProperty("--travel", sum - step + rest + "px");
            size = [window.innerWidth, window.innerWidth > 860 && window.innerHeight].concat(slides.map(function (s) { return s.offsetHeight; })).join();
            go(index, "instant");
            if (still) { window.scrollTo({ top: start() + at[index], behavior: "instant" }); }
            follow();
        };
        track.addEventListener("scroll", function () {
            // Moving to a button below the window's edge with the keyboard scrolls the page instead.
            if (track.scrollTop) { var down = track.scrollTop; track.scrollTop = 0; window.scrollBy({ top: down, behavior: "instant" }); }
            var n = nearest();
            if (n !== index) { mark(n); }
            // Slid by hand: the page moves along, unseen, so that scrolling goes on from this slide.
            clearTimeout(settled);
            settled = setTimeout(function () {
                var to = nearest();
                if (to === aim || !held()) { return; }
                hold = null;
                now = to;
                window.scrollTo({ top: start() + at[to] + (to < aim ? extra[to] : 0), behavior: "instant" });
                aim = to;
            }, 150);
        }, { passive: true });
        arrows.forEach(function (b) { b.addEventListener("click", function () { turn(Math.max(0, Math.min(slides.length - 1, index + Number(b.dataset.step)))); }); });
        window.addEventListener("scroll", follow, { passive: true });
        window.addEventListener("resize", measure);
        measure();
        mark(0);
        now = zone(window.scrollY - start());
        follow();
        var watch = new ResizeObserver(measure);
        slides.forEach(function (s) { watch.observe(s); });
        sliders.push({ section: section, slides: slides, tabs: tabs, turn: turn });
    });
    if (!sliders.length) { return; }

    var open = function (id, link) {
        if (openDrawer(id)) { return true; }
        return sliders.some(function (s) {
            var i = s.slides.findIndex(function (el) { return el.id === id; });
            if (i < 0) { return false; }
            s.turn(i, link ? "auto" : "instant");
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
        if (performance.getEntriesByType("navigation")[0].type === "navigate") { window.addEventListener("load", function () { setTimeout(arrive, 60); }); }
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
