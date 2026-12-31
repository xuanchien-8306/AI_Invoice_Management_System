package com.aims.modules.ai.provider;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Deterministic Mock AI implementation of {@link AiExtractionProvider} for development, testing, and demo.
 * Explicitly flagged as simulated — does NOT perform real OCR or call external AI APIs.
 */
@Component
public class MockAiExtractionProvider implements AiExtractionProvider {

    public static final String PROVIDER_CODE = "MOCK_AI";
    public static final String MODEL_NAME = "mock-vn-invoice-v1";
    public static final String PROMPT_VERSION = "v1.0-mock-deterministic";
    public static final String SIMULATED_LEGAL_NOTICE =
            "Dữ liệu trích xuất GIẢ LẬP (Mock AI) phục vụ phát triển và kiểm thử — KHÔNG phải kết quả OCR thực tế. "
                    + "Kế toán chịu trách nhiệm kiểm tra đối chiếu với chứng từ gốc và xác nhận.";

    @Override
    public String getProviderCode() {
        return PROVIDER_CODE;
    }

    @Override
    public String getModelName() {
        return MODEL_NAME;
    }

    @Override
    public String getPromptVersion() {
        return PROMPT_VERSION;
    }

    @Override
    public boolean isSimulated() {
        return true;
    }

    @Override
    public AiProviderOutput extract(AiProviderRequest request) {
        long startNs = System.nanoTime();
        String scenario = resolveScenario(request);

        if ("SIMULATE_FAILURE".equals(scenario)) {
            throw new AiProviderException(
                    "MOCK_AI_SIMULATED_FAILURE",
                    503,
                    "Giả lập lỗi kết nối dịch vụ AI (Mock AI). Dữ liệu hóa đơn hiện tại vẫn được giữ nguyên."
            );
        }

        int suffixNum = Math.abs(request.invoiceId().hashCode() % 9000) + 1000;
        String invNumber = String.format("%08d", suffixNum);
        String today = LocalDate.now().minusDays(2).toString();
        String due = LocalDate.now().plusDays(15).toString();
        String buyerName = request.companyLegalName() != null && !request.companyLegalName().isBlank()
                ? request.companyLegalName()
                : "Công ty Mẫu AIMS";
        String buyerTax = request.companyTaxCode() != null && !request.companyTaxCode().isBlank()
                ? request.companyTaxCode()
                : "0109988776";

        int totalPages = request.files().stream().mapToInt(f -> Math.max(1, f.pageCount())).sum();
        if (totalPages <= 0) totalPages = 1;

        List<String> warnings = new ArrayList<>();
        warnings.add("MOCK_AI_SIMULATED_RESULT");

        Map<String, ConfidenceEntry> confidence = new LinkedHashMap<>();
        ExtractedInvoiceData data;

        switch (scenario) {
            case "MISSING_TAX_CODE" -> {
                warnings.add("POSSIBLE_BLUR");
                List<ExtractedItemData> items = List.of(
                        item(1, "Giấy in A4 Double A 80gsm (Demo)", "Thùng", bd("10"), bd("450000"), bd("0"), bd("4500000"), "VAT_8", bd("360000"), bd("4860000"))
                );
                data = new ExtractedInvoiceData(
                        "1C26TAA", invNumber, today, due,
                        "Công ty TNHH Văn phòng phẩm Demo AIMS", null,
                        "Số 12 Phố Mẫu, Quận Cầu Giấy, Hà Nội", "19030000000001",
                        buyerName, buyerTax, "VND",
                        bd("4500000.00"), bd("360000.00"), bd("4860000.00"),
                        "Bốn triệu tám trăm sáu mươi nghìn đồng", items
                );
                populateStandardConfidence(confidence, 1);
                confidence.put("sellerTaxCode", new ConfidenceEntry(bd("0.000"), null));
                confidence.put("sellerName", new ConfidenceEntry(bd("0.780"), 1));
            }
            case "MISSING_ISSUE_DATE" -> {
                warnings.add("LOW_RESOLUTION");
                List<ExtractedItemData> items = List.of(
                        item(1, "Dịch vụ lưu trữ máy chủ tháng 12 (Demo)", "Tháng", bd("1"), bd("8000000"), bd("0"), bd("8000000"), "VAT_10", bd("800000"), bd("8800000"))
                );
                data = new ExtractedInvoiceData(
                        "1C26TBB", invNumber, null, due,
                        "Công ty CP Hạ tầng Cloud Demo", "0101234567",
                        "Tầng 5 Tòa nhà Mẫu, Quận 1, TP.HCM", "19030000000002",
                        buyerName, buyerTax, "VND",
                        bd("8000000.00"), bd("800000.00"), bd("8800000.00"),
                        "Tám triệu tám trăm nghìn đồng", items
                );
                populateStandardConfidence(confidence, 1);
                confidence.put("issueDate", new ConfidenceEntry(bd("0.000"), null));
            }
            case "INVALID_DATE_FORMAT" -> {
                warnings.add("INVALID_DATE_FORMAT");
                List<ExtractedItemData> items = List.of(
                        item(1, "Cước chuyển phát nhanh nội địa (Demo)", "Lô", bd("5"), bd("600000"), bd("0"), bd("3000000"), "VAT_8", bd("240000"), bd("3240000"))
                );
                data = new ExtractedInvoiceData(
                        "1C26TCC", invNumber, "31/13/2026", null,
                        "Công ty TNHH Logistics Mẫu AIMS", "0301234567",
                        "Số 88 Đường Mẫu, Quận Tân Bình, TP.HCM", "19030000000003",
                        buyerName, buyerTax, "VND",
                        bd("3000000.00"), bd("240000.00"), bd("3240000.00"),
                        "Ba triệu hai trăm bốn mươi nghìn đồng", items
                );
                populateStandardConfidence(confidence, 1);
                confidence.put("issueDate", new ConfidenceEntry(bd("0.350"), 1));
                confidence.put("dueDate", new ConfidenceEntry(bd("0.000"), null));
            }
            case "TOTAL_MISMATCH" -> {
                warnings.add("TOTAL_AMOUNT_DISCREPANCY_DETECTED");
                List<ExtractedItemData> items = List.of(
                        item(1, "Thiết bị mạng Switch 24-Port (Demo)", "Chiếc", bd("2"), bd("5000000"), bd("0"), bd("10000000"), "VAT_10", bd("1000000"), bd("11000000"))
                );
                // Intentionally mismatched totalAmount (+150,000 VND) for testing reconciliation
                data = new ExtractedInvoiceData(
                        "1C26TDD", invNumber, today, due,
                        "Công ty TNHH Thiết bị Mạng Demo", "0102345678",
                        "Số 25 Đường Mẫu, Quận Đống Đa, Hà Nội", "19030000000004",
                        buyerName, buyerTax, "VND",
                        bd("10000000.00"), bd("1000000.00"), bd("11150000.00"),
                        "Mười một triệu một trăm năm mươi nghìn đồng", items
                );
                populateStandardConfidence(confidence, 1);
                confidence.put("totalAmount", new ConfidenceEntry(bd("0.720"), 1));
            }
            case "INVALID_TAX_RATE" -> {
                warnings.add("UNRECOGNIZED_TAX_RATE");
                List<ExtractedItemData> items = List.of(
                        item(1, "Dịch vụ tư vấn đặc thù (Demo)", "Gói", bd("1"), bd("12000000"), bd("0"), bd("12000000"), "VAT_12", bd("1440000"), bd("13440000"))
                );
                data = new ExtractedInvoiceData(
                        "1C26TEE", invNumber, today, due,
                        "Công ty TNHH Tư vấn Mẫu AIMS", "0103456789",
                        "Số 40 Phố Mẫu, Quận Hoàn Kiếm, Hà Nội", "19030000000005",
                        buyerName, buyerTax, "VND",
                        bd("12000000.00"), bd("1440000.00"), bd("13440000.00"),
                        "Mười ba triệu bốn trăm bốn mươi nghìn đồng", items
                );
                populateStandardConfidence(confidence, 1);
                confidence.put("vatAmount", new ConfidenceEntry(bd("0.640"), 1));
            }
            case "MULTI_LINE_MULTI_VAT" -> {
                List<ExtractedItemData> items = List.of(
                        item(1, "Nước tinh khiết đóng bình 20L (Demo)", "Bình", bd("20"), bd("50000"), bd("0"), bd("1000000"), "VAT_5", bd("50000"), bd("1050000")),
                        item(2, "Máy in laser văn phòng (Demo)", "Chiếc", bd("2"), bd("5000000"), bd("0"), bd("10000000"), "VAT_8", bd("800000"), bd("10800000")),
                        item(3, "Dịch vụ cài đặt & bảo trì năm (Demo)", "Gói", bd("1"), bd("15000000"), bd("0"), bd("15000000"), "VAT_10", bd("1500000"), bd("16500000")),
                        item(4, "Phần mềm bản quyền nội bộ (Demo)", "Bản quyền", bd("1"), bd("4000000"), bd("0"), bd("4000000"), "KCT", bd("0"), bd("4000000"))
                );
                data = new ExtractedInvoiceData(
                        "1C26TMV", invNumber, today, due,
                        "Công ty CP Giải pháp Văn phòng Đa Thuế Demo", "0108456789",
                        "Số 100 Đường Mẫu, Quận Nam Từ Liêm, Hà Nội", "19034567890011",
                        buyerName, buyerTax, "VND",
                        bd("30000000.00"), bd("2350000.00"), bd("32350000.00"),
                        "Ba mươi hai triệu ba trăm năm mươi nghìn đồng", items
                );
                populateStandardConfidence(confidence, totalPages);
                confidence.put("sellerBankAccount", new ConfidenceEntry(bd("0.880"), 1));
            }
            case "SUPPLIER_MISMATCH" -> {
                warnings.add("SUPPLIER_INFO_LOW_CONFIDENCE");
                List<ExtractedItemData> items = List.of(
                        item(1, "Dịch vụ quảng cáo trực tuyến (Demo)", "Chiến dịch", bd("1"), bd("15000000"), bd("0"), bd("15000000"), "VAT_10", bd("1500000"), bd("16500000"))
                );
                data = new ExtractedInvoiceData(
                        "1C26TSM", invNumber, today, due,
                        "Công ty TNHH Truyền thông Lệch Hồ Sơ Demo", "0999888777",
                        "Địa chỉ chưa khớp hồ sơ nhà cung cấp", "99998888777766",
                        buyerName, buyerTax, "VND",
                        bd("15000000.00"), bd("1500000.00"), bd("16500000.00"),
                        "Mười sáu triệu năm trăm nghìn đồng", items
                );
                populateStandardConfidence(confidence, 1);
                confidence.put("sellerName", new ConfidenceEntry(bd("0.710"), 1));
                confidence.put("sellerBankAccount", new ConfidenceEntry(bd("0.680"), 1));
            }
            default -> {
                scenario = "COMPLETE_VALID";
                List<ExtractedItemData> items = List.of(
                        item(1, "Máy in laser văn phòng HP Demo", "Chiếc", bd("2"), bd("5000000"), bd("0"), bd("10000000"), "VAT_8", bd("800000"), bd("10800000")),
                        item(2, "Dịch vụ lắp đặt & bảo trì định kỳ (Demo)", "Gói", bd("1"), bd("15000000"), bd("0"), bd("15000000"), "VAT_10", bd("1500000"), bd("16500000"))
                );
                data = new ExtractedInvoiceData(
                        "1C26TAA", invNumber, today, due,
                        "Công ty TNHH Thiết bị Văn phòng Minh Anh Demo", "0108456789",
                        "Số 18 Đường Mẫu, Quận Thanh Xuân, Hà Nội", "19034567890011",
                        buyerName, buyerTax, "VND",
                        bd("25000000.00"), bd("2300000.00"), bd("27300000.00"),
                        "Hai mươi bảy triệu ba trăm nghìn đồng chẵn", items
                );
                populateStandardConfidence(confidence, totalPages);
            }
        }

        BigDecimal avgConfidence = computeAvgConfidence(confidence);
        int processingMs = (int) Math.max(15, (System.nanoTime() - startNs) / 1_000_000L + 35);

        Map<String, Object> rawPayload = new LinkedHashMap<>();
        rawPayload.put("simulated", true);
        rawPayload.put("provider", PROVIDER_CODE);
        rawPayload.put("scenario", scenario);
        rawPayload.put("disclaimer", SIMULATED_LEGAL_NOTICE);
        rawPayload.put("extracted", data);

        return new AiProviderOutput(
                PROVIDER_CODE,
                MODEL_NAME,
                PROMPT_VERSION,
                true,
                scenario,
                rawPayload,
                data,
                confidence,
                avgConfidence,
                warnings,
                totalPages,
                0,
                0,
                BigDecimal.ZERO,
                processingMs,
                SIMULATED_LEGAL_NOTICE
        );
    }

    private String resolveScenario(AiProviderRequest request) {
        if (request.scenarioHint() != null && !request.scenarioHint().isBlank()) {
            return request.scenarioHint().trim().toUpperCase(Locale.ROOT);
        }
        String joinedNames = request.files().stream()
                .map(f -> f.originalFilename() == null ? "" : f.originalFilename().toLowerCase(Locale.ROOT))
                .reduce("", (a, b) -> a + " " + b);
        if (joinedNames.contains("fail")) return "SIMULATE_FAILURE";
        if (joinedNames.contains("missing_tax") || joinedNames.contains("no_tax")) return "MISSING_TAX_CODE";
        if (joinedNames.contains("missing_date")) return "MISSING_ISSUE_DATE";
        if (joinedNames.contains("invalid_date") || joinedNames.contains("bad_date")) return "INVALID_DATE_FORMAT";
        if (joinedNames.contains("mismatch_total") || joinedNames.contains("total_mismatch")) return "TOTAL_MISMATCH";
        if (joinedNames.contains("invalid_tax") || joinedNames.contains("bad_tax")) return "INVALID_TAX_RATE";
        if (joinedNames.contains("multi_vat") || joinedNames.contains("multi_line")) return "MULTI_LINE_MULTI_VAT";
        if (joinedNames.contains("supplier_mismatch")) return "SUPPLIER_MISMATCH";
        return "COMPLETE_VALID";
    }

    private void populateStandardConfidence(Map<String, ConfidenceEntry> map, int totalPages) {
        int lastPage = Math.max(1, totalPages);
        map.put("invoiceSeries", new ConfidenceEntry(bd("0.980"), 1));
        map.put("invoiceNumber", new ConfidenceEntry(bd("0.970"), 1));
        map.put("issueDate", new ConfidenceEntry(bd("0.960"), 1));
        map.put("dueDate", new ConfidenceEntry(bd("0.920"), 1));
        map.put("sellerName", new ConfidenceEntry(bd("0.950"), 1));
        map.put("sellerTaxCode", new ConfidenceEntry(bd("0.990"), 1));
        map.put("sellerAddress", new ConfidenceEntry(bd("0.910"), 1));
        map.put("sellerBankAccount", new ConfidenceEntry(bd("0.930"), 1));
        map.put("buyerName", new ConfidenceEntry(bd("0.960"), 1));
        map.put("buyerTaxCode", new ConfidenceEntry(bd("0.985"), 1));
        map.put("subtotal", new ConfidenceEntry(bd("0.965"), lastPage));
        map.put("vatAmount", new ConfidenceEntry(bd("0.955"), lastPage));
        map.put("totalAmount", new ConfidenceEntry(bd("0.975"), lastPage));
    }

    private BigDecimal computeAvgConfidence(Map<String, ConfidenceEntry> map) {
        if (map.isEmpty()) return BigDecimal.ZERO.setScale(3, RoundingMode.HALF_UP);
        BigDecimal sum = map.values().stream()
                .map(ConfidenceEntry::score)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return sum.divide(BigDecimal.valueOf(map.size()), 3, RoundingMode.HALF_UP);
    }

    private ExtractedItemData item(
            int lineNo,
            String name,
            String unit,
            BigDecimal qty,
            BigDecimal unitPrice,
            BigDecimal discount,
            BigDecimal subtotal,
            String taxCode,
            BigDecimal vat,
            BigDecimal total
    ) {
        return new ExtractedItemData(lineNo, name, unit, qty, unitPrice, discount, subtotal, taxCode, vat, total);
    }

    private BigDecimal bd(String value) {
        return new BigDecimal(value);
    }
}
