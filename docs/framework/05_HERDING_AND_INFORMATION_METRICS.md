# 05 | Đo bầy đàn, truyền tải thông tin và chất lượng giá

## 5.1. Phân biệt hiện tượng
Tất cả tỷ lệ dùng 0..1. Dùng hành động đã thực hiện a, loại k và công khai H trước lượt. L không có tín hiệu riêng S; không gán S=0 vào thống kê của I. Hướng trend là sign(sum các a trước t); bằng 0 nếu cân bằng. Trend là mô tả dòng lệnh, không được đưa vào utility. Giá trị V chỉ được dùng ở bước đánh giá ex post. Định nghĩa không gán nhãn phi lý cho một trader duy lý có giao dịch lỗ.

| Đại lượng | Định nghĩa một lượt / tổng hợp |
|---|---|
| Order imbalance | sum(a trước lượt)/số lượt trước; NA nếu chưa có lượt |
| Cùng chiều | a khác 0, a=trend khác 0; không đồng nghĩa bắt chước |
| Trái tín hiệu | k=I, a=-s; không nhất thiết sai hoặc có herding |
| Reversal herd (proxy) | k=I có support; a=trend khác 0 và a=-g0(k); g0 là best response tại prior ban đầu, inventory 0. Không đếm hold→trade. |
| Wrong herd | reversal herd và a(V-100)<0. V=100 không có I, không định nghĩa dấu đúng sai ở đây. |
| Trade pooling | cho cùng j có cả s=± với mass d>0, g(j,+)=g(j,-) khác 0; gắn cờ cho cả hai loại trong nhóm. |
| Hold pooling | cả hai tín hiệu khả dĩ cùng g=0; báo riêng, không tính là trade pooling. |
| Wrong-direction trade | a(V-100)<0; loại L cũng có thể sai hướng nhưng utility vẫn hợp lý. |
| Direct social effect | chỉ có nghĩa trong legacy V2 (giữ h, quote, tín hiệu, đổi social). V3 core không có hạng xã hội; không dùng proxy này như causal effect. |

Reversal herd gần với ý tưởng đảo lựa chọn ban đầu để theo xu hướng (Avery–Zemsky). Khi có công bố tin, đảo chiều có thể do tin mới thay vì dòng lệnh. Vì vậy proxy này KHÔNG phải đo nhân quả "học hỏi từ lệnh" trong trường hợp đó. G0 cố định ở prior cùng môi trường, không ở posterior đã biết tin. Trade pooling + loss thông tin riêng là hai thước đo chính của can thiệp; wrong herd và wrong-direction là bổ trợ. Đối chứng causal là các phiên ghép cùng ngoại sinh, khác policy. Muốn đo hiệu ứng dòng lệnh tại cùng tin phải chỉ định phép phản thực hợp lệ (tin và lịch sử có thể phụ thuộc nhau); không gọi so sánh tùy ý là posterior thật. Pooling là đặc tính strategy chứ không phải chỉ quan sát chuỗi lệnh đồng hướng. Thác toàn thông tin mạnh hơn pooling: joint action likelihood giống nhau ở mọi trạng thái V khả dĩ, nên $I(V;A|H)=0$. Điều kiện này không được tự động suy ra từ pooling trong V3.

## 5.2. Đơn vị và mẫu số
Đối với session T lượt: trade rate = trades/T; herd_rate = số reversal herd/T; wrong_herd_rate = số wrong herd/T; herd_given_informed = số herd / số I; pool_given_informed = số I thuộc nhóm trade pooling / số I. wrong_herd_given_informed dùng mẫu số I; wrong_trade_given_trade = số wrong direction / số trade (bao gồm lệnh V=100 trong mẫu số, ở V=100 biến cố wrong bằng 0 theo định nghĩa nghiêm); wrong_informed_given_trade = wrong direction của I / số trade I. Nếu mẫu số bằng 0 trả None/NA. Có thể báo tỷ lệ điều kiện V≠100 trong giai đoạn sau với tên riêng, không đổi định nghĩa cũ. Tỷ lệ I thấp khiến tỷ lệ toàn lượt có thể rất nhỏ; báo cả hai mẫu số, không lấy relative reduction khi baseline=0.

Oracle cây báo kỳ vọng số biến cố trên kỳ vọng mẫu số (ratio of expectations, kiểu gộp lượt toàn dân số), không phải expectation của từng ratio session có NA. Monte Carlo báo cả pooled ratio và mean per-session rate khi hợp lệ, không trộn hai estimand. Paired CI theo session/seed (10), không coi từng lượt độc lập.

## 5.3. Thông tin tương hỗ
Với joint hữu hạn $p_{xka}=w_xK_x(k)1\{g(k)=a\}$, marginalize đúng trục. Cho hai biến U,W, $I(U;W)=\sum_{u,w:p>0}p(u,w)\log_2[p(u,w)/(p(u)p(w))]$; $H(U)=-\sum p(u)\log_2p(u)$; $0\log0=0$. MI là KL divergence giữa joint và product marginals, không âm, ≤ min(H(U),H(W)). Giá trị có thể âm khoảng 1e-15 do rounding, chỉ clamp trong tolerance 1e-12 và ghi chẩn đoán; âm lớn phải lỗi. Nếu nhóm điều kiện xác suất bằng 0 thì NA. Không cần ước lượng MI từ dữ liệu khi có joint thật theo mô hình. Không dùng số bit như chi phí tiền.

**Tách hai chiều bất định (F09):** vì E là hàm V và E=0 thì V=100 cố định,

$$I(V;A|H)=I(E;A|H)+P(E=1|H)I(V;A|E=1,H).$$

Chứng minh bằng chain rule $I((E,V);A)=I(E;A)+I(V;A|E)$, E=0 hạng sau bằng 0. Khi P(E=1)=0 hạng weighted bằng 0 còn MI điều kiện E=1 là NA. Trong core pooling cả I mua và likelihood của L không phụ thuộc dấu có điều kiện E, I(V;A|E=1,H)=0, nhưng I(E;A|H)>0 nếu e∈(0,1), μ>0. Tại witness lượt 7, MI toàn V≈.00266649 bit, hoàn toàn là thông tin E; tại lượt 6 MI toàn V≈.00011664 bit, MI dấu conditional event≈.00110945 bit. Tăng MI tổng có thể đi cùng mất thông tin về chiều biến cố. Đây là hệ quả của cấu trúc, không phải mâu thuẫn Bayes. Với nhiều j/R, không suy zero direction MI khi chỉ một nhóm pooling.

**Tổn thất tin riêng:** tính joint điều kiện I,J=j,H, rồi trung bình theo P(J=j|I,H). Do g deterministic từ S khi đã biết I,j,H (quotes/cap cũng xác định), $V\to S\to A$ là Markov ở điều kiện này. Data processing: $D_{priv}=I(V;S|I,J,H)-I(V;A|I,J,H)\ge0$. Có thể dùng $I(S;A|I,J,H)$ để đo sự phân biệt tín hiệu; khi g hai dấu khác nhau nó bằng H(S|I,J,H), khi pooling bằng 0. D_priv chỉ đo phần mất *về V* trong nhóm I có loại j đã biết; không bằng tổng phần mất thông tin của public, vì dealer không thấy I,j. D_priv có thể giảm sau public news đơn giản do S ít thông tin còn lại. Báo cùng $I(V;S|...)$ và absolute loss; nếu chuẩn hóa D_priv / I(V;S|...) thì NA khi mẫu số 0. Khi g tất định hai dấu cùng hold, loss cũng có thể lớn; trade pooling không bỏ qua tình huống đó vì MI đo riêng. So sánh bằng cách gộp loss theo kỳ vọng số I trên mỗi lịch sử, như `private_info_loss_given_informed`.

## 5.4. Giá và niềm tin
$R(w)=Var_w(V)/400$; normalized squared error thực hiện $(V-m)^2/400$ trong [0,4] vì chênh lệch tối đa 40. Với dự báo Bayes, expectation conditional đúng bằng R(w) và R(w)∈[0,1]. Path MSE = trung bình sau từng hành động, terminal MSE sau lượt cuối. Price MAE = mean |V-m| nếu cần; quote error báo riêng. Multiclass Brier có thể dùng $\sum_{v\in Vset}(P(V=v)-1\{V=v\})^2$ [0,2], không nhầm với normalized MSE; chưa có cột này trong oracle. Thị trường có entropy thấp nhưng thực tế có thể sai trong một nhánh. $E[R(w')|w]≤R(w)$ vì luật tổng phương sai. $m_t$ là martingale qua tin và lệnh đúng model; không tuyên bố mọi realized error đơn điệu, hay return dự báo được. Path MSE so sánh tổng cộng các bước với cùng horizon, càng thấp càng tốt; do model đúng theo giả định nên oracle dùng conditional variance thay vì lấy ngẫu nhiên V.
