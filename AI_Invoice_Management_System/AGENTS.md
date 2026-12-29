# AGENTS.md — Bộ Quy Tắc Làm Việc Cho AI Agent

Tài liệu này quy định bộ quy tắc bắt buộc đối với **Antigravity** và mọi **AI Agent** khi tham gia đọc hiểu, phân tích, thiết kế, viết code, sửa lỗi, kiểm thử, cập nhật tài liệu và quản lý Git cho dự án **AI Invoice Management System**.

Mọi AI Agent phải đọc và tuân thủ nghiêm ngặt toàn bộ tài liệu này trước khi thực hiện bất kỳ thao tác nào trong dự án.

---

## 1. Thông tin tổng quan dự án

- **Tên dự án:** AI Invoice Management System.
- **Mục tiêu:** Xây dựng hệ thống quản lý hóa đơn đầu vào cho doanh nghiệp.
- **Backend:** Java Spring Boot.
- **Frontend:** React + TypeScript.
- **Database:** PostgreSQL.
- **Object Storage:** MinIO.
- **Container:** Docker và Docker Compose.
- **Kiến trúc:** Modular Monolith.
- **Tích hợp AI:** Adapter Pattern để hỗ trợ nhiều AI Provider.

> **Ràng buộc kiến trúc:** Không được tự ý chuyển kiến trúc từ Modular Monolith sang Microservices hoặc thay đổi nền tảng công nghệ đã chốt.

---

## 2. Nguyên tắc kiến trúc

- Backend tổ chức theo từng **module nghiệp vụ độc lập**, có ranh giới trách nhiệm rõ ràng.
- Hạn chế tối đa phụ thuộc chéo giữa các module; khi cần giao tiếp giữa các module phải thông qua ranh giới/service được thiết kế rõ ràng.
- Không đưa toàn bộ logic nghiệp vụ vào `Controller`.
- Tách biệt rõ `Controller`, `Service`, `Repository`, `Entity`, `DTO` và `Mapper` khi phù hợp.
- Frontend tổ chức theo **Feature-based Architecture**.
- Tái sử dụng component chung khi hợp lý, tránh sao chép code trùng lặp.
- Không tạo các lớp abstraction phức tạp khi chưa có nhu cầu thực tế.
- Ưu tiên code dễ đọc, dễ bảo trì và dễ mở rộng.

### Danh sách 11 module nghiệp vụ chuẩn

| STT | Tên module | Phạm vi trách nhiệm chính |
| --- | --- | --- |
| 1 | `auth` | Xác thực, phiên đăng nhập, token và bảo mật truy cập |
| 2 | `user` | Quản lý người dùng, vai trò và phân quyền |
| 3 | `supplier` | Quản lý thông tin nhà cung cấp |
| 4 | `invoice` | Quản lý hóa đơn đầu vào, dòng hóa đơn và vòng đời xử lý |
| 5 | `ai` | Trích xuất dữ liệu hóa đơn thông qua Adapter Pattern |
| 6 | `approval` | Quy trình trình duyệt, phê duyệt và từ chối hóa đơn |
| 7 | `payment` | Quản lý thanh toán hóa đơn nhiều đợt và hủy thanh toán |
| 8 | `report` | Báo cáo, tổng hợp và thống kê dữ liệu nghiệp vụ |
| 9 | `audit` | Nhật ký kiểm toán và truy vết hoạt động hệ thống |
| 10 | `notification` | Thông báo nghiệp vụ cho người dùng |
| 11 | `file` | Quản lý tải lên, lưu trữ và truy xuất tệp hóa đơn qua MinIO |

> **Ràng buộc module:** Không được tự ý thêm, xóa hoặc đổi tên module khi chưa có lý do nghiệp vụ rõ ràng và chưa được người dùng xác nhận.

---

## 3. Quy tắc nghiệp vụ quan trọng

AI Agent phải tuân thủ tuyệt đối các nguyên tắc nghiệp vụ sau:

### 3.1. AI xử lý hóa đơn
- AI chỉ thực hiện trích xuất và đề xuất dữ liệu từ hóa đơn.
- AI **không được** tự quyết định phê duyệt hóa đơn.
- Phải lưu kết quả AI trích xuất, độ tin cậy (confidence score) và lịch sử chỉnh sửa của người dùng theo thiết kế nghiệp vụ.
- Không gắn cứng (hard-couple) một nhà cung cấp AI cụ thể vào nghiệp vụ chính.

### 3.2. AI Provider
- Giai đoạn đầu sử dụng **Mock AI** để phục vụ phát triển và demo.
- Giai đoạn tiếp theo có thể tích hợp **PaddleOCR** chạy local trên CPU.
- Tương lai có thể tích hợp **Gemini** hoặc **OpenAI**.
- Việc thay đổi AI Provider **không được** yêu cầu sửa lại nghiệp vụ chính.

### 3.3. Trạng thái hóa đơn
- Phải phân biệt độc lập 3 nhóm trạng thái:
  1. **Trạng thái xử lý** (processing status).
  2. **Trạng thái phê duyệt** (approval status).
  3. **Trạng thái thanh toán** (payment status).
- Không gộp các trạng thái khác bản chất vào một `enum` duy nhất.
- Không tự ý thay đổi quy tắc chuyển trạng thái đã được thiết kế.

### 3.4. Phê duyệt
- Người tạo hoặc người trình phê duyệt **không được tự phê duyệt** hóa đơn của chính mình.
- Tuân thủ nghiêm ngặt nguyên tắc phân tách nhiệm vụ (**Separation of Duties — SoD**).
- Dữ liệu tài chính đã được phê duyệt phải được bảo vệ theo quy tắc nghiệp vụ, không cho phép chỉnh sửa tùy tiện.
- Mọi thay đổi có ảnh hưởng đến quá trình phê duyệt phải được ghi nhận đầy đủ.

### 3.5. Thanh toán
- Hỗ trợ thanh toán nhiều đợt (partial/multiple payments) theo đúng nghiệp vụ.
- Đặc biệt chú ý xử lý đồng thời (**concurrency**) và tính lũy đẳng (**idempotency**) để tránh thanh toán trùng hoặc sai lệch số tiền còn lại.
- Không xóa lịch sử thanh toán.
- Mọi thao tác hủy thanh toán (**void payment**) phải được ghi nhận vào lịch sử kiểm toán.

### 3.6. Audit Log
- Nhật ký hoạt động phải được bảo vệ, không cho phép chỉnh sửa hoặc xóa tùy tiện.
- Ghi nhận đầy đủ các thao tác quan trọng, thời điểm và người thực hiện.
- Không được bỏ qua việc ghi audit log khi thay đổi nghiệp vụ tài chính hoặc phân quyền.

### 3.7. Quản lý dữ liệu nghiệp vụ
- Không thực hiện **hard delete** đối với dữ liệu nghiệp vụ quan trọng.
- Tuân thủ cơ chế version/revision khi nghiệp vụ yêu cầu.
- Không hardcode thuế suất, ngưỡng phê duyệt hoặc các giá trị có thể thay đổi theo thời gian; các giá trị này phải được quản lý qua cấu hình hoặc dữ liệu nghiệp vụ phù hợp.

---

## 4. Quy tắc Backend

- Sử dụng **Java Spring Boot**, tuân thủ chuẩn code của Java và Spring Boot.
- `Controller` chỉ tiếp nhận request, kiểm tra đầu vào cơ bản và trả về response.
- Toàn bộ business logic phải đặt trong tầng `Service`.
- `Repository` chỉ chịu trách nhiệm truy cập và thao tác dữ liệu.
- Sử dụng `DTO` riêng cho request và response khi phù hợp; không trả trực tiếp `Entity` ra API nếu không phù hợp.
- Luôn validate dữ liệu đầu vào ở Backend.
- Xử lý exception tập trung (Global Exception Handler) với cấu trúc lỗi nhất quán.
- Không viết câu lệnh SQL hoặc truy vấn dữ liệu tùy tiện, thiếu kiểm soát hiệu năng hoặc bảo mật.
- Không để lộ thông tin nhạy cảm trong API response hoặc log hệ thống.
- Tuân thủ **RBAC** và luôn kiểm tra phân quyền ở Backend; không bao giờ chỉ dựa vào việc ẩn/hiện trên giao diện Frontend.

---

## 5. Quy tắc Frontend

- Sử dụng **React** và **TypeScript**, tận dụng type safety đầy đủ.
- Tổ chức mã nguồn theo **Feature-based Architecture**.
- Tách biệt rõ `pages`, `components`, `hooks`, `services` và `types` khi phù hợp.
- Không viết toàn bộ giao diện phức tạp trong một component lớn duy nhất.
- Không hardcode dữ liệu giả vào giao diện thật.
- Không xử lý các quy tắc nghiệp vụ quan trọng chỉ ở Frontend.
- Mọi màn hình và thao tác gọi dữ liệu phải xử lý đầy đủ các trạng thái: `loading`, `success`, `error` và `empty state`.
- Mọi form phải có validation và thông báo lỗi rõ ràng, dễ hiểu bằng tiếng Việt.
- Các thao tác quan trọng phải có bước xác nhận rõ ràng trước khi thực hiện.

---

## 6. Design System và UX

### 6.1. Design System đã chốt

Giao diện toàn hệ thống phải thống nhất theo các thông số sau:

- **Primary:** `#2563EB`
- **Background:** `#F8FAFC`
- **Card:** `#FFFFFF`
- **Text chính:** `#1E293B`
- **Text phụ:** `#64748B`
- **Font chữ:** `Inter`
- **Border radius:** `10–14px`
- **Chiều rộng Sidebar:** khoảng `250px`
- **Spacing:** Khoảng cách giữa các thành phần thoáng, rõ ràng và nhất quán.

> **Ràng buộc giao diện:** Không được tự ý thay đổi Design System khi chưa có yêu cầu từ người dùng.

### 6.2. Nguyên tắc UX

- Toàn bộ giao diện hiển thị sử dụng **tiếng Việt**.
- Ngôn ngữ và bố cục dễ hiểu đối với người dùng doanh nghiệp không có kiến thức kỹ thuật.
- Không nhồi nhét quá nhiều thông tin trên cùng một vùng hiển thị.
- Mỗi khu vực chức năng phải có nút hành động chính (**CTA**) rõ ràng.
- Trạng thái phải hiển thị bằng **chữ kết hợp màu sắc hoặc biểu tượng**, không chỉ dựa vào màu sắc đơn thuần.
- Bảng dữ liệu cần hỗ trợ tìm kiếm, lọc, sắp xếp và phân trang khi phù hợp.
- Bộ lọc phải có nút/khả năng xóa nhanh toàn bộ điều kiện lọc.
- Form phải có nhãn (label), ví dụ/gợi ý và thông báo lỗi cụ thể, dễ hiểu.
- Có `empty state` hướng dẫn người dùng bước thao tác tiếp theo.
- Đảm bảo responsive tốt trên màn hình laptop và màn hình nhỏ.
- Các thao tác quan trọng như thanh toán hoặc thay đổi dữ liệu tài chính phải có hộp thoại xác nhận phù hợp.

---

## 7. Quy tắc Database

- Sử dụng **PostgreSQL**.
- Thiết kế bảng và quan hệ nhất quán với nghiệp vụ.
- Không tự ý tạo mới hoặc thay đổi schema khi chưa phân tích tác động đến dữ liệu và các module liên quan.
- Sử dụng công cụ **migration** để quản lý mọi thay đổi cấu trúc database; không sửa thủ công schema ngoài migration.
- Thiết kế đầy đủ khóa ngoại (foreign key), ràng buộc duy nhất (unique constraint), chỉ mục (index) và kiểm soát `transaction` chặt chẽ.
- Chú ý xử lý **concurrency** (ví dụ optimistic/pessimistic locking tùy nghiệp vụ) khi cập nhật dữ liệu tài chính.
- Không lưu file hóa đơn trực tiếp trong database khi hệ thống đã sử dụng MinIO.
- Không xóa dữ liệu lịch sử quan trọng.

---

## 8. Quy tắc AI và lưu trữ file

### 8.1. Quy tắc tích hợp AI
- Thiết kế theo **Adapter Pattern** với interface/provider abstraction rõ ràng.
- `Mock AI` phải tuân thủ cùng interface để có thể thay thế mượt mà bằng provider thực tế (`PaddleOCR`, `Gemini`, `OpenAI`, ...).
- Không gọi API AI thật khi chưa có yêu cầu rõ ràng từ người dùng.
- Tuyệt đối không đặt API key trong source code.

### 8.2. Quy tắc lưu trữ file với MinIO
- Sử dụng **private bucket** cho toàn bộ tệp hóa đơn.
- Áp dụng phân quyền truy cập file chặt chẽ theo nghiệp vụ.
- Sử dụng **presigned URL** có thời hạn theo thiết kế khi cung cấp quyền xem/tải file.
- Kiểm tra loại file (MIME type/extension), kích thước file và quyền truy cập trước khi lưu hoặc trả file.
- Không để file hóa đơn nhạy cảm ở trạng thái truy cập công khai (public).

---

## 9. Quy tắc bảo mật

- Áp dụng **RBAC** (Role-Based Access Control) nhất quán trên toàn hệ thống.
- Luôn kiểm tra phân quyền ở Backend cho mọi endpoint và thao tác nhạy cảm.
- Không bao giờ lưu mật khẩu dạng plain text (phải hash bằng thuật toán chuẩn an toàn).
- Không hardcode credentials trong mã nguồn hoặc file cấu hình được commit.
- Không đưa API key, token, secret hoặc mật khẩu vào Git.
- Không ghi log dữ liệu hóa đơn nhạy cảm hoặc thông tin bí mật.
- Validate toàn bộ dữ liệu đầu vào ở ranh giới hệ thống.
- Kiểm soát chặt quyền truy cập file hóa đơn.
- Bảo vệ toàn bộ API và các thao tác tài chính trước truy cập trái phép hoặc lặp thao tác.
- Không được bỏ qua các quy tắc **SoD** (Separation of Duties) trong bất kỳ trường hợp nào.

---

## 10. Quy trình làm việc của AI Agent

### 10.1. Các bước bắt buộc cho mỗi task

Trước và trong khi thực hiện mỗi task, AI Agent phải tuân thủ trình tự sau:

1. Đọc lại `AGENTS.md`.
2. Xác định chính xác yêu cầu của người dùng.
3. Xác định các module và phạm vi bị ảnh hưởng.
4. Kiểm tra cấu trúc thư mục và mã nguồn liên quan hiện có.
5. Xác định rõ danh sách các file cần tạo mới hoặc chỉnh sửa.
6. Phân tích tác động đến các module, API, database và tài liệu liên quan.
7. Thực hiện công việc đúng phạm vi đã xác định.
8. Kiểm tra lại toàn bộ các thay đổi đã thực hiện.
9. Báo cáo kết quả rõ ràng, trung thực và đầy đủ cho người dùng.

### 10.2. Nguyên tắc kỷ luật khi thực thi

- Không tự ý mở rộng phạm vi task ngoài yêu cầu.
- Không chỉnh sửa những phần mã nguồn hoặc tài liệu không liên quan.
- Không tự suy diễn yêu cầu nghiệp vụ khi chưa có căn cứ.
- Không tạo file trùng lặp chức năng hoặc trùng cấu trúc đã có.
- Không tự ý thay đổi kiến trúc hệ thống.
- Nếu thiếu thông tin ảnh hưởng đến quyết định thiết kế hoặc nghiệp vụ quan trọng, phải dừng lại và hỏi người dùng.
- Nếu phát hiện mâu thuẫn giữa yêu cầu mới và quy tắc hiện tại (hoặc tài liệu chuẩn), phải nêu rõ và xin xác nhận trước khi thay đổi.

### 10.3. Quy tắc tham chiếu tài liệu dự án

- Trước khi thực hiện task liên quan đến nghiệp vụ, AI Agent phải tham chiếu **SRS** để hiểu đúng yêu cầu đã được thống nhất.
- Trước khi lập kế hoạch hoặc thực hiện công việc theo tiến độ, phải tham chiếu **file Excel kế hoạch và tiến độ dự án**.
- **SRS** là nguồn chuẩn về nghiệp vụ và yêu cầu chức năng.
- **Excel kế hoạch** là nguồn chuẩn về mục tiêu, tính năng, task và thời gian thực hiện.
- Không tự ý thay đổi nội dung SRS hoặc kế hoạch dự án.
- Không tự suy diễn các yêu cầu chưa được tài liệu đề cập.
- Nếu phát hiện yêu cầu mới mâu thuẫn với SRS hoặc kế hoạch, phải nêu rõ điểm khác biệt và hỏi người dùng trước khi thay đổi.
- Không yêu cầu AI Agent đọc lại toàn bộ tài liệu trong mọi task nếu nội dung không liên quan; chỉ cần đọc phần phù hợp với công việc hiện tại.
- Nếu không truy cập được tài liệu cần thiết, phải báo cáo và hỏi người dùng, tuyệt đối không tự đoán nội dung.

Các file tham chiếu nằm tại Git root:

`C:\Users\Admin\Documents\Dự án\AI_Invoice_Management_System`

Danh sách tài liệu tham chiếu:
- `AI_Invoice_Management_System_SRS_v1.0.docx`
- `Ke_hoach_du_an_AI_Invoice_Management_System.xlsx`
- `Tien_do_du_an_AI_Invoice_Management_System.xlsx`

---

## 11. Quy tắc kiểm thử và chất lượng

- Viết test phù hợp với mức độ quan trọng của từng nghiệp vụ.
- Ưu tiên cao nhất cho kiểm thử các nhóm nghiệp vụ cốt lõi:
  - `authentication`
  - `authorization`
  - `invoice`
  - `approval`
  - `payment`
- Kiểm thử cả trường hợp thành công (happy path) và trường hợp thất bại/ngoại lệ (error/edge cases).
- Không sửa test chỉ để làm test pass khi logic nghiệp vụ chưa đúng.
- Không bỏ qua các lỗi hoặc cảnh báo bảo mật.
- Không tuyên bố hoàn thành task nếu chưa thực hiện các bước kiểm tra bắt buộc (trong phạm vi task cho phép).
- Luôn báo cáo rõ test nào đã chạy (kèm kết quả) và test nào chưa chạy (kèm lý do).

---

## 12. Quy tắc tài liệu

- Tài liệu dự án viết bằng **tiếng Việt**, rõ ràng và nhất quán.
- Tên `class`, `method`, `biến`, `package`, endpoint và identifier trong code sử dụng **tiếng Anh** theo convention chuẩn.
- Cập nhật tài liệu tương ứng khi có thay đổi về API, kiến trúc hoặc nghiệp vụ (trong phạm vi được phép).
- Không tự ý chỉnh sửa file **SRS** hoặc file **kế hoạch dự án**.
- Tài liệu **SRS** là nguồn chuẩn về yêu cầu nghiệp vụ.
- Tài liệu **kế hoạch Excel** là nguồn chuẩn về tiến độ thực hiện.
- Nếu phát hiện mâu thuẫn giữa tài liệu chuẩn và yêu cầu mới, phải báo cáo rõ ràng và xin xác nhận từ người dùng.
- Không tự ý thay đổi các yêu cầu đã chốt.

---

## 13. Quy tắc tự động Commit và Push Git

### 13.1. Thông tin repository

- **GitHub repository:** `https://github.com/xuanchien-8306/AI_Invoice_Management_System`
- **Git root chính xác:** `C:\Users\Admin\Documents\Dự án\AI_Invoice_Management_System`

Repository root là **thư mục cha** chứa đồng thời source code và tài liệu dự án:

- Thư mục code: `AI_Invoice_Management_System`
- File: `AI_Invoice_Management_System_SRS_v1.0.docx`
- File: `Ke_hoach_du_an_AI_Invoice_Management_System.xlsx`
- File: `Tien_do_du_an_AI_Invoice_Management_System.xlsx`

> **Lưu ý bắt buộc:** Tuyệt đối không được nhầm Git root với thư mục code con `C:\Users\Admin\Documents\Dự án\AI_Invoice_Management_System\AI_Invoice_Management_System`.

### 13.2. Phạm vi quản lý Git

Repository phải quản lý đầy đủ cả:

- Toàn bộ source code bên trong thư mục `AI_Invoice_Management_System`.
- Các tài liệu Word, Excel, SRS, kế hoạch và tiến độ thuộc dự án nằm ở Git root.
- Các tài liệu dự án liên quan khác nằm trong phạm vi repository.

Không được chỉ quản lý hoặc push riêng thư mục code con.

### 13.3. Quy trình tự động commit và push

Sau mỗi chức năng hoặc nhóm công việc độc lập hoàn thành (trừ khi task hiện tại có yêu cầu rõ ràng không thao tác Git), AI Agent thực hiện đầy đủ 8 bước sau tại Git root:

1. Kiểm tra danh sách thay đổi (`git status`).
2. Kiểm tra nội dung thay đổi (`git diff`).
3. Chạy các kiểm tra liên quan được phép.
4. Xác nhận không có dữ liệu nhạy cảm, credentials hoặc file rác.
5. Stage đúng các file thuộc chức năng vừa hoàn thành.
6. Tạo commit theo đúng quy tắc Conventional Commits.
7. Push lên branch hiện tại.
8. Xác minh kết quả push thực tế.

Không cần chờ người dùng nhắc commit/push sau mỗi chức năng hoàn thành, trừ khi gặp tình huống bất thường hoặc cần xác nhận.

### 13.4. Quy tắc commit

Sử dụng chuẩn **Conventional Commits**:

- `feat:` Thêm chức năng mới.
- `fix:` Sửa lỗi.
- `refactor:` Tái cấu trúc mã nguồn không đổi hành vi nghiệp vụ.
- `test:` Bổ sung hoặc cập nhật kiểm thử.
- `docs:` Cập nhật tài liệu.
- `chore:` Cấu hình, công cụ và bảo trì dự án.

Mỗi chức năng độc lập phải được gom thành một commit riêng, rõ ràng và có ý nghĩa.

### 13.5. Quy tắc staging

- Chỉ stage đúng các file thuộc chức năng hiện tại.
- Không sử dụng `git add .` hoặc `git add -A` một cách tùy tiện.
- Không commit thay đổi đang dở dang của người dùng hoặc của công việc khác.
- Tuyệt đối không commit `.env`, credentials, API key, token hoặc mật khẩu.
- Tuyệt đối không commit dữ liệu hóa đơn thật và thông tin cá nhân nhạy cảm.
- Không commit `node_modules`, build artifacts, cache hoặc file log.
- Không tự ý xóa hoặc ghi đè lịch sử Git.

### 13.6. Quy tắc push

- **Chế độ repository:** Public (theo yêu cầu của người dùng).
- **Remote mặc định:** `origin`.
- **Branch chính:** `main`.
- Ưu tiên push lên branch hiện tại đã được xác định.
- Tuyệt đối **không force-push** (`--force`, `--force-with-lease` khi chưa được yêu cầu rõ).
- Không tự ý đổi remote hoặc đổi branch.
- Không tự tạo repository GitHub mới.
- Nếu remote, branch hoặc quyền truy cập chưa rõ ràng, phải dừng lại và hỏi người dùng.
- Nếu phát sinh conflict hoặc gặp protected branch, phải dừng lại và báo cáo ngay cho người dùng.
- Không sử dụng bất kỳ lệnh nào làm ghi đè hoặc phá hủy lịch sử Git.

### 13.7. Báo cáo sau mỗi lần push

Sau mỗi lần push thành công, AI Agent phải báo cáo đầy đủ 8 thông tin sau:

1. Chức năng đã hoàn thành.
2. Danh sách file đã thay đổi.
3. Kết quả kiểm tra đã thực hiện.
4. Commit message.
5. Commit hash.
6. Branch.
7. Remote.
8. Kết quả push đã được xác minh.

> Không được báo cáo push thành công nếu chưa kiểm tra và xác minh kết quả thực tế từ lệnh Git.

---

## 14. Quy tắc an toàn về phạm vi thao tác

Đây là quy tắc bắt buộc ở mức ưu tiên cao nhất đối với mọi AI Agent:

### 14.1. Phạm vi code

- Khi task liên quan đến phát triển phần mềm, chỉ được phép đọc, tạo, sửa hoặc xóa file bên trong thư mục source code được chỉ định.
- Không tự ý truy cập thư mục cá nhân, thư mục hệ thống, project khác hoặc thư mục anh em.
- Không tự ý thực hiện thao tác bên ngoài workspace.

### 14.2. Ngoại lệ dành cho Git

- **Git root chính xác:**
  `C:\Users\Admin\Documents\Dự án\AI_Invoice_Management_System`
- **Thư mục code nằm bên trong Git root:**
  `C:\Users\Admin\Documents\Dự án\AI_Invoice_Management_System\AI_Invoice_Management_System`
- Khi thực hiện thao tác Git theo **Mục 13**, AI Agent được phép truy cập Git root và các file nằm bên trong repository để kiểm tra trạng thái, stage, commit và push.
- Việc được phép thao tác Git tại Git root **không đồng nghĩa** với việc được phép tự ý chỉnh sửa các tài liệu Word/Excel hoặc file ngoài phạm vi task.
- Chỉ cập nhật tài liệu dự án khi task có yêu cầu rõ ràng.
- Không truy cập bất kỳ thư mục nào nằm ngoài Git root và workspace code được chỉ định, trừ khi người dùng cho phép rõ ràng.
- Không sử dụng ngoại lệ Git để thực hiện các thao tác khác ngoài quản lý Git.

### 14.3. Nguyên tắc an toàn

- Không ghi đè file đã tồn tại khi chưa kiểm tra nội dung hiện có.
- Không sử dụng các lệnh xóa hàng loạt.
- Không tự ý di chuyển hoặc đổi tên file/thư mục dữ liệu.
- Không thực hiện bất kỳ thao tác nào có nguy cơ gây mất dữ liệu.
- Không commit thay đổi ngoài phạm vi task.
- Nếu cần truy cập hoặc chỉnh sửa ngoài phạm vi được phép, phải dừng lại và hỏi người dùng trước khi thực hiện.
