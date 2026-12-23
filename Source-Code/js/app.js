/* SkillStreak — application state, navigation and screen rendering */
(function (global) {
  'use strict';

  const DB = global.SkillStreakDB;
  const Auth = global.SkillStreakAuth;
  const AUTH_BYPASS = global.__SKILLSTREAK_SKIP_AUTH__ === true;

  const ICON_PATHS = {
    spark: '<path d="M12 2l2.1 6.4L20.5 10.5l-6.4 2.1L12 19l-2.1-6.4L3.5 10.5l6.4-2.1L12 2z"/><path d="M19 17l.9 2.6L22.5 20.5l-2.6.9L19 24l-.9-2.6-2.6-.9 2.6-.9L19 17z"/>',
    home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 001 1h4v-6h4v6h4a1 1 0 001-1V9.5"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    chart: '<path d="M4 20V11M10 20V5M16 20v-7M22 20V8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    logout: '<path d="M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4"/><path d="M15 8l4 4-4 4M9 12h10"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    camera: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8 7l1.5-3h5L16 7"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3M9 21h6"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-9 9"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>'
  };

  function icon(name, size) {
    const path = ICON_PATHS[name] || ICON_PATHS.spark;
    return '<svg viewBox="0 0 24 24" width="' + (size || 20) + '" height="' + (size || 20) +
      '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      path + '</svg>';
  }

  const NAV_ITEMS = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'log', label: 'Log', icon: 'plus' },
    { id: 'history', label: 'History', icon: 'history' },
    { id: 'progress', label: 'Progress', icon: 'chart' },
    { id: 'profile', label: 'Profile', icon: 'user' }
  ];

  const state = {
    currentUser: Auth ? Auth.currentUser() : null,
    authMode: 'login',
    authStatus: '',
    authBusy: false,
    passwordVisible: false,
    tab: 'home',
    subview: null,
    settings: DB.getSettings(Auth && Auth.currentUser() ? Auth.currentUser().id : null),
    profile: DB.getProfile(Auth && Auth.currentUser() ? Auth.currentUser().id : null),
    records: [],
    storageError: null,
    historyFilter: { skillId: 'all', mediaType: 'all', query: '' },
    viewingRecordId: null,
    detailPreviewUrl: null,
    editingReview: false,
    reviewDraft: { note: '', rating: 0 },
    compare: { fromDate: '', toDate: '' },
    logDraft: {
      mediaType: 'photo',
      mediaBlob: null,
      mediaName: '',
      fields: {},
      recording: null,
      recordingSeconds: 0
    }
  };

  function activeUserId() {
    return state.currentUser ? state.currentUser.id : null;
  }

  function activeSkill() {
    const skills = state.settings.skills || [];
    return skills.find(s => s.id === state.settings.activeSkillId) || skills[0] || null;
  }

  function toast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.textContent = message;
    container.appendChild(el);
    global.setTimeout(function () { el.remove(); }, 3200);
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
    DB.saveSettings(state.settings, activeUserId());
    applyTheme();
    render();
  }

  function stopActiveRecording() {
    const draft = state.logDraft;
    if (!draft) return;
    if (draft.recordingTimer) {
      global.clearInterval(draft.recordingTimer);
      draft.recordingTimer = null;
    }
    if (draft.recording) {
      draft.recording.cancel();
      draft.recording = null;
      draft.recordingSeconds = 0;
    }
  }

  function navigate(tab, subview, skipHash) {
    if (state.tab === 'log' && (tab !== 'log' || subview)) stopActiveRecording();
    state.tab = tab;
    state.subview = subview || null;
    if (!skipHash) {
      const target = state.subview === 'record'
        ? '#record/' + (state.viewingRecordId || '')
        : state.subview ? '#' + state.subview : '#' + state.tab;
      if (global.location.hash !== target) global.location.hash = target;
    }
    render();
    window.scrollTo(0, 0);
  }

  function syncFromHash() {
    const hash = (global.location.hash || '').replace(/^#/, '');
    if (hash === 'profile') {
      state.tab = 'profile';
      state.subview = null;
    } else if (hash.startsWith('record/')) {
      state.tab = 'history';
      state.subview = 'record';
      state.viewingRecordId = hash.slice('record/'.length);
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
      progress: 'Progress',
      profile: 'Profile & Skills'
    };
    const title = state.subview === 'profile' ? 'Profile & Skills'
      : state.subview === 'record' ? 'Practice Detail'
      : (titles[state.tab] || 'SkillStreak');
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const backButton = state.subview
      ? '<button type="button" class="icon-btn" data-action="back" aria-label="Back">' + icon('back') + '</button>'
      : '<span class="brand-mark" aria-hidden="true">' + icon('spark', 20) + '</span>';
    const user = state.currentUser;
    const accountChip = user
      ? '<button type="button" class="icon-btn" data-action="profile" aria-label="Your profile" title="' +
        escapeHtml(user.name) + '">' + escapeHtml((user.name || 'U').charAt(0).toUpperCase()) + '</button>'
      : '';
    return '<header class="top-bar">' + backButton +
      '<h1 class="top-bar-title">' + escapeHtml(title) + '</h1>' +
      accountChip +
      '<button type="button" class="icon-btn" data-action="theme" aria-label="Toggle dark mode" title="Toggle theme">' +
      icon(dark ? 'sun' : 'moon') + '</button></header>';
  }

  function renderBottomNav() {
    return NAV_ITEMS.map(item => {
      const active = (state.subview === 'profile' && item.id === 'profile') ||
        (state.tab === item.id && (!state.subview || state.subview === 'profile'));
      return '<button type="button" class="nav-item' + (active ? ' active' : '') + '"' +
        ' data-action="nav" data-tab="' + item.id + '" aria-current="' +
        (active ? 'page' : 'false') + '">' + icon(item.icon, 21) +
        '<span>' + item.label + '</span></button>';
    }).join('');
  }

  function renderAuthScreen() {
    const signup = state.authMode === 'signup';
    const legacy = DB.hasLegacyData();
    return '<div class="auth-screen">' +
      '<div class="auth-orb one" aria-hidden="true"></div><div class="auth-orb two" aria-hidden="true"></div>' +
      '<div class="auth-card"><div class="auth-brand">' +
        '<div class="auth-logo" aria-hidden="true">' + icon('spark', 26) + '</div>' +
        '<div><h1>SkillStreak</h1><p>Your creative practice journal</p></div></div>' +
      '<div class="auth-tabs" role="tablist">' +
        '<button type="button" role="tab" class="auth-tab' + (signup ? '' : ' active') + '"' +
          ' aria-selected="' + (!signup ? 'true' : 'false') + '" data-action="auth-mode" data-mode="login">Sign In</button>' +
        '<button type="button" role="tab" class="auth-tab' + (signup ? ' active' : '') + '"' +
          ' aria-selected="' + (signup ? 'true' : 'false') + '" data-action="auth-mode" data-mode="signup">Create Account</button>' +
      '</div>' +
      '<form id="auth-form" class="auth-form" novalidate>' +
        (signup ? '<div><label class="field-label" for="auth-name">Full name</label>' +
          '<input id="auth-name" class="auth-input" type="text" autocomplete="name" maxlength="50" required placeholder="Your name"></div>' : '') +
        '<div><label class="field-label" for="auth-email">Email address</label>' +
          '<input id="auth-email" class="auth-input" type="email" autocomplete="email" required placeholder="you@example.com">' +
          '</div>' +
        '<div><label class="field-label" for="auth-password">Password</label>' +
          '<div class="input-wrap"><input id="auth-password" class="auth-input" type="' +
            (state.passwordVisible ? 'text' : 'password') + '" autocomplete="' +
            (signup ? 'new-password' : 'current-password') + '" required minlength="8" placeholder="' +
            (signup ? 'At least 8 characters' : 'Your password') + '">' +
          '<button type="button" class="input-toggle" data-action="toggle-password" aria-label="Show or hide password">' +
            (state.passwordVisible ? 'Hide' : 'Show') + '</button></div></div>' +
        '<p id="auth-status" class="form-status" role="status">' + escapeHtml(state.authStatus) + '</p>' +
        '<button type="submit" class="primary-btn full-width"' + (state.authBusy ? ' disabled' : '') + '>' +
          (signup ? 'Create my account' : 'Sign in') + '</button>' +
      '</form>' +
      (legacy ? '<div class="legacy-banner"><strong>Existing journal found on this device</strong>' +
        '<span>Create your first account to keep your previous profile and practice records. Nothing is deleted.</span></div>' : '') +
      '<p class="auth-footnote">Accounts and practice media stay private on this device. Password is stored as a salted one-way hash, never plain text.</p>' +
      '</div></div>';
  }

  function setAuthStatus(text, isError) {
    state.authStatus = text || '';
    const el = document.getElementById('auth-status');
    if (el) {
      el.textContent = state.authStatus;
      el.className = 'form-status' + (isError ? ' error-text' : ' success-text');
    }
  }

  function setAuthMode(mode) {
    state.authMode = mode;
    state.authStatus = '';
    render();
  }

  async function loadUserData() {
    const uid = activeUserId();
    state.settings = DB.getSettings(uid);
    state.profile = DB.getProfile(uid) || (state.currentUser
      ? { name: state.currentUser.name, bio: '', avatarDataUrl: '' } : null);
    state.historyFilter = { skillId: 'all', mediaType: 'all', query: '' };
    state.viewingRecordId = null;
    state.editingReview = false;
    applyTheme();
    await refreshRecords();
  }

  async function submitAuthForm(event) {
    event.preventDefault();
    if (!Auth || state.authBusy) return;
    const nameEl = document.getElementById('auth-name');
    const emailEl = document.getElementById('auth-email');
    const passwordEl = document.getElementById('auth-password');
    const input = {
      name: nameEl ? nameEl.value : '',
      email: emailEl ? emailEl.value : '',
      password: passwordEl ? passwordEl.value : ''
    };
    state.authBusy = true;
    setAuthStatus('Working…', false);
    try {
      const result = state.authMode === 'signup'
        ? await Auth.register(input)
        : await Auth.login(input);
      if (!result.ok) {
        setAuthStatus(result.error, true);
        return;
      }
      state.currentUser = result.user;
      state.authStatus = '';
      state.tab = 'home';
      state.subview = null;
      await loadUserData();
      render();
      toast(state.authMode === 'signup'
        ? 'Welcome to SkillStreak, ' + result.user.name + '!'
        : 'Signed in as ' + result.user.name, 'success');
    } catch (err) {
      setAuthStatus(err.message || 'Authentication failed.', true);
    } finally {
      state.authBusy = false;
      const submitBtn = document.querySelector('#auth-form button[type="submit"]');
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async function logout() {
    stopActiveRecording();
    if (Auth) Auth.logout();
    state.currentUser = null;
    state.records = [];
    state.tab = 'home';
    state.subview = null;
    state.authMode = 'login';
    state.authStatus = '';
    const app = document.getElementById('app');
    const authRoot = document.getElementById('auth-root');
    if (app) app.hidden = true;
    if (authRoot) authRoot.hidden = false;
    render();
    toast('Signed out. Your journal is saved on this device.');
  }

  function computeStats() {
    const records = state.records || [];
    const totalMinutes = records.reduce((sum, r) => sum + (Number(r.durationMinutes) || 0), 0);
    const dates = new Set(records.map(r => r.date).filter(Boolean));
    const sorted = Array.from(dates).sort().reverse();
    let streak = 0;
    const cursor = new Date();
    cursor.setHours(12, 0, 0, 0);
    if (sorted.length && sorted[0] !== todayISO()) {
      const yesterday = new Date(cursor);
      yesterday.setDate(yesterday.getDate() - 1);
      const yISO = yesterday.getFullYear() + '-' + String(yesterday.getMonth() + 1).padStart(2, '0') +
        '-' + String(yesterday.getDate()).padStart(2, '0');
      if (sorted[0] !== yISO) cursor.setDate(cursor.getDate() - 1);
    }
    for (let i = 0; i < 365; i++) {
      const iso = cursor.getFullYear() + '-' + String(cursor.getMonth() + 1).padStart(2, '0') +
        '-' + String(cursor.getDate()).padStart(2, '0');
      if (!dates.has(iso)) break;
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return { sessions: records.length, minutes: totalMinutes, days: dates.size, streak: streak };
  }

  function mediaBadgeText(type) {
    const labels = { photo: 'Photo', audio: 'Audio', video: 'Video', none: 'No media' };
    return labels[type] || 'No media';
  }

  function renderHome() {
    const profile = state.profile || { name: 'Creator' };
    const skill = activeSkill();
    const stats = computeStats();
    const records = state.records || [];
    const recent = records.slice(0, 4);
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

    const avatarHtml = profile.avatarDataUrl
      ? '<img src="' + escapeHtml(profile.avatarDataUrl) + '" alt="Profile avatar">'
      : escapeHtml((profile.name || 'C').charAt(0).toUpperCase());

    const skillCounts = {};
    records.forEach(r => { skillCounts[r.skillId] = (skillCounts[r.skillId] || 0) + 1; });
    const skills = (state.settings.skills || []).slice(0, 8);
    const skillCardsHtml = skills.map(s => {
      const selected = state.settings.activeSkillId === s.id;
      const count = skillCounts[s.id] || 0;
      return '<button type="button" class="skill-card' + (selected ? ' selected' : '') + '"' +
        ' data-action="select-skill" data-skill-id="' + escapeHtml(s.id) + '"' +
        ' style="--skill-accent:' + escapeHtml(s.color || '#7c5cff') + '" aria-pressed="' + (selected ? 'true' : 'false') + '">' +
        '<span class="skill-card-icon" aria-hidden="true">' + (s.icon || '✦') + '</span>' +
        '<span class="skill-card-name">' + escapeHtml(s.name) + '</span>' +
        '<span class="skill-card-meta">' + count + (count === 1 ? ' session' : ' sessions') + '</span>' +
        (selected ? '<span class="skill-card-dot" aria-hidden="true"></span>' : '') +
        '</button>';
    }).join('');

    const recentHtml = recent.length
      ? '<ul class="card-list stagger">' + recent.map(r => {
          const rating = Number(r.selfReview && r.selfReview.rating) || 0;
          return '<li><button type="button" class="timeline-card recent-card" data-action="open-record"' +
            ' data-id="' + escapeHtml(r.id) + '"><span class="row-icon">' + (r.skillIcon || '✦') + '</span>' +
            '<span class="row-main"><strong>' + escapeHtml(r.skillName || 'Practice') + '</strong>' +
            '<small>' + escapeHtml(formatDateLabel(r.date)) + ' · ' + (r.durationMinutes || 0) + ' min</small>' +
            '<span class="tag-row"><span class="tag">' + mediaBadgeText(r.mediaType) + '</span>' +
            (rating ? '<span class="tag">★ ' + rating + '/5</span>' : '') + '</span></span>' +
            '<span class="chevron" aria-hidden="true">' + icon('chevron', 18) + '</span></button></li>';
        }).join('') + '</ul>'
      : '<div class="empty-inline">' +
          '<p class="muted small-text">Your journal is ready. Log your first practice session to see it here.</p>' +
          '<button type="button" class="secondary-btn small-btn" data-action="nav" data-tab="log">' + icon('plus', 15) + ' Log Practice</button>' +
        '</div>';

    return '<section class="screen">' +
      '<div class="dashboard-hero animate-in">' +
        '<div class="hero-top">' +
          '<div class="avatar-badge hero-avatar" aria-hidden="true">' + avatarHtml + '</div>' +
          '<div class="hero-copy"><p class="eyebrow">' + greeting + '</p>' +
            '<h2>' + escapeHtml(profile.name || 'Creator') + '</h2>' +
            '<p class="hero-sub">' + (skill ? (skill.icon + ' ' + escapeHtml(skill.name)) : 'Choose a creative skill') + '</p>' +
          '</div>' +
          '<button type="button" class="hero-edit" data-action="nav" data-tab="profile" aria-label="Edit profile">' + icon('user', 18) + '</button>' +
        '</div>' +
        '<div class="hero-bottom">' +
          '<span class="hero-pill">' + icon('spark', 14) + ' ' + stats.days + (stats.days === 1 ? ' practice day' : ' practice days') + '</span>' +
          '<span class="hero-pill">' + (recent[0] ? 'Last: ' + escapeHtml(formatDateLabel(recent[0].date)) : 'Start your streak today') + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="stat-grid four-col stagger">' +
        '<div class="stat-card"><strong>' + stats.sessions + '</strong><span>Sessions</span></div>' +
        '<div class="stat-card"><strong>' + stats.minutes + '</strong><span>Minutes</span></div>' +
        '<div class="stat-card"><strong>' + stats.days + '</strong><span>Days</span></div>' +
        '<div class="stat-card"><strong>' + stats.streak + '</strong><span>Streak</span></div>' +
      '</div>' +
      '<button type="button" class="primary-btn full-width dash-cta" data-action="nav" data-tab="log">' +
        icon('plus', 18) + ' Log Practice</button>' +
      '<div class="dash-section"><div class="section-head">' +
        '<h3 class="section-title">Your creative skills</h3>' +
        '<button type="button" class="link-btn" data-action="nav" data-tab="profile">Manage</button></div>' +
        '<div class="skill-cards stagger">' + skillCardsHtml + '</div></div>' +
      '<div class="dash-section"><div class="section-head">' +
        '<h3 class="section-title">Recent practice</h3>' +
        '<button type="button" class="link-btn" data-action="nav" data-tab="history">View all</button></div>' +
        recentHtml + '</div>' +
      '<button type="button" class="secondary-btn full-width" data-action="nav" data-tab="progress">' +
        icon('chart', 16) + ' Compare your progress</button>' +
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
    DB.saveProfile(profile, activeUserId());
    state.profile = profile;
    state.settings.profileComplete = true;
    DB.saveSettings(state.settings, activeUserId());
    render();
    setProfileStatus('Profile saved on this device.');
  }

  async function pickAvatar() {
    try {
      const file = await global.SkillStreakMedia.pickFile('photo');
      const dataUrl = await global.SkillStreakMedia.fileToDataUrl(file);
      const profile = Object.assign({}, state.profile || { name: 'Creator', bio: '' }, { avatarDataUrl: dataUrl });
      DB.saveProfile(profile, activeUserId());
      state.profile = profile;
      render();
      setProfileStatus('Avatar updated.');
    } catch (err) {
      if (err.message !== 'No file selected.') setProfileStatus('Could not load that image: ' + err.message, true);
    }
  }

  function selectSkill(id) {
    const skills = state.settings.skills || [];
    const skill = skills.find(s => s.id === id);
    if (!skill) return;
    state.settings.activeSkillId = id;
    DB.saveSettings(state.settings, activeUserId());
    render();
    toast(skill.name + ' is now your active skill.');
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
    DB.saveSettings(state.settings, activeUserId());
    render();
    setProfileStatus('Added “' + name + '” and set it as your active skill.');
  }

  function removeCustomSkill(id) {
    const skills = (state.settings.skills || []).filter(s => !(s.id === id && s.isCustom));
    if (skills.length === (state.settings.skills || []).length) return;
    state.settings.skills = skills;
    if (state.settings.activeSkillId === id) state.settings.activeSkillId = skills[0] ? skills[0].id : '';
    DB.saveSettings(state.settings, activeUserId());
    render();
  }

  function captureLogFields() {
    const ids = ['log-skill', 'log-date', 'log-duration', 'log-caption', 'log-note'];
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el) state.logDraft.fields[id] = el.value;
    });
  }

  function revokePreviewUrl() {
    if (state.logDraft.previewUrl) {
      const oldUrl = state.logDraft.previewUrl;
      state.logDraft.previewUrl = null;
      // Defer revocation so media elements still loading the old URL finish cleanly.
      global.setTimeout(function () { global.URL.revokeObjectURL(oldUrl); }, 2000);
    }
  }

  function renderLogMediaPreview() {
    const draft = state.logDraft;
    if (!draft.mediaBlob) {
      const hint = draft.mediaType === 'none'
        ? 'No media will be attached to this session.'
        : 'No ' + draft.mediaType + ' attached yet. Choose a file or record one below.';
      return '<p class="muted small-text">' + hint + '</p>';
    }
    revokePreviewUrl();
    const url = global.URL.createObjectURL(draft.mediaBlob);
    draft.previewUrl = url;
    let preview = '';
    if (draft.mediaType === 'photo') {
      preview = '<img class="media-preview" src="' + url + '" alt="Attached photo">';
    } else if (draft.mediaType === 'audio') {
      preview = '<audio class="media-player" controls src="' + url + '"></audio>';
    } else if (draft.mediaType === 'video') {
      preview = '<video class="media-preview-video" controls src="' + url + '"></video>';
    }
    return '<div class="media-selected">' + preview +
      '<div class="media-meta"><strong>' + escapeHtml(draft.mediaName || 'Attached media') + '</strong>' +
      '<small>' + global.SkillStreakMedia.formatSize(draft.mediaBlob.size) + '</small>' +
      '<button type="button" class="link-btn danger-text" data-action="clear-media">Remove</button></div></div>';
  }

  function renderLogView() {
    const draft = state.logDraft;
    const fields = draft.fields || {};
    const skills = state.settings.skills || [];
    const skillOptions = skills.map(s =>
      '<option value="' + escapeHtml(s.id) + '"' +
      ((fields['log-skill'] || state.settings.activeSkillId) === s.id ? ' selected' : '') + '>' +
      escapeHtml(s.icon + ' ' + s.name) + '</option>'
    ).join('');

    const tileMeta = {
      photo: { label: 'Photo', icon: 'camera' },
      audio: { label: 'Audio', icon: 'mic' },
      video: { label: 'Video', icon: 'video' },
      none: { label: 'None', icon: 'check' }
    };
    const typeButtons = ['photo', 'audio', 'video', 'none'].map(type =>
      '<button type="button" class="media-tile' + (draft.mediaType === type ? ' selected' : '') + '"' +
      ' data-action="media-type" data-media-type="' + type + '" aria-pressed="' +
      (draft.mediaType === type ? 'true' : 'false') + '">' +
      icon(tileMeta[type].icon, 22) + '<span>' + tileMeta[type].label + '</span></button>'
    ).join('');

    let actions = '';
    if (draft.mediaType !== 'none') {
      const captureLabel = draft.mediaType === 'photo' ? 'Take photo' : null;
      actions = '<div class="media-actions">' +
        (captureLabel ? '<button type="button" class="secondary-btn small-btn" data-action="capture-media">' +
          icon('camera', 15) + captureLabel + '</button>' : '') +
        '<button type="button" class="secondary-btn small-btn" data-action="pick-media">' +
          icon('image', 15) + 'Choose file</button>' +
        ((draft.mediaType === 'audio' || draft.mediaType === 'video')
          ? '<button type="button" class="record-btn' + (draft.recording ? ' recording' : '') + '"' +
            ' data-action="toggle-record" id="record-btn">' +
            (draft.recording
              ? '<span class="rec-dot" aria-hidden="true"></span> Stop (' + draft.recordingSeconds + 's)'
              : '<span class="rec-dot" aria-hidden="true"></span> Record ' + draft.mediaType) + '</button>'
          : '') +
        '</div>';
    }

    const dropZone = draft.mediaType === 'none' ? '' :
      '<div id="media-drop-zone" class="drop-zone' + (draft.mediaBlob ? ' has-media' : '') + '">' +
        '<div class="drop-icon" aria-hidden="true">' + icon(tileMeta[draft.mediaType].icon, 24) + '</div>' +
        '<div class="drop-copy"><strong>' + (draft.mediaBlob ? 'Media ready to save' : 'Add ' + draft.mediaType + ' evidence') + '</strong>' +
          '<span class="muted small-text">' + (draft.mediaBlob ? 'Preview and replace it below.' : 'Drop a file here or use the buttons below.') + '</span></div>' +
      '</div>';

    return '<section class="screen">' +
      '<div class="log-intro animate-in"><div class="log-intro-icon" aria-hidden="true">' + icon('spark', 22) + '</div>' +
        '<div><p class="eyebrow">Practice journal</p><h2>Capture this session</h2>' +
        '<p class="muted small-text">Add a photo, audio clip, or video to remember how you grew.</p></div></div>' +
      '<form id="log-form" class="form-card" novalidate>' +
        '<div class="card log-section"><h3 class="section-title">1. Session details</h3>' +
          '<div class="two-col">' +
            '<div><label class="field-label" for="log-skill">Skill</label>' +
              '<select id="log-skill" name="skill">' + skillOptions + '</select></div>' +
            '<div><label class="field-label" for="log-date">Date</label>' +
              '<input id="log-date" type="date" value="' + escapeHtml(fields['log-date'] || todayISO()) + '"></div>' +
          '</div>' +
          '<div><label class="field-label" for="log-duration">Duration (minutes)</label>' +
            '<input id="log-duration" type="number" inputmode="numeric" min="1" max="1440" value="' +
            escapeHtml(fields['log-duration'] || '30') + '"></div>' +
        '</div>' +
        '<div class="card log-section"><h3 class="section-title">2. Practice media</h3>' +
          '<div class="media-tiles">' + typeButtons + '</div>' +
          dropZone +
          '<div class="media-box">' + renderLogMediaPreview() + actions + '</div>' +
        '</div>' +
        '<div class="card log-section"><h3 class="section-title">3. Reflection</h3>' +
          '<div><label class="field-label" for="log-caption">Caption (optional)</label>' +
            '<input id="log-caption" type="text" maxlength="120" placeholder="What did you work on?"' +
            ' value="' + escapeHtml(fields['log-caption'] || '') + '"></div>' +
          '<div><label class="field-label" for="log-note">Self-review note (optional)</label>' +
            '<textarea id="log-note" rows="3" maxlength="1000" placeholder="What went well? What would you change next time?">' +
            escapeHtml(fields['log-note'] || '') + '</textarea></div>' +
        '</div>' +
        '<p id="log-status" class="form-status" role="status"></p>' +
        '<button type="submit" class="primary-btn full-width">' + icon('check', 18) + ' Save practice record</button>' +
      '</form></section>';
  }

  function handleMediaDrop(event) {
    const zone = event.target.closest('#media-drop-zone');
    if (!zone || state.logDraft.mediaType === 'none') return;
    event.preventDefault();
    zone.classList.remove('dragover');
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (!file) return;
    captureLogFields();
    attachLogMedia(file, file.name);
  }

  function setLogStatus(text, isError) {
    const el = document.getElementById('log-status');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'form-status' + (isError ? ' error-text' : ' success-text');
  }

  function setLogMediaType(type) {
    captureLogFields();
    if (state.logDraft.recording) {
      state.logDraft.recording.cancel();
      state.logDraft.recording = null;
      state.logDraft.recordingSeconds = 0;
    }
    revokePreviewUrl();
    state.logDraft.mediaType = type;
    state.logDraft.mediaBlob = null;
    state.logDraft.mediaName = '';
    render();
  }

  function attachLogMedia(blob, name) {
    revokePreviewUrl();
    state.logDraft.mediaBlob = blob;
    state.logDraft.mediaName = name || 'attached-' + Date.now();
    render();
  }

  async function pickLogMedia(capture) {
    captureLogFields();
    try {
      const file = await global.SkillStreakMedia.pickFile(state.logDraft.mediaType, capture);
      attachLogMedia(file, file.name);
    } catch (err) {
      if (err.message !== 'No file selected.') setLogStatus('Media error: ' + err.message, true);
    }
  }

  function clearLogMedia() {
    revokePreviewUrl();
    state.logDraft.mediaBlob = null;
    state.logDraft.mediaName = '';
    render();
  }

  async function toggleRecording() {
    const draft = state.logDraft;
    if (draft.recording) {
      const controller = draft.recording;
      draft.recording = null;
      try {
        const result = await controller.stop();
        captureLogFields();
        attachLogMedia(result.blob, result.name);
      } catch (err) {
        setLogStatus('Recording error: ' + err.message, true);
        render();
      }
      return;
    }
    captureLogFields();
    try {
      draft.recordingSeconds = 0;
      draft.recording = await global.SkillStreakMedia.startRecording(draft.mediaType);
      render();
      draft.recordingTimer = global.setInterval(function () {
        draft.recordingSeconds += 1;
        const btn = document.getElementById('record-btn');
        if (btn) btn.innerHTML = '<span class="rec-dot" aria-hidden="true"></span> Stop (' + draft.recordingSeconds + 's)';
      }, 1000);
    } catch (err) {
      setLogStatus(err.message, true);
      render();
    }
  }

  async function refreshRecords() {
    const db = await DB.openDb();
    state.records = await DB.getAllRecords(activeUserId());
    db.close();
  }

  async function saveLogForm(event) {
    event.preventDefault();
    captureLogFields();
    const f = state.logDraft.fields;
    const skill = (state.settings.skills || []).find(s => s.id === f['log-skill']) || activeSkill();
    const date = f['log-date'] || todayISO();
    const duration = Number(f['log-duration']);
    const draft = state.logDraft;

    if (!skill) { setLogStatus('Select a creative skill first.', true); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { setLogStatus('Choose a valid practice date.', true); return; }
    if (!Number.isFinite(duration) || duration < 1 || duration > 1440) {
      setLogStatus('Duration must be between 1 and 1440 minutes.', true);
      return;
    }
    if (draft.mediaType !== 'none' && !draft.mediaBlob) {
      setLogStatus('Attach a ' + draft.mediaType + ' or switch media type to None.', true);
      return;
    }

    const record = {
      id: DB.generateId(),
      userId: activeUserId() || DB.LEGACY_USER,
      skillId: skill.id,
      skillName: skill.name,
      skillIcon: skill.icon || '✦',
      date: date,
      durationMinutes: duration,
      mediaType: draft.mediaType,
      mediaName: draft.mediaType === 'none' ? '' : (draft.mediaName || 'media'),
      mediaBlob: draft.mediaType === 'none' ? null : draft.mediaBlob,
      caption: (f['log-caption'] || '').trim(),
      selfReview: { note: (f['log-note'] || '').trim(), rating: 0, updatedAt: new Date().toISOString() },
      createdAt: new Date().toISOString()
    };

    try {
      await DB.putRecord(record);
      await refreshRecords();
      revokePreviewUrl();
      if (draft.recordingTimer) global.clearInterval(draft.recordingTimer);
      state.logDraft = {
        mediaType: 'photo', mediaBlob: null, mediaName: '', fields: {},
        recording: null, recordingSeconds: 0, previewUrl: null
      };
      render();
      setLogStatus('Practice record saved offline.');
    } catch (err) {
      setLogStatus('Could not save record: ' + err.message, true);
    }
  }

  function formatDateLabel(iso) {
    const parts = String(iso || '').split('-');
    if (parts.length !== 3) return iso || 'Unknown date';
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function mediaBadge(type) {
    const labels = { photo: '📷 Photo', audio: '🎤 Audio', video: '🎬 Video', none: 'No media' };
    return labels[type] || 'No media';
  }

  function filteredRecords() {
    const f = state.historyFilter;
    const q = String(f.query || '').trim().toLowerCase();
    return (state.records || []).filter(r => {
      if (f.skillId !== 'all' && r.skillId !== f.skillId) return false;
      if (f.mediaType !== 'all' && r.mediaType !== f.mediaType) return false;
      if (q) {
        const haystack = [r.skillName, r.caption, r.selfReview && r.selfReview.note]
          .filter(Boolean).join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }

  function mediaIcon(type) {
    const names = { photo: 'camera', audio: 'mic', video: 'video', none: 'check' };
    return icon(names[type] || 'spark', 12);
  }

  function renderHistoryView() {
    const f = state.historyFilter;
    const skills = state.settings.skills || [];
    const skillOptions = ['<option value="all">All skills</option>'].concat(
      skills.map(s => '<option value="' + escapeHtml(s.id) + '"' +
        (f.skillId === s.id ? ' selected' : '') + '>' + escapeHtml(s.icon + ' ' + s.name) + '</option>')
    ).join('');
    const mediaOptions = [
      ['all', 'All media'], ['photo', 'Photo'], ['audio', 'Audio'], ['video', 'Video'], ['none', 'No media']
    ].map(([val, label]) => '<option value="' + val + '"' +
      (f.mediaType === val ? ' selected' : '') + '>' + label + '</option>').join('');

    const matches = filteredRecords();
    const totalMinutes = matches.reduce((sum, r) => sum + (Number(r.durationMinutes) || 0), 0);
    let body = '';
    if (!matches.length) {
      body = '<div class="empty-state"><div class="empty-icon" aria-hidden="true">' + icon('history', 32) + '</div>' +
        '<h2>' + (state.records.length ? 'No matching sessions' : 'No practice yet') + '</h2>' +
        '<p class="muted">' + (state.records.length
          ? 'Try a different search, skill, or media filter.'
          : 'Log your first photo, audio, or video practice session to start your timeline.') + '</p>' +
        '<button type="button" class="primary-btn small-btn" data-action="nav" data-tab="log">' +
          icon('plus', 16) + ' Log Practice</button></div>';
    } else {
      const groups = new Map();
      matches.forEach(r => {
        const key = r.date || 'Unknown date';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(r);
      });
      body = '<div class="timeline-rail">' + Array.from(groups.entries()).map(([date, items]) =>
        '<div class="timeline-group"><h3 class="timeline-date"><span class="timeline-node" aria-hidden="true"></span>' +
        escapeHtml(formatDateLabel(date)) + '<span class="date-count">' + items.length + '</span></h3>' +
        '<ul class="card-list">' + items.map(r => {
          const rating = Number(r.selfReview && r.selfReview.rating) || 0;
          return '<li><button type="button" class="timeline-card" data-action="open-record" data-id="' +
            escapeHtml(r.id) + '"><span class="row-icon">' + escapeHtml(r.skillIcon || '✦') + '</span>' +
            '<span class="row-main"><strong>' + escapeHtml(r.skillName || 'Practice') + '</strong>' +
            '<small>' + escapeHtml(r.caption || 'Practice session') + '</small>' +
            '<span class="tag-row"><span class="tag">' + mediaIcon(r.mediaType) + ' ' + mediaBadge(r.mediaType) + '</span>' +
            '<span class="tag">' + (r.durationMinutes || 0) + ' min</span>' +
            (rating ? '<span class="tag rating-tag">★ ' + rating + '/5</span>' : '') +
            '</span></span><span class="chevron" aria-hidden="true">' + icon('chevron', 18) + '</span></button></li>';
        }).join('') + '</ul></div>'
      ).join('') + '</div>';
    }

    return '<section class="screen">' +
      '<div class="history-summary animate-in"><div><p class="eyebrow">Practice timeline</p>' +
        '<h2>' + matches.length + (matches.length === 1 ? ' session' : ' sessions') + '</h2>' +
        '<p class="muted small-text">' + totalMinutes + ' minutes of creative work</p></div>' +
        '<button type="button" class="icon-btn" data-action="nav" data-tab="log" aria-label="Log practice">' +
          icon('plus', 20) + '</button></div>' +
      '<div class="form-card card filter-card">' +
        '<div class="search-wrap">' + icon('history', 16) +
          '<input id="filter-search" type="search" placeholder="Search captions, skills, notes…" value="' +
          escapeHtml(f.query || '') + '" aria-label="Search practice sessions">' +
        '</div>' +
        '<div class="two-col">' +
          '<div><label class="field-label" for="filter-skill">Skill</label><select id="filter-skill">' + skillOptions + '</select></div>' +
          '<div><label class="field-label" for="filter-media">Media</label><select id="filter-media">' + mediaOptions + '</select></div>' +
        '</div>' +
        '<div class="section-head"><p class="muted small-text">' + matches.length + ' of ' + state.records.length + ' sessions shown</p>' +
          (f.skillId !== 'all' || f.mediaType !== 'all' || f.query
            ? '<button type="button" class="link-btn" data-action="clear-filters">Clear filters</button>' : '') + '</div>' +
      '</div>' + body + '</section>';
  }

  function revokeDetailUrl() {
    if (state.detailPreviewUrl) {
      const oldUrl = state.detailPreviewUrl;
      state.detailPreviewUrl = null;
      global.setTimeout(function () { global.URL.revokeObjectURL(oldUrl); }, 2000);
    }
  }

  function renderRecordView() {
    revokeDetailUrl();
    const record = (state.records || []).find(r => r.id === state.viewingRecordId);
    if (!record) {
      return '<section class="screen"><div class="empty-state"><div class="empty-icon">✦</div>' +
        '<h2>Record not found</h2><p class="muted">This practice session is no longer on this device.</p>' +
        '<button type="button" class="secondary-btn" data-action="back">Back to history</button></div></section>';
    }
    let mediaHtml = '<p class="muted small-text">No media attached to this session.</p>';
    if (record.mediaBlob) {
      const url = global.URL.createObjectURL(record.mediaBlob);
      state.detailPreviewUrl = url;
      if (record.mediaType === 'photo') {
        mediaHtml = '<img class="media-preview" src="' + url + '" alt="' + escapeHtml(record.mediaName) + '">';
      } else if (record.mediaType === 'audio') {
        mediaHtml = '<audio class="media-player" controls src="' + url + '"></audio>';
      } else if (record.mediaType === 'video') {
        mediaHtml = '<video class="media-preview-video" controls src="' + url + '"></video>';
      }
      mediaHtml += '<p class="media-caption">' + escapeHtml(record.mediaName || 'Attached media') + '</p>';
    }

    const review = record.selfReview || {};
    const rating = Number(review.rating) || 0;
    const stars = rating ? '★'.repeat(rating) + '☆'.repeat(5 - rating) : 'Not rated yet';

    let reviewHtml = '<p class="rating-display" aria-label="Rating ' + rating + ' out of 5">' + stars + '</p>' +
      '<p class="detail-text">' + escapeHtml(review.note || 'No self-review note yet.') + '</p>' +
      '<button type="button" class="secondary-btn small-btn" data-action="edit-review">' +
        icon('spark', 15) + ' Edit self-review</button>';
    if (state.editingReview) {
      const ratingButtons = [1, 2, 3, 4, 5].map(n =>
        '<button type="button" class="rating-btn' + (state.reviewDraft.rating === n ? ' selected' : '') + '"' +
        ' data-action="set-rating" data-rating="' + n + '" aria-pressed="' +
        (state.reviewDraft.rating === n ? 'true' : 'false') + '">' + n + '★</button>'
      ).join('');
      reviewHtml = '<form id="review-form" class="review-form">' +
        '<label class="field-label" for="review-note">Self-review note</label>' +
        '<textarea id="review-note" rows="4" maxlength="1000" placeholder="What went well? What would you improve?">' +
          escapeHtml(state.reviewDraft.note) + '</textarea>' +
        '<span class="field-label">Rating</span><div class="rating-row">' + ratingButtons + '</div>' +
        '<div class="review-actions">' +
          '<button type="submit" class="primary-btn small-btn">' + icon('check', 15) + ' Save review</button>' +
          '<button type="button" class="secondary-btn small-btn" data-action="cancel-review">Cancel</button>' +
        '</div></form>';
    }

    return '<section class="screen">' +
      '<div class="detail-hero-card animate-in">' +
        '<div class="detail-hero"><span class="detail-icon">' + escapeHtml(record.skillIcon || '✦') + '</span>' +
          '<div><p class="eyebrow">Practice detail</p><h2>' + escapeHtml(record.skillName || 'Practice') + '</h2>' +
          '<p class="muted">' + escapeHtml(formatDateLabel(record.date)) + ' · ' +
          (record.durationMinutes || 0) + ' min</p></div></div>' +
        '<span class="tag detail-media-tag">' + mediaIcon(record.mediaType) + ' ' + mediaBadge(record.mediaType) + '</span>' +
        (record.caption ? '<p class="detail-caption">' + escapeHtml(record.caption) + '</p>' : '') +
      '</div>' +
      '<div class="card"><h3 class="section-title">Practice media</h3>' + mediaHtml + '</div>' +
      '<div class="card"><h3 class="section-title">Self-review</h3>' + reviewHtml + '</div>' +
      '<button type="button" class="danger-btn full-width" data-action="delete-record" data-id="' +
        escapeHtml(record.id) + '">' + icon('trash', 16) + ' Delete practice record</button>' +
      '</section>';
  }

  function openRecord(id) {
    state.viewingRecordId = id;
    navigate('history', 'record');
  }

  async function deleteRecord(id) {
    if (!global.confirm('Delete this practice record and its attached media?')) return;
    try {
      await DB.deleteRecord(id, activeUserId());
      await refreshRecords();
      revokeDetailUrl();
      state.viewingRecordId = null;
      navigate('history', null);
      toast('Practice record deleted.', 'error');
    } catch (err) {
      console.error('Delete failed:', err);
      toast('Could not delete record.', 'error');
    }
  }

  function startEditReview() {
    const record = (state.records || []).find(r => r.id === state.viewingRecordId);
    if (!record) return;
    const review = record.selfReview || {};
    state.reviewDraft = { note: review.note || '', rating: Number(review.rating) || 0 };
    state.editingReview = true;
    render();
  }

  function cancelEditReview() {
    state.editingReview = false;
    render();
  }

  function setRating(value) {
    const noteEl = document.getElementById('review-note');
    if (noteEl) state.reviewDraft.note = noteEl.value;
    state.reviewDraft.rating = Number(value) || 0;
    render();
  }

  async function saveReviewForm(event) {
    event.preventDefault();
    const noteEl = document.getElementById('review-note');
    const record = (state.records || []).find(r => r.id === state.viewingRecordId);
    if (!record) return;
    record.selfReview = {
      note: (noteEl ? noteEl.value : state.reviewDraft.note).trim(),
      rating: state.reviewDraft.rating,
      updatedAt: new Date().toISOString()
    };
    try {
      await DB.putRecord(record);
      await refreshRecords();
      state.editingReview = false;
      render();
      toast('Self-review saved.', 'success');
    } catch (err) {
      console.error('Saving review failed:', err);
      toast('Could not save self-review.', 'error');
    }
  }

  function uniqueDates() {
    return Array.from(new Set((state.records || []).map(r => r.date).filter(Boolean))).sort();
  }

  function ensureCompareDates() {
    const dates = uniqueDates();
    if (!state.compare.fromDate) state.compare.fromDate = dates[0] || todayISO();
    if (!state.compare.toDate) state.compare.toDate = dates[dates.length - 1] || todayISO();
  }

  function statsForDate(date) {
    const items = (state.records || []).filter(r => r.date === date);
    const minutes = items.reduce((sum, r) => sum + (Number(r.durationMinutes) || 0), 0);
    const byMedia = { photo: 0, audio: 0, video: 0, none: 0 };
    const ratings = [];
    let notes = 0;
    items.forEach(r => {
      if (byMedia[r.mediaType] !== undefined) byMedia[r.mediaType] += 1;
      if (r.selfReview && r.selfReview.note) notes += 1;
      if (r.selfReview && Number(r.selfReview.rating) > 0) ratings.push(Number(r.selfReview.rating));
    });
    const avgRating = ratings.length
      ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)
      : '—';
    return { sessions: items.length, minutes: minutes, byMedia: byMedia, notes: notes, avgRating: avgRating };
  }

  function compareCard(label, date, stats, scale) {
    const mediaChips = ['photo', 'audio', 'video'].map(t =>
      '<span class="mini-chip">' + mediaIcon(t) + ' ' + stats.byMedia[t] + '</span>').join('');
    return '<div class="compare-card"><p class="eyebrow">' + escapeHtml(label) + '</p>' +
      '<h3>' + escapeHtml(formatDateLabel(date)) + '</h3>' +
      '<div class="compare-metrics"><div><strong>' + stats.sessions + '</strong><span>Sessions</span></div>' +
      '<div><strong>' + stats.minutes + '</strong><span>Minutes</span></div></div>' +
      '<div class="mini-meter"><div class="mini-meter-fill" style="width:' +
        Math.round((stats.minutes / scale) * 100) + '%"></div></div>' +
      '<div class="mini-chip-row">' + mediaChips + '</div>' +
      '<p class="muted small-text">Reviews: ' + stats.notes + ' · Avg rating: ' + stats.avgRating + '</p>' +
      '</div>';
  }

  function consistencyStrip() {
    const dateSet = new Set((state.records || []).map(r => r.date).filter(Boolean));
    const cells = [];
    const now = new Date();
    now.setHours(12, 0, 0, 0);
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
        '-' + String(d.getDate()).padStart(2, '0');
      const active = dateSet.has(iso);
      cells.push('<div class="day-cell' + (active ? ' active' : '') + '" title="' +
        escapeHtml(formatDateLabel(iso)) + '"><span>' +
        d.toLocaleDateString(undefined, { weekday: 'narrow' }) + '</span>' +
        '<i aria-label="' + (active ? 'Practiced' : 'No practice') + '"></i></div>');
    }
    return cells.join('');
  }

  function renderProgressView() {
    ensureCompareDates();
    const dates = uniqueDates();
    const stats = computeStats();
    const allRatings = (state.records || [])
      .map(r => Number(r.selfReview && r.selfReview.rating) || 0).filter(n => n > 0);
    const avgAll = allRatings.length
      ? (allRatings.reduce((a, b) => a + b, 0) / allRatings.length).toFixed(1) : '—';

    if (!dates.length) {
      return '<section class="screen"><div class="empty-state"><div class="empty-icon" aria-hidden="true">' +
        icon('chart', 32) + '</div>' +
        '<h2>No progress to compare yet</h2>' +
        '<p class="muted">Log practice sessions on different dates, then come back to compare them.</p>' +
        '<button type="button" class="primary-btn small-btn" data-action="nav" data-tab="log">' +
          icon('plus', 16) + ' Log Practice</button></div></section>';
    }

    const from = statsForDate(state.compare.fromDate);
    const to = statsForDate(state.compare.toDate);
    const deltaMinutes = to.minutes - from.minutes;
    const deltaSessions = to.sessions - from.sessions;
    const positive = deltaMinutes >= 0;
    const deltaText = (positive ? '▲ +' : '▼ ') + deltaMinutes + ' min · ' +
      (deltaSessions >= 0 ? '+' : '') + deltaSessions + ' sessions';
    const scale = Math.max(1, from.minutes, to.minutes);

    const skills = state.settings.skills || [];
    const bySkill = skills.map(s => ({
      name: s.name, icon: s.icon, color: s.color || '#7c5cff',
      minutes: (state.records || []).filter(r => r.skillId === s.id)
        .reduce((sum, r) => sum + (Number(r.durationMinutes) || 0), 0)
    })).filter(s => s.minutes > 0).sort((a, b) => b.minutes - a.minutes);
    const maxSkillMinutes = Math.max(1, ...bySkill.map(s => s.minutes));
    const skillBars = bySkill.length ? bySkill.map(s =>
      '<div class="bar-row"><div class="bar-label"><span>' + (s.icon || '✦') + ' ' + escapeHtml(s.name) +
        '</span><small>' + s.minutes + ' min</small></div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' +
        Math.round((s.minutes / maxSkillMinutes) * 100) + '%;background:' + escapeHtml(s.color) + '"></div></div></div>'
    ).join('') : '<p class="muted small-text">No skill minutes yet.</p>';

    const maxMinutes = Math.max(1, ...dates.map(d => statsForDate(d).minutes));
    const bars = dates.map(d => {
      const s = statsForDate(d);
      const pct = Math.round((s.minutes / maxMinutes) * 100);
      return '<div class="bar-row"><div class="bar-label"><span>' + escapeHtml(formatDateLabel(d)) +
        '</span><small>' + s.minutes + ' min · ' + s.sessions + ' session' + (s.sessions === 1 ? '' : 's') + '</small></div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div></div>';
    }).join('');

    return '<section class="screen">' +
      '<div class="progress-hero animate-in"><p class="eyebrow">Progress insights</p>' +
        '<h2>Compare your practice</h2>' +
        '<div class="progress-hero-stats"><div><strong>' + stats.sessions + '</strong><span>Sessions</span></div>' +
        '<div><strong>' + stats.minutes + '</strong><span>Minutes</span></div>' +
        '<div><strong>' + stats.days + '</strong><span>Days</span></div>' +
        '<div><strong>' + avgAll + '</strong><span>Avg ★</span></div></div>' +
      '</div>' +
      '<div class="card"><div class="section-head"><h3 class="section-title">Last 14 days</h3>' +
        '<span class="muted small-text">' + stats.streak + '-day streak</span></div>' +
        '<div class="consistency-strip">' + consistencyStrip() + '</div></div>' +
      '<div class="card progress-compare-card"><h3 class="section-title">Compare two dates</h3>' +
        '<div class="two-col">' +
          '<div><label class="field-label" for="compare-from">From date</label>' +
            '<input id="compare-from" type="date" value="' + escapeHtml(state.compare.fromDate) + '"></div>' +
          '<div><label class="field-label" for="compare-to">To date</label>' +
            '<input id="compare-to" type="date" value="' + escapeHtml(state.compare.toDate) + '"></div>' +
        '</div>' +
        '<div class="compare-grid">' +
          compareCard('From', state.compare.fromDate, from, scale) +
          compareCard('To', state.compare.toDate, to, scale) +
        '</div>' +
        '<p class="delta-pill' + (positive ? ' positive' : ' negative') + '">Change: ' + escapeHtml(deltaText) + '</p>' +
      '</div>' +
      '<div class="card"><h3 class="section-title">Practice minutes across dates</h3>' +
        '<div class="bar-chart">' + bars + '</div></div>' +
      '<div class="card"><h3 class="section-title">Minutes by creative skill</h3>' +
        '<div class="bar-chart">' + skillBars + '</div></div>' +
      '</section>';
  }

  function render() {
    const authRoot = document.getElementById('auth-root');
    const app = document.getElementById('app');
    const needsAuth = !AUTH_BYPASS && !state.currentUser;
    if (authRoot && app) {
      authRoot.hidden = !needsAuth;
      app.hidden = needsAuth;
      if (needsAuth) {
        authRoot.innerHTML = renderAuthScreen();
        const authForm = document.getElementById('auth-form');
        if (authForm) authForm.addEventListener('submit', submitAuthForm);
        return;
      }
    }

    const main = document.getElementById('main-content');
    const header = document.getElementById('app-header');
    const nav = document.getElementById('bottom-nav');
    if (header) header.innerHTML = renderHeader();
    if (nav) nav.innerHTML = renderBottomNav();
    if (!main) return;

    if (state.subview === 'profile' || state.tab === 'profile') {
      main.innerHTML = renderProfileView();
      const form = document.getElementById('profile-form');
      if (form) form.addEventListener('submit', saveProfileForm);
      return;
    }
    if (state.subview === 'record') {
      main.innerHTML = renderRecordView();
      const reviewForm = document.getElementById('review-form');
      if (reviewForm) reviewForm.addEventListener('submit', saveReviewForm);
      return;
    }
    switch (state.tab) {
      case 'home': main.innerHTML = renderHome(); break;
      case 'log':
        main.innerHTML = renderLogView();
        const logForm = document.getElementById('log-form');
        if (logForm) {
          logForm.addEventListener('submit', saveLogForm);
          logForm.addEventListener('input', captureLogFields);
          logForm.addEventListener('change', captureLogFields);
        }
        const dropZone = document.getElementById('media-drop-zone');
        if (dropZone) {
          dropZone.addEventListener('dragover', function (e) {
            e.preventDefault();
            dropZone.classList.add('dragover');
          });
          dropZone.addEventListener('dragleave', function () { dropZone.classList.remove('dragover'); });
          dropZone.addEventListener('drop', handleMediaDrop);
        }
        break;
      case 'history':
        main.innerHTML = renderHistoryView();
        const filterSkill = document.getElementById('filter-skill');
        const filterMedia = document.getElementById('filter-media');
        const filterSearch = document.getElementById('filter-search');
        if (filterSkill) filterSkill.addEventListener('change', function () {
          state.historyFilter.skillId = this.value; render();
        });
        if (filterMedia) filterMedia.addEventListener('change', function () {
          state.historyFilter.mediaType = this.value; render();
        });
        if (filterSearch) filterSearch.addEventListener('input', function () {
          state.historyFilter.query = this.value; render();
          const el = document.getElementById('filter-search');
          if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
        });
        break;
      case 'progress':
        main.innerHTML = renderProgressView();
        const fromInput = document.getElementById('compare-from');
        const toInput = document.getElementById('compare-to');
        if (fromInput) fromInput.addEventListener('change', function () {
          state.compare.fromDate = this.value; render();
        });
        if (toInput) toInput.addEventListener('change', function () {
          state.compare.toDate = this.value; render();
        });
        break;
      default: main.innerHTML = renderHome();
    }
  }

  function handleClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.getAttribute('data-action');
    if (action === 'auth-mode') setAuthMode(target.getAttribute('data-mode'));
    else if (action === 'toggle-password') {
      state.passwordVisible = !state.passwordVisible;
      const pw = document.getElementById('auth-password');
      const sel = pw ? pw.selectionStart : null;
      render();
      const newPw = document.getElementById('auth-password');
      if (newPw) {
        newPw.focus();
        if (sel !== null) newPw.setSelectionRange(sel, sel);
      }
    }
    else if (action === 'logout') logout();
    else if (action === 'nav') navigate(target.getAttribute('data-tab'));
    else if (action === 'theme') toggleTheme();
    else if (action === 'profile') navigate('profile');
    else if (action === 'back') navigate(state.tab, null);
    else if (action === 'pick-avatar') pickAvatar();
    else if (action === 'select-skill') selectSkill(target.getAttribute('data-skill-id'));
    else if (action === 'add-skill') addCustomSkill();
    else if (action === 'remove-skill') removeCustomSkill(target.getAttribute('data-skill-id'));
    else if (action === 'media-type') setLogMediaType(target.getAttribute('data-media-type'));
    else if (action === 'pick-media') pickLogMedia(null);
    else if (action === 'capture-media') pickLogMedia('environment');
    else if (action === 'clear-media') clearLogMedia();
    else if (action === 'toggle-record') toggleRecording();
    else if (action === 'open-record') openRecord(target.getAttribute('data-id'));
    else if (action === 'delete-record') deleteRecord(target.getAttribute('data-id'));
    else if (action === 'edit-review') startEditReview();
    else if (action === 'cancel-review') cancelEditReview();
    else if (action === 'set-rating') setRating(target.getAttribute('data-rating'));
    else if (action === 'clear-filters') {
      state.historyFilter = { skillId: 'all', mediaType: 'all', query: '' };
      render();
    }
  }

  async function init() {
    applyTheme();
    syncFromHash();
    global.addEventListener('hashchange', function () { syncFromHash(); render(); });
    document.addEventListener('click', handleClick);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && state.subview) navigate(state.tab, null);
    });
    try {
      const db = await DB.openDb();
      if (state.currentUser || AUTH_BYPASS) {
        state.records = await DB.getAllRecords(activeUserId());
      }
      db.close();
    } catch (err) {
      state.storageError = err.message || 'Unable to open local database.';
      console.error('SkillStreak storage initialization failed:', err);
    }
    render();
    state.ready = true;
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
    setLogMediaType: setLogMediaType,
    handleMediaDrop: handleMediaDrop,
    attachLogMedia: attachLogMedia,
    saveLogForm: saveLogForm,
    refreshRecords: refreshRecords,
    openRecord: openRecord,
    deleteRecord: deleteRecord,
    filteredRecords: filteredRecords,
    startEditReview: startEditReview,
    setRating: setRating,
    saveReviewForm: saveReviewForm,
    statsForDate: statsForDate,
    stopActiveRecording: stopActiveRecording,
    icon: icon,
    toast: toast,
    setAuthMode: setAuthMode,
    submitAuthForm: submitAuthForm,
    logout: logout,
    loadUserData: loadUserData,
    render: render,
    init: init
  };

  document.addEventListener('DOMContentLoaded', init);
})(window);
