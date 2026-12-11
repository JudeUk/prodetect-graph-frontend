import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import {
  TransactionRule,
  TransactionRuleRequest
} from '../../models/rule.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class RuleService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiBaseUrl}/api/rules`;

  list(institutionId: string): Observable<TransactionRule[]> {
    return this.http.get<TransactionRule[]>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}`
    );
  }

  get(institutionId: string, ruleId: string): Observable<TransactionRule> {
    return this.http.get<TransactionRule>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(ruleId)}`
    );
  }

  create(
    institutionId: string,
    rule: TransactionRuleRequest
  ): Observable<TransactionRule> {
    return this.http.post<TransactionRule>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}`,
      rule
    );
  }

  update(
    institutionId: string,
    ruleId: string,
    rule: TransactionRuleRequest
  ): Observable<TransactionRule> {
    return this.http.put<TransactionRule>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(ruleId)}`,
      rule
    );
  }

  setEnabled(
    institutionId: string,
    ruleId: string,
    enabled: boolean
  ): Observable<TransactionRule> {
    return this.http.patch<TransactionRule>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(ruleId)}/enabled`,
      { enabled }
    );
  }

  delete(institutionId: string, ruleId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(ruleId)}`
    );
  }
}
