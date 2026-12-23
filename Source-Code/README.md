# Source-Code/

The SkillStreak mobile-first web application (HTML, CSS, JavaScript). All files are static — no build step or package install required.

## Run locally

```powershell
cd Source-Code
python -m http.server 8080
```

Then open `http://localhost:8080` in Chrome or on a mobile browser connected to the same network.

## Structure

```
index.html          # app shell, header, main content, bottom navigation
css/styles.css      # mobile-first light/dark theme and components
js/db.js            # localStorage settings + IndexedDB practice records
js/media.js         # file picking, camera capture, MediaRecorder, data URLs
js/app.js           # state, navigation, screens, validation, rendering
tests/smoke.html    # functional test runner
tests/smoke.js      # 18 in-browser assertions (backs up and restores local data)
```

## Functional test

With the local server running, open `http://localhost:8080/tests/smoke.html` and check the pass count.
