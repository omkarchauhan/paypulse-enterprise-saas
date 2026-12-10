package com.paypulse.dto;

public class AuthResponse {
    private String token;
    private String fullName;
    private String email;
    private String role;
    private String companyCode;
    private String companyName;
    private String defaultCurrency;

    public AuthResponse(String token, String fullName, String email, String role, String companyCode, String companyName, String defaultCurrency) {
        this.token = token;
        this.fullName = fullName;
        this.email = email;
        this.role = role;
        this.companyCode = companyCode;
        this.companyName = companyName;
        this.defaultCurrency = defaultCurrency;
    }

    public String getToken() { return token; }
    public String getFullName() { return fullName; }
    public String getEmail() { return email; }
    public String getRole() { return role; }
    public String getCompanyCode() { return companyCode; }
    public String getCompanyName() { return companyName; }
    public String getDefaultCurrency() { return defaultCurrency; }
}
