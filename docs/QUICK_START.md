# Khởi động trong 3 bước
1. Cài Python 3.10+ và giải nén toàn bộ ZIP.
2. Windows: chạy `run_lab.bat`; Linux/macOS `./run_lab.sh` hoặc `python -m marketmind_v3.server --open`.
3. Mở http://127.0.0.1:8765/ nếu browser chưa mở. Nếu port bận: `python -m marketmind_v3.server --port 8766 --open`. Dùng Mô phỏng và bật Chế độ phân tích. Seed mặc định 10119 là ví dụ được chọn để có event/pooling, không phải một mẫu đại diện; dùng nhiều seed cho nghiên cứu. Mở Phòng thí nghiệm để batch. Không Docker/API key/requirements bổ sung. Xem USER_GUIDE.md.
