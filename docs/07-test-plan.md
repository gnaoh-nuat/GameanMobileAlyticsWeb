---
title: Test Plan + Test Cases + QA Checklist — TrainAway Analytics Dashboard
status: approved
owner: Chủ dự án (Q-15)
updated: 2026-12-13
depends_on: [01-scope-prd.md, 02-metrics.md, 04-data-dictionary.md, 05-design.md, 06-architecture.md]
---

# Test Plan

Mỗi test case trỏ tới chức năng `F-xx` (01), chỉ số `M-xx` (02), quy tắc `R-xx`/`BR-xx` (02, 04) hoặc mục thiết kế (05, 06).

---

## Phạm vi

| Lớp | Kiểm tra gì | Công cụ | Dữ liệu |
|---|---|---|---|
| Đơn vị | Hàm tính chỉ số (02), quy tắc "—"/0 (R-01, R-02), định dạng, cắt ngày UTC+7 (BR-01), chuẩn hóa `ad_format` (BR-11), chuẩn hóa `level_id` (BR-13), tạo CSV (F-13) | Vitest | `samples/sample_fake_events.json` và dữ liệu nhỏ viết trong test |
| API | Endpoint `/api/*` của `apps/api`: JSON đúng `contract`, `null` và `0`, mã lỗi, `404` cho các route ngoài phạm vi | Vitest + `fastify.inject` (`DATA_SOURCE=mock`) | `samples/sample_fake_events.json` và dữ liệu seed |
| Giao diện (E2E) | 5 khối, 3 trạng thái, chọn ngày, bảng Detail Level 7 cột, xuất CSV, sáng/tối, bàn phím, responsive (`390px` → `1920px`) | Playwright (`DATA_SOURCE=mock`) | Dữ liệu giả sinh bằng seed |
| Đối chiếu dữ liệu thật | Gọi toàn bộ endpoint với `DATA_SOURCE=live` (khoảng `2026-10-21` → `2026-10-27`) và đối chiếu trực tiếp kết quả aggregation trên MongoDB `train_away.event` | Script kiểm chứng + MongoDB driver | `train_away.event` (dữ liệu thật) |

---

## Test Cases chính

| ID | Điều kiện | Các bước | Kết quả mong đợi | Liên kết yêu cầu |
|---|---|---|---|---|
| TC-02 | `sample_fake_events.json` | Tính nhóm Level cho level 1 (`level_id: "0"`) | `startUsers = 2`, `winUsers = 1`, `dropStartToWin = 50.00%`, `winRate = 50.00%` | F-10, F-11, BR-13 |
| TC-03 | `sample_fake_events.json`, ngày `01/11/2026` | Tính M-01, M-05, M-28 | `M-01 = 2`, `M-05 = 2`, `M-28 = 32.5` giây | F-01, F-06 |
| TC-06 | Cohort `01/11`: 10 user, 2 user hoạt động ở `02/11`, 1 user chỉ ở `03/11` | Tính M-31 D1 | `D1 = 20.00%` (chỉ tính quay lại đúng ngày `d+1`) | F-07, M-31, BR-03 |
| TC-07 | Cohort `01/11` (10 user, D1 2) + `02/11` (30 user, D1 3) | Xem KPI Retention D1 | `12.50%` (trung bình có trọng số) | M-31 |
| TC-10 | New Users 7 ngày: `10, 20, 30, 0, 0, 10, 0` | Xem thẻ New Users | Total = `70`, Daily = `10` | F-01, M-06, M-07 |
| TC-11 | Ngày `02/11` không có event | Gọi `/api/acquisition` | Điểm ngày `02/11` là `null`, hiển thị `—` | F-08, R-02 |
| TC-15 | Cohort `05/11`, `today = 08/11` | Xem Retention | `D1` có số, `D3`/`D7` là `null` (`—`) | F-07, BR-03 |
| TC-17 | Ad: ngày không có impression | Tính M-32, M-33 | `impressions = 0`, `impPerDau = 0` nếu DAU > 0, `—` nếu DAU = 0 | F-09, R-01 |
| TC-18 | Mọi API & giao diện | Quét toàn trang | Không có `NaN`, `Infinity`, `null`, `undefined` hay ô bảng trống | F-08(c) |
| TC-19, TC-26 | Mặc định (`MOCK_TODAY = 2026-11-08`) | Mở `/` | URL `?from=2026-11-01&to=2026-11-07`, `provisionalFrom = 2026-11-05` | F-08, BR-04 |
| TC-22 | Tham số ngày hoặc `appVersion` sai | Gọi API | Trả HTTP `400` với `error: 'bad_request'` | 06 |
| TC-24 | Timestamp cuối ngày UTC vs UTC+7 | Tính `dateVN` | `2026-10-31T16:30Z` → `2026-10-31`; `17:00Z` → `2026-11-01` | BR-01 |
| TC-30 | Giả lập mất kết nối chỉ ở `/api/retention` | Mở trang, bấm Thử lại | Chỉ khối Retention hiện banner lỗi; bấm Thử lại thì khôi phục | 05 |
| TC-31 | Lỗi không xác định có chuỗi kết nối MongoDB | Gọi endpoint | Trình duyệt chỉ nhận `{ error: 'unknown', source: 'mongodb' }`, không lộ URI | 06 (Bảo mật) |
| TC-34 | `ad_format` là `Rewarded Video`, `rewarded_video`, `Interstitial`, `xyz` | Chuẩn hóa | 2 giá trị đầu → `rewarded`, `Interstitial` → `interstitial`, `xyz` → `other` | BR-11 |
| TC-37 | Khối Acquisition | Xem 2 thẻ | 2 thẻ thẳng hàng, chú giải `Active Users (MongoDB)` & `New Users (MongoDB)` | F-01 |
| TC-48, TC-49 | Chọn phiên bản app, hoặc thiếu dữ liệu level | Khối Level | Lọc đúng phiên bản; khi `hasLevelData = false` hiện thông báo rỗng | F-10 |
| TC-50, TC-51 | Bảng Detail Level 7 cột | Phân trang, ẩn cột, sắp xếp, heat map | Đủ 7 cột; ẩn `Play/User`; sắp xếp `Level` đảo chiều; 3 cột có heat map | F-11, F-12 |
| TC-52 | Xuất CSV bảng Detail Level | Bấm `Xuất CSV` | UTF-8 BOM, số thô, tên file `level-detail_DD-MM-YYYY_DD-MM-YYYY.csv` | F-13 |
| TC-53, TC-55, TC-56, TC-58 | Tooltip, Dark mode, SideNav, Responsive | Kiểm tra tương tác và viewport `390px` → `1920px` | Không cuộn ngang, điều hướng và focus bàn phím đầy đủ | 05 |

---

## QA Checklist (Kiểm chứng dữ liệu thật MongoDB `train_away.event`)

- [x] `npm run typecheck`, `npm test`, `npm run build` đạt trên tất cả workspace.
- [x] Kiểm chứng live (`DATA_SOURCE=live`, `2026-10-21` → `2026-10-27`): số từ API khớp **0% sai lệch** với truy vấn trực tiếp trên `train_away.event` (`total actives = 791`, `total new users = 781`, `impressions = 756`, `firstOpenUsers = 781`, `startLevel1 = 774`, Level 1 `winUsers = 709`).
- [x] Các route không thuộc 8 endpoint chính thức của API đều trả `404`.
- [x] Không lộ secret (`MONGODB_URI`) trong mã nguồn, bundle hay tài liệu.
