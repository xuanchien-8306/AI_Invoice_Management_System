# Báo Cáo Tiến Độ Phát Triển — AI Invoice Management System

Tài liệu này theo dõi tiến độ triển khai thực tế của dự án **AI Invoice Management System (AIMS)** theo kiến trúc **Modular Monolith** (Spring Boot 3.4 + React TS + PostgreSQL 16 + MinIO).

---

## Giai đoạn 1: Frontend Stitch UI + Backend Foundation + Database Migration + Auth/RBAC

- **Trạng thái:** Hoàn thành & đã xác minh trên PostgreSQL 16 thực tế.
- **Commit:** `af1a3c0` (Frontend 18 màn hình Stitch), `d19561a` (Backend Foundation, Gradle Wrapper 8.12.1, Flyway `V1–V6`, Auth JWT/Refresh Rotation & User RBAC).

---

## Giai đoạn 2: Settings + Supplier Management (Hoàn thành — 30/12/2026)

### 1. Chức năng đã hoàn thành

- **Audit Log nền tảng (`com.aims.modules.audit`):**
  - `AuditLog` entity, `AuditLogRepository`, `AuditService` (append-only, chuỗi băm SHA-256 `prev_hash` → `record_hash`, lưu `before_json` / `after_json` dạng `JSONB`).
- **Module Settings (`com.aims.config.settings`):**
  - **Thông tin doanh nghiệp (`company_profile`):** Xem (`All`), cập nhật (`ADMIN`), kiểm tra định dạng MST (10 hoặc 13 ký tự `XXXXXXXXXX-XXX`), email, tháng bắt đầu năm tài chính, bổ sung `contact_email` & `contact_phone` qua migration không phá hủy `V7__add_company_contact_fields.sql`.
  - **Cấu hình hệ thống (`system_configurations`):** Xem (`All`), chỉ cho phép `ADMIN` cập nhật 5 tham số nghiệp vụ hợp lệ (`rounding_tolerance_vnd`, `non_cash_payment_threshold_vnd`, `due_reminder_days`, `monthly_ai_budget_usd`, `monthly_ai_call_limit`), kiểm tra chặt kiểu dữ liệu (`INT`/`DECIMAL`/`BOOL`) và giá trị không âm.
  - **Thuế suất VAT (`tax_rates`):** Hiển thị danh sách seed, tìm kiếm, lọc, thêm, sửa, quản lý ngày hiệu lực (`effective_from` / `effective_to`), bật/tắt trạng thái áp dụng (`ADMIN`).
  - **Danh mục chi phí (`expense_categories`):** Hiển thị danh mục seed, tìm kiếm, thêm (`ADMIN`/`ACCOUNTANT`), sửa và bật/tắt (`ADMIN`), kiểm tra trùng mã, không xóa cứng.
- **Module Supplier Management (`com.aims.modules.supplier`):**
  - **Danh sách & Chi tiết NCC (`suppliers`):** Tìm kiếm (tên, MST, email), lọc theo trạng thái & loại NCC, sắp xếp, phân trang server-side (`PageResponse`), xem chi tiết kèm danh sách tài khoản ngân hàng.
  - **Thêm / Cập nhật NCC (`ACCOUNTANT`):** Chuẩn hóa MST, bắt buộc MST 10/13 ký tự với doanh nghiệp trong nước, chống trùng lặp `normalized_tax_code` (HTTP `409`).
  - **Trạng thái NCC:** `ACTIVE`/`INACTIVE` (`ACCOUNTANT`/`MANAGER`), `SUSPENDED`/`BLACKLISTED` (chỉ `MANAGER`, bắt buộc lý do ≥ 10 ký tự), cấm xóa cứng.
  - **Tài khoản ngân hàng Maker–Checker (`supplier_bank_accounts`):** Thêm/sửa (`ACCOUNTANT`, mặc định `PENDING_VERIFICATION`, hỗ trợ đánh dấu tài khoản mặc định), xác minh/từ chối (`MANAGER`, kiểm soát nghiêm ngặt **SoD `verified_by ≠ created_by`** ở cả Service và PostgreSQL `CHECK` constraint).
- **Kết nối Frontend với Backend API:**
  - Xây dựng tầng HTTP Client (`apiClient.ts` có tự động refresh JWT), `authApi.ts`, `settingsApi.ts`, `supplierApi.ts`, `AuthContext.tsx` và `LoginPage.tsx` (bám sát Design System `#2563EB` / `#F8FAFC` / `#FFFFFF` / `Inter`).
  - Kết nối trực tiếp `SettingsPage`, `SuppliersListPage`, `SupplierFormPage`, `SupplierDetailPage` với Backend PostgreSQL, đầy đủ trạng thái `loading`, `empty`, `error`, `success`, validation tiếng Việt và hộp thoại xác nhận.

### 2. Chức năng chưa triển khai (thuộc các giai đoạn sau)
- Chưa chuyển sang **Invoice Management**, **MinIO File Upload API**, **Mock AI / OCR Extraction**, **Reconciliation Rule Engine**, **Approval Workflow**, **Payment** và **Reporting API** (các màn hình Frontend tương ứng tạm giữ Mock Data cho tới giai đoạn của từng module).

### 3. API đã xây dựng (Giai đoạn 2)
- `GET / PUT /api/v1/company-profile`
- `GET /api/v1/configurations`, `PUT /api/v1/configurations/{key}`
- `GET / POST /api/v1/tax-rates`, `PUT /api/v1/tax-rates/{code}`, `PATCH /api/v1/tax-rates/{code}/status`
- `GET / POST /api/v1/expense-categories`, `PUT /api/v1/expense-categories/{id}`, `PATCH /api/v1/expense-categories/{id}/status`
- `GET / POST /api/v1/suppliers`, `GET / PUT /api/v1/suppliers/{id}`, `PATCH /api/v1/suppliers/{id}/status`
- `GET / POST /api/v1/suppliers/{supplierId}/bank-accounts`, `PUT /api/v1/supplier-bank-accounts/{bankId}`, `PATCH /api/v1/supplier-bank-accounts/{bankId}/verify`

### 4. Database & Dữ liệu mẫu
- **Bảng đã sử dụng:** `company_profile`, `system_configurations`, `tax_rates`, `expense_categories`, `suppliers`, `supplier_bank_accounts`, `audit_logs`.
- **Migration mới:** `V7__add_company_contact_fields.sql` (chỉ thêm cột `contact_email`, `contact_phone`, không sửa `V1–V6`, không mất dữ liệu cũ).
- **Dữ liệu mẫu (`dev` profile):** 2 nhà cung cấp tổng hợp gắn nhãn `[Demo]` (`0100000001`, `0100000002`) cùng 2 STK mẫu (1 `VERIFIED`, 1 `PENDING_VERIFICATION`) — không chứa dữ liệu doanh nghiệp/cá nhân thật.

### 5. Kết quả kiểm thử
- **Backend Unit + Integration Tests (PostgreSQL 16 `aims_test` + Flyway `V1–V7` + `ddl-auto=validate`):** **15/15 PASSED** (`SettingsServiceUnitTest` 4/4, `SupplierServiceUnitTest` 4/4, `AuthAndRbacIntegrationTest` 5/5, `SettingsAndSupplierIntegrationTest` 2/2).
- **Live PostgreSQL (`aims_db`) & API:** Flyway `V1–V7` 7/7 `success = t`, toàn bộ API Settings & Supplier phản hồi đúng dữ liệu từ DB.
- **Frontend Production Build:** `tsc -b && vite build` đạt (0 lỗi TypeScript).
