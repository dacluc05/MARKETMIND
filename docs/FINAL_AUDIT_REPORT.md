# Báo cáo nghiệm thu và tự phản biện — release candidate

## 1. Sự cố tìm được và xử lý
| ID | Severity | Vấn đề | Khắc phục / bằng chứng |
|---|---|---|---|
| V3-01 | P1 | Summary không có key interventions khi chưa mua, gây KeyError khi export batch đầu | Khởi tạo counter 0; test no event / no budget / batch export; chạy lại đầy đủ. 5.760 phiên đầu lỗi report không được dùng như nghiên cứu chính. |
| V3-02 | P2 | SQLite `with connection` chỉ commit không close; ResourceWarning | Context closing, commit sau chunk; test pause/resume và parallel lại đạt. |
| V3-03 | P1 (nghiên cứu) | Protocol ban đầu chọn overall fixed nên không có adaptive holdout để trả lời câu hỏi | Lưu first study và nguồn riêng; protocol mới giữ best adaptive và fixed, fresh env/seeds, chia alpha, không thay guardrail. 17.200 phiên mới. |
| V3-04 | P2 | Một số giá trị NA có nguy cơ hiển thị 0 ở ranking và chart dùng scale tương lai | Hiển thị NA rõ, MI scale theo dữ liệu đã hiện, observer mask truth/hidden type và future path. Browser regressions. |
| V3-05 | P2 | Toast che nút chạy, default seed khó thấy bầy đàn | Toast bottom; seed 10119 là ví dụ được chọn, không dùng làm evidence. Focus và responsive tested. |
| V3-06 | P2 | Browser native navigation bị sandbox chặn, test input nâng cao chưa mở details | Dùng HTTP bridge; mở details trước thao tác. Không tuyên bố kiểm thử browser network/CSP đầy đủ. |
| V3-07 | P2 | API observer mask không phải access-control; engine trả audit trace có truth | Giải thích UI local observer, không feedback truth vào policy; không dùng multiuser/real trader. |

Không phát hiện lỗi P0/P1 tính toán còn mở trong phạm vi checks; điều đó không chứng minh không còn lỗi. Source hash của study matches release code (6 core MC modules). Model game đúng theo miền giả định. Cơ chế no intervention/ fixed/ random/ pool_event/ VOI/ pool+VOI hoạt động; không chứng minh adaptive tốt hơn. No empirical validation.

## 2. Nghiệm thu từng layer
| Layer | Trạng thái | Bằng chứng / giới hạn |
|---|---|---|
| 1 Theory | Đạt phạm vi core | Q1–Q3, information decomposition, exact witness, reference tests. Không khẳng định theory mới. |
| 2 Rational/behavior | Đạt core duy lý; phần hành vi V2 lưu riêng | Không ghép logit vào quote equilibrium; legacy archive. Không có mixed behavioral V3 engine. |
| 3 Microstructure | Đạt theo mô hình | Zero-profit, ledger, cap, demand fulfillment. Không risk capital/funding/order book. |
| 4 Adaptive policy | Đạt triển khai | Event/sign, timing, gain, cost, hard budget; chưa xác nhận hiệu quả chung. |
| 5 Experiments | Đạt batch/CLI locked study và UI phân tích; xác nhận khoa học chưa đạt | 17.200 phiên mới, 11.460 trước đó, guardrails inconclusive; không full global sensitivity search, power calculator/equivalence/stratified estimator chưa triển khai; GUI batch manual, workflow khóa dùng CLI. |
| 6 Empirical | Ngoài phạm vi | Không có dữ liệu market/human. |

## 3. Điểm rà soát tương đối (không chứng nhận)
| Tiêu chí | Trọng số | Điểm | Căn cứ |
|---|---:|---:|---|
| Cơ sở khoa học | 10 | 86 | Nguồn gốc chuẩn, chưa systematic review |
| Toán học | 15 | 92 | Exact proof/check, limited domain |
| Game theory | 10 | 82 | Bayesian best response, không dynamic equilibrium |
| Kinh tế | 10 | 78 | Liquidity needs & ledger, assumptions strong |
| Cơ chế | 10 | 83 | Targeted event & VOI; no verified universal advantage |
| Thực nghiệm | 10 | 84 | Multi-env seeds and lock, chưa khảo sát dày toàn miền |
| Thống kê | 10 | 77 | Valid conservative bounds, insufficient power |
| Mã nguồn/tests | 10 | 87 | 158 tests combined, archive replay, stress limited |
| UI/giải thích | 5 | 86 | Browser bridge tests, no direct native/screen reader |
| Tái lập | 5 | 94 | hash, seeds, raw archive, replay sample |
| Giá trị nghiên cứu | 5 | 75 | Trade-offs + negative findings, novelty unverified |

Điểm tổng hợp = 84.25/100 theo đánh giá định tính trên phạm vi kiểm tra, không phải proof phần trăm hoàn thiện. Chưa nghiệm thu 100% theo 40 mục Master Prompt. Có thể dùng ngay để nghiên cứu core trong môi trường hỗ trợ. Nên dừng mở rộng lý thuyết, tập trung nghiên cứu power và robustness, audit độc lập trước công bố. Các backlog cụ thể: UI locked study config automation, exact all stress, sample size tools, performance max load, native Windows/browser test, accessibility, export UI thêm các biểu đồ phân bố/CI theo metric, security review. Không phải mọi backlog đều cần để đạt mục tiêu core. Xem KNOWN_LIMITATIONS.md. Không đánh đồng chứng minh phần mềm, kiểm chứng toán học, bằng chứng computational, empirical validation.
