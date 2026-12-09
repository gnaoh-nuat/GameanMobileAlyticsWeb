---
title: Architecture — Tech Stack, Data Flow, Security — TrainAway Analytics Dashboard
status: draft
owner: Chủ dự án (Q-15)
updated: 2026-12-08
depends_on: [03-data-sources.md, 04-data-dictionary.md, 05-design.md, open-questions.md]
---

# Architecture

Nguyên tắc chọn: **giải pháp đơn giản nhất đủ dùng** cho một game, một team nhỏ, xem hằng tuần, dữ liệu cập nhật theo ngày (A-02).

**Quyết định của người dùng (07/12/2026):**
- Đăng nhập bằng tài khoản Google. Chỉ email có trong danh sách mới vào được, và chỉ có một mức quyền (giữ nguyên Q-16).
- Nơi chạy web **chưa chốt**. Tài liệu này viết theo Google Cloud Run (Q-36).

**Quyết định của người dùng (08/12/2026, Q-38):**
- **D-04:** tách backend và frontend.
  - Backend: Node + Fastify (TypeScript).
  - Frontend: React + Vite (SPA).
  - Một monorepo gồm `apps/api`, `apps/web` và `packages/contract`.
  - Khi triển khai: một domain, đi qua một HTTPS Load Balancer có IAP. `/api/*` được chuyển tới dịch vụ api, các đường dẫn còn lại tới dịch vụ web.

---

## Tech Stack

| Lớp | Lựa chọn | Lý do |
|---|---|---|
| Frontend | **React + Vite + TypeScript** (SPA), thư mục `apps/web` | Dashboard nội bộ một trang, không cần SSR. Build ra file tĩnh. Chỉ gọi `/api/*`, không chứa secret (D-04) |
| Backend | **Node.js LTS + Fastify + TypeScript**, thư mục `apps/api` | Chạy phía server nên secret không bao giờ tới trình duyệt. Fastify nhẹ, có `inject` để test route không cần mở cổng. Thư viện BigQuery chính thức có cho Node |
| Hợp đồng API | **`packages/contract`**: kiểu JSON phản hồi và schema tham số (zod), dùng chung cho api và web | Hai phía dùng cùng một kiểu, nên lệch hợp đồng bị `tsc` bắt ngay. TypeScript giúp bắt lỗi kiểu dữ liệu, ví dụ nhầm `null` với `0` (R-02) |
| Repo | **Monorepo**, npm workspaces | Một repo, một lần review. Mỗi app build và deploy riêng. Dùng bản ổn định mới nhất của các thư viện khi bắt đầu code |
| Biểu tượng | **lucide-react** | Bộ icon nét 16px thống nhất theo 05 |
| Biểu đồ | **Apache ECharts** | Có sẵn nét đứt, đường dóng trong tooltip, nhiều lưới dùng chung trục X (cho biểu đồ xếp chồng, Q-35), chuyển theme sáng/tối và chế độ "xem dữ liệu" dạng bảng (05) |
| Bảng | **TanStack Table** | Có sẵn sắp xếp, ẩn cột và phân trang (F-11). Không áp sẵn giao diện, nên tự tô heat map theo 05 được |
| Đọc BigQuery | Thư viện `@google-cloud/bigquery` | Thư viện chính thức. Hỗ trợ tham số truy vấn (chống SQL injection) và `maximumBytesBilled` |
| Gọi LevelPlay | `fetch` sẵn có của Node | API chỉ có 2 endpoint (03), không cần thư viện thêm |
| Cache / dữ liệu tổng hợp | Dataset **`dashboard_agg`** trong BigQuery, đặt **cùng location** với dataset Firebase | Đọc bảng nhỏ đã tổng hợp thì rẻ và nhanh. Không phải chạy thêm cơ sở dữ liệu hay Redis. Dữ liệu cũ vẫn giữ lại để đối chiếu |
| Job hằng ngày | **Cloud Run Job** `daily-job`, chạy cùng code `apps/api` với entrypoint riêng (`src/job.ts`). **Cloud Scheduler** kích hoạt job mỗi ngày. Job không mở endpoint HTTP nào (Q-39) | Toàn bộ logic tính toán nằm trong một repo, dễ test. Dịch vụ `api` chỉ nhận traffic qua Load Balancer + IAP, nên nếu job là endpoint HTTP thì Scheduler có thể bị chặn |
| Hosting | **2 dịch vụ Cloud Run**: `web` (container phục vụ file tĩnh `apps/web/dist`) và `api`. Cả hai đặt sau **một HTTPS Load Balancer**, định tuyến `/api/*` → `api`, còn lại → `web`. Region gần dataset BigQuery (TODO: cần xác nhận, Q-36) | Cùng hệ Google Cloud với BigQuery. Service account gắn vào dịch vụ nên không cần file key. Một domain nên không cần CORS. Không có ai truy cập thì không tốn phí chạy. Web chạy bằng container thay vì Cloud Storage bucket, vì IAP chỉ bảo vệ được backend service (cần kiểm chứng ở 08) |
| Đăng nhập | **Identity-Aware Proxy (IAP)** của Google Cloud, bật trên Load Balancer cho cả `web` và `api` | Đăng nhập Google, không phải viết màn hình đăng nhập. Thêm hoặc bớt người chỉ là thêm hoặc bớt email trong IAM (Q-37). Một lần đăng nhập dùng cho cả hai dịch vụ |
| Secret | **Secret Manager**, đưa vào Cloud Run dưới dạng biến môi trường | Không lưu secret trong repo hay trong image. Đổi secret mà không phải build lại |
| Kiểm thử | Vitest (đơn vị, API), Playwright (giao diện) | Xem `07-test-plan.md` |

---

## Sơ đồ luồng dữ liệu

```mermaid
flowchart LR
  subgraph Sources[Nguồn]
    FB[Firebase Analytics<br/>export hằng ngày]
    GADS[Google Ads<br/>BigQuery DTS]
    LP[LevelPlay<br/>Reporting API v1]
  end
  subgraph GCP[Google Cloud]
    RAW[(BigQuery<br/>analytics_* + p_ads_*)]
    AGG[(BigQuery<br/>dashboard_agg)]
    SM[Secret Manager]
    SCH[Cloud Scheduler<br/>mỗi ngày 09:00 UTC+7]
    LBIAP[HTTPS Load Balancer<br/>+ Identity-Aware Proxy]
    subgraph WEBRUN[Cloud Run: web]
      UI[File tĩnh React + Vite]
    end
    subgraph APIRUN[Cloud Run: api - Fastify]
      API["/api/* đọc dữ liệu"]
    end
    JOB[Cloud Run Job: daily-job<br/>cùng code apps/api]
  end
  USER[Người dùng<br/>trình duyệt]

  FB --> RAW
  GADS --> RAW
  SCH -- kích hoạt job --> JOB
  SM -. secret LevelPlay .-> JOB
  JOB -- đọc 3 ngày gần nhất --> RAW
  JOB -- lấy token + đọc 7 ngày gần nhất --> LP
  JOB -- ghi đè các ngày đó --> AGG
  USER --> LBIAP
  LBIAP -- "/*" --> UI
  LBIAP -- "/api/*" --> API
  UI -. trình duyệt fetch /api/* cùng domain .-> LBIAP
  API --> AGG
  API -- chỉ số tính trên cả khoảng ngày --> RAW
```

Luồng lấy token LevelPlay (03):

```mermaid
sequenceDiagram
  participant J as Job hằng ngày
  participant M as Bộ nhớ của tiến trình
  participant A as LevelPlay auth
  participant R as LevelPlay reporting v1
  J->>M: Có token còn hạn?
  alt Không có hoặc còn dưới 1 giờ
    J->>A: GET /partners/publisher/auth (secretkey, refreshToken)
    A-->>J: bearer token (sống 24 giờ)
    J->>M: Lưu token + thời điểm hết hạn
  end
  J->>R: GET /levelPlay/reporting/v1?startDate&endDate&appKey&breakdowns=date
  R-->>J: data[] theo ngày UTC
```

### Job hằng ngày (Cloud Run Job `daily-job`)

1. Chỉ chạy khi Cloud Scheduler kích hoạt Cloud Run Job (Q-39). Job không có endpoint HTTP, nên người dùng không gọi được job qua `/api/*`.
2. Tính lại các bảng tổng hợp cho **3 ngày gần nhất** (BR-04). Ghi đè theo ngày (xóa rồi chèn lại phân vùng ngày đó), nên chạy lại nhiều lần vẫn ra cùng kết quả.
3. Lấy LevelPlay cho **7 ngày gần nhất**, và Google Ads cho **7 ngày gần nhất** để khớp refresh window (03).
4. Ghi `updatedAt` vào bảng `job_runs`. Header của dashboard hiển thị giá trị này ("Cập nhật: …", 05).
5. Nếu lỗi ở một nguồn, ghi lỗi cho riêng nguồn đó rồi chạy tiếp các nguồn khác. Ngày hôm sau job tự lấy lại phần bị lỗi, vì luôn tính lại nhiều ngày gần nhất.

Bảng trong `dashboard_agg` (phân vùng theo ngày UTC+7, riêng LevelPlay theo ngày UTC):

| Bảng | Một dòng là | Dùng cho |
|---|---|---|
| `daily_bq` | ngày × phiên bản app × nền tảng | Các số cộng dồn được: M-01, M-05, M-08, tổng thời gian tương tác, số phiên, impression theo loại, số user có rewarded |
| `daily_lp` | ngày (UTC) | Các số gốc của M-11 → M-22 |
| `daily_ua` | ngày × campaign × quốc gia (ISO) | M-23, M-24, M-26 (BR-07, BR-08) |
| `cohort_daily` | ngày cohort × campaign × quốc gia × n (0..7) | Doanh thu lũy kế, số user quay lại, cỡ cohort (M-27, M-31) |
| `job_runs` | một lần chạy job | Thời điểm cập nhật và lỗi theo từng nguồn |

**Không tổng hợp sẵn** các chỉ số đếm user distinct trên cả khoảng ngày, vì không cộng dồn được: M-04, Opt-in trên thẻ KPI (M-34), mẫu số của M-35, và cả nhóm Level Analysis (M-36 → M-56, cohort theo khoảng ngày và phiên bản). Các chỉ số này được truy vấn trực tiếp `events_*`, lọc `_TABLE_SUFFIX` (BR-05), rồi cache trong bộ nhớ 1 giờ theo khóa `(khối, from, to, bộ lọc)`.

### API nội bộ

Mọi endpoint chỉ dùng `GET` và trả về JSON. Tham số `from` và `to` có dạng `YYYY-MM-DD` (ngày UTC+7). Mỗi khối gọi endpoint riêng, nên một khối lỗi không làm hỏng khối khác (05).

- Frontend gọi đường dẫn tương đối `/api/*` trên cùng domain, nên không cần CORS.
- Trên máy dev, Vite dev server chuyển tiếp (proxy) `/api` sang tiến trình `api`.
- Kiểu phản hồi và schema tham số định nghĩa một lần trong `packages/contract`.

| Endpoint | Khối | Tham số thêm |
|---|---|---|
| `/api/acquisition` | 1 | — |
| `/api/levelplay` | 2 | — (ngày theo UTC, BR-02) |
| `/api/ua-cohort` | 3 | `campaignIds`, `countries`, `days` |
| `/api/ua-filters` | 3 | — (danh sách campaign và quốc gia cho dropdown) |
| `/api/engagement` | 4 | — |
| `/api/retention` | 5 | — |
| `/api/ad` | 6 | — |
| `/api/level/overview`, `/api/level/detail` | 7 | `appVersion`, `page`, `pageSize` |
| `/api/meta` | header | — (`updatedAt`, danh sách phiên bản app) |

Dạng phản hồi chung:

```json
{
  "updatedAt": "2026-11-08T09:05:00+07:00",
  "provisionalFrom": "2026-11-05",
  "kpi": { "daily": 191.2, "total": 1114 },
  "series": [
    { "id": "active_bq", "points": [{ "date": "2026-11-01", "value": 180 }, { "date": "2026-11-02", "value": null }] }
  ],
  "sources": { "bigquery": "ok", "levelplay": "error:quota" }
}
```

- `value: null` nghĩa là không có dữ liệu. Frontend hiển thị "—" và không vẽ điểm (R-01, R-02). `0` là số 0 thật.
- Backend trả về số thô, chưa làm tròn và chưa định dạng. Frontend làm tròn và định dạng theo 02.
- `sources` cho biết trạng thái từng nguồn, để khối hiển thị đúng trường hợp "chỉ LevelPlay lỗi" (05). Mã lỗi chỉ có 4 loại: `quota`, `network`, `config`, `unknown`. Không trả chi tiết lỗi kỹ thuật về trình duyệt.
- `provisionalFrom` là ngày bắt đầu của các điểm "tạm tính" (BR-04).

---

## Bảo mật

- **Secret không có đường nào tới frontend:**
  - Secret chỉ được đọc trong dịch vụ `api` và trong job. Dịch vụ `web` và image của nó không chứa biến bí mật nào.
  - Biến build của frontend có tiền tố `VITE_` được đưa vào bundle gửi xuống trình duyệt. Vì vậy biến `VITE_*` không bao giờ chứa bí mật.
  - JSON trả về chỉ chứa số liệu.
  - Bearer token của LevelPlay chỉ nằm trong bộ nhớ của tiến trình `api`.
- **Nơi lưu biến môi trường** (danh sách biến ở mục Credentials của [03](03-data-sources.md#credentials)):
  - Biến bí mật (`LEVELPLAY_SECRET_KEY`, `LEVELPLAY_REFRESH_TOKEN`): lưu trong Secret Manager, chỉ đưa vào dịch vụ `api` (và job).
  - Biến cấu hình (`GCP_PROJECT_ID`, `BQ_DATASET_*`, `GOOGLE_ADS_CUSTOMER_ID`, `LEVELPLAY_APP_KEY`, `USD_VND_RATE`): biến môi trường của dịch vụ `api`.
  - Máy dev: file `.env.local` của `apps/api`, đã nằm trong `.gitignore`. `GOOGLE_APPLICATION_CREDENTIALS` chỉ dùng ở máy dev. Trên Cloud Run, `api` dùng service account gắn với dịch vụ, không có file key.
- **Đăng nhập (IAP):**
  - Mọi request tới `web` và `api` phải qua IAP trên Load Balancer. Chỉ email hoặc nhóm Google được cấp vai trò `IAP-secured Web App User` mới vào được.
  - `api` kiểm tra thêm header `x-goog-iap-jwt-assertion` (chữ ký và audience), để chặn request đi vòng qua IAP.
  - Cả hai dịch vụ Cloud Run chỉ nhận traffic đi qua Load Balancer (ingress "internal and Cloud Load Balancing").
  - Cấu hình Load Balancer, IAP và định tuyến `/api/*` ghi ở `08-deployment.md`. Chưa kiểm chứng (Q-36).
- **Quyền tối thiểu:**
  - Service account của dịch vụ `web`: không có quyền Google Cloud nào, vì dịch vụ này chỉ phục vụ file tĩnh.
  - Service account của dịch vụ `api`: `BigQuery Data Viewer` trên dataset Firebase, Google Ads và `dashboard_agg`, cộng `BigQuery Job User` trên project. Không có quyền ghi.
  - Service account của job: như trên, cộng `BigQuery Data Editor` **chỉ trên `dashboard_agg`**, cộng `Secret Manager Secret Accessor` trên 2 secret LevelPlay.
  - Service account của Cloud Scheduler: chỉ có quyền chạy Cloud Run Job `daily-job` (`Cloud Run Invoker` trên job đó; chưa kiểm chứng, ghi lại ở 08).
- **Chống SQL injection:** mọi giá trị người dùng nhập (ngày, campaign, quốc gia, phiên bản) đều đi qua tham số truy vấn. Không ghép chuỗi vào SQL. Ngày phải đúng dạng `YYYY-MM-DD` và khoảng ngày tối đa 366 ngày.
- **Log:** không ghi secret, token hay header xác thực. Email chỉ ghi dạng đã che (`a***@domain`).
- **HTTPS:** Cloud Run có sẵn. Thêm header `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, và `Content-Security-Policy` chỉ cho phép tài nguyên cùng nguồn.

---

## Hiệu năng và quota

| Nguồn | Cách dùng | Ước tính | Giới hạn |
|---|---|---|---|
| LevelPlay API | Mỗi ngày job gọi 1 lần auth và khoảng 1 lần reporting (7 ngày, `breakdowns=date`). Web không gọi LevelPlay trực tiếp | Khoảng 2 request/ngày | 8,000 request/giờ (03) |
| BigQuery: job hằng ngày | Quét `events_*` của 3–5 ngày (BR-01 mở rộng thêm 1 ngày mỗi đầu) | Tùy lượng event. Đặt `maximumBytesBilled` cho từng truy vấn; vượt mức thì truy vấn lỗi thay vì tính tiền | Theo hạn mức của project |
| BigQuery: web đọc `dashboard_agg` | Bảng nhỏ, phân vùng theo ngày | Rất nhỏ | — |
| BigQuery: web truy vấn trực tiếp (chỉ số distinct, Level) | Lọc `_TABLE_SUFFIX` theo khoảng ngày, cache 1 giờ | Tỷ lệ thuận với số ngày đã chọn. Khoảng ngày tối đa 366 ngày | `maximumBytesBilled` |

Mục tiêu đo được, kiểm tra ở 07:
- API đọc từ `dashboard_agg` trả về trong **≤ 2 giây ở p95**.
- API truy vấn trực tiếp `events_*` với khoảng 7 ngày trả về trong **≤ 8 giây** ở lần đầu, **≤ 1 giây** khi trúng cache.
- Mở trang với khoảng 7 ngày: cả 7 khối hiển thị đủ trong **≤ 10 giây** ở lần đầu. Các khối hiện skeleton trước rồi lần lượt hiện dữ liệu, không chờ nhau.

---

## Phương án đã loại

| Phương án | Lý do loại |
|---|---|
| Frontend gọi thẳng BigQuery hoặc LevelPlay | Phải đưa key xuống trình duyệt, vi phạm nguyên tắc bảo mật |
| Truy vấn `events_*` mỗi lần mở trang cho mọi khối | Chậm và tốn phí quét BigQuery mỗi lần xem |
| Looker Studio | Khó làm bảng ROAS 2 số/ô, heat map theo cột, quy tắc "—"/0 và điểm "tạm tính" theo 02/05 |
| Next.js một ứng dụng (frontend và API route chung một container) | Người dùng chọn tách backend và frontend ngày 08/12/2026 (D-04, Q-38) |
| Backend Python (FastAPI) | Khác ngôn ngữ với frontend, nên không dùng chung được kiểu hợp đồng API; công thức và kiểu dữ liệu phải đồng bộ bằng tay |
| Frontend và backend ở hai domain riêng | Cần CORS và phải bật IAP hai lần; phức tạp hơn so với một domain chia đường dẫn qua Load Balancer |
| Frontend tĩnh trên Cloud Storage bucket | IAP không bảo vệ được bucket (cần kiểm chứng ở 08); dashboard chỉ cho email trong danh sách |
| Redis hoặc Postgres làm cache | Phải chạy thêm một dịch vụ. BigQuery (`dashboard_agg`) và cache trong bộ nhớ đã đủ |
| Scheduled query của BigQuery thay cho job | Không gọi được LevelPlay, logic sẽ nằm ở hai nơi |
| Tự viết màn hình đăng nhập | IAP đã có sẵn đăng nhập Google và danh sách email, ít code và ít rủi ro hơn |

---

## Câu hỏi mở

- **Q-36:** web chạy ở đâu (Cloud Run hay máy chủ riêng), và ở region nào? Region phải cùng hoặc gần với location của dataset BigQuery.
- **Q-37:** ai quản lý danh sách email được truy cập, và cách thêm hoặc bớt người?
- **Q-39** (đã trả lời 08/12/2026): job chạy bằng Cloud Run Job riêng.
- Q-29 → Q-34 (giai đoạn 2) vẫn ảnh hưởng tới truy vấn trong job, nhưng không làm thay đổi kiến trúc.

## Tiêu chí hoàn thành

- [x] Có Tech Stack kèm lý do cho từng lựa chọn.
- [x] Có sơ đồ luồng dữ liệu bằng Mermaid: nguồn → backend → cache → frontend.
- [x] Không có đường nào để secret tới frontend: secret chỉ dùng ở dịch vụ `api` và job, không biến `VITE_*` nào chứa bí mật, JSON trả về chỉ chứa số.
- [x] Chốt cách chạy job hằng ngày sau khi tách backend/frontend (Q-39).
- [x] Có cách xử lý quota và chi phí: job hằng ngày, bảng tổng hợp, `maximumBytesBilled`, cache.
- [x] Có danh sách phương án đã loại kèm lý do.
- [ ] Chốt nơi chạy (Q-36) và người quản lý danh sách email (Q-37).
