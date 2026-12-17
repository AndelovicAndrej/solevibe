// Banner de cookies SoleVibe (Accept / Refuz)
(function () {
    const KEY = "solevibe-cookie-consent";

    function getConsent() {
        try {
            return localStorage.getItem(KEY);
        } catch (e) {
            return null;
        }
    }

    function setConsent(value) {
        try {
            localStorage.setItem(KEY, value);
        } catch (e) {
            // stocarea locala poate fi blocata; bannerul se inchide oricum
        }
    }

    function showBanner() {
        if (document.getElementById("cookieBanner")) return;

        const banner = document.createElement("div");
        banner.id = "cookieBanner";
        banner.className = "cookie-banner";
        banner.setAttribute("role", "dialog");
        banner.setAttribute("aria-live", "polite");
        banner.setAttribute("aria-label", "Setări cookie-uri");

        banner.innerHTML = `
            <p>
                Folosim doar cookie-uri necesare pentru autentificare și coș.
                Poți accepta sau refuza cookie-urile opționale.
                <a href="/cookies.html">Politica de cookies</a>
            </p>
            <div class="cookie-actions">
                <button type="button" class="outline-button" data-consent="rejected">Refuz</button>
                <button type="button" class="main-button" data-consent="accepted">Accept</button>
            </div>
        `;

        banner.addEventListener("click", event => {
            const button = event.target.closest("[data-consent]");
            if (!button) return;

            setConsent(button.dataset.consent);
            banner.remove();
        });

        document.body.appendChild(banner);
    }

    if (!getConsent()) {
        showBanner();
    }

    const resetButton = document.getElementById("resetConsent");

    if (resetButton) {
        resetButton.addEventListener("click", () => {
            try {
                localStorage.removeItem(KEY);
            } catch (e) {}

            showBanner();
        });
    }
})();
