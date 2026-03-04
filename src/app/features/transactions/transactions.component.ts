import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { TransactionService } from '../../core/services/transaction.service';
import { AuthService } from '../../core/services/auth.service';
import { Transaction, UserRole } from '../../core/models';

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [CommonModule, NavbarComponent],
  templateUrl: './transactions.component.html',
  styleUrls: ['./transactions.component.css']
})
export class TransactionsComponent implements OnInit {
  transactions: Transaction[] = [];
  filteredTransactions: Transaction[] = [];
  isLoading: boolean = true;
  isAdmin: boolean = false;
  
  selectedType: string = 'ALL';
  selectedStatus: string = 'ALL';

  stats = {
    totalTransactions: 0,
    totalDeposits: 0,
    totalWithdrawals: 0,
    totalTransfers: 0,
    pendingCount: 0
  };

  constructor(
    private transactionService: TransactionService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    const currentUser = this.authService.getCurrentUser();
    this.isAdmin = currentUser?.role === UserRole.ADMIN || currentUser?.role === UserRole.MANAGER;
    this.loadTransactions();
  }

  loadTransactions(): void {
    this.isLoading = true;
    
    const observable = this.isAdmin 
      ? this.transactionService.getAllTransactions()
      : this.transactionService.getMyTransactions();

    observable.subscribe({
      next: (transactions) => {
        this.transactions = transactions.sort((a, b) => 
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
        this.filteredTransactions = this.transactions;
        this.calculateStats();
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Failed to load transactions:', error);
        this.isLoading = false;
      }
    });
  }

  calculateStats(): void {
    this.stats.totalTransactions = this.transactions.length;
    this.stats.totalDeposits = this.transactions
      .filter(t => t.type === 'DEPOSIT')
      .reduce((sum, t) => sum + t.amount, 0);
    this.stats.totalWithdrawals = this.transactions
      .filter(t => t.type === 'WITHDRAWAL')
      .reduce((sum, t) => sum + t.amount, 0);
    this.stats.totalTransfers = this.transactions
      .filter(t => t.type === 'TRANSFER')
      .reduce((sum, t) => sum + t.amount, 0);
    this.stats.pendingCount = this.transactions.filter(t => t.status === 'PENDING').length;
  }

  filterTransactions(): void {
    this.filteredTransactions = this.transactions.filter(t => {
      const typeMatch = this.selectedType === 'ALL' || t.type === this.selectedType;
      const statusMatch = this.selectedStatus === 'ALL' || t.status === this.selectedStatus;
      return typeMatch && statusMatch;
    });
  }

  onTypeChange(event: any): void {
    this.selectedType = event.target.value;
    this.filterTransactions();
  }

  onStatusChange(event: any): void {
    this.selectedStatus = event.target.value;
    this.filterTransactions();
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  }

  formatDate(date: Date): string {
    return new Date(date).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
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
      default: return 'badge-info';
    }
  }

  isNegativeTransaction(type: string): boolean {
    return type === 'WITHDRAWAL' || type === 'PAYMENT' || type === 'TRANSFER';
  }

  approveTransaction(transactionId: string): void {
    if (confirm('Approve this transaction?')) {
      this.transactionService.approveTransaction(transactionId).subscribe({
        next: () => {
          this.loadTransactions();
        }
      });
    }
  }

  rejectTransaction(transactionId: string): void {
    const reason = prompt('Enter rejection reason:');
    if (reason) {
      this.transactionService.rejectTransaction(transactionId, reason).subscribe({
        next: () => {
          this.loadTransactions();
        }
      });
    }
  }
}
