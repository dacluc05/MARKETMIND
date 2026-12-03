# 03 | Bất định biến cố, chất lượng và nguồn chung

## 3.1. Core ba trạng thái
P(V=100)=1-e0; P(V=80)=P(V=120)=e0/2. Khi E=1, I xuất hiện xác suất μ, L xuất hiện 1-μ. Khi E=0 chỉ L. Điều này không giả định người có tin biết giá trị, họ chỉ biết có biến cố. L không biết E (việc biết mình là L vẫn làm thay đổi prior). Hai hướng nhu cầu L± cân bằng điều kiện trạng thái. Với q=P(S=Y|E=1,I), bảng K (cột L-,L+,I-,I+):

| V | L- | L+ | I- | I+ |
|---|---:|---:|---:|---:|
| 100 | 1/2 | 1/2 | 0 | 0 |
| 80 | (1-μ)/2 | (1-μ)/2 | μq | μ(1-q) |
| 120 | (1-μ)/2 | (1-μ)/2 | μ(1-q) | μq |

Mỗi hàng cộng 1; 0≤μ<1, q∈[0.5,1]. S không định nghĩa ở L. Chênh lệch quan trọng: $P(E=1|L,H)=e(1-\mu)/(1-e\mu)$, trong khi I biết E=1. Nếu e=1 và rho=0, lợi thế về E biến mất.

## 3.2. Phần mở rộng lồng nhau
Không cần thêm các trạng thái không tạo được câu hỏi. Với R∈{0,...,r-1} được sinh điều kiện E=1 và độc lập dấu Y, P(R=r)=ω_r; $J=j$ có xác suất $\eta_{rj}$ điều kiện I,R. Trader I biết j, không biết R. Mỗi q_j được biết chung. Chế độ R chỉ làm thay đổi hỗn hợp chất lượng (composition uncertainty), không đổi tổng μ. Khi bật nguồn chung C, $P(C=Y|Y)=q_C$ và C độc lập R theo Y. Rho là xác suất lấy C thay vì tin riêng độc lập; không phải Pearson correlation. Với x=(v,r,c):

$$K_x(I_{j,s})=\mu\eta_{rj}[\rho 1\{s=c\}+(1-\rho)(q_j1\{s=Y\}+(1-q_j)1\{s\ne Y\})].$$

$K_x(L_d)=(1-\mu)/2$. Với V=100 không cần R,C: kernel như core. Khi rho=0 bỏ C (sentinel 0). Khi chỉ 1 chế độ bỏ chiều R (giữ nhãn r=0 trong code); trạng thái số lượng $1+2r\times(2\text{ nếu }\rho>0\text{ else }1)$. Prior E=1: e0/2 × ω_r × P(C=c|Y) khi bật C. $\sum_j\eta_{rj}=\sum_r\omega_r=1$. Khi q_C=q_j trong một nhóm, rho đổi tương quan mà không đổi độ chính xác biên. Nếu q_C khác q_j, rho còn làm đổi độ chính xác biên; phải báo cáo hoặc giữ q đồng nhất khi cô lập tương quan. Nếu rho=1 thì các I cùng nguồn; không suy ra nguồn hoàn hảo, chỉ lặp. Chế độ chất lượng 2 nhóm là extension có oracle, không cần bật mặc định.

## 3.3. Suy luận
Trước quote, công khai w. Xác suất type d_k, private posterior $w^k_x=w_xK_x(k)/d_k$. Dealer tích hợp qua loại; không nhìn loại thực tế. Chính sách g ánh xạ mọi loại có support, được tính trước khi lấy action. $\ell_x(a)=\sum_{k:g(k)=a}K_x(k)$; cập nhật w sau a như F06. Khi g phụ thuộc capacity thì HOLD likelihood cũng thay đổi. Quote, giá tham chiếu, trạng thái cap và việc kích hoạt policy deterministic là hàm lịch sử; không cập nhật từ chúng như một observation độc lập. Nếu random policy dùng số ngẫu nhiên công khai độc lập X, ghi activation và điều kiện theo nó; không thêm evidence. Tín hiệu kiểm chứng dùng likelihood F11; lịch sử bao gồm cả thời điểm và giá trị Z. Randomized disclosure phụ thuộc tín hiệu chưa công bố không được dùng ở V3; nếu có cần likelihood mới.

## 3.4. Tính tay và kiểm tra
Default e0=.1, μ=.2, q=.6. Prior theo thứ tự code (100,80,120) = (.9,.05,.05). d_I- = .05*.12+.05*.08=.01; m_I-=96; m_I+=104. d_L-=d_L+=.49; m_L=100. Với strategy L-/I- bán, L+/I+ mua, P(B|100)=.5, P(B|80)=.48, P(B|120)=.52; P(B)=.5. Sau B: w=(.9,.048,.052). Hậu nghiệm I- ở lượt 2 có r_- = .052*.4/(.052*.4+.048*.6) ≈ .4193548; m_I-=96.77419. Không thể chỉ cộng +logit(q) vì action có thể từ L hoặc g pooling.

## 3.5. Numeric và nhận dạng
Oracle dùng `fractions.Fraction` với input hữu tỷ, kiểm tra đúng tổng. Engine production dùng log weights/logsumexp hoặc chuẩn hóa double từng lượt; lưu log likelihood, không epsilon-smoothing ngầm. Zero support loại/signal phải xử lý NA. Khi nghiệm gần tie, dùng Fraction từ tham số thập phân và lịch sử hoặc high precision, không phá rule. Test d=0, q=.5, q=1, e=0/1, rho=0/1. Không tuyên bố e0, μ, q, ρ, hỗn hợp R nhận dạng được chỉ từ tỷ lệ giao dịch. Nhiều cấu trúc có thể cho likelihood quan sát gần giống. Ở giai đoạn này tham số đã biết và không được hiệu chỉnh; inference đúng conditional on model, không đảm bảo Bayesian calibration ngoài mô hình.
