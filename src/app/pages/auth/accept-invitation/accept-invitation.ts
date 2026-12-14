import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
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
  activated = false;
  showPassword = false;
  showConfirmation = false;
  readonly token = this.route.snapshot.queryParamMap.get('token')?.trim() ?? '';

  form = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(12), passwordPolicy]
    }),
    confirmPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    })
  });

  submit(): void {
    if (this.submitting || this.activated) {
      return;
    }
    this.errorMessage = '';
    if (!this.token) {
      this.errorMessage = 'This invitation link is missing its secure token.';
      return;
    }
    const value = this.form.getRawValue();
    if (this.form.invalid || value.password !== value.confirmPassword) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting = true;
    this.auth.acceptInvitation(this.token, value.password).subscribe({
      next: () => {
        this.submitting = false;
        this.activated = true;
        this.form.reset();
      },
      error: (error: unknown) => {
        this.submitting = false;
        this.errorMessage = error instanceof HttpErrorResponse &&
          error.status >= 400 && error.status < 500 && error.status !== 429
          ? 'This invitation may be invalid, expired, revoked or already used, or the account may no longer be eligible. Contact your administrator for help.'
          : 'Unable to activate your account right now. Please try again later or contact your administrator.';
      }
    });
  }
}

function passwordPolicy(control: AbstractControl<string>): ValidationErrors | null {
  const password = control.value;
  return password && (password.trim().length === 0 ||
    new TextEncoder().encode(password).length > 72)
    ? { passwordPolicy: true }
    : null;
}
