---
title: Data Dictionary + Business Rules — TrainAway Analytics Dashboard
status: approved
updated: 2026-12-23
---

# Data Dictionary + Business Rules

Schema dưới đây áp dụng thống nhất cho collection `train_away.event` trên MongoDB (chuẩn hóa theo cấu trúc **Firebase Analytics / BigQuery GA4** cho cả dữ liệu đồng bộ từ BigQuery và dữ liệu legacy đã migrate). Dữ liệu mẫu giả dùng cho unit/E2E test nằm ở [`../samples/sample_fake_events.json`](../samples/sample_fake_events.json).

Công thức chỉ số chỉ nằm trong [02-metrics.md](02-metrics.md). File này ghi schema của `train_away.event`, ánh xạ chỉ số và các Business Rules.

---

## Collection `train_away.event` (MongoDB — chuẩn Firebase/BigQuery)

| Trường | Kiểu | Ý nghĩa | Ví dụ | Nullable |
|---|---|---|---|---|
| `event_id` | String | Mã duy nhất của mỗi event (`uniq_event_id`, SHA-256 hash cho dữ liệu BigQuery) | `"bq_a1b2c3..."` | Không |
| `event_name` | String | Tên loại sự kiện chuẩn Firebase (`first_open`, `audience_track`, `ad_impression`, `level_track`, …) | `"level_track"` | Không |
| `created_at` | Date | Thời điểm ghi event (UTC, từ `event_timestamp`). **Dùng để cắt ngày theo UTC+7 (BR-01)** | `2026-12-23T07:00:00.000Z` | Không |
| `event_date` | String | Phân vùng ngày `YYYYMMDD` (UTC) phục vụ pre-filter index `idx_event_date_event_name` | `"20261223"` | Không |
| `user_pseudo_id` | String | **Khóa user của dashboard** (từ BigQuery `user_pseudo_id`, có trên 100% event kể cả `first_open`) | `"aa673bce4634520a73533aeed7e5231a"` | Không |
| `ga_session_id` | String | Mã phiên chơi (từ BigQuery `event_params.ga_session_id`) | `"1798012700"` | Có |
| `app_version` | String | Phiên bản app (từ BigQuery `app_info.version`, fallback `event_params.version`) | `"1.3.1"` | Có |
| `app_id` | String | Package ứng dụng (`com.CDIT.Train_Away`, hoặc `legacy` cho dữ liệu cũ đã migrate) | `"com.CDIT.Train_Away"` | Có |
| `source` | String | Nguồn ghi bản ghi (`"firebase_bq"` \| `"legacy_migrated"`) | `"firebase_bq"` | Có |
| `event_params.action_name` | String | Hành động chi tiết trong event (`start`, `end`, `retry`, `impression`, …) | `"end"` | Có |
| `event_params.action_type` | String | Kết quả/loại hành động (ví dụ `"win"`, `"lose"`, `"quit_app"`, `"quit_level"`) | `"win"` | Có |
| `event_params.duration` | Number | Thời lượng phiên (giây) trên `audience_track` có `action_name = 'end'` | `124.5` | Có |
| `event_params.ad_format` | String | Định dạng quảng cáo trên `ad_impression` (`interstitial`, `rewarded_video`, `rewarded`, `banner`) | `"rewarded_video"` | Có |
| `event_params.value` | Number | Doanh thu quảng cáo ước tính (USD) trên `ad_impression` | `0.0011878` | Có |
| `event_params.level_id` | String | Mã level trên `level_track`: `"0"`..`"103"` hoặc `"Lv_0001"`..`"Lv_0009"` | `"0"` | Có |

### Các `event_name` dashboard sử dụng

| `event_name` | Điều kiện lọc bổ sung | Tham số dùng | Dùng cho |
|---|---|---|---|
| Mọi event | `user_pseudo_id` không rỗng | `user_pseudo_id`, `ga_session_id`, `created_at` | Active Users, Sessions, ngày quay lại Retention |
| `first_open` | `user_pseudo_id` không rỗng | `user_pseudo_id`, `app_version`, `created_at` | New Users, cohort Retention, cohort Level |
| `audience_track` | `event_params.action_name = 'end'`, `duration > 0` | `event_params.duration` (giây) | Engagement time, Session time (xấp xỉ) |
| `ad_impression` | `user_pseudo_id` không rỗng | `user_pseudo_id`, `event_params.ad_format` | Impressions, Opt-in, Frequency Show |
| `level_track` | `event_params.action_name` ∈ `['start', 'retry', 'end']` | `user_pseudo_id`, `app_version`, `event_params.level_id`, `action_name`, `action_type` | Level Analysis (Start, Win, Play/User, Retain, Win Rate) |

---

## Ánh xạ chỉ số

Ký hiệu: `E` là các document trong `train_away.event` khớp khoảng ngày `[from, to]` theo UTC+7 (`d7` = `created_at` chuyển sang `+07:00`).

| Chỉ số | Nguồn trường | Biến đổi |
|---|---|---|
| M-01 Active Users | `E.user_pseudo_id` | Nhóm theo `d7`, đếm distinct |
| M-03 Daily actives | M-01 | `SUM(M-01) / N` |
| M-04 Total actives | `E.user_pseudo_id` | Đếm distinct trên cả khoảng `[from, to]` |
| M-05 New Users | `event_name = 'first_open'` | Lấy `MIN(created_at)` theo `user_pseudo_id` (earliest `first_open`), nhóm theo `d7` trong `[from, to]` |
| M-06, M-07 | M-05 | Theo `02-metrics.md` |
| M-28 Engagement time | `audience_track` (`action_name = 'end'`) `.event_params.duration` | `SUM(duration) / M-01` theo ngày; KPI = trung bình ngày |
| M-29 Session time | `duration` trên `audience_track(end)`, distinct `(user_pseudo_id, ga_session_id)` trên `E` | `SUM(duration) / Số phiên` |
| M-30 Sessions / Active User | distinct `(user_pseudo_id, ga_session_id)` trên `E`, M-01 | `Số phiên / M-01` |
| M-31 Retention Dn | Cohort theo `min(d7)` của `first_open`; quay lại = có event ở `d + n` | Quét `[from, to + 7]`, tính tỷ lệ quay lại đúng ngày `d + n` (BR-03) |
| M-32 Impressions | Đếm `event_name = 'ad_impression'` | Nhóm theo `d7` |
| M-33 Impressions / DAU | M-32, M-01 | Theo `02-metrics.md` |
| M-34 Opt-in | `ad_impression` với `normalizeAdFormat(event_params.ad_format) = 'rewarded'` | Đếm distinct `user_pseudo_id` / M-04 (BR-11) |
| M-35 Frequency Show | `ad_impression` | Đếm event / đếm distinct `user_pseudo_id` có `ad_impression` |
| M-36 First Open Users | `first_open` có `MIN(created_at)` trong `[from, to]`, lọc `app_version` nếu có | Đếm distinct `user_pseudo_id` |
| M-37 Users Start Level (L) | `level_track` (`action_name` ∈ `['start', 'retry']`), `normalizeLevelId(level_id) = L`, user ∈ cohort M-36 | Đếm distinct `user_pseudo_id` (BR-13) |
| M-38 Drop Before Level 1 | M-36, M-37(1) | `M-36 − M-37(1)` và tỷ lệ `/ M-36` |
| M-39 User Win Level (L) | `level_track` (`action_name = 'end'`, `action_type = 'win'`), `normalizeLevelId(level_id) = L`, user ∈ cohort M-36 | Đếm distinct `user_pseudo_id` (BR-13) |
| M-40, M-41 | M-37 | `M-37(L) / M-37(1)` và hiệu với level `L - 1` |
| M-42 Play/User (L) | `level_track` (`action_name` ∈ `['start', 'retry']`) | Tổng lượt / M-37(L) |
| M-43 Drop From Start To Win (L) | M-37, M-39 | `(M-37(L) − M-39(L)) / M-37(L)` |
| M-44 Win Rate (L) | `level_track` (`end` + `win`) và (`start` \| `retry`) ở level L | Tổng lượt win / Tổng lượt start+retry |

---

## Business Rules

Quy tắc hiển thị R-01 → R-03 nằm ở [02-metrics.md](02-metrics.md#quy-ước).

- **BR-01. Cắt ngày theo UTC+7.** Ngày của mỗi event được tính từ `created_at` với múi giờ `+07:00`. Khi truy vấn MongoDB, bộ lọc luôn kèm `event_date` nới rộng ±1 ngày để dùng index `idx_event_date_event_name` mà không bỏ sót event lệch múi giờ UTC vs UTC+7.
- **BR-03. Retention và cohort.**
  - Mỗi `user_pseudo_id` được gán vào cohort ngày `first_open` **sớm nhất** của họ (khử trùng lặp toàn cục nếu có nhiều sự kiện `first_open`).
  - User "quay lại vào ngày thứ n" nếu có ít nhất 1 event trong `train_away.event` vào đúng ngày `d + n` UTC+7.
  - Cohort chưa đủ n ngày (`d + n >= today`) thì trả `null` và hiển thị `—` (R-01).
- **BR-04. Dữ liệu còn có thể thay đổi.** 3 ngày gần nhất so với `today` (`provisionalFrom = addDays(today, -3)`) được đánh dấu "tạm tính" (điểm rỗng ruột và nhãn `Tạm tính` trên tooltip).
- **BR-11. Chuẩn hóa loại quảng cáo.** `event_params.ad_format` được chuẩn hóa qua `apps/api/data/lookups/ad-format.json` (ví dụ `rewarded_video` → `rewarded`, `interstitial` → `interstitial`). Giá trị lạ xếp vào `other` và ghi cảnh báo.
- **BR-12. Khóa user.** User được xác định bằng `user_pseudo_id`.
- **BR-13. Chuẩn hóa `level_id` và lượt chơi trên `level_track`.**
  - Trên các phiên bản đánh chỉ số từ 0, `event_params.level_id` là `"0"`, `"1"`, ... (`"0"` là Level 1, `"1"` là Level 2, ...). Trên phiên bản cũ (`0.1.0`, `1.1.0`), `level_id` có dạng `"Lv_0001"`, `"Lv_0002"`, ...
  - Hàm `normalizeLevelId`: chuỗi số nguyên `n >= 0` → `n + 1`; chuỗi `Lv_000n` → `n`; giá trị rỗng hoặc không khớp → bỏ qua.
  - Một lượt chơi (`play`) gồm cả `action_name = 'start'` và `action_name = 'retry'`.
