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

async function chooseBestPlayableCard(page) {
  const playable = page.locator('#hand .card:not(.unplayable)');
  const count = await playable.count();
  if (!count) return false;

  const context = await page.evaluate(() => {
    const hp = document.querySelector('#playerHp')?.textContent?.match(/生命\s*(\d+)\/(\d+)/);
    const enemy = document.querySelector('#enemyHp')?.textContent?.match(/生命\s*(\d+)\/(\d+)/);
    const intent = document.querySelector('#intent')?.textContent || '';
    const attack = intent.match(/攻击\s*(\d+)\s*点/);
    const playerBlock = document.querySelector('#playerBlock')?.textContent?.match(/格挡\s*(\d+)/);
    return {
      playerHp: hp ? Number(hp[1]) : 0,
      playerMaxHp: hp ? Number(hp[2]) : 0,
      enemyHp: enemy ? Number(enemy[1]) : 0,
      incoming: Math.max(0, (attack ? Number(attack[1]) : 0) - (playerBlock ? Number(playerBlock[1]) : 0))
    };
  });

  const scores = await playable.evaluateAll((elements, state) => elements.map(element => {
    const text = element.innerText;
    const amount = pattern => {
      const match = text.match(pattern);
      return match ? Number(match[1]) : 0;
    };
    const damage = amount(/造成\s*(\d+)\s*点伤害/);
    const block = amount(/获得\s*(\d+)\s*点格挡/);
    const heal = amount(/恢复\s*(\d+)\s*点生命/);
    const draw = amount(/抽\s*(\d+)\s*张牌/);
    const burn = amount(/施加\s*(\d+)\s*点灼烧/);
    const strength = amount(/获得\s*(\d+)\s*点力量/);
    const vulnerable = amount(/易伤\s*(\d+)/);
    const cost = Number(element.querySelector('.card-cost')?.textContent || 0);
    const healthRatio = state.playerMaxHp ? state.playerHp / state.playerMaxHp : 1;
    let score = damage * 1.35 + burn * 2 + draw * 4 + strength * 5 + vulnerable * 7;
    const healWeight = healthRatio <= 0.4 ? 8 : healthRatio <= 0.7 ? 5 : 2.2;
    const blockWeight = state.incoming >= state.playerHp
      ? 15
      : healthRatio <= 0.55
        ? 8
        : state.incoming > 0
          ? 4
          : 0.25;
    score += heal * healWeight;
    score += block * blockWeight;
    if (damage >= state.enemyHp) score += 1000;
    if (state.incoming >= state.playerHp && block >= state.incoming) score += 500;
    if (cost === 0) score += 1;
    return score;
  }), context);

  const bestIndex = scores.indexOf(Math.max(...scores));
  await playable.nth(bestIndex).click();
  await page.waitForTimeout(300);
  return true;
}

async function useVisiblePotions(page) {
  for (let used = 0; used < 2; used += 1) {
    const state = await page.evaluate(() => {
      const hp = document.querySelector('#playerHp')?.textContent?.match(/生命\s*(\d+)\/(\d+)/);
      const enemy = document.querySelector('#enemyHp')?.textContent?.match(/生命\s*(\d+)\/(\d+)/);
      const intent = document.querySelector('#intent')?.textContent || '';
      const attack = intent.match(/攻击\s*(\d+)\s*点/);
      const block = document.querySelector('#playerBlock')?.textContent?.match(/格挡\s*(\d+)/);
      return {
        hp: hp ? Number(hp[1]) : 0,
        maxHp: hp ? Number(hp[2]) : 0,
        enemyHp: enemy ? Number(enemy[1]) : 0,
        incoming: Math.max(0, (attack ? Number(attack[1]) : 0) - (block ? Number(block[1]) : 0)),
        floor: Number(document.querySelector('#floorTop')?.textContent || 0),
        potions: [...document.querySelectorAll('#potionInventory .potion-chip')].map(button => ({
          text: button.textContent || '',
          title: button.title || ''
        }))
      };
    });

    const healthRatio = state.maxHp ? state.hp / state.maxHp : 1;
    const choices = state.potions.map((potion, index) => {
      const text = potion.text + ' ' + potion.title;
      if (/生命药水/.test(text) && state.maxHp - state.hp >= 8 && healthRatio <= 0.78) {
        return { index, priority: 100 };
      }
      if (/磐石药水/.test(text) && state.incoming >= 10 &&
          (healthRatio <= 0.9 || state.incoming >= state.hp)) {
        return { index, priority: 90 };
      }
      if (/烈焰药水/.test(text) &&
          (state.floor % 15 === 0 || state.enemyHp <= 18)) {
        return { index, priority: 50 };
      }
      return { index, priority: 0 };
    }).filter(choice => choice.priority > 0).sort((a, b) => b.priority - a.priority);

    if (!choices.length) return;
    await page.locator('#potionInventory .potion-chip').nth(choices[0].index).click();
    if (await page.locator('#reward.active').count()) return;
    if (await page.locator('#dead.active').count()) return;
  }
}

async function winBattleWithVisibleControls(page, maxTurns = 18) {
  for (let turn = 0; turn < maxTurns; turn += 1) {
    await expect(page.locator('#battle')).toHaveClass(/active/);
    await useVisiblePotions(page);
    if (await page.locator('#reward.active').count()) return;
    if (await page.locator('#dead.active').count()) {
      throw new Error('The player was defeated while using visible combat controls.');
    }

    const battleState = await page.evaluate(() => ({
      player: document.querySelector('#playerHp')?.textContent,
      enemy: document.querySelector('#enemyHp')?.textContent,
      hand: document.querySelector('#hand')?.innerText,
      energy: document.querySelector('#energy')?.textContent,
      intent: document.querySelector('#intent')?.textContent,
      potions: [...document.querySelectorAll('#potionInventory .potion-chip')].map(button => button.textContent)
    }));
    console.log('[journey] combat turn ' + (turn + 1) + ': ' + JSON.stringify(battleState));

    for (let play = 0; play < 6; play += 1) {
      if (!(await chooseBestPlayableCard(page))) break;
      if (await page.locator('#reward.active').count()) return;

      // Lethal card damage updates enemy HP before the delayed victory screen
      // appears. Do not attempt another hand click during that transition.
      const enemyHpText = await page.locator('#enemyHp').textContent();
      const enemyHp = Number(enemyHpText?.match(/生命\s*(-?\d+)/)?.[1] ?? 1);
      if (enemyHp <= 0) {
        await expect(page.locator('#reward')).toHaveClass(/active/);
        return;
      }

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
    return value(/造成\s*(\d+)\s*点伤害/, 1) +
      value(/施加\s*(\d+)\s*点灼烧/, 1.5) +
      value(/抽\s*(\d+)\s*张牌/, 4) +
      value(/恢复\s*(\d+)\s*点生命/, 1.2) +
      value(/获得\s*(\d+)\s*点格挡/, 0.35);
  }));
  const bestIndex = scores.indexOf(Math.max(...scores));
  await cards.nth(bestIndex).click();
}

async function completeVisibleRouteNode(page) {
  await expect(page.locator('#map')).toHaveClass(/active/);
  const node = page.locator('#routeMap .route-node.available').first();
  await expect(node).toBeVisible();
  const nodeClass = (await node.getAttribute('class')) || '';
  console.log('[journey] selecting route node: ' + nodeClass);
  await node.click();

  if (nodeClass.includes('combat') || nodeClass.includes('elite') || nodeClass.includes('boss')) {
    await expect(page.locator('#battle')).toHaveClass(/active/);
    await winBattleWithVisibleControls(page);
    console.log('[journey] battle won, selecting reward');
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
    console.log('[journey] act ' + actNumber + ' floor ' + floor + ' starting');
    await completeVisibleRouteNode(page);
    console.log('[journey] act ' + actNumber + ' floor ' + floor + ' completed');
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
