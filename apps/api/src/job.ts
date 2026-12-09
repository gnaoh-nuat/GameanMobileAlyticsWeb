// Entrypoint của Cloud Run Job `daily-job` (06, Q-39). Chưa cài ở giai đoạn dữ liệu giả:
// ở chế độ mock, số liệu được tính trực tiếp khi gọi API nên không cần bảng dashboard_agg.
// Giai đoạn live: tính lại 3 ngày gần nhất (BR-04), lấy 7 ngày LevelPlay và Google Ads, ghi đè dashboard_agg, ghi job_runs.

console.error('daily-job chưa được cài ở giai đoạn dữ liệu giả (xem docs/06-architecture.md, mục Job hằng ngày).');
process.exitCode = 1;
