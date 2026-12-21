# Card Content and Visual System

## Card catalog
Card definitions live in `src/data/game-data.js`. Every card has a unique `art` key derived from its card ID. The SVG renderer in `src/ui/card-art.js` creates resolution-independent, self-contained artwork without network requests or raster assets.

Supported combat fields are `damage`, `block`, `heal`, `draw`, `burn`, `vulnerable`, `strength`, `counter`, and `strengthMultiplier`. New cards must use only these fields unless a corresponding combat rule and tests are implemented.

## Archetypes and hero ownership
- Knight: Bulwark, Resolve, Riposte, Heavy Strike.
- Witch: Burn, Soul, Hex, Arcana. Hex is an explicit deck build: three tagged cards add one vulnerable turn; five tagged cards add one more turn to the first vulnerable application each turn.

The Hex build includes `witchHex`, `witchEclipse`, `exposeWeakness`, `witchHexBrand`, and `witchNightmare`. The two new Witch-only cards extend the reward pool without changing the starter deck.

Cards may set `hero: 'knight'` or `hero: 'witch'`. Hero-owned cards are filtered from rewards, shops, and random card events so the other hero cannot receive them. Cards without `hero` are shared.

## Hero card sleeves
Each hero defines `sleeve` metadata and an `archetypes` list in `HEROES`. The character-selection screen previews the sleeve; the deck screen displays the selected hero's sleeve identity and archetypes.

## Visual consistency
Combat hand, rewards, shop, and card encyclopedia use the same card frame renderer. Rarity controls frame treatment, while cost, name, illustration, rules text, type, and rarity retain fixed semantic positions. Mobile breakpoints reduce illustration height while preserving readable rules text.

Run `npm run quality:check` and `npm test` to validate the catalog and UI.
