/* Shared behavior: feature-detected Popover polyfill, adaptive navbar, and VI/EN switcher */
(() => {
  "use strict";

  // 1. Load Popover polyfill only if native Popover API is unavailable
  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    import("https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js").catch(() => {});
  }

  // 2. Bilingual VI / EN toggle (URL ?lang=en overrides saved preference)
  const root = document.documentElement;
  const langButtons = document.querySelectorAll(".lang-btn[data-set-lang]");
  const params = new URLSearchParams(window.location.search);
  const queryLang = params.get("lang");
  const savedLang = (() => {
    try {
      return localStorage.getItem("dreamyfarm_site_lang");
    } catch {
      return null;
    }
  })();

  function applyLang(lang, persist) {
    const clean = lang === "en" ? "en" : "vi";
    root.dataset.lang = clean;
    root.lang = clean;
    langButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.setLang === clean));
    });
    const pageTitle = root.dataset[clean === "en" ? "titleEn" : "titleVi"];
    if (pageTitle) document.title = pageTitle;
    if (persist) {
      try {
        localStorage.setItem("dreamyfarm_site_lang", clean);
      } catch {
        // Ignore storage errors in private browsing
      }
    }
  }

  applyLang(queryLang || savedLang || "vi", false);
  langButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      applyLang(btn.dataset.setLang, true);
      syncHeaderLayout(true);
    });
  });

  // 3. Adaptive single-tree header navigation (inline when it fits, native popover when narrow)
  const header = document.querySelector(".site-header");
  const inner = header ? header.querySelector(".header-inner") : null;
  const menu = document.getElementById("site-menu");
  let lastCollapsedWidth = 0;

  function syncHeaderLayout(force) {
    if (!header || !inner || !menu) return;
    const isCurrentlyWide = header.classList.contains("is-wide");
    const currentWidth = header.clientWidth;

    if (!force && !isCurrentlyWide && currentWidth <= lastCollapsedWidth) {
      return;
    }

    const wasOpen = !isCurrentlyWide && menu.matches(":popover-open");

    header.classList.add("is-measuring");
    header.classList.add("is-wide");
    menu.removeAttribute("popover");

    const fitsInline = inner.scrollWidth <= inner.clientWidth + 1;

    if (fitsInline) {
      lastCollapsedWidth = 0;
    } else {
      header.classList.remove("is-wide");
      menu.setAttribute("popover", "auto");
      lastCollapsedWidth = currentWidth;
      if (wasOpen && typeof menu.showPopover === "function") {
        try {
          menu.showPopover();
        } catch {
          // Ignore if already open
        }
      }
    }

    requestAnimationFrame(() => header.classList.remove("is-measuring"));
  }

  if (header && inner && menu) {
    syncHeaderLayout(true);
    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver(() => syncHeaderLayout(false));
      ro.observe(header);
      ro.observe(menu);
    } else {
      window.addEventListener("resize", () => syncHeaderLayout(true));
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => syncHeaderLayout(true));
    }
  }
})();
