import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme.dart';
import '../../data/app_notifications.dart';
import '../../widgets/brand_header.dart';
import '../../widgets/date_filter.dart';
import '../../widgets/red_header.dart';

String _ago(DateTime? t) {
  if (t == null) return '';
  final d = DateTime.now().difference(t);
  if (d.inMinutes < 1) return 'now';
  if (d.inMinutes < 60) return '${d.inMinutes}m';
  if (d.inHours < 24) return '${d.inHours}h';
  if (d.inDays == 1) return 'Yesterday';
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return '${m[t.month - 1]} ${t.day}';
}

/// Push notifications sent to everyone, to the chosen area, or to this buyer.
class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final list = ref.watch(notificationsProvider);
    final readAt = ref.watch(notificationsReadAtProvider);
    bool unread(AppNotification n) => n.sentAt != null && (readAt == null || n.sentAt!.isAfter(readAt));
    final anyUnread = (list.value ?? const <AppNotification>[]).any(unread);
    return Scaffold(
      body: Column(children: [
        RedHeader(
          title: 'Notifications',
          back: true,
          trailing: anyUnread
              ? TextButton(
                  onPressed: () => ref.read(notificationsReadAtProvider.notifier).markAllRead(),
                  style: TextButton.styleFrom(backgroundColor: Colors.white24, foregroundColor: Colors.white),
                  child: const Text('Mark all read'),
                )
              : null,
        ),
        DateFilterBar(value: ref.watch(notificationsFilterProvider), onChanged: ref.read(notificationsFilterProvider.notifier).set),
        Expanded(
          child: list.when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (_, _) => const EmptyState('Could not load notifications.', icon: Icons.notifications_off_outlined),
            data: (items) => items.isEmpty
                ? const EmptyState('No notifications in these dates.', icon: Icons.notifications_none)
                : ListView.separated(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    itemCount: items.length,
                    separatorBuilder: (_, _) => const Divider(height: 1, indent: 16, endIndent: 16),
                    itemBuilder: (_, i) {
                      final n = items[i];
                      return ListTile(
                        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                        leading: ClipRRect(borderRadius: BorderRadius.circular(10), child: ImageBox(url: n.imageUrl, width: 48, height: 48)),
                        title: Text(n.title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                        subtitle: Text(n.body, style: const TextStyle(fontSize: 12)),
                        trailing: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.end, children: [
                          Text(_ago(n.sentAt), style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                          const SizedBox(height: 6),
                          if (unread(n)) const CircleAvatar(radius: 4, backgroundColor: AppColors.red),
                        ]),
                        onTap: () {
                          if (n.couponId != null) {
                            context.push('/deal/${n.couponId}');
                          } else if (n.storeId != null) {
                            context.push('/store/${n.storeId}');
                          }
                        },
                      );
                    },
                  ),
          ),
        ),
      ]),
    );
  }
}
