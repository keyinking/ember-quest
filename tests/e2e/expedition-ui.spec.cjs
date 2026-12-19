'use strict';

const { test, expect } = require('@playwright/test');

test('expedition map and combat use separate focused screens on desktop and mobile', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1365, height: 900 });
  await page.goto('/');
  await page.locator('#newRun').click();
  await page.locator('#profileList .profile-card.empty').first().locator('.profile-continue').click();
  await page.locator('#selectSlot').click();
  await page.locator('#confirmCharacter').click();

  await expect(page.locator('#map')).toHaveClass(/active/);
  await expect(page.locator('#battle')).not.toHaveClass(/active/);
  await expect(page.locator('#routeMap .route-node.available').first()).toBeVisible();
  await expect(page.locator('#map .route-panel')).toHaveCSS('display', 'flex');

  await page.locator('#routeMap .route-node.available').first().click();
  await expect(page.locator('#battle')).toHaveClass(/active/);
  await expect(page.locator('#map')).not.toHaveClass(/active/);
  await expect(page.locator('#battleScene')).toBeVisible();
  await expect(page.locator('#hand .card')).toHaveCount(5);
  await expect(page.locator('#endTurn')).toBeVisible();

  const desktopLayout = await page.evaluate(() => {
    const scene = document.querySelector('#battleScene').getBoundingClientRect();
    const hand = document.querySelector('#hand').getBoundingClientRect();
    return {
      sceneWidth: scene.width,
      handWidth: hand.width,
      handHeight: hand.height,
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth
    };
  });
  expect(desktopLayout.sceneWidth).toBeGreaterThan(900);
  expect(desktopLayout.handHeight).toBeGreaterThan(180);
  expect(desktopLayout.documentWidth).toBeLessThanOrEqual(desktopLayout.viewportWidth + 1);

  // Audit rendered card content, not just the hand container dimensions.
  for (const viewport of [{ width: 1024, height: 900 }, { width: 1365, height: 900 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(viewport);
    const cardAudit = await page.locator('#hand > .card').evaluateAll(cards => {
      const rect = element => {
        const box = element.getBoundingClientRect();
        return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
      };
      return {
        cards: cards.map(card => {
          const frame = card.querySelector('.card-frame');
          const description = frame?.querySelector('.card-desc');
          const type = frame?.querySelector('.card-type');
          const textRange = document.createRange();
          if (description) textRange.selectNodeContents(description);
          return {
            card: rect(card),
            frame: frame ? rect(frame) : null,
            description: description ? rect(description) : null,
            descriptionText: description && textRange.getClientRects().length ? (() => {
              const text = textRange.getBoundingClientRect();
              return { top: text.top, bottom: text.bottom, height: text.height };
            })() : null,
            type: type ? rect(type) : null,
            descriptionTextScrollHeight: description?.scrollHeight ?? 0,
            descriptionClientHeight: description?.clientHeight ?? 0
          };
        }),
        hand: rect(document.querySelector('#hand')),
        footer: rect(document.querySelector('#battle .combat-footer')),
        footerButtonsVisible: [...document.querySelectorAll('#battle .combat-footer button')].every(button => {
          const box = button.getBoundingClientRect();
          return box.width > 0 && box.height > 0;
        })
      };
    });
    expect(cardAudit.cards).toHaveLength(5);
    expect(cardAudit.footerButtonsVisible).toBe(true);
    expect(cardAudit.hand.bottom).toBeLessThanOrEqual(cardAudit.footer.top + 1);
    for (let i = 0; i < cardAudit.cards.length; i++) {
      const card = cardAudit.cards[i];
      expect(card.frame, 'card frame must exist').not.toBeNull();
      expect(card.descriptionText, 'card description text must render').not.toBeNull();
      expect(card.type, 'card type footer must exist').not.toBeNull();
      expect(card.descriptionText.bottom).toBeLessThanOrEqual(card.type.top + 1);
      expect(card.type.bottom).toBeLessThanOrEqual(card.frame.bottom + 1);
      for (let j = i + 1; j < cardAudit.cards.length; j++) {
        const other = cardAudit.cards[j].card;
        const overlapX = Math.min(card.card.right, other.right) - Math.max(card.card.left, other.left);
        const overlapY = Math.min(card.card.bottom, other.bottom) - Math.max(card.card.top, other.top);
        expect(overlapX > 2 && overlapY > 2, `Combat cards ${i} and ${j} overlap at ${viewport.width}px`).toBe(false);
      }
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#battle')).toHaveClass(/active/);
  const mobileLayout = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    handScrollWidth: document.querySelector('#hand').scrollWidth,
    handClientWidth: document.querySelector('#hand').clientWidth,
    sceneWidth: document.querySelector('#battleScene').getBoundingClientRect().width
  }));
  expect(mobileLayout.sceneWidth).toBeGreaterThan(340);
  expect(mobileLayout.documentWidth).toBeLessThanOrEqual(mobileLayout.viewportWidth + 1);
  expect(mobileLayout.handScrollWidth).toBeGreaterThanOrEqual(mobileLayout.handClientWidth);

  await page.locator('#saveBtn').click();
  await expect(page.locator('#title')).toHaveClass(/active/);
  expect(pageErrors).toEqual([]);
});
