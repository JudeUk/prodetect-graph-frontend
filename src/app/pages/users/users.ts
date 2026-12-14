import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { UserService } from '../../core/services/user.service';
import { UserResponse } from '../../models/auth.model';
import { InviteUserRequest, ManagedUserRole } from '../../models/user.model';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './users.html',
  styleUrl: '../enterprise.scss'
})
export class Users {
  private userService = inject(UserService);

  readonly roles: ManagedUserRole[] = ['INSTITUTION_ADMIN', 'ANALYST'];

  users = signal<UserResponse[]>([]);
  loading = signal(false);
  saving = signal(false);
  errorMessage = '';
  successMessage = '';

  inviteForm = new FormGroup({
    firstName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    lastName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    }),
    phone: new FormControl('', { nonNullable: true }),
    role: new FormControl<ManagedUserRole>('ANALYST', {
      nonNullable: true,
      validators: [Validators.required]
    })
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage = '';
    this.userService.list().subscribe({
      next: users => {
        this.users.set(users);
        this.loading.set(false);
      },
      error: error => {
        this.loading.set(false);
        this.errorMessage = this.getError(error, 'Could not load users.');
      }
    });
  }

  invite(): void {
    this.errorMessage = '';
    this.successMessage = '';
    if (this.inviteForm.invalid) {
      this.errorMessage = 'Complete all required invitation fields.';
      return;
    }

    const value = this.inviteForm.getRawValue();
    const request: InviteUserRequest = {
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      email: value.email.trim(),
      phone: value.phone.trim() || undefined,
      role: value.role
    };

    this.saving.set(true);
    this.userService.invite(request).subscribe({
      next: user => {
        this.saving.set(false);
        this.successMessage =
          `Invitation sent to ${user.email}. Status: ${user.status}.`;
        this.inviteForm.reset({
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          role: 'ANALYST'
        });
        this.load();
      },
      error: error => {
        this.saving.set(false);
        this.errorMessage = this.getError(error, 'Could not invite user.');
      }
    });
  }

  deactivate(user: UserResponse): void {
    if (!confirm(`Deactivate ${user.firstName} ${user.lastName}?`)) {
      return;
    }
    this.updateStatus(user, 'DEACTIVATED');
  }

  reactivate(user: UserResponse): void {
    this.updateStatus(user, 'ACTIVE');
  }

  resend(user: UserResponse): void {
    this.errorMessage = '';
    this.successMessage = '';
    this.saving.set(true);
    this.userService.resendInvitation(user.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.successMessage = `Invitation resent to ${user.email}.`;
      },
      error: error => {
        this.saving.set(false);
        this.errorMessage = this.getError(
          error,
          'Could not resend invitation.'
        );
      }
    });
  }

  revoke(user: UserResponse): void {
    if (!confirm(`Revoke the outstanding invitation for ${user.email}?`)) {
      return;
    }
    this.errorMessage = '';
    this.successMessage = '';
    this.saving.set(true);
    this.userService.revokeInvitation(user.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.successMessage = `Invitation revoked for ${user.email}.`;
        this.load();
      },
      error: error => {
        this.saving.set(false);
        this.errorMessage = this.getError(
          error,
          'Could not revoke invitation.'
        );
      }
    });
  }

  private updateStatus(
    user: UserResponse,
    status: 'ACTIVE' | 'DEACTIVATED'
  ): void {
    this.errorMessage = '';
    this.successMessage = '';
    this.saving.set(true);
    this.userService.setStatus(user.id, status).subscribe({
      next: () => {
        this.saving.set(false);
        this.successMessage =
          `${user.firstName} ${user.lastName} is now ${status.toLowerCase()}.`;
        this.load();
      },
      error: error => {
        this.saving.set(false);
        this.errorMessage = this.getError(error, 'Could not update user status.');
      }
    });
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
