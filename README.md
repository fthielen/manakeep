# ManaKeep

A personal, local-first Magic: The Gathering collection and deck PWA. One user, no accounts. App code is public; collection data and credentials must never be committed here.

## Current stage: 3 — Owned and unowned lists

Stages 0–3 are complete. Built: the PWA shell, IndexedDB library, reviewed TXT imports, proxy copies, JSON backups, Scryfall printing search, artwork and card details, exact import resolution, adding/removing owned copies, and owned/unowned lists with quantity-safe moves and acquisition. GitHub sync and credentials were deferred by agreement. Prices, deck assignment, deck editing and additional import/export formats remain later stages.

The visual reference is the user's iPhone ManaBox screenshots: near-black surfaces, mint selected states, pill search bars, five connected mana-colour navigation dots, a two-column mobile deck grid and three-column card thumbnails. Imported decklists now populate the deck grid. Card thumbnails display Scryfall artwork after search or exact lookup; unresolved or unavailable images retain text placeholders. Personal screenshot content and collection exports must not be copied into this public repository.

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

The versioned model retains exact set/collector-number/foil identifiers and a nullable Scryfall ID. Stage 2 resolves exact printings to Scryfall IDs without guessing editions. Version 1 backups remain compatible. Backup validation checks schema, quantities, unique IDs, deck references, list kinds and owned-list membership. Version 2 backups additionally preserve lists and wanted entries. Backups preserve proxy flags, locations, commander designations, imported decklists and repeat-import history; unknown credential and price fields are discarded.

The working name is **ManaKeep**. Other name ideas: Folio, Manafolio, Cardkeep.

## Stage 2 workflow

- **Search:** enter a card name or Scryfall query, then submit. Results show individual English printings with set and collector number. Use **Load more printings** for additional pages. Open a printing to read its rules and view its image; double-faced printings have **Show other face**. Select quantity, Nonfoil/Foil and Proxy before **Add to collection**. Supported finishes are offered by the printing; etched-only printings cannot be added as regular foil.
- **Collection:** filter the current overview by name, set, collector number or cached type. Open a card for details, Proxy changes or removal. Removal uses the selected number of copies and a separate confirmation; imported decklists remain unchanged. Identical unassigned copies added from search combine only when printing, finish and proxy status match.
- **Imported cards:** use **Load artwork & details** in Collection or Settings. Exact set/collector numbers are looked up in batches of at most 75 with one shared request queue (at least 110 ms between API requests). A match also requires a matching card/front-face name, supported finish, and any already-recorded Scryfall ID. Unmatched entries are listed and kept as imported. No quantities, proxy flags, locations, or printings are silently replaced. Lookup can be cancelled. Every successful batch is cached immediately and can display artwork before the final Scryfall IDs are saved. A later network failure or cancellation keeps that metadata for retry, while owned quantities, proxies and locations remain unchanged. Retry skips exact printings already cached; missing or unsupported printings remain listed and can be retried later. One malformed record is skipped rather than discarding the other cards in its batch. Exact imported printings can use valid non-English records; search results remain English-only.
- **Deck artwork:** imported deck tiles use the commander's art when available, otherwise the first card. Decklist rows display printing thumbnails after lookup. This is display only; assigning physical cards still comes later.

Search requires a connection. Local collection filtering, saved quantities/proxies, and previously cached details work offline. Metadata is kept in a separate disposable IndexedDB cache; prices and full API responses are discarded. The production service worker caches viewed Scryfall images (up to 300 for 30 days), with a text fallback if an image is unavailable. Artwork that has not been viewed or has been evicted is not guaranteed offline. JSON backups preserve Scryfall IDs but exclude metadata, artwork, and prices; use lookup again after restoring on a new device. Storage/cache failures and stale-tab writes are reported instead of pretending a save succeeded.

Scryfall receives submitted search queries and set/collector identifiers during lookup. Owned quantities, proxy flags, deck names and backups are not sent. No API key, account or GitHub token is required. Search queries are restricted to English printings for this stage. No prices or collection valuation are displayed yet; proxies remain excluded from the value helper.

## Stage 3 workflow

1. Open **Lists → New list**, enter a name, and choose **Owned** (binder/trade pile) or **Unowned** (wishlist/ideas). Lists can be renamed, filtered by name/type, and deleted after review. Their type is fixed so changing a label cannot accidentally create or erase ownership.
2. **Owned lists organize existing physical copies.** In Collection, open a card, choose a quantity and a destination under **Move copies to**, then use **Move copies**. A partial move splits the stack while preserving the exact printing, foil and proxy status. Move between owned lists or back to **General collection — no list**. Save any Proxy changes first. Deck-bound copies cannot be moved in this stage.
3. **General collection includes all non-deck-bound real copies**, whether unlisted or organized in an owned list. Owned-list membership labels the location; it does not duplicate cards or hide available cards from General. All collection counts each real copy once. Including proxies additionally includes proxy copies. Proxy badges/exclusions apply in owned lists too; select **Including proxies** within a list to see them.
4. Open a list and choose **Find cards for this list**. Search preselects that destination. For an owned destination, adding records **additional owned copies**, rather than moving existing ones. For an unowned destination, adding records **wanted copies only** and leaves owned totals unchanged. The search detail's **Add to** selector can also choose any list or General collection.
5. In an unowned list, open a card to set its wanted quantity or Proxy flag. Wanted printings keep their own set, collector number, Scryfall ID and finish; foil and proxy entries remain distinct when added. They never contribute to collection totals or value, even if you own the same printing elsewhere.
6. **Mark copies acquired…** previews a selected quantity, then **Confirm acquired copies** records it as owned in General collection and reduces the wishlist by exactly that amount. This action is only for copies you have actually acquired. It preserves proxy/foil/printing identity. **Remove wanted copies…** affects only the plan, while **Save wanted entry** sets that entry's total wanted quantity without creating ownership.
7. Deleting an owned list releases its copies to the unlisted general collection without deleting them. Deleting an unowned list removes its wanted entries and never changes owned cards. Every list deletion has a separate confirmation and cancel action. Stock quantities, list names and wanted entries persist offline and in JSON backups.

### Stage 3 storage compatibility

The library now uses **schema version 2**. Existing Stage 1/2 IndexedDB records and version 1 backup files migrate in memory to empty lists and `listId: null`, preserving IDs, printings, quantities, proxy flags, decklists, import history and revision. The next successful edit writes the new schema atomically. Schema version 2 requires valid owned-list references and rejects cards bound to both a deck and a list. Owned lists contain membership references through stock entries, never a second inventory count; only unowned lists have independent wanted entries.

New backups include list membership and wanted cards. Version 1 backups still restore, replacing the whole library (including any current lists) after the replacement review. Earlier app versions cannot read version 2 backups: update/relaunch ManaKeep before restoring a new backup. Keep a backup before updating and close old tabs to pick up the current app shell. Metadata and prices are still excluded from backups. Exact lookup in Settings/Collection also resolves wanted entries, without turning them into owned copies. The existing stale-tab revision check protects list edits, moves and acquisitions.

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
- Confirm near-black surfaces, five connected mana-colour navigation dots, a round selected state, and readable card thumbnails. Collection and Lists have their own pages without duplicate cross-links.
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

## Stage 2 manual verification

### iPhone

- In Search, find a card with several printings. Open one and check its artwork, set and collector number. Set quantity and finish, enable Proxy, and add. Verify it appears with a Proxy badge only in Including proxies. Add real copies and verify General/All show only those.
- Search for a double-faced card and use Show other face. Verify the dialog scrolls, quantity inputs remain usable with the keyboard, and Close returns focus. Inspect the notch and home indicator in Safari and the Home Screen app.
- Import a small TXT export, then Load artwork & details. Verify exact printing images appear. Try an intentionally nonexistent set/number; it must stay unresolved, with quantities unchanged. Check the unmatched list and Cancel lookup during a longer lookup.
- Filter Collection by set/name. Open a card and remove only one selected copy after confirming; check totals. Export a backup to Files and restore it; IDs and proxies must survive.
- After viewing collection images online, relaunch offline. Check saved details, local filtering, proxy edits, and cached artwork. Try Search offline: it should report a connection error without changing the library.

### Laptop

- Repeat printing/finish/quantity/proxy additions. Add the same printing twice and verify matching real copies combine while foil and proxy copies stay separate. Check the Scryfall details link.
- Use a broad query and Load more printings. Submit a different search while the first is running; old results must not replace the new query. Try no matches and invalid syntax, then retry a valid query.
- Use keyboard navigation to open details, flip a double-faced printing, add or cancel, filter collection, and confirm/cancel removal. Resize to phone width and check thumbnails, dialogs and search controls for overflow.
- Resolve imported cards and decklists. Check commander tile art, exact set/number matching, preserved quantities and proxy flags, and unchanged deck ownership. Retry lookup offline; no library changes should be committed.
- Export a backup, restore in another browser profile, then load details again. Check Stage 1 stale-tab protection still blocks an outdated tab from overwriting newer additions.

Automated Stage 2 tests cover normalized metadata, exact matching, batching/cancellation, finish and proxy separation, quantity removal, search errors/rate limits, pagination and stale-result handling. Production-browser checks use live public Scryfall examples through the environment’s TLS-verified proxy transport and verify search, exact import lookup, real images, adding proxies, local filtering, saved IDs, offline cached details/artwork and phone/laptop overflow. The cloud Chromium trust store does not trust the environment proxy certificate; it was left unchanged. These checks forward live Scryfall responses through the existing verified proxy rather than disabling TLS checks. Direct HTTPS in physical iPhone Safari, Files interactions and safe areas remain manual checks.

## Stage 3 manual verification

### iPhone

- Create one Owned binder and one Unowned wishlist in Lists. Rename them, use the name/type filters, and reopen each. Check the forms, keyboard, list rows, card dialogs, notch and home indicator in Safari and the Home Screen app.
- Import a few owned copies. In Collection, move only part of a stack into the binder, then between owned lists and back to no list. Verify General/All totals never change, the remaining quantities are correct, and location labels follow the copies.
- Open a binder card and mark one copy Proxy. Verify default real counts exclude it, Including proxies shows its badge, and the proxy stays in its binder. Delete the binder, first cancelling and then confirming; verify all copies remain owned and proxy status survives.
- In a wishlist, use Find cards for this list, choose a printing and add wanted copies. Check that Search preselects the wishlist and your owned totals do not increase. Edit wanted quantity/proxy status and verify the same.
- Mark only one wanted copy acquired. Cancel once, then confirm. Verify the wishlist decreases by one and General increases by exactly one; acquired proxies appear only in Including proxies. Try removing wanted entries and deleting a wishlist; owned cards must remain unchanged.
- Export a backup to Files, restore it, then relaunch offline. Verify names, quantities, membership, wanted printings and proxy badges survive. Create/rename a list offline and relaunch again.

### Laptop

- Repeat partial moves, proxy splits, acquisition and both kinds of deletion above. Add the same printing to two different owned lists; each location must retain its own quantity without duplicates in collection totals.
- Use keyboard navigation through create/rename forms, Search's Add to selector, move controls, wanted-card dialogs, and all confirmation/cancel actions. Check focus after closing dialogs. Resize to phone width and check all screens for horizontal overflow.
- Restore a version 1 backup from Stage 1/2. Confirm its owned cards, decklists and proxies survive with empty lists. Export a version 2 backup and restore it in a fresh browser profile; verify both list kinds and membership. Try an invalid backup that points owned cards to a nonexistent or unowned list; the restore must be rejected.
- Open two tabs. Save a list change in one, then attempt a move/rename/acquisition in the stale tab. Verify the reload message appears rather than overwriting newer changes.
- Verify importing or adding new General collection copies does not silently increase stacks already located in a binder. Verify list edits do not change decklists or assign cards to decks.

Stage 3 logic/UI/storage tests cover conservation of owned quantities, exclusive list membership, invalid moves, proxy/foil separation, explicit acquisition, safe deletion, schema migration and backup validation. Production-browser checks exercise phone/laptop flows, version 1 restore, live search into a wishlist through the existing TLS-verified proxy transport, backup round-trips, offline list edits/reload and overflow. Physical iPhone Safari/Files/keyboard/safe-area checks remain manual.

## Artwork recovery and navigation verification

Scryfall's live API includes newly available sets and printings. ManaKeep does not require downloading a complete card database before lookup. Printings not yet in Scryfall remain as imported; retry later without reimporting your collection. API lookup downloads metadata and image URLs; actual image files load when viewed and use the bounded image cache described above.

The artwork recovery fix isolates unsupported records, accepts exact non-English printings, checkpoints each batch and uses exact cached metadata to display images even before the final ID update. Completed lookup still saves IDs through the existing revision-checked transaction. There is no storage reset or schema change. Collection and Lists use only the main five-destination navigation, whose connected coloured dots replace the overlapping selected-icon shadows.

- **iPhone:** close and reopen the Home Screen app to load the update. Keep existing website data. In Collection, tap Load artwork & details. Verify images appear during lookup. Cancel and retry; downloaded details should be reused. Inspect any unmatched list, the five connected dots, selected state, safe areas, and dedicated Collection/Lists pages.
- **Laptop:** repeat lookup/cancel/retry, reload during recovery, and verify quantities/proxies/list/deck membership are unchanged. Resize from narrow phone to desktop widths; check keyboard focus, a single navigation route per destination, round selected dots, and no horizontal overflow.

Regression tests simulate a failure after 1,500 successful lookups in a 1,601-printing library, reload the page, then retry only the remaining 101. They include a valid foreign-language printing and a malformed record, verifying that valid artwork and inventory are preserved while the malformed entry remains unmatched. Navigation is checked at 320, 375, 390, 430, 768 and 1440 px. Physical iPhone safe areas and Home Screen update pickup remain manual checks.

## Stage boundaries

Stop after each stage, commit it separately, provide manual checks, and wait for confirmation before starting the next.

0. Scaffold (complete).
1. Local data model, IndexedDB, reviewed TXT imports, proxy tracking and backups (complete; simplified by agreement).
2. Scryfall search, exact printing resolution, artwork and collection additions/removal (complete).
3. Owned and unowned lists, quantity-safe moves and explicit acquisition (complete).
4. Additional CSV and text import/export options (initial TXT import is in Stage 1).
5. Deck editor and owned/missing cards.
6. Deck stats, legality and current official Commander bracket rules.
7. Price cache, offline and performance polish.

Write logic tests alongside each stage. Prices belong in a device cache, never the private data JSON. Resolved printings use Scryfall IDs; retain unresolved import identifiers without substituting editions. Private GitHub sync, conflict handling and token setup are deferred until separately requested. Never put tokens in this repository or GitHub Actions.

## Project map

- `src/App.tsx`: accessible navigation.
- `src/LibraryPanel.tsx`: imports, collection overviews, proxy/move dialog, decklists and backups.
- `src/ListsPanel.tsx`, `src/lists.ts`: list management, owned membership and wanted/acquired copies.
- `src/lists.test.ts`, `src/ListsPanel.test.tsx`: Stage 3 logic and UI tests.
- `src/data.ts`: versioned model, TXT parser, proxy/view/value rules and backup validation.
- `src/storage.ts`: IndexedDB library transactions and revision protection.
- `src/scryfall.ts`: normalized API client, request queue and exact printing matching.
- `src/resolve.ts`: batched import resolution without ownership changes.
- `src/SearchPanel.tsx`, `src/CardImage.tsx`: printing search, details, additions and artwork fallbacks.
- `src/catalog.ts`: disposable card metadata cache.
- `src/card-details.ts`: indexed exact-printing matches for checkpointed artwork and retry.
- `src/scryfall.test.ts`, `src/resolve.test.ts`, `src/SearchPanel.test.tsx`: Stage 2 tests.
- `src/data.test.ts`, `src/storage.test.ts`, `src/LibraryPanel.test.tsx`: Stage 1 tests using synthetic data.
- `src/styles.css`: responsive layout and iPhone safe areas.
- `vite.config.ts`: Pages base path, manifest and precached shell.
- `public/`: original SVG and PNG installation icons.
- `.github/workflows/deploy.yml`: tests, type checking/build and Pages deployment.
- `src/App.test.tsx`: navigation and scaffold checks.

## Attribution

ManaKeep is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.

Card data and images are provided by [Scryfall](https://scryfall.com). ManaKeep is not affiliated with Scryfall or ManaBox.

Build dependency note: npm overrides pin patched `glob` and `minimatch` releases used by Workbox. Reassess these overrides when updating `vite-plugin-pwa`; the Stage 0 build and precache generation are verified with them.
