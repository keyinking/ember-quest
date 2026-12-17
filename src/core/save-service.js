/* Persistence boundary for the current browser save format. */
export function createSaveService({
  saveKey, heroes, buildRoute, getState, setState, getEnemy, setEnemy,
  getActiveNode, setActiveNode, refreshTitleMenu, onSaveError, storage
}) {
  function isValidGameState(state) {
    if (!state || typeof state !== 'object' || Array.isArray(state)) return false;
    if (!heroes[state.hero] || !Array.isArray(state.deck)) return false;
    if (!state.deck.every(id => typeof id === 'string' && id.length > 0)) return false;

    const requiredNumbers = ['hp', 'maxHp', 'gold', 'floor', 'routeStep', 'wins'];
    if (!requiredNumbers.every(key => Number.isFinite(state[key]))) return false;
    if (state.maxHp <= 0 || state.hp < 0 || state.hp > state.maxHp) return false;
    if (state.gold < 0 || state.floor < 1 || state.routeStep < 0 || state.routeStep > 60 || state.wins < 0) return false;
    if (state.relics !== undefined && (!Array.isArray(state.relics) || !state.relics.every(id => typeof id === 'string'))) return false;
    if (state.potions !== undefined && (!Array.isArray(state.potions) || !state.potions.every(id => typeof id === 'string'))) return false;
    if (state.combat !== null && state.combat !== undefined && (typeof state.combat !== 'object' || Array.isArray(state.combat))) return false;
    return true;
  }

  function readPayload() {
    const targetStorage = storage || window.localStorage;
    const payload = JSON.parse(targetStorage.getItem(saveKey));
    return payload && payload.version === 2 && isValidGameState(payload.game) ? payload : null;
  }

  function hasSave() {
    try {
      return Boolean(readPayload());
    } catch { return false; }
  }

  function save() {
    const state = getState();
    if (!isValidGameState(state)) {
      onSaveError?.('invalid-state');
      return false;
    }

    try {
      const targetStorage = storage || window.localStorage;
      state.activeNodeId = getActiveNode()?.id || state.activeNodeId || null;
      const enemy = getEnemy();
      if (state.combat && enemy) state.combat.enemy = { ...enemy };
      targetStorage.setItem(saveKey, JSON.stringify({ version: 2, game: state }));
      refreshTitleMenu();
      return true;
    } catch {
      onSaveError?.('storage-error');
      return false;
    }
  }

  function load() {
    try {
      const payload = readPayload();
      if (!payload) return false;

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
    } catch { return false; }
  }

  return Object.freeze({ save, hasSave, load, isValidGameState });
}
