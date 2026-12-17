'use strict';

const { expect } = require('@playwright/test');

async function startPlayerRun(page, heroIndex, seed) {
  await page.addInitScript(({ initialSeed }) => {
    let state = initialSeed >>> 0;
    Math.random = () => {
      state += 0x6d2b79f5;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }, { initialSeed: seed });

  await page.goto('/');
  await page.locator('#newRun').click();
  await expect(page.locator('#characters')).toHaveClass(/active/);
  const choices = page.locator('#characterChoices .choice');
  await expect(choices).toHaveCount(2);
  await choices.nth(heroIndex).click();
  await page.locator('#confirmCharacter').click();
  await expect(page.locator('#map')).toHaveClass(/active/);
}

async function winBattleWithVisibleControls(page, maxTurns = 18) {
  for (let turn = 0; turn < maxTurns; turn += 1) {
    await expect(page.locator('#battle')).toHaveClass(/active/);

    for (let play = 0; play < 6; play += 1) {
      const playable = page.locator('#hand .card:not(.unplayable)');
      if (!(await playable.count())) break;

      await playable.first().click();
      await page.waitForTimeout(480);

      if (await page.locator('#reward.active').count()) return;
      if (await page.locator('#dead.active').count()) {
        throw new Error('The player was defeated while using visible combat controls.');
      }
    }

    if (await page.locator('#reward.active').count()) return;
    await page.locator('#endTurn').click();
    await page.waitForTimeout(430);

    if (await page.locator('#reward.active').count()) return;
    if (await page.locator('#dead.active').count()) {
      throw new Error('The player was defeated while using visible combat controls.');
    }
  }

  throw new Error('Combat did not reach its reward screen within ' + maxTurns + ' turns.');
}

async function chooseVisibleReward(page) {
  const cards = page.locator('#rewardCards .reward-card');
  const count = await cards.count();
  if (!count) {
    await page.locator('#skipReward').click();
    return;
  }

  const scores = await cards.evaluateAll(elements => elements.map(element => {
    const text = element.innerText;
    const value = (pattern, weight) => {
      const match = text.match(pattern);
      return match ? Number(match[1]) * weight : 0;
    };
    return value(/造成\\s*(\\d+)\\s*点伤害/, 1) +
      value(/施加\\s*(\\d+)\\s*点灼烧/, 1.5) +
      value(/抽\\s*(\\d+)\\s*张牌/, 4) +
      value(/恢复\\s*(\\d+)\\s*点生命/, 1.2) +
      value(/获得\\s*(\\d+)\\s*点格挡/, 0.35);
  }));
  const bestIndex = scores.indexOf(Math.max(...scores));
  await cards.nth(bestIndex).click();
}

async function completeVisibleRouteNode(page) {
  await expect(page.locator('#map')).toHaveClass(/active/);
  const node = page.locator('#routeMap .route-node.available').first();
  await expect(node).toBeVisible();
  const nodeClass = (await node.getAttribute('class')) || '';
  await node.click();

  if (nodeClass.includes('combat') || nodeClass.includes('elite') || nodeClass.includes('boss')) {
    await expect(page.locator('#battle')).toHaveClass(/active/);
    await winBattleWithVisibleControls(page);
    await expect(page.locator('#reward')).toHaveClass(/active/);
    await chooseVisibleReward(page);
  } else if (nodeClass.includes('rest')) {
    await expect(page.locator('#camp')).toHaveClass(/active/);
    await page.locator('#campRest').click();
  } else if (nodeClass.includes('shop')) {
    await expect(page.locator('#shop')).toHaveClass(/active/);
    await page.locator('#shopBack').click();
  } else if (nodeClass.includes('event')) {
    await expect(page.locator('#event')).toHaveClass(/active/);
    const choice = page.locator('#eventChoices .event-choice:not([disabled])').first();
    await expect(choice).toBeVisible();
    await choice.click();
  } else if (!nodeClass.includes('treasure')) {
    throw new Error('Unexpected route node class: ' + nodeClass);
  }

  return nodeClass;
}

async function completeVisibleAct(page, actNumber) {
  for (let floor = 1; floor <= 15; floor += 1) {
    await completeVisibleRouteNode(page);
    if (floor < 15) await expect(page.locator('#map')).toHaveClass(/active/);
  }

  if (actNumber < 4) {
    await expect(page.locator('#map')).toHaveClass(/active/);
    await expect(page.locator('#actBadge')).toHaveText('ACT ' + (actNumber + 1) + ' / 4');
    await expect(page.locator('#routeProgress')).toContainText('0 / 15');
  } else {
    await expect(page.locator('#dead')).toHaveClass(/active/);
    await expect(page.locator('#dead h1')).toHaveText('远征胜利');
    await expect(page.locator('#deathStats')).toContainText('征服四幕');
  }
}

module.exports = {
  chooseVisibleReward,
  completeVisibleAct,
  completeVisibleRouteNode,
  startPlayerRun,
  winBattleWithVisibleControls
};
