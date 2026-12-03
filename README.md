# ManaKeep

A personal, local-first Magic: The Gathering collection and deck PWA. One user, no accounts. App code is public; collection data and credentials must never be committed here.

## Current stage: 0 — Scaffold

Built: React + TypeScript + Vite, installable PWA manifest and original icons, offline app shell, responsive five-tab layout, Vitest, and GitHub Actions deployment. Tabs are intentionally empty. Data storage, credentials, sync, search and deck editing are not implemented yet.

The Stage 0 visual reference is the user's iPhone ManaBox screenshots: near-black surfaces, mint selected states, pill search bars, a two-column mobile deck grid, and Collection/Lists sections with a summary ring. The deck grid is explicitly labeled as an illustrative layout preview, using abstract CSS artwork rather than saved decks. The empty collection shows zero cards and no invented price. The five planned ManaKeep destinations remain; Home, Scan and Explore functionality are outside the current stage. Search is disabled until Stage 2. Later stages should retain this visual direction for real card artwork, binder rows and three-column card grids. Personal screenshot content must not be copied into this public repository.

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

## Stage 0 manual verification

### iPhone

- Open the Pages URL in Safari. Confirm Decks opens first, with readable text and no horizontal scrolling.
- Confirm near-black surfaces, mint selected icons, compact section tabs, and a search row with no working search yet.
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

## Stage boundaries

Stop after each stage, commit it separately, provide manual checks, and wait for confirmation before starting the next.

0. Scaffold (current).
1. Data model, IndexedDB, private GitHub sync, conflicts and backups.
2. Scryfall search and collection.
3. Owned and unowned lists.
4. ManaBox CSV and deck text imports/exports.
5. Deck editor and owned/missing cards.
6. Deck stats, legality and current official Commander bracket rules.
7. Price cache, offline and performance polish.

Write logic tests alongside each later stage. Prices belong in a device cache, never the private data JSON. Identify printings by Scryfall ID. Stage 1 will document the fine-grained token setup; do not put a token in this repository or GitHub Actions.

## Project map

- `src/App.tsx`: accessible navigation and empty destination screens.
- `src/styles.css`: responsive layout and iPhone safe areas.
- `vite.config.ts`: Pages base path, manifest and precached shell.
- `public/`: original SVG and PNG installation icons.
- `.github/workflows/deploy.yml`: tests, type checking/build and Pages deployment.
- `src/App.test.tsx`: navigation and scaffold checks.

## Attribution

ManaKeep is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.

Card data and images in later stages will be provided by Scryfall. ManaKeep is not affiliated with Scryfall or ManaBox.

Build dependency note: npm overrides pin patched `glob` and `minimatch` releases used by Workbox. Reassess these overrides when updating `vite-plugin-pwa`; the Stage 0 build and precache generation are verified with them.
