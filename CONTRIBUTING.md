# Contributing to I3D

Thank you for considering a contribution.

## Before opening an issue

- Search existing issues to avoid duplicates.
- Describe the problem and the expected behavior.
- Include the app version, browser, device type, and relevant steps to reproduce.
- Use synthetic/example data only. Never attach real customer records, phone numbers, spreadsheet links, or account information.

## Pull requests

1. Keep changes focused and explain the problem they solve.
2. Test both Arabic (RTL) and English (LTR) interfaces when changing UI behavior.
3. Check desktop and narrow/mobile layouts.
4. Validate server-side JavaScript syntax and client-side JavaScript syntax.
5. Describe any changes to spreadsheet tables, columns, or stored data.
6. Do not introduce new Google OAuth scopes without documenting why they are necessary.
7. Do not commit secrets, credentials, deployment IDs, or private user data.

## Development notes

The app consists of `src/Code.gs` and `src/Index.html`. It is deployed as a Google Apps Script web app. Changes to the backend must be tested in a separate test deployment before being used with real data.

## Code of conduct

Be respectful, constructive, and welcoming. Critique code and ideas, not people.
