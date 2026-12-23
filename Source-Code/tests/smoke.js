/* SkillStreak in-browser functional smoke test — backs up and restores local data. */
(function (global) {
  'use strict';

  const results = [];
  const DB = global.SkillStreakDB;
  const app = global.SkillStreakApp;
  const SETTINGS_KEY = 'skillstreak.settings';
  const PROFILE_KEY = 'skillstreak.profile';

  function assert(condition, label, detail) {
    results.push({ name: label, pass: Boolean(condition), detail: detail || '' });
    if (!condition) throw new Error('Assertion failed: ' + label + (detail ? ' (' + detail + ')' : ''));
  }

  function setField(id, value) {
    const el = document.getElementById(id);
    if (!el) throw new Error('Missing field: ' + id);
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function waitForReady() {
    for (let i = 0; i < 80; i++) {
      if (app.state.ready) return;
      await new Promise(r => setTimeout(r, 50));
    }
    throw new Error('App did not initialize in time.');
  }

  async function saveRecord(type, name, date, minutes) {
    app.navigate('log');
    app.setLogMediaType(type);
    setField('log-skill', 'drawing');
    setField('log-date', date);
    setField('log-duration', String(minutes));
    setField('log-caption', 'Test ' + type);
    setField('log-note', 'Initial note for ' + type);
    if (type !== 'none') {
      app.attachLogMedia(new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'application/octet-stream' }), name);
    }
    document.getElementById('log-form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    await new Promise(r => setTimeout(r, 400));
    return app.state.records[0];
  }

  async function run() {
    const backup = {
      settings: global.localStorage.getItem(SETTINGS_KEY),
      profile: global.localStorage.getItem(PROFILE_KEY),
      records: (await DB.getAllRecords()).slice()
    };

    try {
      await waitForReady();
      assert((app.state.settings.skills || []).length >= 8, 'Preset creative skills seeded');

      app.navigate('home', 'profile');
      setField('profile-name', 'Test Creator');
      setField('profile-bio', 'Improve daily drawing');
      document.getElementById('profile-form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      assert(app.state.profile && app.state.profile.name === 'Test Creator', 'Profile saves display name');
      assert(JSON.parse(global.localStorage.getItem(PROFILE_KEY)).bio === 'Improve daily drawing', 'Profile persists to localStorage');

      app.selectSkill('music');
      assert(app.state.settings.activeSkillId === 'music', 'Active creative skill changes');
      assert(JSON.parse(global.localStorage.getItem(SETTINGS_KEY)).activeSkillId === 'music', 'Active skill persists');

      app.selectSkill('drawing');
      const photo = await saveRecord('photo', 'sketch.png', '2026-11-01', 30);
      assert(photo && photo.mediaType === 'photo' && photo.mediaBlob && photo.mediaBlob.size === 4,
        'Photo practice record with blob saved to IndexedDB');
      const audio = await saveRecord('audio', 'tune.webm', '2026-11-01', 20);
      assert(audio && audio.mediaType === 'audio' && audio.mediaName === 'tune.webm', 'Audio practice record saved');
      const video = await saveRecord('video', 'clip.webm', '2026-11-03', 50);
      assert(video && video.mediaType === 'video' && video.mediaName === 'clip.webm', 'Video practice record saved');
      const noMedia = await saveRecord('none', '', '2026-11-03', 15);
      assert(noMedia && noMedia.mediaType === 'none' && noMedia.mediaBlob === null, 'No-media practice record saved');

      app.state.historyFilter = { skillId: 'all', mediaType: 'all' };
      app.navigate('history');
      assert(document.querySelectorAll('.timeline-card').length === 4, 'Timeline renders all saved sessions');
      const mediaSelect = document.getElementById('filter-media');
      mediaSelect.value = 'audio';
      mediaSelect.dispatchEvent(new Event('change', { bubbles: true }));
      assert(document.querySelectorAll('.timeline-card').length === 1, 'Media filter narrows timeline');
      app.state.historyFilter = { skillId: 'all', mediaType: 'all' };
      app.navigate('history');

      app.openRecord(video.id);
      assert(Boolean(document.querySelector('#main-content video')), 'Record detail renders video player from blob');
      app.startEditReview();
      setField('review-note', 'Improved timing');
      app.setRating(5);
      setField('review-note', 'Improved timing');
      document.getElementById('review-form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      await new Promise(r => setTimeout(r, 400));
      const reviewed = app.state.records.find(r => r.id === video.id);
      assert(reviewed.selfReview.note === 'Improved timing' && reviewed.selfReview.rating === 5,
        'Self-review note and rating saved');

      app.navigate('progress');
      const from = document.getElementById('compare-from');
      const to = document.getElementById('compare-to');
      setField('compare-from', '2026-11-01');
      setField('compare-to', '2026-11-03');
      const nov1 = app.statsForDate('2026-11-01');
      const nov3 = app.statsForDate('2026-11-03');
      assert(nov1.sessions === 2 && nov1.minutes === 50, 'Date stats for first date correct');
      assert(nov3.sessions === 2 && nov3.minutes === 65, 'Date stats for second date correct');
      assert(document.querySelector('.delta-pill').textContent.includes('+15 min'), 'Comparison delta shown');

      await DB.deleteRecord(noMedia.id);
      await app.refreshRecords();
      assert(app.state.records.length === 3, 'Record deletion updates state and IndexedDB');

      app.toggleTheme();
      const toggledTheme = document.documentElement.getAttribute('data-theme');
      assert(toggledTheme === 'dark' || toggledTheme === 'light', 'Theme toggle applies a theme');
      app.toggleTheme();

      const out = document.getElementById('test-output');
      const summary = results.filter(r => r.pass).length + '/' + results.length + ' checks passed';
      out.innerHTML = '<h2>' + summary + '</h2><ul class="card-list">' +
        results.map(r => '<li class="list-row"><span>' + (r.pass ? '✅' : '❌') + '</span><span class="row-main">' +
          r.name + '</span></li>').join('') + '</ul>';
      global.__SMOKE_RESULTS__ = { total: results.length, passed: results.filter(r => r.pass).length, results: results };
    } catch (err) {
      const out = document.getElementById('test-output');
      out.innerHTML = '<h2>Tests failed</h2><p class="error-banner">' + err.message + '</p><ul>' +
        results.map(r => '<li>' + (r.pass ? '✅' : '❌') + ' ' + r.name + '</li>').join('') + '</ul>';
      global.__SMOKE_RESULTS__ = { total: results.length, passed: results.filter(r => r.pass).length, error: err.message, results: results };
    } finally {
      // Restore the user's previous local data exactly.
      if (backup.settings === null) global.localStorage.removeItem(SETTINGS_KEY);
      else global.localStorage.setItem(SETTINGS_KEY, backup.settings);
      if (backup.profile === null) global.localStorage.removeItem(PROFILE_KEY);
      else global.localStorage.setItem(PROFILE_KEY, backup.profile);
      const db = await DB.openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('records', 'readwrite');
        tx.objectStore('records').clear();
        backup.records.forEach(r => tx.objectStore('records').put(r));
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      await app.refreshRecords();
    }
  }

  document.addEventListener('DOMContentLoaded', run);
})(window);
