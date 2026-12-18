'use strict';

const { test, expect } = require('@playwright/test');
const { parseIncomingDamage } = require('../helpers/player-journey.cjs');

test('player journey agent recognizes generic, flurry and boss-specific attack telegraphs', async () => {
  expect(parseIncomingDamage('意图：攻击 12 点')).toBe(12);
  expect(parseIncomingDamage('意图：连续扑击（两次攻击，共 16 点）')).toBe(16);
  expect(parseIncomingDamage('意图：王权焚击 27 点')).toBe(27);
  expect(parseIncomingDamage('第二阶段 · 意图：冥府裁决 23 点（下回合能量 -1）')).toBe(23);
  expect(parseIncomingDamage('意图：根脉抽击 16 点')).toBe(16);
  expect(parseIncomingDamage('第二阶段 · 意图：月蚀根缚 12 点（能量 -1）')).toBe(12);
  expect(parseIncomingDamage('第二阶段 · 意图：陨星重击 28 点')).toBe(28);
  expect(parseIncomingDamage('意图：蓄力（下次攻击强化）')).toBe(0);
});
