# 16 | MarketMind V3.0: hiểu dễ, toán học chặt

## Từ tâm lý được giả định đến bầy đàn tự hình thành
V2 có thêm utility khi theo đám đông. Nó giúp định lượng tác động của một sở thích đã giả định. V3 đặt câu hỏi khác: nếu mọi người chỉ tìm lợi ích kinh tế theo thông tin mình biết thì họ có thể cùng chạy theo xu hướng không? Ta chọn thị trường nhỏ: tài sản kết thúc ở 80 (tin xấu), 100 (không có biến cố) hoặc 120 (tin tốt). Người có thông tin biết có biến cố nhưng không chắc tốt hay xấu. Dealer chỉ biết lịch sử công khai, không biết loại người sắp giao dịch. Người cần thanh khoản có lý do kinh tế riêng để mua/bán; không bị thưởng vì bắt chước.

Dealer định giá mua và bán từ kỳ vọng giá trị tài sản **có điều kiện theo loại lệnh sẽ xảy ra**, giải đúng fixed point với lựa chọn trader. Không đặt spread tùy ý. Có proof tồn tại và duy nhất dưới giả định thanh khoản anchor dương. Khi biến cố đã biết công khai và tín hiệu độc lập, mô hình cho thấy không có trade pooling ở người duy lý. Khi tồn tại bất định về có biến cố hay không, kết quả thay đổi.

## Ví dụ thực sự đã được kiểm chứng
Default e=.1, μ=.2, q=.6. Ban đầu I- bán (định giá 96, bid 99.92), I+ mua. Sau sáu lệnh mua, dealer vẫn cho xác suất có biến cố chỉ 10.216%. I biết biến cố có thật và kết hợp tín hiệu xấu của mình với lịch sử, định giá 100.7476; ask fair 100.5661. Mua đem lại +0.1814 điểm kỳ vọng, nên I- mua. Cả hai loại tín hiệu cùng mua. Không có psychology, logit, hoặc reward bắt chước. Nhánh lịch sử có xác suất dương, đã xác minh Fraction. Đây là tồn tại trong mô hình, không nói con người thật luôn làm vậy; event uncertainty đã được nghiên cứu trong Avery–Zemsky và Cipriani–Guarino.

Công thức giải thích: nếu r=P(tin tốt|có biến cố,lịch sử), r_- là posterior của I có tín hiệu xấu, thì cả hai mua khi $2r_- -1> [e(1+\mu)/(1+e\mu)](2r-1)$. Khi dealer đã biết chắc có biến cố (e=1) thì lợi thế thông tin E biến mất; với các giả thiết core, người có tín hiệu xấu bán hoặc hold nếu bị chặn. Khi dealer dần học E trong pooling, ngưỡng có thể bị vượt và pooling chấm dứt.

## Điều mới về cách nghiên cứu
Không chỉ đếm “mua theo đám đông”. Đo riêng thông tin giao dịch tiết lộ về E (có biến cố) và Y (biến cố tốt/xấu), cũng như phần thông tin riêng bị mất. Khi cả hai I mua, lệnh vẫn có thể tiết lộ có biến cố, nhưng không tiết lộ chiều. Vì vậy MI tổng có thể tăng dù tín hiệu riêng không được phản ánh.

Chính sách mới: mua phép kiểm chứng về **sự tồn tại của biến cố** khi phát hiện trade pooling từ mô hình public, thay vì giảm tâm lý trực tiếp. Nếu kiểm chứng E hoàn hảo, có proof pooling biến mất trong core. Nếu q=.8, có thể sai và hiệu quả không bảo đảm. So fixed, random cùng expected budget, policy loss-greedy và pool-event. Score dùng squared prediction loss có quy đổi λ, nhu cầu thanh khoản chưa được đáp ứng và cost. W tách riêng, không đồng nhất với score.

## Kết quả đã tính, không phải dữ liệu giả
Liệt kê chính xác cây lịch sử T=8 (5 môi trường ×6 policy; thêm 16 fixed schedules và 18 stress evaluations). Với event_uncertain:

| Cơ chế | Pooling của I | Sai số dự báo đường đi | Chi phí/phiên | Đáp ứng nhu cầu |
|---|---:|---:|---:|---:|
| Không mua | 0.800030% | .09992803 | 0 | 100% |
| Tin chiều cố định đầu phiên / greedy | 100% | .09585349 | .01 | 100% |
| Tin biến cố cố định lượt 5 | .160006% | .09984955 | .01 | 100% |
| Tin biến cố khi pooling | .160006% | .09992095 | .00031325 | 100% |
| Random event cùng chi phí kỳ vọng | .781234% | .09992562 | .00031325 | 100% |

Can thiệp pooling giảm 80% tương đối (0.640024 điểm % tuyệt đối) trong cấu hình default; expected cost giảm 96.87% so fixed event mỗi phiên. Vì cap không giới hạn, fulfillment 100% là tính chất mô hình, không phải bằng chứng bảo vệ thanh khoản ngoài thực tế. Fixed event có MSE tốt hơn pool-trigger; sign có MSE thấp hơn nhưng pooling cao. W của no-cap giảm đúng cost, không hứa welfare tăng. Wrong herd trên tất cả lượt rất hiếm (baseline ~.003669%). Stress rare event khác cho P_pool 43.60% xuống 31.26%, nhưng weak signal có score xấu đi dù pooling giảm. Adaptive greedy không thắng fixed tốt nhất trong default, còn capacity có thể làm score xấu hơn. Không giấu kết quả âm.

## Mức độ hoàn thiện
26/26 tests reference, 124 trạng thái đối chiếu solver độc lập brute enumeration; 103/103 tests legacy. Proof Bayes, quote uniqueness, threshold, conditional MI, ledger, perfect event disclosure. Đủ rõ để xây Simulation Engine có giới hạn; không phải engine production hoàn chỉnh, không có confirmatory Monte Carlo/holdout V3, không có kiểm định người thật. Bước tiếp theo: kiểm toán toán học độc lập, triển khai engine đúng đặc tả, đối chiếu oracle, rồi nghiên cứu rộng hơn bằng seed độc lập. Không phát triển mô hình phức tạp khi chưa cần. Không tuyên bố đột phá khoa học chỉ vì kết quả hợp lý; tiềm năng là phân biệt loại thông tin và can thiệp đúng nguyên nhân với chi phí minh bạch.
