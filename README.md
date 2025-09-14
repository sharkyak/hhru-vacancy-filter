## HH.ru Employer Filter (Chrome Extension)

### Purpose

- Hide vacancy cards on hh.ru if the employer name contains any of your blocked strings (case-insensitive).

### How to install (Developer mode)

- Open Chrome and go to `chrome://extensions`.
- Enable "Developer mode" (top-right).
- Click "Load unpacked" and select the `hhru-vacancy-filter` folder.

### Configure blocked employers

- On `chrome://extensions`, find "HH.ru Employer Filter" and click "Details".
- Click "Extension options" to open the settings page.
- Paste your list, one employer per line, e.g.:
  - СберМаркетинг
  - Декартус
  - TravelLine
  - Компания 7Tech
  - Риверстарт
  - Rusprofile
- Click "Save".

### How it works

- The content script runs on `hh.ru` pages and looks for vacancy cards by selector `[data-qa="vacancy-serp__vacancy"]`.
- It finds the employer text using `[data-qa="vacancy-serp__vacancy-employer-text"]` inside the card.
- If the employer name contains any string from your list (case-insensitive), the card is hidden. On pages with the Magritte redesign (where a separate `magritte-border-element` is rendered next to the card), the script hides the common wrapper instead to avoid leaving an empty border visible.
- A MutationObserver keeps filtering dynamically loaded cards (infinite scroll).

### Notes

- Matching is by substring (contains). For exact matches, add the exact string and ensure it’s unique enough.
- To stop hiding a specific employer, remove it from the list and Save — the script will re-scan and show previously hidden cards.
