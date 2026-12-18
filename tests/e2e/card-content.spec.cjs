const { test, expect } = require('@playwright/test');

test('every card has unique scalable art and supported effects', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.data?.CARD));
  const result = await page.evaluate(() => {
    const { CARD, HEROES } = window.EmberQuestDebug.data;
    const supported = new Set(['damage', 'block', 'heal', 'draw', 'burn', 'vulnerable', 'strength', 'counter', 'strengthMultiplier']);
    const cards = Object.entries(CARD);
    const artIds = cards.map(([, card]) => card.art);
    const invalid = cards.filter(([id, card]) =>
      !card.name || !card.desc || !Number.isInteger(card.cost) || card.cost < 0 ||
      !['攻击', '技能', '法术'].includes(card.type) ||
      !['common', 'uncommon', 'rare'].includes(card.rarity) ||
      !card.art || Object.keys(card).some(key =>
        ['damage', 'block', 'heal', 'draw', 'burn', 'vulnerable', 'strength', 'counter', 'strengthMultiplier'].includes(key) && !supported.has(key)
      ) ||
      (card.hero && !HEROES[card.hero])
    );
    return {
      count: cards.length,
      uniqueArtCount: new Set(artIds).size,
      invalid: invalid.map(([id]) => id),
      heroes: Object.fromEntries(Object.entries(HEROES).map(([id, hero]) => [id, {
        sleeve: hero.sleeve,
        archetypes: hero.archetypes
      }]))
    };
  });
  expect(result.count).toBeGreaterThanOrEqual(70);
  expect(result.uniqueArtCount).toBe(result.count);
  expect(result.invalid).toEqual([]);
  expect(result.heroes.knight.sleeve.name).toBeTruthy();
  expect(result.heroes.witch.sleeve.name).toBeTruthy();
  expect(result.heroes.knight.archetypes.length).toBeGreaterThanOrEqual(3);
  expect(result.heroes.witch.archetypes.length).toBeGreaterThanOrEqual(3);
});
