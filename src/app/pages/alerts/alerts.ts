import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AlertFilters, AlertService } from '../../core/services/alert.service';
import { RuleService } from '../../core/services/rule.service';
import { AuthService } from '../../core/services/auth.service';
import { AlertStatus, TransactionAlert } from '../../models/alert.model';
import { TransactionRule } from '../../models/rule.model';

@Component({
  selector: 'app-alerts',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './alerts.html',
  styleUrl: './alerts.scss'
})
export class Alerts implements OnInit {
  private alertService = inject(AlertService);
  private ruleService = inject(RuleService);
  private changeDetector = inject(ChangeDetectorRef);
  private auth = inject(AuthService);

  readonly statuses: AlertStatus[] = [
    'NEW',
    'UNDER_REVIEW',
    'RESOLVED',
    'ESCALATED'
  ];
  readonly severities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

  institutionId = '';
  rules: TransactionRule[] = [];
  alerts: TransactionAlert[] = [];
  status = '';
  severity = '';
  ruleId = '';
  transactionId = '';
  fromDate = '';
  toDate = '';
  limit = 50;
  offset = 0;
  loading = false;
  errorMessage = '';

  ngOnInit(): void {
    this.institutionId = this.auth.institutionId ?? '';
    this.ruleService.list(this.institutionId).subscribe({
      next: (rules) => {
        this.rules = rules;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Could not load rules for the alert filter.'
        );
        this.changeDetector.markForCheck();
      }
    });
    this.loadAlerts();
  }

  loadAlerts(): void {
    this.loading = true;
    this.errorMessage = '';
    const filters: AlertFilters = {
      status: this.status,
      severity: this.severity,
      ruleId: this.ruleId,
      transactionId: this.transactionId.trim(),
      fromDate: this.fromDate ? `${this.fromDate}T00:00:00Z` : '',
      toDate: this.toDate ? `${this.toDate}T23:59:59.999Z` : '',
      limit: this.limit,
      offset: this.offset
    };

    this.alertService.list(this.institutionId, filters).subscribe({
      next: (alerts) => {
        this.alerts = alerts;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Could not load alerts.'
        );
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  applyFilters(): void {
    this.offset = 0;
    this.loadAlerts();
  }

  clearFilters(): void {
    this.status = '';
    this.severity = '';
    this.ruleId = '';
    this.transactionId = '';
    this.fromDate = '';
    this.toDate = '';
    this.offset = 0;
    this.loadAlerts();
  }

  previousPage(): void {
    this.offset = Math.max(0, this.offset - this.limit);
    this.loadAlerts();
  }

  nextPage(): void {
    if (this.alerts.length === this.limit) {
      this.offset += this.limit;
      this.loadAlerts();
    }
  }

  get hasNextPage(): boolean {
    return this.alerts.length === this.limit;
  }

  get pageNumber(): number {
    return Math.floor(this.offset / this.limit) + 1;
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    if (typeof error !== 'object' || error === null || !('error' in error)) {
      return fallback;
    }
    const detail = error.error;
    if (typeof detail !== 'object' || detail === null) return fallback;
    if ('message' in detail && typeof detail.message === 'string') {
      return detail.message;
    }
    if ('error' in detail && typeof detail.error === 'string') {
      return detail.error;
    }
    return fallback;
  }
}
