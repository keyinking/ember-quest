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

async function continueSavedBattle(page) {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.occupied .profile-continue').first().click();
  await page.locator('#selectSlot').click();
}

test('a pending enemy action resumes once after reload and stays committed after another reload', async ({ page }) => {
  await startBattle(page);
  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.state.hp = 50;
    debug.state.combat.block = 0;
    debug.enemy.intentType = 'attack';
    debug.enemy.damage = 9;
    debug.save();
    debug.endTurn();
  });

  // Reload before the 360ms presentation delay resolves the enemy action.
  await page.reload();
  await continueSavedBattle(page);
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect.poll(() => page.evaluate(() => ({
    hp: window.EmberQuestDebug.state.hp,
    turn: window.EmberQuestDebug.state.combat.turn,
    pending: window.EmberQuestDebug.state.combat.turnResolution
  }))).toEqual({ hp: 41, turn: 2, pending: null });

  // A second reload must not apply the already committed action again.
  await page.reload();
  await continueSavedBattle(page);
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect.poll(() => page.evaluate(() => ({
    hp: window.EmberQuestDebug.state.hp,
    turn: window.EmberQuestDebug.state.combat.turn,
    pending: window.EmberQuestDebug.state.combat.turnResolution
  }))).toEqual({ hp: 41, turn: 2, pending: null });
});

test('enemy sprites share a ground baseline and show idle, attack, hit and death animation states', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await startBattle(page);

  const initial = await page.evaluate(() => {
    const player = document.querySelector('#playerArt').getBoundingClientRect();
    const enemy = document.querySelector('#enemyArt').getBoundingClientRect();
    const sceneElement = document.querySelector('#battleScene');
    const scene = sceneElement.getBoundingClientRect();
    const intentElement = document.querySelector('#intent');
    const intent = intentElement.getBoundingClientRect();
    const intentStyle = getComputedStyle(intentElement);
    return {
      baselineDifference: Math.abs(player.bottom - enemy.bottom),
      intentInsideScene: sceneElement.contains(intentElement)
        && intent.top >= scene.top
        && intent.bottom <= scene.bottom
        && intent.left >= scene.left
        && intent.right <= scene.right,
      intentVisible: intentStyle.display !== 'none'
        && intentStyle.visibility !== 'hidden'
        && intentElement.textContent.trim().length > 0,
      intentPosition: intentStyle.position,
      intentParentId: intentElement.parentElement?.id,
      idleAnimation: getComputedStyle(document.querySelector('#enemyArt')).animationName
    };
  });
  expect(initial.baselineDifference).toBeLessThanOrEqual(1);
  expect(initial.intentInsideScene).toBe(true);
  expect(initial.intentVisible).toBe(true);
  expect(initial.intentParentId).toBe('enemyIntentSlot');
  expect(initial.intentPosition).toBe('static');
  expect(initial.idleAnimation).toBe('monsterIdle');

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.enemy.intentType = 'attack';
    debug.enemy.damage = 2;
    debug.save();
    debug.endTurn();
  });
  await expect.poll(() => page.locator('#enemyFighter').evaluate(element => ({
    active: element.classList.contains('enemy-attacking'),
    animation: getComputedStyle(document.querySelector('#enemyArt')).animationName
  }))).toEqual({ active: true, animation: 'monsterAttackLunge' });
  await expect.poll(() => page.evaluate(() => window.EmberQuestDebug.state.combat.turn)).toBe(2);

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.enemy.hp = 100;
    debug.enemy.maxHp = 100;
    debug.state.combat.energy = 3;
    debug.state.combat.hand = ['strike'];
    debug.renderBattle();
    debug.save();
  });
  await page.locator('#hand .card').first().click();
  await expect.poll(() => page.locator('#enemyFighter').evaluate(element => ({
    active: element.classList.contains('enemy-hit'),
    animation: getComputedStyle(document.querySelector('#enemyArt')).animationName
  }))).toEqual({ active: true, animation: 'monsterHit' });

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.enemy.hp = 1;
    debug.enemy.maxHp = 1;
    debug.enemy.block = 0;
    debug.state.combat.energy = 3;
    debug.state.combat.hand = ['strike'];
    debug.renderBattle();
    debug.save();
  });
  await page.locator('#hand .card').first().click();
  await expect.poll(() => page.locator('#enemyFighter').evaluate(element => ({
    active: element.classList.contains('enemy-defeated'),
    animation: getComputedStyle(document.querySelector('#enemyArt')).animationName
  }))).toEqual({ active: true, animation: 'monsterDeath' });
  await expect(page.locator('#reward')).toHaveClass(/active/);
  await expect.poll(() => page.evaluate(() => window.EmberQuestDebug.state.wins)).toBe(1);
});

test('a death animation interrupted by reload resumes the same victory and reward screen once', async ({ page }) => {
  await startBattle(page);
  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.enemy.hp = 0;
    debug.save();
    debug.state.combat.victoryPending = true;
    debug.save();
  });

  await page.reload();
  await continueSavedBattle(page);
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect(page.locator('#reward')).toHaveClass(/active/, { timeout: 5000 });
  await expect.poll(() => page.evaluate(() => window.EmberQuestDebug.state.wins)).toBe(1);

  // The persisted reward payload restores the same choice without awarding twice.
  await page.reload();
  await continueSavedBattle(page);
  await expect(page.locator('#reward')).toHaveClass(/active/);
  await expect.poll(() => page.evaluate(() => ({
    wins: window.EmberQuestDebug.state.wins,
    hasPendingRewards: Boolean(window.EmberQuestDebug.state.pendingRewards)
  }))).toEqual({ wins: 1, hasPendingRewards: true });
});
