import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './accept-invitation.html',
  styleUrl: '../auth.scss'
})
export class AcceptInvitation {
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  submitting = false;
  errorMessage = '';
  acceptedEmail = '';

  form = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8)]
    }),
    confirmPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    })
  });

  submit(): void {
    this.errorMessage = '';
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.errorMessage = 'This invitation link is missing its secure token.';
      return;
    }
    const value = this.form.getRawValue();
    if (this.form.invalid || value.password !== value.confirmPassword) {
      this.errorMessage =
        'Enter matching passwords with at least 8 characters.';
      return;
    }

    this.submitting = true;
    this.auth.acceptInvitation(token, value.password).subscribe({
      next: (user) => {
        this.submitting = false;
        this.acceptedEmail = user.email;
      },
      error: (error) => {
        this.submitting = false;
        this.errorMessage = this.getError(error, 'Invitation acceptance failed.');
      }
    });
  }

  private getError(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const detail = (error as { error?: unknown }).error;
      if (typeof detail === 'object' && detail !== null) {
        if ('error' in detail && typeof detail.error === 'string') {
          return detail.error;
        }
      }
    }
    return fallback;
  }
}
