/* Independent character profiles and run-save slots. */
export function createProfileService({ storage = globalThis.localStorage, heroes, indexKey = 'emberQuestProfiles_v1', legacySaveKey = 'emberQuestSave_v2' }) {
  const activeKey = 'emberQuestActiveProfile_v1';
  const saveKey = id => 'emberQuestProfileSave_v1_' + id;

  function readIndex() {
    try {
      const value = JSON.parse(storage.getItem(indexKey) || '{"version":1,"profiles":[]}');
      if (value.version !== 1 || !Array.isArray(value.profiles)) return { version: 1, profiles: [] };
      return value;
    } catch { return { version: 1, profiles: [] }; }
  }

  function writeIndex(index) {
    storage.setItem(indexKey, JSON.stringify(index));
  }

  function list() {
    return readIndex().profiles.filter(profile =>
      profile && typeof profile.id === 'string' &&
      typeof profile.name === 'string' && heroes[profile.hero]
    );
  }

  function get(id) {
    return list().find(profile => profile.id === id) || null;
  }

  function getSaveKey(id) {
    return id ? saveKey(id) : legacySaveKey;
  }

  function hasStoredSave(id) {
    try { return storage.getItem(saveKey(id)) !== null; } catch { return false; }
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

  function isUsableSave(profile, payload) {
    const game = payload?.game;
    if (!profile || !payload || payload.version !== 2 || !game || typeof game !== 'object' || Array.isArray(game)) return false;
    if (game.hero !== profile.hero || !Array.isArray(game.deck) ||
        !game.deck.every(cardId => typeof cardId === 'string' && cardId.length > 0)) return false;

    const numericFields = ['hp', 'maxHp', 'gold', 'floor', 'routeStep', 'wins'];
    if (!numericFields.every(key => Number.isFinite(game[key]))) return false;
    if (game.maxHp <= 0 || game.hp < 0 || game.hp > game.maxHp ||
        game.gold < 0 || game.floor < 1 || game.floor > 61 ||
        game.routeStep < 0 || game.routeStep > 60 || game.wins < 0) return false;

    if (game.combat !== null && game.combat !== undefined) {
      const combat = game.combat;
      const enemy = combat && combat.enemy;
      if (!combat || typeof combat !== 'object' || Array.isArray(combat) ||
          !['draw', 'discard', 'hand'].every(key =>
            Array.isArray(combat[key]) && combat[key].every(id => typeof id === 'string' && id.length > 0)
          ) ||
          !Number.isInteger(combat.turn) || combat.turn < 1 ||
          !Number.isFinite(combat.energy) || combat.energy < 0 ||
          !Number.isFinite(combat.block) || combat.block < 0 ||
          !enemy || typeof enemy.name !== 'string' || !enemy.name ||
          !Number.isFinite(enemy.hp) || enemy.hp < 0 ||
          !Number.isFinite(enemy.maxHp) || enemy.maxHp <= 0 ||
          enemy.hp > enemy.maxHp ||
          !['attack', 'defend', 'charge', 'flurry', 'entangle', 'hex'].includes(enemy.intentType)) return false;
      if (game.routeVersion === 7 && isValidRoute(game.route)) {
        const activeNode = game.activeNodeId
          ? game.route.flatMap(row => row.nodes).find(node => node.id === game.activeNodeId)
          : null;
        if (!activeNode || activeNode.floor !== game.routeStep + 1) return false;
      }
    }
    return true;
  }

  function hasSave(id) {
    try {
      const profile = get(id);
      const payload = JSON.parse(storage.getItem(saveKey(id)));
      return isUsableSave(profile, payload);
    } catch { return false; }
  }

  function create(name, hero) {
    const cleanName = String(name || '').trim().slice(0, 18);
    if (!cleanName || !heroes[hero]) return null;

    let previousIndex;
    let previousActive;
    try {
      previousIndex = storage.getItem(indexKey);
      previousActive = storage.getItem(activeKey);
      const index = readIndex();
      const now = Date.now();
      const profile = {
        id: 'profile-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 8),
        name: cleanName,
        hero,
        createdAt: now,
        updatedAt: now
      };
      index.profiles.push(profile);
      writeIndex(index);
      try {
        storage.setItem(activeKey, profile.id);
      } catch (error) {
        if (previousIndex === null) storage.removeItem(indexKey);
        else storage.setItem(indexKey, previousIndex);
        if (previousActive === null) storage.removeItem(activeKey);
        else storage.setItem(activeKey, previousActive);
        return null;
      }
      return profile;
    } catch {
      return null;
    }
  }

  function setActive(id) {
    if (!get(id)) return false;
    try {
      storage.setItem(activeKey, id);
      return true;
    } catch { return false; }
  }

  function getActiveId() {
    try { return storage.getItem(activeKey) || ''; } catch { return ''; }
  }

  function touch(id) {
    try {
      const index = readIndex();
      const profile = index.profiles.find(item => item.id === id);
      if (!profile) return false;
      profile.updatedAt = Date.now();
      writeIndex(index);
      return true;
    } catch { return false; }
  }

  function remove(id) {
    try {
      const previousIndex = storage.getItem(indexKey);
      const index = readIndex();
      const next = index.profiles.filter(item => item.id !== id);
      if (next.length === index.profiles.length) return false;

      writeIndex({ version: 1, profiles: next });
      try {
        storage.removeItem(saveKey(id));
      } catch (error) {
        if (previousIndex === null) storage.removeItem(indexKey);
        else storage.setItem(indexKey, previousIndex);
        return false;
      }

      if (getActiveId() === id) {
        try { storage.removeItem(activeKey); } catch { /* stale active IDs are ignored on startup */ }
      }
      return true;
    } catch { return false; }
  }

  function migrateLegacy() {
    try {
      const legacy = JSON.parse(storage.getItem(legacySaveKey) || 'null');
      if (!legacy || legacy.version !== 2 || !legacy.game || !heroes[legacy.game.hero]) return null;
      const index = readIndex();
      if (index.profiles.length) return null;

      const hero = legacy.game.hero;
      const now = Date.now();
      const profile = {
        id: 'profile-legacy-' + now.toString(36),
        name: heroes[hero].name,
        hero,
        createdAt: now,
        updatedAt: now
      };
      const previousIndex = storage.getItem(indexKey);
      const previousActive = storage.getItem(activeKey);
      storage.setItem(saveKey(profile.id), JSON.stringify(legacy));
      index.profiles.push(profile);
      writeIndex(index);
      try {
        storage.setItem(activeKey, profile.id);
      } catch (error) {
        if (previousIndex === null) storage.removeItem(indexKey);
        else storage.setItem(indexKey, previousIndex);
        storage.removeItem(saveKey(profile.id));
        if (previousActive === null) storage.removeItem(activeKey);
        else storage.setItem(activeKey, previousActive);
        return null;
      }
      try { storage.removeItem(legacySaveKey); } catch { /* the migrated profile is already durable */ }
      return profile;
    } catch { return null; }
  }

  return Object.freeze({
    list, get, create, setActive, getActiveId, getSaveKey,
    hasSave, hasStoredSave, touch, remove, migrateLegacy
  });
}
