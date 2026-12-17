/* Route generation and progression rules, independent from the DOM. */
(() => {
  function buildRoute({ random = Math.random } = {}) {
    const route = Array.from({ length: 60 }, (_, i) => ({
      floor: i + 1,
      act: Math.floor(i / 15),
      nodes: []
    }));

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

        const roll = random();
        const type = local === 1
          ? 'combat'
          : local === 14
            ? (roll < 0.52 ? 'rest' : roll < 0.78 ? 'elite' : 'combat')
            : [5, 10].includes(local)
              ? (roll < 0.28 ? 'elite' : roll < 0.62 ? 'rest' : roll < 0.82 ? 'event' : 'combat')
              : (roll < 0.13 ? 'rest' : roll < 0.25 ? 'shop' : roll < 0.44 ? 'event' : roll < 0.49 ? 'treasure' : roll < 0.57 ? 'elite' : 'combat');

        const row = route[base + local - 1];
        lanes.forEach(lane => row.nodes.push({
          id: (base + local) + '-' + lane,
          floor: base + local,
          act,
          lane,
          type,
          done: false,
          links: []
        }));

        if (local > 1) {
          const previous = route[base + local - 2];
          previous.nodes.forEach((node, i) => {
            node.links = [row.nodes[i].id];
            if (i < row.nodes.length - 1 && random() < 0.55) node.links.push(row.nodes[i + 1].id);
          });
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
      route[base + 13].nodes.forEach(node => { node.links = [route[base + 14].nodes[0].id]; });
    }

    for (let act = 0; act < 3; act++) {
      const boss = route[(act + 1) * 15 - 1].nodes[0];
      boss.links = route[(act + 1) * 15].nodes.map(node => node.id);
    }
    return route;
  }

  function canSelectNode(state, node) {
    if (!state || !node || !Array.isArray(state.route)) return false;
    const step = state.routeStep || 0;
    if (node.floor !== step + 1) return false;
    if (step === 0 || step % 15 === 0) return true;
    const previous = state.route[step - 1]?.nodes.find(item => item.id === state.currentNodeId);
    return Boolean(previous && (previous.links || []).includes(node.id));
  }

  function completeNode(state, node) {
    if (!state || !node || !canSelectNode(state, node)) {
      throw new Error('Cannot complete a route node that is not currently selectable.');
    }
    node.done = true;
    state.currentNodeId = node.id;
    state.currentLane = node.lane ?? 3;
    state.routeStep = node.floor;
    state.floor = state.routeStep + 1;
    const actIndex = Math.floor((node.floor - 1) / 15);
    return Object.freeze({
      boss: node.type === 'boss',
      actIndex,
      finalBoss: node.type === 'boss' && actIndex >= 3,
      intermission: node.type === 'boss' && actIndex < 3
    });
  }

  window.EmberQuestRoute = Object.freeze({ buildRoute, canSelectNode, completeNode });
})();
