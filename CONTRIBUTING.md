# Contributing to I3D

Thank you for considering a contribution.

## Before opening an issue

- Search existing issues to avoid duplicates.
- Identify the affected edition: Google Apps Script, Offline/Android, or repository tooling.
- Describe the problem and expected behavior.
- Include the app version, browser/device, operating system, and steps to reproduce.
- Use synthetic/example data only. Never attach real customer records, phone numbers, spreadsheet links, backups, or account information.

## Development setup

For the offline edition:

```bash
cd I3D-offline
npm ci
npm test
npm run build
```

Android builds additionally require JDK 21 and Android SDK. See [Getting started](docs/GETTING_STARTED.md).

The Apps Script edition is maintained in `src/`. It must be validated in a separate test deployment before being used with real data.

## Pull requests

1. Keep changes focused and explain the problem they solve.
2. Identify which edition(s) are affected.
3. Run the relevant CI checks locally before submitting.
4. Test Arabic (RTL) and English (LTR) when changing UI behavior.
5. Check desktop and narrow/mobile layouts.
6. Describe any changes to spreadsheet tables, columns, local storage, backup formats, or data migrations.
7. Do not introduce new Google OAuth scopes without documenting why they are necessary.
8. Do not commit secrets, credentials, deployment IDs, APKs, exported backups, or private user data.
9. Update documentation and `CHANGELOG.md` when behavior or setup changes.

## Commit messages

Use short, imperative messages, for example:

- `Fix order validation`
- `Add offline backup test`
- `Document Android release process`

## Code of conduct

Be respectful, constructive, and welcoming. Critique code and ideas, not people. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
