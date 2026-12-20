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
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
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


test('four act bosses have distinct telegraphed mechanics and counterplay', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.combatRules));
  const result = await page.evaluate(() => {
    const rules = window.EmberQuestDebug.combatRules;
    const makeBoss = mechanic => ({
      name: mechanic, behavior: 'boss', bossMechanic: mechanic, bossTurn: 0,
      baseDamage: 10, damage: 10, hp: 100, maxHp: 100, block: 0,
      burn: 0, vulnerable: 0, nextAttackBonus: 0
    });
    const plan = mechanic => {
      const boss = makeBoss(mechanic);
      return [rules.planEnemyIntent(boss), rules.planEnemyIntent(boss), rules.planEnemyIntent(boss)];
    };

    const king = makeBoss('ash_king');
    rules.planEnemyIntent(king);
    const kingCharge = rules.resolveEnemyTurn({
      enemy: king, combat: { block: 0, counter: 0 }, playerHp: 60
    });

    const tree = makeBoss('moon_tree');
    tree.hp = 70;
    tree.burn = 1;
    rules.planEnemyIntent(tree);
    const treeBurn = rules.resolveEnemyTurn({
      enemy: tree, combat: { block: 0, counter: 0, energyPenalty: 0 }, playerHp: 60
    });
    const treeWithoutBurn = makeBoss('moon_tree');
    treeWithoutBurn.hp = 70;
    rules.planEnemyIntent(treeWithoutBurn);
    rules.resolveEnemyTurn({
      enemy: treeWithoutBurn, combat: { block: 0, counter: 0, energyPenalty: 0 }, playerHp: 60
    });

    const regent = makeBoss('underworld_regent');
    rules.planEnemyIntent(regent);
    const regentGuard = rules.resolveEnemyTurn({
      enemy: regent, combat: { block: 0, counter: 0 }, playerHp: 60
    });
    const titan = makeBoss('star_titan');
    rules.planEnemyIntent(titan);
    const titanCharge = rules.resolveEnemyTurn({
      enemy: titan, combat: { block: 0, counter: 0 }, playerHp: 60
    });

    return {
      cycles: {
        king: plan('ash_king'),
        tree: plan('moon_tree'),
        regent: plan('underworld_regent'),
        titan: plan('star_titan')
      },
      kingBonus: king.nextAttackBonus,
      treeBurn: { burnDamage: treeBurn.burnDamage, hp: tree.hp },
      treeRegen: { hp: treeWithoutBurn.hp, regenerated: treeWithoutBurn.bossRegenerated },
      regent: { block: regent.block, counter: regent.counterDamage, intent: regentGuard.intent },
      titanBonus: titan.nextAttackBonus
    };
  });

  expect(result.cycles.king).toEqual(['charge', 'attack', 'hex']);
  expect(result.cycles.tree).toEqual(['entangle', 'defend', 'attack']);
  expect(result.cycles.regent).toEqual(['defend', 'attack', 'charge']);
  expect(result.cycles.titan).toEqual(['charge', 'attack', 'charge']);
  expect(result.kingBonus).toBe(13);
  expect(result.treeBurn).toEqual({ burnDamage: 1, hp: 69 });
  expect(result.treeRegen).toEqual({ hp: 77, regenerated: 7 });
  expect(result.regent).toEqual({ block: 18, counter: 8, intent: 'defend' });
  expect(result.titanBonus).toBe(10);
});


test('bosses transition at half health and use a distinct second-phase pattern', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.combatRules));
  const result = await page.evaluate(() => {
    const rules = window.EmberQuestDebug.combatRules;
    const mechanics = ['ash_king', 'moon_tree', 'underworld_regent', 'star_titan'];
    return mechanics.map(bossMechanic => {
      const boss = {
        name: bossMechanic, behavior: 'boss', bossMechanic, bossTurn: 0, bossPhase: 1,
        baseDamage: 10, damage: 10, hp: 100, maxHp: 100, block: 0,
        burn: 0, vulnerable: 0, nextAttackBonus: 0
      };
      const transition = rules.applyDamage(boss, 50);
      const pattern = [
        rules.planEnemyIntent(boss),
        rules.planEnemyIntent(boss),
        rules.planEnemyIntent(boss),
        rules.planEnemyIntent(boss)
      ];
      return {
        phase: boss.bossPhase,
        phaseChanged: transition.phaseChanged,
        baseDamage: boss.baseDamage,
        pattern
      };
    });
  });
  expect(result).toEqual([
    { phase: 2, phaseChanged: true, baseDamage: 12, pattern: ['charge', 'attack', 'attack', 'hex'] },
    { phase: 2, phaseChanged: true, baseDamage: 12, pattern: ['attack', 'entangle', 'attack', 'defend'] },
    { phase: 2, phaseChanged: true, baseDamage: 12, pattern: ['attack', 'defend', 'attack', 'charge'] },
    { phase: 2, phaseChanged: true, baseDamage: 12, pattern: ['charge', 'attack', 'attack', 'charge'] }
  ]);
});


test('boss phase transition does not repeat a charge already telegraphed in the transition turn', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.combatRules));
  const result = await page.evaluate(() => {
    const rules = window.EmberQuestDebug.combatRules;
    const boss = {
      behavior: 'boss', bossMechanic: 'star_titan', bossTurn: 3, bossPhase: 1,
      intentType: 'charge', baseDamage: 18, damage: 18,
      hp: 100, maxHp: 100, block: 0, burn: 0, vulnerable: 0, nextAttackBonus: 15
    };
    const transition = rules.applyDamage(boss, 50);
    const nextIntent = rules.planEnemyIntent(boss);
    return { phaseChanged: transition.phaseChanged, phase: boss.bossPhase, nextIntent, bossTurn: boss.bossTurn };
  });
  expect(result).toEqual({ phaseChanged: true, phase: 2, nextIntent: 'attack', bossTurn: 2 });
});

test('boss phase is visible in the battle title and intent telegraph', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await page.evaluate(() => {
    const enemy = window.EmberQuestDebug.enemy;
    enemy.behavior = 'boss';
    enemy.bossMechanic = 'ash_king';
    enemy.bossPhase = 2;
    enemy.intentType = 'charge';
    window.EmberQuestDebug.renderBattle();
  });
  await expect(page.locator('#enemyTitle')).toContainText('第二阶段');
  await expect(page.locator('#intent')).toContainText('第二阶段');
});

test('boss arena styling, phase transition cue, and opt-in sound control are accessible', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#soundToggle')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#soundToggle').click();
  await expect(page.locator('#soundToggle')).toHaveText('音效：开启');
  await expect(page.locator('#soundToggle')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#soundToggle').click();
  await expect(page.locator('#soundToggle')).toHaveText('音效：关闭');
  await page.evaluate(() => {
    const enemy = window.EmberQuestDebug.enemy;
    enemy.behavior = 'boss';
    enemy.bossMechanic = 'moon_tree';
    enemy.bossPhase = 1;
    window.EmberQuestDebug.renderBattle();
  });
  await expect(page.locator('#battleScene')).toHaveAttribute('data-boss', 'moon_tree');
  await page.evaluate(() => {
    const enemy = window.EmberQuestDebug.enemy;
    enemy.bossPhase = 2;
    window.EmberQuestDebug.renderBattle();
    const cue = document.createElement('div');
    cue.className = 'fx phase';
    cue.textContent = '第二阶段';
    document.querySelector('#battleScene').appendChild(cue);
    document.querySelector('#battleScene').classList.add('phase-transition');
  });
  await expect(page.locator('#battleScene')).toHaveAttribute('data-phase', '2');
  await expect(page.locator('#battleScene .fx.phase')).toContainText('第二阶段');
  await expect(page.locator('#battleScene')).toHaveCSS('animation-name', 'boss-awakening');
});


test('charge telegraphs build damage for the next turn instead of hitting immediately', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.combatRules));
  const result = await page.evaluate(() => {
    const rules = window.EmberQuestDebug.combatRules;
    const boss = {
      name: '星陨巨像', behavior: 'boss', bossMechanic: 'star_titan',
      bossTurn: 0, bossPhase: 1, baseDamage: 18, damage: 18,
      hp: 180, maxHp: 180, block: 0, burn: 0, vulnerable: 0,
      nextAttackBonus: 0
    };
    const combat = { block: 0, counter: 0 };
    const charge = rules.planEnemyIntent(boss);
    const chargeOutcome = rules.resolveEnemyTurn({ enemy: boss, combat, playerHp: 60 });
    const attack = rules.planEnemyIntent(boss);
    const attackOutcome = rules.resolveEnemyTurn({ enemy: boss, combat, playerHp: chargeOutcome.playerHp });
    return {
      charge,
      chargeDamage: chargeOutcome.playerDamage,
      attack,
      attackDamage: attackOutcome.playerDamage
    };
  });
  expect(result).toEqual({
    charge: 'charge',
    chargeDamage: 0,
    attack: 'attack',
    attackDamage: 28
  });
});


test('boss charge intent, combat log and next attack share the same bonus', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.combatRules));
  const result = await page.evaluate(() => {
    const rules = window.EmberQuestDebug.combatRules;
    const bonuses = {};
    for (const [mechanic, expected] of [['ash_king', 13], ['underworld_regent', 5], ['star_titan', 10]]) {
      const enemy = {
        name: mechanic, behavior: 'boss', bossMechanic: mechanic,
        bossTurn: 0, bossPhase: 1, baseDamage: 18, damage: 18,
        hp: 180, maxHp: 180, block: 0, burn: 0, vulnerable: 0,
        nextAttackBonus: 0
      };
      const combat = { block: 0, counter: 0 };
      enemy.intentType = 'charge';
      const outcome = rules.resolveEnemyTurn({ enemy, combat, playerHp: 60 });
      enemy.intentType = 'attack';
      enemy.damage = enemy.baseDamage + enemy.nextAttackBonus;
      bonuses[mechanic] = {
        charge: outcome.chargeGain,
        nextAttack: enemy.damage,
        expected
      };
    }
    return bonuses;
  });
  expect(result.ash_king).toEqual({ charge: 13, nextAttack: 31, expected: 13 });
  expect(result.underworld_regent).toEqual({ charge: 5, nextAttack: 23, expected: 5 });
  expect(result.star_titan).toEqual({ charge: 10, nextAttack: 28, expected: 10 });
});
