'use strict';
const { test, expect } = require('@playwright/test');

async function createCharacter(page, name = '测试角色') {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileName').fill(name);
  await page.locator('#createProfile').click();
  await page.locator('#confirmCharacter').click();
}

async function getActiveSaveKey(page) {
  return page.evaluate(() => {
    const id = localStorage.getItem('emberQuestActiveProfile_v1');
    if (!id) throw new Error('No active character profile');
    return 'emberQuestProfileSave_v1_' + id;
  });
}

async function openActiveProfile(page) {
  await page.locator('#continueRun').click();
  await page.locator('.profile-card').first().locator('.profile-continue').click();
}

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

  await expect(page.locator('#continueRun')).toBeEnabled();
  await openActiveProfile(page);
  await expect(page.locator('#profiles')).toHaveClass(/active/);
  expect(await page.evaluate(() => window.EmberQuestDebug.hasSave())).toBe(false);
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
      if (key.startsWith('emberQuestProfileSave_v1_')) {
        throw new DOMException('Storage disabled', 'QuotaExceededError');
      }
      return originalSetItem.call(this, key, value);
    };
  });

  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileName').fill('测试角色');
  await page.locator('#createProfile').click();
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
  }, key);
  await page.reload();
  await expect(page.locator('#continueRun')).toBeEnabled();
  await page.locator('#continueRun').click();
  await page.locator('.profile-continue').click();
  await expect(page.locator('#profiles')).toHaveClass(/active/);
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
  }, key);
  await page.reload();

  await expect(page.locator('#continueRun')).toBeEnabled();
  await page.locator('#continueRun').click();
  const profile = page.locator('.profile-card').first();
  await expect(profile).toContainText('存档异常，原数据已保留');
  await expect(profile.locator('.profile-continue')).toHaveText('检查存档');
  await profile.locator('.profile-continue').click();
  await expect(page.locator('#profiles')).toHaveClass(/active/);
  expect(await page.evaluate(() => window.EmberQuestDebug.hasSave())).toBe(false);
});


test('profile creation handles unavailable profile-index storage without an uncaught error', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.addInitScript(() => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'emberQuestProfiles_v1') {
        throw new DOMException('Storage disabled', 'QuotaExceededError');
      }
      return originalSetItem.call(this, key, value);
    };
  });

  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileName').fill('无法保存的角色');
  await page.locator('#createProfile').click();
  await page.locator('#confirmCharacter').click();

  expect(await page.evaluate(() => localStorage.getItem('emberQuestProfiles_v1'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('emberQuestActiveProfile_v1'))).toBeNull();
  expect(pageErrors).toEqual([]);
});

test('failed active-profile selection rolls back the newly written profile record', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.addInitScript(() => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'emberQuestActiveProfile_v1') {
        throw new DOMException('Storage disabled', 'QuotaExceededError');
      }
      return originalSetItem.call(this, key, value);
    };
  });

  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileName').fill('激活失败角色');
  await page.locator('#createProfile').click();
  await page.locator('#confirmCharacter').click();

  const profiles = await page.evaluate(() => JSON.parse(localStorage.getItem('emberQuestProfiles_v1') || '{"profiles":[]}').profiles);
  expect(profiles).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('corrupt profile save is clearly marked and is never treated as a fresh empty slot', async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await createCharacter(page, '损坏存档角色');
  const key = await getActiveSaveKey(page);
  await page.evaluate(key => {
    const payload = JSON.parse(localStorage.getItem(key));
    payload.game.hero = 'witch';
    localStorage.setItem(key, JSON.stringify(payload));
    // Prevent pagehide autosave from replacing the deliberately corrupted fixture.
    window.EmberQuestDebug.state = null;
  }, key);
  await page.reload();

  await page.locator('#continueRun').click();
  const profile = page.locator('.profile-card').first();
  await expect(profile).toContainText('存档异常，原数据已保留');
  await expect(profile.locator('.profile-continue')).toHaveText('检查存档');
  await profile.locator('.profile-continue').click();
  await expect(page.locator('#profiles')).toHaveClass(/active/);
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toContain('"hero":"witch"');
});
