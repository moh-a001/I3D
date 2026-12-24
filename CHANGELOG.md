# I3D Offline v0.6.0

## Pricing
- Added exponential profit-margin decay based on the calculated production cost.
- Added configurable maximum margin, minimum margin, and decay scale.
- Kept legacy local databases compatible: missing settings receive defaults without replacing stored records.

## Orders
- Added permanent order deletion with cascading deletion of only the order's associated line items.
- Added a confirmation prompt and success/error feedback in the order list.

## Reports
- Sales, production costs, and gross profit now include delivered orders only.
- Recorded payments and receivables include all non-cancelled orders and are grouped by order date.
- Added delivered/pending order counts and payment metrics.
- Clarified the net-profit calculation and its relationship to expenses.

## Branding and Android
- Updated the startup and sidebar branding to I3D STUDIO.
- Bumped Android versionName to 0.6.0 and versionCode to 2 while keeping applicationId `com.i3d.manager`.
- Preserved local storage key `I3D_DB_v1` and the JSON backup/import format.
