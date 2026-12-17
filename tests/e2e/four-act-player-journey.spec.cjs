'use strict';

const { test, expect } = require('@playwright/test');
const { completeVisibleAct, startPlayerRun } = require('../helpers/player-journey.cjs');

test.describe('Full four-act player journeys @full-run', () => {
  test.setTimeout(20 * 60 * 1000);

  const heroes = [
    { index: 0, name: '灰烬骑士', seed: 20261217 },
    { index: 1, name: '焰语巫女', seed: 20261218 }
  ];

  for (const hero of heroes) {
    test(hero.name + ' completes all four acts through visible controls @full-run', async ({ page }) => {
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      page.on('dialog', dialog => dialog.accept());

      await startPlayerRun(page, hero.index, hero.seed);
      await expect(page.locator('#characterLabel')).toContainText(hero.name);

      for (let act = 1; act <= 4; act += 1) {
        await completeVisibleAct(page, act);
        if (act < 4) {
          await expect(page.locator('#characterLabel')).toContainText(hero.name);
        }
      }

      await expect(page.locator('#dead')).toHaveClass(/active/);
      await expect(page.locator('#dead h1')).toHaveText('远征胜利');
      await expect(page.locator('#deathStats')).toContainText('征服四幕');
      expect(pageErrors).toEqual([]);
    });
  }
});
