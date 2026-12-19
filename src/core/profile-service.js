/* Three independent Slay-the-Spire-style run slots. A slot stores one active run; hero selection happens when a new run is started. */
export function createProfileService({ storage = globalThis.localStorage, heroes, indexKey = 'emberQuestSaveSlots_v1' }) {
  const ids = ['slot-1', 'slot-2', 'slot-3'];
  const labels = ['存档一', '存档二', '存档三'];
  const key = id => 'emberQuestRunSlot_v1_' + id;
  function readPayload(id) {
    let primary = null;
    let backup = null;
    try { primary = JSON.parse(storage.getItem(key(id)) || 'null'); } catch {}
    if (primary && primary.version === 2 && primary.game && heroes[primary.game.hero]) return primary;
    try { backup = JSON.parse(storage.getItem(key(id) + '.backup') || 'null'); } catch {}
    return backup && backup.version === 2 && backup.game && heroes[backup.game.hero] ? backup : null;
  }
  function list() {
    return ids.map((id, index) => {
      const payload = readPayload(id);
      const game = payload?.game;
      let stored = false;
      try { stored = storage.getItem(key(id)) !== null || storage.getItem(key(id) + '.backup') !== null; } catch {}
      return { id, name: labels[index], hero: game?.hero || null, createdAt: payload?.createdAt || null, updatedAt: payload?.updatedAt || null, occupied: stored, valid: Boolean(payload) };
    });
  }
  function get(id) { return list().find(slot => slot.id === id) || null; }
  function getSaveKey(id) { return ids.includes(id) ? key(id) : key(ids[0]); }
  function hasStoredSave(id) { try { return storage.getItem(key(id)) !== null || storage.getItem(key(id) + '.backup') !== null; } catch { return false; } }
  function hasSave(id) { return Boolean(readPayload(id)); }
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
          if (payload?.version !== 2 || !payload.game || !heroes[payload.game.hero]) continue;
          storage.setItem(key(ids[migrated]), JSON.stringify(payload));
          migrated++;
        }
      }
      // Also preserve a legacy single-run save if no profile save was available.
      if (!migrated) {
        let legacy = null;
        try { legacy = JSON.parse(storage.getItem('emberQuestSave_v2') || 'null'); } catch {}
        if (legacy?.version === 2 && legacy.game && heroes[legacy.game.hero]) {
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
  return Object.freeze({ list, get, create, setActive, getActiveId, getSaveKey, hasSave, hasStoredSave, touch, remove, migrateLegacy });
}
