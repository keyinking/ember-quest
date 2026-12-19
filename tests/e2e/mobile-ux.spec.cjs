'use strict';

const { test, expect } = require('@playwright/test');

test('mobile portrait layouts remain touch-friendly without horizontal page overflow', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 740 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const titleWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(titleWidth).toBeLessThanOrEqual(viewport.width + 1);

    await page.locator('#newRun').click();
    await expect(page.locator('#profiles')).toHaveClass(/active/);
    await page.locator('#profileList .profile-card.empty').first().locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#selectSlot').click();
    await expect(page.locator('#characters')).toHaveClass(/active/);
    await page.locator('#confirmCharacter').click();
    await expect(page.locator('#map')).toHaveClass(/active/);

    const map = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      viewport: innerWidth,
      node: document.querySelector('#routeMap .route-node.available').getBoundingClientRect()
    }));
    expect(map.width).toBeLessThanOrEqual(map.viewport + 1);
    expect(map.node.width).toBeGreaterThanOrEqual(40);
    expect(map.node.height).toBeGreaterThanOrEqual(40);

    await page.locator('#routeMap .route-node.available').first().click();
    await expect(page.locator('#battle')).toHaveClass(/active/);
    const battle = await page.evaluate(() => {
      const hand = document.querySelector('#hand');
      const cards = [...hand.querySelectorAll('.card')];
      return {
        width: document.documentElement.scrollWidth,
        viewport: innerWidth,
        handWidth: hand.clientWidth,
        handScrollWidth: hand.scrollWidth,
        cardWidth: cards[0]?.getBoundingClientRect().width,
        endTurn: document.querySelector('#endTurn').getBoundingClientRect()
      };
    });
    expect(battle.width).toBeLessThanOrEqual(battle.viewport + 1);
    expect(battle.handScrollWidth).toBeGreaterThan(battle.handWidth);
    expect(battle.cardWidth).toBeGreaterThanOrEqual(110);
    expect(battle.endTurn.width).toBeGreaterThanOrEqual(80);
    await page.locator('#saveBtn').click();
    await expect(page.locator('#title')).toHaveClass(/active/);
  }
  expect(errors).toEqual([]);
});
