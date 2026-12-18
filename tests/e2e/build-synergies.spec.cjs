'use strict';
const { test, expect } = require('@playwright/test');

test('six deck archetypes activate only at three matching cards and apply their combat bonuses', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.buildSynergies));
  const result = await page.evaluate(() => {
    const system = window.EmberQuestDebug.buildSynergies;
    const cards = window.EmberQuestDebug.data.CARD;
    const cases = [
      { key: 'power', ids: ['battleFervor', 'battleRhythm', 'overwhelmingForce'], card: 'strike', field: 'damageBonus', expected: 2 },
      { key: 'burn', ids: ['emberBrand', 'cinderTrap', 'infernalBrand'], card: 'emberBrand', field: 'burnBonus', expected: 2 },
      { key: 'bulwark', ids: ['guard', 'ashenBulwark', 'knightAegis'], card: 'guard', field: 'blockBonus', expected: 2 },
      { key: 'counter', ids: ['riposteGuard', 'knightRiposte', 'knightThornCrown'], card: 'riposteGuard', field: 'counterBonus', expected: 2 },
      { key: 'cycle', ids: ['focus', 'battleTrance', 'flameCyclone'], card: 'focus', field: 'drawBonus', expected: 1 },
      { key: 'sustain', ids: ['drain', 'soulHarvest', 'witchSoulMend'], card: 'drain', field: 'healBonus', expected: 2 }
    ];
    return cases.map(item => {
      const before = system.getDeckProfile(item.ids.slice(0, 2))[item.key];
      const after = system.getDeckProfile(item.ids)[item.key];
      const synergy = system.getCardSynergy({ cardId: item.card, deck: item.ids, cards, combat: {} });
      const used = system.getCardSynergy({ cardId: item.card, deck: item.ids, cards, combat: { synergyCycleUsed: true } });
      return { key: item.key, before: before.active, after: after.active, count: after.count, bonus: synergy[item.field], usedBonus: used[item.field] };
    });
  });
  expect(result).toEqual([
    { key: 'power', before: false, after: true, count: 3, bonus: 2, usedBonus: 2 },
    { key: 'burn', before: false, after: true, count: 3, bonus: 2, usedBonus: 2 },
    { key: 'bulwark', before: false, after: true, count: 3, bonus: 2, usedBonus: 2 },
    { key: 'counter', before: false, after: true, count: 3, bonus: 2, usedBonus: 2 },
    { key: 'cycle', before: false, after: true, count: 3, bonus: 1, usedBonus: 0 },
    { key: 'sustain', before: false, after: true, count: 3, bonus: 2, usedBonus: 2 }
  ]);
});

test('mixed decks can activate multiple independent build synergies', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.buildSynergies));
  const result = await page.evaluate(() => {
    const system = window.EmberQuestDebug.buildSynergies;
    const deck = ['emberBrand', 'cinderTrap', 'infernalBrand', 'guard', 'ashenBulwark', 'knightAegis'];
    const profile = system.getDeckProfile(deck);
    const synergy = system.getCardSynergy({ cardId: 'emberBrand', deck, combat: {} });
    return { burn: profile.burn.active, bulwark: profile.bulwark.active, burnBonus: synergy.burnBonus };
  });
  expect(result).toEqual({ burn: true, bulwark: true, burnBonus: 2 });
});
