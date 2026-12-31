// Header line once the page has scrolled.
(function () {
    var header = document.querySelector(".site-header");
    if (!header) { return; }
    var sync = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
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

// Homepage bookshelf: point at a book to see its cover, click to open it on its contents page.
(function () {
    var hero = document.querySelector(".hero");
    var shelf = document.querySelector(".shelf");
    if (!shelf) { return; }
    var books = shelf.querySelectorAll(".book");
    var timer;
    var show = function (book, open) {
        clearTimeout(timer);
        hero.classList.remove("is-intro");
        shelf.classList.toggle("has-open", !!open);
        books.forEach(function (b) {
            var on = b === book;
            b.classList.toggle("is-active", on);
            b.classList.toggle("is-open", on && !!open);
            b.querySelector(".book-open").setAttribute("aria-expanded", String(on && !!open));
        });
    };
    setTimeout(function () { hero.classList.remove("is-intro"); }, 2200);
    books.forEach(function (book) {
        var opener = book.querySelector(".book-open");
        var close = function () { show(book); opener.focus({ preventScroll: true }); };
        book.addEventListener("pointerenter", function (e) {
            if (e.pointerType !== "mouse" || shelf.classList.contains("has-open")) { return; }
            clearTimeout(timer);
            timer = setTimeout(show, 70, book);
        });
        book.addEventListener("pointerleave", function () { clearTimeout(timer); });
        opener.addEventListener("focus", function () {
            if (opener.matches(":focus-visible") && !shelf.classList.contains("has-open")) { show(book); }
        });
        opener.addEventListener("click", function () { show(book, !book.classList.contains("is-open")); });
        book.querySelector(".cover").addEventListener("click", close);
        book.querySelector(".book-close").addEventListener("click", close);
        book.addEventListener("keydown", function (e) { if (e.key === "Escape" && book.classList.contains("is-open")) { close(); } });
    });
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

    // Pointing at a video puts its cover on the case.
    document.querySelectorAll(".tracks").forEach(function (list) {
        var art = list.closest(".slide").querySelector(".case img");
        var swap = function (e) { var a = e.target.closest("[data-cover]"); if (a) { art.src = a.dataset.cover; } };
        list.addEventListener("pointerover", swap);
        list.addEventListener("focusin", swap);
    });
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
        frame.title = link.textContent.trim() || "Video";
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
