# Đối chiếu tương thích khoa học

## Bản gốc dùng để đối chiếu

Bản nguồn được đối chiếu là ZIP MarketMind V3.0 FINAL có sẵn trên máy với cùng kích thước 22.075.867 byte như tệp đính kèm. Kênh tải tệp đính kèm không cung cấp byte để đối chiếu SHA-256 của hai bản ZIP. SHA-256 của bản thực tế dùng:

```
9c9e99c9568684b2d7834a27493e325c86047b111a82fdfd522d287e37bc22f7
```

Mã Engine của bản này bằng mã trong giao thức nghiên cứu đã khóa kèm dự án:

```
65909e7127a0f2511e2ba3b150120327d8233037bb674c82beb33547c5e9d725
```

## Kết quả đối chiếu

| Kiểm tra | Kết quả |
|---|---|
| Bảy mô-đun khoa học và các tệp kết quả phát hành | 21 tệp khớp từng byte |
| 7 preset × 8 chính sách × 3 seed | 168 phiên có trace gốc trùng khớp toàn bộ |
| Lưới 2 × 2, hai môi trường, ba cơ chế, bốn seed | 96 dòng chạy, kế hoạch và phân tích cùng kết quả |
| Cây xác suất nghiệm chính xác với cùng cấu hình | Kết quả trùng khớp |
| Lớp hiển thị trên cả tám cơ chế và mười kịch bản | 970 lượt có dữ liệu gốc trùng Engine; phiên ghép cặp giữ trạng thái thật, loại tác nhân, tín hiệu và nhu cầu ngoại sinh |

Đối chiếu trace gồm hành động, utility, phân phối prior/posterior, báo giá, giá khớp, dòng tiền, tồn kho, lãi/lỗ, cờ bầy đàn, chi phí và các chỉ số nghiên cứu. Hai gốc được chạy bằng hai tiến trình Python riêng với cùng cấu hình và seed. Công cụ đối chiếu nằm tại `tests/check_visual_compatibility.py`.

## Phạm vi sửa đổi

Giữ nguyên `__init__.py`, `config.py`, `model.py`, `engine.py`, `experiment.py`, `design.py` và `exact.py`. Máy chủ giữ hợp đồng API cũ và thêm các API đọc riêng cho V3.1. Adapter phát lại posterior bằng số hữu tỷ theo hành động và tin công bố có thật, lấy chẩn đoán VOI từ hàm sẵn có của mô hình và dùng giao dịch SQLite đọc snapshot cho ma trận tiến độ.

Viewer khóa khả năng so sánh theo định danh mô hình, mã Engine và pha. Pareto của nghiên cứu mẫu thuộc training. Tỷ lệ tổng hợp và xác nhận độc lập trong ví dụ được giữ theo từng pha gốc. Cả hai kết luận xác nhận trong mẫu phát hành có trạng thái `inconclusive`.

## Ví dụ có kết quả trái chiều

| Seed | Cơ chế | Δ MSE, can thiệp trừ đối chứng |
|---|---|---:|
| 10001 | Pooling + VOI | −0,0059816611 |
| 10003 | Pooling + VOI | +0,0032879596 |

Hai seed được chọn để minh họa hai hướng có thể xảy ra trong cùng một cấu hình. Giá trị kỳ vọng để kích hoạt can thiệp và sai số thực hiện của một phiên là hai đại lượng khác nhau.

