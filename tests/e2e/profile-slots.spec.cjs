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

test('legacy migration rejects deeply invalid payloads and preserves the original legacy snapshot', async ({ page }) => {
  const legacyPayload = JSON.stringify({
    version: 2,
    game: {
      hero: 'knight',
      hp: -50
    }
  });
  await page.addInitScript(payload => {
    localStorage.setItem('emberQuestProfiles_v1', JSON.stringify({
      version: 1,
      profiles: [{ id: 'legacy-invalid-run' }]
    }));
    localStorage.setItem('emberQuestProfileSave_v1_legacy-invalid-run', payload);
  }, legacyPayload);

  await page.goto('/');
  await page.locator('#newRun').click();

  await expect(page.locator('#profileList .profile-card.empty')).toHaveCount(3);
  const preservedLegacy = await page.evaluate(() => ({
    index: JSON.parse(localStorage.getItem('emberQuestProfiles_v1')),
    payload: localStorage.getItem('emberQuestProfileSave_v1_legacy-invalid-run'),
    migratedSlot: localStorage.getItem('emberQuestRunSlot_v1_slot-1')
  }));

  expect(preservedLegacy.index.version).toBe(1);
  expect(preservedLegacy.payload).toBe(legacyPayload);
  expect(preservedLegacy.migratedSlot).toBeNull();
});

test('save-slot presentation supports keyboard selection and preserves the three-slot detail flow', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  const slots = page.locator('#profileList .profile-card');
  await expect(slots).toHaveCount(3);
  await slots.nth(1).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#profileList')).toBeHidden();
  await expect(page.locator('#slotDetail')).toBeVisible();
  await expect(page.locator('#slotTitle')).toHaveText('存档二');
  await expect(page.locator('#slotSummary')).toContainText('空存档');
  await expect(page.locator('#selectSlot')).toHaveText('开始新旅途');
  await expect(page.locator('#restartJourney')).toBeHidden();
  await page.locator('#backToSlots').click();
  await expect(page.locator('#profileList .profile-card')).toHaveCount(3);
  await expect(page.locator('#profileList')).toBeVisible();
});


test('restarting an occupied slot replaces only that run and starts a clean selected hero', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card').nth(0).click();
  await page.locator('#selectSlot').click();
  await page.locator('#characterChoices .choice').nth(0).click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => { window.EmberQuestDebug.state.gold = 77; window.EmberQuestDebug.save(); });
  await page.locator('#saveBtn').click();

  page.once('dialog', dialog => dialog.accept());
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card').nth(0).click();
  await page.locator('#restartJourney').click();
  await expect(page.locator('#characters')).toHaveClass(/active/);
  await page.locator('#characterChoices .choice').nth(1).click();
  await page.locator('#confirmCharacter').click();
  await expect(page.locator('#map')).toHaveClass(/active/);

  const restarted = await page.evaluate(() => ({
    hero: window.EmberQuestDebug.state.hero,
    gold: window.EmberQuestDebug.state.gold,
    active: localStorage.getItem('emberQuestActiveSaveSlot_v1'),
    save: JSON.parse(localStorage.getItem('emberQuestRunSlot_v1_slot-1') || 'null')
  }));
  expect(restarted.hero).toBe('witch');
  expect(restarted.gold).toBe(0);
  expect(restarted.active).toBe('slot-1');
  expect(restarted.save?.game?.hero).toBe('witch');
  expect(restarted.save?.game?.gold).toBe(0);
});

test('deleting the active profile clears only its slot and preserves another occupied slot', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card').nth(0).click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => { window.EmberQuestDebug.state.gold = 31; window.EmberQuestDebug.save(); });
  await page.locator('#saveBtn').click();

  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card').nth(1).click();
  await page.locator('#selectSlot').click();
  await page.locator('#characterChoices .choice').nth(1).click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => { window.EmberQuestDebug.state.gold = 88; window.EmberQuestDebug.save(); });
  await page.locator('#saveBtn').click();

  const slot2Before = await page.evaluate(() => localStorage.getItem('emberQuestRunSlot_v1_slot-2'));
  expect(slot2Before).not.toBeNull();

  // Make slot 1 the active profile before deleting it; slot 2 remains occupied.
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card').nth(0).click();
  await page.locator('#selectSlot').click();
  await expect(page.locator('#map')).toHaveClass(/active/);
  // Return to the title screen before opening the profile list again.
  await page.locator('#saveBtn').click();

  page.once('dialog', dialog => dialog.accept());
  await page.locator('#newRun').click();
  const firstSlot = page.locator('#profileList .profile-card').nth(0);
  await firstSlot.locator('.profile-delete').click();
  await expect(page.locator('#profileList .profile-card')).toHaveCount(3);
  await expect(page.locator('#profileList .profile-card').nth(0)).toContainText('空存档');
  const remaining = await page.evaluate(() => ({
    slot1: localStorage.getItem('emberQuestRunSlot_v1_slot-1'),
    slot2: localStorage.getItem('emberQuestRunSlot_v1_slot-2'),
    active: localStorage.getItem('emberQuestActiveSaveSlot_v1')
  }));
  expect(remaining.slot1).toBeNull();
  expect(remaining.slot2).toBe(slot2Before);
  expect(JSON.parse(remaining.slot2).game.gold).toBe(88);
  expect(remaining.active).toBeNull();
});


test('profile controller owns save-and-quit and abandon journey lifecycle', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => {
    window.EmberQuestDebug.state.gold = 73;
  });

  await page.locator('#saveBtn').click();
  await expect(page.locator('#title')).toHaveClass(/active/);
  const saved = await page.evaluate(() => {
    const id = localStorage.getItem('emberQuestActiveSaveSlot_v1');
    const payload = JSON.parse(localStorage.getItem('emberQuestRunSlot_v1_' + id) || 'null');
    return { id, gold: payload?.game?.gold };
  });
  expect(saved).toEqual({ id: 'slot-1', gold: 73 });

  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.occupied').first().locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#abandonRun').click();

  await expect(page.locator('#title')).toHaveClass(/active/);
  const abandoned = await page.evaluate(() => ({
    active: localStorage.getItem('emberQuestActiveSaveSlot_v1'),
    primary: localStorage.getItem('emberQuestRunSlot_v1_slot-1'),
    backup: localStorage.getItem('emberQuestRunSlot_v1_slot-1.backup')
  }));
  expect(abandoned).toEqual({ active: null, primary: null, backup: null });
});
