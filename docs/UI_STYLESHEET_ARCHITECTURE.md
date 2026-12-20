# UI stylesheet architecture

## Stylesheet ownership and load order

The document loads styles in this order:

1. `src/ui/design-tokens.css` — global design tokens, box sizing, typography, controls, focus states, safe-area variables, and reduced-motion baseline.
2. `src/ui/base.css` — shared page layout, common components, and legacy base presentation.
3. `src/ui/card-dex.css` — card encyclopedia and card collection presentation.
4. `src/ui/expedition-ui.css` — desktop-first game screen composition: route map, combat arena, rewards, camp, shop, events, and deck.
5. `src/ui/combat-overrides.css` — battle-specific visual overrides, including boss arenas, card-hand behavior, and player/enemy vitality HUD styling. It intentionally follows the arena composition stylesheet so its scene and HUD rules are not silently overwritten.
6. `src/ui/profile-slots.css` — save-slot and profile components only.
7. `src/ui/mobile-ux.css` — final responsive overrides and touch interaction. Mobile rules for a component belong here when they need to supersede its desktop composition.

## Rules

- Define global design tokens only in `design-tokens.css`. Feature stylesheets must consume tokens, not redefine `:root`.
- Keep one authoritative rule for each component/property at a given breakpoint. If a later rule intentionally overrides an earlier one, add a short comment explaining why.
- Put desktop/base component rules in the owning component stylesheet. Put viewport-specific changes in the responsive layer.
- Do not add new inline `style` attributes for layout or presentation. Use semantic component classes.
- Keep game state and behavior out of CSS. Visual changes must not alter gameplay logic.
- Prefer the shared palette, spacing, radius, content-width, and focus tokens over new literal values.
- Preserve keyboard focus, reduced-motion support, and minimum touch targets.

## Staged migration

The existing HTML still contains legacy presentation attributes and component markup. It is intentionally not bulk-rewritten in one commit because changing cascade order while extracting hundreds of selectors can silently alter the game UI. Move one screen/component group at a time, add visual regression coverage for that group, then remove its legacy rules. The owning stylesheet must be the only final source for that component.

## Current known debt

- Some screen selectors have accumulated multiple responsive overrides. Consolidate these during the corresponding screen redesign, not by broad global deletion.
- Combat hand sizing has a desktop-specific override in `expedition-ui.css`; treat it as the authoritative desktop hand rule until the battle layout is redesigned.
- The combat vitality HUD depends on the order above: combat-specific overrides must follow the arena composition, and mobile sizing must remain in the final responsive layer.
