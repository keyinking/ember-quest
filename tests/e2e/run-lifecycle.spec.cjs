'use strict';

const { test, expect } = require('@playwright/test');

test('save and quit returns to the title and Continue restores the same combat', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  const before = await page.evaluate(() => ({
    enemy: window.EmberQuestDebug.enemy.name,
    hp: window.EmberQuestDebug.enemy.hp,
    turn: window.EmberQuestDebug.state.combat.turn
  }));

  await page.locator('#saveBtn').click();
  await expect(page.locator('#title')).toHaveClass(/active/);
  await expect(page.locator('#newRun')).toBeEnabled();
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.occupied .profile-continue').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  const after = await page.evaluate(() => ({
    enemy: window.EmberQuestDebug.enemy.name,
    hp: window.EmberQuestDebug.enemy.hp,
    turn: window.EmberQuestDebug.state.combat.turn
  }));
  expect(after).toEqual(before);
});

test('combat does not expose a retreat action and abandon requires confirmation', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  await expect(page.locator('#fleeBtn')).toHaveCount(0);
  await expect(page.locator('#abandonRun')).toBeVisible();
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('#abandonRun').click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  expect(await page.evaluate(() => window.EmberQuestDebug.hasSave())).toBe(true);

  page.once('dialog', dialog => dialog.accept());
  await page.locator('#abandonRun').click();
  await expect(page.locator('#title')).toHaveClass(/active/);
  await expect(page.locator('#newRun')).toBeEnabled();
  expect(await page.evaluate(() => localStorage.getItem('emberQuestRunSlot_v1_' + localStorage.getItem('emberQuestActiveSaveSlot_v1')))).toBeNull();
});

test('run lifecycle controls are hidden in the card encyclopedia and restored in the expedition', async ({ page }) => {
  await page.goto('/');
  await page.locator('#openCardDex').click();
  await expect(page.locator('#cardDex')).toHaveClass(/active/);
  await expect(page.locator('#saveBtn')).toBeHidden();
  await expect(page.locator('#abandonRun')).toBeHidden();
  await expect(page.locator('#saveBtn')).toHaveCSS('display', 'none');
  await expect(page.locator('#abandonRun')).toHaveCSS('display', 'none');
  await page.locator('#cardDexBack').click();
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await expect(page.locator('#map')).toHaveClass(/active/);
  await expect(page.locator('#saveBtn')).toBeVisible();
  await expect(page.locator('#abandonRun')).toBeVisible();
});
