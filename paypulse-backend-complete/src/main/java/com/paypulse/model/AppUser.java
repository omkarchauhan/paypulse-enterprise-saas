package com.paypulse.model;

import jakarta.persistence.*;
import java.io.Serializable;

@Entity
@Table(name = "app_users")
public class AppUser implements Serializable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String fullName;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String password;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Column(nullable = false)
    private String companyCode;

    private String companyName;

    private String teamName = "Core Team";

    private String department = "ENGINEERING";

    private String reportingToEmail;

    private String secondaryApproverEmail;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }
    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }
    public String getCompanyCode() { return companyCode; }
    public void setCompanyCode(String companyCode) { this.companyCode = companyCode; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getTeamName() { return teamName; }
    public void setTeamName(String teamName) { this.teamName = teamName; }
    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }
    public String getReportingToEmail() { return reportingToEmail; }
    public void setReportingToEmail(String reportingToEmail) { this.reportingToEmail = reportingToEmail; }
    public String getSecondaryApproverEmail() { return secondaryApproverEmail; }
    public void setSecondaryApproverEmail(String secondaryApproverEmail) { this.secondaryApproverEmail = secondaryApproverEmail; }
}
