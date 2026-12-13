---
title: Data Dictionary + Business Rules — TrainAway Analytics Dashboard
status: approved
owner: Chủ dự án (Q-15)
updated: 2026-12-13
depends_on: [02-metrics.md, 03-data-sources.md, open-questions.md]
---

# Data Dictionary + Business Rules

> **Trạng thái: đã kiểm chứng trên dữ liệu thật** (`train_away.event`, `116,580` bản ghi từ `20/10/2026` đến `27/10/2026`). Dữ liệu mẫu giả dùng cho unit/E2E test nằm ở [`../samples/sample_fake_events.json`](../samples/sample_fake_events.json).

Công thức chỉ số chỉ nằm trong [02-metrics.md](02-metrics.md). File này ghi schema thật của `train_away.event`, ánh xạ chỉ số và các Business Rules.

---

## Collection `train_away.event` (MongoDB)

| Trường | Kiểu | Ý nghĩa | Ví dụ | Nullable |
|---|---|---|---|---|
| `event_id` | String (UUID) | Mã duy nhất của mỗi event (`uniq_event_id`) | `"26f02ce8-6b8f-4c4e-..."` | Không |
| `event_name` | String | Tên loại sự kiện | `"level_track"` | Không |
| `created_at` | Date | Thời điểm ghi event (UTC). **Dùng để cắt ngày theo UTC+7 (BR-01)** | `2026-10-20T19:00:41.526Z` | Không |
| `mongo_date` | String | Phân vùng ngày `YYYYMMDD` (UTC) phục vụ pre-filter index `idx_mongo_date_event_name` | `"20261020"` | Không |
| `parameters.audience_id` | String | **Khóa user của dashboard** (tương đương `user_pseudo_id`) | `"aa673bce4634520a73533aeed7e5231a"` | Không |
| `parameters.session_id` | String (UUID) | Mã phiên chơi | `"c982d288-e950-49c9-..."` | Có |
| `parameters.version` | String | Phiên bản app (`0.1.0`, `1.1.0`, `1.6.0`, `1.7.0`, `1.8.0`, `1.9.0`) | `"1.9.0"` | Có |
| `parameters.action_name` | String | Hành động chi tiết trong event (`first_open`, `start`, `end`, `retry`, `impression`, …) | `"first_open"` | Có |
| `parameters.action_type` | String | Kết quả/loại hành động (ví dụ `"win"`, `"lose"`, `"quit_app"`, `"quit_level"`) | `"win"` | Có |
| `parameters.duration` | Number | Thời lượng phiên (giây) trên `audience_track` có `action_name = 'end'` | `124.5` | Có |
| `parameters.ad_format` | String | Định dạng quảng cáo trên `ad_impression` (`interstitial`, `rewarded_video`) | `"rewarded_video"` | Có |
| `parameters.value` | Number | Doanh thu quảng cáo ước tính (USD) trên `ad_impression` | `0.0011878` | Có |
| `parameters.level_id` | String | Mã level trên `level_track`: `"0"`..`"103"` (v1.8/v1.9) hoặc `"Lv_0001"`..`"Lv_0009"` (v0.1/v1.1) | `"0"` | Có |

### Các `event_name` dashboard sử dụng

| `event_name` | Điều kiện lọc bổ sung | Tham số dùng | Dùng cho | Số lượng mẫu (`train_away.event`) |
|---|---|---|---|---|
| Mọi event | `parameters.audience_id` không rỗng | `audience_id`, `session_id`, `created_at` | Active Users, Sessions, ngày quay lại Retention | `116,580` |
| `audience_infor` | `parameters.action_name = 'first_open'` | `audience_id`, `version` | New Users, cohort Retention, cohort Level | `804` (`781` users) |
| `audience_track` | `parameters.action_name = 'end'`, `duration > 0` | `duration` (giây) | Engagement time, Session time (xấp xỉ) | `2,239` |
| `ad_impression` | — | `audience_id`, `ad_format` | Impressions, Opt-in, Frequency Show | `756` (`492` inter, `264` rewarded_video) |
| `level_track` | `action_name` ∈ `['start', 'retry', 'end']` | `audience_id`, `level_id`, `action_name`, `action_type`, `version` | Level Analysis (Start, Win, Play/User, Retain, Win Rate) | `55,490` (tổng `level_track`) |

Ghi chú dữ liệu không có trong `train_away.event`:
- Không có event gỡ ứng dụng (`0` bản ghi).
- Không có event mua hàng trong app (`0` bản ghi).
- Không có event hồi sinh (`0` bản ghi).
- Toàn bộ `756` event `ad_impression` đều có `level_id` rỗng nên không phân bổ quảng cáo về từng level.
- Thông tin vị trí địa lý mới xuất hiện ở `3` bản ghi `audience_infor`; `49,022 / 116,580` bản ghi có `attribution.status: "not_found"`.

---

## Ánh xạ chỉ số

Ký hiệu: `E` là các document trong `train_away.event` khớp khoảng ngày `[from, to]` theo UTC+7 (`d7` = `created_at` chuyển sang `+07:00`).

| Chỉ số | Nguồn trường | Biến đổi |
|---|---|---|
| M-01 Active Users | `E.parameters.audience_id` | Nhóm theo `d7`, đếm distinct |
| M-03 Daily actives | M-01 | `SUM(M-01) / N` |
| M-04 Total actives | `E.parameters.audience_id` | Đếm distinct trên cả khoảng `[from, to]` |
| M-05 New Users | `audience_infor` (`action_name = 'first_open'`) | Lấy `MIN(created_at)` theo `audience_id` (earliest `first_open`), nhóm theo `d7` trong `[from, to]` |
| M-06, M-07 | M-05 | Theo `02-metrics.md` |
| M-28 Engagement time | `audience_track` (`action_name = 'end'`) `.parameters.duration` | `SUM(duration) / M-01` theo ngày; KPI = trung bình ngày |
| M-29 Session time | `duration` trên `audience_track(end)`, distinct `(audience_id, session_id)` trên `E` | `SUM(duration) / Số phiên` |
| M-30 Sessions / Active User | distinct `(audience_id, session_id)` trên `E`, M-01 | `Số phiên / M-01` |
| M-31 Retention Dn | Cohort theo `min(d7)` của `audience_infor(first_open)`; quay lại = có event ở `d + n` | Quét `[from, to + 7]`, tính tỷ lệ quay lại đúng ngày `d + n` (BR-03) |
| M-32 Impressions | Đếm `event_name = 'ad_impression'` | Nhóm theo `d7` |
| M-33 Impressions / DAU | M-32, M-01 | Theo `02-metrics.md` |
| M-34 Opt-in | `ad_impression` với `normalizeAdFormat(ad_format) = 'rewarded'` | Đếm distinct `audience_id` / M-04 (BR-11) |
| M-35 Frequency Show | `ad_impression` | Đếm event / đếm distinct `audience_id` có `ad_impression` |
| M-36 First Open Users | `audience_infor(first_open)` có `MIN(created_at)` trong `[from, to]`, lọc `version` nếu có | Đếm distinct `audience_id` |
| M-37 Users Start Level (L) | `level_track` (`action_name` ∈ `['start', 'retry']`), `normalizeLevelId(level_id) = L`, user ∈ cohort M-36 | Đếm distinct `audience_id` (BR-13) |
| M-38 Drop Before Level 1 | M-36, M-37(1) | `M-36 − M-37(1)` và tỷ lệ `/ M-36` |
| M-39 User Win Level (L) | `level_track` (`action_name = 'end'`, `action_type = 'win'`), `normalizeLevelId(level_id) = L`, user ∈ cohort M-36 | Đếm distinct `audience_id` (BR-13) |
| M-40, M-41 | M-37 | `M-37(L) / M-37(1)` và hiệu với level `L - 1` |
| M-42 Play/User (L) | `level_track` (`action_name` ∈ `['start', 'retry']`) | Tổng lượt / M-37(L) |
| M-43 Drop From Start To Win (L) | M-37, M-39 | `(M-37(L) − M-39(L)) / M-37(L)` |
| M-44 Win Rate (L) | `level_track` (`end` + `win`) và (`start` \| `retry`) ở level L | Tổng lượt win / Tổng lượt start+retry |

---

## Business Rules

Quy tắc hiển thị R-01 → R-03 nằm ở [02-metrics.md](02-metrics.md#quy-ước).

- **BR-01. Cắt ngày theo UTC+7 (Q-11).** Ngày của mỗi event được tính từ `created_at` với múi giờ `+07:00`. Khi truy vấn MongoDB, bộ lọc luôn kèm `mongo_date` nới rộng ±1 ngày để dùng index `idx_mongo_date_event_name` mà không bỏ sót event lệch múi giờ UTC vs UTC+7.
- **BR-03. Retention và cohort.**
  - Do dữ liệu thực tế có `17` user phát sinh nhiều hơn 1 event `first_open` (`14` user rải qua nhiều ngày), mỗi `audience_id` được gán vào cohort ngày `first_open` **sớm nhất** của họ.
  - User "quay lại vào ngày thứ n" nếu có ít nhất 1 event trong `train_away.event` vào đúng ngày `d + n` UTC+7.
  - Cohort chưa đủ n ngày (`d + n >= today`) thì trả `null` và hiển thị `—` (R-01).
- **BR-04. Dữ liệu còn có thể thay đổi.** 3 ngày gần nhất so với `today` (`provisionalFrom = addDays(today, -3)`) được đánh dấu "tạm tính" (điểm rỗng ruột và nhãn `Tạm tính` trên tooltip).
- **BR-11. Chuẩn hóa loại quảng cáo.** `parameters.ad_format` được chuẩn hóa qua `apps/api/data/lookups/ad-format.json` (ví dụ `rewarded_video` → `rewarded`, `interstitial` → `interstitial`). Giá trị lạ xếp vào `other` và ghi cảnh báo.
- **BR-12. Khóa user.** User được xác định bằng `parameters.audience_id`.
- **BR-13. Chuẩn hóa `level_id` và lượt chơi trên `level_track`.**
  - Trên các phiên bản `1.6.0`, `1.8.0`, `1.9.0`, `parameters.level_id` đánh số từ `"0"` (`"0"` là Level 1, `"1"` là Level 2, ...). Trên phiên bản cũ (`0.1.0`, `1.1.0`), `level_id` có dạng `"Lv_0001"`, `"Lv_0002"`, ...
  - Hàm `normalizeLevelId`: chuỗi số nguyên `n >= 0` → `n + 1`; chuỗi `Lv_000n` → `n`; giá trị rỗng hoặc không khớp → bỏ qua.
  - Một lượt chơi (`play`) gồm cả `action_name = 'start'` và `action_name = 'retry'` (trong dữ liệu thật, bấm chơi lại gửi `retry` thay vì `start`).

---

## Tiêu chí hoàn thành

- [x] Có schema thật của `train_away.event`.
- [x] Mọi chỉ số trong `02-metrics.md` đều có dòng ánh xạ tương ứng.
- [x] Business Rules phản ánh đúng dữ liệu thật trong MongoDB.
- [x] Có mẫu dữ liệu giả khớp cấu trúc MongoDB tại `samples/sample_fake_events.json`.
