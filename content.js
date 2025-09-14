(() => {
  const CARD_SELECTOR = '[data-qa="vacancy-serp__vacancy"]';
  const EMPLOYER_SELECTOR = '[data-qa="vacancy-serp__vacancy-employer-text"]';

  let blocked = [];
  let observer;
  let scanScheduled = false;

  const normalize = (s) => (s || '').toString().trim().toLowerCase();

  function shouldBlock(name) {
    const n = normalize(name);
    if (!n) return false;
    return blocked.some((b) => n.includes(normalize(b)));
  }

  function scan(root = document) {
    const cards = root.querySelectorAll(CARD_SELECTOR);
    for (const card of cards) {
      const employerEl = card.querySelector(EMPLOYER_SELECTOR);
      const employerName = employerEl ? employerEl.textContent : '';
      const hide = shouldBlock(employerName);
      if (hide) {
        card.style.display = 'none';
        card.dataset.hhEmployerFiltered = '1';
      } else if (card.dataset.hhEmployerFiltered === '1') {
        card.style.display = '';
        delete card.dataset.hhEmployerFiltered;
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
              node.style.display = 'none';
              node.dataset.hhEmployerFiltered = '1';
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

