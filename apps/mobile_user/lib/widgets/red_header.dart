import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../core/theme.dart';

/// Red rounded page header with optional back button, title and trailing widget.
class RedHeader extends StatelessWidget {
  const RedHeader({super.key, required this.title, this.back = false, this.trailing, this.child});
  final String title;
  final bool back;
  final Widget? trailing;
  final Widget? child;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: EdgeInsets.fromLTRB(12, MediaQuery.paddingOf(context).top + 10, 12, 16),
        decoration: const BoxDecoration(
          gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [AppColors.redDark, AppColors.red]),
          borderRadius: BorderRadius.vertical(bottom: Radius.circular(24)),
        ),
        child: Column(children: [
          Row(children: [
            if (back)
              IconButton(
                onPressed: () => context.canPop() ? context.pop() : context.go('/home'),
                icon: const Icon(Icons.arrow_back, color: Colors.white),
                style: IconButton.styleFrom(backgroundColor: Colors.white24),
              )
            else
              const SizedBox(width: 8),
            const SizedBox(width: 8),
            Expanded(child: Text(title, style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800))),
            ?trailing,
          ]),
          ?child,
        ]),
      );
}
