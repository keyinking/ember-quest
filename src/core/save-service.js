/* Persistence boundary for the current browser save format. */
(() => {
  function createSaveService({
    saveKey,
    heroes,
    buildRoute,
    getState,
    setState,
    getEnemy,
    setEnemy,
    getActiveNode,
    setActiveNode,
    refreshTitleMenu,
    onSaveError,
    storage
  }) {
    function hasSave() {
      try {
        const targetStorage = storage || window.localStorage;
        const payload = JSON.parse(targetStorage.getItem(saveKey));
        return Boolean(payload && payload.game && heroes[payload.game.hero] && Array.isArray(payload.game.deck));
      } catch {
        return false;
      }
    }

    function save() {
      const state = getState();
      if (!state) return;
      state.activeNodeId = getActiveNode()?.id || state.activeNodeId || null;
      const enemy = getEnemy();
      if (state.combat && enemy) state.combat.enemy = { ...enemy };
      try {
        const targetStorage = storage || window.localStorage;
        targetStorage.setItem(saveKey, JSON.stringify({ version: 2, game: state }));
        refreshTitleMenu();
      } catch {
        onSaveError?.();
      }
    }

    function load() {
      try {
        const targetStorage = storage || window.localStorage;
        const payload = JSON.parse(targetStorage.getItem(saveKey));
        if (!payload || !payload.game || !heroes[payload.game.hero]) return false;

        const state = payload.game;
        state.relics = Array.isArray(state.relics) ? state.relics : [];
        state.potions = Array.isArray(state.potions) ? state.potions : [];
        if (state.routeVersion !== 7 || !Array.isArray(state.route) || state.route.length !== 60) {
          let progress = Math.max(0, Math.min(60, Number(state.routeStep) || 0));
          if (state.routeVersion === 5 && progress >= 20) progress = 15;
          state.route = buildRoute();
          state.routeStep = progress;
          state.currentNodeId = null;
          state.combat = null;
          state.activeNodeId = null;
          for (let floor = 1; floor <= progress; floor++) {
            const row = state.route[floor - 1];
            const previous = floor === 1 ? null : state.route[floor - 2].nodes.find(node => node.id === state.currentNodeId);
            const options = floor === 1 ? row.nodes : row.nodes.filter(node => previous && previous.links.includes(node.id));
            const selected = options[0] || row.nodes[0];
            selected.done = true;
            state.currentNodeId = selected.id;
          }
          state.floor = progress + 1;
          state.routeVersion = 7;
        }

        setState(state);
        setActiveNode(null);
        setEnemy(null);
        return true;
      } catch {
        return false;
      }
    }

    return Object.freeze({ save, hasSave, load });
  }

  window.EmberQuestSave = Object.freeze({ createSaveService });
})();
