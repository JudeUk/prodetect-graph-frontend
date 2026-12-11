import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { RuleTestResult } from '../../models/rule.model';

@Injectable({
  providedIn: 'root'
})
export class RuleTestService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8080/api/rules';

  test(
    institutionId: string,
    ruleId: string,
    flowName: string,
    transaction: Record<string, unknown>
  ): Observable<RuleTestResult> {
    return this.http.post<RuleTestResult>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(ruleId)}/test`,
      { flowName, transaction }
    );
  }
}
