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
    storageError: null,
    historyFilter: { skillId: 'all', mediaType: 'all' },
    viewingRecordId: null,
    detailPreviewUrl: null,
    logDraft: {
      mediaType: 'photo',
      mediaBlob: null,
      mediaName: '',
      fields: {},
      recording: null,
      recordingSeconds: 0
    }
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
      state.tab = 'home';
      state.subview = 'profile';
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
      progress: 'Progress'
    };
    const title = state.subview === 'profile' ? 'Profile & Skills'
      : state.subview === 'record' ? 'Practice Detail'
      : (titles[state.tab] || 'SkillStreak');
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

  function captureLogFields() {
    const ids = ['log-skill', 'log-date', 'log-duration', 'log-caption', 'log-note'];
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el) state.logDraft.fields[id] = el.value;
    });
  }

  function revokePreviewUrl() {
    if (state.logDraft.previewUrl) {
      global.URL.revokeObjectURL(state.logDraft.previewUrl);
      state.logDraft.previewUrl = null;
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

    const typeButtons = ['photo', 'audio', 'video', 'none'].map(type =>
      '<button type="button" class="type-btn' + (draft.mediaType === type ? ' selected' : '') + '"' +
      ' data-action="media-type" data-media-type="' + type + '" aria-pressed="' +
      (draft.mediaType === type ? 'true' : 'false') + '">' +
      ({ photo: '📷 Photo', audio: '🎤 Audio', video: '🎬 Video', none: '✖ None' })[type] + '</button>'
    ).join('');

    let actions = '';
    if (draft.mediaType !== 'none') {
      const captureLabel = draft.mediaType === 'photo' ? 'Take photo' : null;
      actions = '<div class="media-actions">' +
        (captureLabel ? '<button type="button" class="secondary-btn small-btn" data-action="capture-media">' + captureLabel + '</button>' : '') +
        '<button type="button" class="secondary-btn small-btn" data-action="pick-media">Choose file</button>' +
        ((draft.mediaType === 'audio' || draft.mediaType === 'video')
          ? '<button type="button" class="secondary-btn small-btn" data-action="toggle-record"' +
            ' id="record-btn">' + (draft.recording ? '■ Stop (' + draft.recordingSeconds + 's)' : '● Record ' + draft.mediaType) + '</button>'
          : '') +
        '</div>';
    }

    return '<section class="screen">' +
      '<form id="log-form" class="form-card" novalidate>' +
        '<div class="two-col">' +
          '<div><label class="field-label" for="log-skill">Skill</label>' +
            '<select id="log-skill" name="skill">' + skillOptions + '</select></div>' +
          '<div><label class="field-label" for="log-date">Date</label>' +
            '<input id="log-date" type="date" value="' + escapeHtml(fields['log-date'] || todayISO()) + '"></div>' +
        '</div>' +
        '<div><label class="field-label" for="log-duration">Duration (minutes)</label>' +
          '<input id="log-duration" type="number" min="1" max="1440" value="' +
          escapeHtml(fields['log-duration'] || '30') + '"></div>' +
        '<div><span class="field-label">Practice media</span><div class="type-row">' + typeButtons + '</div></div>' +
        '<div class="media-box">' + renderLogMediaPreview() + actions + '</div>' +
        '<div><label class="field-label" for="log-caption">Caption (optional)</label>' +
          '<input id="log-caption" type="text" maxlength="120" placeholder="What did you work on?"' +
          ' value="' + escapeHtml(fields['log-caption'] || '') + '"></div>' +
        '<div><label class="field-label" for="log-note">Self-review note (optional)</label>' +
          '<textarea id="log-note" rows="3" maxlength="1000" placeholder="What went well? What would you change next time?">' +
          escapeHtml(fields['log-note'] || '') + '</textarea></div>' +
        '<p id="log-status" class="form-status" role="status"></p>' +
        '<button type="submit" class="primary-btn full-width">Save practice record</button>' +
      '</form></section>';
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
        if (btn) btn.textContent = '■ Stop (' + draft.recordingSeconds + 's)';
      }, 1000);
    } catch (err) {
      setLogStatus(err.message, true);
      render();
    }
  }

  async function refreshRecords() {
    const db = await DB.openDb();
    state.records = await DB.getAllRecords();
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
    return (state.records || []).filter(r => {
      if (f.skillId !== 'all' && r.skillId !== f.skillId) return false;
      if (f.mediaType !== 'all' && r.mediaType !== f.mediaType) return false;
      return true;
    });
  }

  function renderHistoryView() {
    const f = state.historyFilter;
    const skills = state.settings.skills || [];
    const skillOptions = ['<option value="all">All skills</option>'].concat(
      skills.map(s => '<option value="' + escapeHtml(s.id) + '"' +
        (f.skillId === s.id ? ' selected' : '') + '>' + escapeHtml(s.icon + ' ' + s.name) + '</option>')
    ).join('');
    const mediaOptions = [
      ['all', 'All media'], ['photo', '📷 Photo'], ['audio', '🎤 Audio'], ['video', '🎬 Video'], ['none', 'No media']
    ].map(([val, label]) => '<option value="' + val + '"' +
      (f.mediaType === val ? ' selected' : '') + '>' + label + '</option>').join('');

    const matches = filteredRecords();
    let body = '';
    if (!matches.length) {
      body = '<div class="empty-state"><div class="empty-icon" aria-hidden="true">☰</div>' +
        '<h2>' + (state.records.length ? 'No matching sessions' : 'No practice yet') + '</h2>' +
        '<p class="muted">' + (state.records.length
          ? 'Try changing the skill or media filter.'
          : 'Log your first photo, audio, or video practice session to start your timeline.') + '</p></div>';
    } else {
      const groups = new Map();
      matches.forEach(r => {
        const key = r.date || 'Unknown date';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(r);
      });
      body = Array.from(groups.entries()).map(([date, items]) =>
        '<div class="timeline-group"><h3 class="timeline-date">' + escapeHtml(formatDateLabel(date)) +
        '<span class="date-count">' + items.length + '</span></h3><ul class="card-list">' +
        items.map(r =>
          '<li><button type="button" class="timeline-card" data-action="open-record" data-id="' +
          escapeHtml(r.id) + '"><span class="row-icon">' + escapeHtml(r.skillIcon || '✦') + '</span>' +
          '<span class="row-main"><strong>' + escapeHtml(r.skillName || 'Practice') + '</strong>' +
          '<small>' + escapeHtml(r.caption || mediaBadge(r.mediaType)) + '</small>' +
          '<span class="tag-row"><span class="tag">' + mediaBadge(r.mediaType) + '</span>' +
          '<span class="tag">' + (r.durationMinutes || 0) + ' min</span>' +
          (r.selfReview && r.selfReview.note ? '<span class="tag">✎ Review</span>' : '') +
          '</span></span><span class="chevron" aria-hidden="true">›</span></button></li>'
        ).join('') + '</ul></div>'
      ).join('');
    }

    return '<section class="screen">' +
      '<div class="form-card filter-card">' +
        '<div class="two-col">' +
          '<div><label class="field-label" for="filter-skill">Skill</label><select id="filter-skill">' + skillOptions + '</select></div>' +
          '<div><label class="field-label" for="filter-media">Media</label><select id="filter-media">' + mediaOptions + '</select></div>' +
        '</div>' +
        '<p class="muted small-text">' + matches.length + ' of ' + state.records.length + ' sessions shown</p>' +
      '</div>' + body + '</section>';
  }

  function revokeDetailUrl() {
    if (state.detailPreviewUrl) {
      global.URL.revokeObjectURL(state.detailPreviewUrl);
      state.detailPreviewUrl = null;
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

    return '<section class="screen">' +
      '<div class="detail-hero"><span class="detail-icon">' + escapeHtml(record.skillIcon || '✦') + '</span>' +
        '<div><h2>' + escapeHtml(record.skillName || 'Practice') + '</h2>' +
        '<p class="muted">' + escapeHtml(formatDateLabel(record.date)) + ' · ' +
        (record.durationMinutes || 0) + ' min · ' + escapeHtml(mediaBadge(record.mediaType)) + '</p></div></div>' +
      (record.caption ? '<div class="form-card"><h3 class="section-title">Caption</h3><p class="detail-text">' +
        escapeHtml(record.caption) + '</p></div>' : '') +
      '<div class="form-card"><h3 class="section-title">Practice media</h3>' + mediaHtml + '</div>' +
      '<div class="form-card"><h3 class="section-title">Self-review</h3>' +
        '<p class="rating-display" aria-label="Rating ' + rating + ' out of 5">' + stars + '</p>' +
        '<p class="detail-text">' + escapeHtml(review.note || 'No self-review note yet.') + '</p>' +
        '<button type="button" class="secondary-btn small-btn" data-action="edit-review">Edit self-review</button>' +
      '</div>' +
      '<button type="button" class="danger-btn full-width" data-action="delete-record" data-id="' +
        escapeHtml(record.id) + '">Delete practice record</button>' +
      '</section>';
  }

  function openRecord(id) {
    state.viewingRecordId = id;
    navigate('history', 'record');
  }

  async function deleteRecord(id) {
    if (!global.confirm('Delete this practice record and its attached media?')) return;
    try {
      await DB.deleteRecord(id);
      await refreshRecords();
      revokeDetailUrl();
      state.viewingRecordId = null;
      navigate('history', null);
    } catch (err) {
      console.error('Delete failed:', err);
    }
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
    if (state.subview === 'record') {
      main.innerHTML = renderRecordView();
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
        break;
      case 'history':
        main.innerHTML = renderHistoryView();
        const filterSkill = document.getElementById('filter-skill');
        const filterMedia = document.getElementById('filter-media');
        if (filterSkill) filterSkill.addEventListener('change', function () {
          state.historyFilter.skillId = this.value; render();
        });
        if (filterMedia) filterMedia.addEventListener('change', function () {
          state.historyFilter.mediaType = this.value; render();
        });
        break;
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
    else if (action === 'media-type') setLogMediaType(target.getAttribute('data-media-type'));
    else if (action === 'pick-media') pickLogMedia(null);
    else if (action === 'capture-media') pickLogMedia('environment');
    else if (action === 'clear-media') clearLogMedia();
    else if (action === 'toggle-record') toggleRecording();
    else if (action === 'open-record') openRecord(target.getAttribute('data-id'));
    else if (action === 'delete-record') deleteRecord(target.getAttribute('data-id'));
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
    setLogMediaType: setLogMediaType,
    attachLogMedia: attachLogMedia,
    saveLogForm: saveLogForm,
    refreshRecords: refreshRecords,
    openRecord: openRecord,
    deleteRecord: deleteRecord,
    filteredRecords: filteredRecords,
    render: render,
    init: init
  };

  document.addEventListener('DOMContentLoaded', init);
})(window);
