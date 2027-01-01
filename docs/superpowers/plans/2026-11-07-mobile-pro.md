# MyTripSim mobile pro

**Goal:** Native traveler experience matching the website, including purchase and delivery inside the app.

**Architecture:** Keep web commerce intact. Native PaymentSheet uses verified Supabase identity, existing server catalog/order creation, an explicit PaymentIntent binding and idempotent payment recording. Reuse the existing paid-order fulfillment trigger. Default to disabled/test; production activation is separate from source implementation. No real purchase or provider emission during validation.

**Design:** Website palette (#1677FF, #126DE8, #FF8A3D, #0F172A, #F4F8FC), Plus Jakarta Sans headings and Inter body, tactile 12px blue buttons, supplied logo and SIM artwork. Home: popular destinations, search and travel guidance. Dedicated destination directory and native icons. Routes: home, destinations, destination, cart, checkout, order, trips, account, help, legal.

- [x] Native UI, shared tokens/assets/fonts and home/directory navigation.
- [x] Persistent cart with server-side quote and availability checks.
- [x] PaymentIntent validation, binding migration, webhook/reconciliation and ownership tests.
- [x] Native PaymentSheet, order recovery, purchase status and existing eSIM delivery implementation.
- [x] Native registration, recovery, profile, QR, help/support and legal reading implementation.
- [x] Type/lint, core/database tests, Android/iOS bundles and Android native build.

Verification: 37 payment/auth/support/fulfillment tests passed; root and mobile TypeScript/ESLint passed; Android and iOS Hermes exports passed; x86_64 Android APK assembled successfully (527 tasks) and installed on emulator-5554. Local HTTP reads returned 212 destinations, 20 device brands and seven help categories; a two-unit Japan cart matched server pricing, and anonymous checkout returned 401. The test migration proves duplicate events enqueue each unit once and test orders remain test_skipped.

Visual verification: native home rendered with supplied logo/artwork and four icon tabs. Opened Japan and added a plan to the native cart; the cart rendered its server price and quantity controls. Captures: docs/previews/mobile-pro-home.png and mobile-pro-cart.png. The previous Metro on 8081 timed out; an isolated Metro on 8082 successfully served the development app. No payment button or support message was submitted. A test plan may remain in the local cart; it creates no order until checkout is explicitly submitted.

Authorized activation completed: applied only 20261108000100_mobile_native_payments.sql and registered that migration in history. Published only confirmation/recovery email template content (two properties), preserving unrelated remote auth settings. Enabled local native test checkout after verifying 1730 sandbox price bindings. No live charge, provider issuance, email or deployment performed. Full SDK/3DS sandbox purchase acceptance remains pending.

First native payment release uses USD and authenticated customers. Additional payment rails (Yappy), promotional redemption, multi-currency and native wallets must preserve their existing server rules; do not present unsupported options as functioning. Pending external steps must be documented explicitly.

Plan presentation update: native cards now group by data allowance, expand to select only available durations and preserve exact SKU/connection variant. Coverage and network lists are separate disclosures. Europe supplied europa.png propagates to canonical Europe slugs and overrides stale regional database artwork for web/mobile. Android emulator verified the cover and expanded card. New grouping/artwork tests and root/mobile types plus mobile lint passed. Account password validation aligned with the existing ten-character backend minimum.
