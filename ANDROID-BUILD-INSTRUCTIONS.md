# Build the I3D Offline Android APK

The current `main` branch contains the Google Apps Script edition. The offline Capacitor edition is kept isolated on the `offline-android` branch.

## One required upload

Upload the supplied archive **without extracting it** to the root of this branch with the exact filename:

`I3D-offline.zip`

Use GitHub's **Add file → Upload files** while the selected branch is `offline-android`, then commit the upload.

## Automatic build

That upload triggers `.github/workflows/build-offline-apk.yml`. It installs Node.js 22, Java 21, and Android SDK, extracts the archive, runs `npm ci` and `npm test`, then builds the debug APK.

When the workflow succeeds, open **Actions → Build I3D Offline APK**, open the successful run, and download the **I3D-debug-apk** artifact. Extract it and install `app-debug.apk` on your Android phone.

The build is a debug-signed APK for testing and direct installation, not a Play Store release build. The original `main` branch remains unchanged.
