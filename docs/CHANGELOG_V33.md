# Thay đổi MarketMind V3.3

- Thêm schema batch 2, chỉ số dài hạn và mốc trung gian trong bộ Engine Fraction.
- Thêm bộ lọc trạng thái, biểu đồ theo mốc, phân phối sai số và thời gian chạm ngưỡng.
- Thêm Bootstrap ghép cặp theo seed, tỷ lệ tốt/bằng/kém và phần trăm cải thiện.
- Thêm cơ chế Pooling + Adaptive VOI với quy tắc kích hoạt, lựa chọn loại tín hiệu và chấm VOI công khai.
- Thêm lựa chọn 2–6 phiên để so sánh và hợp nhất batch theo bản ghi gốc. Giữ nguồn, seed trùng đã loại và các đoạn seed.
- Thêm sáu nhóm cấu hình A–F với xem trước, chạy thử và chia seed theo giới hạn. Tăng tần suất checkpoint cho phiên dài.
- Giữ lịch sử cũ và đánh dấu chỉ số chưa có. Khi mở báo cáo khác mã Engine, giao diện hiển thị mã của lần chạy được lưu.

## Hạn chế hiện tại

- Kết quả có giá trị trong mô hình một tài sản, một dealer. Các ca dài dùng Fraction có thể tốn thời gian trên máy cá nhân.
- Một số nhóm biến cố hiếm có ít cặp để ước lượng. Dashboard tự động gắn cờ ít mẫu. Việc chạy lớn vẫn thực hiện theo batch do người dùng chọn.
- Phân tích chi tiết theo trạng thái và Bootstrap đọc dữ liệu gốc SQLite trong Lịch sử. Một báo cáo JSON cũ hoặc ZIP chỉ được nhập vào tab Kết quả được đọc theo thống kê đã xuất. Chỉ số chưa lưu không được suy diễn.
- Thanh tiến độ phiên mô phỏng phản ánh số lượt đã xử lý theo giai đoạn. Thời gian thực còn phụ thuộc độ phức tạp của các phân số.
- Một lần hợp nhất tối đa 30 nguồn và 60.000 phiên. Batch dùng Engine, schema, cấu hình hoặc pha khác nhau không ghép chung. Phạm vi seed có thể rời nhau và được ghi rõ.

## Hướng nghiên cứu tiếp theo

Thiết kế giao thức kiểm chứng độc lập cho các giả thuyết còn mở. Đánh giá VOI nhiều bước, giá trị của ngân sách theo thời gian và cải thiện thời gian chạy dưới kiểm thử parity chính xác. Tách riêng nghiên cứu mở rộng nhiều tài sản và hiệu chỉnh dữ liệu thật.
