# 11 | Kiểm chứng toán học và phản biện

## 11.1. Ma trận xác nhận
| Mệnh đề | Mức bằng chứng | Kiểm tra |
|---|---|---|
| Prior, kernel, posterior hợp lệ | Giải tích + exact | tổng hàng =1, support; F01–F06 |
| Quote tồn tại, duy nhất với anchor L>0, không crossed | Chứng minh Q1 + oracle | 04, exhaustive strategy oracle 124 nodes |
| Risk-neutral best response và liquidity utility | Giải tích có điều kiện | 02; B>40, m_L nằm giữa b/u |
| Zero-profit conditional và ledger | Giải tích + exact | 06, test quote conditional expectation và conservation |
| Benchmark e=1 không trade pooling | Chứng minh Q2 | 04, q=.5/1, known value, e=0/1 |
| Ngưỡng e* và witness rational reversal | Chứng minh Q3 + exact | 04; 9-turn witness và threshold regression |
| tách MI và data processing | Giải tích + kiểm số log | 05; MI không âm, chain rule, signal loss |
| EVSI_pre ≥0 | Giải tích + exact | total variance; q_z=.5 → gain 0 |
| Công bố event hoàn hảo loại bỏ pooling core | Chứng minh A1 + exact | 07, witness_news.csv |
| Can thiệp thích ứng luôn ưu thế | Bị bác bỏ (phát biểu phổ quát) | score/capacity và weak_info, adaptive=best fixed trong default |
| Policy pool-event có tiềm năng giảm pooling với cost thấp | Exact POC trong miền hạn chế | exact_study.csv, matched_budget.csv, stress.csv; chưa confirm rộng |
| Hiệu quả ngoài thị trường thật | Chưa xác nhận | ngoài phạm vi |

## 11.2. Kết quả chạy trực tiếp
`verification/results/test_report.txt`: 26/26 unit tests đạt, gồm đối chiếu 124 public nodes bằng brute enumeration 3^(số loại informed) với nghiệm prefix, không dùng cùng thuật toán solver. Oracle brute tính quote conditional bằng candidate mapping rồi kiểm tất cả best response, Q1 prefix không enumerate. Cả hai chia sẻ kernel và posterior type; độc lập phần solver, không phải implementation độc lập toàn bộ. Test chính xác cho threshold, quote, ledger, martingale, capacity, perfect/random signals, zero informed/no event, high spread, info chain rule, perfect event, zero budget/high cost, invalid config. Hệ thống V1/V2 lưu riêng: chạy lại `python -m unittest discover -s tests -q` ở archive gốc đã giải nén, 103 tests OK (`legacy/legacy_test_report.txt`), không chạy lại browser hoặc toàn bộ dữ liệu lịch sử. Archive nguyên bản giữ hash. Kết quả chạy do chính người xây tài liệu kiểm tra; không gọi independent external audit.

**Các file kết quả:** witness.csv (9 histories); witness_news.csv (12 branches signal kind×q×outcome); exact_study.csv (30 env-policy rows), fixed_grid.csv (16 fixed schedules), matched_budget.csv (3 summary rows), stress.csv (18 rows), summary.json, study_log.txt. Tổng 64 evaluations cây, vài cấu hình lặp, không có independent Monte Carlo seed. `nodes` là số lần thăm node trước lựa chọn tin/quote, không phải phiên. Thời gian chạy lưu log/summary. Khi đọc CSV, rate 0.0080003 nghĩa 0.80003%, không phải 0.0080003%. 

## 11.3. Kết quả trung tâm
Core e0=.1, μ=.2, q=.6, prior (V100,V80,V120)=(.9,.05,.05). Sau B6: m_I-=100.7475629407, ask=100.5661180839, lợi ích mua +.1814448568; m_I+>ask. Hành động của I- chuyển sell→buy. P(B6)=.0156625600064; joint P(B6,V=80,I-)=.000073383542784. Sau lượt 8 với B, lượt 9 I- HOLD, chứng minh pooling không vĩnh viễn. Khi pooling, I(direction;action|E)=0; toàn MI positive .0026664877 bits (event info). Điều kiện Q3 được kiểm lại bằng oracle ở từng history B1..B8. Đây là tồn tại bằng exact arithmetic, không phải sự phổ biến thực tế.

## 11.4. PoC 8 lượt (event_uncertain)
| Policy | Pooling trên informed | Wrong herd trên lượt | Path MSE | Cost kỳ vọng | Score (điểm/phiên) |
|---|---:|---:|---:|---:|---:|
| Baseline | .800030% | .003669% | .09992803 | 0 | 7.99424212 |
| Fixed sign lượt 1 / adaptive greedy | 100% | .120609% | .09585349 | .01 | 7.67827945 |
| Fixed event lượt 5 | .160006% | .000734% | .09984955 | .01 | 7.99796401 |
| Pool-event | .160006% | .000734% | .09992095 | .00031325 | 7.99398906 |
| Random event matched (mixture) | .781234% | .003583% | .09992562 | .00031325 | 7.99436245 |

Tất cả fulfillment=100% do no cap. Trade rate baseline 100%, pool-event ~99.998473%. Expected activation pool-event .03132512 lần/phiên, giảm chi phí ~96.87% so fixed mỗi phiên. Pooling giảm 80% tương đối nhưng tuyệt đối chỉ .640024 điểm % trên informed; wrong herd trên toàn lượt rất hiếm. Không gọi hiệu quả kinh tế thực vì W giảm đúng cost khi không cap. Pool-event score cải thiện nhẹ so baseline, không thắng fixed sign về score; fixed sign có pooling 100% trong 8 lượt (thước đo conditional informed), cho thấy objectives khác nhau. Matched random so expected cost bằng nhau trong cùng môi trường, xác suất mua lấy từ kết quả exact pool-event; đây là exploratory budget comparison, chưa phải validation. Tỷ lệ mix trong `matched_budget.csv` tính từ float expectations, denominator informed/demand cố định theo môi trường.

**Mở rộng kiểm tra:** rare event e=.05, μ=.6, q=.7: P_pool .435999→.312638, score 3.92014→3.81858 với pool-event, fixed event P_pool=.335584. Weak info e=.2, μ=.6, q=.51: P_pool .217330→.115271, nhưng score 15.99693→16.00377 (xấu hơn); không điều chỉnh λ/c để đổi kết luận. Full common: pooling baseline=0, pool-event không can thiệp, không giải quyết mọi lỗi dự báo. Inventory cap=3 default: adaptive greedy score 32.19020 > baseline 32.18383, mặc dù MSE giảm, fulfillment giảm; pool-event score cũng tăng nhẹ 32.18389. Capacity=1 stress: fulfillment baseline .691694, pool-event .691764, wrong herd proxy=0 cả hai nhưng pooling vẫn dương; proxy và khả năng tiếp nhận thông tin khác nhau. Các kết quả này bác bỏ phát biểu phổ quát "mọi cải thiện thông tin đều giảm herd và bảo vệ kinh tế".

## 11.5. Kiểm tra đơn vị, edge cases, rủi ro
- Giá trị và utility điểm, info bits, R dimensionless, λ points per R. Không so bit với tiền. P&L chuyển giao; W không cộng loss giả định. B>40 để proof đúng, domain hẹp nhưng minh bạch.
- μ=1/e=1 no-liquidity không trong solver; proof no-trade ở 04, không chạy denominator zero. q=.5 với E known: I hold; q=.5 với E unknown: có thể giao dịch dựa E, không tự coi signal pooling là lỗi. Perfect E không giúp khi không có event uncertainty, cost dương là lãng phí. q=.5 sensor không đổi posterior; paid fixed tốn cost. q_z=1 sign conditional event không tiết lộ E.
- ρ=1 type likelihood vẫn đúng nhưng private info có thể trùng, không áp dụng Q2 rộng. Quality latent R có kernel, brute oracle 124 nodes bao gồm trường hợp hai loại q. Chưa chứng minh kết quả dài hạn, identifiability hoặc global welfare.
- Cap=1/2/3 checked; no trade side unavailable quote NA; liquidity fulfillment không đồng nhất trade. No-trade toàn phiên ngoài domain anchor; không giả test pass toàn domain. No information leakage: quote, policy function nhận public w/I/budget/t; `evaluate` dùng joint truth chỉ để đánh giá expected event; không dùng truth trong trigger.
- Reference dùng Fraction chậm với T dài, node cache 50000; T limit 12 cho POC, không benchmark tải lớn. Production numeric parity, RNG, persistence, parallelization, UI là việc kế tiếp.
- Pre-specified confirm criteria chưa thực thi, không có holdout độc lập V3. Nhánh nghiên cứu stress được lựa chọn sau proof để tìm phản ví dụ, ghi exploratory. Không có xác nhận theo người thật, không khẳng định tính mới. Cần audit độc lập trước báo cáo khoa học.
