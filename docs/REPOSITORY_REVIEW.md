# Repository maintenance review

This file records the current repository structure and the maintenance work applied to make I3D easier to understand, test, contribute to, and release.

## Application editions

- **Google Apps Script edition:** source in `src/`; current source version `0.4.0`; uses Google Apps Script and Google Sheets.
- **Offline / Android edition:** source in `I3D-offline/`; current source version `0.5.0`; uses local storage, Vite, Capacitor, and Gradle.

The editions do not synchronize automatically. Their storage, setup, release, and validation requirements are documented separately.

## Repository improvements

- Rewrote the root README and added an Arabic README.
- Added dedicated getting-started, architecture, testing, and release documentation.
- Updated contribution and security guidance for both editions.
- Added a code of conduct and support guide.
- Added issue forms, pull request template, and CODEOWNERS.
- Added EditorConfig, Git attributes, and expanded Git ignore rules.
- Added Dependabot configuration for npm and GitHub Actions dependencies.
- Added CI for Apps Script syntax/manifest validation, offline tests/web build, and Android debug APK generation.
- Added a separate Android release workflow using `offline-vX.Y.Z` tags.
- Aligned offline package metadata and lockfile.
- Made Android `versionName` and `versionCode` derive from the offline package version.

## Validation boundaries

The CI workflow checks source syntax and manifest JSON, runs the offline Node test suite, builds the offline web app, and attempts an Android debug APK build.

These automated checks do not prove that:
- A live Apps Script deployment isolates separate Google accounts correctly.
- The UI has been manually tested across all browsers and Android devices.
- The APK is production-signed or approved for Google Play.
- The application has undergone a formal security audit or penetration test.

See [TESTING.md](TESTING.md), [SECURITY.md](../SECURITY.md), and [RELEASING.md](RELEASING.md) for the validation and release boundaries.
