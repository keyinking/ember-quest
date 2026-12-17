'use strict';
const { test, expect } = require('@playwright/test');

test('Build 3.0 end turn resolves enemy attack and advances consecutive turns', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page.locator('#title')).toHaveClass(/active/);
  await page.locator('#newRun').click();
  await expect(page.locator('#characters')).toHaveClass(/active/);
  await page.locator('#confirmCharacter').click();
  await expect(page.locator('#map')).toHaveClass(/active/);

  // Floor one is guaranteed to be a combat node.
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  const startingHp = await page.evaluate(() => s.hp);
  const forceAttack = async () => {
    await page.evaluate(() => {
      enemy.intentType = 'attack';
      enemy.damage = 9;
      s.combat.block = 0;
      renderBattle();
      save();
    });
    await expect(page.locator('#intent')).toContainText('攻击 9 点');
  };

  await forceAttack();
  await page.locator('#endTurn').click();
  await expect(page.locator('#turnNo')).toHaveText('2');
  await expect(page.locator('#playerHp')).toContainText(`生命 ${startingHp - 9}/`);

  let state = await page.evaluate(() => ({
    hp: s.hp,
    turn: s.combat.turn,
    block: s.combat.block
  }));
  expect(state).toEqual({ hp: startingHp - 9, turn: 2, block: 0 });

  await page.waitForFunction(() => !cardActionBusy);
  await forceAttack();
  await page.locator('#endTurn').click();
  await expect(page.locator('#turnNo')).toHaveText('3');
  await expect(page.locator('#playerHp')).toContainText(`生命 ${startingHp - 18}/`);

  state = await page.evaluate(() => ({
    hp: s.hp,
    turn: s.combat.turn,
    block: s.combat.block
  }));
  expect(state).toEqual({ hp: startingHp - 18, turn: 3, block: 0 });
  expect(pageErrors).toEqual([]);
});
