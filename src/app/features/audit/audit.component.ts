import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { AuditService } from '../../core/services/audit.service';
import { AuditLog, AuditAction } from '../../core/models';

@Component({
  selector: 'app-audit',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './audit.component.html',
  styleUrls: ['./audit.component.css']
})
export class AuditComponent implements OnInit {
  auditLogs: AuditLog[] = [];
  filteredLogs: AuditLog[] = [];
  isLoading: boolean = true;

  // Filters
  selectedAction: string = 'ALL';
  selectedSeverity: string = 'ALL';
  selectedUser: string = 'ALL';
  searchTerm: string = '';

  // Available users for filter
  availableUsers: { id: string; name: string }[] = [];

  // Audit actions for filter
  auditActions = Object.values(AuditAction);

  // Statistics
  stats = {
    totalLogs: 0,
    loginAttempts: 0,
    failedLogins: 0,
    transactions: 0,
    securityEvents: 0
  };

  constructor(private auditService: AuditService) {}

  ngOnInit(): void {
    this.loadAuditLogs();
  }

  loadAuditLogs(): void {
    this.isLoading = true;

    this.auditService.getAllLogs().subscribe({
      next: (logs) => {
        this.auditLogs = logs;
        this.filteredLogs = logs;
        this.extractUsers();
        this.calculateStats();
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Failed to load audit logs:', error);
        this.isLoading = false;
      }
    });
  }

  extractUsers(): void {
    const userMap = new Map<string, string>();
    this.auditLogs.forEach(log => {
      if (!userMap.has(log.userId)) {
        userMap.set(log.userId, log.userName);
      }
    });
    this.availableUsers = Array.from(userMap, ([id, name]) => ({ id, name }));
  }

  calculateStats(): void {
    const stats = this.auditService.getStatistics();
    this.stats = {
      totalLogs: stats.totalLogs,
      loginAttempts: stats.loginAttempts,
      failedLogins: stats.failedLogins,
      transactions: stats.transactions,
      securityEvents: stats.securityEvents
    };
  }

  applyFilters(): void {
    this.filteredLogs = this.auditLogs.filter(log => {
      // Action filter
      if (this.selectedAction !== 'ALL' && log.action !== this.selectedAction) {
        return false;
      }

      // Severity filter
      if (this.selectedSeverity !== 'ALL' && log.severity !== this.selectedSeverity) {
        return false;
      }

      // User filter
      if (this.selectedUser !== 'ALL' && log.userId !== this.selectedUser) {
        return false;
      }

      // Search filter
      if (this.searchTerm) {
        const searchLower = this.searchTerm.toLowerCase();
        return (
          log.action.toLowerCase().includes(searchLower) ||
          log.resource.toLowerCase().includes(searchLower) ||
          log.userName.toLowerCase().includes(searchLower) ||
          JSON.stringify(log.details).toLowerCase().includes(searchLower)
        );
      }

      return true;
    });
  }

  onActionChange(event: any): void {
    this.selectedAction = event.target.value;
    this.applyFilters();
  }

  onSeverityChange(event: any): void {
    this.selectedSeverity = event.target.value;
    this.applyFilters();
  }

  onUserChange(event: any): void {
    this.selectedUser = event.target.value;
    this.applyFilters();
  }

  onSearchChange(): void {
    this.applyFilters();
  }

  clearFilters(): void {
    this.selectedAction = 'ALL';
    this.selectedSeverity = 'ALL';
    this.selectedUser = 'ALL';
    this.searchTerm = '';
    this.filteredLogs = this.auditLogs;
  }

  exportToJSON(): void {
    const json = this.auditService.exportLogs(this.filteredLogs);
    this.downloadFile(json, 'audit-logs.json', 'application/json');
  }

  exportToCSV(): void {
    const csv = this.auditService.exportToCSV(this.filteredLogs);
    this.downloadFile(csv, 'audit-logs.csv', 'text/csv');
  }

  private downloadFile(content: string, filename: string, contentType: string): void {
    const blob = new Blob([content], { type: contentType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  formatDate(date: Date): string {
    return new Date(date).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  formatDetails(details: any): string {
    if (!details || Object.keys(details).length === 0) {
      return '-';
    }
    return JSON.stringify(details, null, 2);
  }

  getSeverityBadgeClass(severity: string): string {
    switch (severity) {
      case 'INFO': return 'badge-info';
      case 'WARNING': return 'badge-warning';
      case 'ERROR': return 'badge-danger';
      case 'CRITICAL': return 'badge-critical';
      default: return 'badge-info';
    }
  }

  getSeverityIcon(severity: string): string {
    switch (severity) {
      case 'INFO': return 'ℹ️';
      case 'WARNING': return '⚠️';
      case 'ERROR': return '❌';
      case 'CRITICAL': return '🚨';
      default: return '📝';
    }
  }

  getActionIcon(action: string): string {
    if (action.includes('LOGIN')) return '🔐';
    if (action.includes('LOGOUT')) return '🚪';
    if (action.includes('TRANSACTION')) return '💳';
    if (action.includes('TRANSFER')) return '💸';
    if (action.includes('ACCOUNT')) return '👤';
    if (action.includes('AUDIT')) return '🔍';
    if (action.includes('UNAUTHORIZED')) return '🚫';
    return '📝';
  }

  viewLogDetails(log: AuditLog): void {
    alert(`
Audit Log Details:

ID: ${log.id}
User: ${log.userName} (${log.userRole})
Action: ${log.action}
Resource: ${log.resource}
Timestamp: ${this.formatDate(log.timestamp)}
IP Address: ${log.ipAddress}
Severity: ${log.severity}

Details:
${this.formatDetails(log.details)}
    `);
  }
}
