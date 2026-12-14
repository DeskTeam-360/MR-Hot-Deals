import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_models/shared_models.dart';

import '../../core/theme.dart';
import '../../data/providers.dart';

/// The signed-in buyer's own reviews, keyed by userCouponId.
final myFeedbackProvider = StreamProvider<Map<String, Map<String, dynamic>>>((ref) {
  final uid = ref.watch(authProvider).value?.uid;
  if (uid == null) return Stream.value(const {});
  return FirebaseFirestore.instance
      .collection(Col.feedback)
      .where('userId', isEqualTo: uid)
      .snapshots()
      .map((s) => {for (final d in s.docs) d.id: d.data()});
});

/// Under a redeemed deal: rate the visit, or see your review and the store's reply.
class FeedbackStrip extends ConsumerWidget {
  const FeedbackStrip({super.key, required this.userCouponId});
  final String userCouponId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final mine = ref.watch(myFeedbackProvider).value;
    if (mine == null) return const SizedBox.shrink();
    final f = mine[userCouponId];
    void open() => showModalBottomSheet<void>(
          context: context,
          isScrollControlled: true,
          builder: (_) => _FeedbackForm(userCouponId: userCouponId, rating: (f?['rating'] as num?)?.toInt() ?? 0, text: f?['text'] as String? ?? ''),
        );
    if (f == null) {
      return Align(
        alignment: Alignment.centerLeft,
        child: TextButton.icon(onPressed: open, icon: const Icon(Icons.star_border), label: const Text('Rate your visit')),
      );
    }
    final reply = f['reply'] as String?;
    final text = f['text'] as String? ?? '';
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          const Text('Your review ', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
          for (var i = 1; i <= 5; i++) Icon(i <= ((f['rating'] as num?) ?? 0) ? Icons.star : Icons.star_border, size: 16, color: Colors.amber),
          const Spacer(),
          if (reply == null) TextButton(onPressed: open, child: const Text('Edit')),
        ]),
        if (text.isNotEmpty) Text(text, style: const TextStyle(fontSize: 13)),
        if (reply != null) ...[
          const SizedBox(height: 6),
          Text('Store reply: $reply', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.muted)),
        ],
      ]),
    );
  }
}

class _FeedbackForm extends StatefulWidget {
  const _FeedbackForm({required this.userCouponId, required this.rating, required this.text});
  final String userCouponId;
  final int rating;
  final String text;

  @override
  State<_FeedbackForm> createState() => _FeedbackFormState();
}

class _FeedbackFormState extends State<_FeedbackForm> {
  late int _rating = widget.rating;
  late final _text = TextEditingController(text: widget.text);
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await FirebaseFunctions.instance
          .httpsCallable('submitFeedback')
          .call({'userCouponId': widget.userCouponId, 'rating': _rating, 'text': _text.text});
      if (mounted) Navigator.of(context).pop();
    } on FirebaseFunctionsException catch (e) {
      if (mounted) setState(() => _error = e.message ?? 'Could not send your review.');
    } catch (_) {
      if (mounted) setState(() => _error = 'Could not send your review.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, 20 + MediaQuery.of(context).viewInsets.bottom),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Text('How was your visit?', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
          const Text('Private: only the store and Mr. Hot Deals see this.', style: TextStyle(fontSize: 12, color: AppColors.muted)),
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            for (var i = 1; i <= 5; i++)
              IconButton(
                tooltip: '$i of 5 stars',
                iconSize: 36,
                onPressed: () => setState(() => _rating = i),
                icon: Icon(i <= _rating ? Icons.star : Icons.star_border, color: Colors.amber),
              ),
          ]),
          TextField(controller: _text, maxLength: 1000, maxLines: 3, decoration: const InputDecoration(hintText: 'Tell the store more (optional)')),
          if (_error != null) Text(_error!, style: const TextStyle(color: AppColors.red)),
          const SizedBox(height: 8),
          FilledButton(onPressed: _busy || _rating == 0 ? null : _send, child: Text(_busy ? 'Sending\u2026' : 'Send review')),
        ]),
      );
}
