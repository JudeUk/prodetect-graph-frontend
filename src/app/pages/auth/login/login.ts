import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: '../auth.scss'
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  submitting = false;
  errorMessage = '';

  form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    })
  });

  ngOnInit(): void {
    if (this.auth.isAuthenticated()) {
      void this.router.navigate([this.homeForRole()]);
    }
  }

  submit(): void {
    this.errorMessage = '';
    if (this.form.invalid) {
      this.errorMessage = 'Enter a valid email address and password.';
      return;
    }

    this.submitting = true;
    const value = this.form.getRawValue();
    this.auth.login(value.email.trim(), value.password).subscribe({
      next: () => {
        this.submitting = false;
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        void this.router.navigateByUrl(
          returnUrl && returnUrl !== '/login'
            ? returnUrl
            : this.homeForRole()
        );
      },
      error: (error) => {
        this.submitting = false;
        this.errorMessage = this.getError(error, 'Login failed.');
      }
    });
  }

  private homeForRole(): string {
    return this.auth.role === 'PRODETECT_SUPER_ADMIN'
      ? '/institutions'
      : '/schemas';
  }

  private getError(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const detail = (error as { error?: unknown }).error;
      if (typeof detail === 'object' && detail !== null) {
        if ('message' in detail && typeof detail.message === 'string') {
          return detail.message;
        }
        if ('error' in detail && typeof detail.error === 'string') {
          return detail.error;
        }
      }
    }
    return fallback;
  }
}
