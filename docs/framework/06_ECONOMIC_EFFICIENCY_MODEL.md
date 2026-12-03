# 06 | Kế toán, nhu cầu thanh khoản và hiệu quả kinh tế

## Dòng tiền
Mỗi trader chỉ thực hiện một hợp đồng đơn vị payoff aV cuối phiên, thanh toán aP(a) ở lượt. Dealer short nếu I âm, long nếu I dương. Khởi D=I=0. Dealer thu tiền aP, thay tồn kho -a. Investor gross a(V-P) và dealer gross D+IV. Chứng minh: tổng gross investor + dealer = Σ a(V-P)+ΣaP-ΣaV=0. Không đếm hai lần thanh toán cuối. Không có vốn ban đầu, short-sale restriction riêng, margin, bankruptcy, tài sản ngoại sinh bổ sung. Giá và tất cả đại lượng bằng điểm giả lập. Có thể tính P&L mỗi lượt ex post; trước kết thúc không lộ V cho agent/policy.

Với side mở, quote conditional mean nên $E[a(P(a)-V)|H]=0$, kể cả nếu một side đóng. Kỳ vọng tổng dealer gross =0 qua tower property, không bảo đảm realized dealer P&L không âm. `dealer_expected_gross` trong oracle là identity Q1 đã chứng minh và được test, không phải mean mô phỏng. Nghiệm giá có lãi kỳ vọng gộp 0 theo giả định dealer trung lập rủi ro, không có processing/funding cost. Nếu tính các cost dương hoặc risk capital, cần model mới. Sponsor mua tin từ nguồn ngoài với chi phí thực c, không trừ vào dealer ngầm. Nếu muốn dealer trả c, phải công bố transfer và incentive mới. Investor P&L+dealer P&L−sponsor cost=−C; B là utility noncash của L, không đưa vào ledger tiền.

## Nhu cầu và thanh khoản
L± có nhu cầu ngoại sinh đúng hướng, giá trị B>40. Việc loại L ra khỏi mô hình sẽ gây no-trade equilibrium degenerate, xem 04. Không khẳng định giá trị B là số liệu thị trường. K hữu hạn là constraint ngoại sinh; vì không giải tối ưu quản lý rủi ro tồn kho, đây là sức chứa giả định, không phải quy tắc dealer thực. Không có rejected orders vì feasible menu công khai trước quyết định; `unmet demand` là nhu cầu tiềm ẩn L không được phục vụ do side đóng. Không dựng số liệu market depth/price impact.

| Chỉ số | Tính và diễn giải |
|---|---|
| Trade rate | Σ1{a!=0}/T; không phải thước đo thanh khoản duy nhất |
| Fulfillment | Σ1{L, a=d}/Σ1{L}, NA nếu không có L trong sample; ưu tiên đo đáp ứng nhu cầu |
| Two-sided availability | Σ1{|I_pre|<K}/T; K=None → 1 |
| Spread | ask-bid khi cả hai side mở, trung bình trên lượt đủ điều kiện; NA nếu không có |
| Inventory utilization | mean |I_pre|/K, peak max |I|/K khi K hữu hạn; NA nếu không cap |
| Real cost | C = Σ c_z; report total và /T |
| P&L dealer | gross, distribution, tail nếu có Monte Carlo; net = gross trong core; sponsor cost riêng |
| Economic surplus | W = B×số L được phục vụ − C; utility điểm, không phải tổng GDP/phúc lợi thật |

Một thị trường không có trade không được đánh giá tốt chỉ vì availability cao. Một lệnh I có utility kỳ vọng dương không tạo surplus trực tiếp trong model risk-neutral vì lợi nhuận chuyển giao; lợi ích thông tin với người tới sau là ngoại tác nghiên cứu, được đo bằng prediction score/MI riêng. W là tổng realized utility trong nền kinh tế giả lập với B và chi phí thật; khi no cap, W thay đổi giữa policy chỉ do C (ngoại trừ biến thiên số L qua seed), nên không hứa W cải thiện khi mua tin. Đây là giới hạn đúng của mô hình, không phải lý do thêm tùy tiện “lợi ích xã hội”. Nếu có bên sử dụng giá cho quyết định thực, có thể mở rộng welfare bằng hàm mất mát quyết định được xác định, nhưng V3 chưa có.

## Hàm mục tiêu có đơn vị
Sponsor có nhiệm vụ giả định báo cáo dự báo V với mất mát monetary λ[(V-forecast)/20]^2. Dự báo tối ưu m dưới squared loss, expected risk λR(w). λ là điểm tiền cho một đơn vị normalized squared error, không phải giá trị thị trường hiệu chỉnh. Thêm chi phí cơ hội B×unmet L để cân nhắc hoạt động và cost kiểm chứng. Score (tổng trên T) = λ Σ R_post + B×unmet + C theo kỳ vọng. Tách score khỏi W. Báo score theo λ=10, B=41 mặc định và sensitivity λ/B/c; không nói rằng tối thiểu score đồng nghĩa tối đa welfare. B>40 nên thay B không đổi core strategy nhưng đổi score; λ,c đổi policy. Tất cả giả định mới đều rõ, không gán trọng số bí mật.
