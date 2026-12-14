import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { AlertService } from '../../core/services/alert.service';
import { RuleService } from '../../core/services/rule.service';
import { AuthService } from '../../core/services/auth.service';
import {
  AlertInvestigationContext,
  AlertStatus
} from '../../models/alert.model';
import { RuleCondition, TransactionRule } from '../../models/rule.model';

@Component({
  selector: 'app-alert-investigation',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './alert-investigation.html',
  styleUrl: './alert-investigation.scss'
})
export class AlertInvestigation implements OnInit {
  private route = inject(ActivatedRoute);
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

  institutionId = '';
  alertId = '';
  context: AlertInvestigationContext | null = null;
  rule: TransactionRule | null = null;
  ruleConditions: RuleCondition[] = [];
  selectedStatus: AlertStatus = 'NEW';
  loading = true;
  updatingStatus = false;
  errorMessage = '';
  ruleError = '';
  successMessage = '';

  ngOnInit(): void {
    this.institutionId = this.auth.institutionId ?? '';
    this.alertId = this.route.snapshot.paramMap.get('alertId') ?? '';
    this.loadInvestigation();
  }

  loadInvestigation(): void {
    this.loading = true;
    this.errorMessage = '';
    this.alertService.investigation(this.institutionId, this.alertId).subscribe({
      next: (context) => {
        this.context = context;
        this.institutionId = context.alert.institutionId;
        this.selectedStatus = context.alert.status;
        this.loading = false;
        this.changeDetector.markForCheck();
        this.loadRuleDetails(context.alert.ruleId);
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Could not load alert investigation context.'
        );
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  updateStatus(): void {
    if (!this.context || this.updatingStatus) return;

    this.errorMessage = '';
    this.successMessage = '';
    this.updatingStatus = true;
    this.alertService.updateStatus(
      this.institutionId,
      this.alertId,
      this.selectedStatus
    ).subscribe({
      next: (alert) => {
        if (this.context) {
          this.context = { ...this.context, alert };
        }
        this.selectedStatus = alert.status;
        this.successMessage = 'Investigation status updated.';
        this.updatingStatus = false;
        this.refreshContext();
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Could not update the alert status.'
        );
        this.selectedStatus = this.context?.alert.status ?? this.selectedStatus;
        this.updatingStatus = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  graphParams(entity: Record<string, unknown>): Record<string, string> {
    return {
      institutionId: String(entity['institutionId'] ?? this.institutionId),
      entityType: String(entity['entityType'] ?? ''),
      entityId: String(entity['entityId'] ?? '')
    };
  }

  properties(entity: Record<string, unknown>): [string, unknown][] {
    return Object.entries(entity);
  }

  formatValue(value: unknown): string {
    if (value === null || value === undefined) return '—';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  private refreshContext(): void {
    this.alertService.investigation(this.institutionId, this.alertId).subscribe({
      next: (context) => {
        this.context = context;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Status was updated, but refreshed investigation details could not be loaded.'
        );
        this.changeDetector.markForCheck();
      }
    });
  }

  private loadRuleDetails(ruleId: string): void {
    this.ruleError = '';
    this.ruleService.get(this.institutionId, ruleId).subscribe({
      next: (rule) => {
        this.rule = rule;
        try {
          const conditions: unknown = JSON.parse(rule.conditionsJson);
          if (!Array.isArray(conditions)) {
            throw new Error('Rule conditions are not in the expected format.');
          }
          this.ruleConditions = conditions as RuleCondition[];
        } catch (error) {
          this.ruleError = error instanceof Error
            ? error.message
            : 'Could not read rule conditions.';
        }
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.ruleError = this.getErrorMessage(
          error,
          'The rule details are no longer available.'
        );
        this.changeDetector.markForCheck();
      }
    });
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
