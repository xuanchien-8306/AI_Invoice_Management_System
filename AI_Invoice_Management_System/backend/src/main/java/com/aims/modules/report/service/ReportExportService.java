package com.aims.modules.report.service;

import com.aims.modules.report.dto.ReportDtos.*;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.DataFormat;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * Generates genuine UTF-8 BOM CSV (with CSV Formula Injection protection)
 * and genuine OOXML Excel (.xlsx via Apache POI) for all 4 business reports.
 */
@Service
public class ReportExportService {

    private static final byte[] UTF8_BOM = new byte[]{(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};

    public byte[] exportApAgingCsv(ApAgingReportResponse report) {
        StringBuilder sb = new StringBuilder();
        appendCsvRow(sb, List.of(
                "Ký hiệu", "Số hóa đơn", "Nhà cung cấp", "Ngày lập", "Ngày đến hạn",
                "Tổng tiền (VND)", "Đã thanh toán (VND)", "Còn phải trả (VND)",
                "Số ngày quá hạn", "Nhóm tuổi nợ", "Trạng thái thanh toán"
        ));
        for (ApAgingItem item : report.items()) {
            appendCsvRow(sb, List.of(
                    str(item.invoiceSeries()), str(item.invoiceNumber()), str(item.supplierName()),
                    str(item.issueDate()), str(item.dueDate()),
                    num(item.totalAmount()), num(item.paidAmount()), num(item.remainingAmount()),
                    String.valueOf(item.overdueDays()), str(item.agingBucket()), str(item.paymentStatus())
            ));
        }
        appendCsvRow(sb, List.of(
                "TỔNG CỘNG", "", "", "", "", "", "", num(report.summary().totalRemainingAmount()), "", "", ""
        ));
        return toUtf8BomBytes(sb.toString());
    }

    public byte[] exportApAgingXlsx(ApAgingReportResponse report) {
        List<String> headers = List.of(
                "Ký hiệu", "Số hóa đơn", "Nhà cung cấp", "Ngày lập", "Ngày đến hạn",
                "Tổng tiền (VND)", "Đã thanh toán (VND)", "Còn phải trả (VND)",
                "Số ngày quá hạn", "Nhóm tuổi nợ", "Trạng thái TT"
        );
        List<List<Object>> rows = report.items().stream()
                .map(i -> List.<Object>of(
                        str(i.invoiceSeries()), str(i.invoiceNumber()), str(i.supplierName()),
                        str(i.issueDate()), str(i.dueDate()),
                        i.totalAmount(), i.paidAmount(), i.remainingAmount(),
                        i.overdueDays(), str(i.agingBucket()), str(i.paymentStatus())
                ))
                .toList();
        List<Object> totalRow = List.of(
                "TỔNG CỘNG", "", "", "", "", "", "", report.summary().totalRemainingAmount(), "", "", ""
        );
        return buildXlsx("CongNo_TuoiNo", headers, rows, totalRow);
    }

    public byte[] exportExpenseCsv(ExpenseReportResponse report) {
        StringBuilder sb = new StringBuilder();
        appendCsvRow(sb, List.of(
                "Ký hiệu", "Số hóa đơn", "Ngày lập", "Nhà cung cấp", "Danh mục chi phí",
                "Trạng thái duyệt", "Trạng thái TT", "Trước thuế (VND)", "VAT (VND)",
                "Tổng tiền (VND)", "Đã thanh toán (VND)", "Còn phải trả (VND)"
        ));
        for (ExpenseReportItem i : report.items()) {
            appendCsvRow(sb, List.of(
                    str(i.invoiceSeries()), str(i.invoiceNumber()), str(i.issueDate()),
                    str(i.supplierName()), str(i.categoryName()), str(i.approvalStatus()), str(i.paymentStatus()),
                    num(i.subtotal()), num(i.vatAmount()), num(i.totalAmount()),
                    num(i.paidAmount()), num(i.remainingAmount())
            ));
        }
        appendCsvRow(sb, List.of(
                "TỔNG CỘNG", "", "", "", "", "", "",
                num(report.totalSubtotal()), num(report.totalVat()), num(report.totalAmount()),
                num(report.totalPaid()), num(report.totalRemaining())
        ));
        return toUtf8BomBytes(sb.toString());
    }

    public byte[] exportExpenseXlsx(ExpenseReportResponse report) {
        List<String> headers = List.of(
                "Ký hiệu", "Số hóa đơn", "Ngày lập", "Nhà cung cấp", "Danh mục chi phí",
                "Trạng thái duyệt", "Trạng thái TT", "Trước thuế (VND)", "VAT (VND)",
                "Tổng tiền (VND)", "Đã thanh toán (VND)", "Còn phải trả (VND)"
        );
        List<List<Object>> rows = report.items().stream()
                .map(i -> List.<Object>of(
                        str(i.invoiceSeries()), str(i.invoiceNumber()), str(i.issueDate()),
                        str(i.supplierName()), str(i.categoryName()), str(i.approvalStatus()), str(i.paymentStatus()),
                        i.subtotal(), i.vatAmount(), i.totalAmount(), i.paidAmount(), i.remainingAmount()
                ))
                .toList();
        List<Object> totalRow = List.of(
                "TỔNG CỘNG", "", "", "", "", "", "",
                report.totalSubtotal(), report.totalVat(), report.totalAmount(),
                report.totalPaid(), report.totalRemaining()
        );
        return buildXlsx("BaoCao_ChiPhi", headers, rows, totalRow);
    }

    public byte[] exportInputVatCsv(InputVatReportResponse report) {
        StringBuilder sb = new StringBuilder();
        appendCsvRow(sb, List.of(
                "Ký hiệu", "Số hóa đơn", "Ngày lập", "Nhà cung cấp", "MST người bán",
                "Mã thuế suất", "Tên thuế suất", "Giá trị trước thuế (VND)",
                "Tiền thuế GTGT (VND)", "Tổng cộng có thuế (VND)"
        ));
        for (InputVatReportItem i : report.items()) {
            appendCsvRow(sb, List.of(
                    str(i.invoiceSeries()), str(i.invoiceNumber()), str(i.issueDate()),
                    str(i.sellerName()), str(i.sellerTaxCode()),
                    str(i.taxRateCode()), str(i.taxRateLabel()),
                    num(i.taxableAmount()), num(i.vatAmount()), num(i.totalWithVat())
            ));
        }
        appendCsvRow(sb, List.of(
                "TỔNG CỘNG", "", "", "", "", "", "",
                num(report.totalTaxableAmount()), num(report.totalVatAmount()), num(report.totalWithVat())
        ));
        return toUtf8BomBytes(sb.toString());
    }

    public byte[] exportInputVatXlsx(InputVatReportResponse report) {
        List<String> headers = List.of(
                "Ký hiệu", "Số hóa đơn", "Ngày lập", "Nhà cung cấp", "MST người bán",
                "Mã thuế suất", "Tên thuế suất", "Giá trị trước thuế (VND)",
                "Tiền thuế GTGT (VND)", "Tổng cộng có thuế (VND)"
        );
        List<List<Object>> rows = report.items().stream()
                .map(i -> List.<Object>of(
                        str(i.invoiceSeries()), str(i.invoiceNumber()), str(i.issueDate()),
                        str(i.sellerName()), str(i.sellerTaxCode()),
                        str(i.taxRateCode()), str(i.taxRateLabel()),
                        i.taxableAmount(), i.vatAmount(), i.totalWithVat()
                ))
                .toList();
        List<Object> totalRow = List.of(
                "TỔNG CỘNG", "", "", "", "", "", "",
                report.totalTaxableAmount(), report.totalVatAmount(), report.totalWithVat()
        );
        return buildXlsx("BangKe_VAT_DauVao", headers, rows, totalRow);
    }

    public byte[] exportSupplierCsv(SupplierSummaryReportResponse report) {
        StringBuilder sb = new StringBuilder();
        appendCsvRow(sb, List.of(
                "Nhà cung cấp", "Mã số thuế", "Trạng thái", "Số hóa đơn",
                "Tổng giá trị hóa đơn (VND)", "Đã thanh toán (VND)",
                "Còn phải trả (VND)", "Số hóa đơn quá hạn"
        ));
        for (SupplierSummaryItem i : report.items()) {
            appendCsvRow(sb, List.of(
                    str(i.supplierName()), str(i.taxCode()), str(i.status()),
                    String.valueOf(i.invoiceCount()),
                    num(i.totalInvoiced()), num(i.totalPaid()), num(i.totalRemaining()),
                    String.valueOf(i.overdueCount())
            ));
        }
        appendCsvRow(sb, List.of(
                "TỔNG CỘNG", "", "", String.valueOf(report.totalInvoices()),
                num(report.totalInvoiced()), num(report.totalPaid()), num(report.totalRemaining()), ""
        ));
        return toUtf8BomBytes(sb.toString());
    }

    public byte[] exportSupplierXlsx(SupplierSummaryReportResponse report) {
        List<String> headers = List.of(
                "Nhà cung cấp", "Mã số thuế", "Trạng thái", "Số hóa đơn",
                "Tổng giá trị hóa đơn (VND)", "Đã thanh toán (VND)",
                "Còn phải trả (VND)", "Số hóa đơn quá hạn"
        );
        List<List<Object>> rows = report.items().stream()
                .map(i -> List.<Object>of(
                        str(i.supplierName()), str(i.taxCode()), str(i.status()),
                        i.invoiceCount(), i.totalInvoiced(), i.totalPaid(), i.totalRemaining(), i.overdueCount()
                ))
                .toList();
        List<Object> totalRow = List.of(
                "TỔNG CỘNG", "", "", report.totalInvoices(),
                report.totalInvoiced(), report.totalPaid(), report.totalRemaining(), ""
        );
        return buildXlsx("TongHop_NhaCungCap", headers, rows, totalRow);
    }

    // ==================== CSV & XLSX UTILITIES ====================

    public static String sanitizeCsvCell(String raw) {
        if (raw == null) return "";
        String value = raw;
        if (!value.isEmpty()) {
            char first = value.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                value = "'" + value;
            }
        }
        boolean needsQuotes = value.contains(",") || value.contains("\"") || value.contains("\n") || value.contains("\r");
        if (needsQuotes) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }

    public static void appendCsvRow(StringBuilder sb, List<String> cells) {
        for (int i = 0; i < cells.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append(sanitizeCsvCell(cells.get(i)));
        }
        sb.append("\r\n");
    }

    public static byte[] toUtf8BomBytes(String csvContent) {
        byte[] body = csvContent.getBytes(StandardCharsets.UTF_8);
        byte[] out = new byte[UTF8_BOM.length + body.length];
        System.arraycopy(UTF8_BOM, 0, out, 0, UTF8_BOM.length);
        System.arraycopy(body, 0, out, UTF8_BOM.length, body.length);
        return out;
    }

    private byte[] buildXlsx(String sheetName, List<String> headers, List<List<Object>> rows, List<Object> totalRow) {
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet(sheetName);

            Font headerFont = wb.createFont();
            headerFont.setBold(true);
            headerFont.setColor(IndexedColors.WHITE.getIndex());

            CellStyle headerStyle = wb.createCellStyle();
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.ROYAL_BLUE.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            headerStyle.setBorderBottom(BorderStyle.THIN);

            DataFormat fmt = wb.createDataFormat();
            CellStyle currencyStyle = wb.createCellStyle();
            currencyStyle.setDataFormat(fmt.getFormat("#,##0"));

            Font totalFont = wb.createFont();
            totalFont.setBold(true);
            CellStyle totalTextStyle = wb.createCellStyle();
            totalTextStyle.setFont(totalFont);
            totalTextStyle.setBorderTop(BorderStyle.MEDIUM);

            CellStyle totalCurrencyStyle = wb.createCellStyle();
            totalCurrencyStyle.setFont(totalFont);
            totalCurrencyStyle.setDataFormat(fmt.getFormat("#,##0"));
            totalCurrencyStyle.setBorderTop(BorderStyle.MEDIUM);

            Row headerRow = sheet.createRow(0);
            for (int c = 0; c < headers.size(); c++) {
                Cell cell = headerRow.createCell(c);
                cell.setCellValue(headers.get(c));
                cell.setCellStyle(headerStyle);
            }

            int rIdx = 1;
            for (List<Object> rowValues : rows) {
                Row row = sheet.createRow(rIdx++);
                for (int c = 0; c < rowValues.size(); c++) {
                    writeCellValue(row.createCell(c), rowValues.get(c), currencyStyle);
                }
            }

            if (totalRow != null && !totalRow.isEmpty()) {
                Row tRow = sheet.createRow(rIdx);
                for (int c = 0; c < totalRow.size(); c++) {
                    Cell cell = tRow.createCell(c);
                    Object val = totalRow.get(c);
                    if (val instanceof BigDecimal bd) {
                        cell.setCellValue(bd.doubleValue());
                        cell.setCellStyle(totalCurrencyStyle);
                    } else if (val instanceof Number n) {
                        cell.setCellValue(n.doubleValue());
                        cell.setCellStyle(totalCurrencyStyle);
                    } else {
                        cell.setCellValue(val != null ? val.toString() : "");
                        cell.setCellStyle(totalTextStyle);
                    }
                }
            }

            if (!headers.isEmpty()) {
                sheet.setAutoFilter(new CellRangeAddress(0, Math.max(0, rIdx - 1), 0, headers.size() - 1));
                for (int c = 0; c < headers.size(); c++) {
                    sheet.autoSizeColumn(c);
                }
            }

            wb.write(bos);
            return bos.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Không thể xuất file Excel (.xlsx)", ex);
        }
    }

    private void writeCellValue(Cell cell, Object val, CellStyle currencyStyle) {
        if (val == null) {
            cell.setCellValue("");
        } else if (val instanceof BigDecimal bd) {
            cell.setCellValue(bd.doubleValue());
            cell.setCellStyle(currencyStyle);
        } else if (val instanceof Number n) {
            cell.setCellValue(n.doubleValue());
        } else {
            cell.setCellValue(val.toString());
        }
    }

    private String str(Object o) {
        return o == null ? "" : o.toString();
    }

    private String num(BigDecimal bd) {
        return bd == null ? "0" : bd.stripTrailingZeros().toPlainString();
    }
}
