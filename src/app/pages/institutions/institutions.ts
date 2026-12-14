import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { InstitutionService } from '../../core/services/institution.service';
import {
  Institution,
  InstitutionAdminRequest,
  InstitutionRequest,
  InstitutionStatus,
  InstitutionType
} from '../../models/institution.model';
import { UserResponse } from '../../models/auth.model';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './institutions.html',
  styleUrl: '../enterprise.scss'
})
export class Institutions {
  private institutionService = inject(InstitutionService);

  readonly types: InstitutionType[] = [
    'BANK',
    'FINTECH',
    'PAYMENT_SERVICE_PROVIDER',
    'OTHER'
  ];
  readonly statuses: InstitutionStatus[] = [
    'ACTIVE',
    'PENDING',
    'SUSPENDED'
  ];

  institutions = signal<Institution[]>([]);
  selected = signal<Institution | null>(null);
  loading = signal(false);
  saving = signal(false);
  errorMessage = '';
  successMessage = '';
  invitedAdmin = signal<UserResponse | null>(null);

  institutionForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    institutionType: new FormControl<InstitutionType>('BANK', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    country: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    officialEmail: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    }),
    contactPerson: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    status: new FormControl<InstitutionStatus>('PENDING', {
      nonNullable: true,
      validators: [Validators.required]
    })
  });

  adminForm = new FormGroup({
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
    phone: new FormControl('', { nonNullable: true })
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage = '';
    this.institutionService.list().subscribe({
      next: institutions => {
        this.institutions.set(institutions);
        this.loading.set(false);
      },
      error: error => {
        this.loading.set(false);
        this.errorMessage = this.getError(error, 'Could not load institutions.');
      }
    });
  }

  select(institution: Institution): void {
    this.selected.set(institution);
    this.invitedAdmin.set(null);
    this.successMessage = '';
    this.errorMessage = '';
    this.institutionForm.patchValue(institution);
  }

  startCreate(): void {
    this.selected.set(null);
    this.invitedAdmin.set(null);
    this.institutionForm.reset({
      name: '',
      institutionType: 'BANK',
      country: '',
      officialEmail: '',
      contactPerson: '',
      status: 'PENDING'
    });
  }

  save(): void {
    this.errorMessage = '';
    this.successMessage = '';
    if (this.institutionForm.invalid) {
      this.errorMessage = 'Complete all required institution fields.';
      return;
    }

    const request = this.institutionForm.getRawValue();
    const institution = this.selected();
    this.saving.set(true);
    const operation = institution
      ? this.institutionService.update(institution.id, request)
      : this.institutionService.create(request);

    operation.subscribe({
      next: saved => {
        this.saving.set(false);
        this.selected.set(saved);
        this.invitedAdmin.set(null);
        this.successMessage = institution
          ? 'Institution updated.'
          : `Institution created with ID ${saved.id}.`;
        this.load();
      },
      error: error => {
        this.saving.set(false);
        this.errorMessage = this.getError(error, 'Could not save institution.');
      }
    });
  }

  setStatus(status: string): void {
    if (!this.isInstitutionStatus(status)) {
      this.errorMessage = 'Select a valid institution status.';
      return;
    }
    const institution = this.selected();
    if (!institution) {
      return;
    }
    this.saving.set(true);
    this.errorMessage = '';
    this.institutionService.setStatus(institution.id, status).subscribe({
      next: saved => {
        this.saving.set(false);
        this.selected.set(saved);
        this.institutionForm.patchValue(saved);
        this.successMessage = `Institution status changed to ${status}.`;
        this.load();
      },
      error: error => {
        this.saving.set(false);
        this.errorMessage = this.getError(error, 'Could not change status.');
      }
    });
  }

  createFirstAdmin(): void {
    this.errorMessage = '';
    this.successMessage = '';
    const institution = this.selected();
    if (!institution) {
      this.errorMessage = 'Select or create an institution first.';
      return;
    }
    if (this.adminForm.invalid) {
      this.errorMessage = 'Complete the Institution Admin fields.';
      return;
    }

    const request: InstitutionAdminRequest = {
      ...this.adminForm.getRawValue(),
      phone: this.adminForm.controls.phone.value.trim() || undefined
    };
    this.saving.set(true);
    this.institutionService.createFirstAdmin(institution.id, request).subscribe({
      next: user => {
        this.saving.set(false);
        this.invitedAdmin.set(user);
        this.successMessage =
          `Invitation created for ${user.email}. Status: ${user.status}.`;
        this.adminForm.reset();
      },
      error: error => {
        this.saving.set(false);
        this.errorMessage = this.getError(
          error,
          'Could not create the Institution Admin.'
        );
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

  private isInstitutionStatus(status: string): status is InstitutionStatus {
    return this.statuses.some(item => item === status);
  }
}
