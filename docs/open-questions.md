---
title: Câu hỏi mở — TrainAway Analytics Dashboard
status: approved
owner: Chủ dự án (Q-15)
updated: 2026-12-13
depends_on: [01-scope-prd.md, 02-metrics.md]
---

# Câu hỏi mở

Bảng dưới ghi lại các quyết định đã chốt và trạng thái kiểm chứng trên dữ liệu thật của `train_away.event`.

| ID | Câu hỏi | Ở tài liệu | Trạng thái | Kết quả / Quyết định |
|---|---|---|---|---|
| Q-01 → Q-19 | Định nghĩa Active Users, New Users, Engagement, Retention, múi giờ UTC+7, quy tắc "—"/0, định dạng số/ngày | 01, 02, 05 | Đã chốt & kiểm chứng | Giữ nguyên theo lựa chọn của chủ sản phẩm; nguồn dữ liệu thống nhất là MongoDB (`train_away.event`) |
| Q-20 | Theo dõi gỡ ứng dụng | 01, 02 | Đã đóng (Ngoài phạm vi) | Trong `train_away.event` có `0` sự kiện gỡ ứng dụng nên không đưa vào BE, FE hay tài liệu |
| Q-21, Q-22, Q-04, Q-05, Q-27, Q-33, Q-34 | Phân tích chi phí UA & doanh thu theo chiến dịch / quốc gia | 01, 02, 03 | Đã đóng (Ngoài phạm vi) | Chưa có dữ liệu chi phí quảng cáo ngoài và có `0` sự kiện mua hàng trong MongoDB nên không mở rộng phân tích UA theo chiến dịch/quốc gia |
| Q-10, Q-24, Q-25, Q-32 | Báo cáo mạng quảng cáo ngoài & đối chiếu đa nguồn | 01, 02, 03 | Đã đóng (Ngoài phạm vi) | Chưa tích hợp API báo cáo quảng cáo bên ngoài; hệ thống chỉ dùng một nguồn duy nhất là MongoDB (`train_away.event`) |
| Q-26 | Doanh thu QC / mua hàng theo level | 02, 04 | Đã đóng (Ngoài phạm vi) | Toàn bộ `756` event `ad_impression` đều có `level_id` rỗng và có `0` sự kiện mua hàng nên chỉ giữ các cột tiến trình level |
| Q-29 | Kiểm chứng với dữ liệu thật | 03, 04, 07 | **Đã kiểm chứng (13/12/2026)** | Đã đối chiếu trực tiếp `116,580` bản ghi trong `train_away.event` |
| Q-30 | Tên event và tham số level thực tế | 04 | **Đã kiểm chứng (13/12/2026)** | Event là `level_track` với `action_name` (`start`, `retry`, `end`), `action_type` (`win`, `lose`, `quit_app`, `quit_level`) và `parameters.level_id` (`"0"`-indexed ở v1.6/v1.8/v1.9, `"Lv_0001"` ở v0.1/v1.1); không có event hồi sinh |
| Q-31 | Event `ad_impression` có được gửi và chứa trường gì? | 04 | **Đã kiểm chứng (13/12/2026)** | Có `756` event `ad_impression` với `parameters.ad_format` (`interstitial`, `rewarded_video`) và `parameters.value`, không có `level_id` |
| Q-41, Q-42 | Hạ tầng kết nối MongoDB & mô hình đọc dữ liệu | 03, 06 | **Đã chốt (13/12/2026)** | Backend kết nối trực tiếp MongoDB (`train_away.event`) bằng `MongoClient` singleton (`maxPoolSize: 8`) để đồng bộ dữ liệu theo thời gian thực với DB |
