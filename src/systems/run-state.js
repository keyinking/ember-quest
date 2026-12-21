/* Creates a fresh run snapshot from the selected hero and progression rules. */
export function createRunState({ hero, heroes, ascensionSystem, buildRoute, now = Date.now, random = Math.random }) {
  const definition = heroes[hero];
  if (!definition) throw new Error('Unknown hero: ' + hero);
  const ascensionLevel = ascensionSystem.getProgress(hero).completedRuns;
  const modifiers = ascensionSystem.getRunModifiers(hero, definition.hp, ascensionLevel);
  return {
    hero,
    runId: 'run-' + now().toString(36) + '-' + random().toString(36).slice(2, 10),
    floor: 1,
    routeStep: 0,
    routeVersion: 7,
    route: buildRoute(),
    gold: 0,
    hp: modifiers.maxHp,
    maxHp: modifiers.maxHp,
    startingHandSize: modifiers.startingHandSize,
    ascensionLevel,
    deck: [...definition.deck],
    wins: 0,
    relics: [],
    potions: [],
    combat: null
  };
}
