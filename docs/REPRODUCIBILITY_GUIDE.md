# Tái lập nghiên cứu

Python 3.10+, stdlib. Trong thư mục dự án:
```
python -m unittest discover -s tests -p test_engine.py -v
python tests/audit_results.py
cd verification
python -m unittest -v test_reference.py
cd ..
python -m marketmind_v3.exact configs/example_exact.json --out results/exact_replay.json
python -m marketmind_v3.design configs/representative_study.json --study --out results/reproduction_001
```
Đừng overwrite kết quả đã lưu. Dùng folder mới, giữ config và hash. `test_engine.py` có MC sanity check 3000 seeds, no external dependency. `tests/audit_results.py` đọc ZIP đã giao và tái lập 60 row/phase. `study.json` và report progress có timestamps/elapsed khác ở mỗi lần chạy, rows xác định theo seed và model version trong cùng runtime (float logs có thể sai khác rất nhỏ trên nền tảng khác). Code hash covers MC core; archive integrity SHA256SUMS.txt. Oracle lịch sử: `cd verification; python exact_study.py; python stress_study.py` ghi lại kết quả oracle (nên chạy trên copy). Legacy giải nén ZIP riêng, chạy unit tests trong root cũ, không đổi raw archive. Browser test tùy chọn cần pip install playwright, Chromium executable (Linux mặc định /usr/bin/chromium), start server --port 8767 --jobs path_test; python tests/browser_check.py. Không bắt buộc cho người dùng ứng dụng. Dữ liệu study raw ZIP chứa report.json/config.json/rows.csv/summary.csv. Completed SQLite duplicate không được bàn giao; jobs do người dùng tạo lưu DB để resume. Không chỉnh file LOCK rồi gọi independent holdout.
