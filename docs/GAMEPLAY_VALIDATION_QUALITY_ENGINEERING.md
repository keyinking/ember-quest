# Gameplay Validation & Quality Engineering

## Current baseline

The project already has Playwright browser tests and a 60-floor route model with act bosses at floors 15, 30, 45, and 60. The current browser suite includes a UI-driven journey through combat, camp, treasure, shop, event, and save reload. However, most existing tests still inspect or mutate `window.EmberQuestDebug`; the suite does not yet prove a complete four-act run through ordinary player controls.

This phase adds quality gates first, then expands player-visible coverage without replacing useful low-level rule tests.

## Delivery sequence

### QE-1 — Static quality gates

- ESLint checks undefined names and common correctness errors.
- Prettier checks newly introduced quality-engineering files. Existing legacy source formatting is not mass-rewritten in this phase.
- A dependency-boundary script enforces the intended layering:
  - `core`, `data`, and `systems` cannot depend on application, controller, or UI layers.
  - `controllers` cannot depend on application composition or UI.
  - `ui` cannot depend on application, controllers, core, data, or systems.
  - Circular local module imports are rejected.
- The GitHub Actions test job runs the quality gate before Playwright.

### QE-2 — Four-act player journey

- Added reusable UI-only helpers that seed randomness, play cards through visible controls, select rewards through the reward UI, and traverse the route map.
- The pull-request suite now completes the first act independently for both playable heroes and verifies the act transition.
- Added `npm run test:full`, which runs two full 60-floor journeys (one per hero) through visible player controls. These tests are excluded from the fast PR suite.
- Added a scheduled/manual GitHub Actions workflow for the full four-act suite.
- No test in these new journeys uses `EmberQuestDebug` to force enemy HP, advance floors, or complete route nodes.

The full four-act workflow must still pass on Actions before this acceptance criterion is considered complete. Run it with `npm run test:full`; the dedicated Actions workflow runs this command on pushes to `quality/gameplay-validation-foundation`, on its daily schedule, and on manual dispatch. A successful run must show both hero journeys reaching the final `远征胜利` screen with no uncaught page errors.

### QE-3 — Hero, card, and relic coverage

- Run the same representative UI combat journey for each playable hero.
- Add focused rule tests for card interactions and relic trigger timing.
- Cover relic effects on turn start, card play, damage, kill, combat end, and reward selection where those trigger types exist.
- Assert both the observable UI result and the underlying state transition; do not treat a rendered tooltip as proof that an effect executed.

### QE-4 — Difficulty and economy regression

Use deterministic seeds and a documented set of player/build fixtures. Track:
- Incoming/outgoing damage and turns-to-kill for representative enemy tiers.
- Player survival and resource consumption across normal, elite, and boss encounters.
- Gold earned/spent, shop affordability, healing value, and card-removal/upgrading costs.
- Reward value and expected progression resources per act.

Start with invariant/range assertions rather than arbitrary target win rates. Add statistical balance thresholds only after enough seeded simulations establish a stable baseline.

### QE-5 — Remove debug API test coupling

Classify tests into:
1. UI end-to-end tests — must use visible controls and public page behavior only.
2. Domain tests — import pure rule modules directly in Node where possible.
3. Integration tests — use injected dependencies or explicit test fixtures, never production debug globals.

Migrate one test group at a time. Keep `EmberQuestDebug` only for temporary legacy coverage until equivalent tests exist, then remove the corresponding debug exports and assertions.

## Acceptance criteria

- `npm run quality:check` passes locally and in Actions.
- The full four-act test reaches the final victory state using ordinary UI controls.
- Both heroes have at least one end-to-end combat path.
- Card and relic trigger tests cover each implemented trigger category.
- Difficulty/economy checks are deterministic, documented, and produce actionable failures.
- The count of tests coupled to `EmberQuestDebug` decreases in each migration batch.
