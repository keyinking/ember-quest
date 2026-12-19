'use strict';
const { test, expect } = require('@playwright/test');

test('three numbered save slots can each start either hero and isolate complete runs', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await expect(page.locator('#profileList .profile-card')).toHaveCount(3);
  await expect(page.locator('#profileList .profile-card').nth(0)).toContainText('存档一');
  await page.locator('#profileList .profile-card').nth(0).locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#selectSlot').click();
  await expect(page.locator('#characters')).toHaveClass(/active/);
  await page.locator('#characterChoices .choice').nth(0).click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => { window.EmberQuestDebug.state.gold = 17; window.EmberQuestDebug.save(); });
  await page.locator('#saveBtn').click();

  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card').nth(1).locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#selectSlot').click();
  await page.locator('#characterChoices .choice').nth(1).click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => { window.EmberQuestDebug.state.gold = 99; window.EmberQuestDebug.save(); });
  await page.locator('#saveBtn').click();

  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card').nth(0).locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#selectSlot').click();
  const first = await page.evaluate(() => ({ hero: window.EmberQuestDebug.state.hero, gold: window.EmberQuestDebug.state.gold }));
  expect(first).toEqual({ hero: 'knight', gold: 17 });

  await page.locator('#saveBtn').click();
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card').nth(1).locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#selectSlot').click();
  const second = await page.evaluate(() => ({ hero: window.EmberQuestDebug.state.hero, gold: window.EmberQuestDebug.state.gold }));
  expect(second).toEqual({ hero: 'witch', gold: 99 });
});
