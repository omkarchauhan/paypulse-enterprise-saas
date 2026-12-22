package com.paypulse.controller;

import com.paypulse.model.AppUser;
import com.paypulse.model.Company;
import com.paypulse.model.Role;
import com.paypulse.repository.CompanyRepository;
import com.paypulse.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.*;

@RestController
@RequestMapping("/api/team")
public class TeamController {

    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final PasswordEncoder passwordEncoder;

    public TeamController(UserRepository userRepository,
                          CompanyRepository companyRepository,
                          PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.companyRepository = companyRepository;
        this.passwordEncoder = passwordEncoder;
    }

    private String getCompanyCode(Authentication auth) {
        return auth.getCredentials() != null ? auth.getCredentials().toString() : "";
    }

    private String normalizeOptionalEmail(String email) {
        if (email == null || email.isBlank()) {
            return null;
        }
        return email.trim().toLowerCase();
    }

    private String normalizeOrDefault(String value, String fallback) {
        return (value == null || value.isBlank()) ? fallback : value.trim();
    }

    private Role parseRole(String roleStr) {
        if (roleStr == null || roleStr.isBlank()) {
            return Role.ROLE_EMPLOYEE;
        }
        return Role.valueOf(roleStr.trim().toUpperCase());
    }

    private Map<String, Object> toHierarchyEntry(AppUser user, boolean isDirect) {
        Map<String, Object> entry = new LinkedHashMap<>();
        entry.put("id", user.getId());
        entry.put("fullName", user.getFullName());
        entry.put("email", user.getEmail());
        entry.put("teamName", normalizeOrDefault(user.getTeamName(), "Core Team"));
        entry.put("department", normalizeOrDefault(user.getDepartment(), "ENGINEERING"));
        entry.put("role", user.getRole().name());
        entry.put("isDirect", isDirect ? "Yes" : "No");
        return entry;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('TL','SUPERVISOR','MANAGER','SENIOR_ADMIN')")
    public ResponseEntity<List<AppUser>> getTeamMembers(Authentication auth) {
        List<AppUser> members = userRepository.findByCompanyCodeOrderByIdDesc(getCompanyCode(auth));
        members.forEach(u -> u.setPassword(null));
        return ResponseEntity.ok(members);
    }

    @GetMapping("/policy")
    public ResponseEntity<?> getCompanyPolicy(Authentication auth) {
        String companyCode = getCompanyCode(auth);
        Company company = companyRepository.findByInviteCodeIgnoreCase(companyCode).orElse(null);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("tlApprovalLimit", company != null ? company.getTlApprovalLimit() : 10000.0);
        response.put("supervisorApprovalLimit", company != null ? company.getSupervisorApprovalLimit() : 25000.0);
        response.put("currency", company != null ? normalizeOrDefault(company.getDefaultCurrency(), "INR") : "INR");
        return ResponseEntity.ok(response);
    }

    @PutMapping("/policy")
    @PreAuthorize("hasAnyRole('TL','SUPERVISOR','MANAGER','SENIOR_ADMIN')")
    public ResponseEntity<?> updateCompanyPolicy(@RequestBody Map<String, Object> req, Authentication auth) {
        String companyCode = getCompanyCode(auth);
        Company company = companyRepository.findByInviteCodeIgnoreCase(companyCode)
                .orElseThrow(() -> new IllegalArgumentException("Company workspace not found"));

        double tlLimit = req.get("tlApprovalLimit") != null
                ? Double.parseDouble(req.get("tlApprovalLimit").toString())
                : company.getTlApprovalLimit();
        double supervisorLimit = req.get("supervisorApprovalLimit") != null
                ? Double.parseDouble(req.get("supervisorApprovalLimit").toString())
                : company.getSupervisorApprovalLimit();

        if (tlLimit < 0 || supervisorLimit < 0) {
            return ResponseEntity.badRequest().body(Map.of("error", "Approval limits must be zero or positive"));
        }
        if (supervisorLimit < tlLimit) {
            return ResponseEntity.badRequest().body(Map.of("error", "Supervisor limit cannot be lower than TL limit"));
        }

        company.setTlApprovalLimit(tlLimit);
        company.setSupervisorApprovalLimit(supervisorLimit);
        companyRepository.save(company);

        return ResponseEntity.ok(Map.of(
                "tlApprovalLimit", company.getTlApprovalLimit(),
                "supervisorApprovalLimit", company.getSupervisorApprovalLimit(),
                "currency", normalizeOrDefault(company.getDefaultCurrency(), "INR")
        ));
    }

    @GetMapping("/hierarchy")
    public ResponseEntity<?> getMyHierarchy(Authentication auth) {
        String companyCode = getCompanyCode(auth);
        String currentEmail = auth.getName().trim().toLowerCase();

        List<AppUser> companyUsers = userRepository.findByCompanyCodeOrderByIdDesc(companyCode);
        Map<String, AppUser> byEmail = new LinkedHashMap<>();
        for (AppUser u : companyUsers) {
            if (u.getEmail() != null) {
                byEmail.put(u.getEmail().trim().toLowerCase(), u);
            }
        }

        AppUser currentUser = byEmail.get(currentEmail);
        List<Map<String, Object>> higherUps = new ArrayList<>();
        List<Map<String, Object>> lowerDowns = new ArrayList<>();

        if (currentUser != null) {
            Set<String> seenHigher = new HashSet<>();
            seenHigher.add(currentEmail);
            Queue<String> queue = new ArrayDeque<>();

            String primary = normalizeOptionalEmail(currentUser.getReportingToEmail());
            String secondary = normalizeOptionalEmail(currentUser.getSecondaryApproverEmail());
            if (primary != null && byEmail.containsKey(primary) && seenHigher.add(primary)) {
                higherUps.add(toHierarchyEntry(byEmail.get(primary), true));
                queue.add(primary);
            }
            if (secondary != null && byEmail.containsKey(secondary) && seenHigher.add(secondary)) {
                higherUps.add(toHierarchyEntry(byEmail.get(secondary), true));
                queue.add(secondary);
            }

            while (!queue.isEmpty()) {
                AppUser manager = byEmail.get(queue.poll());
                if (manager == null) continue;
                for (String nextEmail : Arrays.asList(
                        normalizeOptionalEmail(manager.getReportingToEmail()),
                        normalizeOptionalEmail(manager.getSecondaryApproverEmail()))) {
                    if (nextEmail != null && byEmail.containsKey(nextEmail) && seenHigher.add(nextEmail)) {
                        higherUps.add(toHierarchyEntry(byEmail.get(nextEmail), false));
                        queue.add(nextEmail);
                    }
                }
            }

            if (currentUser.getRole() != Role.ROLE_SENIOR_ADMIN) {
                for (AppUser u : companyUsers) {
                    String email = normalizeOptionalEmail(u.getEmail());
                    if (u.getRole() == Role.ROLE_SENIOR_ADMIN && email != null && seenHigher.add(email)) {
                        higherUps.add(toHierarchyEntry(u, false));
                    }
                }
            }

            Set<String> seenLower = new HashSet<>();
            seenLower.add(currentEmail);
            Queue<String> downQueue = new ArrayDeque<>();

            for (AppUser u : companyUsers) {
                String uEmail = normalizeOptionalEmail(u.getEmail());
                if (uEmail == null) continue;
                boolean direct = currentEmail.equals(normalizeOptionalEmail(u.getReportingToEmail()))
                        || currentEmail.equals(normalizeOptionalEmail(u.getSecondaryApproverEmail()));
                if (direct && seenLower.add(uEmail)) {
                    lowerDowns.add(toHierarchyEntry(u, true));
                    downQueue.add(uEmail);
                }
            }

            while (!downQueue.isEmpty()) {
                String bossEmail = downQueue.poll();
                for (AppUser u : companyUsers) {
                    String uEmail = normalizeOptionalEmail(u.getEmail());
                    if (uEmail == null) continue;
                    boolean reportsToBoss = bossEmail.equals(normalizeOptionalEmail(u.getReportingToEmail()))
                            || bossEmail.equals(normalizeOptionalEmail(u.getSecondaryApproverEmail()));
                    if (reportsToBoss && seenLower.add(uEmail)) {
                        lowerDowns.add(toHierarchyEntry(u, false));
                        downQueue.add(uEmail);
                    }
                }
            }
        }

        return ResponseEntity.ok(Map.of("higherUps", higherUps, "lowerDowns", lowerDowns));
    }

    @PostMapping("/add")
    @PreAuthorize("hasAnyRole('TL','SUPERVISOR','MANAGER','SENIOR_ADMIN')")
    public ResponseEntity<?> addEmployee(@RequestBody Map<String, String> req, Authentication auth) {
        String email = req.getOrDefault("email", "").trim().toLowerCase();
        String fullName = req.getOrDefault("fullName", "").trim();
        String password = req.getOrDefault("password", "Welcome@123");
        String roleStr = req.getOrDefault("role", "ROLE_EMPLOYEE");

        if (email.isBlank() || fullName.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Name and email are required"));
        }
        if (userRepository.existsByEmail(email)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email already exists in system"));
        }

        Role role;
        try {
            role = parseRole(roleStr);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid role: " + roleStr));
        }

        String companyCode = getCompanyCode(auth);
        String companyName = userRepository.findByEmail(auth.getName())
                .map(AppUser::getCompanyName)
                .orElse("PayPulse Workspace");

        AppUser user = new AppUser();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(password.isBlank() ? "Welcome@123" : password));
        user.setRole(role);
        user.setCompanyCode(companyCode);
        user.setCompanyName(companyName);
        user.setTeamName(normalizeOrDefault(req.get("teamName"), "Core Team"));
        user.setDepartment(normalizeOrDefault(req.get("department"), "ENGINEERING").toUpperCase());
        String reportingTo = normalizeOptionalEmail(req.get("reportingToEmail"));
        user.setReportingToEmail(email.equals(reportingTo) ? null : reportingTo);
        user.setSecondaryApproverEmail(normalizeOptionalEmail(req.get("secondaryApproverEmail")));

        AppUser saved = userRepository.save(user);
        saved.setPassword(null);
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/bulk-upload")
    @PreAuthorize("hasAnyRole('TL','SUPERVISOR','MANAGER','SENIOR_ADMIN')")
    public ResponseEntity<?> bulkUploadEmployees(@RequestParam("file") MultipartFile file, Authentication auth) {
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Please upload a valid CSV file"));
        }

        String companyCode = getCompanyCode(auth);
        String companyName = userRepository.findByEmail(auth.getName())
                .map(AppUser::getCompanyName)
                .orElse("PayPulse Workspace");

        int createdCount = 0;
        List<String> skipped = new ArrayList<>();

        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            boolean isFirstLine = true;
            while ((line = reader.readLine()) != null) {
                if (line.isBlank()) continue;
                String[] cols = line.split(",");
                if (isFirstLine && cols[0].trim().equalsIgnoreCase("fullName")) {
                    isFirstLine = false;
                    continue;
                }
                isFirstLine = false;

                if (cols.length < 2) continue;
                String fullName = cols[0].trim();
                String email = cols[1].trim().toLowerCase();
                String password = (cols.length >= 3 && !cols[2].trim().isBlank()) ? cols[2].trim() : "Welcome@123";
                String roleStr = (cols.length >= 4 && !cols[3].trim().isBlank()) ? cols[3].trim().toUpperCase() : "ROLE_EMPLOYEE";
                String teamName = (cols.length >= 5 && !cols[4].trim().isBlank()) ? cols[4].trim() : "Core Team";
                String department = (cols.length >= 6 && !cols[5].trim().isBlank()) ? cols[5].trim().toUpperCase() : "ENGINEERING";
                String reportingTo = (cols.length >= 7) ? normalizeOptionalEmail(cols[6]) : null;

                if (email.isBlank() || fullName.isBlank() || userRepository.existsByEmail(email)) {
                    skipped.add(email.isBlank() ? fullName : email);
                    continue;
                }

                Role role;
                try {
                    role = parseRole(roleStr);
                } catch (Exception e) {
                    role = Role.ROLE_EMPLOYEE;
                }

                AppUser user = new AppUser();
                user.setFullName(fullName);
                user.setEmail(email);
                user.setPassword(passwordEncoder.encode(password));
                user.setRole(role);
                user.setCompanyCode(companyCode);
                user.setCompanyName(companyName);
                user.setTeamName(teamName);
                user.setDepartment(department);
                user.setReportingToEmail(email.equals(reportingTo) ? null : reportingTo);
                userRepository.save(user);
                createdCount++;
            }
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of("error", "Failed to parse CSV: " + ex.getMessage()));
        }

        return ResponseEntity.ok(Map.of(
                "created", createdCount,
                "skipped", skipped.size(),
                "message", createdCount + " employees imported successfully" + (skipped.isEmpty() ? "" : " (" + skipped.size() + " duplicates skipped)")
        ));
    }

    @PatchMapping("/{id}/role")
    @PreAuthorize("hasAnyRole('TL','SUPERVISOR','MANAGER','SENIOR_ADMIN')")
    public ResponseEntity<?> updateRole(@PathVariable Long id, @RequestBody Map<String, String> req, Authentication auth) {
        AppUser target = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Employee not found"));

        if (!target.getCompanyCode().equals(getCompanyCode(auth))) {
            return ResponseEntity.status(403).body(Map.of("error", "Access denied"));
        }

        if (req.containsKey("role") && req.get("role") != null && !req.get("role").isBlank()) {
            try {
                target.setRole(parseRole(req.get("role")));
            } catch (IllegalArgumentException ex) {
                return ResponseEntity.badRequest().body(Map.of("error", "Invalid role: " + req.get("role")));
            }
        }

        if (req.containsKey("reportingToEmail")) {
            String reportingTo = normalizeOptionalEmail(req.get("reportingToEmail"));
            if (reportingTo != null && reportingTo.equalsIgnoreCase(target.getEmail())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Employee cannot report to themselves"));
            }
            target.setReportingToEmail(reportingTo);
        }

        if (req.containsKey("secondaryApproverEmail")) {
            String secondary = normalizeOptionalEmail(req.get("secondaryApproverEmail"));
            if (secondary != null && secondary.equalsIgnoreCase(target.getEmail())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Employee cannot be their own secondary approver"));
            }
            target.setSecondaryApproverEmail(secondary);
        }

        if (req.containsKey("teamName") && req.get("teamName") != null && !req.get("teamName").isBlank()) {
            target.setTeamName(req.get("teamName").trim());
        }

        if (req.containsKey("department") && req.get("department") != null && !req.get("department").isBlank()) {
            target.setDepartment(req.get("department").trim().toUpperCase());
        }

        AppUser updated = userRepository.save(target);
        updated.setPassword(null);
        return ResponseEntity.ok(updated);
    }
}
