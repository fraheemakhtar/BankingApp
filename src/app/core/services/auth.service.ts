import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { delay, tap, map } from 'rxjs/operators';
import { User, UserRole, LoginCredentials, AuthToken, AuditAction } from '../models';
import { EncryptionService } from './encryption.service';
import { AuditService } from './audit.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly TOKEN_KEY = 'auth_token';
  private readonly TOKEN_EXPIRY_HOURS = 8;
  
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();
  
  // Demo users - In production, this would be handled by a backend
  private users: Map<string, { password: string; user: User }> = new Map([
    ['admin@bank.com', {
      password: 'Admin123!', // In production, this would be hashed
      user: {
        id: '1',
        email: 'admin@bank.com',
        name: 'System Administrator',
        role: UserRole.ADMIN,
        department: 'IT Security',
        isActive: true
      }
    }],
    ['manager@bank.com', {
      password: 'Manager123!',
      user: {
        id: '2',
        email: 'manager@bank.com',
        name: 'Branch Manager',
        role: UserRole.MANAGER,
        department: 'Operations',
        isActive: true
      }
    }],
    ['teller@bank.com', {
      password: 'Teller123!',
      user: {
        id: '3',
        email: 'teller@bank.com',
        name: 'Bank Teller',
        role: UserRole.TELLER,
        department: 'Customer Service',
        isActive: true
      }
    }],
    ['customer@bank.com', {
      password: 'Customer123!',
      user: {
        id: '4',
        email: 'customer@bank.com',
        name: 'John Doe',
        role: UserRole.CUSTOMER,
        isActive: true
      }
    }]
  ]);

  constructor(
    private encryptionService: EncryptionService,
    private auditService: AuditService
  ) {
    this.initializeAuth();
  }

  private initializeAuth(): void {
    const encryptedToken = localStorage.getItem(this.TOKEN_KEY);
    if (encryptedToken) {
      try {
        const decryptedToken = this.encryptionService.decrypt(encryptedToken);
        const authToken: AuthToken = JSON.parse(decryptedToken);
        
        // Check if token is still valid
        if (authToken.expiresAt > Date.now()) {
          this.currentUserSubject.next(authToken.user);
        } else {
          this.logout();
        }
      } catch (error) {
        console.error('Failed to restore session:', error);
        this.logout();
      }
    }
  }

  login(credentials: LoginCredentials): Observable<AuthToken> {
    // Simulate API delay
    return of(credentials).pipe(
      delay(500),
      map((creds: LoginCredentials) => {
        const userRecord = this.users.get(creds.email);
        
        if (!userRecord) {
          this.auditService.log({
            action: AuditAction.LOGIN_FAILED,
            resource: 'Authentication',
            details: { email: creds.email, reason: 'User not found' },
            severity: 'WARNING'
          });
          throw new Error('Invalid credentials');
        }

        // In production, use proper password hashing comparison
        if (userRecord.password !== creds.password) {
          this.auditService.log({
            action: AuditAction.LOGIN_FAILED,
            resource: 'Authentication',
            details: { email: creds.email, reason: 'Invalid password' },
            severity: 'WARNING'
          });
          throw new Error('Invalid credentials');
        }

        if (!userRecord.user.isActive) {
          this.auditService.log({
            action: AuditAction.LOGIN_FAILED,
            resource: 'Authentication',
            details: { email: creds.email, reason: 'Account inactive' },
            severity: 'WARNING'
          });
          throw new Error('Account is inactive');
        }

        // Create auth token
        const expiresAt = Date.now() + (this.TOKEN_EXPIRY_HOURS * 60 * 60 * 1000);
        const token = this.generateToken();
        
        const authToken: AuthToken = {
          token,
          expiresAt,
          user: { ...userRecord.user, lastLogin: new Date() }
        };

        // Encrypt and store token
        const encryptedToken = this.encryptionService.encrypt(JSON.stringify(authToken));
        localStorage.setItem(this.TOKEN_KEY, encryptedToken);
        
        this.currentUserSubject.next(authToken.user);
        
        this.auditService.log({
          action: AuditAction.LOGIN_SUCCESS,
          resource: 'Authentication',
          details: { email: creds.email },
          severity: 'INFO'
        });

        return authToken;
      })
    );
  }

  logout(): void {
    const currentUser = this.currentUserSubject.value;
    
    if (currentUser) {
      this.auditService.log({
        action: AuditAction.LOGOUT,
        resource: 'Authentication',
        details: { email: currentUser.email },
        severity: 'INFO'
      });
    }
    
    localStorage.removeItem(this.TOKEN_KEY);
    this.currentUserSubject.next(null);
  }

  isAuthenticated(): boolean {
    return this.currentUserSubject.value !== null;
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  hasRole(role: UserRole): boolean {
    const user = this.getCurrentUser();
    return user?.role === role;
  }

  hasAnyRole(roles: UserRole[]): boolean {
    const user = this.getCurrentUser();
    return user ? roles.includes(user.role) : false;
  }

  getToken(): string | null {
    const encryptedToken = localStorage.getItem(this.TOKEN_KEY);
    if (!encryptedToken) return null;
    
    try {
      const decryptedToken = this.encryptionService.decrypt(encryptedToken);
      const authToken: AuthToken = JSON.parse(decryptedToken);
      return authToken.token;
    } catch {
      return null;
    }
  }

  private generateToken(): string {
    // Simple token generation - in production use JWT
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  // Check if token is expired
  isTokenExpired(): boolean {
    const encryptedToken = localStorage.getItem(this.TOKEN_KEY);
    if (!encryptedToken) return true;
    
    try {
      const decryptedToken = this.encryptionService.decrypt(encryptedToken);
      const authToken: AuthToken = JSON.parse(decryptedToken);
      return authToken.expiresAt <= Date.now();
    } catch {
      return true;
    }
  }
}
