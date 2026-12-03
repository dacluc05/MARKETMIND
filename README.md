# MarketMind V3.3 — Research & Analytics Edition

MarketMind mô phỏng cách thị trường học từ giao dịch, khi nào tín hiệu đối lập dẫn đến cùng hành động, và cơ chế kiểm chứng thay đổi niềm tin, báo giá và quyết định như thế nào.

## Khởi chạy

- **Windows:** clone repository hoặc giải nén ZIP rồi mở `run_lab.bat`.
- **macOS / Linux:** chạy `sh run_lab.sh` trong thư mục đã giải nén.
- **Terminal:** `python -m marketmind_v3.server --open`. Thêm `--port 8766` nếu cổng mặc định đang được dùng.

Cần Python 3.10 trở lên. Nếu trình duyệt chưa tự mở, truy cập [http://127.0.0.1:8765](http://127.0.0.1:8765). Ứng dụng chạy offline. HTML, CSS và JavaScript đi kèm đã sẵn sàng để sử dụng.

## Xem mô phỏng

Ứng dụng mở thẳng **Mô phỏng**. Bấm phát ở cuối vùng làm việc hoặc chọn một lượt. Vào **Giá → Phân tích lượt** để xem niềm tin, luồng thông tin, thanh khoản, kiểm chứng, pooling và nhật ký cùng biểu đồ. Bật **Hiện thông tin riêng** để so sánh hai tín hiệu. Trong mục **Pooling và bầy đàn**, có thể xem các giai đoạn của cả phiên hoặc mở phiên minh họa.

Dùng **Thiết lập** để sửa tham số và chạy tối đa 1.000 lượt. **Lịch sử** mở lại từng phiên, so sánh 2–6 phiên và hợp nhất những batch cùng thiết kế. Trong **Thực nghiệm**, mở cấu hình A–F để xem quy mô trước khi chạy. Trong **Kết quả**, chọn trạng thái thị trường, ngưỡng hội tụ và chỉ số cần phân tích.

## Tài liệu

- [Hướng dẫn chạy và đọc kết quả V3.3](docs/USER_GUIDE_V33.md)
- [Định nghĩa chỉ số và đặc tả Pooling + Adaptive VOI](docs/METRICS_AND_POLICY_V33.md)
- [Báo cáo kiểm thử và xác minh V3.3](docs/VERIFICATION_V33.md)
- [Changelog, hạn chế và hướng nghiên cứu tiếp theo](docs/CHANGELOG_V33.md)

Giao diện cũ vẫn có tại `/classic`. Phiên bản Engine là `3.3.0`, mô hình là `MM-V3-MATH-1.1`, schema kết quả batch mới là `2`. Xem lại được kết quả cũ. Chỉ tiếp tục checkpoint khi mã Engine khớp.

