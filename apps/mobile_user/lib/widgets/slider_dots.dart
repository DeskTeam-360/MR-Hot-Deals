import 'package:flutter/material.dart';

import '../core/theme.dart';

/// Horizontal slider that shows where you are and how many items there are:
/// dots for a handful, a "3 / 12" counter for longer rows.
class SliderRow extends StatefulWidget {
  const SliderRow({
    super.key,
    required this.height,
    required this.itemCount,
    required this.itemWidth,
    required this.itemBuilder,
    this.gap = 12,
    this.padding = const EdgeInsets.symmetric(horizontal: 16),
  });

  final double height;
  final int itemCount;

  /// Width of one item, used to work out which one is in front.
  final double itemWidth;
  final double gap;
  final EdgeInsets padding;
  final Widget Function(BuildContext, int) itemBuilder;

  @override
  State<SliderRow> createState() => _SliderRowState();
}

class _SliderRowState extends State<SliderRow> {
  final _controller = ScrollController();
  int _index = 0;

  @override
  void initState() {
    super.initState();
    _controller.addListener(_onScroll);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (!_controller.hasClients || widget.itemCount == 0) return;
    final p = _controller.position;
    final i = p.pixels >= p.maxScrollExtent - 1 ? widget.itemCount - 1 : (p.pixels / (widget.itemWidth + widget.gap)).round();
    final next = i.clamp(0, widget.itemCount - 1);
    if (next != _index) setState(() => _index = next);
  }

  @override
  Widget build(BuildContext context) {
    final n = widget.itemCount;
    return Column(children: [
      SizedBox(
        height: widget.height,
        child: ListView.separated(
          controller: _controller,
          padding: widget.padding,
          scrollDirection: Axis.horizontal,
          itemCount: n,
          separatorBuilder: (_, _) => SizedBox(width: widget.gap),
          itemBuilder: widget.itemBuilder,
        ),
      ),
      if (n > 1)
        Padding(
          padding: const EdgeInsets.only(top: 10),
          child: n > 8
              ? Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                  decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.06), borderRadius: BorderRadius.circular(12)),
                  child: Text('${_index + 1} / $n', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.muted)),
                )
              : Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  for (var i = 0; i < n; i++)
                    AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      margin: const EdgeInsets.symmetric(horizontal: 3),
                      width: i == _index ? 18 : 6,
                      height: 6,
                      decoration: BoxDecoration(color: i == _index ? AppColors.red : Colors.black12, borderRadius: BorderRadius.circular(3)),
                    ),
                ]),
        ),
    ]);
  }
}
