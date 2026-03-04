import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { AccountService } from '../../core/services/account.service';
import { AuthService } from '../../core/services/auth.service';
import { EncryptionService } from '../../core/services/encryption.service';
import { Account, UserRole } from '../../core/models';

@Component({
  selector: 'app-accounts',
  standalone: true,
  imports: [CommonModule, NavbarComponent],
  templateUrl: './accounts.component.html',
  styleUrls: ['./accounts.component.css']
})
export class AccountsComponent implements OnInit {
  accounts: Account[] = [];
  isLoading: boolean = true;
  isAdmin: boolean = false;
  showAccountNumbers: Map<string, boolean> = new Map();

  constructor(
    private accountService: AccountService,
    private authService: AuthService,
    private encryptionService: EncryptionService
  ) {}

  ngOnInit(): void {
    const currentUser = this.authService.getCurrentUser();
    this.isAdmin = currentUser?.role === UserRole.ADMIN || currentUser?.role === UserRole.MANAGER;
    this.loadAccounts();
  }

  loadAccounts(): void {
    this.isLoading = true;
    
    const observable = this.isAdmin 
      ? this.accountService.getAllAccounts()
      : this.accountService.getMyAccounts();

    observable.subscribe({
      next: (accounts: Account[]) => {
        this.accounts = accounts;
        this.isLoading = false;
      },
      error: (error: any) => {
        console.error('Failed to load accounts:', error);
        this.isLoading = false;
      }
    });
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  }

  formatDate(date: Date): string {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  maskAccountNumber(accountNumber: string): string {
    return this.encryptionService.maskSensitiveData(accountNumber, 4);
  }

  toggleAccountNumber(accountId: string): void {
    const current = this.showAccountNumbers.get(accountId) || false;
    this.showAccountNumbers.set(accountId, !current);
  }

  isAccountNumberVisible(accountId: string): boolean {
    return this.showAccountNumbers.get(accountId) || false;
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

  getStatusBadgeClass(status: string): string {
    switch (status) {
      case 'ACTIVE': return 'badge-success';
      case 'FROZEN': return 'badge-warning';
      case 'CLOSED': return 'badge-danger';
      default: return 'badge-info';
    }
  }

  getTotalBalance(): number {
    return this.accounts.reduce((sum, acc) => sum + acc.balance, 0);
  }

  getActiveAccountsCount(): number {
    return this.accounts.filter((a: Account) => a.status === 'ACTIVE').length;
  }

  freezeAccount(accountId: string): void {
    if (confirm('Are you sure you want to freeze this account?')) {
      this.accountService.freezeAccount(accountId).subscribe({
        next: () => {
          this.loadAccounts();
        }
      });
    }
  }

  activateAccount(accountId: string): void {
    if (confirm('Are you sure you want to activate this account?')) {
      this.accountService.activateAccount(accountId).subscribe({
        next: () => {
          this.loadAccounts();
        }
      });
    }
  }
}
