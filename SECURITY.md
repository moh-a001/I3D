# Security Policy

## Reporting a vulnerability

Please do not publish exploitable details, private spreadsheet links, credentials, or personal data in a public issue. Contact the project maintainer privately through the contact method listed on the repository profile. A dedicated security contact has not yet been configured.

When reporting, include the affected edition, app version/commit, impact, and a minimal reproduction. Do not send real customer data unless the maintainer has provided a secure channel and explicitly requested it.

## Sensitive information

Never commit:

- OAuth client secrets, API keys, access tokens, signing keys, or passwords.
- Google spreadsheet IDs or links belonging to real users.
- Customer names, phone numbers, addresses, orders, or business records.
- Exported JSON backups, `.clasp.json`, `.clasprc.json`, local environment files, or deployment-specific secrets.
- Android keystores, signing passwords, or production credentials.

## Google Apps Script edition

The backend uses Apps Script `UserProperties` to store a spreadsheet ID and opens that spreadsheet for later requests. This is an intended per-user data model, not a security certification.

Before public use, test with at least two independent Google accounts and verify that each account receives a distinct spreadsheet and cannot read or modify the other's data through the web app. Confirm the actual web-app execution identity and access settings. If isolation cannot be demonstrated, do not use the deployment for private or sensitive data.

## Offline / Android edition

The offline edition stores business records on the local device/browser. Users should create and protect JSON backups. Clearing app storage or uninstalling the app may remove local data.

Do not treat local storage as encrypted secure storage unless that behavior has been separately implemented and verified. Protect exported backups as sensitive business data.

## Scope and limitations

The project has not undergone a formal security audit or penetration test. CI and automated tests do not prove that the application is secure or suitable for regulated, highly sensitive, or mission-critical data.
