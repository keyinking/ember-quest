'use strict';
const { test, expect } = require('@playwright/test');

async function createCharacter(page) {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
}

async function getActiveSaveKey(page) {
  return page.evaluate(() => {
    const id = localStorage.getItem('emberQuestActiveSaveSlot_v1');
    if (!id) throw new Error('No active character profile');
    return 'emberQuestRunSlot_v1_' + id;
  });
}

async function openActiveProfile(page) {
  await page.locator('#newRun').click();
  await page.locator('.profile-card').first().locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
}


test('save validation rejects unknown card, relic, potion, and combat-pile references', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { createSaveService } = await import('/src/core/save-service.js');
    const service = createSaveService({
      heroes: { knight: {} },
      cards: { strike: {} },
      relics: { emberHeart: {} },
      potions: { fire: {} }
    });
    const valid = {
      hero: 'knight',
      deck: ['strike'],
      relics: ['emberHeart'],
      potions: ['fire'],
      hp: 72,
      maxHp: 72,
      gold: 0,
      floor: 1,
      routeStep: 0,
      wins: 0
    };
    const combat = {
      draw: ['strike'],
      discard: [],
      hand: [],
      turn: 1,
      energy: 3,
      block: 0,
      enemy: { name: '训练傀儡', hp: 10, maxHp: 10, damage: 1, intentType: 'attack' }
    };
    const check = state => service.isValidGameState(state);
    const variants = {
      valid: { ...valid },
      unknownDeckCard: { ...valid, deck: ['missing-card'] },
      unknownRelic: { ...valid, relics: ['missing-relic'] },
      unknownPotion: { ...valid, potions: ['missing-potion'] },
      unknownCombatDraw: { ...valid, combat: { ...combat, draw: ['missing-card'] } },
      unknownCombatDiscard: { ...valid, combat: { ...combat, discard: ['missing-card'] } },
      unknownCombatHand: { ...valid, combat: { ...combat, hand: ['missing-card'] } },
      validPendingRewards: { ...valid, pendingRewards: { cardIds: ['strike'] } },
      unknownPendingRewardCard: { ...valid, pendingRewards: { cardIds: ['missing-card'] } },
      malformedPendingRewardCards: { ...valid, pendingRewards: { cardIds: 'missing-card' } }
    };
    return Object.fromEntries(Object.entries(variants).map(([key, state]) => [key, check(state)]));
  });

  expect(result).toEqual({
    valid: true,
    unknownDeckCard: false,
    unknownRelic: false,
    unknownPotion: false,
    unknownCombatDraw: false,
    unknownCombatDiscard: false,
    unknownCombatHand: false,
    validPendingRewards: true,
    unknownPendingRewardCard: false,
    malformedPendingRewardCards: false
  });
});

test('legacy profile migration recognizes developer custom cards loaded from local storage', async ({ page }) => {
  const customCardId = 'custom_legacy_archive_test';
  const legacyPayload = JSON.stringify({
    version: 2,
    game: {
      hero: 'knight',
      deck: [customCardId, 'strike'],
      hp: 72,
      maxHp: 72,
      gold: 0,
      floor: 1,
      routeStep: 0,
      wins: 0,
      relics: [],
      potions: []
    }
  });
  await page.addInitScript(({ customCardId, legacyPayload }) => {
    localStorage.setItem('emberQuestDevCustom_v1', JSON.stringify({
      [customCardId]: {
        name: '遗留自定义卡',
        cost: 1,
        type: '攻击',
        desc: '验证旧档自定义卡牌引用。',
        rarity: 'common',
        damage: 5,
        art: 'sword'
      }
    }));
    localStorage.setItem('emberQuestProfiles_v1', JSON.stringify({
      version: 1,
      profiles: [{ id: 'legacy-custom-card-profile' }]
    }));
    localStorage.setItem('emberQuestProfileSave_v1_legacy-custom-card-profile', legacyPayload);
  }, { customCardId, legacyPayload });

  await page.goto('/');
  const migrated = await page.evaluate(() => {
    const payload = JSON.parse(localStorage.getItem('emberQuestRunSlot_v1_slot-1') || 'null');
    return {
      payload,
      customCard: window.EmberQuestDebug?.data?.CARD?.custom_legacy_archive_test?.name,
      activeSlot: localStorage.getItem('emberQuestActiveSaveSlot_v1')
    };
  });

  expect(migrated.customCard).toBe('遗留自定义卡');
  expect(migrated.activeSlot).toBe('slot-1');
  expect(migrated.payload?.game?.deck).toEqual([customCardId, 'strike']);
  expect(migrated.payload?.version).toBe(2);
});

test('save validation refuses corrupt in-memory state without overwriting the last valid save', async ({ page }) => {
  await createCharacter(page);
  const key = await getActiveSaveKey(page);
  const before = await page.evaluate(key => localStorage.getItem(key), key);
  const saveResult = await page.evaluate(key => {
    const debug = window.EmberQuestDebug;
    debug.state.hp = -1;
    debug.save();
    return { hasSave: debug.hasSave(), stored: localStorage.getItem(key) };
  }, key);
  expect(saveResult.hasSave).toBe(true);
  expect(saveResult.stored).toBe(before);

  await page.evaluate(key => {
    const payload = JSON.parse(localStorage.getItem(key));
    payload.game.hp = -1;
    localStorage.setItem(key, JSON.stringify(payload));
  }, key);
  await page.reload();

  await expect(page.locator('#newRun')).toBeEnabled();
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.occupied .profile-continue').first().click();
  await expect(page.locator('#profiles')).toHaveClass(/active/);
  await expect(page.locator('#slotSummary')).toContainText('存档数据异常');
  await expect(page.locator('#selectSlot')).toBeDisabled();
  expect(await page.evaluate(() => window.EmberQuestDebug.hasSave())).toBe(false);
});


test('corrupt primary save recovers the previous valid snapshot without overwriting it', async ({ page }) => {
  await createCharacter(page);
  const key = await getActiveSaveKey(page);

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.state.gold = 17;
    if (!debug.save()) throw new Error('Could not create first checkpoint');
    debug.state.gold = 99;
    if (!debug.save()) throw new Error('Could not create second checkpoint');
  });

  const beforeCorruption = await page.evaluate(key => ({
    primary: localStorage.getItem(key),
    backup: localStorage.getItem(key + '.backup')
  }), key);
  expect(JSON.parse(beforeCorruption.backup).game.gold).toBe(17);
  expect(JSON.parse(beforeCorruption.primary).game.gold).toBe(99);

  await page.evaluate(key => {
    localStorage.setItem(key, '{broken-json');
    // Simulate corruption performed while the application is not running.
    // Otherwise the app's pagehide autosave would legitimately rewrite the
    // primary snapshot before the reload and invalidate this recovery scenario.
    window.addEventListener('pagehide', event => event.stopImmediatePropagation(), {
      capture: true,
      once: true
    });
  }, key);
  await page.reload();
  await openActiveProfile(page);

  const recovered = await page.evaluate(() => ({
    hasSave: window.EmberQuestDebug.hasSave(),
    gold: window.EmberQuestDebug.state.gold
  }));
  expect(recovered).toEqual({ hasSave: true, gold: 17 });

  const storedAfterRecovery = await page.evaluate(key => ({
    primary: localStorage.getItem(key),
    backup: localStorage.getItem(key + '.backup')
  }), key);
  expect(storedAfterRecovery.primary).toBe('{broken-json');
  expect(JSON.parse(storedAfterRecovery.backup).game.gold).toBe(17);

  const saveAfterRecovery = await page.evaluate(() => {
    window.EmberQuestDebug.state.gold = 42;
    return window.EmberQuestDebug.save();
  });
  expect(saveAfterRecovery).toBe(true);
  const afterNewSave = await page.evaluate(key => ({
    primary: JSON.parse(localStorage.getItem(key)).game.gold,
    backup: JSON.parse(localStorage.getItem(key + '.backup')).game.gold
  }), key);
  expect(afterNewSave).toEqual({ primary: 42, backup: 17 });
});

test('interrupted combat restores the enemy, active node and current turn after reload', async ({ page }) => {
  await createCharacter(page);
  const key = await getActiveSaveKey(page);
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  const before = await page.evaluate(key => ({
    enemyName: window.EmberQuestDebug.enemy.name,
    enemyHp: window.EmberQuestDebug.enemy.hp,
    turn: window.EmberQuestDebug.state.combat.turn,
    activeNodeId: JSON.parse(localStorage.getItem(key)).game.activeNodeId
  }), key);
  expect(before.activeNodeId).toBeTruthy();

  await page.reload();
  await openActiveProfile(page);
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect(page.locator('#enemyName')).toHaveText(before.enemyName);

  const after = await page.evaluate(() => ({
    enemyName: window.EmberQuestDebug.enemy.name,
    enemyHp: window.EmberQuestDebug.enemy.hp,
    turn: window.EmberQuestDebug.state.combat.turn
  }));
  expect(after).toEqual({ enemyName: before.enemyName, enemyHp: before.enemyHp, turn: before.turn });
});

test('legacy route version and structurally corrupt routes migrate without losing valid run progress', async ({ page }) => {
  await createCharacter(page);
  const key = await getActiveSaveKey(page);
  const result = await page.evaluate(key => {
    const payload = JSON.parse(localStorage.getItem(key));
    payload.game.routeVersion = 5;
    payload.game.routeStep = 20;
    payload.game.route = [];
    localStorage.setItem(key, JSON.stringify(payload));

    const loaded = window.EmberQuestDebug.load();
    const state = window.EmberQuestDebug.state;
    return {
      loaded, routeVersion: state.routeVersion, routeLength: state.route.length,
      routeStep: state.routeStep, floor: state.floor, combat: state.combat
    };
  }, key);

  expect(result).toEqual({
    loaded: true, routeVersion: 7, routeLength: 60, routeStep: 15, floor: 16, combat: null
  });
});

test('browser storage write failures do not prevent starting or navigating the game', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.addInitScript(() => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('emberQuestRunSlot_v1_')) {
        throw new DOMException('Storage disabled', 'QuotaExceededError');
      }
      return originalSetItem.call(this, key, value);
    };
  });

  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await expect(page.locator('#map')).toHaveClass(/active/);
  await expect(page.locator('#saveHint')).toContainText('存档失败');
  expect(pageErrors).toEqual([]);
});

test('combat save without a valid enemy snapshot is rejected instead of resuming a broken battle', async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await createCharacter(page);
  const key = await getActiveSaveKey(page);
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  expect(await page.evaluate(key => Boolean(JSON.parse(localStorage.getItem(key)).game.combat.enemy), key)).toBe(true);

  await page.reload();
  await page.evaluate(key => {
    const payload = JSON.parse(localStorage.getItem(key));
    payload.game.combat.enemy = null;
    localStorage.setItem(key, JSON.stringify(payload));
    // This test verifies rejection when neither snapshot is recoverable.
    localStorage.removeItem(key + '.backup');
  }, key);
  await page.reload();
  await expect(page.locator('#newRun')).toBeEnabled();
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.occupied .profile-continue').first().click();
  await expect(page.locator('#profiles')).toHaveClass(/active/);
  await expect(page.locator('#slotSummary')).toContainText('存档数据异常');
  await expect(page.locator('#selectSlot')).toBeDisabled();
  expect(await page.evaluate(() => window.EmberQuestDebug.hasSave())).toBe(false);
});

test('combat save with an unknown active route node is rejected before continuing', async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await createCharacter(page);
  const key = await getActiveSaveKey(page);
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  await page.reload();
  await page.evaluate(key => {
    const payload = JSON.parse(localStorage.getItem(key));
    payload.game.activeNodeId = 'missing-route-node';
    localStorage.setItem(key, JSON.stringify(payload));
    // Do not let the valid previous snapshot mask this deliberately invalid save.
    localStorage.removeItem(key + '.backup');
  }, key);
  await page.reload();

  await expect(page.locator('#newRun')).toBeEnabled();
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.occupied .profile-continue').first().click();
  await expect(page.locator('#profiles')).toHaveClass(/active/);
  await expect(page.locator('#slotSummary')).toContainText('存档数据异常');
  await expect(page.locator('#selectSlot')).toBeDisabled();
  expect(await page.evaluate(() => window.EmberQuestDebug.hasSave())).toBe(false);
});

test('profile slots reject deeply invalid saves and archive both raw snapshots before restart', async ({ page }) => {
  await createCharacter(page);
  await page.locator('#saveBtn').click();
  const key = await getActiveSaveKey(page);
  const corrupted = await page.evaluate(key => {
    const primary = JSON.parse(localStorage.getItem(key));
    const backup = JSON.parse(localStorage.getItem(key + '.backup') || localStorage.getItem(key));
    primary.game.hp = -7;
    backup.game.hp = -9;
    localStorage.setItem(key, JSON.stringify(primary));
    localStorage.setItem(key + '.backup', JSON.stringify(backup));
    return {
      primary: localStorage.getItem(key),
      backup: localStorage.getItem(key + '.backup')
    };
  }, key);

  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.occupied').first().click();
  await expect(page.locator('#slotSummary')).toContainText('存档数据异常');
  await expect(page.locator('#restartJourney')).toContainText('备份损坏存档');
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#restartJourney').click();

  const archived = await page.evaluate(key => {
    const primaryKey = Object.keys(localStorage).find(name =>
      name.startsWith(key + '.recovery-')
    );
    const backupKey = Object.keys(localStorage).find(name =>
      name.startsWith(key + '.backup.recovery-')
    );
    return {
      primary: primaryKey ? localStorage.getItem(primaryKey) : null,
      backup: backupKey ? localStorage.getItem(backupKey) : null,
      activePrimary: localStorage.getItem(key),
      activeBackup: localStorage.getItem(key + '.backup')
    };
  }, key);

  expect(archived.primary).toBe(corrupted.primary);
  expect(archived.backup).toBe(corrupted.backup);
  expect(archived.activePrimary).toBeNull();
  expect(archived.activeBackup).toBeNull();
  await expect(page.locator('#characters')).toHaveClass(/active/);
});

test('slot progress uses the validated backup snapshot when the primary is corrupt', async ({ page }) => {
  await createCharacter(page);
  await page.locator('#saveBtn').click();
  const key = await getActiveSaveKey(page);
  await page.evaluate(key => {
    const primary = JSON.parse(localStorage.getItem(key));
    const backup = JSON.parse(localStorage.getItem(key + '.backup') || localStorage.getItem(key));
    backup.game.floor = 9;
    backup.game.routeStep = 8;
    localStorage.setItem(key + '.backup', JSON.stringify(backup));
    primary.game.hp = -1;
    localStorage.setItem(key, JSON.stringify(primary));
  }, key);

  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.occupied').first().click();
  await expect(page.locator('#slotSummary')).toContainText('第 9 层');
});

test('continuing a run resumes a persisted pending final victory', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { createProfileController } = await import('/src/controllers/profile-controller.js');
    const restoredState = { hero: 'knight', pendingFinalVictory: true, runId: 'pending-final-run' };
    let state = null;
    let finishCalls = 0;
    let shownScreen = '';
    const controller = createProfileController({
      profileService: {
        setActive: () => true,
        get: id => ({ id, hero: 'knight' })
      },
      heroes: { knight: {} },
      window: { alert: () => {}, confirm: () => true },
      getHighlightedSlotId: () => 'slot-1',
      setHighlightedSlotId: () => {},
      getSelectedSlotId: () => '',
      setSelectedSlotId: () => {},
      getSelectedHero: () => 'knight',
      setSelectedHero: () => {},
      getActiveProfile: () => null,
      setActiveProfile: () => {},
      getState: () => state,
      setState: value => { state = value; },
      setEnemy: () => {},
      setActiveNode: () => {},
      saveService: {
        load: () => { state = restoredState; return true; }
      },
      getRouteController: () => ({ finishRouteNode: () => { finishCalls += 1; } }),
      getCombatController: () => ({ resetLog: () => {} }),
      getNodeUI: () => ({}),
      showScreen: id => { shownScreen = id; },
      renderProfiles: () => {},
      refreshTitleMenu: () => {}
    });
    controller.continueProfile('slot-1');
    return {
      finishCalls,
      shownScreen,
      pendingFinalVictory: state.pendingFinalVictory,
      runId: state.runId
    };
  });

  expect(result).toEqual({
    finishCalls: 1,
    shownScreen: '',
    pendingFinalVictory: true,
    runId: 'pending-final-run'
  });
});

test('save service reads only from its injected storage adapter', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const key = 'engineering-baseline-storage-probe';
    localStorage.setItem(key, JSON.stringify({
      version: 2,
      game: {
        hero: 'knight',
        deck: [],
        hp: 10,
        maxHp: 10,
        gold: 0,
        floor: 1,
        routeStep: 0,
        wins: 0
      }
    }));
    const { createSaveService } = await import('/src/core/save-service.js');
    const reads = [];
    const isolatedStorage = {
      getItem(name) {
        reads.push(name);
        return null;
      }
    };
    const service = createSaveService({
      saveKey: key,
      heroes: { knight: {} },
      storage: isolatedStorage
    });
    return {
      hasSave: service.hasSave(),
      reads,
      globalSnapshotExists: localStorage.getItem(key) !== null
    };
  });

  expect(result.globalSnapshotExists).toBe(true);
  expect(result.hasSave).toBe(false);
  expect(result.reads).toEqual(['engineering-baseline-storage-probe', 'engineering-baseline-storage-probe.backup']);
});

test('developer mode manages only built-in cards and does not create custom cards', async ({ page }) => {
  const legacyCardId = 'custom_referenced_save_guard';
  await page.addInitScript(legacyCardId => {
    localStorage.setItem('emberQuestDevCustom_v1', JSON.stringify({
      [legacyCardId]: {
        name: '历史自定义卡', cost: 1, type: '攻击',
        desc: '仅用于兼容旧存档。', rarity: 'common', damage: 5, art: 'sword'
      }
    }));
  }, legacyCardId);

  await page.goto('/');
  await page.locator('#openDeveloper').click();
  await expect(page.locator('#devNewCard')).toHaveCount(0);
  await expect(page.locator('#devCardId')).toHaveCount(0);
  await expect(page.locator('#devCardList [data-card-id="' + legacyCardId + '"]')).toHaveCount(0);
  await expect(page.locator('#devCardList [data-card-id="strike"]')).toHaveCount(1);

  await page.locator('#devSaveCard').click();
  await expect(page.locator('#devStatus')).toContainText('自定义卡牌已停用');

  const legacyDefinition = await page.evaluate(legacyCardId =>
    JSON.parse(localStorage.getItem('emberQuestDevCustom_v1') || '{}')[legacyCardId],
    legacyCardId
  );
  expect(legacyDefinition.name).toBe('历史自定义卡');

  const rewardCards = await page.evaluate(() => {
    const rewards = window.EmberQuestDebug.rewards.createRewardSystem({
      cards: {
        strike: { rarity: 'common', hero: 'knight' },
        legacy_custom: { rarity: 'common', hero: 'knight' }
      },
      availableCardIds: ['strike'],
      relics: {}, potions: {}, random: () => 0
    });
    return rewards.rollRewardCards('normal', 'knight');
  });
  expect(rewardCards).toEqual(['strike']);
});
