# Travel wallet implementation plan

**Goal:** Implement the approved travel-wallet direction across native eSIM management, home and navigation.
**Architecture:** Keep authenticated endpoints, installation actions and commerce unchanged. Add a pure wallet presentation model and reusable native cards. Use existing fonts, images and icons; no dependencies.
**Tech Stack:** Expo 58, React Native, Expo Router, TypeScript.

- [x] Group current eSIMs before archived eSIMs; isolate purchases behind a tab. Test sorting and consumption boundaries.
- [x] Build travel-pass cards with status, allowance, recorded usage and detail access. Preserve private QR/manual installation flow.
- [x] Refresh home hero, destination cards and compact native chrome with the approved blue/orange brand.
- [x] Run mobile types/lint and wallet tests; inspect Android screenshots without exposing installation credentials.

Design: navy #102B50, blue #126DE8, orange #FF8A3D, ice #F4F8FC and white. Jakarta for display, Inter for content. Signature: an eSIM travel pass with a perforated divider, prominent destination and contextual action. Existing account ownership boundaries remain intact. Unknown usage stays unknown, and a test purchase is visibly marked.

Validation: wallet sorting/usage/expired-validity tests pass; mobile types and lint pass. Android/iOS Hermes exports completed (44 assets). Android runtime verified updated home, navigation, live-account wallet cards and destination directory. First API requests timed out while local compilation was busy; retry succeeded, 212 destinations and account eSIM data loaded. No payment, installation or account mutation performed. Expired validity dates are archived in presentation even when provider status is stale. Unknown usage is explicitly unavailable. Manual installation data is collapsed by default.
Final Android check: history tab renders the expired Panama eSIM separately with last recorded balance; capture docs/previews/mobile-wallet-redesign.png. Final mobile typecheck/lint exited successfully.
