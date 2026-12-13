# Testing and quality checks

## Offline edition

Run from `I3D-offline/`:

```bash
npm ci
npm test
npm run build
```

The test suite uses Node.js's built-in test runner. The current test files cover:

- `tests/storage.test.mjs`: persistence, atomic updates, backup/restore, invalid imports, and storage failures.
- `tests/parity.test.mjs`: parity checks against the retained Apps Script source snapshot.
- `tests/export.test.mjs`: report and file export behavior.
- `tests/ui.test.mjs`: interface launch, navigation, ordering, export, backup, import, and language/theme behavior.

## Apps Script edition

The CI workflow runs:

```bash
node --check < src/Code.gs
python3 -m json.tool src/appsscript.json
```

It also extracts inline JavaScript from `src/Index.html` and checks its syntax with Node.js.

These checks validate syntax and manifest JSON. They do not execute Apps Script services such as `SpreadsheetApp`, `LockService`, `PropertiesService`, or the deployed web-app identity model.

## Android APK build

With Node.js 22+, JDK 21, and Android SDK installed:

```bash
cd I3D-offline
npm ci
npm test
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

The GitHub workflow builds a debug APK and uploads it as a workflow artifact. A version tag beginning with `offline-v` publishes a GitHub Release.

## What CI does not prove

A green CI run does not replace:

- A live Apps Script deployment test using separate Google accounts.
- Manual UI checks on representative Android devices and screen sizes.
- Verification of backup restore on a second device.
- A formal security review or penetration test.
- Production signing, Play Store policy compliance, or Play Console testing.
