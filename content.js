(() => {
  const CARD_SELECTOR = '[data-qa="vacancy-serp__vacancy"]';
  const EMPLOYER_SELECTOR = '[data-qa="vacancy-serp__vacancy-employer-text"]';
  const PERIODIC_SCAN_INTERVAL_MS = 10000;

  let blocked = [];
  let observer;
  let scanScheduled = false;
  let periodicScanId;

  const normalize = (s) =>
    (s || '')
      .toString()
      .normalize('NFKC')
      // remove zero-width and BOM-like invisibles
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      // convert non-breaking spaces used by hh.ru to regular spaces
      .replace(/[\u00A0\u202F]/g, ' ')
      // collapse all whitespace to single spaces
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

  function shouldBlock(name) {
    const n = normalize(name);
    if (!n) return false;
    return blocked.some((b) => n.includes(normalize(b)));
  }

  function getHideTarget(cardEl) {
    const parent = cardEl && cardEl.parentElement;
    // In Magritte redesign, a sibling border element is rendered next to the card.
    // Hide the common wrapper if it contains the border element to avoid empty borders.
    if (parent && parent.querySelector && parent.querySelector('[class*="magritte-border-element"]')) {
      return parent;
    }
    return cardEl;
  }

  function clearHiddenFlags(el) {
    if (!el) return;
    if (el.dataset && el.dataset.hhEmployerFiltered === '1') {
      el.style.display = '';
      delete el.dataset.hhEmployerFiltered;
    }
  }

  function scan(root = document) {
    const cards = root.querySelectorAll(CARD_SELECTOR);
    for (const card of cards) {
      const employerEl = card.querySelector(EMPLOYER_SELECTOR);
      const employerName = employerEl ? employerEl.textContent : '';
      const hide = shouldBlock(employerName);
      const target = getHideTarget(card);
      if (hide) {
        if (target) {
          target.style.display = 'none';
          target.dataset.hhEmployerFiltered = '1';
        }
      } else {
        // Unhide either the card or its wrapper if previously hidden.
        clearHiddenFlags(card);
        clearHiddenFlags(target);
      }
    }
  }

  function scheduleScan(root) {
    if (scanScheduled) return;
    scanScheduled = true;
    requestAnimationFrame(() => {
      scanScheduled = false;
      scan(root || document);
    });
  }

  function startObserver() {
    if (observer) observer.disconnect();
    observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type !== 'childList') continue;
        for (const node of m.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches && node.matches(CARD_SELECTOR)) {
            const employerEl = node.querySelector(EMPLOYER_SELECTOR);
            const employerName = employerEl ? employerEl.textContent : '';
            if (shouldBlock(employerName)) {
              const target = getHideTarget(node);
              if (target) {
                target.style.display = 'none';
                target.dataset.hhEmployerFiltered = '1';
              }
            }
          } else if (node.querySelector && node.querySelector(CARD_SELECTOR)) {
            scheduleScan(node);
          }
        }
      }
    });
    const target = document.body || document.documentElement;
    if (target) observer.observe(target, { childList: true, subtree: true });
  }

  function loadAndInit() {
    chrome.storage.sync.get({ blockedEmployers: [] }, (res) => {
      blocked = Array.isArray(res.blockedEmployers)
        ? res.blockedEmployers.filter(Boolean)
        : [];
      scan();
      startObserver();
      if (periodicScanId) clearInterval(periodicScanId);
      periodicScanId = setInterval(() => {
        scan();
      }, PERIODIC_SCAN_INTERVAL_MS);
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    if (changes.blockedEmployers) {
      blocked = Array.isArray(changes.blockedEmployers.newValue)
        ? changes.blockedEmployers.newValue.filter(Boolean)
        : [];
      scan();
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAndInit);
  } else {
    loadAndInit();
  }
})();
