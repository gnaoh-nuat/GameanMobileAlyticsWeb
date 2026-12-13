// Nội dung tooltip (i) (F-08b): lấy nguyên cột "Định nghĩa" của docs/02-metrics.md.
// Khi sửa định nghĩa trong 02 thì sửa cả file này.

export const METRICS = {
  'M-01': { name: 'Active Users', def: 'Số user có tương tác với game trong một ngày' },
  'M-03': { name: 'Daily actives', def: 'Trung bình số Active Users mỗi ngày trong khoảng' },
  'M-04': { name: 'Total actives', def: 'Số user distinct hoạt động ít nhất 1 lần trong cả khoảng' },
  'M-05': { name: 'New Users', def: 'Số user mở game lần đầu trong ngày' },
  'M-06': { name: 'Daily new users', def: 'Trung bình New Users mỗi ngày' },
  'M-07': { name: 'Total new users', def: 'Tổng New Users trong khoảng' },
  'M-28': { name: 'Engagement time', def: 'Thời gian tương tác trung bình của mỗi Active User trong một ngày (xấp xỉ từ audience_track.duration)' },
  'M-29': { name: 'Session time', def: 'Thời lượng trung bình của một phiên' },
  'M-30': { name: 'Sessions / Active User', def: 'Số phiên trung bình mỗi Active User. Đây là KPI "Sessions" trên thẻ' },
  'M-31': { name: 'Retention Dn', def: 'Tỷ lệ user mới của một ngày cài quay lại chơi đúng vào ngày thứ n sau đó' },
  'M-32': { name: 'Impressions', def: 'Số lượt hiển thị quảng cáo ghi nhận bằng event ad_impression trong game, mọi loại quảng cáo' },
  'M-33': { name: 'Impressions / DAU', def: 'Lượt hiển thị trung bình mỗi Active User' },
  'M-34': { name: 'Opt-in', def: 'Tỷ lệ Active User đã xem ít nhất 1 quảng cáo rewarded' },
  'M-35': { name: 'Frequency Show', def: 'Số lượt hiển thị trung bình trên mỗi user đã xem quảng cáo' },
  'M-36': { name: 'First Open Users', def: 'Số user của cohort Level Analysis: user có first_open trong khoảng ngày đang chọn' },
  'M-37': { name: 'Users Start Level', def: 'Số user distinct bắt đầu level L ít nhất 1 lần' },
  'M-38': { name: 'Drop Before Level 1', def: 'Số user mở game nhưng không bắt đầu level 1' },
  'M-39': { name: 'User Win Level', def: 'Số user distinct thắng level L ít nhất 1 lần' },
  'M-40': { name: 'Retain Level / % User Start', def: 'Tỷ lệ user còn tới level L so với level 1' },
  'M-41': { name: '%Delta', def: 'Phần trăm Retain thay đổi so với level trước' },
  'M-42': { name: 'Play/User', def: 'Số lượt chơi trung bình mỗi user ở level L' },
  'M-43': { name: 'Drop From Start To Win', def: 'Tỷ lệ user đã bắt đầu level L nhưng chưa từng thắng level L' },
  'M-44': { name: 'Win Rate', def: 'Tỷ lệ thắng trên mỗi lượt chơi level L' },
} as const;

export type MetricId = keyof typeof METRICS;
export const def = (id: MetricId) => METRICS[id].def;
