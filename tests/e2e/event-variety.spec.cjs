'use strict';
const { test, expect } = require('@playwright/test');

test('event pool provides ten distinct events with three actionable choices each', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.events));
  const result = await page.evaluate(() => {
    const state = { hp: 40, maxHp: 60, gold: 100, deck: ['strike', 'guard'], potions: [], relics: [] };
    const events = window.EmberQuestDebug.events.createEventPool({
      getState: () => state,
      addRandomCard: (current, kind) => { current.deck.push('event-' + kind); return 'event-' + kind; },
      grantPotion: current => { current.potions.push('fire'); return true; },
      grantRelic: current => { current.relics.push('event-relic'); return '事件遗物'; }
    });
    return {
      count: events.length,
      uniqueTitles: new Set(events.map(event => event.title)).size,
      choices: events.map(event => event.choices.length),
      actionable: events.every(event => event.choices.every(choice =>
        typeof choice.can === 'function' && typeof choice.apply === 'function'
      ))
    };
  });
  expect(result.count).toBeGreaterThanOrEqual(10);
  expect(result.uniqueTitles).toBe(result.count);
  expect(result.choices.every(count => count === 3)).toBe(true);
  expect(result.actionable).toBe(true);
});

test('every enabled event choice resolves without invalid health, gold, or inventory state', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.events));
  const results = await page.evaluate(() => {
    const state = { hp: 40, maxHp: 60, gold: 100, deck: ['strike', 'guard'], potions: [], relics: [] };
    const events = window.EmberQuestDebug.events.createEventPool({
      getState: () => state,
      addRandomCard: (current, kind) => { current.deck.push('event-' + kind); return 'event-' + kind; },
      grantPotion: current => {
        if (current.potions.length >= 2) return false;
        current.potions.push('fire');
        return true;
      },
      grantRelic: current => {
        if (current.relics.includes('event-relic')) return null;
        current.relics.push('event-relic');
        return '事件遗物';
      }
    });
    const outcomes = [];
    for (const event of events) {
      for (const choice of event.choices) {
        const state = { hp: 40, maxHp: 60, gold: 100, deck: ['strike', 'guard'], potions: [], relics: [] };
        const pool = window.EmberQuestDebug.events.createEventPool({
          getState: () => state,
          addRandomCard: (current, kind) => { current.deck.push('event-' + kind); return 'event-' + kind; },
          grantPotion: current => {
            if (current.potions.length >= 2) return false;
            current.potions.push('fire');
            return true;
          },
          grantRelic: current => {
            if (current.relics.includes('event-relic')) return null;
            current.relics.push('event-relic');
            return '事件遗物';
          }
        });
        const selectedEvent = pool.find(item => item.title === event.title);
        const selectedChoice = selectedEvent.choices.find(item => item.title === choice.title);
        if (selectedChoice.can()) selectedChoice.apply();
        outcomes.push({
          hp: state.hp, maxHp: state.maxHp, gold: state.gold,
          deckSize: state.deck.length, potionCount: state.potions.length,
          relicCount: state.relics.length
        });
      }
    }
    return outcomes;
  });
  expect(results.length).toBeGreaterThanOrEqual(30);
  for (const result of results) {
    expect(result.hp).toBeGreaterThan(0);
    expect(result.hp).toBeLessThanOrEqual(result.maxHp);
    expect(result.maxHp).toBeGreaterThan(0);
    expect(result.gold).toBeGreaterThanOrEqual(0);
    expect(result.potionCount).toBeLessThanOrEqual(2);
  }
});
