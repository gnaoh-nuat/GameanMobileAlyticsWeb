// Tên event và action trong collection `train_away.event` trên MongoDB (chuẩn schema Firebase/BigQuery).

export const EVENTS = {
  firstOpen: 'first_open',
  audienceTrack: 'audience_track',
  adImpression: 'ad_impression',
  levelTrack: 'level_track',
} as const;

export const ACTIONS = {
  start: 'start',
  end: 'end',
  retry: 'retry',
  win: 'win',
} as const;
