/* Shared behavior: feature-detected Popover polyfill, adaptive navbar, and multi-language switcher */
(() => {
  "use strict";

  // 1. Load Popover polyfill only if native Popover API is unavailable
  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    import("https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js").catch(() => {});
  }

  // 2. Multi-language switcher (English default; URL ?lang=xx overrides saved preference)
  const SUPPORTED_LANGS = ["en", "vi", "es", "fr", "ja", "ko", "zh"];
  const DEFAULT_LANG = "en";
  const STORAGE_KEY = "dreamyfarm_site_lang";

  const root = document.documentElement;
  const langSelect = document.getElementById("lang-select");
  const metaDesc = document.querySelector('meta[name="description"]');
  const ogTitle = document.querySelector('meta[property="og:title"]');
  const ogDesc = document.querySelector('meta[property="og:description"]');
  const i18nDict = window.DREAMY_FARM_I18N || {};

  // Snapshot original English content so we never duplicate English strings in JS
  const baseText = new Map();
  const baseHtml = new Map();
  const baseAlt = new Map();
  const baseAria = new Map();

  const textNodes = document.querySelectorAll("[data-i18n-key]");
  const htmlNodes = document.querySelectorAll("[data-i18n-html]");
  const altNodes = document.querySelectorAll("[data-i18n-alt]");
  const ariaNodes = document.querySelectorAll("[data-i18n-aria]");

  textNodes.forEach((el) => baseText.set(el, el.textContent));
  htmlNodes.forEach((el) => baseHtml.set(el, el.innerHTML));
  altNodes.forEach((el) => baseAlt.set(el, el.getAttribute("alt") || ""));
  ariaNodes.forEach((el) => baseAria.set(el, el.getAttribute("aria-label") || ""));

  const baseTitle = document.title;
  const baseMetaDesc = metaDesc ? metaDesc.getAttribute("content") : "";
  const baseOgTitle = ogTitle ? ogTitle.getAttribute("content") : "";
  const baseOgDesc = ogDesc ? ogDesc.getAttribute("content") : "";

  function normalizeLang(value) {
    if (!value) return null;
    const code = String(value).trim().toLowerCase().split("-")[0];
    return SUPPORTED_LANGS.includes(code) ? code : null;
  }

  const params = new URLSearchParams(window.location.search);
  const queryLang = normalizeLang(params.get("lang"));
  const savedLang = (() => {
    try {
      return normalizeLang(localStorage.getItem(STORAGE_KEY));
    } catch {
      return null;
    }
  })();

  function applyLang(lang, persist) {
    const clean = normalizeLang(lang) || DEFAULT_LANG;
    const dict = clean === "en" ? null : i18nDict[clean] || null;

    root.dataset.lang = clean;
    root.lang = clean;

    if (langSelect && langSelect.value !== clean) {
      langSelect.value = clean;
    }

    textNodes.forEach((el) => {
      const key = el.dataset.i18nKey;
      el.textContent = dict && Object.hasOwn(dict, key) ? dict[key] : baseText.get(el);
    });

    htmlNodes.forEach((el) => {
      const key = el.dataset.i18nHtml;
      el.innerHTML = dict && Object.hasOwn(dict, key) ? dict[key] : baseHtml.get(el);
    });

    altNodes.forEach((el) => {
      const key = el.dataset.i18nAlt;
      el.setAttribute("alt", dict && Object.hasOwn(dict, key) ? dict[key] : baseAlt.get(el));
    });

    ariaNodes.forEach((el) => {
      const key = el.dataset.i18nAria;
      el.setAttribute("aria-label", dict && Object.hasOwn(dict, key) ? dict[key] : baseAria.get(el));
    });

    const titleKey = root.dataset.metaTitleKey;
    const descKey = root.dataset.metaDescKey;
    const nextTitle = dict && titleKey && Object.hasOwn(dict, titleKey) ? dict[titleKey] : baseTitle;
    const nextDesc = dict && descKey && Object.hasOwn(dict, descKey) ? dict[descKey] : baseMetaDesc;

    document.title = nextTitle;
    if (metaDesc) metaDesc.setAttribute("content", nextDesc);
    if (ogTitle) ogTitle.setAttribute("content", clean === "en" ? baseOgTitle : nextTitle);
    if (ogDesc) ogDesc.setAttribute("content", clean === "en" ? baseOgDesc : nextDesc);

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, clean);
      } catch {
        // Ignore storage errors in private browsing
      }
    }
  }

  const initialLang = queryLang || savedLang || DEFAULT_LANG;
  if (initialLang !== DEFAULT_LANG) {
    applyLang(initialLang, false);
  } else if (langSelect) {
    langSelect.value = DEFAULT_LANG;
  }

  if (langSelect) {
    langSelect.addEventListener("change", () => {
      applyLang(langSelect.value, true);
      syncHeaderLayout(true);
    });
  }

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
