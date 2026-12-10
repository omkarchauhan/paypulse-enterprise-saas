import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ExpenseService } from './services/expense.service';
import { AuthService } from './services/auth.service';
import { DashboardSummary, Expense, TeamMember } from './models/expense.model';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="toast" *ngIf="toastMessage" [class.toast-error]="toastIsError">
      {{ toastMessage }}
    </div>

    <!-- SAAS ONBOARDING / LOGIN VIEW -->
    <div *ngIf="!auth.isLoggedIn()" class="auth-screen">
      <div class="auth-card">
        <div class="logo-row">
          <div class="logo-box">PP</div>
          <div>
            <h1>PayPulse SaaS</h1>
            <p>Enterprise Expense & Settlement Cloud</p>
          </div>
        </div>

        <div class="mode-switch">
          <button [class.active]="authMode === 'LOGIN'" (click)="authMode = 'LOGIN'">Sign In</button>
          <button [class.active]="authMode === 'CREATE_ORG'" (click)="authMode = 'CREATE_ORG'">New Company</button>
          <button [class.active]="authMode === 'JOIN_ORG'" (click)="authMode = 'JOIN_ORG'">Join Team</button>
        </div>

        <form (ngSubmit)="handleAuth()" class="auth-form">
          <div *ngIf="authMode !== 'LOGIN'" class="field">
            <label>Your Full Name</label>
            <input type="text" [(ngModel)]="authForm.fullName" name="fullName" placeholder="Omkar Chauhan" required />
          </div>

          <div *ngIf="authMode === 'CREATE_ORG'" class="field">
            <label>Company / Organization Name</label>
            <input type="text" [(ngModel)]="authForm.companyName" name="companyName" placeholder="ANR Software Pvt. Ltd." required />
          </div>

          <div *ngIf="authMode === 'CREATE_ORG'" class="field">
            <label>Primary Currency</label>
            <select [(ngModel)]="authForm.defaultCurrency" name="defaultCurrency">
              <option value="INR">INR (₹) — Indian Rupee</option>
              <option value="USD">USD ($) — US Dollar</option>
            </select>
          </div>

          <div *ngIf="authMode === 'JOIN_ORG'" class="field">
            <label>Company Invite Code</label>
            <input type="text" [(ngModel)]="authForm.inviteCode" name="inviteCode" placeholder="e.g. ANRS-FE21" required />
          </div>

          <div class="field">
            <label>Work Email</label>
            <input type="email" [(ngModel)]="authForm.email" name="email" placeholder="name@company.com" required />
          </div>

          <div class="field">
            <label>Password</label>
            <input type="password" [(ngModel)]="authForm.password" name="password" placeholder="••••••••" required />
          </div>

          <div *ngIf="authMode === 'JOIN_ORG'" class="field">
            <label>Team Role</label>
            <select [(ngModel)]="authForm.role" name="role">
              <option value="ROLE_EMPLOYEE">Employee (Submit Claims)</option>
              <option value="ROLE_MANAGER">L1 Team Manager</option>
              <option value="ROLE_SENIOR_ADMIN">Senior Finance / Director</option>
            </select>
          </div>

          <button type="submit" class="btn-primary full" [disabled]="loading">
            {{ loading ? 'Processing...' : (authMode === 'LOGIN' ? 'Sign In to Workspace' : (authMode === 'CREATE_ORG' ? 'Launch Company Workspace' : 'Join Company Workspace')) }}
          </button>
        </form>
      </div>
    </div>

    <!-- ENTERPRISE SAAS WORKSPACE SHELL -->
    <div *ngIf="auth.isLoggedIn()" class="saas-layout">
      <aside class="sidebar">
        <div class="sidebar-brand">
          <div class="logo-box">PP</div>
          <div>
            <strong>PayPulse</strong>
            <small>{{ auth.getUser()?.companyName }}</small>
          </div>
        </div>

        <div class="invite-box">
          <span class="invite-label">WORKSPACE INVITE CODE</span>
          <div class="invite-row">
            <code>{{ auth.getUser()?.companyCode }}</code>
            <button (click)="copyInviteCode()">Copy</button>
          </div>
        </div>

        <nav class="nav-links">
          <button [class.active]="activeTab === 'DASHBOARD'" (click)="activeTab = 'DASHBOARD'">
            Overview & Ledger
          </button>
          <button [class.active]="activeTab === 'NEW_CLAIM'" (click)="activeTab = 'NEW_CLAIM'">
            + Submit Expense
          </button>
          <button *ngIf="canManageTeam" [class.active]="activeTab === 'TEAM'" (click)="openTeamTab()">
            Team & Employees
          </button>
          <button [class.active]="activeTab === 'ANALYTICS'" (click)="activeTab = 'ANALYTICS'">
            Spend Analytics
          </button>
        </nav>

        <div class="sidebar-footer">
          <div class="user-chip">
            <strong>{{ auth.getUser()?.fullName }}</strong>
            <span>{{ roleLabel }}</span>
          </div>
          <button class="btn-logout" (click)="logout()">Sign Out</button>
        </div>
      </aside>

      <main class="main-area">
        <header class="top-header">
          <div>
            <h2>
              {{ activeTab === 'DASHBOARD' ? 'Settlement & Expense Ledger' :
                 (activeTab === 'NEW_CLAIM' ? 'New Reimbursement Claim' :
                 (activeTab === 'TEAM' ? 'Company Employee Directory' : 'Department & Category Analytics')) }}
            </h2>
            <p class="muted">Tenant: <strong>{{ auth.getUser()?.companyName }}</strong> • 24h Employee Edit Policy & Multi-Level Escalation Active</p>
          </div>
          <div class="header-actions">
            <button class="btn-outline" (click)="exportCsv()">Export CSV</button>
            <button class="btn-primary" (click)="activeTab = 'NEW_CLAIM'">+ New Claim</button>
          </div>
        </header>

        <section class="kpi-row">
          <div class="kpi">
            <span>Total Claims</span>
            <strong>{{ summary.totalClaims }}</strong>
          </div>
          <div class="kpi green">
            <span>Approved Payout</span>
            <strong>{{ currencySymbol }}{{ summary.approvedAmount | number:'1.0-0' }}</strong>
          </div>
          <div class="kpi amber">
            <span>Pending / Escalated</span>
            <strong>{{ summary.pendingCount }}</strong>
          </div>
          <div class="kpi red">
            <span>Policy Flagged (&ge;25k)</span>
            <strong>{{ summary.highValueCount }}</strong>
          </div>
        </section>

        <!-- NEW CLAIM FORM -->
        <section *ngIf="activeTab === 'NEW_CLAIM'" class="panel">
          <h3>Submit Reimbursement Claim</h3>
          <form (ngSubmit)="submitClaim()" class="grid-form">
            <div class="field">
              <label>Employee Name</label>
              <input type="text" [(ngModel)]="newExpense.employeeName" name="employeeName" required />
            </div>

            <div class="field">
              <label>Department</label>
              <select [(ngModel)]="newExpense.department" name="department">
                <option value="ENGINEERING">Engineering & Cloud</option>
                <option value="SALES">Sales & Business Dev</option>
                <option value="OPERATIONS">Operations & Admin</option>
                <option value="HR">Human Resources</option>
              </select>
            </div>

            <div class="field">
              <label>Expense Category</label>
              <select [(ngModel)]="newExpense.category" name="category">
                <option value="CLOUD_INFRA">AWS / Cloud Infrastructure</option>
                <option value="TRAVEL">Client Travel & Flight</option>
                <option value="SOFTWARE">SaaS / Software License</option>
                <option value="CLIENT_MEAL">Client Dinner & Hospitality</option>
                <option value="HARDWARE">Workstation / Hardware</option>
              </select>
            </div>

            <div class="field">
              <label>Currency & Amount</label>
              <div class="amount-group">
                <select [(ngModel)]="newExpense.currency" name="currency" class="curr-select">
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
                <input type="number" [(ngModel)]="newExpense.amount" name="amount" min="1" placeholder="12500" required />
              </div>
            </div>

            <div class="field span-2">
              <label>Business Justification</label>
              <input type="text" [(ngModel)]="newExpense.description" name="description" placeholder="Production AWS RDS scaling & SSL renewal" required />
            </div>

            <div class="field span-2">
              <label>Invoice / Receipt Reference (URL or Bill ID)</label>
              <input type="text" [(ngModel)]="newExpense.receiptRef" name="receiptRef" placeholder="INV-2026-8841 or https://..." />
            </div>

            <div class="span-2 form-btns">
              <button type="submit" class="btn-primary">Submit Claim for Approval</button>
              <button type="button" class="btn-outline" (click)="activeTab = 'DASHBOARD'">Cancel</button>
            </div>
          </form>
        </section>

        <!-- COMPANY TEAM & EMPLOYEE MANAGEMENT -->
        <section *ngIf="activeTab === 'TEAM' && canManageTeam" class="panel">
          <h3>Add Employee to {{ auth.getUser()?.companyName }}</h3>
          <form (ngSubmit)="addTeamMember()" class="grid-form" style="margin-bottom: 24px; padding-bottom: 20px; border-bottom: 1px solid #e2e8f0;">
            <div class="field">
              <label>Employee Full Name</label>
              <input type="text" [(ngModel)]="newMember.fullName" name="empName" placeholder="Rahul Verma" required />
            </div>
            <div class="field">
              <label>Work Email</label>
              <input type="email" [(ngModel)]="newMember.email" name="empEmail" placeholder="rahul@company.com" required />
            </div>
            <div class="field">
              <label>Temporary Password</label>
              <input type="text" [(ngModel)]="newMember.password" name="empPass" placeholder="Welcome@123" required />
            </div>
            <div class="field">
              <label>Approval Hierarchy Role</label>
              <select [(ngModel)]="newMember.role" name="empRole">
                <option value="ROLE_EMPLOYEE">Employee (Submit & 24h Edit)</option>
                <option value="ROLE_MANAGER">L1 Manager (Approve &lt;25K / Escalate &ge;25K)</option>
                <option value="ROLE_SENIOR_ADMIN">Senior Admin (Final High-Value Approval)</option>
              </select>
            </div>
            <div class="span-2">
              <button type="submit" class="btn-primary">+ Create Employee Account</button>
            </div>
          </form>

          <h3>Active Company Members ({{ teamMembers.length }})</h3>
          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Employee Name</th>
                  <th>Email</th>
                  <th>Current Role</th>
                  <th>Change Role</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let m of teamMembers">
                  <td>#{{ m.id }}</td>
                  <td><strong>{{ m.fullName }}</strong></td>
                  <td>{{ m.email }}</td>
                  <td><span class="badge approved">{{ m.role }}</span></td>
                  <td>
                    <select [ngModel]="m.role" (ngModelChange)="changeMemberRole(m.id, $event)" style="width: auto; padding: 5px 8px;">
                      <option value="ROLE_EMPLOYEE">ROLE_EMPLOYEE</option>
                      <option value="ROLE_MANAGER">ROLE_MANAGER</option>
                      <option value="ROLE_SENIOR_ADMIN">ROLE_SENIOR_ADMIN</option>
                    </select>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- ANALYTICS BREAKDOWN -->
        <section *ngIf="activeTab === 'ANALYTICS'" class="panel">
          <h3>Category-Wise Spend Breakdown</h3>
          <div *ngIf="categoryEntries.length === 0" class="muted">No expense data available yet.</div>
          <div class="bar-list">
            <div *ngFor="let item of categoryEntries" class="bar-item">
              <div class="bar-meta">
                <strong>{{ item.category }}</strong>
                <span>{{ currencySymbol }}{{ item.amount | number:'1.0-0' }}</span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" [style.width.%]="item.percent"></div>
              </div>
            </div>
          </div>
        </section>

        <!-- LIVE LEDGER -->
        <section *ngIf="activeTab === 'DASHBOARD'" class="panel">
          <div class="toolbar">
            <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="onFilterChange()" placeholder="Search employee, category, or notes..." />
            <select [(ngModel)]="departmentFilter" (change)="onFilterChange()">
              <option value="ALL">All Departments</option>
              <option value="ENGINEERING">Engineering</option>
              <option value="SALES">Sales</option>
              <option value="OPERATIONS">Operations</option>
              <option value="HR">HR</option>
            </select>
            <select [(ngModel)]="statusFilter" (change)="onFilterChange()">
              <option value="ALL">All Status</option>
              <option value="PENDING">Pending (L1)</option>
              <option value="PENDING_SENIOR">Escalated (Senior)</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Employee & Dept</th>
                  <th>Category & Justification</th>
                  <th>Amount</th>
                  <th>Policy / Status</th>
                  <th>Audit Remarks</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of expenses">
                  <td>#{{ item.id }}</td>
                  <td>
                    <strong>{{ item.employeeName }}</strong>
                    <div class="sub-cell">{{ item.department }}</div>
                  </td>
                  <td>
                    <strong>{{ item.category }}</strong>
                    <div class="sub-cell">{{ item.description }}</div>
                    <div *ngIf="item.receiptRef" class="receipt-tag">Ref: {{ item.receiptRef }}</div>
                  </td>
                  <td>
                    <strong>{{ item.currency === 'USD' ? '$' : '₹' }}{{ item.amount | number:'1.0-0' }}</strong>
                  </td>
                  <td>
                    <span class="badge" [ngClass]="item.status?.toLowerCase()">
                      {{ item.status === 'PENDING_SENIOR' ? 'PENDING SENIOR' : item.status }}
                    </span>
                    <div *ngIf="item.highValueFlag" class="flag-tag">HIGH VALUE (&ge;25K)</div>
                  </td>
                  <td>
                    <span class="sub-cell">{{ item.managerRemarks || '—' }}</span>
                  </td>
                  <td>
                    <ng-container *ngIf="isOwnClaim(item) && item.status === 'PENDING'">
                      <button *ngIf="isWithin24Hours(item)" class="btn-sm blue" (click)="openEditModal(item)">
                        Edit ({{ remainingHours(item) }}h left)
                      </button>
                      <span *ngIf="!isWithin24Hours(item)" class="lock-tag">Locked (24h+)</span>
                    </ng-container>

                    <ng-container *ngIf="canApproveItem(item)">
                      <button class="btn-sm green" (click)="openReviewModal(item, 'APPROVED')">
                        {{ item.status === 'PENDING' && item.highValueFlag && !isSeniorAdmin ? 'Verify & Escalate' : 'Approve' }}
                      </button>
                      <button class="btn-sm red" (click)="openReviewModal(item, 'REJECTED')">Reject</button>
                    </ng-container>

                    <span *ngIf="item.status === 'PENDING_SENIOR' && !isSeniorAdmin && canManageTeam" class="sub-cell">
                      Awaiting Senior
                    </span>
                  </td>
                </tr>
                <tr *ngIf="expenses.length === 0">
                  <td colspan="7" class="empty">No claims match your filters.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="pager" *ngIf="totalPages > 1">
            <button class="btn-outline" [disabled]="currentPage === 0" (click)="changePage(currentPage - 1)">Prev</button>
            <span>Page {{ currentPage + 1 }} of {{ totalPages }}</span>
            <button class="btn-outline" [disabled]="currentPage + 1 >= totalPages" (click)="changePage(currentPage + 1)">Next</button>
          </div>
        </section>
      </main>
    </div>

    <!-- REVIEW MODAL -->
    <div *ngIf="reviewTarget" class="modal-backdrop">
      <div class="modal-card">
        <h3>{{ reviewDecision === 'APPROVED' ? 'Approve / Escalate Claim' : 'Reject Claim' }} #{{ reviewTarget.id }}</h3>
        <p class="muted">{{ reviewTarget.employeeName }} — {{ reviewTarget.currency === 'USD' ? '$' : '₹' }}{{ reviewTarget.amount }} ({{ reviewTarget.category }})</p>
        <div class="field">
          <label>Audit / Finance Remarks</label>
          <input type="text" [(ngModel)]="reviewRemarks" placeholder="e.g. Verified invoice, cleared for payout" />
        </div>
        <div class="modal-actions">
          <button class="btn-outline" (click)="reviewTarget = null">Cancel</button>
          <button class="btn-primary" (click)="confirmReview()">Confirm {{ reviewDecision }}</button>
        </div>
      </div>
    </div>

    <!-- 24-HOUR EDIT MODAL -->
    <div *ngIf="editTarget" class="modal-backdrop">
      <div class="modal-card">
        <h3>Edit Claim #{{ editTarget.id }} (24h Window)</h3>
        <div class="field">
          <label>Department</label>
          <select [(ngModel)]="editTarget.department">
            <option value="ENGINEERING">Engineering</option>
            <option value="SALES">Sales</option>
            <option value="OPERATIONS">Operations</option>
            <option value="HR">HR</option>
          </select>
        </div>
        <div class="field">
          <label>Category</label>
          <select [(ngModel)]="editTarget.category">
            <option value="CLOUD_INFRA">AWS / Cloud Infrastructure</option>
            <option value="TRAVEL">Client Travel</option>
            <option value="SOFTWARE">Software License</option>
            <option value="CLIENT_MEAL">Client Meal</option>
            <option value="HARDWARE">Hardware</option>
          </select>
        </div>
        <div class="field">
          <label>Amount ({{ editTarget.currency }})</label>
          <input type="number" [(ngModel)]="editTarget.amount" min="1" />
        </div>
        <div class="field">
          <label>Justification</label>
          <input type="text" [(ngModel)]="editTarget.description" />
        </div>
        <div class="field">
          <label>Receipt Reference</label>
          <input type="text" [(ngModel)]="editTarget.receiptRef" />
        </div>
        <div class="modal-actions">
          <button class="btn-outline" (click)="editTarget = null">Cancel</button>
          <button class="btn-primary" (click)="saveEditedClaim()">Save Changes</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: block; }
    .toast { position: fixed; top: 16px; right: 16px; background: #15803d; color: #fff; padding: 12px 18px; border-radius: 8px; font-weight: 600; z-index: 2000; box-shadow: 0 8px 24px rgba(0,0,0,0.18); }
    .toast-error { background: #dc2626; }
    .auth-screen { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%); }
    .auth-card { background: #fff; width: 100%; max-width: 440px; border-radius: 16px; padding: 28px; box-shadow: 0 20px 40px rgba(0,0,0,0.25); }
    .logo-row { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
    .logo-box { width: 42px; height: 42px; border-radius: 10px; background: #1d4ed8; color: #fff; font-weight: 800; display: flex; align-items: center; justify-content: center; font-size: 1.05rem; }
    .logo-row h1 { margin: 0; font-size: 1.4rem; }
    .logo-row p { margin: 2px 0 0; color: #64748b; font-size: 0.85rem; }
    .mode-switch { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: #f1f5f9; padding: 4px; border-radius: 10px; margin-bottom: 18px; }
    .mode-switch button { border: none; background: transparent; padding: 8px 4px; border-radius: 7px; font-weight: 600; font-size: 0.82rem; cursor: pointer; color: #475569; }
    .mode-switch button.active { background: #fff; color: #1d4ed8; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    .field { display: flex; flex-direction: column; gap: 5px; margin-bottom: 13px; }
    .field label { font-size: 0.82rem; font-weight: 600; color: #334155; }
    input, select { padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 0.92rem; width: 100%; background: #fff; }
    .btn-primary { background: #1d4ed8; color: #fff; border: none; padding: 10px 16px; border-radius: 8px; font-weight: 600; cursor: pointer; }
    .btn-primary.full { width: 100%; margin-top: 6px; padding: 12px; }
    .btn-outline { background: #fff; border: 1px solid #cbd5e1; color: #0f172a; padding: 9px 14px; border-radius: 8px; font-weight: 600; cursor: pointer; }
    .saas-layout { display: flex; min-height: 100vh; }
    .sidebar { width: 260px; background: #0f172a; color: #f8fafc; padding: 20px 16px; display: flex; flex-direction: column; gap: 20px; flex-shrink: 0; }
    .sidebar-brand { display: flex; align-items: center; gap: 10px; }
    .sidebar-brand strong { display: block; font-size: 1.1rem; }
    .sidebar-brand small { color: #94a3b8; font-size: 0.78rem; }
    .invite-box { background: #1e293b; padding: 12px; border-radius: 10px; border: 1px solid #334155; }
    .invite-label { font-size: 0.68rem; color: #94a3b8; letter-spacing: 0.05em; display: block; margin-bottom: 6px; }
    .invite-row { display: flex; justify-content: space-between; align-items: center; }
    .invite-row code { font-weight: 700; color: #38bdf8; font-size: 0.95rem; }
    .invite-row button { background: #334155; color: #fff; border: none; padding: 4px 10px; border-radius: 6px; font-size: 0.75rem; cursor: pointer; }
    .nav-links { display: flex; flex-direction: column; gap: 6px; flex: 1; }
    .nav-links button { text-align: left; background: transparent; border: none; color: #cbd5e1; padding: 10px 12px; border-radius: 8px; font-weight: 600; cursor: pointer; }
    .nav-links button.active { background: #1d4ed8; color: #fff; }
    .sidebar-footer { border-top: 1px solid #1e293b; padding-top: 14px; display: flex; flex-direction: column; gap: 10px; }
    .user-chip strong { display: block; font-size: 0.9rem; }
    .user-chip span { font-size: 0.76rem; color: #94a3b8; }
    .btn-logout { background: #1e293b; color: #f87171; border: 1px solid #334155; padding: 8px; border-radius: 8px; font-weight: 600; cursor: pointer; }
    .main-area { flex: 1; padding: 24px; max-width: 1180px; }
    .top-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 20px; }
    .top-header h2 { margin: 0; font-size: 1.45rem; }
    .muted { color: #64748b; font-size: 0.88rem; margin: 4px 0 0; }
    .header-actions { display: flex; gap: 10px; }
    .kpi-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 14px; margin-bottom: 20px; }
    .kpi { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; }
    .kpi span { font-size: 0.78rem; color: #64748b; font-weight: 700; text-transform: uppercase; display: block; margin-bottom: 6px; }
    .kpi strong { font-size: 1.55rem; }
    .kpi.green strong { color: #15803d; }
    .kpi.amber strong { color: #d97706; }
    .kpi.red strong { color: #dc2626; }
    .panel { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px; }
    .panel h3 { margin: 0 0 16px; }
    .grid-form { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
    .span-2 { grid-column: span 2; }
    .amount-group { display: flex; gap: 8px; }
    .curr-select { width: 110px; flex-shrink: 0; }
    .form-btns { display: flex; gap: 10px; }
    .toolbar { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }
    .toolbar input { flex: 1; min-width: 220px; }
    .toolbar select { width: auto; min-width: 160px; }
    .table-scroll { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; min-width: 780px; }
    th { background: #f8fafc; text-align: left; padding: 12px; font-size: 0.8rem; color: #475569; border-bottom: 1px solid #e2e8f0; }
    td { padding: 12px; border-bottom: 1px solid #f1f5f9; font-size: 0.9rem; vertical-align: top; }
    .sub-cell { font-size: 0.78rem; color: #64748b; margin-top: 2px; }
    .receipt-tag { font-size: 0.74rem; color: #1d4ed8; margin-top: 3px; }
    .badge { display: inline-block; padding: 3px 9px; border-radius: 6px; font-size: 0.75rem; font-weight: 700; }
    .badge.approved { background: #dcfce7; color: #15803d; }
    .badge.rejected { background: #fee2e2; color: #b91c1c; }
    .badge.pending { background: #fef3c7; color: #b45309; }
    .badge.pending_senior { background: #e0e7ff; color: #3730a3; }
    .flag-tag { display: inline-block; margin-top: 4px; background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; font-size: 0.68rem; font-weight: 700; padding: 2px 6px; border-radius: 4px; }
    .lock-tag { display: inline-block; background: #f1f5f9; color: #64748b; font-size: 0.72rem; font-weight: 600; padding: 3px 7px; border-radius: 5px; margin-right: 5px; }
    .btn-sm { border: none; color: #fff; padding: 6px 10px; border-radius: 6px; font-size: 0.78rem; font-weight: 600; cursor: pointer; margin-right: 5px; margin-bottom: 4px; }
    .btn-sm.green { background: #16a34a; }
    .btn-sm.red { background: #dc2626; }
    .btn-sm.blue { background: #2563eb; }
    .empty { text-align: center; padding: 28px; color: #64748b; }
    .pager { display: flex; justify-content: flex-end; align-items: center; gap: 12px; margin-top: 14px; }
    .bar-list { display: flex; flex-direction: column; gap: 14px; }
    .bar-meta { display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 0.9rem; }
    .bar-track { height: 10px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
    .bar-fill { height: 100%; background: #1d4ed8; border-radius: 999px; }
    .modal-backdrop { position: fixed; inset: 0; background: rgba(15,23,42,0.55); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 1500; }
    .modal-card { background: #fff; border-radius: 14px; padding: 24px; width: 100%; max-width: 440px; }
    .modal-card h3 { margin: 0 0 10px; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; }
    @media (max-width: 820px) {
      .saas-layout { flex-direction: column; }
      .sidebar { width: 100%; }
      .grid-form { grid-template-columns: 1fr; }
      .span-2 { grid-column: span 1; }
    }
  `]
})
export class AppComponent implements OnInit {
  authMode: 'LOGIN' | 'CREATE_ORG' | 'JOIN_ORG' = 'LOGIN';
  activeTab: 'DASHBOARD' | 'NEW_CLAIM' | 'TEAM' | 'ANALYTICS' = 'DASHBOARD';
  loading = false;
  toastMessage = '';
  toastIsError = false;

  authForm = {
    fullName: '',
    companyName: '',
    inviteCode: '',
    defaultCurrency: 'INR',
    email: '',
    password: '',
    role: 'ROLE_EMPLOYEE'
  };

  newExpense: Expense = {
    employeeName: '',
    department: 'ENGINEERING',
    category: 'CLOUD_INFRA',
    currency: 'INR',
    amount: 0,
    description: '',
    receiptRef: ''
  };

  newMember = {
    fullName: '',
    email: '',
    password: 'Welcome@123',
    role: 'ROLE_EMPLOYEE'
  };

  teamMembers: TeamMember[] = [];
  expenses: Expense[] = [];
  summary: DashboardSummary = {
    totalClaims: 0, pendingCount: 0, approvedCount: 0, rejectedCount: 0,
    highValueCount: 0, approvedAmount: 0, categoryBreakdown: {}
  };

  searchQuery = '';
  statusFilter = 'ALL';
  departmentFilter = 'ALL';
  currentPage = 0;
  totalPages = 0;

  reviewTarget: Expense | null = null;
  reviewDecision: 'APPROVED' | 'REJECTED' = 'APPROVED';
  reviewRemarks = '';
  editTarget: Expense | null = null;

  constructor(public auth: AuthService, private expenseService: ExpenseService) {}

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) {
      this.initUserDefaults();
      this.loadDashboard();
    }
  }

  get canManageTeam(): boolean {
    const r = this.auth.getUser()?.role;
    return r === 'ROLE_MANAGER' || r === 'ROLE_SENIOR_ADMIN';
  }

  get isSeniorAdmin(): boolean {
    return this.auth.getUser()?.role === 'ROLE_SENIOR_ADMIN';
  }

  get roleLabel(): string {
    const r = this.auth.getUser()?.role;
    if (r === 'ROLE_SENIOR_ADMIN') return 'Senior Finance / Director';
    if (r === 'ROLE_MANAGER') return 'Workspace Admin / Manager';
    return 'Team Employee';
  }

  get currencySymbol(): string {
    return this.auth.getUser()?.defaultCurrency === 'USD' ? '$' : '₹';
  }

  get categoryEntries(): { category: string; amount: number; percent: number }[] {
    const map = this.summary.categoryBreakdown || {};
    const values = Object.values(map);
    const max = values.length ? Math.max(...values) : 1;
    return Object.entries(map).map(([category, amount]) => ({
      category,
      amount,
      percent: Math.round((amount / max) * 100)
    }));
  }

  private initUserDefaults(): void {
    const user = this.auth.getUser();
    this.newExpense.employeeName = user?.fullName || '';
    this.newExpense.currency = user?.defaultCurrency || 'INR';
  }

  isOwnClaim(item: Expense): boolean {
    return item.employeeEmail?.toLowerCase() === this.auth.getUser()?.email?.toLowerCase();
  }

  isWithin24Hours(item: Expense): boolean {
    if (!item.createdAt) return true;
    const diffHours = (Date.now() - new Date(item.createdAt).getTime()) / (1000 * 60 * 60);
    return diffHours < 24;
  }

  remainingHours(item: Expense): number {
    if (!item.createdAt) return 24;
    const diffHours = (Date.now() - new Date(item.createdAt).getTime()) / (1000 * 60 * 60);
    return Math.max(1, Math.ceil(24 - diffHours));
  }

  canApproveItem(item: Expense): boolean {
    if (!this.canManageTeam) return false;
    if (item.status === 'PENDING') return true;
    if (item.status === 'PENDING_SENIOR' && this.isSeniorAdmin) return true;
    return false;
  }

  openTeamTab(): void {
    this.activeTab = 'TEAM';
    this.expenseService.getTeamMembers().subscribe({
      next: (list) => (this.teamMembers = list),
      error: () => this.showToast('Unable to load team members', true)
    });
  }

  addTeamMember(): void {
    this.expenseService.addTeamMember(this.newMember).subscribe({
      next: () => {
        this.showToast(`Employee ${this.newMember.fullName} added!`);
        this.newMember = { fullName: '', email: '', password: 'Welcome@123', role: 'ROLE_EMPLOYEE' };
        this.openTeamTab();
      },
      error: (err) => this.showToast(err.error?.error || 'Failed to add employee', true)
    });
  }

  changeMemberRole(id: number, role: string): void {
    this.expenseService.updateMemberRole(id, role).subscribe({
      next: () => this.showToast('Employee role updated!'),
      error: () => this.showToast('Failed to update role', true)
    });
  }

  openEditModal(item: Expense): void {
    this.editTarget = { ...item };
  }

  saveEditedClaim(): void {
    if (!this.editTarget?.id) return;
    this.expenseService.editExpense(this.editTarget.id, this.editTarget).subscribe({
      next: () => {
        this.showToast(`Claim #${this.editTarget?.id} updated!`);
        this.editTarget = null;
        this.loadDashboard();
      },
      error: (err) => this.showToast(err.error?.error || 'Edit locked or failed', true)
    });
  }

  handleAuth(): void {
    this.loading = true;
    const payload: any = { email: this.authForm.email, password: this.authForm.password };
    if (this.authMode === 'CREATE_ORG') {
      payload.fullName = this.authForm.fullName;
      payload.companyName = this.authForm.companyName;
      payload.defaultCurrency = this.authForm.defaultCurrency;
    } else if (this.authMode === 'JOIN_ORG') {
      payload.fullName = this.authForm.fullName;
      payload.inviteCode = this.authForm.inviteCode;
      payload.role = this.authForm.role;
    }
    const obs = this.authMode === 'LOGIN' ? this.auth.login(payload) : this.auth.register(payload);
    obs.subscribe({
      next: (res) => {
        this.loading = false;
        this.initUserDefaults();
        this.showToast(`Welcome to ${res.companyName}, ${res.fullName}!`);
        this.loadDashboard();
      },
      error: (err) => {
        this.loading = false;
        this.showToast(err.error?.error || 'Authentication failed', true);
      }
    });
  }

  logout(): void {
    this.auth.logout();
    this.expenses = [];
  }

  copyInviteCode(): void {
    const code = this.auth.getUser()?.companyCode || '';
    navigator.clipboard?.writeText(code);
    this.showToast(`Invite code ${code} copied!`);
  }

  loadDashboard(): void {
    this.expenseService.getSummary().subscribe({ next: (data) => (this.summary = data) });
    this.expenseService.getExpenses(this.statusFilter, this.departmentFilter, this.searchQuery, this.currentPage, 8).subscribe({
      next: (pageData) => {
        this.expenses = pageData.content;
        this.totalPages = pageData.totalPages;
      }
    });
  }

  onFilterChange(): void {
    this.currentPage = 0;
    this.loadDashboard();
  }

  changePage(page: number): void {
    this.currentPage = page;
    this.loadDashboard();
  }

  submitClaim(): void {
    if (!this.newExpense.employeeName || !this.newExpense.amount || !this.newExpense.description) {
      this.showToast('Please fill required claim fields', true);
      return;
    }
    this.expenseService.submitExpense(this.newExpense).subscribe({
      next: () => {
        this.showToast('Reimbursement claim submitted!');
        this.newExpense.amount = 0;
        this.newExpense.description = '';
        this.newExpense.receiptRef = '';
        this.activeTab = 'DASHBOARD';
        this.loadDashboard();
      },
      error: (err) => this.showToast(err.error?.error || 'Failed to submit claim', true)
    });
  }

  openReviewModal(item: Expense, decision: 'APPROVED' | 'REJECTED'): void {
    this.reviewTarget = item;
    this.reviewDecision = decision;
    this.reviewRemarks = decision === 'APPROVED' ? 'Verified and cleared' : '';
  }

  confirmReview(): void {
    if (!this.reviewTarget?.id) return;
    const id = this.reviewTarget.id;
    const obs = this.reviewDecision === 'APPROVED'
      ? this.expenseService.approveExpense(id, this.reviewRemarks)
      : this.expenseService.rejectExpense(id, this.reviewRemarks);

    obs.subscribe({
      next: () => {
        this.showToast(`Claim #${id} processed!`);
        this.reviewTarget = null;
        this.loadDashboard();
      },
      error: (err) => this.showToast(err.error?.error || 'Action failed', true)
    });
  }

  exportCsv(): void {
    this.expenseService.downloadCsv().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `paypulse-ledger-${this.auth.getUser()?.companyCode || 'export'}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        this.showToast('Ledger CSV downloaded!');
      }
    });
  }

  private showToast(msg: string, isError = false): void {
    this.toastMessage = msg;
    this.toastIsError = isError;
    setTimeout(() => (this.toastMessage = ''), 3000);
  }
}
