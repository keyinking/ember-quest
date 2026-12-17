'use strict';
const { test, expect } = require('@playwright/test');

async function startRun(page, hero = '灰烬骑士') {
  await page.goto('/');
  await expect(page.locator('#title')).toHaveClass(/active/);
  await page.locator('#newRun').click();
  if (hero !== '灰烬骑士') {
    await page.locator('#characterChoices .choice').filter({ hasText: hero }).click();
  }
  await page.locator('#confirmCharacter').click();
  await expect(page.locator('#map')).toHaveClass(/active/);
}

test('the Witch can start a run, play a card, and complete an enemy turn', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await startRun(page, '焰语巫女');
  await expect(page.locator('#characterLabel')).toContainText('焰语巫女');
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect(page.locator('#turnNo')).toHaveText('1');

  const energyBefore = Number(await page.locator('#energy').textContent());
  const card = page.locator('#hand .card[data-card-cost]:not([data-card-cost="0"]):not(.unplayable)').first();
  const playedCardId = await card.getAttribute('data-card-id');
  await card.click();
  expect(Number(await page.locator('#energy').textContent())).toBeLessThan(energyBefore);
  // End the turn immediately while the card's presentation animation is still running.
  await page.locator('#endTurn').click();
  await expect(page.locator('#turnNo')).toHaveText('2');
  const combat = await page.evaluate(() => JSON.parse(localStorage.getItem('emberQuestSave_v2')).game.combat);
  expect(combat.phase).toBe('player');
  expect(combat.turn).toBe(2);
  expect(combat.discard).toContain(playedCardId);

  // The player must regain control and be able to finish another full turn.
  await expect(page.locator('#endTurn')).toBeEnabled({ timeout: 2000 });
  await page.locator('#endTurn').click();
  await expect(page.locator('#turnNo')).toHaveText('3');
  const thirdTurn = await page.evaluate(() => JSON.parse(localStorage.getItem('emberQuestSave_v2')).game.combat);
  expect(thirdTurn.phase).toBe('player');
  expect(thirdTurn.turn).toBe(3);
  expect(pageErrors).toEqual([]);
});

test('ending a turn applies enemy attack damage and restores the next player turn', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await startRun(page, '灰烬骑士');
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  // Make the enemy intent deterministic and remove block so damage must reach HP.
  await page.evaluate(() => {
    enemy.intentType = 'attack';
    enemy.damage = 9;
    s.combat.block = 0;
    s.combat.enemy = { ...enemy };
    save();
  });
  const startingHp = await page.evaluate(() => s.hp);
  await expect(page.locator('#intent')).toContainText('攻击 9 点');
  await page.locator('#endTurn').click();

  await expect(page.locator('#turnNo')).toHaveText('2');
  await expect(page.locator('#playerHp')).toContainText(`生命 ${startingHp - 9}/`);
  let state = await page.evaluate(() => ({
    hp: s.hp,
    turn: s.combat.turn,
    phase: s.combat.phase,
    block: s.combat.block
  }));
  expect(state).toEqual({ hp: startingHp - 9, turn: 2, phase: 'player', block: 0 });

  await expect(page.locator('#endTurn')).toBeEnabled({ timeout: 2000 });
  await page.evaluate(() => {
    enemy.intentType = 'attack';
    enemy.damage = 9;
    s.combat.block = 0;
    s.combat.enemy = { ...enemy };
    save();
  });
  await page.locator('#endTurn').click();
  await expect(page.locator('#turnNo')).toHaveText('3');
  await expect(page.locator('#playerHp')).toContainText(`生命 ${startingHp - 18}/`);
  state = await page.evaluate(() => ({
    hp: s.hp,
    turn: s.combat.turn,
    phase: s.combat.phase
  }));
  expect(state).toEqual({ hp: startingHp - 18, turn: 3, phase: 'player' });
  expect(pageErrors).toEqual([]);
});

test('an in-progress battle can be reloaded and resumed', async ({ page }) => {
  await startRun(page, '灰烬骑士');
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  const enemyBefore = await page.locator('#enemyTitle').textContent();
  await page.reload();
  await expect(page.locator('#continueRun')).toBeEnabled();
  await page.locator('#continueRun').click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect(page.locator('#enemyTitle')).toContainText(enemyBefore.trim().split(' · ')[0]);
});

test('random events use a separate choice screen and advance after a choice', async ({ page }) => {
  await startRun(page);
  await page.evaluate(() => {
    s.route[0].nodes.forEach(node => { node.type = 'event'; });
    save();
  });
  await page.reload();
  await page.locator('#continueRun').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#event')).toHaveClass(/active/);
  await expect(page.locator('#eventChoices button')).toHaveCount(3);
  await page.locator('#eventChoices button:not(:disabled)').last().click();
  await expect(page.locator('#map')).toHaveClass(/active/);
  await expect(page.locator('#routeProgress')).toContainText('1 / 15');
});

test('developer card names are rendered as text rather than executable markup', async ({ page }) => {
  await page.goto('/');
  await page.locator('#openDeveloper').click();
  await page.locator('#devCardId').fill('security_probe');
  await page.locator('#devCardName').fill('<img src=x onerror=alert(1)>');
  await page.locator('#devCardDesc').fill('安全测试卡牌');
  await page.locator('#devSaveCard').click();
  await expect(page.locator('#devCardList')).toContainText('<img src=x onerror=alert(1)>');
  expect(await page.locator('#devCardList img').count()).toBe(0);
  expect(await page.evaluate(() => window.__emberXss || false)).toBe(false);
});

test('accessibility and sound settings persist across reloads', async ({ page }) => {
  await page.goto('/');
  await page.locator('#openSettingsHome').click();
  await expect(page.locator('#settings')).toHaveClass(/active/);
  await page.locator('#settingSoundEnabled').uncheck();
  await page.locator('#settingSfxVolume').fill('35');
  await page.locator('#settingUiScale').selectOption('110');
  await page.locator('#settingReducedMotion').check();
  await page.reload();
  await page.locator('#openSettingsHome').click();
  await expect(page.locator('#settingSoundEnabled')).not.toBeChecked();
  await expect(page.locator('#settingSfxVolume')).toHaveValue('35');
  await expect(page.locator('#settingUiScale')).toHaveValue('110');
  await expect(page.locator('#settingReducedMotion')).toBeChecked();
});

test('an interrupted enemy-turn resolution resumes exactly once after reload', async ({ page }) => {
  await startRun(page, '灰烬骑士');
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await page.evaluate(() => {
    const key = 'emberQuestSave_v2';
    const state = JSON.parse(localStorage.getItem(key));
    state.game.combat.phase = 'resolving-enemy-turn';
    localStorage.setItem(key, JSON.stringify(state));
    s.combat.phase = 'resolving-enemy-turn';
  });
  await page.reload();
  await page.locator('#continueRun').click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect(page.locator('#turnNo')).toHaveText('2');
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('emberQuestSave_v2')).game.combat);
  expect(state.phase).toBe('player');
  expect(state.turn).toBe(2);
});
