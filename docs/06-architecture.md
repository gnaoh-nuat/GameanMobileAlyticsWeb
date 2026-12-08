---
title: Architecture — Tech Stack, Data Flow, Security — TrainAway Analytics Dashboard
status: draft
owner: Chủ dự án (Q-15)
updated: 2026-12-07
depends_on: [03-data-sources.md, 04-data-dictionary.md, 05-design.md, open-questions.md]
---

# Architecture

Nguyên tắc chọn: **giải pháp đơn giản nhất đủ dùng** cho một game, một team nhỏ, xem hằng tuần, dữ liệu cập nhật theo ngày (A-02).

**Quyết định của người dùng (07/12/2026):**
- Đăng nhập bằng tài khoản Google. Chỉ email có trong danh sách mới vào được, và chỉ có một mức quyền (giữ nguyên Q-16).
- Nơi chạy web **chưa chốt**. Tài liệu này viết theo Google Cloud Run (Q-36).

---

## Tech Stack

| Lớp | Lựa chọn | Lý do |
|---|---|---|
| Ứng dụng | **Next.js + TypeScript**, một ứng dụng duy nhất. Trang chạy ở trình duyệt; phần đọc dữ liệu là API route chạy ở server | Chỉ một repo, một container, một lần deploy. API route chạy phía server nên secret không bao giờ tới trình duyệt. TypeScript giúp bắt lỗi kiểu dữ liệu, ví dụ nhầm `null` với `0` (R-02). Dùng bản ổn định mới nhất khi bắt đầu code |
| Runtime | Node.js bản LTS | Thư viện BigQuery chính thức có cho Node |
| Biểu đồ | **Apache ECharts** | Có sẵn nét đứt, đường dóng trong tooltip, nhiều lưới dùng chung trục X (cho biểu đồ xếp chồng, Q-35), chuyển theme sáng/tối và chế độ "xem dữ liệu" dạng bảng (05) |
| Bảng | **TanStack Table** | Có sẵn sắp xếp, ẩn cột và phân trang (F-11). Không áp sẵn giao diện, nên tự tô heat map theo 05 được |
| Đọc BigQuery | Thư viện `@google-cloud/bigquery` | Thư viện chính thức. Hỗ trợ tham số truy vấn (chống SQL injection) và `maximumBytesBilled` |
| Gọi LevelPlay | `fetch` sẵn có của Node | API chỉ có 2 endpoint (03), không cần thư viện thêm |
| Cache / dữ liệu tổng hợp | Dataset **`dashboard_agg`** trong BigQuery, đặt **cùng location** với dataset Firebase | Đọc bảng nhỏ đã tổng hợp thì rẻ và nhanh. Không phải chạy thêm cơ sở dữ liệu hay Redis. Dữ liệu cũ vẫn giữ lại để đối chiếu |
| Job hằng ngày | **Cloud Scheduler** gọi endpoint `/api/jobs/daily` của chính ứng dụng, xác thực bằng OIDC | Toàn bộ logic tính toán nằm trong một repo, dễ test |
| Hosting | **Cloud Run**, region gần dataset BigQuery (TODO: cần xác nhận, Q-36) | Cùng hệ Google Cloud với BigQuery. Service account gắn vào dịch vụ nên không cần file key. Có HTTPS sẵn. Không có ai truy cập thì không tốn phí chạy |
| Đăng nhập | **Identity-Aware Proxy (IAP)** của Google Cloud, đặt trước Cloud Run | Đăng nhập Google, không phải viết màn hình đăng nhập. Thêm hoặc bớt người chỉ là thêm hoặc bớt email trong IAM (Q-37) |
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
    subgraph RUN[Cloud Run: Next.js]
      JOB["/api/jobs/daily"]
      API["/api/* đọc dữ liệu"]
      UI[Trang dashboard]
    end
    IAP[Identity-Aware Proxy]
  end
  USER[Người dùng<br/>trình duyệt]

  FB --> RAW
  GADS --> RAW
  SCH -- OIDC --> JOB
  SM -. secret LevelPlay .-> JOB
  JOB -- đọc 3 ngày gần nhất --> RAW
  JOB -- lấy token + đọc 7 ngày gần nhất --> LP
  JOB -- ghi đè các ngày đó --> AGG
  USER --> IAP --> UI
  UI -- fetch JSON --> API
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

### Job hằng ngày (`/api/jobs/daily`)

1. Chỉ nhận request từ Cloud Scheduler: kiểm tra token OIDC, kiểm tra đúng service account của Scheduler, các request khác trả `403`.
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
  - Secret chỉ được đọc trong API route và trong job, tức là code chạy trên server.
  - Không biến nào có tiền tố `NEXT_PUBLIC_`, vì tiền tố này đưa giá trị vào bundle gửi xuống trình duyệt.
  - JSON trả về chỉ chứa số liệu.
  - Bearer token của LevelPlay chỉ nằm trong bộ nhớ của tiến trình.
- **Nơi lưu biến môi trường** (danh sách biến ở mục Credentials của [03](03-data-sources.md#credentials)):
  - Biến bí mật (`LEVELPLAY_SECRET_KEY`, `LEVELPLAY_REFRESH_TOKEN`): Secret Manager, đưa vào Cloud Run.
  - Biến cấu hình (`GCP_PROJECT_ID`, `BQ_DATASET_*`, `GOOGLE_ADS_CUSTOMER_ID`, `LEVELPLAY_APP_KEY`, `USD_VND_RATE`): biến môi trường của dịch vụ Cloud Run.
  - Máy dev: file `.env.local`, nằm trong `.gitignore`. `GOOGLE_APPLICATION_CREDENTIALS` chỉ dùng ở máy dev; trên Cloud Run thì dùng service account gắn với dịch vụ, không có file key.
- **Đăng nhập (IAP):**
  - Mọi request phải qua IAP. Chỉ email hoặc nhóm Google được cấp vai trò `IAP-secured Web App User` mới vào được.
  - Backend kiểm tra thêm header `x-goog-iap-jwt-assertion` (chữ ký và audience), để chặn request đi vòng qua IAP.
  - Cloud Run chỉ nhận traffic đi qua IAP hoặc load balancer.
  - Cách bật IAP cho Cloud Run (bật thẳng, hoặc qua HTTPS Load Balancer) ghi ở `08-deployment.md`. Chưa kiểm chứng (Q-36).
- **Quyền tối thiểu:**
  - Service account của web: `BigQuery Data Viewer` trên dataset Firebase, Google Ads và `dashboard_agg`, cộng `BigQuery Job User` trên project. Không có quyền ghi.
  - Service account của job: như trên, cộng `BigQuery Data Editor` **chỉ trên `dashboard_agg`**, cộng `Secret Manager Secret Accessor` trên 2 secret LevelPlay.
  - Service account của Cloud Scheduler: chỉ có `Cloud Run Invoker`.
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
| Backend Python (FastAPI) tách khỏi frontend React | Hai codebase, hai lần deploy. Không cần thiết cho team nhỏ |
| Redis hoặc Postgres làm cache | Phải chạy thêm một dịch vụ. BigQuery (`dashboard_agg`) và cache trong bộ nhớ đã đủ |
| Scheduled query của BigQuery thay cho job | Không gọi được LevelPlay, logic sẽ nằm ở hai nơi |
| Tự viết màn hình đăng nhập | IAP đã có sẵn đăng nhập Google và danh sách email, ít code và ít rủi ro hơn |

---

## Câu hỏi mở

- **Q-36:** web chạy ở đâu (Cloud Run hay máy chủ riêng), và ở region nào? Region phải cùng hoặc gần với location của dataset BigQuery.
- **Q-37:** ai quản lý danh sách email được truy cập, và cách thêm hoặc bớt người?
- Q-29 → Q-34 (giai đoạn 2) vẫn ảnh hưởng tới truy vấn trong job, nhưng không làm thay đổi kiến trúc.

## Tiêu chí hoàn thành

- [x] Có Tech Stack kèm lý do cho từng lựa chọn.
- [x] Có sơ đồ luồng dữ liệu bằng Mermaid: nguồn → backend → cache → frontend.
- [x] Không có đường nào để secret tới frontend: secret chỉ dùng ở API route và job, không có `NEXT_PUBLIC_`, JSON trả về chỉ chứa số.
- [x] Có cách xử lý quota và chi phí: job hằng ngày, bảng tổng hợp, `maximumBytesBilled`, cache.
- [x] Có danh sách phương án đã loại kèm lý do.
- [ ] Chốt nơi chạy (Q-36) và người quản lý danh sách email (Q-37).
