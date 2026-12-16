package com.paypulse.service;

import com.paypulse.dto.AuthRequest;
import com.paypulse.dto.AuthResponse;
import com.paypulse.model.AppUser;
import com.paypulse.model.Company;
import com.paypulse.model.Role;
import com.paypulse.repository.CompanyRepository;
import com.paypulse.repository.UserRepository;
import com.paypulse.security.JwtUtil;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthService(UserRepository userRepository, CompanyRepository companyRepository,
                       PasswordEncoder passwordEncoder, JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.companyRepository = companyRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    public AuthResponse register(AuthRequest req) {
        String email = req.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("Email already registered");
        }

        Company company;
        Role role;

        if (req.getInviteCode() != null && !req.getInviteCode().isBlank()) {
            company = companyRepository.findByInviteCodeIgnoreCase(req.getInviteCode().trim())
                    .orElseThrow(() -> new IllegalArgumentException("Invalid workspace invite code"));
            if (req.getRole() != null && !req.getRole().isBlank()) {
                try {
                    role = Role.valueOf(req.getRole().trim().toUpperCase());
                } catch (IllegalArgumentException e) {
                    role = Role.ROLE_EMPLOYEE;
                }
            } else {
                role = Role.ROLE_EMPLOYEE;
            }
        } else {
            String orgName = (req.getCompanyName() != null && !req.getCompanyName().isBlank())
                    ? req.getCompanyName().trim()
                    : "My Enterprise";
            String prefix = orgName.replaceAll("[^A-Za-z]", "").toUpperCase();
            prefix = prefix.length() >= 4 ? prefix.substring(0, 4) : (prefix + "ORG").substring(0, 4);
            String code = prefix + "-" + UUID.randomUUID().toString().substring(0, 4).toUpperCase();

            company = new Company();
            company.setName(orgName);
            company.setInviteCode(code);
            company.setDefaultCurrency(req.getDefaultCurrency() != null ? req.getDefaultCurrency() : "INR");
            company.setTlApprovalLimit(10000.0);
            company.setSupervisorApprovalLimit(25000.0);
            company = companyRepository.save(company);
            role = Role.ROLE_SENIOR_ADMIN;
        }

        AppUser user = new AppUser();
        user.setFullName(req.getFullName() != null && !req.getFullName().isBlank() ? req.getFullName().trim() : email);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(req.getPassword()));
        user.setRole(role);
        user.setCompanyCode(company.getInviteCode());
        user.setCompanyName(company.getName());
        user.setTeamName("Core Team");
        user.setDepartment("ENGINEERING");
        userRepository.save(user);

        String token = jwtUtil.generateToken(user.getEmail(), user.getRole().name(), user.getCompanyCode());
        return new AuthResponse(token, user.getFullName(), user.getEmail(), user.getRole().name(),
                company.getInviteCode(), company.getName(), company.getDefaultCurrency());
    }

    public AuthResponse login(AuthRequest req) {
        AppUser user = userRepository.findByEmail(req.getEmail().trim().toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException("Invalid credentials"));

        if (!passwordEncoder.matches(req.getPassword(), user.getPassword())) {
            throw new IllegalArgumentException("Invalid credentials");
        }

        String currency = companyRepository.findByInviteCodeIgnoreCase(user.getCompanyCode())
                .map(Company::getDefaultCurrency)
                .orElse("INR");

        String token = jwtUtil.generateToken(user.getEmail(), user.getRole().name(), user.getCompanyCode());
        return new AuthResponse(token, user.getFullName(), user.getEmail(), user.getRole().name(),
                user.getCompanyCode(), user.getCompanyName(), currency);
    }
}
