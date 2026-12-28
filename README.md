# Tools for medicine

Static source for https://machaalanimd.github.io/. The collection hosts Sage, Folio, and CPRS Workbench without accounts, analytics, a backend, or persistent user-state storage.

- Sage: `/projects/sage/`, copied at deploy time from https://marcmachaalani.com/projects/sage/ by `scripts/mirror-sage.mjs`. Its files are not in this repository, so the Sage links do not work when serving the source folder directly.
- Folio: `/folio/`, an independent internal medicine and cardiology reference.
- CPRS Workbench: `/cprs/`, note templates that import into CPRS, a setup checklist, a paste cleaner, and browser-based clinical workflow utilities.

## Folio

Folio presents 210 internal medicine topics across 18 organ systems alongside a dedicated Cardiology Reference. Content renders as selectable, reflowing HTML paragraphs, headings, lists, callouts, diagrams, and responsive tables.

Folio uses a calm editorial interface with clean sans-serif typography, warm paper surfaces, and automatic light/dark themes (with an in-memory toggle). The home page offers search-everywhere and an 18-system directory. Each system page provides a system switcher, an instant title filter, and section previews for every topic. Search (`/` or `⌘K`) spans every topic, section heading, and table, shows highlighted snippets, and links straight to the matching section. Static `#topic` and `#topic/section` hashes support direct links.

In a topic, a sticky system sidebar, an “On this page” contents rail with scroll tracking, copy-link and focus buttons per section, adjustable text size, and previous/next topic links assist navigation; on phones the contents open as a bottom sheet. Search, reading list, theme, and text-size state remain in memory and clear on reload.

## Run and verify

```sh
node scripts/verify.mjs
node --test cprs/tests/*.test.mjs
python3 -m http.server 5173
```

The verifier checks topic and page coverage, native HTML block types, table-grid positions and merged spans, clinically meaningful medication/dose pairings, safe HTML rendering, abbreviation search, memory-only state, Cardiology Reference structure, edited topic currency, and independence from external institutional manual references.

## Publication

GitHub Pages uses `.github/workflows/pages.yml`. Every push to `main` runs the verifier, stages only the public site files, adds Sage's published files and deploys the resulting static artifact. The workflow also runs daily to pick up new Sage releases. If Sage cannot be fetched, the deployment fails and the previous site stays up. No secrets are stored in this source.

## Folio editions

Edited and newly authored topics live in `folio/editions/<topic-id>.md` (syntax at the top of `scripts/build-editions.mjs`). After editing, run `node scripts/build-editions.mjs` to regenerate `folio/editions.mjs`. An edited topic replaces the base catalog text in the reader and in search. `node scripts/verify.mjs` checks that `folio/editions.mjs` is up to date and reports any numerical thresholds from the base entry that an edit omits.
