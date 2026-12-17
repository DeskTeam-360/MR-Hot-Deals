import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/material.dart';
import 'package:shared_models/shared_models.dart';

import '../widgets/date_filter.dart';
import '../widgets/red_header.dart';

/// Owner only: private customer reviews, and replying to them.
class ReviewsScreen extends StatefulWidget {
  const ReviewsScreen({super.key, required this.storeId});
  final String storeId;

  @override
  State<ReviewsScreen> createState() => _ReviewsScreenState();
}

class _ReviewsScreenState extends State<ReviewsScreen> {
  DateFilter _filter = DateFilter.last(90);
  late var _reviews = _query();

  Stream<QuerySnapshot<Map<String, dynamic>>> _query() {
    var q = FirebaseFirestore.instance
        .collection(Col.feedback)
        .where('storeId', isEqualTo: widget.storeId)
        .where('createdAt', isGreaterThanOrEqualTo: _filter.from);
    if (_filter.to != null) q = q.where('createdAt', isLessThan: _filter.to);
    return q.orderBy('createdAt', descending: true).snapshots();
  }

  Future<void> _reply(String id, String current) async {
    final sent = await showDialog<String>(context: context, builder: (_) => _ReplyDialog(current: current));
    if (sent == null || !mounted) return;
    try {
      await FirebaseFunctions.instance.httpsCallable('replyFeedback').call({'id': id, 'reply': sent});
    } on FirebaseFunctionsException catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message ?? 'Could not send the reply.')));
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Column(children: [
          const RedHeader(title: 'Customer reviews', back: true),
          DateFilterBar(value: _filter, onChanged: (f) => setState(() {
            _filter = f;
            _reviews = _query();
          })),
          Expanded(
            child: StreamBuilder(
              stream: _reviews,
              builder: (context, snap) {
                if (snap.hasError) return const Center(child: Text('Could not load the reviews.'));
                if (!snap.hasData) return const Center(child: CircularProgressIndicator());
                if (snap.data!.docs.isEmpty) return const Center(child: Text('No reviews in these dates.'));
                return ListView(padding: const EdgeInsets.all(16), children: [
                  for (final d in snap.data!.docs) _card(d.id, d.data()),
                ]);
              },
            ),
          ),
        ]),
      );

  Widget _card(String id, Map<String, dynamic> f) {
    final reply = f['reply'] as String?;
    final text = f['text'] as String? ?? '';
    final at = f['createdAt'];
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(child: Text(f['userName'] as String? ?? 'Customer', style: const TextStyle(fontWeight: FontWeight.w800))),
            for (var i = 1; i <= 5; i++) Icon(i <= ((f['rating'] as num?) ?? 0) ? Icons.star : Icons.star_border, size: 18, color: Colors.amber),
          ]),
          Text([
            f['couponTitle'] as String? ?? 'Deal',
            if (at is Timestamp) MaterialLocalizations.of(context).formatMediumDate(at.toDate()),
          ].join(' \u00b7 '), style: Theme.of(context).textTheme.bodySmall),
          if (text.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: Text(text)),
          if (reply != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text('Your reply: $reply', style: const TextStyle(fontWeight: FontWeight.w600))),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(onPressed: () => _reply(id, reply ?? ''), child: Text(reply == null ? 'Reply' : 'Edit reply')),
          ),
        ]),
      ),
    );
  }
}

class _ReplyDialog extends StatefulWidget {
  const _ReplyDialog({required this.current});
  final String current;

  @override
  State<_ReplyDialog> createState() => _ReplyDialogState();
}

class _ReplyDialogState extends State<_ReplyDialog> {
  late final _text = TextEditingController(text: widget.current);

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
        title: const Text('Reply to customer'),
        content: TextField(controller: _text, autofocus: true, maxLines: 4, maxLength: 1000),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              final t = _text.text.trim();
              if (t.isNotEmpty) Navigator.pop(context, t);
            },
            child: const Text('Send'),
          ),
        ],
      );
}
