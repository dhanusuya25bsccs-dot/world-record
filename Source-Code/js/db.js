/* SkillStreak — offline storage module (localStorage + IndexedDB) */
(function (global) {
  'use strict';

  const DB_NAME = 'skillstreak-db';
  const DB_VERSION = 1;
  const RECORDS_STORE = 'records';
  const SETTINGS_KEY = 'skillstreak.settings';

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB is not available in this browser.'));
        return;
      }
      const request = global.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function () {
        const db = request.result;
        if (!db.objectStoreNames.contains(RECORDS_STORE)) {
          db.createObjectStore(RECORDS_STORE, { keyPath: 'id' });
        }
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error('Failed to open IndexedDB.')); };
    });
  }

  function getSettings() {
    try {
      return JSON.parse(global.localStorage.getItem(SETTINGS_KEY) || '{}');
    } catch (err) {
      return {};
    }
  }

  function saveSettings(settings) {
    global.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  global.SkillStreakDB = {
    openDb: openDb,
    getSettings: getSettings,
    saveSettings: saveSettings
  };
})(window);
