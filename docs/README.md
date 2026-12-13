---
title: Tổng quan tài liệu — TrainAway Analytics Dashboard
status: approved
updated: 2026-12-13
---

# TrainAway Analytics Dashboard — Tổng quan dự án

**TrainAway Analytics Dashboard** là hệ thống phân tích dữ liệu nội bộ cho game **TrainAway**, đọc trực tiếp dữ liệu sự kiện từ MongoDB (`train_away.event`) nhằm phục vụ theo dõi sức khỏe game, cân bằng độ khó level và tối ưu quảng cáo in-game.

---

## Tóm tắt điều hành (Executive Summary)

- **Phạm vi triển khai:** 5 khối phân tích cốt lõi trên một trang thống nhất, hỗ trợ lọc theo khoảng ngày (UTC+7), lọc phiên bản app (cho khối Level), chế độ sáng/tối và hiển thị responsive đa màn hình:
  1. **Acquisition:** Active Users, New Users (Daily / Total và xu hướng theo ngày).
  2. **Engagement:** Engagement time, Session time, Sessions / Active User.
  3. **Retention:** Tỷ lệ giữ chân D1, D3, D7 theo ngày cohort.
  4. **Monetization – Ad:** Impressions, Opt-in, Impressions / DAU, Frequency Show.
  5. **Level Analysis:** Tổng quan funnel level (First Open, Start Level 1, Drop Before Level 1, Retain & Win Rate) và bảng chi tiết theo từng level kèm heat map và xuất CSV.
- **Kiến trúc kỹ thuật:** Backend Fastify (Node.js + TypeScript) kết nối trực tiếp MongoDB (`train_away.event`) qua `MongoClient` singleton và aggregation pipeline sử dụng index; Frontend React + Vite + ECharts + TanStack Table chỉ giao tiếp qua API nội bộ `/api/*`, không lộ thông tin kết nối.
- **Kết quả kiểm chứng trên dữ liệu thật:** Đã đối chiếu trực tiếp với `116,580` bản ghi sự kiện trong `train_away.event` (giai đoạn `21/10/2026 – 27/10/2026`), ghi nhận **0% sai lệch** giữa số liệu API trả về và truy vấn trực tiếp trên MongoDB (`791` Total Active Users, `781` Total New Users, `756` Ad Impressions, `774` Users Start Level 1, `709` Users Win Level 1).

---

## Mục lục bộ tài liệu

| STT | Tài liệu | Nội dung chính | Đối tượng đọc chính |
|---|---|---|---|
| 01 | [01-scope-prd.md](01-scope-prd.md) | Mục tiêu, người dùng, phạm vi trong/ngoài, danh sách chức năng và User Stories | Quản lý, Product, Game Designer |
| 02 | [02-metrics.md](02-metrics.md) | Từ điển chỉ số (23 chỉ số), công thức chuẩn, quy tắc hiển thị và xử lý dữ liệu trống | Quản lý, Product, Game Designer, Dev |
| 03 | [03-data-sources.md](03-data-sources.md) | Nguồn dữ liệu MongoDB (`train_away.event`), index, múi giờ và quản lý biến môi trường | Dev, DBA, Hạ tầng |
| 04 | [04-data-dictionary.md](04-data-dictionary.md) | Schema thực tế của `train_away.event`, ánh xạ chỉ số và các quy tắc nghiệp vụ (Business Rules) | Dev, Data, Product |
| 05 | [05-design.md](05-design.md) | Bố cục wireframe, chi tiết 5 khối giao diện, Design System sáng/tối, heat map và responsive | Product, UI/UX, Frontend |
| 06 | [06-architecture.md](06-architecture.md) | Tech stack, sơ đồ luồng dữ liệu, 8 endpoint API nội bộ và cơ chế bảo mật | Kỹ thuật, Dev, Bảo mật |
| 07 | [07-test-plan.md](07-test-plan.md) | Phạm vi kiểm thử, các test case trọng yếu và kết quả đối chiếu dữ liệu thật | Quản lý, QA, Dev |
