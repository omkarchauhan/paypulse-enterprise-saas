package com.paypulse.controller;

import com.paypulse.model.AppUser;
import com.paypulse.model.Role;
import com.paypulse.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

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
