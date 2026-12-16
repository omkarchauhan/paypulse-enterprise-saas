package com.paypulse.repository;

import com.paypulse.model.AppUser;
import com.paypulse.model.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<AppUser, Long> {
    Optional<AppUser> findByEmail(String email);
    boolean existsByEmail(String email);
    List<AppUser> findByCompanyCodeOrderByIdDesc(String companyCode);
    List<AppUser> findByCompanyCodeAndRoleIn(String companyCode, List<Role> roles);
    List<AppUser> findByCompanyCodeAndReportingToEmailIgnoreCaseOrCompanyCodeAndSecondaryApproverEmailIgnoreCase(
            String companyCode1, String reportingToEmail, String companyCode2, String secondaryApproverEmail);
}
