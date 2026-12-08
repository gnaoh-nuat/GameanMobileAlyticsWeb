# samples/ — DỮ LIỆU GIẢ

**Mọi file trong thư mục này là dữ liệu giả** (tên file có `fake`). Agent tạo ngày 07/12/2026 vì chưa có quyền truy cập dữ liệu thật. Dữ liệu không lấy từ TrainAway hay web tham khảo, và không chứa thông tin cá nhân.

| File | Mô phỏng | Cột / trường theo |
|---|---|---|
| `sample_fake_bq_events.csv` | Bảng `events_*` của Firebase đã làm phẳng: mỗi tham số trong `event_params` được tách thành một cột | `04-data-dictionary.md` |
| `sample_fake_levelplay_report.json` | Phản hồi LevelPlay Reporting API v1 với `breakdowns=date` | `04-data-dictionary.md` |
| `sample_fake_google_ads_campaign_stats.csv` | Kết quả ghép `CampaignBasicStats` + `Campaign` + `Customer` của Google Ads DTS | `04-data-dictionary.md` |

## Kết quả mong đợi khi áp công thức của `docs/02-metrics.md`

Dùng các kết quả này để kiểm tra nhanh code tính chỉ số:
- **CPI (M-25)**, campaign `FAKE_TrainAway_VN_UAC`, ngày 01/11/2026: 300,000,000,000 / 1e6 = 300,000đ; 300,000 / 120 = **2,500đ**. Ngày 03/11/2026 có 0 conversion nên hiển thị **—** (R-01).
- **Users Start Level 1 (M-37)** = 2; **User Win Level 1 (M-39)** = 1; **Drop From Start To Win (M-43)** = **50.00%**; **Win Rate (M-44)** = 1 thắng / 2 lượt = **50.00%**.
- **P-rate level 1 (M-45)** = 1 / 2 = **50.00%**.
- **eCPM LevelPlay (M-13)**, ngày 01/11/2026: 1.25 / 150 × 1000 = **$8.3333**. Ngày 03/11/2026 có 0 impression nên hiển thị **—**; Revenue hiển thị **$0.0000**, vì nguồn trả về đúng 0 (R-02).

Khi có quyền truy cập, thay bằng 5–10 dòng thật đã ẩn thông tin cá nhân, đặt tên `sample_*` (không có `fake`) và cập nhật bảng trên (Q-29).
