# ManaKeep

A personal, local-first Magic: The Gathering collection and deck PWA. One user, no accounts. App code is public; collection data and credentials must never be committed here.

## Current stage: 1 — Local library, TXT import and backups

Stage 0 and the simplified Stage 1 are complete. Built: React + TypeScript + Vite PWA, offline shell, responsive five-tab layout, IndexedDB library, reviewed TXT imports, proxy copies and JSON backup export/restore. GitHub sync and credentials were deferred by agreement. Scryfall search, artwork, prices, deck assignment and editing remain later stages.

The visual reference is the user's iPhone ManaBox screenshots: near-black surfaces, mint selected states, pill search bars, a two-column mobile deck grid and three-column card thumbnails. Imported decklists now populate the deck grid. Card thumbnails use text placeholders until artwork arrives in Stage 2. Personal screenshot content and collection exports must not be copied into this public repository.

### Stage 1 workflow

1. Open **Settings → Import cards**. Choose **General collection** for owned cards or **Decklist** for a plan. Paste a TXT export or select a file (up to 2 MB). Give decklists a name.
2. Select **Review import**. Check every printing, quantity, foil and commander marker. Malformed lines and unsupported sections block the whole import; nothing is silently skipped. Confirm to save.
3. In **Collection**, choose **General collection**, **All collection** or **Including proxies**. Click a thumbnail to change the Proxy switch for all or some copies. Proxy entries show a small badge.
4. Export a JSON backup in Settings. Restore previews both libraries' counts and requires a separate **Replace library with backup** action; it replaces, rather than merges. Export the current library before restoring. Invalid or newer-version backups are rejected. Backup files are private and must stay outside this repository.

TXT lines follow `quantity Name (SET) collector-number`, optionally followed by `*F*`. Collector numbers remain strings (including suffixes, stars and identifiers such as `OLD-42`). Names can include accents, parentheses and `//`. `// COMMANDER` marks commander lines until a blank line or another supported section. Supported remaining headings: `// MAIN`, `// MAINBOARD`, `// DECK`. Other sections, such as sideboards, must be imported separately in a later stage. Repeated lines combine only when set, collector number, foil and commander role match.

Collection imports **add owned real copies**. Exact repeat imports are blocked even if the line order changes; overlapping but nonidentical exports cannot be reliably deduplicated. Import only disjoint exports. A commander-marked deck export is blocked from collection import. Decklists **do not create ownership or move any cards**, even when printings overlap with a collection. This avoids guessing whether a deck export represents additional copies. Physical assignment, substitution of printings, missing-card views, and new deck editing remain Stage 5.

- **General collection:** unassigned real copies.
- **All collection:** every real copy, including copies assigned to decks, counted once.
- **Including proxies:** every real and proxy copy, including assigned copies.

Assigned-copy filtering is supported by the data model; assigning copies in the UI comes in the deck stage. Proxies always contribute zero to value, including in the Including proxies view. Real and proxy copies are separate entries, and splitting a stack preserves its total quantity. No monetary values are shown until prices are available. Price-cache data is never part of a library backup.

### Storage and privacy

The library is stored in this origin's IndexedDB, on this device and browser only. Clearing website data can erase it; Safari and a Home Screen install may have separate storage. Export a backup before switching browsers, installing, resetting, or moving devices. No collection data is sent to GitHub and no token is required. Failed storage writes leave the previous transaction intact. A revision check prevents another open tab from silently overwriting newer changes; reload when prompted.

The versioned model retains exact set/collector-number/foil identifiers and a nullable Scryfall ID. Stage 2 will resolve printings to Scryfall IDs without guessing editions. Backup validation checks schema, quantities, unique IDs and deck references. Backups preserve proxy flags, locations, commander designations, imported decklists and repeat-import history; unknown credential and price fields are discarded.

The working name is **ManaKeep**. Other name ideas: Folio, Manafolio, Cardkeep.

## Run locally

Use Node.js 24 or newer.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Open the printed URL at `/manakeep/`. The service worker is enabled only in production builds. Use `npm run build` followed by `npm run preview` for offline checks. Installation on iPhone requires HTTPS; use the deployed Pages URL rather than an HTTP LAN address.

## GitHub Pages setup

1. In `fthielen/manakeep`, open **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**. No deployment token is needed.
3. Push to `main`, or run **Actions → Check and deploy to GitHub Pages → Run workflow**.
4. Wait for the build and deploy jobs to pass. Visit <https://fthielen.github.io/manakeep/>.

The Vite base, manifest ID, scope and start URL use `/manakeep/`. Update them together if the repository name changes. Pull requests run checks without deploying.

## Scaffold manual verification

### iPhone

- Open the Pages URL in Safari. Confirm Decks opens first, with readable text and no horizontal scrolling.
- Confirm near-black surfaces, mint selected icons, compact section tabs, and readable card thumbnails.
- Tap all five bottom tabs. Check the selected tab and heading change, and the tab bar clears the home indicator.
- In Safari choose **Share → Add to Home Screen** (enable **Open as Web App** if offered). Confirm the ManaKeep icon and name.
- Launch from the home screen. Confirm the app opens standalone and content clears the notch.
- After one successful online launch, close the app, enable airplane mode and reopen. Confirm the shell and all tabs still open. Reconnect afterwards.

### Laptop

- Open the Pages URL. Confirm the navigation appears in a left sidebar and all five tabs work.
- Confirm the compact near-black and mint layout matches the mobile visual style.
- Narrow the browser to phone width. Confirm navigation moves to the bottom without overlap or sideways scrolling.
- Use Tab and Enter to navigate. Confirm visible keyboard focus and the selected destination.
- After the service worker has installed, reload while offline. Confirm the shell still loads. In developer tools, inspect the manifest and verify the icons, start URL and scope use `/manakeep/`.

Real iPhone installation and safe-area behavior require a physical-device check; automated tests cannot establish them.

## Stage 1 manual verification

Use a small disposable export, not the only copy of your collection. Keep backup files private.

### iPhone

- In Safari on HTTPS, import a small TXT file or paste text in Settings; verify the review before confirming. Try a malformed line and verify confirmation is disabled.
- In Collection, open a card with multiple copies, switch one copy to Proxy, and save. Verify General/All exclude that copy and Including proxies shows it with its badge.
- Close the card, relaunch, and verify quantities and the badge persist. Check the dialog, keyboard, bottom navigation, notch and home indicator for overlap.
- Import a named decklist with a commander section. Open the deck tile and verify the commander is marked; collection quantities must stay unchanged.
- Export a backup to Files. Select it for restore, inspect the replacement summary, cancel once, then restore. Verify real/proxy copies and decklists are preserved.
- After one successful online production launch, enable airplane mode and reopen. Verify imported cards still load and proxy edits persist. Check Safari and Home Screen storage separately and use backups to transfer if needed.

### Laptop

- Repeat the import, proxy, decklist and backup round-trip above. Reimport the same TXT and verify it is blocked. Try an invalid JSON file and verify the existing library survives.
- Open two tabs. Save in one, then try changing data in the stale tab. Verify a reload message appears instead of overwriting newer changes.
- Use Tab/Enter to open a card, Space to change Proxy, Escape to cancel, and save changes. Check focus returns to the card when it remains visible.
- Resize from laptop width to phone width; check the three-column mobile thumbnails, deck tiles, file inputs, review panel and dialog for overflow. Reload offline after the service worker installs.

Automated logic/storage/UI tests run with `npm test`. Production-browser checks additionally cover actual IndexedDB persistence, proxy splitting/badges, duplicate blocking, decklist isolation, backup download/restore/cancel, malformed backups, phone/laptop overflow and offline reload. Physical iPhone installation, Files interactions and safe areas still require the manual checks above.

## Stage boundaries

Stop after each stage, commit it separately, provide manual checks, and wait for confirmation before starting the next.

0. Scaffold (complete).
1. Local data model, IndexedDB, reviewed TXT imports, proxy tracking and backups (complete; simplified by agreement).
2. Scryfall search and collection.
3. Owned and unowned lists.
4. Additional CSV and text import/export options (initial TXT import is in Stage 1).
5. Deck editor and owned/missing cards.
6. Deck stats, legality and current official Commander bracket rules.
7. Price cache, offline and performance polish.

Write logic tests alongside each stage. Prices belong in a device cache, never the private data JSON. Resolve printings to Scryfall IDs in Stage 2. Private GitHub sync, conflict handling and token setup are deferred until separately requested. Never put tokens in this repository or GitHub Actions.

## Project map

- `src/App.tsx`: accessible navigation.
- `src/LibraryPanel.tsx`: imports, collection overviews, proxy dialog, decklists and backups.
- `src/data.ts`: versioned model, TXT parser, proxy/view/value rules and backup validation.
- `src/storage.ts`: IndexedDB transactions and revision protection.
- `src/data.test.ts`, `src/storage.test.ts`, `src/LibraryPanel.test.tsx`: Stage 1 tests using synthetic data.
- `src/styles.css`: responsive layout and iPhone safe areas.
- `vite.config.ts`: Pages base path, manifest and precached shell.
- `public/`: original SVG and PNG installation icons.
- `.github/workflows/deploy.yml`: tests, type checking/build and Pages deployment.
- `src/App.test.tsx`: navigation and scaffold checks.

## Attribution

ManaKeep is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.

Card data and images in later stages will be provided by Scryfall. ManaKeep is not affiliated with Scryfall or ManaBox.

Build dependency note: npm overrides pin patched `glob` and `minimatch` releases used by Workbox. Reassess these overrides when updating `vite-plugin-pwa`; the Stage 0 build and precache generation are verified with them.
