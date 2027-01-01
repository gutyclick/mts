# MyTripSim mobile foundation

**Goal:** Start the traveler app for Android and iOS with Expo, using the existing platform.

**Architecture:** Keep Next.js at the repository root. Isolate mobile dependencies in apps/mobile and use Expo Router routes in src/app for navigation. Share existing catalog policies on the server, authenticate mobile requests with verified Supabase bearer tokens, and use RLS for private eSIM records. Reuse the existing installation link generator.

**Scope accepted from conversation:** destinations, sign in, Mis TripSim, installation links. Native payments, registration callbacks, notifications and store publication follow later.

- [x] Create an independently installable Expo TypeScript project and isolate root type/lint checks.
- [x] Add versioned read-only catalog and account endpoints, with tests for authentication and ownership.
- [x] Build branded destination search, plan list, login and private eSIM screens with loading/error/empty states.
- [x] Reuse installation URLs, store native sessions securely and document local configuration.
- [x] Check mobile types/bundles and root checks. Record physical-device and external configuration limitations.

Verification: mobile TypeScript and Android/iOS Hermes exports passed. Local HTTP: 212 destinations, 10 Japan plans, unknown destination 404, private endpoints 401 without a session. Nine API/storage/RLS tests and 18 existing core tests passed. Root TypeScript and ESLint passed. Physical device builds, real-account mobile login, store signing and installation remain unverified; see apps/mobile/README.md.

Constraints: never bundle server secrets; no live payments, eSIM issuance, deployment or production writes. Existing uncommitted changes belong to the user and must be preserved.

Design: MyTripSim blue/orange identity, calm pale-blue surfaces, generous touch targets, destination-first discovery, bottom navigation, and explicit installation confirmation.
