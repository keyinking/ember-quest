'use strict';
const { test, expect } = require('@playwright/test');

test('three numbered save slots can each start either hero and isolate complete runs', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await expect(page.locator('#profileList .profile-card')).toHaveCount(3);
  await expect(page.locator('#profileList .profile-card').nth(0)).toContainText('存档一');
  await page.locator('#profileList .profile-card').nth(0).click();
  await page.locator('#selectSlot').click();
  await expect(page.locator('#characters')).toHaveClass(/active/);
  await page.locator('#characterChoices .choice').nth(0).click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => { window.EmberQuestDebug.state.gold = 17; window.EmberQuestDebug.save(); });
  await page.locator('#saveBtn').click();

  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card').nth(1).click();
  await page.locator('#selectSlot').click();
  await page.locator('#characterChoices .choice').nth(1).click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => { window.EmberQuestDebug.state.gold = 99; window.EmberQuestDebug.save(); });
  await page.locator('#saveBtn').click();

  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card').nth(0).click();
  await page.locator('#selectSlot').click();
  const first = await page.evaluate(() => ({ hero: window.EmberQuestDebug.state.hero, gold: window.EmberQuestDebug.state.gold }));
  expect(first).toEqual({ hero: 'knight', gold: 17 });

  await page.locator('#saveBtn').click();
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card').nth(1).click();
  await page.locator('#selectSlot').click();
  const second = await page.evaluate(() => ({ hero: window.EmberQuestDebug.state.hero, gold: window.EmberQuestDebug.state.gold }));
  expect(second).toEqual({ hero: 'witch', gold: 99 });
});

test('corrupt legacy slot data can be safely archived and replaced by a new run', async ({ page }) => {
  const invalidPrimary = '{"version":1,"broken":true}';
  const invalidBackup = 'not-json-old-backup';
  await page.addInitScript(({ primary, backup }) => {
    localStorage.setItem('emberQuestRunSlot_v1_slot-1', primary);
    localStorage.setItem('emberQuestRunSlot_v1_slot-1.backup', backup);
    localStorage.setItem('emberQuestRunSlot_v1_slot-2', '{"version":99}');
    localStorage.setItem('emberQuestRunSlot_v1_slot-3', '{broken');
  }, { primary: invalidPrimary, backup: invalidBackup });

  page.on('dialog', dialog => dialog.accept());
  await page.goto('/');
  await page.locator('#newRun').click();
  await expect(page.locator('#profileList .profile-card')).toHaveCount(3);
  await page.locator('#profileList .profile-card').first().click();
  await expect(page.locator('#slotSummary')).toContainText('存档数据异常');
  await expect(page.locator('#restartJourney')).toBeEnabled();
  await expect(page.locator('#restartJourney')).toContainText('备份损坏存档并重新开始');

  await page.locator('#restartJourney').click();
  await expect(page.locator('#characters')).toHaveClass(/active/);
  await page.locator('#confirmCharacter').click();
  await expect(page.locator('#map')).toHaveClass(/active/);

  const recovery = await page.evaluate(() => ({
    primary: localStorage.getItem('emberQuestRunSlot_v1_slot-1.recovery-1'),
    backup: localStorage.getItem('emberQuestRunSlot_v1_slot-1.backup.recovery-1'),
    active: localStorage.getItem('emberQuestActiveSaveSlot_v1'),
    savedGame: JSON.parse(localStorage.getItem('emberQuestRunSlot_v1_slot-1') || 'null')
  }));
  expect(recovery.primary).toBe(invalidPrimary);
  expect(recovery.backup).toBe(invalidBackup);
  expect(recovery.active).toBe('slot-1');
  expect(recovery.savedGame?.version).toBe(2);
  expect(recovery.savedGame?.game?.hero).toBe('knight');
});
