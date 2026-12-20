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
  await page.locator('#profileList .profile-card.empty').first().locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await expect(page.locator('#characters')).toHaveClass(/active/);
  const choices = page.locator('#characterChoices .choice');
  await expect(choices).toHaveCount(2);
  await choices.nth(heroIndex).click();
  await page.locator('#confirmCharacter').click();
  await expect(page.locator('#map')).toHaveClass(/active/);
}

async function isVictoryScreen(page) {
  if (!(await page.locator('#dead.active').count())) return false;
  return (await page.locator('#dead h1').textContent())?.trim() === '远征胜利';
}

async function chooseBestPlayableCard(page) {
  const playable = page.locator('#hand .card:not(.unplayable)');
  const count = await playable.count();
  if (!count) return false;

  const state = await page.evaluate(() => {
    const hp = document.querySelector('#playerHp')?.textContent?.match(/生命\s*(\d+)\/(\d+)/);
    const enemy = document.querySelector('#enemyHp')?.textContent?.match(/生命\s*(\d+)\/(\d+)/);
    const enemyVulnerable = /易伤/.test(document.querySelector('#enemyTitle')?.textContent || '');
    const playerStatus = document.querySelector('#playerStatus')?.textContent || '';
    const strength = Number(playerStatus.match(/力量\s*\+(\d+)/)?.[1] || 0);
    const weakened = /衰弱/.test(playerStatus);
    const intent = document.querySelector('#intent')?.textContent || '';
    const attack = intent.match(/攻击\s*(\d+)\s*点/);
    const flurry = intent.match(/共\s*(\d+)\s*点/);
    const bossStrike = intent.match(/(?:重击|焚击|裁决|抽击|根缚)\s*(\d+)\s*点/);
    const floor = Number(document.querySelector('#floorTop')?.textContent || 0);
    const isCharging = document.querySelector('#intent')?.classList.contains('intent-charge') || false;
    const playerBlock = document.querySelector('#playerBlock')?.textContent?.match(/格挡\s*(\d+)/);
    const enemyBlock = document.querySelector('#enemyBlock')?.textContent?.match(/格挡\s*(\d+)/);
    return {
      playerHp: hp ? Number(hp[1]) : 0,
      playerMaxHp: hp ? Number(hp[2]) : 0,
      enemyHp: enemy ? Number(enemy[1]) : 0,
      enemyBlock: enemyBlock ? Number(enemyBlock[1]) : 0,
      enemyVulnerable,
      strength,
      weakened,
      energy: Number(document.querySelector('#energy')?.textContent?.match(/(\d+)/)?.[1] || 0),
      floor,
      incoming: isCharging ? 0 : Math.max(0, Math.max(attack ? Number(attack[1]) : 0, flurry ? Number(flurry[1]) : 0, bossStrike ? Number(bossStrike[1]) : 0) - (playerBlock ? Number(playerBlock[1]) : 0))
    };
  });

  const cards = await playable.evaluateAll(elements => elements.map((element, index) => {
    const text = element.innerText;
    const amount = pattern => {
      const match = text.match(pattern);
      return match ? Number(match[1]) : 0;
    };
    return {
      index,
      name: element.querySelector('.card-title')?.textContent || '',
      cost: Number(element.querySelector('.card-cost')?.textContent || 0),
      damage: amount(/造成\s*(\d+)\s*点伤害/),
      attack: /攻击/.test(text),
      block: amount(/获得\s*(\d+)\s*点格挡/),
      heal: amount(/恢复\s*(\d+)\s*点生命/),
      draw: amount(/抽\s*(\d+)\s*张牌/),
      burn: amount(/施加\s*(\d+)\s*点灼烧/),
      strength: amount(/获得\s*(\d+)\s*点力量/),
      vulnerable: amount(/易伤\s*(\d+)/)
    };
  }));

  const healthRatio = state.playerMaxHp ? state.playerHp / state.playerMaxHp : 1;
  const healWeight = healthRatio <= 0.3 ? 5 : healthRatio <= 0.5 ? 4 : healthRatio <= 0.75 ? 3 : 1;

  let bestScore = Number.NEGATIVE_INFINITY;
  let bestMask = 0;
  const combinations = 1 << cards.length;

  for (let mask = 1; mask < combinations; mask += 1) {
    let cost = 0;
    let damage = 0;
    let block = 0;
    let heal = 0;
    let draw = 0;
    let burn = 0;
    let strength = 0;
    let vulnerable = 0;

    for (let index = 0; index < cards.length; index += 1) {
      if (!(mask & (1 << index))) continue;
      const card = cards[index];
      cost += card.cost;
      damage += card.damage + (card.attack ? state.strength : 0);
      block += card.block;
      heal += card.heal;
      draw += card.draw;
      burn += card.burn;
      strength += card.strength;
      vulnerable += card.vulnerable;
    }

    if (cost > state.energy) continue;

    const effectiveIncoming = Math.max(0, state.incoming - block);
    const resultingHp = Math.min(state.playerMaxHp, state.playerHp + heal) - effectiveIncoming;
    // Treat every point of visible incoming damage as a resource decision, not only lethal damage.
    // Blocking becomes more valuable as the hero gets hurt, while excess block has diminishing value.
    const usefulBlock = Math.min(block, state.incoming);
    const excessBlock = Math.max(0, block - state.incoming);
    const blockWeight = healthRatio <= 0.5 ? 2.8 : healthRatio <= 0.75 ? 2.1 : 1.35;
    // Respect visible boss guard; unblocked HP alone is not enough to infer a lethal card.
    const damageAfterWeakness = state.weakened ? Math.floor(damage * 0.75) : damage;
    const effectiveDamage = Math.max(0, Math.ceil(damageAfterWeakness * (state.enemyVulnerable ? 1.5 : 1)) - state.enemyBlock);
    let score = effectiveDamage * 2 + burn * 2 + draw * 4 + strength * 5 + vulnerable * 6;
    score += heal * healWeight;
    score += usefulBlock * blockWeight - excessBlock * 1.5;
    if (effectiveDamage >= state.enemyHp) score += 1000;
    if (resultingHp <= 0) score -= 10000;
    else if (resultingHp <= 5) score -= 100;
    else if (resultingHp <= 12) score -= 50;
    else if (resultingHp <= 20) score -= 20;

    if (score > bestScore) {
      bestScore = score;
      bestMask = mask;
    }
  }

  if (!bestMask) return false;
  const selected = cards
    .filter((card, index) => bestMask & (1 << index))
    .sort((a, b) => a.cost - b.cost || b.damage - a.damage);
  console.log('[journey] card plan: ' + JSON.stringify({
    hp: state.playerHp,
    enemyHp: state.enemyHp,
    energy: state.energy,
    cards: selected.map(card => ({ name: card.name, cost: card.cost, damage: card.damage, block: card.block, heal: card.heal }))
  }));
  await playable.nth(selected[0].index).click();
  await page.waitForTimeout(450);
  return true;
}

async function enemyIsDefeated(page) {
  const text = await page.locator('#enemyHp').textContent();
  const hp = Number(text?.match(/生命\s*(-?\d+)/)?.[1] ?? 1);
  return hp <= 0;
}

async function waitForCombatOutcome(page) {
  if (await page.locator('#reward.active').count() ||
      await page.locator('#rewardCards .reward-card:visible').count()) return true;
  if (await enemyIsDefeated(page)) {
    await expect.poll(async () => (
      await page.locator('#reward.active').count() ||
      await page.locator('#rewardCards .reward-card:visible').count()
    )).toBeTruthy();
    return true;
  }
  if (await page.locator('#dead.active').count()) {
    if (await isVictoryScreen(page)) return true;
    throw new Error('The player was defeated while using visible combat controls.');
  }
  return false;
}

async function useVisiblePotions(page) {
  for (let used = 0; used < 2; used += 1) {
    const state = await page.evaluate(() => {
      const hp = document.querySelector('#playerHp')?.textContent?.match(/生命\s*(\d+)\/(\d+)/);
      const enemy = document.querySelector('#enemyHp')?.textContent?.match(/生命\s*(\d+)\/(\d+)/);
      const intent = document.querySelector('#intent')?.textContent || '';
      const attack = intent.match(/攻击\s*(\d+)\s*点/);
      const flurry = intent.match(/共\s*(\d+)\s*点/);
      const bossStrike = intent.match(/(?:重击|焚击|裁决|抽击|根缚)\s*(\d+)\s*点/);
      const floor = Number(document.querySelector('#floorTop')?.textContent || 0);
      const isCharging = document.querySelector('#intent')?.classList.contains('intent-charge') || false;
      const block = document.querySelector('#playerBlock')?.textContent?.match(/格挡\s*(\d+)/);
      return {
        hp: hp ? Number(hp[1]) : 0,
        maxHp: hp ? Number(hp[2]) : 0,
        enemyHp: enemy ? Number(enemy[1]) : 0,
        incoming: isCharging ? 0 : Math.max(0, Math.max(attack ? Number(attack[1]) : 0, flurry ? Number(flurry[1]) : 0, bossStrike ? Number(bossStrike[1]) : 0) - (block ? Number(block[1]) : 0)),
        floor,
        potions: [...document.querySelectorAll('#potionInventory .potion-chip')].map(button => ({
          text: button.textContent || '',
          title: button.title || ''
        }))
      };
    });

    const healthRatio = state.maxHp ? state.hp / state.maxHp : 1;
    const choices = state.potions.map((potion, index) => {
      const text = potion.text + ' ' + potion.title;
      const bossFloor = state.floor % 15 === 0;
      const type = /生命药水/.test(text) ? 'heal' : /磐石药水/.test(text) ? 'guard' : /烈焰药水/.test(text) ? 'fire' : 'other';
      if (/生命药水/.test(text) && state.maxHp - state.hp >= 8 &&
          (healthRatio <= (bossFloor ? 0.7 : 0.55) || state.incoming >= state.hp)) {
        return { index, priority: 100, type };
      }
      if (/磐石药水/.test(text) && state.incoming >= 12 &&
          (state.incoming >= state.hp - 12 || healthRatio <= 0.6)) {
        return { index, priority: 90, type };
      }
      if (/烈焰药水/.test(text) &&
          (bossFloor || state.enemyHp <= 15)) {
        return { index, priority: 50, type };
      }
      return { index, priority: 0 };
    }).filter(choice => choice.priority > 0).sort((a, b) => b.priority - a.priority);

    if (!choices.length) return;
    console.log('[journey] use potion: ' + JSON.stringify({
      type: choices[0].type,
      floor: state.floor,
      hp: state.hp,
      maxHp: state.maxHp,
      incoming: state.incoming,
      remaining: state.potions.map(potion => potion.text)
    }));
    await page.locator('#potionInventory .potion-chip').nth(choices[0].index).click();
    // A lethal potion starts a delayed death animation and locks the hand.
    // Stop consuming stale potion DOM entries and wait for the reward screen.
    if (await waitForCombatOutcome(page)) return;
    if (await page.locator('#dead.active').count()) return;
  }
}

async function winBattleWithVisibleControls(page, maxTurns = 30) {
  for (let turn = 0; turn < maxTurns; turn += 1) {
    await expect(page.locator('#battle')).toHaveClass(/active/);
    await useVisiblePotions(page);
    if (await waitForCombatOutcome(page)) return;

    const battleState = await page.evaluate(() => ({
      player: document.querySelector('#playerHp')?.textContent,
      enemy: document.querySelector('#enemyHp')?.textContent,
      hand: document.querySelector('#hand')?.innerText,
      energy: document.querySelector('#energy')?.textContent,
      intent: document.querySelector('#intent')?.textContent,
      playerBlock: document.querySelector('#playerBlock')?.textContent,
      enemyBlock: document.querySelector('#enemyBlock')?.textContent,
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
        if (await isVictoryScreen(page)) return;
        throw new Error('The player was defeated while using visible combat controls.');
      }
    }

    if (await waitForCombatOutcome(page)) return;
    try {
      // Reward rendering can begin before the parent screen receives its active class.
      // Bound this action so an overlay or a stuck turn lock cannot consume the full 20-minute test timeout.
      await page.locator('#endTurn').click({ timeout: 5000 });
    } catch (error) {
      if (await waitForCombatOutcome(page)) return;
      throw new Error('End-turn control did not become actionable: ' + error.message);
    }
    await page.waitForTimeout(430);
    if (await waitForCombatOutcome(page)) return;
  }

  throw new Error('Combat did not reach its reward screen within ' + maxTurns + ' turns.');
}

async function chooseVisibleReward(page) {
  const cards = page.locator('#rewardCards .reward-card:visible');
  const count = await cards.count();
  console.log('[journey] reward screen: ' + count + ' visible card choices');

  if (!count) {
    const skipReward = page.locator('#skipReward');
    await expect(skipReward).toBeVisible({ timeout: 5000 });
    await expect(skipReward).toBeEnabled({ timeout: 5000 });
    console.log('[journey] continuing through the visible reward action');
    await skipReward.click({ timeout: 10000, force: true });
  } else {
    const health = await page.evaluate(() => {
      const match = document.querySelector('#hpTop')?.textContent?.match(/(\d+)\/(\d+)/);
      return match ? { hp: Number(match[1]), maxHp: Number(match[2]) } : { hp: 1, maxHp: 1 };
    });
    const scores = await cards.evaluateAll((elements, state) => elements.map(element => {
      const text = element.innerText;
      const value = pattern => {
        const match = text.match(pattern);
        return match ? Number(match[1]) : 0;
      };
      const damage = value(/造成\s*(\d+)\s*点伤害/);
      const burn = value(/施加\s*(\d+)\s*点灼烧/);
      const draw = value(/抽\s*(\d+)\s*张牌/);
      const heal = value(/恢复\s*(\d+)\s*点生命/);
      const block = value(/获得\s*(\d+)\s*点格挡/);
      const strength = value(/获得\s*(\d+)\s*点力量/);
      const vulnerable = value(/易伤\s*(\d+)/);
      const ratio = state.maxHp ? state.hp / state.maxHp : 1;
      return damage * 2.4 + burn * 2.2 + draw * 4.5 +
        heal * (ratio <= 0.3 ? 5 : ratio <= 0.6 ? 3 : 1.5) +
        block * (ratio <= 0.3 ? 4 : ratio <= 0.6 ? 2.5 : 1.5) +
        strength * 8 + vulnerable * 8;
    }), health);
    const bestIndex = scores.indexOf(Math.max(...scores));
    const selectedCard = cards.nth(bestIndex);
    await expect(selectedCard).toBeVisible({ timeout: 5000 });
    console.log('[journey] selecting reward card ' + bestIndex + ' of ' + count);
    // click() performs its own scrolling. Avoid an unbounded separate stability wait:
    // reward cards can be inside an animated screen transition.
    await selectedCard.click({ timeout: 10000, force: true });
  }

  // Ordinary rewards return to the map; the fourth-act boss reward opens victory.
  await expect.poll(async () => (
    await page.locator('#map.active').count() ||
    await page.locator('#dead.active').count()
  ), { timeout: 10000, message: 'Reward action did not leave the reward screen.' }).toBeTruthy();

  if (await page.locator('#dead.active').count() && !(await isVictoryScreen(page))) {
    throw new Error('Reward action ended the expedition without a victory state.');
  }
}

async function completeVisibleRouteNode(page) {
  await expect(page.locator('#map')).toHaveClass(/active/);
  const availableNodes = page.locator('#routeMap .route-node.available');
  const routeStats = await page.evaluate(() => {
    const hp = document.querySelector('#hpTop')?.textContent?.match(/(\d+)\/(\d+)/);
    return {
      hp: hp ? Number(hp[1]) : 0,
      maxHp: hp ? Number(hp[2]) : 1,
      gold: Number(document.querySelector('#goldTop')?.textContent?.match(/(\d+)/)?.[1] || 0),
      potions: document.querySelectorAll('#potionInventory .potion-chip').length
    };
  });
  let node = availableNodes.first();
  let bestRouteScore = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < await availableNodes.count(); index += 1) {
    const candidate = availableNodes.nth(index);
    const classes = (await candidate.getAttribute('class')) || '';
    let score = 10;
    if (classes.includes('rest')) score = routeStats.maxHp - routeStats.hp >= 8 ? 120 + routeStats.maxHp - routeStats.hp : 5;
    else if (classes.includes('shop')) score = routeStats.gold >= 35 && (routeStats.potions < 2 || routeStats.maxHp - routeStats.hp >= 8) ? 100 : 35;
    else if (classes.includes('treasure')) score = 90;
    else if (classes.includes('event')) score = 75;
    else if (classes.includes('combat')) score = 20;
    else if (classes.includes('elite')) score = 5;
    if (score > bestRouteScore) {
      bestRouteScore = score;
      node = candidate;
    }
  }
  await expect(node).toBeVisible();
  const nodeClass = (await node.getAttribute('class')) || '';
  console.log('[journey] selecting route node: ' + nodeClass);
  await node.click();

  if (nodeClass.includes('combat') || nodeClass.includes('elite') || nodeClass.includes('boss')) {
    await expect(page.locator('#battle')).toHaveClass(/active/);
    await winBattleWithVisibleControls(page);
    if (await isVictoryScreen(page)) return;
    console.log('[journey] battle won, selecting reward');
    await expect(page.locator('#reward')).toHaveClass(/active/);
    await chooseVisibleReward(page);
  } else if (nodeClass.includes('rest')) {
    await expect(page.locator('#camp')).toHaveClass(/active/);
    await page.locator('#campRest').click();
  } else if (nodeClass.includes('shop')) {
    await expect(page.locator('#shop')).toHaveClass(/active/);
    const health = await page.locator('#hpTop').textContent();
    const hp = health?.match(/(\d+)\/(\d+)/);
    const goldText = await page.locator('#shopGold').textContent();
    const gold = Number(goldText?.match(/(\d+)/)?.[1] || 0);
    const missingHp = hp ? Number(hp[2]) - Number(hp[1]) : 0;
    const potionCount = await page.locator('#potionInventory .potion-chip').count();
    if (gold >= 45 && potionCount === 0) {
      const potionService = page.locator('#shopServices button').filter({ hasText: '购买随机药水' });
      if (await potionService.count() && await potionService.isEnabled()) await potionService.click();
    } else if (gold >= 35 && missingHp >= 8) {
      const healService = page.locator('#shopServices button').filter({ hasText: '恢复 20 点生命' });
      if (await healService.count() && await healService.isEnabled()) await healService.click();
    }
    await page.locator('#shopBack').click();
  } else if (nodeClass.includes('event')) {
    await expect(page.locator('#event')).toHaveClass(/active/);
    const footnote = await page.locator('#eventFootnote').textContent();
    const potionCount = Number(footnote?.match(/药水\s*(\d+)\//)?.[1] || 0);
    const choices = page.locator('#eventChoices .event-choice:not([disabled])');
    await expect(choices.first()).toBeVisible();
    const scores = await choices.evaluateAll((elements, potions) => elements.map(element => {
      const text = element.innerText;
      let score = 0;
      if (/恢复\s*\d+\s*点生命|吸收星火/.test(text)) score += 120;
      if (/获得.*药水|交换补给/.test(text)) score += potions < 2 ? 45 : 0;
      if (/获得.*遗物/.test(text)) score += 30;
      if (/获得.*卡牌|秘传卡牌|稀有卡牌/.test(text)) score += 22;
      if (/获得\s*\d+\s*(枚)?金币/.test(text)) score += 18;
      if (/失去\s*\d+\s*点生命|以血换取|接受力量/.test(text)) score -= 80;
      if (/支付\s*\d+\s*金币/.test(text)) score -= 12;
      return score;
    }), potionCount);
    const bestIndex = scores.indexOf(Math.max(...scores));
    await choices.nth(bestIndex).click();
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
