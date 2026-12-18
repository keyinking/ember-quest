/* Route generation and progression rules, independent from the DOM. */

const GENERAL_NODE_TYPES = ['combat', 'rest', 'shop', 'event', 'treasure', 'elite'];
const CHECKPOINT_NODE_TYPES = ['combat', 'rest', 'event', 'elite'];
const PRE_BOSS_NODE_TYPES = ['combat', 'rest', 'elite'];

function rollNodeType(localFloor, random) {
  const roll = random();
  if (localFloor === 14) {
    return roll < 0.52 ? 'rest' : roll < 0.78 ? 'elite' : 'combat';
  }
  if ([5, 10].includes(localFloor)) {
    return roll < 0.28 ? 'elite' : roll < 0.62 ? 'rest' : roll < 0.82 ? 'event' : 'combat';
  }
  return roll < 0.13 ? 'rest'
    : roll < 0.25 ? 'shop'
      : roll < 0.44 ? 'event'
        : roll < 0.49 ? 'treasure'
          : roll < 0.57 ? 'elite'
            : 'combat';
}

function ensureNodeTypeVariety(types, localFloor, random) {
  if (new Set(types).size > 1) return types;

  const allowed = localFloor === 14
    ? PRE_BOSS_NODE_TYPES
    : [5, 10].includes(localFloor)
      ? CHECKPOINT_NODE_TYPES
      : GENERAL_NODE_TYPES;
  const alternatives = allowed.filter(type => type !== types[0]);
  const replacement = alternatives[Math.floor(random() * alternatives.length)];
  const replacementLane = Math.floor(random() * types.length);
  return types.map((type, index) => index === replacementLane ? replacement : type);
}

function connectRouteRows(previousNodes, nextNodes, random) {
  previousNodes.forEach((source, sourceIndex) => {
    if (nextNodes.length === 1) {
      source.links = [nextNodes[0].id];
      return;
    }

    const pairs = [];
    for (let first = 0; first < nextNodes.length; first += 1) {
      for (let second = first + 1; second < nextNodes.length; second += 1) {
        const a = nextNodes[first];
        const b = nextNodes[second];
        if (a.type === b.type) continue;
        pairs.push({
          nodes: [a, b],
          distance: Math.abs(a.lane - source.lane) + Math.abs(b.lane - source.lane)
        });
      }
    }

    pairs.sort((a, b) =>
      a.distance - b.distance ||
      Math.min(a.nodes[0].lane, a.nodes[1].lane) - Math.min(b.nodes[0].lane, b.nodes[1].lane)
    );
    const selected = pairs[0]?.nodes || nextNodes.slice(0, 2);
    source.links = selected.map(node => node.id);

    const remaining = nextNodes.find(node => !source.links.includes(node.id));
    if (remaining && sourceIndex < previousNodes.length - 1 && random() < 0.55) source.links.push(remaining.id);
  });

  nextNodes.forEach(target => {
    if (previousNodes.some(source => source.links.includes(target.id))) return;
    const nearestSource = [...previousNodes].sort((a, b) =>
      Math.abs(a.lane - target.lane) - Math.abs(b.lane - target.lane) ||
      a.lane - b.lane
    )[0];
    nearestSource.links.push(target.id);
  });
}

export function buildRoute({ random = Math.random } = {}) {
  const route = Array.from({ length: 60 }, (_, i) => ({ floor: i + 1, act: Math.floor(i / 15), nodes: [] }));

  for (let act = 0; act < 4; act++) {
    const base = act * 15;
    let lanes = [0, 2, 4];

    for (let local = 1; local <= 14; local++) {
      if (local > 1) {
        const next = [];
        lanes.forEach((old, i) => {
          const low = i ? next[i - 1] + 1 : 0;
          const high = 4 - (2 - i);
          const options = [old - 1, old, old + 1].filter(value => value >= low && value <= high);
          next.push(options[Math.floor(random() * options.length)]);
        });
        lanes = next;
      }

      const row = route[base + local - 1];
      const types = local === 1
        ? ['combat', 'combat', 'combat']
        : ensureNodeTypeVariety(
          lanes.map(() => rollNodeType(local, random)),
          local,
          random
        );

      lanes.forEach((lane, index) => row.nodes.push({
        id: (base + local) + '-' + lane,
        floor: base + local,
        act,
        lane,
        type: types[index],
        done: false,
        links: []
      }));

      if (local > 1) {
        connectRouteRows(route[base + local - 2].nodes, row.nodes, random);
      }
    }

    route[base + 14].nodes = [{
      id: (base + 15) + '-2',
      floor: base + 15,
      act,
      lane: 2,
      type: 'boss',
      done: false,
      links: []
    }];
    connectRouteRows(route[base + 13].nodes, route[base + 14].nodes, random);
  }

  for (let act = 0; act < 3; act++) {
    connectRouteRows(route[(act + 1) * 15 - 1].nodes, route[(act + 1) * 15].nodes, random);
  }

  return route;
}

export function canSelectNode(state, node) {
  if (!state || !node || !Array.isArray(state.route)) return false;
  const step = state.routeStep || 0;
  if (node.floor !== step + 1) return false;
  if (step === 0 || step % 15 === 0) return true;
  const previous = state.route[step - 1]?.nodes.find(item => item.id === state.currentNodeId);
  return Boolean(previous && (previous.links || []).includes(node.id));
}

export function completeNode(state, node) {
  if (!state || !node || !canSelectNode(state, node)) throw new Error('Cannot complete a route node that is not currently selectable.');
  node.done = true;
  state.currentNodeId = node.id;
  state.currentLane = node.lane ?? 3;
  state.routeStep = node.floor;
  state.floor = state.routeStep + 1;
  const actIndex = Math.floor((node.floor - 1) / 15);
  return Object.freeze({ boss: node.type === 'boss', actIndex, finalBoss: node.type === 'boss' && actIndex >= 3, intermission: node.type === 'boss' && actIndex < 3 });
}
