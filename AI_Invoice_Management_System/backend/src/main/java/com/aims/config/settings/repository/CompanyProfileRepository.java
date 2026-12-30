package com.aims.config.settings.repository;

import com.aims.config.settings.entity.CompanyProfile;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CompanyProfileRepository extends JpaRepository<CompanyProfile, Short> {
}
