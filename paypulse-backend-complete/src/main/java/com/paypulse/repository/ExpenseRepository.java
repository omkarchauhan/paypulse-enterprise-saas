package com.paypulse.repository;

import com.paypulse.model.Expense;
import com.paypulse.model.ExpenseStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface ExpenseRepository extends JpaRepository<Expense, Long> {

    @Query("SELECT e FROM Expense e WHERE " +
           "e.companyCode = :companyCode AND " +
           "(:email = '' OR e.employeeEmail = :email) AND " +
           "(:status IS NULL OR e.status = :status) AND " +
           "(:department = '' OR e.department = :department) AND " +
           "(:search = '' OR LOWER(e.employeeName) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "OR LOWER(e.category) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "OR LOWER(e.description) LIKE LOWER(CONCAT('%', :search, '%')))")
    Page<Expense> searchExpenses(
            @Param("companyCode") String companyCode,
            @Param("email") String email,
            @Param("status") ExpenseStatus status,
            @Param("department") String department,
            @Param("search") String search,
            Pageable pageable);

    List<Expense> findByCompanyCode(String companyCode);

    List<Expense> findByCompanyCodeAndEmployeeEmail(String companyCode, String email);
}
