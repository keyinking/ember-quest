'use strict';

const { test, expect } = require('@playwright/test');

test('each playable hero can enter combat through the player-facing UI', async ({ browser }) => {
  const heroes = [
    { index: 0, portrait: 'portrait-hero-knight' },
    { index: 1, portrait: 'portrait-hero-witch' }
  ];

  for (const hero of heroes) {
    const page = await browser.newPage();

    try {
      await page.goto('/');
      await page.locator('#newRun').click();
      const choices = page.locator('#characterChoices .choice');
      await expect(choices).toHaveCount(2);
      await choices.nth(hero.index).click();
      await page.locator('#confirmCharacter').click();
      await expect(page.locator('#map')).toHaveClass(/active/);

      await page.locator('#routeMap .route-node.available').first().click();
      await expect(page.locator('#battle')).toHaveClass(/active/);
      await expect(page.locator('#playerArt .character-portrait')).toHaveClass(
        new RegExp(hero.portrait)
      );
      await expect(page.locator('#hand .card')).toHaveCount(5);
    } finally {
      await page.close();
    }
  }
});
