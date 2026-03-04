import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { AuditService } from '../services/audit.service';
import { UserRole, AuditAction } from '../models';

export function roleGuard(allowedRoles: UserRole[]): CanActivateFn {
  return (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);
    const auditService = inject(AuditService);

    const currentUser = authService.getCurrentUser();

    if (!currentUser) {
      auditService.log({
        action: AuditAction.UNAUTHORIZED_ACCESS,
        resource: 'Route',
        details: { attemptedUrl: state.url, reason: 'No user session' },
        severity: 'WARNING'
      });
      router.navigate(['/login']);
      return false;
    }

    if (allowedRoles.includes(currentUser.role)) {
      return true;
    }

    auditService.log({
      action: AuditAction.UNAUTHORIZED_ACCESS,
      resource: 'Route',
      details: { 
        attemptedUrl: state.url, 
        userRole: currentUser.role,
        requiredRoles: allowedRoles,
        reason: 'Insufficient permissions'
      },
      severity: 'WARNING'
    });

    router.navigate(['/dashboard']);
    return false;
  };
}
