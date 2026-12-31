package com.aims.modules.ai;

import com.aims.modules.ai.provider.AiExtractionProvider.AiProviderOutput;
import com.aims.modules.ai.provider.AiExtractionProvider.AiProviderRequest;
import com.aims.modules.ai.provider.AiExtractionProvider.FileDescriptor;
import com.aims.modules.ai.provider.AiProviderException;
import com.aims.modules.ai.provider.MockAiExtractionProvider;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MockAiExtractionProviderUnitTest {

    private final MockAiExtractionProvider provider = new MockAiExtractionProvider();

    private AiProviderRequest req(String filename, String scenario) {
        return new AiProviderRequest(
                UUID.randomUUID(),
                List.of(new FileDescriptor(UUID.randomUUID(), filename, "application/pdf", 2, "abc123")),
                scenario,
                "Công ty Mẫu AIMS",
                "0109988776"
        );
    }

    @Test
    void completeValidScenarioReturnsStructuredMultiVatDataAndSimulatedFlag() {
        AiProviderOutput out = provider.extract(req("invoice.pdf", "COMPLETE_VALID"));
        assertThat(out.simulated()).isTrue();
        assertThat(out.provider()).isEqualTo("MOCK_AI");
        assertThat(out.legalNotice()).contains("GIẢ LẬP");
        assertThat(out.normalizedData().items()).hasSize(2);
        assertThat(out.normalizedData().totalAmount()).isEqualByComparingTo("27300000.00");
        assertThat(out.avgConfidence()).isBetween(BigDecimal.ZERO, BigDecimal.ONE);
        assertThat(out.confidenceMap()).allSatisfy((k, v) ->
                assertThat(v.score()).isBetween(BigDecimal.ZERO, BigDecimal.ONE)
        );
    }

    @Test
    void missingTaxCodeAndMissingDateAndInvalidDateScenariosWork() {
        AiProviderOutput missingTax = provider.extract(req("a.pdf", "MISSING_TAX_CODE"));
        assertThat(missingTax.normalizedData().sellerTaxCode()).isNull();
        assertThat(missingTax.confidenceMap().get("sellerTaxCode").score()).isEqualByComparingTo("0.000");
        assertThat(missingTax.imageQualityWarnings()).contains("POSSIBLE_BLUR");

        AiProviderOutput missingDate = provider.extract(req("b.pdf", "MISSING_ISSUE_DATE"));
        assertThat(missingDate.normalizedData().issueDate()).isNull();
        assertThat(missingDate.confidenceMap().get("issueDate").score()).isEqualByComparingTo("0.000");

        AiProviderOutput invalidDate = provider.extract(req("c.pdf", "INVALID_DATE_FORMAT"));
        assertThat(invalidDate.normalizedData().issueDate()).isEqualTo("31/13/2026");
        assertThat(invalidDate.confidenceMap().get("issueDate").score()).isLessThan(new BigDecimal("0.500"));
    }

    @Test
    void totalMismatchInvalidTaxRateMultiLineAndSupplierMismatchScenariosWork() {
        AiProviderOutput mismatch = provider.extract(req("d.pdf", "TOTAL_MISMATCH"));
        assertThat(mismatch.normalizedData().totalAmount()).isEqualByComparingTo("11150000.00");

        AiProviderOutput badTax = provider.extract(req("e.pdf", "INVALID_TAX_RATE"));
        assertThat(badTax.normalizedData().items().get(0).taxRateCode()).isEqualTo("VAT_12");

        AiProviderOutput multiVat = provider.extract(req("f.pdf", "MULTI_LINE_MULTI_VAT"));
        assertThat(multiVat.normalizedData().items()).hasSize(4);
        assertThat(multiVat.normalizedData().items().stream().map(i -> i.taxRateCode()).distinct().count()).isEqualTo(4);

        AiProviderOutput supMismatch = provider.extract(req("g.pdf", "SUPPLIER_MISMATCH"));
        assertThat(supMismatch.normalizedData().sellerTaxCode()).isEqualTo("0999888777");
        assertThat(supMismatch.confidenceMap().get("sellerBankAccount").score()).isLessThan(new BigDecimal("0.850"));
    }

    @Test
    void simulateFailureThrowsAiProviderException() {
        assertThatThrownBy(() -> provider.extract(req("fail.pdf", "SIMULATE_FAILURE")))
                .isInstanceOf(AiProviderException.class)
                .hasMessageContaining("Giả lập lỗi");
    }
}
