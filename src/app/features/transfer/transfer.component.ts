import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { AccountService } from '../../core/services/account.service';
import { TransactionService } from '../../core/services/transaction.service';
import { AuthService } from '../../core/services/auth.service';
import { Account, Transfer, UserRole, Transaction } from '../../core/models';

@Component({
  selector: 'app-transfer',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './transfer.component.html',
  styleUrls: ['./transfer.component.css']
})
export class TransferComponent implements OnInit {
  accounts: Account[] = [];
  transfer: Transfer = {
    fromAccountId: '',
    toAccountId: '',
    amount: 0,
    description: '',
    requiresApproval: false
  };

  isLoading: boolean = false;
  successMessage: string = '';
  errorMessage: string = '';
  currentUserRole: UserRole | undefined;

  // Transfer limits based on role
  transferLimits: { [key: string]: number } = {
    [UserRole.CUSTOMER]: 5000,
    [UserRole.TELLER]: 10000,
    [UserRole.MANAGER]: 50000,
    [UserRole.ADMIN]: Number.MAX_SAFE_INTEGER
  };

  constructor(
    private accountService: AccountService,
    private transactionService: TransactionService,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    const currentUser = this.authService.getCurrentUser();
    this.currentUserRole = currentUser?.role;
    this.loadAccounts();
  }

  loadAccounts(): void {
    this.accountService.getMyAccounts().subscribe({
      next: (accounts: Account[]) => {
        this.accounts = accounts.filter((a: Account) => a.status === 'ACTIVE');
      },
      error: (error: any) => {
        this.errorMessage = 'Failed to load accounts';
        console.error(error);
      }
    });
  }

  getMaxTransferAmount(): number {
    return this.transferLimits[this.currentUserRole || UserRole.CUSTOMER];
  }

  getSelectedAccount(accountId: string): Account | undefined {
    return this.accounts.find((a: Account) => a.id === accountId);
  }

  getAvailableBalance(): number {
    const account = this.getSelectedAccount(this.transfer.fromAccountId);
    return account?.balance || 0;
  }

  validateTransfer(): string | null {
    if (!this.transfer.fromAccountId) {
      return 'Please select a source account';
    }

    if (!this.transfer.toAccountId) {
      return 'Please select a destination account';
    }

    if (this.transfer.fromAccountId === this.transfer.toAccountId) {
      return 'Source and destination accounts must be different';
    }

    if (this.transfer.amount <= 0) {
      return 'Transfer amount must be greater than zero';
    }

    const sourceAccount = this.getSelectedAccount(this.transfer.fromAccountId);
    if (!sourceAccount) {
      return 'Source account not found';
    }

    if (this.transfer.amount > sourceAccount.balance) {
      return 'Insufficient funds in source account';
    }

    const maxLimit = this.getMaxTransferAmount();
    if (this.transfer.amount > maxLimit) {
      return `Transfer amount exceeds your limit of ${this.formatCurrency(maxLimit)}`;
    }

    if (!this.transfer.description || this.transfer.description.trim().length < 3) {
      return 'Please provide a transfer description (minimum 3 characters)';
    }

    return null;
  }

  onSubmit(): void {
    this.successMessage = '';
    this.errorMessage = '';

    const validationError = this.validateTransfer();
    if (validationError) {
      this.errorMessage = validationError;
      return;
    }

    // Check if approval is needed (transfers over certain amounts)
    const approvalThreshold = 1000;
    this.transfer.requiresApproval = this.transfer.amount > approvalThreshold &&
                                      this.currentUserRole === UserRole.CUSTOMER;

    this.isLoading = true;

    this.transactionService.transferFunds(this.transfer).subscribe({
      next: (transaction: Transaction) => {
        this.isLoading = false;
        if (this.transfer.requiresApproval) {
          this.successMessage = `Transfer of ${this.formatCurrency(this.transfer.amount)} has been submitted for approval. Reference: ${transaction.reference}`;
        } else {
          this.successMessage = `Transfer of ${this.formatCurrency(this.transfer.amount)} completed successfully! Reference: ${transaction.reference}`;
        }
        
        // Reset form
        this.transfer = {
          fromAccountId: '',
          toAccountId: '',
          amount: 0,
          description: '',
          requiresApproval: false
        };

        // Reload accounts to reflect new balances
        this.loadAccounts();

        // Navigate to transactions after 2 seconds
        setTimeout(() => {
          this.router.navigate(['/transactions']);
        }, 2000);
      },
      error: (error: any) => {
        this.isLoading = false;
        this.errorMessage = error.message || 'Transfer failed. Please try again.';
      }
    });
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  }
}
