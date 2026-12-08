---
title: Data Dictionary + Business Rules — TrainAway Analytics Dashboard
status: draft
owner: Chủ dự án (Q-15)
updated: 2026-12-07
depends_on: [02-metrics.md, 03-data-sources.md, open-questions.md]
---

# Data Dictionary + Business Rules

> **Trạng thái: chưa kiểm chứng.** Chưa có quyền truy cập dữ liệu thật (người dùng xác nhận 07/12/2026). Schema lấy theo tài liệu chính thức đã ghi trong [03-data-sources.md](03-data-sources.md). Các event và tham số do game tự định nghĩa ghi là **quy ước đề xuất**, cần dev xác nhận (Q-30, Q-31). Dữ liệu mẫu trong [`../samples/`](../samples/) là **dữ liệu giả**.

Công thức chỉ số chỉ nằm trong [02-metrics.md](02-metrics.md). File này chỉ ghi chỉ số lấy từ bảng/cột nào và cần biến đổi gì.

---

## Bảng `events_YYYYMMDD` (Firebase Analytics export)

Dataset: `BQ_DATASET_ANALYTICS`. Chỉ liệt kê các cột dashboard dùng. Nguồn: https://support.google.com/analytics/answer/7029846 (đọc 07/12/2026).

| Cột | Kiểu | Ý nghĩa | Ví dụ | Nullable |
|---|---|---|---|---|
| `event_date` | STRING | Ngày ghi event, `YYYYMMDD`, theo múi giờ của property. **Dashboard không dùng để cắt ngày** (BR-01) | `20261101` | Không |
| `event_timestamp` | INTEGER | Thời điểm Analytics nhận event, micro giây, UTC | `1793491200000000` | Không |
| `event_name` | STRING | Tên event | `user_engagement` | Không |
| `event_params` | RECORD lặp | Danh sách tham số dạng `key` + `value` | — | Có (mảng rỗng) |
| `event_params.key` | STRING | Tên tham số | `engagement_time_msec` | Không |
| `event_params.value.string_value` | STRING | Giá trị chuỗi | `Rewarded Video` | Có |
| `event_params.value.int_value` | INTEGER | Giá trị số nguyên | `15230` | Có |
| `event_params.value.double_value` | FLOAT | Giá trị số thực | `0.0123` | Có |
| `event_value_in_usd` | FLOAT | Tham số `value` của event, đã quy đổi sang USD | `0.0123` | Có |
| `user_pseudo_id` | STRING | ID cài đặt app, gán khi mở app lần đầu. **Khóa user của dashboard** | `a1b2c3d4e5f6...` | Không |
| `user_first_touch_timestamp` | INTEGER | Lần đầu user mở app, micro giây, UTC | `1793480000000000` | Có |
| `is_active_user` | BOOLEAN | User có hoạt động trong ngày. Chỉ có trong bảng ngày | `true` | Có |
| `app_info.id` | STRING | Package name / bundle ID | `com.example.trainaway` | Có |
| `app_info.version` | STRING | Phiên bản app (versionName / short bundle version). Dùng cho bộ lọc phiên bản (F-10, Q-23) | `1.4.2` | Có |
| `platform` | STRING | `ANDROID` hoặc `IOS` | `ANDROID` | Không |
| `geo.country` | STRING | Quốc gia theo IP, dạng **tên tiếng Anh** | `Vietnam` | Có |
| `traffic_source.name` | STRING | Chiến dịch đã đưa user về lần đầu. Không đổi sau khi cài. Không có trong bảng intraday | `TrainAway_VN_UAC` | Có |
| `traffic_source.source` / `.medium` | STRING | Nguồn / kênh lần đầu | `google` / `cpc` | Có |

### Event dashboard dùng

| Event | Loại | Tham số dùng | Dùng cho | Căn cứ |
|---|---|---|---|---|
| `first_open` | Tự động (app) | — | New Users, cohort | Tài liệu Google |
| `session_start` | Tự động | `ga_session_id` (int), `ga_session_number` (int) | Sessions | Tài liệu Google |
| `user_engagement` | Tự động, khi app ở foreground ≥ 1 giây | `engagement_time_msec` (int) | Active Users, Engagement time | Tài liệu Google |
| `app_remove` | Tự động, **chỉ Android** | — | Uninstall | Tài liệu Google |
| `in_app_purchase` | Tự động (App Store / Google Play) | `product_id`, `price`, `value`, `currency`, `quantity` + `event_value_in_usd` | IAP, doanh thu cohort | Tài liệu Google |
| `ad_impression` | **Game tự gửi** từ callback impression data của LevelPlay. Event tự động của AdMob không được export | `ad_platform`, `ad_source`, `ad_format`, `ad_unit_name`, `value`, `currency` + `event_value_in_usd`; thêm `level` (int) | Impressions, Opt-in, doanh thu QC | **Quy ước đề xuất** (Q-31) |
| `level_start` | Game tự gửi | `level` (int) | Users Start Level, Play/User | **Quy ước đề xuất** (Q-30) |
| `level_end` | Game tự gửi | `level` (int), `success` (int: 1 = thắng, 0 = thua) | Win Level, Win Rate | **Quy ước đề xuất** (Q-30) |
| `level_revive` | Game tự gửi | `level` (int) | %User Revive, Avg Revive | **Quy ước đề xuất** (Q-30) |

Giá trị `ad_format` dashboard cần phân biệt là `rewarded`, `interstitial` và `banner`. Chuỗi cụ thể mà SDK gửi lên (ví dụ `Rewarded Video`) được chuẩn hóa về chữ thường bằng bảng tra trong code (BR-11).

---

## Phản hồi LevelPlay Reporting API

Endpoint `GET https://platform.ironsrc.com/levelPlay/reporting/v1` với `breakdowns=date`. Mỗi phần tử trong `data` là một ngày (UTC). Nguồn: https://docs.unity.com/en-us/grow/levelplay/platform/api/reporting (đọc 07/12/2026).

| Trường | Kiểu | Ý nghĩa | Ví dụ | Nullable |
|---|---|---|---|---|
| `date` | string `YYYY-MM-DD` | Ngày theo UTC | `2026-11-01` | Không |
| `revenue` | number | Doanh thu quảng cáo (USD theo thông lệ, tài liệu không ghi) | `12.34` | Có (ngày chưa có dữ liệu thì không có phần tử) |
| `impressions` | number | Lượt hiển thị | `1500` | Có |
| `eCPM` | number | Doanh thu / 1,000 impression | `8.23` | Có |
| `clicks` | number | Lượt bấm | `45` | Có |
| `clickThroughRate` | number | Tỷ lệ bấm. Cần kiểm tra là tỷ lệ 0–1 hay đã nhân 100 (Q-29) | `3.0` | Có |
| `sessions` | number | Số phiên | `2100` | Có |
| `engagedSessions` | number | Phiên có tương tác quảng cáo (định nghĩa chưa có trong tài liệu, Q-10) | `900` | Có |
| `impressionsPerSession` | number | Impression / phiên | `0.71` | Có |
| `impressionPerEngagedSessions` | number | Impression / phiên có tương tác | `1.67` | Có |
| `activeUsers` | number | Active users theo LevelPlay | `800` | Có |
| `revenuePerActiveUser` | number | Doanh thu / active user | `0.0154` | Có |
| `sessionsPerActiveUser` | number | Phiên / active user | `2.63` | Có |
| `impressionsPerActiveUser` | number | Impression / active user | `1.88` | Có |
| `page`, `pageSize`, `totalResults` | number | Phân trang | `1`, `7`, `7` | Không |

---

## Bảng Google Ads (BigQuery DTS)

Dataset: `BQ_DATASET_ADS`. Hậu tố `<cid>` = `GOOGLE_ADS_CUSTOMER_ID`. Nguồn: https://cloud.google.com/bigquery/docs/google-ads-transformation (đọc 07/12/2026).

**`p_ads_CampaignBasicStats_<cid>`** (một dòng cho mỗi campaign × ngày × thiết bị × mạng quảng cáo)

| Cột | Kiểu | Ý nghĩa | Ví dụ | Nullable |
|---|---|---|---|---|
| `campaign_id` | INTEGER | ID campaign | `21234567890` | Không |
| `segments_date` | DATE | Ngày áp số liệu, theo múi giờ tài khoản (Q-33) | `2026-11-01` | Không |
| `segments_device` | STRING | Thiết bị | `MOBILE` | Có |
| `segments_ad_network_type` | STRING | Mạng quảng cáo | `YOUTUBE` | Có |
| `metrics_cost_micros` | INTEGER | Chi phí, đơn vị micro (1,000,000 = 1 đơn vị tiền tài khoản) | `472260000000` | Không |
| `metrics_conversions` | FLOAT | Số conversion. Là lượt cài khi conversion action là install (Q-33) | `190.0` | Không |
| `metrics_conversions_value` | FLOAT | Giá trị conversion | `0.0` | Không |
| `metrics_clicks`, `metrics_impressions` | INTEGER | Click, impression của quảng cáo UA | `1200`, `45000` | Không |

**`p_ads_Campaign_<cid>`**: `campaign_id` (INTEGER), `campaign_name` (STRING, ví dụ `TrainAway_VN_UAC`), `campaign_status` (STRING), `campaign_advertising_channel_type` (STRING, ví dụ `MULTI_CHANNEL` cho app campaign). Mỗi ngày có một bản chụp; lấy bản mới nhất bằng `_DATA_DATE = _LATEST_DATE`.

**`p_ads_GeoStats_<cid>`**: giống CampaignBasicStats nhưng thêm `geographic_view_country_criterion_id` (INTEGER, ví dụ `2704` = Việt Nam). Dùng khi lọc theo quốc gia (BR-08).

**`p_ads_Customer_<cid>`**: `customer_currency_code` (STRING, ví dụ `VND`) và `customer_time_zone` (STRING, ví dụ `Asia/Ho_Chi_Minh`). Dùng để kiểm tra BR-07 và Q-33.

---

## Ánh xạ chỉ số

Ký hiệu:
- `E` là bảng `events_*` sau khi đã lọc theo BR-01 và BR-05.
- `d7` là `DATE(TIMESTAMP_MICROS(event_timestamp), "Asia/Ho_Chi_Minh")`.
- `param(x)` là giá trị tham số `x` trong `event_params`.
- `LP` là phản hồi LevelPlay. `GA` là bảng Google Ads.

| Chỉ số | Nguồn cột | Biến đổi |
|---|---|---|
| M-01 Active Users (BQ) | `E.user_pseudo_id` với `event_name = 'user_engagement'` | Nhóm theo `d7`, đếm distinct |
| M-02 Active Users (LP) | `LP.activeUsers` | Lấy nguyên giá trị; ngày theo UTC (BR-02) |
| M-03 Daily actives | M-01 | Theo công thức ở 02 |
| M-04 Total actives | như M-01 | Đếm distinct trên cả khoảng, không cộng theo ngày |
| M-05 New Users | `E.user_pseudo_id` với `event_name = 'first_open'` | Nhóm theo `d7`, đếm distinct |
| M-06, M-07 | M-05 | Theo 02 |
| M-08 Uninstall Users | `E.user_pseudo_id` với `event_name = 'app_remove'` | Nhóm theo `d7`. Chỉ Android |
| M-09, M-10 | M-08 | Theo 02 |
| M-11 Revenue | `LP.revenue` | Lấy nguyên giá trị |
| M-12 Impressions (LP) | `LP.impressions` | Lấy nguyên giá trị |
| M-13 eCPM | `LP.revenue`, `LP.impressions` | Tính lại theo 02 cho dòng tổng/khoảng ngày (BR-10). Theo ngày có thể dùng `LP.eCPM` để đối chiếu |
| M-14 Clicks | `LP.clicks` | Lấy nguyên giá trị |
| M-15 CTR | `LP.clicks`, `LP.impressions` | Tính theo 02 (BR-10) |
| M-16 Sessions (LP) | `LP.sessions` | Lấy nguyên giá trị |
| M-17 Engaged Sessions | `LP.engagedSessions` | Lấy nguyên giá trị |
| M-18 Impressions / Session | `LP.impressions`, `LP.sessions` | Tính theo 02 (BR-10) |
| M-19 Impressions / Engaged Session | `LP.impressions`, `LP.engagedSessions` | Tính theo 02 (BR-10) |
| M-20 Revenue / Active User | `LP.revenue`, `LP.activeUsers` | Tính theo 02 (BR-10) |
| M-21 Sessions / Active User (LP) | `LP.sessions`, `LP.activeUsers` | Tính theo 02 (BR-10) |
| M-22 Impressions / Active User (LP) | `LP.impressions`, `LP.activeUsers` | Tính theo 02 (BR-10) |
| M-23 Spent | `GA.metrics_cost_micros` (CampaignBasicStats; GeoStats khi lọc quốc gia) | `SUM(...) / 1e6`, nhóm theo `segments_date`, lọc campaign theo `campaign_id` (BR-07, BR-08) |
| M-24 Install / Ads conv. | `GA.metrics_conversions` | `SUM`, cùng bộ lọc với M-23 (Q-33) |
| M-25 CPI | M-23, M-24 | Theo 02 |
| M-26 Google Ads ROAS | `GA.metrics_conversions_value`, `GA.metrics_cost_micros` | Theo 02. Cost chia `1e6` |
| M-27 ROAS Dn | Doanh thu: `E.event_value_in_usd` của `ad_impression` và `in_app_purchase`, thuộc user có `first_open` ở ngày cohort; Spent: M-23 | Lấy doanh thu lũy kế tới `cohort_date + n` (theo `d7`), nhân `USD_VND_RATE`, chia M-23. Ghép campaign theo BR-09 |
| M-28 Engagement time | `param(engagement_time_msec)` của mọi event trong `E` | `SUM / 1000` ra giây, nhóm theo `d7`, chia M-01 |
| M-29 Session time | `param(engagement_time_msec)`, `param(ga_session_id)` | Phiên = cặp `(user_pseudo_id, ga_session_id)`; tổng thời gian / số phiên |
| M-30 Sessions / Active User (BQ) | `param(ga_session_id)` của `session_start` | Đếm distinct `(user_pseudo_id, ga_session_id)` theo `d7`, chia M-01 |
| M-31 Retention Dn | `first_open` (cohort) + `user_engagement` (quay lại) | User có `user_engagement` với `d7 = cohort_date + n` (BR-03) |
| M-32 Impressions (BQ) | Đếm event `ad_impression` trong `E` | Nhóm theo `d7` (Q-31) |
| M-33 Impressions / DAU | M-32, M-01 | Theo 02 |
| M-34 Opt-in | `ad_impression` với `param(ad_format)` = rewarded | Đếm distinct user, chia M-01 / M-04 (BR-11) |
| M-35 Frequency Show | `ad_impression` | Đếm event / đếm distinct user |
| M-36 First Open Users | `first_open` trong khoảng, `app_info.version` theo bộ lọc | Đếm distinct |
| M-37 Users Start Level (L) | `level_start` với `param(level) = L`, user thuộc cohort M-36 | Đếm distinct (Q-30) |
| M-38 Drop Before Level 1 | M-36, M-37(1) | Theo 02 |
| M-39 User Win Level (L) | `level_end` với `param(level) = L` và `param(success) = 1` | Đếm distinct (Q-30) |
| M-40, M-41 | M-37 | Theo 02 |
| M-42 Play/User (L) | `level_start` với `param(level) = L` | Đếm event / M-37(L) |
| M-43 Drop From Start To Win (L) | M-37, M-39 | Theo 02 |
| M-44 Win Rate (L) | `level_end` có `success = 1` và `level_start` với cùng L | Đếm event, theo 02 |
| M-45 P-rate (L) | `in_app_purchase` với `param(level) = L` | Đếm distinct user / M-37(L). Cần game gắn `level` vào event IAP (Q-30) |
| M-46, M-47 | `ad_impression`, rewarded, `param(level) = L` | Đếm distinct user / đếm event (BR-11) |
| M-48, M-49 | `ad_impression`, interstitial, `param(level) = L` | Đếm distinct user / đếm event (BR-11) |
| M-50 Doanh thu QC (L) | `event_value_in_usd` của `ad_impression` với `param(level) = L` | `SUM` (BR-07) |
| M-51 eCPM (L) | M-50 + đếm `ad_impression` ở L | Theo 02 |
| M-52 Doanh thu/User (L) | M-50, M-37 | Theo 02 |
| M-53, M-54 | `level_revive` với `param(level) = L` | Đếm distinct user / đếm event (Q-30) |
| M-55 Total IAP (L) | `in_app_purchase` với `param(level) = L` | Đếm event |
| M-56 Total Reward (L) | `ad_impression`, rewarded, `param(level) = L` | Đếm event |

---

## Business Rules

Quy tắc hiển thị R-01 → R-04 nằm ở [02-metrics.md](02-metrics.md#quy-ước). Các quy tắc dưới đây là phần xử lý dữ liệu.

- **BR-01. Cắt ngày theo UTC+7 (Q-11).** Với dữ liệu Firebase, ngày của event là `DATE(TIMESTAMP_MICROS(event_timestamp), "Asia/Ho_Chi_Minh")`. Không dùng `event_date`, vì cột này theo múi giờ property. Vì múi giờ property có thể khác UTC+7, phải quét rộng thêm 1 ngày ở mỗi đầu `_TABLE_SUFFIX` rồi lọc lại theo ngày UTC+7.
- **BR-02. Ngày của LevelPlay là UTC.** API không cho đổi múi giờ. Khối LevelPlay hiển thị theo ngày UTC và ghi chú "Ngày theo UTC" cạnh tiêu đề. Đường đối chiếu LevelPlay trên biểu đồ Active Users và Ad lệch 7 giờ so với số BigQuery. Đây là lệch đã biết, không sửa (Q-32).
- **BR-03. Retention và cohort.**
  - User thuộc cohort ngày `d` nếu có `first_open` vào ngày `d` (theo BR-01).
  - User "quay lại vào ngày thứ n" nếu có `user_engagement` vào đúng ngày `d + n` (Q-19).
  - Cohort chưa đủ n ngày thì hiển thị `—` (R-01).
- **BR-04. Dữ liệu còn có thể thay đổi.**
  - Firebase bổ sung event đến muộn tới 3 ngày. LevelPlay theo thông lệ điều chỉnh trong 1–2 ngày. Google Ads được lấy lại trong refresh window 7 ngày.
  - Ngày nằm trong 3 ngày gần nhất được đánh dấu "tạm tính" bằng tooltip.
  - Backend không cache vĩnh viễn số của các ngày này.
- **BR-05. Phạm vi quét BigQuery.**
  - Mọi truy vấn trên `events_*` phải lọc `_TABLE_SUFFIX BETWEEN start−1 AND end+1` và loại bảng intraday (`_TABLE_SUFFIX NOT LIKE 'intraday%'`).
  - Truy vấn Google Ads phải lọc theo `segments_date`.
  - Mục đích là giới hạn chi phí quét.
- **BR-06. Nguồn chuẩn (Q-01, Q-25).**
  - Thẻ KPI và các khối ngoài LevelPlay dùng BigQuery.
  - Số LevelPlay chỉ hiển thị trong khối LevelPlay và trên các đường nét đứt đối chiếu.
  - Không cộng hay trộn số của hai nguồn.
- **BR-07. Tiền tệ (R-04).**
  - Doanh thu trong BigQuery dùng `event_value_in_usd` (USD).
  - Chi phí Google Ads là `metrics_cost_micros / 1e6`, theo đơn vị tiền của tài khoản. Backend kiểm tra `customer_currency_code = 'VND'`. Nếu khác thì báo lỗi cấu hình, không tự quy đổi.
  - ROAS quy doanh thu USD sang VND bằng `USD_VND_RATE`.
- **BR-08. Quốc gia.** Ba nguồn ghi quốc gia ba cách: Firebase dùng tên tiếng Anh (`geo.country`), LevelPlay dùng mã ISO alpha-2, Google Ads dùng ID tiêu chí số. Dashboard quy tất cả về **mã ISO alpha-2** qua bảng tra:
  - Bảng tra tên quốc gia → ISO.
  - Bảng Geo Targets của Google Ads cho ID → ISO.
  - Hai bảng tra được lưu trong repo và cập nhật tay.
- **BR-09. Ghép campaign giữa Google Ads và Firebase (thông lệ).**
  - Doanh thu cohort của một campaign = doanh thu của user có `traffic_source.name` trùng `campaign_name` của Google Ads.
  - User không có `traffic_source` hoặc đến từ nguồn khác thì chỉ tính khi không lọc campaign.
  - Q-34 xác nhận cách ghép này.
- **BR-10. Chỉ số tỷ lệ của LevelPlay tính lại từ số gốc.**
  - Với dòng tổng và thẻ KPI, M-13, M-15, M-18 → M-22 được tính lại từ tổng các số gốc theo công thức ở 02.
  - Không lấy trung bình các tỷ lệ theo ngày.
  - Theo ngày, số tính lại có thể lệch nhẹ so với tỷ lệ API trả về do làm tròn. Dashboard dùng số tính lại.
- **BR-11. Chuẩn hóa loại quảng cáo.**
  - `ad_format` từ SDK được đưa về một trong `rewarded`, `interstitial`, `banner` hoặc `other` qua bảng tra (ví dụ `Rewarded Video` → `rewarded`).
  - Giá trị không có trong bảng tra được xếp vào `other` và ghi log cảnh báo.
- **BR-12. Khóa user.**
  - User được xác định bằng `user_pseudo_id`.
  - Cài lại app tạo ID mới, nên New Users có thể cao hơn số người thật. Đây là giới hạn đã biết của Firebase, không sửa.

---

## Câu hỏi mở

Xem [open-questions.md](open-questions.md): Q-29 (kiểm chứng với dữ liệu thật), Q-30 (event level/revive), Q-31 (`ad_impression` tự gửi), Q-32 (ngày UTC của LevelPlay), Q-33 (múi giờ và conversion Google Ads), Q-34 (ghép campaign).

## Tiêu chí hoàn thành

- [x] Mỗi bảng/phản hồi dashboard dùng có bảng cột (tên, kiểu, ý nghĩa, ví dụ, nullable).
- [x] Mỗi chỉ số M-01 → M-56 trong 02 có dòng ánh xạ.
- [x] Business Rules được đánh số và trỏ về câu hỏi tương ứng.
- [x] Có `samples/` (dữ liệu giả, tên file có `fake`).
- [ ] Schema, tên event/tham số và mẫu dữ liệu được thay bằng bản thật (Q-29, Q-30, Q-31).
