# Native language and navigation update

The active bottom-navigation item uses only the icon/label color, with no filled background. Primary blue matches the website token #1677FF.

Language settings are accessible from the Account gear, including when signed out. Supported choices: system (default), Spanish and English. Unsupported device locales fall back to English. A versioned AsyncStorage preference survives app restarts and sign-out. Foregrounding the app rechecks the system locale. Settings writes are serialized and storage failures remain visible.

Application-owned text, input placeholders, accessibility controls and alerts use localized primitives. Explicit opt-outs preserve user names, email, support messages and installation credentials. Destination names and dates use the selected locale; currency remains USD. API requests carry locale and Accept-Language. Help/legal responses select existing Spanish/English content, and language-keyed response snapshots avoid showing stale-language documents. Support requests and signup metadata use the selected language.

Validation: language preference/default/fallback and interpolated-copy tests passed, as did existing wallet/plan tests (6 total). Root/mobile TypeScript and ESLint passed. Android and iOS Hermes exports succeeded (44 assets). Local HTTP returned Getting started / Primeros pasos and Privacy policy for their corresponding locale. Android verified initial system English, selection of Spanish, live navigation update, and Spanish home after force-stop/restart. No payments, installations or support messages submitted. Screenshot: docs/previews/mobile-language-settings.png.
After testing, restored System preference and verified English labels matching the emulator system language.
