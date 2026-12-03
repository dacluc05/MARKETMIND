# 09 | Giả thuyết và điều kiện bác bỏ

Không ép tất cả giả thuyết đúng. Giả thuyết lý thuyết P1–P4 đã có proof điều kiện; H5–H8 là câu hỏi thực nghiệm. Một phản ví dụ đủ bác bỏ phát biểu phổ quát, nhưng không bác bỏ phát biểu tồn tại. Ghi rõ câu hỏi lý thuyết nào có tiền lệ trong tài liệu.

| ID | Nội dung và cơ sở | Thiết kế cô lập, outcome | Tiêu chí và trạng thái |
|---|---|---|---|
| P1 | Giá conditional zero-profit + thông tin một chiều độc lập ngăn pooling duy lý (GM, AZ) | e=1, q>.5, μ∈(0,1), cap vô hạn, posterior nội bộ, g(I±) | Q2 đã chứng minh; bất kỳ lịch sử hỗ trợ trái kết luận trong đúng giả thiết là lỗi |
| P2 | Bất định biến cố có thể sinh rational reversal và pooling với q đồng nhất | e=.1, μ=.2, q=.6; giữ cấu trúc giá, B, type conditional E | Q3 và witness B6 xác nhận tồn tại; không khẳng định mọi e<1 đều pooling; tỷ lệ phụ thuộc T |
| P3 | Khi tất cả informed cùng trade một chiều, lệnh có thể còn tiết lộ E nhưng không tiết lộ Y | core một q, hai phía mở, pooling, 0<e<1 | chain rule + likelihood bằng nhau điều kiện E=1; proof và witness. Nhiều quality nhóm không áp dụng chung |
| P4 | Công khai E hoàn hảo loại bỏ trade pooling trong core | cùng belief, q_z=1 event trước quote; q_z=.5 đối chứng | A1 proof, witness exact; không suy rộng khi sensor không hoàn hảo hoặc nguồn chung |
| H5 | Can thiệp event có mục tiêu khi pooling có thể giảm pooling với chi phí thấp hơn fixed event | `pool_event` vs best fixed event và random event matched, cùng q,c,B,T, nguồn ngẫu nhiên; mục tiêu pool_given_informed, D_priv, cost; guard trade/fulfillment | POC 8 lượt cho thấy hiệu quả ở một số cấu hình. Xác nhận nếu giảm meaningful và guardrails đạt trên seed và môi trường mới; không đạt nếu kém best fixed hoặc vi phạm guard. Chưa confirm |
| H6 | Can thiệp greedy dựa loss có thể cải thiện risk score, nhưng không mặc nhiên cải thiện pooling | `adaptive` so none và best fixed theo cùng score, giữ λ,B,c; đánh giá R_path, score, pooling | POC adaptive=best fixed sign tại default; pooling tăng, capacity score xấu hơn baseline. Bác bỏ mệnh đề phổ quát "adaptive luôn tốt hơn". Chưa có evidence vượt best fixed |
| H7 | Nội dung thông tin quan trọng ngang thời điểm: sensor E và sensor Y có tradeoff khác | fixed event vs sign cùng tick/q/c; phân tầng e,μ,q,ρ; outcome MI_E, MI_Y|E, pooling, forecast error | POC có sign giảm MSE nhưng tăng pooling. Không khẳng định public news mọi loại có hại. Hướng nghiên cứu riêng tiềm năng, cần literature review sâu hơn |
| H8 | Tương quan nguồn, composition uncertainty và capacity làm đổi điều kiện pooling/giá | factorial thay từng yếu tố, giữ biên accuracy khi đổi ρ; tách e,μ,q; capacity-only | POC có môi trường full_common với pooling=0, không hỗ trợ phát biểu "tương quan luôn gây herding". Chưa chứng minh dấu tổng quát |

## Estimands và tiêu chí
P1–P4 không cần CI nếu proof đúng giả thiết. H5–H8 là hiệu ứng chính sách trong mô hình, không phải causal empirical effect ngoài đời. Thước đo chính là chênh lệch pooling và risk path; wrong-direction là chỉ số ex post không đồng nhất irrationality. Tách riêng event-known không có pooling (đối chứng negative) khỏi tính relative reduction; nếu denominator=0 là NA. Chỉ tuyên bố cơ chế giảm tác hại khi ít nhất một objective thông tin/hành vi có cải thiện và không đánh đổi vượt guardrail khóa trước. Tập các tiêu chí guard tại 08. Định nghĩa minimal meaningful effect trước chạy confirm, ví dụ giảm tuyệt đối 0.002 trên informed ở môi trường có baseline pooling đủ lớn; default rare-event có thể có baseline thấp, không nới MDE sau kết quả.

## Giá trị khoa học
P1–P3 tái lập/đặc tả lại nguyên lý có tiền lệ, không nhận tính mới. Q1/Q3 là kết quả giải tích cụ thể trong thiết kế MarketMind, không tuyên bố chưa từng có. H5/H7 là ứng viên đóng góp phương pháp: hướng loại thông tin và điều kiện kích hoạt dựa vào sự mất thông tin có thể phân biệt được. Cần kiểm định rộng, review prior work và phản biện độc lập trước bài báo. Negative result cũng được giữ.
