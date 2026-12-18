'use strict';
const { test, expect } = require('@playwright/test');

test('each character profile restores only its own independent expedition save', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileName').fill('骑士档案');
  await page.locator('#createProfile').click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => { window.EmberQuestDebug.state.gold = 17; window.EmberQuestDebug.save(); });
  await page.locator('#saveBtn').click();

  await page.locator('#newRun').click();
  await page.locator('#profileName').fill('巫女档案');
  await page.locator('#createProfile').click();
  await page.locator('#characterChoices .choice').nth(1).click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => { window.EmberQuestDebug.state.gold = 99; window.EmberQuestDebug.save(); });
  await page.locator('#saveBtn').click();

  await page.locator('#continueRun').click();
  await expect(page.locator('.profile-card')).toHaveCount(2);
  await page.locator('.profile-card').nth(0).locator('.profile-continue').click();
  const first = await page.evaluate(() => ({ hero: window.EmberQuestDebug.state.hero, gold: window.EmberQuestDebug.state.gold }));
  expect(first).toEqual({ hero: 'knight', gold: 17 });

  await page.locator('#saveBtn').click();
  await page.locator('#continueRun').click();
  await page.locator('.profile-card').nth(1).locator('.profile-continue').click();
  const second = await page.evaluate(() => ({ hero: window.EmberQuestDebug.state.hero, gold: window.EmberQuestDebug.state.gold }));
  expect(second).toEqual({ hero: 'witch', gold: 99 });
});
