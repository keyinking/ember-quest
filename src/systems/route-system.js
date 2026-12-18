/* Route generation and progression rules, independent from the DOM. */

const NODE_TYPE_WEIGHTS = {
  general: { combat: 0.43, rest: 0.13, shop: 0.12, event: 0.19, treasure: 0.05, elite: 0.08 },
  checkpoint: { combat: 0.18, rest: 0.34, event: 0.2, elite: 0.28 },
  preBoss: { combat: 0.22, rest: 0.52, elite: 0.26 }
};

function weightedPick(types, weights, random) {
  const total = types.reduce((sum, type) => sum + weights[type], 0);
  let roll = random() * total;
  for (const type of types) {
    roll -= weights[type];
    if (roll < 0) return type;
  }
  return types[types.length - 1];
}

function rollDistinctNodeTypes(localFloor, random) {
  const weights = localFloor === 14
    ? NODE_TYPE_WEIGHTS.preBoss
    : [5, 10].includes(localFloor)
      ? NODE_TYPE_WEIGHTS.checkpoint
      : NODE_TYPE_WEIGHTS.general;
  const remaining = Object.keys(weights);
  const selected = [];

  while (selected.length < 3) {
    const type = weightedPick(remaining, weights, random);
    selected.push(type);
    remaining.splice(remaining.indexOf(type), 1);
  }

  return selected;
}

function connectRouteRows(previousNodes, nextNodes, random) {
  previousNodes.forEach(source => {
    const nearest = [...nextNodes].sort((a, b) =>
      Math.abs(a.lane - source.lane) - Math.abs(b.lane - source.lane) ||
      a.lane - b.lane
    );
    source.links = nearest.slice(0, 2).map(node => node.id);
    if (nearest.length > 2 && random() < 0.28) source.links.push(nearest[2].id);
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
      const types = local === 1 && act === 0
        ? ['combat', 'combat', 'combat']
        : rollDistinctNodeTypes(local, random);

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
