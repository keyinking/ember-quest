'use strict';
const { test, expect } = require('@playwright/test');

test('card interactions depend on the current combat state, not deck counts', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.combatRules));
  const result = await page.evaluate(() => {
    const { resolveCardInteractions } = window.EmberQuestDebug.combatRules;
    const cards = window.EmberQuestDebug.data.CARD;
    const burnDetonation = resolveCardInteractions({ card: cards.cinderRain, enemy: { burn: 9, vulnerable: 0 }, combat: {} });
    const cometWithoutOpening = resolveCardInteractions({ card: cards.witchComet, enemy: { burn: 0, vulnerable: 0 }, combat: {} });
    const cometWithOpening = resolveCardInteractions({ card: cards.witchComet, enemy: { burn: 0, vulnerable: 2 }, combat: {} });
    const shieldWithoutGuard = resolveCardInteractions({ card: cards.shieldBash, enemy: {}, combat: { block: 3 } });
    const shieldWithGuard = resolveCardInteractions({ card: cards.shieldBash, enemy: {}, combat: { block: 20 } });
    return {
      burn: { bonus: burnDetonation.damageBonus, consumed: burnDetonation.burnConsumed },
      comet: [cometWithoutOpening.damageBonus, cometWithOpening.damageBonus],
      shield: [shieldWithoutGuard.damageBonus, shieldWithGuard.damageBonus]
    };
  });
  expect(result).toEqual({ burn: { bonus: 9, consumed: 9 }, comet: [0, 6], shield: [0, 8] });
});

test('combat UI does not reserve space for deck-bond progress panels', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect(page.locator('#buildReadout')).toHaveCount(0);
  await expect(page.locator('#hand')).toBeVisible();
});

test('Burn detonation consumes the live burn stack and converts it into immediate damage', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.enemy.hp = 100;
    debug.enemy.maxHp = 100;
    debug.enemy.block = 0;
    debug.enemy.burn = 7;
    debug.enemy.vulnerable = 0;
    debug.state.combat.hand = ['cinderRain'];
    debug.state.combat.energy = 3;
    debug.state.combat.weakenedTurns = 1;
    debug.renderBattle();
  });
  await page.locator('#hand .card').click();
  await expect.poll(() => page.evaluate(() => window.EmberQuestDebug.cardActionBusy)).toBe(false);
  await expect(page.locator('#enemyHp')).toHaveText('生命 83/100');
  await expect(page.locator('#enemyTitle')).not.toContainText('灼烧');
  await expect(page.locator('#battleLog')).toContainText('消耗 7 层灼烧');
});


test('Developer Mode preserves tactical interaction metadata when editing built-in cards', async ({ page }) => {
  await page.goto('/');
  await page.locator('#openDeveloper').click();

  const expected = {
    shieldBash: { name: '盾击', fields: { blockScaling: { threshold: 4, damage: 2, maxBonus: 8 } } },
    cinderRain: { name: '烬雨', fields: { consumeBurn: true } },
    witchComet: { name: '彗星密语', fields: { bonusDamageVsVulnerable: 6 } }
  };

  for (const [id, cardCase] of Object.entries(expected)) {
    await page.locator('#devSearch').fill(id);
    const cardRow = page.locator('#devCardList button').filter({ hasText: cardCase.name });
    await expect(cardRow).toHaveCount(1);
    await expect(cardRow).toBeVisible();
    await cardRow.click();
    await page.locator('#devCardName').fill('测试编辑 ' + id);
    await page.locator('#devCardDesc').fill('开发者模式元数据保留回归测试。');
    await page.locator('#devSaveCard').click();

    const actual = await page.evaluate(cardId => {
      const card = window.EmberQuestDebug.data.CARD[cardId];
      return {
        blockScaling: card.blockScaling,
        consumeBurn: card.consumeBurn,
        bonusDamageVsVulnerable: card.bonusDamageVsVulnerable
      };
    }, id);
    for (const [field, value] of Object.entries(cardCase.fields)) {
      expect(actual[field]).toEqual(value);
    }
  }
});
