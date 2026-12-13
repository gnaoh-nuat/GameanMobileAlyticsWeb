---
title: Metrics Definition (KPI Dictionary) — TrainAway Analytics Dashboard
status: approved
owner: Chủ dự án (Q-15)
updated: 2026-12-13
depends_on: [01-scope-prd.md, open-questions.md]
---

# Metrics Definition

Đây là **nơi duy nhất** ghi định nghĩa và công thức của chỉ số. Các tài liệu khác chỉ trỏ tới mã `M-xx` trong file này.

## Quy ước

**Nguồn dữ liệu:** toàn bộ chỉ số đọc trực tiếp từ collection `train_away.event` trên **MongoDB**. Ánh xạ chi tiết trường & điều kiện lọc ở [04-data-dictionary.md](04-data-dictionary.md).

**Khoảng ngày:** người dùng chọn khoảng ngày `[from, to]` theo **UTC+7** (giờ Việt Nam, Q-11). `N` là số ngày lịch trong khoảng, kể cả ngày nguồn không có dữ liệu. Ở chế độ live, `today = addDays(latestDateVN, 1)` (ngày sau ngày có dữ liệu mới nhất trong MongoDB theo `created_at` UTC+7, ví dụ `2026-10-28` khi dữ liệu tới `2026-10-27`) nên khoảng mặc định 7 ngày luôn phủ giai đoạn mới nhất đang có trong DB.

**Quy tắc chung cho chỉ số tính ra:**
- **R-01:** mẫu số bằng 0 hoặc không có dữ liệu thì hiển thị `—`. Không hiển thị `0`, `NaN` hay `Infinity`.
- **R-02:** ngày không có dữ liệu ở nguồn thì hiển thị `—` và biểu đồ không vẽ điểm. Ngày nguồn trả về đúng 0 thì hiển thị `0` và vẫn vẽ điểm (Q-14).
- **R-03:** các số Daily / Total trên thẻ KPI tính trên toàn bộ khoảng ngày đang chọn.

**Định dạng hiển thị:**
- Số nguyên: `1,114`.
- Phần trăm: `18.83%`.
- Thời gian: `HH:MM:SS`.
- Ngày trong biểu đồ dùng `DD/MM`. Ngày trong bảng/tooltip dùng `DD/MM/YYYY` (Q-13).

---

## 1. Acquisition

| ID | Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Độ chi tiết | Khi không có dữ liệu | Định dạng | Căn cứ |
|---|---|---|---|---|---|---|---|---|---|
| M-01 | Active Users | Số user có tương tác với game trong một ngày | `COUNT(DISTINCT parameters.audience_id)` có ít nhất 1 event trong ngày UTC+7 | người | MongoDB | ngày | — | 1,114 | Đã kiểm chứng (MongoDB) |
| M-03 | Daily actives | Trung bình số Active Users mỗi ngày trong khoảng | `SUM(M-01 theo ngày) / N` | người/ngày | MongoDB | khoảng ngày | — | 191 | Đã xác nhận (Q-02) |
| M-04 | Total actives | Số user distinct hoạt động ít nhất 1 lần trong cả khoảng | `COUNT(DISTINCT parameters.audience_id)` trên toàn khoảng | người | MongoDB | khoảng ngày | — | 791 | Đã kiểm chứng (MongoDB) |
| M-05 | New Users | Số user mở game lần đầu trong ngày | `COUNT(DISTINCT parameters.audience_id)` có `first_open` (`event_name = 'audience_infor'`, `parameters.action_name = 'first_open'`) **sớm nhất** (`MIN(created_at)`) rơi vào ngày | người | MongoDB | ngày | — | 222 | Đã kiểm chứng (MongoDB) |
| M-06 | Daily new users | Trung bình New Users mỗi ngày | `SUM(M-05) / N` | người/ngày | MongoDB | khoảng ngày | — | 112 | Thông lệ (Q-03) |
| M-07 | Total new users | Tổng New Users trong khoảng | `SUM(M-05)` (mỗi `audience_id` chỉ tính một lần tại ngày `first_open` sớm nhất trên toàn DB, nên `M-07 = M-36`) | người | MongoDB | khoảng ngày | — | 781 | Đã kiểm chứng (MongoDB) |

> **Ghi chú M-05 / M-07:** Mỗi `audience_id` chỉ được tính vào đúng một ngày có event `first_open` sớm nhất trên toàn collection `train_away.event` (khớp quy tắc gán cohort của `M-31` và `M-36`). Trên dữ liệu kiểm chứng `2026-10-21` → `2026-10-27`, `M-07 = M-36 = 781` và `M-06 = 781 / 7 ≈ 112`.

## 2. Engagement

| ID | Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Độ chi tiết | Khi không có dữ liệu | Định dạng | Căn cứ |
|---|---|---|---|---|---|---|---|---|---|
| M-28 | Engagement time | Thời gian tương tác trung bình của mỗi Active User trong một ngày (xấp xỉ từ `audience_track.duration`) | Theo ngày: `SUM(parameters.duration của audience_track[action_name='end']) / M-01`. Thẻ KPI: trung bình các giá trị theo ngày. Nếu M-01 = 0 thì `—` | giây | MongoDB | ngày + khoảng | — | 00:04:36 | Đã kiểm chứng (MongoDB) |
| M-29 | Session time | Thời lượng trung bình của một phiên | `SUM(parameters.duration của audience_track[action_name='end']) / Số phiên`. Nếu Số phiên = 0 thì `—` | giây | MongoDB | ngày + khoảng | — | 00:02:49 | Đã kiểm chứng (MongoDB) |
| M-30 | Sessions / Active User | Số phiên trung bình mỗi Active User. Đây là KPI "Sessions" trên thẻ | `Số phiên / M-01` (số phiên = distinct `(audience_id, session_id)`). Thẻ KPI: `SUM(Số phiên) / SUM(M-01)`. Nếu mẫu số = 0 thì `—` | phiên/người | MongoDB | ngày + khoảng | — | 1.64 | Đã kiểm chứng (MongoDB) |

## 3. Retention

| ID | Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Độ chi tiết | Khi không có dữ liệu | Định dạng | Căn cứ |
|---|---|---|---|---|---|---|---|---|---|
| M-31 | Retention Dn (n = 1, 3, 7) | Tỷ lệ user mới của một ngày cài quay lại chơi **đúng** vào ngày thứ n sau đó | `User của cohort ngày d có hoạt động vào đúng ngày d+n / cỡ cohort ngày d`. Cohort gán theo ngày `first_open` sớm nhất của mỗi `audience_id`. Thẻ KPI: trung bình có trọng số `Σ user quay lại / Σ cỡ cohort` của các cohort đủ n ngày. Nếu cỡ cohort = 0 hoặc `d+n ≥ today` thì `—` | % | MongoDB | ngày cohort | — | 13.79% | Đã kiểm chứng (MongoDB) |

## 4. Monetization – Ad

| ID | Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Độ chi tiết | Khi không có dữ liệu | Định dạng | Căn cứ |
|---|---|---|---|---|---|---|---|---|---|
| M-32 | Impressions | Số lượt hiển thị quảng cáo ghi nhận bằng event `ad_impression` trong game, mọi loại quảng cáo | `COUNT(event_name = 'ad_impression')` | lần | MongoDB | ngày + khoảng | 0 | 756 | Đã kiểm chứng (MongoDB) |
| M-33 | Impressions / DAU | Lượt hiển thị trung bình mỗi Active User | `M-32 / M-01`. Thẻ KPI dùng `SUM(M-32) / SUM(M-01)`. Nếu mẫu số = 0 thì `—` | lần/người | MongoDB | ngày + khoảng | — | 0.76 | Đã kiểm chứng (MongoDB) |
| M-34 | Opt-in | Tỷ lệ Active User đã xem ít nhất 1 quảng cáo rewarded | `User distinct có ad_impression với ad_format thuộc nhóm 'rewarded' / M-04`. Nếu mẫu số = 0 thì `—` | % | MongoDB | khoảng | — | 24.78% | Đã kiểm chứng (MongoDB) |
| M-35 | Frequency Show | Số lượt hiển thị trung bình trên mỗi user đã xem quảng cáo | `M-32 / Số user distinct có ≥ 1 ad_impression`. Nếu mẫu số = 0 thì `—` | lần/người | MongoDB | khoảng | — | 1.83 | Đã kiểm chứng (MongoDB) |

## 5. Level Analysis

`Level L` là số thứ tự level, bắt đầu từ 1 (chuẩn hóa từ `parameters.level_id` theo BR-13). Nhóm này dùng cohort user có `first_open` trong khoảng ngày đang chọn, lọc thêm theo `parameters.version` (Q-23). Event `level_track` của cohort được tính từ ngày `first_open` tới hết `to` (Q-40).

| ID | Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Độ chi tiết | Khi không có dữ liệu | Định dạng | Căn cứ |
|---|---|---|---|---|---|---|---|---|---|
| M-36 | First Open Users | Số user của cohort Level Analysis: user có `first_open` trong khoảng ngày đang chọn | `COUNT(DISTINCT parameters.audience_id)` có `first_open` sớm nhất rơi vào khoảng ngày, theo bộ lọc phiên bản app | người | MongoDB | khoảng | — | 781 | Đã kiểm chứng (MongoDB) |
| M-37 | Users Start Level (L) | Số user distinct bắt đầu level L ít nhất 1 lần | `COUNT(DISTINCT parameters.audience_id)` có `level_track` (`action_name` là `'start'` hoặc `'retry'`) ở level L | người | MongoDB | level | 0 | 774 | Đã kiểm chứng (MongoDB) |
| M-38 | Drop Before Level 1 | Số user mở game nhưng không bắt đầu level 1 | `M-36 − M-37(1)`. Tỷ lệ: `/ M-36` | người, % | MongoDB | khoảng | — | 7 (0.90%) | Đã kiểm chứng (MongoDB) |
| M-39 | User Win Level (L) | Số user distinct thắng level L ít nhất 1 lần | `COUNT(DISTINCT parameters.audience_id)` có `level_track` (`action_name = 'end'`, `action_type = 'win'`) ở level L | người | MongoDB | level | 0 | 709 | Đã kiểm chứng (MongoDB) |
| M-40 | Retain Level / % User Start (L) | Tỷ lệ user còn tới level L so với level 1 | `M-37(L) / M-37(1)` | % | MongoDB | level | — | 93.93% | Đã kiểm chứng (MongoDB) |
| M-41 | %Delta (L) | Phần trăm Retain thay đổi so với level trước | `M-40(L) − M-40(L−1)`, tính trên số chưa làm tròn. Level 1 = 0.00% | điểm % | MongoDB | level | — | −6.07% | Đã kiểm chứng (MongoDB) |
| M-42 | Play/User (L) | Số lượt chơi trung bình mỗi user ở level L | `Số lượt start/retry ở level L / M-37(L)` | lượt/người | MongoDB | level | — | 1.50 | Đã kiểm chứng (MongoDB) |
| M-43 | Drop From Start To Win (L) | Tỷ lệ user đã bắt đầu level L nhưng chưa từng thắng level L | `(M-37(L) − M-39(L)) / M-37(L)`. Nếu M-37(L) = 0 thì `—` | % | MongoDB | level | — | 8.40% | Đã kiểm chứng (MongoDB) |
| M-44 | Win Rate (L) | Tỷ lệ thắng trên mỗi lượt chơi level L | `Số lượt end+win ở L / Số lượt start+retry ở L`. Nếu mẫu số = 0 thì `—` | % | MongoDB | level | — | 87.64% | Đã kiểm chứng (MongoDB) |

---

## Câu hỏi mở

Xem [open-questions.md](open-questions.md). Toàn bộ chỉ số trong bảng trên đã được kiểm chứng trực tiếp với dữ liệu thật trong `train_away.event`.

## Tiêu chí hoàn thành

- [x] Mọi chỉ số trên giao diện đều có một dòng định nghĩa.
- [x] Không có ô trống không giải thích.
- [x] Mọi chỉ số tính ra có cách xử lý khi mẫu số = 0 (R-01).
- [x] Mọi công thức đã kiểm chứng trực tiếp trên dữ liệu thật của MongoDB (`train_away.event`).
