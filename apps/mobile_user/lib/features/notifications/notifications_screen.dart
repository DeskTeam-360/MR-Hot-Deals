import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme.dart';
import '../../widgets/brand_header.dart';

class _Note {
  _Note(this.title, this.body, this.time, {this.unread = false});
  final String title;
  final String body;
  final String time;
  bool unread;
}

/// Notification list. There is no per-user notification history yet, so release
/// builds show the empty state; debug builds show sample items to review the design.
class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  final List<_Note> _items = kDebugMode
      ? [
          _Note('Free Kids Meal is available again', "Joe's Sushi · You asked us to tell you", '2m', unread: true),
          _Note('New near you: 25% off at Froyo House', 'Palm Desert · 1.2 mi away', '1h', unread: true),
          _Note('A saved deal ends Sunday', 'Ledo Pizza · Free 8" cheese pizza', 'Yesterday'),
          _Note('New Premium deal in Things to Do', 'Sunline Golf Club · Twilight 18 holes for \$59', 'Mon'),
        ]
      : [];

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Column(children: [
          Container(
            width: double.infinity,
            padding: EdgeInsets.fromLTRB(12, MediaQuery.paddingOf(context).top + 10, 16, 16),
            decoration: const BoxDecoration(
              gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [AppColors.redDark, AppColors.red]),
              borderRadius: BorderRadius.vertical(bottom: Radius.circular(24)),
            ),
            child: Row(children: [
              IconButton(
                onPressed: () => context.canPop() ? context.pop() : context.go('/home'),
                icon: const Icon(Icons.arrow_back, color: Colors.white),
                style: IconButton.styleFrom(backgroundColor: Colors.white24),
              ),
              const SizedBox(width: 12),
              const Expanded(child: Text('Notifications', style: TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800))),
              if (_items.any((n) => n.unread))
                TextButton(
                  onPressed: () => setState(() {
                    for (final n in _items) {
                      n.unread = false;
                    }
                  }),
                  style: TextButton.styleFrom(backgroundColor: Colors.white24, foregroundColor: Colors.white),
                  child: const Text('Mark all read'),
                ),
            ]),
          ),
          Expanded(
            child: _items.isEmpty
                ? const EmptyState("You're all caught up. New deals and reminders will show up here.", icon: Icons.notifications_none)
                : ListView.separated(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    itemCount: _items.length,
                    separatorBuilder: (_, _) => const Divider(height: 1, indent: 16, endIndent: 16),
                    itemBuilder: (_, i) {
                      final n = _items[i];
                      return ListTile(
                        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                        leading: ClipRRect(borderRadius: BorderRadius.circular(10), child: const ImageBox(width: 48, height: 48)),
                        title: Text(n.title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                        subtitle: Text(n.body, style: const TextStyle(fontSize: 12)),
                        trailing: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.end, children: [
                          Text(n.time, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                          const SizedBox(height: 6),
                          if (n.unread) const CircleAvatar(radius: 4, backgroundColor: AppColors.red),
                        ]),
                      );
                    },
                  ),
          ),
        ]),
      );
}
