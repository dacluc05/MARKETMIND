# MarketMind V3.1 — Báo cáo kiểm thử

Môi trường thực chạy: Windows, Python 3.14.5, Node.js 24.21.0, Chrome Chromium 158.0.8127.37. Ứng dụng phục vụ UI và API qua máy chủ Python loopback thật. Chromium dùng hồ sơ tạm độc lập để kiểm thử.

| Hạng mục | Kết quả |
|---|---|
| Unit test V3.0 trước và sau nâng cấp | 29/29 bài mỗi lần |
| Bộ oracle tham chiếu độc lập | 26/26 bài |
| Đối chiếu khoa học độc lập | 168 trace, 96 dòng thực nghiệm, phân tích và cây nghiệm trùng khớp |
| Đối chiếu dữ liệu trực quan | 970 lượt Engine, kèm phiên đối chứng cùng seed và nguồn ngoại sinh |
| UI mô phỏng | Trang giới thiệu, đổi chế độ, chọn tác nhân, thanh lượt, lùi/tiến, tốc độ, Bayes, luồng thông tin, Focus Mode |
| So sánh can thiệp | Hai sàn cùng lượt; seed giảm sai số và seed tăng sai số; giá chung trục |
| Thực nghiệm | Kiểm tra 12 cấu hình, chạy 60 phiên với 2 workers; một job khác chạy pause/resume tới hoàn thành |
| Báo cáo | Heatmap, Δ, trạng thái, chọn ô, Pareto, chọn điểm, cận thống kê và nghiên cứu holdout gốc |
| Tệp | Xuất JSON/CSV/ZIP/HTML qua trình duyệt; nhập ZIP Deflate thật, nhập lại ZIP vừa xuất, và từ chối JSON sai mô hình |
| Lỗi và trường hợp biên | Lỗi cấu hình lượt được hiển thị; phiên hợp lệ trước đó vẫn dùng được; pooling có điều kiện là null khi không có mẫu số |
| Trình bày | Điều hướng bàn phím, ghép cặp, tương tác Pareto và đường mở rộng vùng hiển thị |
| Responsive | 1920×1080, 1440×900, 1366×768, 820×1024, 390×844 và 320×720; kiểm tra sáu trang công việc, không tràn ngang toàn trang |
| Lỗi JavaScript | Không ghi nhận exception trong bộ kiểm thử Chromium đã chạy |

Trong môi trường Chromium headless, Fullscreen API không được cấp. Chế độ mở rộng vùng hiển thị thay thế đã được kiểm thử. Fullscreen gốc trên trình duyệt desktop tương tác và việc đo khả dụng với người dùng mới thực tế chưa được xác minh. Bộ kiểm thử dùng kích thước viewport tablet/mobile, chưa chạy trên thiết bị vật lý.

## Chạy lại

```text
python -B -m unittest discover -s tests -p test_engine.py -v
python -B tests/check_visual_compatibility.py PATH_TO_V3_0_ROOT
python -B -m marketmind_v3.server --port 8767 --jobs PATH_TO_TEMP_JOB_DIRECTORY
node tests/browser_visual.mjs
```

Chạy `python -B -m unittest -v test_reference.py` trong thư mục `verification`. Tùy môi trường, dùng biến `CHROMIUM_PATH` để chỉ định trình duyệt cho bộ test. Test V3.1 dùng CDP với trang phục vụ qua HTTP thật. Mã kiểm thử và cài đặt phục vụ kiểm thử tách khỏi runtime sử dụng.

## Ảnh chụp

Các ảnh chụp màn hình Chromium nằm trong `docs/previews-v31/`. Bộ ảnh gồm Khám phá, Thị trường sống, Bầy đàn, Can thiệp, Thực nghiệm, Heatmap, Pareto, Độ bất định, Trình bày, mobile và vùng giá/luồng thông tin.
