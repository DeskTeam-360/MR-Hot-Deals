# To do

Current focus: the web portal. Mobile items below wait until the web is done.

## Mobile (later)
- [ ] Categories screen: one full-width image card per row (field `imageUrl`, set from the web)
- [ ] Notification page in the buyer app (list of received notifications)
- [ ] Show notifications while the app is open
- [ ] Push on iOS (APNs key in Firebase, Push capability in Xcode)
- [ ] Push for the merchant app

## Maybe later
- [ ] Category icons as uploaded SVG files (only if the design needs them)


## Mobile (buyer): client-approved design V1 (41 screens)
Done: bottom nav (Categories, Near Me, Map, My Deals, Profile), Home header, banner carousel, Explore Hot Deals cards, Browse Categories grid, basic Near Me list.
Next, in this order:
- Done: home area sheet, Notifications page (sample items in debug builds only; real list needs a per-user notification history), Filters and Sort sheets, category / filtered deals screen
- Category screen still lacks: Premium spots section (no premium data yet)
- Promo page (e.g. Monday-only deals), Business Profile (store info) page
- Deal details restyle (saved / redeemed states), Redeem confirmation + success
- Search: suggestions, typing, results, filtered results
- Near Me: home area, choose home area, nearby deals
- Map: all deals, Food & Drink filter, pin preview
- My Deals: saved / redeemed / expired tabs; Profile, edit details
- Needs backend first: Subscription (cancel / cancelled), Premium badge, Log out / Delete account confirmations, Refer a friend (future), Map with business (future)
- Assets wanted from design: Mr. Hot Deals logo (SVG/PNG), header background (mountains and palms), category photos, custom nav icons
- Done: Search flow (suggestions, typing, results with Sort and filter chips, no results). Recent searches are stored on the device. "Tagged" and "Business" labels are inferred from store tags and name.
- Done: Deal details restyle (hero, business row, conditions, bottom bar), Ready-to-redeem sheet, Deal Redeemed screen. Still missing: "How much did you save?" input (needs savings tracker backend), Premium/Verified badges, redeemed-state variants of deal details.
- Done: Near Me (location on/off banner, sort) and Map (category chips, pin preview card, locate button). Still missing: the "Find deals near you?" pre-permission dialog, Choose Home Area detail rows with "Coming soon" areas, Map with business (future).
- Done: My Deals (tabs, redeemed count) and Profile (+ Edit name). Missing backend: savings total ($ saved), phone number, subscription info/renewal, Location sharing + Deal alerts toggles, Log out confirm / Delete account screens, Premium badge.
- Done: Promo page (campaign deals, reached via "View all" on a campaign row) and Business profile restyle. Missing: "This week" promo label, share button, opening-hours/about line on the business page, Recurring/one-time labels on deal cards.
- Done: Log out confirmation dialog and logged-out profile screen. Still missing: Delete account (needs backend), Subscription screens.
- Done: Delete account (confirm + deleted screen; removes the sign-in only). Profile details: contact number (saved in users doc), Location sharing toggle (local, stops GPS use), Deal alerts toggle (saved as users.dealAlerts; push sender does not read it yet).
- Needs backend: wipe user data on account deletion (users doc, saved deals, wallet) via a Cloud Function; subscription expiration row; honour dealAlerts in push.
- Done: Notifications list now reads the `notifications` collection (broadcasts for all/the chosen area + ones sent to the user); read state kept on device. Needs deploy: firestore.rules + firestore.indexes.json (user approval). Not yet: per-user history for automatic reminders (only admin-sent pushes are logged).
- Done: header collapses to the search + Filters row on scroll (Categories, Near Me, category deals); same logo size on every tab.
