'use strict';

const { test, expect } = require('@playwright/test');

test('expedition map and combat use separate focused screens on desktop and mobile', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1365, height: 900 });
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();

  await expect(page.locator('#map')).toHaveClass(/active/);
  await expect(page.locator('#battle')).not.toHaveClass(/active/);
  await expect(page.locator('#routeMap .route-node.available').first()).toBeVisible();
  await expect(page.locator('#map .route-panel')).toHaveCSS('display', 'flex');

  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect(page.locator('#map')).not.toHaveClass(/active/);
  await expect(page.locator('#battleScene')).toBeVisible();
  await expect(page.locator('#hand .card')).toHaveCount(5);
  await expect(page.locator('#endTurn')).toBeVisible();

  const desktopLayout = await page.evaluate(() => {
    const scene = document.querySelector('#battleScene').getBoundingClientRect();
    const hand = document.querySelector('#hand').getBoundingClientRect();
    return {
      sceneWidth: scene.width,
      handWidth: hand.width,
      handHeight: hand.height,
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth
    };
  });
  expect(desktopLayout.sceneWidth).toBeGreaterThan(900);
  expect(desktopLayout.handHeight).toBeGreaterThan(180);
  expect(desktopLayout.documentWidth).toBeLessThanOrEqual(desktopLayout.viewportWidth + 1);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#battle')).toHaveClass(/active/);
  const mobileLayout = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    handScrollWidth: document.querySelector('#hand').scrollWidth,
    handClientWidth: document.querySelector('#hand').clientWidth,
    sceneWidth: document.querySelector('#battleScene').getBoundingClientRect().width
  }));
  expect(mobileLayout.sceneWidth).toBeGreaterThan(340);
  expect(mobileLayout.documentWidth).toBeLessThanOrEqual(mobileLayout.viewportWidth + 1);
  expect(mobileLayout.handScrollWidth).toBeGreaterThanOrEqual(mobileLayout.handClientWidth);

  await page.locator('#saveBtn').click();
  await expect(page.locator('#title')).toHaveClass(/active/);
  expect(pageErrors).toEqual([]);
});
