# I3D v0.5.0 — Test report

## Checks performed on the repository source

- `src/Code.gs` JavaScript syntax parsing: **PASS**.
- Browser JavaScript in `src/Index.html` syntax parsing: **PASS**.
- Pricing curve monotonicity and price-above-cost checks: **PASS** for representative cost inputs.
- Static feature checks: delete-order API and UI hook, six report KPI bindings, delivered-order filtering, and I3D STUDIO loading wordmark: **PASS**.
- Google Sheets table schema: unchanged; no migration is required for existing user databases.

## Not verified in this source-only update

- Live Google Apps Script deployment and Google Sheets RPC behavior.
- Browser rendering and interaction on physical Android/iOS devices.
- End-to-end deletion against a real database and multi-account isolation after deployment.

Before using this version with live business records, deploy it to a test Apps Script project, use a backup of the spreadsheet, and verify deletion, quote calculations, and reports with at least two separate Google accounts. The application source update does not itself update an already-deployed Apps Script web app.
