# Architecture overview

## Request flow

1. `doGet()` serves the `Index` HTML interface.
2. Browser-side JavaScript calls the server-side `api(action, payload)` function through Google Apps Script's HTML service.
3. `api()` routes supported actions to backend functions and wraps errors in a short response.
4. Backend functions read and write records in Google Sheets.
5. `getDatabase_()` reads `I3D_DATABASE_SPREADSHEET_ID` from `PropertiesService.getUserProperties()`. If the current user has no stored ID, it creates a spreadsheet, initializes the tables, and stores its ID.

## Spreadsheet tables

The backend defines these tables:

- `Settings`
- `Customers`
- `Orders`
- `OrderItems`
- `Filaments`
- `Suppliers`
- `StockMovements`
- `Expenses`

The column definitions are centralized in the `TABLES` object in `src/Code.gs`.

## Important implementation details

- Backend API actions are routed through a single `api()` entry point.
- A user-level Apps Script lock is used around API calls.
- Order IDs are generated from UUID-derived characters and checked against existing order IDs.
- The backend validates several numeric, date, status, and required text fields before writing.
- The frontend is a single HTML file containing markup, styles, and browser-side JavaScript.

## Identity and data isolation

The implementation relies on Apps Script user identity and `UserProperties`. The actual privacy boundary must be verified in the deployed web app. Execution mode affects which identity and properties are in effect. See the deployment and security notes in the root README and `SECURITY.md`.

## Current snapshot boundaries

No separate test suite, package manager, build pipeline, or automated deployment configuration was included in the supplied archive. The repository preserves the supplied application source and adds project documentation; it does not claim a complete CI/CD setup.
