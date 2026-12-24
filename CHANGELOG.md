# I3D v0.5.0 (2026-12-24)

## Pricing engine
- Replaced the fixed profit margin with a configurable exponential-decay margin curve.
- Added maximum margin, minimum margin, and decay-scale settings.
- Kept previously saved order prices and costs unchanged; new calculations use the new model.

## Orders
- Added permanent order deletion with confirmation in the interface.
- Deletion removes the selected order and its associated order-item rows from the current user's spreadsheet only.

## Reports and analytics
- Sales and production profit now include delivered orders only; cancelled and undelivered orders are not counted as completed sales.
- Added separate recorded-payment and receivable totals for non-cancelled orders.
- Added delivered/pending order counts and clarified the net-profit calculation.
- Improved reporting date validation.

## Brand and interface
- Replaced the loading-screen mark with a clear I3D STUDIO wordmark.
- Updated the sidebar brand lockup and application version.
- Added Arabic and English labels for the new pricing and reporting controls.

## Data compatibility
- No Google Sheets table columns were added or removed.
- Existing user databases and saved order records remain compatible.
