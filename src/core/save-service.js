/* Persistence boundary for the current browser save format. */
export function createSaveService({
  saveKey, heroes, cards, relics, potions, buildRoute, getState, setState, getEnemy, setEnemy,
  getActiveNode, setActiveNode, refreshTitleMenu, onSaveError, storage
}) {
  function isValidEnemy(enemy) {
    return Boolean(
      enemy && typeof enemy === 'object' && !Array.isArray(enemy) &&
      typeof enemy.name === 'string' && enemy.name.length > 0 &&
      Number.isFinite(enemy.hp) && enemy.hp >= 0 &&
      Number.isFinite(enemy.maxHp) && enemy.maxHp > 0 &&
      enemy.hp <= enemy.maxHp &&
      Number.isFinite(enemy.damage) && enemy.damage >= 0 &&
      ['attack', 'defend', 'charge', 'flurry', 'entangle', 'hex'].includes(enemy.intentType)
    );
  }

  function hasKnownIds(ids, catalog) {
    return Array.isArray(ids) && ids.every(id =>
      typeof id === 'string' && id.length > 0 &&
      (!catalog || Object.prototype.hasOwnProperty.call(catalog, id))
    );
  }

  function isValidCombat(combat) {
    if (combat === null || combat === undefined) return true;
    if (typeof combat !== 'object' || Array.isArray(combat)) return false;
    if (!['draw', 'discard', 'hand'].every(key => hasKnownIds(combat[key], cards))) return false;
    if (!Number.isInteger(combat.turn) || combat.turn < 1) return false;
    if (!Number.isFinite(combat.energy) || combat.energy < 0) return false;
    if (!Number.isFinite(combat.block) || combat.block < 0) return false;
    if (combat.turnResolution !== undefined && combat.turnResolution !== null) {
      const pending = combat.turnResolution;
      if (!pending || typeof pending !== 'object' || Array.isArray(pending) ||
          pending.turn !== combat.turn ||
          !['attack', 'defend', 'charge', 'flurry', 'entangle', 'hex'].includes(pending.intentType)) return false;
    }
    return isValidEnemy(combat.enemy);
  }

  function isValidGameState(state) {
    if (!state || typeof state !== 'object' || Array.isArray(state)) return false;
    if (!heroes[state.hero] || !hasKnownIds(state.deck, cards)) return false;

    const requiredNumbers = ['hp', 'maxHp', 'gold', 'floor', 'routeStep', 'wins'];
    if (!requiredNumbers.every(key => Number.isFinite(state[key]))) return false;
    if (state.maxHp <= 0 || state.hp < 0 || state.hp > state.maxHp) return false;
    if (state.gold < 0 || state.floor < 1 || state.floor > 61 ||
        state.routeStep < 0 || state.routeStep > 60 || state.wins < 0) return false;
    if (state.relics !== undefined && !hasKnownIds(state.relics, relics)) return false;
    if (state.potions !== undefined && !hasKnownIds(state.potions, potions)) return false;
    if (state.pendingRewards !== undefined && state.pendingRewards !== null) {
      const pendingRewards = state.pendingRewards;
      if (typeof pendingRewards !== 'object' || Array.isArray(pendingRewards)) return false;
      if (pendingRewards.cardIds !== undefined && !hasKnownIds(pendingRewards.cardIds, cards)) return false;
    }
    if (state.ascensionLevel !== undefined && (!Number.isSafeInteger(state.ascensionLevel) || state.ascensionLevel < 0)) return false;
    if (state.startingHandSize !== undefined && (!Number.isInteger(state.startingHandSize) || state.startingHandSize < 1 || state.startingHandSize > 5)) return false;
    if (!isValidCombat(state.combat)) return false;
    if (state.activeNodeId !== undefined && state.activeNodeId !== null &&
        typeof state.activeNodeId !== 'string') return false;
    return true;
  }

  function isValidRoute(route) {
    if (!Array.isArray(route) || route.length !== 60) return false;
    const idsByFloor = route.map((row, index) => {
      if (!row || row.floor !== index + 1 || !Array.isArray(row.nodes) || row.nodes.length === 0) return null;
      const ids = row.nodes.map(node => {
        if (!node || typeof node.id !== 'string' || node.floor !== row.floor ||
            typeof node.type !== 'string' || !Array.isArray(node.links) ||
            !node.links.every(id => typeof id === 'string')) return null;
        return node.id;
      });
      return ids.some(id => id === null) || new Set(ids).size !== ids.length ? null : ids;
    });
    if (idsByFloor.some(ids => ids === null)) return false;

    return route.every((row, index) => row.nodes.every(node =>
      node.links.every(id => index < route.length - 1 && idsByFloor[index + 1].includes(id))
    ));
  }

  function canRestoreCombat(state) {
    if (!state.combat || state.routeVersion !== 7 || !isValidRoute(state.route)) return true;
    const activeNode = state.activeNodeId
      ? state.route.flatMap(row => row.nodes).find(node => node.id === state.activeNodeId) || null
      : null;
    return Boolean(activeNode && activeNode.floor === state.routeStep + 1);
  }

  function storageKey() { return typeof saveKey === 'function' ? saveKey() : saveKey; }

  function isValidPayload(payload) {
    return Boolean(payload && payload.version === 2 &&
      isValidGameState(payload.game) && canRestoreCombat(payload.game));
  }

  let restoredFromBackup = false;

  function readPayload() {
    const targetStorage = storage || window.localStorage;
    const primaryKey = storageKey();
    let primary = null;
    try { primary = JSON.parse(targetStorage.getItem(primaryKey) || 'null'); } catch {}
    if (isValidPayload(primary)) return { payload: primary, source: 'primary' };

    // A malformed primary must not prevent attempting the last known-good snapshot.
    let backup = null;
    try { backup = JSON.parse(targetStorage.getItem(primaryKey + '.backup') || 'null'); } catch {}
    return isValidPayload(backup) ? { payload: backup, source: 'backup' } : null;
  }

  function hasSave() {
    try {
      return Boolean(readPayload());
    } catch { return false; }
  }

  function save() {
    const state = getState();
    if (!state) return false;

    state.activeNodeId = getActiveNode()?.id || state.activeNodeId || null;
    const enemy = getEnemy();
    if (state.combat && enemy) state.combat.enemy = { ...enemy };
    if (!isValidGameState(state)) {
      onSaveError?.('invalid-state');
      return false;
    }

    try {
      const targetStorage = storage || window.localStorage;
      const primaryKey = storageKey();
      let previous = null;
      let primaryExists = false;
      try {
        const rawPrimary = targetStorage.getItem(primaryKey);
        primaryExists = rawPrimary !== null;
        previous = JSON.parse(rawPrimary || 'null');
      } catch {}
      const backupPayload = (() => {
        try { return JSON.parse(targetStorage.getItem(primaryKey + '.backup') || 'null'); } catch { return null; }
      })();
      // Lifecycle handlers can fire while a page is reloading. Do not let stale
      // in-memory state overwrite a recoverable backup before the player loads it.
      if (primaryExists && !isValidPayload(previous) && isValidPayload(backupPayload) && !restoredFromBackup) {
        return false;
      }
      if (isValidPayload(previous)) {
        targetStorage.setItem(primaryKey + '.backup', JSON.stringify(previous));
      }
      targetStorage.setItem(primaryKey, JSON.stringify({ version: 2, game: state }));
      restoredFromBackup = false;
      refreshTitleMenu();
      return true;
    } catch {
      onSaveError?.('storage-error');
      return false;
    }
  }

  function load() {
    try {
      const result = readPayload();
      if (!result) return false;
      restoredFromBackup = result.source === 'backup';

      const state = result.payload.game;
      state.ascensionLevel = Number.isSafeInteger(state.ascensionLevel) && state.ascensionLevel >= 0 ? state.ascensionLevel : 0;
      state.startingHandSize = Number.isInteger(state.startingHandSize) && state.startingHandSize >= 1 && state.startingHandSize <= 5 ? state.startingHandSize : 5;
      state.relics = Array.isArray(state.relics) ? state.relics : [];
      state.potions = Array.isArray(state.potions) ? state.potions : [];
      if (state.routeVersion !== 7 || !isValidRoute(state.route)) {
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

      const activeNode = state.activeNodeId
        ? state.route.flatMap(row => row.nodes).find(node => node.id === state.activeNodeId) || null
        : null;
      const restoredEnemy = state.combat?.enemy ? { ...state.combat.enemy } : null;
      if (state.combat && (!activeNode || activeNode.floor !== state.routeStep + 1)) return false;
      setState(state);
      setActiveNode(activeNode);
      setEnemy(restoredEnemy);
      return true;
    } catch { return false; }
  }

  function inspect() {
    try {
      const payload = JSON.parse((storage || window.localStorage).getItem(storageKey()) || 'null');
      const game = payload?.game || null;
      const activeNode = game?.activeNodeId
        ? game.route?.flatMap(row => row.nodes || []).find(node => node.id === game.activeNodeId) || null
        : null;
      return {
        payloadExists: Boolean(payload),
        payloadVersion: payload?.version ?? null,
        gameValid: Boolean(game && isValidGameState(game)),
        routeValid: Boolean(game && isValidRoute(game.route)),
        combatValid: Boolean(game && isValidCombat(game.combat)),
        activeNodeId: game?.activeNodeId ?? null,
        activeNodeFloor: activeNode?.floor ?? null,
        routeStep: game?.routeStep ?? null,
        routeVersion: game?.routeVersion ?? null,
        enemyIntent: game?.combat?.enemy?.intentType ?? null
      };
    } catch (error) {
      return { error: error.message };
    }
  }

  function clear() {
    try {
      const targetStorage = storage || window.localStorage;
      const primaryKey = storageKey();
      targetStorage.removeItem(primaryKey);
      targetStorage.removeItem(primaryKey + '.backup');
      refreshTitleMenu();
      return true;
    } catch {
      onSaveError?.('storage-error');
      return false;
    }
  }

  return Object.freeze({ save, hasSave, load, clear, isValidGameState, isValidPayload, inspect });
}
