# Screw Wonderland — Android-ready 3D puzzle starter

Screw Wonderland is an original portrait 3D screw-removal puzzle game built with Three.js and Vite. This first playable build includes a procedural 3D toy-house puzzle, touch/mouse rotation, tap-to-remove screws, three colour trays, five reserve slots, undo, hint, an extra-tray booster, win/loss states, local progress saving, and a 250-level progression framework.

## Run locally

Requirements: Node.js 20 or newer and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. For a production build:

```bash
npm run build
npm run preview
```

## Android build

Install Android Studio and the Android SDK. Then run:

```bash
npm install
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

Build an APK or Android App Bundle from Android Studio. For later web changes, run `npm run build` followed by `npx cap sync android`.

## GitHub Pages

The project is configured for Vite. If deploying to a repository subpath, set `base: '/YOUR-REPOSITORY-NAME/'` in `vite.config.js` (create it if needed), and update the manifest paths if you add icons. A GitHub Actions workflow can then run `npm ci` and `npm run build`, publishing `dist/`.

## Current prototype scope

- The 250 levels are generated from level number, with increasing screw counts and five world themes.
- The 3D house and screws are procedurally modelled in code; there are no paid or external art assets.
- Screw removal and sorting are functional. The current prototype is a playable foundation, not yet a production-ready physics puzzle: component-by-component structural collapse, advanced occlusion/accessibility rules, handcrafted level layouts, full soundtracks, store purchases and ad integrations are future milestones.
- Three.js is loaded from jsDelivr in `index.html`, so an internet connection is required unless the dependency is bundled locally for offline use.

## Project layout

```text
screw-wonderland/
├── index.html
├── styles.css
├── manifest.webmanifest
├── capacitor.config.json
├── package.json
├── README.md
└── src/
    └── game.js
```
