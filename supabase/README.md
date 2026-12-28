# AK MALA Supabase setup

This app stores orders, consented analytics, shared catalog content, and uploaded
media in Supabase. The browser never receives the server-only secret key.

## Configure the project

1. Create a Supabase project and run `schema.sql` in its SQL Editor. Then run
   `migrations/20261115_shared_store_content.sql` to create the shared catalog
   table and public media bucket, `migrations/20261122_reviews.sql` to enable
   verified customer reviews, and `migrations/20261122_customer_accounts.sql`
   to enable saved addresses and account-linked orders. For an existing project,
   also run `migrations/20261111_delivery_otp.sql` before using delivery confirmation.
2. In Authentication, enable email OTP/magic-link and phone sign-in. Configure
   an SMS provider under Authentication > SMS Provider, and add the deployed
   website URL to the allowed redirect URLs. Add the owner's verified email
   under Authentication > Users; owner sign-in does not allow public account creation.
3. Create a local `.env` file (it is ignored by Git) with:

   ```env
   SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   SUPABASE_SECRET_KEY=YOUR_SERVER_ONLY_SECRET_KEY
   ADMIN_EMAILS=owner@example.com
   DELIVERY_OTP_SECRET=YOUR_LONG_RANDOM_SERVER_ONLY_SECRET
   ```

   The Vite build uses `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` for browser
   OTP by default. `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` can override
   those public values. Legacy `SUPABASE_ANON_KEY` is also accepted. Never put
   `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in a `VITE_*` variable.

4. Configure the same variables as server-side secrets in production. Never
   put `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in a `VITE_*`
   variable or browser code. Legacy `SUPABASE_SERVICE_ROLE_KEY` is also supported.
5. Configure Razorpay separately using the server-side variables in
   `.env.example`.
6. Configure Twilio `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and
   `TWILIO_FROM_NUMBER` in the local `.env` and production server secrets.
   The store sends a 6-digit OTP when an owner marks an order out for delivery.
   The OTP is stored as a keyed hash, expires after 10 minutes, and allows at
   most five verification attempts. The owner enters the code provided by the
   customer/courier to confirm delivery. Never expose Twilio credentials in
   browser code or share them in chat.
   These delivery-notification credentials are separate from the SMS provider
   configured for customer phone sign-in.

Email and phone sign-in create Supabase customer identities. Customers can add
and verify the second contact method from their account to keep both sign-in
methods connected to the same account. Existing separate accounts are not
automatically merged; a contact already registered on another account must be
resolved by the store owner before it can be linked.

## Run checkout locally

1. Copy `.env.example` to `.env` in the project root.
2. Fill in `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SECRET_KEY` from
   the Supabase project. The payment and COD checkout APIs need these server-side
   values to save orders. The legacy `service_role` key can be used as
   `SUPABASE_SERVICE_ROLE_KEY` if needed.
3. In the Razorpay Dashboard, enable Test Mode and copy its API Key ID and Key
   Secret into `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Never put the Key
   Secret in a `VITE_*` variable or share it in chat.
4. Run `npm run dev`, then open `http://localhost:3000` in the browser. Do not
   open `index.html` directly; `file://` cannot load the app modules or its
   payment API.
5. Complete checkout using Razorpay's test-mode flow. Switch to live credentials
   only after the merchant account is activated for live payments.

Restart `npm run dev` after changing `.env`. The checkout reports a configuration
error until both Supabase and Razorpay are configured.

`ADMIN_EMAILS` is a comma-separated allowlist of verified owner email
addresses. Owner access requires a Supabase session for one of those emails
that reached AAL2 through an authenticator-app (TOTP) factor. Enable TOTP
multi-factor authentication in the Supabase Auth settings before the first
owner sign-in. A shared admin code is no longer accepted anywhere.

`DELIVERY_OTP_SECRET` is the HMAC key for delivery OTPs (at least 16 characters).
If it is not set, the server uses `SUPABASE_SECRET_KEY` or the service-role key.
If none of these is set, delivery verification fails closed.

Analytics collection is off until a visitor accepts the consent notice. It
records page/product views and wishlist actions against a random browser ID,
not a name, email, phone number, or social account. Contact and delivery details
are stored only when a customer submits checkout. Social-media identifiers are
not collected. Publish an accurate privacy notice and retention policy before
launching the site publicly.

The production host must run `server.ts` (not a static-only Vite deployment)
for payment, order, analytics, owner-dashboard, shared catalog, and signed media
upload APIs. Catalog changes are stored in Supabase so all visitors see them;
uploaded images and videos are stored in the `ak-mala-media` public bucket.
Files are limited to 50 MB. In production, set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
`SUPABASE_SECRET_KEY`, `ADMIN_EMAILS`, and (recommended) `DELIVERY_OTP_SECRET`
for Production, then redeploy. Remove `ADMIN_ACCESS_CODE` and `VITE_ADMIN_CODE`
from every environment after the owner has enrolled an authenticator app.
