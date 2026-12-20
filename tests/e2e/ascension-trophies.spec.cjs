'use strict';
const { test, expect } = require('@playwright/test');

test('trophy room displays seven collectible trophies for each hero', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await page.locator('#openTrophyRoom').click();
  await expect(page.locator('#trophies')).toHaveClass(/active/);
  await expect(page.locator('.trophy-hero')).toHaveCount(2);
  await expect(page.locator('.trophy-hero').nth(0).locator('.trophy-card')).toHaveCount(7);
  await expect(page.locator('.trophy-hero').nth(1).locator('.trophy-card')).toHaveCount(7);
  await expect(page.locator('.trophy-card.locked')).toHaveCount(14);
  await expect(page.locator('#trophyGallery')).toContainText('灰烬骑士');
  await expect(page.locator('#trophyGallery')).toContainText('焰语巫女');
  expect(pageErrors).toEqual([]);
});

test('ascension rules apply distinct hero penalties and award seven trophies before endless records', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { createAscensionSystem, TROPHY_TIERS } = await import('/src/systems/ascension-system.js');
    const values = new Map();
    const storage = {
      getItem: key => values.get(key) || null,
      setItem: (key, value) => values.set(key, value)
    };
    const system = createAscensionSystem({ heroes: { knight: {}, witch: {} }, storage });
    const initial = system.getProgress('knight');
    const knightPenalty = system.getRunModifiers('knight', 72, 1);
    const knightFinalPenalty = system.getRunModifiers('knight', 72, 6);
    const witchPenalty = system.getRunModifiers('witch', 54, 1);
    const witchFinalPenalty = system.getRunModifiers('witch', 54, 6);
    const awards = [];
    for (let index = 0; index < 8; index += 1) {
      awards.push(system.recordVictory('knight', 'knight-run-' + index));
    }
    const witchValues = new Map();
    const witchStorage = { getItem: key => witchValues.get(key) || null, setItem: (key, value) => witchValues.set(key, value) };
    const witchSystem = createAscensionSystem({ heroes: { witch: {} }, storage: witchStorage });
    let witchFinalAward;
    for (let index = 0; index < 7; index += 1) witchFinalAward = witchSystem.recordVictory('witch');
    return {
      initial: initial.completedRuns,
      knightPenalty,
      knightFinalPenalty,
      witchPenalty,
      witchFinalPenalty,
      trophyCount: TROPHY_TIERS.length,
      seventhAward: awards[6].trophy?.id,
      seventhAwardName: awards[6].trophy?.name,
      witchFinalAward: witchFinalAward.trophy, 
      eighthAward: awards[7].trophy,
      progress: system.getProgress('knight'),
      multiplierAtFirstEndless: system.getEnemyMultiplier(7),
      multiplierAtSecondEndless: system.getEnemyMultiplier(8)
    };
  });

  expect(result.initial).toBe(0);
  expect(result.knightPenalty).toEqual({ maxHp: 62, startingHandSize: 5 });
  expect(result.knightFinalPenalty).toEqual({ maxHp: 12, startingHandSize: 5 });
  expect(result.witchPenalty).toEqual({ maxHp: 54, startingHandSize: 4 });
  expect(result.witchFinalPenalty).toEqual({ maxHp: 54, startingHandSize: 3 });
  expect(result.trophyCount).toBe(7);
  expect(result.seventhAward).toBe('knight-rainbow');
  expect(result.seventhAwardName).toBe('誓约圣杯');
  expect(result.witchFinalAward).toMatchObject({ id: 'witch-rainbow', name: '星月秘仪杯', variant: 'witch' });
  expect(result.eighthAward).toBeNull();
  expect(result.progress).toMatchObject({
    completedRuns: 8,
    unlockedTrophies: 7,
    infiniteLevel: 1,
    bestInfiniteLevel: 1
  });
  expect(result.multiplierAtFirstEndless).toBeCloseTo(1.05);
  expect(result.multiplierAtSecondEndless).toBeCloseTo(1.1);
});

test('repeated enemy charge cannot stack beyond ten bonus damage', async ({ page }) => {
  await page.goto('/');
  const bonus = await page.evaluate(() => {
    const enemy = {
      hp: 100,
      block: 0,
      vulnerable: 0,
      burn: 0,
      intentType: 'charge',
      damage: 20,
      nextAttackBonus: 0
    };
    const combat = { block: 0, counter: 0 };
    for (let index = 0; index < 5; index += 1) {
      window.EmberQuestDebug.combatRules.resolveEnemyTurn({ enemy, combat, playerHp: 50 });
    }
    return enemy.nextAttackBonus;
  });
  expect(bonus).toBe(10);
});

test('hero selection explains the next run penalty before starting an expedition', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await expect(page.locator('#characterChoices .ascension-preview')).toHaveCount(2);
  await expect(page.locator('#characterChoices')).toContainText('血誓试炼');
  await expect(page.locator('#characterChoices')).toContainText('秘仪试炼');
  await expect(page.locator('#characterChoices')).toContainText('每次进阶降低 10 点最大生命');
  await expect(page.locator('#characterChoices')).toContainText('每次进阶少抽 1 张初始手牌');
});

test('trophy victory recording is idempotent for the same completed run', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { createAscensionSystem } = await import('/src/systems/ascension-system.js');
    const values = new Map();
    const storage = {
      getItem: key => values.get(key) || null,
      setItem: (key, value) => values.set(key, value)
    };
    const system = createAscensionSystem({ heroes: { knight: {}, witch: {} }, storage });
    const first = system.recordVictory('knight', 'stable-run-001');
    const duplicate = system.recordVictory('knight', 'stable-run-001');
    const secondRun = system.recordVictory('knight', 'stable-run-002');
    return {
      firstSaved: first.saved,
      firstAlreadyRecorded: first.alreadyRecorded,
      duplicateSaved: duplicate.saved,
      duplicateAlreadyRecorded: duplicate.alreadyRecorded,
      secondRunAlreadyRecorded: secondRun.alreadyRecorded,
      progress: system.getProgress('knight')
    };
  });

  expect(result).toEqual({
    firstSaved: true,
    firstAlreadyRecorded: false,
    duplicateSaved: true,
    duplicateAlreadyRecorded: true,
    secondRunAlreadyRecorded: false,
    progress: {
      completedRuns: 2,
      bestInfiniteLevel: 0,
      unlockedTrophies: 2,
      nextChallengeLevel: 3,
      infiniteLevel: 0
    }
  });
});

test('failed trophy storage write can be retried without double-counting', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { createAscensionSystem } = await import('/src/systems/ascension-system.js');
    const values = new Map();
    let failWrites = true;
    const storage = {
      getItem: key => values.get(key) || null,
      setItem: (key, value) => {
        if (failWrites) throw new DOMException('Storage disabled', 'QuotaExceededError');
        values.set(key, value);
      }
    };
    const system = createAscensionSystem({ heroes: { knight: {} }, storage });
    const failed = system.recordVictory('knight', 'retryable-run-001');
    failWrites = false;
    const retry = system.recordVictory('knight', 'retryable-run-001');
    const duplicate = system.recordVictory('knight', 'retryable-run-001');
    return {
      failed: failed.saved,
      retry: retry.saved,
      duplicate: duplicate.alreadyRecorded,
      progress: system.getProgress('knight')
    };
  });

  expect(result).toEqual({
    failed: false,
    retry: true,
    duplicate: true,
    progress: {
      completedRuns: 1,
      bestInfiniteLevel: 0,
      unlockedTrophies: 1,
      nextChallengeLevel: 2,
      infiniteLevel: 0
    }
  });
});

test('final victory retry keeps trophy count stable when the run-completion save fails', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { createAscensionSystem } = await import('/src/systems/ascension-system.js');
    const { createRouteController } = await import('/src/controllers/route-controller.js');
    const values = new Map();
    const storage = {
      getItem: key => values.get(key) || null,
      setItem: (key, value) => values.set(key, value)
    };
    const ascension = createAscensionSystem({ heroes: { knight: {} }, storage });
    const state = {
      hero: 'knight',
      runId: 'final-boss-run-001',
      wins: 24,
      hp: 31,
      maxHp: 72,
      victoryRecorded: false
    };
    let saveCount = 0;
    let durable = null;
    let screen = '';
    const notices = [];
    let completeNodeCalls = 0;
    const controller = createRouteController({
      getState: () => state,
      getActiveNode: () => ({ id: 'act-four-boss', type: 'boss' }),
      setActiveNode: () => {},
      routeRules: {
        completeNode: () => {
          completeNodeCalls += 1;
          return { boss: true, actIndex: 3 };
        }
      },
      rewardSystem: {},
      ascensionSystem: ascension,
      getNodeUI: () => ({}),
      getCombatController: () => ({}),
      getUI: () => ({ renderVictoryTrophy: () => {} }),
      getById: id => id === 'dead'
        ? { querySelector: () => ({ textContent: '' }) }
        : { textContent: '' },
      save: () => {
        saveCount += 1;
        if (saveCount === 2) return false;
        durable = {
          pendingFinalVictory: state.pendingFinalVictory,
          runId: state.runId,
          victoryRecorded: state.victoryRecorded
        };
        return true;
      },
      showScreen: id => { screen = id; },
      notify: message => notices.push(message)
    });

    controller.finishRouteNode();
    const afterFirstAttempt = {
      completedRuns: ascension.getProgress('knight').completedRuns,
      victoryRecorded: state.victoryRecorded,
      pendingFinalVictory: state.pendingFinalVictory,
      screen,
      saveCount
    };

    // Restore the last durable pending marker as if the page had reloaded.
    Object.assign(state, durable, { victoryRecorded: false });
    screen = '';
    controller.finishRouteNode();
    return {
      afterFirstAttempt,
      afterRetry: {
        completedRuns: ascension.getProgress('knight').completedRuns,
        victoryRecorded: state.victoryRecorded,
        pendingFinalVictory: state.pendingFinalVictory,
        screen,
        saveCount
      },
      completeNodeCalls,
      notices
    };
  });

  expect(result.afterFirstAttempt).toEqual({
    completedRuns: 1,
    victoryRecorded: true,
    pendingFinalVictory: false,
    screen: 'dead',
    saveCount: 2
  });
  expect(result.afterRetry).toEqual({
    completedRuns: 1,
    victoryRecorded: true,
    pendingFinalVictory: false,
    screen: 'dead',
    saveCount: 4
  });
  expect(result.completeNodeCalls).toBe(1);
  expect(result.notices).toHaveLength(1);
  expect(result.notices[0]).toContain('远征完成状态未能保存');
});

test('final victory stays pending and can retry when trophy persistence fails', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { createAscensionSystem } = await import('/src/systems/ascension-system.js');
    const { createRouteController } = await import('/src/controllers/route-controller.js');
    const values = new Map();
    let failWrites = true;
    const storage = {
      getItem: key => values.get(key) || null,
      setItem: (key, value) => {
        if (failWrites) throw new DOMException('Storage disabled', 'QuotaExceededError');
        values.set(key, value);
      }
    };
    const ascension = createAscensionSystem({ heroes: { knight: {} }, storage });
    const state = { hero: 'knight', runId: 'failed-trophy-run', victoryRecorded: false };
    let screen = '';
    let saveCount = 0;
    const notices = [];
    const controller = createRouteController({
      getState: () => state,
      getActiveNode: () => ({ id: 'act-four-boss', type: 'boss' }),
      setActiveNode: () => {},
      routeRules: { completeNode: () => ({ boss: true, actIndex: 3 }) },
      rewardSystem: {},
      ascensionSystem,
      getNodeUI: () => ({}),
      getCombatController: () => ({}),
      getUI: () => ({ renderVictoryTrophy: () => {} }),
      getById: id => id === 'dead'
        ? { querySelector: () => ({ textContent: '' }) }
        : { textContent: '' },
      save: () => { saveCount += 1; return true; },
      showScreen: id => { screen = id; },
      notify: message => notices.push(message)
    });
    controller.finishRouteNode();
    const failedAttempt = {
      completedRuns: ascension.getProgress('knight').completedRuns,
      victoryRecorded: state.victoryRecorded,
      pendingFinalVictory: state.pendingFinalVictory,
      screen,
      saveCount
    };
    failWrites = false;
    controller.finishRouteNode();
    return {
      failedAttempt,
      retry: {
        completedRuns: ascension.getProgress('knight').completedRuns,
        victoryRecorded: state.victoryRecorded,
        pendingFinalVictory: state.pendingFinalVictory,
        screen,
        saveCount
      },
      notices
    };
  });

  expect(result.failedAttempt).toEqual({
    completedRuns: 0,
    victoryRecorded: false,
    pendingFinalVictory: true,
    screen: '',
    saveCount: 1
  });
  expect(result.retry).toEqual({
    completedRuns: 1,
    victoryRecorded: true,
    pendingFinalVictory: false,
    screen: 'dead',
    saveCount: 3
  });
  expect(result.notices[0]).toContain('奖杯记录未能保存');
});

    const state = { hero: 'knight', runId: 'failed-trophy-run', victoryRecorded: false };
    let screen = '';
    const notices = [];
    const controller = createRouteController({
      getState: () => state,
      getActiveNode: () => ({ id: 'act-four-boss', type: 'boss' }),
      setActiveNode: () => {},
      routeRules: { completeNode: () => ({ boss: true, actIndex: 3 }) },
      rewardSystem: {},
      ascensionSystem: ascension,
      getNodeUI: () => ({}),
      getCombatController: () => ({}),
      getUI: () => ({ renderVictoryTrophy: () => {} }),
      getById: id => id === 'dead'
        ? { querySelector: () => ({ textContent: '' }) }
        : { textContent: '' },
      save: () => true,
      showScreen: id => { screen = id; },
      notify: message => notices.push(message)
    });
    controller.finishRouteNode();
    return {
      completedRuns: ascension.getProgress('knight').completedRuns,
      victoryRecorded: state.victoryRecorded,
      screen,
      notices
    };
  });

  expect(result.completedRuns).toBe(0);
  expect(result.victoryRecorded).toBe(false);
  expect(result.screen).toBe('');
  expect(result.notices[0]).toContain('奖杯记录未能保存');
});
