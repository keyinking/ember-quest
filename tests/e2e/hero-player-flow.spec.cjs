'use strict';

const { test, expect } = require('@playwright/test');
const { completeVisibleAct, startPlayerRun } = require('../helpers/player-journey.cjs');

test('each playable hero completes the first act through visible player controls', async ({ browser }) => {
  test.setTimeout(3 * 60 * 1000);
  const heroes = [
    { index: 0, name: '灰烬骑士', nextAct: 'ACT 2 / 4' },
    { index: 1, name: '焰语巫女', nextAct: 'ACT 2 / 4' }
  ];

  for (const hero of heroes) {
    const page = await browser.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('dialog', dialog => dialog.accept());

    try {
      await startPlayerRun(page, hero.index, 20261217 + hero.index);
      await expect(page.locator('#characterLabel')).toContainText(hero.name);
      await completeVisibleAct(page, 1);
      await expect(page.locator('#actBadge')).toHaveText(hero.nextAct);
      await expect(page.locator('#characterLabel')).toContainText(hero.name);
      expect(pageErrors).toEqual([]);
    } finally {
      await page.close();
    }
  }
});
