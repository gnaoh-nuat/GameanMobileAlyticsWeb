---
title: Metrics Definition (KPI Dictionary) — TrainAway Analytics Dashboard
status: draft
owner: Chủ dự án (Q-15)
updated: 2026-12-08
depends_on: [01-scope-prd.md, open-questions.md]
---

# Metrics Definition

Đây là **nơi duy nhất** ghi định nghĩa và công thức của chỉ số. Các tài liệu khác chỉ trỏ tới mã `M-xx` trong file này.

## Quy ước

**Cột "Căn cứ"** cho biết mức tin cậy của mỗi dòng:
- `Đã xác nhận`: người dùng đã chọn định nghĩa này trong open-questions. Ghi kèm mã câu hỏi.
- `Thông lệ`: Agent chọn theo cách các dashboard phân tích game tương tự thường làm, được người dùng ủy quyền ngày 07/12/2026. Chưa kiểm chứng với dữ liệu thật (Q-29).
- `Kiểm chứng (web tham khảo)`: công thức được thử bằng các số trong ảnh web tham khảo và ra kết quả khớp. Phép tính có ghi kèm. Điều này chỉ cho thấy web tham khảo tính như vậy; các số đó không phải dữ liệu TrainAway.
- `Suy luận`: đoán từ tên cột, nhãn hoặc tooltip của web tham khảo. Chưa thử được bằng số.
- `TODO`: chưa đủ thông tin. Mỗi TODO có mã câu hỏi tương ứng trong [open-questions.md](open-questions.md).

**Cột "Nguồn":**
- `BQ`: BigQuery.
- `LP`: LevelPlay Unity.
- `Google Ads (qua BQ)`: dữ liệu Google Ads được chuyển vào BigQuery bằng Data Transfer Service (Q-04, thông lệ).
- **Tên event và cột** theo schema chuẩn của Firebase Analytics export (Q-17, thông lệ). Schema chi tiết và ánh xạ chỉ số → cột ở [04-data-dictionary.md](04-data-dictionary.md). Chưa kiểm chứng với dữ liệu thật (Q-29).

**Khoảng ngày:** người dùng chọn khoảng ngày `[start, end]`. `N` là số ngày lịch trong khoảng, kể cả ngày nguồn không có dữ liệu (Q-40). Ví dụ chọn 8 ngày liên tiếp thì N = 8. **Ngày được cắt theo giờ UTC+7, tức giờ Việt Nam (Q-11, đã trả lời).** **Ngoại lệ:** LevelPlay API chỉ trả ngày theo UTC và không đổi được, nên khối LevelPlay dùng ngày UTC (BR-02, Q-32).

**Quy tắc chung cho chỉ số tính ra:**
- **R-01:** mẫu số bằng 0 hoặc không có dữ liệu thì hiển thị `—`. Không hiển thị `0`, `NaN` hay `Infinity`.
- **R-02:** ngày không có dữ liệu ở nguồn thì hiển thị `—` và biểu đồ không vẽ điểm. Ngày nguồn trả về đúng 0 thì hiển thị `0` và vẫn vẽ điểm (Q-14, đã trả lời).
- **R-03:** các số Daily / Total trên thẻ KPI tính trên toàn bộ khoảng ngày đang chọn.

**Định dạng hiển thị:**
- Số nguyên: `1,114`.
- Phần trăm: `18.83%`.
- Thời gian: `HH:MM:SS`.
- Tiền USD: `$0.0000`. Tiền VND: `472,260đ`.
- Ngày trong biểu đồ dùng `DD/MM`. Ngày trong mọi bảng, kể cả bảng UA, dùng `DD/MM/YYYY` (Q-13, đã trả lời).
- **R-04 (tiền tệ, Q-12):** mỗi cột giữ đơn vị gốc của nguồn: UA dùng VND, LevelPlay và Level dùng USD. Phép tính trộn hai đơn vị, như ROAS, phải quy đổi theo tỷ giá USD/VND cố định đặt trong cấu hình. Tỷ giá lấy từ biến cấu hình `USD_VND_RATE`, cập nhật tay đầu mỗi tháng (Q-27).

---

## 1. Acquisition

| ID | Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Nguồn chuẩn | Độ chi tiết | Khi không có dữ liệu | Định dạng | Căn cứ |
|---|---|---|---|---|---|---|---|---|---|---|
| M-01 | Active Users (BigQuery) | Số user có tương tác với game trong một ngày | `COUNT(DISTINCT user_pseudo_id)` có event `user_engagement` trong ngày | người | BQ | **Chuẩn** (Q-01) | ngày | — | 1,114 | Thông lệ (Q-17) |
| M-02 | Active Users (LevelPlay Unity) | Active Users do LevelPlay báo cáo, dùng để đối chiếu với M-01 | Lấy nguyên giá trị LevelPlay trả về theo ngày | người | LP | Chỉ đối chiếu, vẽ nét đứt (Q-01) | ngày | — | 1,114 | Suy luận |
| M-03 | Daily actives | Trung bình số Active Users mỗi ngày trong khoảng | `SUM(M-01 theo ngày) / N` | người/ngày | BQ | BQ | khoảng ngày | — | 191 | Đã xác nhận (Q-02). Khớp web tham khảo: tổng các điểm trên biểu đồ ≈ 1,514; 1,514 ÷ 8 ≈ 189 |
| M-04 | Total actives | Số user distinct hoạt động ít nhất 1 lần trong cả khoảng | `COUNT(DISTINCT user)` trên toàn khoảng | người | BQ | BQ | khoảng ngày | — | 1,114 | Đã xác nhận (Q-02) |
| M-05 | New Users | Số user mở game lần đầu trong ngày | `COUNT(DISTINCT user_pseudo_id)` có event `first_open` trong ngày | người | BQ | BQ | ngày | — | 1,110 | Thông lệ (Q-17) |
| M-06 | Daily new users | Trung bình New Users mỗi ngày | `SUM(M-05) / N` | người/ngày | BQ | BQ | khoảng ngày | — | 139 | Thông lệ (Q-03). Khớp web tham khảo: 1,110 ÷ 8 = 138.75 ≈ 139 |
| M-07 | Total new users | Tổng New Users trong khoảng | `SUM(M-05)` | người | BQ | BQ | khoảng ngày | — | 1,110 | Suy luận |
| M-08 | Uninstall Users | Số user gỡ game trong ngày. **Chỉ Android** | `COUNT(DISTINCT user_pseudo_id)` có event `app_remove` trong ngày | người | BQ | BQ | ngày | — | 715 | Thông lệ (Q-20) |
| M-09 | Daily uninstalls | Trung bình Uninstall Users mỗi ngày | `SUM(M-08) / N` | người/ngày | BQ | BQ | khoảng ngày | — | 89 | Thông lệ (Q-03). Khớp web tham khảo: 715 ÷ 8 = 89.4 ≈ 89 |
| M-10 | Total uninstalls | Tổng Uninstall Users trong khoảng | `SUM(M-08)` | người | BQ | BQ | khoảng ngày | — | 715 | Suy luận |

## 2. LevelPlay Unity theo ngày

Mọi chỉ số trong nhóm này lấy từ LevelPlay. Nguồn chuẩn là LP, trừ Active Users (xem M-01/M-02). LevelPlay Reporting API v1 có đủ metric gốc cho mọi dòng dưới đây (ánh xạ ở `04`). Tài liệu API chỉ ghi tên metric, không ghi định nghĩa, nên phần định nghĩa vẫn là định nghĩa phổ biến.

| ID | Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Nguồn chuẩn | Độ chi tiết | Khi không có dữ liệu | Định dạng | Căn cứ |
|---|---|---|---|---|---|---|---|---|---|---|
| M-11 | Revenue | Doanh thu quảng cáo trong ngày | Giá trị LP trả về | USD | LP | LP | ngày | — | $0.0000 | Suy luận |
| M-12 | Impressions (LP) | Số lần hiển thị quảng cáo trong ngày | Giá trị LP trả về | lần | LP | Chỉ dùng trong khối LevelPlay; KPI dùng M-32 (Q-25) | ngày | — | 1,114 | Suy luận |
| M-13 | eCPM | Doanh thu trên 1,000 lượt hiển thị | `M-11 / M-12 × 1000`. Nếu M-12 = 0 thì `—` | USD | LP | LP | ngày | — | $0.0000 | Suy luận |
| M-14 | Clicks | Số lần bấm vào quảng cáo | Giá trị LP trả về | lần | LP | LP | ngày | — | 1,114 | Suy luận |
| M-15 | Click-through Rate | Tỷ lệ bấm trên lượt hiển thị | `M-14 / M-12`. Nếu M-12 = 0 thì `—` | % | LP | LP | ngày | — | 18.83% | Suy luận |
| M-16 | Sessions (LP) | Số phiên chơi do LP ghi nhận | Giá trị LP trả về | phiên | LP | Chỉ dùng trong khối LevelPlay; KPI dùng BQ (Q-25) | ngày | — | 1,114 | Suy luận |
| M-17 | Engaged Sessions | Số phiên có ít nhất 1 impression quảng cáo, theo cách LP báo cáo | Giá trị LP trả về | phiên | LP | LP | ngày | — | 1,114 | Thông lệ (Q-10) |
| M-18 | Impressions / Session | Số lượt hiển thị trung bình mỗi phiên | `M-12 / M-16`. Nếu M-16 = 0 thì `—` | lần/phiên | LP | LP | ngày | — | 0.00 | Suy luận |
| M-19 | Impressions / Engaged Session | Số lượt hiển thị trung bình mỗi phiên có tương tác | `M-12 / M-17`. Nếu M-17 = 0 thì `—` | lần/phiên | LP | LP | ngày | — | 0.00 | Suy luận |
| M-20 | Revenue / Active User | Doanh thu quảng cáo trung bình mỗi user (ARPDAU quảng cáo) | `M-11 / M-02`. Nếu M-02 = 0 thì `—` | USD/người | LP | LP | ngày | — | $0.0000 | Suy luận |
| M-21 | Sessions / Active User (LP) | Số phiên trung bình mỗi user | `M-16 / M-02`. Nếu M-02 = 0 thì `—` | phiên/người | LP | Chỉ dùng trong khối LevelPlay; KPI dùng M-30 (Q-25) | ngày | — | 0.00 | Suy luận |
| M-22 | Impressions / Active User (LP) | Số lượt hiển thị trung bình mỗi user | `M-12 / M-02`. Nếu M-02 = 0 thì `—` | lần/người | LP | Chỉ dùng trong khối LevelPlay; KPI dùng M-33 (Q-25) | ngày | — | 0.00 | Suy luận |

Active Users trong bảng này dùng M-02.

## 3. Daily UA Cohort

Một **cohort** là nhóm user cài game trong cùng một ngày. Chi phí và conversion lấy từ Google Ads (Q-04); doanh thu cohort lấy từ BigQuery. Bộ lọc chiến dịch và quốc gia áp dụng cho mọi cột.

| ID | Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Nguồn chuẩn | Độ chi tiết | Khi không có dữ liệu | Định dạng | Căn cứ |
|---|---|---|---|---|---|---|---|---|---|---|
| M-23 | Spent | Chi phí quảng cáo Google Ads trong ngày | Tổng cost của các campaign theo bộ lọc | VND | Google Ads (qua BQ) | Google Ads (Q-04) | ngày | `0đ` nếu không chi | 472,260đ | Thông lệ (Q-04). Đơn vị VND theo R-04 |
| M-24 | Install / Ads conv. | Số conversion (lượt cài) do Google Ads báo | Tổng conversions của các campaign theo bộ lọc | lượt | Google Ads (qua BQ) | Google Ads (Q-04) | ngày | 0 | 190 | Thông lệ (Q-21). Google Ads không có cột install riêng, nên install = conversions khi conversion action là lượt cài (Q-33) |
| M-25 | CPI | Chi phí cho mỗi lượt cài | `M-23 / M-24`. Nếu M-24 = 0 thì `—` | VND | Google Ads (qua BQ) | — | ngày | — | 2,486đ | Kiểm chứng (web tham khảo): 472,260 ÷ 190 = 2,485.6 ≈ 2,486; 325,151 ÷ 131 = 2,482 ✓ |
| M-26 | Google Ads ROAS | ROAS do Google Ads tự báo | `Conversion value / Cost` của Google Ads. Nếu Cost = 0 thì `—` | % | Google Ads (qua BQ) | Google Ads (Q-04) | ngày | — | 0.00% | Thông lệ (Q-21). Khác M-27, vì M-27 tính từ doanh thu thật trong game |
| M-27 | ROAS Dn (n = 0..7) | Số lớn: doanh thu lũy kế của cohort đến ngày thứ n sau cài ÷ Spent của cohort. Số nhỏ: retention của cohort tại Dn (D0 = 100%) | ROAS: `(Doanh thu QC + IAP gross của cohort đến Dn, USD × tỷ giá theo R-04) / M-23`. Retention: như M-31, áp cho cohort của dòng đó. Nếu M-23 = 0 thì `—`; cohort chưa đủ n ngày thì `—` | % | BQ (doanh thu) + Google Ads (Spent) | BQ | cohort × n | — | `24.00%` `0.02%` | Thông lệ (Q-05) |

## 4. Engagement

| ID | Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Nguồn chuẩn | Độ chi tiết | Khi không có dữ liệu | Định dạng | Căn cứ |
|---|---|---|---|---|---|---|---|---|---|---|
| M-28 | Engagement time | Thời gian tương tác trung bình của mỗi Active User trong một ngày | Theo ngày: `Tổng thời gian tương tác trong ngày / M-01`. Thẻ KPI: trung bình các giá trị theo ngày. Nếu M-01 = 0 thì `—` | giây | BQ | BQ | ngày + khoảng | — | 00:08:15 | Đã xác nhận (Q-18). Thẻ KPI có tính trung bình có trọng số hay không là suy luận |
| M-29 | Session time | Thời lượng trung bình của một phiên | `Tổng engagement_time_msec theo ga_session_id / Số phiên`. Nếu Số phiên = 0 thì `—` | giây | BQ | BQ | ngày + khoảng | — | 00:04:11 | Thông lệ (Q-17) |
| M-30 | Sessions / Active User (BigQuery) | Số phiên trung bình mỗi Active User. Đây là KPI "Sessions" trên thẻ | `Số phiên / M-01`. Nếu M-01 = 0 thì `—` | phiên/người | BQ | BQ (web tham khảo ghi "Nguồn chính: BigQuery") | ngày + khoảng | — | 1.97 | Đã xác nhận (Q-18) |

## 5. Retention

| ID | Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Nguồn chuẩn | Độ chi tiết | Khi không có dữ liệu | Định dạng | Căn cứ |
|---|---|---|---|---|---|---|---|---|---|---|
| M-31 | Retention Dn (n = 1, 3, 7) | Tỷ lệ user mới của một ngày cài quay lại chơi **đúng** vào ngày thứ n sau đó | `User của cohort ngày d có hoạt động vào đúng ngày d+n / M-05(d)`. Thẻ KPI: trung bình có trọng số theo cỡ cohort, tức `Σ user quay lại / Σ M-05` của các cohort đủ n ngày. Nếu M-05(d) = 0 hoặc d+n ≥ hôm nay (hôm nay chưa có dữ liệu, A-02; Q-40) thì `—` | % | BQ | BQ | ngày cohort | — | 18.83% | Đã xác nhận (Q-19) |

## 6. Monetization – Ad

| ID | Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Nguồn chuẩn | Độ chi tiết | Khi không có dữ liệu | Định dạng | Căn cứ |
|---|---|---|---|---|---|---|---|---|---|---|
| M-32 | Impressions (BQ) | Số lượt hiển thị quảng cáo ghi nhận bằng event trong game, mọi loại quảng cáo | `COUNT(event ad_impression)` | lần | BQ | **Chuẩn** (Q-25) | ngày + khoảng | 0 | 97 | Kiểm chứng (web tham khảo): tổng các cột 15+7+5+24+19+17+10 = 97 ✓ |
| M-33 | Impressions / DAU | Lượt hiển thị trung bình mỗi Active User | `M-32 / M-01`. Thẻ KPI dùng `SUM(M-32) / SUM(M-01)`. Nếu mẫu số = 0 thì `—` | lần/người | BQ | BQ | ngày + khoảng | — | 0.06 | Kiểm chứng (web tham khảo): 97 ÷ ≈1,514 ≈ 0.064; một ngày trong ảnh: 24 ÷ ≈360 ≈ 0.067 ✓ (giá trị DAU đọc từ biểu đồ) |
| M-34 | Opt-in | Tỷ lệ Active User đã xem ít nhất 1 quảng cáo rewarded | Theo ngày: `User có ≥ 1 impression rewarded / M-01`. Thẻ KPI: `User distinct có rewarded trong khoảng / M-04`. Nếu mẫu số = 0 thì `—` | % | BQ | BQ | ngày + khoảng | — | 4.45% | Đã xác nhận (Q-06). Mẫu số M-04 trên thẻ KPI là suy luận |
| M-35 | Frequency Show | Số lượt hiển thị trung bình trên mỗi user đã xem quảng cáo | `M-32 / Số user distinct có ≥ 1 impression`. Nếu mẫu số = 0 thì `—` | lần/người | BQ | BQ | khoảng | — | 1.43 | Đã xác nhận (Q-07) |

Biểu đồ khối Ad cần thêm đường nét đứt Impressions của LevelPlay (M-12) để đối chiếu (Q-25). Web tham khảo không có đường này.

M-32 → M-35 cần game **tự gửi** event `ad_impression` vào Firebase. Event `ad_impression` tự động không được export sang BigQuery (Q-31).

## 7. Level Analysis

`Level L` là số thứ tự level, bắt đầu từ 1. Nhóm này dùng cohort user có `first_open` trong khoảng ngày đang chọn, lọc thêm theo phiên bản app (Q-23). Event của cohort được tính từ `first_open` tới hết ngày kết thúc của khoảng (Q-40). Level của mỗi event lấy từ tham số level gắn trên `level_start`/`level_end`, `ad_impression` và `in_app_purchase`; tên event và tham số là quy ước đề xuất, cần dev xác nhận (Q-30).

| ID | Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Nguồn chuẩn | Độ chi tiết | Khi không có dữ liệu | Định dạng | Căn cứ |
|---|---|---|---|---|---|---|---|---|---|---|
| M-36 | First Open Users | Số user của cohort Level Analysis: user có `first_open` trong khoảng ngày đang chọn | `COUNT(DISTINCT user_pseudo_id)` có `first_open` trong khoảng, theo bộ lọc phiên bản app | người | BQ | BQ | khoảng | — | 789 | Thông lệ (Q-23). Trên web tham khảo số này (789) khác Total new users (1,110), có thể do họ định nghĩa khác; TrainAway dùng định nghĩa ở dòng này |
| M-37 | Users Start Level (L) | Số user distinct bắt đầu level L ít nhất 1 lần | `COUNT(DISTINCT user)` có sự kiện bắt đầu level L | người | BQ | BQ | level | 0 | 739 | Suy luận |
| M-38 | Drop Before Level 1 | Số user mở game nhưng không bắt đầu level 1 | `M-36 − M-37(1)`. Tỷ lệ: `/ M-36` | người, % | BQ | BQ | khoảng | — | 50 (6.34%) | Kiểm chứng (web tham khảo): 789 − 739 = 50; 50 ÷ 789 = 6.34% ✓ |
| M-39 | User Win Level (L) | Số user distinct thắng level L ít nhất 1 lần | `COUNT(DISTINCT user)` có sự kiện thắng level L | người | BQ | BQ | level | 0 | 1,114 | Suy luận |
| M-40 | Retain Level / % User Start (L) | Tỷ lệ user còn tới level L so với level 1 | `M-37(L) / M-37(1)` | % | BQ | BQ | level | — | 43.17% | Kiểm chứng (web tham khảo): 319 ÷ 739 = 43.17% ✓; 170 ÷ 739 = 23.00% ✓ |
| M-41 | %Delta (L) | Phần trăm Retain thay đổi so với level trước | `M-40(L) − M-40(L−1)`, tính trên số chưa làm tròn. Level 1 = 0.00% | điểm % | BQ | BQ | level | — | −56.83% | Kiểm chứng (web tham khảo): 43.17 − 100 = −56.83 ✓; 23.00 − 43.17 = −20.17 ≈ −20.16 ✓. Cách làm tròn: thông lệ (Q-09) |
| M-42 | Play/User (L) | Số lượt chơi trung bình mỗi user ở level L | `Số lượt bắt đầu level L / M-37(L)` | lượt/người | BQ | BQ | level | — | 1.30 | Suy luận |
| M-43 | Drop From Start To Win (L) | Tỷ lệ user đã bắt đầu level L nhưng chưa từng thắng level L | `(M-37(L) − M-39(L)) / M-37(L)`. Nếu M-37(L) = 0 thì `—` | % | BQ | BQ | level | — | 51.96% | Đã xác nhận (Q-08). Chưa kiểm chứng bằng số, vì web tham khảo không có cột User Win Level |
| M-44 | Win Rate (L) | Tỷ lệ thắng trên mỗi lượt chơi level L | `Số lượt thắng L / Số lượt bắt đầu L`. Nếu mẫu số = 0 thì `—` | % | BQ | BQ | level | — | 61.50% | Đã xác nhận (Q-08) |
| M-45 | P-rate (L) | Purchase rate: tỷ lệ user ở level L có mua IAP | `User có in_app_purchase ở L / M-37(L)`. Nếu M-37(L) = 0 thì `—` | % | BQ | BQ | level | — | 0.00% | Thông lệ (Q-08) |
| M-46 | %User Ad Reward (L) | Tỷ lệ user ở level L đã xem ít nhất 1 quảng cáo rewarded | `User có impression rewarded ở level L / M-37(L)` | % | BQ | BQ | level | — | 16.64% | Suy luận |
| M-47 | Ads Reward/User (L) | Số lượt rewarded trung bình mỗi user ở level L | `Số impression rewarded ở L / M-37(L)` | lần/người | BQ | BQ | level | — | 0.19 | Suy luận |
| M-48 | %User Ad Inter (L) | Tỷ lệ user ở level L đã thấy ít nhất 1 quảng cáo interstitial | `User có impression interstitial ở L / M-37(L)` | % | BQ | BQ | level | — | 19.22% | Suy luận |
| M-49 | Ads Inter/User (L) | Số lượt interstitial trung bình mỗi user ở level L | `Số impression interstitial ở L / M-37(L)` | lần/người | BQ | BQ | level | — | 0.22 | Suy luận |
| M-50 | Doanh thu QC (USD) (L) | Doanh thu quảng cáo phát sinh ở level L | `SUM(value)` của event `ad_impression` gắn level L | USD | BQ | BQ | level | — | $0.0000 | Thông lệ (Q-26) |
| M-51 | eCPM (USD) (L) | eCPM của quảng cáo ở level L | `M-50 / (Tổng impression ở L) × 1000`. Nếu mẫu số = 0 thì `—` | USD | BQ | BQ | level | — | $0.0000 | Thông lệ (Q-26) |
| M-52 | Doanh thu/User (USD) (L) | Doanh thu quảng cáo trung bình mỗi user ở level L | `M-50 / M-37(L)`. Nếu mẫu số = 0 thì `—` | USD/người | BQ | BQ | level | — | $0.0000 | Thông lệ (Q-26) |
| M-53 | %User Revive (L) | Tỷ lệ user dùng hồi sinh ở level L | `User có sự kiện revive ở L / M-37(L)` | % | BQ | BQ | level | — | 0.00% | Suy luận |
| M-54 | Avg Revive (L) | Số lần hồi sinh trung bình mỗi user ở level L | `Tổng lượt revive ở L / M-37(L)`. Nếu mẫu số = 0 thì `—` | lần/người | BQ | BQ | level | — | 0.00 | Thông lệ (Q-09) |
| M-55 | Total IAP (L) | Số giao dịch IAP ở level L | `COUNT(event in_app_purchase)` gắn level L | giao dịch | BQ | BQ | level | 0 | 0 | Thông lệ (Q-26) |
| M-56 | Total Reward (L) | Tổng lượt hiển thị rewarded ở level L | `Số impression rewarded ở L`. Trục phải của biểu đồ ghi "Reward Impressions" | lần | BQ | BQ | level | 0 | 1,114 | Suy luận |

---

## Câu hỏi mở

Xem [open-questions.md](open-questions.md). Các câu Q-01 → Q-28 đã có câu trả lời. Các câu còn mở:
- Q-29: kiểm chứng với dữ liệu thật.
- Q-30 → Q-34: phát sinh khi đọc tài liệu nguồn ở giai đoạn 2.

## Thay đổi ở giai đoạn 2 (07/12/2026)

- Phần Khoảng ngày: LevelPlay dùng ngày UTC. Lý do: tài liệu Reporting API v1 chỉ nhận và trả ngày theo UTC.
- Nhóm 2 (LevelPlay): tài liệu API có đủ metric gốc nhưng không ghi định nghĩa.
- M-24: tài liệu Google Ads DTS không có cột install riêng.
- Nhóm 6 (Ad): event `ad_impression` tự động không được export sang BigQuery, nên game phải tự gửi.
- Nhóm 7 (Level): tên event level trỏ sang Q-30 thay vì Q-29.

## Tiêu chí hoàn thành

- [x] Mọi chỉ số nhìn thấy trong 7 ảnh web tham khảo đều có một dòng.
- [x] Không có ô trống không giải thích. Ô chưa biết ghi `TODO` kèm mã câu hỏi.
- [x] Mọi chỉ số tính ra có cách xử lý khi mẫu số = 0 (R-01).
- [x] Người dùng chọn nguồn chuẩn cho Active Users (Q-01).
- [x] Có nguồn chuẩn cho các cặp chỉ số trùng giữa BQ và LP (Q-25, thông lệ).
- [ ] Các dòng `Thông lệ`, `Suy luận` và `Kiểm chứng (web tham khảo)` được kiểm chứng với dữ liệu thật (Q-29).
