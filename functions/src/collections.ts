// Keep in sync with packages/shared_models/lib/src/collections.dart
export const Col = {
  categories: "categories",
  stores: "stores",
  locations: "locations",
  coupons: "coupons",
  campaigns: "campaigns",
  users: "users",
  orders: "orders",
  userCoupons: "userCoupons",
  redemptions: "redemptions",
  redeemTokens: "redeemTokens",
  merchantUsers: "merchantUsers",
  merchantApplications: "merchantApplications",
  ledger: "ledger",
  payouts: "payouts",
  areas: "areas",
  appConfig: "appConfig",
  notifications: "notifications",
  auditLogs: "auditLogs",
  statsDaily: "statsDaily", // top-level platform stats + stores/{id}/statsDaily
  reviews: "reviews", // subcollection of coupons
  feedback: "feedback", // private buyer reviews of a redeemed deal
  visits: "visits", // last day each account opened an app
  mail: "mail", // outbound email queue
} as const;
