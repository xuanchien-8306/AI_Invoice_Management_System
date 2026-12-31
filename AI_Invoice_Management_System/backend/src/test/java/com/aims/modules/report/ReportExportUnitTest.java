package com.aims.modules.report;

import com.aims.modules.invoice.entity.PaymentStatus;
import com.aims.modules.report.dto.ReportDtos.*;
import com.aims.modules.report.service.ReportExportService;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class ReportExportUnitTest {

    private final ReportExportService exportService = new ReportExportService();

    @Test
    void csvSanitizationPreventsFormulaInjectionAndPreservesUtf8Bom() {
        assertThat(ReportExportService.sanitizeCsvCell("=CMD|' /C calc'!A0")).startsWith("'");
        assertThat(ReportExportService.sanitizeCsvCell("+1+2")).startsWith("'");
        assertThat(ReportExportService.sanitizeCsvCell("-100")).startsWith("'");
        assertThat(ReportExportService.sanitizeCsvCell("@SUM(A1:A2)")).startsWith("'");
        assertThat(ReportExportService.sanitizeCsvCell("Công ty TNHH, A")).isEqualTo("\"Công ty TNHH, A\"");

        ApAgingReportResponse report = sampleAgingReport();
        byte[] csv = exportService.exportApAgingCsv(report);
        // UTF-8 BOM: EF BB BF
        assertThat(csv[0]).isEqualTo((byte) 0xEF);
        assertThat(csv[1]).isEqualTo((byte) 0xBB);
        assertThat(csv[2]).isEqualTo((byte) 0xBF);

        String text = new String(csv, 3, csv.length - 3, StandardCharsets.UTF_8);
        assertThat(text).contains("Ký hiệu");
        assertThat(text).contains("'=EvilSupplier");
        assertThat(text).contains("TỔNG CỘNG");
    }

    @Test
    void xlsxExportProducesValidOpenXmlWorkbookWithSheetAndTotals() throws Exception {
        byte[] xlsx = exportService.exportApAgingXlsx(sampleAgingReport());
        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(xlsx))) {
            assertThat(wb.getNumberOfSheets()).isEqualTo(1);
            assertThat(wb.getSheetName(0)).isEqualTo("CongNo_TuoiNo");
            var sheet = wb.getSheetAt(0);
            assertThat(sheet.getRow(0).getCell(0).getStringCellValue()).isEqualTo("Ký hiệu");
            assertThat(sheet.getRow(1).getCell(7).getNumericCellValue()).isEqualTo(5000000.0);
            assertThat(sheet.getRow(2).getCell(0).getStringCellValue()).isEqualTo("TỔNG CỘNG");
            assertThat(sheet.getRow(2).getCell(7).getNumericCellValue()).isEqualTo(5000000.0);
        }
    }

    private ApAgingReportResponse sampleAgingReport() {
        return new ApAgingReportResponse(
                LocalDate.now(),
                new ApAgingBucketSummary(
                        BigDecimal.ZERO, 0,
                        new BigDecimal("5000000"), 1,
                        BigDecimal.ZERO, 0,
                        BigDecimal.ZERO, 0,
                        BigDecimal.ZERO, 0,
                        new BigDecimal("5000000")
                ),
                List.of(new ApAgingItem(
                        UUID.randomUUID(), "1C26TAA", "0000001", UUID.randomUUID(),
                        "=EvilSupplier", LocalDate.now().minusDays(20), LocalDate.now().minusDays(5),
                        new BigDecimal("10000000"), new BigDecimal("5000000"), new BigDecimal("5000000"),
                        5, "OVERDUE_1_15", PaymentStatus.PARTIALLY_PAID
                ))
        );
    }
}
