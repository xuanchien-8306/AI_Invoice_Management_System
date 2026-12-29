# Docker

Thư mục này chứa các file cấu hình bổ sung và hướng dẫn liên quan đến môi trường **Docker / Docker Compose** của dự án **AI_Invoice_Management_System**.

## Thành phần hạ tầng nền tảng

File `docker-compose.yml` tại thư mục gốc chuẩn bị sẵn các dịch vụ nền tảng:
- **PostgreSQL 16** (`aims-postgres`): cơ sở dữ liệu chính.
- **MinIO** (`aims-minio`): Object Storage lưu trữ chứng từ hóa đơn ở chế độ Private Bucket.
- **Backend / Frontend**: khung cấu hình mẫu dạng comment, sẽ được kích hoạt ở giai đoạn triển khai.

## Lưu ý

- Sao chép `.env.example` thành `.env` trước khi chạy Docker ở giai đoạn phát triển.
- Không commit file `.env` hoặc thông tin xác thực thật lên Git.
