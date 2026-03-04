import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { delay, tap, switchMap } from 'rxjs/operators';
import { Transaction, Transfer, AuditAction, UserRole } from '../models';
import { AuditService } from './audit.service';
import { AuthService } from './auth.service';
import { AccountService } from './account.service';

@Injectable({
  providedIn: 'root'
})
export class TransactionService {
  private transactionsSubject = new BehaviorSubject<Transaction[]>([]);
  public transactions$ = this.transactionsSubject.asObservable();

  // Demo transactions
  private transactions: Transaction[] = [
    {
      id: 'txn_001',
      accountId: '1',
      type: 'DEPOSIT',
      amount: 1500.00,
      currency: 'USD',
      description: 'Salary Deposit',
      timestamp: new Date('2026-03-01T09:30:00'),
      status: 'COMPLETED',
      reference: 'REF001',
      userId: '4'
    },
    {
      id: 'txn_002',
      accountId: '1',
      type: 'WITHDRAWAL',
      amount: 200.00,
      currency: 'USD',
      description: 'ATM Withdrawal',
      timestamp: new Date('2026-03-02T14:20:00'),
      status: 'COMPLETED',
      reference: 'REF002',
      userId: '4'
    },
    {
      id: 'txn_003',
      accountId: '2',
      type: 'TRANSFER',
      amount: 500.00,
      currency: 'USD',
      description: 'Transfer to Checking',
      timestamp: new Date('2026-03-03T10:15:00'),
      status: 'COMPLETED',
      fromAccount: '2',
      toAccount: '1',
      reference: 'REF003',
      userId: '4'
    },
    {
      id: 'txn_004',
      accountId: '1',
      type: 'PAYMENT',
      amount: 125.50,
      currency: 'USD',
      description: 'Utility Bill Payment',
      timestamp: new Date('2026-03-03T16:45:00'),
      status: 'COMPLETED',
      reference: 'REF004',
      userId: '4'
    }
  ];

  constructor(
    private auditService: AuditService,
    private authService: AuthService,
    private accountService: AccountService
  ) {
    this.transactionsSubject.next(this.transactions);
  }

  /**
   * Gets all transactions (admin/manager access)
   */
  getAllTransactions(): Observable<Transaction[]> {
    return of(this.transactions).pipe(
      delay(300),
      tap(() => {
        this.auditService.log({
          action: AuditAction.VIEW_TRANSACTION,
          resource: 'Transaction',
          details: { action: 'View all transactions' },
          severity: 'INFO'
        });
      })
    );
  }

  /**
   * Gets transactions for a specific account
   */
  getTransactionsByAccount(accountId: string): Observable<Transaction[]> {
    const accountTransactions = this.transactions.filter(
      txn => txn.accountId === accountId || txn.fromAccount === accountId || txn.toAccount === accountId
    );

    return of(accountTransactions).pipe(
      delay(300),
      tap(() => {
        this.auditService.log({
          action: AuditAction.VIEW_TRANSACTION,
          resource: 'Transaction',
          details: { accountId, transactionCount: accountTransactions.length },
          severity: 'INFO'
        });
      })
    );
  }

  /**
   * Gets transactions for the current user's accounts
   */
  getMyTransactions(): Observable<Transaction[]> {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser) {
      return throwError(() => new Error('User not authenticated'));
    }

    const userTransactions = this.transactions.filter(txn => txn.userId === currentUser.id);

    return of(userTransactions).pipe(
      delay(300),
      tap(() => {
        this.auditService.log({
          action: AuditAction.VIEW_TRANSACTION,
          resource: 'Transaction',
          details: { userId: currentUser.id, transactionCount: userTransactions.length },
          severity: 'INFO'
        });
      })
    );
  }

  /**
   * Gets a specific transaction by ID
   */
  getTransactionById(transactionId: string): Observable<Transaction | undefined> {
    const transaction = this.transactions.find(txn => txn.id === transactionId);
    
    if (!transaction) {
      return throwError(() => new Error('Transaction not found'));
    }

    return of(transaction).pipe(
      delay(200),
      tap(() => {
        this.auditService.log({
          action: AuditAction.VIEW_TRANSACTION,
          resource: 'Transaction',
          resourceId: transactionId,
          details: { reference: transaction.reference },
          severity: 'INFO'
        });
      })
    );
  }

  /**
   * Creates a new transaction
   */
  createTransaction(transaction: Omit<Transaction, 'id' | 'timestamp' | 'status' | 'reference'>): Observable<Transaction> {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser) {
      return throwError(() => new Error('User not authenticated'));
    }

    const newTransaction: Transaction = {
      ...transaction,
      id: this.generateTransactionId(),
      timestamp: new Date(),
      status: 'PENDING',
      reference: this.generateReference(),
      userId: currentUser.id
    };

    return of(newTransaction).pipe(
      delay(500),
      tap((txn) => {
        // Add transaction to list
        this.transactions.unshift(txn);
        this.transactionsSubject.next([...this.transactions]);

        // Update account balance based on transaction type
        if (txn.type === 'DEPOSIT') {
          this.accountService.updateBalance(txn.accountId, transaction.amount);
        } else if (txn.type === 'WITHDRAWAL' || txn.type === 'PAYMENT') {
          // Note: In real app, would need to get current balance first
        }

        // Update transaction status to completed
        setTimeout(() => {
          txn.status = 'COMPLETED';
          this.transactionsSubject.next([...this.transactions]);
        }, 1000);

        this.auditService.log({
          action: AuditAction.CREATE_TRANSACTION,
          resource: 'Transaction',
          resourceId: txn.id,
          details: {
            type: txn.type,
            amount: txn.amount,
            accountId: txn.accountId,
            description: txn.description
          },
          severity: 'INFO'
        });
      })
    );
  }

  /**
   * Transfers funds between accounts
   */
  transferFunds(transfer: Transfer): Observable<Transaction> {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser) {
      return throwError(() => new Error('User not authenticated'));
    }

    // Validate transfer amount
    if (transfer.amount <= 0) {
      return throwError(() => new Error('Invalid transfer amount'));
    }

    return this.accountService.getAccountById(transfer.fromAccountId).pipe(
      switchMap(fromAccount => {
        if (!fromAccount) {
          return throwError(() => new Error('Source account not found'));
        }

        if (fromAccount.balance < transfer.amount) {
          return throwError(() => new Error('Insufficient funds'));
        }

        if (fromAccount.status !== 'ACTIVE') {
          return throwError(() => new Error('Source account is not active'));
        }

        return this.accountService.getAccountById(transfer.toAccountId);
      }),
      switchMap(toAccount => {
        if (!toAccount) {
          return throwError(() => new Error('Destination account not found'));
        }

        if (toAccount.status !== 'ACTIVE') {
          return throwError(() => new Error('Destination account is not active'));
        }

        // Create transfer transaction
        const transaction: Transaction = {
          id: this.generateTransactionId(),
          accountId: transfer.fromAccountId,
          type: 'TRANSFER',
          amount: transfer.amount,
          currency: 'USD',
          description: transfer.description,
          timestamp: new Date(),
          status: transfer.requiresApproval ? 'PENDING' : 'COMPLETED',
          fromAccount: transfer.fromAccountId,
          toAccount: transfer.toAccountId,
          reference: this.generateReference(),
          userId: currentUser.id
        };

        return of(transaction);
      }),
      delay(800),
      tap(transaction => {
        // Add transaction
        this.transactions.unshift(transaction);
        this.transactionsSubject.next([...this.transactions]);

        // Update balances if not requiring approval
        if (!transfer.requiresApproval) {
          // Deduct from source
          this.accountService.getAccountById(transfer.fromAccountId).subscribe(fromAcc => {
            if (fromAcc) {
              this.accountService.updateBalance(transfer.fromAccountId, fromAcc.balance - transfer.amount);
            }
          });

          // Add to destination
          this.accountService.getAccountById(transfer.toAccountId).subscribe(toAcc => {
            if (toAcc) {
              this.accountService.updateBalance(transfer.toAccountId, toAcc.balance + transfer.amount);
            }
          });
        }

        this.auditService.log({
          action: AuditAction.TRANSFER_FUNDS,
          resource: 'Transaction',
          resourceId: transaction.id,
          details: {
            fromAccount: transfer.fromAccountId,
            toAccount: transfer.toAccountId,
            amount: transfer.amount,
            requiresApproval: transfer.requiresApproval
          },
          severity: 'INFO'
        });
      })
    );
  }

  /**
   * Approves a pending transaction (manager/admin only)
   */
  approveTransaction(transactionId: string): Observable<void> {
    return of(void 0).pipe(
      delay(500),
      tap(() => {
        const txnIndex = this.transactions.findIndex(t => t.id === transactionId);
        if (txnIndex !== -1 && this.transactions[txnIndex].status === 'PENDING') {
          this.transactions[txnIndex].status = 'COMPLETED';
          this.transactionsSubject.next([...this.transactions]);

          this.auditService.log({
            action: AuditAction.APPROVE_TRANSACTION,
            resource: 'Transaction',
            resourceId: transactionId,
            details: { action: 'Transaction approved' },
            severity: 'INFO'
          });
        }
      })
    );
  }

  /**
   * Rejects a pending transaction (manager/admin only)
   */
  rejectTransaction(transactionId: string, reason: string): Observable<void> {
    return of(void 0).pipe(
      delay(500),
      tap(() => {
        const txnIndex = this.transactions.findIndex(t => t.id === transactionId);
        if (txnIndex !== -1 && this.transactions[txnIndex].status === 'PENDING') {
          this.transactions[txnIndex].status = 'FAILED';
          this.transactionsSubject.next([...this.transactions]);

          this.auditService.log({
            action: AuditAction.REJECT_TRANSACTION,
            resource: 'Transaction',
            resourceId: transactionId,
            details: { action: 'Transaction rejected', reason },
            severity: 'WARNING'
          });
        }
      })
    );
  }

  /**
   * Gets transaction statistics
   */
  getStatistics(accountId?: string): Observable<{
    totalTransactions: number;
    totalDeposits: number;
    totalWithdrawals: number;
    totalTransfers: number;
    pendingCount: number;
  }> {
    let txns = this.transactions;
    if (accountId) {
      txns = txns.filter(t => t.accountId === accountId);
    }

    const stats = {
      totalTransactions: txns.length,
      totalDeposits: txns.filter(t => t.type === 'DEPOSIT').reduce((sum, t) => sum + t.amount, 0),
      totalWithdrawals: txns.filter(t => t.type === 'WITHDRAWAL').reduce((sum, t) => sum + t.amount, 0),
      totalTransfers: txns.filter(t => t.type === 'TRANSFER').reduce((sum, t) => sum + t.amount, 0),
      pendingCount: txns.filter(t => t.status === 'PENDING').length
    };

    return of(stats).pipe(delay(200));
  }

  private generateTransactionId(): string {
    return `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateReference(): string {
    return `REF${Date.now().toString().substr(-8)}`;
  }
}
