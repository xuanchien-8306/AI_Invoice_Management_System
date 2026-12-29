# Database

Thư mục này lưu trữ tài liệu, ghi chú cấu hình và các tài nguyên liên quan đến cơ sở dữ liệu **PostgreSQL** của dự án **AI_Invoice_Management_System**.

## Quy ước

- Toàn bộ thay đổi schema chính thức sẽ được quản lý phiên bản bằng **Flyway** tại `backend/src/main/resources/db/migration/` ở giai đoạn triển khai.
- Thiết kế bảng dữ liệu, ràng buộc toàn vẹn (ACID, Partial Unique Index, CHECK constraint, quyền `REVOKE UPDATE/DELETE` trên `audit_logs`) cần tuân thủ đặc tả trong tài liệu **SRS v1.0 (Phần 14)**.
- Ở bước khởi tạo cấu trúc hiện tại, chưa tạo bảng dữ liệu hay file SQL migration.
