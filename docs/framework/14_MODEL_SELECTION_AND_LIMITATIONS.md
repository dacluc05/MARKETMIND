# 14 | Chọn mô hình, kiểm toán legacy và giới hạn

## Đối chiếu bản hiện tại
Nguồn: `legacy/MarketMind_V2.1.1_UI.zip` nguyên bản; file người dùng `legacy/marketmind-a7bdeacae4484a7693521662e950173f.zip`. Đã đọc các module lõi liên quan (`config.py`, `signals.py`, `bayes.py`, `policy.py`, `market.py`, `metrics.py`, `behavior.py`, `design.py`), đặc tả V1 `MM-SPEC-1.0.docx`, `BEHAVIOR_SPEC.md`, `FRAMEWORK_V21.md`, `RESEARCH_V21.md` và báo cáo kết quả xuất. Đây là audit chọn mô hình, không phải tái kiểm toàn bộ API, UI, mọi script nghiên cứu hoặc hàng trăm nghìn phiên lịch sử. Chạy lại 103 tests Python legacy thành công, không sửa archive gốc.

| Thành phần | Đánh giá từ code | Quyết định V3 |
|---|---|---|
| V1 Bayes, giá fixed/flexible | `policy.py` với κ=1 trả hành động theo tín hiệu phù hợp đặc tả; `market.py` likelihood exact theo policy; `signals.py` RNG có stream | Giữ archive và proof chuẩn, không lấy κ=1 làm phát hiện mới; kế thừa keyed RNG |
| V2 latent common | `behavior.py` 4 trạng thái (x,c), L(s|x,c)=rho*1{s=c}+(1-rho)*accuracy, likelihood tích phân social type; không mặc định mỗi buy là signal + | Giữ nguyên lý joint-state Bayes; thêm E và optional composition; rho giữ biên khi q_C=q |
| V2 utility | `h=c.social*c.cue*crowd*social_type`; u=(bid-ev-risk-h,0,ev-ask-risk+h), logit; tham số social tạo trực tiếp động cơ theo đám đông | Không gọi tâm lý giả định là nguồn gốc nội sinh. Core V3 không h, risk heuristic hoặc softmax; V2 làm comparator hành vi riêng |
| V2 quote | `quote_mid=mid-c.skew*inv/c.capacity`, bid/ask ±spread; không giải adverse selection | Thay bằng conditional fair quote Q1; K optional vẫn đơn giản; không áp skew ngoại sinh lên giá fair |
| V2 metrics | eligible crowd đủ mạnh và trái tín hiệu; wrong herd theo truth; direct social là chênh lệch xác suất cùng node | Bổ sung g0 reversal, signal pooling và MI, label đúng phạm vi; không trộn các định nghĩa giữa model |
| V2 kinh tế | gross transfer zero, dealer chịu intervention cost; trade và capacity là proxy | Tách sponsor; B là giá trị nhu cầu, thêm fulfillment và W; không gọi dealer P&L là welfare |
| V2 design | `design.py` train/holdout, same seed, Bonferroni bounded intervals; selection dựa wrong-herd | Giữ tinh thần paired; sửa mục tiêu mới, denominator conditional cần ratio-of-expectations, preregister robust grid |

Raw export người dùng có 7.000 rows (6.000 train,1.000 holdout), `winner=baseline`, `confirmation.status=no_candidate`. Không có candidate được kiểm định độc lập trên holdout ở lần chạy đó. Dữ liệu không hỗ trợ kết luận giải pháp cũ đã thành công. `legacy/audit_summary.json` ghi counts/hash và tái tính các trung bình training selected. So sánh giữa V2/V3 chỉ dùng để giải thích mô hình, không coi chênh lệch mức herd do một yếu tố vì luật game và mẫu số khác. V1/V2 đã lưu nguyên archive cho khả năng tái lập.

## Cân nhắc các lựa chọn
| Phương án | Ưu thế | Điểm yếu | Quyết định |
|---|---|---|---|
| V2 logit + cue | dễ minh họa thiên lệch hành vi | nguồn bắt chước trực tiếp, cue không phải can thiệp có thể đo được | archive, không core |
| Event uncertainty, 3 trạng thái | tối giản, proof ngưỡng, rational herding, tương thích GM | không có mọi động cơ thị trường, prior hiếm làm rate thấp | chọn core |
| Thêm nguồn chung | kiểm tra mất độc lập thông tin | dễ confound marginal q nếu q_C khác q | optional, có kernel/oracle |
| Composition uncertainty | kiểm tra dealer không biết chất lượng trung bình | thêm states và type, không nhất thiết tạo bubble | optional 2 regime; không khẳng định long-run mispricing |
| Reputation game | có thể tạo bầy đàn nghề nghiệp | phải xây employer inference và hợp đồng, thêm người chơi | không chọn (Scharfstein–Stein là hướng khác) |
| Dynamic inventory/market maker monopoly | thực hơn về capital/risk | cần dynamic equilibrium, không còn quote proof Q1 | chỉ cap cứng; ngoài scope |
| Adaptive VOI toàn chân trời POMDP | có thể tối ưu budget theo state | tree nổ, khó giải thích, cần mới proof/solver | Bellman như định hướng, dùng greedy và pool-trigger đã verify |
| ML/RL/order book | mở rộng không gian chính sách | khó nhận dạng nguyên nhân, vượt scope | không phát triển |

## Giới hạn và blockers còn lại
1. Event uncertainty và conditional pricing có tiền lệ (Avery–Zemsky, Cipriani–Guarino 2014); không phải lý thuyết nguyên bản của V3. Giá trị mới dự kiến là phân tích sensor event vs sign và policy theo pooling, chưa đánh giá tính mới qua systematic review toàn bộ văn liệu.
2. Một tài sản, giá trị 3 trạng thái, một lượt/tác nhân, unit contract, common knowledge statistical model. Dealer competitive pricing, không có intertemporal dealer optimality, funding, risk preferences, fee hay default. B>40 bảo đảm positive liquidity anchor; giả định đơn giản hóa có thể gây trade rate cao. K hữu hạn không tối ưu động. Không đo market depth hoặc welfare xã hội thật. `no-liquidity μ=1` là degeneracy ngoài miền oracle; proof no trade là benchmark, không giả vờ solver đã hỗ trợ.
3. Quan sát cả HOLD, không có delayed publication/strategic concealment; nếu HOLD không quan sát thì likelihood thay. Correlated news không được hỗ trợ. R/C và priors không ước lượng, không identifiability claim. Perfect event sensor là giả định benchmark, không một biện pháp chắc chắn tìm được trong đời thật.
4. `pool_event` dựa strategy mô hình đã biết, không phải công cụ phát hiện trực tiếp từ lệnh thật. Wrong herd proxy relative initial có thể confound tin công khai; ưu tiên pooling và information loss. B=41, λ=10, c=.01 là giả định illustrative, score và W khác nhau. Không tối ưu bằng cách lén thay weights hoặc margin. Không đảm bảo policy tối ưu/robust.
5. Cây 8 lượt exact có kết quả thú vị và negative cases, nhưng không thay confirm MC trên T=40/100. 26 reference tests và 124 solver parity nodes không bao phủ mọi môi trường. Chưa benchmark production, chưa có độc lập bên thứ ba. Không chạy lại toàn bộ legacy dataset, chưa kiểm UI. Không có empirical validation, không dự báo giá hoặc khuyến nghị đầu tư.

## Cổng sang Engine
Có thể chuyển sang giai đoạn xây *Engine theo đặc tả đã khóa phạm vi* (3-state core, optional capacity/latent states, hai policy can thiệp) vì timeline, kernels, quote, metrics, ledger, policy đã định nghĩa, oracle và proof kiểm được. Không nên tuyên bố framework đã sẵn sàng công bố khoa học độc lập hoặc layer 5 đã thực thi đầy đủ. Trước production cần audit toán học độc lập, numeric parity dài hơn, MC-vs-exact tests, parameter sweeps/power/final holdout, và riêng phần chất lượng giao diện. Không phát triển thêm lý thuyết chỉ vì model nhỏ; nếu phản biện phát hiện mâu thuẫn, sửa spec và oracle trước khi xây engine. Không buộc user phải tiếp tục layer 6.
