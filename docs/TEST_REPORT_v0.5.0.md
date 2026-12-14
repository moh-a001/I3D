# I3D Offline v0.5.0 — CI build report

## Automated checks

The GitHub Actions workflow run for the v0.5.0 Android release completed successfully.

- npm dependency installation: passed.
- Node.js test suite: passed.
- Vite production build: passed.
- Capacitor Android sync: passed.
- Gradle `assembleDebug`: passed.
- APK artifact upload: passed.
- GitHub Release publication: passed.

Release: https://github.com/moh-a001/I3D/releases/tag/v0.5.0

## Artifact

- File: `app-debug.apk`
- Application ID: `com.i3d.manager`
- Signing: debug signing key
- Published size: approximately 4.87 MB

## Not covered by this report

- Physical-device installation and manual UI testing.
- Google Play production signing or Play Store review.
- Formal security audit or penetration testing.
- Live Apps Script deployment and cross-account isolation verification.

This report records automated build evidence only. It is not a claim that all runtime environments or devices have been tested.
