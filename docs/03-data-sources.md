---
title: Data Sources + API — TrainAway Analytics Dashboard
status: approved
updated: 2026-12-23
---

# Data Sources + API

Backend kết nối trực tiếp tới **một nguồn dữ liệu duy nhất** là MongoDB (`train_away.event`) bằng driver `mongodb` chính thức. Dữ liệu thật từ app Android (`com.CDIT.Train_Away`) trên Firebase (`train-away-dev`) được đồng bộ hằng ngày từ **BigQuery Sandbox (Daily Export)** sang MongoDB theo đúng **schema chuẩn Firebase**:

| Nguồn | Vai trò (`SourceName`) | Dùng cho khối | Cách lấy |
|---|---|---|---|
| MongoDB (`train_away.event`) | `mongodb` (Nguồn duy nhất của API) | Toàn bộ 5 khối (Acquisition, Engagement, Retention, Ad, Level Analysis) + `/api/meta` | Truy vấn trực tiếp qua `MongoClient` singleton (`maxPoolSize: 8`) bằng aggregation pipeline có sử dụng index |
| Firebase BigQuery Sandbox (`analytics_567613942.events_YYYYMMDD`) | Nguồn đồng bộ hằng ngày vào MongoDB | Nạp nhóm 10 event phân tích cốt lõi của app `com.CDIT.Train_Away` | Script `npm run sync:bq -w @trainaway/api` chạy hằng ngày qua GitHub Actions cron (upsert theo `event_id`) |

---

## Nguồn chính: MongoDB (`train_away.event`)

- **Loại:** NoSQL Document DB (`mongodb` official Node.js driver v7).
- **Database & Collection:** mặc định `train_away` / `event` (cấu hình qua `MONGODB_DB` / `MONGODB_RAW_DB` và `MONGODB_COLLECTION`). Bản sao lưu dữ liệu legacy gốc (schema cũ) được lưu tại `train_away.event_legacy`.
- **Dữ liệu sau migrate (23/12/2026):**
  - Toàn bộ `116,580` bản ghi cũ (`2026-10-21` → `2026-10-27` UTC+7, các phiên bản `0.1.0`..`1.9.0`) đã được chuẩn hóa sang schema Firebase (`source: "legacy_migrated"`), cùng định dạng với dữ liệu mới đồng bộ từ BigQuery (`source: "firebase_bq"`).
- **Index trên `train_away.event`:**
  - `uniq_event_id`: `{ event_id: 1 }` (`unique: true`)
  - `idx_event_date_event_name`: `{ event_date: 1, event_name: 1 }`
  - `idx_event_name_created_at`: `{ event_name: 1, created_at: 1 }`
  - `idx_user_pseudo_id_created_at`: `{ user_pseudo_id: 1, created_at: 1 }`
- **Múi giờ:** `created_at` lưu dạng ISODate (UTC). Mọi phép cắt ngày đều chuyển sang `Asia/Ho_Chi_Minh` (`+07:00`). Để tận dụng index `idx_event_date_event_name`, truy vấn lọc đồng thời `event_date` (nới rộng ±1 ngày) và `created_at` theo biên ngày `+07:00`.
- **Đồng bộ hằng ngày từ BigQuery Sandbox:**
  - Workflow `.github/workflows/sync-bigquery.yml` chạy `09:00 UTC+7` hằng ngày (`0 2 * * *`), quét 2 ngày gần nhất để bắt kịp độ trễ xuất bảng daily của BigQuery vùng US, lọc `app_info.id = com.CDIT.Train_Away` và nhóm 10 event cốt lõi, rồi `bulkWrite` upsert theo `event_id` (an toàn khi chạy lại nhiều lần).

---

## Credentials

**Không ghi giá trị trong tài liệu này hay trong code.** Giá trị chỉ nằm trong biến môi trường hoặc secret manager của nơi triển khai. File `apps/api/.env.local` không được commit.

| Biến môi trường | Dùng cho | Loại | Ai cấp | Quyền tối thiểu | Xoay khóa |
|---|---|---|---|---|---|
| `MONGODB_URI` (hỗ trợ dự phòng `MONGODB_RAW_URI`) | Chuỗi kết nối tới MongoDB cluster | **Bí mật** | Chủ hạ tầng / DBA | API web: `read`; Job sync/migrate: `readWrite` trên DB `train_away` | Xoay mật khẩu user DB định kỳ 90 ngày |
| `MONGODB_DB` (mặc định `train_away`, dự phòng `MONGODB_RAW_DB`) | Tên database chứa collection event | Cấu hình | Dev / DBA | — | — |
| `MONGODB_COLLECTION` (mặc định `event`) | Tên collection lưu sự kiện | Cấu hình | Dev / DBA | — | — |
| `MONGODB_MAX_POOL_SIZE` (mặc định `8`) | Giới hạn connection pool cho `MongoClient` | Cấu hình | Dev | — | — |
| `DATA_SOURCE` (`live` \| `mock`) | Chọn đọc MongoDB thật hay dữ liệu giả cho test | Cấu hình | Dev | — | — |
| `BQ_PROJECT_ID` / `BQ_DATASET` / `BQ_APP_ID` | Cấu hình đồng bộ BigQuery (`train-away-dev` / `analytics_567613942` / `com.CDIT.Train_Away`) | Cấu hình | Owner Firebase | — | — |
| `GOOGLE_APPLICATION_CREDENTIALS` hoặc `GCP_SA_KEY_JSON` | Khóa Service Account để job `sync:bq` đọc BigQuery | **Bí mật** | Owner GCP | `BigQuery Data Viewer` + `BigQuery Job User` | Xoay key định kỳ 90 ngày |

Quy tắc chung:
- Frontend không bao giờ kết nối thẳng MongoDB. Mọi truy vấn đi qua backend (`apps/api`).
- Log và phản hồi HTTP lỗi không in chuỗi kết nối hay thông tin kỹ thuật nội bộ.
