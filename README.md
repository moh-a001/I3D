# I3D — 3D Printing Business Manager

I3D is a lightweight business-management web app for small 3D-printing workflows. It is built for Google Apps Script and Google Sheets, with an Arabic-first interface and English language support.

> **Source snapshot:** v0.5.0. The supplied archive was named `I3D-v0.4.0`, and the backend version constant and included changelog/test report identify this snapshot as `0.4.0`. The original folder name (`i3d-v031-source`) was inconsistent and has been normalized in this repository.

## Features present in this source snapshot

- Print quotation calculator with configurable costs and an exponential, cost-sensitive profit-margin curve.
- Order deletion with associated line-item cleanup.
- Reports that recognize sales and production profit only for delivered orders, while showing recorded payments and outstanding receivables separately.
- Customer records and customer-linked orders.
- Order items, payment tracking, and generated non-sequential order IDs.
- Filament catalog and stock movements.
- Supplier records.
- Expense records.
- Summary/report data returned to the interface.
- Arabic and English interface strings, plus light/dark themes.
- Responsive desktop and mobile navigation.
- Google Sheets storage, with a separate spreadsheet pointer stored in the current user's Apps Script User Properties.

Feature availability and behavior should be confirmed against a live deployment before relying on this software for business records.

## Pricing model

The suggested selling price uses an exponential decay curve for the target gross margin:

`margin(cost) = minimumMargin + (maximumMargin - minimumMargin) * exp(-cost / decayScale)`

`price = cost / (1 - margin(cost))`

The maximum margin, minimum margin, and decay scale are configurable in calculator settings. The decay scale is expressed in the selected currency units. Existing saved orders retain their recorded prices and costs; changing calculator settings affects new quotations and orders only.

Reports count delivered orders as sales. Cancelled and undelivered orders are excluded from sales and production profit. Recorded payments and receivables are displayed separately for all non-cancelled orders. The application does not currently store individual payment timestamps, so payment totals are grouped by the order date in the selected reporting period.

## Technology

- Google Apps Script (server-side JavaScript, V8 runtime)
- Google Sheets (data storage)
- HTML, CSS, and browser JavaScript (single-page interface)

## Repository layout

```text
I3D/
├── README.md
├── CHANGELOG.md
├── CONTRIBUTING.md
├── SECURITY.md
├── .gitignore
├── src/
│   ├── Code.gs
│   ├── Index.html
│   └── appsscript.json
└── docs/
    ├── ARCHITECTURE.md
    └── TEST_REPORT_v0.4.0.md
```

## Deploying to Google Apps Script

This repository is a source-code snapshot; it is not a one-click hosted service.

1. Create a new Google Apps Script project.
2. Copy `src/Code.gs` into the script file named `Code`.
3. Add an HTML file named `Index` and copy `src/Index.html` into it.
4. In **Project Settings**, ensure the V8 runtime is enabled.
5. Save and deploy as a **Web app**.
6. Review the deployment identity and access settings carefully before making the app available to other users.
7. Test with two separate Google accounts before entering real customer or business data.

### Important deployment and privacy note

The backend uses `PropertiesService.getUserProperties()` to store a spreadsheet ID for the current Apps Script user, and opens that spreadsheet for subsequent requests. The source code is designed around per-user data separation, but this repository does **not** certify that a particular deployment configuration provides the intended isolation.

In particular, do not assume that selecting **Anyone** alone makes the application private or correctly multi-user. The effective identity depends on the web-app execution mode and Google's current deployment behavior. Validate the actual deployed behavior with two accounts, including first-run database creation, repeat login, read/write operations, and attempts to access another user's data. Do not deploy with real customer data until this test passes.

The app does not implement its own password or account system. Google account authentication and Apps Script permissions are part of the deployment environment.

## Testing status

The included test report records local JavaScript syntax checks and source-level layout checks. It explicitly states that live deployment, browser rendering, and real account/data operations were **not** verified. See [`docs/TEST_REPORT_v0.5.0.md`](docs/TEST_REPORT_v0.5.0.md).

## Contributing

Bug reports, documentation improvements, and pull requests are welcome. Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) and do not include private customer data or live spreadsheet IDs in issues.

## Security

Please read [`SECURITY.md`](SECURITY.md) before reporting a vulnerability. Never commit OAuth secrets, credentials, private spreadsheet IDs, user data, or deployment-specific configuration.

## License and permitted use

I3D is licensed under the **PolyForm Noncommercial License 1.0.0**. Read the complete terms in [`LICENSE`](LICENSE) or at the [official license page](https://polyformproject.org/licenses/noncommercial/1.0.0).

In practical terms, the license permits personal noncommercial use, including personal study, experimentation, hobby projects, and educational use by educational institutions. It also permits other noncommercial purposes and certain uses by the noncommercial organizations listed in the license. Commercial use is not permitted without separate written permission from the rights holder. This includes using I3D as part of a commercial business workflow, selling copies, or offering a commercial product or service based on it.

You may share and modify copies for permitted noncommercial purposes, provided you comply with the license and pass on the license terms. The official license text controls if this summary differs from it. This is a source-available, noncommercial-licensed project; it is **not an OSI-approved Open Source license** because it restricts commercial use.

For commercial licensing or other permissions beyond the PolyForm Noncommercial terms, contact the project rights holder through the contact method published on the repository profile. No commercial license is granted by this repository unless separately agreed in writing.
