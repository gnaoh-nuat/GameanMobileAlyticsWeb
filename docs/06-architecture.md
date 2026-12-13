---
title: Architecture — Tech Stack, Data Flow, Security — TrainAway Analytics Dashboard
status: approved
owner: Chủ dự án (Q-15)
updated: 2026-12-13
depends_on: [03-data-sources.md, 04-data-dictionary.md, 05-design.md, open-questions.md]
---

# Architecture

Nguyên tắc chọn: **đơn giản, đồng bộ trực tiếp với MongoDB** (`train_away.event`) mà không qua tầng ETL trung gian gây lệch số liệu.

---

## Tech Stack

| Lớp | Lựa chọn | Lý do |
|---|---|---|
| Frontend | **React + Vite + TypeScript** (SPA), thư mục `apps/web` | Dashboard nội bộ một trang, chỉ gọi `/api/*`, không chứa secret |
| Backend | **Node.js LTS + Fastify + TypeScript**, thư mục `apps/api` | Kết nối MongoDB ở phía server nên secret không bao giờ tới trình duyệt; Fastify nhẹ và hỗ trợ `app.inject()` để test nhanh |
| Hợp đồng API | **`packages/contract`**: kiểu JSON phản hồi và schema tham số (zod), dùng chung cho `api` và `web` | Hai phía dùng chung một kiểu, lệch hợp đồng bị `tsc` bắt ngay |
| Repo | **Monorepo**, npm workspaces | Một repo gồm `packages/contract`, `apps/api`, `apps/web` |
| Biểu tượng | **lucide-react** | Bộ icon nét thống nhất theo `05-design.md` |
| Biểu đồ | **Apache ECharts** | Hỗ trợ nhiều lưới xếp chồng chung trục X, điểm rỗng ruột cho ngày tạm tính, chuyển theme sáng/tối |
| Bảng | **TanStack Table** | Hỗ trợ sắp xếp, ẩn cột và phân trang cho Detail Metrics by Level (F-11) |
| Nguồn dữ liệu | **MongoDB (`mongodb` official Node.js driver)**, `MongoClient` singleton | Truy vấn trực tiếp `train_away.event` bằng aggregation pipeline sử dụng index, pool nhỏ (`maxPoolSize: 8`) |
| Kiểm thử | Vitest (đơn vị, API), Playwright (E2E) | Xem `07-test-plan.md` |

---

## Sơ đồ luồng dữ liệu

```mermaid
flowchart LR
  MDB[(MongoDB<br/>train_away.event)]
  API["apps/api - Fastify<br/>MongoClient singleton (maxPoolSize=8)"]
  WEB["apps/web - React + Vite SPA"]
  USER[Người dùng / Trình duyệt]

  MDB <-- aggregation pipeline (indexed, UTC+7) --> API
  USER --> WEB
  WEB -- "GET /api/*" --> API
```

### Đồng bộ trực tiếp với MongoDB (`DATA_SOURCE=live`)

1. Backend giữ một `MongoClient` singleton ở cấp tiến trình (khởi tạo lazy khi có request đầu tiên, đóng sạch khi nhận `SIGINT`/`SIGTERM` hoặc `app.close()`).
2. Mỗi endpoint truy vấn trực tiếp `train_away.event` bằng các aggregation pipeline lọc theo `mongo_date` (±1 ngày) + `created_at` (theo biên ngày UTC+7) để tận dụng index `idx_mongo_date_event_name`.
3. `/api/meta` và metadata của các khối tự động đọc ngày mới nhất trong `train_away.event` để tính `today` (`latestDateVN + 1`) và `updatedAt` (timestamp `created_at` mới nhất). Khi DB có dữ liệu mới hoặc thay đổi, dashboard đồng bộ ngay lập tức mà không cần chạy job thủ công.
4. Chế độ `DATA_SOURCE=mock` sử dụng dữ liệu giả (`fake` theo seed hoặc `samples/sample_fake_events.json`) cùng đúng hình dạng `train_away.event` để chạy unit test, API test và E2E offline ổn định.

### API nội bộ

Mọi endpoint chỉ dùng `GET` và trả về JSON. Tham số `from` và `to` có dạng `YYYY-MM-DD` (ngày UTC+7, tối đa 366 ngày). Mỗi khối gọi endpoint riêng nên một khối lỗi không làm hỏng khối khác.

| Endpoint | Khối | Tham số thêm |
|---|---|---|
| `/api/health` | healthcheck | — |
| `/api/meta` | header + bộ lọc | — (`today`, `updatedAt`, `appVersions`, `dataSource`) |
| `/api/acquisition` | 1 | — |
| `/api/engagement` | 2 | — |
| `/api/retention` | 3 | — |
| `/api/ad` | 4 | — |
| `/api/level/overview`, `/api/level/detail` | 5 | `appVersion`, `page`, `pageSize` |

> Lưu ý hợp đồng `LevelRow`: API trả về đủ 8 trường (`level`, `startUsers`, `winUsers`, `retain`, `delta`, `playPerUser`, `dropStartToWin`, `winRate`), trong khi bảng Detail trên UI hiển thị 7 cột (`Level` + `M-37`, `M-40` → `M-44`).

Dạng phản hồi chung:

```json
{
  "updatedAt": "2026-10-27T23:59:55+07:00",
  "provisionalFrom": "2026-10-25",
  "kpi": { ... },
  "series": [
    { "id": "active_users", "points": [{ "date": "2026-10-21", "value": 117 }] }
  ],
  "sources": { "mongodb": "ok" }
}
```

- `value: null` nghĩa là không có dữ liệu (hiển thị "—", không vẽ điểm). `0` là số 0 thật.
- Mã lỗi trả về trình duyệt chỉ gồm 4 loại: `quota`, `network`, `config`, `unknown`. Không lộ connection string hay stack trace.

---

## Bảo mật

- **Secret chỉ ở backend:** `MONGODB_URI` nằm trong `apps/api/.env.local` (được `.gitignore`) hoặc biến môi trường / Secret Manager khi triển khai; không đưa vào `apps/web` hay biến `VITE_*`.
- **Chống injection:** tham số `from`/`to` kiểm tra định dạng ISO `YYYY-MM-DD` và giới hạn ≤ 366 ngày; `appVersion` kiểm tra qua `levelQuerySchema` (`zod`).
- **Header bảo mật:** mọi response gắn `X-Content-Type-Options: nosniff` và `Cache-Control: no-store`.

---

## Tiêu chí hoàn thành

- [x] Tech Stack và sơ đồ luồng dữ liệu phản ánh đúng kiến trúc hiện tại (MongoDB trực tiếp → Fastify → React).
- [x] Toàn bộ 8 endpoint trong `apps/api` khớp bảng API nội bộ và `packages/contract`.
- [x] Không có đường nào để secret tới frontend.
