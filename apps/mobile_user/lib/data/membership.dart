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

/// True when memberships are on and this buyer has none: claiming and buying are locked.
final membershipRequiredProvider = Provider<bool>((ref) {
  final cfg = ref.watch(membershipConfigProvider).value;
  if (cfg == null || !cfg.enabled) return false;
  return !ref.watch(membershipProvider).active;
});
