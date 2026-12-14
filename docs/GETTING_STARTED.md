# Getting started

This guide covers the two I3D editions. Choose one path; their storage systems are separate.

## Google Apps Script edition

### Requirements

- A Google account.
- Access to Google Apps Script and Google Sheets.
- A separate test deployment for validation before using real business records.

### Create and deploy

1. Create a new Google Apps Script project.
2. Copy `src/Code.gs` into a script file named `Code`.
3. Create an HTML file named `Index` and copy `src/Index.html` into it.
4. In Project Settings, enable the V8 runtime.
5. Review `src/appsscript.json`; the manifest sets the time zone to `Africa/Algiers` and does not explicitly request OAuth scopes.
6. Save and deploy as a Web app.
7. Review the **Execute as** and **Who has access** choices for your use case. Do not assume that a public access option automatically protects per-user data.
8. Test first-run database creation, repeat access, and read/write behavior with at least two independent Google accounts.
9. Verify that the accounts cannot view or modify one another's spreadsheets through the deployed app.

The source uses Apps Script `UserProperties` to store a spreadsheet ID. The actual identity and isolation behavior depends on the deployment configuration and must be verified in the live environment. See [SECURITY.md](../SECURITY.md).

## Offline / Android edition

### Requirements

- Node.js 22 or later.
- JDK 21 for Android builds.
- Android SDK (Android Studio is optional if the SDK and command-line tools are installed).

### Install and test

```bash
cd I3D-offline
npm ci
npm test
npm run build
```

### Run in a desktop browser

```bash
npm run dev
```

Vite prints a local development URL. Use the app in the browser; data is stored by the browser's local storage implementation and is separate from Google Sheets.

### Build an Android debug APK

```bash
npx cap sync android
cd android
./gradlew assembleDebug
```

Output:

```text
I3D-offline/android/app/build/outputs/apk/debug/app-debug.apk
```

To open the native project in Android Studio, return to `I3D-offline` and run `npx cap open android`.

### Install a published APK

1. Download `app-debug.apk` from the [GitHub Releases page](https://github.com/moh-a001/I3D/releases).
2. Open the downloaded APK on the Android device.
3. Allow installation from that source when Android asks.
4. Open I3D and create/import your data.
5. Export a JSON backup regularly.

The published build is debug-signed. It is suitable for direct testing and installation, but it is not a Play Store production-signed package.

## Data safety

- Apps Script: keep real deployment permissions restrictive and validate data isolation before entering private records.
- Offline: export JSON backups to a safe location. Clearing app data or uninstalling the app can delete its local database.
- Do not commit exported backups, private spreadsheet identifiers, credentials, or signing keys.
