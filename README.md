# Ember Quest · 余烬远征

A dark-fantasy roguelike deck-building game. The same game runtime powers the browser build and the desktop application.

> **Project status:** development / pre-alpha. This repository is not yet a Steam-ready commercial release. The current work focuses on a reliable desktop shell, persistence, automated regression tests, and repeatable builds. Content balance, production art/audio, controller support, Steamworks integration, localization QA, and release certification remain separate milestones.

## Current game features

- Two playable heroes with separate starting decks and passives.
- Four acts, each with a branching route and a final boss.
- Combat cards, energy, enemy intent, block, burn, vulnerability, strength, relics, and potions.
- Card rewards, shops, campfires, random events, and a card encyclopedia.
- A local developer card editor for tuning and prototyping.
- Settings for sound effects, UI scale, and reduced motion; procedural combat cues are included, but production music is not.

## Requirements

- Node.js 22.12 or later
- npm 10 or later
- Windows, macOS, or Linux for desktop development
- For browser automation: the Chromium browser installed by Playwright

## Run in a browser

```bash
npm install
npm run serve
```

Open <http://127.0.0.1:4173>.

## Run the desktop application

```bash
npm install
npm start
```

The Electron shell uses context isolation, a sandboxed preload bridge, a restrictive content security policy, and a file-backed save store. It does not expose Node.js or the full Electron API to the game page.

## Validation

```bash
npm run check:game
npm run test:logic
npx playwright install chromium
npm run test:e2e
```

Full test command:

```bash
npm test
```

The logic tests generate hundreds of random maps and check act length, boss placement, edge validity, reachability, and crossing paths. Browser tests cover the second hero, card play, enemy turns, event choices, save/resume, and developer-card markup safety.

## Build installers

Run the platform-specific command on a matching build host:

```bash
npm run dist:win
npm run dist:mac
npm run dist:linux
```

Installers and archives are written to `dist/`. Do not treat a successful local build as proof that the app is ready for Steam; each target OS still needs a clean-machine installation and gameplay pass.

## Save data

- Browser: local browser storage.
- Desktop: JSON files under Electron's application user-data directory, in `SaveGames/`; the previous valid profile is retained as `profile.json.bak`.
- Desktop storage only accepts the three known Ember Quest save/developer keys and writes via a temporary file followed by rename.

The desktop save location is suitable for later Steam Auto-Cloud configuration. Steam Cloud is not yet active. Steam Cloud is not configured until the Steamworks App ID and partner-side Auto-Cloud paths are available.

## Release process

- Pushes and pull requests run static checks, logic tests, and Playwright smoke tests.
- Tags matching `v*` build Windows, macOS, and Linux packages and publish them as workflow artifacts.
- Steam store publishing, Steamworks SDK features, content rating, store assets, signing/notarization, and the final Steam build upload are manual release gates. See [Steam release checklist](docs/STEAM_RELEASE_CHECKLIST.md).

## License

All rights reserved. No open-source license has been granted for this project.
