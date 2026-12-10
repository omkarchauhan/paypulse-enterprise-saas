import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface UserSession {
  token: string;
  fullName: string;
  email: string;
  role: 'ROLE_EMPLOYEE' | 'ROLE_MANAGER' | 'ROLE_SENIOR_ADMIN';
  companyCode: string;
  companyName: string;
  defaultCurrency: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl = 'http://localhost:8080/api/auth';
  private readonly tokenKey = 'paypulse_token';
  private readonly userKey = 'paypulse_user';

  constructor(private http: HttpClient) {}

  register(payload: any): Observable<UserSession> {
    return this.http.post<UserSession>(`${this.apiUrl}/register`, payload).pipe(
      tap(res => this.saveSession(res))
    );
  }

  login(payload: any): Observable<UserSession> {
    return this.http.post<UserSession>(`${this.apiUrl}/login`, payload).pipe(
      tap(res => this.saveSession(res))
    );
  }

  private saveSession(res: UserSession): void {
    localStorage.setItem(this.tokenKey, res.token);
    localStorage.setItem(this.userKey, JSON.stringify(res));
  }

  getToken(): string {
    return localStorage.getItem(this.tokenKey) || '';
  }

  getUser(): UserSession | null {
    const raw = localStorage.getItem(this.userKey);
    return raw ? JSON.parse(raw) : null;
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  isManager(): boolean {
    const role = this.getUser()?.role;
    return role === 'ROLE_MANAGER' || role === 'ROLE_SENIOR_ADMIN';
  }

  isSeniorAdmin(): boolean {
    return this.getUser()?.role === 'ROLE_SENIOR_ADMIN';
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
  }
}
