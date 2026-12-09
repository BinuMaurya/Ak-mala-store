# AK MALA Premium Storefront Upgrade

## Approved product direction
- Brand: AK MALA
- Visual direction: premium luxury with devotional 3D presentation
- Fulfilment target: India and international destinations
- Requested payment methods: UPI, cards, net banking and COD
- Initial product photography: customer-supplied product photos from the project conversation

## Existing implementation verified on this branch
- React 19 + TypeScript + Vite frontend, with Tailwind CSS 4.
- Three.js / React Three Fiber / Drei are already installed.
- Express server is implemented in `server.ts`.
- Supabase is used for authentication and data persistence.
- Razorpay integration is present.
- Existing storefront includes a 3D Ganesha hero, product catalog, cart, checkout, OTP sign-in, admin panels and media upload tooling.
- Existing customer sign-in uses Supabase OTP; it is not yet the requested email + password + OTP combination.
- Current checkout/server validation requires a six-digit Indian PIN code.
- Admin server currently has an access-code unlock path; authenticator-app MFA, recovery codes and device/session management must be implemented before treating admin access as production-hardened.
- Product seed data currently contains mala products and illustrative pricing; the new Moti Toran products must not inherit guessed prices.

## Delivery plan

### Phase 1 — Product and storefront foundation
1. Add the supplied Moti Toran photographs to managed product media storage.
2. Create two product records:
   - Traditional Moti Toran — 12-piece offer with 2 diyas and cotton batti.
   - Traditional Moti Toran — 12-inch toran combo offer.
3. Store verified product price, compare-at price, stock, dimensions, included items, shipping weight and image gallery as product data; do not hard-code unconfirmed values.
4. Update homepage/product cards to feature the new catalog while retaining the existing devotional 3D experience.
5. Verify responsive layouts, image optimization, accessibility and reduced-motion behavior.

### Phase 2 — Customer authentication
1. Support email/password registration and sign-in.
2. Require email verification / OTP according to the agreed account flow.
3. Add password reset, logout, session refresh and session revocation.
4. Keep password handling in Supabase Auth; never store plaintext passwords or OTPs in application tables.
5. Add rate limits and user-facing recovery/error states.

### Phase 3 — Admin security
1. Replace the static access-code-as-session pattern with server-verified admin identity and role checks.
2. Require authenticator-app TOTP MFA for every admin session.
3. Generate one-time recovery codes and store only hashes.
4. Add device/session inventory, revoke-one-session and revoke-all-sessions actions.
5. Record security-sensitive actions in an append-only audit log.
6. Enforce authorization on every admin API route, not only in the UI.

### Phase 4 — International fulfilment and payments
1. Replace India-only postal-code validation with country-aware address validation.
2. Keep India-specific PIN validation for India and use country-specific postal formats elsewhere.
3. Add shipping zones, currencies, shipping rates, duties/tax disclosure and delivery restrictions.
4. Keep COD limited to supported Indian delivery zones unless a carrier/payment partner explicitly supports it internationally.
5. Verify Razorpay payment signatures server-side and confirm international payment availability with the merchant account before enabling those methods.

### Phase 5 — QA and release
1. Run TypeScript checks and production build.
2. Test registration, email verification, password reset, login/logout and session revocation.
3. Test admin MFA, recovery, role enforcement and unauthorized API access.
4. Test cart totals, payment callbacks, COD rules, shipping country validation and order persistence.
5. Run dependency/security checks and review CSP, cookies, CORS, CSRF protections, rate limits and secrets handling.
6. Deploy only after environment variables and provider capabilities are verified.

## Decisions still required before production catalog/checkout
- Selling price for each of the two Moti Toran products.
- Stock quantity and shipping weight/dimensions.
- International shipping countries and carrier/rate policy.
- Confirmation of international card processing on the connected payment merchant account.
- Whether COD should be India-only (recommended unless an international COD carrier is contracted).

## Safety rule
Do not commit secrets, do not expose service-role credentials in browser code, do not use placeholder product prices as live prices, and do not claim the system is impossible to hack.
