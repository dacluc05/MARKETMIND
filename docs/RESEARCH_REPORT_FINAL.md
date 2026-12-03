# MarketMind V3.0 — Báo cáo nghiên cứu tính toán

**Phiên bản 3.0.0-rc1 · MM-V3-MATH-1.1.** Đây là nghiên cứu trong mô hình giả định, không phải kiểm chứng trên thị trường thật. Báo cáo này chỉ dùng các thực nghiệm đã thực hiện; không tuyên bố phát hiện lý thuyết nguyên bản.

## 1. Câu hỏi, nền tảng và đóng góp
Tại sao tác nhân duy lý có thể đổi chiều giao dịch theo dòng lệnh dù dealer báo giá phản ánh thông tin? Avery–Zemsky (1998) và Cipriani–Guarino (2014) đã nghiên cứu bất định về biến cố. Glosten–Milgrom (1985) cung cấp nền tảng báo giá kỳ vọng có điều kiện và zero expected dealer profit. V3 sử dụng một mô hình rút gọn hữu hạn, không tái lập chính xác phương pháp ước lượng dữ liệu thực của các bài báo. Đóng góp dự kiến của phòng thí nghiệm là đo riêng thông tin về biến cố và dấu, xác định ngưỡng pooling, nghiên cứu kiểm chứng đúng loại thông tin theo trạng thái và phân tích đánh đổi với chi phí, thanh khoản. Tính mới học thuật toàn cầu chưa được xác minh bằng tổng quan hệ thống.

## 2. Mô hình và kết quả giải tích
Ba giá trị V=80,100,120; trader I biết E=1, dealer không biết E. Nếu no event thì chỉ L. Quote endogenous bằng E[V|A,H]. Q1: anchor L dương đảm bảo nghiệm duy nhất từng phía (B>40, μ<1); không giải Nash động. Q2: e=1, rho=0, q>.5, một nhóm và support hai dấu, không có trade pooling. Q3: cả hai tín hiệu I mua iff bất đẳng thức ngưỡng ở Mathematical Framework FINAL đúng. Tại lịch sử 6 lệnh mua, định giá của I− =100.7475629407, ask=100.5661180839, utility mua dương 0.1814448568; tại lượt 7 đảo từ sell ban đầu sang buy, không thưởng bắt chước; sau thêm 2 buy lượt 9 I− hold. Joint probability của lịch sử B6, V=80 và I− tiếp theo >0. Đây là tồn tại và phản ví dụ, không là tần suất thực tế. `verification/results/witness.csv` là bằng chứng exact cũ được đối chiếu lại qua solver mới.

Chain rule I(V;A)=I(E;A)+e I(V;A|E=1). Trong witness pooling, dấu conditional E mất thông tin nhưng event MI vẫn dương. Thông tin public mới có thể giảm sai số dự báo và giảm thông tin *còn lại* mà lệnh tiết lộ, không đồng nghĩa thị trường kém. Perfect event reveal loại bỏ trade pooling trong miền Q2/A1; không đảm bảo cho mọi trạng thái latent khác. Chi phí sponsor tách dealer, W= B×fulfilled−C; không đo phúc lợi thực.

## 3. Phương pháp
- Oracle Fraction cũ (16 tài liệu, cây T=8, 64 evaluations đã lưu) được giữ nguyên. Chạy lại 26 tests; 124 strategy nodes exhaustive. Engine mới 29 tests (gồm 240 belief/inventory checks, 124 nodes parity, exact tree mới đối chiếu 3 cấu hình, 3.000 MC phiên T=6 kiểm tra 3 endpoints). Hệ thống mới có exact tree bounded T≤8, budget≤1.
- Nghiên cứu ban đầu (11.460 phiên, 275.040 lượt, seed 630000–630859): 5.760 train, 1.200 validation, 4.500 holdout. Winner fixed_event_1; không đưa adaptive tốt nhất vào holdout. Báo cáo và snapshot nguồn ở `results/initial_study/`. Đây là kết quả đã quan sát, **không** dùng như final confirmation mới.
- Nghiên cứu chính mới: `configs/representative_study.json`; 24 lượt/phiên, 9 policy training, 4 env train (uncertain, known_event, capacity, correlated), 200 seed mỗi env/policy (7.200 phiên); validation 2 env ×4 policy×200 seed (1.600 phiên); holdout 3 env mới ×4 policy×700 seed (8.400 phiên). Tổng 17.200 phiên, 412.800 lượt. Seed train 740000–740199, validation 740200–740399, holdout 740400–741099. Protocol ghi trước train; LOCK viết trước holdout. Tập mới được thiết kế sau nghiên cứu đầu, nên không gọi là replication hoàn toàn mù; holdout mới không dùng để tinh chỉnh. Không nới ngưỡng. 2 workers. B=41, λ=10, q_sensor=.8, c=.01, budget=1. Tham số giả định, không hiệu chỉnh.
- Mục tiêu: tỷ lệ pooling gộp trên I, guardrails trade, fulfillment, capacity, MSE, wrong herd và W/T. Mean delta giữa các env có I, cùng trọng số. Guardrails trên từng env, Pareto hữu hạn worst-case pooling, MSE, cost. Chọn fixed và adaptive tốt nhất riêng từ training. Holdout dùng hai họ kiểm định chia α=.025 mỗi họ, Bonferroni theo endpoint và môi trường, cận Hoeffding bảo thủ. Mẫu số tỷ lệ điều kiện dùng cận rectangle; denominator lower≤0 ⇒ NA/inconclusive. Chi phí random matched activation=.5325 được khóa từ training của pool_event (chi phí kỳ vọng training, không ép khớp chi phí holdout). Validation mô tả không dùng chọn lại.

## 4. Training: sàng lọc
| Chính sách | Δ pooling trung bình (đ.%) | Đạt guardrails theo mean |
|---|---:|---|
| fixed_event_1 | -8.6391 | Có |
| pool_event | -7.1865 | Có |
| pool_voi | -7.1101 | Có |
| fixed_event_6 | -3.4404 | Có |
| fixed_event_12 | -3.4404 | Có |
| random_event | -2.7523 | Có |
| none | 0 | Đối chứng |
| fixed_sign_6 | +27.1407 | Có theo mean, mục tiêu xấu đi |
| adaptive (greedy VOI) | +27.3700 | Không (surplus tại capacity) |

Ứng viên overall fixed_event_1, ứng viên thích ứng pool_event; Pareto có thể chứa policy không khả thi (hiệu quả trên vector mục tiêu không đồng nghĩa pass guard). Không sửa tiêu chí để ưu tiên adaptive. `LOCK.json` khóa ứng viên, best fixed, seed, env, protocol hash. Không chọn lại dù holdout cho pool_event point estimate tốt hơn.

## 5. Holdout: kết quả theo môi trường
Tỷ lệ pooling trên informed, gộp theo counts trong từng môi trường; đơn vị %.
| Môi trường | Baseline | Fixed event 1 | Pool event | Random event matched |
|---|---:|---:|---:|---:|
| H2-cap | 14.820 | 8.720 | 7.904 | 12.457 |
| H2-common | 7.908 | 9.202 | 7.237 | 7.836 |
| H2-rare | 36.811 | 26.181 | 23.327 | 31.791 |

Trung bình đều 3 env (không phải gộp toàn bộ I qua các env):
| Chỉ số | Baseline | Fixed | Pool-adaptive | Random |
|---|---:|---:|---:|---:|
| Pooling % | 19.8462 | 14.7010 | 12.8225 | 17.3615 |
| Trade rate % | 95.6290 | 96.0020 | 96.0317 | 95.7758 |
| Fulfillment % | 96.7293 | 96.9090 | 96.8906 | 96.7892 |
| Hai phía mở % | 92.8333 | 93.4067 | 93.4564 | 93.0556 |
| MSE path | .2438942 | .2356084 | .2406623 | .2425835 |
| Cost/phiên | 0 | .0100000 | .0082952 | .0057571 |
| Surplus/lượt | 33.72982 | 33.79286 | 33.78642 | 33.75073 |
| MI tổng V/A (bit) | .0200387 | .0172673 | .0173043 | .0184885 |
| Private info loss (bit, conditional I) | .0073076 | .0047502 | .0041367 | .0061872 |
| Score/phiên (thấp tốt) | 86.25841 | 82.75697 | 84.12438 | 85.44198 |

Pool-event giảm pooling 7.02368 điểm % so baseline, 1.87850 điểm % so fixed, 4.53897 điểm % so random theo point estimates; chi phí thấp hơn fixed 17.05%, nhưng cao hơn random (~44.1%). Fixed giảm MSE tốt hơn pool_event, fixed có pooling tăng tại H2-common (7.908→9.202%). Vì vậy không thể kết luận adaptive trội mọi mục tiêu hoặc random cost-matched trên holdout. H2-common và H2-rare no cap nên fulfillment=100% là structural; chỉ H2-cap đo constraint hữu ích, trong đó pool_event tăng fulfillment .004837 (~.484 đ.%) theo mean. W tăng chủ yếu ở môi trường capacity do giảm unmet demand, không phải tiền sinh thêm từ dealer. Mean MSE của pool_event xấu hơn fixed khoảng .005054; MI tổng từ lệnh giảm nhưng D_priv giảm, không mâu thuẫn vì public news làm thay đổi thông tin còn lại.

**Xác nhận:** cả overall và adaptive `inconclusive`. Cận dưới tỷ lệ informed tại H2-rare bằng 0 với phương pháp bảo thủ; các guardrail bounds cũng rộng. Không có kết luận vượt ràng buộc bằng thống kê. Ví dụ cận trên deterioration của MSE adaptive vs baseline tại H2-cap ≈.58816, lớn hơn .005 dù point mean −.01020. H2-cap và H2-common có denominator lower dương nhưng bounds rộng. Đừng hiểu “không pass” là bằng chứng chính sách gây hại. Không nới guard hoặc dùng same holdout chọn lại.

## 6. Kết quả trái kỳ vọng và giới hạn
1. Thêm sensor sign có thể làm pooling tăng vì public news đổi posterior và chiến lược; training fixed_sign và greedy VOI đều tăng pooling trên 27 đ.% trong cấu hình này. Greedy tối ưu one-step loss, không tối ưu objective pooling.
2. Pool trigger khớp đúng nguyên nhân nhưng đôi khi kích hoạt quá nhiều; chi phí ở H2-cap gần fixed (.00974/phiên). Thông tin về E có giá trị khác sign, không phải cứ thêm tin là giảm pooling.
3. Exact tree POC (8 lượt) cho pool_event giảm pooling từ .80003% xuống .160006% với chi phí kỳ vọng .00031325; các stress đã lưu có weak info và cap cho phản ví dụ score xấu hơn baseline. Không suy rộng giảm cost 96.87% sang phiên 24/40 lượt.
4. Guardrail dealer profit không dùng làm welfare; no cap giữ fulfillment structural. Không đo risk capital, market depth hay equilibrium dealer động. No-liquidity μ=1 ngoài miền. B>40 bảo đảm L anchor; tham số không calibrated. Informed trade pooling là proxy tổn thất phân biệt tín hiệu, không phải toàn bộ bầy đàn có hại. Cần kiểm tra thêm môi trường và mức budget để đánh giá robustness; không cần thêm AI/RL hoặc sổ lệnh chỉ để tăng độ phức tạp.

## 7. Trạng thái giả thuyết
H1 tồn tại nội sinh: chứng minh có điều kiện (B6 witness). H2 pooling có thể làm mất thông tin dấu: chain-rule và witness; không suy toàn MI mất. H3 bất định event có thể khiến giá không loại bỏ bầy đàn: Q2/Q3 so sánh; có tiền lệ. H4 adaptive tốt hơn fixed: point estimates hỗ trợ pooling trên bộ holdout mới nhưng chưa xác nhận thống kê; không ưu thế toàn mục tiêu. H5 VOI giúp với cost thấp: một số cấu hình exact; phát biểu phổ quát bị phản ví dụ. H6 đạt đồng thời guardrails: training có ứng viên; holdout chưa đủ bằng chứng. H7 thêm thông tin có thể tăng pooling: exact và training counterexample. Không có empirically validated result.

## 8. Tái lập và kiểm toán
Raw data: 3 ZIP từng phase ở `results/representative/`; `study.json`, `protocol.json`, `LOCK.json`. `tests/audit_results.py`: 17.200 rows unique, 180 replays / 12.240 trường, 224 phép đối chiếu pooled/mean, seed/env disjoint, code hash và protocol hash match. `results/initial_study/` là run đã quan sát trước khi mở rộng protocol, có source_snapshot.zip. Không có chứng nhận độc lập bên thứ ba. Xem FINAL_AUDIT_REPORT.md và STATISTICAL_METHODS.md.

## 9. Tài liệu tham khảo
Xem REFERENCES.md và framework/15_REFERENCES.md. Nguồn gốc lý thuyết đã được đối chiếu, không phải tuyên bố V3 tái lập dữ liệu thực. Kết luận chính: dự án đã có công cụ nghiên cứu đủ để khảo sát câu hỏi, chưa có giải pháp được xác nhận thỏa mọi điều kiện. Kết quả không thuận lợi được bảo toàn.
