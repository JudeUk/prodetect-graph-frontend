import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { RuleTestResult } from '../../models/rule.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class RuleTestService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiBaseUrl}/api/rules`;

  test(
    institutionId: string,
    ruleId: string,
    flowName: string,
    transaction: Record<string, unknown>,
    entities?: Record<string, unknown>
  ): Observable<RuleTestResult> {
    return this.http.post<RuleTestResult>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(ruleId)}/test`,
      { flowName, transaction, ...(entities ? { entities } : {}) }
    );
  }
}
