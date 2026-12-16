package com.paypulse.model;

import jakarta.persistence.*;
import java.io.Serializable;

@Entity
@Table(name = "companies")
public class Company implements Serializable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String inviteCode;

    private String defaultCurrency = "INR";

    private Double tlApprovalLimit = 10000.0;

    private Double supervisorApprovalLimit = 25000.0;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getInviteCode() { return inviteCode; }
    public void setInviteCode(String inviteCode) { this.inviteCode = inviteCode; }
    public String getDefaultCurrency() { return defaultCurrency; }
    public void setDefaultCurrency(String defaultCurrency) { this.defaultCurrency = defaultCurrency; }
    public Double getTlApprovalLimit() { return tlApprovalLimit != null ? tlApprovalLimit : 10000.0; }
    public void setTlApprovalLimit(Double tlApprovalLimit) { this.tlApprovalLimit = tlApprovalLimit; }
    public Double getSupervisorApprovalLimit() { return supervisorApprovalLimit != null ? supervisorApprovalLimit : 25000.0; }
    public void setSupervisorApprovalLimit(Double supervisorApprovalLimit) { this.supervisorApprovalLimit = supervisorApprovalLimit; }
}
