'use strict';

const fs = require('node:fs/promises');
const { test, expect } = require('@playwright/test');
const { completeVisibleAct, startPlayerRun } = require('../helpers/player-journey.cjs');

function average(values) {
  return values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)) : 0;
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Number(((sorted[middle - 1] + sorted[middle]) / 2).toFixed(2));
}

function summarizeRun(run) {
  const battles = run.nodes.filter(node => ['combat', 'elite', 'boss'].includes(node.nodeType));
  const turns = battles.map(node => node.turns).filter(value => value > 0);
  const nodeTypeCounts = run.nodes.reduce((counts, node) => {
    counts[node.nodeType] = (counts[node.nodeType] || 0) + 1;
    return counts;
  }, {});
  const byAct = [1, 2, 3, 4].map(act => {
    const nodes = run.nodes.filter(node => node.act === act);
    const actBattles = nodes.filter(node => ['combat', 'elite', 'boss'].includes(node.nodeType));
    const actTurns = actBattles.map(node => node.turns).filter(value => value > 0);
    return {
      act,
      nodes: nodes.length,
      battles: actBattles.length,
      averageTurns: average(actTurns),
      medianTurns: median(actTurns),
      maxTurns: actTurns.length ? Math.max(...actTurns) : 0,
      netHpChange: nodes.reduce((sum, node) => sum + node.netHpChange, 0),
      potionsUsed: nodes.reduce((sum, node) => sum + node.potionsUsed, 0),
      boss: nodes.find(node => node.nodeType === 'boss') || null
    };
  });

  return {
    hero: run.hero,
    seed: run.seed,
    completed: run.nodes.length === 60,
    nodes: run.nodes.length,
    nodeTypeCounts,
    battles: battles.length,
    averageTurns: average(turns),
    medianTurns: median(turns),
    maxTurns: turns.length ? Math.max(...turns) : 0,
    netHpChange: run.nodes.reduce((sum, node) => sum + node.netHpChange, 0),
    potionsUsed: run.nodes.reduce((sum, node) => sum + node.potionsUsed, 0),
    bossPhaseTwoReached: run.nodes.filter(node => node.nodeType === 'boss' && node.bossPhaseTwo).length,
    byAct
  };
}

test.describe('Multi-seed combat balance telemetry @balance-run', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(20 * 60 * 1000);

  const runs = [
    { heroIndex: 0, hero: '灰烬骑士', seed: 20261217 },
    { heroIndex: 0, hero: '灰烬骑士', seed: 20261219 },
    { heroIndex: 1, hero: '焰语巫女', seed: 20261218 },
    { heroIndex: 1, hero: '焰语巫女', seed: 20261220 }
  ];

  for (const run of runs) {
    test(run.hero + ' balance telemetry seed ' + run.seed + ' @balance-run', async ({ page }, testInfo) => {
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      page.on('dialog', dialog => dialog.accept());

      const telemetry = { hero: run.hero, seed: run.seed, nodes: [] };
      try {
        await startPlayerRun(page, run.heroIndex, run.seed);
        await expect(page.locator('#characterLabel')).toContainText(run.hero);

        for (let act = 1; act <= 4; act += 1) {
          await completeVisibleAct(page, act, telemetry);
        }

        const summary = summarizeRun(telemetry);
        expect(summary.completed).toBe(true);
        expect(summary.nodes).toBe(60);
        expect(summary.byAct.map(act => act.nodes)).toEqual([15, 15, 15, 15]);
        expect(summary.byAct.every(act => act.boss?.nodeType === 'boss')).toBe(true);
        expect(pageErrors).toEqual([]);
      } finally {
        const summary = summarizeRun(telemetry);
        const report = { ...summary, telemetry };
        console.log('[balance-audit] ' + JSON.stringify(summary));
        const reportPath = testInfo.outputPath('balance-telemetry.json');
        await fs.mkdir(testInfo.outputPath(), { recursive: true });
        await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
        await testInfo.attach('balance-' + run.hero + '-' + run.seed + '.json', {
          path: reportPath,
          contentType: 'application/json'
        });
      }
    });
  }
});
