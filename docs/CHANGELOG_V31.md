# MarketMind V3.1 — Changelog

## Giao diện

- Ba chế độ Người mới, Nghiên cứu và Trình bày dùng chung dữ liệu với bảy khu vực điều hướng.
- Hướng dẫn tám bước từ phiên Engine; sàn thị trường SVG, dòng lệnh, báo giá liên kết timeline, niềm tin Bayes, thông tin riêng và utility.
- So sánh phản thực hai tín hiệu, các giai đoạn pooling, cờ bầy đàn và biểu diễn lượng mất thông tin.
- Hai thị trường ghép seed, biểu đồ giá chung trục, giải thích tám chính sách và các bước quyết định kiểm chứng.
- Mười cấu hình minh họa chạy được, bao gồm một trường hợp làm giảm sai số và một trường hợp làm tăng sai số.
- Form Parameter Sweep, ma trận quy mô và checkpoint chỉ dùng số phiên đã được ghi, lịch sử, tạm dừng và tiếp tục.
- Trình đọc báo cáo, bản đồ tham số, bản đồ điều kiện, Pareto, cận thống kê, xuất báo cáo HTML và mở lại JSON/ZIP.

## Kỹ thuật

- Các mô-đun JavaScript tiêu chuẩn và biểu đồ SVG chạy nội bộ. Giao diện V3.0 có thể mở qua `/classic`.
- Thêm một lớp đọc dữ liệu cho niềm tin riêng, chẩn đoán các điều kiện chính sách và tiến độ từng tổ hợp.
- Giữ các API V3.0 và mã Engine có cùng hash, bao gồm dữ liệu V3.0 và checkpoint tương thích.

