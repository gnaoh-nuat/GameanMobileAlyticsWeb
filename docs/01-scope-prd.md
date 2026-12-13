---
title: Scope + PRD + User Stories — TrainAway Analytics Dashboard
status: draft
owner: Chủ dự án (Q-15)
updated: 2026-12-13
depends_on: [02-metrics.md, open-questions.md]
---

# Scope + PRD — TrainAway Analytics Dashboard

> Nguồn dữ liệu thực tế: collection `train_away.event` trên MongoDB (`116,580` bản ghi mẫu từ `20/10/2026` đến `27/10/2026`). Định nghĩa và công thức của mọi chỉ số chỉ nằm trong [02-metrics.md](02-metrics.md). File này chỉ ghi tên chỉ số.

## Mục tiêu

Dashboard phục vụ 3 mục tiêu cốt lõi cho game **TrainAway** dựa trên dữ liệu sự kiện thực tế trong MongoDB:

| ID | Mục tiêu | Câu hỏi dashboard phải trả lời được |
|---|---|---|
| G-02 | Theo dõi sức khỏe game | Active Users, New Users, Engagement và Retention tăng hay giảm theo ngày? |
| G-03 | Cân bằng level | Người chơi rời game ở level nào, level nào có win rate bất thường? |
| G-04 | Chỉ số quảng cáo in-game | Impressions, Opt-in và tần suất xem quảng cáo theo ngày là bao nhiêu? |

## Người dùng

| Vai trò | Dùng để | Tần suất |
|---|---|---|
| Game designer | Đọc khối Level Analysis để chỉnh độ khó (G-03) | Hằng tuần |
| Dev / Product | Theo dõi Acquisition, Engagement, Retention, Ad (G-02, G-04) | Hằng tuần |
| Quản lý | Xem tổng quan qua các thẻ KPI, không cần hiểu kỹ thuật | Hằng tuần |

Có người dùng không rành kỹ thuật, nên mỗi chỉ số phải có tooltip (i) giải thích nghĩa (F-08).

## Trong phạm vi (bản hiện tại)

Dashboard gồm **5 khối** đồng bộ trực tiếp với `train_away.event` trên MongoDB, cho **một game là TrainAway**:

1. **Acquisition:** Active Users, New Users
2. **Engagement:** Engagement time, Session time, Sessions / Active User
3. **Retention:** Retention D1, D3, D7 theo ngày cohort
4. **Monetization – Ad:** Impressions, Opt-in, Impressions / DAU, Frequency Show
5. **Level Analysis:** Overview (3 thẻ KPI + 2 biểu đồ) và Detail Metrics by Level (7 cột + xuất CSV F-13)

## Ngoài phạm vi (để sau — chưa có dữ liệu trong MongoDB)

Các hạng mục dưới đây nằm ngoài phạm vi phiên bản hiện tại vì `train_away.event` chưa có dữ liệu tương ứng:

- **Báo cáo mạng quảng cáo mediation bên ngoài:** chưa tích hợp API báo cáo doanh thu / lượt nhấp từ mạng quảng cáo bên ngoài.
- **Phân tích chi phí UA & doanh thu theo chiến dịch / quốc gia:** chưa có dữ liệu chi phí chạy quảng cáo, chưa có sự kiện mua hàng trong app (`0` sự kiện), và phần lớn bản ghi thiếu thông tin phân bổ chiến dịch (`attribution.status: "not_found"`) hoặc vị trí địa lý.
- **Đối chiếu đa nguồn dữ liệu:** sử dụng trực tiếp một nguồn duy nhất là MongoDB (`train_away.event`).
- **Theo dõi gỡ cài đặt ứng dụng:** `train_away.event` chưa ghi nhận sự kiện gỡ ứng dụng.
- **Chỉ số kiếm tiền hoặc hồi sinh theo từng level:** toàn bộ sự kiện `ad_impression` đều có `level_id` rỗng, không có sự kiện mua hàng trong app (`0` bản ghi) và không có sự kiện hồi sinh.
- Nhiều game, phân quyền nhiều mức theo vai trò, cảnh báo tự động, nhập/sửa dữ liệu từ dashboard.

## Chức năng

| ID | Chức năng | Ưu tiên | Tiêu chí chấp nhận |
|---|---|---|---|
| F-01 | **Acquisition:** 2 thẻ Active Users và New Users. Mỗi thẻ có 2 số KPI (Daily, Total), dòng ghi nguồn (`Nguồn: MongoDB`) và biểu đồ đường theo ngày | Must | (a) Mỗi thẻ hiển thị đúng 2 số KPI và 1 dòng nguồn. (b) Với 7 ngày, mỗi đường có 7 điểm. (c) Số khớp công thức trong `02-metrics.md`. |
| F-06 | **Engagement:** 3 số KPI (Engagement time, Session time, Sessions), biểu đồ Daily Engagement Time và Daily Session Time, biểu đồ Sessions / Active User | Must | (a) Thời gian hiển thị dạng `HH:MM:SS`, ví dụ `00:08:15`. (b) Trục Y của biểu đồ thời gian dùng dạng `MM:SS`. (c) Số khớp công thức trong `02-metrics.md`. |
| F-07 | **Retention:** 3 số KPI (Retention D1, D3, D7) và biểu đồ 3 đường theo ngày cohort | Must | (a) Số hiển thị dạng phần trăm có 2 chữ số thập phân, ví dụ `18.83%`. (b) Cohort chưa đủ n ngày thì không vẽ điểm Dn. Điểm có giá trị 0% vẫn được vẽ (Q-14). |
| F-08 | **Chung:** chọn khoảng ngày áp dụng cho mọi khối; tooltip (i) cho mỗi chỉ số; hiển thị "—" khi không có dữ liệu | Must | (a) Đổi khoảng ngày thì mọi khối cập nhật theo. (b) Mỗi chỉ số trong `02-metrics.md` có tooltip với nội dung lấy từ cột "Định nghĩa". (c) Không có ô nào hiển thị `NaN`, `Infinity`, `null` hay ô trống. (d) Biểu đồ hiển thị ngày dạng `DD/MM`; tooltip bảng/biểu đồ hiển thị `DD/MM/YYYY` (Q-13). (e) Ngày được cắt theo giờ UTC+7 (Q-11). |
| F-09 | **Monetization – Ad:** 4 số KPI (Impressions, Opt-in, Impressions / DAU, Frequency Show) và hai biểu đồ xếp chồng dùng chung trục X: trên là cột Impressions, dưới là đường Impressions / DAU (Q-35) | Must | (a) 4 số KPI khớp công thức trong `02`. (b) Hai biểu đồ xếp chồng thẳng hàng theo ngày, mỗi biểu đồ một trục Y. (c) Ngày có Impressions = 0 vẫn hiện trên trục X. |
| F-10 | **Level Analysis Overview:** 3 thẻ (First Open Users, User Start Level 1, Drop Before Level 1), biểu đồ Retain User by Level, Win Rate by Level | Must | (a) Drop Before Level 1 hiển thị dạng `số (phần trăm)`, ví dụ `7 (0.90%)`. (b) Trục X hiển thị level từ 1 đến level lớn nhất có dữ liệu. (c) Một dropdown phiên bản app chung cho cả khối Level Analysis (3 thẻ, 2 biểu đồ và bảng Detail). Chọn một phiên bản thì cả khối chỉ còn số của phiên bản đó (Q-23, Q-40). |
| F-11 | **Detail Metrics by Level:** bảng theo level gồm 7 cột (`Level`, `Users Start Level`, `Retain Level`, `%Delta`, `Play/User`, `Drop From Start To Win`, `Win Rate`), "Tuỳ chọn cột", "Hiển thị" N dòng và phân trang | Must | (a) Đủ 7 cột: `Level` + `M-37`, `M-40` → `M-44`. (b) "Hiển thị 25" thì mỗi trang có tối đa 25 level. (c) Prev/Next chuyển trang và hiển thị "Page x / y". (d) Ẩn một cột qua "Tuỳ chọn cột" thì cột biến mất. (e) Bấm tiêu đề cột Level thì đảo thứ tự sắp xếp. |
| F-12 | **Heat map bảng Level:** tô màu nền theo giá trị cho 3 cột `Users Start Level`, `Drop From Start To Win`, `Win Rate` | Could | Giá trị cao hơn có màu đậm hơn trong cùng cột. |
| F-13 | **Xuất file:** nút xuất CSV (UTF-8 có BOM, mở được bằng Excel) cho bảng Detail Metrics by Level | Should | (a) File xuất có cùng dòng và cột với bảng đang hiển thị, sau khi đã sắp xếp và ẩn cột. (b) Số trong file là giá trị thô. (c) Ô "—" xuất thành ô trống. (d) Tên file `level-detail_DD-MM-YYYY_DD-MM-YYYY.csv`. |

## User Stories

- **US-02** (F-01): Là **quản lý**, tôi muốn thấy ngay số Active và New Users của tuần, để biết game đang tăng hay giảm người chơi.
- **US-04** (F-06, F-07): Là **product**, tôi muốn xem Engagement time, Sessions và Retention D1/D3/D7 theo ngày, để đánh giá bản cập nhật có giữ chân người chơi tốt hơn không.
- **US-05** (F-09): Là **người phụ trách doanh thu quảng cáo**, tôi muốn xem Impressions, Opt-in, Impressions / DAU và Frequency Show theo ngày, để điều chỉnh tần suất quảng cáo.
- **US-06** (F-10, F-11): Là **game designer**, tôi muốn xem tỷ lệ giữ chân và win rate theo từng level, để tìm level quá khó gây rời game.
- **US-07** (F-08): Là **người không rành kỹ thuật**, tôi muốn bấm (i) để đọc giải thích từng chỉ số, để hiểu số mình đang xem.

## Ràng buộc và giả định

- **Nguồn dữ liệu:** đọc trực tiếp collection `train_away.event` trên MongoDB qua `MongoClient` singleton (`maxPoolSize: 8`) để luôn đồng bộ với DB.
- **Giả định A-01:** chỉ có một game là TrainAway.
- **Giả định A-03:** giao diện tiếng Việt, giữ nguyên thuật ngữ tiếng Anh.
- **A-04 (D-03 trong `05-design.md`):** giao diện responsive đa màn hình (mobile, tablet, desktop chuẩn và màn hình rộng `>= 1440px`).
- **Ràng buộc bảo mật:** chuỗi kết nối `MONGODB_URI` chỉ nằm ở biến môi trường backend (`06-architecture.md`).

## Câu hỏi mở

Xem [open-questions.md](open-questions.md). Các câu hỏi về schema thật và kết nối MongoDB (`Q-29`, `Q-30`, `Q-31`, `Q-41`, `Q-42`) đã được kiểm chứng trực tiếp trên `train_away.event`.

## Tiêu chí hoàn thành

- [x] Mỗi chức năng Must có tiêu chí chấp nhận kiểm tra được.
- [x] Mục "Ngoài phạm vi" không rỗng và khớp thực tế dữ liệu DB.
- [x] Có owner cho tài liệu (Q-15): chủ dự án.
