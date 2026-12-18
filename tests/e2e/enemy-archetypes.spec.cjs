'use strict';
const { test, expect } = require('@playwright/test');

test('enemy archetypes plan distinct readable intents and resolve their mechanics', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.combatRules));
  const result = await page.evaluate(() => {
    const rules = window.EmberQuestDebug.combatRules;
    const makeEnemy = (behavior, kind) => ({
      behavior, kind, baseDamage: 8, damage: 8, hp: 50, block: 0,
      burn: 0, vulnerable: 0, nextAttackBonus: 0
    });
    const root = makeEnemy('root', 'tree');
    const pack = makeEnemy('pack', 'wolf');
    const sentinel = makeEnemy('sentinel', 'knight');
    const hexer = makeEnemy('hexer', 'warlock');
    const planned = [
      rules.planEnemyIntent(root, () => 0.1),
      rules.planEnemyIntent(pack, () => 0.1),
      rules.planEnemyIntent(sentinel, () => 0.1),
      rules.planEnemyIntent(hexer, () => 0.1)
    ];

    const rootCombat = { block: 2, counter: 0, energyPenalty: 0, weakenedTurns: 0 };
    root.intentType = 'entangle';
    root.damage = 5;
    const rootTurn = rules.resolveEnemyTurn({ enemy: root, combat: rootCombat, playerHp: 70 });

    const packCombat = { block: 6, counter: 0 };
    pack.intentType = 'flurry';
    pack.damage = 16;
    const packTurn = rules.resolveEnemyTurn({ enemy: pack, combat: packCombat, playerHp: 70 });

    const sentinelCombat = { block: 0, counter: 0 };
    sentinel.intentType = 'defend';
    const sentinelTurn = rules.resolveEnemyTurn({ enemy: sentinel, combat: sentinelCombat, playerHp: 70 });

    const hexCombat = { block: 0, counter: 0, weakenedTurns: 0 };
    hexer.intentType = 'hex';
    const hexTurn = rules.resolveEnemyTurn({ enemy: hexer, combat: hexCombat, playerHp: 70 });
    const weakenedDamage = rules.calculateCardDamage({
      card: { damage: 10, type: '攻击' }, hero: 'knight',
      combat: { strength: 0, weakenedTurns: hexCombat.weakenedTurns }
    }).damage;

    return {
      planned,
      root: { damage: rootTurn.playerDamage, penalty: rootCombat.energyPenalty, energySnare: rootTurn.energySnare },
      pack: { damage: packTurn.playerDamage, blocked: packTurn.blocked, attacks: packTurn.attacks },
      sentinel: { gain: sentinelTurn.defenseGain, block: sentinel.block },
      hex: { applied: hexTurn.hexApplied, weakenedTurns: hexCombat.weakenedTurns, weakenedDamage }
    };
  });

  expect(result.planned).toEqual(['entangle', 'flurry', 'defend', 'hex']);
  expect(result.root).toEqual({ damage: 3, penalty: 1, energySnare: true });
  expect(result.pack).toEqual({ damage: 10, blocked: 6, attacks: 2 });
  expect(result.sentinel).toEqual({ gain: 12, block: 12 });
  expect(result.hex).toEqual({ applied: true, weakenedTurns: 1, weakenedDamage: 7 });
});

test('battle UI explains enemy-specific intents instead of showing generic attack text', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  const intents = [
    ['root', 'tree', 'entangle', '意图：根须缠绕'],
    ['pack', 'wolf', 'flurry', '意图：连续扑击'],
    ['sentinel', 'knight', 'defend', '意图：防御（获得 12 点格挡）'],
    ['hexer', 'warlock', 'hex', '意图：衰弱诅咒']
  ];
  for (const [behavior, kind, intent, label] of intents) {
    await page.evaluate(({ behavior, kind, intent }) => {
      const enemy = window.EmberQuestDebug.enemy;
      enemy.behavior = behavior;
      enemy.kind = kind;
      enemy.intentType = intent;
      enemy.baseDamage = 8;
      enemy.damage = intent === 'flurry' ? 16 : intent === 'entangle' ? 6 : 0;
      window.EmberQuestDebug.renderBattle();
    }, { behavior, kind, intent });
    await expect(page.locator('#intent')).toContainText(label);
  }

  await page.evaluate(() => {
    const state = window.EmberQuestDebug.state;
    const enemy = window.EmberQuestDebug.enemy;
    enemy.behavior = 'sentinel';
    enemy.counterDamage = 5;
    enemy.hp = 100;
    enemy.maxHp = 100;
    state.hp = 50;
    state.combat.hand = ['strike'];
    state.combat.energy = 3;
    window.EmberQuestDebug.renderBattle();
  });
  await expect(page.locator('#enemyTitle')).toContainText('反击 5');
  await page.locator('#hand .card').first().click();
  await expect(page.locator('#playerHp')).toContainText('生命 45/');
});
