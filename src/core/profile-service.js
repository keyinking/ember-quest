/* Independent character profiles and run-save slots. */
export function createProfileService({ storage = globalThis.localStorage, heroes, indexKey = 'emberQuestProfiles_v1', legacySaveKey = 'emberQuestSave_v2' }) {
  const saveKey = id => 'emberQuestProfileSave_v1_' + id;
  function readIndex() {
    try {
      const value = JSON.parse(storage.getItem(indexKey) || '{"version":1,"profiles":[]}');
      if (value.version !== 1 || !Array.isArray(value.profiles)) return { version: 1, profiles: [] };
      return value;
    } catch { return { version: 1, profiles: [] }; }
  }
  function writeIndex(index) { storage.setItem(indexKey, JSON.stringify(index)); }
  function list() { return readIndex().profiles.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string' && heroes[p.hero]); }
  function get(id) { return list().find(profile => profile.id === id) || null; }
  function getSaveKey(id) { return id ? saveKey(id) : legacySaveKey; }
  function hasStoredSave(id) { try { return storage.getItem(saveKey(id)) !== null; } catch { return false; } }
  function hasSave(id) {
    try {
      const payload = JSON.parse(storage.getItem(saveKey(id)));
      return Boolean(payload && payload.version === 2 && payload.game);
    } catch { return false; }
  }
  function create(name, hero) {
    const cleanName = String(name || '').trim().slice(0, 18);
    if (!cleanName || !heroes[hero]) return null;
    const index = readIndex();
    const id = 'profile-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const profile = { id, name: cleanName, hero, createdAt: Date.now(), updatedAt: Date.now() };
    index.profiles.push(profile);
    writeIndex(index);
    storage.setItem('emberQuestActiveProfile_v1', id);
    return profile;
  }
  function setActive(id) {
    if (!get(id)) return false;
    storage.setItem('emberQuestActiveProfile_v1', id);
    return true;
  }
  function getActiveId() {
    try { return storage.getItem('emberQuestActiveProfile_v1') || ''; } catch { return ''; }
  }
  function touch(id) {
    const index = readIndex();
    const profile = index.profiles.find(item => item.id === id);
    if (!profile) return false;
    profile.updatedAt = Date.now();
    writeIndex(index);
    return true;
  }
  function remove(id) {
    const index = readIndex();
    const next = index.profiles.filter(item => item.id !== id);
    if (next.length === index.profiles.length) return false;
    storage.removeItem(saveKey(id));
    writeIndex({ version: 1, profiles: next });
    if (getActiveId() === id) storage.removeItem('emberQuestActiveProfile_v1');
    return true;
  }
  function migrateLegacy() {
    try {
      const legacy = JSON.parse(storage.getItem(legacySaveKey) || 'null');
      if (!legacy || legacy.version !== 2 || !legacy.game || !heroes[legacy.game.hero]) return null;
      const index = readIndex();
      if (index.profiles.length) return null;
      const hero = legacy.game.hero;
      const profile = { id: 'profile-legacy-' + Date.now().toString(36), name: heroes[hero].name, hero, createdAt: Date.now(), updatedAt: Date.now() };
      storage.setItem(saveKey(profile.id), JSON.stringify(legacy));
      index.profiles.push(profile);
      writeIndex(index);
      storage.setItem('emberQuestActiveProfile_v1', profile.id);
      storage.removeItem(legacySaveKey);
      return profile;
    } catch { return null; }
  }
  return Object.freeze({ list, get, create, setActive, getActiveId, getSaveKey, hasSave, hasStoredSave, touch, remove, migrateLegacy });
}
