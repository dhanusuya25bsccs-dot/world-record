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

  function navigate(tab, subview, skipHash) {
    state.tab = tab;
    state.subview = subview || null;
    if (!skipHash) {
      const target = state.subview ? '#' + state.subview : '#' + state.tab;
      if (global.location.hash !== target) global.location.hash = target;
    }
    render();
    window.scrollTo(0, 0);
  }

  function syncFromHash() {
    const hash = (global.location.hash || '').replace(/^#/, '');
    if (hash === 'profile') {
      state.tab = 'home';
      state.subview = 'profile';
    } else if (NAV_ITEMS.some(item => item.id === hash)) {
      state.tab = hash;
      state.subview = null;
    }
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

    const avatarHtml = profile.avatarDataUrl
      ? '<img src="' + escapeHtml(profile.avatarDataUrl) + '" alt="Profile avatar">'
      : escapeHtml((profile.name || 'C').charAt(0).toUpperCase());

    return '<section class="screen">' +
      '<div class="hero-card">' +
        '<div class="avatar-badge" aria-hidden="true">' + avatarHtml + '</div>' +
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

  function renderProfileView() {
    const profile = state.profile || { name: '', bio: '', avatarDataUrl: '' };
    const skills = state.settings.skills || [];
    const skillsHtml = skills.map(skill =>
      '<div class="skill-chip-wrap">' +
      '<button type="button" class="skill-chip' + (state.settings.activeSkillId === skill.id ? ' selected' : '') + '"' +
      ' data-action="select-skill" data-skill-id="' + escapeHtml(skill.id) + '" aria-pressed="' +
      (state.settings.activeSkillId === skill.id ? 'true' : 'false') + '">' +
      '<span aria-hidden="true">' + (skill.icon || '✦') + '</span> ' + escapeHtml(skill.name) + '</button>' +
      (skill.isCustom ? '<button type="button" class="chip-remove" data-action="remove-skill"' +
        ' data-skill-id="' + escapeHtml(skill.id) + '" aria-label="Remove ' + escapeHtml(skill.name) + '">×</button>' : '') +
      '</div>'
    ).join('');

    const avatarPreview = profile.avatarDataUrl
      ? '<img class="avatar-preview" src="' + escapeHtml(profile.avatarDataUrl) + '" alt="Selected avatar">'
      : '<div class="avatar-preview avatar-placeholder" aria-hidden="true">' +
        escapeHtml((profile.name || 'C').charAt(0).toUpperCase()) + '</div>';

    return '<section class="screen">' +
      '<form id="profile-form" class="form-card" novalidate>' +
        '<h3 class="section-title">Your profile</h3>' +
        '<div class="avatar-row">' + avatarPreview +
          '<div class="avatar-actions">' +
            '<label class="field-label" for="profile-name">Display name</label>' +
            '<input id="profile-name" name="name" type="text" maxlength="40" required placeholder="e.g. Aarav"' +
            ' value="' + escapeHtml(profile.name || '') + '">' +
            '<button type="button" class="secondary-btn small-btn" data-action="pick-avatar">Choose photo</button>' +
          '</div>' +
        '</div>' +
        '<label class="field-label" for="profile-bio">Personal goal / bio</label>' +
        '<textarea id="profile-bio" name="bio" rows="3" maxlength="240" placeholder="What do you want to improve?">' +
          escapeHtml(profile.bio || '') + '</textarea>' +
        '<p id="profile-status" class="form-status" role="status"></p>' +
        '<button type="submit" class="primary-btn full-width">Save profile</button>' +
      '</form>' +
      '<div class="form-card">' +
        '<h3 class="section-title">Creative skill</h3>' +
        '<p class="muted small-text">Choose the skill you are practicing. Add your own if it is not listed.</p>' +
        '<div class="skill-grid">' + skillsHtml + '</div>' +
        '<div class="inline-form">' +
          '<input id="custom-skill-name" type="text" maxlength="32" placeholder="Custom skill name" aria-label="Custom skill name">' +
          '<button type="button" class="secondary-btn small-btn" data-action="add-skill">Add</button>' +
        '</div>' +
      '</div>' +
      '</section>';
  }

  function setProfileStatus(text, isError) {
    const el = document.getElementById('profile-status');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'form-status' + (isError ? ' error-text' : ' success-text');
  }

  function saveProfileForm(event) {
    event.preventDefault();
    const nameInput = document.getElementById('profile-name');
    const bioInput = document.getElementById('profile-bio');
    const name = (nameInput.value || '').trim();
    if (!name) {
      setProfileStatus('Please enter a display name.', true);
      nameInput.focus();
      return;
    }
    const profile = {
      name: name,
      bio: (bioInput.value || '').trim(),
      avatarDataUrl: (state.profile && state.profile.avatarDataUrl) || '',
      updatedAt: new Date().toISOString()
    };
    DB.saveProfile(profile);
    state.profile = profile;
    state.settings.profileComplete = true;
    DB.saveSettings(state.settings);
    render();
    setProfileStatus('Profile saved on this device.');
  }

  async function pickAvatar() {
    try {
      const file = await global.SkillStreakMedia.pickFile('photo');
      const dataUrl = await global.SkillStreakMedia.fileToDataUrl(file);
      const profile = Object.assign({}, state.profile || { name: 'Creator', bio: '' }, { avatarDataUrl: dataUrl });
      DB.saveProfile(profile);
      state.profile = profile;
      render();
      setProfileStatus('Avatar updated.');
    } catch (err) {
      if (err.message !== 'No file selected.') setProfileStatus('Could not load that image: ' + err.message, true);
    }
  }

  function selectSkill(id) {
    const skills = state.settings.skills || [];
    if (!skills.some(s => s.id === id)) return;
    state.settings.activeSkillId = id;
    DB.saveSettings(state.settings);
    render();
  }

  function addCustomSkill() {
    const input = document.getElementById('custom-skill-name');
    const name = (input.value || '').trim();
    if (!name) {
      setProfileStatus('Type a skill name first.', true);
      return;
    }
    const skills = state.settings.skills || [];
    if (skills.some(s => s.name.toLowerCase() === name.toLowerCase())) {
      setProfileStatus('That skill is already in your list.', true);
      return;
    }
    const skill = {
      id: 'custom-' + DB.generateId(),
      name: name,
      icon: '✦',
      isCustom: true
    };
    skills.push(skill);
    state.settings.skills = skills;
    state.settings.activeSkillId = skill.id;
    DB.saveSettings(state.settings);
    render();
    setProfileStatus('Added “' + name + '” and set it as your active skill.');
  }

  function removeCustomSkill(id) {
    const skills = (state.settings.skills || []).filter(s => !(s.id === id && s.isCustom));
    if (skills.length === (state.settings.skills || []).length) return;
    state.settings.skills = skills;
    if (state.settings.activeSkillId === id) state.settings.activeSkillId = skills[0] ? skills[0].id : '';
    DB.saveSettings(state.settings);
    render();
  }

  function render() {
    const main = document.getElementById('main-content');
    const header = document.getElementById('app-header');
    const nav = document.getElementById('bottom-nav');
    if (header) header.innerHTML = renderHeader();
    if (nav) nav.innerHTML = renderBottomNav();
    if (!main) return;

    if (state.subview === 'profile') {
      main.innerHTML = renderProfileView();
      const form = document.getElementById('profile-form');
      if (form) form.addEventListener('submit', saveProfileForm);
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
    else if (action === 'pick-avatar') pickAvatar();
    else if (action === 'select-skill') selectSkill(target.getAttribute('data-skill-id'));
    else if (action === 'add-skill') addCustomSkill();
    else if (action === 'remove-skill') removeCustomSkill(target.getAttribute('data-skill-id'));
  }

  async function init() {
    applyTheme();
    syncFromHash();
    global.addEventListener('hashchange', function () { syncFromHash(); render(); });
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
    syncFromHash: syncFromHash,
    escapeHtml: escapeHtml,
    todayISO: todayISO,
    computeStats: computeStats,
    saveProfileForm: saveProfileForm,
    selectSkill: selectSkill,
    addCustomSkill: addCustomSkill,
    removeCustomSkill: removeCustomSkill,
    render: render,
    init: init
  };

  document.addEventListener('DOMContentLoaded', init);
})(window);
