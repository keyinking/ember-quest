'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const game = fs.readFileSync(path.resolve(__dirname, '../js/game.js'), 'utf8');

function extractFunction(source, declaration) {
  const start = source.indexOf(declaration);
  assert.notEqual(start, -1, `Cannot find ${declaration}`);
  const open = source.indexOf('{', start);
  let depth = 0, quote = null, escaped = false;
  for (let i = open; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`Unclosed function ${declaration}`);
}

function makeRouteGenerator() {
  const actStart = game.indexOf('const ACTS=');
  const routeStart = game.indexOf('function buildRoute()');
  const actDeclaration = game.slice(actStart, routeStart);
  const routeDeclaration = extractFunction(game, 'function buildRoute()');
  const context = {
    Math,
    shuffle(items) {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }
  };
  return vm.runInNewContext(`${actDeclaration}\n${routeDeclaration}\nbuildRoute;`, context);
}

test('each generated expedition has four 15-floor acts and four bosses', () => {
  const buildRoute = makeRouteGenerator();
  for (let run = 0; run < 250; run++) {
    const route = buildRoute();
    assert.equal(route.length, 60);
    for (const floor of [15, 30, 45, 60]) {
      assert.equal(route[floor - 1].nodes.length, 1);
      assert.equal(route[floor - 1].nodes[0].type, 'boss');
    }
  }
});

test('every route node is reachable and every edge advances exactly one floor', () => {
  const buildRoute = makeRouteGenerator();
  for (let run = 0; run < 250; run++) {
    const route = buildRoute();
    for (let act = 0; act < 4; act++) {
      const base = act * 15;
      const reachable = new Set(route[base].nodes.map(node => node.id));
      for (let floor = base; floor < base + 15; floor++) {
        const row = route[floor];
        for (const node of row.nodes) {
          assert.ok(reachable.has(node.id), `Unreachable node ${node.id}`);
          for (const targetId of node.links || []) {
            const target = route.flatMap(r => r.nodes).find(candidate => candidate.id === targetId);
            assert.ok(target, `Missing link target ${targetId}`);
            assert.equal(target.floor, node.floor + 1, 'Map edges must only connect adjacent floors');
            if (node.type !== 'boss') assert.ok(Math.abs(target.lane - node.lane) <= 1, 'Intra-act path edges must stay within adjacent lanes; boss exits may converge into the next act');
            reachable.add(targetId);
          }
        }
      }
      if (act < 3) {
        const boss = route[base + 14].nodes[0];
        assert.deepEqual(Array.from(boss.links).sort(), Array.from(route[base + 15].nodes, node => node.id).sort(), 'Act boss must unlock every next-act start');
      }
    }
  }
});

test('map edges do not cross within an act', () => {
  const buildRoute = makeRouteGenerator();
  for (let run = 0; run < 250; run++) {
    const route = buildRoute();
    for (let act = 0; act < 4; act++) {
      const base = act * 15;
      for (let floor = base; floor < base + 14; floor++) {
        const edges = [];
        for (const from of route[floor].nodes) {
          for (const targetId of from.links || []) {
            const to = route[floor + 1].nodes.find(node => node.id === targetId);
            if (to) edges.push([from.lane, to.lane]);
          }
        }
        for (let i = 0; i < edges.length; i++) {
          for (let j = i + 1; j < edges.length; j++) {
            const [a1, a2] = edges[i], [b1, b2] = edges[j];
            assert.ok(!((a1 < b1 && a2 > b2) || (a1 > b1 && a2 < b2)),
              `Crossing path at floor ${floor + 1}`);
          }
        }
      }
    }
  }
});

test('player decks only reference defined card ids', () => {
  const heroStart = game.indexOf('const HEROES=');
  const enemyStart = game.indexOf('const ENEMIES=', heroStart);
  const cardStart = game.indexOf('const CARD=');
  const cardBlock = game.slice(cardStart, heroStart);
  const heroBlock = game.slice(heroStart, enemyStart);
  const defined = new Set([...cardBlock.matchAll(/^([A-Za-z_$][\w$]*):\{/gm)].map(match => match[1]));
  const decks = [...heroBlock.matchAll(/deck:\[([^\]]+)\]/g)];
  assert.equal(decks.length, 2);
  for (const deckMatch of decks) {
    const ids = [...deckMatch[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
    assert.ok(ids.length > 0);
    for (const id of ids) assert.ok(defined.has(id), `Undefined starter card: ${id}`);
  }
});
