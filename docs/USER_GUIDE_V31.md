# Hướng dẫn sử dụng MarketMind V3.1

## Quan sát một phiên

Chọn kịch bản, bấm **Chạy phiên** và dùng ▶ để phát. Kéo thanh thời gian, bấm lệnh trên dải lịch sử hoặc chọn trực tiếp tác nhân trong hình để nhảy lượt. Các nút sự kiện đi tới lượt có pooling, hết pooling, bầy đàn hoặc kiểm chứng. Nhấn ↺ để về lượt đầu.

**Góc nhìn phân tích** hiện thông tin riêng của tác nhân và giá trị thật cho người quan sát. Dealer trong Engine chỉ cập nhật niềm tin từ hành động quan sát được và tín hiệu kiểm chứng đã công bố. Biểu đồ giá có thể bật/tắt các lớp, phóng to, dịch vùng hiển thị, mở toàn màn hình và xuất SVG. Đường tồn kho dùng thang riêng.

**Giải mã bầy đàn** so sánh hai loại tín hiệu cùng nhóm chất lượng tại một trạng thái công khai. Các ô lợi ích giả định lấy từ định giá và báo giá của Engine. Hành động tối ưu và các cờ được lấy nguyên từ Engine. Trade pooling là hai tín hiệu cùng chọn giao dịch, hold pooling là hai tín hiệu cùng đứng ngoài. Bầy đàn hợp lý đòi hỏi tác nhân thực sự có tin, giao dịch theo xu hướng ròng và ngược chiến lược ban đầu. Mất tin riêng hiển thị theo bit.

## So sánh kiểm chứng

1. Mở **Can thiệp**.
2. Chọn một kịch bản và cơ chế rồi **Chạy ghép cặp**.
3. Bấm **Tới kiểm chứng** để đọc từng điều kiện kích hoạt.
4. So sánh A và B theo cùng lượt. Các chỉ số có nhãn **cả phiên** tổng hợp toàn bộ lượt.

A dùng chính sách không can thiệp. B dùng cấu hình cùng môi trường và seed, với chính sách đã chọn. Kịch bản chọn trước theo seed có giá trị minh họa. Tín hiệu kiểm chứng có độ chính xác theo cấu hình; các công bố có thể đổi báo giá hoặc chiến lược theo cả hai hướng.

## Chạy Parameter Sweep

Đi tới **Thực nghiệm** và chọn môi trường, cơ chế, số lượt, seed bắt đầu, số seed và workers. Mỗi dãy tham số có thể là danh sách phân cách bằng dấu phẩy hoặc khoảng đầu/cuối/bước. Dùng dấu chấm cho phần thập phân. Các trường mô hình nâng cao có thể được nhập qua JSON. Câu hỏi nghiên cứu đặt ngữ cảnh cho báo cáo đang mở.

Ấn **Kiểm tra quy mô** để xem cấu hình, phiên và số lượt do Engine xác nhận. Trường hợp vượt trần, chia lưới thành nhiều cấu hình nhỏ. Nút **Tạm dừng** dừng sau khi ghi các phần đang xử lý. Khi ứng dụng chạy lại, mở lịch sử để tiếp tục từ checkpoint cùng mã Engine.

## Đọc và xuất kết quả

- **Tổng quan:** chỉ số đối chứng và cơ chế, tỷ lệ phần trăm và điểm phần trăm, trạng thái trên mẫu hoặc kiểm định.
- **So sánh:** chọn môi trường, chỉ số, đối chứng hiển thị và nhóm cơ chế. Các thanh thông tin dùng thang bit riêng cho từng chỉ số.
- **Bản đồ tham số:** chọn trục, cơ chế, bộ lọc và giá trị gốc, Δ hoặc trạng thái. Chọn ô để mở cấu hình, mẫu số, cận và phiên tái chạy nếu báo cáo có manifest. “Chưa xác định” chỉ trường hợp thiếu giá trị của chỉ số. Ô chưa chạy được ghi “Chưa có dữ liệu”. Giá trị 0 vẫn hiển thị bằng số.
- **Đánh đổi:** dấu Pareto lấy từ ba mục tiêu trong Engine. Hai trục có thể đổi để xem một hình chiếu. Tập kết quả hữu hạn là phạm vi của biên hiển thị.
- **Kiểm chứng:** đoạn ngang biểu diễn hai cận một phía và chấm là ước lượng. Mở bảng ràng buộc để so sánh cận với ngưỡng. Báo cáo thăm dò hoặc một batch có nhãn holdout vẫn cần giao thức độc lập để xác nhận.
- **Dữ liệu:** đọc tổng hợp và đối chiếu hai batch hoàn chỉnh cùng mã Engine, pha và mã cấu hình. Các chênh lệch này có tính mô tả.

Nhập `report.json`, `study.json` hoặc ZIP MarketMind chứa một trong hai tệp đó. **Tải ZIP đầy đủ** của job gồm các dòng dữ liệu theo seed. ZIP xuất từ báo cáo nhập chứa báo cáo gốc đã đọc. Có thể xuất CSV tổng hợp, JSON, SVG và báo cáo trực quan HTML tự chứa.

## Trình bày

Chọn **Trình bày**. Dùng ←/→ để chuyển cảnh và Space để phát/tạm dừng ở cảnh có timeline, hoặc dùng các nút trên màn hình. **Toàn màn hình** yêu cầu chế độ toàn màn hình của trình duyệt; nếu bị từ chối, giao diện mở rộng đến vùng hiển thị. Trong ba cảnh kết quả, có thể chuyển giữa các báo cáo đã mở. Nhấn Esc để thoát mở rộng và nút **Thoát** để quay về giao diện trước.

