// Keep in sync with packages/shared_models/lib/src/collections.dart and functions/src/collections.ts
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
  merchantUsers: "merchantUsers",
  merchantApplications: "merchantApplications",
  ledger: "ledger",
  payouts: "payouts",
  feedback: "feedback",
  visits: "visits",
  areas: "areas",
  appConfig: "appConfig",
  notifications: "notifications",
  auditLogs: "auditLogs",
  statsDaily: "statsDaily",
  reviews: "reviews",
} as const;

export type Role = "admin" | "merchant_owner" | "merchant_staff" | "user";
export type CouponStatus = "draft" | "pendingReview" | "published" | "rejected" | "ended" | "paused" | "retiring";
