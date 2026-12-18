const { test, expect } = require('@playwright/test');

test('every card has unique scalable art and supported effects', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.data?.CARD));
  const result = await page.evaluate(() => {
    const { CARD, HEROES } = window.EmberQuestDebug.data;
    const supported = new Set(['damage', 'block', 'heal', 'draw', 'burn', 'vulnerable', 'strength', 'counter', 'strengthMultiplier']);
    const cards = Object.entries(CARD);
    const artIds = cards.map(([, card]) => card.art);
    const invalid = cards.filter(([id, card]) =>
      !card.name || !card.desc || !Number.isInteger(card.cost) || card.cost < 0 ||
      !['攻击', '技能', '法术'].includes(card.type) ||
      !['common', 'uncommon', 'rare'].includes(card.rarity) ||
      !card.art || Object.keys(card).some(key =>
        ['damage', 'block', 'heal', 'draw', 'burn', 'vulnerable', 'strength', 'counter', 'strengthMultiplier'].includes(key) && !supported.has(key)
      ) ||
      (card.hero && !HEROES[card.hero])
    );
    return {
      count: cards.length,
      uniqueArtCount: new Set(artIds).size,
      invalid: invalid.map(([id]) => id),
      meteorRarity: CARD.meteor.rarity,
      zeroCostDrawTwo: cards.filter(([, card]) => card.cost === 0 && card.draw >= 2).map(([id]) => id),
      heroes: Object.fromEntries(Object.entries(HEROES).map(([id, hero]) => [id, {
        sleeve: hero.sleeve,
        archetypes: hero.archetypes
      }]))
    };
  });
  expect(result.count).toBeGreaterThanOrEqual(70);
  expect(result.uniqueArtCount).toBe(result.count);
  expect(result.invalid).toEqual([]);
  expect(result.heroes.knight.sleeve.name).toBeTruthy();
  expect(result.heroes.witch.sleeve.name).toBeTruthy();
  expect(result.heroes.knight.archetypes.length).toBeGreaterThanOrEqual(3);
  expect(result.heroes.witch.archetypes.length).toBeGreaterThanOrEqual(3);
  expect(result.meteorRarity).toBe('rare');
  expect(result.zeroCostDrawTwo).toEqual([]);
});

test('card encyclopedia cards never overlap at desktop or mobile widths', async ({ page }) => {
  await page.goto('/');
  await page.locator('#openCardDex').click();
  await expect(page.locator('#cardDex')).toHaveClass(/active/);
  await expect(page.locator('#dexCards .dex-card')).toHaveCount(await page.evaluate(() => Object.keys(window.EmberQuestDebug.data.CARD).length));
  const artAudit = await page.locator('#dexCards .card-frame').evaluateAll(frames => ({
    cardIds: frames.map(frame => frame.dataset.cardId),
    validArt: frames.every(frame => {
      const svg = frame.querySelector('svg.card-illustration');
      return svg?.getAttribute('viewBox') === '0 0 220 190' && svg.querySelectorAll('path').length >= 2 && svg.querySelector('defs linearGradient') && svg.dataset.artScene && svg.dataset.artTheme;
    }),
    rarityFrames: frames.filter(frame => frame.classList.contains('rarity-rare')).length
  }));
  expect(new Set(artAudit.cardIds).size).toBe(artAudit.cardIds.length);
  expect(artAudit.validArt).toBe(true);
  expect(new Set(await page.locator('#dexCards svg').evaluateAll(nodes => nodes.map(node => node.dataset.artScene))).size).toBeGreaterThan(8);
  expect(artAudit.rarityFrames).toBeGreaterThan(0);
  await page.locator('[data-dex-filter="hero:knight"]').click();
  const knightCards = await page.locator('#dexCards .dex-card').evaluateAll(nodes => nodes.map(node => node.dataset.hero));
  expect(knightCards.length).toBeGreaterThan(0);
  expect(new Set(knightCards)).toEqual(new Set(['knight']));
  await page.locator('[data-dex-filter="hero:witch"]').click();
  const witchCards = await page.locator('#dexCards .dex-card').evaluateAll(nodes => nodes.map(node => node.dataset.hero));
  expect(witchCards.length).toBeGreaterThan(0);
  expect(new Set(witchCards)).toEqual(new Set(['witch']));
  await page.locator('[data-dex-filter="hero:neutral"]').click();
  const neutralCards = await page.locator('#dexCards .dex-card').evaluateAll(nodes => nodes.map(node => node.dataset.hero));
  expect(neutralCards.length).toBeGreaterThan(0);
  expect(new Set(neutralCards)).toEqual(new Set(['neutral']));
  await page.locator('[data-dex-filter="all"]').click();

  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(80);
    const layout = await page.locator('#dexCards .dex-card').evaluateAll(cards => cards.map(card => {
      const rect = card.getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
    }));
    expect(layout.length).toBeGreaterThan(0);
    for (let i = 0; i < layout.length; i++) {
      expect(layout[i].width).toBeGreaterThan(100);
      expect(layout[i].height).toBeGreaterThan(250);
      for (let j = i + 1; j < layout.length; j++) {
        const a = layout[i], b = layout[j];
        const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        expect(overlapX > 2 && overlapY > 2, `Cards ${i} and ${j} overlap at ${viewport.width}px`).toBe(false);
      }
    }
  }
});
