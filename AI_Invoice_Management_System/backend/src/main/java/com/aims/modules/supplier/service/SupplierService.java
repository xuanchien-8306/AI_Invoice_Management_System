package com.aims.modules.supplier.service;

import com.aims.common.exception.BusinessException;
import com.aims.modules.audit.service.AuditService;
import com.aims.modules.supplier.dto.SupplierDtos.BankAccountResponse;
import com.aims.modules.supplier.dto.SupplierDtos.PageResponse;
import com.aims.modules.supplier.dto.SupplierDtos.SaveBankAccountRequest;
import com.aims.modules.supplier.dto.SupplierDtos.SaveSupplierRequest;
import com.aims.modules.supplier.dto.SupplierDtos.SupplierDetailResponse;
import com.aims.modules.supplier.dto.SupplierDtos.SupplierSummaryResponse;
import com.aims.modules.supplier.dto.SupplierDtos.UpdateSupplierStatusRequest;
import com.aims.modules.supplier.dto.SupplierDtos.VerifyBankAccountRequest;
import com.aims.modules.supplier.entity.BankVerificationStatus;
import com.aims.modules.supplier.entity.Supplier;
import com.aims.modules.supplier.entity.SupplierBankAccount;
import com.aims.modules.supplier.entity.SupplierStatus;
import com.aims.modules.supplier.entity.SupplierType;
import com.aims.modules.supplier.repository.SupplierBankAccountRepository;
import com.aims.modules.supplier.repository.SupplierRepository;
import com.aims.modules.user.entity.User;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.user.repository.UserRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
public class SupplierService {

    private static final Pattern VN_TAX_CODE_PATTERN = Pattern.compile("^(\\d{10}|\\d{10}-\\d{3})$");

    private final SupplierRepository supplierRepository;
    private final SupplierBankAccountRepository bankAccountRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public SupplierService(
            SupplierRepository supplierRepository,
            SupplierBankAccountRepository bankAccountRepository,
            UserRepository userRepository,
            AuditService auditService
    ) {
        this.supplierRepository = supplierRepository;
        this.bankAccountRepository = bankAccountRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public PageResponse<SupplierSummaryResponse> listSuppliers(
            String query,
            SupplierStatus status,
            SupplierType type,
            Pageable pageable
    ) {
        Specification<Supplier> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("taxCode"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("contactEmail"), "")), pattern)
                ));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (type != null) {
                predicates.add(cb.equal(root.get("supplierType"), type));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Supplier> page = supplierRepository.findAll(spec, pageable);
        List<SupplierSummaryResponse> items = page.getContent().stream()
                .map(s -> SupplierSummaryResponse.from(
                        s,
                        bankAccountRepository.countBySupplierIdAndVerificationStatus(s.getId(), BankVerificationStatus.VERIFIED),
                        bankAccountRepository.countBySupplierIdAndVerificationStatus(s.getId(), BankVerificationStatus.PENDING_VERIFICATION)
                ))
                .toList();

        return new PageResponse<>(items, page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }

    @Transactional(readOnly = true)
    public SupplierDetailResponse getSupplierDetail(UUID id) {
        Supplier supplier = findSupplierOrThrow(id);
        List<SupplierBankAccount> accounts = bankAccountRepository.findBySupplierIdOrderByDefaultAccountDescCreatedAtDesc(id);
        return toDetailResponse(supplier, accounts);
    }

    @Transactional
    public SupplierDetailResponse createSupplier(SaveSupplierRequest req, UUID actorId, String actorRole) {
        String normalizedTax = normalizeAndValidateTaxCode(req.supplierType(), req.taxCode());
        if (normalizedTax != null && supplierRepository.existsByNormalizedTaxCode(normalizedTax)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "TAX_CODE_ALREADY_EXISTS",
                    "Mã số thuế đã tồn tại ở một nhà cung cấp khác: " + normalizedTax
            );
        }

        Supplier supplier = new Supplier();
        applySupplierFields(supplier, req, normalizedTax);
        supplier.setStatus(SupplierStatus.ACTIVE);
        supplier.setCreatedBy(actorId);

        Supplier saved = supplierRepository.save(supplier);
        SupplierDetailResponse response = toDetailResponse(saved, List.of());
        auditService.record("SUPPLIER", saved.getId().toString(), "CREATE_SUPPLIER", false, actorId, actorRole, null, response, null);
        return response;
    }

    @Transactional
    public SupplierDetailResponse updateSupplier(UUID id, SaveSupplierRequest req, UUID actorId, String actorRole) {
        Supplier supplier = findSupplierOrThrow(id);
        String normalizedTax = normalizeAndValidateTaxCode(req.supplierType(), req.taxCode());
        if (normalizedTax != null && supplierRepository.existsByNormalizedTaxCodeAndIdNot(normalizedTax, id)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "TAX_CODE_ALREADY_EXISTS",
                    "Mã số thuế đã tồn tại ở một nhà cung cấp khác: " + normalizedTax
            );
        }

        SupplierSummaryResponse before = SupplierSummaryResponse.from(supplier, 0, 0);
        applySupplierFields(supplier, req, normalizedTax);
        Supplier saved = supplierRepository.save(supplier);
        List<SupplierBankAccount> accounts = bankAccountRepository.findBySupplierIdOrderByDefaultAccountDescCreatedAtDesc(id);
        SupplierDetailResponse response = toDetailResponse(saved, accounts);

        auditService.record("SUPPLIER", id.toString(), "UPDATE_SUPPLIER", false, actorId, actorRole, before, response, null);
        return response;
    }

    @Transactional
    public SupplierDetailResponse updateSupplierStatus(UUID id, UpdateSupplierStatusRequest req, UUID actorId, UserRole actorRole) {
        Supplier supplier = findSupplierOrThrow(id);
        SupplierStatus target = req.status();

        if ((target == SupplierStatus.SUSPENDED || target == SupplierStatus.BLACKLISTED) && actorRole != UserRole.MANAGER) {
            throw new BusinessException(
                    HttpStatus.FORBIDDEN,
                    "MANAGER_ROLE_REQUIRED",
                    "Chỉ Quản lý (MANAGER) mới có quyền đánh dấu nhà cung cấp Tạm khóa hoặc Cảnh báo rủi ro"
            );
        }
        if ((target == SupplierStatus.ACTIVE || target == SupplierStatus.INACTIVE) && actorRole != UserRole.ACCOUNTANT && actorRole != UserRole.MANAGER) {
            throw new BusinessException(
                    HttpStatus.FORBIDDEN,
                    "INSUFFICIENT_PERMISSION",
                    "Bạn không có quyền thay đổi trạng thái nhà cung cấp"
            );
        }
        if ((target == SupplierStatus.SUSPENDED || target == SupplierStatus.BLACKLISTED)
                && (req.reason() == null || req.reason().trim().length() < 10)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "REASON_REQUIRED",
                    "Vui lòng nhập lý do tối thiểu 10 ký tự khi tạm khóa hoặc đưa nhà cung cấp vào danh sách rủi ro"
            );
        }

        SupplierStatus previous = supplier.getStatus();
        supplier.setStatus(target);
        supplier.setStatusReason(trimOrNull(req.reason()));
        Supplier saved = supplierRepository.save(supplier);

        auditService.record(
                "SUPPLIER",
                id.toString(),
                "UPDATE_SUPPLIER_STATUS",
                true,
                actorId,
                actorRole.name(),
                previous.name(),
                target.name(),
                trimOrNull(req.reason())
        );

        List<SupplierBankAccount> accounts = bankAccountRepository.findBySupplierIdOrderByDefaultAccountDescCreatedAtDesc(id);
        return toDetailResponse(saved, accounts);
    }

    @Transactional(readOnly = true)
    public List<BankAccountResponse> listBankAccounts(UUID supplierId) {
        findSupplierOrThrow(supplierId);
        List<SupplierBankAccount> accounts = bankAccountRepository.findBySupplierIdOrderByDefaultAccountDescCreatedAtDesc(supplierId);
        return mapBankAccounts(accounts);
    }

    @Transactional
    public BankAccountResponse addBankAccount(UUID supplierId, SaveBankAccountRequest req, UUID actorId, String actorRole) {
        Supplier supplier = findSupplierOrThrow(supplierId);
        if (supplier.getStatus() == SupplierStatus.INACTIVE) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "SUPPLIER_INACTIVE",
                    "Không thể thêm tài khoản ngân hàng cho nhà cung cấp đã ngừng giao dịch"
            );
        }

        String bankName = req.bankName().trim();
        String accountNumber = req.accountNumber().replaceAll("\\s+", "");
        if (bankAccountRepository.existsBySupplierIdAndBankNameIgnoreCaseAndAccountNumber(supplierId, bankName, accountNumber)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "BANK_ACCOUNT_ALREADY_EXISTS",
                    "Số tài khoản ngân hàng này đã tồn tại cho nhà cung cấp"
            );
        }

        if (req.defaultAccount()) {
            bankAccountRepository.clearDefaultForSupplier(supplierId);
        }

        SupplierBankAccount entity = new SupplierBankAccount();
        entity.setSupplier(supplier);
        entity.setBankName(bankName);
        entity.setBranchName(trimOrNull(req.branchName()));
        entity.setAccountNumber(accountNumber);
        entity.setAccountHolder(req.accountHolder().trim());
        entity.setDefaultAccount(req.defaultAccount());
        entity.setVerificationStatus(BankVerificationStatus.PENDING_VERIFICATION);
        entity.setCreatedBy(actorId);

        SupplierBankAccount saved = bankAccountRepository.save(entity);
        BankAccountResponse resp = mapBankAccounts(List.of(saved)).get(0);
        auditService.record("SUPPLIER_BANK_ACCOUNT", saved.getId().toString(), "ADD_BANK_ACCOUNT", true, actorId, actorRole, null, resp, null);
        return resp;
    }

    @Transactional
    public BankAccountResponse updateBankAccount(UUID bankId, SaveBankAccountRequest req, UUID actorId, String actorRole) {
        SupplierBankAccount entity = bankAccountRepository.findById(bankId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "BANK_ACCOUNT_NOT_FOUND", "Không tìm thấy tài khoản ngân hàng"));

        UUID supplierId = entity.getSupplier().getId();
        String bankName = req.bankName().trim();
        String accountNumber = req.accountNumber().replaceAll("\\s+", "");

        if (bankAccountRepository.existsBySupplierIdAndBankNameIgnoreCaseAndAccountNumberAndIdNot(supplierId, bankName, accountNumber, bankId)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "BANK_ACCOUNT_ALREADY_EXISTS",
                    "Số tài khoản ngân hàng này đã tồn tại cho nhà cung cấp"
            );
        }

        BankAccountResponse before = mapBankAccounts(List.of(entity)).get(0);
        boolean sensitiveChanged = !entity.getBankName().equalsIgnoreCase(bankName)
                || !entity.getAccountNumber().equals(accountNumber)
                || !entity.getAccountHolder().equalsIgnoreCase(req.accountHolder().trim());

        if (req.defaultAccount() && !entity.isDefaultAccount()) {
            bankAccountRepository.clearDefaultForSupplier(supplierId);
        }

        entity.setBankName(bankName);
        entity.setBranchName(trimOrNull(req.branchName()));
        entity.setAccountNumber(accountNumber);
        entity.setAccountHolder(req.accountHolder().trim());
        entity.setDefaultAccount(req.defaultAccount());

        if (sensitiveChanged) {
            entity.setVerificationStatus(BankVerificationStatus.PENDING_VERIFICATION);
            entity.setCreatedBy(actorId);
            entity.setVerifiedBy(null);
            entity.setVerifiedAt(null);
            entity.setRejectionReason(null);
        }

        SupplierBankAccount saved = bankAccountRepository.save(entity);
        BankAccountResponse after = mapBankAccounts(List.of(saved)).get(0);
        auditService.record("SUPPLIER_BANK_ACCOUNT", bankId.toString(), "UPDATE_BANK_ACCOUNT", true, actorId, actorRole, before, after, null);
        return after;
    }

    @Transactional
    public BankAccountResponse verifyBankAccount(UUID bankId, VerifyBankAccountRequest req, UUID actorId, String actorRole) {
        SupplierBankAccount entity = bankAccountRepository.findById(bankId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "BANK_ACCOUNT_NOT_FOUND", "Không tìm thấy tài khoản ngân hàng"));

        if (req.status() != BankVerificationStatus.VERIFIED && req.status() != BankVerificationStatus.REJECTED) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_VERIFICATION_STATUS",
                    "Trạng thái xác minh chỉ chấp nhận VERIFIED hoặc REJECTED"
            );
        }

        // Strict Maker-Checker Separation of Duties (SoD)
        if (entity.getCreatedBy().equals(actorId)) {
            throw new BusinessException(
                    HttpStatus.FORBIDDEN,
                    "SOD_VIOLATION",
                    "Vi phạm phân tách nhiệm vụ (SoD): Người tạo tài khoản ngân hàng không được tự xác minh"
            );
        }

        if (req.status() == BankVerificationStatus.REJECTED && (req.reason() == null || req.reason().trim().length() < 10)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "REASON_REQUIRED",
                    "Vui lòng nhập lý do từ chối tối thiểu 10 ký tự"
            );
        }

        BankVerificationStatus previous = entity.getVerificationStatus();
        entity.setVerificationStatus(req.status());
        entity.setVerifiedBy(actorId);
        entity.setVerifiedAt(Instant.now());
        entity.setRejectionReason(req.status() == BankVerificationStatus.REJECTED ? req.reason().trim() : null);

        SupplierBankAccount saved = bankAccountRepository.save(entity);
        BankAccountResponse resp = mapBankAccounts(List.of(saved)).get(0);
        auditService.record(
                "SUPPLIER_BANK_ACCOUNT",
                bankId.toString(),
                req.status() == BankVerificationStatus.VERIFIED ? "VERIFY_BANK_ACCOUNT" : "REJECT_BANK_ACCOUNT",
                true,
                actorId,
                actorRole,
                previous.name(),
                req.status().name(),
                trimOrNull(req.reason())
        );
        return resp;
    }

    private String normalizeAndValidateTaxCode(SupplierType type, String rawTaxCode) {
        if (rawTaxCode == null || rawTaxCode.isBlank()) {
            if (type == SupplierType.DOMESTIC_ENTERPRISE) {
                throw new BusinessException(
                        HttpStatus.BAD_REQUEST,
                        "TAX_CODE_REQUIRED",
                        "Doanh nghiệp trong nước bắt buộc nhập Mã số thuế (10 chữ số hoặc 13 ký tự dạng XXXXXXXXXX-XXX)"
                );
            }
            return null;
        }
        String normalized = rawTaxCode.trim().replaceAll("\\s+", "");
        if (type != SupplierType.FOREIGN_VENDOR && !VN_TAX_CODE_PATTERN.matcher(normalized).matches()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_TAX_CODE",
                    "Mã số thuế không đúng định dạng (10 chữ số hoặc 13 ký tự dạng XXXXXXXXXX-XXX)"
            );
        }
        return normalized;
    }

    private void applySupplierFields(Supplier supplier, SaveSupplierRequest req, String normalizedTax) {
        supplier.setSupplierType(req.supplierType());
        supplier.setTaxCode(normalizedTax);
        supplier.setNormalizedTaxCode(normalizedTax);
        supplier.setName(req.name().trim());
        supplier.setAddress(trimOrNull(req.address()));
        supplier.setContactName(trimOrNull(req.contactName()));
        supplier.setContactPhone(trimOrNull(req.contactPhone()));
        supplier.setContactEmail(trimOrNull(req.contactEmail()));
        supplier.setDefaultPaymentTermsDays(req.defaultPaymentTermsDays());
    }

    private Supplier findSupplierOrThrow(UUID id) {
        return supplierRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "SUPPLIER_NOT_FOUND", "Không tìm thấy nhà cung cấp"));
    }

    private SupplierDetailResponse toDetailResponse(Supplier s, List<SupplierBankAccount> accounts) {
        return new SupplierDetailResponse(
                s.getId(),
                s.getSupplierType(),
                s.getTaxCode(),
                s.getName(),
                s.getAddress(),
                s.getContactName(),
                s.getContactPhone(),
                s.getContactEmail(),
                s.getDefaultPaymentTermsDays(),
                s.getStatus(),
                s.getStatusReason(),
                mapBankAccounts(accounts),
                s.getCreatedAt(),
                s.getUpdatedAt()
        );
    }

    private List<BankAccountResponse> mapBankAccounts(List<SupplierBankAccount> accounts) {
        Set<UUID> userIds = accounts.stream()
                .flatMap(a -> Stream.of(a.getCreatedBy(), a.getVerifiedBy()))
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<UUID, String> userNames = userIds.isEmpty()
                ? Map.of()
                : userRepository.findAllById(userIds).stream()
                        .collect(Collectors.toMap(User::getId, User::getFullName));

        return accounts.stream()
                .map(a -> BankAccountResponse.from(
                        a,
                        userNames.getOrDefault(a.getCreatedBy(), "Hệ thống"),
                        a.getVerifiedBy() != null ? userNames.getOrDefault(a.getVerifiedBy(), "Quản lý") : null
                ))
                .toList();
    }

    private String trimOrNull(String val) {
        if (val == null || val.isBlank()) return null;
        return val.trim();
    }
}
