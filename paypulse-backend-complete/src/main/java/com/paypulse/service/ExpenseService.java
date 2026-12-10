package com.paypulse.service;

import com.paypulse.dto.DashboardSummary;
import com.paypulse.model.Expense;
import com.paypulse.model.ExpenseStatus;
import com.paypulse.repository.ExpenseRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.*;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Collectors;

@Service
public class ExpenseService {

    private final ExpenseRepository expenseRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private static final String TOPIC = "expense-events";

    public ExpenseService(ExpenseRepository expenseRepository, KafkaTemplate<String, String> kafkaTemplate) {
        this.expenseRepository = expenseRepository;
        this.kafkaTemplate = kafkaTemplate;
    }

    @CacheEvict(value = {"expensesSummary"}, allEntries = true)
    public Expense submitExpense(Expense expense, String userEmail, String companyCode) {
        expense.setCompanyCode(companyCode);
        expense.setEmployeeEmail(userEmail);
        expense.setStatus(ExpenseStatus.PENDING);
        expense.setCreatedAt(LocalDateTime.now());
        expense.setUpdatedAt(LocalDateTime.now());

        if (expense.getDepartment() == null || expense.getDepartment().isBlank()) {
            expense.setDepartment("ENGINEERING");
        }
        if (expense.getCurrency() == null || expense.getCurrency().isBlank()) {
            expense.setCurrency("INR");
        }

        boolean isHighValue = ("INR".equalsIgnoreCase(expense.getCurrency()) && expense.getAmount() >= 25000) ||
                              (!"INR".equalsIgnoreCase(expense.getCurrency()) && expense.getAmount() >= 500);
        expense.setHighValueFlag(isHighValue);

        Expense saved = expenseRepository.save(expense);
        publishKafkaEvent("CLAIM_SUBMITTED", saved);
        return saved;
    }

    @CacheEvict(value = {"expensesSummary"}, allEntries = true)
    public Expense editEmployeeExpense(Long id, Expense updatedReq, String userEmail, String companyCode) {
        Expense existing = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Expense not found: " + id));

        if (!existing.getCompanyCode().equals(companyCode) || !existing.getEmployeeEmail().equalsIgnoreCase(userEmail)) {
            throw new IllegalArgumentException("Access denied: You can only edit your own claims");
        }
        if (existing.getStatus() != ExpenseStatus.PENDING) {
            throw new IllegalStateException("Claim is already reviewed/escalated and cannot be edited");
        }

        long hoursElapsed = ChronoUnit.HOURS.between(existing.getCreatedAt(), LocalDateTime.now());
        if (hoursElapsed >= 24) {
            throw new IllegalStateException("Edit window expired: Claims cannot be modified after 24 hours");
        }

        existing.setDepartment(updatedReq.getDepartment());
        existing.setCategory(updatedReq.getCategory());
        existing.setCurrency(updatedReq.getCurrency());
        existing.setAmount(updatedReq.getAmount());
        existing.setDescription(updatedReq.getDescription());
        existing.setReceiptRef(updatedReq.getReceiptRef());

        boolean isHighValue = ("INR".equalsIgnoreCase(existing.getCurrency()) && existing.getAmount() >= 25000) ||
                              (!"INR".equalsIgnoreCase(existing.getCurrency()) && existing.getAmount() >= 500);
        existing.setHighValueFlag(isHighValue);
        existing.setUpdatedAt(LocalDateTime.now());

        Expense saved = expenseRepository.save(existing);
        publishKafkaEvent("CLAIM_EDITED", saved);
        return saved;
    }

    public Page<Expense> getExpenses(String companyCode, String email, boolean isManager,
                                     String statusStr, String departmentStr, String search, int page, int size) {
        String filterEmail = isManager ? "" : email;
        ExpenseStatus status = (statusStr != null && !statusStr.isBlank() && !statusStr.equalsIgnoreCase("ALL"))
                ? ExpenseStatus.valueOf(statusStr.toUpperCase())
                : null;
        String department = (departmentStr != null && !departmentStr.isBlank() && !departmentStr.equalsIgnoreCase("ALL"))
                ? departmentStr.toUpperCase()
                : "";
        String cleanSearch = (search != null && !search.isBlank()) ? search.trim() : "";

        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "id"));
        return expenseRepository.searchExpenses(companyCode, filterEmail, status, department, cleanSearch, pageable);
    }

    @Cacheable(value = "expensesSummary", key = "#companyCode + '_' + (#isManager ? 'ALL' : #email)")
    public DashboardSummary getSummary(String companyCode, String email, boolean isManager) {
        List<Expense> list = isManager
                ? expenseRepository.findByCompanyCode(companyCode)
                : expenseRepository.findByCompanyCodeAndEmployeeEmail(companyCode, email);

        long total = list.size();
        long pending = list.stream().filter(e -> e.getStatus() == ExpenseStatus.PENDING || e.getStatus() == ExpenseStatus.PENDING_SENIOR).count();
        long approved = list.stream().filter(e -> e.getStatus() == ExpenseStatus.APPROVED).count();
        long rejected = list.stream().filter(e -> e.getStatus() == ExpenseStatus.REJECTED).count();
        long highValue = list.stream().filter(Expense::isHighValueFlag).count();

        double approvedAmt = list.stream()
                .filter(e -> e.getStatus() == ExpenseStatus.APPROVED)
                .mapToDouble(Expense::getAmount)
                .sum();

        Map<String, Double> breakdown = list.stream()
                .filter(e -> e.getStatus() != ExpenseStatus.REJECTED)
                .collect(Collectors.groupingBy(
                        Expense::getCategory,
                        LinkedHashMap::new,
                        Collectors.summingDouble(Expense::getAmount)
                ));

        return new DashboardSummary(total, pending, approved, rejected, highValue, approvedAmt, breakdown);
    }

    @CacheEvict(value = {"expensesSummary"}, allEntries = true)
    public Expense updateStatus(Long id, String companyCode, String reviewerEmail, boolean isSeniorAdmin, ExpenseStatus decision, String remarks) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Expense not found: " + id));

        if (!expense.getCompanyCode().equals(companyCode)) {
            throw new IllegalArgumentException("Access denied: Expense belongs to another workspace");
        }

        if (decision == ExpenseStatus.REJECTED) {
            expense.setStatus(ExpenseStatus.REJECTED);
            expense.setReviewedBy(reviewerEmail);
            expense.setManagerRemarks(remarks != null && !remarks.isBlank() ? remarks.trim() : "Rejected during audit");
        } else if (decision == ExpenseStatus.APPROVED) {
            if (expense.getStatus() == ExpenseStatus.PENDING && expense.isHighValueFlag() && !isSeniorAdmin) {
                expense.setStatus(ExpenseStatus.PENDING_SENIOR);
                expense.setReviewedBy(reviewerEmail);
                expense.setManagerRemarks("L1 Verified by " + reviewerEmail + " — Escalated for Senior Approval"
                        + (remarks != null && !remarks.isBlank() ? " (" + remarks.trim() + ")" : ""));
            } else if (expense.getStatus() == ExpenseStatus.PENDING_SENIOR && !isSeniorAdmin) {
                throw new IllegalStateException("High-value claim requires Senior Admin final approval");
            } else {
                expense.setStatus(ExpenseStatus.APPROVED);
                expense.setReviewedBy(reviewerEmail);
                expense.setManagerRemarks(remarks != null && !remarks.isBlank() ? remarks.trim() : "Approved for payout");
            }
        }

        expense.setUpdatedAt(LocalDateTime.now());
        Expense updated = expenseRepository.save(expense);
        publishKafkaEvent("CLAIM_" + updated.getStatus().name(), updated);
        return updated;
    }

    public String exportLedgerCsv(String companyCode, String email, boolean isManager) {
        List<Expense> list = isManager
                ? expenseRepository.findByCompanyCode(companyCode)
                : expenseRepository.findByCompanyCodeAndEmployeeEmail(companyCode, email);

        StringBuilder sb = new StringBuilder();
        sb.append("ID,Company,Employee,Email,Department,Category,Currency,Amount,HighValueFlag,Status,ReviewedBy,ManagerRemarks,CreatedAt\n");
        for (Expense e : list) {
            sb.append(e.getId()).append(",")
              .append(escapeCsv(e.getCompanyCode())).append(",")
              .append(escapeCsv(e.getEmployeeName())).append(",")
              .append(escapeCsv(e.getEmployeeEmail())).append(",")
              .append(escapeCsv(e.getDepartment())).append(",")
              .append(escapeCsv(e.getCategory())).append(",")
              .append(escapeCsv(e.getCurrency())).append(",")
              .append(e.getAmount()).append(",")
              .append(e.isHighValueFlag()).append(",")
              .append(e.getStatus()).append(",")
              .append(escapeCsv(e.getReviewedBy())).append(",")
              .append(escapeCsv(e.getManagerRemarks())).append(",")
              .append(e.getCreatedAt()).append("\n");
        }
        return sb.toString();
    }

    private String escapeCsv(String val) {
        if (val == null) return "";
        return "\"" + val.replace("\"", "\"\"") + "\"";
    }

    private void publishKafkaEvent(String eventType, Expense expense) {
        if (kafkaTemplate == null) return;
        CompletableFuture.runAsync(() -> {
            try {
                String msg = eventType + " | Org:" + expense.getCompanyCode() + " | ID:" + expense.getId()
                        + " | Employee:" + expense.getEmployeeName() + " | Amount:" + expense.getCurrency() + " " + expense.getAmount();
                kafkaTemplate.send(TOPIC, String.valueOf(expense.getId()), msg);
            } catch (Exception ignored) {
            }
        });
    }
}
