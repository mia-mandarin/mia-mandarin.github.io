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
