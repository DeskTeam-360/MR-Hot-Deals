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
  merchantUsers: "merchantUsers",
  merchantApplications: "merchantApplications",
  ledger: "ledger",
  payouts: "payouts",
} as const;

export type Role = "admin" | "merchant_owner" | "merchant_staff" | "user";
export type CouponStatus = "draft" | "pendingReview" | "published" | "rejected" | "ended";
