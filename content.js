// Polymarket Odds Converter — content script
// Modes: off | decimal | american | fractional
// Decimal precision: 2 or 3 (only applies to decimal mode)

(function () {
  "use strict";

  const BADGE_CLASS = "pm-odds-badge";
  const CENT_RE = /(\d+(?:\.\d+)?)\s*¢/;

  // Skip leaves whose own text or close ancestors flag them as
  // non-odds amounts. Polymarket P&L is normally in dollars, but fees,
  // cashback and bonuses can show in cents and would otherwise get
  // converted as if they were prices.
  const EXCLUDE_CTX_RE = /\b(?:fees?|p\s*&\s*l|p\/l|profit\s*&\s*loss|cashback|bonus|payout|funding)\b/i;

  // Polyfill so the same code runs on Chrome and Firefox.
  const api = (typeof browser !== "undefined" && browser.storage) ? browser : chrome;

  let mode = "decimal";
  let decimals = 3;

  // ─── Settings ───────────────────────────────────────────────────────

  api.storage.sync.get(["mode", "decimals"], (result) => {
    mode = PMOdds.normalizeMode(result && result.mode);
    decimals = PMOdds.normalizeDecimals(result && result.decimals);
    boot();
  });

  api.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    let needsRedraw = false;
    if (changes.mode) {
      mode = PMOdds.normalizeMode(changes.mode.newValue);
      needsRedraw = true;
    }
    if (changes.decimals) {
      decimals = PMOdds.normalizeDecimals(changes.decimals.newValue);
      needsRedraw = true;
    }
    if (!needsRedraw) return;
    removeAllBadges();
    if (mode === "off") {
      stopLoop();
    } else {
      boot();
    }
  });

  function formatLabel(cents) {
    const body = PMOdds.format(mode, cents, decimals);
    if (!body) return "";
    return " (" + body + ")";
  }

  // ─── DOM helpers ────────────────────────────────────────────────────

  const SKIP_TAGS = new Set([
    "SCRIPT", "STYLE", "NOSCRIPT", "IFRAME", "CANVAS", "SVG",
    "INPUT", "TEXTAREA", "SELECT", "OPTION", "CODE", "PRE"
  ]);

  function shouldSkipEl(el) {
    if (!el) return true;
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.classList && el.classList.contains(BADGE_CLASS)) return true;
    if (el.isContentEditable) return true;
    return false;
  }

  // Walk leaf + up to 3 ancestors looking for fee/P&L/cashback context.
  function isInExcludedContext(el) {
    let cur = el;
    for (let i = 0; cur && i < 3; i++) {
      const t = cur.textContent || "";
      if (t.length > 0 && t.length < 250 && EXCLUDE_CTX_RE.test(t)) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  // Find the LAST text node within `el` whose value contains "¢".
  // Skip text nodes that live inside one of our own badges.
  function findCentTextNode(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (p && p.closest && p.closest("." + BADGE_CLASS)) {
          return NodeFilter.FILTER_REJECT;
        }
        return n.nodeValue && n.nodeValue.indexOf("¢") !== -1
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      }
    });
    let last = null, cur;
    while ((cur = walker.nextNode())) last = cur;
    return last;
  }

  // Insert badge IMMEDIATELY after the cent text node so it lives inside the
  // same container as the cent value. Combined with display:block CSS this
  // forces the badge onto its own line directly below the cent — works
  // whether the cent's container is plain block, flex column, or flex row.
  function placeBadge(leafEl, badge) {
    try {
      const t = findCentTextNode(leafEl);
      if (t && t.parentNode) {
        const parent = t.parentNode;
        if (t.nextSibling) parent.insertBefore(badge, t.nextSibling);
        else parent.appendChild(badge);
        return true;
      }
      leafEl.appendChild(badge);
      return true;
    } catch (e) {
      return false;
    }
  }

  function findExistingBadge(leafEl) {
    const t = findCentTextNode(leafEl);
    if (t && t.nextSibling && t.nextSibling.nodeType === Node.ELEMENT_NODE
        && t.nextSibling.classList && t.nextSibling.classList.contains(BADGE_CLASS)) {
      return t.nextSibling;
    }
    return leafEl.querySelector(":scope > ." + BADGE_CLASS);
  }

  function badgeTitle() {
    if (mode === "decimal") return "Decimal odds";
    if (mode === "american") return "American odds";
    if (mode === "fractional") return "Fractional odds (UK)";
    return "";
  }

  // ─── Core scan ──────────────────────────────────────────────────────

  function scan() {
    if (mode === "off" || !document.body) return;

    const active = new Set();
    const visited = new Set();

    // Walk text nodes only — much cheaper than iterating every element and
    // recursively reading textContent on each.
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const v = n.nodeValue;
        if (!v || v.indexOf("¢") === -1) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p || shouldSkipEl(p)) return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest("." + BADGE_CLASS)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let node;
    while ((node = walker.nextNode())) {
      const el = node.parentElement;
      if (!el || visited.has(el)) continue;
      visited.add(el);

      const text = el.textContent || "";
      if (text.length > 100) continue;
      if (/spread|24h\s*vol|volume/i.test(text)) continue;

      // Exclude fee/P&L/cashback/bonus contexts (checks leaf + 3 ancestors).
      if (isInExcludedContext(el)) continue;

      // Defense in depth: ensure no child element also carries a ¢ (we want
      // the deepest leaf).
      let childHasCent = false;
      for (const c of el.children) {
        if (c.classList && c.classList.contains(BADGE_CLASS)) continue;
        if ((c.textContent || "").indexOf("¢") !== -1) {
          childHasCent = true;
          break;
        }
      }
      if (childHasCent) continue;

      // Strip badge text before regex matching so we don't read our own output.
      let clean = text;
      el.querySelectorAll("." + BADGE_CLASS).forEach((b) => {
        clean = clean.replace(b.textContent, "");
      });

      const m = clean.match(CENT_RE);
      if (!m) continue;

      const cents = parseFloat(m[1]);
      if (!isFinite(cents) || cents <= 0 || cents >= 100) continue;

      const label = formatLabel(cents);
      if (!label) continue;

      let badge = findExistingBadge(el);
      if (badge) {
        if (badge.textContent !== label) badge.textContent = label;
      } else {
        badge = document.createElement("span");
        badge.className = BADGE_CLASS;
        badge.setAttribute("aria-hidden", "true");
        badge.title = badgeTitle();
        badge.textContent = label;
        if (!placeBadge(el, badge)) continue;
      }
      active.add(badge);
    }

    // Sweep orphans (mode change, value change, removed cent, etc.)
    document.querySelectorAll("." + BADGE_CLASS).forEach((b) => {
      if (!active.has(b)) b.remove();
    });
  }

  function removeAllBadges() {
    document.querySelectorAll("." + BADGE_CLASS).forEach((el) => el.remove());
  }

  // ─── Continuous scanning ────────────────────────────────────────────

  let observer = null;
  let pollTimer = null;
  let urlObserver = null;
  let scanScheduled = false;
  let lastUrl = location.href;

  function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    requestAnimationFrame(() => {
      scanScheduled = false;
      scan();
    });
  }

  function boot() {
    if (mode === "off") return;
    setTimeout(() => {
      scan();
      startObserver();
      startPolling();
      startUrlWatch();
    }, 400);
  }

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver((mutations) => {
      if (mode === "off") return;
      for (const m of mutations) {
        if (m.type === "childList") {
          for (const n of m.addedNodes) {
            if (n.nodeType === Node.ELEMENT_NODE
                && n.classList && n.classList.contains(BADGE_CLASS)) continue;
            scheduleScan();
            return;
          }
          for (const n of m.removedNodes) {
            if (n.nodeType === Node.ELEMENT_NODE
                && n.classList && n.classList.contains(BADGE_CLASS)) continue;
            scheduleScan();
            return;
          }
        } else if (m.type === "characterData") {
          const p = m.target.parentElement;
          if (p && p.classList && p.classList.contains(BADGE_CLASS)) continue;
          scheduleScan();
          return;
        }
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(() => {
      if (mode !== "off") scan();
    }, 2000);
  }

  function startUrlWatch() {
    if (urlObserver) return;
    const target = document.querySelector("head > title") || document.head;
    if (!target) return;
    urlObserver = new MutationObserver(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        setTimeout(() => { if (mode !== "off") scan(); }, 700);
      }
    });
    urlObserver.observe(target, { childList: true, subtree: true, characterData: true });
  }

  function stopLoop() {
    if (observer) { observer.disconnect(); observer = null; }
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (urlObserver) { urlObserver.disconnect(); urlObserver = null; }
  }
})();
