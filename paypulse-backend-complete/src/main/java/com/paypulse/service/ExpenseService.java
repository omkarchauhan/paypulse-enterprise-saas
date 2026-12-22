package com.paypulse.service;

import com.paypulse.dto.DashboardSummary;
import com.paypulse.model.*;
import com.paypulse.repository.CompanyRepository;
import com.paypulse.repository.ExpenseRepository;
import com.paypulse.repository.UserRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.*;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Collectors;

@Service
public class ExpenseService {

    private final ExpenseRepository expenseRepository;
    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private static final String TOPIC = "expense-events";

    public ExpenseService(ExpenseRepository expenseRepository,
                          UserRepository userRepository,
                          CompanyRepository companyRepository,
                          KafkaTemplate<String, String> kafkaTemplate) {
        this.expenseRepository = expenseRepository;
        this.userRepository = userRepository;
        this.companyRepository = companyRepository;
        this.kafkaTemplate = kafkaTemplate;
    }

    private double getCompanySupervisorLimit(String companyCode, String currency) {
        double inrLimit = companyRepository.findByInviteCodeIgnoreCase(companyCode)
                .map(Company::getSupervisorApprovalLimit)
                .orElse(25000.0);
        return "INR".equalsIgnoreCase(currency) ? inrLimit : Math.max(500.0, inrLimit / 50.0);
    }

    private double getCompanyTlLimit(String companyCode, String currency) {
        double inrLimit = companyRepository.findByInviteCodeIgnoreCase(companyCode)
                .map(Company::getTlApprovalLimit)
                .orElse(10000.0);
        return "INR".equalsIgnoreCase(currency) ? inrLimit : Math.max(200.0, inrLimit / 50.0);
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

        double highThreshold = getCompanySupervisorLimit(companyCode, expense.getCurrency());
        expense.setHighValueFlag(expense.getAmount() >= highThreshold);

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

        double highThreshold = getCompanySupervisorLimit(companyCode, existing.getCurrency());
        existing.setHighValueFlag(existing.getAmount() >= highThreshold);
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

        // Rule 1: Maker-Checker — koi bhi apna khud ka claim approve/reject nahi kar sakta
        if (expense.getEmployeeEmail() != null && expense.getEmployeeEmail().equalsIgnoreCase(reviewerEmail)) {
            throw new IllegalStateException("Maker-Checker Policy: You cannot approve or reject your own claim");
        }

        AppUser reviewer = userRepository.findByEmail(reviewerEmail)
                .orElseThrow(() -> new IllegalArgumentException("Reviewer account not found"));
        Role reviewerRole = reviewer.getRole();

        if (reviewerRole == Role.ROLE_EMPLOYEE) {
            throw new IllegalStateException("Employees do not have approval authority");
        }

        // Rule 2: Assigned Higher-Up Verification (direct or indirect reporting chain)
        userRepository.findByEmail(expense.getEmployeeEmail()).ifPresent(submitter -> {
            boolean hasMappedHigherUps = (submitter.getReportingToEmail() != null && !submitter.getReportingToEmail().isBlank())
                    || (submitter.getSecondaryApproverEmail() != null && !submitter.getSecondaryApproverEmail().isBlank());

            if (hasMappedHigherUps && reviewerRole != Role.ROLE_SENIOR_ADMIN && !isInReportingChain(submitter, reviewerEmail)) {
                throw new IllegalStateException("Hierarchy Policy: You are not listed in this employee's Current Higher Ups");
            }
        });

        double tlLimit = getCompanyTlLimit(companyCode, expense.getCurrency());
        double supervisorLimit = getCompanySupervisorLimit(companyCode, expense.getCurrency());
        String cleanRemarks = (remarks != null && !remarks.isBlank()) ? remarks.trim() : "";

        if (decision == ExpenseStatus.REJECTED) {
            expense.setStatus(ExpenseStatus.REJECTED);
            expense.setReviewedBy(reviewerEmail);
            expense.setManagerRemarks(cleanRemarks.isEmpty() ? "Rejected by " + reviewer.getFullName() : cleanRemarks);
        } else if (decision == ExpenseStatus.APPROVED) {
            if (expense.getStatus() == ExpenseStatus.PENDING) {
                if (reviewerRole == Role.ROLE_TL) {
                    if (expense.getAmount() <= tlLimit) {
                        expense.setStatus(ExpenseStatus.APPROVED);
                        expense.setReviewedBy(reviewerEmail);
                        expense.setManagerRemarks("TL Approved (" + reviewer.getFullName() + ")" + (cleanRemarks.isEmpty() ? "" : ": " + cleanRemarks));
                    } else {
                        expense.setStatus(ExpenseStatus.PENDING_SENIOR);
                        expense.setReviewedBy(reviewerEmail);
                        expense.setManagerRemarks("TL Verified by " + reviewer.getFullName() + " — Escalated (Exceeds TL Limit)"
                                + (cleanRemarks.isEmpty() ? "" : " [" + cleanRemarks + "]"));
                    }
                } else if (reviewerRole == Role.ROLE_SUPERVISOR || reviewerRole == Role.ROLE_MANAGER) {
                    if (expense.getAmount() < supervisorLimit) {
                        expense.setStatus(ExpenseStatus.APPROVED);
                        expense.setReviewedBy(reviewerEmail);
                        expense.setManagerRemarks("Supervisor Approved (" + reviewer.getFullName() + ")" + (cleanRemarks.isEmpty() ? "" : ": " + cleanRemarks));
                    } else {
                        expense.setStatus(ExpenseStatus.PENDING_SENIOR);
                        expense.setReviewedBy(reviewerEmail);
                        expense.setManagerRemarks("Supervisor Verified by " + reviewer.getFullName() + " — Escalated for Senior Admin"
                                + (cleanRemarks.isEmpty() ? "" : " [" + cleanRemarks + "]"));
                    }
                } else if (reviewerRole == Role.ROLE_SENIOR_ADMIN) {
                    expense.setStatus(ExpenseStatus.APPROVED);
                    expense.setReviewedBy(reviewerEmail);
                    expense.setManagerRemarks("Senior Approved (" + reviewer.getFullName() + ")" + (cleanRemarks.isEmpty() ? "" : ": " + cleanRemarks));
                }
            } else if (expense.getStatus() == ExpenseStatus.PENDING_SENIOR) {
                if (expense.getAmount() >= supervisorLimit && reviewerRole != Role.ROLE_SENIOR_ADMIN) {
                    throw new IllegalStateException("Amount exceeds Supervisor limit — requires Senior Admin final approval");
                }
                if (reviewerRole == Role.ROLE_TL) {
                    throw new IllegalStateException("Escalated claim cannot be finalized by TL");
                }
                String prev = expense.getManagerRemarks() != null ? expense.getManagerRemarks() + " | " : "";
                expense.setStatus(ExpenseStatus.APPROVED);
                expense.setReviewedBy(reviewerEmail);
                expense.setManagerRemarks(prev + "Final Sign-off by " + reviewer.getFullName()
                        + (cleanRemarks.isEmpty() ? "" : " (" + cleanRemarks + ")"));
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

    private boolean isInReportingChain(AppUser submitter, String reviewerEmail) {
        if (reviewerEmail == null || reviewerEmail.isBlank()) {
            return false;
        }
        String target = reviewerEmail.trim().toLowerCase();
        Set<String> visited = new HashSet<>();
        if (submitter.getEmail() != null) {
            visited.add(submitter.getEmail().trim().toLowerCase());
        }
        Queue<AppUser> queue = new ArrayDeque<>();
        queue.add(submitter);

        while (!queue.isEmpty()) {
            AppUser current = queue.poll();
            for (String candidate : new String[]{current.getReportingToEmail(), current.getSecondaryApproverEmail()}) {
                if (candidate == null || candidate.isBlank()) continue;
                String normalized = candidate.trim().toLowerCase();
                if (normalized.equals(target)) {
                    return true;
                }
                if (visited.add(normalized)) {
                    userRepository.findByEmail(normalized).ifPresent(queue::add);
                }
            }
        }
        return false;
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
