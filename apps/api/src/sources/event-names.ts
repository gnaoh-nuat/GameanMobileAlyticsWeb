// Tên event và tham số Firebase. Các event do game tự gửi là quy ước đề xuất (04, Q-30, Q-31).
// Nếu dev Unity dùng tên khác, chỉ sửa file này.

export const EVENTS = {
  firstOpen: 'first_open',
  sessionStart: 'session_start',
  userEngagement: 'user_engagement',
  appRemove: 'app_remove',
  inAppPurchase: 'in_app_purchase',
  adImpression: 'ad_impression', // game tự gửi (Q-31)
  levelStart: 'level_start', // game tự gửi (Q-30)
  levelEnd: 'level_end', // game tự gửi (Q-30)
  levelRevive: 'level_revive', // game tự gửi (Q-30)
} as const;

export const PARAMS = {
  sessionId: 'ga_session_id',
  engagementMsec: 'engagement_time_msec',
  adFormat: 'ad_format',
  level: 'level',
  success: 'success', // 1 = thắng, 0 = thua
} as const;
