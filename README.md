# TrainAway Analytics Dashboard

Dashboard nội bộ cho game **TrainAway**, đọc trực tiếp dữ liệu sự kiện từ MongoDB (`train_away.event`).

## Tài liệu dự án

Xem bản tóm tắt điều hành và mục lục đầy đủ tại [`docs/README.md`](docs/README.md):

- [`docs/01-scope-prd.md`](docs/01-scope-prd.md) — Phạm vi, mục tiêu & yêu cầu sản phẩm (PRD)
- [`docs/02-metrics.md`](docs/02-metrics.md) — Định nghĩa & công thức 23 chỉ số
- [`docs/03-data-sources.md`](docs/03-data-sources.md) — Nguồn dữ liệu MongoDB & cấu hình kết nối
- [`docs/04-data-dictionary.md`](docs/04-data-dictionary.md) — Schema sự kiện & quy tắc nghiệp vụ
- [`docs/05-design.md`](docs/05-design.md) — Thiết kế giao diện & Design System
- [`docs/06-architecture.md`](docs/06-architecture.md) — Kiến trúc hệ thống, API & bảo mật
- [`docs/07-test-plan.md`](docs/07-test-plan.md) — Kế hoạch kiểm thử & kết quả đối chiếu dữ liệu thật

## Chạy trên máy

Cần Node 22 trở lên.

```powershell
npm install
```

```powershell
npm run dev
```

Mở http://localhost:5173. Lệnh này chạy 2 tiến trình: `api` (Fastify, cổng 3001) và `web` (Vite, cổng 5173, chuyển tiếp `/api` sang `api`).

```powershell
npm test
```

```powershell
npx playwright install chromium; npm run e2e
```

Nếu không muốn tải Chromium, chạy E2E bằng Edge có sẵn: `$env:PW_CHANNEL='msedge'; npm run e2e`.

Các lệnh khác: `npm run typecheck`, `npm run build` (ra `apps/api/dist` và `apps/web/dist`), `npm run fake:export -w @trainaway/api` (xuất dữ liệu giả ra `apps/api/fixtures/fake/fake_events.json`).

## Cấu hình

Chép [`.env.example`](.env.example) thành `apps/api/.env.local` và điền `MONGODB_URI`. Không commit file `.env*` có bí mật.

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `DATA_SOURCE` | `mock` (đặt `live` trong `.env.local` để nối MongoDB thật) | `live`: đọc trực tiếp `train_away.event`; `mock`: dữ liệu giả cho test/E2E |
| `MONGODB_URI` | trống | Chuỗi kết nối MongoDB (hỗ trợ dự phòng `MONGODB_RAW_URI`) |
| `MONGODB_DB` | `train_away` | Tên database MongoDB (hỗ trợ dự phòng `MONGODB_RAW_DB`) |
| `MONGODB_COLLECTION` | `event` | Tên collection sự kiện |
| `MONGODB_MAX_POOL_SIZE` | `8` | Giới hạn connection pool của `MongoClient` |
| `MOCK_DATASET` | `fake` | `fake`: dữ liệu giả 60 ngày sinh bằng seed; `samples`: đọc `samples/sample_fake_events.json` |
| `MOCK_TODAY` | `2026-11-08` | "Hôm nay" của chế độ mock |
| `MOCK_FAIL` | trống | Giả lập lỗi ở chế độ mock, ví dụ `mongodb:network` hoặc `retention:network` |

## Cấu trúc

```text
packages/contract   kiểu JSON và schema tham số dùng chung cho api và web
apps/api            Fastify: route /api/*, adapter MongoDB live & mock, công thức chỉ số
apps/web            React + Vite: 5 khối (Acquisition, Engagement, Retention, Ad, Level), ECharts, TanStack Table, xuất CSV
e2e                 Playwright, chạy trên api mock
```
