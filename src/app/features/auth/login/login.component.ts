import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { AuditService } from '../../../core/services/audit.service';
import { LoginCredentials } from '../../../core/models';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  credentials: LoginCredentials = {
    email: '',
    password: ''
  };

  errorMessage: string = '';
  isLoading: boolean = false;

  demoUsers = [
    { email: 'admin@bank.com', password: 'Admin123!', role: 'ADMIN' },
    { email: 'manager@bank.com', password: 'Manager123!', role: 'MANAGER' },
    { email: 'teller@bank.com', password: 'Teller123!', role: 'TELLER' },
    { email: 'customer@bank.com', password: 'Customer123!', role: 'CUSTOMER' }
  ];

  constructor(
    private authService: AuthService,
    private auditService: AuditService,
    private router: Router
  ) {
    // Redirect to dashboard if already logged in
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/dashboard']);
    }
  }

  onSubmit(): void {
    if (!this.credentials.email || !this.credentials.password) {
      this.errorMessage = 'Please enter both email and password';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    this.authService.login(this.credentials).subscribe({
      next: (authToken) => {
        this.isLoading = false;
        // Set user context for audit logging
        this.auditService.setCurrentUser(
          authToken.user.id,
          authToken.user.name,
          authToken.user.role
        );
        this.router.navigate(['/dashboard']);
      },
      error: (error) => {
        this.isLoading = false;
        this.errorMessage = error.message || 'Login failed. Please try again.';
      }
    });
  }

  useDemoAccount(email: string, password: string): void {
    this.credentials.email = email;
    this.credentials.password = password;
  }
}
