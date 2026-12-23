/* SkillStreak — offline storage module (localStorage + IndexedDB) */
(function (global) {
  'use strict';

  const DB_NAME = 'skillstreak-db';
  const DB_VERSION = 1;
  const RECORDS_STORE = 'records';
  const SETTINGS_KEY = 'skillstreak.settings';
  const PROFILE_KEY = 'skillstreak.profile';

  const PRESET_SKILLS = [
    { id: 'drawing', name: 'Drawing', icon: '✏️', isCustom: false },
    { id: 'painting', name: 'Painting', icon: '🎨', isCustom: false },
    { id: 'music', name: 'Music', icon: '🎵', isCustom: false },
    { id: 'dance', name: 'Dance', icon: '💃', isCustom: false },
    { id: 'writing', name: 'Writing', icon: '📝', isCustom: false },
    { id: 'photography', name: 'Photography', icon: '📷', isCustom: false },
    { id: 'craft', name: 'Craft', icon: '🧵', isCustom: false },
    { id: 'calligraphy', name: 'Calligraphy', icon: '🖋️', isCustom: false }
  ];

  function defaultSettings() {
    return {
      theme: 'system',
      skills: PRESET_SKILLS.slice(),
      activeSkillId: 'drawing',
      profileComplete: false
    };
  }

  function getSettings() {
    try {
      const saved = JSON.parse(global.localStorage.getItem(SETTINGS_KEY) || '{}');
      const defaults = defaultSettings();
      return Object.assign(defaults, saved, {
        skills: Array.isArray(saved.skills) && saved.skills.length ? saved.skills : defaults.skills
      });
    } catch (err) {
      return defaultSettings();
    }
  }

  function saveSettings(settings) {
    global.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  function getProfile() {
    try {
      return JSON.parse(global.localStorage.getItem(PROFILE_KEY) || 'null');
    } catch (err) {
      return null;
    }
  }

  function saveProfile(profile) {
    global.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  }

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
          const store = db.createObjectStore(RECORDS_STORE, { keyPath: 'id' });
          store.createIndex('date', 'date', { unique: false });
        }
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error('Failed to open IndexedDB.')); };
    });
  }

  function runStore(mode, operation) {
    return openDb().then(db => new Promise((resolve, reject) => {
      const tx = db.transaction(RECORDS_STORE, mode);
      const store = tx.objectStore(RECORDS_STORE);
      let result;
      try {
        result = operation(store);
      } catch (err) {
        reject(err);
        return;
      }
      tx.oncomplete = function () {
        db.close();
        if (result && typeof result.onsuccess !== 'undefined') resolve(result.result);
        else resolve(result);
      };
      tx.onerror = function () {
        db.close();
        reject(tx.error || new Error('IndexedDB transaction failed.'));
      };
    }));
  }

  function getAllRecords() {
    return runStore('readonly', store => store.getAll()).then(records => {
      return (records || []).sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });
    });
  }

  function putRecord(record) {
    return runStore('readwrite', store => store.put(record));
  }

  function deleteRecord(id) {
    return runStore('readwrite', store => store.delete(id));
  }

  function generateId() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return 'rec-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9);
  }

  global.SkillStreakDB = {
    PRESET_SKILLS: PRESET_SKILLS,
    defaultSettings: defaultSettings,
    getSettings: getSettings,
    saveSettings: saveSettings,
    getProfile: getProfile,
    saveProfile: saveProfile,
    openDb: openDb,
    getAllRecords: getAllRecords,
    putRecord: putRecord,
    deleteRecord: deleteRecord,
    generateId: generateId
  };
})(window);
