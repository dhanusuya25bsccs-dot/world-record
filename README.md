# SkillStreak

A mobile-first **creative skill practice journal** built with plain **HTML, CSS, and JavaScript** (no Flutter, no Expo, no build step). All data stays offline on the device.

## Features

- **User profile** — display name, personal goal/bio, optional avatar photo.
- **Creative skill selection** — eight preset creative skills plus custom skills, with a persisted active skill.
- **Practice records** — log sessions with date, duration, skill, caption, and **photo, audio, or video** media (file upload, camera capture, or live audio/video recording where supported).
- **Practice history timeline** — date-grouped timeline with skill/media filters, detail view, media preview/playback, and deletion.
- **Progress comparison across dates** — side-by-side comparison of two dates (sessions, minutes, media, reviews, average rating, delta) plus a minutes bar chart.
- **Self-review notes** — per-session reflection note and 1–5 star rating, editable from the practice detail screen.

SkillStreak does **not** generate learning plans or lessons.

## Run locally

```powershell
cd Source-Code
python -m http.server 8080
```

Open `http://localhost:8080` in Chrome (or a mobile browser on the same network). `localhost` is a secure context, so camera/microphone recording is permitted when you grant permission; file upload works as a universal fallback.

## Functional tests

With the local server running, open:

```
http://localhost:8080/tests/smoke.html
```

The suite runs 18 in-browser assertions across profile, skills, photo/audio/video logging, timeline filters, media playback, self-review, date comparison, deletion, and theme. It backs up and restores your local data automatically.

## Project layout

| Path | Purpose |
|---|---|
| `Source-Code/` | The HTML/CSS/JS application and functional smoke test |
| `setup/` | College template scaffolding: commit-progression skill, AGENTS.md, keylogger |
| `assets/screenshots/` | Six real Chrome development screenshots (`01`–`06`) |
| `apk/` | Release artifacts folder (see `apk/README.md`) |
| `CHANGELOG.md` | Commit-by-commit progression entries (2 commits per checkpoint) |
| `IMPLEMENTATION_PLAN.md` | Scope, milestones, data model, and commit plan |

## Offline storage

- `localStorage`: profile, settings, skills, active skill, theme.
- `IndexedDB` (`skillstreak-db`, store `records`): practice records and media Blobs.

No account, network calls, or external services are required.
