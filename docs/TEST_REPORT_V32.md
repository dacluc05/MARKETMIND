# MarketMind V3.2 — Kiểm thử giao diện và hồi quy

Kiểm thử trên Windows với Python 3.14.5, Node.js 24.21.0 và Chromium 158.0.8127.37. Trình duyệt tải trực tiếp ứng dụng từ máy chủ Python loopback. Thiết kế Mô phỏng được xem trước ở 1366 × 768 và 390 × 844 trước khi áp dụng cho các trang còn lại.

## Kết quả

| Phạm vi | Kết quả thực chạy |
|---|---|
| Màn hình đầu | Sàn mô phỏng, tiêu đề tác nhân và nút phát đều nằm trong vùng nhìn thấy ở 1920 × 1080, 1440 × 900, 1366 × 768 và 1280 × 720 tại 100%. |
| Responsive | Kiểm tra thêm tablet 820 × 1024, mobile 390 × 844 và 320 × 720. Bảy trang kiểm tra không tràn ngang toàn trang. |
| Mô phỏng | Bước tiến/lùi, tua, tốc độ, chọn tác nhân và nhảy sự kiện. Giá mua, giá khớp, giá trị riêng và phân phối Bayes khớp trace API ở các lượt kiểm tra. |
| Thiết lập | Đóng/mở giữ giá trị đang nhập. Kiểm tra lỗi lượt không hợp lệ trong ngăn và chạy thành công khi sửa giá trị. |
| Điều hướng và xem chi tiết | Thu gọn sidebar, Focus Mode, ẩn/mở thông tin tác nhân, các tab Giá, Niềm tin, Thông tin, Thanh khoản, Nhật ký và Bầy đàn. |
| So sánh ghép cặp | Đồng bộ hai sàn với một timeline. Kiểm tra cơ chế có kích hoạt, đồ thị chung trục và seed làm MSE tăng. |
| Thực nghiệm | Xác nhận quy mô 12 cấu hình, chạy thử 24 phiên và hiển thị đủ 12 ô hoàn tất trong ma trận. |
| Báo cáo | Đọc ba chỉ số, so sánh, heatmap gốc/Δ/trạng thái, Pareto, cận bất định, ô không xác định và kết luận `inconclusive` của nghiên cứu mẫu. |
| Tệp | Nhập ZIP từ job thật, xuất và đọc lại ZIP báo cáo, tải JSON/CSV/HTML và thử từ chối tệp sai phiên bản mô hình. |
| Trình bày | Chuyển cảnh bằng bàn phím, xem hai thị trường và Pareto, bật rồi thoát vùng hiển thị mở rộng. |
| JavaScript | Không ghi nhận exception trong bộ kiểm thử trên. |
| Backend và dữ liệu | 47 tệp backend Python, cấu hình, kết quả, kiểm định và giao diện classic đã kiểm tra từng byte. Bốn cấu hình/seed trả cùng JSON từ hai máy chủ, gồm toàn bộ trace, đối chứng ghép cặp và chẩn đoán. Báo cáo holdout đóng gói và định danh Engine trùng khớp. |

## Phạm vi xác minh

Chỉ chạy một batch nhỏ trong luồng giao diện để kiểm tra chức năng. Không chạy lại toàn bộ thực nghiệm khoa học. Nút tạm dừng/tiếp tục giữ các endpoint V3.1 và chưa được chạy lại trong bài kiểm thử V3.2 này. Chromium headless sử dụng vùng hiển thị mở rộng. Fullscreen gốc trên trình duyệt desktop và kiểm thử trên thiết bị vật lý chưa được xác minh.

## Lặp lại

Khởi chạy V3.1 ở cổng 8771 và V3.2 ở cổng 8772 với thư mục job tạm riêng, sau đó chạy trong V3.2:

```text
python -B tests/check_v32_compatibility.py PATH_TO_V3_1_ROOT
node tests/browser_visual_v32.mjs
```

Bộ kiểm thử trình duyệt có thể dùng `CHROMIUM_PATH` và `MM_TEST_BASE` để chọn trình duyệt và URL. Ảnh do Chromium chụp nằm trong `docs/previews-v32/`.

## Điểm chỉnh sửa sau khi xem ảnh

- Từ biểu đồ SVG thu nhỏ nguyên khối sang sơ đồ riêng cho chiều rộng hẹp, chữ lớn hơn trên mobile.
- Bỏ lặp giá kỳ vọng ở dải chỉ số phía trên. Giữ giá đó ở đúng khâu dự đoán sau lượt.
- Đưa thanh phát lên trước ngăn chi tiết ở mobile và hiện đủ các tab theo hai dòng.
- Gom nhóm tham số quét để nút chính của Thực nghiệm nằm trong màn hình đầu ở bố cục desktop đã xem.

