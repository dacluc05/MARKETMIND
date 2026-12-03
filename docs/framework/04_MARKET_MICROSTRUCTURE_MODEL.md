# 04 | Giá nội sinh, định lý nghiệm và ngưỡng pooling

## 4.1. Quote fair có điều kiện theo lệnh
Dealer cạnh tranh trung lập rủi ro; không có phí vận hành/chi phí vốn trong core. Với belief w và d_k,m_k, L± có mass d_L=(1-eμ)/2>0 và cùng m_L. Mỗi bên báo một giá công khai. `ask` là kỳ vọng V điều kiện lệnh mua, `bid` tương tự bán, thay vì mid±spread đặt trước. Vì L đúng hướng luôn chọn trade nếu mở, họ tạo anchor có mass d_L. Nếu inventory I=-K, không bán thêm từ dealer nên ask NA; nếu I=K bid NA. Với K≥1 không đóng cả hai. Không có quote skew ngoại sinh; khung này nghiên cứu informational adverse selection, không giải dealer inventory động.

## 4.2. Mệnh đề Q1 — tồn tại, duy nhất, không crossed quotes (đã chứng minh)
Khi phía mua mở, nghiệm $u$ thỏa:

$$d_L(u-m_L)=\sum_{k\in I:d_k>0}d_k(m_k-u)_+.$$

Đây chính là điều kiện zero expected dealer profit: mua từ L+ và I với m_k>u. Nếu m_k=u và chọn HOLD, hạng bằng 0 nên không ảnh hưởng nghiệm. Hàm $f(u)=d_L(u-m_L)-\sum d_k(m_k-u)_+$ liên tục, tăng nghiêm ngặt (slope ít nhất d_L>0); $f(m_L)\le0$, $f(120)\ge0$, có đúng một nghiệm u∈[m_L,120]. Tương tự $d_L(m_L-b)=\sum d_k(b-m_k)_+$, b∈[80,m_L] duy nhất. Suy ra b≤m_L≤u, không trader I nào đồng thời muốn mua và bán. L phía đối diện không thể kiếm lợi kỳ vọng dương từ lệnh sai nhu cầu; B>40 đảm bảo L giao dịch đúng hướng nếu mở. Do đó hai phương trình quote độc lập và đồng thời là fixed-point, không cần lặp tối ưu ngẫu nhiên. Khi một side đóng, phương trình side còn lại không đổi. Nghiệm chính xác với prior hữu tỷ; giá ∈[80,120].

**Thuật toán prefix (F05).** Với ask, sắp m_k giảm dần (tie theo index); khởi tử số d_L*m_L, mẫu d_L. Duyệt nhóm theo thứ tự: nếu m_k>current mean, thêm d_k*m_k và d_k; nếu không, dừng. Trung bình mới nằm giữa m_k và mean cũ, thấp hơn m_k, nên mọi nhóm đã thêm vẫn > quote; nhóm còn lại ≤ quote. Ask bằng mean cuối. Bid dùng sign transform -m_k, -m_L rồi đổi dấu. Complexity O(J log J) với J số nhóm/tín hiệu; tính m_k O(|X|J). Không phải solver chung cho chi phí/utility phi tuyến. Khi float, kiểm residual quote = conditional mean và best-response; nếu thất bại không gán giá fallback.

## 4.3. Mệnh đề Q2 — benchmark không có pooling giao dịch (đã chứng minh)
Giả thiết: e=1 (biết E), rho=0, μ∈(0,1), q∈(.5,1], cả hai trạng thái dấu có xác suất dương, q giống nhau; cả hai phía mở. L type không cung cấp thêm thông tin về dấu nên m_L=m=E[V|H]. Bayes với q>.5 cho m_-<m<m_+. Ask là trung bình có trọng số d_L m và d_+ m_+, nằm giữa m và m_+; bid giữa m_- và m. Vậy I+ mua, I- bán, mọi lịch sử hỗ trợ không đảo chiều. Với một phía đóng, type bị chặn HOLD, không đổi thành phía trái dấu. Với q=.5 thì m_-=m_+=m và hold. Khi V chắc chắn, informed không có gain; tie hold. q=1 trong posterior nội bộ vẫn đúng. Nếu rho>0 hoặc type signal likelihood nonmonotone, không áp dụng mệnh đề này một cách máy móc.

## 4.4. Mệnh đề Q3 — điều kiện cần và đủ cho buy pooling (đã chứng minh)
Core, e>0, μ>0, q∈(.5,1), r=P(V=120|E,H)∈(0,1), hai side mở. $m_-=100+20(2r_- -1)$, $m_+=100+20(2r_+ -1)$, $r_-=(1-q)r/[(1-q)r+q(1-r)]$; r_+ tương tự đổi q và 1-q. Nếu cả hai mua, $P(B|E=1)=(1+\mu)/2$, $P(B|E=0)=1/2$. Bayes cho $u_{pool}=100+20\frac{e(1+\mu)}{1+e\mu}(2r-1)$. Khi $m_->u_{pool}$ thì m_+>m_- nên cả hai best respond buy; bid từ L- duy nhất, b=m_L. Q1 bảo đảm duy nhất. Ngược lại, nếu cả hai mua, quote bắt buộc bằng u_pool, tie HOLD yêu cầu bất đẳng thức nghiêm. Điều kiện tương đương F08. Nếu r≤q và r≥1/2, m_-≤100≤u_pool nên không buy pooling. Nếu r<1/2, m_- thấp hơn m_E và u_pool nằm giữa m_E và 100 nên cũng không buy pooling. Khi r>q, đặt $k=(2r_--1)/(2r-1)\in(0,1)$, ngưỡng:

$$e<e^*(r,q,\mu)=\frac{k}{1+\mu-\mu k}.$$

Khi e thấp, dealer chưa tin biến cố, quote có thể thấp hơn cả định giá từ tín hiệu âm của I; mua khi đó hợp lý. Bầy đàn không cài thưởng xã hội. Sell pooling dùng r→1-r và đổi dấu, cùng ngưỡng. Nếu q=1 hoặc support thiếu tín hiệu, không dùng ngưỡng chia 0; dùng Q1 trực tiếp. Bất định đa chiều **không đủ** để đảm bảo pooling, cần lịch sử và miền tham số thích hợp.

## 4.5. Động học và điều kiện dừng
Khi I phân tách (I+ buy, I- sell), một lệnh mua nhân odds r/(1-r) với $[(1-\mu)/2+\mu q]/[(1-\mu)/2+\mu(1-q)]$. Không được mặc định chiến lược phân tách mãi, phải giải Q1 mỗi lượt. Khi cả I mua, conditional P(B|V=80)=P(B|V=120)=(1+μ)/2; P(Sell|E)= (1-μ)/2. r không đổi khi quan sát lệnh trong regime pooling; odds e/(1-e) nhân (1+μ) sau buy hoặc (1-μ) sau sell. Vì e có thể tăng qua chuỗi buy, ngưỡng e* bị vượt và pooling chấm dứt. Khi r cố định và e tăng, u_pool tăng về m_E. Đây không phải thác toàn thông tin hấp thụ vĩnh viễn.

**Witness kiểm chứng (F08).** e0=.1, μ=.2, q=.6. Lượt 1: m_-=96, m_+=104, bid=99.92, ask=100.08. Sau sáu B liên tiếp, e≈.1021583, r≈.6178084, m_-≈100.747563, ask≈100.566118, buy utility +.181445. Cả hai I mua; prior I- bán, xu hướng net buy dương. P(lịch sử B6)≈.01566256; P(B6, V=80, I- tại lượt 7)≈.00007338354 >0. Khi thêm hai B, lượt 9 I- hold (ngưỡng bị vượt). Đã tính bằng Fraction; số trình bày làm tròn. Điều này chứng minh tồn tại một lịch sử pooling duy lý và một nhánh sai chiều ex post có xác suất dương, không chứng minh phổ biến hay phúc lợi xấu. Cơ chế event uncertainty đã có tiền lệ Avery–Zemsky; không nhận là phát hiện lý thuyết mới.

## 4.6. Phản ví dụ không thanh khoản và spread
Nếu e=1, μ=1 (ngoài domain solver), không có L. Nếu một nhóm I mua với gain dương, quote conditional mean của tất cả buyer > quote, mâu thuẫn zero-profit. Tương tự bán. Với tie hold, no-trade là khả dĩ (bid≤min m, ask≥max m), nhưng E[V|A] không xác định ở side không giao dịch và giá không được định duy nhất. Không ép quote theo công thức khi anchor bằng 0. Trong core μ<1, luôn có L positive nên không có no-trade toàn phiên, ngay cả khi I hold hết. Spread bằng 0 khi giá trị biết công khai hoặc mọi I không có gain; spread có thể rộng gần 40 khi e=1, μ→1, q→1 (test μ=.99,q=1: spread=39.6). Đây là stress chi phí do adverse selection, không phải phí ngoại sinh. Thêm phí xử lý c, risk aversion, margin hoặc dealer strategy động sẽ đổi fixed-point và cần kiểm chứng mới; không thuộc V3 hiện tại.
