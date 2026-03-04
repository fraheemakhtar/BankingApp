import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { AuditService } from '../services/audit.service';
import { AuditAction } from '../models';

export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const auditService = inject(AuditService);

  if (authService.isAuthenticated() && !authService.isTokenExpired()) {
    return true;
  }

  auditService.log({
    action: AuditAction.UNAUTHORIZED_ACCESS,
    resource: 'Route',
    details: { attemptedUrl: state.url, reason: 'Not authenticated' },
    severity: 'WARNING'
  });

  router.navigate(['/login'], { queryParams: { returnUrl: state.url } });
  return false;
};
