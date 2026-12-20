'use strict';

const { test, expect } = require('@playwright/test');

test('every reachable route choice offers distinct node types across many seeds', async ({ page }) => {
  await page.goto('/');
  const results = await page.evaluate(async () => {
    const { buildRoute } = await import('/src/systems/route-system.js');
    const summaries = [];

    for (let seed = 1; seed <= 256; seed++) {
      let state = seed;
      const random = () => {
        state = (state * 48271) % 2147483647;
        return state / 2147483647;
      };
      const route = buildRoute({ random });

      for (let index = 1; index < route.length; index++) {
        const localFloor = ((route[index].floor - 1) % 15) + 1;
        if (localFloor === 1 || localFloor === 15) continue;
        const previous = route[index - 1];
        const current = route[index];
        for (const source of previous.nodes) {
          const options = source.links.map(id => current.nodes.find(node => node.id === id));
          summaries.push({
            seed,
            floor: current.floor,
            source: source.id,
            optionCount: options.length,
            optionTypes: options.map(node => node?.type),
            distinctTypes: new Set(options.map(node => node?.type)).size
          });
        }
      }
    }

    return summaries;
  });

  expect(results).toHaveLength(256 * 4 * 13 * 3);
  expect(results.every(result => result.optionCount >= 2)).toBe(true);
  expect(results.every(result => result.optionTypes.every(Boolean))).toBe(true);
  expect(results.every(result => result.distinctTypes >= Math.min(2, result.optionCount))).toBe(true);
  expect(results.some(result => result.distinctTypes < result.optionCount)).toBe(true);
});

test('generated routes preserve valid links and a complete path through all four acts', async ({ page }) => {
  await page.goto('/');
  const results = await page.evaluate(async () => {
    const { buildRoute } = await import('/src/systems/route-system.js');
    const summaries = [];

    for (let seed = 1; seed <= 256; seed++) {
      let state = seed * 97;
      const random = () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
      };
      const route = buildRoute({ random });
      const floors = route.map(floor => floor.nodes);
      const ids = new Set(route.flatMap(floor => floor.nodes.map(node => node.id)));
      const invalidLinks = route.flatMap(floor => floor.nodes)
        .flatMap(node => node.links.filter(id => !ids.has(id)).map(id => ({ from: node.id, to: id })));
      const unreachable = route.slice(1).flatMap((floor, index) => {
        const previous = route[index].nodes;
        return floor.nodes.filter(node => !previous.some(source => source.links.includes(node.id))).map(node => node.id);
      });
      const deadEnds = floors.slice(0, -1).flatMap((nodes, index) => {
        const nextIds = new Set(floors[index + 1].map(node => node.id));
        return nodes.filter(node => !node.links.some(id => nextIds.has(id))).map(node => node.id);
      });
      const actBosses = route.filter(floor => floor.nodes.length === 1 && floor.nodes[0].type === 'boss').length;

      summaries.push({ seed, invalidLinks, unreachable, deadEnds, actBosses });
    }

    return summaries;
  });

  expect(results.every(result => result.invalidLinks.length === 0)).toBe(true);
  expect(results.every(result => result.unreachable.length === 0)).toBe(true);
  expect(results.every(result => result.deadEnds.length === 0)).toBe(true);
  expect(results.every(result => result.actBosses === 4)).toBe(true);
});
