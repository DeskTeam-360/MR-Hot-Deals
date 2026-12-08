import 'converters.dart';

enum CampaignAudience { all, newUser }

class Campaign {
  const Campaign({
    required this.id,
    required this.title,
    this.bannerUrl,
    this.couponIds = const [],
    this.audience = CampaignAudience.all,
    this.order = 0,
    this.startAt,
    this.endAt,
    this.isActive = true,
  });

  final String id;
  final String title; // "New User Special Treats"
  final String? bannerUrl;
  final List<String> couponIds;
  final CampaignAudience audience;
  final int order;
  final DateTime? startAt;
  final DateTime? endAt;
  final bool isActive;

  factory Campaign.fromMap(String id, Map<String, dynamic> m) => Campaign(
        id: id,
        title: m['title'] as String? ?? '',
        bannerUrl: m['bannerUrl'] as String?,
        couponIds: readStrings(m['couponIds']),
        audience: readEnum(
            CampaignAudience.values, m['audience'], CampaignAudience.all),
        order: readInt(m['order']),
        startAt: readDate(m['startAt']),
        endAt: readDate(m['endAt']),
        isActive: m['isActive'] as bool? ?? true,
      );

  Map<String, dynamic> toMap() => {
        'title': title,
        'bannerUrl': bannerUrl,
        'couponIds': couponIds,
        'audience': audience.name,
        'order': order,
        'startAt': startAt,
        'endAt': endAt,
        'isActive': isActive,
      };
}
