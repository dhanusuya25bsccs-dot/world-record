/* SkillStreak — application state, navigation and screen rendering */
(function (global) {
  'use strict';

  const DB = global.SkillStreakDB;

  const NAV_ITEMS = [
    { id: 'home', label: 'Home', icon: '⌂' },
    { id: 'log', label: 'Log', icon: '➕' },
    { id: 'history', label: 'History', icon: '☰' },
    { id: 'progress', label: 'Progress', icon: '◫' }
  ];

  const state = {
    tab: 'home',
    subview: null,
    settings: DB.getSettings(),
    profile: DB.getProfile(),
    records: [],
    storageError: null
  };

  function activeSkill() {
    const skills = state.settings.skills || [];
    return skills.find(s => s.id === state.settings.activeSkillId) || skills[0] || null;
  }

  function applyTheme() {
    const pref = state.settings.theme || 'system';
    const dark = pref === 'dark' || (pref === 'system' &&
      global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    state.settings.theme = current === 'dark' ? 'light' : 'dark';
    DB.saveSettings(state.settings);
    applyTheme();
    render();
  }

  function navigate(tab, subview) {
    state.tab = tab;
    state.subview = subview || null;
    render();
    window.scrollTo(0, 0);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
      '-' + String(d.getDate()).padStart(2, '0');
  }

  function renderHeader() {
    const titles = {
      home: 'SkillStreak',
      log: 'Log Practice',
      history: 'History',
      progress: 'Progress'
    };
    const title = state.subview === 'profile' ? 'Profile & Skills' : (titles[state.tab] || 'SkillStreak');
    const themeIcon = document.documentElement.getAttribute('data-theme') === 'dark' ? '☀' : '☾';
    const backButton = state.subview
      ? '<button type="button" class="icon-btn" data-action="back" aria-label="Back">←</button>'
      : '<span class="brand-mark" aria-hidden="true">✦</span>';
    return '<header class="top-bar">' + backButton +
      '<h1 class="top-bar-title">' + escapeHtml(title) + '</h1>' +
      '<button type="button" class="icon-btn" data-action="theme" aria-label="Toggle dark mode" title="Toggle theme">' +
      themeIcon + '</button></header>';
  }

  function renderBottomNav() {
    return NAV_ITEMS.map(item =>
      '<button type="button" class="nav-item' + (state.tab === item.id && !state.subview ? ' active' : '') + '"' +
      ' data-action="nav" data-tab="' + item.id + '" aria-current="' +
      (state.tab === item.id && !state.subview ? 'page' : 'false') + '">' +
      '<span class="nav-icon" aria-hidden="true">' + item.icon + '</span>' +
      '<span class="nav-label">' + item.label + '</span></button>'
    ).join('');
  }

  function computeStats() {
    const records = state.records || [];
    const totalMinutes = records.reduce((sum, r) => sum + (Number(r.durationMinutes) || 0), 0);
    const dates = new Set(records.map(r => r.date).filter(Boolean));
    return { sessions: records.length, minutes: totalMinutes, days: dates.size };
  }

  function renderHome() {
    const profile = state.profile || { name: 'Creator' };
    const skill = activeSkill();
    const stats = computeStats();
    const recent = (state.records || []).slice(0, 3);

    const recentHtml = recent.length
      ? recent.map(r =>
          '<li class="list-row"><span class="row-icon">' + (r.skillIcon || '✦') + '</span>' +
          '<span class="row-main"><strong>' + escapeHtml(r.skillName || 'Practice') + '</strong>' +
          '<small>' + escapeHtml(r.date) + ' · ' + (r.durationMinutes || 0) + ' min</small></span></li>'
        ).join('')
      : '<li class="empty-inline">No practice sessions yet. Tap “Log Practice” to record your first one.</li>';

    return '<section class="screen">' +
      '<div class="hero-card">' +
        '<div class="avatar-badge" aria-hidden="true">' + escapeHtml((profile.name || 'C').charAt(0).toUpperCase()) + '</div>' +
        '<div class="hero-copy"><p class="eyebrow">Welcome back</p>' +
        '<h2>' + escapeHtml(profile.name || 'Creator') + '</h2>' +
        '<p class="muted">Active skill: <strong>' + (skill ? (skill.icon + ' ' + escapeHtml(skill.name)) : 'None selected') + '</strong></p>' +
        '</div>' +
        '<button type="button" class="link-btn" data-action="profile">Edit</button>' +
      '</div>' +
      '<div class="stat-grid">' +
        '<div class="stat-card"><strong>' + stats.sessions + '</strong><span>Sessions</span></div>' +
        '<div class="stat-card"><strong>' + stats.minutes + '</strong><span>Minutes</span></div>' +
        '<div class="stat-card"><strong>' + stats.days + '</strong><span>Days</span></div>' +
      '</div>' +
      '<button type="button" class="primary-btn full-width" data-action="nav" data-tab="log">＋ Log Practice</button>' +
      '<h3 class="section-title">Recent practice</h3>' +
      '<ul class="card-list">' + recentHtml + '</ul>' +
      (state.storageError ? '<p class="error-banner" role="alert">Storage warning: ' + escapeHtml(state.storageError) + '</p>' : '') +
      '</section>';
  }

  function renderPlaceholder(title, message) {
    return '<section class="screen"><div class="empty-state"><div class="empty-icon" aria-hidden="true">✦</div>' +
      '<h2>' + escapeHtml(title) + '</h2><p class="muted">' + escapeHtml(message) + '</p></div></section>';
  }

  function render() {
    const main = document.getElementById('main-content');
    const header = document.getElementById('app-header');
    const nav = document.getElementById('bottom-nav');
    if (header) header.innerHTML = renderHeader();
    if (nav) nav.innerHTML = renderBottomNav();
    if (!main) return;

    if (state.subview === 'profile') {
      main.innerHTML = renderPlaceholder('Profile & Skills', 'Profile editing and skill selection arrive in the next milestone.');
      return;
    }
    switch (state.tab) {
      case 'home': main.innerHTML = renderHome(); break;
      case 'log': main.innerHTML = renderPlaceholder('Log Practice', 'Photo, audio, and video practice logging arrives in the next milestone.'); break;
      case 'history': main.innerHTML = renderPlaceholder('History', 'Your practice timeline arrives in the next milestone.'); break;
      case 'progress': main.innerHTML = renderPlaceholder('Progress', 'Progress comparison across dates arrives in the next milestone.'); break;
      default: main.innerHTML = renderHome();
    }
  }

  function handleClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.getAttribute('data-action');
    if (action === 'nav') navigate(target.getAttribute('data-tab'));
    else if (action === 'theme') toggleTheme();
    else if (action === 'profile') navigate('home', 'profile');
    else if (action === 'back') navigate(state.tab, null);
  }

  async function init() {
    applyTheme();
    document.addEventListener('click', handleClick);
    try {
      const db = await DB.openDb();
      state.records = await DB.getAllRecords();
      db.close();
    } catch (err) {
      state.storageError = err.message || 'Unable to open local database.';
      console.error('SkillStreak storage initialization failed:', err);
    }
    render();
  }

  global.SkillStreakApp = {
    state: state,
    NAV_ITEMS: NAV_ITEMS,
    activeSkill: activeSkill,
    applyTheme: applyTheme,
    toggleTheme: toggleTheme,
    navigate: navigate,
    escapeHtml: escapeHtml,
    todayISO: todayISO,
    computeStats: computeStats,
    render: render,
    init: init
  };

  document.addEventListener('DOMContentLoaded', init);
})(window);
