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


test('combatants share one ground line and the enemy intent is anchored above its head', async ({ page }) => {
  await startBattle(page);
  const result = await page.evaluate(() => {
    const player = document.querySelector('#battle .fighter.player');
    const enemy = document.querySelector('#enemyFighter');
    const playerArt = player.querySelector('.fighter-art').getBoundingClientRect();
    const enemyArt = enemy.querySelector('.fighter-art').getBoundingClientRect();
    const scene = document.querySelector('#battleScene').getBoundingClientRect();
    const intentNode = document.querySelector('#intent');
    const intent = intentNode.getBoundingClientRect();
    const artStyle = getComputedStyle(enemy.querySelector('.fighter-art'));
    return {
      playerBottom: playerArt.bottom,
      enemyBottom: enemyArt.bottom,
      sceneTop: scene.top,
      sceneBottom: scene.bottom,
      intentTop: intent.top,
      intentBottom: intent.bottom,
      intentCenter: intent.left + intent.width / 2,
      enemyArtCenter: enemyArt.left + enemyArt.width / 2,
      intentDisplay: getComputedStyle(intentNode).display,
      intentText: intentNode.textContent.trim(),
      intentParentId: intentNode.parentElement?.id,\n      intentSlotHeight: document.querySelector('#enemyIntentSlot').getBoundingClientRect().height,
      enemyArtTop: enemyArt.top,
      animationName: artStyle.animationName,
      animationDuration: artStyle.animationDuration
    };
  });
  expect(Math.abs(result.playerBottom - result.enemyBottom)).toBeLessThanOrEqual(2);
  expect(result.intentDisplay).not.toBe('none');
  expect(result.intentText.length).toBeGreaterThan(0);
  expect(result.intentParentId).toBe('enemyIntentSlot');\n  expect(result.intentSlotHeight).toBeGreaterThanOrEqual(36);
  expect(result.intentTop).toBeGreaterThanOrEqual(result.sceneTop);
  expect(result.intentBottom + 8).toBeLessThan(result.enemyArtTop);
  expect(Math.abs(result.intentCenter - result.enemyArtCenter)).toBeLessThanOrEqual(4);
  expect(result.intentBottom).toBeLessThan(result.sceneBottom);
  expect(result.animationName).toBe('monsterIdle');
  expect(parseFloat(result.animationDuration)).toBeGreaterThan(1);

  // Check the full idle-animation cycle, not just one arbitrary frame.
  // The intent badge must stay clear while the sprite bobs upward.
  for (const animationTime of [0, 812, 1595, 2262]) {
    await page.locator('#enemyArt').evaluate((node, time) => {
      const idle = node.getAnimations().find(animation => animation.animationName === 'monsterIdle');
      if (idle) idle.currentTime = time;
    }, animationTime);
    await page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    ));
    const gap = await page.evaluate(() => {
      const intent = document.querySelector('#intent').getBoundingClientRect();
      const art = document.querySelector('#enemyArt').getBoundingClientRect();
      return art.top - intent.bottom;
    });
    expect(gap).toBeGreaterThanOrEqual(8);
  }
});

test('enemy idle motion respects reduced motion preference', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startBattle(page);
  const art = page.locator('#enemyFighter .fighter-art');
  await expect(art).toHaveCSS('animation-name', 'monsterIdle');
  const duration = await art.evaluate(node => parseFloat(getComputedStyle(node).animationDuration));
  expect(duration).toBeLessThan(0.001);
});
