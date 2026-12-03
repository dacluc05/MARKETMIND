# MarketMind V3.0 | Mathematical Research Framework

**Trạng thái: đặc tả toán học + oracle hữu hạn đã kiểm chứng; chưa phải Simulation Engine hay bản giao diện V3.** Phiên bản tài liệu MM-V3-MATH-1.0.

Mục tiêu: nghiên cứu bầy đàn nội sinh, tổn thất thông tin và can thiệp thích ứng trong thị trường một tài sản. Chọn mô hình trò chơi tuần tự với bất định về biến cố, báo giá cạnh tranh trung lập rủi ro, giao dịch vì nhu cầu thanh khoản và Bayes chính xác. Không cần thưởng bắt chước. Không khẳng định kết quả là mới về lý thuyết hoặc có hiệu quả ở thị trường thật.

## Đọc theo thứ tự
1. `16_EXECUTIVE_SUMMARY.md` — tóm tắt dễ hiểu và kết quả nổi bật.
2. `01_MATHEMATICAL_FRAMEWORK_V3.md` — mô hình thống nhất.
3. `02_...` tới `08_...` — định nghĩa, chứng minh và chính sách.
4. `09_...`, `10_...`, `11_...` — giả thuyết, giao thức, kiểm chứng.
5. `12_ENGINE_IMPLEMENTATION_SPEC.md`, `13_SYMBOLS_AND_PARAMETERS.md` — hợp đồng triển khai.
6. `14_...`, `15_...` — lựa chọn, kiểm toán bản cũ, giới hạn và nguồn.

Các công thức Markdown dùng LaTeX. File `verification/reference.py` là oracle Python chuẩn, không có dependency ngoài thư viện chuẩn. `exact_study.py` liệt kê cây lịch sử ngắn; không mô phỏng ngẫu nhiên hay chạy Engine V3 sản phẩm. Kết quả nằm ở `verification/results/`. `stress_study.py` chạy các môi trường bổ sung. `legacy/` chứa nguyên bản V2.1.1 (gồm V1 và V2) và file thực nghiệm người dùng; không sửa đổi byte nào.

## Tái lập trên Windows / macOS / Linux
Giải nén ZIP, mở terminal tại thư mục gốc, chạy:

```bash
cd verification
python -m unittest -v test_reference.py
python exact_study.py
python stress_study.py
```

Python 3.10 trở lên. Các file CSV là kỳ vọng theo mô hình trên tất cả nhánh có xác suất dương trong chân trời đã nêu, không phải mẫu người thật. Tỷ lệ biểu diễn 0..1; nhân 100 để đọc %. Không có seed cho oracle cây. Phần Monte Carlo train/validation/holdout trong đặc tả là giao thức giai đoạn kế tiếp, chưa thực thi ở V3.
