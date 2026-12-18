# Current TiffinBlend updates

## Google sign-in on Vercel
- [x] Find a supported external-host flow using the Cloud Auth SDK's documented broker URL setting.
- [x] Keep email/password and existing preview sign-in unchanged; use the published broker only on the two production domains.
- [x] Verify browser initiation on both simulated Vercel origins, real broker redirects to Google for both domains, email/password regression checks, all 199 tests, and a clean build check.
- [ ] Verify Google consent and final session on the deployed Vercel app (requires deployment and the user's Google account).

## Business management tabs
- [x] Add strict admin financial aggregates, captured-payment accounting, full customer history and persisted expense records.
- [x] Add Customers & Order History and Revenue, Expenses & Net Profit tabs with a single shared master CSV button.
- [x] Include pending COD only in an explicitly expected balance; show confirmed collections and cash balance separately.
- [x] Verify exact customer histories and complete CSV downloads from both tabs using the actual admin account on mobile and desktop.
- [x] Verify expense persistence and balance changes, then remove the temporary test expense.
- [x] Block non-admin/anonymous business reads and non-admin expense insertion; expense reads expose no unauthorized rows.
- [x] Pass 182 regression tests, eight authenticated payment-evidence checks and the latest build check; fix the independent review's captured-payment finding.

## Weekly AI summary
- [x] Add admin-only weekly aggregates and saved generation with concurrency protection.
- [x] Add a manual weekly AI summary in Admin Overview using AI Gateway.
- [x] Verify real generation and saved reload on mobile/desktop, weekly accounting, non-admin/anonymous access restrictions, 191 regression tests and a clean independent review.

## Wide desktop layout
- [x] Widen the shared desktop container and add top navigation while retaining mobile bottom navigation.
- [x] Arrange kitchen cards in two/three desktop columns, hide filter scrollbars, and clean up the search control.
- [x] Verify 1280px desktop, 900px tablet, 390px mobile and 640px layouts, navigation, search, suggestion controls and filters in the browser; no page overflow.
