export interface Expense {
  id?: number;
  companyCode?: string;
  employeeName: string;
  employeeEmail?: string;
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
  role: 'ROLE_EMPLOYEE' | 'ROLE_MANAGER' | 'ROLE_SENIOR_ADMIN';
  companyCode: string;
  companyName: string;
}
