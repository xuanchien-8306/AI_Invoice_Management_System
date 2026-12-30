# AI_Invoice_Management_System

Hệ thống quản lý hóa đơn đầu vào doanh nghiệp tích hợp AI (**AI Invoice Management System – AIMS**).

## 1. Mục tiêu dự án

Xây dựng hệ thống quản lý hóa đơn đầu vào cho doanh nghiệp vừa và nhỏ (SME), hỗ trợ toàn trình từ tiếp nhận chứng từ (PDF/ảnh), trích xuất dữ liệu bằng AI, rà soát và đối soát tự động (phát hiện trùng hóa đơn, kiểm tra công thức tài chính/VAT), quy trình phê duyệt có phân tách nhiệm vụ (SoD), ghi nhận thanh toán nhiều đợt, theo dõi công nợ quá hạn, báo cáo tài chính và lưu vết kiểm toán (Audit Log).

> **Trạng thái hiện tại:** Đã hoàn thiện giao diện Frontend (18 màn hình theo thiết kế Google Stitch kết hợp tầng Mock Service) và hạ tầng Docker Compose (PostgreSQL, MinIO). Backend Spring Boot và Database schema đang ở khung khởi tạo, sẵn sàng cho giai đoạn triển khai tiếp theo.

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

## 6. Hướng dẫn chạy dự án

> Mọi lệnh bên dưới được thực hiện từ thư mục source code `AI_Invoice_Management_System/` (chứa `frontend/`, `backend/` và `docker-compose.yml`).

### 6.1. Chạy Frontend (React + TypeScript + Vite)

Frontend hiện đã có thể chạy trực tiếp với dữ liệu mẫu (Mock Service):

```powershell
# Di chuyển vào thư mục frontend
cd frontend

# Cài đặt thư viện (chỉ cần chạy lần đầu hoặc khi package.json thay đổi)
npm install

# Khởi chạy server phát triển (mặc định: http://localhost:5173)
npm run dev
```

Các lệnh Frontend hữu ích khác:

```powershell
# Kiểm tra TypeScript và build bản production (xuất ra thư mục dist/)
npm run build

# Xem trước bản build production cục bộ
npm run preview
```

### 6.2. Khởi chạy hạ tầng PostgreSQL & MinIO (Docker Compose)

```powershell
# 1. Tạo file biến môi trường cục bộ (chỉ cần làm lần đầu, không commit .env)
Copy-Item .env.example .env

# 2. Khởi chạy PostgreSQL và MinIO ở chế độ nền
docker compose up -d

# 3. Kiểm tra trạng thái container
docker compose ps

# 4. Xem log của các dịch vụ
docker compose logs -f

# 5. Dừng các container (giữ nguyên dữ liệu volume)
docker compose down
```

Các cổng truy cập mặc định:
- **PostgreSQL:** `localhost:5432`
- **MinIO S3 API:** `http://localhost:9000`
- **MinIO Console:** `http://localhost:9001`

### 6.3. Chạy Backend (Java Spring Boot + Gradle)

> Lưu ý: Hiện tại `backend/` đang ở cấu trúc khung khởi tạo; các lệnh dưới đây áp dụng khi bắt đầu triển khai mã nguồn Spring Boot.

```powershell
# Di chuyển vào thư mục backend
cd backend

# Chạy ứng dụng Backend (mặc định: http://localhost:8080)
gradle bootRun

# Chạy kiểm thử tự động (JUnit 5)
gradle test

# Build đóng gói ứng dụng
gradle build
```

*(Nếu dự án đã có Gradle Wrapper, có thể thay `gradle` bằng `.\gradlew.bat` trên Windows hoặc `./gradlew` trên macOS/Linux.)*
