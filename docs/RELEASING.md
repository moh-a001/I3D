# Release process

I3D has two editions with independent source versions. Keep their release notes and version numbers explicit.

## Offline / Android edition

### Before a release

1. Update `I3D-offline/package.json` version.
2. Run `npm install --package-lock-only` from `I3D-offline/` and commit the updated lockfile.
3. Confirm the Android Gradle configuration derives `versionName` and `versionCode` from the package version.
4. Update `CHANGELOG.md`.
5. Run `npm ci`, `npm test`, and `npm run build`.
6. Confirm backup/restore and export behavior has been reviewed for the release.

### Publish

Create and push a tag using this format:

```bash
git tag offline-v0.5.1
git push origin offline-v0.5.1
```

The `Android Release` workflow builds the debug APK, stores a workflow artifact, and publishes the APK on the matching GitHub Release.

The tag's version must match `I3D-offline/package.json`. The workflow fails if the versions do not match.

The current public release `v0.5.0` was created before this tag convention. Future offline releases should use `offline-vX.Y.Z` to distinguish them from the Apps Script edition's tags.

### Signing

The automated public APK is debug-signed for direct testing and installation. Do not describe it as a production-signed Play Store package. A production release requires a protected signing key, secure GitHub secrets or another signing service, and a separate review of Android publishing requirements. Never commit a keystore or signing password.

## Google Apps Script edition

The Apps Script edition is deployed through the Google Apps Script editor. Before publishing a new source version:

1. Update `I3D_VERSION` in `src/Code.gs`.
2. Update `CHANGELOG.md`.
3. Run the CI syntax and manifest checks.
4. Validate in a separate Apps Script test deployment.
5. Test first-run and repeat access with at least two independent Google accounts.
6. Verify that one account cannot access another account's spreadsheet through the deployed app.
7. Record any deployment or data migration steps in the release notes.

## Release notes checklist

- Identify which edition is released.
- State the source version and date.
- List user-visible changes and fixes.
- List known limitations.
- State the APK signing type where applicable.
- Include backup or migration warnings when data formats change.
