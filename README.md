# TrainAway Analytics Dashboard

![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Driver%207-47A248?logo=mongodb&logoColor=white)

Web dashboard phân tích dữ liệu nội bộ cho game **TrainAway**, truy vấn trực tiếp dữ liệu sự kiện từ MongoDB (`train_away.event`) theo thời gian thực để theo dõi sức khỏe game, hành vi người chơi, quảng cáo in-game và cân bằng độ khó từng level.

---

## Tính năng chính

- **5 khối phân tích cốt lõi trên một trang thống nhất:**
  1. **Acquisition:** Active Users & New Users (Daily / Total và biểu đồ xu hướng theo ngày).
  2. **Engagement:** Engagement time, Session time, Sessions / Active User.
  3. **Retention:** Tỷ lệ giữ chân D1, D3, D7 theo ngày cohort.
  4. **Monetization – Ad:** Impressions, Opt-in, Impressions / DAU, Frequency Show (biểu đồ xếp chồng dùng chung trục X).
  5. **Level Analysis:** Tổng quan funnel level (First Open, Start Level 1, Drop Before Level 1, Retain & Win Rate) và bảng chi tiết theo từng level kèm lọc phiên bản app, sắp xếp, ẩn/hiện cột, phân trang, **heat map** và **xuất CSV (UTF-8 BOM)**.
- **Trải nghiệm người dùng:** Chọn khoảng ngày toàn trang theo **UTC+7** đồng bộ qua URL, tooltip giải thích cho từng chỉ số, giao diện **Sáng / Tối** (Warm Paper & Terracotta) và **responsive** từ mobile đến màn hình rộng (`390px` → `1920px+`).
- **2 chế độ dữ liệu:** `live` (đọc trực tiếp MongoDB `train_away.event`) và `mock` (dữ liệu giả theo seed / file mẫu phục vụ phát triển và kiểm thử offline).

---

## Công nghệ sử dụng

| Lớp | Công nghệ |
|---|---|
| **Frontend** | React 19, Vite 8, TypeScript, Apache ECharts 6, TanStack Table 8, Lucide React |
| **Backend** | Node.js (≥ 22), Fastify 5, TypeScript, Zod 4 |
| **Database** | MongoDB (`mongodb` official Node.js driver v7, `MongoClient` singleton) |
| **Monorepo & Contract** | npm workspaces (`packages/contract` chia sẻ type & schema giữa API và Web) |
| **Kiểm thử** | Vitest 5 (Unit & API test) |

---

## Kiến trúc tổng quan

```mermaid
flowchart LR
  MDB[(MongoDB<br/>train_away.event)]
  API["apps/api — Fastify<br/>Aggregation Pipeline (UTC+7)"]
  WEB["apps/web — React + Vite SPA"]
  USER[Trình duyệt]

  MDB <--> API
  USER --> WEB
  WEB -- "GET /api/*" --> API
```

Mọi truy vấn MongoDB đều đi qua backend (`apps/api`); trình duyệt chỉ gọi `/api/*` và không bao giờ tiếp xúc với thông tin kết nối cơ sở dữ liệu.

---

## Cài đặt & Chạy trên máy

### 1. Yêu cầu môi trường

- **Node.js** `>= 22` và **npm** đi kèm.

### 2. Cài đặt dependencies

```powershell
git clone https://github.com/gnaoh-nuat/GameanMobileAlyticsWeb.git
cd GameanMobileAlyticsWeb
npm install
```

### 3. Cấu hình biến môi trường

Sao chép file mẫu [`.env.example`](.env.example) thành `apps/api/.env.local`:

```powershell
Copy-Item .env.example apps/api/.env.local
```

- **Chạy với MongoDB thật:** đặt `DATA_SOURCE=live` và điền `MONGODB_URI` trong `apps/api/.env.local`.
- **Chạy thử ngay không cần DB:** đặt `DATA_SOURCE=mock` (dùng dữ liệu giả 60 ngày sinh theo seed).

> [!NOTE]
> Không commit file `apps/api/.env.local` hay bất kỳ chuỗi kết nối chứa mật khẩu nào lên Git.

### 4. Khởi động môi trường phát triển

```powershell
npm run dev
```

Truy cập **http://localhost:5173**. Lệnh trên chạy song song 2 tiến trình:
- `api`: Fastify server tại `http://localhost:3001`
- `web`: Vite dev server tại `http://localhost:5173` (proxy `/api` sang cổng `3001`)

---

## Biến môi trường

| Biến | Mặc định | Mô tả |
|---|---|---|
| `DATA_SOURCE` | `mock` | `live` (đọc trực tiếp MongoDB) hoặc `mock` (dữ liệu giả cho dev/test) |
| `PORT` | `3001` | Cổng chạy Fastify API server |
| `MONGODB_URI` | *(trống)* | Chuỗi kết nối MongoDB (hỗ trợ dự phòng `MONGODB_RAW_URI`) |
| `MONGODB_DB` | `train_away` | Tên database MongoDB (hỗ trợ dự phòng `MONGODB_RAW_DB`) |
| `MONGODB_COLLECTION` | `event` | Tên collection sự kiện |
| `MONGODB_MAX_POOL_SIZE` | `8` | Giới hạn connection pool của `MongoClient` |
| `MOCK_DATASET` | `fake` | `fake`: dữ liệu giả 60 ngày sinh theo seed; `samples`: đọc `samples/sample_fake_events.json` |
| `MOCK_TODAY` | `2026-11-08` | Mốc ngày "hôm nay" khi chạy chế độ `mock` |
| `MOCK_FAIL` | *(trống)* | Giả lập lỗi ở chế độ `mock` (ví dụ `mongodb:network`, `retention:network`) |

---

## Các lệnh thường dùng

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Chạy đồng thời API (`:3001`) và Web (`:5173`) ở chế độ development |
| `npm run build` | Build production cho `@trainaway/api` (`apps/api/dist`) và `@trainaway/web` (`apps/web/dist`) |
| `npm run typecheck` | Kiểm tra kiểu TypeScript trên toàn bộ workspace |
| `npm test` | Chạy unit test & API test (Vitest) trên cả 3 workspace |

---

## API Endpoints

Mọi endpoint sử dụng phương thức `GET`, trả về JSON theo hợp đồng trong `packages/contract` và nhận tham số `from`, `to` (`YYYY-MM-DD`, UTC+7, tối đa 366 ngày):

| Endpoint | Mô tả | Tham số bổ sung |
|---|---|---|
| `GET /api/health` | Kiểm tra trạng thái server | — |
| `GET /api/meta` | Metadata toàn trang (`today`, `updatedAt`, `appVersions`, `dataSource`) | — |
| `GET /api/acquisition` | Số liệu & chuỗi ngày khối Acquisition | — |
| `GET /api/engagement` | Số liệu & chuỗi ngày khối Engagement | — |
| `GET /api/retention` | Tỷ lệ Retention D1, D3, D7 theo ngày cohort | — |
| `GET /api/ad` | Số liệu & chuỗi ngày khối Monetization – Ad | — |
| `GET /api/level/overview` | 3 thẻ KPI & 2 biểu đồ tổng quan Level Analysis | `appVersion` |
| `GET /api/level/detail` | Dữ liệu bảng chi tiết theo từng level (có phân trang) | `appVersion`, `page`, `pageSize` |

---

## Cấu trúc thư mục

```text
.
├── apps/
│   ├── api/                # Fastify backend: /api/* routes, MongoDB live & mock adapters, công thức chỉ số
│   └── web/                # React + Vite frontend: 5 khối dashboard, ECharts, TanStack Table, xuất CSV
├── packages/
│   └── contract/           # Kiểu JSON phản hồi & Zod schema tham số dùng chung cho api và web
├── samples/                # Dữ liệu giả mẫu phục vụ kiểm thử offline
├── docs/                   # Bộ tài liệu đặc tả, thiết kế, kiến trúc và kiểm chứng dự án
├── .env.example            # Mẫu cấu hình biến môi trường
└── package.json            # Cấu hình npm workspaces và scripts dùng chung
```

---

## Tài liệu dự án

Xem bản **Tóm tắt điều hành (Executive Summary)** tại [`docs/README.md`](docs/README.md) hoặc đi thẳng tới từng tài liệu:

| Tài liệu | Nội dung |
|---|---|
| [`docs/01-scope-prd.md`](docs/01-scope-prd.md) | Phạm vi, mục tiêu, người dùng, chức năng và User Stories |
| [`docs/02-metrics.md`](docs/02-metrics.md) | Định nghĩa & công thức chuẩn của 23 chỉ số |
| [`docs/03-data-sources.md`](docs/03-data-sources.md) | Nguồn dữ liệu MongoDB, index và quản lý cấu hình |
| [`docs/04-data-dictionary.md`](docs/04-data-dictionary.md) | Schema thực tế `train_away.event` & Business Rules |
| [`docs/05-design.md`](docs/05-design.md) | Bố cục wireframe, Design System sáng/tối và responsive |
| [`docs/06-architecture.md`](docs/06-architecture.md) | Kiến trúc hệ thống, luồng dữ liệu, API và bảo mật |
| [`docs/07-test-plan.md`](docs/07-test-plan.md) | Kế hoạch kiểm thử và kết quả đối chiếu dữ liệu thật |
