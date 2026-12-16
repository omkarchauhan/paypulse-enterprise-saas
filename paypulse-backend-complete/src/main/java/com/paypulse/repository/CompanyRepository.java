package com.paypulse.repository;

import com.paypulse.model.Company;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface CompanyRepository extends JpaRepository<Company, Long> {
    Optional<Company> findByInviteCode(String inviteCode);
    Optional<Company> findByInviteCodeIgnoreCase(String inviteCode);
    boolean existsByInviteCode(String inviteCode);
}
