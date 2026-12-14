import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { AuthService } from '../../core/services/auth.service';
import { ApiKeyService } from '../../core/services/api-key.service';
import { ApiKeySummary } from '../../models/api-key.model';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './api-access.html',
  styleUrl: '../enterprise.scss'
})
export class ApiAccess {
  private auth = inject(AuthService);
  private apiKeyService = inject(ApiKeyService);

  keys = signal<ApiKeySummary[]>([]);
  createdKey = signal('');
  loading = signal(false);
  saving = signal(false);
  errorMessage = '';
  successMessage = '';

  form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    })
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const institutionId = this.auth.institutionId;
    if (!institutionId) {
      this.errorMessage = 'Your institution context is unavailable.';
      return;
    }
    this.loading.set(true);
    this.apiKeyService.list(institutionId).subscribe({
      next: keys => {
        this.keys.set(keys);
        this.loading.set(false);
      },
      error: error => {
        this.loading.set(false);
        this.errorMessage = this.getError(error, 'Could not load API keys.');
      }
    });
  }

  create(): void {
    this.errorMessage = '';
    this.successMessage = '';
    const institutionId = this.auth.institutionId;
    if (!institutionId) {
      this.errorMessage = 'Your institution context is unavailable.';
      return;
    }
    if (this.form.invalid) {
      this.errorMessage = 'Enter an API key name.';
      return;
    }

    this.saving.set(true);
    this.apiKeyService.create(institutionId, this.form.controls.name.value.trim())
      .subscribe({
        next: response => {
          this.saving.set(false);
          this.createdKey.set(response.key);
          this.successMessage =
            'API key created. Copy it now; it will not be shown again.';
          this.form.reset();
          this.load();
        },
        error: error => {
          this.saving.set(false);
          this.errorMessage = this.getError(error, 'Could not create API key.');
        }
      });
  }

  revoke(key: ApiKeySummary): void {
    const institutionId = this.auth.institutionId;
    if (!institutionId || !confirm(`Revoke API key ${key.name}?`)) {
      return;
    }
    this.saving.set(true);
    this.apiKeyService.revoke(institutionId, key.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.successMessage = `API key ${key.name} revoked.`;
        this.load();
      },
      error: error => {
        this.saving.set(false);
        this.errorMessage = this.getError(error, 'Could not revoke API key.');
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
