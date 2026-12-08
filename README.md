# Mr. Hot Deals

Coupon / deal marketplace. Users discover nearby deals, claim or buy them, and redeem in store by showing a QR that merchant staff scan.

## Repo layout
| Path | What |
|---|---|
| `apps/mobile_user` | Flutter app for customers (iOS + Android) |
| `apps/mobile_merchant` | Flutter app for store staff: sign in, pick location, scan QR, confirm |
| `apps/web` | Next.js admin (`/admin`) + merchant portal (`/merchant`) + partner form (`/apply`), Firebase App Hosting |
| `packages/shared_models` | Dart models shared by both Flutter apps |
| `functions` | Cloud Functions (TypeScript): redeem, Stripe, admin actions |
| `firestore.rules`, `storage.rules`, `firestore.indexes.json` | Security + indexes |

## Key decisions
- **Firebase** for everything (Auth, Firestore, Storage, Functions, App Hosting).
- **Roles** via custom claims: `admin`, `merchant_owner`, `merchant_staff` (+ `storeId` claim).
- **Merchants** don't self-register: they submit `/apply`, admin approves → `approveApplication` creates store + owner account.
- **Coupons** created by merchants go `draft → pendingReview → published/rejected` (admin approves via `reviewCoupon`).
- **Payments**: Stripe into the platform account (no Connect). Store balance is credited on redemption (net of `commissionRate`) into `ledger`; payouts are manual and recorded in `payouts`.
- **Maps**: OpenStreetMap via `flutter_map`. Switch to a commercial tile provider before launch (OSM tile usage policy).

## Redeem flow
1. User taps **Redeem Now → Confirm** → `createRedeemToken` → rotating QR (60s) + 6-digit fallback code.
2. Staff scans in merchant app → `verifyRedeem` checks: token valid, same store, staff allowed at location, coupon published, dates, quota, allowed weekdays (store timezone), cooldown.
3. Staff reviews conditions → `confirmRedeem` (transaction): writes `redemptions`, updates wallet (`redeemed`, or `nextAvailableAt` for cooldown deals), `usedCount++`, ledger credit for paid deals.

## Getting started
```bash
# Firebase project
firebase use --add                       # set project id in .firebaserc
cd functions && npm i && npm run build
firebase functions:secrets:set STRIPE_SECRET_KEY
firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
firebase emulators:start

# Flutter apps (run inside each app folder)
dart pub global activate flutterfire_cli
flutterfire configure                    # generates firebase_options.dart
flutter run

# Web
cd apps/web && cp .env.example .env.local && npm run dev
```
The user app runs on mock data (`lib/data/mock_data.dart`) until Firebase is configured.

## TODO (next)
- Wire user app repository to Firestore + geo queries (`geoflutterfire_plus`).
- Auth screens (email, Google, Apple) in the user app.
- Stripe PaymentSheet in the user app (`createPaymentIntent`); `flutter_stripe` needs Android `FlutterFragmentActivity` + minSdk 21.
- Admin/merchant CRUD pages and auth guards in `apps/web`.
- First admin: set `{role: "admin"}` claim via a one-off script.

## Testing
```bash
cd tests && npm i && npm test      # end-to-end on emulators (demo project, never production)
```
To click through the web against emulators: start `firebase emulators:start --project demo-mrhotdeals`,
run `node tests/seed.mjs`, then start the web with `NEXT_PUBLIC_USE_EMULATORS=1` and
`NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-mrhotdeals`.

## Needs setup before it works in production
- **Email**: install the "Trigger Email from Firestore" extension (collection `mail`) with an SMTP provider.
- **Stripe**: replace the placeholder secrets (payments and refunds fail until then).
- **Push**: the mobile app must subscribe to topics `all` / `area_<id>` and save `fcmTokens`.
- **Audit log actor**: verify after deploy that entries show the real user.
