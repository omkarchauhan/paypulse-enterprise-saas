import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DashboardSummary, Expense, TeamMember } from '../models/expense.model';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class ExpenseService {
  private readonly baseUrl = 'http://localhost:8080/api';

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

  addTeamMember(member: { fullName: string; email: string; password: string; role: string }): Observable<TeamMember> {
    return this.http.post<TeamMember>(`${this.baseUrl}/team/add`, member, { headers: this.headers() });
  }

  updateMemberRole(id: number, role: string): Observable<TeamMember> {
    return this.http.patch<TeamMember>(`${this.baseUrl}/team/${id}/role`, { role }, { headers: this.headers() });
  }
}
