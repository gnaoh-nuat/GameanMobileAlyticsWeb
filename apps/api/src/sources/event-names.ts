// Tên event và action trong collection `train_away.event` trên MongoDB.
// Khớp với dữ liệu thực tế đã kiểm chứng từ MongoDB.

export const EVENTS = {
  audienceInfor: 'audience_infor',
  audienceTrack: 'audience_track',
  adImpression: 'ad_impression',
  levelTrack: 'level_track',
} as const;

export const ACTIONS = {
  firstOpen: 'first_open',
  start: 'start',
  end: 'end',
  retry: 'retry',
  win: 'win',
} as const;
