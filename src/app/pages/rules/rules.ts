import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

import { RuleService } from '../../core/services/rule.service';
import { AuthService } from '../../core/services/auth.service';
import { TransactionRule } from '../../models/rule.model';

@Component({
  selector: 'app-rules',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './rules.html',
  styleUrl: './rules.scss'
})
export class Rules implements OnInit {
  private ruleService = inject(RuleService);
  private changeDetector = inject(ChangeDetectorRef);
  private auth = inject(AuthService);

  institutionId = '';
  rules: TransactionRule[] = [];
  loading = false;
  errorMessage = '';

  ngOnInit(): void {
    this.institutionId = this.auth.institutionId ?? '';
    this.loadRules();
  }

  loadRules(): void {
    this.loading = true;
    this.errorMessage = '';
    this.ruleService.list(this.institutionId).subscribe({
      next: (rules) => {
        this.rules = rules;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Could not load rules.'
        );
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  conditions(rule: TransactionRule): string[] {
    try {
      return JSON.parse(rule.conditionsJson).map(
        (condition: { dataSource: string; field: string; operator: string }) =>
          `${condition.dataSource}.${condition.field} ${condition.operator}`
      );
    } catch {
      return ['Condition details unavailable'];
    }
  }

  toggle(rule: TransactionRule): void {
    this.ruleService.setEnabled(
      this.institutionId,
      rule.id,
      !rule.enabled
    ).subscribe({
      next: (updated) => {
        this.rules = this.rules.map(existing =>
          existing.id === updated.id ? updated : existing
        );
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Could not update rule status.'
        );
        this.changeDetector.markForCheck();
      }
    });
  }

  delete(rule: TransactionRule): void {
    if (!confirm(`Delete the "${rule.name}" rule?`)) {
      return;
    }

    this.ruleService.delete(this.institutionId, rule.id).subscribe({
      next: () => {
        this.rules = this.rules.filter(existing => existing.id !== rule.id);
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.errorMessage = this.getErrorMessage(
          error,
          'Could not delete the rule.'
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
