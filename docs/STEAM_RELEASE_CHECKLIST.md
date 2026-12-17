# Steam release checklist

This document separates implemented engineering work from work that requires Steamworks access, final content, art, and real-device testing.

## 1. Product and content

- [ ] Final game title, logo, capsule art, library assets, screenshots, trailer, and store description.
- [ ] Complete first-act onboarding/tutorial and tooltips.
- [ ] Complete and balance all acts, enemy pools, elites, bosses, cards, relics, potions, and events.
- [x] Add configurable procedural combat sound cues and an SFX volume control.
- [ ] Produce a licensed soundtrack and production-quality sound-effect library; test audio devices and volume balance.
- [ ] Add accessibility options: reduced motion, text scaling, contrast, remapping, and readable color states.
- [ ] Finish Chinese localization QA and decide supported additional languages.
- [ ] Add credits and verify all fonts, artwork, music, sound, and software licenses.
- [ ] Add privacy/support pages and an executable crash-reporting policy if telemetry is introduced.

## 2. Desktop quality

- [x] Desktop shell separated from browser game runtime.
- [x] Electron context isolation, sandboxed preload, disabled Node integration, navigation restrictions, and restricted IPC storage keys.
- [x] Local desktop save files separated from browser localStorage.
- [x] Atomic save replacement and previous-profile backup/recovery fallback.
- [x] Dedicated settings persisted to browser or desktop storage.
- [ ] Test fresh install, upgrade install, uninstall/reinstall, and save migration on clean machines.
- [ ] Test Windows 10/11 x64.
- [ ] Test macOS Apple Silicon and Intel; sign and notarize release builds.
- [ ] Test Linux distributions and graphics stacks selected for support.
- [ ] Verify full-screen/windowed modes, resize, high-DPI, ultrawide and 16:9 displays.
- [ ] Verify keyboard, mouse, Steam Deck, and controller navigation.
- [ ] Verify sleep/resume, app close during combat/reward, disk-full, corrupted-save and backup recovery scenarios.

## 3. Steamworks integration

- [ ] Create the Steamworks partner account and App ID.
- [ ] Complete the Steam Direct onboarding, tax, banking, and identity review.
- [ ] Integrate Steamworks SDK (or a maintained binding) after the App ID is issued.
- [ ] Add achievements and achievement icons.
- [ ] Configure Steam Cloud Auto-Cloud paths for the desktop save directory on each supported OS.
- [ ] Test cloud conflicts, offline play, first launch, two devices, and interrupted sync.
- [ ] Configure controller glyphs, Steam Input actions, and the Steam overlay.
- [ ] Configure depots and platform launch options in Steamworks.
- [ ] Upload a default-branch build and verify every advertised platform depot.
- [ ] Complete content questionnaire, age rating and regional restrictions.

## 4. Store page and release operations

- [ ] Pay the per-app Steam Direct fee and confirm the app is eligible for release review.
- [ ] Publish a Coming Soon page with approved store assets ahead of launch.
- [ ] Complete store-page review and build review.
- [ ] Price the game and prepare regional pricing.
- [ ] Prepare launch announcement, patch notes, support process, and rollback build.
- [ ] Test Steam purchase/install/update/uninstall flows using Steamworks test accounts.
- [ ] Run a closed playtest, collect crash and balance reports, fix blockers, and repeat regression tests.
- [ ] Confirm the final public branch points to the intended signed build.

## 5. Current release blockers

The repository currently has no Steam App ID, Steamworks SDK integration, Steam Cloud configuration, signed Windows installer, signed/notarized macOS build, final production art/audio package, controller certification, or public Steam store page. Automated CI packaging does not replace these release gates.
