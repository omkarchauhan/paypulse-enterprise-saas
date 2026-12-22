export interface Expense {
  id?: number;
  employeeName: string;
  employeeEmail?: string;
  companyCode?: string;
  department: string;
  category: string;
  currency: string;
  amount: number;
  description: string;
  receiptRef?: string;
  highValueFlag?: boolean;
  status?: 'PENDING' | 'PENDING_SENIOR' | 'APPROVED' | 'REJECTED';
  reviewedBy?: string;
  managerRemarks?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DashboardSummary {
  totalClaims: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  highValueCount: number;
  approvedAmount: number;
  categoryBreakdown: { [key: string]: number };
}

export interface TeamMember {
  id: number;
  fullName: string;
  email: string;
  role: 'ROLE_EMPLOYEE' | 'ROLE_TL' | 'ROLE_SUPERVISOR' | 'ROLE_MANAGER' | 'ROLE_SENIOR_ADMIN';
  companyCode: string;
  companyName: string;
  teamName?: string;
  department?: string;
  reportingToEmail?: string;
  secondaryApproverEmail?: string;
}

export interface HierarchyEntry {
  id: number;
  fullName: string;
  email: string;
  teamName: string;
  department: string;
  role: string;
  isDirect: 'Yes' | 'No';
}
