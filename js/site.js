(function () {
  function menuFallback() {
    document.querySelectorAll(".elementor-menu-toggle").forEach(function (btn) {
      if (btn.dataset.fawBound) return;
      btn.dataset.fawBound = "1";
      btn.addEventListener("click", function (event) {
        event.preventDefault();
        var widget = btn.closest(".elementor-widget-nav-menu");
        if (!widget) return;
        var open = widget.classList.toggle("elementor-active");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    });
  }

  function loadMoreFallback() {
    document.querySelectorAll(".elementor-widget-posts").forEach(function (widget) {
      var btn = widget.querySelector(".elementor-button-wrapper .elementor-button");
      var anchor = widget.querySelector(".e-load-more-anchor");
      if (!btn || !anchor || btn.dataset.fawBound) return;
      btn.dataset.fawBound = "1";
      btn.addEventListener("click", function (event) {
        event.preventDefault();
        var next = anchor.getAttribute("data-next-page");
        if (!next || btn.dataset.loading === "1") return;
        btn.dataset.loading = "1";
        fetch(next, { credentials: "same-origin" })
          .then(function (res) { return res.text(); })
          .then(function (html) {
            var doc = new DOMParser().parseFromString(html, "text/html");
            var posts = doc.querySelectorAll(".elementor-widget-posts .elementor-posts-container > .elementor-post");
            var container = widget.querySelector(".elementor-posts-container");
            posts.forEach(function (post) { container.appendChild(document.importNode(post, true)); });
            var nextAnchor = doc.querySelector(".elementor-widget-posts .e-load-more-anchor");
            var nextPage = nextAnchor && nextAnchor.getAttribute("data-next-page");
            var page = nextAnchor ? parseInt(nextAnchor.getAttribute("data-page") || "0", 10) : 0;
            var max = parseInt(anchor.getAttribute("data-max-page") || "0", 10);
            if (nextPage && page < max) {
              anchor.setAttribute("data-next-page", nextPage);
              anchor.setAttribute("data-page", String(page));
            } else if (btn.parentElement) {
              btn.parentElement.remove();
            }
          })
          .finally(function () { btn.dataset.loading = "0"; });
      });
    });
  }

  function formFallback() {
    document.querySelectorAll("form.elementor-form").forEach(function (form) {
      if (form.dataset.fawBound) return;
      form.dataset.fawBound = "1";
      form.addEventListener("submit", function (event) {
        if (window.elementorFrontend) return;
        event.preventDefault();
        var data = new FormData(form);
        data.append("action", "elementor_pro_forms_send_form");
        data.append("referrer", location.toString());
        form.classList.add("elementor-form-waiting");
        fetch("https://freedomandwhiskeyus.com/wp-admin/admin-ajax.php", { method: "POST", body: data })
          .then(function (res) { return res.json(); })
          .then(function (res) {
            form.classList.remove("elementor-form-waiting");
            var ok = res && res.success;
            var msg = (res && res.data && res.data.message) || (ok ? "Your submission was successful." : "Your message could not be sent.");
            var note = document.createElement("div");
            note.className = ok ? "elementor-message elementor-message-success" : "elementor-message elementor-message-danger";
            note.setAttribute("role", "alert");
            note.textContent = msg;
            form.appendChild(note);
            if (ok) form.reset();
          })
          .catch(function () {
            form.classList.remove("elementor-form-waiting");
          });
      });
    });
  }

  window.addEventListener("DOMContentLoaded", function () {
    var started = Date.now();
    (function check() {
      if (window.elementorFrontend) return;
      if (Date.now() - started > 1200) {
        menuFallback();
        loadMoreFallback();
        formFallback();
        return;
      }
      setTimeout(check, 40);
    })();
  });
})();
