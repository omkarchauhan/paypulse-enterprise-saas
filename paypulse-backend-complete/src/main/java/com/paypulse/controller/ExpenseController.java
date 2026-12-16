package com.paypulse.controller;

import com.paypulse.dto.DashboardSummary;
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

    private String getCompanyCode(Authentication auth) {
        return auth.getCredentials() != null ? auth.getCredentials().toString() : "";
    }

    private boolean isApproverBand(Authentication auth) {
        return auth.getAuthorities().stream().anyMatch(a ->
                a.getAuthority().equals("ROLE_TL") ||
                        a.getAuthority().equals("ROLE_SUPERVISOR") ||
                        a.getAuthority().equals("ROLE_MANAGER") ||
                        a.getAuthority().equals("ROLE_SENIOR_ADMIN"));
    }

    private boolean isSeniorAdmin(Authentication auth) {
        return auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_SENIOR_ADMIN"));
    }

    @PostMapping
    public ResponseEntity<Expense> submitExpense(@Valid @RequestBody Expense expense, Authentication auth) {
        return ResponseEntity.ok(expenseService.submitExpense(expense, auth.getName(), getCompanyCode(auth)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> editExpense(@PathVariable Long id, @Valid @RequestBody Expense expense, Authentication auth) {
        try {
            return ResponseEntity.ok(expenseService.editEmployeeExpense(id, expense, auth.getName(), getCompanyCode(auth)));
        } catch (IllegalArgumentException | IllegalStateException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<Page<Expense>> getExpenses(
            @RequestParam(defaultValue = "ALL") String status,
            @RequestParam(defaultValue = "ALL") String department,
            @RequestParam(defaultValue = "") String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "8") int size,
            Authentication auth) {
        return ResponseEntity.ok(expenseService.getExpenses(
                getCompanyCode(auth), auth.getName(), isApproverBand(auth), status, department, search, page, size));
    }

    @GetMapping("/summary")
    public ResponseEntity<DashboardSummary> getSummary(Authentication auth) {
        return ResponseEntity.ok(expenseService.getSummary(
                getCompanyCode(auth), auth.getName(), isApproverBand(auth)));
    }

    @PatchMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('TL','SUPERVISOR','MANAGER','SENIOR_ADMIN')")
    public ResponseEntity<?> approveExpense(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body, Authentication auth) {
        try {
            String remarks = body != null ? body.getOrDefault("remarks", "") : "";
            return ResponseEntity.ok(expenseService.updateStatus(
                    id, getCompanyCode(auth), auth.getName(), isSeniorAdmin(auth), ExpenseStatus.APPROVED, remarks));
        } catch (IllegalArgumentException | IllegalStateException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PatchMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('TL','SUPERVISOR','MANAGER','SENIOR_ADMIN')")
    public ResponseEntity<?> rejectExpense(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body, Authentication auth) {
        try {
            String remarks = body != null ? body.getOrDefault("remarks", "") : "";
            return ResponseEntity.ok(expenseService.updateStatus(
                    id, getCompanyCode(auth), auth.getName(), isSeniorAdmin(auth), ExpenseStatus.REJECTED, remarks));
        } catch (IllegalArgumentException | IllegalStateException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping("/export/csv")
    public ResponseEntity<byte[]> exportCsv(Authentication auth) {
        String csv = expenseService.exportLedgerCsv(getCompanyCode(auth), auth.getName(), isApproverBand(auth));
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=paypulse-ledger.csv")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv.getBytes());
    }
}
