# SkillStreak — Implementation Plan

## Goal

**App name:** SkillStreak
**Type:** Creative skill practice journal (mobile-first web application)
**Stack:** Plain HTML, CSS, JavaScript — no Flutter, no Expo, no framework build step.

**Statement:** SkillStreak helps students build a consistent creative practice by recording sessions with photos, audio, and video and reviewing their own progress.
**Outcome:** On opening the app, a student can see their profile and active creative skill, log a practice session with media, browse their practice timeline, write self-review notes, and compare progress across dates — all saved offline in the browser.

**Explicit non-goal:** No learning plans, lesson suggestions, or generated curricula.

## Working repository

- Work folder: `world-record/` (existing GitHub repo `https://github.com/dhanusuya25bsccs-dot/world-record.git`, branch `main`).
- `Common-Template/` is kept untouched as the college reference template.
- Template layout is followed where applicable: `Source-Code/`, `setup/`, `assets/`, `apk/`, root `CHANGELOG.md`, `opencode.json`, commit-progression workflow.

## Screens and bottom navigation

Bottom navigation items (4):
1. **Home** — dashboard: active skill, profile summary, quick "Log practice" action, recent sessions, streak/ totals.
2. **Log** — create a practice session (date, duration, skill, media type + file, caption, self-review note).
3. **History** — practice history timeline with filters and record detail (media preview/playback, edit self-review note, delete).
4. **Progress** — compare progress across two dates or date ranges; session counts, minutes, media breakdown, visual bars.

Additional screen (reached from Home / History, not a nav tab):
5. **Profile & Skills** — edit profile (name, goal/bio, avatar image) and choose active creative skill (preset list + custom skill).

## Data model and offline persistence

- **Storage:** `localStorage` for profile/settings/active skill; **IndexedDB** (`skillstreak-db`) for practice records and media blobs (object store `records`, keyPath `id`), so photos/audio/videos work offline and survive reloads without hitting localStorage size limits.
- **Profile:** `{ name, bio, avatarDataUrl, createdAt, updatedAt }`.
- **Skill:** `{ id, name, icon, isCustom, createdAt }`; active skill id stored in settings.
- **Practice record:**
  `{ id, skillId, skillName, date (YYYY-MM-DD), durationMinutes, mediaType ('photo'|'audio'|'video'|'none'), mediaName, mediaBlob, caption, selfReview: { note, rating (1-5), updatedAt }, createdAt }`.
- Media blobs are stored in IndexedDB alongside the record; on the detail screen they are read back into an object URL for `<img>`, `<audio>`, or `<video>` playback and revoked when closed.
- All data stays on the device; no login, no server, no external network calls.

## Theme and folder structure

**Theme:** Mobile-first responsive design, light and dark modes (system preference + in-app toggle), CSS custom properties, touch-friendly controls, 430px centered app frame on desktop Chrome, bottom navigation safe-area aware.

```
world-record/
├── Source-Code/
│   ├── index.html          # app shell, screen containers, bottom nav
│   ├── css/
│   │   └── styles.css      # theme tokens, layout, components, light/dark
│   ├── js/
│   │   ├── db.js           # localStorage + IndexedDB wrapper, CRUD
│   │   ├── media.js        # file capture/pick, preview, validation
│   │   └── app.js          # state, navigation, rendering, events
│   └── README.md
├── setup/                  # commit-progression skill + keylogger (template)
├── assets/screenshots/     # 5-6 real development screenshots
├── apk/                    # release artifact folder (README only)
├── CHANGELOG.md
├── IMPLEMENTATION_PLAN.md
└── opencode.json
```

## Milestones (M1 … M6)

| Milestone | Delivers | Screenshot | Verification |
|---|---|---|---|
| M1 | App shell: responsive mobile frame, light/dark theme, bottom navigation, storage bootstrap, seed preset creative skills | `assets/screenshots/01-app-shell.png` | Load in Chrome, switch tabs & theme, confirm no console errors |
| M2 | User profile editor (name, bio, avatar) + creative skill selection (presets + custom skill), persisted | `assets/screenshots/02-profile-skills.png` | Save profile/skill, reload page, verify persistence |
| M3 | Log practice screen: date, duration, skill, caption, photo/audio/video pick & record, save to IndexedDB | `assets/screenshots/03-log-practice.png` | Add photo, audio, and video records; reload and confirm blobs still open |
| M4 | Practice history timeline with skill/media filters + record detail with media preview/playback and delete | `assets/screenshots/04-history-timeline.png` | Filter list, open each media type, delete a test record |
| M5 | Self-review notes + rating (add/edit in detail) and progress comparison across dates with metrics/bars | `assets/screenshots/05-progress-compare.png` | Edit review, compare two dates with different data, verify totals |
| M6 | Polish: validation, empty states, accessibility labels, responsive fixes, end-to-end functional test pass | `assets/screenshots/06-polished-home.png` | Full flow test in Chrome on desktop + mobile viewport; zero console errors |

Each milestone ends with a real Chrome screenshot, changelog entry, and 2 commits via the commit-progression workflow.

## Commit & checkpoint plan (20 commits)

10 checkpoints × 2 commits (primary + `docs(changelog): record progression for <hash>`), pushed to `origin/main`:

| CP | Primary commit |
|---:|---|
| 1 | `chore(project): add template scaffolding and project baseline` ✅ done (`1b1d24b` + `e987a83`) |
| 2 | `docs(plan): add SkillStreak HTML implementation plan` |
| 3 | `chore(app): scaffold SkillStreak web app structure` |
| 4 | `feat(ui): add mobile app shell navigation and theme` (M1) |
| 5 | `feat(profile): add user profile and creative skill selection` (M2) |
| 6 | `feat(records): add practice logging with photo audio and video` (M3) |
| 7 | `feat(timeline): add practice history timeline and record details` (M4) |
| 8 | `feat(progress): add self-review notes and progress comparison` (M5) |
| 9 | `fix(app): polish validation responsive layout and empty states` (M6) |
| 10 | `chore(release): add screenshots docs and final verification` |

No empty, fake, or duplicate commits. If a milestone needs more than one genuine increment, it is split into an additional real checkpoint.

## Verification approach

- Local static server: `python -m http.server 8080` from `Source-Code/`, open in Chrome.
- Functional checks performed by actually interacting with the browser (or equivalent DOM/JS checks), not assumed.
- Real whole-screen Chrome screenshots saved to `assets/screenshots/NN-name.png` and referenced in `CHANGELOG.md`; if capture fails, write "screenshot not captured".
- Final keylogger check via `setup\keylogger\Windows\check.ps1` with honest status reporting.
- Git status and `origin/main` verified after pushes.

## Risks / open questions

- Audio/video recording via `getUserMedia` requires a secure context (`localhost` is secure) and device permission; file upload fallback is always available and works everywhere.
- Browser media codecs vary; file upload + playback uses native `<audio>`/`<video>` elements for best compatibility.
- APK/AAB from the Flutter template are N/A for a plain HTML/CSS/JS app; final release artifact will be a static site ZIP (or reported as N/A) rather than a fabricated APK.
