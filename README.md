# I3D — 3D Printing Business Manager

[![CI](https://github.com/moh-a001/I3D/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/moh-a001/I3D/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/moh-a001/I3D)](https://github.com/moh-a001/I3D/releases)
[![License](https://img.shields.io/badge/license-PolyForm%20Noncommercial-blue)](LICENSE)

I3D is a lightweight business manager for 3D-printing workflows. The repository contains two implementations with separate runtime and data-storage models.

## Choose an edition

| Edition | Location | Source version | Storage |
|---|---|---:|---|
| Google Apps Script | `src/` | `0.4.0` | Google Sheets, associated with the Apps Script user |
| Offline / Android | `I3D-offline/` | `0.5.0` | Local device/browser storage |

### Google Apps Script edition

The Apps Script edition uses Google Apps Script for its backend and Google Sheets for data storage. It includes the print quotation calculator, customers, orders, filament inventory, suppliers, expenses, reports, and Arabic/English interface support.

Start with the [Apps Script setup guide](docs/GETTING_STARTED.md#google-apps-script-edition). Review execution identity and access settings carefully before using real business data. The intended per-user spreadsheet separation must be verified in the deployed environment; see [Security](SECURITY.md).

### Offline and Android edition

The offline edition runs locally without a Google account. It includes business records, JSON backup/restore, and Excel/PDF exports. Its Android wrapper is built with Capacitor.

**[Download the latest Android APK](https://github.com/moh-a001/I3D/releases/latest/download/app-debug.apk)** · [View all releases](https://github.com/moh-a001/I3D/releases)

The published APK is debug-signed for direct testing and installation; it is not a Play Store production-signed build.

Important: offline data is stored on the device. Export a JSON backup regularly. Uninstalling the app or clearing its storage can permanently remove local records.

See the [Offline edition guide](I3D-offline/README.md) and [Android release process](docs/RELEASING.md).

## Features

- Print cost and selling-price calculations.
- Customer and order management.
- Filament catalog, stock tracking, and stock movements.
- Supplier and expense records.
- Sales, cost, and business summaries.
- Arabic and English interface support with RTL/LTR layouts.
- Light and dark themes.
- Offline edition: local storage, JSON backup/restore, Excel and PDF exports.

Feature availability depends on the selected edition. The Apps Script edition uses Google Sheets; the offline edition does not synchronize with it automatically.

## Quick start — Offline edition

Requirements: Node.js 22 or later. For Android builds, also install JDK 21 and the Android SDK.

```bash
cd I3D-offline
npm ci
npm test
npm run build
```

To build a debug APK locally:

```bash
cd I3D-offline
npx cap sync android
cd android
./gradlew assembleDebug
```

The generated APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. For published builds, see the [Android release workflow](https://github.com/moh-a001/I3D/actions/workflows/android-release.yml).

## Documentation

- [Getting started](docs/GETTING_STARTED.md) — setup and deployment for both editions.
- [Architecture](docs/ARCHITECTURE.md) — application boundaries, data stores, and request flows.
- [Testing](docs/TESTING.md) — local and CI checks.
- [Release process](docs/RELEASING.md) — versioning, Android APK releases, and release checks.
- [Security policy](SECURITY.md) — vulnerability reporting and data-handling cautions.
- [Contributing](CONTRIBUTING.md) — development workflow and pull request expectations.
- [Support](SUPPORT.md) — how to get help and report problems.
- [Code of Conduct](CODE_OF_CONDUCT.md) — community expectations.
- [Arabic README](README.ar.md).

## Repository layout

```text
I3D/
├── src/                         # Google Apps Script backend and web interface
├── I3D-offline/                 # Offline web app and Capacitor Android project
│   ├── android/                 # Native Android wrapper (Gradle)
│   ├── src/                     # Local data layer, exports, and app modules
│   ├── tests/                   # Node.js test suite
│   └── scripts/                 # Source transformation utilities
├── docs/                        # Architecture, setup, testing, release guides
├── .github/                     # CI, release automation, and contribution templates
├── CHANGELOG.md
├── CONTRIBUTING.md
├── SECURITY.md
└── LICENSE
```

## Testing

Run the offline suite and production web build:

```bash
cd I3D-offline
npm ci
npm test
npm run build
```

The GitHub Actions CI workflow also checks Apps Script JavaScript syntax and validates its manifest. Passing CI does not replace a live Apps Script deployment test or physical-device testing.

## Data and privacy notes

- Apps Script edition: Google account identity, Apps Script execution mode, permissions, and User Properties affect data access. Verify account isolation using separate test accounts before storing real records.
- Offline edition: business data remains in local app storage. The two editions do not sync automatically.
- Never commit credentials, OAuth tokens, real spreadsheet IDs, customer data, backups, or signing keys.
- This project has not undergone a formal security audit or penetration test.

## License

I3D is distributed under the **PolyForm Noncommercial License 1.0.0**. It permits use for noncommercial purposes subject to the license terms; commercial use requires separate written permission from the rights holder. This is a source-available, noncommercial-licensed project and is **not** an OSI-approved open-source project.

See [LICENSE](LICENSE). The official license text takes precedence over summaries in this README.
