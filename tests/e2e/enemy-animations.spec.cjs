'use strict';
const { test, expect } = require('@playwright/test');

async function startBattle(page) {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
}

test('pixel monsters idle, perform intent-specific actions, react to hits and play a defeat animation', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await startBattle(page);

  const enemyArt = page.locator('#enemyFighter .fighter-art');
  await expect(enemyArt).toBeVisible();
  const idleAnimation = await enemyArt.evaluate(node => getComputedStyle(node).animationName);
  expect(idleAnimation).toBe('monsterIdle');

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    const attackId = Object.keys(debug.data.CARD).find(id => {
      const card = debug.data.CARD[id];
      return card.type === '攻击' && card.damage > 0 && card.cost <= 3;
    });
    if (!attackId) throw new Error('No playable attack card was found');
    window.__testAttackId = attackId;
    debug.enemy.hp = 999;
    debug.enemy.maxHp = 999;
    debug.enemy.block = 0;
    debug.state.combat.hand = [attackId];
    debug.state.combat.energy = 3;
    debug.renderBattle();
    debug.save();
  });

  await page.locator('#hand .card').first().click();
  await expect(page.locator('#enemyFighter')).toHaveClass(/enemy-hit/);
  const hitAnimation = await enemyArt.evaluate(node => getComputedStyle(node).animationName);
  expect(hitAnimation).toBe('monsterHit');
  await expect(page.locator('#enemyFighter')).not.toHaveClass(/enemy-hit/);

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.enemy.intentType = 'attack';
    debug.enemy.damage = 5;
    debug.renderBattle();
    debug.save();
  });
  await page.locator('#endTurn').click();
  await expect(page.locator('#enemyFighter')).toHaveClass(/enemy-attacking/);
  const attackAnimation = await enemyArt.evaluate(node => getComputedStyle(node).animationName);
  expect(attackAnimation).toBe('monsterAttackLunge');
  await expect(page.locator('#turnNo')).toHaveText('2');
  await expect(page.locator('#enemyFighter')).not.toHaveClass(/enemy-attacking/);

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.enemy.hp = 1;
    debug.enemy.block = 0;
    debug.state.combat.hand = [window.__testAttackId];
    debug.state.combat.energy = 3;
    debug.renderBattle();
    debug.save();
  });
  await page.locator('#hand .card').first().click();
  await expect(page.locator('#enemyFighter')).toHaveClass(/enemy-defeated/);
  const deathAnimation = await enemyArt.evaluate(node => getComputedStyle(node).animationName);
  expect(deathAnimation).toBe('monsterDeath');
  await expect(page.locator('#reward')).toHaveClass(/active/);
  expect(pageErrors).toEqual([]);
});

test('a lethal fire potion plays the monster death animation and opens rewards without another action', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await startBattle(page);

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.enemy.hp = 12;
    debug.enemy.block = 0;
    debug.state.potions = ['fire'];
    debug.renderBattle();
    debug.save();
  });

  await expect(page.locator('#potionInventory .potion-chip')).toHaveCount(1);
  await page.locator('#potionInventory .potion-chip').click();

  await expect(page.locator('#enemyHp')).toContainText('生命 0/');
  await expect(page.locator('#enemyFighter')).toHaveClass(/enemy-defeated/);
  await expect(page.locator('#endTurn')).toBeDisabled();
  await expect(page.locator('#reward')).toHaveClass(/active/);
  expect(pageErrors).toEqual([]);
});


test('combatants share one ground line while the enemy intent stays fixed as the sprite animates', async ({ page }) => {
  await startBattle(page);
  const initial = await page.evaluate(() => {
    const player = document.querySelector('#battle .fighter.player');
    const enemy = document.querySelector('#enemyFighter');
    const playerArt = player.querySelector('.fighter-art').getBoundingClientRect();
    const enemyArt = enemy.querySelector('.fighter-art').getBoundingClientRect();
    const scene = document.querySelector('#battleScene').getBoundingClientRect();
    const slotNode = document.querySelector('#enemyIntentSlot');
    const slot = slotNode.getBoundingClientRect();
    const intentNode = document.querySelector('#intent');
    const intent = intentNode.getBoundingClientRect();
    return {
      playerBottom: playerArt.bottom,
      enemyBottom: enemyArt.bottom,
      sceneTop: scene.top,
      sceneBottom: scene.bottom,
      slotTop: slot.top,
      slotLeft: slot.left,
      slotRight: slot.right,
      slotBottom: slot.bottom,
      intentTop: intent.top,
      intentBottom: intent.bottom,
      enemyArtTop: enemyArt.top,
      intentCenter: intent.left + intent.width / 2,
      enemyCenter: enemyArt.left + enemyArt.width / 2,
      intentDisplay: getComputedStyle(intentNode).display,
      intentText: intentNode.textContent.trim(),
      intentParentId: intentNode.parentElement?.id,
      slotPosition: getComputedStyle(slotNode).position,
      animationName: getComputedStyle(enemy.querySelector('.fighter-art')).animationName,
      animationDuration: getComputedStyle(enemy.querySelector('.fighter-art')).animationDuration
    };
  });
  expect(Math.abs(initial.playerBottom - initial.enemyBottom)).toBeLessThanOrEqual(2);
  expect(initial.intentDisplay).not.toBe('none');
  expect(initial.intentText.length).toBeGreaterThan(0);
  expect(initial.intentParentId).toBe('enemyIntentSlot');
  expect(initial.slotPosition).toBe('absolute');
  expect(initial.slotTop).toBeGreaterThanOrEqual(initial.sceneTop);
  expect(initial.slotBottom).toBeLessThan(initial.sceneBottom);
  expect(initial.intentTop).toBeGreaterThanOrEqual(initial.sceneTop);
  expect(initial.intentBottom).toBeLessThan(initial.sceneBottom);
  expect(initial.intentBottom + 6).toBeLessThanOrEqual(initial.enemyArtTop);
  expect(Math.abs(initial.intentCenter - initial.enemyCenter)).toBeLessThanOrEqual(4);
  expect(initial.animationName).toBe('monsterIdle');
  expect(parseFloat(initial.animationDuration)).toBeGreaterThan(1);

  // The intent is a fixed UI anchor; only the sprite's visual transform may move.
  const samples = [];
  for (const animationTime of [0, 812, 1595, 2262]) {
    await page.locator('#enemyFighter .fighter-art').evaluate((node, time) => {
      const idle = node.getAnimations().find(animation => animation.animationName === 'monsterIdle');
      if (idle) idle.currentTime = time;
    }, animationTime);
    await page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    ));
    samples.push(await page.evaluate(() => {
      const fighter = document.querySelector('#enemyFighter').getBoundingClientRect();
      const slot = document.querySelector('#enemyIntentSlot').getBoundingClientRect();
      const intent = document.querySelector('#intent').getBoundingClientRect();
      const art = document.querySelector('#enemyFighter .fighter-art').getBoundingClientRect();
      return {
        slotTop: slot.top - fighter.top,
        slotLeft: slot.left - fighter.left,
        intentTop: intent.top - fighter.top,
        intentLeft: intent.left - fighter.left,
        artTop: art.top - fighter.top
      };
    }));
  }
  const maxDrift = key => Math.max(...samples.map(sample => sample[key])) - Math.min(...samples.map(sample => sample[key]));
  expect(maxDrift('slotTop')).toBeLessThanOrEqual(1);
  expect(maxDrift('slotLeft')).toBeLessThanOrEqual(1);
  expect(maxDrift('intentTop')).toBeLessThanOrEqual(1);
  expect(maxDrift('intentLeft')).toBeLessThanOrEqual(1);
  expect(Math.max(...samples.map(sample => sample.artTop)) - Math.min(...samples.map(sample => sample.artTop))).toBeGreaterThan(1);
});

test('enemy idle motion respects reduced motion preference', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startBattle(page);
  const art = page.locator('#enemyFighter .fighter-art');
  await expect(art).toHaveCSS('animation-name', 'monsterIdle');
  const duration = await art.evaluate(node => parseFloat(getComputedStyle(node).animationDuration));
  expect(duration).toBeLessThan(0.001);
});
