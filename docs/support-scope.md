# MyTripSIM support scope

The assistant is restricted to customer help about MyTripSIM plans, coverage, purchases, orders, accounts, connection, compatibility, installation and documented service policies. It is not a general travel or knowledge assistant. Tourism itineraries, visas, weather, competitors, recipes, code and other unrelated tasks are refused, including mixed requests or requests disguised by adding the brand name.

A semantic gate runs before loading an authorized order, looking up the catalog or taking a deterministic recommendation shortcut. It understands short replies using the selected support topic and recent conversation. Only a strict boolean approval permits the support pipeline to continue. Errors, timeouts, disabled configuration and malformed decisions fail closed to a fixed localized MyTripSIM-only message without plan cards, citations or automatic escalation.

Generated text has a second independent scope check that rejects unrelated content even when mixed into a valid support answer. External URLs and HTML are rejected locally. No model text is streamed before validation. The generation prompt also explicitly forbids unrelated questions and unsupported claims. No external browsing or model tools are enabled. Catalog recommendations continue to use verified server data.

Verification: strict gate/schema/transport tests, rejected output tests and live-model examples for unrelated requests, disguised requests, prompt injection, legitimate installation/connection questions and short plan-selection replies. Model-based checks reduce scope violations but are not a mathematical guarantee for every possible adversarial message. Keep failures closed and extend the regression examples when a new bypass is found.

Validation on 2026-11-13: 16 selected support tests passed, including ownership, conversation lifecycle and catalog behavior. TypeScript and ESLint passed. The final live-model scope evaluation passed 23 checks (external topics, mixed requests, prompt overrides, legitimate support, short replies and an unrelated generated answer). Three generated MyTripSIM answers also passed the output filter.

Returning to a valid support question after unrelated questions is explicitly allowed. Output checking ignores old history. If generated installation or connection help fails validation, the server can return the exact localized MyTripSIM FAQ article instead; rejected generated text is never shown.

Published deployment: dpl_CtxFTPGL6p7qPhtQRbxq95rZPD6P. Production chat verification passed: recipe refused, instruction override/programming request refused, and subsequent iPhone eSIM installation question answered successfully in the same conversation. No human ticket was submitted.
