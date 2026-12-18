'use strict';

const { test, expect } = require('@playwright/test');
const { completeVisibleAct, startPlayerRun } = require('../helpers/player-journey.cjs');

const heroes = [
  { index: 0, name: '灰烬骑士', seed: 20261217 },
  { index: 1, name: '焰语巫女', seed: 20261218 }
];

for (const hero of heroes) {
  test(hero.name + ' completes the first act through visible player controls', async ({ page }) => {
    test.setTimeout(5 * 60 * 1000);
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('dialog', dialog => dialog.accept());

    await startPlayerRun(page, hero.index, hero.seed);
    await expect(page.locator('#characterLabel')).toContainText(hero.name);
    await completeVisibleAct(page, 1);
    await expect(page.locator('#actBadge')).toHaveText('ACT 2 / 4');
    await expect(page.locator('#characterLabel')).toContainText(hero.name);
    expect(pageErrors).toEqual([]);
  });
}
