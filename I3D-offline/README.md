# I3D Offline — Android and local edition

The Offline edition runs on the device without a Google account or a connection to the Apps Script backend.

## Features

- Print quotation calculator and business records.
- Customers, orders, filament inventory, suppliers, expenses, and reports.
- Local storage on the device/browser.
- Excel `.xlsx` and PDF exports.
- JSON backup and restore, including supported backups exported from the Apps Script edition.

## Important data note

The offline database is stored locally. Uninstalling the app or clearing its storage can remove local records. Export and safely store JSON backups regularly. There is no automatic synchronization with the Google Apps Script edition.

## Requirements

- Node.js 22 or later.
- JDK 21 for Android builds.
- Android SDK for Android builds (Android Studio is optional).

## Install, test, and build web assets

```bash
npm ci
npm test
npm run build
```

Run the development server:

```bash
npm run dev
```

## Build Android APK

```bash
npx cap sync android
cd android
./gradlew assembleDebug
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`.

For published APKs, see the repository's [Android Release workflow](https://github.com/moh-a001/I3D/actions/workflows/android-release.yml) and [release guide](../docs/RELEASING.md).

The public APK is debug-signed for direct testing and installation. A Play Store release requires a protected production signing key and a separate publishing review.

## Project structure

| Path | Purpose |
|---|---|
| `index.html` | Application shell and UI |
| `src/main.js` | Browser entry point |
| `src/local-api.js` | Local data layer, validation, and business calculations |
| `src/report-data.js` | Export/report table preparation |
| `src/xlsx-builder.js` | Excel workbook generation |
| `src/exporter.js` | PDF, backup, and file export operations |
| `android/` | Capacitor Android project |
| `tests/` | Automated tests |
| `scripts/patch_index.py` | Source transformation utility |

## License

The project is distributed under PolyForm Noncommercial License 1.0.0. See the repository root [LICENSE](../LICENSE).
