---
title: Design — Wireframe, Mockup, Design System — TrainAway Analytics Dashboard
status: approved
owner: Chủ dự án (Q-15)
updated: 2026-12-13
depends_on: [01-scope-prd.md, 02-metrics.md, 04-data-dictionary.md, open-questions.md]
---

# Design

Tài liệu này mô tả giao diện. Tên và công thức chỉ số nằm ở [02-metrics.md](02-metrics.md), chức năng và tiêu chí chấp nhận nằm ở [01-scope-prd.md](01-scope-prd.md). File này chỉ trỏ tới mã `F-xx` và `M-xx`.

**Quyết định của người dùng (07/12/2026):**
- **D-01:** có cả giao diện sáng và tối, kèm nút chuyển.
- **D-02:** một trang dài, có menu bên trái để nhảy tới từng khối.
- **D-03:** hỗ trợ responsive đa màn hình (mobile, tablet, desktop chuẩn và màn hình rộng `>= 1440px`).

---

## Bố cục tổng thể (wireframe)

Thiết kế **responsive đa màn hình** (D-03): hỗ trợ từ mobile (`< 768px`), tablet (`768px–1023px`), desktop/laptop (`1024px–1439px`) đến màn hình rộng (`>= 1440px`, gồm `1920px+`).

```
Desktop (>= 1024px):
┌──────────────────────────────────────────────────────────────────────────────┐
│ HEADER (cao 64px, dính trên cùng khi cuộn)                                   │
│ TrainAway Analytics │ [Khoảng ngày ▾ 21/10/2026 – 27/10/2026] │ Cập nhật: … │ ☀/☾ │
├────────────┬─────────────────────────────────────────────────────────────────┤
│ MENU       │ NỘI DUNG (giãn fluid toàn chiều rộng còn lại, padding 24–32px)  │
│ (220px ở   │                                                                 │
│  >= 1280,  │ 1. Acquisition                                                  │
│  56px ở    │ ┌───────────────────────┐ ┌───────────────────────┐             │
│  1024–1279)│ │ Active Users          │ │ New Users             │  2 thẻ = nhau│
│            │ │ Daily      Total      │ │ Daily      Total      │             │
│ Acquisition│ │ ~~~~ biểu đồ ~~~~     │ │ ~~~~ biểu đồ ~~~~     │             │
│ Engagement │ └───────────────────────┘ └───────────────────────┘             │
│ Retention  │ 2. Engagement: 3 ô KPI → 2 biểu đồ cạnh nhau                    │
│ Ad         │ 3. Retention: 3 ô KPI → 1 biểu đồ                               │
│ Level      │ 4. Monetization – Ad: 4 ô KPI → biểu đồ xếp chồng               │
│            │ 5. Level Analysis: 3 thẻ → 2 biểu đồ → bảng chi tiết (7 cột)    │
└────────────┴─────────────────────────────────────────────────────────────────┘
```

Quy tắc chung:
- Thứ tự 5 khối cố định: `Acquisition` → `Engagement` → `Retention` → `Ad` → `Level`.
- Mỗi khối là một thẻ, gồm tiêu đề khối (có nút `(i)`) và nội dung. Các khối cách nhau 32px.
- **Menu bên trái:** bấm một mục thì cuộn mượt tới khối đó (`#acquisition`, `#engagement`, `#retention`, `#ad`, `#level`), tô đậm mục đang nằm trong màn hình.
- **Khoảng ngày (F-08):** một bộ chọn duy nhất trên header, mặc định **7 ngày qua kết thúc trước `today`** (`meta.today` trả về từ MongoDB), ghi lên URL (`?from=YYYY-MM-DD&to=YYYY-MM-DD`).
- **"Cập nhật: …"** hiển thị thời điểm `updatedAt` của dữ liệu mới nhất trong MongoDB dạng `DD/MM/YYYY HH:MM`, giờ UTC+7.
- **Nút ☀/☾:** theo cài đặt sáng/tối của hệ điều hành lần đầu, lưu lựa chọn vào `localStorage`.

---

## Chi tiết từng khối

Ba trạng thái chung (áp cho mọi khối):
- **Đang tải:** khung xám (skeleton) đúng kích thước nội dung thật để trang không bị nhảy.
- **Rỗng:** khoảng ngày không có dữ liệu thì mọi số KPI là `—` (R-01, R-02). Vùng biểu đồ giữ trục X với đủ ngày, ở giữa ghi "Không có dữ liệu trong khoảng ngày này".
- **Lỗi:** banner trong khối, có biểu tượng ⚠ màu critical, nội dung `"Không tải được dữ liệu từ MongoDB. <lý do ngắn>"` và nút **Thử lại**. Lỗi của một khối không làm hỏng khối khác.

| Khối | Nội dung | Chỉ số | Loại biểu đồ | Đang tải | Rỗng | Lỗi |
|---|---|---|---|---|---|---|
| 1. Acquisition (F-01) | 2 thẻ bằng nhau. Mỗi thẻ có tiêu đề + `(i)`, 2 số (Daily / Total), dòng `Nguồn: MongoDB`, biểu đồ cao 160px | M-01, M-03, M-04, M-05, M-06, M-07 | Đường theo ngày: Active Users (xanh dương) và New Users (xanh lá) | chung (2 thẻ) | chung | chung |
| 2. Engagement (F-06) | 3 ô KPI. Bên dưới là 2 biểu đồ cạnh nhau, mỗi biểu đồ cao 240px | M-28, M-29, M-30 | Trái: 2 đường Engagement time và Session time (trục `MM:SS`). Phải: 1 đường Sessions / Active User | chung | chung | chung |
| 3. Retention (F-07) | 3 ô KPI (D1, D3, D7). Biểu đồ cao 240px | M-31 | 3 đường D1/D3/D7 theo ngày cohort, có chú giải và nhãn ở cuối mỗi đường. Cohort chưa đủ n ngày thì dừng đường | chung | chung | chung |
| 4. Monetization – Ad (F-09) | 4 ô KPI. Biểu đồ cao 280px | M-32 → M-35 | Hai biểu đồ xếp chồng, chung trục X (Q-35): trên là cột Impressions, dưới là đường Impressions / DAU | chung | chung | chung |
| 5a. Level Overview (F-10) | 3 thẻ số (First Open Users, User Start Level 1, Drop Before Level 1 dạng `số (%)`), 2 biểu đồ. Dropdown phiên bản app chung cho cả khối | M-36 → M-44 | Trái: Retain User by Level (cột theo level). Phải: Win Rate by Level (đường) | chung | chung; phiên bản không có dữ liệu: "Phiên bản này chưa có dữ liệu level" | chung |
| 5b. Detail Metrics by Level (F-11, F-12, F-13) | Thanh công cụ: "Tuỳ chọn cột", "Hiển thị 25 ▾" (10/25/50/100), "Xuất CSV". Bảng 7 cột, cột Level dính bên trái, tiêu đề dính trên cùng. Phân trang "Prev · Page x / y · Next" | `Level` + M-37, M-40 → M-44 | Bảng, heat map một tông xanh dương cho 3 cột: Users Start Level, Drop From Start To Win, Win Rate (F-12) | chung | chung | chung |

---

## Design System — Warm Paper & Terracotta

### Màu giao diện (chrome) & Màu dữ liệu

| Thành phần / Thực thể | Sáng (Warm Paper) | Tối (Warm Espresso) | Ghi chú |
|---|---|---|---|
| Nền trang / Sidebar / Nền thẻ | `#f6f2ea` / `#efeae0` / `#fffdfa` | `#171411` / `#1d1915` / `#221e19` | Chữ chính `#1f1b16` (sáng) / `#f4efe6` (tối) |
| Chữ phụ / Đường lưới | `#73695e` / `#ebe4d6` | `#a89f93` / `#312b24` | Tiêu đề `Lora`, nội dung `Be Vietnam Pro` |
| Nút chính / Focus / Active dot | `#c85a32` | `#e0754d` | Viền focus dày 2px, cách 2px |
| Active Users / Session time / D3 | `#c85a32` | `#e0754d` | Terracotta, đường 2.25px |
| Chuỗi chính (Engagement time, D1, Impressions, Retain, Win Rate) | `#366087` | `#6d9dc7` | Prussian Slate Blue, đường 2.25px hoặc cột |
| Chuỗi thứ ba (D7, Impressions / DAU) | `#4d7c6f` | `#6eb09e` | Muted Sage, đường 2.25px |
| New Users | `#1e6f5c` | `#3ba389` | Botanical Forest Green, đường 2.25px |

### Heat map (F-12)

- Áp dụng cho 3 cột bảng Detail Level: `Users Start Level`, `Drop From Start To Win`, `Win Rate`.
- Chia **4 bậc đều nhau** theo tông ấm cát → đất nung (`--heat-1-bg` → `--heat-4-bg`), ô `—` không tô màu.

### Responsive

- **Màn hình rộng (`>= 1440px`)** & **Desktop (`1024px–1439px`)**: header dính 64px + sidebar trái (`220px` ở `>= 1280px`, `56px` ở `1024–1279px`) + vùng `.content` fluid.
- **Tablet (`768px–1023px`)**: menu chuyển thành thanh ngang dính trên cùng; `.cols-4` co về 2 cột, `.cols-2` giữ 2 cột.
- **Mobile (`< 768px`)**: lưới co về 1 cột; bảng cuộn ngang nội bộ trong `.table-scroll`; không cuộn ngang toàn trang (`scrollWidth <= clientWidth`).

---

## Tiêu chí hoàn thành

- [x] Có wireframe tổng thể, thứ tự 5 khối và kích thước tương đối khớp code.
- [x] Mọi khối có đủ 3 trạng thái: đang tải, rỗng, lỗi.
- [x] Bảng màu, heat map và responsive đầy đủ cho sáng/tối.
