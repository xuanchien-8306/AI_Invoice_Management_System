# AI_Invoice_Management_System

Hệ thống quản lý hóa đơn đầu vào doanh nghiệp tích hợp AI (**AI Invoice Management System – AIMS**).

## 1. Mục tiêu dự án

Xây dựng hệ thống quản lý hóa đơn đầu vào cho doanh nghiệp vừa và nhỏ (SME), hỗ trợ toàn trình từ tiếp nhận chứng từ (PDF/ảnh), trích xuất dữ liệu bằng AI, rà soát và đối soát tự động (phát hiện trùng hóa đơn, kiểm tra công thức tài chính/VAT), quy trình phê duyệt có phân tách nhiệm vụ (SoD), ghi nhận thanh toán nhiều đợt, theo dõi công nợ quá hạn, báo cáo tài chính và lưu vết kiểm toán (Audit Log).

> **Trạng thái hiện tại:** Khởi tạo bộ khung cấu trúc dự án (scaffolding). Chưa triển khai nghiệp vụ Backend/Frontend, chưa tạo database schema và chưa tích hợp AI thực tế.

## 2. Công nghệ dự kiến

- **Backend:** Java 21 (LTS), Spring Boot 3.4+, Gradle, Spring Security (JWT & RBAC), Spring Data JPA, Flyway
- **Frontend:** React 18+, TypeScript, Vite
- **Database:** PostgreSQL 16+
- **Object Storage:** MinIO (Private Bucket, S3-compatible)
- **Containerization:** Docker & Docker Compose
- **AI Integration:** Thiết kế theo **Adapter Pattern** (`InvoiceExtractionProvider`):
  - Giai đoạn 1 (MVP/Demo): **Mock AI**
  - Giai đoạn 2: **PaddleOCR** chạy local trên CPU
  - Giai đoạn mở rộng: **Gemini** hoặc **OpenAI** (Vision LLM) mà không cần thay đổi logic nghiệp vụ lõi

## 3. Kiến trúc tổng thể

Dự án áp dụng kiến trúc **Modular Monolith** (không chia thành Microservices):
- **Backend** tổ chức theo từng module nghiệp vụ độc lập (`auth`, `user`, `supplier`, `invoice`, `ai`, `approval`, `payment`, `report`, `audit`, `notification`, `file`), đảm bảo giao dịch ACID cho các nghiệp vụ tài chính/công nợ và dễ mở rộng.
- **Frontend** tổ chức theo **Feature-based Architecture** tương ứng với từng phân hệ nghiệp vụ.
- **Lưu trữ chứng từ** tách biệt qua MinIO Private Bucket, mọi truy cập file đi qua Backend kiểm tra phân quyền.

## 4. Cấu trúc thư mục

```text
AI_Invoice_Management_System/
├── backend/                    # Spring Boot Modular Monolith (Java 21 + Gradle)
│   ├── src/main/java/com/aims/
│   │   ├── config/             # Cấu hình hệ thống
│   │   ├── common/             # Exception, Response, Security, Util dùng chung
│   │   └── modules/            # 11 module nghiệp vụ độc lập
│   │       ├── auth/
│   │       ├── user/
│   │       ├── supplier/
│   │       ├── invoice/
│   │       ├── ai/             # Gồm provider/mock sẵn sàng cho Adapter Pattern
│   │       ├── approval/
│   │       ├── payment/
│   │       ├── report/
│   │       ├── audit/
│   │       ├── notification/
│   │       └── file/
│   └── src/main/resources/
│       └── db/migration/       # Flyway migration scripts (triển khai ở giai đoạn sau)
├── frontend/                   # React + TypeScript + Vite (Feature-based)
│   └── src/
│       ├── app/
│       ├── assets/
│       ├── components/         # common, layout, ui
│       ├── features/           # auth, dashboard, invoices, suppliers, approvals, payments, reports, audit, users, settings
│       ├── hooks/
│       ├── services/api/
│       ├── types/
│       ├── utils/
│       └── styles/
├── database/                   # Tài liệu & ghi chú quản trị cơ sở dữ liệu
├── docs/                       # Tài liệu dự án (srs, architecture, database, api, ui-ux, development)
├── docker/                     # Cấu hình và ghi chú Docker
├── scripts/                    # Script hỗ trợ phát triển/vận hành
├── .env.example                # Biến môi trường mẫu
├── .gitignore
├── docker-compose.yml          # Hạ tầng nền tảng PostgreSQL & MinIO
└── README.md
```

## 5. Chuẩn bị môi trường (cơ bản)

1. **Yêu cầu phần mềm (khi bước vào giai đoạn phát triển):**
   - JDK 21+
   - Node.js 20 LTS+
   - Docker & Docker Compose
2. **Cấu hình biến môi trường:**
   - Sao chép file `.env.example` thành `.env` và điều chỉnh các giá trị phù hợp với môi trường cục bộ.
   - Không commit file `.env` hoặc bất kỳ khóa bí mật / API key thật nào lên Git.
3. **Khởi chạy hạ tầng (ở giai đoạn triển khai):**
   - Tham khảo `docker-compose.yml` và `docker/README.md` để khởi chạy PostgreSQL và MinIO khi bắt đầu phát triển.
