# Sử dụng MarketMind V3.2

## Mô phỏng

1. Chọn kịch bản và cơ chế ở thanh công cụ rồi **Chạy mô phỏng**.
2. Phát, tạm dừng, lùi/tiến một lượt, chọn tác nhân hoặc kéo timeline. Menu **Đi tới sự kiện** gồm đầu phiên, các đoạn gộp tín hiệu, bầy đàn và kiểm chứng.
3. **Chi tiết tác nhân** cho biết quyết định và giá khớp. Bật **Góc nhìn phân tích** để xem tín hiệu, định giá và lý do riêng. Mở **Phân tích nâng cao** để xem utility và cờ của Engine.
4. Chọn **Giá**, **Niềm tin**, **Thông tin**, **Thanh khoản**, **Nhật ký** hoặc **Bầy đàn** để đổi góc nhìn. Biểu đồ giá có phóng to, dịch vùng xem, lớp dữ liệu và xuất SVG.
5. **Tập trung** mở rộng vùng làm việc. Biểu tượng góc phải timeline mở toàn màn hình. Tùy trình duyệt, ứng dụng sẽ dùng toàn màn hình gốc hoặc vùng hiển thị mở rộng.

**Thiết lập** chia tham số theo thị trường, thông tin, thanh khoản, can thiệp và nâng cao. Các giá trị đang nhập được giữ khi đóng ngăn. **Áp dụng và chạy** chạy cấu hình mới; đổi kịch bản nạp lại giá trị của kịch bản đã chọn. Nhập/xuất cấu hình và xuất trace nằm trong nhóm **Nâng cao**. Có thể nhập xác suất dưới dạng thập phân dấu chấm hoặc phân số hữu tỷ.

Mỗi lần chạy mô phỏng hoặc so sánh cơ chế, MarketMind tự lưu cấu hình, seed và dữ liệu từng lượt. Chọn **Lịch sử → Phiên mô phỏng và so sánh → Mở** để xem lại. Các batch thực nghiệm cũng có thể mở từ mục **Lịch sử** sau khi khởi động lại ứng dụng.

Khi đang chạy, thanh tiến độ hiển thị số lượt đã xử lý và giai đoạn hiện tại. Phiên so sánh có thêm giai đoạn tính và phân tích đối chứng. Thanh báo hoàn thành khi kết quả đã được lưu và sẵn sàng để xem.

## So sánh cơ chế

Chạy ghép cặp để xem A (đối chứng) và B (cơ chế đã chọn), sử dụng một timeline. Các chênh lệch tóm tắt tính theo B − A. Mở **Giá, niềm tin và nhật ký** để xem hai đường giá cùng trục, niềm tin và thanh khoản của cả hai phiên. **Cơ chế và điều kiện kích hoạt** hiển thị kiểm chứng và phản ứng của thị trường tại đúng lượt.

Kịch bản theo seed chỉ minh họa một phiên. Một phiên phản ứng tốt hoặc xấu chưa đủ để kết luận cơ chế hiệu quả.

## Thực nghiệm và kết quả

Chọn môi trường, cơ chế, thông số quét, số seed và workers. Bấm **Kiểm tra quy mô** trước khi chạy. Tiến độ tổng, tạm dừng/tiếp tục và lịch sử ở cột bên cạnh. Mở **Ma trận tiến độ** khi cần biết nhóm nào đã ghi checkpoint. Backend giữ các giới hạn cũ.

**Kết quả** hiển thị kết luận ngắn theo mẫu, ba chỉ số, biểu đồ chính và trạng thái kiểm chứng. Các tab còn lại chứa so sánh cơ chế, bản đồ tham số, Pareto, khoảng bất định và dữ liệu thô. Nhập `report.json`, `study.json` hoặc ZIP tương thích qua nút **Nhập kết quả**. Tải bản JSON/CSV/ZIP/HTML từ **Xuất kết quả**. Diễn giải phương pháp, khoảng bất định, các ô thiếu dữ liệu và trạng thái `inconclusive` nằm trong [hướng dẫn khoa học V3.1](USER_GUIDE_V31.md).

## Trình bày

Chọn **Trình bày** ở thanh trên cùng. Dùng ←/→ để đổi cảnh và Space để phát/tạm dừng ở cảnh mô phỏng. Chữ và biểu đồ chính được ưu tiên. Các cảnh dùng kết quả có bộ chọn báo cáo. Nhấn **Thoát** để về màn hình đang dùng.

