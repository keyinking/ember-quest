'use strict';

const { test, expect } = require('@playwright/test');

test('route generation offers at least two distinct node types on every choice floor', async ({ page }) => {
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

      for (let index = 0; index < route.length; index++) {
        const floor = route[index];
        const localFloor = ((floor.floor - 1) % 15) + 1;
        if (localFloor === 1 || localFloor === 15) continue;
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

  expect(results).toHaveLength(128 * 13 * 4);
  expect(results.every(result => result.nodeCount === 3)).toBe(true);
  expect(results.filter(result => result.distinctTypes < 2)).toEqual([]);
});

test('generated routes preserve valid links and a path through all four acts', async ({ page }) => {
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
      const actBosses = route.filter(floor => floor.nodes.length === 1 && floor.nodes[0].type === 'boss').length;

      summaries.push({ seed, invalidLinks, unreachable, actBosses });
    }

    return summaries;
  });

  expect(results.every(result => result.invalidLinks.length === 0)).toBe(true);
  expect(results.every(result => result.unreachable.length === 0)).toBe(true);
  expect(results.every(result => result.actBosses === 4)).toBe(true);
});
