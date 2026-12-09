---
title: Scope + PRD + User Stories — TrainAway Analytics Dashboard
status: draft
owner: Chủ dự án (Q-15)
updated: 2026-12-09
depends_on: [02-metrics.md, open-questions.md]
---

# Scope + PRD — TrainAway Analytics Dashboard

> Nguồn đầu vào: 7 ảnh chụp màn hình một **web tham khảo** do người dùng gửi ngày 07/12/2026. Ảnh chỉ dùng để tham khảo bố cục và loại chỉ số; số liệu và ngày trong ảnh không phải dữ liệu hay thiết kế của TrainAway. Đầu vào còn có câu trả lời của người dùng về mục tiêu, người dùng và phạm vi. Định nghĩa và công thức của mọi chỉ số chỉ nằm trong [02-metrics.md](02-metrics.md). File này chỉ ghi tên chỉ số.

## Mục tiêu

Dashboard phục vụ 4 mục tiêu cho game **TrainAway**:

| ID | Mục tiêu | Câu hỏi dashboard phải trả lời được |
|---|---|---|
| G-01 | Theo dõi UA và ROAS | Mỗi ngày chi bao nhiêu, CPI bao nhiêu, cohort đó hoàn vốn tới đâu sau D0–D7? |
| G-02 | Theo dõi sức khỏe game | Active / New / Uninstall, Engagement và Retention tăng hay giảm theo ngày? |
| G-03 | Cân bằng level | Người chơi rời game ở level nào, level nào có win rate bất thường? |
| G-04 | Doanh thu quảng cáo | Revenue, Impressions và eCPM theo ngày bao nhiêu, mỗi user xem bao nhiêu quảng cáo? |

## Người dùng

| Vai trò | Dùng để | Tần suất |
|---|---|---|
| Người chạy UA | Đọc khối UA Cohort, quyết định tăng hoặc cắt chiến dịch (G-01) | Hằng tuần |
| Game designer | Đọc khối Level Analysis để chỉnh độ khó (G-03) | Hằng tuần |
| Dev / Product | Theo dõi Acquisition, Engagement, Retention, Ad (G-02, G-04) | Hằng tuần |
| Quản lý | Xem tổng quan qua các thẻ KPI, không cần hiểu kỹ thuật | Hằng tuần |

Có người dùng không rành kỹ thuật, nên mỗi chỉ số phải có tooltip (i) giải thích nghĩa (F-08).

## Trong phạm vi (bản đầu)

Bản đầu có đủ 7 khối giống web tham khảo, chỉ cho **một game là TrainAway**:

1. Acquisition: Active Users, New Users, Uninstall Users
2. Biểu đồ và bảng LevelPlay Unity theo ngày
3. Daily UA Cohort: Spent, CPI, Install và ROAS
4. Engagement
5. Retention
6. Monetization: Ad
7. Level Analysis: Overview và Detail Metrics by Level

Ngoài 7 khối trên, bản đầu có thêm chức năng xuất file CSV (mở được bằng Excel) cho các bảng (F-13), theo câu trả lời Q-16.

## Ngoài phạm vi (để sau)

Người dùng đã xác nhận 4 mục sau ngày 07/12/2026 (Q-16):

- Nhiều game hoặc chuyển đổi giữa các game.
- Đăng nhập với nhiều mức phân quyền theo vai trò.
- Cảnh báo tự động (email hoặc chat) khi chỉ số tụt.
- Dữ liệu realtime trong ngày. Bản đầu chỉ cập nhật theo ngày.

Hai mục dưới đây do Agent đề xuất và người dùng chưa xác nhận:

- Nhập hoặc sửa dữ liệu từ dashboard.
- Chỉ số IAP chi tiết ngoài cột Total IAP theo level.

## Chức năng

| ID | Chức năng | Ưu tiên | Tiêu chí chấp nhận |
|---|---|---|---|
| F-01 | **Acquisition:** 3 thẻ Active Users, New Users, Uninstall Users. Mỗi thẻ có 2 số KPI (Daily, Total), dòng ghi nguồn và biểu đồ đường theo ngày | Must | (a) Mỗi thẻ hiển thị đúng 2 số KPI và 1 dòng nguồn. (b) Với 8 ngày, mỗi đường có đúng 8 điểm. (c) Thẻ Active Users có 2 đường: BigQuery nét liền, LevelPlay Unity nét đứt. (d) Hover một điểm thì tooltip hiển thị giá trị của mọi đường tại ngày đó. (e) Số khớp công thức trong `02-metrics.md`. |
| F-02 | **LevelPlay Unity theo ngày:** hai biểu đồ đường xếp chồng dùng chung trục X, mỗi biểu đồ hiển thị một chỉ số do người dùng chọn (Q-35), kèm bảng theo ngày có 13 cột chỉ số như web tham khảo (Q-24) | Must | (a) Bảng có cột Ngày và 13 cột chỉ số theo thứ tự M-11 → M-22, rồi Active Users (M-02). Thứ tự này tạm dùng vì không có ảnh web tham khảo (Q-40). (b) Ô không có dữ liệu hiển thị "—". (c) Bảng tô heat map theo từng cột, mọi cột cùng một tông xanh, mỗi cột chuẩn hóa riêng, giá trị cao màu đậm hơn (Q-35). (d) Hiển thị số dòng đang thấy trên tổng số dòng, ví dụ "8 / 8 dòng". |
| F-03 | **Tìm kiếm và sắp xếp bảng LevelPlay:** ô tìm theo ngày hoặc giá trị, chọn cột sắp xếp, nút Tăng dần / Giảm dần | Should | (a) Gõ một ngày theo dạng `DD/MM` thì bảng chỉ còn dòng của ngày đó. (b) Bấm nút sắp xếp thì thứ tự dòng đổi theo cột đang chọn. |
| F-04 | **Daily UA Cohort:** bảng theo ngày gồm Spent, CPI, Install / Ads conv., Google Ads ROAS và ROAS D0–D7 | Must | (a) Mỗi ngày trong khoảng chọn có 1 dòng. (b) Ngày Install = 0 thì CPI hiển thị "—". (c) Ô ROAS Dn của cohort chưa đủ n ngày hiển thị "—". (d) Mỗi tiêu đề cột có tooltip (i). |
| F-05 | **Bộ lọc UA Cohort:** ô tìm kiếm, tìm theo tên hoặc ID campaign, chọn chiến dịch, chọn quốc gia, ô số ngày (mặc định 7), cột sắp xếp, nút "Lấy dữ liệu" và "Tải lại bảng ROAS" | Must | (a) Chọn một chiến dịch rồi bấm "Lấy dữ liệu" thì bảng chỉ còn số của chiến dịch đó. (b) Ô số ngày là số ngày lùi lại (Q-22): đặt N = 7 thì bảng có đúng 7 dòng: 7 ngày tính lùi từ ngày kết thúc, gồm cả ngày kết thúc. (c) "Tải lại bảng ROAS" lấy lại dữ liệu mới nhất, không cần tải lại trang. (d) Đổi khoảng ngày chung thì bảng UA tải lại ngay. Chiến dịch, quốc gia và N chỉ áp dụng khi bấm "Lấy dữ liệu" (Q-40). |
| F-06 | **Engagement:** 3 số KPI (Engagement time, Session time, Sessions), biểu đồ Daily Engagement Time và Daily Session Time, biểu đồ Sessions / Active User | Must | (a) Thời gian hiển thị dạng `HH:MM:SS`, ví dụ `00:08:15`. (b) Trục Y của biểu đồ thời gian dùng dạng `MM:SS`. (c) Với 8 ngày, mỗi đường có 8 điểm. |
| F-07 | **Retention:** 3 số KPI (Retention D1, D3, D7) và biểu đồ 3 đường theo ngày cohort | Must | (a) Số hiển thị dạng phần trăm có 2 chữ số thập phân, ví dụ `18.83%`. (b) Cohort chưa đủ n ngày thì không vẽ điểm Dn. Điểm có giá trị 0% vẫn được vẽ (Q-14). |
| F-08 | **Chung:** chọn khoảng ngày áp dụng cho mọi khối; tooltip (i) cho mỗi chỉ số; hiển thị "—" khi không có dữ liệu | Must | (a) Đổi khoảng ngày thì mọi khối cập nhật theo. (b) Mỗi chỉ số trong `02-metrics.md` có tooltip với nội dung lấy từ cột "Định nghĩa". (c) Không có ô nào hiển thị `NaN`, `Infinity`, `null` hay ô trống. (d) Biểu đồ hiển thị ngày dạng `DD/MM`; mọi bảng hiển thị dạng `DD/MM/YYYY` (Q-13). (e) Ngày được cắt theo giờ UTC+7 (Q-11). |
| F-09 | **Monetization – Ad:** 4 số KPI (Impressions, Opt-in, Impressions / DAU, Frequency Show) và hai biểu đồ xếp chồng dùng chung trục X: trên là cột Impressions, dưới là đường Impressions / DAU (Q-35) | Must | (a) 4 số KPI khớp công thức trong `02`. (b) Hai biểu đồ xếp chồng thẳng hàng theo ngày, mỗi biểu đồ một trục Y; không có biểu đồ hai trục Y. (c) Ngày có Impressions = 0 vẫn hiện trên trục X. |
| F-10 | **Level Analysis Overview:** 3 thẻ (First Open Users, User Start Level 1, Drop Before Level 1), biểu đồ Retain User by Level, Win Rate by Level, IAP & Reward by Level (hai biểu đồ cột xếp chồng chung trục X, Q-35) | Must | (a) Drop Before Level 1 hiển thị dạng `số (phần trăm)`, ví dụ `50 (6.34%)`. (b) Trục X hiển thị level từ 1 đến level lớn nhất có dữ liệu. (c) Một dropdown phiên bản app chung cho cả khối Level Analysis (3 thẻ, 3 biểu đồ và bảng Detail). Chọn một phiên bản thì cả khối chỉ còn số của phiên bản đó (Q-23, Q-40). |
| F-11 | **Detail Metrics by Level:** bảng theo level, gồm 16 cột chỉ số như web tham khảo (Q-24), "Tuỳ chọn cột", "Hiển thị" N dòng và phân trang | Must | (a) Có đủ 16 cột chỉ số: M-37, M-40 → M-54. Danh sách này tạm dùng vì không có ảnh web tham khảo (Q-40). (b) "Hiển thị 25" thì mỗi trang có tối đa 25 level. (c) Prev/Next chuyển trang và hiển thị "Page x / y". (d) Ẩn một cột qua "Tuỳ chọn cột" thì cột biến mất. (e) Bấm tiêu đề cột Level thì đảo thứ tự sắp xếp. |
| F-13 | **Xuất file:** nút xuất CSV (UTF-8 có BOM, mở được bằng Excel; không làm .xlsx ở bản đầu, Q-28) cho bảng LevelPlay theo ngày, bảng UA Cohort và bảng Detail Metrics by Level | Should | (a) File xuất có cùng dòng và cột với bảng đang hiển thị, sau khi đã áp bộ lọc, tìm kiếm và ẩn cột. (b) Số trong file là giá trị thô, không có dấu phân cách hàng nghìn hay ký hiệu tiền. Đơn vị ghi ở tiêu đề cột. (c) Ô "—" xuất thành ô trống. (d) Tên file có tên bảng và khoảng ngày, ví dụ `ua-cohort_01-11-2026_07-11-2026.csv`. Các quy tắc (b), (c), (d) chọn theo thông lệ (Q-28). (e) Bảng UA: mỗi Dn xuất thành 2 cột `ROAS_Dn (%)` và `Retention_Dn (%)` (Q-40). |
| F-12 | **Heat map bảng Level:** tô màu nền theo giá trị cho các cột Users Start Level, Drop From Start To Win, Win Rate, %User Ad Reward, %User Ad Inter, Ads Inter/User | Could | Giá trị cao hơn có màu đậm hơn trong cùng cột. |

## User Stories

- **US-01** (F-04, F-05): Là **người chạy UA**, tôi muốn xem Spent, CPI và ROAS D0–D7 theo từng ngày cài và từng chiến dịch, để quyết định tăng hay cắt ngân sách.
- **US-02** (F-01): Là **quản lý**, tôi muốn thấy ngay số Active, New và Uninstall Users của tuần, để biết game đang tăng hay giảm người chơi.
- **US-03** (F-01): Là **dev / product**, tôi muốn so Active Users giữa BigQuery và LevelPlay trên cùng biểu đồ, để phát hiện lệch dữ liệu giữa hai nguồn.
- **US-04** (F-06, F-07): Là **product**, tôi muốn xem Engagement time, Sessions và Retention D1/D3/D7 theo ngày, để đánh giá bản cập nhật có giữ chân người chơi tốt hơn không.
- **US-05** (F-02, F-09): Là **người phụ trách doanh thu**, tôi muốn xem Revenue, Impressions, eCPM và Impressions / DAU theo ngày, để điều chỉnh tần suất quảng cáo.
- **US-06** (F-10, F-11): Là **game designer**, tôi muốn xem tỷ lệ giữ chân và win rate theo từng level, để tìm level quá khó gây rời game.
- **US-07** (F-08): Là **người không rành kỹ thuật**, tôi muốn bấm (i) để đọc giải thích từng chỉ số, để hiểu số mình đang xem.

## Ràng buộc và giả định

- **Nguồn dữ liệu:** BigQuery cho Acquisition, Engagement, Retention, Ad và Level; LevelPlay Unity cho khối LevelPlay và đường đối chiếu. UA Cohort lấy chi phí từ Google Ads qua BigQuery (Q-04, thông lệ, cần kiểm chứng ở Q-29). Chi tiết thuộc giai đoạn 2 (`03-data-sources.md`).
- **Giả định A-01:** chỉ có một game là TrainAway.
- **A-02 (đã xác nhận, Q-16):** dữ liệu cập nhật theo ngày, không cần realtime.
- **Giả định A-03:** giao diện tiếng Việt, giữ nguyên thuật ngữ tiếng Anh như web tham khảo.
- **A-04 (cập nhật 09/12/2026, D-03 trong `05-design.md`):** giao diện responsive đa màn hình (mobile, tablet, desktop chuẩn và màn hình rộng `>= 1440px`), bỏ ràng buộc chỉ hỗ trợ desktop.
- **Ràng buộc bảo mật:** API key và service account chỉ nằm ở backend (chi tiết ở `06-architecture.md`).
- Chưa có thông tin về thời hạn và ngân sách. Không ghi gì cho hai mục này.

## Câu hỏi mở

Xem [open-questions.md](open-questions.md). Mọi câu liên quan đến file này đã có câu trả lời; một số do Agent chọn theo thông lệ (xem cột Trạng thái). Còn mở: Q-29, kiểm chứng với dữ liệu thật.

## Tiêu chí hoàn thành

- [x] Mỗi chức năng Must có tiêu chí chấp nhận kiểm tra được.
- [x] Mục "Ngoài phạm vi" không rỗng.
- [x] Người dùng xác nhận danh sách "Ngoài phạm vi" (Q-16). Riêng 2 mục do Agent đề xuất vẫn chưa được xác nhận.
- [x] Có owner cho tài liệu (Q-15): chủ dự án.
