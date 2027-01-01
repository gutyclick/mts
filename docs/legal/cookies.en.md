# Cookies and local storage

## 1. What they do

Cookies are small browser records. MyTripSim also uses local storage to preserve certain functions between visits. Different storage purposes can have different consent requirements.

Contact hello@mytripsim.com. Our privacy policy explains associated personal-data processing.

## 2. Storage inventory

| Item                                          | Purpose                                                                  | Duration                                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Supabase authentication cookies sb-*          | Maintain and refresh account sessions and access mechanisms              | Depends on the session and authentication renewal; may renew when you use the account          |
| mts_checkout_browser                          | Securely link the browser to a payment attempt and its status            | One day in the current configuration                                                           |
| mts_support_guest                             | Recover and protect a visitor's chat in that browser                     | Seven days, renewed when using the function                                                    |
| mytripsim.cart.v1 in local storage            | Keep cart plan identifiers and quantities                                | Until updated or removed; no general automatic expiry                                          |
| mytripsim.completed-carts.v1 in local storage | Avoid restoring completed carts                                          | Up to twenty completed-order references, replaced by new ones or cleared in the browser        |
| mytripsim.pending-payment.v1 in local storage | Recover a pending-payment notice and access                              | Removed when the attempt is resolved or cleared; storage is not the banking session's validity |
| Local FAQ ratings                             | Remember the rating made in that browser                                 | Until updated or cleared; saved only after using the rating function                           |
| Stripe and payment-method identifiers         | Payment authentication, fraud prevention and requested payment functions | Varies by identifier and method; consult Stripe's cookie policy                                |
| `mytripsim.currency.v1` in local storage      | Remember your chosen display and payment currency                        | Until changed or cleared with site data; stores a currency choice, not a person identifier     |

Third-party names and durations can vary. The inventory is updated with integrations. Our chat does not store whole conversations or eSIM installation credentials in its own browser local storage.

## 3. Necessary functions and optional processing

Account sessions, a requested cart, payment security and recovering a chat you open serve specific functional purposes. Their legal classification depends on actual use and applicable rules.

Our first-party statistics are optional and remain off until you accept. “Necessary only” and “Accept statistics” are equally accessible; change your choice through “Privacy preferences” in the footer. Refusal does not prevent purchases or support. Email marketing permission is separate.

The necessary `mts_stats_consent` cookie remembers a signed yes/no preference (version v1) for 180 days without an individual identifier. Only acceptance creates `mts_stats_session`, an HttpOnly random cookie with an absolute 30-minute lifetime. The server stores its HMAC to count sessions viewing destinations, adding to cart, starting payment and completing a live purchase. No third-party analytics or pixels are used. Events do not include full URLs, email, QR codes or installation credentials.

We honor Do Not Track and Global Privacy Control by disabling collection. Withdrawal stops new events and clears the optional cookie when server cleanup is confirmed; on failure, the identifier is retained only to retry deletion until its original 30-minute expiry; when the database is available, it also removes the current session’s events and order association. Pseudonymous session and event data are retained for 30 days and purged daily (up to 24 additional hours). Separate abuse-limiting hashes expire after one hour and markers preventing withdrawn-session revival after 30 minutes; both are purged daily. Removing a current session does not automatically identify earlier sessions. See the privacy policy for further details.

## 4. Controls

You can inspect and clear cookies and site data through your browser. Blocking necessary storage may sign you out, empty your cart, prevent recovery of guest chat or make tracking payment in that browser harder.

Clearing the browser does not cancel an order, necessarily erase records in MyTripSim's systems or reverse a Stripe payment. To exercise rights concerning server-held data, contact hello@mytripsim.com.

Payment methods and digital wallets may provide their own controls. Consult their information when interacting directly with those services.

## 5. Changes

The policy carries an update date. A new optional purpose will be accompanied by the appropriate information and choice before activation.

## Optional advertising measurement with Google Ads

We use Google Ads AW-653792266 in advanced consent mode on public pages. The tag loads with advertising storage, advertising data, personalization and analytics storage denied by default. Before acceptance or following refusal, it may send cookieless signals to Google for advertising measurement and modeling. Advertising storage and data are enabled only when you explicitly select advertising cookies in Privacy preferences. Internal statistics or email marketing permission does not grant this permission. We do not enable personalized ads or enhanced conversions. You can withdraw permission through the footer without affecting your purchase.

Google receives technical information associated with these requests, such as IP address and browser information. Denied consent does not enable advertising cookies; Ads data redaction applies. Do Not Track and Global Privacy Control prevent advertising consent from being granted. The tag is not configured on account, administration, private support, checkout or installation pages. We do not send it emails, QR codes, installation codes, card details or balances. More information: https://policies.google.com/technologies/partner-sites.

We store only your advertising choice, with no personal identifier, in mts_google_ads_consent_v1 local storage for up to 180 days. Withdrawal signals denied consent to Google; the tag may continue sending cookieless signals. Internal statistics permission is managed separately.

## Optional advertising measurement with Meta

We use Meta Pixel 1787726812346482 to measure public page visits, plan views, cart additions, checkout entry and confirmed purchases. These events are shared with Facebook and Instagram only after you explicitly select the Meta option in Privacy preferences. Accepting our internal statistics or Google Ads does not grant Meta permission. Refusal does not prevent purchases.

Before permission, we do not load Meta code or a JavaScript-free tracking image. Once permitted, Meta may receive your IP address, technical browser information, the public page visited, public plan identifiers, amount, currency and a pseudonymous event identifier for purchase deduplication. Cookies such as _fbp and _fbc may be used for advertising attribution. We do not send emails, phone numbers, card details, QR codes, installation codes, support messages or the internal order identifier, and we do not enable advanced matching. Checkout conversions are sent from an isolated measurement page with a fixed URL and no referrer disclosing the private order URL.

We store the choice in mts_meta_ads_consent_v1 for up to 180 days. You can withdraw it through the footer. We respect Do Not Track and Global Privacy Control. Withdrawal stops new events, signals revoked consent to Meta and attempts to remove first-party advertising cookies accessible from our site. It does not automatically erase data previously received by Meta; Meta's controls and retention are described at https://www.facebook.com/privacy/policy/. To avoid repeating purchases in the same browser, mts_meta_purchases_v1 holds a bounded list of pseudonymous event identifiers, without amounts or contact details; clearing site data removes it.

With the same optional permission, we use Meta Conversions API to send plan views, cart additions, checkout entry and confirmed payments from our server. Event identifiers match the pixel to prevent duplicates. The HttpOnly technical cookie mts_meta_capi_v1 links permission to the server until the choice expires (up to 180 days). The private queue uses a 24-hour retry window and periodically removes delivered, expired or withdrawn technical data; event identifiers without customer data remain for up to 7 days plus the cleanup interval. Withdrawal cancels pending deliveries; a transmission already in progress may finish. We do not send email, phone numbers or names through this API.
