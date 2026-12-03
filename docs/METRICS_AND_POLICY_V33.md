# Chỉ số nghiên cứu và Pooling + Adaptive VOI

## Trạng thái và định giá

Trạng thái được xác định theo V=80, 100 hoặc 120 sau mô phỏng. Nhóm Có biến cố gồm 80 và 120. Tỷ trọng dùng tổng số phiên của cùng cấu hình và cơ chế làm mẫu số. Báo cáo hiển thị số phiên riêng từng nhóm. Dưới 30 mẫu được đánh dấu là ít mẫu, đây là ngưỡng hướng dẫn đọc, không phải kết luận thống kê.

| Chỉ số | Cách tính |
|---|---|
| Sai số tuyệt đối cuối phiên (Terminal Absolute Error) | `abs(P_T − V)`, với P_T là giá kỳ vọng sau lượt T. |
| Tỷ lệ đạt ngưỡng cuối phiên | Tỷ lệ phiên có `abs(P_T − V) ≤ ε`, với ε=1, 2 hoặc 5. |
| Thời gian tiếp cận lần đầu (First Passage Time) | Lượt đầu tiên trong vùng, kể cả lượt 0 nếu giá ban đầu đã trong vùng. Null nghĩa là chưa chạm. |
| Hội tụ bền vững trong phiên (Sustained Convergence) | Lượt đầu của chuỗi liên tiếp cuối phiên nằm trong vùng. Có thể bằng 0 khi cả giá ban đầu và mọi lượt đều trong vùng. Null khi giá cuối ở ngoài vùng. Đây là quan sát đến T. |
| Độ phủ vùng hội tụ | Tổng số lượt 1–T trong vùng. Chuỗi cuối đo số lượt 1–T liên tiếp ngay trước khi kết thúc phiên. |
| Sai số cực đại | Giá trị lớn nhất của `abs(P_t − V)` trên lượt 1–T. |
| Giá sai chiều | Đếm P_t>100 nếu V=80, hoặc P_t<100 nếu V=120. Giá bằng 100 được coi là trung tính. Với V=100, mẫu số không áp dụng. |
| Pooling tiềm năng | Chiến lược trước kiểm chứng trong đó hai tín hiệu có khối lượng dương của cùng nhóm chất lượng cùng chọn một phía giao dịch. Ghi lượt đầu, số lượt, chuỗi dài nhất và số lần bắt đầu chuỗi sau chuỗi đầu. |
| Pooling thực tế | Một nhà đầu tư có tin được rút đúng loại mà chiến lược sau kiểm chứng thuộc trade pooling. Ghi lượt đầu và lượt cuối. |
| Bầy đàn và bầy đàn sai hướng | Dùng định nghĩa hiện hành, gồm đảo chiều so với chiến lược ban đầu và đi cùng xu hướng giao dịch ròng. Sai hướng dùng giá trị thật để gắn nhãn sau hành động. |
| Lợi nhuận theo nhóm | Tổng lãi/lỗ tài chính của loại có tin và loại thanh khoản. Dealer báo cáo lãi/lỗ gộp khi định giá tồn kho theo V. Chi phí kiểm chứng theo dõi riêng. |

Tỷ lệ pooling gộp lấy tổng lượt pooling chia tổng lượt nhà đầu tư có tin. Mất tin riêng lấy tổng có gia quyền trên cùng mẫu số. Spread lấy tổng chênh lệch chia số lượt có hai báo giá. Đáp ứng thanh khoản dùng tổng nhu cầu được đáp ứng chia tổng nhu cầu. Mẫu số bằng 0 cho N/A. Chỉ số MSE chuẩn hóa vẫn dùng sai số bình phương chia 400. MAE và sai số tuyệt đối dùng đơn vị giá. So sánh ngưỡng và chiều giá thực hiện bằng Fraction. Các số liệu mô tả lưu dạng số thực.

Các mốc gồm 40, 120, 300, 500, 1.000 và mốc cuối nếu khác các mốc đó. Lưu trạng thái posterior theo thứ tự xấu / không biến cố / tốt, sai số tích lũy, số đếm, chi phí và lợi nhuận. Các bảng batch dùng mốc và nhật ký can thiệp cô đọng. Phiên qua giao diện lưu đầy đủ trace. Lượt chạm và hội tụ bền vững là khái niệm riêng, nên thống kê trung bình thời điểm chỉ dùng các phiên đo được với số mẫu đi kèm.

## Quy tắc Pooling + Adaptive VOI

`pool_adaptive_voi` dùng niềm tin công khai và tồn kho trước giao dịch. Bước đầu kiểm tra ngân sách còn lại và khối lượng trade pooling dương. Tỷ trọng pooling phải đạt ngưỡng cấu hình. Khi đã đạt, tính cùng lúc độ giảm tổn thất kỳ vọng nếu mua tín hiệu Event hoặc Sign bằng hàm VOI hiện có, với cùng chi phí. Mua loại có lợi ích ròng lớn nhất nếu dương. Khi hòa dương, chọn Sign, nhất quán với Adaptive VOI hiện có. Tín hiệu đã chọn được rút theo nguồn RNG tương ứng rồi cập nhật Bayes, báo giá và chiến lược. Giá trị thật chỉ đi vào việc sinh tín hiệu sau khi chọn loại và gắn nhãn phân tích.

Trong trace, `event_gain` và `sign_gain` là lợi ích kỳ vọng gộp, `event_net` và `sign_net` đã trừ phí. Null nghĩa là hàm đó chưa được gọi vì điều kiện kích hoạt. Có thêm cờ đủ điều kiện, ngân sách trước/sau, lý do và trạng thái pooling sau cập nhật.

## Ghép cặp và Bootstrap

Cùng seed và cấu hình ngoại sinh trong cùng môi trường tạo một cặp. Các chênh lệch dùng công thức cơ chế trừ đối chứng. Phần trăm cải thiện đổi dấu thích hợp theo chiều tốt/xấu của chỉ số và chia cho trị tuyệt đối của đối chứng. Nếu đối chứng bằng 0 thì cải thiện phần trăm là N/A. Phân loại tốt/bằng/kém dùng các cặp có giá trị đo được ở cả hai phía.

Bootstrap dùng RNG riêng, mặc định 2.000 lần. Mỗi lần lấy lại các cặp seed có hoàn lại. Với tỷ lệ gộp, cộng lại tử và mẫu của mỗi phía. Cặp không có lượt đủ điều kiện vẫn có thể góp hai số 0 vào tỷ lệ gộp. Bản sao với mẫu số tổng bằng 0 bị bỏ và có số đếm riêng. Khoảng percentile 95% dùng phân vị 2,5% và 97,5%, cần có đủ bản sao hợp lệ. Đây là phân tích ước lượng. Giao thức kiểm định kế thừa các cận có điều kiện bảo vệ, bước lựa chọn và holdout riêng.
