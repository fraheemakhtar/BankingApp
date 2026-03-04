import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AuditService } from '../../core/services/audit.service';
import { User, UserRole } from '../../core/models';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css']
})
export class NavbarComponent implements OnInit {
  currentUser: User | null = null;
  UserRole = UserRole;

  constructor(
    private authService: AuthService,
    private auditService: AuditService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$.subscribe((user: User | null) => {
      this.currentUser = user;
    });
  }

  canViewAudit(): boolean {
    return this.currentUser?.role === UserRole.ADMIN || 
           this.currentUser?.role === UserRole.MANAGER;
  }

  logout(): void {
    this.auditService.clearCurrentUser();
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  getRoleBadgeClass(): string {
    switch (this.currentUser?.role) {
      case UserRole.ADMIN:
        return 'badge-danger';
      case UserRole.MANAGER:
        return 'badge-warning';
      case UserRole.TELLER:
        return 'badge-info';
      case UserRole.CUSTOMER:
        return 'badge-success';
      default:
        return 'badge-info';
    }
  }
}
