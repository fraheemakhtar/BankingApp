import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { AuditLog, AuditAction, UserRole } from '../models';
import { EncryptionService } from './encryption.service';

@Injectable({
  providedIn: 'root'
})
export class AuditService {
  private readonly AUDIT_LOG_KEY = 'audit_logs';
  private auditLogsSubject = new BehaviorSubject<AuditLog[]>([]);
  public auditLogs$ = this.auditLogsSubject.asObservable();

  // For demo purposes, we'll track current session user info
  private currentSessionUser: { id: string; name: string; role: UserRole } | null = null;

  constructor(private encryptionService: EncryptionService) {
    this.loadAuditLogs();
  }

  /**
   * Sets the current session user for audit logging
   * Should be called after successful authentication
   */
  setCurrentUser(userId: string, userName: string, userRole: UserRole): void {
    this.currentSessionUser = { id: userId, name: userName, role: userRole };
  }

  /**
   * Clears the current session user
   * Should be called on logout
   */
  clearCurrentUser(): void {
    this.currentSessionUser = null;
  }

  /**
   * Logs an audit event
   * @param logEntry - Partial audit log entry (userId, userName, userRole will be auto-filled)
   */
  log(logEntry: Partial<AuditLog>): void {
    const auditLog: AuditLog = {
      id: this.generateId(),
      userId: this.currentSessionUser?.id || 'UNKNOWN',
      userName: this.currentSessionUser?.name || 'Unknown User',
      userRole: this.currentSessionUser?.role || UserRole.CUSTOMER,
      action: logEntry.action!,
      resource: logEntry.resource!,
      resourceId: logEntry.resourceId,
      timestamp: new Date(),
      ipAddress: this.getClientIP(),
      details: logEntry.details || {},
      severity: logEntry.severity || 'INFO'
    };

    const currentLogs = this.auditLogsSubject.value;
    const updatedLogs = [auditLog, ...currentLogs];
    
    // Keep only last 1000 entries in memory
    const trimmedLogs = updatedLogs.slice(0, 1000);
    
    this.auditLogsSubject.next(trimmedLogs);
    this.saveAuditLogs(trimmedLogs);

    // In production, this would be sent to a backend server
    console.log('[AUDIT LOG]', auditLog);
  }

  /**
   * Gets all audit logs (admin only in production)
   */
  getAllLogs(): Observable<AuditLog[]> {
    return this.auditLogs$;
  }

  /**
   * Gets audit logs filtered by criteria
   */
  getFilteredLogs(filters: {
    userId?: string;
    action?: AuditAction;
    severity?: string;
    startDate?: Date;
    endDate?: Date;
  }): AuditLog[] {
    let logs = this.auditLogsSubject.value;

    if (filters.userId) {
      logs = logs.filter(log => log.userId === filters.userId);
    }

    if (filters.action) {
      logs = logs.filter(log => log.action === filters.action);
    }

    if (filters.severity) {
      logs = logs.filter(log => log.severity === filters.severity);
    }

    if (filters.startDate) {
      logs = logs.filter(log => new Date(log.timestamp) >= filters.startDate!);
    }

    if (filters.endDate) {
      logs = logs.filter(log => new Date(log.timestamp) <= filters.endDate!);
    }

    return logs;
  }

  /**
   * Gets audit logs for a specific user
   */
  getLogsByUser(userId: string): AuditLog[] {
    return this.auditLogsSubject.value.filter(log => log.userId === userId);
  }

  /**
   * Gets recent audit logs (last N entries)
   */
  getRecentLogs(count: number = 50): AuditLog[] {
    return this.auditLogsSubject.value.slice(0, count);
  }

  /**
   * Gets critical security events
   */
  getSecurityEvents(): AuditLog[] {
    return this.auditLogsSubject.value.filter(log => 
      log.severity === 'CRITICAL' || 
      log.severity === 'ERROR' ||
      log.action === AuditAction.LOGIN_FAILED ||
      log.action === AuditAction.UNAUTHORIZED_ACCESS
    );
  }

  /**
   * Exports audit logs to JSON
   */
  exportLogs(logs: AuditLog[]): string {
    return JSON.stringify(logs, null, 2);
  }

  /**
   * Exports audit logs to CSV format
   */
  exportToCSV(logs: AuditLog[]): string {
    const headers = ['ID', 'Timestamp', 'User', 'Role', 'Action', 'Resource', 'Severity', 'IP Address', 'Details'];
    const rows = logs.map(log => [
      log.id,
      new Date(log.timestamp).toISOString(),
      log.userName,
      log.userRole,
      log.action,
      log.resource,
      log.severity,
      log.ipAddress,
      JSON.stringify(log.details)
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    return csvContent;
  }

  /**
   * Gets audit statistics
   */
  getStatistics(): {
    totalLogs: number;
    loginAttempts: number;
    failedLogins: number;
    transactions: number;
    securityEvents: number;
    logsByUser: Map<string, number>;
  } {
    const logs = this.auditLogsSubject.value;
    
    const logsByUser = new Map<string, number>();
    logs.forEach(log => {
      const count = logsByUser.get(log.userId) || 0;
      logsByUser.set(log.userId, count + 1);
    });

    return {
      totalLogs: logs.length,
      loginAttempts: logs.filter(l => 
        l.action === AuditAction.LOGIN_SUCCESS || 
        l.action === AuditAction.LOGIN_FAILED
      ).length,
      failedLogins: logs.filter(l => l.action === AuditAction.LOGIN_FAILED).length,
      transactions: logs.filter(l => 
        l.action === AuditAction.CREATE_TRANSACTION || 
        l.action === AuditAction.TRANSFER_FUNDS
      ).length,
      securityEvents: this.getSecurityEvents().length,
      logsByUser
    };
  }

  private loadAuditLogs(): void {
    try {
      const encryptedLogs = localStorage.getItem(this.AUDIT_LOG_KEY);
      if (encryptedLogs) {
        const decryptedLogs = this.encryptionService.decrypt(encryptedLogs);
        const logs = JSON.parse(decryptedLogs) as AuditLog[];
        this.auditLogsSubject.next(logs);
      }
    } catch (error) {
      console.error('Failed to load audit logs:', error);
      this.auditLogsSubject.next([]);
    }
  }

  private saveAuditLogs(logs: AuditLog[]): void {
    try {
      const jsonLogs = JSON.stringify(logs);
      const encryptedLogs = this.encryptionService.encrypt(jsonLogs);
      localStorage.setItem(this.AUDIT_LOG_KEY, encryptedLogs);
    } catch (error) {
      console.error('Failed to save audit logs:', error);
    }
  }

  private generateId(): string {
    return `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private getClientIP(): string {
    // In a real application, this would be obtained from the backend
    // Frontend cannot reliably get the client's true IP address
    return '127.0.0.1'; // Placeholder
  }

  /**
   * Clears all audit logs (admin only - use with caution)
   */
  clearAllLogs(): void {
    this.log({
      action: AuditAction.EXPORT_DATA,
      resource: 'AuditLog',
      details: { message: 'All audit logs cleared' },
      severity: 'CRITICAL'
    });

    this.auditLogsSubject.next([]);
    localStorage.removeItem(this.AUDIT_LOG_KEY);
  }
}
