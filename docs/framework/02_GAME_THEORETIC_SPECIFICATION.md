# 02 | Trò chơi tuần tự và động cơ kinh tế

## Người chơi, thông tin và chiến lược
Nature rút X ở đầu phiên và loại mới mỗi lượt, sinh tin kiểm chứng khi được mua. Tất cả biết cấu trúc phân phối, giá trị hỗ trợ, luật capacity, quy tắc sponsor. Nhà đầu tư có tuổi thọ một quyết định; loại L có nhu cầu mua hoặc bán hợp đồng đơn vị vì giá trị ngoài giao dịch B, loại I có lợi thế thông tin biết có biến cố và chất lượng/tín hiệu riêng. Không biết trạng thái V thật nếu tín hiệu không hoàn hảo. I không quan sát R,C, loại khác hoặc tín hiệu chưa công bố. Dealer và sponsor chỉ quan sát lịch sử công khai. Sponsor cam kết chính sách, không tối ưu chiến lược sau khi nhìn kết quả; dealer báo giá cạnh tranh trong từng lượt, không phải monopolist tối ưu lợi ích động. Mô hình có cấu trúc extensive form thông tin không hoàn hảo với các quy tắc tổ chức thị trường cam kết.

| Bên | Information set | Hành động | Payoff |
|---|---|---|---|
| Trader I | h, tin đã công bố, bid/ask, cap, j,s,E=1 | buy/sell/hold khả dụng | a(V-price) |
| Trader L_d | h, báo giá, nhu cầu d (E không biết) | như trên | a(V-price)+B nếu a=d, không thưởng nếu không đúng d |
| Dealer | h,w,I, luật và phân phối loại | quote conditional mean ở phía mở | cash+I V, risk-neutral |
| Sponsor | h,w,I, budget, các phân phối sensor | không mua hoặc mua loại event/sign | mục tiêu loss và chi phí đã định, xem 07 |

Một strategy là ánh xạ từ information set tới action, không đồng nhất với lệnh quan sát được. A được mã -1,0,1. Bayes best response của I: buy nếu m_k>ask, sell nếu m_k<bid, hold nếu không có giao dịch lợi ích dương. Hệ thống đặt tie ưu tiên hold, không có phần thưởng tâm lý. Nếu một phía bị đóng chỉ xét phía còn lại và hold. Trader không thể giả loại để nhận giá riêng: mọi người thấy cùng menu, không có thông điệp khai báo. Type được Nature sinh, không phải lựa chọn. L có giá trị kỳ vọng m_L giống nhau giữa hai hướng, vì phân phối hướng cân bằng và độc lập với X điều kiện L.

## Tính duy lý của L
Giá và kỳ vọng đều thuộc [80,120], vì vậy giá trị kỳ vọng tài chính của lệnh đúng hướng ≥ -40; B>40 làm utility của lệnh đó >0. Phía đối diện cho utility tài chính ≤0 vì bid≤m_L≤ask (04); khi hướng mong muốn đóng, hold là tốt nhất theo tie. L không bị ép giao dịch trái utility. B là lợi ích ngoài tài chính giả định (nhu cầu hedge/thanh khoản), không phải sở thích bắt chước. Có thể dùng B=41 là giá trị nhỏ nhất nguyên trên bound 40. Không diễn giải B là tham số hiệu chỉnh từ con người. Thay B trong miền >40 không đổi quyết định, nhưng đổi giá trị score và W. Nếu muốn B nhỏ hơn, phải xây dựng lại solver đa loại (không dùng proof hiện tại).

## Khái niệm nghiệm
Với mỗi belief hỗ trợ d_k≥0 và I hợp lệ, dealer đặt cặp giá fair có điều kiện theo lệnh tự chọn, trader chọn best response. Mệnh đề 04 chứng minh nghiệm quote duy nhất trên mỗi phía mở và best response đơn trị với tie rule. Quá trình Bayes theo chiến lược là nhất quán trên lịch sử có xác suất dương. Có thể gọi là *sequential Bayesian best-response market with competitive conditional zero-profit quotes*; không khẳng định PBE/Nash của trò chơi dealer độc quyền hoặc chiến lược nhiều giai đoạn. Trader hiện tại không hưởng giá ngày mai và chỉ quyết toán V, nên không có động cơ thao túng giá rồi quay lại giao dịch. Sponsor là chính sách cam kết. Không có optimality động của dealer, không có quyền tách quote theo loại. Nếu bổ sung trader lặp lại, các proof không tự động còn đúng.

## Ngoài đường hỗ trợ
Nếu d_k=0: private posterior NA; oracle g=0 sentinel, không sinh loại này. Nếu observation có P=0: dừng với lỗi zero-probability observation, không tự reset prior. Không phát biểu belief ngoài đường cân bằng của trò chơi đầy đủ. Khi side đóng giá NA, không dùng 0, bid/ask không quan sát được ở side đóng. Khi e=0: L-only, không tính tỷ lệ trên informed. Khi e=1: benchmark biết có biến cố. Khi μ=0: không có I; μ=1 bị loại miền chung vì có thể mất anchor liquidity. Đối chứng không có liquidity trong 04 giải thích giới hạn.
