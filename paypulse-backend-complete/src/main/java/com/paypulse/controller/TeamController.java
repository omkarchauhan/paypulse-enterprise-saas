package com.paypulse.controller;

import com.paypulse.model.AppUser;
import com.paypulse.model.Role;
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
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/team")
public class TeamController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public TeamController(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    private String getCompanyCode(Authentication auth) {
        return auth.getCredentials() != null ? auth.getCredentials().toString() : "";
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('MANAGER','SENIOR_ADMIN')")
    public ResponseEntity<List<AppUser>> getTeamMembers(Authentication auth) {
        List<AppUser> members = userRepository.findByCompanyCodeOrderByIdDesc(getCompanyCode(auth));
        members.forEach(u -> u.setPassword(null));
        return ResponseEntity.ok(members);
    }

    @PostMapping("/add")
    @PreAuthorize("hasAnyRole('MANAGER','SENIOR_ADMIN')")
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

        String companyCode = getCompanyCode(auth);
        String companyName = userRepository.findByEmail(auth.getName())
                .map(AppUser::getCompanyName)
                .orElse("PayPulse Workspace");

        AppUser user = new AppUser();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(Role.valueOf(roleStr));
        user.setCompanyCode(companyCode);
        user.setCompanyName(companyName);

        AppUser saved = userRepository.save(user);
        saved.setPassword(null);
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/bulk-upload")
    @PreAuthorize("hasAnyRole('MANAGER','SENIOR_ADMIN')")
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

                if (email.isBlank() || fullName.isBlank() || userRepository.existsByEmail(email)) {
                    skipped.add(email.isBlank() ? fullName : email);
                    continue;
                }

                Role role;
                try {
                    role = Role.valueOf(roleStr);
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
    @PreAuthorize("hasAnyRole('MANAGER','SENIOR_ADMIN')")
    public ResponseEntity<?> updateRole(@PathVariable Long id, @RequestBody Map<String, String> req, Authentication auth) {
        AppUser target = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Employee not found"));

        if (!target.getCompanyCode().equals(getCompanyCode(auth))) {
            return ResponseEntity.status(403).body(Map.of("error", "Access denied"));
        }

        target.setRole(Role.valueOf(req.get("role")));
        AppUser updated = userRepository.save(target);
        updated.setPassword(null);
        return ResponseEntity.ok(updated);
    }
}
