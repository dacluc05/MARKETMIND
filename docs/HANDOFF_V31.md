# Bàn giao MarketMind V3.1

| Nội dung | Triển khai |
|---|---|
| Vấn đề của giao diện V3.0 | Nhiều tham số và bảng hiện sớm, người xem phải đối chiếu thủ công trace, niềm tin và kết quả. |
| Kiến trúc giao diện | Tám bước hướng dẫn, bảy khu vực theo nhiệm vụ và một chế độ trình bày theo cảnh. Phần nâng cao nằm trong disclosure. |
| Cải tiến chính | Sàn thị trường có tác nhân và dòng lệnh, trình khám phá niềm tin, so sánh ghép cặp và bản đồ tham số có thể đi sâu tới cấu hình. |
| Bắt đầu với người mới | Từ Khám phá có thể mở phiên minh họa bằng một lần bấm. Nút sự kiện đưa tới lượt có bầy đàn hoặc kiểm chứng. |
| Mô phỏng | Phát từng dòng trace Engine. Timeline chung liên kết hình tác nhân, giao dịch, giá và niềm tin. |
| Bầy đàn | So sánh utility hai tín hiệu tại cùng báo giá, xem khoảng pooling, hành vi thực, đảo chiến lược và mất tin. |
| Can thiệp | Hiện trạng thái công khai, điều kiện, giá trị thông tin, chi phí, tin công bố và báo giá sau kiểm chứng. |
| Parameter Sweep | Form đa tham số, ước tính theo Engine, checkpoint, ma trận tiến độ, bản đồ giá trị/Δ/trạng thái. |
| Trình bày | 11 cảnh có điều khiển playback hoặc biểu đồ tương tác, chuyển cảnh bằng bàn phím và chọn báo cáo đã mở. |
| Công nghệ | JavaScript ES modules, SVG, CSS, Python chuẩn và SQLite. Không có bước build ở máy người dùng. |
| Thay đổi backend | Chỉ thêm adapter đọc dữ liệu và đường dẫn phục vụ giao diện. Đối chiếu khoa học trong `COMPATIBILITY_V31.md`. |
| Kiểm thử | Kịch bản trình duyệt và hồi quy nằm trong `tests`. Kết quả thực chạy và kích thước màn hình nằm trong `TEST_REPORT_V31.md`. |
| Khởi chạy | Giải nén rồi mở `run_lab.bat` hoặc chạy `sh run_lab.sh`. Mở localhost cổng 8765. |

## Đọc báo cáo và giới hạn

- Sàn thị trường hiển thị tác nhân quanh lượt đang chọn; dải lệnh và thanh trượt mở cả phiên. Mỗi lượt đại diện cho một tác nhân được Engine lấy mẫu theo mô hình.
- Bản đồ nghiên cứu dùng lưới kết quả đã chạy, không nội suy. Đối với nghiên cứu mẫu không quét hai tham số, bản đồ hiển thị môi trường × cơ chế.
- Ma trận theo dõi 40 nhóm đầu tại một thời điểm; tổng tiến độ lấy đủ tất cả phiên đã ghi. Báo cáo khi job còn chạy có trạng thái tạm thời và chỉ dùng snapshot có sẵn.
- ZIP nhập hỗ trợ báo cáo chuẩn có tên `report.json` hoặc `study.json`, lưu thẳng hoặc nén Deflate, tối đa 100 MB cho file và dữ liệu giải nén. Export HTML là bản tĩnh của những góc nhìn chính. SVG dùng được cho đồ thị giá, Pareto và cận.
- Quy mô thử giao diện không nhằm đo thông lượng cuối cùng tại trần 60.000 phiên / 1.200.000 lượt. Chưa đo nghiên cứu khả dụng với người mới thực tế; các thao tác chính đã được chạy trong trình duyệt.
- Các kịch bản được chọn theo seed chỉ dùng để minh họa. Trạng thái `inconclusive` của nghiên cứu mẫu được giữ nguyên.

