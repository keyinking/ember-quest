'use strict';
const { test, expect } = require('@playwright/test');

test('basic stat cards do not accidentally activate a deck archetype', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.buildSynergies));
  const result = await page.evaluate(() => {
    const system = window.EmberQuestDebug.buildSynergies;
    const basicGuard = system.getDeckProfile(['guard', 'guard', 'guard']);
    const basicDraw = system.getDeckProfile(['focus', 'focus']);
    const starterKnight = system.getDeckProfile(window.EmberQuestDebug.data.HEROES.knight.deck);
    const starterWitch = system.getDeckProfile(window.EmberQuestDebug.data.HEROES.witch.deck);
    return {
      basicGuard: basicGuard.bulwark,
      basicDraw: basicDraw.cycle,
      knight: Object.fromEntries(Object.entries(starterKnight).map(([key, item]) => [key, item.tier])),
      witch: Object.fromEntries(Object.entries(starterWitch).map(([key, item]) => [key, item.tier]))
    };
  });
  expect(result.basicGuard).toMatchObject({ count: 0, tier: 0, active: false });
  expect(result.basicDraw).toMatchObject({ count: 2, tier: 0, active: false });
  expect(Object.values(result.knight)).not.toContain(2);
  expect(Object.values(result.witch)).not.toContain(2);
  expect(Object.values(result.knight)).not.toContain(1);
  expect(Object.values(result.witch)).not.toContain(1);
});

test('six explicitly tagged builds activate at three cards and unlock a second milestone at five', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.buildSynergies));
  const result = await page.evaluate(() => {
    const system = window.EmberQuestDebug.buildSynergies;
    const cases = [
      { key: 'power', ids: ['battleFervor', 'battleRhythm', 'overwhelmingForce'], card: 'strike', field: 'damageBonus', expected: 2, advanced: 5 },
      { key: 'burn', ids: ['emberBrand', 'cinderTrap', 'infernalBrand'], card: 'emberBrand', field: 'burnBonus', expected: 2, advanced: 5 },
      { key: 'bulwark', ids: ['ashenBulwark', 'knightAegis', 'knightRampart'], card: 'knightAegis', field: 'blockBonus', expected: 2, advanced: 6 },
      { key: 'counter', ids: ['riposteGuard', 'knightRiposte', 'knightThornCrown'], card: 'riposteGuard', field: 'counterBonus', expected: 2, advanced: 5 },
      { key: 'cycle', ids: ['battleTrance', 'flameCyclone', 'quickInsight'], card: 'flameCyclone', field: 'drawBonus', expected: 1, advanced: 1 },
      { key: 'sustain', ids: ['soulHarvest', 'witchSoulMend', 'witchCinderSoul'], card: 'soulHarvest', field: 'healBonus', expected: 2, advanced: 2 }
    ];
    return cases.map(item => {
      const before = system.getDeckProfile(item.ids.slice(0, 2))[item.key];
      const three = system.getDeckProfile(item.ids)[item.key];
      const fiveDeck = item.ids.concat(
        item.key === 'power' ? ['knightOathfire', 'knightWarpath'] :
        item.key === 'burn' ? ['witchKindle', 'witchWildfire'] :
        item.key === 'bulwark' ? ['knightBastion', 'emberShield'] :
        item.key === 'counter' ? ['knightDuelist', 'knightThornCrown'] :
        item.key === 'cycle' ? ['witchOracle', 'witchComet'] :
        ['witchMoonWell', 'soulSiphon']
      );
      const five = system.getDeckProfile(fiveDeck)[item.key];
      const base = system.getCardSynergy({ cardId: item.card, deck: item.ids, combat: {} });
      const advanced = system.getCardSynergy({ cardId: item.card, deck: fiveDeck, combat: {} });
      return {
        key: item.key,
        before: before.tier,
        count: three.count,
        tier: three.tier,
        baseBonus: base[item.field],
        advancedTier: five.tier,
        advancedBonus: advanced[item.field],
        advancedSideEffect: item.key === 'cycle' ? advanced.energyBonus :
          item.key === 'sustain' ? advanced.healBlockBonus : advanced.consumeFlags.length
      };
    });
  });
  expect(result).toEqual([
    { key: 'power', before: 0, count: 3, tier: 1, baseBonus: 2, advancedTier: 2, advancedBonus: 5, advancedSideEffect: 1 },
    { key: 'burn', before: 0, count: 3, tier: 1, baseBonus: 2, advancedTier: 2, advancedBonus: 5, advancedSideEffect: 1 },
    { key: 'bulwark', before: 0, count: 3, tier: 1, baseBonus: 2, advancedTier: 2, advancedBonus: 6, advancedSideEffect: 1 },
    { key: 'counter', before: 0, count: 3, tier: 1, baseBonus: 2, advancedTier: 2, advancedBonus: 5, advancedSideEffect: 1 },
    { key: 'cycle', before: 0, count: 3, tier: 1, baseBonus: 1, advancedTier: 2, advancedBonus: 1, advancedSideEffect: 1 },
    { key: 'sustain', before: 0, count: 3, tier: 1, baseBonus: 2, advancedTier: 2, advancedBonus: 2, advancedSideEffect: 4 }
  ]);
});

test('a mixed deck progresses multiple builds without converting generic starter cards', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.buildSynergies));
  const result = await page.evaluate(() => {
    const system = window.EmberQuestDebug.buildSynergies;
    const deck = ['emberBrand', 'cinderTrap', 'infernalBrand', 'knightAegis', 'knightRampart', 'knightBastion', 'guard', 'guard'];
    const profile = system.getDeckProfile(deck);
    return { burn: profile.burn.tier, bulwark: profile.bulwark.tier, genericGuardsCounted: profile.bulwark.count };
  });
  expect(result).toEqual({ burn: 1, bulwark: 1, genericGuardsCounted: 3 });
});


test('witch hex archetype unlocks escalating vulnerable duration at three and five cards', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.buildSynergies));
  const result = await page.evaluate(() => {
    const system = window.EmberQuestDebug.buildSynergies;
    const cards = window.EmberQuestDebug.data.CARD;
    const deck = ['witchHex', 'witchEclipse', 'exposeWeakness', 'witchHexBrand', 'witchNightmare'];
    const starter = system.getDeckProfile(['witchHex', 'witchEclipse']);
    const three = system.getDeckProfile(deck.slice(0, 3));
    const five = system.getDeckProfile(deck);
    const base = system.getCardSynergy({ cardId: 'witchEclipse', deck: deck.slice(0, 3), combat: {} });
    const advanced = system.getCardSynergy({ cardId: 'witchEclipse', deck, combat: {} });
    const used = system.getCardSynergy({ cardId: 'witchEclipse', deck, combat: { hexAmplifiedUsed: true } });
    return {
      starterTier: starter.hex.tier,
      three: { count: three.hex.count, tier: three.hex.tier },
      five: { count: five.hex.count, tier: five.hex.tier },
      baseBonus: base.vulnerableBonus,
      advancedBonus: advanced.vulnerableBonus,
      advancedFlag: advanced.consumeFlags,
      usedBonus: used.vulnerableBonus,
      ownership: deck.filter(id => cards[id].hero === 'witch').length
    };
  });
  expect(result).toEqual({
    starterTier: 0,
    three: { count: 3, tier: 1 },
    five: { count: 5, tier: 2 },
    baseBonus: 1,
    advancedBonus: 2,
    advancedFlag: ['hexAmplifiedUsed'],
    usedBonus: 1,
    ownership: 4
  });
});
