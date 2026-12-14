/// Firestore collection names. Keep in sync with functions/src/collections.ts.
abstract final class Col {
  static const categories = 'categories';
  static const stores = 'stores';
  static const locations = 'locations'; // subcollection of stores
  static const coupons = 'coupons';
  static const campaigns = 'campaigns';
  static const users = 'users';
  static const orders = 'orders';
  static const userCoupons = 'userCoupons';
  static const redemptions = 'redemptions';
  static const merchantUsers = 'merchantUsers';
  static const merchantApplications = 'merchantApplications';
  static const ledger = 'ledger';
  static const payouts = 'payouts';
  static const feedback = 'feedback'; // private buyer reviews
}
