# Current TiffinBlend updates
## Admin customer directory
- [x] Add authorized-admin-only paged customer reads and exact summary counts.
- [ ] Add Customers alongside Kitchens and Orders, with contact details, addresses and language.
- [ ] Verify full CSV export, access restrictions and mobile/desktop display.

## Conditional support escalation and delayed cancellation
- [x] Replace the pinned WhatsApp footer with per-answer helpfulness feedback and contextual escalation.
- [x] Reopen cancellation for Placed orders waiting over 15 minutes in both tracking and the trusted status function.
- [x] Correct Step 1 acceptance labels and open AI Help from the tracking Support button.
- [x] Test feedback, escalation, delayed cancellation and both mobile/desktop tracking states: 167 tests passed; both viewports verified with synthetic orders and intercepted cancellation. Restored late-night scheduled-date rollover after independent review. No real cancellation or WhatsApp message was sent.

## Live rider tracking
- [x] Replace fixed arrival countdowns with honest preparation and traffic-aware stage text.
- [x] Require an atomic per-order rider claim, then share fresh authorized GPS every 10 seconds only during Out for Delivery; stop on stale fixes or GPS errors.
- [x] Add a customer OpenStreetMap card with area-guided kitchen/doorstep markers, a direct route line and a Realtime rider marker.
- [x] Test GPS cadence, cleanup and failure states, Realtime movement, map rendering and mobile/desktop layouts without changing real orders: 162 tests passed; both viewports verified with synthetic orders and GPS, plus real OpenStreetMap tiles. Physical-device GPS and a live customer/delivery Realtime session were not exercised.

## AI Help and Support
- [x] Add local smart FAQ matching with quick questions and accurate live-policy answers.
- [x] Add the support chat to Account and Order Tracking with order-aware cancellation and WhatsApp escalation.
- [x] Test matching, prefilled support details, cancellation actions and mobile/desktop chat usability: 150 tests passed; both viewports verified with synthetic customer/order responses. No real cancellation or WhatsApp message was sent.

## Kitchen approval alerts
- [x] Add admin-only live pending counts and deduplicated toast/browser registration alerts.
- [x] Move pending kitchens to the top of Admin Overview with one-tap approval decisions and notification permission control.
- [x] Activate partner fast-approval WhatsApp requests using the confirmed admin number +91 7204767554.
- [x] Verify alert rules, pending counts, approval controls and partner success display: 90 tests passed, plus mobile/desktop checks with synthetic sessions, network responses, Realtime events and browser notifications. No real application was registered or approved during checks.

## Exact GPS and demo login request
- [x] Preserve the returned layout and parent suburb in the GPS pill, and specific small-town names in the outside-Bengaluru note; verify hub mapping.
- [x] Verify location tests and mobile/desktop GPS flow using controlled map responses; 22 location/geocoding/demo-safety tests passed.
- [x] User confirmed keeping Email or Google for real accounts and the public 123456 demo isolated; unsafe phone-derived credentials were not enabled.

## Current info-dialog request
- [x] Add Streak and Sick-Day Care info dialogs and an active-care explanation banner, without changing eligibility.
- [x] Darken the home search placeholder and verify dialogs and filter controls on mobile and desktop.

- [ ] Replace darkened weekday gradients with the brighter requested accent palette.
- [ ] Keep kitchen title details white with dark text and restrained daily accents.
- [ ] Verify all four mobile navigation icons and full labels at narrow widths, including a populated cart.
- [x] Add first-visit geolocation matching for Marathahalli, Whitefield, Koramangala, Indiranagar, and HSR Layout.
- [x] Save the selected area and default to Marathahalli when permission is denied or the customer is outside Bengaluru.
- [x] Verify automatic, denied, outside-Bengaluru, and saved-area behavior in the preview.
- [x] Show the missing-address alert and Add Address shortcut above checkout submission, with the exact toast on submission.
- [x] Verify missing-address and selected-address checkout behavior with a test customer; no order or payment submitted.
- [ ] Show kitchen confirmation waiting and delayed states on customer tracking.
- [ ] Highlight unaccepted orders older than 15 minutes in kitchen and admin views.
- [ ] Test the 15-minute threshold and verify all three screens without automatic status changes.

## Current location and OTP request
- [ ] Normalize phone input to its last 10 digits and clarify the isolated beta OTP helper.
- [ ] Separate exact location labels from active kitchen service hubs and prefill editable address suggestions.
- [ ] Add custom layout/town search and verify mobile/desktop picker behavior.
- [ ] Connect Nominatim reverse/search lookups after approval of its shared one-lookup-per-second guard.
- [x] Confirmed Email or Google for real orders; the public beta OTP remains isolated.

## Current food discovery request
- [x] Add local-weekday sign-in smiley without changing authentication.
- [x] Add rolling prompts and persisted global Veg Mode across home and menus.
- [x] Add full-screen search, voice transcription, recent searches and nine photo categories.
- [x] Test craving/price matching, vegetarian filters and mobile/desktop search interactions; browser voice callbacks exercised with a test substitute, not a real microphone.

## Homestyle search upgrades
- [x] Normalize dish spelling and search all active kitchens with direct dish additions and explicit cart replacement.
- [x] Add Sick-Day Care filtering and checkout instructions without overwriting existing preferences.
- [x] Count delivered weekday streaks and persist Friday rewards through trusted order creation.
- [x] Add Gate Buddy WhatsApp cards and draft/confirmed scheduled slot links; waive only verified joining neighbor fees, leaving original orders unchanged.
- [x] Verify mobile/desktop search, simulated voice callbacks and cart replacement; verify signed-in checkout and tracking UI with synthetic responses.
- [x] Pass all 81 regression tests and 13 database eligibility assertions; clean build.
- Real microphone transcription, actual WhatsApp delivery and a live paid Gate Buddy order were not exercised; no customer order or payment was created for testing.

## Preferred language and localized meals
- [x] Add post-login picker and Account language setting with account-persisted preference and legacy browser preference support.
- [x] Localize personalized greetings and welcome/meal-time alerts for all five languages.
- [x] Verify preference behavior, translations, notification timing and mobile/desktop dialogs: 106 tests passed; browser checks used a synthetic customer, intercepted account updates and simulated system notifications. No real customer preference was changed.

## Automatic device meal notifications
- [x] Request permission from language selection and send localized welcome device alert.
- [x] Add notification-only worker and shared delivery helper; keep previews free of worker registration.
- [x] Persist meal-slot throttling across reloads and tabs, with permission and sign-out safety.
- [x] Test device delivery integration, permissions, all slot boundaries and persistent throttling: 130 tests passed; mobile/desktop synthetic-customer checks passed; native headless Chromium Notification API accepted all five languages. Published worker path tested with mocked registration; physical OS notification display and Android were not tested.
- Closed/suspended-app scheduling requires push delivery; this change uses open-app reminders only.
