-- V6: Seed Reference Configurations (No real personal data or real invoices)

INSERT INTO company_profile (id, legal_name, tax_code, address, fiscal_year_start_month)
VALUES (1, 'Doanh nghiệp mẫu AIMS (Chưa cấu hình)', '0000000000', 'Vui lòng cập nhật trong Cài đặt hệ thống', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO system_configurations (config_key, config_value, data_type, description) VALUES
    ('rounding_tolerance_vnd', '5', 'INT', 'Ngưỡng dung sai làm tròn tiền thuế/tổng cộng (VND)'),
    ('non_cash_payment_threshold_vnd', '20000000', 'DECIMAL', 'Ngưỡng giá trị hóa đơn cần thanh toán không dùng tiền mặt (VND)'),
    ('due_reminder_days', '3', 'INT', 'Số ngày nhắc trước hạn thanh toán hóa đơn'),
    ('monthly_ai_budget_usd', '150', 'DECIMAL', 'Hạn mức ngân sách gọi AI hàng tháng (USD)'),
    ('monthly_ai_call_limit', '1000', 'INT', 'Giới hạn số lượt trích xuất AI hàng tháng')
ON CONFLICT (config_key) DO NOTHING;

INSERT INTO tax_rates (code, label, rate_percent, is_taxable, is_active) VALUES
    ('VAT_0', 'Thuế GTGT 0%', 0.00, TRUE, TRUE),
    ('VAT_5', 'Thuế GTGT 5%', 5.00, TRUE, TRUE),
    ('VAT_8', 'Thuế GTGT 8%', 8.00, TRUE, TRUE),
    ('VAT_10', 'Thuế GTGT 10%', 10.00, TRUE, TRUE),
    ('KCT', 'Không chịu thuế (KCT)', 0.00, FALSE, TRUE),
    ('KKKNT', 'Không kê khai nộp thuế (KKKNT)', 0.00, FALSE, TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO expense_categories (code, name, description, is_active) VALUES
    ('CP-LOG', 'Vận chuyển & Logistics', 'Cước vận tải, giao nhận và lưu kho', TRUE),
    ('CP-TEL', 'Viễn thông & CNTT', 'Internet, phần mềm, hạ tầng máy chủ', TRUE),
    ('CP-UTI', 'Điện nước & Tiện ích', 'Điện, nước, phí quản lý văn phòng', TRUE),
    ('CP-OFF', 'Văn phòng phẩm', 'Giấy in, dụng cụ văn phòng', TRUE),
    ('CP-MKT', 'Marketing & Quảng cáo', 'Truyền thông, sự kiện, quảng cáo', TRUE),
    ('CP-CON', 'Dịch vụ tư vấn & Pháp lý', 'Kiểm toán, tư vấn thuế, pháp lý', TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO approval_rules (rule_name, min_amount, max_amount, step_order, approver_role, is_active)
VALUES ('Quy trình phê duyệt 1 cấp mặc định (MVP)', 0, NULL, 1, 'MANAGER', TRUE);
