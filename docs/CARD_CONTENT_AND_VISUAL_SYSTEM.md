# Card Content and Visual System

## Card catalog
Card definitions live in `src/data/game-data.js`. Every card has a unique `art` key derived from its card ID. The SVG renderer in `src/ui/card-art.js` creates resolution-independent, self-contained artwork without network requests or raster assets.

Supported combat fields are `damage`, `block`, `heal`, `draw`, `burn`, `vulnerable`, `strength`, `counter`, and `strengthMultiplier`. New cards must use only these fields unless a corresponding combat rule and tests are implemented.

## Archetypes and hero ownership
- Knight: Bulwark, Resolve, Riposte, Heavy Strike.
- Witch: Burn, Soul, Hex, Arcana.

Cards may set `hero: 'knight'` or `hero: 'witch'`. Hero-owned cards are filtered from rewards, shops, and random card events so the other hero cannot receive them. Cards without `hero` are shared.

## Hero card sleeves
Each hero defines `sleeve` metadata and an `archetypes` list in `HEROES`. The character-selection screen previews the sleeve; the deck screen displays the selected hero's sleeve identity and archetypes.

## Visual consistency
Combat hand, rewards, shop, and card encyclopedia use the same card frame renderer. Rarity controls frame treatment, while cost, name, illustration, rules text, type, and rarity retain fixed semantic positions. Mobile breakpoints reduce illustration height while preserving readable rules text.

Run `npm run quality:check` and `npm test` to validate the catalog and UI.


## Tactical card interactions (replacing deck-count bonds)

Combat no longer grants passive bonuses for collecting three or five cards with the same label. Card value comes from the current board state and the order in which the player commits resources.

- **烬雨** consumes an enemy's current burn and deals the consumed amount as immediate bonus damage. The player chooses between waiting for damage over time or cashing it out now.
- **彗星密语** deals bonus damage only when the target is already vulnerable, rewarding a setup card followed by a payoff card.
- **盾击** converts existing player block into capped bonus damage, creating a choice between preserving defense and spending it offensively.

The battle HUD displays combat state (such as burn, vulnerability, block, and enemy intent), not deck-bond names, tiers, counters, or progress bars. Deck inspection focuses on the actual cards and their printed effects.
