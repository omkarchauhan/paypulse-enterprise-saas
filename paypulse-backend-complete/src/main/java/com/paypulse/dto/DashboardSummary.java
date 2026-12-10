package com.paypulse.dto;

import java.io.Serializable;
import java.util.Map;

public class DashboardSummary implements Serializable {
    private long totalClaims;
    private long pendingCount;
    private long approvedCount;
    private long rejectedCount;
    private long highValueCount;
    private double approvedAmount;
    private Map<String, Double> categoryBreakdown;

    public DashboardSummary(long totalClaims, long pendingCount, long approvedCount, long rejectedCount,
                            long highValueCount, double approvedAmount, Map<String, Double> categoryBreakdown) {
        this.totalClaims = totalClaims;
        this.pendingCount = pendingCount;
        this.approvedCount = approvedCount;
        this.rejectedCount = rejectedCount;
        this.highValueCount = highValueCount;
        this.approvedAmount = approvedAmount;
        this.categoryBreakdown = categoryBreakdown;
    }

    public long getTotalClaims() { return totalClaims; }
    public long getPendingCount() { return pendingCount; }
    public long getApprovedCount() { return approvedCount; }
    public long getRejectedCount() { return rejectedCount; }
    public long getHighValueCount() { return highValueCount; }
    public double getApprovedAmount() { return approvedAmount; }
    public Map<String, Double> getCategoryBreakdown() { return categoryBreakdown; }
}
