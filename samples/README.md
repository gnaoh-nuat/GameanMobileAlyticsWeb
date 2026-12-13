# samples/ — Dữ liệu giả phục vụ kiểm thử

**File trong thư mục này là dữ liệu giả**, dùng cho unit test, API test và E2E khi chạy offline ở chế độ `DATA_SOURCE=mock` (`MOCK_DATASET=samples`).

| File | Mô phỏng | Cấu trúc theo |
|---|---|---|
| `sample_fake_events.json` | Tập hợp document của collection `train_away.event` trên MongoDB (`audience_infor`, `audience_track`, `ad_impression`, `level_track`) | [docs/04-data-dictionary.md](../docs/04-data-dictionary.md) |

## Kết quả mong đợi theo công thức [docs/02-metrics.md](../docs/02-metrics.md) (`2026-11-01` → `2026-11-07`)

- **Ngày `2026-11-01`:** Active Users (`M-01`) = `2`, New Users (`M-05`) = `2`, Engagement time (`M-28`) = `65 / 2 = 32.5` giây, Session time (`M-29`) = `65 / 2 = 32.5` giây, Sessions / Active User (`M-30`) = `1.00`, Impressions (`M-32`) = `1`.
- **Ngày `2026-11-02`:** không có event → trả `null` và hiển thị **—** (R-02).
- **Level 1 (`level_id: "0"` → Level 1 theo BR-13):** First Open Users (`M-36`) = `2`, Users Start Level 1 (`M-37`) = `2`, Drop Before Level 1 (`M-38`) = `0 (0.00%)`, User Win Level 1 (`M-39`) = `1`, Drop From Start To Win (`M-43`) = `50.00%`, Win Rate (`M-44`) = `50.00%`.
