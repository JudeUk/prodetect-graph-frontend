import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import {
  AlertInvestigationContext,
  AlertStatus,
  TransactionAlert
} from '../../models/alert.model';
import { environment } from '../../../environments/environment';

export interface AlertFilters {
  status?: string;
  severity?: string;
  ruleId?: string;
  transactionId?: string;
  fromDate?: string;
  toDate?: string;
  limit: number;
  offset: number;
}

@Injectable({
  providedIn: 'root'
})
export class AlertService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiBaseUrl}/api/alerts`;

  list(
    institutionId: string,
    filters: AlertFilters
  ): Observable<TransactionAlert[]> {
    let params = new HttpParams()
      .set('limit', filters.limit)
      .set('offset', filters.offset);

    for (const [key, value] of Object.entries(filters)) {
      if (key !== 'limit' && key !== 'offset' && value) {
        params = params.set(key, value);
      }
    }

    return this.http.get<TransactionAlert[]>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}`,
      { params }
    );
  }

  get(
    institutionId: string,
    alertId: string
  ): Observable<TransactionAlert> {
    return this.http.get<TransactionAlert>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(alertId)}`
    );
  }

  investigation(
    institutionId: string,
    alertId: string
  ): Observable<AlertInvestigationContext> {
    return this.http.get<AlertInvestigationContext>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(alertId)}/investigation`
    );
  }

  updateStatus(
    institutionId: string,
    alertId: string,
    status: AlertStatus
  ): Observable<TransactionAlert> {
    return this.http.patch<TransactionAlert>(
      `${this.apiUrl}/${encodeURIComponent(institutionId)}/${encodeURIComponent(alertId)}/status`,
      { status }
    );
  }
}
