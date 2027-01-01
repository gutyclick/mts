# Native eSIM cards and flags

White destination header with bundled circle-flags SVG rendered through react-native-svg. Primary plan panel #1677FF, ready-state accent and installation action #FF8A3D. Removed navy ticket body/perforation. Data allowance, duration, status, usage timestamp and action remain server-driven; installation still opens the existing detail/confirmation flow.

265 two-letter flag SVGs are bundled from the existing circle-flags 2.8.3 dependency. Generated country metadata covers 202 local catalog countries. Use `node scripts/sync-mobile-flags.mjs` after updating that library/catalog; MIT license is retained beside the generated assets. No runtime network request or additional native module. Region/unknown destinations render a globe. Account API now returns the existing destination_slug with owned orders; older responses still resolve exact bilingual country names.

Validation: root/mobile TypeScript, ESLint and four flag/wallet tests passed. Android screenshot verified Panama flag, plan numbers and ready state with EN translations; docs/previews/mobile-esim-brand-cards.png. No installation or payment action submitted.
