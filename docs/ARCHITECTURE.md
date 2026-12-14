# Architecture

I3D contains two implementations. They share the business domain and interface goals, but they do not share a runtime database or synchronization mechanism.

## 1. Google Apps Script edition

### Components

- `src/Code.gs`: Apps Script server-side functions, API routing, validation, and Google Sheets access.
- `src/Index.html`: single-page browser interface, styles, and client-side behavior.
- `src/appsscript.json`: Apps Script manifest.

### Request and storage flow

1. Apps Script serves `Index.html` through `doGet()`.
2. The browser calls the server-side `api(action, payload)` function through Apps Script HTML Service.
3. The API router validates and dispatches requests to the relevant operation.
4. Server-side functions read and write the user's Google Spreadsheet.
5. `PropertiesService.getUserProperties()` stores the spreadsheet ID under `I3D_DATABASE_SPREADSHEET_ID`.

The `TABLES` constant in `src/Code.gs` defines the current sheet names and column order. The current Apps Script source reports version `0.4.0`.

### Identity boundary

This edition relies on Apps Script identity and deployment settings. The intended per-user storage model is not a security guarantee by itself. Validate the deployed execution identity and cross-account isolation before using real records.

## 2. Offline / Android edition

### Components

- `I3D-offline/index.html`: application shell and UI.
- `I3D-offline/src/main.js`: browser entry point.
- `I3D-offline/src/local-api.js`: local data operations, validation, and business calculations.
- `I3D-offline/src/report-data.js`: report/export table preparation.
- `I3D-offline/src/xlsx-builder.js`: XLSX generation.
- `I3D-offline/src/exporter.js`: PDF, backup, and platform file export logic.
- `I3D-offline/android/`: Capacitor Android project managed by Gradle.
- `I3D-offline/tests/`: Node.js tests for persistence, parity, exports, and UI behavior.

### Runtime and storage flow

1. Vite builds the web application into `I3D-offline/dist/`.
2. Capacitor copies the built web assets into the native Android project.
3. On Android, Capacitor provides the native runtime and supported file/share operations.
4. The local API persists business records in device/browser storage; it does not call the Apps Script backend.
5. Backup and export functions create JSON, Excel, and PDF files.

The offline package reports version `0.5.0`. Android package identity is `com.i3d.manager`.

## Data boundaries

| Concern | Apps Script edition | Offline edition |
|---|---|---|
| Primary storage | Google Sheets | Local app/browser storage |
| Google account required | Yes, for deployment | No |
| Requires internet for normal operation | Yes | No, after installation |
| Automatic synchronization between editions | No | No |
| Backup | Google Sheets account storage | JSON export/import |

Moving data between editions requires an explicit supported export/import path. Do not assume live synchronization.

## Build and test boundaries

- Apps Script syntax and manifest checks are run by repository CI.
- Offline tests use Node's built-in test runner with `jsdom`.
- Vite builds offline web assets.
- Android APK generation uses the checked-in Gradle wrapper and an installed Android SDK.

Passing these checks does not constitute a formal security audit, a live Apps Script deployment test, or physical-device QA.
