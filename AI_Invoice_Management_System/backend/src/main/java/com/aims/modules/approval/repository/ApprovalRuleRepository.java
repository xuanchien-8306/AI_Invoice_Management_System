package com.aims.modules.approval.repository;

import com.aims.modules.approval.entity.ApprovalRule;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ApprovalRuleRepository extends JpaRepository<ApprovalRule, UUID> {

    List<ApprovalRule> findByActiveTrueOrderByStepOrderAscMinAmountAsc();
}
