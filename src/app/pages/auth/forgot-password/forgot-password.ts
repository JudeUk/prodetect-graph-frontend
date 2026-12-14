import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrl: '../auth.scss'
})
export class ForgotPassword {
  private auth = inject(AuthService);

  submitting = false;
  submitted = false;
  errorMessage = '';

  form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    })
  });

  submit(): void {
    this.errorMessage = '';
    if (this.form.invalid) {
      this.errorMessage = 'Enter a valid email address.';
      return;
    }

    this.submitting = true;
    this.auth.requestPasswordReset(this.form.controls.email.value.trim()).subscribe({
      next: () => {
        this.submitting = false;
        this.submitted = true;
      },
      error: (error) => {
        this.submitting = false;
        this.errorMessage = this.getError(error, 'Password reset request failed.');
      }
    });
  }

  private getError(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const detail = (error as { error?: unknown }).error;
      if (typeof detail === 'object' && detail !== null && 'error' in detail
          && typeof detail.error === 'string') {
        return detail.error;
      }
    }
    return fallback;
  }
}
