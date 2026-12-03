# 01 | Mô hình toán học thống nhất MM-V3-MATH-1.0

## Câu hỏi và lựa chọn
V1 làm chuẩn thác thông tin: giá ngoại sinh cố định hoặc bằng kỳ vọng công khai. V2 là chuẩn hành vi logit với phần thưởng xã hội, tín hiệu tương quan và báo giá theo tham số. V3 nghiên cứu một cơ chế khác: **bất định về sự tồn tại của biến cố thông tin**, khiến người biết biến cố có lợi thế riêng so với dealer. V3 không phải V2 thay hệ số. Lõi duy lý không có hạng tử bắt chước, không softmax. Cấu trúc kế thừa ý tưởng Avery–Zemsky (1998), báo giá Glosten–Milgrom (1985); xem 15. Đóng góp dự kiến là nghiên cứu chính sách kiểm chứng biến cố thích ứng với ngân sách và tổn thất thông tin, không tuyên bố một định lý mới trong văn liệu.

## Hợp đồng mô hình (nguồn quy phạm)
Mọi tham số, ký hiệu và thuật toán trong 02–13 phải tương thích các định nghĩa F01–F16 dưới đây. Code `verification/reference.py` đối chiếu các công thức hữu hạn. Điểm tiền tệ là đơn vị giả định; tài sản thanh toán một lần cuối phiên; giao dịch 1 đơn vị hợp đồng có thể mua/bán, không giả định bán phải có cổ phiếu sẵn. Giá trị cơ bản cố định trong một phiên, không phải chuỗi giá thị trường thật.

**F01 — Nature.** $V\in\{80,100,120\}$, $E=1\{V\ne100\}$, $P(E=1)=e_0$, $P(V=80|E)=P(V=120|E)=1/2$. Khi E=1, dấu $Y=(V-100)/20\in\{-1,+1\}$. Khi E=0, Y=0. Trạng thái mở rộng $X=(V,R,C)$, với chế độ chất lượng R và nguồn chung C nếu được bật. Core chỉ cần 3 trạng thái. 03 định nghĩa phân phối chung và likelihood cho mọi extension.

**F02 — Loại riêng.** Mỗi lượt một agent đến. $K_x(k)=P(T_t=k|X=x)$, $T_t\in\{L_-,L_+,I_{j,-},I_{j,+}\}$. L có nhu cầu thanh khoản riêng, I biết E=1, chất lượng j và tín hiệu s. Dealer không biết loại. Các lượt độc lập có điều kiện theo X. Không có I khi E=0. X, loại và tin chưa mua chỉ Nature biết. Công khai: tham số, mọi hành động kể cả HOLD, giá, tồn kho, tín hiệu đã công bố và ngân sách còn lại.

**F03 — Niềm tin.** $w_t(x)=P(X=x|\mathcal H_t)$ trước giao dịch, sau tin nếu có; $m_t=\sum_x w_t(x)V(x)$. $d_k=\sum_x w_t(x)K_x(k)$; $m_k=\sum_x w_t(x)K_x(k)V(x)/d_k$ với $d_k>0$. $d_k=0$ không được sinh loại, kỳ vọng riêng NA.

**F04 — Payoff.** Với $a\in\{-1,0,1\}$, $P(a)=b$ nếu bán, $u$ nếu mua; $U_k(a)=a(m_k-P(a))+B\,1\{k=L_a\}$ nếu giao dịch; $U_k(0)=0$. B>40. Tập khả dụng phụ thuộc tồn kho dealer. L chọn hướng nhu cầu khi khả dụng, nếu không HOLD. I tối đa hóa lợi nhuận kỳ vọng; nếu không có phương án giao dịch lợi ích dương chọn HOLD. Không có phần thưởng đồng thuận. Nếu hai phía khả dụng, không chéo giá nên không thể có hai lợi ích giao dịch dương đồng thời.

**F05 — Báo giá cạnh tranh.** $u=E[V|A=1,\mathcal H_t]$, $b=E[V|A=-1,\mathcal H_t]$ cho phía khả dụng, không phải giá giữa. Giải đồng thời với best response F04. Thuật toán đóng dạng prefix tại 04; dealer nhận kỳ vọng lợi nhuận gộp 0 trên từng phía. Phía đóng trả NA, không đặt một giá giả.

**F06 — Hành động và Bayes.** $g_t(k)$ là chiến lược best response; $\ell_x(a)=\sum_k K_x(k)1\{g_t(k)=a\}$, $P_t(a)=\sum_xw_t(x)\ell_x(a)$. $w_{t+}(x)=w_t(x)\ell_x(a)/P_t(a)$ nếu $P_t(a)>0$. Tin được cập nhật tương tự. HOLD cũng là một quan sát. Không tái dùng tin riêng/giá là bằng chứng độc lập; giá là hàm lịch sử.

**F07 — Kế toán.** $I_{t+}=I_t-a$, $D_{t+}=D_t+aP(a)$; lợi nhuận trader $a(V-P(a))$. Dealer gross $D_T+I_TV$, tổng gross hai phía bằng 0. Chi phí kiểm chứng trả bởi sponsor độc lập. $K$ (cap) là giới hạn tuyệt đối $|I|\le K$, có thể không giới hạn. 06 định nghĩa thặng dư.

**F08 — Bầy đàn nội sinh.** Với q đồng nhất, độc lập, e=P(E=1|H), r=P(Y=+|E,H), $r_-=\frac{(1-q)r}{(1-q)r+q(1-r)}$. Khi hai phía mở, cả hai I mua nếu và chỉ nếu $2r_- -1>\frac{e(1+\mu)}{1+e\mu}(2r-1)$ (với $e>0$, $\mu>0$ và cả tín hiệu có xác suất dương). Dạng bán đối xứng. Pooling có thể dừng khi thị trường học được E. 04 chứng minh, 05 phân biệt pooling và herding.

**F09 — Thông tin.** Tính joint $p(x,k,a)=w_t(x)K_x(k)1\{g_t(k)=a\}$. MI theo joint, không lấy tương quan quan sát thay thế. Đo $I(V;A|H)$, $I(E;A|H)$ và $I(V;A|E=1,H)$; loss riêng $I(V;S|I,J,H)-I(V;A|I,J,H)\ge0$. Bit là đơn vị riêng, không cộng thẳng với điểm tiền. 05 đưa công thức, điều kiện NA và mẫu số.

**F10 — Chất lượng giá.** $R(w)=Var_w(V)/400$ (chuẩn hóa bằng bình phương 20 điểm). Sai số giá thực hiện sau quan sát: $(V-m_{t+})^2/400$; kỳ vọng có điều kiện bằng R. Không gọi Brier nhị phân vì có 3 trạng thái. Martingale $E[m_{t+}|H_t]=m_t$. Kỳ vọng R giảm khi có quan sát mới dưới cùng một chính sách, không đồng nghĩa mọi chính sách công bố tin sẽ cải thiện mọi biến cố.

**F11 — Tín hiệu kiểm chứng.** Công khai Z ∈ {-1,+1}, hai loại: `event` đo có/không biến cố; `sign` đo chiều biến cố (V=100 sinh ± với xác suất 1/2). Độ chính xác q_z ∈ [1/2,1], độc lập có điều kiện X và các lượt khác, chi phí c_z≥0. Sponsor chọn mua trước khi biết Z. Cập nhật Bayes bằng likelihood; mọi tác nhân biết chính sách. 07 định nghĩa các chính sách.

**F12 — Loss một bước.** $L(w,I)=\lambda\sum_a P(a)R(w^a)+B\sum_{k=L_-,L_+}d_k1\{g(k)=0\}$. Lambda có đơn vị điểm tiền/đơn vị normalized MSE; đây là trọng số mất mát dự báo do nhà nghiên cứu giả định, không phải ước lượng phúc lợi. Hạng unmet là nhu cầu thanh khoản chưa đáp ứng. $G_z=L(w,I)-\sum_zP(z)L(w^z,I)$; mua nếu $G_z>c_z$ và ngân sách cho phép. Gain là so sánh hai thí nghiệm có chiến lược thay đổi, không bảo đảm luôn dương.

**F13 — Chính sách.** baseline không mua; fixed mua một lần tại tick τ đã định; random thời điểm độc lập Nature; `adaptive` chọn loại event/sign có gain ròng lớn nhất nếu dương, tie chọn sign theo thứ tự từ điển; `pool_event` mua event khi tồn tại nhóm chất lượng có cả tín hiệu khả dĩ và cùng một hành động giao dịch không bằng 0, theo node nếu chưa mua. Mỗi lượt tối đa một tin. So sánh cùng q_z, chi phí và ngân sách; nếu chi tiêu khác, thêm đối chứng random cùng chi phí kỳ vọng. Đây là policy design, không tuyên bố mechanism incentive-compatible theo nghĩa chính thức.

**F14 — Thặng dư giả định.** $W=B\sum_t1\{L\text{ được phục vụ}\}-C$, không đếm lại chuyển giao tiền. Hạng dự báo trong score không thuộc W trừ khi có chủ thể thực sự trả giá cho lỗi dự báo. Dealer trung lập rủi ro và không có chi phí vận hành, lợi nhuận kỳ vọng 0; không tuyên bố bền vững nếu thêm chi phí hoặc vốn giới hạn.

**F15 — Tối ưu.** Ưu tiên 3 mục tiêu riêng: tỷ lệ pooling/đảo chiều sai, mất mát dự báo, chi phí; bảo vệ tỷ lệ đáp ứng nhu cầu, tỷ lệ giao dịch và thặng dư theo guardrails công bố trước; Pareto trên lưới hữu hạn, robust theo môi trường. 08 định nghĩa chi tiết.

**F16 — Kiểm chứng.** Phép chứng minh giải tích (điều kiện), phép liệt kê hữu hạn dùng Fraction (oracle), thí nghiệm Monte Carlo sau này (không phải chứng minh), kiểm định thực tế ngoài phạm vi. Không có một tỷ lệ thực nghiệm nào có giá trị dự báo thị trường thật.

## Trình tự thời gian
Trước phiên Nature rút X, ngân sách b0 và I=0. Với t=1..T: (i) lịch sử h công khai; (ii) chọn can thiệp chỉ từ h,w,I,budget; (iii) công bố Z nếu mua, Bayes; (iv) dealer tính F05 trên belief sau tin; (v) Nature lấy loại riêng T_t, agent quan sát loại rồi chọn F04, có thể HOLD; (vi) execute, cập nhật kế toán, ghi hành động công khai; (vii) cập nhật F06, metrics. Cuối phiên mới công bố V; việc tính nhãn đúng/sai ex post dùng V, nhưng V không được truy cập ở bước i–vii. Rút loại trước hay sau quote là tương đương vì dealer không thấy loại và policy không phụ thuộc nó.

## Các cấp lồng nhau
- L0: V1 lịch sử nguyên bản (khác luật, không làm causal baseline).
- L1: V3 e=1, rho=0, một q, K vô hạn. Đối chứng bất định một chiều.
- L2: V3 0<e<1, giữ nguyên q, mu. Bất định biến cố tạo cơ hội pooling.
- L3: thêm capacity và/hoặc nguồn chung, chế độ chất lượng từng yếu tố một.
- L4: chính sách công bố tin; L5: phép liệt kê và kế hoạch thực nghiệm. V2 hành vi là benchmark ngoài lõi, không trộn logit vào solver duy lý.

## Kết luận phạm vi
Đặc tả đủ xác định để triển khai engine reference cho phạm vi đã chọn. Chưa có kiểm toán độc lập bên thứ ba, chưa có production ABM, chưa có data calibration, chưa chạy confirmatory Monte Carlo. Không chứng minh PBE toàn trò chơi với dealer chiến lược động; dùng cân bằng báo giá cạnh tranh cục bộ + Bayesian best responses. Những giới hạn này là chủ ý để giữ mô hình giải thích được.
