'use strict';
const { test, expect } = require('@playwright/test');

test('all playable heroes and enemies load pixel-art character portraits', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/');
  expect(pageErrors).toEqual([]);
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await expect(page.locator('#characters')).toHaveClass(/active/);
  await expect(page.locator('#characterChoices .character-art .character-portrait')).toHaveCount(2);

  await page.waitForFunction(() => [...document.querySelectorAll('#characterChoices .character-art .character-portrait')].every(node => {
    const image = node.querySelector('.character-sprite-image');
    return image?.complete && image.naturalWidth > 0 && image.naturalHeight > 0;
  }));

  const heroPortraits = await page.locator('#characterChoices .character-art .character-portrait').evaluateAll(nodes =>
    nodes.map(node => {
      const image = node.querySelector('.character-sprite-image');
      return {
        className: node.className,
        label: node.getAttribute('aria-label'),
        src: image?.getAttribute('src'),
        complete: image?.complete,
        naturalWidth: image?.naturalWidth,
        naturalHeight: image?.naturalHeight,
        pixelSprite: image?.classList.contains('pixel-sprite'),
        imageRendering: image ? getComputedStyle(image).imageRendering : null,
        width: node.getBoundingClientRect().width,
        height: node.getBoundingClientRect().height
      };
    })
  );
  expect(heroPortraits.map(item => item.className)).toEqual([
    'character-portrait portrait-hero-knight',
    'character-portrait portrait-hero-witch'
  ]);
  expect(heroPortraits.every(item => item.complete && item.naturalWidth > 0 && item.naturalHeight > 0 &&
    item.pixelSprite && item.imageRendering === 'pixelated' && item.label && item.width > 150 && item.height > 150)).toBe(true);
  expect(heroPortraits.map(item => item.src)).toEqual([
    './assets/characters/ash-knight.png',
    './assets/characters/witch-pixel.png'
  ]);

  await page.evaluate(() => Promise.all([
    './assets/characters/tree-pixel.png',
    './assets/characters/wolf-pixel.png',
    './assets/characters/tomb-knight.png',
    './assets/characters/warlock-pixel.png'
  ].map(src => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = resolve;
    image.onerror = () => reject(new Error(src + ' failed to load'));
    image.src = src;
  }))));

  const enemyPortraits = await page.evaluate(() => {
    const kinds = ['tree', 'wolf', 'knight', 'warlock'];
    return kinds.map(kind => {
      const host = document.createElement('div');
      host.className = 'character-art';
      host.innerHTML = window.EmberQuestDebug.enemyArt(kind);
      const node = host.firstElementChild;
      document.body.appendChild(host);
      const image = node.querySelector('.character-sprite-image');
      const result = {
        kind,
        className: node.className,
        label: node.getAttribute('aria-label'),
        src: image?.getAttribute('src'),
        complete: image?.complete,
        naturalWidth: image?.naturalWidth,
        naturalHeight: image?.naturalHeight,
        pixelSprite: image?.classList.contains('pixel-sprite'),
        imageRendering: image ? getComputedStyle(image).imageRendering : null,
        width: node.getBoundingClientRect().width,
        height: node.getBoundingClientRect().height
      };
      host.remove();
      return result;
    });
  });
  expect(enemyPortraits.map(item => item.className)).toEqual([
    'character-portrait portrait-tree',
    'character-portrait portrait-wolf',
    'character-portrait portrait-enemy-knight',
    'character-portrait portrait-warlock'
  ]);
  expect(enemyPortraits.every(item => item.complete && item.naturalWidth > 0 && item.naturalHeight > 0 &&
    item.pixelSprite && item.imageRendering === 'pixelated' && item.label && item.width > 150 && item.height > 150)).toBe(true);
  expect(enemyPortraits.map(item => item.src)).toEqual([
    './assets/characters/tree-pixel.png',
    './assets/characters/wolf-pixel.png',
    './assets/characters/tomb-knight.png',
    './assets/characters/warlock-pixel.png'
  ]);

  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect(page.locator('#playerArt .character-portrait')).toHaveCount(1);
  await expect(page.locator('#enemyArt .character-portrait')).toHaveCount(1);
  await page.waitForFunction(() => {
    const image = document.querySelector('#battleScene .pixel-arena-bg');
    return image?.complete && image.naturalWidth > 0;
  });
  const arenaLoaded = await page.locator('#battleScene .pixel-arena-bg').evaluate(image => ({
    src: image.getAttribute('src'),
    width: image.naturalWidth,
    height: image.naturalHeight
  }));
  expect(arenaLoaded.src).toBe('./assets/characters/battle-arena.png');
  expect(arenaLoaded.width).toBeGreaterThan(0);
  expect(arenaLoaded.height).toBeGreaterThan(0);

  const renderedPortraits = await page.evaluate(() => {
    const read = selector => {
      const node = document.querySelector(selector + ' .character-portrait');
      const image = node?.querySelector('.character-sprite-image');
      return {
        src: image?.currentSrc,
        complete: image?.complete,
        naturalWidth: image?.naturalWidth,
        naturalHeight: image?.naturalHeight,
        width: node?.getBoundingClientRect().width,
        height: node?.getBoundingClientRect().height
      };
    };
    return { player: read('#playerArt'), enemy: read('#enemyArt') };
  });
  for (const portrait of Object.values(renderedPortraits)) {
    expect(portrait.src).toContain('/assets/characters/');
    expect(portrait.complete).toBe(true);
    expect(portrait.naturalWidth).toBeGreaterThan(0);
    expect(portrait.naturalHeight).toBeGreaterThan(0);
  }
  expect(renderedPortraits.player.height).toBeGreaterThan(180);
  expect(renderedPortraits.enemy.height).toBeGreaterThan(180);
  expect(pageErrors).toEqual([]);
});

test('Build 3.0 end turn resolves enemy attack and advances consecutive turns', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page.locator('#title')).toHaveClass(/active/);
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await expect(page.locator('#characters')).toHaveClass(/active/);
  await page.locator('#confirmCharacter').click();
  await expect(page.locator('#map')).toHaveClass(/active/);

  // Floor one is guaranteed to be a combat node.
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  const startingHp = await page.evaluate(() => window.EmberQuestDebug.state.hp);
  const forceAttack = async () => {
    await page.evaluate(() => {
      window.EmberQuestDebug.enemy.intentType = 'attack';
      window.EmberQuestDebug.enemy.damage = 9;
      window.EmberQuestDebug.state.combat.block = 0;
      window.EmberQuestDebug.renderBattle();
      window.EmberQuestDebug.save();
    });
    await expect(page.locator('#intent')).toContainText('攻击 9 点');
  };

  await forceAttack();
  await page.locator('#endTurn').click();
  await expect(page.locator('#turnNo')).toHaveText('2');
  await expect(page.locator('#playerHp')).toContainText(`生命 ${startingHp - 9}/`);

  let state = await page.evaluate(() => ({
    hp: window.EmberQuestDebug.state.hp,
    turn: window.EmberQuestDebug.state.combat.turn,
    block: window.EmberQuestDebug.state.combat.block
  }));
  expect(state).toEqual({ hp: startingHp - 9, turn: 2, block: 0 });

  await page.waitForFunction(() => !window.EmberQuestDebug.cardActionBusy);
  await forceAttack();
  await page.locator('#endTurn').click();
  await expect(page.locator('#turnNo')).toHaveText('3');
  await expect(page.locator('#playerHp')).toContainText(`生命 ${startingHp - 18}/`);

  state = await page.evaluate(() => ({
    hp: window.EmberQuestDebug.state.hp,
    turn: window.EmberQuestDebug.state.combat.turn,
    block: window.EmberQuestDebug.state.combat.block
  }));
  expect(state).toEqual({ hp: startingHp - 18, turn: 3, block: 0 });
  expect(pageErrors).toEqual([]);
});

test('combat exposes tactical energy and inspectable draw/discard piles; block expires between turns', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect(page.locator('#energyOrbs .energy-orb')).toHaveCount(3);
  await expect(page.locator('#drawCount')).toHaveText('5');

  await page.locator('#drawPileBtn').click();
  await expect(page.locator('#pileModal')).toBeVisible();
  await expect(page.locator('#pileTitle')).toContainText('抽牌堆');
  await expect(page.locator('#pileCards .pile-card')).toHaveCount(5);
  await page.locator('#closePileModal').click();
  await expect(page.locator('#pileModal')).toBeHidden();

  await page.evaluate(() => {
    window.EmberQuestDebug.state.combat.block = 20;
    window.EmberQuestDebug.enemy.intentType = 'defend';
    window.EmberQuestDebug.renderBattle();
    window.EmberQuestDebug.save();
  });
  await page.locator('#endTurn').click();
  await expect(page.locator('#turnNo')).toHaveText('2');
  const state = await page.evaluate(() => ({
    block: window.EmberQuestDebug.state.combat.block,
    turn: window.EmberQuestDebug.state.combat.turn,
    energy: window.EmberQuestDebug.state.combat.energy,
    hand: window.EmberQuestDebug.state.combat.hand.length
  }));
  expect(state).toEqual({ block: 0, turn: 2, energy: 3, hand: 5 });
});


test('game content data loads from the dedicated data module', async ({ page }) => {
  await page.goto('/');
  const data = await page.evaluate(() => ({
    cardCount: Object.keys(window.EmberQuestDebug.data.CARD).length,
    heroIds: Object.keys(window.EmberQuestDebug.data.HEROES).sort(),
    enemyCount: window.EmberQuestDebug.data.ENEMIES.length,
    baseCardCount: Object.keys(window.EmberQuestDebug.data.BASE_CARD_DATA).length
  }));
  expect(data.cardCount).toBeGreaterThan(20);
  expect(data.baseCardCount).toBeGreaterThan(20);
  expect(data.heroIds).toEqual(['knight', 'witch']);
  expect(data.enemyCount).toBeGreaterThanOrEqual(4);
});


test('save service persists and restores the active run without changing the save key', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  const before = await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('emberQuestRunSlot_v1_' + localStorage.getItem('emberQuestActiveSaveSlot_v1')));
    return { hasSave: window.EmberQuestDebug.hasSave(), hp: saved.game.hp, hero: saved.game.hero };
  });
  expect(before.hasSave).toBe(true);
  await page.evaluate(() => { window.EmberQuestDebug.state.hp = 1; window.EmberQuestDebug.save(); });
  await page.evaluate(() => { window.EmberQuestDebug.state.hp = 2; window.EmberQuestDebug.load(); });
  const after = await page.evaluate(() => ({ hp: window.EmberQuestDebug.state.hp, hasSave: window.EmberQuestDebug.hasSave() }));
  expect(after).toEqual({ hp: 1, hasSave: true });
});


test('route system generates connected four-act progress and enforces node completion', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(() => {
    const { buildRoute, canSelectNode, completeNode } = window.EmberQuestDebug.route;
    const route = buildRoute({ random: () => 0.5 });
    const bossFloors = route.filter(row => row.nodes.some(node => node.type === 'boss')).map(row => row.floor);
    const linksStayOnNextFloor = route.slice(0, -1).every(row =>
      row.nodes.every(node => node.links.every(id =>
        route[row.floor].nodes.some(next => next.id === id)
      ))
    );
    const state = { route, routeStep: 0, floor: 1 };
    const first = route[0].nodes[0];
    const allowedBefore = canSelectNode(state, first);
    const progress = completeNode(state, first);
    return {
      floors: route.length,
      bossFloors,
      linksStayOnNextFloor,
      allowedBefore,
      completed: first.done,
      routeStep: state.routeStep,
      floor: state.floor,
      finalBossAtActFour: progress.finalBoss
    };
  });
  expect(result).toEqual({
    floors: 60,
    bossFloors: [15, 30, 45, 60],
    linksStayOnNextFloor: true,
    allowedBefore: true,
    completed: true,
    routeStep: 1,
    floor: 2,
    finalBossAtActFour: false
  });
});


test('combat rules resolve cards, draw recycling, enemy intent, block and counter damage', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(() => {
    const rules = window.EmberQuestDebug.combatRules;
    const combat = { draw: [], discard: ['a', 'b', 'c'], hand: [], strength: 2, spellUsed: false, block: 4, counter: 3 };
    rules.drawCards(combat, 2, () => 0);
    const spell = rules.calculateCardDamage({ card: { damage: 5, type: '法术' }, hero: 'witch', combat });
    const target = { hp: 50, block: 4, vulnerable: 1 };
    const dealt = rules.applyDamage(target, 10);
    const enemy = { hp: 50, block: 0, vulnerable: 1, burn: 0, intentType: 'attack', damage: 9, nextAttackBonus: 0 };
    const turnCombat = { block: 4, counter: 3 };
    const turn = rules.resolveEnemyTurn({ enemy, combat: turnCombat, playerHp: 20 });
    const defender = { hp: 20, block: 0, vulnerable: 0, burn: 0, intentType: 'defend', damage: 0 };
    const defend = rules.resolveEnemyTurn({ enemy: defender, combat: { block: 0, counter: 5 }, playerHp: 20 });
    return {
      recycled: combat.draw.length,
      hand: combat.hand.length,
      discard: combat.discard.length,
      spell,
      damage: { blocked: dealt.blocked, hit: dealt.hit, hp: target.hp },
      enemyTurn: { playerHp: turn.playerHp, blocked: turn.blocked, damage: turn.playerDamage, counterHit: turn.counter.hit, enemyHp: enemy.hp, vulnerable: enemy.vulnerable },
      defendCounter: defend.counter,
      defendBlock: defender.block
    };
  });
  expect(result).toEqual({
    recycled: 1,
    hand: 2,
    discard: 0,
    spell: { damage: 7, damageBeforeWeakness: 7, resonance: true, weakened: false },
    damage: { blocked: 4, hit: 11, hp: 39 },
    enemyTurn: { playerHp: 15, blocked: 4, damage: 5, counterHit: 5, enemyHp: 45, vulnerable: 0 },
    defendCounter: null,
    defendBlock: 9
  });
});


test('reward, shop, camp and event systems apply state changes through explicit rules', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(() => {
    const cards = {
      strike: { name: 'Strike', type: '攻击', rarity: 'common' },
      guard: { name: 'Guard', type: '技能', rarity: 'common' },
      spark: { name: 'Spark', type: '法术', rarity: 'uncommon' },
      rare: { name: 'Rare', type: '法术', rarity: 'rare' },
      strikePlus: { name: 'Strike+', type: '攻击', rarity: 'common', upgraded: true }
    };
    const relics = { compass: { name: 'Compass' }, heart: { name: 'Heart' } };
    const potions = { heal: { name: 'Heal' } };
    const rewards = window.EmberQuestDebug.rewards.createRewardSystem({ cards, relics, potions, random: () => 0 });
    const state = { gold: 200, hp: 10, maxHp: 30, deck: ['strike', 'guard'], relics: [], potions: [], wins: 0, combat: {} };
    const stock = rewards.createShopStock(state);
    const shopPrice = stock[0].price;
    const bought = rewards.purchaseCard(state, 0);
    const healedAtCamp = rewards.rest(state);
    const service = rewards.purchaseService(state, 'heal');
    const removed = rewards.removeCard(state, 1, 60);
    const upgraded = rewards.upgradeCard(state, 0);
    const eventPool = window.EmberQuestDebug.events.createEventPool({
      getState: () => state,
      addRandomCard: (current, kind) => rewards.addRandomCard(current, kind),
      grantPotion: current => rewards.grantPotion(current),
      grantRelic: current => rewards.grantRelic(current)
    });
    state.gold = 25;
    const firstChoice = eventPool[0].choices[0];
    const eventCanApply = firstChoice.can();
    firstChoice.apply();
    state.gold = 25;
    const secondEventCardChoice = eventPool[1].choices[0];
    const secondChoiceCanApply = secondEventCardChoice.can();
    secondEventCardChoice.apply();
    return {
      shopItems: stock.length,
      shopPrice,
      bought: bought.ok,
      service: service.ok,
      removed: removed.ok,
      healedAtCamp,
      upgraded,
      eventCount: eventPool.length,
      choicesPerEvent: eventPool.every(event => event.choices.length === 3),
      eventCanApply,
      secondChoiceCanApply,
      finalGold: state.gold,
      hp: state.hp,
      deckLength: state.deck.length
    };
  });
  expect(result).toEqual({
    shopItems: 4,
    shopPrice: 35,
    bought: true,
    service: true,
    removed: true,
    healedAtCamp: 9,
    upgraded: 'strikePlus',
    eventCount: 10,
    choicesPerEvent: true,
    eventCanApply: true,
    secondChoiceCanApply: true,
    finalGold: 0,
    hp: 30,
    deckLength: 3
  });
});


test('application runs as ES modules without leaking runtime globals', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(() => ({
    moduleEntry: document.querySelector('script[type="module"][src="./src/main.js"]') !== null,
    debugApi: Boolean(window.EmberQuestDebug),
    leakedGlobals: ['s', 'enemy', 'save', 'load', 'hasSave', 'EmberQuestData', 'EmberQuestRoute', 'EmberQuestCombatRules', 'EmberQuestRewards', 'EmberQuestEvents'].filter(key => key in window)
  }));
  expect(result).toEqual({ moduleEntry: true, debugApi: true, leakedGlobals: [] });
});


test('full combat victory, reward selection and route progression complete in the browser', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.enemy.hp = 1;
    debug.enemy.maxHp = 1;
    debug.enemy.block = 0;
    debug.state.combat.hand[0] = 'strike';
    debug.renderBattle();
  });
  await page.locator('#hand .card').first().click();
  await expect(page.locator('#reward')).toHaveClass(/active/, { timeout: 5000 });
  await expect(page.locator('#rewardCards .reward-card')).toHaveCount(3);
  await page.locator('#skipReward').click();
  await expect(page.locator('#map')).toHaveClass(/active/);
  const result = await page.evaluate(() => ({
    wins: window.EmberQuestDebug.state.wins,
    routeStep: window.EmberQuestDebug.state.routeStep,
    combatCleared: window.EmberQuestDebug.state.combat === null,
    saveAvailable: window.EmberQuestDebug.hasSave()
  }));
  expect(result).toEqual({ wins: 1, routeStep: 1, combatCleared: true, saveAvailable: true });
  expect(pageErrors).toEqual([]);
});

test('shop UI purchases cards, services and removes a card through injected domain actions', async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => {
    const state = window.EmberQuestDebug.state;
    state.gold = 500;
    state.hp = 1;
    window.EmberQuestDebug.nodeScreens.openShop();
  });
  await expect(page.locator('#shop')).toHaveClass(/active/);
  await expect(page.locator('#shopCards .shop-card')).toHaveCount(4);
  const before = await page.evaluate(() => ({
    gold: window.EmberQuestDebug.state.gold,
    deck: window.EmberQuestDebug.state.deck.length
  }));
  await page.locator('#shopCards .shop-card').first().click();
  await page.locator('#shopBuySelected').click();
  await expect.poll(() => page.evaluate(() => window.EmberQuestDebug.state.deck.length)).toBe(before.deck + 1);
  await page.locator('#shopServices button').filter({ hasText: '恢复 20 点生命' }).click();
  await expect.poll(() => page.evaluate(() => window.EmberQuestDebug.state.hp)).toBeGreaterThan(1);
  const afterPurchase = await page.evaluate(() => ({
    gold: window.EmberQuestDebug.state.gold,
    deck: window.EmberQuestDebug.state.deck.length
  }));
  expect(afterPurchase.gold).toBeLessThan(before.gold);
  await page.locator('#shopServices button').filter({ hasText: '移除一张牌' }).click();
  await page.locator('#shopServices button').first().click();
  await expect.poll(() => page.evaluate(() => window.EmberQuestDebug.state.deck.length)).toBe(afterPurchase.deck - 1);
});

test('camp rest and forge screens update the run state through the UI controller', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.state.hp = 1;
    debug.nodeScreens.openCamp();
  });
  await expect(page.locator('#camp')).toHaveClass(/active/);
  await page.locator('#campRest').click();
  await expect.poll(() => page.evaluate(() => window.EmberQuestDebug.state.hp)).toBeGreaterThan(1);

  await page.evaluate(() => window.EmberQuestDebug.nodeScreens.showForgeChoices());
  await expect(page.locator('#forgeChoices .choice')).toHaveCount(10);
  await page.locator('#forgeChoices .choice').first().click();
  await expect.poll(() => page.evaluate(() => window.EmberQuestDebug.state.deck.includes('strikePlus'))).toBe(true);
});

test('random event choices render and apply an available outcome without page errors', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.evaluate(() => {
    const state = window.EmberQuestDebug.state;
    state.gold = 200;
    state.hp = state.maxHp;
    window.EmberQuestDebug.nodeScreens.showRandomEvent();
  });
  await expect(page.locator('#event')).toHaveClass(/active/);
  await expect(page.locator('#eventChoices .event-choice')).toHaveCount(3);
  const before = await page.evaluate(() => JSON.stringify({
    gold: window.EmberQuestDebug.state.gold,
    hp: window.EmberQuestDebug.state.hp,
    deck: window.EmberQuestDebug.state.deck,
    potions: window.EmberQuestDebug.state.potions
  }));
  await page.locator('#eventChoices .event-choice').last().click();
  const after = await page.evaluate(() => JSON.stringify({
    gold: window.EmberQuestDebug.state.gold,
    hp: window.EmberQuestDebug.state.hp,
    deck: window.EmberQuestDebug.state.deck,
    potions: window.EmberQuestDebug.state.potions
  }));
  expect(after).not.toBe(before);
  expect(pageErrors).toEqual([]);
});


test('route progression can complete all 60 floors and the final boss', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(() => {
    const { buildRoute, canSelectNode, completeNode } = window.EmberQuestDebug.route;
    const route = buildRoute({ random: () => 0.5 });
    const state = { route, routeStep: 0, floor: 1 };
    let finalBoss = false;
    for (let floor = 1; floor <= 60; floor += 1) {
      const node = route[floor - 1].nodes[0];
      if (!canSelectNode(state, node)) throw new Error('Floor ' + floor + ' is not reachable');
      const progress = completeNode(state, node);
      if (progress.finalBoss) finalBoss = true;
    }
    return {
      routeStep: state.routeStep,
      floor: state.floor,
      finalBoss,
      completedNodes: route.reduce((count, row) => count + row.nodes.filter(node => node.done).length, 0)
    };
  });
  expect(result).toEqual({ routeStep: 60, floor: 61, finalBoss: true, completedNodes: 60 });
});


async function enemyIsDefeated(page) {
  const text = await page.locator('#enemyHp').textContent();
  const hp = Number(text?.match(/生命\s*(-?\d+)/)?.[1] ?? 1);
  return hp <= 0;
}

async function waitForCombatOutcome(page) {
  if (await page.locator('#reward.active').count()) return true;
  if (await enemyIsDefeated(page)) {
    await expect(page.locator('#reward')).toHaveClass(/active/);
    return true;
  }
  if (await page.locator('#dead.active').count()) {
    throw new Error('The player was defeated while using only visible combat controls.');
  }
  return false;
}

async function winBattleWithVisibleControls(page) {
  for (let turn = 0; turn < 14; turn += 1) {
    await expect(page.locator('#battle')).toHaveClass(/active/);
    for (let card = 0; card < 6; card += 1) {
      const playable = page.locator('#hand .card:not(.unplayable)');
      if (await playable.count() === 0) break;
      await playable.first().click();
      await page.waitForTimeout(480);
      if (await waitForCombatOutcome(page)) return;
    }
    if (await waitForCombatOutcome(page)) return;
    await page.locator('#endTurn').click();
    await page.waitForTimeout(430);
    if (await waitForCombatOutcome(page)) return;
  }
  throw new Error('Combat did not reach the reward screen within 14 turns.');
}

test('player completes a real UI journey through combat, camp, treasure, shop, event and reload', async ({ page }) => {
  // This journey exercises several real battles and route services; allow CI enough time.
  test.setTimeout(120000);
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('dialog', dialog => dialog.accept());

  // Seed route generation so the first connected path includes every required node type.
  // Gameplay actions below still use only visible player controls.
  await page.addInitScript(() => {
    let state = 2;
    Math.random = () => {
      state = (state * 48271) % 2147483647;
      return state / 2147483647;
    };
  });

  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await expect(page.locator('#characters')).toHaveClass(/active/);
  await page.locator('#confirmCharacter').click();
  await expect(page.locator('#map')).toHaveClass(/active/);

  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await winBattleWithVisibleControls(page);
  await expect(page.locator('#reward')).toHaveClass(/active/);
  await page.locator('#skipReward').click();
  await expect(page.locator('#map')).toHaveClass(/active/);

  const visited = new Set();
  let purchasedCard = false;
  for (let floor = 2; floor <= 14 && (!(visited.has('rest') && visited.has('treasure') && visited.has('shop') && visited.has('event')) || !purchasedCard); floor += 1) {
    const availableNodes = page.locator('#routeMap .route-node.available');
    let node = availableNodes.first();
    for (let index = 0; index < await availableNodes.count(); index += 1) {
      const candidate = availableNodes.nth(index);
      const candidateClasses = (await candidate.getAttribute('class')) || '';
      if (!visited.has('treasure') && candidateClasses.includes('shop')) continue;
      if (['rest', 'treasure', 'shop', 'event'].some(type => !visited.has(type) && candidateClasses.includes(type))) {
        node = candidate;
        break;
      }
    }
    const classes = (await node.getAttribute('class')) || '';
    await node.click();

    if (classes.includes('rest')) {
      visited.add('rest');
      await expect(page.locator('#camp')).toHaveClass(/active/);
      await page.locator('#campRest').click();
    } else if (classes.includes('treasure')) {
      visited.add('treasure');
      await expect(page.locator('#map')).toHaveClass(/active/);
    } else if (classes.includes('shop')) {
      visited.add('shop');
      await expect(page.locator('#shop')).toHaveClass(/active/);
      await expect(page.locator('#shopCards .shop-card')).toHaveCount(4);
      await page.locator('#shopCards .shop-card').first().click();
      if (visited.has('treasure') && await page.locator('#shopBuySelected').isEnabled()) {
        await page.locator('#shopBuySelected').click();
        await expect(page.locator('#shopCards .shop-card').first()).toBeDisabled();
        purchasedCard = true;
      }
      await page.locator('#shopBack').click();
    } else if (classes.includes('event')) {
      visited.add('event');
      await expect(page.locator('#event')).toHaveClass(/active/);
      await expect(page.locator('#eventChoices .event-choice')).toHaveCount(3);
      await page.locator('#eventChoices .event-choice:not([disabled])').first().click();
    } else if (classes.includes('combat') || classes.includes('elite') || classes.includes('boss')) {
      await expect(page.locator('#battle')).toHaveClass(/active/);
      await winBattleWithVisibleControls(page);
      await expect(page.locator('#reward')).toHaveClass(/active/);
      await page.locator('#skipReward').click();
    } else {
      throw new Error('Unexpected route node class: ' + classes);
    }
    await expect(page.locator('#map')).toHaveClass(/active/);
  }

  expect([...visited]).toEqual(expect.arrayContaining(['rest', 'treasure', 'shop', 'event']));
  expect(purchasedCard).toBe(true);

  await page.reload();
  await expect(page.locator('#title')).toHaveClass(/active/);
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.occupied .profile-continue').first().click();
  await page.locator('#selectSlot').click();
  await expect(page.locator('#map')).toHaveClass(/active/);
  expect(pageErrors).toEqual([]);
});

test('developer card editor creates, edits, persists and deletes a custom card through its UI', async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await page.goto('/');
  await page.locator('#openDeveloper').click();
  await expect(page.locator('#developer')).toHaveClass(/active/);

  await page.locator('#devCardId').fill('qa_custom_card');
  await page.locator('#devCardName').fill('自动化测试卡');
  await page.locator('#devCardDesc').fill('通过开发者界面创建的测试卡牌。');
  await page.locator('#devCost').fill('1');
  await page.locator('#devDamage').fill('7');
  await page.locator('#devSaveCard').click();
  await expect(page.locator('#devStatus')).toContainText('已保存：自动化测试卡');
  await expect(page.locator('#devCardList button').filter({ hasText: '自动化测试卡' })).toHaveCount(1);

  await page.reload();
  await page.locator('#openDeveloper').click();
  await page.locator('#devSearch').fill('qa_custom_card');
  const customCard = page.locator('#devCardList button').filter({ hasText: '自动化测试卡' });
  await expect(customCard).toHaveCount(1);
  await customCard.click();
  await page.locator('#devCardDesc').fill('已从持久化数据重新载入并完成编辑。');
  await page.locator('#devSaveCard').click();
  await expect(page.locator('#devStatus')).toContainText('已保存：自动化测试卡');

  await page.locator('#devDeleteCard').click();
  await expect(page.locator('#devCardList button').filter({ hasText: '自动化测试卡' })).toHaveCount(0);
  await expect(page.locator('#devStatus')).toContainText('填写信息后保存新卡牌。');
});


test('combat vitality HUD keeps health and white shield bars visible and synchronized', async ({ page }) => {
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.state.combat.block = 24;
    debug.enemy.block = 18;
    debug.renderBattle();
  });

  for (const side of ['player', 'enemy']) {
    const hud = page.locator('#' + side + 'Hp').locator('xpath=..');
    await expect(hud.locator('.health')).toBeVisible();
    await expect(hud.locator('.block-meter')).toBeVisible();
    await expect(hud.locator('.block-meter.is-active span')).toBeVisible();
  }
  await expect(page.locator('#playerBlock')).toHaveText('格挡 24');
  await expect(page.locator('#enemyBlock')).toHaveText('格挡 18');

  const geometry = await page.evaluate(() => {
    const read = id => {
      const hud = document.querySelector('#' + id).parentElement;
      const scene = document.querySelector('#battle .battle-scene').getBoundingClientRect();
      const hp = hud.querySelector('.health').getBoundingClientRect();
      const shield = hud.querySelector('.block-meter').getBoundingClientRect();
      const label = hud.querySelector('.hp-label').getBoundingClientRect();
      return {
        labelAboveBars: label.bottom <= hp.top,
        barsDoNotOverlap: hp.bottom <= shield.top,
        hudInsideScene: hud.getBoundingClientRect().top >= scene.top && hud.getBoundingClientRect().bottom <= scene.bottom,
        shieldVisible: getComputedStyle(hud.querySelector('.block-meter')).opacity === '1' && shield.width > 0 && shield.height > 0
      };
    };
    return { player: read('playerHp'), enemy: read('enemyHp') };
  });
  expect(geometry.player).toEqual({labelAboveBars:true,barsDoNotOverlap:true,hudInsideScene:true,shieldVisible:true});
  expect(geometry.enemy).toEqual({labelAboveBars:true,barsDoNotOverlap:true,hudInsideScene:true,shieldVisible:true});
});

test('enemy turn resolution completes 20 consecutive turns and ignores duplicate end-turn clicks', async ({ page }) => {
  test.setTimeout(60_000);
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  const defenseGain = await page.evaluate(() => {
    const enemy = window.EmberQuestDebug.enemy;
    return enemy.behavior === 'sentinel' ? 12
      : enemy.behavior === 'boss' && enemy.bossMechanic === 'underworld_regent' ? 18
        : 9;
  });
  const initialEnemyBlock = await page.evaluate(() => window.EmberQuestDebug.enemy.block);

  for (let completedTurns = 1; completedTurns <= 20; completedTurns += 1) {
    await page.evaluate(() => {
      const debug = window.EmberQuestDebug;
      debug.enemy.intentType = 'defend';
      debug.enemy.damage = 0;
      debug.renderBattle();
      debug.save();
    });

    await page.locator('#endTurn').click();
    if (completedTurns === 1) {
      // A second click during the animation must not resolve the same turn twice.
      await page.locator('#endTurn').click();
    }

    await expect(page.locator('#turnNo')).toHaveText(String(completedTurns + 1));
    await expect.poll(() => page.evaluate(() => ({
      turn: window.EmberQuestDebug.state.combat.turn,
      enemyBlock: window.EmberQuestDebug.enemy.block,
      busy: window.EmberQuestDebug.cardActionBusy
    }))).toEqual({
      turn: completedTurns + 1,
      enemyBlock: initialEnemyBlock + completedTurns * defenseGain,
      busy: false
    });
  }

  expect(pageErrors).toEqual([]);
});



test('enemy damage consumes player block before reducing health and ends the run at zero HP', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.state.hp = 5;
    debug.state.combat.block = 2;
    debug.enemy.intentType = 'attack';
    debug.enemy.damage = 9;
    debug.renderBattle();
  });
  await page.locator('#endTurn').click();
  await expect(page.locator('#dead')).toHaveClass(/active/);
  const result = await page.evaluate(() => ({
    hp: window.EmberQuestDebug.state.hp,
    block: window.EmberQuestDebug.state.combat.block,
    wins: window.EmberQuestDebug.state.wins
  }));
  expect(result).toEqual({ hp: 0, block: 0, wins: 0 });
  expect(pageErrors).toEqual([]);
});

test('player death takes precedence when an enemy counter-kill happens in the same turn', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.state.hp = 3;
    debug.state.combat.block = 0;
    debug.state.combat.counter = 3;
    debug.enemy.hp = 3;
    debug.enemy.maxHp = 3;
    debug.enemy.intentType = 'attack';
    debug.enemy.damage = 9;
    debug.renderBattle();
  });
  await page.locator('#endTurn').click();
  await expect(page.locator('#dead')).toHaveClass(/active/);
  const result = await page.evaluate(() => ({
    hp: window.EmberQuestDebug.state.hp,
    enemyHp: window.EmberQuestDebug.enemy.hp,
    wins: window.EmberQuestDebug.state.wins
  }));
  expect(result).toEqual({ hp: 0, enemyHp: 0, wins: 0 });
  expect(pageErrors).toEqual([]);
});

test('enemy death from a player attack triggers victory rewards exactly once', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();
  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);

  await page.evaluate(() => {
    const debug = window.EmberQuestDebug;
    debug.enemy.hp = 1;
    debug.enemy.maxHp = 1;
    debug.enemy.block = 0;
    debug.state.combat.hand = ['strike'];
    debug.renderBattle();
  });
  await page.locator('#hand .card').first().click();
  await expect(page.locator('#reward')).toHaveClass(/active/, { timeout: 5000 });
  const winsBeforeRewardChoice = await page.evaluate(() => window.EmberQuestDebug.state.wins);
  expect(winsBeforeRewardChoice).toBe(1);
  await page.locator('#skipReward').click();
  await expect(page.locator('#map')).toHaveClass(/active/);
  expect(await page.evaluate(() => window.EmberQuestDebug.state.routeStep)).toBe(1);
  expect(pageErrors).toEqual([]);
});
