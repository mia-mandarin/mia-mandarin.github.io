// A booking link opens the calendar on its own kind of lesson; "?lesson=" does the same from other pages.
(function () {
    var booking = document.getElementById("miaBooking");
    var wanted = new URLSearchParams(location.search).get("lesson");
    if (["trial_30", "private_50", "duo_50"].indexOf(wanted) !== -1) { booking.setAttribute("lesson-type", wanted); }
    document.querySelectorAll("[data-book-lesson]").forEach(function (link) {
        link.addEventListener("click", function () { booking.setAttribute("lesson-type", link.dataset.bookLesson); });
    });
    // The calendar draws inside its own shadow root, so the shared theme is added there.
    customElements.whenDefined("mia-booking").then(function () {
        if (!booking.shadowRoot) { return; }
        var theme = document.createElement("link");
        theme.rel = "stylesheet";
        theme.href = booking.dataset.theme;
        booking.shadowRoot.append(theme);
    });
    var more = document.querySelector("[data-show-reviews]");
    if (more) {
        more.addEventListener("click", function () {
            document.getElementById("reviewList").classList.add("is-open");
            more.remove();
        });
    }
})();
