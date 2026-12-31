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

---

## Giai đoạn 3: File Management (MinIO) + Invoice Management (Hoàn thành — 31/12/2026)

### 1. Chức năng đã triển khai
- **Backend File Management (`com.aims.modules.file`):**
  - Tích hợp MinIO Java SDK (`io.minio:minio:8.5.17`) với private bucket mặc định (`aims-invoices-private`), không public bucket/object.
  - `FileValidationUtil`: kiểm tra phần mở rộng (`pdf`, `jpg`, `jpeg`, `png`), dung lượng tối đa `20MB` (SRS `FR-INV-01`), **Magic Bytes** chống giả mạo định dạng, chống path traversal tên tệp và tính mã băm **SHA-256** phát hiện trùng tệp.
  - `MinioObjectStorageService` + `FileService`: upload tệp, compensating delete (`deleteObjectQuietly`) khi lưu metadata PostgreSQL thất bại, cấp **Presigned URL 5 phút** (`300s`), kiểm tra `statObject` trước khi ký URL, xử lý lỗi MinIO mất kết nối (`503 STORAGE_UNAVAILABLE`), không lộ credentials/URL nội bộ.
  - RBAC: chỉ `ACCOUNTANT` upload; `ACCOUNTANT`/`MANAGER` xem danh sách & lấy Presigned URL (`ADMIN` bị chặn `403`).
- **Backend Invoice Management (`com.aims.modules.invoice`):**
  - Tái sử dụng đầy đủ bảng `V3` (`invoices`, `invoice_items`, `invoice_tax_summaries`, `invoice_revisions`) — không tạo migration phá vỡ.
  - Tách biệt 3 trục trạng thái độc lập (`ProcessingStatus`, `ApprovalStatus`, `PaymentStatus`) + tính cờ dẫn xuất `overdue`/`overdueDays`.
  - Tính toán tự động tiền trước thuế, VAT theo mức thuế động từ `tax_rates`, tổng hợp `invoice_tax_summaries` theo từng mức thuế, tổng cộng hóa đơn.
  - Khóa lạc quan `@Version` (`409 CONCURRENT_MODIFICATION`), chống trùng số hóa đơn đang hoạt động (`409 DUPLICATE_INVOICE`), chặn chỉnh sửa khi hóa đơn đã `VOIDED`/`PENDING_APPROVAL`/`APPROVED`, xác nhận `VERIFIED` không tự phê duyệt + lưu ảnh chụp `invoice_revisions` + `AuditLog`, hủy `VOIDED` kèm lý do ≥ 10 ký tự (không xóa cứng).
- **Frontend kết nối Backend API:**
  - Cập nhật `apiClient.ts` hỗ trợ `FormData` multipart và tạo `invoiceApi.ts`.
  - Kết nối trực tiếp `InvoicesListPage`, `InvoiceUploadPage`, `InvoiceReviewPage` (xem trước PDF/ảnh qua MinIO Presigned URL 5 phút, đính kèm thêm tệp, thêm/sửa/xóa dòng hàng đa mức VAT, xác nhận `VERIFIED`, hủy `VOIDED` và xem lịch sử phiên bản).

### 2. Backend API đã tạo
- `POST /api/v1/invoices/upload`, `POST /api/v1/invoices/{id}/files`, `GET /api/v1/invoices/{id}/files`, `GET /api/v1/files/{fileId}/presigned-url`
- `POST /api/v1/invoices`, `GET /api/v1/invoices`, `GET /api/v1/invoices/{id}`, `PUT /api/v1/invoices/{id}`, `POST /api/v1/invoices/{id}/verify`, `POST /api/v1/invoices/{id}/void`, `GET /api/v1/invoices/{id}/revisions`

### 3. Kết quả kiểm thử thực tế
- **Backend Unit + Integration Tests trên PostgreSQL 16 (`aims_test`) + Flyway `V1–V7` (`ddl-auto=validate`):** **22/22 PASSED** (`FileValidationAndServiceUnitTest` 6/6, `FileAndInvoiceIntegrationTest` 1/1, `SettingsServiceUnitTest` 4/4, `SupplierServiceUnitTest` 4/4, `AuthAndRbacIntegrationTest` 5/5, `SettingsAndSupplierIntegrationTest` 2/2).
- **MinIO Private Bucket thật (`http://localhost:9000`):**
  - Upload PDF thật: `201 Created`, tự tạo private bucket `aims-invoices-private`.
  - Giả mạo PDF (Magic Bytes sai): `400 Bad Request`.
  - Truy cập URL trần (không chữ ký): `403 Forbidden` (xác nhận không public).
  - Presigned URL `5 phút (300s)`: `ADMIN` bị chặn `403`, file không tồn tại `404`, `MANAGER`/`ACCOUNTANT` nhận `200` và tải về đúng nội dung `%PDF-1.4`.
- **Frontend Build:** `tsc -b && vite build` **ĐẠT** (0 lỗi, 77 modules).

### 4. Lỗi đã phát hiện và xử lý trong quá trình làm
- `InvoiceService.verifyInvoice()` và `voidInvoice()` ban đầu trả về `InvoiceDetailResponse` chụp trước khi lưu `InvoiceRevision` khiến `revisionCount` bị chậm 1 đơn vị → đã sửa gọi lại `getInvoiceDetail(id)` sau `saveRevision()`.


---

## Giai đoạn 4 — AI Extraction (Mock AI) + Reconciliation 3 Lớp (HOÀN THÀNH — 2026-12-31)

### 1. Chức năng đã hoàn thành

- **Backend Module AI Extraction (`com.aims.modules.ai`):**
  - Thiết kế theo **Adapter Pattern** (`AiExtractionProvider` interface + `MockAiExtractionProvider` implementation), đánh dấu rõ kết quả giả lập (`simulated=true`, thông báo pháp lý tiếng Việt) để thay bằng PaddleOCR / Gemini / OpenAI sau này mà không sửa nghiệp vụ chính.
  - Hỗ trợ 9 kịch bản xác định phục vụ kiểm thử & demo: `COMPLETE_VALID`, `MISSING_TAX_CODE`, `MISSING_ISSUE_DATE`, `INVALID_DATE_FORMAT`, `TOTAL_MISMATCH`, `INVALID_TAX_RATE`, `MULTI_LINE_MULTI_VAT`, `SUPPLIER_MISMATCH`, `SIMULATE_FAILURE`.
  - Lưu trữ đầy đủ vào các bảng `ai_extraction_jobs`, `ai_extraction_results` (bất biến theo `attempt_no`), `ai_field_evaluations` (độ chính xác từng trường), `ai_usage_logs` (kiểm soát hạn mức tháng `monthly_ai_call_limit`), và ghi `AuditService`.
  - **Không tự động ghi đè** dữ liệu hóa đơn gốc khi AI trích xuất; chỉ áp dụng khi kế toán xác nhận (`confirmApply=true`), không bao giờ tự động `VERIFIED` hay `APPROVED`.
  - Confidence Score thống nhất trong khoảng `0.000–1.000` (Backend) và hiển thị `%` (Frontend) với phân cấp Tin cậy cao (≥ 85%), Cần kiểm tra (60–84%), Thiếu dữ liệu (< 60% / null).
- **Backend Reconciliation Engine 3 Lớp (`com.aims.modules.invoice.reconciliation`):**
  - **Lớp 1 (`RULE_L1`):** Trùng file SHA-256 (`REC_FILE_DUPLICATE`), Hard Duplicate `(MST bán + Ký hiệu + Số HĐ)` (`REC_INVOICE_DUPLICATE`), sai MST người mua (`REC_BUYER_TAX_CODE_MISMATCH`), sai định dạng MST người bán, thiếu trường bắt buộc, ngày không hợp lệ, thuế suất không hợp lệ, sai lệch công thức dòng hàng/VAT/tổng cộng theo ngưỡng làm tròn `rounding_tolerance_vnd` (≤ 5 VND → `INFO`, > 5 VND → `CRITICAL SOFT_OVERRIDE`).
  - **Lớp 2 (`CROSS_AI_L2`):** NCC không tồn tại, NCC bị `BLACKLISTED`/`INACTIVE`/`SUSPENDED`, tên/MST lệch hồ sơ NCC, STK trên hóa đơn chưa `VERIFIED`, Soft Duplicate (cùng MST bán + ngày lập + tổng tiền), bất thường giá trị (> 2.5x trung bình lịch sử NCC), độ tin cậy AI trường trọng yếu < 85%, chênh lệch giữa số liệu AI và số liệu xác nhận.
  - **Lớp 3 (Human Only):** Hiển thị ghi chú nhắc nhở pháp lý, không tự kết luận hợp pháp/gian lận.
  - Chống tạo cảnh báo trùng lặp khi chạy đối soát lại; tự động `RESOLVED` cảnh báo cũ khi đã sửa dữ liệu gốc; chặn tuyệt đối override `HARD_BLOCK` (`400 HARD_BLOCK_CANNOT_OVERRIDE`), bắt buộc lý do ≥ 10 ký tự cho `SOFT_OVERRIDE`.
  - Tự động chạy lại đối soát qua `InvoiceDataChangedEvent` mỗi khi kế toán lưu hóa đơn hoặc áp dụng dữ liệu AI.
- **Database Migration:** Tái sử dụng 100% 5 bảng trong `V4__init_ai_and_reconciliation.sql`, không cần tạo migration mới; xác minh `ddl-auto=validate` thành công trên PostgreSQL 16.
- **Frontend:**
  - Tạo [aiReconciliationApi.ts](../../frontend/src/services/api/aiReconciliationApi.ts) và [AiAndReconciliationPanel.tsx](../../frontend/src/features/invoices/components/AiAndReconciliationPanel.tsx).
  - Kết nối API thật cho [AiResultPage.tsx](../../frontend/src/features/invoices/pages/AiResultPage.tsx) (bỏ dữ liệu Mock) và tích hợp bảng AI + Đối soát 3 lớp vào màn hình Split-Screen [InvoiceReviewPage.tsx](../../frontend/src/features/invoices/pages/InvoiceReviewPage.tsx).
  - Bổ sung màn hình danh sách cảnh báo đối soát [ReconciliationAlertsPage.tsx](../../frontend/src/features/invoices/pages/ReconciliationAlertsPage.tsx) tại route `/reconciliation` và menu Sidebar.

### 2. API đã triển khai

- `POST /api/v1/invoices/{invoiceId}/ai-extraction` (alias `/retry`) — Yêu cầu trích xuất AI (`ACCOUNTANT`).
- `GET /api/v1/invoices/{invoiceId}/ai-extraction` — Lấy kết quả trích xuất AI mới nhất (`ACCOUNTANT`, `MANAGER`).
- `GET /api/v1/invoices/{invoiceId}/ai-extraction/history` — Lịch sử các lần trích xuất AI (`ACCOUNTANT`, `MANAGER`).
- `GET /api/v1/ai-extraction/jobs/{jobId}` — Kiểm tra trạng thái AI Job (`ACCOUNTANT`, `MANAGER`).
- `POST /api/v1/invoices/{invoiceId}/ai-extraction/evaluate` — Lưu đánh giá độ chính xác trường AI (`ACCOUNTANT`).
- `POST /api/v1/invoices/{invoiceId}/ai-extraction/apply` — Áp dụng dữ liệu AI sau khi kế toán xác nhận (`ACCOUNTANT`).
- `POST /api/v1/invoices/{invoiceId}/reconciliation` (alias `/rerun`) — Chạy đối soát 3 lớp (`ACCOUNTANT`).
- `GET /api/v1/invoices/{invoiceId}/reconciliation` — Xem kết quả đối soát và cảnh báo của hóa đơn (`ACCOUNTANT`, `MANAGER`).
- `GET /api/v1/reconciliation/alerts` — Danh sách cảnh báo đối soát toàn hệ thống có tìm kiếm, lọc, phân trang (`ACCOUNTANT`, `MANAGER`).
- `GET /api/v1/reconciliation/alerts/{alertId}` — Chi tiết cảnh báo đối soát (`ACCOUNTANT`, `MANAGER`).
- `POST /api/v1/reconciliation-alerts/{alertId}/handle` (alias `PATCH /api/v1/reconciliation/alerts/{alertId}/resolve`) — Xử lý cảnh báo `ACKNOWLEDGE` / `OVERRIDE` (`ACCOUNTANT`).

### 3. Kết quả kiểm thử

- **Backend Unit + Integration Tests (PostgreSQL 16 thật `aims_test` + Flyway V1–V7 + `ddl-auto=validate`):** `28/28 PASSED` (`BUILD SUCCESSFUL`), bao gồm `MockAiExtractionProviderUnitTest` (4 tests) và `AiAndReconciliationIntegrationTest` (2 full end-to-end tests: Upload → Mock AI → History/Failure → Evaluate → Apply → 3-Layer Reconciliation → Hard/Soft Duplicate → Rounding Tolerance → Handle Alert & RBAC).
- **Frontend Production Build:** `tsc -b && vite build` — PASS (0 lỗi).

### 4. Công việc tiếp theo

- **Giai đoạn 5:** Approval Workflow (SoD — chống tự phê duyệt, khóa dữ liệu sau duyệt, Revoke Approval) và Payment Management (thanh toán nhiều đợt, Idempotency-Key, khóa bi quan/lạc quan, Void Payment).


---

## Giai đoạn 5 — Approval Workflow (SoD) + Payment Management (HOÀN THÀNH — 2026-12-31)

### 1. Chức năng đã hoàn thành

- **Backend Approval Workflow (`com.aims.modules.approval`):**
  - Đọc quy tắc phê duyệt động theo giá trị hóa đơn và thứ tự bước từ bảng `approval_rules`, lưu đầy đủ từng vòng/bước duyệt trong `approval_steps` (hỗ trợ nhiều cấp duyệt theo cấu hình).
  - **Cổng trình duyệt (`submit`):** Bắt buộc `processing_status = VERIFIED`, chạy lại đối soát 3 lớp và chặn tuyệt đối nếu còn `HARD_BLOCK` (`422 RECONCILIATION_HARD_BLOCK`) hoặc `SOFT_OVERRIDE` chưa giải trình (`422 RECONCILIATION_SOFT_OVERRIDE_REQUIRED`).
  - **Separation of Duties (SoD):** Chặn tuyệt đối tại Backend (`403 SOD_SELF_APPROVAL_FORBIDDEN`) khi `actorId == created_by` hoặc `actorId == submitted_by`.
  - Hỗ trợ `APPROVE`, `REQUEST_REVISION` (lý do ≥ 10 ký tự), `REJECT` (lý do ≥ 10 ký tự), và `REVOKE_APPROVAL` (chỉ `MANAGER`, chỉ khi `APPROVED` và `UNPAID`, lý do ≥ 10 ký tự, trả về `REVISION_REQUESTED`).
  - **Khóa dữ liệu tài chính sau phê duyệt:** Chặn chỉnh sửa hóa đơn (`409 INVOICE_APPROVED_LOCKED`) và chặn áp dụng lại AI (`409 INVOICE_LOCKED`) ở Backend.
  - Lưu ảnh chụp phiên bản (`invoice_revisions` với `SUBMITTED`, `REVISION_RESUBMITTED`, `APPROVED`, `REVOKED`) và ghi `AuditService` mức `HIGH_SENSITIVITY`.
- **Backend Payment Management (`com.aims.modules.payment`):**
  - Hỗ trợ thanh toán toàn bộ hoặc nhiều đợt (`UNPAID` → `PARTIALLY_PAID` → `PAID`), chỉ cho phép với hóa đơn đã `APPROVED`.
  - **Concurrency (Khóa đồng thời):** Dùng Pessimistic Write Lock (`SELECT ... FOR UPDATE` qua `InvoiceRepository.findByIdForUpdate`) kết hợp `@Version` và ràng buộc DB `CHECK (paid_amount <= total_amount)` đảm bảo 2 request thanh toán đồng thời không bao giờ làm vượt số dư hóa đơn.
  - **Idempotency:** Bắt buộc header `Idempotency-Key` (unique constraint ở PostgreSQL); retry cùng key + cùng payload trả `200 OK` (`idempotentReplay=true`) không tạo bản ghi trùng; cùng key nhưng khác payload trả `409 IDEMPOTENCY_KEY_CONFLICT`.
  - **Cảnh báo nghiệp vụ:** Đọc ngưỡng `non_cash_payment_threshold_vnd` từ `system_configurations` (không hardcode); bật `422 PAYMENT_WARNING_CONFIRMATION_REQUIRED` khi thanh toán `CASH` vượt ngưỡng hoặc chuyển khoản vào STK NCC chưa `VERIFIED` nếu chưa xác nhận `confirmWarning=true`.
  - **Void Payment:** Không xóa vật lý; chuyển trạng thái `VOIDED` kèm lý do ≥ 10 ký tự, tự động tính lại `paid_amount`, `remaining_amount`, `payment_status` và ghi `AuditService`.
- **Database Migration:** Tái sử dụng 100% các bảng `approval_rules`, `approval_steps`, `payments` trong `V5__init_approval_payment_audit_notif.sql`, không cần tạo migration mới; xác minh `ddl-auto=validate` trên PostgreSQL 16.
- **Frontend:**
  - Tạo [approvalPaymentApi.ts](../../frontend/src/services/api/approvalPaymentApi.ts).
  - Kết nối API thật (bỏ Mock Store) cho [ApprovalsListPage.tsx](../../frontend/src/features/approvals/pages/ApprovalsListPage.tsx), [ApprovalDetailPage.tsx](../../frontend/src/features/approvals/pages/ApprovalDetailPage.tsx), [PaymentsPage.tsx](../../frontend/src/features/payments/pages/PaymentsPage.tsx), và thêm nút **Trình duyệt hóa đơn** trên [InvoiceReviewPage.tsx](../../frontend/src/features/invoices/pages/InvoiceReviewPage.tsx).

### 2. API đã triển khai

- `POST /api/v1/invoices/{invoiceId}/submit` — Trình duyệt hóa đơn (`ACCOUNTANT`).
- `POST /api/v1/invoices/{invoiceId}/approve` — Phê duyệt hóa đơn có kiểm tra SoD (`MANAGER`).
- `POST /api/v1/invoices/{invoiceId}/request-revision` — Yêu cầu chỉnh sửa (`MANAGER`).
- `POST /api/v1/invoices/{invoiceId}/reject` — Từ chối hóa đơn (`MANAGER`).
- `POST /api/v1/invoices/{invoiceId}/revoke-approval` — Thu hồi phê duyệt khi `UNPAID` (`MANAGER`).
- `GET /api/v1/invoices/{invoiceId}/approvals` — Lịch sử các vòng/bước phê duyệt (`ACCOUNTANT`, `MANAGER`).
- `GET /api/v1/approval-rules` — Danh sách quy tắc phê duyệt đang hoạt động (`ADMIN`, `ACCOUNTANT`, `MANAGER`).
- `POST /api/v1/invoices/{invoiceId}/payments` (Header `Idempotency-Key`) — Ghi nhận thanh toán (`ACCOUNTANT`).
- `GET /api/v1/invoices/{invoiceId}/payments` — Danh sách các đợt thanh toán của hóa đơn (`ACCOUNTANT`, `MANAGER`).
- `GET /api/v1/payments` — Danh sách toàn bộ giao dịch thanh toán có lọc & phân trang (`ACCOUNTANT`, `MANAGER`).
- `POST /api/v1/payments/{paymentId}/void` — Hủy bút toán thanh toán (`ACCOUNTANT`).

### 3. Kết quả kiểm thử

- **Backend Unit + Integration + Concurrency Tests (PostgreSQL 16 thật `aims_test` + Flyway V1–V7 + `ddl-auto=validate`):** `30/30 PASSED` (`BUILD SUCCESSFUL`), gồm `ApprovalAndPaymentIntegrationTest` kiểm thử xuyên suốt: Submit → RBAC → SoD self-approval blocked → Request Revision → Re-submit → Approve → Financial Data Lock → Revoke Approval → Payment Warnings → Multi-Installment 100M (30M + 20M + 50M) → Idempotency Retry & Conflict → Void Payment → **Real 2-Thread Concurrent Payment Pessimistic Lock test** (1 thành công, 1 bị chặn `PAYMENT_EXCEEDS_REMAINING`).
- **Frontend Production Build:** `npx tsc -b && npm run build` — PASS (0 lỗi).

### 4. Công việc tiếp theo

- **Giai đoạn 6:** Dashboard KPI thật, Báo cáo nghiệp vụ (AP Aging, Chi phí, VAT đầu vào, Tổng hợp NCC + xuất Excel/CSV), Nhật ký kiểm toán (Audit Log UI), và Thông báo (Notifications).


---

## Giai đoạn 6 — Dashboard KPI thật, 4 Báo cáo (+ CSV/XLSX), Audit Log UI & Notifications (HOÀN THÀNH — 2026-12-31)

### 1. Chức năng đã hoàn thành

- **Backend Dashboard KPI (`com.aims.modules.report`):**
  - Truy vấn trực tiếp dữ liệu thật từ PostgreSQL (loại trừ hóa đơn `VOIDED`, không cộng trùng các đợt thanh toán).
  - Phân quyền theo vai trò: `ACCOUNTANT` / `MANAGER` nhận phạm vi `FINANCIAL` (tổng hóa đơn, giá trị, chờ xử lý/chờ duyệt/đã duyệt, đã thanh toán/còn nợ, quá hạn, cảnh báo đối soát, biểu đồ tháng, top 5 NCC); `ADMIN` nhận phạm vi `SYSTEM` (người dùng, NCC, lượt gọi AI tháng, cảnh báo mở).
- **Backend 4 Báo cáo nghiệp vụ + Xuất CSV/Excel (`ReportService`, `ReportExportService`):**
  1. **AP Aging (Tuổi nợ phải trả):** phân nhóm `NOT_DUE`, `OVERDUE_1_15`, `OVERDUE_16_30`, `OVERDUE_OVER_30`, `NO_DUE_DATE`, xử lý chính xác hóa đơn thanh toán một phần.
  2. **Báo cáo chi phí:** thống kê trước thuế, VAT, tổng tiền, đã thanh toán, còn nợ theo danh mục chi phí & khoảng ngày.
  3. **Bảng kê VAT đầu vào:** chỉ tổng hợp hóa đơn `APPROVED` và chưa `VOIDED`, đọc trực tiếp từ `invoice_tax_summaries`.
  4. **Báo cáo tổng hợp nhà cung cấp:** số hóa đơn, tổng giá trị, đã trả, còn nợ, số hóa đơn quá hạn theo NCC.
  - **Xuất CSV:** UTF-8 có BOM (`0xEF 0xBB 0xBF`), tiêu đề tiếng Việt, **chống CSV Formula Injection** (`=`, `+`, `-`, `@`, `\t`, `\r`).
  - **Xuất Excel (`.xlsx`):** dùng **Apache POI `poi-ooxml:5.4.0`** tạo workbook `.xlsx` thật với sheet đặt tên rõ ràng, header nổi bật, auto-filter, định dạng số VND (`#,##0`) và dòng tổng cộng.
- **Backend Audit Log Query & Hash Chain Verification (`com.aims.modules.audit`):**
  - Tra cứu phân trang + lọc (`fromDate`, `toDate`, `actorId`, `entityType`, `action`, `sensitivityLevel`, `query`), bảo toàn tuyệt đối tính append-only (không có API sửa/xóa).
  - Kiểm soát RBAC: `ADMIN` & `MANAGER` xem toàn bộ + xuất CSV + xác minh chuỗi băm SHA-256 (`verify-chain`); `ACCOUNTANT` chỉ xem bản ghi của chính mình (`actorId == currentUserId`).
- **Backend In-App Notifications (`com.aims.modules.notification`):**
  - Tái sử dụng bảng `notifications` (`V5`), tích hợp sinh thông báo tự động từ `ApprovalService` (Submit, Approve, Request Revision, Reject, Revoke) và `PaymentService` (Payment Recorded, Void Payment).
  - Kiểm soát quyền sở hữu thông báo (`403` nếu truy cập thông báo của người khác), hỗ trợ đếm chưa đọc, đánh dấu đã đọc và đánh dấu tất cả đã đọc.
- **Database Migration:** Không cần tạo migration mới; tái sử dụng 100% schema `V1–V7` và xác minh `ddl-auto=validate` trên PostgreSQL 16.
- **Frontend:**
  - Tạo [reportingAuditNotificationApi.ts](../../frontend/src/services/api/reportingAuditNotificationApi.ts).
  - Kết nối API thật (bỏ Mock Data) cho [DashboardPage.tsx](../../frontend/src/features/dashboard/pages/DashboardPage.tsx), [ReportsPage.tsx](../../frontend/src/features/reports/pages/ReportsPage.tsx), [AuditLogPage.tsx](../../frontend/src/features/audit/pages/AuditLogPage.tsx), [AppLayout.tsx](../../frontend/src/components/layout/AppLayout.tsx) và [Header.tsx](../../frontend/src/components/layout/Header.tsx) (chuông thông báo polling 30s + badge chưa đọc + điều hướng thẳng đến hóa đơn).

### 2. API mới đã triển khai

- `GET /api/v1/dashboard/summary` — KPI tổng quan theo vai trò (`Authenticated`).
- `GET /api/v1/reports/ap-aging` — Báo cáo tuổi nợ phải trả (`ACCOUNTANT`, `MANAGER`).
- `GET /api/v1/reports/expenses` — Báo cáo chi phí (`ACCOUNTANT`, `MANAGER`).
- `GET /api/v1/reports/input-vat` — Bảng kê VAT đầu vào (`ACCOUNTANT`, `MANAGER`).
- `GET /api/v1/reports/suppliers` — Báo cáo tổng hợp nhà cung cấp (`ACCOUNTANT`, `MANAGER`).
- `GET /api/v1/reports/export?type=...&format=CSV|XLSX` — Xuất CSV (UTF-8 BOM) & Excel `.xlsx` (`ACCOUNTANT`, `MANAGER`).
- `GET /api/v1/audit-logs`, `GET /api/v1/audit-logs/{id}` — Tra cứu Nhật ký kiểm toán (`ADMIN`, `MANAGER`, `ACCOUNTANT` chỉ xem bản ghi của mình).
- `GET /api/v1/audit-logs/verify-chain`, `GET /api/v1/audit-logs/export` — Xác minh chuỗi băm SHA-256 & xuất CSV (`ADMIN`, `MANAGER`).
- `GET /api/v1/notifications`, `GET /api/v1/notifications/unread-count`, `PATCH /api/v1/notifications/{id}/read`, `PATCH /api/v1/notifications/read-all` — Trung tâm thông báo In-App (`Authenticated`).

### 3. Kết quả kiểm thử

- **Backend Unit + Integration Tests (PostgreSQL 16 thật `aims_test` + Flyway V1–V7 + `ddl-auto=validate`):** `33/33 PASSED` (`BUILD SUCCESSFUL`), gồm `ReportExportUnitTest` (2 tests: CSV Formula Injection + UTF-8 BOM + parse ngược `.xlsx` bằng Apache POI) và `DashboardReportsAuditNotificationIntegrationTest` (kiểm thử toàn bộ Dashboard RBAC, 4 báo cáo, xuất CSV/XLSX, Audit Log RBAC + Verify Hash Chain, và Notifications ownership/read-all).
- **Frontend Production Build:** `npx tsc -b && npm run build` — PASS (0 lỗi).

### 4. Công việc tiếp theo

- Tích hợp **PaddleOCR (chạy local trên CPU)** hoặc **Gemini/OpenAI Vision** qua `AiExtractionProvider` Adapter Pattern khi sẵn sàng triển khai OCR thực tế; kiểm thử E2E toàn hệ thống và tối ưu triển khai Docker Compose đầy đủ.


---

## Hoàn thiện Phân quyền (RBAC Menu & Route) & Sửa lỗi tải dữ liệu 4 trang (HOÀN THÀNH — 2026-12-31)

### 1. Nguyên nhân gốc phát hiện được
1. **Sidebar & Routes chưa áp dụng RBAC:** Mọi Role (`ADMIN`, `ACCOUNTANT`, `MANAGER`) đều thấy toàn bộ menu và truy cập trực tiếp được mọi URL, khiến `ADMIN` khi mở `/payments`, `/approvals`, `/reconciliation`, `/invoices`, `/reports` nhận `403 Forbidden` từ Backend và hiển thị lỗi không tải được dữ liệu.
2. **Trùng prefix `/api/v1` trước đó + Tiến trình Backend chạy từ 14:28 (trước Giai đoạn 6):** Trước commit `ea0e814`, `aiReconciliationApi.ts` và `approvalPaymentApi.ts` nối dư `/api/v1` lên `API_BASE_URL` (đã chứa `/api/v1`); đồng thời tiến trình Java đang chạy trên cổng `8080` được khởi động từ `14:28:59` (trước khi có các API Giai đoạn 6 như `/dashboard/summary`) nên cần khởi động lại Backend (`.\run-backend.ps1`) để nạp các endpoint mới nhất.
3. **Refresh Token Race Condition & Safe Retry trong `apiClient.ts`:** Nhiều request song song (`Promise.all`) gặp `401` cùng lúc có thể gọi `/auth/refresh` đồng thời gây xung đột Refresh Token Rotation; chưa khóa retry tự động đối với các request ghi dữ liệu không có `Idempotency-Key`.

### 2. Thay đổi đã thực hiện
- **Phân quyền dùng chung Frontend:**
  - Tạo [rbac.ts](../../frontend/src/features/auth/rbac.ts) và [ProtectedRoute.tsx](../../frontend/src/features/auth/components/ProtectedRoute.tsx) làm nguồn chuẩn duy nhất cho menu & route khớp 100% `@PreAuthorize` ở Backend.
  - Cập nhật [Sidebar.tsx](../../frontend/src/components/layout/Sidebar.tsx), [Header.tsx](../../frontend/src/components/layout/Header.tsx) (ẩn ô tìm hóa đơn với `ADMIN`), và [App.tsx](../../frontend/src/app/App.tsx) (bọc `ProtectedRoute` cho toàn bộ route; `ADMIN` không thấy menu và bị chặn `403` khi nhập trực tiếp `/reports`, `/payments`, `/approvals`, `/reconciliation`, `/invoices`; `ACCOUNTANT`/`MANAGER` không thấy và không vào được `/users`).
- **Xử lý lỗi & Refresh Token an toàn:**
  - Cập nhật [apiClient.ts](../../frontend/src/services/api/apiClient.ts): thêm khóa `refreshInFlight` chống race condition khi refresh token song song, chỉ auto-retry `GET`/`HEAD` hoặc request có `Idempotency-Key`, bổ sung thông báo lỗi tiếng Việt rõ ràng cho `401`/`403`/`404`/`500` và log chẩn đoán an toàn (không log token/mật khẩu).
- **Backend Alias & Kiểm thử RBAC:**
  - Cập nhật [ReconciliationController.java](../../backend/src/main/java/com/aims/modules/invoice/reconciliation/controller/ReconciliationController.java) hỗ trợ đồng thời `/api/v1/reconciliation/alerts` và `/api/v1/reconciliation-alerts`.
  - Bổ sung `rbacMatrixBlocksUnauthorizedRolesAcrossAllCoreEndpoints` trong [DashboardReportsAuditNotificationIntegrationTest.java](../../backend/src/test/java/com/aims/backend/src/test/java/com/aims/modules/report/DashboardReportsAuditNotificationIntegrationTest.java).

### 3. Kết quả kiểm thử
- **Backend Unit + Integration Tests (PostgreSQL 16 thật `aims_test` + Flyway V1–V7 + `ddl-auto=validate`):** `34/34 PASSED` (`BUILD SUCCESSFUL`).
- **Frontend Production Build:** `npx tsc -b && npm run build` — **PASS** (`✓ 84 modules transformed`, 0 lỗi).
