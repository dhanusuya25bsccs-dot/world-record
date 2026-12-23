/* SkillStreak — local account authentication with salted PBKDF2 password hashes */
(function (global) {
  'use strict';

  const DB = global.SkillStreakDB;
  const USERS_KEY = 'skillstreak.users';
  const SESSION_KEY = 'skillstreak.session';
  const ITERATIONS = 100000;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function readUsers() {
    try {
      const parsed = JSON.parse(global.localStorage.getItem(USERS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      return [];
    }
  }

  function writeUsers(users) {
    global.localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function publicUser(user) {
    if (!user) return null;
    return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
  }

  function toHex(buffer) {
    return Array.from(new Uint8Array(buffer)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function fromHex(hex) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
  }

  function deriveHash(password, saltHex, iterations) {
    if (!global.crypto || !global.crypto.subtle) {
      return Promise.reject(new Error('Secure cryptography is unavailable. Open SkillStreak on localhost or HTTPS.'));
    }
    const keyData = new TextEncoder().encode(password);
    return global.crypto.subtle.importKey('raw', keyData, 'PBKDF2', false, ['deriveBits'])
      .then(key => global.crypto.subtle.deriveBits({
        name: 'PBKDF2',
        salt: fromHex(saltHex),
        iterations: iterations,
        hash: 'SHA-256'
      }, key, 256))
      .then(toHex);
  }

  function constantTimeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  function validateCredentials(name, email, password, requirePassword) {
    const trimmedName = String(name || '').trim();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (trimmedName.length < 2 || trimmedName.length > 50) return 'Name must be 2–50 characters.';
    if (!EMAIL_RE.test(normalizedEmail) || normalizedEmail.length > 120) return 'Enter a valid email address.';
    if (requirePassword && String(password || '').length < 8) return 'Password must be at least 8 characters.';
    return null;
  }

  function currentUser() {
    let session;
    try {
      session = JSON.parse(global.localStorage.getItem(SESSION_KEY) || 'null');
    } catch (err) {
      return null;
    }
    if (!session || !session.userId) return null;
    const user = readUsers().find(u => u.id === session.userId);
    return publicUser(user);
  }

  function setSession(userId) {
    global.localStorage.setItem(SESSION_KEY, JSON.stringify({
      userId: userId,
      issuedAt: new Date().toISOString()
    }));
  }

  function register(input) {
    const name = String(input.name || '').trim();
    const email = String(input.email || '').trim().toLowerCase();
    const password = String(input.password || '');
    const error = validateCredentials(name, email, password, true);
    if (error) return Promise.resolve({ ok: false, error: error });
    if (readUsers().some(u => u.email === email)) {
      return Promise.resolve({ ok: false, error: 'An account with this email already exists.' });
    }
    const saltHex = toHex(global.crypto.getRandomValues(new Uint8Array(16)));
    return deriveHash(password, saltHex, ITERATIONS).then(hash => {
      const user = {
        id: DB.generateId(),
        name: name,
        email: email,
        salt: saltHex,
        iterations: ITERATIONS,
        passwordHash: hash,
        createdAt: new Date().toISOString()
      };
      const users = readUsers();
      users.push(user);
      writeUsers(users);
      // Preserve existing v1 journal data by attaching it to the first registered account.
      return DB.claimLegacy(user.id).then(() => {
        setSession(user.id);
        return { ok: true, user: publicUser(user) };
      });
    }).catch(err => ({ ok: false, error: err.message }));
  }

  function login(input) {
    const email = String(input.email || '').trim().toLowerCase();
    const password = String(input.password || '');
    const user = readUsers().find(u => u.email === email);
    if (!user) return Promise.resolve({ ok: false, error: 'No account found for this email.' });
    if (!user.salt || !user.passwordHash) {
      return Promise.resolve({ ok: false, error: 'Account data is incomplete.' });
    }
    return deriveHash(password, user.salt, user.iterations || ITERATIONS).then(hash => {
      if (!constantTimeEqual(hash, user.passwordHash)) {
        return { ok: false, error: 'Incorrect password.' };
      }
      setSession(user.id);
      return { ok: true, user: publicUser(user) };
    }).catch(err => ({ ok: false, error: err.message }));
  }

  function logout() {
    global.localStorage.removeItem(SESSION_KEY);
  }

  function updateAccount(userId, input) {
    const users = readUsers();
    const idx = users.findIndex(u => u.id === userId);
    if (idx < 0) return Promise.resolve({ ok: false, error: 'Account not found.' });
    const name = String(input.name || '').trim();
    const email = String(input.email || '').trim().toLowerCase();
    const error = validateCredentials(name, email, '', false);
    if (error) return Promise.resolve({ ok: false, error: error });
    if (users.some((u, i) => i !== idx && u.email === email)) {
      return Promise.resolve({ ok: false, error: 'Another account already uses this email.' });
    }
    users[idx].name = name;
    users[idx].email = email;
    writeUsers(users);
    return Promise.resolve({ ok: true, user: publicUser(users[idx]) });
  }

  global.SkillStreakAuth = {
    currentUser: currentUser,
    register: register,
    login: login,
    logout: logout,
    updateAccount: updateAccount
  };
})(window);
