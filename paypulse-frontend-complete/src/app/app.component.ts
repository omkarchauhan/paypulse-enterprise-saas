import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ExpenseService } from './services/expense.service';
import { AuthService } from './services/auth.service';
import { DashboardSummary, Expense, HierarchyEntry, TeamMember } from './models/expense.model';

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
            <h1>PayPulse</h1>
            <p>Enterprise Expense &amp; Multi-Band Governance</p>
          </div>
        </div>

        <div class="mode-switch">
          <button type="button" [class.active]="authMode === 'LOGIN'" (click)="authMode = 'LOGIN'">Sign In</button>
          <button type="button" [class.active]="authMode === 'CREATE_ORG'" (click)="authMode = 'CREATE_ORG'">New Company</button>
          <button type="button" [class.active]="authMode === 'JOIN_ORG'" (click)="authMode = 'JOIN_ORG'">Join Team</button>
        </div>

        <form (ngSubmit)="handleAuth()" class="auth-form">
          <div *ngIf="authMode !== 'LOGIN'" class="field">
            <label for="authFullName">Your Full Name</label>
            <input id="authFullName" type="text" [(ngModel)]="authForm.fullName" name="fullName" placeholder="Omkar Chauhan" required />
          </div>

          <div *ngIf="authMode === 'CREATE_ORG'" class="field">
            <label for="authCompanyName">Company / Organization Name</label>
            <input id="authCompanyName" type="text" [(ngModel)]="authForm.companyName" name="companyName" placeholder="ANR Software Pvt. Ltd." required />
          </div>

          <div *ngIf="authMode === 'CREATE_ORG'" class="field">
            <label for="authCurrency">Primary Currency</label>
            <select id="authCurrency" [(ngModel)]="authForm.defaultCurrency" name="defaultCurrency">
              <option value="INR">INR (₹) — Indian Rupee</option>
              <option value="USD">USD ($) — US Dollar</option>
            </select>
          </div>

          <div *ngIf="authMode === 'JOIN_ORG'" class="field">
            <label for="authInviteCode">Company Invite Code</label>
            <input id="authInviteCode" type="text" [(ngModel)]="authForm.inviteCode" name="inviteCode" placeholder="e.g. ANRS-FE21" required />
          </div>

          <div class="field">
            <label for="authEmail">Work Email</label>
            <input id="authEmail" type="email" [(ngModel)]="authForm.email" name="email" placeholder="name@company.com" required />
          </div>

          <div class="field">
            <label for="authPassword">Password</label>
            <input id="authPassword" type="password" [(ngModel)]="authForm.password" name="password" placeholder="••••••••" required />
          </div>

          <div *ngIf="authMode === 'JOIN_ORG'" class="field">
            <label for="authRole">Band / Role</label>
            <select id="authRole" [(ngModel)]="authForm.role" name="role">
              <option value="ROLE_EMPLOYEE">Employee (Submit Claims)</option>
              <option value="ROLE_TL">Team Lead (TL Limit Approval)</option>
              <option value="ROLE_SUPERVISOR">Supervisor (Mid-Tier Approval)</option>
              <option value="ROLE_SENIOR_ADMIN">Senior Finance / Director</option>
            </select>
          </div>

          <button type="submit" class="btn-primary full" [disabled]="loading">
            {{ loading ? 'Processing...' : (authMode === 'LOGIN' ? 'Sign In to Workspace' : (authMode === 'CREATE_ORG' ? 'Launch Company Workspace' : 'Join Company Workspace')) }}
          </button>
        </form>

        <div class="demo-divider"><span>or</span></div>
        <button type="button" class="btn-outline full" (click)="launchDemo()">
          Explore Interactive Demo (No Account Needed)
        </button>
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
            <button type="button" (click)="copyInviteCode()">Copy</button>
          </div>
        </div>

        <nav class="nav-links">
          <button type="button" [class.active]="activeTab === 'DASHBOARD'" (click)="activeTab = 'DASHBOARD'">
            Overview &amp; Ledger
          </button>
          <button type="button" [class.active]="activeTab === 'NEW_CLAIM'" (click)="activeTab = 'NEW_CLAIM'">
            + Submit Expense
          </button>
          <button type="button" [class.active]="activeTab === 'HIERARCHY'" (click)="openHierarchyTab()">
            My Higher Ups &amp; Team
          </button>
          <button type="button" *ngIf="canManageTeam" [class.active]="activeTab === 'TEAM'" (click)="openTeamTab()">
            Org Directory &amp; Limits
          </button>
          <button type="button" [class.active]="activeTab === 'ANALYTICS'" (click)="activeTab = 'ANALYTICS'">
            Spend Analytics
          </button>
        </nav>

        <div class="sidebar-footer">
          <div class="user-chip">
            <strong>{{ auth.getUser()?.fullName }}</strong>
            <span>{{ roleLabel }}</span>
          </div>
          <button type="button" class="btn-logout" (click)="logout()">Sign Out</button>
        </div>
      </aside>

      <main class="main-area">
        <header class="top-header">
          <div>
            <h2>
              {{ activeTab === 'DASHBOARD' ? 'Settlement & Expense Ledger' :
                 (activeTab === 'NEW_CLAIM' ? 'New Reimbursement Claim' :
                 (activeTab === 'HIERARCHY' ? 'Reporting Hierarchy & Approvers' :
                 (activeTab === 'TEAM' ? 'Organization Directory & Policy Limits' : 'Department & Category Analytics'))) }}
            </h2>
            <p class="muted">
              Tenant: <strong>{{ auth.getUser()?.companyName }}</strong> •
              TL Limit: <strong class="tabular">{{ currencySymbol }}{{ policy.tlApprovalLimit | number:'1.0-0' }}</strong> •
              Supervisor Limit: <strong class="tabular">{{ currencySymbol }}{{ policy.supervisorApprovalLimit | number:'1.0-0' }}</strong>
            </p>
          </div>
          <div class="header-actions">
            <span *ngIf="auth.isDemoMode()" class="demo-pill">DEMO WORKSPACE</span>
            <span class="active-user-pill">
              {{ auth.getUser()?.fullName }} • {{ roleLabel }}
            </span>
            <button type="button" class="btn-outline" (click)="exportCsv()">Export CSV</button>
            <button type="button" class="btn-primary" (click)="activeTab = 'NEW_CLAIM'">+ New Claim</button>
          </div>
        </header>

        <section class="kpi-row">
          <div class="kpi">
            <span>Total Claims</span>
            <strong class="tabular">{{ summary.totalClaims }}</strong>
          </div>
          <div class="kpi green">
            <span>Approved Payout</span>
            <strong class="tabular">{{ currencySymbol }}{{ summary.approvedAmount | number:'1.0-0' }}</strong>
          </div>
          <div class="kpi amber">
            <span>Pending / Escalated</span>
            <strong class="tabular">{{ summary.pendingCount }}</strong>
          </div>
          <div class="kpi red">
            <span>Policy Flagged (&ge;{{ currencySymbol }}{{ policy.supervisorApprovalLimit | number:'1.0-0' }})</span>
            <strong class="tabular">{{ summary.highValueCount }}</strong>
          </div>
        </section>

        <!-- MY HIGHER UPS & LOWER DOWNS (ENTERPRISE MATRIX) -->
        <section *ngIf="activeTab === 'HIERARCHY'" class="panel">
          <div class="sub-tabs">
            <button type="button" [class.active]="hierarchySubTab === 'HIGHER_UPS'" (click)="hierarchySubTab = 'HIGHER_UPS'">
              Current Higher Ups ({{ higherUps.length }})
            </button>
            <button type="button" [class.active]="hierarchySubTab === 'LOWER_DOWNS'" (click)="hierarchySubTab = 'LOWER_DOWNS'">
              Lower Downs / Reportees ({{ lowerDowns.length }})
            </button>
          </div>

          <div *ngIf="loadingHierarchy" class="state-box">Loading reporting hierarchy...</div>

          <div *ngIf="!loadingHierarchy && hierarchySubTab === 'HIGHER_UPS'">
            <p class="muted section-lead">
              <strong>Following higher-ups can review and approve your expense claims</strong> based on company band limits (TL &le; {{ currencySymbol }}{{ policy.tlApprovalLimit }}, Supervisor &le; {{ currencySymbol }}{{ policy.supervisorApprovalLimit }}, Senior Admin &gt; {{ currencySymbol }}{{ policy.supervisorApprovalLimit }}):
            </p>
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Team</th>
                    <th>Department</th>
                    <th>Authority Band</th>
                    <th>Is Direct Relationship</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let h of higherUps">
                    <td>
                      <strong>{{ h.fullName }}</strong>
                      <div class="sub-cell">{{ h.email }}</div>
                    </td>
                    <td>{{ h.teamName }}</td>
                    <td>{{ h.department }}</td>
                    <td><span class="badge approved">{{ formatRole(h.role) }}</span></td>
                    <td>
                      <span class="badge" [ngClass]="h.isDirect === 'Yes' ? 'approved' : 'pending'">
                        {{ h.isDirect }}
                      </span>
                    </td>
                  </tr>
                  <tr *ngIf="higherUps.length === 0">
                    <td colspan="5" class="empty">No specific higher-ups mapped yet. Contact your Workspace Admin to assign your reporting manager.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div *ngIf="!loadingHierarchy && hierarchySubTab === 'LOWER_DOWNS'">
            <p class="muted section-lead">
              <strong>Employees reporting directly or indirectly under your approval hierarchy:</strong>
            </p>
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Team</th>
                    <th>Department</th>
                    <th>Role Band</th>
                    <th>Is Direct Relationship</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let l of lowerDowns">
                    <td>
                      <strong>{{ l.fullName }}</strong>
                      <div class="sub-cell">{{ l.email }}</div>
                    </td>
                    <td>{{ l.teamName }}</td>
                    <td>{{ l.department }}</td>
                    <td><span class="badge pending_senior">{{ formatRole(l.role) }}</span></td>
                    <td>
                      <span class="badge" [ngClass]="l.isDirect === 'Yes' ? 'approved' : 'pending'">
                        {{ l.isDirect }}
                      </span>
                    </td>
                  </tr>
                  <tr *ngIf="lowerDowns.length === 0">
                    <td colspan="5" class="empty">No employees are currently assigned under your reporting line.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- NEW CLAIM FORM -->
        <section *ngIf="activeTab === 'NEW_CLAIM'" class="panel">
          <h3>Submit Reimbursement Claim</h3>
          <form (ngSubmit)="submitClaim()" class="grid-form">
            <div class="field">
              <label>Submitted By (Logged-In Account)</label>
              <input type="text" [(ngModel)]="newExpense.employeeName" name="employeeName" readonly class="input-readonly" />
            </div>

            <div class="field">
              <label>Department</label>
              <select [(ngModel)]="newExpense.department" name="department">
                <option value="ENGINEERING">Engineering &amp; Cloud</option>
                <option value="SALES">Sales &amp; Business Dev</option>
                <option value="OPERATIONS">Operations &amp; Admin</option>
                <option value="HR">Human Resources</option>
              </select>
            </div>

            <div class="field">
              <label>Expense Category</label>
              <select [(ngModel)]="newExpense.category" name="category">
                <option value="CLOUD_INFRA">AWS / Cloud Infrastructure</option>
                <option value="TRAVEL">Client Travel &amp; Flight</option>
                <option value="SOFTWARE">SaaS / Software License</option>
                <option value="CLIENT_MEAL">Client Dinner &amp; Hospitality</option>
                <option value="HARDWARE">Workstation / Hardware</option>
              </select>
            </div>

            <div class="field">
              <label>Currency &amp; Amount</label>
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

        <!-- COMPANY TEAM, REPORTING MATRIX & CONFIGURABLE LIMITS -->
        <section *ngIf="activeTab === 'TEAM' && canManageTeam" class="panel">
          <!-- COMPANY CONFIGURABLE APPROVAL LIMITS -->
          <div class="policy-card">
            <div>
              <strong>Company Band Approval Thresholds (Maker-Checker Governance)</strong>
              <p class="muted">Set max amount a Team Lead (TL) and Supervisor can approve. Claims above Supervisor limit require Senior Admin sign-off.</p>
            </div>
            <div class="policy-inputs">
              <div class="policy-field">
                <label>TL Max Limit ({{ currencySymbol }})</label>
                <input type="number" [(ngModel)]="policy.tlApprovalLimit" min="0" />
              </div>
              <div class="policy-field">
                <label>Supervisor Max Limit ({{ currencySymbol }})</label>
                <input type="number" [(ngModel)]="policy.supervisorApprovalLimit" min="0" />
              </div>
              <button type="button" class="btn-primary" (click)="savePolicyLimits()">Save Limits</button>
            </div>
          </div>

          <!-- BULK CSV UPLOAD BOX -->
          <div class="bulk-box">
            <div>
              <strong>Bulk Import Company Employees (CSV)</strong>
              <p class="muted">Columns: <code>fullName,email,password,role,teamName,department,reportingToEmail</code></p>
            </div>
            <div class="bulk-actions">
              <button type="button" class="btn-outline" (click)="downloadSampleCsv()">Download Sample CSV</button>
              <label class="btn-primary file-btn">
                Upload Employee CSV
                <input type="file" accept=".csv" (change)="onBulkFileSelected($event)" hidden />
              </label>
            </div>
          </div>

          <h3>Add Employee &amp; Assign Higher Up</h3>
          <form (ngSubmit)="addTeamMember()" class="grid-form form-divider">
            <div class="field">
              <label>Employee Full Name</label>
              <input type="text" [(ngModel)]="newMember.fullName" name="empName" placeholder="Rahul Verma" required />
            </div>
            <div class="field">
              <label>Work Email</label>
              <input type="email" [(ngModel)]="newMember.email" name="empEmail" placeholder="rahul@company.com" required />
            </div>
            <div class="field">
              <label>Team Name</label>
              <input type="text" [(ngModel)]="newMember.teamName" name="empTeam" placeholder="QuantumDev / Back Office" required />
            </div>
            <div class="field">
              <label>Department</label>
              <select [(ngModel)]="newMember.department" name="empDept">
                <option value="ENGINEERING">ENGINEERING</option>
                <option value="OPERATIONS">OPERATIONS</option>
                <option value="SALES">SALES</option>
                <option value="HR">HR</option>
              </select>
            </div>
            <div class="field">
              <label>Band / Approval Role</label>
              <select [(ngModel)]="newMember.role" name="empRole">
                <option value="ROLE_EMPLOYEE">Band 1: Employee (Submit Only)</option>
                <option value="ROLE_TL">Band 2: Team Lead (Approve &le; {{ currencySymbol }}{{ policy.tlApprovalLimit }})</option>
                <option value="ROLE_SUPERVISOR">Band 3: Supervisor (Approve &le; {{ currencySymbol }}{{ policy.supervisorApprovalLimit }})</option>
                <option value="ROLE_SENIOR_ADMIN">Band 4: Senior Admin (Final High-Value Sign-off)</option>
              </select>
            </div>
            <div class="field">
              <label>Direct Higher Up (Reporting Manager)</label>
              <select [(ngModel)]="newMember.reportingToEmail" name="empReporting">
                <option value="">-- Select Direct Higher Up --</option>
                <option *ngFor="let m of approverCandidates" [value]="m.email">
                  {{ m.fullName }} ({{ formatRole(m.role) }})
                </option>
              </select>
            </div>
            <div class="field">
              <label>Temporary Password</label>
              <input type="text" [(ngModel)]="newMember.password" name="empPass" placeholder="Welcome@123" required />
            </div>
            <div class="field-btn-end">
              <button type="submit" class="btn-primary">+ Create Employee Account</button>
            </div>
          </form>

          <h3>Active Company Members &amp; Reporting Lines ({{ teamMembers.length }})</h3>
          <div *ngIf="loadingTeam" class="state-box">Loading organization directory...</div>
          <div *ngIf="!loadingTeam" class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Team &amp; Dept</th>
                  <th>Band / Role</th>
                  <th>Direct Higher Up</th>
                  <th>Update Role</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let m of teamMembers">
                  <td>
                    <strong>{{ m.fullName }}</strong>
                    <div class="sub-cell">{{ m.email }}</div>
                  </td>
                  <td>
                    <strong>{{ m.teamName || 'Core Team' }}</strong>
                    <div class="sub-cell">{{ m.department || 'ENGINEERING' }}</div>
                  </td>
                  <td><span class="badge approved">{{ formatRole(m.role) }}</span></td>
                  <td>
                    <select class="compact-select" [ngModel]="m.reportingToEmail || ''" (ngModelChange)="assignReportingManager(m, $event)">
                      <option value="">-- Unassigned --</option>
                      <option *ngFor="let boss of approverCandidates" [value]="boss.email" [disabled]="boss.email === m.email">
                        {{ boss.fullName }} ({{ formatRole(boss.role) }})
                      </option>
                    </select>
                  </td>
                  <td>
                    <select class="compact-select" [ngModel]="m.role" (ngModelChange)="changeMemberRole(m, $event)">
                      <option value="ROLE_EMPLOYEE">EMPLOYEE</option>
                      <option value="ROLE_TL">TEAM LEAD (TL)</option>
                      <option value="ROLE_SUPERVISOR">SUPERVISOR</option>
                      <option value="ROLE_SENIOR_ADMIN">SENIOR ADMIN</option>
                    </select>
                  </td>
                </tr>
                <tr *ngIf="teamMembers.length === 0">
                  <td colspan="5" class="empty">No team members found in this workspace.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- ANALYTICS BREAKDOWN -->
        <section *ngIf="activeTab === 'ANALYTICS'" class="panel">
          <h3>Category-Wise Spend Breakdown</h3>
          <div *ngIf="categoryEntries.length === 0" class="state-box">No expense data available yet.</div>
          <div class="bar-list">
            <div *ngFor="let item of categoryEntries" class="bar-item">
              <div class="bar-meta">
                <strong>{{ item.category }}</strong>
                <span class="tabular">{{ currencySymbol }}{{ item.amount | number:'1.0-0' }}</span>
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
              <option value="PENDING">Pending (Band 1/2)</option>
              <option value="PENDING_SENIOR">Escalated (Senior)</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <div *ngIf="loadingExpenses" class="state-box">Loading expense ledger...</div>

          <div *ngIf="!loadingExpenses" class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Employee &amp; Dept</th>
                  <th>Category &amp; Justification</th>
                  <th class="num">Amount</th>
                  <th>Policy / Status</th>
                  <th>Audit Trail</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of expenses">
                  <td class="tabular">#{{ item.id }}</td>
                  <td>
                    <strong>{{ item.employeeName }}</strong>
                    <div class="sub-cell">{{ item.department }}</div>
                  </td>
                  <td>
                    <strong>{{ item.category }}</strong>
                    <div class="sub-cell">{{ item.description }}</div>
                    <div *ngIf="item.receiptRef" class="receipt-tag">Ref: {{ item.receiptRef }}</div>
                  </td>
                  <td class="num">
                    <strong>{{ item.currency === 'USD' ? '$' : '₹' }}{{ item.amount | number:'1.0-0' }}</strong>
                  </td>
                  <td>
                    <span class="badge" [ngClass]="item.status?.toLowerCase()">
                      {{ item.status === 'PENDING_SENIOR' ? 'ESCALATED' : item.status }}
                    </span>
                    <div *ngIf="item.highValueFlag" class="flag-tag">HIGH VALUE</div>
                  </td>
                  <td>
                    <span class="sub-cell">{{ item.managerRemarks || '—' }}</span>
                  </td>
                  <td>
                    <ng-container *ngIf="isOwnClaim(item) && item.status === 'PENDING'">
                      <button type="button" *ngIf="isWithin24Hours(item)" class="btn-sm primary" (click)="openEditModal(item)">
                        Edit ({{ remainingHours(item) }}h left)
                      </button>
                      <span *ngIf="!isWithin24Hours(item)" class="lock-tag">Locked (24h+)</span>
                    </ng-container>

                    <span *ngIf="isOwnClaim(item) && canManageTeam && (item.status === 'PENDING' || item.status === 'PENDING_SENIOR')" class="lock-tag">
                      Self-Claim (Maker-Checker)
                    </span>

                    <ng-container *ngIf="canApproveItem(item)">
                      <button type="button" class="btn-sm green" (click)="openReviewModal(item, 'APPROVED')">
                        {{ getActionButtonLabel(item) }}
                      </button>
                      <button type="button" class="btn-sm red" (click)="openReviewModal(item, 'REJECTED')">Reject</button>
                    </ng-container>

                    <span *ngIf="item.status === 'PENDING_SENIOR' && !isSeniorAdmin && canManageTeam" class="sub-cell">
                      Awaiting Senior Band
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
            <button type="button" class="btn-outline" [disabled]="currentPage === 0" (click)="changePage(currentPage - 1)">Prev</button>
            <span class="tabular">Page {{ currentPage + 1 }} of {{ totalPages }}</span>
            <button type="button" class="btn-outline" [disabled]="currentPage + 1 >= totalPages" (click)="changePage(currentPage + 1)">Next</button>
          </div>
        </section>
      </main>

      <nav class="mobile-bottom-nav" aria-label="Mobile Navigation">
        <button type="button" [class.active]="activeTab === 'DASHBOARD'" (click)="activeTab = 'DASHBOARD'">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
          <span>Ledger</span>
        </button>
        <button type="button" [class.active]="activeTab === 'NEW_CLAIM'" (click)="activeTab = 'NEW_CLAIM'">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>
          <span>Submit</span>
        </button>
        <button type="button" [class.active]="activeTab === 'HIERARCHY'" (click)="openHierarchyTab()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span>Team</span>
        </button>
        <button type="button" *ngIf="canManageTeam" [class.active]="activeTab === 'TEAM'" (click)="openTeamTab()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          <span>Org</span>
        </button>
        <button type="button" [class.active]="activeTab === 'ANALYTICS'" (click)="activeTab = 'ANALYTICS'">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>
          <span>Charts</span>
        </button>
      </nav>
    </div>

    <!-- REVIEW MODAL -->
    <div *ngIf="reviewTarget" class="modal-backdrop">
      <div class="modal-card">
        <h3>{{ reviewDecision === 'APPROVED' ? 'Verify / Approve Claim' : 'Reject Claim' }} #{{ reviewTarget.id }}</h3>
        <p class="muted">{{ reviewTarget.employeeName }} — <span class="tabular">{{ reviewTarget.currency === 'USD' ? '$' : '₹' }}{{ reviewTarget.amount }}</span> ({{ reviewTarget.category }})</p>
        <div class="field modal-field">
          <label>Audit / Finance Remarks</label>
          <input type="text" [(ngModel)]="reviewRemarks" placeholder="e.g. Verified bill and reporting approval" />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-outline" (click)="reviewTarget = null">Cancel</button>
          <button type="button" class="btn-primary" (click)="confirmReview()">Confirm {{ reviewDecision }}</button>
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
          <button type="button" class="btn-outline" (click)="editTarget = null">Cancel</button>
          <button type="button" class="btn-primary" (click)="saveEditedClaim()">Save Changes</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: block; color: #0F172A; }
    .tabular { font-variant-numeric: tabular-nums; }
    .toast { position: fixed; top: 20px; right: 20px; background: #166534; color: #FFFFFF; padding: 12px 18px; border-radius: 10px; font-weight: 600; font-size: 0.875rem; z-index: 2000; border: 1px solid #15803D; }
    .toast-error { background: #991B1B; border-color: #7F1D1D; }

    .auth-screen { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; background: #F8FAFC; }
    .auth-card { background: #FFFFFF; width: 100%; max-width: 440px; border-radius: 12px; padding: 32px; border: 1px solid #E2E8F0; }
    .logo-row { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
    .logo-box { width: 40px; height: 40px; border-radius: 10px; background: #4F46E5; color: #FFFFFF; font-weight: 700; display: flex; align-items: center; justify-content: center; font-size: 1rem; letter-spacing: -0.02em; flex-shrink: 0; }
    .logo-row h1 { margin: 0; font-size: 1.35rem; font-weight: 700; color: #0F172A; }
    .logo-row p { margin: 2px 0 0; color: #64748B; font-size: 0.84rem; }
    .mode-switch { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: #F8FAFC; padding: 4px; border-radius: 10px; border: 1px solid #E2E8F0; margin-bottom: 20px; }
    .mode-switch button { border: none; background: transparent; padding: 8px 6px; border-radius: 8px; font-weight: 600; font-size: 0.78rem; white-space: nowrap; cursor: pointer; color: #64748B; transition: background 0.15s, color 0.15s; }
    .mode-switch button.active { background: #FFFFFF; color: #4F46E5; border: 1px solid #E2E8F0; }
    .demo-divider { display: flex; align-items: center; gap: 10px; margin: 16px 0 12px; color: #94A3B8; font-size: 0.75rem; font-weight: 600; text-transform: uppercase; }
    .demo-divider::before, .demo-divider::after { content: ''; flex: 1; height: 1px; background: #E2E8F0; }
    .btn-outline.full { width: 100%; padding: 11px 14px; }
    .demo-pill { background: #FEF3C7; color: #92400E; border: 1px solid #FDE68A; padding: 6px 10px; border-radius: 8px; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.04em; }

    .field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 16px; }
    .field label { font-size: 0.8rem; font-weight: 600; color: #334155; }
    input, select { padding: 10px 12px; border: 1px solid #CBD5E1; border-radius: 8px; font-size: 0.9rem; width: 100%; background: #FFFFFF; color: #0F172A; font-family: inherit; }
    input:focus, select:focus { outline: none; border-color: #4F46E5; }
    .input-readonly { background: #F8FAFC; color: #64748B; cursor: not-allowed; }
    .compact-select { width: auto; min-width: 170px; padding: 6px 10px; font-size: 0.82rem; }

    .btn-primary { background: #4F46E5; color: #FFFFFF; border: 1px solid #4F46E5; padding: 10px 16px; border-radius: 8px; font-weight: 600; font-size: 0.875rem; cursor: pointer; transition: background 0.15s; }
    .btn-primary:hover { background: #4338CA; border-color: #4338CA; }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
    .btn-primary.full { width: 100%; margin-top: 8px; padding: 12px; }
    .btn-outline { background: #FFFFFF; border: 1px solid #E2E8F0; color: #0F172A; padding: 9px 14px; border-radius: 8px; font-weight: 600; font-size: 0.875rem; cursor: pointer; }
    .btn-outline:hover { background: #F8FAFC; border-color: #CBD5E1; }
    .btn-outline:disabled { opacity: 0.5; cursor: not-allowed; }
    .file-btn { display: inline-flex; align-items: center; cursor: pointer; }

    .saas-layout { display: flex; min-height: 100vh; background: #F8FAFC; }
    .sidebar { width: 260px; background: #FFFFFF; border-right: 1px solid #E2E8F0; padding: 24px 16px; display: flex; flex-direction: column; gap: 20px; flex-shrink: 0; }
    .sidebar-brand { display: flex; align-items: center; gap: 10px; }
    .sidebar-brand strong { display: block; font-size: 1.05rem; font-weight: 700; color: #0F172A; }
    .sidebar-brand small { color: #64748B; font-size: 0.78rem; }
    .invite-box { background: #F8FAFC; padding: 12px; border-radius: 10px; border: 1px solid #E2E8F0; }
    .invite-label { font-size: 0.68rem; color: #64748B; font-weight: 600; letter-spacing: 0.05em; display: block; margin-bottom: 6px; }
    .invite-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .invite-row code { font-weight: 700; color: #4F46E5; font-size: 0.9rem; }
    .invite-row button { background: #FFFFFF; color: #334155; border: 1px solid #E2E8F0; padding: 4px 10px; border-radius: 6px; font-size: 0.75rem; font-weight: 600; cursor: pointer; }
    .invite-row button:hover { background: #EEF2FF; color: #4F46E5; border-color: #C7D2FE; }

    .nav-links { display: flex; flex-direction: column; gap: 6px; flex: 1; }
    .nav-links button { text-align: left; background: transparent; border: 1px solid transparent; color: #475569; padding: 10px 12px; border-radius: 8px; font-weight: 600; font-size: 0.875rem; cursor: pointer; transition: background 0.15s, color 0.15s; }
    .nav-links button:hover { background: #F8FAFC; color: #0F172A; }
    .nav-links button.active { background: #EEF2FF; color: #4F46E5; border-color: #E0E7FF; }

    .sidebar-footer { border-top: 1px solid #E2E8F0; padding-top: 16px; display: flex; flex-direction: column; gap: 10px; }
    .user-chip strong { display: block; font-size: 0.88rem; color: #0F172A; }
    .user-chip span { font-size: 0.76rem; color: #64748B; }
    .btn-logout { background: #FFFFFF; color: #991B1B; border: 1px solid #FECACA; padding: 8px 12px; border-radius: 8px; font-weight: 600; font-size: 0.82rem; cursor: pointer; }
    .btn-logout:hover { background: #FEE2E2; }

    .main-area { flex: 1; padding: 28px 32px; max-width: 1260px; }
    .top-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 24px; }
    .top-header h2 { margin: 0; font-size: 1.45rem; font-weight: 700; color: #0F172A; letter-spacing: -0.01em; }
    .muted { color: #64748B; font-size: 0.86rem; margin: 4px 0 0; line-height: 1.45; }
    .section-lead { margin-bottom: 16px; }
    .header-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .active-user-pill { background: #EEF2FF; border: 1px solid #E0E7FF; color: #4F46E5; padding: 8px 12px; border-radius: 8px; font-size: 0.8rem; font-weight: 600; }

    .kpi-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 16px; margin-bottom: 24px; }
    .kpi { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 10px; padding: 18px 20px; }
    .kpi span { font-size: 0.74rem; color: #64748B; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; display: block; margin-bottom: 8px; }
    .kpi strong { font-size: 1.55rem; font-weight: 700; color: #0F172A; }
    .kpi.green strong { color: #166534; }
    .kpi.amber strong { color: #92400E; }
    .kpi.red strong { color: #991B1B; }

    .panel { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 24px; }
    .panel h3 { margin: 0 0 18px; font-size: 1.05rem; font-weight: 700; color: #0F172A; }
    .sub-tabs { display: flex; gap: 8px; border-bottom: 1px solid #E2E8F0; margin-bottom: 18px; padding-bottom: 10px; }
    .sub-tabs button { background: transparent; border: none; padding: 8px 14px; font-weight: 600; font-size: 0.86rem; color: #64748B; cursor: pointer; border-radius: 8px; }
    .sub-tabs button.active { background: #EEF2FF; color: #4F46E5; }

    .policy-card { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 16px 20px; margin-bottom: 20px; }
    .policy-inputs { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; }
    .policy-field { display: flex; flex-direction: column; gap: 4px; }
    .policy-field label { font-size: 0.75rem; font-weight: 600; color: #334155; }
    .policy-field input { width: 140px; }

    .bulk-box { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 14px; background: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 10px; padding: 16px 20px; margin-bottom: 24px; }
    .bulk-actions { display: flex; gap: 10px; align-items: center; }

    .grid-form { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    .form-divider { margin-bottom: 24px; padding-bottom: 20px; border-bottom: 1px solid #E2E8F0; }
    .span-2 { grid-column: span 2; }
    .field-btn-end { display: flex; align-items: flex-end; margin-bottom: 16px; }
    .amount-group { display: flex; gap: 8px; }
    .curr-select { width: 115px; flex-shrink: 0; }
    .form-btns { display: flex; gap: 10px; margin-top: 4px; }

    .toolbar { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }
    .toolbar input { flex: 1; min-width: 240px; }
    .toolbar select { width: auto; min-width: 170px; }

    .table-scroll { overflow-x: auto; border: 1px solid #E2E8F0; border-radius: 10px; }
    table { width: 100%; border-collapse: collapse; min-width: 780px; }
    th { background: #F8FAFC; text-align: left; padding: 12px 16px; font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; border-bottom: 1px solid #E2E8F0; }
    td { padding: 14px 16px; border-bottom: 1px solid #F1F5F9; font-size: 0.875rem; vertical-align: middle; text-align: left; }
    tbody tr:last-child td { border-bottom: none; }
    tbody tr:hover { background: #F8FAFC; }
    th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }

    .sub-cell { font-size: 0.78rem; color: #64748B; margin-top: 3px; }
    .receipt-tag { font-size: 0.74rem; color: #4F46E5; margin-top: 4px; font-weight: 500; }

    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 0.74rem; font-weight: 600; }
    .badge.approved { background: #DCFCE7; color: #166534; }
    .badge.rejected { background: #FEE2E2; color: #991B1B; }
    .badge.pending { background: #FEF3C7; color: #92400E; }
    .badge.pending_senior { background: #EEF2FF; color: #3730A3; }

    .flag-tag { display: inline-block; margin-top: 6px; background: #FEE2E2; color: #991B1B; font-size: 0.68rem; font-weight: 700; padding: 2px 7px; border-radius: 6px; }
    .lock-tag { display: inline-block; background: #F1F5F9; color: #475569; font-size: 0.72rem; font-weight: 600; padding: 4px 8px; border-radius: 6px; margin-right: 6px; }

    .btn-sm { border: 1px solid transparent; padding: 6px 10px; border-radius: 6px; font-size: 0.78rem; font-weight: 600; cursor: pointer; margin-right: 6px; margin-bottom: 4px; }
    .btn-sm.green { background: #DCFCE7; color: #166534; border-color: #BBF7D0; }
    .btn-sm.green:hover { background: #BBF7D0; }
    .btn-sm.red { background: #FEE2E2; color: #991B1B; border-color: #FECACA; }
    .btn-sm.red:hover { background: #FECACA; }
    .btn-sm.primary { background: #EEF2FF; color: #4F46E5; border-color: #C7D2FE; }
    .btn-sm.primary:hover { background: #E0E7FF; }

    .empty, .state-box { text-align: center; padding: 32px 16px; color: #64748B; font-size: 0.9rem; }
    .pager { display: flex; justify-content: flex-end; align-items: center; gap: 12px; margin-top: 16px; font-size: 0.85rem; color: #475569; }

    .bar-list { display: flex; flex-direction: column; gap: 16px; }
    .bar-meta { display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 0.88rem; }
    .bar-track { height: 10px; background: #E2E8F0; border-radius: 999px; overflow: hidden; }
    .bar-fill { height: 100%; background: #4F46E5; border-radius: 999px; }

    .modal-backdrop { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.45); display: flex; align-items: center; justify-content: center; padding: 20px; z-index: 1500; }
    .modal-card { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 24px; width: 100%; max-width: 440px; }
    .modal-card h3 { margin: 0 0 8px; font-size: 1.1rem; font-weight: 700; color: #0F172A; }
    .modal-field { margin-top: 16px; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }

    .mobile-bottom-nav { display: none; }

    @media (max-width: 820px) {
      .toast { top: 12px; left: 16px; right: 16px; text-align: center; }
      .saas-layout { flex-direction: column; }
      .sidebar {
        position: sticky;
        top: 0;
        z-index: 1000;
        width: 100%;
        padding: 10px 14px;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        border-right: none;
        border-bottom: 1px solid #E2E8F0;
        background: rgba(255, 255, 255, 0.96);
        backdrop-filter: blur(8px);
      }
      .sidebar-brand { min-width: 0; flex: 1; }
      .sidebar-brand .logo-box { width: 34px; height: 34px; font-size: 0.85rem; border-radius: 8px; }
      .sidebar-brand strong { font-size: 0.95rem; }
      .sidebar-brand small { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 130px; font-size: 0.7rem; }
      .invite-box { padding: 4px 8px; border-radius: 8px; flex-shrink: 0; }
      .invite-label { display: none; }
      .invite-row { gap: 6px; }
      .invite-row code { font-size: 0.74rem; }
      .invite-row button { padding: 3px 7px; font-size: 0.7rem; }
      .nav-links { display: none; }
      .sidebar-footer { border-top: none; padding-top: 0; flex-direction: row; align-items: center; flex-shrink: 0; }
      .sidebar-footer .user-chip { display: none; }
      .btn-logout { padding: 6px 10px; font-size: 0.74rem; }

      .main-area { padding: 16px 14px 88px; }
      .top-header { gap: 10px; margin-bottom: 16px; }
      .top-header h2 { font-size: 1.18rem; }
      .header-actions { gap: 8px; width: 100%; }
      .header-actions .btn-outline,
      .header-actions .btn-primary { padding: 8px 12px; font-size: 0.8rem; }

      .kpi-row { grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 16px; }
      .kpi { padding: 12px 14px; }
      .kpi span { font-size: 0.68rem; margin-bottom: 4px; }
      .kpi strong { font-size: 1.2rem; }

      .panel { padding: 16px 14px; }
      .toolbar input { min-width: 0; width: 100%; flex: 1 1 100%; }
      .toolbar select { flex: 1; min-width: 0; }
      .grid-form { grid-template-columns: 1fr; }
      .span-2 { grid-column: span 1; }

      .mobile-bottom-nav {
        display: flex;
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        z-index: 1100;
        background: #FFFFFF;
        border-top: 1px solid #E2E8F0;
        padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
        justify-content: space-around;
        align-items: center;
        box-shadow: 0 -4px 16px rgba(15, 23, 42, 0.06);
      }
      .mobile-bottom-nav button {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        background: transparent;
        border: none;
        padding: 6px 2px;
        color: #64748B;
        font-size: 0.68rem;
        font-weight: 600;
        cursor: pointer;
        border-radius: 8px;
      }
      .mobile-bottom-nav button svg { width: 20px; height: 20px; }
      .mobile-bottom-nav button.active { color: #4F46E5; background: #EEF2FF; }
    }
    @media (max-width: 480px) {
      .auth-screen { padding: 16px; }
      .auth-card { padding: 24px 18px; }
      .mode-switch button { font-size: 0.72rem; padding: 8px 4px; }
    }
  `]
})
export class AppComponent implements OnInit {
  authMode: 'LOGIN' | 'CREATE_ORG' | 'JOIN_ORG' = 'LOGIN';
  activeTab: 'DASHBOARD' | 'NEW_CLAIM' | 'HIERARCHY' | 'TEAM' | 'ANALYTICS' = 'DASHBOARD';
  hierarchySubTab: 'HIGHER_UPS' | 'LOWER_DOWNS' = 'HIGHER_UPS';
  loading = false;
  loadingExpenses = false;
  loadingTeam = false;
  loadingHierarchy = false;
  toastMessage = '';
  toastIsError = false;

  policy = {
    tlApprovalLimit: 10000,
    supervisorApprovalLimit: 25000,
    currency: 'INR'
  };

  higherUps: HierarchyEntry[] = [];
  lowerDowns: HierarchyEntry[] = [];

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
    teamName: 'Core Team',
    department: 'ENGINEERING',
    password: 'Welcome@123',
    role: 'ROLE_EMPLOYEE',
    reportingToEmail: ''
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
      this.loadPolicy();
      this.loadDashboard();
    }
  }

  get canManageTeam(): boolean {
    const r = this.auth.getUser()?.role;
    return r === 'ROLE_TL' || r === 'ROLE_SUPERVISOR' || r === 'ROLE_MANAGER' || r === 'ROLE_SENIOR_ADMIN';
  }

  get isTl(): boolean {
    return this.auth.getUser()?.role === 'ROLE_TL';
  }

  get isSeniorAdmin(): boolean {
    return this.auth.getUser()?.role === 'ROLE_SENIOR_ADMIN';
  }

  get approverCandidates(): TeamMember[] {
    return this.teamMembers.filter(m => m.role !== 'ROLE_EMPLOYEE');
  }

  get roleLabel(): string {
    return this.formatRole(this.auth.getUser()?.role || 'ROLE_EMPLOYEE');
  }

  formatRole(role: string): string {
    if (role === 'ROLE_SENIOR_ADMIN') return 'Senior Finance / Director';
    if (role === 'ROLE_SUPERVISOR' || role === 'ROLE_MANAGER') return 'Supervisor / Manager';
    if (role === 'ROLE_TL') return 'Team Lead (TL)';
    return 'Employee';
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

  loadPolicy(): void {
    this.expenseService.getCompanyPolicy().subscribe({
      next: (p) => (this.policy = p),
      error: () => {
        // Keep default policy thresholds if policy endpoint is unreachable
      }
    });
  }

  savePolicyLimits(): void {
    this.expenseService.updateCompanyPolicy({
      tlApprovalLimit: Number(this.policy.tlApprovalLimit),
      supervisorApprovalLimit: Number(this.policy.supervisorApprovalLimit)
    }).subscribe({
      next: () => this.showToast('Company approval limits updated!'),
      error: (err) => this.showToast(err.error?.error || 'Failed to update policy limits', true)
    });
  }

  openHierarchyTab(): void {
    this.activeTab = 'HIERARCHY';
    this.loadingHierarchy = true;
    this.expenseService.getMyHierarchy().subscribe({
      next: (res) => {
        this.higherUps = res.higherUps || [];
        this.lowerDowns = res.lowerDowns || [];
        this.loadingHierarchy = false;
      },
      error: () => {
        this.loadingHierarchy = false;
        this.showToast('Unable to load reporting hierarchy', true);
      }
    });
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
    if (this.isOwnClaim(item)) return false;

    if (item.status === 'PENDING') {
      return true;
    }
    if (item.status === 'PENDING_SENIOR' && !this.isTl) {
      return true;
    }
    return false;
  }

  getActionButtonLabel(item: Expense): string {
    if (this.isSeniorAdmin) {
      return item.status === 'PENDING_SENIOR' ? 'Final Approve' : 'Approve';
    }
    if (item.status === 'PENDING_SENIOR') return 'Final Approve';
    if (this.isTl && item.amount > this.policy.tlApprovalLimit) return 'Verify & Escalate';
    if (item.amount >= this.policy.supervisorApprovalLimit) return 'Verify & Escalate';
    return 'Approve';
  }

  openTeamTab(): void {
    this.activeTab = 'TEAM';
    this.loadPolicy();
    this.loadingTeam = true;
    this.expenseService.getTeamMembers().subscribe({
      next: (list) => {
        this.teamMembers = list;
        this.loadingTeam = false;
      },
      error: () => {
        this.loadingTeam = false;
        this.showToast('Unable to load team members', true);
      }
    });
  }

  downloadSampleCsv(): void {
    const sample = 'fullName,email,password,role,teamName,department,reportingToEmail\nRahul Verma,rahul@company.com,Welcome@123,ROLE_EMPLOYEE,QuantumDev,ENGINEERING,neha@company.com\nNeha Sharma,neha@company.com,Welcome@123,ROLE_TL,QuantumDev,ENGINEERING,\n';
    const blob = new Blob([sample], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-employees-hierarchy.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  }

  onBulkFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.expenseService.bulkUploadTeam(file).subscribe({
      next: (res) => {
        this.showToast(res.message);
        this.openTeamTab();
        input.value = '';
      },
      error: (err) => {
        this.showToast(err.error?.error || 'Bulk upload failed', true);
        input.value = '';
      }
    });
  }

  addTeamMember(): void {
    this.expenseService.addTeamMember(this.newMember).subscribe({
      next: () => {
        this.showToast(`Employee ${this.newMember.fullName} added!`);
        this.newMember = {
          fullName: '', email: '', teamName: 'Core Team', department: 'ENGINEERING',
          password: 'Welcome@123', role: 'ROLE_EMPLOYEE', reportingToEmail: ''
        };
        this.openTeamTab();
      },
      error: (err) => this.showToast(err.error?.error || 'Failed to add employee', true)
    });
  }

  changeMemberRole(member: TeamMember, role: any): void {
    this.expenseService.updateMemberHierarchy(member.id, { role }).subscribe({
      next: () => {
        member.role = role;
        this.showToast('Employee role band updated!');
      },
      error: () => this.showToast('Failed to update role', true)
    });
  }

  assignReportingManager(member: TeamMember, reportingToEmail: string): void {
    this.expenseService.updateMemberHierarchy(member.id, { reportingToEmail }).subscribe({
      next: () => {
        member.reportingToEmail = reportingToEmail;
        this.showToast(`Higher Up updated for ${member.fullName}!`);
      },
      error: () => this.showToast('Failed to update reporting manager', true)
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
        this.activeTab = 'DASHBOARD';
        this.initUserDefaults();
        this.loadPolicy();
        this.showToast(`Welcome to ${res.companyName}, ${res.fullName}!`);
        this.loadDashboard();
      },
      error: (err) => {
        this.loading = false;
        if (err.status === 0 || err.status === 404 || err.status === 405 || err.status >= 500) {
          const fallbackRole = this.authMode === 'JOIN_ORG'
            ? (this.authForm.role as any)
            : 'ROLE_SENIOR_ADMIN';
          const user = this.auth.enterDemoMode(fallbackRole, {
            fullName: this.authForm.fullName || (this.authForm.email ? this.authForm.email.split('@')[0] : 'Omkar Chauhan'),
            email: this.authForm.email || 'omkar@anrsoftware.com',
            companyName: this.authForm.companyName || 'ANR Software Pvt. Ltd.',
            companyCode: this.authForm.inviteCode || 'ANRS-DEMO',
            defaultCurrency: this.authForm.defaultCurrency || 'INR'
          });
          this.activeTab = 'DASHBOARD';
          this.initUserDefaults();
          this.loadPolicy();
          this.showToast(`Workspace ready (${user.companyName}) — Demo Mode active`);
          this.loadDashboard();
        } else {
          this.showToast(err.error?.error || 'Authentication failed', true);
        }
      }
    });
  }

  launchDemo(): void {
    const user = this.auth.enterDemoMode('ROLE_SENIOR_ADMIN');
    this.activeTab = 'DASHBOARD';
    this.initUserDefaults();
    this.loadPolicy();
    this.showToast(`Demo Workspace ready — signed in as ${user.fullName}`);
    this.loadDashboard();
  }

  logout(): void {
    this.auth.logout();
    this.activeTab = 'DASHBOARD';
    this.expenses = [];
    this.teamMembers = [];
    this.higherUps = [];
    this.lowerDowns = [];
    this.summary = {
      totalClaims: 0, pendingCount: 0, approvedCount: 0, rejectedCount: 0,
      highValueCount: 0, approvedAmount: 0, categoryBreakdown: {}
    };
  }

  copyInviteCode(): void {
    const code = this.auth.getUser()?.companyCode || '';
    navigator.clipboard?.writeText(code);
    this.showToast(`Invite code ${code} copied!`);
  }

  loadDashboard(): void {
    this.loadingExpenses = true;
    this.expenseService.getSummary().subscribe({ next: (data) => (this.summary = data) });
    this.expenseService.getExpenses(this.statusFilter, this.departmentFilter, this.searchQuery, this.currentPage, 8).subscribe({
      next: (pageData) => {
        this.expenses = pageData.content;
        this.totalPages = pageData.totalPages;
        this.loadingExpenses = false;
      },
      error: () => {
        this.loadingExpenses = false;
        this.showToast('Failed to load expense ledger', true);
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
