# I3D Offline Android build

Version 0.5.0: the complete offline Capacitor project is committed in `I3D-offline/` on the `offline-android` branch. The main branch remains the original Google Apps Script edition.

## Automated build and release

Every push to `offline-android` (or a manual run) starts **Build and Release I3D Offline Android**. The workflow:

1. Installs Node.js 22, Java 21, and Android SDK.
2. Installs locked npm dependencies.
3. Runs the complete Node test suite.
4. Builds the Vite web assets and syncs Capacitor.
5. Builds `app-debug.apk`.
6. Uploads the APK as a workflow artifact and publishes it in a GitHub Release named for the app version.

## Download

- Latest public release: https://github.com/moh-a001/I3D/releases
- Build runs: https://github.com/moh-a001/I3D/actions/workflows/build-offline-apk.yml

The downloadable APK is debug-signed for direct installation/testing. It is not a Play Store production-signed release.
