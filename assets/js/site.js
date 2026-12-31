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

// Homepage bookshelf: point at a book to see its cover, click to open it and go to its section.
(function () {
    var hero = document.querySelector(".hero");
    var books = document.querySelectorAll(".book");
    if (!books.length) { return; }
    var still = window.matchMedia("(prefers-reduced-motion: reduce)");
    var timer;
    var show = function (book) {
        hero.classList.remove("is-intro");
        books.forEach(function (b) { b.classList.toggle("is-active", b === book); });
    };
    setTimeout(function () { hero.classList.remove("is-intro"); }, 2200);
    books.forEach(function (book) {
        var link = book.querySelector("a");
        var touch = false;
        book.addEventListener("pointerenter", function (e) {
            if (e.pointerType !== "mouse") { return; }
            clearTimeout(timer);
            timer = setTimeout(show, 70, book);
        });
        book.addEventListener("pointerleave", function () { clearTimeout(timer); });
        link.addEventListener("pointerdown", function (e) { touch = e.pointerType !== "mouse"; });
        link.addEventListener("focus", function () { if (link.matches(":focus-visible")) { show(book); } });
        link.addEventListener("click", function (e) {
            if (e.metaKey || e.ctrlKey || e.shiftKey) { return; }
            // On touch screens the first tap turns the book, the second opens it.
            if (touch && !book.classList.contains("is-active")) { e.preventDefault(); touch = false; show(book); return; }
            show(book);
            if (still.matches) { return; }
            e.preventDefault();
            if (book.classList.contains("is-opening")) { return; }
            book.classList.add("is-opening");
            setTimeout(function () {
                var target = document.querySelector(link.getAttribute("href"));
                target.scrollIntoView();
                target.setAttribute("tabindex", "-1");
                target.focus({ preventScroll: true });
                try { history.pushState(null, "", link.getAttribute("href")); } catch (err) {}
            }, 1050);
            setTimeout(function () { book.classList.remove("is-opening"); }, 2200);
        });
    });
})();

// Video covers: YouTube loads only when the visitor presses play. Without JS the cover links to YouTube.
document.querySelectorAll("a[data-video-id]").forEach(function (cover) {
    cover.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) { return; }
        e.preventDefault();
        var box = document.createElement("div");
        box.className = cover.className + " is-playing";
        var frame = document.createElement("iframe");
        frame.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(cover.dataset.videoId) + "?autoplay=1&playsinline=1&rel=0";
        frame.title = cover.dataset.videoTitle || "Video";
        frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        frame.allowFullscreen = true;
        box.appendChild(frame);
        cover.replaceWith(box);
        frame.focus();
    });
});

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
