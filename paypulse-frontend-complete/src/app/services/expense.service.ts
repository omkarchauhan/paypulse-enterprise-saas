import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { DashboardSummary, Expense, HierarchyEntry, TeamMember } from '../models/expense.model';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ExpenseService {
  private readonly baseUrl = environment.apiUrl;

  private demoPolicy = {
    tlApprovalLimit: 10000,
    supervisorApprovalLimit: 25000,
    currency: 'INR'
  };

  private demoTeam: TeamMember[] = [
    {
      id: 1,
      fullName: 'Omkar Chauhan',
      email: 'omkar@anrsoftware.com',
      role: 'ROLE_SENIOR_ADMIN',
      companyCode: 'ANRS-DEMO',
      companyName: 'ANR Software Pvt. Ltd.',
      teamName: 'Executive Finance',
      department: 'ENGINEERING'
    },
    {
      id: 2,
      fullName: 'Priya Nair',
      email: 'priya@anrsoftware.com',
      role: 'ROLE_SUPERVISOR',
      companyCode: 'ANRS-DEMO',
      companyName: 'ANR Software Pvt. Ltd.',
      teamName: 'Cloud Platform',
      department: 'ENGINEERING',
      reportingToEmail: 'omkar@anrsoftware.com'
    },
    {
      id: 3,
      fullName: 'Neha Sharma',
      email: 'neha@anrsoftware.com',
      role: 'ROLE_TL',
      companyCode: 'ANRS-DEMO',
      companyName: 'ANR Software Pvt. Ltd.',
      teamName: 'QuantumDev',
      department: 'ENGINEERING',
      reportingToEmail: 'priya@anrsoftware.com'
    },
    {
      id: 4,
      fullName: 'Rahul Verma',
      email: 'rahul@anrsoftware.com',
      role: 'ROLE_EMPLOYEE',
      companyCode: 'ANRS-DEMO',
      companyName: 'ANR Software Pvt. Ltd.',
      teamName: 'QuantumDev',
      department: 'ENGINEERING',
      reportingToEmail: 'neha@anrsoftware.com'
    },
    {
      id: 5,
      fullName: 'Aarav Mehta',
      email: 'aarav@anrsoftware.com',
      role: 'ROLE_EMPLOYEE',
      companyCode: 'ANRS-DEMO',
      companyName: 'ANR Software Pvt. Ltd.',
      teamName: 'Enterprise Sales',
      department: 'SALES',
      reportingToEmail: 'priya@anrsoftware.com'
    }
  ];

  private demoExpenses: Expense[] = [
    {
      id: 104,
      employeeName: 'Rahul Verma',
      employeeEmail: 'rahul@anrsoftware.com',
      companyCode: 'ANRS-DEMO',
      department: 'ENGINEERING',
      category: 'CLOUD_INFRA',
      currency: 'INR',
      amount: 32500,
      description: 'Production AWS RDS Multi-AZ scaling & SSL renewal',
      receiptRef: 'INV-2026-8841',
      highValueFlag: true,
      status: 'PENDING_SENIOR',
      managerRemarks: 'TL Verified by Neha Sharma — Escalated (Exceeds TL Limit)',
      createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
    },
    {
      id: 103,
      employeeName: 'Aarav Mehta',
      employeeEmail: 'aarav@anrsoftware.com',
      companyCode: 'ANRS-DEMO',
      department: 'SALES',
      category: 'TRAVEL',
      currency: 'INR',
      amount: 14800,
      description: 'Client onboarding flight & hotel stay (Bengaluru)',
      receiptRef: 'AIR-99210',
      highValueFlag: false,
      status: 'PENDING',
      createdAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString()
    },
    {
      id: 102,
      employeeName: 'Neha Sharma',
      employeeEmail: 'neha@anrsoftware.com',
      companyCode: 'ANRS-DEMO',
      department: 'ENGINEERING',
      category: 'SOFTWARE',
      currency: 'INR',
      amount: 8500,
      description: 'JetBrains & CI/CD runner annual seat renewal',
      receiptRef: 'JB-2026-441',
      highValueFlag: false,
      status: 'APPROVED',
      reviewedBy: 'priya@anrsoftware.com',
      managerRemarks: 'Supervisor Approved (Priya Nair): Verified and cleared',
      createdAt: new Date(Date.now() - 30 * 3600 * 1000).toISOString()
    },
    {
      id: 101,
      employeeName: 'Rahul Verma',
      employeeEmail: 'rahul@anrsoftware.com',
      companyCode: 'ANRS-DEMO',
      department: 'ENGINEERING',
      category: 'HARDWARE',
      currency: 'INR',
      amount: 4200,
      description: 'USB-C docking station for QA lab workstation',
      receiptRef: 'AMZ-77412',
      highValueFlag: false,
      status: 'APPROVED',
      reviewedBy: 'neha@anrsoftware.com',
      managerRemarks: 'TL Approved (Neha Sharma)',
      createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString()
    },
    {
      id: 100,
      employeeName: 'Aarav Mehta',
      employeeEmail: 'aarav@anrsoftware.com',
      companyCode: 'ANRS-DEMO',
      department: 'SALES',
      category: 'CLIENT_MEAL',
      currency: 'INR',
      amount: 6400,
      description: 'Enterprise prospect dinner — missing itemized GST bill',
      receiptRef: 'DIN-102',
      highValueFlag: false,
      status: 'REJECTED',
      reviewedBy: 'priya@anrsoftware.com',
      managerRemarks: 'Please attach itemized tax invoice',
      createdAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString()
    }
  ];

  constructor(private http: HttpClient, private auth: AuthService) {}

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.auth.getToken()}` });
  }

  submitExpense(expense: Expense): Observable<Expense> {
    if (this.auth.isDemoMode()) {
      const nextId = Math.max(100, ...this.demoExpenses.map(e => e.id || 100)) + 1;
      const created: Expense = {
        ...expense,
        id: nextId,
        employeeEmail: this.auth.getUser()?.email,
        companyCode: 'ANRS-DEMO',
        status: 'PENDING',
        highValueFlag: expense.amount >= this.demoPolicy.supervisorApprovalLimit,
        createdAt: new Date().toISOString()
      };
      this.demoExpenses = [created, ...this.demoExpenses];
      return of(created);
    }
    return this.http.post<Expense>(`${this.baseUrl}/expenses`, expense, { headers: this.headers() });
  }

  editExpense(id: number, expense: Expense): Observable<Expense> {
    if (this.auth.isDemoMode()) {
      this.demoExpenses = this.demoExpenses.map(e =>
        e.id === id
          ? { ...e, ...expense, highValueFlag: expense.amount >= this.demoPolicy.supervisorApprovalLimit }
          : e
      );
      return of(this.demoExpenses.find(e => e.id === id)!);
    }
    return this.http.put<Expense>(`${this.baseUrl}/expenses/${id}`, expense, { headers: this.headers() });
  }

  getExpenses(status: string, department: string, search: string, page: number, size: number): Observable<any> {
    if (this.auth.isDemoMode()) {
      const q = (search || '').trim().toLowerCase();
      const filtered = this.demoExpenses.filter(e => {
        if (status && status !== 'ALL' && e.status !== status) return false;
        if (department && department !== 'ALL' && e.department !== department) return false;
        if (q && !`${e.employeeName} ${e.category} ${e.description}`.toLowerCase().includes(q)) return false;
        return true;
      });
      const start = page * size;
      return of({
        content: filtered.slice(start, start + size),
        totalPages: Math.max(1, Math.ceil(filtered.length / size))
      });
    }

    let params = new HttpParams()
      .set('page', page)
      .set('size', size);
    if (status && status !== 'ALL') params = params.set('status', status);
    if (department && department !== 'ALL') params = params.set('department', department);
    if (search && search.trim()) params = params.set('search', search.trim());

    return this.http.get<any>(`${this.baseUrl}/expenses`, { headers: this.headers(), params });
  }

  getSummary(): Observable<DashboardSummary> {
    if (this.auth.isDemoMode()) {
      const list = this.demoExpenses;
      const categoryBreakdown: { [key: string]: number } = {};
      for (const e of list) {
        if (e.status !== 'REJECTED') {
          categoryBreakdown[e.category] = (categoryBreakdown[e.category] || 0) + e.amount;
        }
      }
      return of({
        totalClaims: list.length,
        pendingCount: list.filter(e => e.status === 'PENDING' || e.status === 'PENDING_SENIOR').length,
        approvedCount: list.filter(e => e.status === 'APPROVED').length,
        rejectedCount: list.filter(e => e.status === 'REJECTED').length,
        highValueCount: list.filter(e => !!e.highValueFlag).length,
        approvedAmount: list.filter(e => e.status === 'APPROVED').reduce((s, e) => s + e.amount, 0),
        categoryBreakdown
      });
    }
    return this.http.get<DashboardSummary>(`${this.baseUrl}/expenses/summary`, { headers: this.headers() });
  }

  approveExpense(id: number, remarks: string): Observable<Expense> {
    if (this.auth.isDemoMode()) {
      const reviewer = this.auth.getUser();
      this.demoExpenses = this.demoExpenses.map(e =>
        e.id === id
          ? { ...e, status: 'APPROVED', reviewedBy: reviewer?.email, managerRemarks: `Approved (${reviewer?.fullName}): ${remarks || 'Verified'}` }
          : e
      );
      return of(this.demoExpenses.find(e => e.id === id)!);
    }
    return this.http.patch<Expense>(`${this.baseUrl}/expenses/${id}/approve`, { remarks }, { headers: this.headers() });
  }

  rejectExpense(id: number, remarks: string): Observable<Expense> {
    if (this.auth.isDemoMode()) {
      const reviewer = this.auth.getUser();
      this.demoExpenses = this.demoExpenses.map(e =>
        e.id === id
          ? { ...e, status: 'REJECTED', reviewedBy: reviewer?.email, managerRemarks: remarks || `Rejected by ${reviewer?.fullName}` }
          : e
      );
      return of(this.demoExpenses.find(e => e.id === id)!);
    }
    return this.http.patch<Expense>(`${this.baseUrl}/expenses/${id}/reject`, { remarks }, { headers: this.headers() });
  }

  downloadCsv(): Observable<Blob> {
    if (this.auth.isDemoMode()) {
      const header = 'ID,Employee,Department,Category,Currency,Amount,Status,Remarks\n';
      const rows = this.demoExpenses
        .map(e => `${e.id},"${e.employeeName}",${e.department},${e.category},${e.currency},${e.amount},${e.status},"${e.managerRemarks || ''}"`)
        .join('\n');
      return of(new Blob([header + rows], { type: 'text/csv' }));
    }
    return this.http.get(`${this.baseUrl}/expenses/export/csv`, { headers: this.headers(), responseType: 'blob' });
  }

  getTeamMembers(): Observable<TeamMember[]> {
    if (this.auth.isDemoMode()) {
      return of([...this.demoTeam]);
    }
    return this.http.get<TeamMember[]>(`${this.baseUrl}/team`, { headers: this.headers() });
  }

  getCompanyPolicy(): Observable<{ tlApprovalLimit: number; supervisorApprovalLimit: number; currency: string }> {
    if (this.auth.isDemoMode()) {
      return of({ ...this.demoPolicy });
    }
    return this.http.get<{ tlApprovalLimit: number; supervisorApprovalLimit: number; currency: string }>(
      `${this.baseUrl}/team/policy`,
      { headers: this.headers() }
    );
  }

  updateCompanyPolicy(policy: { tlApprovalLimit: number; supervisorApprovalLimit: number }): Observable<any> {
    if (this.auth.isDemoMode()) {
      this.demoPolicy = { ...this.demoPolicy, ...policy };
      return of({ ...this.demoPolicy });
    }
    return this.http.put(`${this.baseUrl}/team/policy`, policy, { headers: this.headers() });
  }

  getMyHierarchy(): Observable<{ higherUps: HierarchyEntry[]; lowerDowns: HierarchyEntry[] }> {
    if (this.auth.isDemoMode()) {
      const lowerDowns: HierarchyEntry[] = this.demoTeam
        .filter(m => m.email !== this.auth.getUser()?.email)
        .map(m => ({
          id: m.id,
          fullName: m.fullName,
          email: m.email,
          teamName: m.teamName || 'Core Team',
          department: m.department || 'ENGINEERING',
          role: m.role,
          isDirect: m.reportingToEmail === this.auth.getUser()?.email ? 'Yes' : 'No'
        }));
      return of({ higherUps: [], lowerDowns });
    }
    return this.http.get<{ higherUps: HierarchyEntry[]; lowerDowns: HierarchyEntry[] }>(
      `${this.baseUrl}/team/hierarchy`,
      { headers: this.headers() }
    );
  }

  addTeamMember(member: any): Observable<TeamMember> {
    if (this.auth.isDemoMode()) {
      const nextId = Math.max(1, ...this.demoTeam.map(m => m.id)) + 1;
      const created: TeamMember = {
        id: nextId,
        fullName: member.fullName,
        email: member.email,
        role: member.role,
        companyCode: 'ANRS-DEMO',
        companyName: 'ANR Software Pvt. Ltd.',
        teamName: member.teamName || 'Core Team',
        department: member.department || 'ENGINEERING',
        reportingToEmail: member.reportingToEmail || ''
      };
      this.demoTeam = [created, ...this.demoTeam];
      return of(created);
    }
    return this.http.post<TeamMember>(`${this.baseUrl}/team/add`, member, { headers: this.headers() });
  }

  bulkUploadTeam(file: File): Observable<{ created: number; skipped: number; message: string }> {
    if (this.auth.isDemoMode()) {
      return of({ created: 0, skipped: 0, message: `Demo mode: "${file.name}" validated successfully` });
    }
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ created: number; skipped: number; message: string }>(
      `${this.baseUrl}/team/bulk-upload`,
      formData,
      { headers: this.headers() }
    );
  }

  updateMemberHierarchy(id: number, payload: any): Observable<TeamMember> {
    if (this.auth.isDemoMode()) {
      this.demoTeam = this.demoTeam.map(m => (m.id === id ? { ...m, ...payload } : m));
      return of(this.demoTeam.find(m => m.id === id)!);
    }
    return this.http.patch<TeamMember>(`${this.baseUrl}/team/${id}/role`, payload, { headers: this.headers() });
  }
}
