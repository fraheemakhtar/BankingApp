import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { delay, tap } from 'rxjs/operators';
import { Account, AuditAction } from '../models';
import { AuditService } from './audit.service';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class AccountService {
  private accountsSubject = new BehaviorSubject<Account[]>([]);
  public accounts$ = this.accountsSubject.asObservable();

  // Demo accounts data
  private accounts: Account[] = [
    {
      id: '1',
      accountNumber: '1234567890',
      accountType: 'CHECKING',
      balance: 15430.50,
      currency: 'USD',
      ownerId: '4',
      ownerName: 'John Doe',
      status: 'ACTIVE',
      createdAt: new Date('2024-01-15')
    },
    {
      id: '2',
      accountNumber: '9876543210',
      accountType: 'SAVINGS',
      balance: 52800.75,
      currency: 'USD',
      ownerId: '4',
      ownerName: 'John Doe',
      status: 'ACTIVE',
      createdAt: new Date('2024-01-15')
    },
    {
      id: '3',
      accountNumber: '5555666677',
      accountType: 'BUSINESS',
      balance: 125000.00,
      currency: 'USD',
      ownerId: '2',
      ownerName: 'Branch Manager',
      status: 'ACTIVE',
      createdAt: new Date('2023-06-10')
    },
    {
      id: '4',
      accountNumber: '1111222233',
      accountType: 'CHECKING',
      balance: 8420.30,
      currency: 'USD',
      ownerId: '3',
      ownerName: 'Bank Teller',
      status: 'ACTIVE',
      createdAt: new Date('2023-09-20')
    }
  ];

  constructor(
    private auditService: AuditService,
    private authService: AuthService
  ) {
    this.accountsSubject.next(this.accounts);
  }

  /**
   * Gets all accounts (admin/manager access)
   */
  getAllAccounts(): Observable<Account[]> {
    return of(this.accounts).pipe(
      delay(300),
      tap(() => {
        this.auditService.log({
          action: AuditAction.VIEW_ACCOUNT,
          resource: 'Account',
          details: { action: 'View all accounts' },
          severity: 'INFO'
        });
      })
    );
  }

  /**
   * Gets accounts for the current user
   */
  getMyAccounts(): Observable<Account[]> {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser) {
      return throwError(() => new Error('User not authenticated'));
    }

    const userAccounts = this.accounts.filter(acc => acc.ownerId === currentUser.id);

    return of(userAccounts).pipe(
      delay(300),
      tap(() => {
        this.auditService.log({
          action: AuditAction.VIEW_ACCOUNT,
          resource: 'Account',
          details: { userId: currentUser.id, accountCount: userAccounts.length },
          severity: 'INFO'
        });
      })
    );
  }

  /**
   * Gets a specific account by ID
   */
  getAccountById(accountId: string): Observable<Account | undefined> {
    const account = this.accounts.find(acc => acc.id === accountId);

    if (!account) {
      return throwError(() => new Error('Account not found'));
    }

    return of(account).pipe(
      delay(200),
      tap(() => {
        this.auditService.log({
          action: AuditAction.VIEW_ACCOUNT,
          resource: 'Account',
          resourceId: accountId,
          details: { accountNumber: account.accountNumber },
          severity: 'INFO'
        });
      })
    );
  }

  /**
   * Gets account by account number
   */
  getAccountByNumber(accountNumber: string): Observable<Account | undefined> {
    const account = this.accounts.find(acc => acc.accountNumber === accountNumber);
    return of(account).pipe(delay(200));
  }

  /**
   * Updates account balance (internal use)
   */
  updateBalance(accountId: string, newBalance: number): void {
    const accountIndex = this.accounts.findIndex(acc => acc.id === accountId);
    if (accountIndex !== -1) {
      const oldBalance = this.accounts[accountIndex].balance;
      this.accounts[accountIndex].balance = newBalance;
      this.accountsSubject.next([...this.accounts]);

      this.auditService.log({
        action: AuditAction.UPDATE_ACCOUNT,
        resource: 'Account',
        resourceId: accountId,
        details: { 
          oldBalance, 
          newBalance,
          change: newBalance - oldBalance
        },
        severity: 'INFO'
      });
    }
  }

  /**
   * Gets total balance across all user's accounts
   */
  getTotalBalance(): Observable<number> {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser) {
      return of(0);
    }

    const userAccounts = this.accounts.filter(acc => acc.ownerId === currentUser.id);
    const total = userAccounts.reduce((sum, acc) => sum + acc.balance, 0);

    return of(total).pipe(delay(100));
  }

  /**
   * Freezes an account (manager/admin only)
   */
  freezeAccount(accountId: string): Observable<void> {
    return of(void 0).pipe(
      delay(500),
      tap(() => {
        const accountIndex = this.accounts.findIndex(acc => acc.id === accountId);
        if (accountIndex !== -1) {
          this.accounts[accountIndex].status = 'FROZEN';
          this.accountsSubject.next([...this.accounts]);

          this.auditService.log({
            action: AuditAction.UPDATE_ACCOUNT,
            resource: 'Account',
            resourceId: accountId,
            details: { action: 'Account frozen' },
            severity: 'WARNING'
          });
        }
      })
    );
  }

  /**
   * Activates a frozen account
   */
  activateAccount(accountId: string): Observable<void> {
    return of(void 0).pipe(
      delay(500),
      tap(() => {
        const accountIndex = this.accounts.findIndex(acc => acc.id === accountId);
        if (accountIndex !== -1) {
          this.accounts[accountIndex].status = 'ACTIVE';
          this.accountsSubject.next([...this.accounts]);

          this.auditService.log({
            action: AuditAction.UPDATE_ACCOUNT,
            resource: 'Account',
            resourceId: accountId,
            details: { action: 'Account activated' },
            severity: 'INFO'
          });
        }
      })
    );
  }
}
