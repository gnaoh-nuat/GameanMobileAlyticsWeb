---
title: Test Plan + Test Cases + QA Checklist — TrainAway Analytics Dashboard
status: draft
owner: Chủ dự án (Q-15)
updated: 2026-12-09
depends_on: [01-scope-prd.md, 02-metrics.md, 04-data-dictionary.md, 05-design.md, 06-architecture.md]
---

# Test Plan

Soạn **trước khi code** (theo hướng dẫn). Mỗi test case trỏ tới chức năng `F-xx` (01), chỉ số `M-xx` (02), quy tắc `R-xx`/`BR-xx` (02, 04) hoặc mục thiết kế (05, 06). Kết quả mong đợi dùng số cụ thể từ [`../samples/`](../samples/README.md). Đó là **dữ liệu giả**, chỉ để kiểm tra logic tính toán.

---

## Phạm vi

| Lớp | Kiểm tra gì | Công cụ | Dữ liệu |
|---|---|---|---|
| Đơn vị | Hàm tính chỉ số (02), quy tắc "—"/0 (R-01, R-02), định dạng số/ngày/tiền, cắt ngày UTC+7 (BR-01), chuẩn hóa `ad_format` (BR-11), đổi mã quốc gia (BR-08), tạo CSV (F-13) | Vitest | `samples/` và dữ liệu nhỏ viết trong test |
| API | Endpoint `/api/*` của `apps/api` (06) với BigQuery và LevelPlay giả lập: dạng JSON, `null` và `0`, mã lỗi, `sources`, xác thực IAP, job hằng ngày | Vitest + `fastify.inject` (không mở cổng), nguồn dữ liệu `mock` | `samples/` |
| Giao diện (E2E) | 7 khối, 3 trạng thái (05), bộ lọc, bảng, xuất file, sáng/tối, bàn phím, responsive (`390px` → `1920px`) | Playwright, chạy `apps/api` ở chế độ mock + `apps/web` | `samples/` và dữ liệu giả sinh bằng seed |
| Đối chiếu số liệu | Số trên web so với số lấy thẳng từ nguồn (QA Checklist) | Truy vấn SQL chỉ đọc, giao diện LevelPlay và Google Ads | Dữ liệu thật trên staging, **khi có quyền truy cập** (Q-29) |

**Ngoài phạm vi:** kiểm thử tải lớn (chỉ team nhỏ dùng), trình duyệt khác Chrome/Edge bản mới.

## Môi trường

| Môi trường | Dữ liệu | Đăng nhập | Dùng cho |
|---|---|---|---|
| Máy dev | `samples/` qua mock. Chạy 2 tiến trình: `api` (`DATA_SOURCE=mock`) và `web` (Vite dev server, proxy `/api` sang `api`) | Bỏ qua IAP; header giả chỉ bật khi `NODE_ENV=test` | Đơn vị, API, E2E |
| Staging (2 dịch vụ Cloud Run `web` + `api` sau Load Balancer, Q-36) | Dataset thật, quyền chỉ đọc + `dashboard_agg` riêng của staging | IAP thật | E2E smoke test, đối chiếu số liệu, kiểm tra bảo mật |

Ngày "hôm nay" trong test cố định là **08/11/2026 UTC+7**, để kết quả của BR-04 và cohort không thay đổi theo ngày chạy test. Khoảng ngày mặc định trong test: **01/11/2026 – 07/11/2026**.

---

## Test Cases

### Dữ liệu bình thường và công thức

| ID | Điều kiện | Các bước | Kết quả mong đợi | Liên kết yêu cầu |
|---|---|---|---|---|
| TC-01 | `sample_fake_google_ads_campaign_stats.csv`, campaign `FAKE_TrainAway_VN_UAC`, ngày 01/11/2026 | Tính M-23, M-24, M-25 | Spent = 300,000đ (`300000000000 / 1e6`); Install = 120; CPI = **2,500đ** | F-04, M-23 → M-25, BR-07 |
| TC-02 | `sample_fake_bq_events.csv` | Tính nhóm Level cho level 1 | M-37 = 2; M-39 = 1; M-43 = **50.00%**; M-44 = 1/2 = **50.00%**; M-45 = **50.00%** | F-10, F-11, M-37 → M-45 |
| TC-03 | `sample_fake_bq_events.csv` | Tính M-01, M-05, M-28 cho 01/11/2026 | M-05 = 2; M-01 = 1 (chỉ `fake_user_0001` có `user_engagement`); M-28 = 65 giây → `00:01:05` | F-01, F-06, M-01, M-05, M-28 |
| TC-04 | `sample_fake_levelplay_report.json`, ngày 01/11/2026 | Tính M-13, M-15 từ số gốc | eCPM = 1.25/150×1000 = **$8.3333**; CTR = 6/150 = **4.00%** | F-02, M-13, M-15, BR-10 |
| TC-05 | LevelPlay 3 ngày mẫu | Tính eCPM cho dòng tổng của khoảng | (1.25+0.98+0)/(150+120+0)×1000 = **$8.2593**, tính từ tổng các số gốc, không lấy trung bình các tỷ lệ theo ngày | BR-10 |
| TC-06 | Cohort ngày 01/11 có 10 user; 2 user hoạt động vào 02/11; 1 user hoạt động vào 03/11 nhưng không hoạt động vào 02/11 | Tính M-31 D1 | D1 = 2/10 = **20.00%** (chỉ tính user hoạt động **đúng** ngày d+1) | F-07, M-31, Q-19, BR-03 |
| TC-07 | Hai cohort: 01/11 có 10 user (D1 2 user), 02/11 có 30 user (D1 3 user) | Xem thẻ KPI Retention D1 | (2+3)/(10+30) = **12.50%**. Là trung bình có trọng số, không phải (20% + 10%)/2 = 15% | M-31 |
| TC-08 | Cohort 01/11: chi 300,000đ; doanh thu QC + IAP tới D0 là $1.00; `USD_VND_RATE` = 25,000 | Tính ROAS D0 | 25,000 / 300,000 = **8.33%**. Ô D0 hiện thêm retention 100% ở dòng nhỏ | F-04, M-27, R-04, Q-05 |
| TC-09 | Level 1: Retain 100%; level 2: 319/739 | Tính M-40, M-41 cho level 2 | M-40 = 43.17%; M-41 = **−56.83%** (tính trên số chưa làm tròn) | M-40, M-41 |
| TC-10 | Khoảng 7 ngày có New Users mỗi ngày 10, 20, 30, 0, 0, 10, 0 | Xem thẻ New Users | Total = 70; Daily = 70/7 = **10** | F-01, M-06, M-07, R-03 |

### Ngày không có dữ liệu, giá trị 0 và mẫu số bằng 0

| ID | Điều kiện | Các bước | Kết quả mong đợi | Liên kết yêu cầu |
|---|---|---|---|---|
| TC-11 | API trả `value: null` cho ngày 03/11 | Mở khối Acquisition | Không vẽ điểm 03/11, đường bị ngắt ở ngày đó; tooltip ngày 03/11 ghi "—"; trục X vẫn có 03/11 | F-01, F-08, R-02 |
| TC-12 | LevelPlay ngày 03/11/2026 có `revenue = 0`, `impressions = 0` | Mở khối LevelPlay | Revenue hiển thị **$0.0000** và có vẽ điểm; eCPM, CTR, Impressions/Session của ngày đó hiển thị **—** | F-02, R-01, R-02 |
| TC-13 | Google Ads ngày 03/11/2026: cost 180,000đ, conversions 0 | Mở bảng UA | CPI = **—**; Spent = 180,000đ | F-04(b), R-01 |
| TC-14 | Campaign `FAKE_TrainAway_TH_UAC` ngày 01/11: cost 0 | Mở bảng UA, lọc campaign đó | Spent = 0đ; CPI = —; Google Ads ROAS = —; ROAS Dn = — | F-04, M-26, M-27 |
| TC-15 | Ngày kết thúc 07/11, hôm nay 08/11 | Xem ROAS và Retention của cohort 05/11 | ROAS D0–D2 có số; D3–D7 = **—**. Retention D3, D7 của cohort 05/11 không vẽ điểm | F-04(c), F-07(b), BR-03 |
| TC-16 | Cohort có D1 = 0 user quay lại | Xem Retention | Hiển thị **0.00%** và có vẽ điểm (khác với không có dữ liệu) | F-07(b), Q-14 |
| TC-17 | Ad: một ngày có Impressions = 0 | Mở khối Ad | Cột ngày đó cao 0 nhưng vẫn có vị trí trên trục X; Impressions/DAU = 0 nếu DAU > 0, = — nếu DAU = 0 | F-09(c), M-33 |
| TC-18 | Mọi API trả JSON có `null`, `0`, số lớn | Quét toàn trang | Không ô nào hiển thị `NaN`, `Infinity`, `null`, `undefined` hay ô trống | F-08(c), R-01 |

### Khoảng ngày

| ID | Điều kiện | Các bước | Kết quả mong đợi | Liên kết yêu cầu |
|---|---|---|---|---|
| TC-19 | Mặc định | Mở trang không có tham số URL | Khoảng ngày = 7 ngày, kết thúc **hôm qua** (01/11 – 07/11/2026); URL có `?from=2026-11-01&to=2026-11-07` | F-08, 05 |
| TC-20 | Đang xem 7 ngày | Đổi sang 14 ngày qua | Mọi khối tải lại và có 14 điểm trên trục X; URL cập nhật | F-08(a) |
| TC-21 | Khoảng ngày toàn ngày tương lai hoặc chưa có dữ liệu | Chọn 10/11 – 12/11/2026 | Mọi KPI = —; biểu đồ ghi "Không có dữ liệu trong khoảng ngày này"; không có banner lỗi | F-08, 05 (Rỗng) |
| TC-22 | Khoảng ngày không hợp lệ | Gọi `/api/acquisition?from=2026-11-07&to=2026-11-01`, sau đó `from=abc`, sau đó khoảng 400 ngày | API trả `400` với mã lỗi rõ ràng; giao diện không cho chọn `from > to` | 06 (chống injection, tối đa 366 ngày) |
| TC-23 | UA: ngày kết thúc 07/11, ô số ngày N = 7 | Bấm "Lấy dữ liệu" | Bảng có đúng **7 dòng**, từ 01/11 tới 07/11/2026 | F-05(b), Q-22 |

### Múi giờ và dữ liệu tạm tính

| ID | Điều kiện | Các bước | Kết quả mong đợi | Liên kết yêu cầu |
|---|---|---|---|---|
| TC-24 | Event `user_engagement` có `event_timestamp` = 31/10/2026 16:30 UTC (= **23:30 ngày 31/10** UTC+7) và `event_date` = `20261101` (property đặt múi giờ khác) | Tính M-01 | User được tính vào ngày **31/10** chứ không phải 01/11; truy vấn quét thêm 1 ngày mỗi đầu `_TABLE_SUFFIX` | F-08(e), BR-01, BR-05 |
| TC-25 | Khối LevelPlay | Mở khối, xem tiêu đề và tooltip | Có nhãn "Ngày theo UTC"; ngày hiển thị đúng giá trị `date` mà API trả về | BR-02, Q-32 |
| TC-26 | Hôm nay 08/11/2026 | Xem biểu đồ Acquisition | Điểm 05/11, 06/11, 07/11 vẽ **rỗng ruột**; tooltip các ngày đó ghi "Tạm tính"; API có `provisionalFrom = 2026-11-05` | BR-04, 05 |

### Nguồn dữ liệu, lệch số và lỗi

| ID | Điều kiện | Các bước | Kết quả mong đợi | Liên kết yêu cầu |
|---|---|---|---|---|
| TC-27 | BigQuery Active Users 80, LevelPlay `activeUsers` 95 cùng ngày | Mở khối Acquisition | Hai đường: BigQuery nét liền xanh dương (80), LevelPlay nét đứt cam (95); KPI Daily/Total chỉ dùng số BigQuery | F-01(c), BR-06, Q-01 |
| TC-28 | Impressions BigQuery 100, LevelPlay 150 | Mở khối Ad | Cột = 100 (BigQuery); đường nét đứt = 150; KPI Impressions = 100 | F-09, M-32, Q-25 |
| TC-29 | LevelPlay giả lập trả `429` (hết quota) | Mở trang | Khối 2 hiện banner ⚠ "Không tải được dữ liệu từ LevelPlay. Hết hạn mức gọi API" + nút Thử lại; khối 1 và 6 ẩn đường nét đứt, chú giải ghi "LevelPlay: không tải được"; các khối khác bình thường | 05 (Lỗi), 06 (`sources`) |
| TC-30 | BigQuery giả lập lỗi mạng cho `/api/retention` | Mở trang, bấm "Thử lại" sau khi hết lỗi | Chỉ khối Retention hiện banner "Mất kết nối"; bấm Thử lại thì khối tải lại và hiển thị số | 05 |
| TC-31 | Lỗi có kèm chi tiết kỹ thuật (stack trace, tên project) | Xem phản hồi API và giao diện | Trình duyệt chỉ nhận mã lỗi (`quota`/`network`/`config`/`unknown`), không có chi tiết kỹ thuật | 06 (Bảo mật) |
| TC-32 | Bảng `Customer` của Google Ads có `customer_currency_code = USD` | Chạy job hoặc mở khối UA | Khối UA báo "Lỗi cấu hình nguồn dữ liệu"; không tự quy đổi tiền | BR-07 |
| TC-33 | Bộ lọc quốc gia "VN" | Lọc UA theo VN | Google Ads lọc theo `geographic_view_country_criterion_id = 2704`; doanh thu cohort lọc theo `geo.country = 'Vietnam'`; cả hai đổi về mã `VN` | F-05, BR-08 |
| TC-34 | SDK gửi `ad_format` = `Rewarded Video`, `rewarded`, `Interstitial`, `xyz` | Tính M-34, M-46, M-48 | 2 giá trị đầu tính là `rewarded`; `Interstitial` tính là `interstitial`; `xyz` vào `other` và có log cảnh báo | BR-11 |
| TC-35 | Job hằng ngày chạy 2 lần liên tiếp | So sánh `dashboard_agg` sau mỗi lần | Dữ liệu giống hệt nhau, không bị nhân đôi; `job_runs` có 2 dòng | 06 (Job) |
| TC-36 | Job chạy khi LevelPlay lỗi | Kiểm tra `job_runs` và `daily_bq` | BigQuery vẫn được cập nhật; `job_runs` ghi lỗi LevelPlay; lần chạy hôm sau lấy lại đủ 7 ngày | 06 (Job) |

### Chức năng giao diện

| ID | Điều kiện | Các bước | Kết quả mong đợi | Liên kết yêu cầu |
|---|---|---|---|---|
| TC-37 | Khối Acquisition, 7 ngày | Xem 3 thẻ, hover một điểm | Mỗi thẻ có 2 số KPI + 1 dòng nguồn; mỗi đường 7 điểm; tooltip hiển thị giá trị mọi đường tại ngày đó | F-01(a)(b)(d) |
| TC-38 | Khối LevelPlay | Xem bảng và biểu đồ | Bảng có cột Ngày + 13 cột chỉ số theo đúng thứ tự; hiển thị "7 / 7 dòng"; 2 biểu đồ xếp chồng thẳng hàng theo ngày, mỗi biểu đồ một trục Y | F-02(a)(d), Q-35 |
| TC-39 | Bảng LevelPlay | Kiểm tra heat map cột Revenue | Mọi cột một tông xanh; ô lớn nhất của cột có bậc 4, nhỏ nhất bậc 1; ô "—" không tô màu | F-02(c), 05 (Heat map) |
| TC-40 | Bảng LevelPlay | Gõ `02/11` vào ô tìm; sau đó chọn cột Revenue, bấm Giảm dần | Chỉ còn dòng 02/11/2026; sau khi xóa ô tìm và sắp xếp, dòng 01/11 (Revenue 1.25) đứng đầu | F-03 |
| TC-41 | Bảng UA | Chọn campaign `FAKE_TrainAway_VN_UAC`, bấm "Lấy dữ liệu" | Chỉ còn số của campaign đó; hover (i) trên tiêu đề cột có tooltip | F-04(d), F-05(a) |
| TC-42 | Bảng UA đang hiển thị | Bấm "Tải lại bảng ROAS" | Chỉ bảng hiện skeleton rồi tải lại; trang không reload; thanh lọc giữ nguyên lựa chọn | F-05(c), 05 |
| TC-43 | UA lọc ra không có dòng nào | Lọc campaign không có chi phí trong khoảng ngày | Hiện "Không có dữ liệu cho bộ lọc này" + nút "Xóa bộ lọc" | 05 |
| TC-44 | Khối Engagement | Xem KPI và trục | KPI dạng `HH:MM:SS` (ví dụ `00:01:05`); trục Y dạng `MM:SS`; 7 điểm mỗi đường | F-06 |
| TC-45 | Khối Retention | Xem KPI và biểu đồ | KPI dạng `12.50%`; 3 đường D1/D3/D7 có chú giải và nhãn ở cuối đường | F-07(a), 05 |
| TC-46 | Khối Ad | Xem 4 KPI và biểu đồ | Đủ 4 KPI khớp công thức; biểu đồ trên là cột Impressions, biểu đồ dưới là đường Impressions/DAU, cùng trục X | F-09(a)(b), Q-35 |
| TC-47 | Khối Level Overview, dữ liệu TC-02 với First Open = 2 | Xem 3 thẻ | Drop Before Level 1 = `0 (0.00%)`; với First Open 789, Start 739 thì hiện `50 (6.34%)` | F-10(a), M-38 |
| TC-48 | Có 2 phiên bản app `1.0.0` và `1.1.0` | Chọn `1.1.0` trong dropdown phiên bản của khối Level | Thẻ, 3 biểu đồ và bảng Detail chỉ còn số của `1.1.0` (Q-40); trục X từ level 1 tới level lớn nhất có dữ liệu | F-10(b)(c), Q-23 |
| TC-49 | Game chưa gửi event level (Q-30) | Mở khối Level | Hiện "Chưa có dữ liệu level từ game", không hiện banner lỗi | 05, Q-30 |
| TC-50 | Bảng Detail có 60 level | Chọn "Hiển thị 25"; bấm Next 2 lần; ẩn cột P-rate; bấm tiêu đề Level | Mỗi trang ≤ 25 dòng; "Page 3 / 3"; cột P-rate biến mất; thứ tự level đảo ngược | F-11 |
| TC-51 | Bảng Detail | Xem heat map 6 cột theo F-12 | 6 cột có màu theo bậc, các cột khác không tô | F-12 |
| TC-52 | Bảng UA đã lọc campaign và ẩn 1 cột | Bấm "Xuất CSV", mở file bằng Excel | File bắt đầu bằng BOM UTF-8; tiếng Việt hiển thị đúng; cùng dòng và cột như bảng; số thô (`300000`, không có `đ` hay dấu phẩy); ô "—" thành ô trống; tên file `ua-cohort_01-11-2026_07-11-2026.csv` | F-13 |
| TC-53 | Mọi chỉ số | Hover hoặc focus nút (i) | Tooltip lấy đúng nội dung cột "Định nghĩa" trong 02; bấm Esc thì đóng | F-08(b), 05 |
| TC-54 | Định dạng | Xem biểu đồ và bảng | Biểu đồ dùng `DD/MM`; mọi bảng, kể cả bảng UA, dùng `DD/MM/YYYY` | F-08(d), Q-13 |
| TC-55 | Hệ điều hành đang ở chế độ tối, chưa từng bấm ☀/☾ | Mở trang; bấm ☀; tải lại trang | Lần đầu hiện giao diện tối; sau khi bấm thì sáng; tải lại vẫn sáng (đã lưu `localStorage`) | 05 (D-01) |
| TC-56 | Menu điều hướng (sidebar trên desktop, thanh ngang trên tablet/mobile) | Bấm "Retention"; cuộn tới khối Ad | Trang cuộn tới khối Retention, URL có `#retention`; khi cuộn tới khối Ad thì mục Ad được tô đậm (`aria-current="true"`) | 05 (D-02, D-03) |
| TC-57 | Bàn phím | Chỉ dùng Tab, Enter, Esc để đi qua header, menu, bộ lọc UA, bảng | Mọi điều khiển đều tới được; viền focus nhìn thấy rõ ở cả sáng và tối | 05 (Truy cập) |
| TC-58 | Cửa sổ ở các mốc `390px` (mobile), `768px` (tablet), `1024px`, `1280px` (desktop), `1920px` (màn rộng) | Mở trang và kiểm tra cuộn ngang, menu, lưới thẻ, bảng và bề rộng nội dung | Không có cuộn ngang toàn trang (`scrollWidth <= clientWidth`) ở mọi mốc; trên `1920px` vùng nội dung giãn cân đối không dư khoảng trống lớn bên phải; trên `390px`/`768px` menu nằm ngang trên cùng và lưới thẻ co về 1/2 cột; bảng rộng cuộn ngang nội bộ | 05 (D-03) |

### Bảo mật và đăng nhập

| ID | Điều kiện | Các bước | Kết quả mong đợi | Liên kết yêu cầu |
|---|---|---|---|---|
| TC-59 | Staging, tài khoản Google **không** có trong danh sách | Mở URL dashboard | Bị IAP chặn, không thấy trang và không gọi được `/api/*` | 06 (IAP), Q-37 |
| TC-60 | Staging, gọi thẳng URL Cloud Run của `api` **hoặc** `web`, đi vòng qua Load Balancer và IAP, không có `x-goog-iap-jwt-assertion` | `curl` URL từng dịch vụ | Bị chặn (`401`, `403` hoặc `404` do ingress chỉ nhận traffic qua Load Balancer) | 06 |
| TC-61 | Bản build production | Tìm trong `apps/web/dist`, trong image của dịch vụ `web` và trong tab Network của DevTools các chuỗi tên biến bí mật và tiền tố `VITE_` | Không có giá trị secret nào; không biến `VITE_*` nào chứa bí mật; response chỉ có số liệu | 06 (Bảo mật), 03 |
| TC-62 | Tài khoản người dùng thường | Gọi `/api/jobs/daily` qua domain dashboard; thử chạy Cloud Run Job `daily-job` bằng tài khoản đó | Endpoint không tồn tại (`404`); không chạy được job vì thiếu quyền | 06 (Job), Q-39 |
| TC-63 | Ô tìm campaign nhập `' OR 1=1 --` | Bấm "Lấy dữ liệu" | Không có kết quả lạ, không lỗi SQL; truy vấn dùng tham số | 06 (SQL injection) |

### Hiệu năng

| ID | Điều kiện | Các bước | Kết quả mong đợi | Liên kết yêu cầu |
|---|---|---|---|---|
| TC-64 | Staging, khoảng 7 ngày, cache trống | Gọi mỗi endpoint 20 lần, đo thời gian | Endpoint đọc `dashboard_agg`: p95 ≤ 2 giây; endpoint truy vấn thẳng: lần đầu ≤ 8 giây, khi trúng cache ≤ 1 giây | 06 (Hiệu năng) |
| TC-65 | Staging, mở trang mới | Đo bằng Playwright | Cả 7 khối hiển thị dữ liệu trong ≤ 10 giây; skeleton xuất hiện ngay | 06 (Hiệu năng) |

---

## Ma trận truy vết

| Chức năng (01) | Ưu tiên | Test case |
|---|---|---|
| F-01 Acquisition | Must | TC-03, TC-10, TC-11, TC-27, TC-37 |
| F-02 LevelPlay theo ngày | Must | TC-04, TC-12, TC-38, TC-39 |
| F-03 Tìm kiếm và sắp xếp LevelPlay | Should | TC-40 |
| F-04 Daily UA Cohort | Must | TC-01, TC-08, TC-13, TC-14, TC-15, TC-41 |
| F-05 Bộ lọc UA Cohort | Must | TC-23, TC-33, TC-41, TC-42 |
| F-06 Engagement | Must | TC-03, TC-44 |
| F-07 Retention | Must | TC-06, TC-15, TC-16, TC-45 |
| F-08 Chung | Must | TC-11, TC-18, TC-19, TC-20, TC-24, TC-53, TC-54 |
| F-09 Monetization – Ad | Must | TC-17, TC-28, TC-46 |
| F-10 Level Analysis Overview | Must | TC-02, TC-47, TC-48 |
| F-11 Detail Metrics by Level | Must | TC-02, TC-50 |
| F-12 Heat map bảng Level | Could | TC-51 |
| F-13 Xuất file | Should | TC-52 |

---

## QA Checklist

**Đối chiếu số liệu.** Làm trên staging sau khi có quyền truy cập (Q-29). Chọn **3 ngày mẫu**: một ngày thường, một ngày cuối tuần, và một ngày có giá trị 0 hoặc thiếu dữ liệu. Ghi kết quả vào bảng dưới.

| Chỉ số | So với | Sai lệch cho phép |
|---|---|---|
| Số đếm từ BigQuery (M-01, M-05, M-08, M-32, Level) | Truy vấn SQL trực tiếp trên `events_*` theo định nghĩa trong 02 và 04 | **0%** |
| Thời gian, tỷ lệ từ BigQuery (M-28 → M-31, M-34 → M-45) | Truy vấn SQL trực tiếp | **0%** trên số chưa làm tròn |
| Số LevelPlay (M-11 → M-22) | Gọi API LevelPlay với cùng ngày (UTC) | **0%** với số gốc; tỷ lệ tính lại lệch ≤ 0.01 do làm tròn (BR-10) |
| Spent, Install (M-23, M-24) | Giao diện Google Ads, cùng ngày và múi giờ tài khoản | **0%** sau khi dữ liệu đã ổn định (ngoài refresh window 7 ngày) |
| Tiền (USD, VND) | Như trên | ≤ **0.01** đơn vị do làm tròn |
| BigQuery so với LevelPlay (Active Users, Impressions) | Đường nét đứt | **Không** đặt ngưỡng đạt/không đạt; ghi lại mức lệch; lệch > **10%** thì báo dev kiểm tra Q-31 |

- [ ] Số trên web khớp nguồn gốc ở cả 3 ngày mẫu (bảng trên).
- [ ] Ngày trống hiển thị "—", không vẽ điểm; ngày có giá trị 0 hiển thị 0 (R-02).
- [ ] Lỗi API có thông báo rõ trong đúng khối, các khối khác vẫn chạy.
- [ ] Không lộ secret trong mã nguồn, bundle hay tab Network (TC-61).
- [ ] Email ngoài danh sách bị chặn (TC-59, TC-60).
- [ ] Ngày cắt theo UTC+7 cho BigQuery, theo UTC cho LevelPlay và có nhãn (TC-24, TC-25).
- [ ] 3 ngày gần nhất được đánh dấu "Tạm tính" (TC-26).
- [ ] File CSV mở bằng Excel đúng tiếng Việt (TC-52).
- [ ] Giao diện sáng và tối đều đọc được: nhãn không chồng nhau, tương phản đúng 05.
- [ ] Mọi test đơn vị và API chạy với `samples/` đều đạt trước mỗi lần deploy.

---

## Câu hỏi mở

- Q-29: QA Checklist đối chiếu số liệu chỉ làm được khi có quyền truy cập dữ liệu thật.
- Q-30, Q-31: TC-02, TC-34, TC-49 dùng tên event đề xuất; nếu dev đổi tên thì sửa dữ liệu test, không đổi kết quả mong đợi.
- Q-36, Q-37: môi trường staging và danh sách email cho TC-59 → TC-65.
- Q-39 (đã trả lời): job chạy bằng Cloud Run Job, TC-62 viết theo cách này.

## Tiêu chí hoàn thành

- [x] Mỗi chức năng Must trong 01 có ít nhất một test case (Ma trận truy vết).
- [x] Có ca cho: dữ liệu bình thường, ngày không có dữ liệu, mẫu số bằng 0, API lỗi hoặc hết quota, hai nguồn lệch số, khoảng ngày rỗng.
- [x] QA Checklist có sai lệch cho phép ghi bằng số cụ thể.
- [ ] Chạy QA Checklist trên dữ liệu thật (cần Q-29, Q-36).
