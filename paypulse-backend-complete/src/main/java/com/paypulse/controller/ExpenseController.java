package com.paypulse.controller;

import com.paypulse.dto.DashboardSummary;
import com.paypulse.dto.ReviewRequest;
import com.paypulse.model.Expense;
import com.paypulse.model.ExpenseStatus;
import com.paypulse.service.ExpenseService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/expenses")
public class ExpenseController {

    private final ExpenseService expenseService;

    public ExpenseController(ExpenseService expenseService) {
        this.expenseService = expenseService;
    }

    private boolean isManagerOrSenior(Authentication auth) {
        return auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_MANAGER") || a.getAuthority().equals("ROLE_SENIOR_ADMIN"));
    }

    private boolean isSeniorAdmin(Authentication auth) {
        return auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_SENIOR_ADMIN"));
    }

    private String getCompanyCode(Authentication auth) {
        return auth.getCredentials() != null ? auth.getCredentials().toString() : "";
    }

    @PostMapping
    public ResponseEntity<Expense> createExpense(@Valid @RequestBody Expense expense, Authentication auth) {
        return ResponseEntity.ok(expenseService.submitExpense(expense, auth.getName(), getCompanyCode(auth)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> editExpense(@PathVariable Long id, @RequestBody Expense expense, Authentication auth) {
        try {
            return ResponseEntity.ok(expenseService.editEmployeeExpense(id, expense, auth.getName(), getCompanyCode(auth)));
        } catch (IllegalStateException | IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<Page<Expense>> getExpenses(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String department,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            Authentication auth) {
        return ResponseEntity.ok(expenseService.getExpenses(
                getCompanyCode(auth), auth.getName(), isManagerOrSenior(auth), status, department, search, page, size));
    }

    @GetMapping("/summary")
    public ResponseEntity<DashboardSummary> getSummary(Authentication auth) {
        return ResponseEntity.ok(expenseService.getSummary(getCompanyCode(auth), auth.getName(), isManagerOrSenior(auth)));
    }

    @PatchMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('MANAGER','SENIOR_ADMIN')")
    public ResponseEntity<?> approveExpense(@PathVariable Long id,
                                            @RequestBody(required = false) ReviewRequest req,
                                            Authentication auth) {
        try {
            String remarks = req != null ? req.getRemarks() : null;
            return ResponseEntity.ok(expenseService.updateStatus(
                    id, getCompanyCode(auth), auth.getName(), isSeniorAdmin(auth), ExpenseStatus.APPROVED, remarks));
        } catch (IllegalStateException | IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PatchMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('MANAGER','SENIOR_ADMIN')")
    public ResponseEntity<?> rejectExpense(@PathVariable Long id,
                                           @RequestBody(required = false) ReviewRequest req,
                                           Authentication auth) {
        try {
            String remarks = req != null ? req.getRemarks() : null;
            return ResponseEntity.ok(expenseService.updateStatus(
                    id, getCompanyCode(auth), auth.getName(), isSeniorAdmin(auth), ExpenseStatus.REJECTED, remarks));
        } catch (IllegalStateException | IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping("/export/csv")
    public ResponseEntity<byte[]> exportCsv(Authentication auth) {
        String csv = expenseService.exportLedgerCsv(getCompanyCode(auth), auth.getName(), isManagerOrSenior(auth));
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=paypulse-ledger.csv")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv.getBytes());
    }
}
