import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme.dart';
import '../../data/membership.dart';
import '../../data/payments.dart';
import '../../data/providers.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/red_header.dart';

/// Become a member (two plans), or see and manage the current membership.
class MembershipScreen extends ConsumerStatefulWidget {
  const MembershipScreen({super.key});

  @override
  ConsumerState<MembershipScreen> createState() => _MembershipScreenState();
}

class _MembershipScreenState extends ConsumerState<MembershipScreen> {
  String _plan = 'yearly';
  bool _busy = false;

  void _say(String m) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(m)));
  static String _price(int cents) => '\$${(cents / 100).toStringAsFixed(2)}';
  static String _date(DateTime d) {
    const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return '${m[d.month - 1]} ${d.day}, ${d.year}';
  }

  Future<void> _run(Future<void> Function() job) async {
    setState(() => _busy = true);
    try {
      await job();
    } on PaymentFailed catch (e) {
      _say(e.message);
    } on FirebaseFunctionsException catch (e) {
      _say(e.message ?? 'Something went wrong. Please try again.');
    } catch (_) {
      _say('Something went wrong. Please try again.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _subscribe() => _run(() async {
        if (!Payments.available) {
          _say('Memberships can be started in the mobile app.');
          return;
        }
        if (await Payments.subscribe(_plan)) _say('Payment received. Your membership will be active in a moment.');
      });

  Future<void> _cancel() async {
    final m = ref.read(membershipProvider);
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Cancel membership?'),
        content: Text(m.periodEnd == null
            ? 'You will not be charged again.'
            : 'You keep your membership until ${_date(m.periodEnd!)}. You will not be charged again.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Keep it')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Cancel membership')),
        ],
      ),
    );
    if (ok == true) await _run(() async => FirebaseFunctions.instance.httpsCallable('cancelSubscription').call());
  }

  Widget _planCard(String id, String title, int cents, String per, {String? badge}) {
    final selected = _plan == id;
    return GestureDetector(
      onTap: () => setState(() => _plan = id),
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: selected ? AppColors.red : Colors.black12, width: selected ? 2 : 1),
        ),
        child: Row(children: [
          Icon(selected ? Icons.radio_button_checked : Icons.radio_button_off, color: selected ? AppColors.red : AppColors.muted),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Text(title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                if (badge != null) ...[const SizedBox(width: 8), Pill(badge, color: Colors.white, background: AppColors.red)],
              ]),
              Text('${_price(cents)} per $per', style: const TextStyle(color: AppColors.muted)),
            ]),
          ),
        ]),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final signedIn = ref.watch(authProvider).value != null;
    final cfg = ref.watch(membershipConfigProvider).value ?? const MembershipConfig();
    final m = ref.watch(membershipProvider);

    Widget body;
    if (!signedIn) {
      body = EmptyState('Sign in to manage your membership.', action: FilledButton(onPressed: () => context.push('/login'), child: const Text('Sign in')));
    } else if (m.active) {
      final plan = m.plan == 'yearly' ? 'Yearly' : 'Monthly';
      body = ListView(padding: const EdgeInsets.all(16), children: [
        Card(
          margin: EdgeInsets.zero,
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                const Icon(Icons.verified, color: Color(0xFF1F7A45)),
                const SizedBox(width: 8),
                Text(m.cancelAtPeriodEnd ? 'Membership cancelled' : 'You are a member', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              ]),
              const SizedBox(height: 10),
              Text('$plan plan', style: const TextStyle(fontWeight: FontWeight.w700)),
              if (m.periodEnd != null)
                Text(m.cancelAtPeriodEnd ? 'Access ends ${_date(m.periodEnd!)}. You will not be charged again.' : 'Renews ${_date(m.periodEnd!)}.',
                    style: const TextStyle(color: AppColors.muted)),
            ]),
          ),
        ),
        const SizedBox(height: 16),
        if (m.cancelAtPeriodEnd)
          FilledButton(
            onPressed: _busy ? null : () => _run(() async => FirebaseFunctions.instance.httpsCallable('resumeSubscription').call()),
            child: const Text('Keep my membership'),
          )
        else
          OutlinedButton(onPressed: _busy ? null : _cancel, child: const Text('Cancel membership', style: TextStyle(color: AppColors.red))),
      ]);
    } else if (!cfg.ready) {
      body = const EmptyState('Memberships are not available yet.');
    } else {
      body = ListView(padding: const EdgeInsets.all(16), children: [
        // Not 'incomplete': that is just a checkout still open (or closed) before paying.
        if (m.status == 'past_due' || m.status == 'unpaid')
          const Padding(padding: EdgeInsets.only(bottom: 12), child: Text('Your last payment did not go through. Pick a plan to try again.', style: TextStyle(color: AppColors.red))),
        const Text('Unlock every deal', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800)),
        const SizedBox(height: 6),
        const Text('Claim and buy deals from all the businesses near you. Cancel any time.', style: TextStyle(color: AppColors.muted)),
        const SizedBox(height: 18),
        _planCard('yearly', 'Yearly', cfg.yearlyCents, 'year', badge: cfg.yearlySavingPercent > 0 ? 'SAVE ${cfg.yearlySavingPercent}%' : null),
        _planCard('monthly', 'Monthly', cfg.monthlyCents, 'month'),
        const SizedBox(height: 8),
        FilledButton(
          onPressed: _busy ? null : _subscribe,
          style: FilledButton.styleFrom(minimumSize: const Size(0, 52)),
          child: _busy
              ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
              : Text('Subscribe for ${_price(_plan == 'yearly' ? cfg.yearlyCents : cfg.monthlyCents)}'),
        ),
      ]);
    }

    return Scaffold(body: Column(children: [const RedHeader(title: 'Membership', back: true), Expanded(child: body)]));
  }
}
