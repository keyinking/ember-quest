/* Three independent Slay-the-Spire-style run slots. A slot stores one active run; hero selection happens when a new run is started. */
export function createProfileService({ storage = globalThis.localStorage, heroes, indexKey = 'emberQuestSaveSlots_v1' }) {
  const ids = ['slot-1', 'slot-2', 'slot-3'];
  const labels = ['存档一', '存档二', '存档三'];
  const key = id => 'emberQuestRunSlot_v1_' + id;
  let validatePayload = payload => Boolean(
    payload && payload.version === 2 && payload.game &&
    heroes[payload.game.hero]
  );
  function setPayloadValidator(validator) {
    if (typeof validator !== 'function') throw new TypeError('Payload validator must be a function');
    validatePayload = validator;
    return true;
  }
  function readPayload(id) {
    let primary = null;
    let backup = null;
    try { primary = JSON.parse(storage.getItem(key(id)) || 'null'); } catch {}
    if (validatePayload(primary)) return primary;
    try { backup = JSON.parse(storage.getItem(key(id) + '.backup') || 'null'); } catch {}
    return validatePayload(backup) ? backup : null;
  }
  function list() {
    return ids.map((id, index) => {
      const payload = readPayload(id);
      const game = payload?.game;
      let stored = false;
      try { stored = storage.getItem(key(id)) !== null || storage.getItem(key(id) + '.backup') !== null; } catch {}
      return {
        id,
        name: labels[index],
        hero: game?.hero || null,
        floor: Number.isFinite(game?.floor) ? game.floor : 1,
        createdAt: payload?.createdAt || null,
        updatedAt: payload?.updatedAt || null,
        occupied: stored,
        valid: Boolean(payload)
      };
    });
  }
  function get(id) { return list().find(slot => slot.id === id) || null; }
  function getSaveKey(id) { return ids.includes(id) ? key(id) : key(ids[0]); }
  function hasStoredSave(id) { try { return storage.getItem(key(id)) !== null || storage.getItem(key(id) + '.backup') !== null; } catch { return false; } }
  function hasSave(id) { return Boolean(readPayload(id)); }
  function referencesCard(cardId) {
    if (typeof cardId !== 'string' || !cardId) return false;
    return ids.some(id => {
      const primaryKey = key(id);
      return [primaryKey, primaryKey + '.backup'].some(storageKey => {
        let payload = null;
        try { payload = JSON.parse(storage.getItem(storageKey) || 'null'); } catch {}
        const game = payload?.game;
        if (!game || typeof game !== 'object') return false;
        const piles = game.combat || {};
        return [game.deck, piles.draw, piles.discard, piles.hand].some(cards =>
          Array.isArray(cards) && cards.includes(cardId)
        );
      });
    });
  }
  function create(id, hero) {
    if (!ids.includes(id) || !heroes[hero] || hasStoredSave(id)) return null;
    try {
      storage.setItem('emberQuestActiveSaveSlot_v1', id);
      return get(id);
    } catch { return null; }
  }
  function setActive(id) {
    if (!ids.includes(id) || !hasSave(id)) return false;
    try { storage.setItem('emberQuestActiveSaveSlot_v1', id); return true; } catch { return false; }
  }
  function getActiveId() {
    try { const id = storage.getItem('emberQuestActiveSaveSlot_v1'); return ids.includes(id) ? id : ''; } catch { return ''; }
  }
  function touch(id) { return ids.includes(id) && hasSave(id); }
  function remove(id) {
    if (!ids.includes(id)) return false;
    try {
      storage.removeItem(key(id));
      storage.removeItem(key(id) + '.backup');
      if (getActiveId() === id) storage.removeItem('emberQuestActiveSaveSlot_v1');
      return true;
    } catch { return false; }
  }
  function archiveInvalid(id) {
    if (!ids.includes(id) || hasSave(id)) return false;
    const primaryKey = key(id);
    let primary = null;
    let backup = null;
    try {
      primary = storage.getItem(primaryKey);
      backup = storage.getItem(primaryKey + '.backup');
    } catch { return false; }
    if (primary === null && backup === null) return false;

    // Preserve exact stored bytes before reusing this slot.
    let archiveIndex = 1;
    while (archiveIndex < 1000 &&
      (storage.getItem(primaryKey + '.recovery-' + archiveIndex) !== null ||
       storage.getItem(primaryKey + '.backup.recovery-' + archiveIndex) !== null)) {
      archiveIndex += 1;
    }
    if (archiveIndex >= 1000) return false;

    const primaryArchive = primaryKey + '.recovery-' + archiveIndex;
    const backupArchive = primaryKey + '.backup.recovery-' + archiveIndex;
    try {
      if (primary !== null) storage.setItem(primaryArchive, primary);
      if (backup !== null) storage.setItem(backupArchive, backup);
      if ((primary !== null && storage.getItem(primaryArchive) !== primary) ||
          (backup !== null && storage.getItem(backupArchive) !== backup)) {
        throw new Error('Recovery verification failed');
      }
      storage.removeItem(primaryKey);
      storage.removeItem(primaryKey + '.backup');
      if (storage.getItem(primaryKey) !== null || storage.getItem(primaryKey + '.backup') !== null) {
        throw new Error('Could not clear invalid save slot');
      }
      return true;
    } catch {
      return false;
    }
  }

  function migrateLegacy() {
    try {
      const slots = list();
      if (slots.some(slot => slot.occupied)) return null;
      let migrated = 0;
      // Preserve the previous character-profile saves, assigning each complete run to its own numbered slot.
      const oldIndex = JSON.parse(storage.getItem('emberQuestProfiles_v1') || 'null');
      if (oldIndex?.version === 1 && Array.isArray(oldIndex.profiles)) {
        for (const profile of oldIndex.profiles) {
          if (migrated >= ids.length) break;
          if (!profile || typeof profile.id !== 'string') continue;
          let payload = null;
          try { payload = JSON.parse(storage.getItem('emberQuestProfileSave_v1_' + profile.id) || 'null'); } catch {}
          if (!validatePayload(payload)) continue;
          storage.setItem(key(ids[migrated]), JSON.stringify(payload));
          migrated++;
        }
      }
      // Also preserve a legacy single-run save if no profile save was available.
      if (!migrated) {
        let legacy = null;
        try { legacy = JSON.parse(storage.getItem('emberQuestSave_v2') || 'null'); } catch {}
        if (validatePayload(legacy)) {
          storage.setItem(key(ids[0]), JSON.stringify(legacy));
          migrated = 1;
        }
      }
      if (migrated) {
        storage.setItem('emberQuestActiveSaveSlot_v1', ids[0]);
        return get(ids[0]);
      }
    } catch { /* Keep legacy data untouched if migration cannot complete. */ }
    return null;
  }
  return Object.freeze({ list, get, create, setActive, getActiveId, getSaveKey, hasSave, hasStoredSave, touch, remove, archiveInvalid, migrateLegacy, setPayloadValidator, referencesCard });
}
