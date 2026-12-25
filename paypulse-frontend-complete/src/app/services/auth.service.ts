import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';

export interface UserSession {
  token: string;
  fullName: string;
  email: string;
  role: 'ROLE_EMPLOYEE' | 'ROLE_TL' | 'ROLE_SUPERVISOR' | 'ROLE_MANAGER' | 'ROLE_SENIOR_ADMIN';
  companyCode: string;
  companyName: string;
  defaultCurrency: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl = `${environment.apiUrl}/auth`;
  private readonly tokenKey = 'paypulse_token';
  private readonly userKey = 'paypulse_user';
  private readonly demoKey = 'paypulse_demo';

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

  isDemoMode(): boolean {
    return localStorage.getItem(this.demoKey) === 'true';
  }

  enterDemoMode(role: UserSession['role'] = 'ROLE_SENIOR_ADMIN', overrides?: Partial<UserSession>): UserSession {
    const demoUser: UserSession = {
      token: 'demo-session',
      fullName: overrides?.fullName || 'Omkar Chauhan',
      email: overrides?.email || 'omkar@anrsoftware.com',
      role: overrides?.role || role,
      companyCode: overrides?.companyCode || 'ANRS-DEMO',
      companyName: overrides?.companyName || 'ANR Software Pvt. Ltd.',
      defaultCurrency: overrides?.defaultCurrency || 'INR'
    };
    localStorage.setItem(this.demoKey, 'true');
    localStorage.setItem(this.tokenKey, demoUser.token);
    localStorage.setItem(this.userKey, JSON.stringify(demoUser));
    return demoUser;
  }

  isLoggedIn(): boolean {
    if (this.isDemoMode() && this.getUser()) {
      return true;
    }
    const token = this.getToken();
    if (!token) return false;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (payload.exp && Date.now() >= payload.exp * 1000) {
        this.logout();
        return false;
      }
      return true;
    } catch {
      this.logout();
      return false;
    }
  }

  isManager(): boolean {
    const role = this.getUser()?.role;
    return role === 'ROLE_TL' || role === 'ROLE_SUPERVISOR' || role === 'ROLE_MANAGER' || role === 'ROLE_SENIOR_ADMIN';
  }

  isSeniorAdmin(): boolean {
    return this.getUser()?.role === 'ROLE_SENIOR_ADMIN';
  }

  logout(): void {
    localStorage.removeItem(this.demoKey);
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
  }
}
