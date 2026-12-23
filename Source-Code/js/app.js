/* SkillStreak — application state, navigation and screen rendering */
(function (global) {
  'use strict';

  const state = {
    tab: 'home',
    db: null,
    settings: {},
    profile: null,
    records: []
  };

  async function init() {
    try {
      state.db = await global.SkillStreakDB.openDb();
      state.settings = global.SkillStreakDB.getSettings();
    } catch (err) {
      console.error('SkillStreak storage initialization failed:', err);
    }
    render();
  }

  function render() {
    const main = document.getElementById('main-content');
    const nav = document.getElementById('bottom-nav');
    if (main) main.innerHTML = '<h1>SkillStreak</h1><p>Creative skill practice journal</p>';
    if (nav) nav.innerHTML = '';
  }

  global.SkillStreakApp = { state: state, init: init, render: render };

  document.addEventListener('DOMContentLoaded', init);
})(window);
