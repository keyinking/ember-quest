'use strict';
const { test, expect } = require('@playwright/test');

test('hero selection and all enemy types render detailed full-body character art', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/');
  await page.locator('#newRun').click();
  await expect(page.locator('#characters')).toHaveClass(/active/);
  await expect(page.locator('#characterChoices .character-art svg')).toHaveCount(2);

  const heroArt = await page.locator('#characterChoices .character-art svg').evaluateAll(nodes =>
    nodes.map(svg => ({
      viewBox: svg.getAttribute('viewBox'),
      paths: svg.querySelectorAll('path').length,
      ariaLabel: svg.getAttribute('aria-label')
    }))
  );
  expect(heroArt.every(item => item.viewBox === '0 0 300 330' && item.paths >= 15 && item.ariaLabel)).toBe(true);

  const enemyArt = await page.evaluate(() => ['tree', 'wolf', 'knight', 'warlock'].map(kind => {
    const host = document.createElement('div');
    host.innerHTML = enemyArt(kind);
    const svg = host.querySelector('svg');
    return {
      kind,
      viewBox: svg?.getAttribute('viewBox'),
      paths: svg?.querySelectorAll('path').length || 0,
      label: svg?.getAttribute('aria-label') || ''
    };
  }));
  expect(enemyArt).toHaveLength(4);
  expect(enemyArt.every(item => item.viewBox === '0 0 300 330' && item.paths >= 8 && item.label)).toBe(true);

  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect(page.locator('#playerArt svg')).toHaveCount(1);
  await expect(page.locator('#enemyArt svg')).toHaveCount(1);
  const battlefieldArt = await page.evaluate(() => ({
    playerPaths: document.querySelectorAll('#playerArt svg path').length,
    enemyPaths: document.querySelectorAll('#enemyArt svg path').length,
    playerHeight: document.querySelector('#playerArt svg').getBoundingClientRect().height,
    enemyHeight: document.querySelector('#enemyArt svg').getBoundingClientRect().height
  }));
  expect(battlefieldArt.playerPaths).toBeGreaterThanOrEqual(15);
  expect(battlefieldArt.enemyPaths).toBeGreaterThanOrEqual(8);
  expect(battlefieldArt.playerHeight).toBeGreaterThan(180);
  expect(battlefieldArt.enemyHeight).toBeGreaterThan(180);
  expect(pageErrors).toEqual([]);
});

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
