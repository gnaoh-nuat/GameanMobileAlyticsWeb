---
title: Data Sources + API — TrainAway Analytics Dashboard
status: draft
owner: Chủ dự án (Q-15)
updated: 2026-12-08
depends_on: [01-scope-prd.md, 02-metrics.md, open-questions.md]
---

# Data Sources + API

> **Trạng thái chung: chưa kiểm chứng.** Ngày 07/12/2026 người dùng xác nhận chưa có quyền truy cập BigQuery, LevelPlay và Google Ads. Vì vậy Agent chưa chạy truy vấn nào. Nội dung trong file lấy từ tài liệu chính thức (link và ngày đọc ghi ở từng mục). Phần kiểm chứng với dữ liệu thật để lại cho Q-29.

Dashboard có 3 nguồn dữ liệu:

| Nguồn | Dùng cho khối | Cách lấy |
|---|---|---|
| BigQuery: Firebase Analytics export | Acquisition, Engagement, Retention, Ad, Level Analysis, doanh thu cohort trong UA | Truy vấn SQL |
| LevelPlay Reporting API | Khối LevelPlay theo ngày, đường đối chiếu Active Users và Impressions | REST API |
| BigQuery: Google Ads qua Data Transfer Service | Spent, Install, Google Ads ROAS trong UA Cohort | Truy vấn SQL |

---

## Nguồn 1: BigQuery — Firebase Analytics export

- **Loại:** SQL (BigQuery).
- **Tài liệu gốc (đọc ngày 07/12/2026):**
  - BigQuery Export schema: https://support.google.com/analytics/answer/7029846
  - Firebase BigQuery export: https://firebase.google.com/docs/projects/bigquery-export
  - Liên kết BigQuery với Firebase: https://support.google.com/firebase/answer/6318765
  - Event tự động thu thập: https://support.google.com/analytics/answer/9234069
- **Xác thực:** service account của Google Cloud, chỉ dùng ở backend. Biến môi trường xem mục [Credentials](#credentials).
- **Giới hạn / quota:**
  - Export hằng ngày giới hạn **1 triệu event mỗi ngày** với property thường; GA 360 không giới hạn. Có thể lọc event để giảm số lượng.
  - Nếu dùng BigQuery sandbox (gói Spark miễn phí): không có bảng intraday và có thêm giới hạn khác. Cần gói Blaze để dùng BigQuery đầy đủ.
  - Chi phí truy vấn tính theo dung lượng quét. Truy vấn phải luôn giới hạn theo `_TABLE_SUFFIX` (xem BR-05 trong `04`).
- **Độ trễ dữ liệu:**
  - Bảng `events_YYYYMMDD` được tạo mỗi ngày một lần. Google không cam kết giờ cố định và khuyên không nên lên lịch xử lý theo giờ cụ thể.
  - Event đến muộn vẫn được ghi bổ sung vào bảng của ngày đó **trong tối đa 3 ngày**. Sau 3 ngày thì bị bỏ.
  - Vì vậy số của 3 ngày gần nhất có thể còn thay đổi (BR-04).
- **Múi giờ:**
  - `event_date` theo **múi giờ đăng ký của app** (property).
  - `event_timestamp` là micro giây theo **UTC**.
  - Dashboard cắt ngày theo UTC+7 (Q-11) nên phải tính ngày từ `event_timestamp` (BR-01).
- **Bảng chính:**
  - Dataset `analytics_<property_id>`.
  - Bảng `events_YYYYMMDD` (hằng ngày) và `events_intraday_YYYYMMDD` (streaming, bị xóa khi bảng ngày hoàn tất). Dashboard chỉ đọc `events_*` không có intraday (A-02: không cần realtime).
- **Lưu ý quan trọng từ tài liệu:**
  - `app_remove` **chỉ có trên Android** (khớp Q-20).
  - Event `ad_impression` **tự động** (từ AdMob/Ad Manager) **không được export sang BigQuery**. Game dùng LevelPlay nên số impression và doanh thu quảng cáo trong BigQuery chỉ có khi **game tự gửi event** `ad_impression` (thường làm trong callback impression data của LevelPlay SDK). Event tự gửi thì được export bình thường. Cần dev xác nhận game có gửi event này và gửi những tham số nào (Q-31). Đây là điều kiện cho M-32 → M-35, M-46 → M-52, M-56 và doanh thu quảng cáo trong M-27.
  - `in_app_purchase` là event tự động, có `value`, `currency`, `product_id`, `price`, `quantity`. Gửi cả tự động lẫn thủ công có thể bị trùng.
  - `level_start` / `level_end` và event revive không phải event tự động, do game tự định nghĩa (Q-30).
- **Trạng thái kiểm chứng:** chưa kiểm chứng.

---

## Nguồn 2: LevelPlay Reporting API

- **Loại:** REST API.
- **Tài liệu gốc (đọc ngày 07/12/2026):**
  - Reporting API: https://docs.unity.com/en-us/grow/levelplay/platform/api/reporting
  - Authentication: https://docs.unity.com/en-us/grow/levelplay/platform/api/authentication
  - Link cũ `developers.is.com/...` hiện chuyển hướng sang docs.unity.com.
  - Tài liệu ghi các phiên bản API cũ ngừng hỗ trợ từ 15/08/2025. Dashboard dùng **v1** của LevelPlay Reporting API.
- **Xác thực:**
  1. Gọi `GET https://platform.ironsrc.com/partners/publisher/auth` với header `secretkey` và `refreshToken`. Hai giá trị lấy ở mục "My Account" trên LevelPlay, lưu trong biến môi trường.
  2. API trả về bearer token dạng text, **hết hạn sau 24 giờ**. Backend lưu token trong bộ nhớ và lấy lại khi hết hạn.
  3. Gửi kèm `Authorization: Bearer <token>` ở các lần gọi sau.
- **Endpoint:** `GET https://platform.ironsrc.com/levelPlay/reporting/v1`
- **Tham số:**
  - Bắt buộc: `startDate`, `endDate` dạng `YYYY-MM-DD`, **theo UTC**.
  - Lọc: `appKey`, `country` (ISO 3166-1 alpha-2), `adFormat` (`rewarded`, `interstitial`, `banner`, `offerwall`), `adNetwork`, `platform` (`android`, `ios`) và một số khác.
  - `metrics`: danh sách cách nhau bằng dấu phẩy, mặc định lấy tất cả.
  - `breakdowns`: mặc định `date`. Có thêm `app`, `platform`, `adFormat`, `country`, `appVersion`...
  - Phân trang: `page` (mặc định 1), `resultsPerPage` (mặc định 5000).
- **Metric dashboard dùng** (tên chính xác theo tài liệu): `revenue`, `impressions`, `eCPM`, `clicks`, `clickThroughRate`, `sessions`, `engagedSessions`, `impressionsPerSession`, `impressionPerEngagedSessions`, `activeUsers`, `revenuePerActiveUser`, `sessionsPerActiveUser`, `impressionsPerActiveUser`. Đủ cho cả 13 cột của khối LevelPlay (M-11 → M-22). Ánh xạ chi tiết ở `04-data-dictionary.md`.
- **Ví dụ gọi:** `.../levelPlay/reporting/v1?startDate=2026-11-01&endDate=2026-11-07&appKey=<LEVELPLAY_APP_KEY>&metrics=revenue,impressions,activeUsers&breakdowns=date`
- **Ví dụ phản hồi (rút gọn theo tài liệu):**
  ```json
  {"data":[{"date":"2026-11-01","revenue":12.34,"impressions":1500,"activeUsers":800}],"page":1,"pageSize":1,"totalResults":1}
  ```
- **Giới hạn / quota:** 8,000 request mỗi giờ.
- **Độ trễ dữ liệu:** tài liệu không ghi. Theo thông lệ, cập nhật dữ liệu hôm qua sau vài giờ và điều chỉnh tiếp trong 1–2 ngày (BR-04). Chưa kiểm chứng.
- **Múi giờ:** ngày theo **UTC**. API không có tham số múi giờ nên **không quy được về UTC+7**. Xem BR-02 và Q-32.
- **Đơn vị tiền:** tài liệu không ghi. Theo thông lệ là USD (R-04). Chưa kiểm chứng.
- **Định nghĩa `engagedSessions`:** tài liệu Reporting API chỉ ghi tên metric, chưa có định nghĩa. Q-10 vẫn theo thông lệ.
- **Trạng thái kiểm chứng:** chưa kiểm chứng.

---

## Nguồn 3: BigQuery — Google Ads qua Data Transfer Service

- **Loại:** SQL (BigQuery). Dữ liệu được BigQuery Data Transfer Service (DTS) chép từ Google Ads sang.
- **Tài liệu gốc (đọc ngày 07/12/2026):**
  - Google Ads transfer: https://cloud.google.com/bigquery/docs/google-ads-transfer
  - Bảng và cột: https://cloud.google.com/bigquery/docs/google-ads-transformation
  - Hai link trên hiện chuyển hướng sang `docs.cloud.google.com`.
  - Connector dùng Google Ads API v26.
- **Xác thực:**
  - **Thiết lập transfer** (làm một lần): người thiết lập cần quyền BigQuery Admin (`roles/bigquery.admin`) trên project, và quyền đọc tài khoản Google Ads (Customer ID hoặc MCC).
  - **Dashboard chỉ đọc bảng**, dùng chung service account với Nguồn 1. Không cần key Google Ads riêng.
- **Giới hạn / quota:** transfer chạy tối đa 1 lần mỗi 24 giờ. Mỗi MCC tối đa 8,000 Customer ID.
- **Độ trễ dữ liệu:**
  - Transfer chạy hằng ngày.
  - Mỗi lần chạy lấy lại dữ liệu của N ngày gần nhất. N là "refresh window", từ 1 đến 30, mặc định 7. Nên đặt **7** để số chi phí ổn định cùng lúc với ROAS D7.
  - Mỗi lần chạy lại một ngày sẽ ghi đè phân vùng của ngày đó.
  - Bảng thuộc tính (ví dụ `Campaign`) chỉ chụp một lần mỗi ngày.
- **Múi giờ:** `segments_date` không ghi múi giờ. Bảng `Customer` có `customer_time_zone`, là múi giờ của tài khoản quảng cáo. Ngày của Google Ads được hiểu theo múi giờ tài khoản và cần xác nhận tài khoản đặt `Asia/Ho_Chi_Minh` (UTC+7) (Q-33).
- **Bảng chính** (`<customer_id>` là Google Ads Customer ID):
  - `p_ads_CampaignBasicStats_<customer_id>`: chi phí, conversion và conversion value theo campaign và ngày.
  - `p_ads_Campaign_<customer_id>`: tên campaign.
  - `p_ads_GeoStats_<customer_id>`: số liệu theo quốc gia. Quốc gia là **ID tiêu chí số** (`geographic_view_country_criterion_id`), không phải mã quốc gia. Cần bảng tra Geo Targets của Google Ads để đổi ID sang tên/mã quốc gia (BR-08).
  - `p_ads_Customer_<customer_id>`: đơn vị tiền (`customer_currency_code`) và múi giờ.
  - Mỗi bảng có view cùng tên không có tiền tố `p_ads_`.
  - Tài liệu không nhất quán về cột phân vùng: có chỗ ghi `_PARTITIONTIME`, có chỗ dùng `_DATA_DATE`. Cần kiểm tra trên bảng thật (Q-29).
- **Lưu ý quan trọng từ tài liệu:**
  - Chi phí là `metrics_cost_micros`, đơn vị micro: 1,000,000 = 1 đơn vị tiền của tài khoản.
  - **Không có cột "install" riêng.** Install chỉ có thể lấy từ `metrics_conversions`, với điều kiện conversion action của chiến dịch app được cấu hình là lượt cài (Q-21, Q-33).
- **Trạng thái kiểm chứng:** chưa kiểm chứng. Câu trả lời Q-04 (Google Ads qua DTS) vẫn là thông lệ cho tới khi người dùng xác nhận đã bật transfer.

---

## Chênh lệch giữa các nguồn

| Chủ đề | BigQuery (Firebase) | LevelPlay | Google Ads (DTS) | Cách xử lý |
|---|---|---|---|---|
| Múi giờ của ngày | Tính lại từ `event_timestamp` theo UTC+7 | UTC, không đổi được | Múi giờ tài khoản Ads | BR-01, BR-02, Q-32, Q-33 |
| Active Users | User có `user_engagement` (M-01) | `activeUsers`, theo định nghĩa riêng của LevelPlay | — | Số sẽ không khớp tuyệt đối. BQ là chuẩn (Q-01), LP chỉ để đối chiếu |
| Impressions | Event `ad_impression` do game tự gửi (Q-31) | `impressions` của mediation | — | BQ là chuẩn (Q-25). Lệch lớn hơn khoảng 10% là dấu hiệu game gửi thiếu event |
| Dữ liệu còn thay đổi | Tối đa 3 ngày | Chưa rõ, thông lệ 1–2 ngày | Lấy lại trong refresh window (7 ngày) | BR-04 |
| Đơn vị tiền | USD (`value` + `currency`, `event_value_in_usd`) | USD (thông lệ) | Tiền của tài khoản (VND theo R-04) | R-04, BR-07 |

---

## Credentials

**Không ghi giá trị trong tài liệu này hay trong code.** Giá trị chỉ nằm trong biến môi trường hoặc secret manager của nơi triển khai (giai đoạn 6). File `.env` không được commit.

| Biến môi trường | Dùng cho | Loại | Ai cấp | Quyền tối thiểu | Xoay khóa |
|---|---|---|---|---|---|
| `GOOGLE_APPLICATION_CREDENTIALS` | Đường dẫn file JSON service account (Nguồn 1 và 3) | **Bí mật** | Chủ project Google Cloud | `BigQuery Data Viewer` trên 2 dataset + `BigQuery Job User` trên project | Tạo key mới, đổi file, xóa key cũ mỗi 90 ngày hoặc khi có người rời team |
| `GCP_PROJECT_ID` | Project chạy truy vấn | Cấu hình | Chủ project Google Cloud | — | — |
| `BQ_DATASET_ANALYTICS` | Dataset Firebase export (`analytics_<property_id>`) | Cấu hình | Dev | — | — |
| `BQ_DATASET_ADS` | Dataset chứa bảng Google Ads DTS | Cấu hình | Người thiết lập transfer | — | — |
| `GOOGLE_ADS_CUSTOMER_ID` | Hậu tố tên bảng `p_ads_*_<customer_id>` | Cấu hình | Người chạy UA | — | — |
| `LEVELPLAY_SECRET_KEY` | Header `secretkey` khi lấy token | **Bí mật** | Chủ tài khoản LevelPlay ("My Account") | Tài khoản chỉ cần quyền xem báo cáo, nếu LevelPlay cho phân quyền | Tạo lại trên LevelPlay, cập nhật biến, khởi động lại backend |
| `LEVELPLAY_REFRESH_TOKEN` | Header `refreshToken` khi lấy token | **Bí mật** | Chủ tài khoản LevelPlay | như trên | như trên |
| `LEVELPLAY_APP_KEY` | Tham số `appKey` để lọc đúng app TrainAway | Cấu hình | Dev | — | — |
| `USD_VND_RATE` | Tỷ giá quy đổi cho ROAS (R-04, Q-27) | Cấu hình | Người vận hành | — | Cập nhật tay đầu mỗi tháng |

Quy tắc chung:
- Frontend không bao giờ gọi thẳng BigQuery hay LevelPlay. Mọi truy vấn đi qua backend.
- Bearer token của LevelPlay chỉ nằm trong bộ nhớ backend, không ghi vào log.
- Log không in giá trị của biến **Bí mật**.
- Trên dịch vụ `api` và job (Cloud Run), các biến **Bí mật** lấy từ Secret Manager, và BigQuery dùng service account gắn với dịch vụ, nên không cần `GOOGLE_APPLICATION_CREDENTIALS`. Chi tiết ở [06-architecture.md](06-architecture.md#bảo-mật).

---

## Câu hỏi mở

Xem [open-questions.md](open-questions.md):
- Q-29: kiểm chứng với dữ liệu thật khi có quyền truy cập.
- Q-30: tên event và tham số level/revive.
- Q-31: game có tự gửi `ad_impression` không.
- Q-32: khối LevelPlay dùng ngày UTC.
- Q-33: múi giờ tài khoản Google Ads và conversion là install.

## Tiêu chí hoàn thành

- [x] Mỗi nguồn có loại, tài liệu gốc kèm ngày đọc, cách xác thực, quota, độ trễ, múi giờ và bảng/endpoint chính.
- [x] Mỗi nguồn có trạng thái kiểm chứng rõ ràng (hiện tại cả 3 nguồn đều chưa kiểm chứng).
- [x] Credentials chỉ ghi tên biến môi trường. Không có giá trị bí mật trong file.
- [ ] Chạy thử truy vấn chỉ đọc và gọi thử API sau khi có quyền truy cập, rồi đổi trạng thái sang "đã chạy thử" (Q-29).
