'use strict';

const { test, expect } = require('@playwright/test');

test('route generation offers distinct node types on every meaningful choice floor', async ({ page }) => {
  await page.goto('/');
  const results = await page.evaluate(async () => {
    const { buildRoute } = await import('/src/systems/route-system.js');
    const summaries = [];

    for (let seed = 1; seed <= 128; seed++) {
      let state = seed;
      const random = () => {
        state = (state * 48271) % 2147483647;
        return state / 2147483647;
      };
      const route = buildRoute({ random });

      for (const floor of route) {
        if (floor.floor % 15 === 1 || floor.floor % 15 === 0) continue;
        summaries.push({
          seed,
          floor: floor.floor,
          nodeCount: floor.nodes.length,
          distinctTypes: new Set(floor.nodes.map(node => node.type)).size
        });
      }
    }

    return summaries;
  });

  expect(results).toHaveLength(128 * 52);
  expect(results.every(result => result.nodeCount === 3)).toBe(true);
  expect(results.filter(result => result.distinctTypes < 2)).toEqual([]);
});

test('every route node offers multiple meaningful next choices without unreachable nodes', async ({ page }) => {
  await page.goto('/');
  const results = await page.evaluate(async () => {
    const { buildRoute } = await import('/src/systems/route-system.js');
    const summaries = [];

    for (let seed = 1; seed <= 128; seed++) {
      let state = seed * 97;
      const random = () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
      };
      const route = buildRoute({ random });
      const ids = new Set(route.flatMap(floor => floor.nodes.map(node => node.id)));
      const invalidLinks = route.flatMap(floor => floor.nodes)
        .flatMap(node => node.links.filter(id => !ids.has(id)).map(id => ({ from: node.id, to: id })));
      const unreachable = route.slice(1).flatMap((floor, index) => {
        const previous = route[index].nodes;
        return floor.nodes.filter(node => !previous.some(source => source.links.includes(node.id))).map(node => node.id);
      });
      const weakChoices = route.flatMap(floor => floor.nodes.flatMap(node => {
        const expected = floor.floor === 60 ? 0 : floor.floor % 15 === 14 ? 1 : 2;
        const targets = node.links.map(id => route[node.floor]?.nodes.find(target => target.id === id)).filter(Boolean);
        const insufficient = expected === 0 ? node.links.length !== 0
          : expected === 1 ? node.links.length !== 1
            : node.links.length < 2;
        const duplicateTypes = node.type !== 'boss' && targets.length > 1 && new Set(targets.map(target => target.type)).size < 2;
        return insufficient || duplicateTypes ? [{ node: node.id, links: node.links, targetTypes: targets.map(target => target.type) }] : [];
      }));
      const actBosses = route.filter(floor => floor.nodes.length === 1 && floor.nodes[0].type === 'boss').length;

      summaries.push({ seed, invalidLinks, unreachable, weakChoices, actBosses });
    }

    return summaries;
  });

  expect(results.every(result => result.invalidLinks.length === 0)).toBe(true);
  expect(results.every(result => result.unreachable.length === 0)).toBe(true);
  expect(results.every(result => result.weakChoices.length === 0)).toBe(true);
  expect(results.every(result => result.actBosses === 4)).toBe(true);
});
