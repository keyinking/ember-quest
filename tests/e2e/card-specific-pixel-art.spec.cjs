'use strict';
const { test, expect } = require('@playwright/test');

test('card encyclopedia renders identity-specific pixel art for all ownership groups', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await page.locator('#openCardDex').click();
  await expect(page.locator('#cardDex')).toHaveClass(/active/);

  const cards = page.locator('#dexCards .card-frame');
  await expect(cards.first()).toBeVisible();
  const rendered = await cards.evaluateAll(elements => elements.map(element => ({
    id: element.dataset.cardId,
    theme: element.querySelector('.card-illustration')?.dataset.artTheme,
    scene: element.querySelector('.card-illustration')?.dataset.artScene,
    svgId: element.querySelector('.card-illustration defs linearGradient')?.id
  })));

  expect(rendered.length).toBeGreaterThan(20);
  expect(rendered.every(card => card.id && card.theme && card.scene && card.svgId)).toBe(true);
  expect(new Set(rendered.map(card => card.id)).size).toBe(rendered.length);
  expect(new Set(rendered.map(card => card.svgId)).size).toBe(rendered.length);
  expect(rendered.some(card => card.theme === 'knight')).toBe(true);
  expect(rendered.some(card => card.theme === 'witch')).toBe(true);
  expect(rendered.some(card => card.theme === 'neutral')).toBe(true);
  expect(new Set(rendered.map(card => card.scene)).size).toBeGreaterThan(3);
  expect(pageErrors).toEqual([]);
});
