'use strict';
const { test, expect } = require('@playwright/test');

async function enterFirstBattle(page) {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
}

test('strength multipliers apply exactly the printed multiplier without double-counting base strength', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.combatRules));
  const result = await page.evaluate(() => {
    const rules = window.EmberQuestDebug.combatRules;
    const multiplied = rules.calculateCardDamage({
      card: { type: '攻击', damage: 24, strengthMultiplier: 3 },
      hero: 'knight', combat: { strength: 2, weakenedTurns: 0 }
    }).damage;
    const normal = rules.calculateCardDamage({
      card: { type: '攻击', damage: 8 },
      hero: 'knight', combat: { strength: 2, weakenedTurns: 0 }
    }).damage;
    return { multiplied, normal };
  });
  expect(result).toEqual({ multiplied: 30, normal: 10 });
});

test('basic and first-light energy are displayed with their real maximum', async ({ page }) => {
  await enterFirstBattle(page);
  await expect(page.locator('#energy')).toHaveText('3');
  await expect(page.locator('#energyMax')).toHaveText('3');
  await expect(page.locator('#buildReadout .build-chip')).toHaveCount(6);

  await page.locator('#saveBtn').click();
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => window.EmberQuestDebug.state.relics.push('firstLight'));
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#energy')).toHaveText('4');
  await expect(page.locator('#energyMax')).toHaveText('4');
  await expect(page.locator('#energyOrbs span')).toHaveCount(4);
});

test('advanced cycle build only refunds energy after a real draw and displays the expanded energy cap', async ({ page }) => {
  await enterFirstBattle(page);
  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    const state = debug.state;
    debug.enemy.hp = 999;
    debug.enemy.maxHp = 999;
    debug.enemy.block = 0;
    state.deck = ['focus', 'battleTrance', 'flameCyclone', 'quickInsight', 'witchOracle'];
    state.combat.hand = ['focus'];
    state.combat.draw = ['guard', 'strike'];
    state.combat.discard = [];
    state.combat.energy = 3;
    state.combat.maxEnergy = 3;
    debug.renderBattle();
  });
  await page.locator('#hand .card').first().click();
  await expect(page.locator('#energy')).toHaveText('4');
  await expect(page.locator('#energyMax')).toHaveText('4');
  await expect(page.locator('#energyOrbs span')).toHaveCount(4);
});

test('every standard card has a distinct upgrade path and merchant stock has four unique options', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.rewards));
  const result = await page.evaluate(() => {
    const cards = window.EmberQuestDebug.data.CARD;
    const system = window.EmberQuestDebug.rewards.createRewardSystem({
      cards, relics: {}, potions: { fire: { name: 'Fire' } }, random: () => 0
    });
    const baseCards = Object.keys(cards).filter(id => !cards[id].upgraded);
    const missing = baseCards.filter(id => !system.getUpgradeId(id));
    const state = { gold: 500, hp: 50, maxHp: 72, deck: [], relics: [], potions: [], wins: 0, combat: {} };
    const stock = system.createShopStock(state);
    return {
      baseCount: baseCards.length,
      missingUpgradeCount: missing.length,
      shopCount: stock.length,
      uniqueShopCount: new Set(stock.map(item => item.id)).size,
      shopRarities: stock.map(item => cards[item.id].rarity || 'common')
    };
  });
  expect(result.baseCount).toBeGreaterThan(70);
  expect(result.missingUpgradeCount).toBe(0);
  expect(result.shopCount).toBe(4);
  expect(result.uniqueShopCount).toBe(4);
  expect(result.shopRarities).toContain('rare');
});

test('multi-effect upgrades improve their real combat values and stay marked as upgraded', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(() => {
    const cards = window.EmberQuestDebug.data.CARD;
    const rewards = window.EmberQuestDebug.rewards.createRewardSystem({ cards, relics: {}, potions: {} });
    const deck = ['flameCyclone'];
    const before = { ...cards[deck[0]] };
    const state = { deck, gold: 0, hp: 50, maxHp: 54, relics: [], potions: [], wins: 0, combat: {} };
    const upgradedId = rewards.upgradeCard(state, 0);
    const after = cards[upgradedId];
    return {
      upgradedId, upgraded: after.upgraded, base: after.base,
      damageGain: after.damage - before.damage,
      drawGain: after.draw - before.draw,
      deckId: state.deck[0]
    };
  });
  expect(result).toMatchObject({
    upgraded: true, base: 'flameCyclone',
    damageGain: 2, drawGain: 1, deckId: 'flameCyclonePlus'
  });
});


test('counter stance feedback is shown after multi-hit and entangling enemy attacks', async ({ page }) => {
  await enterFirstBattle(page);
  for (const intent of ['flurry', 'entangle']) {
    await page.evaluate(intent => {
      const debug = window.EmberQuestDebug;
      debug.enemy.hp = 999;
      debug.enemy.maxHp = 999;
      debug.enemy.block = 0;
      debug.enemy.intentType = intent;
      debug.enemy.damage = 8;
      debug.enemy.baseDamage = 8;
      debug.state.combat.block = 0;
      debug.state.combat.counter = 7;
      debug.renderBattle();
    }, intent);
    await page.locator('#endTurn').click();
    await expect(page.locator('#battleLog')).toContainText('反击造成 7 点伤害。');
    if (intent === 'flurry') {
      await expect(page.locator('#battleLog')).toContainText('连续扑击两次');
    } else {
      await expect(page.locator('#battleLog')).toContainText('根须缠绕');
    }
    await expect(page.locator('#battle')).toHaveClass(/active/);
  }
});


test('new relics provide distinct combat bonuses and a one-time fatal save', async ({ page }) => {
  await enterFirstBattle(page);
  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    const state = debug.state;
    state.relics.push('hunterMark', 'emberPrism', 'ironOath', 'soulLantern');
    state.deck = ['strike', 'emberBrand', 'guard'];
    state.combat.hand = ['strike', 'emberBrand', 'guard'];
    state.combat.draw = [];
    state.combat.discard = [];
    state.combat.energy = 3;
    state.combat.maxEnergy = 3;
    debug.enemy.hp = 999;
    debug.enemy.maxHp = 999;
    debug.enemy.block = 0;
    debug.renderBattle();
  });

  await page.locator('#hand .card').filter({ hasText: '灼热斩击' }).click();
  await expect(page.locator('#enemyHp')).toHaveText('生命 985/999');
  await page.locator('#hand .card').filter({ hasText: '余烬烙印' }).click();
  await expect(page.locator('#enemyTitle')).toContainText('灼烧 8');
  await page.locator('#hand .card').filter({ hasText: '余烬护盾' }).click();
  await expect(page.locator('#playerBlock')).toHaveText('格挡 15');
  await expect.poll(() => page.evaluate(() => window.EmberQuestDebug.cardActionBusy)).toBe(false);

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.state.hp = 10;
    debug.state.combat.block = 0;
    debug.enemy.intentType = 'attack';
    debug.enemy.damage = 999;
    debug.enemy.baseDamage = 999;
    debug.renderBattle();
  });
  await page.locator('#endTurn').click();
  await expect(page.locator('#playerHp')).toContainText('生命 1/');
  await expect.poll(() => page.evaluate(() => window.EmberQuestDebug.state.combat.soulLanternUsed)).toBe(true);
});

test('golden talisman increases elite and boss rewards without affecting normal fights', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.rewards));
  const result = await page.evaluate(() => {
    const system = window.EmberQuestDebug.rewards.createRewardSystem({
      cards: window.EmberQuestDebug.data.CARD,
      relics: {},
      potions: {},
      random: () => 0
    });
    const createState = () => ({
      wins: 0, gold: 0, hp: 40, maxHp: 60,
      relics: ['goldenTalisman'], potions: [], deck: [], combat: {}
    });
    const elite = createState();
    const normal = createState();
    const eliteReward = system.applyVictoryRewards(elite, 'elite');
    const normalReward = system.applyVictoryRewards(normal, 'combat');
    return {
      eliteEarned: eliteReward.earned,
      normalEarned: normalReward.earned,
      eliteGold: elite.gold,
      normalGold: normal.gold
    };
  });
  expect(result.eliteEarned).toBe(45);
  expect(result.normalEarned).toBe(12);
  expect(result.eliteGold).toBe(45);
  expect(result.normalGold).toBe(12);
});

test('combatant status readouts expose active buffs and debuffs', async ({ page }) => {
  await enterFirstBattle(page);
  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.state.combat.strength = 2;
    debug.state.combat.weakenedTurns = 1;
    debug.state.combat.counter = 8;
    debug.state.combat.energyPenalty = 1;
    debug.enemy.nextAttackBonus = 13;
    debug.enemy.bossRegenerated = 4;
    debug.renderBattle();
  });
  await expect(page.locator('#playerStatus')).toContainText('力量 +2');
  await expect(page.locator('#playerStatus')).toContainText('伤害 -25%');
  await expect(page.locator('#playerStatus')).toContainText('反击 8');
  await expect(page.locator('#playerStatus')).toContainText('能量压制 -1');
  await expect(page.locator('#enemyStatus')).toContainText('蓄力攻击 +13');
  await expect(page.locator('#enemyStatus')).toContainText('根脉恢复 4');
});
