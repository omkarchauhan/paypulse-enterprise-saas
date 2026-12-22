import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DashboardSummary, Expense, HierarchyEntry, TeamMember } from '../models/expense.model';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ExpenseService {
  private readonly baseUrl = environment.apiUrl;

  constructor(private http: HttpClient, private auth: AuthService) {}

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.auth.getToken()}` });
  }

  submitExpense(expense: Expense): Observable<Expense> {
    return this.http.post<Expense>(`${this.baseUrl}/expenses`, expense, { headers: this.headers() });
  }

  editExpense(id: number, expense: Expense): Observable<Expense> {
    return this.http.put<Expense>(`${this.baseUrl}/expenses/${id}`, expense, { headers: this.headers() });
  }

  getExpenses(status: string, department: string, search: string, page: number, size: number): Observable<any> {
    let params = new HttpParams()
      .set('page', page)
      .set('size', size);
    if (status && status !== 'ALL') params = params.set('status', status);
    if (department && department !== 'ALL') params = params.set('department', department);
    if (search && search.trim()) params = params.set('search', search.trim());

    return this.http.get<any>(`${this.baseUrl}/expenses`, { headers: this.headers(), params });
  }

  getSummary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${this.baseUrl}/expenses/summary`, { headers: this.headers() });
  }

  approveExpense(id: number, remarks: string): Observable<Expense> {
    return this.http.patch<Expense>(`${this.baseUrl}/expenses/${id}/approve`, { remarks }, { headers: this.headers() });
  }

  rejectExpense(id: number, remarks: string): Observable<Expense> {
    return this.http.patch<Expense>(`${this.baseUrl}/expenses/${id}/reject`, { remarks }, { headers: this.headers() });
  }

  downloadCsv(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/expenses/export/csv`, { headers: this.headers(), responseType: 'blob' });
  }

  getTeamMembers(): Observable<TeamMember[]> {
    return this.http.get<TeamMember[]>(`${this.baseUrl}/team`, { headers: this.headers() });
  }

  getCompanyPolicy(): Observable<{ tlApprovalLimit: number; supervisorApprovalLimit: number; currency: string }> {
    return this.http.get<{ tlApprovalLimit: number; supervisorApprovalLimit: number; currency: string }>(
      `${this.baseUrl}/team/policy`,
      { headers: this.headers() }
    );
  }

  updateCompanyPolicy(policy: { tlApprovalLimit: number; supervisorApprovalLimit: number }): Observable<any> {
    return this.http.put(`${this.baseUrl}/team/policy`, policy, { headers: this.headers() });
  }

  getMyHierarchy(): Observable<{ higherUps: HierarchyEntry[]; lowerDowns: HierarchyEntry[] }> {
    return this.http.get<{ higherUps: HierarchyEntry[]; lowerDowns: HierarchyEntry[] }>(
      `${this.baseUrl}/team/hierarchy`,
      { headers: this.headers() }
    );
  }

  addTeamMember(member: any): Observable<TeamMember> {
    return this.http.post<TeamMember>(`${this.baseUrl}/team/add`, member, { headers: this.headers() });
  }

  bulkUploadTeam(file: File): Observable<{ created: number; skipped: number; message: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ created: number; skipped: number; message: string }>(
      `${this.baseUrl}/team/bulk-upload`,
      formData,
      { headers: this.headers() }
    );
  }

  updateMemberHierarchy(id: number, payload: any): Observable<TeamMember> {
    return this.http.patch<TeamMember>(`${this.baseUrl}/team/${id}/role`, payload, { headers: this.headers() });
  }
}
