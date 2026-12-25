# I3D — 3D Printing Manager

I3D is an open-source toolkit for managing a small 3D-printing business.

## Current application: I3D Offline

The actively maintained application is **I3D Offline**, an Android-first application that works locally on the device without a Google account or an internet connection for its core functions.

- **Current version:** 0.6.0
- **Android package:** `com.i3d.manager`
- **Source:** [I3D-offline](I3D-offline/)
- **Build and installation guide:** [I3D Offline README](I3D-offline/README.md)
- **Latest releases:** [GitHub Releases](https://github.com/moh-a001/I3D/releases)

The legacy Google Apps Script / Google Sheets implementation remains in `src/` for historical reference and is no longer the actively maintained edition. New development targets I3D Offline.

## Features

- 3D-print quotation and cost calculator with configurable exponential profit margin.
- Customer, order, supplier, filament inventory, and expense management.
- Order deletion with related-item cleanup.
- Sales, production cost, profit, payment, and outstanding-balance reports.
- Arabic and English interface.
- Local data storage, JSON backup/restore, Excel and PDF exports.

## Build

Requirements: Node.js 22+, JDK 21, and Android SDK.

```bash
cd I3D-offline
npm ci
npm test
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

See [Android build instructions](ANDROID-BUILD-INSTRUCTIONS.md) for details.

## Open-source license

The original I3D project code in this repository is released under the **MIT License**. See [LICENSE](LICENSE).

Third-party libraries and assets remain subject to their respective licenses; see [I3D Offline dependency declarations](I3D-offline/package-lock.json) and the notices in the project documentation.

## Contributions and security

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting changes. For security reports, see [SECURITY.md](SECURITY.md).

## Project status

I3D Offline is the active edition. The legacy online edition is retained as source history and is not receiving feature updates.
