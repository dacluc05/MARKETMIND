# MarketMind V3 — Tóm tắt cho người dùng

Tại sao người biết tín hiệu xấu vẫn mua? Trong V3, người có thông tin biết có biến cố, dealer chưa biết. Sau chuỗi mua, cả hai định giá tăng nhưng trader có thêm tin về sự tồn tại biến cố. Khi định giá riêng vượt Ask, mua là best response dù tín hiệu riêng âm. Không có thưởng bắt chước. Sau khi thị trường học đủ về sự tồn tại biến cố, pooling có thể kết thúc.

Hai loại thông tin: giao dịch có thể tiết lộ E (có biến cố) nhưng không tiết lộ dấu của E. Đây là lý do không nên chỉ đo tỷ lệ giao dịch đồng chiều. Cơ chế công bố thông tin về E khác công bố dấu; cơ chế thích ứng kiểm chứng khi hai tín hiệu dẫn tới cùng lệnh. Mô hình không ép mua/bán, không dùng giá trị thật để kích hoạt.

Kết quả holdout mới: 3 môi trường, 700 seed mỗi cấu hình, 4 chính sách, 8.400 phiên. Đối chứng và ứng viên cố định/ thích ứng đều được khóa trước. Trung bình delta pooling có điều kiện của fixed_event_1 là −5,15 điểm % so baseline; pool_event −7,02 điểm %; pool_event −1,88 điểm % so fixed_event_1. Cả hai trạng thái xác nhận đều inconclusive: chưa đủ cận thống kê, không phải bằng chứng cơ chế thắng. Xem báo cáo nghiên cứu để hiểu đánh đổi chi phí và sai số.
