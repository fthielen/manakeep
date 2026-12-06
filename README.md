# ManaKeep

A personal, local-first Magic: The Gathering collection and deck PWA. One user, no accounts. App code is public; collection data and credentials must never be committed here.

## Current stage: 7 — cached prices, offline use and performance

Stages 0–7 are complete. Built: the PWA shell, IndexedDB library, reviewed TXT imports, proxy copies, JSON backups, Scryfall printing search, artwork and card details, exact import resolution, adding/removing owned copies, and owned/unowned lists with quantity-safe moves and acquisition, plus reviewed ManaBox-style CSV and printing-specific TXT import/export. GitHub sync and credentials were deferred by agreement. Deck creation/editing, quantity-safe physical binding, real/proxy coverage and swipeable card previews are also built. Deck stats, basic format checks and current Commander bracket guidance are also built. Device-cached EUR/USD prices, proxy-safe owned values, offline status/update prompts and bounded collection rendering are also built.

The visual reference is the user's iPhone ManaBox screenshots: near-black surfaces, mint selected states, pill search bars, five connected mana-colour navigation dots, a two-column mobile deck grid and three-column card thumbnails. Imported decklists now populate the deck grid. Card thumbnails display Scryfall artwork after search or exact lookup; unresolved or unavailable images retain text placeholders. Personal screenshot content and collection exports must not be copied into this public repository.

### Stage 1 workflow

1. Open **Settings → Import cards**. Choose **General collection / CSV locations** for inventory or **Decklist** for a plan. You can also target an existing owned/unowned list. Paste an export or select a TXT/CSV file (up to 2 MB). Give decklists a name.
2. Select **Review import**. Check every printing, quantity, foil and commander marker. Malformed lines and unsupported sections block the whole import; nothing is silently skipped. Confirm to save.
3. In **Collection**, choose **General collection**, **All collection** or **Including proxies**. Click a thumbnail to change the Proxy switch for all or some copies. Proxy entries show a small badge.
4. Export a JSON backup in Settings. Restore previews both libraries' counts and requires a separate **Replace library with backup** action; it replaces, rather than merges. Export the current library before restoring. Invalid or newer-version backups are rejected. Backup files are private and must stay outside this repository.

TXT lines follow `quantity Name (SET) collector-number`, optionally followed by `*F*`. Collector numbers remain strings (including suffixes, stars and identifiers such as `OLD-42`). Names can include accents, parentheses and `//`. `// COMMANDER` marks commander lines until a blank line or another supported section. Supported remaining headings: `// MAIN`, `// MAINBOARD`, `// DECK`. Other sections, such as sideboards, must be imported separately in a later stage. Repeated lines combine only when set, collector number, foil and commander role match.

Collection imports **add owned real copies**. Exact repeat imports are blocked even if the line order changes; overlapping but nonidentical exports cannot be reliably deduplicated. Import only disjoint exports. A commander-marked deck export is blocked from collection import. Decklists **do not create ownership or move any cards**, even when printings overlap with a collection. This avoids guessing whether a deck export represents additional copies. Use Stage 5 deck editing and explicit binding to assign physical copies. Different printings are never automatically substituted.

- **General collection:** unassigned real copies.
- **All collection:** every real copy, including copies assigned to decks, counted once.
- **Including proxies:** every real and proxy copy, including assigned copies.

Assign copies through the card preview or a deck plan entry. Proxies always contribute zero to value, including in the Including proxies view. Real and proxy copies are separate entries, and splitting a stack preserves its total quantity. Refresh prices to show available reference estimates; missing quotes remain explicitly unavailable. Price-cache data is never part of a library backup.

### Storage and privacy

The library is stored in this origin's IndexedDB, on this device and browser only. Clearing website data can erase it; Safari and a Home Screen install may have separate storage. Export a backup before switching browsers, installing, resetting, or moving devices. No collection data is sent to GitHub and no token is required. Failed storage writes leave the previous transaction intact. A revision check prevents another open tab from silently overwriting newer changes; reload when prompted.

The versioned model retains exact set/collector-number/foil identifiers and a nullable Scryfall ID. Stage 2 resolves exact printings to Scryfall IDs without guessing editions. Version 1 backups remain compatible. Backup validation checks schema, quantities, unique IDs, deck references, list kinds and owned-list membership. Version 2 backups additionally preserve lists and wanted entries. Backups preserve proxy flags, locations, commander designations, imported decklists and repeat-import history; unknown credential and price fields are discarded.

The working name is **ManaKeep**. Other name ideas: Folio, Manafolio, Cardkeep.

## Stage 2 workflow

- **Search:** enter a card name or Scryfall query, then submit. Results show individual English printings with set and collector number. Use **Load more printings** for additional pages. Open a printing to read its rules and view its image; double-faced printings have **Show other face**. Select quantity, Nonfoil/Foil and Proxy before **Add to collection**. Supported finishes are offered by the printing; etched-only printings cannot be added as regular foil.
- **Collection:** filter the current overview by name, set, collector number or cached type. Open a card for details, Proxy changes or removal. Removal uses the selected number of copies and a separate confirmation; imported decklists remain unchanged. Identical unassigned copies added from search combine only when printing, finish and proxy status match.
- **Imported cards:** use **Load artwork & details** in Collection or Settings. Exact set/collector numbers are looked up in batches of at most 75 with one shared request queue (at least 110 ms between API requests). A match also requires a matching card/front-face name, supported finish, and any already-recorded Scryfall ID. Unmatched entries are listed and kept as imported. No quantities, proxy flags, locations, or printings are silently replaced. Lookup can be cancelled. Every successful batch is cached immediately and can display artwork before the final Scryfall IDs are saved. A later network failure or cancellation keeps that metadata for retry, while owned quantities, proxies and locations remain unchanged. Retry skips exact printings already cached; missing or unsupported printings remain listed and can be retried later. One malformed record is skipped rather than discarding the other cards in its batch. Exact imported printings can use valid non-English records; search results remain English-only.
- **Deck artwork:** imported deck tiles use the commander's art when available, otherwise the first card. Decklist rows display printing thumbnails after lookup. Physical copies are assigned explicitly through the preview or deck plan.

Search requires a connection. Local collection filtering, saved quantities/proxies, and previously cached details work offline. Metadata is kept in a separate disposable IndexedDB cache; prices and full API responses are discarded. The production service worker caches viewed Scryfall images (up to 300 for 30 days), with a text fallback if an image is unavailable. Artwork that has not been viewed or has been evicted is not guaranteed offline. JSON backups preserve Scryfall IDs but exclude metadata, artwork, and prices; use lookup again after restoring on a new device. Storage/cache failures and stale-tab writes are reported instead of pretending a save succeeded.

Scryfall receives submitted search queries and set/collector identifiers during lookup. Owned quantities, proxy flags, deck names and backups are not sent. No API key, account or GitHub token is required. Search queries are restricted to English printings for this stage. Stage 7 adds explicit price refresh and valuation separately from artwork loading; proxies remain excluded.

## Stage 3 workflow

1. Open **Lists → New list**, enter a name, and choose **Owned** (binder/trade pile) or **Unowned** (wishlist/ideas). Lists can be renamed, filtered by name/type, and deleted after review. Their type is fixed so changing a label cannot accidentally create or erase ownership.
2. **Owned lists organize existing physical copies.** In Collection, open a card, choose a quantity and a destination under **Move copies to**, then use **Move copies**. A partial move splits the stack while preserving the exact printing, foil and proxy status. Move between owned lists or back to **General collection — no list**. Save any Proxy changes first. Release deck-bound copies to General collection before moving them to an owned list.
3. **General collection includes all non-deck-bound real copies**, whether unlisted or organized in an owned list. Owned-list membership labels the location; it does not duplicate cards or hide available cards from General. All collection counts each real copy once. Including proxies additionally includes proxy copies. Proxy badges/exclusions apply in owned lists too; select **Including proxies** within a list to see them.
4. Open a list and choose **Find cards for this list**. Search preselects that destination. For an owned destination, adding records **additional owned copies**, rather than moving existing ones. For an unowned destination, adding records **wanted copies only** and leaves owned totals unchanged. The search detail's **Add to** selector can also choose any list or General collection.
5. In an unowned list, open a card to set its wanted quantity or Proxy flag. Wanted printings keep their own set, collector number, Scryfall ID and finish; foil and proxy entries remain distinct when added. They never contribute to collection totals or value, even if you own the same printing elsewhere.
6. **Mark copies acquired…** previews a selected quantity, then **Confirm acquired copies** records it as owned in General collection and reduces the wishlist by exactly that amount. This action is only for copies you have actually acquired. It preserves proxy/foil/printing identity. **Remove wanted copies…** affects only the plan, while **Save wanted entry** sets that entry's total wanted quantity without creating ownership.
7. Deleting an owned list releases its copies to the unlisted general collection without deleting them. Deleting an unowned list removes its wanted entries and never changes owned cards. Every list deletion has a separate confirmation and cancel action. Stock quantities, list names and wanted entries persist offline and in JSON backups.

### Stage 3 storage compatibility

The library now uses **schema version 2**. Existing Stage 1/2 IndexedDB records and version 1 backup files migrate in memory to empty lists and `listId: null`, preserving IDs, printings, quantities, proxy flags, decklists, import history and revision. The next successful edit writes the new schema atomically. Schema version 2 requires valid owned-list references and rejects cards bound to both a deck and a list. Owned lists contain membership references through stock entries, never a second inventory count; only unowned lists have independent wanted entries.

New backups include list membership and wanted cards. Version 1 backups still restore, replacing the whole library (including any current lists) after the replacement review. Earlier app versions cannot read version 2 backups: update/relaunch ManaKeep before restoring a new backup. Keep a backup before updating and close old tabs to pick up the current app shell. Metadata and prices are still excluded from backups. Exact lookup in Settings/Collection also resolves wanted entries, without turning them into owned copies. The existing stale-tab revision check protects list edits, moves and acquisitions.

## Stage 4 workflow

### Import

Open **Settings → Import cards** and choose a format or leave detection enabled. Select a TXT/CSV file or paste its contents. Choose the destination, then **Review import**. Review shows owned, proxy, deck-bound, wanted and planned quantities plus each row's location/role. Every invalid row blocks the whole import; valid rows are never silently imported around errors. Nothing changes until the confirmation button is clicked.

- **Printing-specific TXT:** `quantity Name (SET) collector-number`, optional `*F*`, and supported Commander/Main headings. General collection imports real owned copies, an existing owned list appends owned copies there, an unowned list appends wanted copies, and Decklist saves an unowned plan with a supplied name. Commander-marked text must use Decklist. Sideboard/maybeboard sections and name-only rows are rejected rather than guessed. TXT has no proxy/ID/location fields, so copies default to real.
- **ManaBox-style CSV:** follows the [ManaBox collection format](https://manabox.app/guides/collection/import-export/). Required here: **Name / Card name**, **Set code** and **Collector number / Card number**. Complete ManaBox collection exports include these fields. Set-name-only and Scryfall-ID-only files must first be exported with full printing details; no editions are guessed. Headers are case-insensitive, with common quantity/finish aliases. CSV quoting, escaped quotes, quoted newlines, UTF-8 BOM, CRLF, comma/semicolon/tab delimiters are supported.
- **CSV quantities and finishes:** Quantity defaults to 1 only when its column is absent. Foil accepts `normal`/`nonfoil`/false and `foil`/true forms; etched or unknown finishes block import. Proxy accepts true/false, yes/no or 1/0; a missing Proxy column defaults to real and is disclosed in review. Invalid booleans/IDs/quantities block the file. Existing Scryfall IDs are retained and looked up directly, preserving exact language editions. A non-English Language value requires an ID.
- **CSV locations:** Binder Type `Binder`/`Owned` records an owned list; `List`/`Unowned`/`Wishlist` records wanted entries; `Deck` means physical owned copies already registered to a deck. Named groups create new lists/decks, even if an existing group has the same name; explicitly target an existing matching list to append there. Physical deck groups also create a plan from their rows, using an optional Commander column, while the stock receives deck membership. CSV `Decklist` is accepted as a plan-only extension. An ownership-type mismatch when targeting a list is rejected. Use Stage 5 binding to assign existing collection copies without importing new ownership.
- **Unsupported fields:** purchase prices, condition, signed/altered/misprint flags and other unsupported columns are listed as not imported. They are never put into the library or valuation data. Unsupported non-main boards are rejected. Keep the original file if you need those extra properties.

All imports **add**, rather than replace/reconcile, data. Repeated equivalent files are blocked regardless of row order, and plain real collection CSV/TXT imports without printing IDs share earlier duplicate protection; known IDs remain part of other signatures so different language printings are not conflated. Different overlapping exports cannot establish which physical copies are duplicates; review carefully and do not import the same collection twice. Same-printing foil/proxy/location/known-ID variants stay separate. CSV groups with the same name remain distinct when their ManaKeep Group IDs differ. File/text imports are limited to 2 MB and 50,000 entries; oversized pasted text is rejected, not truncated.

### Export

In **Settings → Export cards**, choose General collection, all owned cards (including deck-bound stock), owned plus wanted lists, one list, or one decklist. Proxies are excluded by default; explicitly enable **Include proxy copies in export** for CSV when needed. Use **Review export** before downloading.

- **CSV** includes Binder Name, Binder Type, Name, Set code, Collector number, Foil, Quantity, Scryfall ID, Proxy, Commander and ManaKeep Group ID. Group ID and Commander are extension columns other apps may ignore. It preserves supported physical ownership, wanted quantities, proxy flags, exact printing IDs and list/deck locations. Empty groups, independent deck plans, import history, prices and unsupported ManaBox properties are not represented. Exported CSVs reimport into fresh locations and do not merge existing groups by name.
- **TXT** includes quantities, names, set/collector numbers and foil markers. A decklist export also preserves Commander sections. It omits location, Scryfall ID and proxy metadata; exports containing proxy copies are blocked instead of disguising them as real cards. Owned and wanted entries cannot be mixed in one TXT. A wanted list's TXT must be reimported into an unowned list. A deck's TXT is a plan and does not establish physical ownership.
- **JSON Backup** remains the complete restore format for lists, empty groups, deck plans, ownership, proxies and import history. Use it when moving devices or before clearing data. CSV/TXT exchange files are not backups. Export previews clearly state their omissions. Exchange exports exceeding the reimport size/entry limits are blocked; choose smaller scopes or JSON backup.

Import/export is processed locally and works offline; no file content is sent to GitHub or Scryfall. Artwork lookup remains a separate explicit action. The version 2 storage schema and existing version 1 backup migration are unchanged. CSV imports/exports never include cached price data. Browser downloads use a temporary blob link; real iPhone Files behavior still needs physical-device verification.

## Stage 5 workflow

1. **Decks → New deck name → Create deck** creates an empty plan. Search decks by name, open one, and use **Find cards for this deck** to select exact printings in Search. **Add to deck plan** adds requirements only; it never creates owned copies. A printing can be marked Commander under **Edit deck plan**. Commander designation feeds Stage 6 format checks; it does not change ownership.
2. In **Collection**, open a card and choose **Copies to change → Bind to deck → Bind existing copies**. This moves actual copies, preserving edition, finish and Proxy status. Partial binding splits a stack. The bound portion leaves General collection and its owned list; All collection still counts each real copy once. Binding more copies than the current plan requires grows that printing's main-board requirement to include them. Save any Proxy change before binding.
3. Alternatively, open a planned card inside a deck and choose an **Available copies** stack and quantity. Only available copies of that exact set, collector number and finish are offered. Known Scryfall IDs must also agree. Copies in another deck cannot be reused until released. Different editions are never silently substituted: add the desired exact printing to the plan explicitly.
4. Decks display planned quantities, real bound copies, proxy bound copies and unfilled slots. Proxies fill slots separately and never count as real ownership. Available General copies are not treated as bound until you assign them. Commander/main entries consume a physical stack only once. **Bound physical copies** includes any surplus created by reducing a plan.
5. Open bound copies to change Proxy for some/all copies or **Release to General collection**. Release clears deck membership and leaves the plan unchanged. Released copies return without an owned-list location. Editing/removing a plan never removes ownership; surplus stays bound until released. **Manage → Delete deck & release cards…** requires confirmation and releases all bound copies while deleting only the deck and plan.
6. A card preview opens above a dimmed version of the current page. Drag horizontally to move the artwork with your finger; release to ease into the next card or bounce back at an end. Reduced-motion preferences skip the settling animation. Tap a neighboring card, or use Left/Right arrow keys to browse the current filtered sequence. There is no wrap at the ends. Collection, owned/unowned lists, Search and deck plans use the same preview. Tap above/outside the artwork, use the fixed **Close** button, or press Escape to dismiss. Tapping the card or its action panel keeps it open. The action panel scrolls independently; closing never requires scrolling to its bottom. Unsaved controls reset when moving to another card. Saves close stock previews so a moved or split stack cannot leave stale controls behind.

Schema version 2 and version 1 backup migration are unchanged. JSON preserves independent deck plans and bound stock. CSV preserves bound stock but cannot fully preserve an independent plan; TXT deck exports remain plans only. Stage 7 adds separate device-cached price estimates. Exact artwork loading continues to include deck plans and bound stock. No collection data is sent when editing or binding; local operations work offline.

### Stage 5 manual verification

**iPhone**

- Open a card from a filtered collection. Swipe both ways, tap a neighbor, and confirm the image and copy details stay in sync. Tap the card itself, then the background above it: only the background should dismiss. Check Close remains visible on a short screen and the action panel scrolls without moving the collection underneath.
- Create a deck. Bind one copy from a stack of two, including a card in an owned list. General should drop by one, All should stay unchanged, and the deck should show one real bound copy. Confirm the remaining copy stays in its list.
- Switch the bound copy to Proxy and save. Check the thumbnail badge, real/proxy deck counts, All exclusion and Including proxies inclusion. Release it and check General/Including proxies. Delete a deck with copies still bound and confirm no copies disappear.
- Add a printing from Search to a deck plan and confirm no owned totals change. Bind an exact available printing from the deck preview. Edit quantity/Commander, remove a planned entry, and verify bound physical copies remain. Relaunch offline and check persistence. Export a JSON backup afterwards.

**Laptop**

- Repeat the quantity/binding/proxy checks. Use keyboard arrows and Escape in the preview; check focus returns to its opener and input arrow keys still edit numbers.
- Confirm other-deck copies, different editions and foil variants cannot be selected as exact available copies. A proxy must be labeled separately. Planned commander/main rows must not count the same physical copies twice.
- Rename and search decks, cancel then confirm deletion, and check released copies remain owned. Verify JSON backup/restore preserves plans, binding and proxies. Existing stale-tab protection should reject an older tab's edit until reload.

Automated Chromium checks emulate phone sizes and touch gestures; Safari/Home Screen gestures, safe areas and Files downloads still need the physical-iPhone checklist.

## Stage 6 workflow

Open a deck and choose **Stats**. Analysis uses the **planned quantities**, including commanders, so binding, releasing or marking physical copies as Proxy does not change the deck’s spell composition. No ownership or plan quantities are changed by analysis. All views work with cached data offline.

- **Refresh deck data** explicitly fetches exact printings for this deck through the existing queued Scryfall collection API (75 identifiers per request). This adds a small whitelist of rules data to the disposable card cache: mana value, combined color identity, supported format legalities, Game Changer flag, Oracle ID, front-face type/text, keywords and power/toughness, plus download time. Unknown fields stay unknown. Artwork-only caches from earlier stages remain readable; refresh each deck to obtain the extra data. A failed refresh retains downloaded batches and previous ownership. A refresh also resolves exact deck-plan Scryfall IDs, without changing editions or quantities.
- **Stats** show a quantity-weighted nonland mana curve (7+ grouped), average mana value of known nonlands, front-face types and color identity distribution. Multitype/multicolor cards can contribute to several categories. Lands are excluded from the curve/average; unknown copies are disclosed. Scryfall’s mana value handles X and double-faced cards. This does not predict mana production or gameplay performance.
- **Format checks** offer Commander, Standard, Modern, Pioneer, Legacy, Vintage and Pauper. The selector is a session-only analysis preference, not a saved deck format. Checks cover card legality, main-deck size and copy limits across canonical English Oracle names, regardless of edition/finish/language. Basic lands and recognized explicit any-number/numeric copy exceptions are honored. Vintage restricted cards use a one-copy limit. Sideboards, companions, Limited/Brawl and tournament registration are not modeled.
- **Commander checks** include exactly 100 cards including commanders, commander quantity/eligibility, combined color identity, basic-land-type restrictions and singleton exceptions. Legendary creatures, legendary Vehicles, Spacecraft with power/toughness and explicit commander permission are recognized. Supported pairs include Partner, named Partner with, Friends forever, Choose a Background and Doctor’s companion with a Time Lord Doctor. Unresolved special pairings/restrictions require manual review. Card legality is independent of whether the physical copy is a proxy; your group decides proxy use.
- **Results** distinguish issues, incomplete checks and basic checks passed. Missing fields or rules data older than seven days make the result incomplete; refreshing requires connectivity. Download time is shown. A passing basic check is not a full rules engine or a promise that a cached ban list is current.
- **Commander bracket guide** shows Scryfall’s cached Game Changer flags across the entire plan, including commanders and cards represented physically by proxies. It applies the official caps (0 in brackets 1/2, 3 in bracket 3, unlimited in 4/5). An unclassified card is never assumed to be a non-Game-Changer. Select a target, then review mass land denial, extra turns, two-card infinite combos, expected game pace and intent yourself. Bracket 1 excludes extra-turn cards; 2/3 exclude chains/loops. Bracket 3 asks about combos commonly winning in the first six turns. The speed guidance expects players to complete nine/eight/six/four turns for brackets 1/2/3/4 respectively; bracket 5 can end on any turn. Answers reset on changing bracket/reopening a deck and are not saved to the library. Guidance is a discussion aid, not an automatic power rating, and never overrides format findings.

### Stage 6 rules sources and cache

Guidance was verified on **2026-12-04** against Wizards’ [Commander overview](https://magic.wizards.com/en/formats/commander), [October 21, 2025 bracket update](https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-october-21-2025), [February 9, 2026 update](https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-february-9-2026), and [Edge of Eternities rules update](https://magic.wizards.com/en/news/announcements/edge-of-eternities-update-bulletin). The bracket framework remains beta. The 2026 update added Farewell/Biorhythm to Game Changers and retained hybrid color-identity rules. The app uses refreshed Scryfall flags instead of embedding a potentially stale Game Changer or ban list. Separate tutor-count limits were removed in October 2025. Bracket 1 thematic exceptions require a pregame agreement, rather than automatically changing legality results.

The library schema stays version 2; JSON backups and CSV/TXT exports contain no rules cache, classification timestamps or prices. Restoring on a new device requires refreshing metadata again. Only exact printing identifiers go to Scryfall, never deck names, quantities, ownership, proxy flags or questionnaire answers. Existing revision checks protect ID resolution writes. The Stage 6 rules cache remains separate from the Stage 7 price cache; both are excluded from backups.

### Stage 6 manual verification

**iPhone**

- Open a deck → **Stats**. Refresh deck data. Check the mana curve/counts, then switch format and read any findings. On an older cache, confirm the check starts incomplete.
- Choose Commander bracket 2 with a known Game Changer: it should flag the cap. Change to bracket 3 and review every question. Leave one unanswered, then complete it; incomplete guidance should only clear once data and answers are complete. A typical turn-six win should exceed bracket 3’s pace guidance.
- Swipe previews slowly and quickly in both directions. The card should follow your finger and ease into place; a short drag or an end-of-list drag should bounce back. Tap the card, then the background, and check only the latter dismisses. Enable iPhone Reduce Motion and repeat.
- Relaunch offline: cached stats should remain, while refresh fails visibly without changing owned quantities. Confirm Proxy/binding changes do not alter the plan’s stats. Export a backup afterwards.

**Laptop**

- Repeat refresh/format/bracket checks and use keyboard arrows in the animated preview. Check Reduced Motion in system/browser settings.
- Test duplicate nonbasic cards across editions, a banned card, wrong Commander colors and invalid commander roles. Compare unknown/old metadata with fresh data; no incomplete check should claim a full pass.
- Check basic-land unlimited counts and special copy exceptions; confirm Vintage restrictions and constructed four-copy limits. Test supported commander pairs and review any unsupported pairing manually.
- Refresh then export JSON: quantities, proxy flags and locations must stay intact; the metadata cache must not appear in the backup. Restore/reload on the same origin and confirm ownership remains unchanged.

Automated tests use synthetic cards, with browser checks for phone/laptop layouts, refresh/failure/offline behavior and data privacy. Physical Safari touch animation and accessibility preferences still need the device checklist.

## Deck workflow and swipe corrections

- **Decks → Create or import deck** offers the same reviewed TXT/CSV importer as Settings. Enter a name to create an empty deck, or upload/paste a decklist. **Deck destination** can select a new deck or an existing plan on either page. The per-deck **Import decklist into this deck** control targets that deck directly. Existing-plan imports append requirements; they never create a second deck, establish ownership, replace the existing plan, or alter bound stock. Exact repeats into the same destination are blocked. To replace a plan, explicitly edit/remove its entries first; export a JSON backup before large changes.
- Import, **Bound physical copies**, **Deck settings** and stats controls appear above the planned card list. No need to traverse a 100-card list to reach them.
- Deck tiles show an **estimated bracket range** from fresh cached Game Changer flags. Zero implies a lower bound of 1, one–three implies 3, and four or more implies 4. The upper bound stays 5 because combos, speed and intent may warrant a higher bracket. Empty decks and missing/outdated data get explicit labels. These ranges describe standard expectations; discuss thematic exceptions with the group and review the full bracket guide before choosing a bracket.
- Artwork gestures use native non-passive touch handling, including swipes that begin on neighboring cards. Browser panning and native image dragging are disabled only on the artwork stage; the action sheet still scrolls. Pointer input handles mouse/pen. Interrupted drags preserve the visible transform, cancelled/short drags return to center, and reduced-motion preferences skip settling animation.

Verification: upload a small TXT into a newly created empty deck, confirm the deck count stays one and its plan fills. Import a different file into that same deck from Settings and check it appends without changing ownership. Check repeat blocking and malformed-file rejection. On iPhone, slowly drag from the main card and from a neighbor, test short/cancelled drags and edges, then check background dismissal and action-sheet scrolling. On laptop, repeat mouse/keyboard navigation and confirm top controls precede all card rows. Physical iPhone Safari gestures remain a manual check.

## Grouped deck card view

The supplied ManaBox deck screenshot is the reference for the deck’s **Cards** view: a centered title, commander identity symbols, dark section bars, small artwork crops, front-face mana costs and quantities on the right. **Commander** appears first, followed by card-type sections. Each planned entry appears once; lands take precedence over other types, then creatures, followed by spell/permanent types. Sections count planned copies, not unique rows. Cached front-face types are used, with existing cached card types as a fallback. Entries without type data remain visible under **Unresolved**; load metadata from **Stats → Refresh deck data**.

- **Cards**: search by name, set, number or cached type; sort by mana value, name or import order within each section. Mana-value sorting places unknown values last. A filtered header shows visible versus total copies. Artwork uses art crops when available. Generic, colored, hybrid and variable mana symbols remain readable; multi-face cards show their front cost. Foil gets an F badge. Right-hand sublabels show missing/bound/proxy coverage. Stage 7 overlays cached unit quotes while owned totals count only real physical copies.
- **Stats**: the existing statistics, format checks and bracket guide open directly in their own top-level deck tab.
- **Manage** (also the header’s three-dot button; view tabs stay reachable while scrolling): find cards, import into this plan, bound physical copies and deck settings stay accessible without scrolling through the deck. Newly created/imported decks open here for setup; existing decks open on Cards. Tab changes and search/sort are session-only and do not alter the library.
- Opening a row uses the current filtered, grouped and sorted preview sequence. Editing/binding still uses the original plan index, so sorting cannot change which printing is modified. Plan mutation closes the preview as before. No cards are seeded from the personal screenshot, and no library schema or ownership rules change.

Verification: on iPhone, compare the section bars, cropped artwork, mana symbols and right-side quantities with the reference. Filter to a card, open it and swipe; only displayed rows should be browsed. Clear the filter and check all section counts. Try Cards/Stats/Manage and the three-dot shortcut. On laptop, repeat at a wider window and use arrow keys/Home/End across the view tabs, then keyboard browsing inside a preview. Both devices should preserve planned quantities, proxies and binding after sorting, editing and offline reload. No horizontal overflow should appear on a 320px-wide screen.

## Stage 7 workflow

1. Open **Collection → Refresh prices**, **Settings → Prices & offline cache → Refresh prices**, or a deck’s **Manage → Refresh deck prices**. This explicitly looks up exact printing identifiers through Scryfall’s shared, rate-limited queue (75 per batch, at least 110 ms apart). Global refresh covers real owned stock, deck plans and real wanted entries; deck refresh includes that plan plus bound real stock, including surplus. Duplicate printing requests are combined. Only printing IDs or set/collector coordinates are sent; deck names, quantities, ownership and proxy flags stay local. Returned artwork/rules metadata is reused from the same response, without storing prices in the metadata cache or changing library IDs/revision.
2. **EUR is the default**. Choose EUR/USD in Settings; the preference is device-local and survives reloads. Values come from Scryfall’s `eur`, `eur_foil`, `usd`, `usd_foil` fields. The app does not convert currencies, substitute editions/languages, or use a nonfoil quote for foil. Missing/invalid/unsupported quotes remain unavailable. A missing printing ID with multiple matching cached language editions is ambiguous and remains unpriced until its identity is resolved. A genuine zero quote is a priced copy, not a missing quote. Reference unit prices are estimates, not guaranteed sale proceeds.
3. **Collection** shows the real value of the selected overview and priced-versus-real copy counts. General includes unassigned real copies, including owned lists; All counts every real copy once, including decks; Including proxies keeps the same real value while separately counting proxy copies. A missing quote makes the figure a **subtotal**, or a dash if none of the real copies can be priced. Proxies always contribute zero and are not looked up during valuation. A proxy-only stack shows an exclusion label instead of a monetary unit quote.
4. **Decks** show **bound real value**, including surplus copies still assigned after reducing a plan. This is actual owned value, not the cost of the whole unowned plan. Section/entry values allocate physical stacks once across commander/main entries and use those stacks’ actual printing IDs; this also handles language-specific copies. Proxy allocations and missing plan slots do not increase value. Card rows can additionally show a **unit** reference quote for the planned printing; those quotes are not added to ownership. Fully proxy-filled rows show an exclusion label. Owned-list totals include their real stock only; wanted entries show reference unit quotes without ownership totals.
5. Quotes are stored in **`manakeep-price-cache`**, separate from the schema-version-2 library and card metadata. All monetary arithmetic uses integer cents with validated limits. Quote timestamps are download times. Quotes older than **24 hours** (or implausibly future-dated) are labeled stale; the clock updates periodically and when the page becomes visible. Totals disclose stale and unavailable copies and the oldest priced quote. No purchase costs, profit/loss, historical changes or monetary forecasts are invented.
6. Successful price batches are checkpointed immediately. A later network failure, cancellation or cache-write failure retains previous cached prices and completed batches. Temporary connection/timeouts and 5xx failures retry a batch at most three times with backoff. Normal Refresh/Resume skips exact printing records checked within 24 hours, including checked-but-unavailable prices; missing, ambiguous or stale records are requested. Settings → Refresh all prices explicitly bypasses this skip. Longer server rate-limit cooldowns stop with a resumable message rather than being shortened. Authoritative unavailable prices replace older quotes rather than pretending those quotes remain current. **Cancel price refresh** stops subsequent requests; completed cache transactions remain. **Clear downloaded prices** clears only price records, preserving currency, inventory, plans, lists, metadata and artwork.
7. Cached values, local editing, imports/exports and previously viewed artwork work offline. A status message identifies offline use; refresh and Search still need a connection. Artwork remains a bounded service-worker cache (300 viewed images, 30 days), so unseen/evicted images can show fallbacks offline. Local storage can still be cleared by the browser; export backups regularly. JSON restores ownership/IDs/plans but deliberately excludes quotes, timestamps and currency preferences. Refresh on a new device. CSV/TXT likewise exclude all downloaded price fields.
8. Large collection grids render **96 stock entries at a time** with Show next controls. Search considers the entire overview, and the preview can browse the entire filtered sequence, including entries not yet rendered in the grid. Deferred filtering keeps typing responsive. Stock/printing/price indexes avoid repeated full-library searches. Lazy-loaded artwork and existing API pagination remain in use. Grouped deck rows and plan/ownership semantics are unchanged.
9. A waiting PWA update now offers **Reload update / Later** and asks before reloading. Finish/save edits first. The app never forces an update reload while you are working. Closing all app/browser windows and reopening also allows a waiting worker to activate. Clearing website data is not an update step.

### Stage 7 verification

**iPhone**

- Refresh prices, then compare General / All / Including proxies. Binding a real copy should reduce General, preserve All, and increase that deck’s bound real value by the same amount. Proxy copies must add zero everywhere.
- Check normal versus foil and switch EUR/USD. Missing prices should stay unavailable and partial totals should say subtotal. Open a card and compare its unit reference price with its real stack value. Check the deck’s row/section prices and Manage total; missing plan slots must not become owned value.
- Relaunch in airplane mode: saved quantities, values and currency should persist, with an offline indicator. A failed refresh must preserve the cache. Clear downloaded prices and confirm the cards/artwork remain. Check stale labels on quotes older than a day.
- In a large collection, show the next page, filter to a late entry, and swipe beyond the first page. Check no horizontal scrolling at 320px width and confirm Home Screen safe areas. For an update, choose Later and verify edits stay put; save, then use Reload update. Test actual Safari gestures/Files downloads on the physical phone.

**Laptop**

- Repeat currency, finish, proxy, missing/stale and binding checks. Compare deck bound totals with All collection without adding independent plan requirements. Reduce a plan and check surplus real copies remain valued until released.
- Refresh, export JSON and CSV, and verify only library/printing data is included. Restore a backup and confirm prices stay device-local; refresh again on a fresh browser profile.
- Test a failed/cancelled multi-batch refresh: earlier batches should remain available after reload. Clear prices without changing ownership. Browse offline after a successful online launch.
- Check large-library paging/filtering, keyboard preview navigation and update deferral. No update may force a reload over unsaved input.

Automated tests cover integer parsing, exact printing/finish/currency matching, zero/missing/stale quotes, proxy exclusion before lookup, allocation conservation, language IDs, checkpoint/failure/cancellation behavior, cache persistence/clearing, request privacy and bounded rendering. Production Chromium checks cover both screen sizes, actual cache/backup downloads, offline persistence, update prompts and live TLS-verified public Scryfall price fields. Device Safari behavior and market-price availability remain outside automated guarantees.

The original seven-stage roadmap is complete. Private GitHub sync, accounts/tokens, price history and further features remain separate work requiring a new agreed scope.

## Price-refresh recovery correction

A completed price batch was already checkpointed, but the original Refresh action re-requested the entire scope after a network failure. Refresh now resumes from fresh cached results, including after reload. Progress starts with cached printings already counted. Each temporary network/timeout/HTTP 5xx failure gets at most two retries (three attempts total), with abortable backoff. Storage/validation/client errors are not retried as network failures; a server rate-limit cooldown is respected. Cancel also interrupts backoff without another request. **Refresh all prices** in Settings remains the explicit way to request all selected printings again, including fresh or unavailable quotes.

Price warnings, library operation errors, cache warnings and success notices have accessible close buttons. Closing a price warning does not erase cached work or dismiss the separate **Resume price refresh** action. A normal Refresh after reload also uses the retained cache. Missing market quotes remain unavailable; a checked printing without a quote is not a failed request and does not become priced by repeatedly resuming it.

Verification: force a failure after successful batches, close the error, and resume. Repeat after reloading: completed fresh batches must not download again. Test temporary recovery, an exhausted three-attempt failure, server cooldown, cancellation during backoff, and explicit full refresh. Phone/laptop browser tests cover closing the warning and recovering the final value; a synthetic 2,669-printing regression covers checkpointing and resuming without duplicate requests. Ownership and backup schema are unchanged.

## ManaBox-style sort and group bar

In **Collection** or an open owned/unowned list, tap the floating three-line **Sort and group cards** button above the bottom navigation. It expands into **direction / Sort by / Group by / close** controls modeled on the two supplied ManaBox screenshots. Native select menus support touch and keyboard use. Escape or × collapses the bar, returning focus to its launch button. The dock respects safe areas and stays clear of navigation; the offline status moves above it.

Sort by import order, name, cached **unit price**, quantity, mana value, set, or collector number. Choosing price/quantity starts descending; other choices start ascending. The arrow reverses direction. Missing prices/mana values stay last in both directions. Price order uses the selected EUR/USD and exact finish; proxies use zero without consulting their market quote. Stale cached prices remain sortable and retain their stale labels. Numeric collector strings compare naturally; sorting never rewrites identifiers or combines stock entries.

Group by no group, set, card type, color identity, finish, or location. Every entry appears exactly once, with planned/owned quantities preserved. Type priority follows the front-face deck grouping rules; unresolved data has its own final group. Group labels have a stable order; selected sorting applies within each group. Headers count copies in the whole filtered group, while collection paging still renders at most the chosen number of entries. Search, overview/proxy filters and unit valuation stay unchanged. These controls are session preferences, not private library data; Collection retains them while navigating, and list preferences last while the Lists page remains mounted.

Opening a thumbnail snapshots the full filtered, grouped and sorted sequence for owned-card preview navigation. Wanted-card previews use their list’s displayed sequence. The first collection page remains bounded to 96 entries; sort/group changes reset that page. Precomputed quote keys, a shared natural collator and memoized results avoid repeating full sorts while typing into card editors.

Verification: on iPhone, open the dock, choose **Price / descending / No group**, reverse direction, then group by Set or Finish. Ensure unavailable quotes stay last and the panel clears the home indicator/navigation at 320px width. Open the first card and swipe through the same displayed order. On laptop, use keyboard selectors, reverse direction and Escape; check focus returns to the launch button. Repeat in owned and wanted lists, export a backup, and confirm quantities, proxy flags, locations and revision are unchanged. Physical Safari native-menu behavior remains a device check.

## Deck price ordering and explicit disassembly

The Decks overview has **Order decks → Import order / Name / Bound price: high to low / Bound price: low to high**. Price ordering uses the known cached value of real bound stock, including surplus. Partial known values remain marked subtotal; entirely unpriced decks stay last in both directions. Empty/proxy-only bound inventories have zero real value. No unowned plan requirements are counted. The preference is session-only and does not change library data.

Inside a deck’s Cards tab, **Sort deck cards** additionally offers **Price: high to low / Price: low to high** alongside Mana value, Name and Import order. It sorts exact cached unit quotes in the selected currency within the existing type sections. Fully proxy-filled entries use zero. Unknown prices remain last. The displayed sequence also drives preview browsing; editing still uses original plan indexes.

**Delete deck & release cards…** is directly visible in Manage, outside the collapsed rename/settings section. Its review names the deck and counts real and proxy bound copies, including surplus. Confirmation removes only that deck and plan, clearing deck membership from all its physical stock while preserving copy IDs, quantities, exact printings, foil and Proxy flags. Real copies return to General; proxies are in Including proxies. Other decks/lists stay unchanged. Cancel makes no changes. Existing IndexedDB revision protection applies.

Verification: on iPhone, compare overview prices in both directions, sort a deck’s rows by price, and swipe in that order. In Manage, cancel then confirm deletion of a synthetic deck with real/proxy/foil/surplus copies; compare General, All and Including proxies totals. On laptop, repeat and export JSON to verify only the selected deck is removed and every owned copy is preserved. Refresh prices if quotes are unavailable. These actions work from local cached data offline.

## Registering a purchased deck or pre-con

Import or create a deck plan, open **Manage → Register deck as owned…**, and review every printing/finish/quantity. Confirm that you physically own these **additional real copies**, then use **Confirm register … real copies**. This records the entire plan, including commander lines and multi-copy basics, in one atomic library update. No connection or Scryfall IDs are required; unresolved exact import identifiers are retained. The plan is unchanged.

The default destination is the **unassigned General collection pool**. Optionally select **Bind the new copies directly to this deck**; bound copies are included once in All collection and excluded from General until released. This option is useful for a purchased pre-con kept assembled. Existing stock, proxies, owned/wanted lists and other decks are never consumed, moved or silently merged. A warning identifies already-bound copies because registering adds the entire plan again as new ownership; use Bind/Release when those physical copies are already recorded.

Registration is guarded once per **deck ID** using a marker in existing library import history. Renaming/editing the plan does not reset the guard or automatically acquire later additions. JSON backup/restore preserves it; CSV/TXT exchange does not preserve history. To record another separate purchased deck, create a separate deck record. This guard prevents accidental repeated registration of the same deck, rather than trying to infer whether physical cards in separate decks are duplicates. Normal stale-tab/revision protection prevents concurrent registrations from overwriting one another. Empty plans and library capacity overflow are rejected without partial additions. Schema version 2 is unchanged.

Verification: on iPhone, import a small pre-con TXT, cancel registration once, then register into the default General pool. Compare General, All and Including proxies; existing proxies must remain unchanged. Reload and verify the registration button is replaced by the already-registered status. Create a different deck and register with binding enabled, then delete/release it: ownership and printing/foil/Proxy identities must be preserved. On laptop, repeat and export/restore JSON to check the guard, copy totals and locations. Use offline mode to confirm registration is local.

## Sharing the hosted app

Other people can use the same public GitHub Pages URL with independent libraries on their own devices/browser profiles. No GitHub account or app login is required. The hosted app code is shared; current collection/plan data is stored locally in IndexedDB and is not uploaded to GitHub. Explicit card searches and metadata/price refreshes send the documented identifiers/queries to Scryfall. Separate profiles/devices do not automatically synchronize. JSON export/restore is the current transfer mechanism; browser data clearing or switching profiles can lose access to a local library.

On iPhone, use Safari → Share → Add to Home Screen. On Google Pixel or Samsung Android phones, Chrome’s Install app/Add to Home screen or Samsung Internet’s equivalent provides a similar standalone PWA. Exact menu labels vary by browser. Launch online once before offline use. Physical iPhone/Android installation, gestures and storage behavior still need device verification; automated Chromium mobile-sized checks do not substitute for it.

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

## Stage 4 manual verification

### iPhone

- Export a small collection CSV from ManaBox, then choose it from Files in Settings. Review quoted card/binder names, collector suffixes, quantities, foil, proxies and each location before confirming. Test in a disposable browser profile if those copies are already in your collection; imports are additive.
- Check General/All/Including proxies totals. CSV wishlist rows must not increase ownership; registered deck rows must be excluded from General but included in All. Verify proxy badges and exact printing IDs remain intact.
- Export a single list and then owned plus wanted cards as CSV, explicitly including proxies. Save to Files and import into a fresh profile; verify quantities, locations and proxy flags. Use JSON backup before switching the real app's data.
- Export a deck as TXT, then import it as a new Decklist. Verify Commander/foil markers and that owned totals stay unchanged. Try TXT with proxies included; download must be blocked with a CSV suggestion.
- Try malformed CSV, zero quantities, etched finishes and unknown binder types; confirm no rows are saved. Reimport the same successful file and check duplicate protection. Verify all controls, previews and download buttons work with the keyboard/home indicator.
- Relaunch offline and repeat CSV/TXT/JSON downloads. Verify the app retains the collection and that Files opens/saves the downloaded files.

### Laptop

- Round-trip a CSV containing quoted commas/quotes in names, an owned binder, a wanted list, proxy/foil variants and a registered deck. Compare owned/wanted quantities and printing IDs before/after in a fresh profile. Verify purchase-price/unsupported fields are disclosed and not persisted.
- Reorder CSV rows and reimport to verify duplicate blocking. Import to an existing owned/unowned list and verify it appends without converting wanted cards to owned copies. Try a mismatched ownership destination and a Commander TXT in General; both must be blocked.
- Round-trip a deck TXT with Commander and double-faced names. Check set/collector strings (including letters, stars and PLST identifiers). Missing exact printing fields and unsupported boards must show errors rather than choose editions.
- Use keyboard navigation through all format/scope/destination selectors and previews. Resize to phone width; check long CSV lines wrap without horizontal overflow. Test oversized files/pastes; no partial or truncated import should occur.
- Open two tabs, import in one, then try saving a prepared import in the stale tab. The revision guard must reject the stale write without duplicating inventory.

Automated tests cover CSV syntax/validation, ownership routing, duplicate signatures, proxy/foil/ID separation, registered decks, wanted lists, loss warnings and CSV/TXT round-trips. Production-browser checks additionally cover actual uploads/downloads, fresh-profile round-trips, legacy import regression, blocked proxy-to-TXT conversion, malformed rows, offline exports and phone/laptop overflow. Physical iPhone Safari/Files/keyboard/safe-area checks remain manual.

## Stage boundaries

Stop after each stage, commit it separately, provide manual checks, and wait for confirmation before starting the next.

0. Scaffold (complete).
1. Local data model, IndexedDB, reviewed TXT imports, proxy tracking and backups (complete; simplified by agreement).
2. Scryfall search, exact printing resolution, artwork and collection additions/removal (complete).
3. Owned and unowned lists, quantity-safe moves and explicit acquisition (complete).
4. ManaBox-style CSV and printing-specific TXT import/export with review and loss checks (complete).
5. Deck editor and owned/missing cards (complete).
6. Deck stats, basic format checks and current official Commander bracket guidance (complete).
7. Price cache, offline and performance polish (complete).

Write logic tests alongside each stage. Prices belong in a device cache, never the private data JSON. Resolved printings use Scryfall IDs; retain unresolved import identifiers without substituting editions. Private GitHub sync, conflict handling and token setup are deferred until separately requested. Never put tokens in this repository or GitHub Actions.

## Project map

- `src/App.tsx`: accessible navigation.
- `src/LibraryPanel.tsx`: collection overviews, proxy/move dialog, decklists and backups.
- `src/ImportExportPanel.tsx`, `src/transfer.ts`: reviewed CSV/TXT exchange, ownership routing, export scopes and limitations.
- `src/download.ts`: browser file download helper.
- `src/transfer.test.ts`, `src/ImportExportPanel.test.tsx`: Stage 4 format and UI tests.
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

## Archidekt Commander TXT imports

In Decks, choose **Create or import deck**, name the deck, then upload or paste the Archidekt TXT export and select **Review import**. The TXT/auto importer accepts `1x` quantities, lowercase set codes, exact collector numbers, `*F*` foil markers and `[Commander{top}]`. Double-faced names remain intact.

Maybeboard/Sideboard entries and entries carrying `{noDeck}` are excluded from the plan, valuation and owned-card registration. Review their names and quantities in the expandable exclusion list before saving. Custom categories (including Draw, Removal and Tokens) and `{top}` display hints are not stored; retain the original export if you need them. Unknown flags, malformed categories and main-deck `{noPrice}` flags block saving rather than silently losing their meaning.

Saving creates a deck plan only. Use **Manage → Register deck as owned…** separately if you physically own additional copies; its review counts only the imported main deck. No backup schema changes are required.

Manual checklist:
- **iPhone:** Decks → Create or import deck → select an Archidekt TXT file in Files; review the commander, foil entries and excluded Maybeboard list, then save. Confirm controls fit the screen and ownership stays unchanged until explicitly registered.
- **Laptop:** Upload or paste the same format, inspect exclusions and save. Check the planned quantity, Commander section and foil status; export a JSON backup and verify a repeat import is blocked.

## Attribution

ManaKeep is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.

Card data and images are provided by [Scryfall](https://scryfall.com). ManaKeep is not affiliated with Scryfall or ManaBox.

Build dependency note: npm overrides pin patched `glob` and `minimatch` releases used by Workbox. Reassess these overrides when updating `vite-plugin-pwa`; the Stage 0 build and precache generation are verified with them.
