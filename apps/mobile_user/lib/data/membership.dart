import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'providers.dart';

/// Plans and the on/off switch, set by an admin in appConfig/subscription.
class MembershipConfig {
  const MembershipConfig({this.enabled = false, this.monthlyCents = 0, this.yearlyCents = 0});
  final bool enabled;
  final int monthlyCents;
  final int yearlyCents;

  bool get ready => monthlyCents > 0 && yearlyCents > 0;

  /// How much cheaper the yearly plan is than twelve months, in percent.
  int get yearlySavingPercent => monthlyCents == 0 ? 0 : (100 - yearlyCents * 100 / (monthlyCents * 12)).round().clamp(0, 99);
}

final membershipConfigProvider = StreamProvider<MembershipConfig>((_) => FirebaseFirestore.instance
    .collection('appConfig')
    .doc('subscription')
    .snapshots()
    .map((d) {
  final m = d.data() ?? const {};
  return MembershipConfig(
    enabled: m['enabled'] == true,
    monthlyCents: (m['monthlyCents'] as num?)?.toInt() ?? 0,
    yearlyCents: (m['yearlyCents'] as num?)?.toInt() ?? 0,
  );
}));

/// The buyer's membership, mirrored from Stripe onto users/{uid}.subscription by the server.
class Membership {
  const Membership({this.status, this.plan, this.cancelAtPeriodEnd = false, this.periodEnd});
  final String? status;
  final String? plan;
  final bool cancelAtPeriodEnd;
  final DateTime? periodEnd;

  /// Paying and still inside the paid period.
  bool get active => (status == 'active' || status == 'trialing') && (periodEnd == null || periodEnd!.isAfter(DateTime.now()));
  bool get exists => status != null;

  factory Membership.fromUser(Map<String, dynamic>? user) {
    final s = user?['subscription'];
    if (s is! Map) return const Membership();
    final end = s['currentPeriodEnd'];
    return Membership(
      status: s['status'] as String?,
      plan: s['plan'] as String?,
      cancelAtPeriodEnd: s['cancelAtPeriodEnd'] == true,
      periodEnd: end is Timestamp ? end.toDate() : null,
    );
  }
}

final membershipProvider = Provider<Membership>((ref) => Membership.fromUser(ref.watch(userDocProvider).value));

/// The buyer's memberships with individual stores, by store id.
final storeSubsProvider = Provider<Map<String, Membership>>((ref) {
  final subs = ref.watch(userDocProvider).value?['storeSubs'];
  if (subs is! Map) return const {};
  return {
    for (final e in subs.entries)
      if (e.value is Map) e.key as String: Membership.fromUser({'subscription': e.value}),
  };
});

/// The plan id of the buyer's live membership with a store, if any.
String? activePlanOf(Map<String, dynamic>? user, String storeId) {
  final s = (user?['storeSubs'] as Map?)?[storeId];
  if (s is! Map || !Membership.fromUser({'subscription': s}).active) return null;
  return s['planId'] as String?;
}

/// True when memberships are on and this buyer has none: claiming and buying are locked.
final membershipRequiredProvider = Provider<bool>((ref) {
  final cfg = ref.watch(membershipConfigProvider).value;
  if (cfg == null || !cfg.enabled) return false;
  return !ref.watch(membershipProvider).active;
});

/// Store memberships that still exist (paying, or waiting for a payment), raw by store id.
Map<String, Map<String, dynamic>> liveStoreSubs(Map<String, dynamic>? user) {
  final subs = user?['storeSubs'];
  if (subs is! Map) return const {};
  return {
    for (final e in subs.entries)
      if (e.value is Map && const ['active', 'trialing', 'past_due'].contains(e.value['status']))
        e.key as String: Map<String, dynamic>.from(e.value as Map),
  };
}

String membershipState(Map<String, dynamic> sub) {
  if (sub['status'] == 'past_due') return 'Payment failed';
  return sub['cancelAtPeriodEnd'] == true ? 'Cancelled, ends soon' : 'Active';
}
