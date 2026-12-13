---
title: Data Sources + API — TrainAway Analytics Dashboard
status: approved
owner: Chủ dự án (Q-15)
updated: 2026-12-13
depends_on: [01-scope-prd.md, 02-metrics.md, open-questions.md]
---

# Data Sources + API

> **Trạng thái chung: đã chạy thử & kiểm chứng.** Backend kết nối trực tiếp tới MongoDB (`train_away.event`) bằng driver `mongodb` chính thức.

Dashboard sử dụng **một nguồn dữ liệu duy nhất**:

| Nguồn | Vai trò (`SourceName`) | Dùng cho khối | Cách lấy |
|---|---|---|---|
| MongoDB (`train_away.event`) | `mongodb` (Nguồn duy nhất) | Toàn bộ 5 khối (Acquisition, Engagement, Retention, Ad, Level Analysis) + `/api/meta` | Truy vấn trực tiếp qua `MongoClient` singleton (`maxPoolSize: 8`) bằng aggregation pipeline có sử dụng index |

---

## Nguồn chính: MongoDB (`train_away.event`)

- **Loại:** NoSQL Document DB (`mongodb` official Node.js driver v7).
- **Database & Collection:** mặc định `train_away` / `event` (cấu hình qua `MONGODB_DB` / `MONGODB_RAW_DB` và `MONGODB_COLLECTION`).
- **Dữ liệu hiện có (kiểm chứng ngày 13/12/2026):**
  - Tổng số bản ghi: `116,580` document.
  - Khoảng thời gian: `2026-10-20T19:00:41Z` đến `2026-10-27T16:59:55Z` (tức `2026-10-21` → `2026-10-27` theo UTC+7).
  - Các phiên bản app (`parameters.version`): `0.1.0`, `1.1.0`, `1.6.0`, `1.7.0`, `1.8.0`, `1.9.0`.
- **Index đang có trên `train_away.event`:**
  - `idx_mongo_date_event_name`: `{ mongo_date: 1, event_name: 1 }`
  - `idx_event_name_created_at`: `{ event_name: 1, created_at: 1 }`
  - `idx_audience_id_created_at`: `{ 'parameters.audience_id': 1, created_at: 1 }`
  - `uniq_event_id`: `{ event_id: 1 }` (`unique: true`)
- **Múi giờ:** `created_at` lưu dạng ISODate (UTC). Mọi phép cắt ngày đều chuyển sang `Asia/Ho_Chi_Minh` (`+07:00`). Để tận dụng index `idx_mongo_date_event_name`, truy vấn lọc đồng thời `mongo_date` (nới rộng ±1 ngày) và `created_at` theo biên ngày `+07:00`.
- **Đồng bộ theo thời gian thực với DB:** vì `apps/api` truy vấn trực tiếp `train_away.event` (không qua bảng ETL trung gian), mọi bản ghi mới được ghi vào MongoDB sẽ phản ánh ngay trên dashboard, với `today = addDays(latestDateVN, 1)` (ví dụ dữ liệu mới nhất ngày `2026-10-27` UTC+7 → `today = "2026-10-28"`), `updatedAt`, `appVersions` và số liệu 5 khối.
- **Trạng thái kiểm chứng:** đã chạy thử trên cluster thật.

---

## Nguồn ngoài chưa tích hợp (Ngoài phạm vi)

- **Các API quảng cáo và chi phí bên ngoài (mediation reporting, UA ad spend):** chưa có dữ liệu trong MongoDB và chưa nối API ngoài, nằm ngoài phạm vi hiện tại (`01-scope-prd.md`).

---

## Credentials

**Không ghi giá trị trong tài liệu này hay trong code.** Giá trị chỉ nằm trong biến môi trường hoặc secret manager của nơi triển khai. File `apps/api/.env.local` không được commit.

| Biến môi trường | Dùng cho | Loại | Ai cấp | Quyền tối thiểu | Xoay khóa |
|---|---|---|---|---|---|
| `MONGODB_URI` (hỗ trợ dự phòng `MONGODB_RAW_URI`) | Chuỗi kết nối tới MongoDB cluster | **Bí mật** | Chủ hạ tầng / DBA | **Chỉ đọc** (`read`) trên DB `train_away` (chỉ cần `readWrite` nếu chạy script `mongo:import-events`) | Xoay mật khẩu user DB định kỳ 90 ngày |
| `MONGODB_DB` (mặc định `train_away`, dự phòng `MONGODB_RAW_DB`) | Tên database chứa collection event | Cấu hình | Dev / DBA | — | — |
| `MONGODB_COLLECTION` (mặc định `event`) | Tên collection lưu sự kiện | Cấu hình | Dev / DBA | — | — |
| `MONGODB_MAX_POOL_SIZE` (mặc định `8`) | Giới hạn connection pool cho `MongoClient` | Cấu hình | Dev | — | — |
| `DATA_SOURCE` (`live` \| `mock`) | Chọn đọc MongoDB thật hay dữ liệu giả cho test/E2E | Cấu hình | Dev | — | — |

Quy tắc chung:
- Frontend không bao giờ kết nối thẳng MongoDB. Mọi truy vấn đi qua backend (`apps/api`).
- Log và phản hồi HTTP lỗi không in chuỗi kết nối hay thông tin kỹ thuật nội bộ.

---

## Câu hỏi mở

Xem [open-questions.md](open-questions.md). Không còn câu hỏi mở chặn triển khai cho nguồn MongoDB.

## Tiêu chí hoàn thành

- [x] Nguồn MongoDB có đầy đủ loại, schema/index, múi giờ và trạng thái kiểm chứng "đã chạy thử".
- [x] Credentials chỉ ghi tên biến môi trường. Không có giá trị bí mật trong file.
