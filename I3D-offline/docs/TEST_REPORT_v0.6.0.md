# I3D Offline v0.6.0 — Test report

## Checks completed before publishing
- JavaScript syntax check passed for `src/local-api.js`.
- Inline UI script syntax check passed for `index.html`.
- Local API smoke tests passed for exponential margin calculation, deletion of an order and only its line items, legacy database compatibility, and minimum/maximum margin validation.
- Confirmed the Android package ID remains `com.i3d.manager`.
- Confirmed the local database key remains `I3D_DB_v1`.
- Confirmed the JSON backup/import implementation was not replaced.

## Automated CI
GitHub Actions runs the full Node test suite and builds the Android debug APK. See the workflow run linked from the repository Actions tab for the authoritative CI result.

## Update safety
Install the new APK over the existing installation. Do not uninstall the old app or clear app storage. Export a JSON backup before updating as an additional precaution.
