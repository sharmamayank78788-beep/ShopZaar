/* Shared by the store pages (index / product / all_product / cart):
   - cart icon gets a live item-count badge
   - account icon shows the logged-in customer's initial (logged out -> opens the login page) */
(function () {
    "use strict";

    // ----- account icon -----
    var auth = window.StoreAuth;
    var link = document.querySelector('.ref-actions a[aria-label="Account"]');
    if (!auth || !link) return;

    var user = auth.current();

    if (!user) {
        link.href = "signin.html";
        link.title = "Login / Sign up";
        return;
    }

    link.href = "profile.html";
    link.title = user.name;
    link.textContent = "";

    var dot = document.createElement("span");
    dot.className = "user-dot";
    dot.textContent = (user.name || "?").charAt(0).toUpperCase();
    link.appendChild(dot);
})();
