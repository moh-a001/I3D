# Repository preparation review

Prepared from the user-supplied `I3D-v0.4.0(1).zip`.

## Source files preserved

- `Code.gs`
- `Index.html`
- `CHANGELOG_v0.4.0_EN.md` (moved to root as `CHANGELOG.md`)
- `TEST_REPORT_v0.4.0_EN.md` (moved to `docs/TEST_REPORT_v0.4.0.md`)

The original archive's top-level folder was named `i3d-v031-source`, but the backend version constant, changelog, and test report identify the code as v0.4.0. The repository folder naming was normalized to `I3D`; source contents were not rewritten.

## Checks performed during packaging

- Node.js syntax check passed for `Code.gs` (copied to a temporary `.js` file).
- Node.js syntax check passed for the browser JavaScript extracted from `Index.html`.
- A basic pattern scan found no matches for common hard-coded API-key/secret assignments, private-key headers, email addresses, or long spreadsheet-like IDs in the supplied source and included markdown files.

These are limited packaging checks, not a complete secret scan, code audit, dependency audit, or penetration test.

## Files added

- Root README with setup, deployment, and privacy caveats.
- Contribution and security guidance.
- Architecture overview.
- Minimal Apps Script manifest using the V8 runtime and `Africa/Algiers` timezone.
- `.gitignore` entries for local editor files, exports, and clasp credentials.

No OAuth scopes were added to the manifest. Google Apps Script may infer scopes from the code; inspect the actual scopes shown by the deployed project before requesting verification.

## Open decisions

- The project owner selected PolyForm Noncommercial License 1.0.0. Its official license text is included at the repository root as `LICENSE`. The README summarizes permitted noncommercial uses; the official text controls.
- No GitHub remote, repository URL, or account authorization was supplied. This package is prepared for manual upload; it has not been published to GitHub.


## License decision

The repository now includes the official PolyForm Noncommercial License 1.0.0 text. The short explanation in `README.md` is informational only and does not replace the license. The license permits any noncommercial purpose and expressly includes personal uses and use by specified noncommercial organizations, including educational institutions. Commercial use requires separate permission.
