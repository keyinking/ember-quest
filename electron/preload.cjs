'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const allowedKeys = new Set([
  'emberQuestSave_v2',
  'emberQuestDevOverrides_v1',
  'emberQuestDevCustom_v1',
  'emberQuestSettings_v1'
]);

function assertKey(key) {
  if (typeof key !== 'string' || !allowedKeys.has(key)) {
    throw new TypeError('Unsupported Ember Quest storage key.');
  }
}

function unwrap(result) {
  if (!result || result.ok !== true) {
    throw new Error(result?.error || 'Desktop storage operation failed.');
  }
  return result;
}

const storage = Object.freeze({
  getItem(key) {
    assertKey(key);
    const result = unwrap(ipcRenderer.sendSync('emberquest:storage:get', key));
    return result.value ?? null;
  },
  setItem(key, value) {
    assertKey(key);
    if (typeof value !== 'string') throw new TypeError('Storage values must be strings.');
    unwrap(ipcRenderer.sendSync('emberquest:storage:set', { key, value }));
  },
  removeItem(key) {
    assertKey(key);
    unwrap(ipcRenderer.sendSync('emberquest:storage:remove', key));
  }
});

contextBridge.exposeInMainWorld('emberQuestDesktop', Object.freeze({
  isDesktop: true,
  platform: process.platform,
  storage
}));
