# 07 | Can thiệp thông tin thích ứng

## Phạm vi chính sách
Tập chính sách nhỏ có cơ chế rõ: một sponsor công khai kết quả của phép kiểm chứng độc lập, cam kết không chọn lọc giấu kết quả. Dealer/trader biết loại sensor và độ chính xác; không có báo cáo riêng của trader, không trả thưởng bắt chước. Đây là thiết kế chính sách thông tin, không phải direct revelation mechanism đã chứng minh IC/IR. Budget feasibility là ràng buộc cứng: số lần mua ≤b0; nếu ngân sách tiền dùng B_money≥cost trước mua, decrement đúng. Default max 1 phép kiểm chứng; core nghiên cứu thông tin về E và Y riêng biệt.

Sensor `event`: $P(Z=+|E=1)=q_z$, $P(Z=-|E=0)=q_z$. Sensor `sign`: $P(Z=Y|E=1)=q_z$, ở E=0 mỗi dấu xác suất 1/2. q_z∈[.5,1]. Cùng q không có nghĩa cùng giá trị thông tin. “Hoàn hảo” sign chỉ hoàn hảo về dấu điều kiện E, không nói có hay không E. Điều này chính là cấu trúc cần kiểm tra, không phải lỗi. Chi phí c≥0 cho một lần sensor, không phụ thuộc kết quả. Z độc lập các tín hiệu khác conditional X, không reuse mẫu nguồn chung. Nếu thực tế sensor cùng nguồn thì mô hình độc lập không hợp lệ. Lấy signal đã mua trước quote, công bố cả đúng lẫn sai.

## 7.1. Chính sách so sánh
- `none`: không mua; cùng môi trường và seed nếu Monte Carlo.
- `fixed_sign_τ`, `fixed_event_τ`: 1 tin tại τ định trước. Không dùng truth để đặt τ.
- `random_sign`, `random_event`: τ uniform 1..T, độc lập Nature; nếu so với policy có chi tiêu trung bình thấp, activation Bernoulli độc lập có xác suất p cố định từ train, trước khi chọn τ. Không ghép ngẫu nhiên số lần mua của từng phiên dựa vào kết quả future (leakage). Có thể so cùng hard budget và cùng expected budget, báo cả hai.
- `adaptive` (one-step loss): tính gain cho cả hai sensor từ state public, mua loại gain ròng lớn nhất nếu >0. Khi gain ròng bằng 0 không mua; giữa hai loại đồng hạng dương chọn sign (tie deterministic). Không phải tối ưu toàn chân trời.
- `pool_event`: đánh giá node *nếu không mua* từ w,I, xem bất kỳ j có cả hai tín hiệu support và cùng chọn giao dịch. Nếu có, mua event một lần, bất kể dấu sensor (c được tính). Không biết loại hiện tại hoặc V. Đơn giản và đúng nguyên nhân event uncertainty. Khi không có pooling không mua, kể cả thông tin khác có ích. Với b0>1 có thể trigger lại; proof-of-concept chỉ b0=1. Có thể mở rộng bằng ngưỡng mass pooling p*=Σ_{j pooling}P(j|I,H) hoặc gain threshold; chưa khảo sát tối ưu ngưỡng. `pool_event` không dùng loss trong điều kiện kích hoạt, do đó có thể có score xấu khi cost cao.

Không chọn Inventory Skew của V2 trong core: làm quote lệch conditional zero-profit, cần mô hình inventory risk/dealer optimization riêng. Không giữ cue làm can thiệp chính vì H tác động tâm lý trực tiếp; giữ legacy V2 đối chứng. Information diversity thay đổi rho là môi trường/giả thuyết, không phải chính sách miễn phí; nếu sponsor mua nguồn khác có độ chính xác và chi phí, dùng sensor ở đây.

## 7.2. Giá trị thông tin và dự báo
Bayes decision problem với forecast f và loss λ(V−f)^2/400: $E[(V-f)^2]=Var(V)+(m-f)^2$, min tại f=m. EVSI trước giao dịch nếu chỉ dùng Z:
$$\operatorname{EVSI}_{pre}=\lambda[R(w)-\sum_z P(z)R(w^z)]=\lambda Var(E[V|Z,H])/400\ge0.$$
Break-even c=EVSI_pre nếu bỏ qua hành động sau công bố. Với q=.5 EVSI=0; khi c=0 và gain bằng 0 thì không mua. Đây là định lý Bayes/variance, không nói mua sensor luôn cải thiện hoạt động sau giao dịch.

Thực tế công bố Z thay đổi quote và strategy g, do đó đánh giá gain F12 so sánh expected loss sau action của cả hai trường hợp:
$$G_k(w,I)=L(w,I)-\sum_z P_k(z|w)L(w^{k,z},I).$$
Mua nếu max_k(G_k-c_k)>0 và budget còn; G có thể âm do hành vi khác. Trong một bước, trạng thái inventory trước giao dịch cố định và mọi L được phục vụ khi side mở, nên kỳ vọng unmet L không đổi theo sensor (tower property). Hạng B chỉ phát huy khác biệt động qua lịch sử future. Do đó adaptive myopic không tối ưu rủi ro tồn kho tương lai; có thể làm xấu score toàn phiên. Điều này xuất hiện ở cấu hình capacity=3. Nếu muốn tối ưu động, state (w,I,budget,t) Markov cho score hiện tại; Bellman:
$$J_t(w,I,b)=\min_{k\in\{none,event,sign\}:b\ge 1\{k\ne none\}}[c_k+\sum_z P_k(z|w)\sum_a P(a|w^z,I)(\lambda R(w^{z,a})+ E[B\,1\{L\text{ unmet}\}|a,w^z,I]+J_{t+1}(w^{z,a},I-a,b-1\{k\ne none\}))].$$
J_{T+1}=0; none có z rỗng xác suất 1,c=0. Hạng unmet conditional a là Σ_{k=L:g(k)=0}d_k/P(a=0)×B nếu a=0, nếu a≠0 thì 0. Trạng thái không cần V thật. Đây là định nghĩa tối ưu động hữu hạn cho scalar score, không phải đã xây solver Bellman tối ưu; cây bùng nổ, ưu tiên rule dễ hiểu. Nếu objective phụ thuộc trend hoặc reversal phải đưa h (hoặc net signed count và g0) vào state. Không gọi greedy policy optimal dynamic.

## 7.3. Kết quả giải tích về can thiệp có mục tiêu
**Mệnh đề A1 (đã chứng minh có điều kiện):** trong core q>.5, rho=0, μ∈(0,1), nếu sensor event q_z=1 được công bố trước quote, z=- làm E=0 (không I, pooling NA/false theo event flag); z=+ làm E=1 (Q2, no informed trade pooling; nếu một side đóng type bị chặn hold). Nếu posterior V chắc chắn, tie hold, không trade pooling. Chứng minh dùng Bayes và Q2. Tin hoàn hảo về event không đồng nghĩa biết chiều Y. Với rho>0, composition phức tạp hoặc tâm lý, không suy rộng A1 nếu chưa kiểm chứng. Sensor event q=.8 có thể sai: witness lượt 7, z=+ xác suất công khai .26129496 khiến I- sell, I+ buy; z=- xác suất .73870504 vẫn pooling. Trong true E=1, z=+ xác suất .8. Sensor sign q=.8 tại witness cho cả hai cùng sell hoặc buy theo dấu Z, vẫn mất thông tin chiều của lệnh. Không mặc định “thông tin nhiều hơn ⇒ ít pooling”.

Chi phí hòa vốn myopic G_k; không dùng R chưa quy đổi. Pool trigger có thể rẻ hơn fixed do chỉ mua tại histories có nguy cơ. Nhưng nếu cơ chế làm mất nhu cầu, làm giảm thông tin từ lệnh, sensor sai hoặc cost cao thì có thể không đạt. Phải đánh giá theo nhiều mục tiêu và chính sách đối chứng (08).

## 7.4. Pseudocode thực thi
```
policy_input = (public_w, inventory, remaining_budget, t, config)
if budget == 0: return NONE
if policy == POOL_EVENT:
    no_news_node = solve_quotes(public_w, inventory)
    return EVENT if any_trade_pooling(no_news_node) else NONE
if policy == ADAPTIVE:
    base_loss = one_loss(public_w, inventory)
    for sensor in (EVENT, SIGN):
        branches = all_possible_public_results(public_w, sensor)
        gain[sensor] = base_loss - sum(P(z)*one_loss(posterior(z),inventory)) - cost[sensor]
    return argmax_positive(gain) or NONE
```
Không truy cập state thật, private type, Z thực cho evaluation trước khi mua, hay seed label để dự đoán tương lai. Phân biệt giả thuyết nghiên cứu với policy đã triển khai; chỉ hai rule trên có oracle đã chạy.
