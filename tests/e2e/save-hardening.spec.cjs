'use strict';
const { test, expect } = require('@playwright/test');

test('save validation refuses corrupt in-memory state without overwriting the last valid save', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#confirmCharacter').click();

  const before = await page.evaluate(() => localStorage.getItem('emberQuestSave_v2'));
  const saveResult = await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.state.hp = -1;
    debug.save();
    return {
      hasSave: debug.hasSave(),
      stored: localStorage.getItem('emberQuestSave_v2')
    };
  });
  expect(saveResult.hasSave).toBe(true);
  expect(saveResult.stored).toBe(before);

  await page.evaluate(() => {
    const payload = JSON.parse(localStorage.getItem('emberQuestSave_v2'));
    payload.game.hp = -1;
    localStorage.setItem('emberQuestSave_v2', JSON.stringify(payload));
  });
  await page.reload();

  await expect(page.locator('#continueRun')).toBeDisabled();
  const persisted = await page.evaluate(() => ({
    hasSave: window.EmberQuestDebug.hasSave(),
    hp: JSON.parse(localStorage.getItem('emberQuestSave_v2')).game.hp
  }));
  expect(persisted).toEqual({ hasSave: false, hp: -1 });
});

test('interrupted combat restores the enemy, active node and current turn after reload', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  const before = await page.evaluate(() => ({
    enemyName: window.EmberQuestDebug.enemy.name,
    enemyHp: window.EmberQuestDebug.enemy.hp,
    turn: window.EmberQuestDebug.state.combat.turn,
    activeNodeId: JSON.parse(localStorage.getItem('emberQuestSave_v2')).game.activeNodeId
  }));
  expect(before.activeNodeId).toBeTruthy();

  await page.reload();
  await expect(page.locator('#continueRun')).toBeEnabled();
  await page.locator('#continueRun').click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect(page.locator('#enemyName')).toHaveText(before.enemyName);

  const after = await page.evaluate(() => ({
    enemyName: window.EmberQuestDebug.enemy.name,
    enemyHp: window.EmberQuestDebug.enemy.hp,
    turn: window.EmberQuestDebug.state.combat.turn
  }));
  expect(after).toEqual({
    enemyName: before.enemyName,
    enemyHp: before.enemyHp,
    turn: before.turn
  });
});

test('legacy route version and structurally corrupt routes migrate without losing valid run progress', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#confirmCharacter').click();

  const result = await page.evaluate(() => {
    const payload = JSON.parse(localStorage.getItem('emberQuestSave_v2'));
    payload.game.routeVersion = 5;
    payload.game.routeStep = 20;
    payload.game.route = [];
    localStorage.setItem('emberQuestSave_v2', JSON.stringify(payload));

    const loaded = window.EmberQuestDebug.load();
    const state = window.EmberQuestDebug.state;
    return {
      loaded,
      routeVersion: state.routeVersion,
      routeLength: state.route.length,
      routeStep: state.routeStep,
      floor: state.floor,
      combat: state.combat
    };
  });

  expect(result).toEqual({
    loaded: true,
    routeVersion: 7,
    routeLength: 60,
    routeStep: 15,
    floor: 16,
    combat: null
  });
});

test('browser storage write failures do not prevent starting or navigating the game', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.addInitScript(() => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'emberQuestSave_v2') throw new DOMException('Storage disabled', 'QuotaExceededError');
      return originalSetItem.call(this, key, value);
    };
  });

  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#confirmCharacter').click();
  await expect(page.locator('#map')).toHaveClass(/active/);
  await expect(page.locator('#saveHint')).toContainText('存档失败');
  await expect(page.locator('#continueRun')).toBeDisabled();
  expect(pageErrors).toEqual([]);
});

test('combat save without a valid enemy snapshot is rejected instead of resuming a broken battle', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  expect(await page.evaluate(() => Boolean(
    JSON.parse(localStorage.getItem('emberQuestSave_v2')).game.combat.enemy
  ))).toBe(true);

  // Simulate a crash-recovery payload edit from a separate tab with no live run state.
  const context = page.context();
  await page.close();
  const recoveryPage = await context.newPage();
  await recoveryPage.goto('/');
  await recoveryPage.evaluate(() => {
    const payload = JSON.parse(localStorage.getItem('emberQuestSave_v2'));
    payload.game.combat.enemy = null;
    localStorage.setItem('emberQuestSave_v2', JSON.stringify(payload));
  });
  await recoveryPage.reload();

  await expect(recoveryPage.locator('#continueRun')).toBeDisabled();
  expect(await recoveryPage.evaluate(() => window.EmberQuestDebug.hasSave())).toBe(false);
});

test('combat save with an unknown active route node is rejected before continuing', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  const context = page.context();
  await page.close();
  const recoveryPage = await context.newPage();
  await recoveryPage.goto('/');
  await recoveryPage.evaluate(() => {
    const payload = JSON.parse(localStorage.getItem('emberQuestSave_v2'));
    payload.game.activeNodeId = 'missing-route-node';
    localStorage.setItem('emberQuestSave_v2', JSON.stringify(payload));
  });
  await recoveryPage.reload();

  await expect(recoveryPage.locator('#continueRun')).toBeDisabled();
  expect(await recoveryPage.evaluate(() => window.EmberQuestDebug.hasSave())).toBe(false);
});
