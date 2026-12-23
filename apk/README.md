# apk/

SkillStreak is a plain HTML/CSS/JS mobile-first web application — Android APK and AAB builds (from the Flutter template) are **not applicable** to this stack.

A static web release archive can be generated from `Source-Code/`:

```powershell
cd Source-Code
Compress-Archive -Path index.html,css,js,README.md,tests -DestinationPath ..\apk\skillstreak-1.0.0-web.zip -Force
```

This folder is for generated release artifacts and is not edited by hand.
