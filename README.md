# TrainAway Analytics Dashboard

Dashboard nội bộ cho game TrainAway. Giai đoạn hiện tại chạy bằng **dữ liệu giả** (mock), chưa nối BigQuery, LevelPlay hay Google Ads.
Tài liệu dự án nằm trong [`docs/`](docs/); bắt đầu từ [`docs/01-scope-prd.md`](docs/01-scope-prd.md) và [`docs/06-architecture.md`](docs/06-architecture.md).

## Chạy trên máy

Cần Node 22 trở lên.

```powershell
npm install
```

```powershell
npm run dev
```

Mở http://localhost:5173. Lệnh này chạy 2 tiến trình: `api` (Fastify, cổng 3001) và `web` (Vite, cổng 5173, chuyển tiếp `/api` sang api).

```powershell
npm test
```

```powershell
npx playwright install chromium; npm run e2e
```

Nếu không muốn tải Chromium, chạy E2E bằng Edge có sẵn: `$env:PW_CHANNEL='msedge'; npm run e2e`.

Các lệnh khác: `npm run typecheck`, `npm run build` (ra `apps/api/dist` và `apps/web/dist`), `npm run fake:export -w @trainaway/api` (xuất dữ liệu giả ra `apps/api/fixtures/fake/` để xem bằng Excel).

## Cấu hình

Chép [`.env.example`](.env.example) thành `apps/api/.env.local` nếu cần đổi giá trị mặc định. Không commit file `.env*` có bí mật.

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `DATA_SOURCE` | `mock` | `live` chưa làm, gọi tới sẽ báo "Lỗi cấu hình nguồn dữ liệu" |
| `MOCK_DATASET` | `fake` | `fake`: dữ liệu giả 60 ngày sinh bằng seed. `samples`: đọc `samples/` (ít dữ liệu, dùng cho test số) |
| `MOCK_TODAY` | `2026-11-08` | "Hôm nay" của mock. Khoảng ngày mặc định là 7 ngày kết thúc hôm qua |
| `MOCK_FAIL` | trống | Giả lập lỗi, ví dụ `levelplay:quota,retention:network`. Khóa là tên nguồn (`bigquery`, `levelplay`, `googleads`) hoặc tên endpoint |

## Cấu trúc

```
packages/contract   kiểu JSON và schema tham số dùng chung cho api và web
apps/api            Fastify: route /api/*, lớp nguồn dữ liệu (mock | live), công thức chỉ số, business rule
apps/web            React + Vite: 7 khối, biểu đồ ECharts, bảng TanStack Table, xuất CSV
e2e                 Playwright, chạy trên api mock
```
