import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/membership.dart';
import '../../data/payments.dart';
import '../../data/providers.dart';
import '../../widgets/brand_header.dart';

/// A store's membership plans on its page: join, or see and cancel your own.
class StorePlans extends ConsumerStatefulWidget {
  const StorePlans({super.key, required this.store});
  final Store store;

  @override
  ConsumerState<StorePlans> createState() => _StorePlansState();
}

class _StorePlansState extends ConsumerState<StorePlans> {
  bool _busy = false;

  void _say(String m) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(m)));
  static String _price(Map<String, dynamic> p) =>
      '\$${(((p['cents'] as num?) ?? 0) / 100).toStringAsFixed(2)} per ${p['interval'] == 'year' ? 'year' : 'month'}';

  Future<void> _run(Future<void> Function() job) async {
    setState(() => _busy = true);
    try {
      await job();
    } on PaymentFailed catch (e) {
      if (mounted) _say(e.message);
    } on FirebaseFunctionsException catch (e) {
      if (mounted) _say(e.message ?? 'Something went wrong. Please try again.');
    } catch (_) {
      if (mounted) _say('Something went wrong. Please try again.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _join(String planId) async {
    if (ref.read(authProvider).value == null) {
      context.push('/login');
      return;
    }
    await _run(() async {
      if (!Payments.available) {
        _say('Memberships can be started in the mobile app.');
        return;
      }
      if (await Payments.joinStore(widget.store.id, planId) && mounted) _say('Payment received. Your membership will be active in a moment.');
    });
  }

  Future<void> _setCancel(bool cancel) async {
    if (cancel) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Cancel membership?'),
          content: const Text('You keep your benefits until the end of the paid period and will not be charged again.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Keep it')),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Cancel membership')),
          ],
        ),
      );
      if (ok != true) return;
    }
    await _run(() async => FirebaseFunctions.instance
        .httpsCallable(cancel ? 'cancelStoreSubscription' : 'resumeStoreSubscription')
        .call({'storeId': widget.store.id}));
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.store;
    final mine = ref.watch(storeSubsProvider)[store.id];
    final member = mine?.active == true;
    final myPlanId = activePlanOf(ref.watch(userDocProvider).value, store.id);
    final open = store.plansAllowed && store.plans.isNotEmpty;
    // Members keep this block when the store is switched off, so they can still cancel.
    if (!open && !member) return const SizedBox.shrink();

    Widget card(List<Widget> children, {bool selected = false}) => Card(
          margin: const EdgeInsets.only(bottom: 10),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: BorderSide(color: selected ? AppColors.red : Colors.black12, width: selected ? 2 : 1)),
          child: Padding(padding: const EdgeInsets.all(14), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children)),
        );

    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const Padding(padding: EdgeInsets.only(top: 18, bottom: 10), child: Text('Membership', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800))),
      if (member && !store.plans.any((p) => p['id'] == myPlanId))
        card(selected: true, [
          const Text('Your membership', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          const SizedBox(height: 8),
          _manage(mine!),
        ]),
      for (final p in store.plans)
        if (open || p['id'] == myPlanId)
          card(selected: p['id'] == myPlanId, [
            Text('${p['name']}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
            Text(_price(p), style: const TextStyle(color: AppColors.muted)),
            if ('${p['perks'] ?? ''}'.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text('${p['perks']}')),
            if (p['id'] == myPlanId) ...[const SizedBox(height: 10), _manage(mine!)],
            if (!member) ...[
              const SizedBox(height: 10),
              FilledButton(onPressed: _busy ? null : () => _join('${p['id']}'), child: const Text('Join')),
            ],
          ]),
    ]);
  }

  Widget _manage(Membership m) {
    final end = m.periodEnd;
    final date = end == null ? '' : '${end.month}/${end.day}/${end.year}';
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Text(m.cancelAtPeriodEnd ? 'Cancelled. Benefits end $date.' : 'You are a member. Renews $date.',
          style: const TextStyle(color: Color(0xFF1F7A45), fontWeight: FontWeight.w700)),
      const SizedBox(height: 8),
      m.cancelAtPeriodEnd
          ? FilledButton(onPressed: _busy ? null : () => _setCancel(false), child: const Text('Keep my membership'))
          : OutlinedButton(onPressed: _busy ? null : () => _setCancel(true), child: const Text('Cancel membership', style: TextStyle(color: AppColors.red))),
    ]);
  }
}

/// Small "Member" mark next to a business the buyer subscribes to.
class MemberPill extends ConsumerWidget {
  const MemberPill(this.storeId, {super.key});
  final String storeId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final mine = ref.watch(storeSubsProvider)[storeId];
    if (mine == null || !mine.active) return const SizedBox.shrink();
    return const Padding(
      padding: EdgeInsets.only(top: 2, bottom: 2),
      child: Pill('\u2605 MEMBER', color: Color(0xFF1F7A45), background: Color(0xFFE6F4EC)),
    );
  }
}
