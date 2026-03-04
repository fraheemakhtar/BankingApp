import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { AuthService } from '../../core/services/auth.service';
import { AccountService } from '../../core/services/account.service';
import { TransactionService } from '../../core/services/transaction.service';
import { AuditService } from '../../core/services/audit.service';
import { User, Account, Transaction, UserRole } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, NavbarComponent],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  currentUser: User | null = null;
  accounts: Account[] = [];
  recentTransactions: Transaction[] = [];
  totalBalance: number = 0;
  isLoading: boolean = true;
  
  stats = {
    totalAccounts: 0,
    activeAccounts: 0,
    pendingTransactions: 0,
    recentActivity: 0
  };

  UserRole = UserRole;

  constructor(
    private authService: AuthService,
    private accountService: AccountService,
    private transactionService: TransactionService,
    private auditService: AuditService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
    
    if (this.currentUser) {
      this.auditService.setCurrentUser(
        this.currentUser.id,
        this.currentUser.name,
        this.currentUser.role
      );
      this.loadDashboardData();
    }
  }

  loadDashboardData(): void {
    this.isLoading = true;

    // Load accounts based on role
    if (this.isAdminOrManager()) {
      this.accountService.getAllAccounts().subscribe({
        next: (accounts) => {
          this.accounts = accounts.slice(0, 5); // Show first 5
          this.calculateStats(accounts);
        }
      });

      this.transactionService.getAllTransactions().subscribe({
        next: (transactions) => {
          this.recentTransactions = transactions.slice(0, 5);
          this.isLoading = false;
        }
      });
    } else {
      this.accountService.getMyAccounts().subscribe({
        next: (accounts) => {
          this.accounts = accounts;
          this.totalBalance = accounts.reduce((sum, acc) => sum + acc.balance, 0);
          this.stats.totalAccounts = accounts.length;
          this.stats.activeAccounts = accounts.filter(a => a.status === 'ACTIVE').length;
        }
      });

      this.transactionService.getMyTransactions().subscribe({
        next: (transactions) => {
          this.recentTransactions = transactions.slice(0, 5);
          this.stats.pendingTransactions = transactions.filter(t => t.status === 'PENDING').length;
          this.stats.recentActivity = transactions.length;
          this.isLoading = false;
        }
      });
    }
  }

  calculateStats(accounts: Account[]): void {
    this.stats.totalAccounts = accounts.length;
    this.stats.activeAccounts = accounts.filter(a => a.status === 'ACTIVE').length;
    this.totalBalance = accounts.reduce((sum, acc) => sum + acc.balance, 0);
  }

  isAdminOrManager(): boolean {
    return this.currentUser?.role === UserRole.ADMIN || 
           this.currentUser?.role === UserRole.MANAGER;
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  }

  formatDate(date: Date): string {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getAccountTypeIcon(type: string): string {
    switch (type) {
      case 'CHECKING': return '💳';
      case 'SAVINGS': return '💰';
      case 'BUSINESS': return '🏢';
      case 'CREDIT': return '💎';
      default: return '💵';
    }
  }

  getTransactionIcon(type: string): string {
    switch (type) {
      case 'DEPOSIT': return '⬇️';
      case 'WITHDRAWAL': return '⬆️';
      case 'TRANSFER': return '🔄';
      case 'PAYMENT': return '💸';
      default: return '📝';
    }
  }

  getStatusBadgeClass(status: string): string {
    switch (status) {
      case 'COMPLETED': return 'badge-success';
      case 'PENDING': return 'badge-warning';
      case 'FAILED': return 'badge-danger';
      case 'ACTIVE': return 'badge-success';
      case 'FROZEN': return 'badge-warning';
      case 'CLOSED': return 'badge-danger';
      default: return 'badge-info';
    }
  }

  navigateTo(path: string): void {
    this.router.navigate([path]);
  }
}
