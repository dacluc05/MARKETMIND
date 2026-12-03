# Hướng dẫn MarketMind V3.3

## Cài đặt và sử dụng

Cần Python 3.10 trở lên và trình duyệt hiện đại. Trên Windows, mở `run_lab.bat`. Trên macOS hoặc Linux, chạy `sh run_lab.sh`. Có thể chạy `python -m marketmind_v3.server --open` và truy cập [MarketMind trên máy này](http://127.0.0.1:8765). Nếu đã mở phiên bản cũ, đóng tiến trình cũ rồi khởi động lại. Giữ nguyên thư mục `results` để mở lại lịch sử.

Trong **Mô phỏng**, chọn thị trường và cơ chế. Vào **Thiết lập** để sửa số lượt, seed và các tham số. Thanh tiến độ theo dõi cả tính mô phỏng, phân tích từng lượt và lưu lịch sử. Kéo thanh thời gian để xem một lượt cụ thể. Mở **Chỉ số dài hạn của phiên** để xem ngưỡng hội tụ, các mốc và diễn biến pooling. Dùng **Thiết lập → Nâng cao → Xuất phiên JSON** để lưu toàn bộ dữ liệu. Trong tab Giá, nút **SVG** tải biểu đồ đang xem.

Hai tab mô phỏng là **Mô phỏng** để xem các tác nhân giao dịch và **Giá** để phân tích. Dưới biểu đồ, **Phân tích lượt** tập hợp niềm tin, luồng thông tin, thanh khoản, kiểm chứng, pooling và nhật ký. Để xem cả phiên trong mục **Pooling và bầy đàn**, bật **Hiện thông tin riêng** rồi chọn **Xem pooling cả phiên**.

Trong **Lịch sử**, chọn từ hai đến sáu phiên và bấm **So sánh các phiên**. Chọn chỉ số, vùng xem, lượt chung và một phiên Không can thiệp làm đối chứng nếu có. Chú ý cảnh báo khác seed, khác cấu hình hoặc mã Engine. Diễn biến có thể khác vì thị trường và mẫu ngẫu nhiên khác nhau.

Ở danh sách **Phiên mô phỏng và so sánh**, bấm **Tải JSON** ở dòng cần lưu. Để tải nhiều phiên cùng lúc, chọn các dòng rồi bấm **Tải ZIP các phiên đã chọn** ở đầu danh sách. Mỗi ZIP chứa tối đa 50 phiên, mỗi phiên là một tệp JSON riêng với đầy đủ cấu hình, dữ liệu từng lượt và đối chứng nếu có. Tệp `manifest.json` liệt kê seed, số lượt, cơ chế và tên tệp tương ứng.

## Chạy các nhóm nghiên cứu

Mở **Thực nghiệm → Cấu hình nghiên cứu A–F**. Chọn seed bắt đầu, bật **Chạy thử** và xem các batch. **Nạp cấu hình** đưa batch vào JSON chỉnh được. Đọc số cấu hình, số phiên và tổng lượt trước khi nhấn **Chạy thực nghiệm**. Để xác nhận lại một kết quả quan trọng, khóa điều kiện nghiên cứu rồi dùng seed mới.

| Nhóm | Phạm vi chuẩn | Cách đọc chính |
|---|---|---|
| A | 7 môi trường × 8 cơ chế cũ, T=120, 500 seed. Một batch mỗi môi trường. | So sánh chỉ số theo trạng thái và theo đối chứng trong từng môi trường. |
| B | Không can thiệp, T=120, 500 seed. Một cấu hình cơ sở và 6 biến thể một yếu tố. | Chọn từng tham số trong Phân tích tham số. Giữ hai tham số khác ở mức cơ sở. |
| C | Thị trường cơ bản, không can thiệp, T=1.000, 1.000 seed. | So sánh sai số, tỷ lệ đạt ngưỡng và thời gian tiếp cận trong ba trạng thái. |
| D | T=1.000, 500 seed cho mỗi cơ chế. Chọn biến thể mở rộng để thêm cơ chế mới. | Chạy tất cả các phần chia seed rồi hợp nhất trong Lịch sử. |
| E | T=500, 500 seed. Fixed Sign tại lượt 1, 25, 100 và Pooling + VOI với ngân sách 1, 3, 5. | So với cùng đối chứng Không can thiệp. Đọc chi phí cùng các chỉ số giá và thanh khoản. |
| F | Thị trường cơ bản và biến cố hiếm, T=120 hoặc 1.000. 100 seed thăm dò, tùy chọn 500 seed. | So sánh cơ chế mới với sáu cơ chế đối chứng và xem số cặp có biến cố. |

Giới hạn một batch là 60.000 phiên, 1.200.000 lượt và 8 worker. Số lượt trong bảng là độ dài của một phiên. Mỗi seed chạy qua toàn bộ cơ chế trong cùng thiết kế để giữ cặp đối chứng. **Tạm dừng** ghi nhận những phần đã xử lý. **Tiếp tục** dùng chính cơ sở dữ liệu checkpoint với mã Engine tương thích.

### CLI

```text
python -m marketmind_v3.research_presets D --pilot --extended
python -m marketmind_v3.research_presets B --pilot --seed 150000 --batch 1 --out research-b.json
python -m marketmind_v3.design research-b.json --out results/research-b
python -m unittest discover -s tests -p "test*.py" -v
python -m unittest discover -s verification -p "test*.py" -v
```

CLI sinh cấu hình theo giới hạn, không tự chạy hàng loạt. Tùy chọn `--study` chỉ dùng với giao thức ba pha riêng theo mẫu của dự án.

### Hợp nhất và xuất

Trong **Lịch sử → Thực nghiệm**, chọn hai hoặc nhiều batch hoàn thành. **Kiểm tra hợp nhất** cho thấy seed, cấu hình, mã Engine và schema. Nếu tương thích, **Lưu nhóm hợp nhất** tạo một bộ kết quả mới từ các phiên gốc. Một khoảng trống seed được ghi rõ theo từng đoạn. Các bản ghi trùng chỉ được gộp khi dữ liệu khớp đầy đủ. Có thể xuất JSON, CSV, báo cáo HTML và ZIP. ZIP có bảng phiên, mốc và can thiệp khi dữ liệu tồn tại, cùng nguồn gốc cho nhóm hợp nhất.

## Đọc và đánh giá

1. **Tổng quan**. Kiểm tra số phiên và cấu hình. Chọn trạng thái trước khi so sánh. Với biến cố hiếm, dùng số mẫu của nhóm để đọc mức độ tin cậy.
2. **Chỉ số theo trạng thái**. Đọc n, tỷ trọng và mẫu số. N/A có thể do thiếu dữ liệu cũ hoặc do chỉ số không áp dụng cho nhóm, chẳng hạn pooling khi không có nhà đầu tư có tin.
3. **Dài hạn**. Chọn môi trường, ngưỡng 1/2/5 và chỉ số trục dọc. So sánh tỷ lệ cuối phiên với lượt chạm đầu tiên và độ bền cuối phiên. Một mốc trong phiên dài có thể khác một phiên ngắn được chạy riêng.
4. **Phân tích tham số**. Dùng biểu đồ đường cho một yếu tố và heatmap cho hai yếu tố. Chọn chỉ số trước khi đọc màu. Trong B, hiệu ứng được đọc quanh cấu hình cơ sở.
5. **Thống kê ghép cặp & Kiểm định**. Bootstrap đo độ bất định của chênh lệch trên các cặp seed. Các cận và điều kiện bảo vệ gốc ở tab Kiểm định phục vụ giao thức xác nhận. Đọc đồng thời pooling, sai số, thanh khoản, chi phí và cặp hợp lệ.

| Câu hỏi | Dữ liệu nên đối chiếu |
|---|---|
| RQ1 | Mở witness bầy đàn. So sánh báo giá và lợi ích tối ưu của hai tín hiệu ở cùng lượt. |
| RQ2 | B. Đọc pooling và bầy đàn theo từng yếu tố, đối chiếu số phiên có biến cố. |
| RQ3–RQ4 | A, B, D. Đối chiếu mất tin, sai số, pooling, bầy đàn sai hướng và thanh khoản. |
| RQ5 | C. So sánh sai số và hội tụ theo mốc và trạng thái. |
| RQ6–RQ7 | A, D, E. So sánh loại và lượt kiểm chứng, chi phí, ngân sách và thanh khoản. |
| RQ8 | So sánh ghép cặp, Bootstrap, số cặp tốt/bằng/kém và seed xác nhận mới. |
| RQ9 | F. So sánh Pooling + Adaptive VOI với Pooling + VOI và Adaptive VOI với cùng nguồn lực. |
