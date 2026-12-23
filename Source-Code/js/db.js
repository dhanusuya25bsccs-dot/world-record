/* SkillStreak — offline user-scoped storage (localStorage + IndexedDB v2) */
(function (global) {
  'use strict';

  const DB_NAME = 'skillstreak-db';
  const DB_VERSION = 2;
  const RECORDS_STORE = 'records';
  const DATE_INDEX = 'date';
  const USER_INDEX = 'userId';
  const LEGACY_USER = 'legacy';

  const LEGACY_SETTINGS_KEY = 'skillstreak.settings';
  const LEGACY_PROFILE_KEY = 'skillstreak.profile';
  const LEGACY_PENDING_KEY = 'skillstreak.legacy.pending';

  const PRESET_SKILLS = [
    { id: 'drawing', name: 'Drawing', icon: '✏️', color: '#7c5cff', isCustom: false },
    { id: 'painting', name: 'Painting', icon: '🎨', color: '#ff6b9d', isCustom: false },
    { id: 'music', name: 'Music', icon: '🎵', color: '#00b4a6', isCustom: false },
    { id: 'dance', name: 'Dance', icon: '💃', color: '#ff8a4c', isCustom: false },
    { id: 'writing', name: 'Writing', icon: '📝', color: '#4d8dff', isCustom: false },
    { id: 'photography', name: 'Photography', icon: '📷', color: '#9b6bff', isCustom: false },
    { id: 'craft', name: 'Craft', icon: '🧵', color: '#e85d75', isCustom: false },
    { id: 'calligraphy', name: 'Calligraphy', icon: '🖋️', color: '#2aa876', isCustom: false }
  ];

  function settingsKey(userId) {
    return userId ? 'skillstreak.user.' + userId + '.settings' : LEGACY_SETTINGS_KEY;
  }

  function profileKey(userId) {
    return userId ? 'skillstreak.user.' + userId + '.profile' : LEGACY_PROFILE_KEY;
  }

  function defaultSettings() {
    return {
      theme: 'system',
      skills: PRESET_SKILLS.slice(),
      activeSkillId: 'drawing',
      profileComplete: false
    };
  }

  function parseJson(raw, fallback) {
    try {
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function getSettings(userId) {
    const saved = parseJson(global.localStorage.getItem(settingsKey(userId)), {}) || {};
    const defaults = defaultSettings();
    return Object.assign(defaults, saved, {
      skills: Array.isArray(saved.skills) && saved.skills.length
        ? saved.skills.map(s => Object.assign({ color: '#7c5cff', icon: '✦', isCustom: false }, s))
        : defaults.skills
    });
  }

  function saveSettings(settings, userId) {
    global.localStorage.setItem(settingsKey(userId), JSON.stringify(settings));
  }

  function getProfile(userId) {
    return parseJson(global.localStorage.getItem(profileKey(userId)), null);
  }

  function saveProfile(profile, userId) {
    global.localStorage.setItem(profileKey(userId), JSON.stringify(profile));
  }

  function hasLegacyData() {
    return global.localStorage.getItem(LEGACY_PENDING_KEY) === '1';
  }

  function markLegacyPending() {
    if (!global.localStorage.getItem(LEGACY_PENDING_KEY)) {
      global.localStorage.setItem(LEGACY_PENDING_KEY, '1');
    }
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB is not available in this browser.'));
        return;
      }
      const request = global.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function (event) {
        const db = request.result;
        const tx = event.target.transaction;
        if (event.oldVersion >= 1 ||
            global.localStorage.getItem(LEGACY_PROFILE_KEY) ||
            global.localStorage.getItem(LEGACY_SETTINGS_KEY)) {
          markLegacyPending();
        }
        let store;
        if (!db.objectStoreNames.contains(RECORDS_STORE)) {
          store = db.createObjectStore(RECORDS_STORE, { keyPath: 'id' });
          store.createIndex(DATE_INDEX, 'date', { unique: false });
          store.createIndex(USER_INDEX, USER_INDEX, { unique: false });
          return;
        }
        store = tx.objectStore(RECORDS_STORE);
        if (!store.indexNames.contains(DATE_INDEX)) store.createIndex(DATE_INDEX, 'date', { unique: false });
        if (!store.indexNames.contains(USER_INDEX)) store.createIndex(USER_INDEX, USER_INDEX, { unique: false });
        // Tag existing v1 records as legacy without deleting anything.
        const cursorRequest = store.openCursor();
        cursorRequest.onsuccess = function () {
          const cursor = cursorRequest.result;
          if (!cursor) return;
          const value = cursor.value;
          if (!value.userId) {
            value.userId = LEGACY_USER;
            cursor.update(value);
            markLegacyPending();
          }
          cursor.continue();
        };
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
        db.close();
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

  function getAllRecords(userId) {
    return runStore('readonly', store => {
      if (userId) return store.index(USER_INDEX).getAll(userId);
      return store.getAll();
    }).then(records => {
      return (records || []).sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });
    });
  }

  function putRecord(record) {
    return runStore('readwrite', store => store.put(record));
  }

  function deleteRecord(id, userId) {
    if (!userId) return runStore('readwrite', store => store.delete(id));
    return runStore('readwrite', store => new Promise((resolve, reject) => {
      const getReq = store.get(id);
      getReq.onsuccess = function () {
        const existing = getReq.result;
        if (!existing) { resolve(); return; }
        if (existing.userId !== userId) {
          // Reject on the next task so the IndexedDB event handler stays clean.
          global.setTimeout(function () { reject(new Error('You do not own this practice record.')); }, 0);
          return;
        }
        const delReq = store.delete(id);
        delReq.onsuccess = function () { resolve(); };
        delReq.onerror = function () { reject(delReq.error); };
      };
      getReq.onerror = function () { reject(getReq.error); };
    }));
  }

  function claimLegacy(userId) {
    if (!userId) return Promise.resolve(false);
    return runStore('readwrite', store => new Promise((resolve, reject) => {
      let claimed = false;
      const cursorRequest = store.openCursor();
      cursorRequest.onsuccess = function () {
        const cursor = cursorRequest.result;
        if (!cursor) { resolve(claimed); return; }
        if (cursor.value.userId === LEGACY_USER) {
          cursor.value.userId = userId;
          cursor.update(cursor.value);
          claimed = true;
        }
        cursor.continue();
      };
      cursorRequest.onerror = function () { reject(cursorRequest.error); };
    })).then(claimed => {
      const legacyProfile = getProfile(null);
      const legacySettings = getSettings(null);
      if (legacyProfile && !getProfile(userId)) saveProfile(legacyProfile, userId);
      if ((legacyProfile || global.localStorage.getItem(LEGACY_SETTINGS_KEY)) && !global.localStorage.getItem(settingsKey(userId))) {
        saveSettings(legacySettings, userId);
      }
      global.localStorage.removeItem(LEGACY_PENDING_KEY);
      // Original v1 keys stay intact so no prior project data is deleted.
      return claimed;
    });
  }

  function generateId() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return 'rec-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9);
  }

  global.SkillStreakDB = {
    DB_VERSION: DB_VERSION,
    LEGACY_USER: LEGACY_USER,
    PRESET_SKILLS: PRESET_SKILLS,
    defaultSettings: defaultSettings,
    getSettings: getSettings,
    saveSettings: saveSettings,
    getProfile: getProfile,
    saveProfile: saveProfile,
    hasLegacyData: hasLegacyData,
    openDb: openDb,
    getAllRecords: getAllRecords,
    putRecord: putRecord,
    deleteRecord: deleteRecord,
    claimLegacy: claimLegacy,
    generateId: generateId
  };
})(window);
