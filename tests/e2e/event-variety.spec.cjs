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


test('random events do not repeat within an act until the pool is exhausted', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.events?.chooseEventForAct));
  const result = await page.evaluate(() => {
    const { chooseEventForAct } = window.EmberQuestDebug.events;
    const events = Array.from({ length: 10 }, (_, index) => ({ title: 'event-' + index }));
    let seen = [];
    const firstAct = [];
    for (let index = 0; index < 10; index += 1) {
      const selection = chooseEventForAct(events, seen, () => 0);
      firstAct.push(selection.event.title);
      seen = selection.seenTitles;
    }
    const nextAfterExhaustion = chooseEventForAct(events, seen, () => 0);
    const nextAct = chooseEventForAct(events, [], () => 0);
    return {
      uniqueWithinAct: new Set(firstAct).size,
      exhaustedSeenCount: seen.length,
      resetAfterExhaustion: nextAfterExhaustion.seenTitles.length,
      nextActFirst: nextAct.event.title
    };
  });
  expect(result.uniqueWithinAct).toBe(10);
  expect(result.exhaustedSeenCount).toBe(10);
  expect(result.resetAfterExhaustion).toBe(1);
  expect(result.nextActFirst).toBe('event-0');
});


test('event controller owns act-scoped selection state and saves each selection', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.EmberQuestDebug?.eventController));
  const result = await page.evaluate(() => {
    const events = Array.from({ length: 3 }, (_, index) => ({ title: 'event-' + index }));
    const state = { routeStep: 0 };
    let saves = 0;
    const controller = window.EmberQuestDebug.eventController.createEventController({
      getState: () => state,
      getActiveNode: () => ({ act: 2 }),
      events,
      chooseEventForAct: window.EmberQuestDebug.events.chooseEventForAct,
      save: () => { saves += 1; return true; },
      random: () => 0
    });
    const firstAct = [controller.getRandomEvent().title, controller.getRandomEvent().title, controller.getRandomEvent().title];
    const nextSelection = controller.getRandomEvent().title;
    return {
      firstAct,
      uniqueFirstAct: new Set(firstAct).size,
      nextSelection,
      seen: state.eventsSeenByAct[2],
      saves
    };
  });
  expect(result.uniqueFirstAct).toBe(3);
  expect(result.nextSelection).toBe('event-0');
  expect(result.seen).toEqual(['event-0']);
  expect(result.saves).toBe(4);
});
