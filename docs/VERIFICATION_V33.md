# Kiểm thử và xác minh MarketMind V3.3

Các phép chạy dưới đây sử dụng Engine Fraction và dữ liệu gốc của dự án hoặc các cấu hình kiểm thử nhỏ ghi rõ seed. Các bộ A–F quy mô đầy đủ chưa được chạy trong quá trình nâng cấp.

| Phép kiểm | Kết quả thực tế |
|---|---|
| Phiên bản trước nâng cấp | 33/33 bài kiểm thử ứng dụng, 26/26 bài kiểm thử tham chiếu. |
| V3.3 | 42/42 bài kiểm thử ứng dụng và 26/26 bài kiểm thử tham chiếu. Gồm 240 phép kiểm tồn kho/niềm tin độc lập và 124 nút chiến lược đối chiếu tham chiếu. |
| Đối chiếu V3.2 | 24 quỹ đạo thuộc tám cơ chế cũ và ba seed. Các trường cấu hình, số liệu tổng hợp và từng lượt tồn tại ở V3.2 khớp chính xác. |
| Phiên dài | Ba cấu hình 1.000 lượt bao phủ tương quan 0,75 có giới hạn tồn kho, hai nhóm chất lượng tín hiệu có giới hạn tồn kho, Fixed Sign ở lượt 500. Xác suất hậu nghiệm hợp lệ, không vượt tồn kho hoặc ngân sách, ghi đủ 5 mốc. |
| Số worker | Bốn phiên 1.000 lượt với 1 và 2 worker. Bản ghi theo cùng cấu hình và seed giống nhau. |
| Điều kiện can thiệp mới | Không có pooling, chưa đạt ngưỡng, hết ngân sách, VOI không dương, Event thắng, Sign thắng, hòa dương, tín hiệu sai, không có biến cố, pooling biến mất và xuất hiện lại. |
| Ca can thiệp bất lợi | Với T=30, seed 10004 và chi phí 0,0001, trạng thái V=100. Pooling + Adaptive VOI can thiệp và MSE đường giá cao hơn đối chứng cùng seed. |
| Hợp nhất batch | Hai khoảng seed chồng lấn cho bản ghi và kết quả thống kê giống batch đầy đủ. Kiểm tra trùng, khoảng trống, pha khác, mã Engine khác và batch chưa hoàn thành. |
| Dữ liệu lịch sử | Kiểm tra 17.200 bản ghi độc nhất, phát lại 180 phiên, đối chiếu 12.240 trường tóm tắt và 224 tỷ lệ. Mã băm các báo cáo lịch sử khớp mã lưu trong manifest. |
| Microsoft Edge trên Windows | Chạy mô phỏng thường và cơ chế mới, tiến độ, lưu và mở lại lịch sử, so sánh hai phiên với cùng lượt và zoom. Tải và nhập cấu hình, chọn preset, tạm dừng và tiếp tục batch, hợp nhất, lọc trạng thái, xem biểu đồ mốc và heatmap, đổi chỉ số, chạy Bootstrap và xuất JSON/ZIP. Mở lại được batch từ Engine cũ. |

Nguồn cho các phép kiểm tự động gồm `tests/test_engine.py`, `tests/test_history.py`, `tests/test_research.py`, `tests/audit_results.py` và `verification/test_reference.py`. Bài kiểm thử giao diện chèn độ trễ nhỏ ở bước chạy batch để thao tác tạm dừng và tiếp tục có thể quan sát được. Độ trễ không có trong ứng dụng.

Phạm vi kiểm thử trình duyệt là Edge trên Windows. Chưa đo thời gian chạy toàn bộ A–F, chưa kiểm tra tất cả tổ hợp tham số hoặc mọi trình duyệt. Kết quả ca kiểm thử và báo cáo lịch sử dùng để xác minh phần mềm, không suy rộng thành kết luận về ưu thế của cơ chế mới.
