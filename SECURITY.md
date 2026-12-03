# Security Policy

## Reporting a vulnerability

Please do not publish exploitable details, private spreadsheet links, credentials, or personal data in a public issue. Contact the project maintainer privately through the contact method listed on the repository profile. A dedicated security contact has not yet been configured.

## Sensitive information

Never commit:

- OAuth client secrets, API keys, access tokens, or passwords.
- Google spreadsheet IDs or links belonging to real users.
- Customer names, phone numbers, addresses, orders, or business records.
- `.clasp.json`, `.clasprc.json`, exported user databases, or deployment-specific secrets.

## Multi-user data isolation

I3D currently stores a spreadsheet ID in Apps Script `UserProperties` and uses it to open the user's spreadsheet. This is an intended per-user storage design, not a security certification.

Before public use, test with at least two independent Google accounts and verify that each account receives a distinct spreadsheet and cannot read or modify the other's data through the web app. Confirm the web-app execution identity and access settings in the deployed environment. If this isolation cannot be demonstrated, do not use the deployment for private or sensitive data.

## Scope and limitations

This source snapshot has not undergone a formal security audit or penetration test. Do not treat it as suitable for regulated, highly sensitive, or mission-critical data without further review.
