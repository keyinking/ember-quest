'use strict';
const { test, expect } = require('@playwright/test');

async function startBattle(page) {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
}

test('each act boss renders its own pixel portrait while regular enemies keep their existing sprites', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await startBattle(page);

  const expected = {
    ash_king: 'boss-ash-king.svg',
    moon_tree: 'boss-moon-tree.svg',
    underworld_regent: 'boss-underworld-regent.svg',
    star_titan: 'boss-star-titan.svg'
  };

  for (const [mechanic, filename] of Object.entries(expected)) {
    await page.evaluate(mechanic => {
      const debug = window.EmberQuestDebug;
      debug.enemy.behavior = 'boss';
      debug.enemy.bossMechanic = mechanic;
      debug.enemy.kind = 'warlock';
      debug.renderBattle();
    }, mechanic);
    await expect(page.locator('#enemyArt img')).toHaveAttribute('src', new RegExp(filename.replaceAll('.', '\\.') + '$'));
    await expect(page.locator('#enemyArt .character-portrait')).toHaveAttribute('aria-label');
  }

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.enemy.behavior = 'normal';
    debug.enemy.kind = 'wolf';
    debug.renderBattle();
  });
  await expect(page.locator('#enemyArt img')).toHaveAttribute('src', /wolf-pixel\.png$/);
  expect(pageErrors).toEqual([]);
});
