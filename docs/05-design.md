---
title: Design — Wireframe, Mockup, Design System — TrainAway Analytics Dashboard
status: draft
owner: Chủ dự án (Q-15)
updated: 2026-12-09
depends_on: [01-scope-prd.md, 02-metrics.md, 04-data-dictionary.md, open-questions.md]
---

# Design

Tài liệu này mô tả giao diện. Tên và công thức chỉ số nằm ở [02-metrics.md](02-metrics.md), chức năng và tiêu chí chấp nhận nằm ở [01-scope-prd.md](01-scope-prd.md). File này chỉ trỏ tới mã `F-xx` và `M-xx`.

**Quyết định của người dùng (07/12/2026):**
- **D-01:** có cả giao diện sáng và tối, kèm nút chuyển.
- **D-02:** một trang dài, có menu bên trái để nhảy tới từng khối.
- **D-03:** hỗ trợ responsive đa màn hình (mobile, tablet, desktop chuẩn và màn hình rộng `>= 1440px`), thay thế ràng buộc chỉ hỗ trợ desktop trước đó (cập nhật giả định A-04).

Ảnh người dùng gửi là ảnh chụp **web tham khảo**. File này chỉ lấy bố cục chung và loại biểu đồ từ ảnh đó. Màu sắc, font và kích thước là thiết kế riêng của TrainAway, theo bảng màu đã kiểm chứng ở mục Design System.

---

## Bố cục tổng thể (wireframe)

Thiết kế **responsive đa màn hình** (D-03): hỗ trợ từ mobile (`< 768px`), tablet (`768px–1023px`), desktop/laptop (`1024px–1439px`) đến màn hình rộng (`>= 1440px`, gồm `1920px+`).

```
Desktop (>= 1024px):
┌──────────────────────────────────────────────────────────────────────────────┐
│ HEADER (cao 64px, dính trên cùng khi cuộn)                                   │
│ TrainAway Analytics │ [Khoảng ngày ▾ 01/11/2026 – 07/11/2026] │ Cập nhật: … │ ☀/☾ │
├────────────┬─────────────────────────────────────────────────────────────────┤
│ MENU       │ NỘI DUNG (giãn fluid toàn chiều rộng còn lại, padding 24–32px)  │
│ (220px ở   │                                                                 │
│  >= 1280,  │ 1. Acquisition                                                  │
│  56px ở    │ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐                 │
│  1024–1279)│ │Active Users │ │New Users    │ │Uninstall    │  3 thẻ = nhau   │
│            │ │Daily  Total │ │Daily  Total │ │Daily  Total │                 │
│ Acquisition│ │~~biểu đồ~~  │ │~~biểu đồ~~  │ │~~biểu đồ~~  │                 │
│ LevelPlay  │ └─────────────┘ └─────────────┘ └─────────────┘                 │
│ UA Cohort  │ 2. LevelPlay Unity theo ngày  (Ngày theo UTC)                   │
│ Engagement │ ┌───────────────────────────────────────────────┐               │
│ Retention  │ │ biểu đồ (rộng hết)                            │               │
│ Ad         │ ├───────────────────────────────────────────────┤               │
│ Level      │ │ thanh công cụ: tìm │ sắp xếp │ xuất CSV │ n/N dòng │          │
│            │ │ bảng heat map 14 cột (cuộn ngang trong khối)  │               │
│            │ └───────────────────────────────────────────────┘               │
│            │ 3. Daily UA Cohort: thanh lọc → bảng                            │
│            │ 4. Engagement: 3 ô KPI → 2 biểu đồ cạnh nhau                     │
│            │ 5. Retention: 3 ô KPI → 1 biểu đồ                                │
│            │ 6. Monetization – Ad: 4 ô KPI → biểu đồ                         │
│            │ 7. Level Analysis: 3 thẻ → 3 biểu đồ → bảng chi tiết             │
└────────────┴─────────────────────────────────────────────────────────────────┘

Tablet (768px–1023px) & Mobile (< 768px):
┌──────────────────────────────────────────────────────────┐
│ HEADER (2 hàng gọn: tiêu đề + Cập nhật/☀☾; khoảng ngày)  │
├──────────────────────────────────────────────────────────┤
│ MENU NGANG DÍNH (cuộn ngang): Acquisition · LevelPlay · …│
├──────────────────────────────────────────────────────────┤
│ NỘI DUNG (tablet: lưới 2 cột; mobile: 1 cột xếp dọc)     │
│ Bảng rộng cuộn ngang nội bộ trong khung .table-scroll    │
└──────────────────────────────────────────────────────────┘
```

Quy tắc chung:
- Thứ tự khối cố định như trên, giống thứ tự trong 01.
- Mỗi khối là một thẻ, gồm tiêu đề khối (có nút (i)) và nội dung. Các khối cách nhau 32px.
- **Menu bên trái:**
  - Bấm một mục thì cuộn mượt tới khối đó. Nếu người dùng bật giảm chuyển động thì nhảy thẳng, không cuộn mượt.
  - Mục của khối đang nằm trong màn hình được tô đậm.
  - URL đổi theo `#acquisition`, `#levelplay`... để gửi link thẳng tới một khối.
- **Khoảng ngày (F-08):**
  - Một bộ chọn duy nhất trên header, áp dụng cho mọi khối.
  - Có các mốc chọn nhanh: 7 ngày qua, 14 ngày qua, 30 ngày qua, Tháng này, Tháng trước, Tùy chọn. Mặc định là **7 ngày qua, kết thúc hôm qua**, vì hôm nay chưa có dữ liệu (A-02).
  - Khoảng ngày được ghi lên URL (`?from=YYYY-MM-DD&to=YYYY-MM-DD`).
- **"Cập nhật: …"** hiển thị thời điểm backend lấy dữ liệu lần cuối, dạng `DD/MM/YYYY HH:MM`, giờ UTC+7.
- **Nút ☀/☾:**
  - Lần đầu mở trang, giao diện theo cài đặt sáng/tối của hệ điều hành.
  - Khi người dùng bấm nút, lựa chọn được lưu trong `localStorage` của trình duyệt và giữ cho các lần mở sau.
- Chỉ có một trang, chưa có đăng nhập (Q-16). Bảo mật truy cập thuộc `06-architecture.md`.

---

## Chi tiết từng khối

Ba trạng thái chung (áp cho mọi khối nếu cột tương ứng ghi "chung"):
- **Đang tải:** khung xám (skeleton) đúng kích thước nội dung thật để trang không bị nhảy. Ô số KPI là thanh xám 80×28px; biểu đồ là khung xám kèm trục mờ; bảng là 5 dòng xám. Có hiệu ứng nhấp nháy nhẹ; tắt khi người dùng bật giảm chuyển động.
- **Rỗng:** khoảng ngày không có dữ liệu thì mọi số KPI là `—` (R-01, R-02). Vùng biểu đồ giữ trục X với đủ ngày, ở giữa ghi "Không có dữ liệu trong khoảng ngày này". Bảng có một dòng ghi cùng nội dung.
- **Lỗi:** banner trong khối, có biểu tượng ⚠ màu critical, nội dung "Không tải được dữ liệu từ <nguồn>. <lý do ngắn>" và nút **Thử lại**.
  - Lỗi của một khối không làm hỏng khối khác.
  - Lý do ngắn chỉ có 4 loại: "Hết hạn mức gọi API", "Mất kết nối", "Lỗi cấu hình nguồn dữ liệu", "Lỗi không xác định". Không hiển thị thông báo lỗi kỹ thuật hay thông tin bí mật.

| Khối | Nội dung | Chỉ số | Loại biểu đồ | Đang tải | Rỗng | Lỗi |
|---|---|---|---|---|---|---|
| 1. Acquisition (F-01) | 3 thẻ bằng nhau. Mỗi thẻ có tiêu đề + (i), 2 số (Daily / Total), dòng nguồn ("Nguồn: BigQuery"), biểu đồ cao 160px | M-01 → M-10 | Đường theo ngày. Thẻ Active Users có 2 đường: BigQuery nét liền, LevelPlay nét đứt (M-02) | chung | chung | chung. Nếu chỉ LevelPlay lỗi: ẩn đường nét đứt, chú giải ghi "LevelPlay: không tải được", phần BigQuery vẫn hiển thị |
| 2. LevelPlay theo ngày (F-02, F-03, F-13) | Cạnh tiêu đề ghi "Ngày theo UTC" (BR-02). Biểu đồ cao 280px có 2 ô chọn chỉ số. Thanh công cụ: ô tìm, chọn cột sắp xếp, Tăng/Giảm, nút "Xuất CSV", "n / N dòng". Bảng: cột Ngày + 13 cột chỉ số, heat map theo cột | M-11 → M-22 (Active Users dùng M-02) | Hai biểu đồ đường xếp chồng, dùng chung trục X (Q-35). Mặc định: Revenue ở trên, Impressions ở dưới | chung | chung | chung, ghi nguồn "LevelPlay" |
| 3. Daily UA Cohort (F-04, F-05, F-13) | Thanh lọc một hàng: tìm campaign, chọn chiến dịch, chọn quốc gia, số ngày (mặc định 7), cột sắp xếp, "Lấy dữ liệu", "Tải lại bảng ROAS", "Xuất CSV". Bảng: Ngày, Spent, CPI, Install, Google Ads ROAS, D0…D7 | M-23 → M-27 | Bảng, không có biểu đồ. Mỗi ô Dn có 2 dòng: ROAS (chữ thường) và retention cohort (chữ nhỏ, mực phụ) | chung; khi bấm "Tải lại bảng ROAS" chỉ bảng hiện skeleton, thanh lọc giữ nguyên | chung; nếu bộ lọc không có kết quả: "Không có dữ liệu cho bộ lọc này" + nút "Xóa bộ lọc" | chung, ghi nguồn "Google Ads" hoặc "BigQuery" |
| 4. Engagement (F-06) | 3 ô KPI. Bên dưới là 2 biểu đồ cạnh nhau, mỗi biểu đồ cao 240px | M-28, M-29, M-30 | Trái: 2 đường Engagement time và Session time (cùng đơn vị thời gian, một trục `MM:SS`). Phải: 1 đường Sessions / Active User | chung | chung | chung |
| 5. Retention (F-07) | 3 ô KPI (D1, D3, D7). Biểu đồ cao 240px | M-31 | 3 đường D1/D3/D7 theo ngày cohort, có chú giải và nhãn ở cuối mỗi đường. Cohort chưa đủ n ngày thì đường dừng lại, không vẽ điểm | chung | chung | chung |
| 6. Monetization – Ad (F-09) | 4 ô KPI. Biểu đồ cao 280px | M-32 → M-35 (đối chiếu M-12) | Hai biểu đồ xếp chồng, dùng chung trục X (Q-35): trên là cột Impressions (BigQuery) kèm đường nét đứt Impressions LevelPlay; dưới là đường Impressions / DAU | chung | chung. Ngày có Impressions = 0 vẫn có vị trí trên trục X | chung; LevelPlay lỗi thì xử lý như khối 1 |
| 7a. Level Overview (F-10) | 3 thẻ số (First Open Users, User Start Level 1, Drop Before Level 1 dạng `50 (6.34%)`). 3 biểu đồ. Một dropdown phiên bản app chung cho cả khối 7, đặt cạnh tiêu đề khối (Q-40) | M-36 → M-45, M-46/M-48, M-55, M-56 | Retain User by Level: cột theo level. Win Rate by Level: đường. IAP & Reward by Level: hai biểu đồ cột xếp chồng, chung trục X (Q-35) | chung | chung; dropdown phiên bản không có dữ liệu: "Phiên bản này chưa có dữ liệu level" | chung. Nếu thiếu event level (Q-30): "Chưa có dữ liệu level từ game" |
| 7b. Detail Metrics by Level (F-11, F-12, F-13) | Thanh công cụ: "Tuỳ chọn cột", "Hiển thị 25 ▾" (10/25/50/100), "Xuất CSV". Bảng 16 cột chỉ số, cột Level dính bên trái, tiêu đề dính trên cùng. Phân trang "Prev · Page x / y · Next" | M-37 → M-56 | Bảng, heat map cho 6 cột theo F-12 | chung (10 dòng xám) | chung | chung |

### Chi tiết dùng chung cho mọi khối

- **Ô KPI** (Engagement, Retention, Ad, thẻ Level):
  - Nhãn 14px, màu mực phụ, kèm nút (i). Số 28px, màu mực chính.
  - Bên dưới có một dòng 12px ghi đơn vị hoặc nguồn.
  - Chưa có so sánh với kỳ trước, vì 01 chưa yêu cầu.
- **Tooltip (i) (F-08):**
  - Nội dung lấy từ cột "Định nghĩa" của 02, rộng tối đa 320px.
  - Mở khi hover hoặc khi focus bằng bàn phím. Esc để đóng.
- **Tooltip khi hover biểu đồ:**
  - Đường/cột thời gian: có đường dóng dọc. Tooltip ghi ngày `DD/MM/YYYY` và giá trị của mọi chuỗi tại ngày đó, mỗi chuỗi một dòng có ô màu nhỏ phía trước.
  - Ngày không có dữ liệu ghi `—`.
  - Ngày thuộc 3 ngày gần nhất ghi thêm "Tạm tính" (BR-04).
- **Điểm "tạm tính" (BR-04):** điểm của 3 ngày gần nhất vẽ rỗng ruột (viền 2px, trong là màu nền). Các điểm khác vẽ đặc.
- **Định dạng số:** theo mục Định dạng hiển thị của 02 (R-04, Q-13). Cột số trong bảng dùng `tabular-nums` và căn phải.
- **Bảng:**
  - Dòng cao 36px, tiêu đề dính trên cùng.
  - Bấm tiêu đề cột để sắp xếp; mũi tên ▲/▼ cho biết chiều sắp xếp.
  - Dòng tổng (nếu có) in đậm ở cuối.

---

## Design System

### Màu giao diện (chrome)

Bảng màu lấy từ bảng màu tham chiếu đã kiểm chứng của skill dataviz. Độ tương phản đo theo WCAG ngày 07/12/2026.

| Thành phần | Sáng | Tối | Tương phản (chữ/nền) |
|---|---|---|---|
| Nền trang | `#f9f9f9` | `#0b0b0b` | — |
| Nền thẻ / biểu đồ | `#ffffff` | `#191919` | — |
| Chữ chính | `#191919` | `#efefef` | 17.58 / 15.29 |
| Chữ phụ (nhãn, trục, chú giải) | `#666666` | `#9c9c9c` | 5.74 / 6.40 (trên thẻ); 5.45 / 7.17 (trên nền trang) |
| Đường lưới | `#e7e7e7` | `#303030` | — |
| Trục / đường đáy | `#c2c2c2` | `#474747` | — |
| Viền thẻ | `rgba(11,11,11,0.10)` | `rgba(255,255,255,0.10)` | — |
| Nút chính (nền) / chữ trên nút | `#1b64be` / `#ffffff` | `#338ced` / `#0b0b0b` | 5.81 / 5.73 |
| Link, mục menu đang chọn | `#1b64be` | `#338ced` | 5.81 / 5.12 |
| Viền focus bàn phím | `#1b64be`, dày 2px, cách 2px | `#338ced`, dày 2px, cách 2px | — |
| Lỗi (chỉ dùng cho icon ⚠ và viền banner; chữ dùng màu chính) | `#dc3c3d` | `#dc3c3d` | Icon luôn có chữ đi kèm |

### Màu dữ liệu

Màu đi theo **thực thể**, không đi theo thứ tự (nguyên tắc của skill dataviz). Một thực thể luôn cùng một màu ở mọi khối.

| Thực thể | Slot | Sáng | Tối | Kiểu nét |
|---|---|---|---|---|
| Nguồn BigQuery, và chuỗi đầu tiên của các biểu đồ khác (Engagement time, Retention D1, Impressions, Retain, Revenue) | 1 xanh dương | `#257de0` | `#338ced` | liền |
| Nguồn LevelPlay khi đối chiếu, và chuỗi thứ hai (Session time, D3, Impressions ở biểu đồ LevelPlay) | 2 cam | `#f47230` | `#e76624` | **nét đứt `6 4`** khi là LevelPlay đối chiếu; liền khi là chuỗi thứ hai |
| Chuỗi thứ ba (Retention D7) | 3 xanh ngọc | `#00b894` | `#00a888` | liền |
| New Users | 6 xanh lá | `#008a17` | `#0aac23` | liền |
| Uninstall Users | 8 đỏ | `#ec4647` | `#eb6263` | liền |
| IAP (biểu đồ IAP & Reward) | 7 tím | `#6a4ce2` | `#9887ef` | cột |
| Reward Impressions | 1 xanh dương | `#257de0` | `#338ced` | cột |

**Kiểm tra (chạy `validate_palette.js` ngày 07/12/2026):**
- Bộ 3 màu dùng chung trong một biểu đồ (slot 1, 2, 3) **đạt mọi kiểm tra** ở cả hai giao diện: CVD ΔE nhỏ nhất 12.6 (sáng) / 12.8 (tối), mức tối thiểu là 8.
- Ở giao diện sáng, cam và xanh ngọc có tương phản với nền dưới 3:1 (2.88 và 2.54). Vì vậy mọi biểu đồ từ 2 chuỗi trở lên **bắt buộc** có chú giải, kèm nhãn tên ở cuối đường, và có bảng số đi kèm (bảng của khối, hoặc tooltip). Không được dùng màu làm cách nhận biết duy nhất.
- Biểu đồ có 1 chuỗi không cần chú giải, tiêu đề biểu đồ đã nêu tên chuỗi.
- Không biểu đồ nào có quá 3 chuỗi.

### Heat map (F-02, F-12)

- Mỗi cột chuẩn hóa riêng: giá trị nhỏ nhất của cột lấy màu bậc đầu, lớn nhất lấy bậc cuối, chia **4 bậc đều nhau**.
- Mọi cột dùng **một tông xanh dương**, đậm hơn nghĩa là lớn hơn (Q-35).
- Ô `—` không tô màu.

| Bậc | Sáng: nền / chữ | Tối: nền / chữ | Tương phản chữ (sáng / tối) |
|---|---|---|---|
| 1 (thấp) | `#cce3fd` / `#191919` | `#0e3d7e` / `#efefef` | 13.37 / 9.19 |
| 2 | `#9dc8f7` / `#191919` | `#0f4a96` / `#efefef` | 10.08 / 7.48 |
| 3 | `#84b9f3` / `#191919` | `#1757ac` / `#efefef` | 8.55 / 6.10 |
| 4 (cao) | `#519ced` / `#191919` | `#1b64be` / `#efefef` | 6.14 / 5.05 |

### Chữ, khoảng cách, nét

| Thành phần | Giá trị |
|---|---|
| Font | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` (có dấu tiếng Việt, không phải tải font) |
| Cỡ chữ | Tiêu đề trang 20px/600 · Tiêu đề khối 18px/600 · Tiêu đề biểu đồ 14px/600 · Chữ thường 14px/400 · Nhãn trục, chú giải, ghi chú 12px/400 · Số KPI 28px/600 |
| Số trong bảng | `font-variant-numeric: tabular-nums`, căn phải |
| Khoảng cách | Bước 4px: 4 · 8 · 12 · 16 · 24 · 32. Lề trong thẻ 16px. Khoảng giữa các khối 32px. Khoảng giữa các thẻ trong một hàng 16px |
| Bo góc | Thẻ 8px · nút và ô nhập 6px · đầu cột biểu đồ 4px (chỉ phía trên) |
| Nét biểu đồ | Đường 2px. Điểm 8px (chỉ hiện khi hover hoặc khi là điểm "tạm tính"). Cột cách nhau 2px. Lưới ngang mảnh 1px, không có lưới dọc |
| Biểu tượng | Bộ icon nét 16px dùng thống nhất (chọn thư viện ở `06`) |

---

## Responsive

Thiết kế sử dụng bố cục linh hoạt (fluid) để hiển thị cân đối trên mọi kích thước màn hình và không tạo cuộn ngang toàn trang (`scrollWidth <= clientWidth`):

- **Màn hình rộng (`>= 1440px`, gồm `1920px+`):**
  - Header dính trên cùng (`64px`), sidebar trái `220px` dính dưới header.
  - Vùng nội dung (`.content`) giãn toàn bộ không gian ngang còn lại (`max-width: none`, `padding: 32px`, `gap: 32px`), không giới hạn hẹp lệch trái gây khoảng trống thừa bên phải.
  - Các lưới `.cols-2`, `.cols-3`, `.cols-4` hiển thị đầy đủ 2 / 3 / 4 cột bằng nhau.
- **Desktop / Laptop (`1024px–1439px`):**
  - Giữ bố cục header dính (`64px`) + sidebar trái + vùng nội dung, không cuộn ngang toàn trang.
  - Từ `1280px–1439px`: sidebar rộng `220px` đầy đủ nhãn, `.content` dùng `padding: 24px` (hoặc `32px` từ `1360px`), lưới giữ nguyên 2 / 3 / 4 cột.
  - Từ `1024px–1279px` (hoặc khi zoom trình duyệt làm chiều rộng hiệu dụng dưới `1280px`): sidebar thu gọn thành cột icon `56px` (vẫn giữ nhãn cho trình đọc màn hình và `title` khi di chuột), `.content` dùng `padding: 24px`, giúp các thẻ và biểu đồ có đủ bề rộng.
- **Tablet (`768px–1023px`):**
  - Header cho phép xuống dòng gọn thành 2 hàng (hàng trên: tiêu đề + thời gian cập nhật và nút sáng/tối; hàng dưới: bộ chọn khoảng ngày) và bỏ cố định để không chiếm diện tích dọc.
  - Menu điều hướng chuyển thành thanh ngang cuộn được ở mép trên (dính tại `top: 0`), giữ nguyên chức năng nhảy tới khối và trạng thái `aria-current="true"`.
  - Vùng `.content` dùng `padding: 20px 16px`, `gap: 20px`.
  - Lưới `.cols-4`, `.cols-3`, `.cols-2` hiển thị **2 cột** đều nhau.
- **Mobile (`< 768px`):**
  - Header xếp gọn tự nhiên không dính trên cùng; tiêu đề, dòng cập nhật, nút sáng/tối và bộ chọn khoảng ngày tự xuống dòng vừa khít chiều rộng màn hình.
  - Menu điều hướng dạng thanh ngang cuộn được dính ở mép trên (`top: 0`).
  - Vùng `.content` dùng `padding: 16px 12px`, `gap: 16px`; `.block` và `.card` giảm lề trong xuống `12px`.
  - Lưới `.cols-4`, `.cols-3`, `.cols-2` xếp dọc thành **1 cột**.
- **Điều khiển, biểu đồ và bảng:**
  - `.block-head` và `.toolbar` tự xuống dòng (`flex-wrap: wrap`) khi thiếu chỗ; các ô nhập và nút chọn không tràn khỏi khung thẻ.
  - Popover (`.select-pop`, `.colmenu-pop`, `.info-pop`) giới hạn chiều rộng theo viewport và tự căn lại vị trí để không bị cắt hoặc đẩy trang cuộn ngang.
  - Biểu đồ ECharts dùng `ResizeObserver` tự `resize` khi container đổi kích thước theo breakpoint; khi khung quá hẹp so với nhãn cuối đường (`endLabel`), biểu đồ ẩn `endLabel` để giữ vùng vẽ dễ đọc và luôn giữ chú giải.
  - Bảng dữ liệu rộng (LevelPlay, Daily UA Cohort, Detail Metrics by Level) chỉ cuộn ngang nội bộ bên trong `.table-scroll`.

## Truy cập (accessibility)

- Đi qua mọi điều khiển được bằng phím Tab. Focus luôn có viền nhìn thấy được (xem bảng màu).
- Mỗi biểu đồ có tiêu đề dạng chữ, tooltip hiển thị đầy đủ giá trị tại từng điểm và bảng số đi kèm ở các khối có bảng (LevelPlay, UA Cohort, Detail Metrics by Level).
- Thông tin không bao giờ chỉ dựa vào màu. Đường LevelPlay khác ở nét đứt. Lỗi luôn có icon và chữ. Heat map vẫn in số trong ô.
- Tôn trọng cài đặt giảm chuyển động (`prefers-reduced-motion`): tắt hiệu ứng skeleton và cuộn mượt.

---

## Câu hỏi mở

- **Q-35** (đã trả lời 07/12/2026): người dùng đồng ý dùng hai biểu đồ xếp chồng chung trục X thay cho biểu đồ hai trục Y, và heat map một tông xanh. F-02, F-09, F-10 trong 01 đã sửa theo.
- Q-30, Q-31: ảnh hưởng tới trạng thái "Chưa có dữ liệu level từ game" ở khối 7 và tới khối 6.
- Q-32: dòng "Ngày theo UTC" ở khối 2.

## Tiêu chí hoàn thành

- [x] Có wireframe tổng thể, thứ tự khối và kích thước tương đối.
- [x] Mọi khối có đủ 3 trạng thái: đang tải, rỗng, lỗi.
- [x] Bảng màu có mã hex cho cả sáng và tối. Bộ màu dữ liệu đã chạy validator. Chữ trên nền đạt tương phản ≥ 4.5:1, riêng icon lỗi có chữ đi kèm.
- [x] Đã ghi rõ phạm vi responsive đa màn hình (mobile, tablet, desktop, màn hình rộng).
- [x] Người dùng chốt Q-35 (biểu đồ hai trục và màu heat map).
- [ ] Xem lại bằng bản dựng thật: nhãn không chồng nhau, zoom 125%, giao diện tối.
